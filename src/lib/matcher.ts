import type {
  Booking,
  ContainerTrip,
  MasterEntry,
  TMSState,
} from "@/types/tms";

export interface DriverMatchRecommendation {
  driver: MasterEntry;
  eligible: boolean;
  disqualifiedReasons: string[];
  score: number; // 0 - 100
  breakdown: {
    fairQueue: number; // max 35
    proximity: number; // max 30
    familiarity: number; // max 20
    tractorReady: number; // max 15
  };
  reasons: string[];
  totalTrips: number;
  suggestedTractor: string;
  suggestedTrailer: string;
}

function isExpired(dateStr?: string, now?: string): boolean {
  if (!dateStr || !now) return false;
  return dateStr.slice(0, 10) < now.slice(0, 10);
}

function extractZoneKeyword(text?: string): string {
  if (!text) return "";
  const zones = [
    "แหลมฉบัง",
    "ลาดกระบัง",
    "บางพลี",
    "บางนา",
    "คลองเตย",
    "อมตะ",
    "ชลบุรี",
    "สมุทรปราการ",
    "กรุงเทพ",
    "ศรีราชา",
  ];
  for (const z of zones) {
    if (text.includes(z)) return z;
  }
  return "";
}

/**
 * Smart Dispatch Matching Engine (Phase 1 Pure Rule + Weighted Scoring)
 * Designed to be extended with real-time GPS coordinates & ETA APIs in Phase 3.
 */
export function evaluateDriverCandidates(
  booking: Booking,
  trip: ContainerTrip,
  state: TMSState,
  now: string,
  extraBusyDriverIds: Set<string> = new Set(),
  extraBusyTractors: Set<string> = new Set(),
  extraBusyTrailers: Set<string> = new Set()
): DriverMatchRecommendation[] {
  const allTripsWithBooking = state.jobs.flatMap((j) =>
    j.containers.map((c) => ({ booking: j, trip: c }))
  );

  // Determine currently active drivers, tractors, trailers (excluding the target trip itself)
  const busyDriverIds = new Set<string>(extraBusyDriverIds);
  const busyDriverNames = new Set<string>();
  const busyTractors = new Set<string>(extraBusyTractors);
  const busyTrailers = new Set<string>(extraBusyTrailers);

  const ACTIVE_STAGES = new Set(["รับตู้แล้ว", "ถึงหน้างาน", "กำลังวิ่ง"]);
  for (const item of allTripsWithBooking) {
    if (item.trip.id === trip.id) continue;
    if (ACTIVE_STAGES.has(item.trip.stage)) {
      if (item.trip.driverRef) busyDriverIds.add(item.trip.driverRef);
      if (item.trip.driver) busyDriverNames.add(item.trip.driver);
      if (item.trip.tractor) busyTractors.add(item.trip.tractor);
      if (item.trip.trailer) busyTrailers.add(item.trip.trailer);
    }
  }

  // Count total trips per driver for fair-queue scoring
  const tripCountByDriver = new Map<string, number>();
  for (const d of state.masters.drivers) {
    const count = allTripsWithBooking.filter(
      (item) => item.trip.driverRef === d.id || item.trip.driver === d.name
    ).length;
    tripCountByDriver.set(d.id, count);
  }
  const maxTrips = Math.max(1, ...Array.from(tripCountByDriver.values()));

  // Available trailers pool
  const availableTrailers = state.masters.vehicles
    .filter((v) => v.vehicleType === "หางพ่วง" && !busyTrailers.has(v.name))
    .map((v) => v.name);

  const pickupZone = extractZoneKeyword(
    `${booking.pickupYard || ""} ${trip.loading || ""} ${trip.province || ""}`
  );
  const isReefer = Boolean(booking.temperature) || trip.size.includes("Reefer");

  const recommendations: DriverMatchRecommendation[] = state.masters.drivers.map(
    (driver) => {
      const disqualifiedReasons: string[] = [];
      const status = driver.driverStatus || "พร้อมวิ่งงาน";

      // --- LAYER 1: HARD CONSTRAINTS ---
      if (status !== "พร้อมวิ่งงาน") {
        disqualifiedReasons.push(`สถานะปัจจุบัน: ${status}`);
      }
      if (busyDriverIds.has(driver.id) || busyDriverNames.has(driver.name)) {
        disqualifiedReasons.push("กำลังวิ่งงานอื่นอยู่");
      }
      if (isExpired(driver.licenseExpiry, now)) {
        disqualifiedReasons.push("ใบขับขี่หมดอายุแล้ว");
      }
      if (isExpired(driver.portPassExpiry, now)) {
        disqualifiedReasons.push("บัตรผ่านท่าเรือหมดอายุแล้ว");
      }

      const eligible = disqualifiedReasons.length === 0;
      const totalTrips = tripCountByDriver.get(driver.id) || 0;
      const reasons: string[] = [];

      // --- LAYER 2: WEIGHTED SCORING (0 - 100) ---
      // 1. Fair Queue (max 35 pts)
      const fairRatio = 1 - totalTrips / (maxTrips + 1);
      const fairQueue = Math.round(fairRatio * 35);
      if (totalTrips === 0) {
        reasons.push("ยังไม่มีเที่ยววิ่ง (คิวลำดับต้น)");
      } else if (totalTrips < maxTrips) {
        reasons.push(`เที่ยววิ่งน้อยกว่าเพื่อน (${totalTrips} เที่ยว)`);
      }

      // 2. Backhaul / Zone Proximity (max 30 pts)
      let proximity = 12; // neutral base
      const driverPastTrips = allTripsWithBooking.filter(
        (item) =>
          item.trip.id !== trip.id &&
          (item.trip.driverRef === driver.id || item.trip.driver === driver.name)
      );
      const lastReturned = driverPastTrips
        .filter((item) => item.trip.returnDate)
        .sort((a, b) =>
          (b.trip.returnDate || "").localeCompare(a.trip.returnDate || "")
        )[0];

      const lastZone = extractZoneKeyword(
        `${lastReturned?.booking.returnYard || ""} ${driver.note || ""}`
      );
      if (pickupZone && lastZone && pickupZone === lastZone) {
        proximity = 30;
        reasons.push(`อยู่/ชำนาญโซน${pickupZone}`);
      } else if (pickupZone && (driver.note || "").includes(pickupZone)) {
        proximity = 26;
        reasons.push(`ชำนาญเส้นทาง${pickupZone}`);
      }

      // 3. Customer & Reefer Familiarity (max 20 pts)
      let familiarity = 0;
      const ranSameCustomer = driverPastTrips.some(
        (item) => item.booking.customer === booking.customer
      );
      if (ranSameCustomer) {
        familiarity += 12;
        reasons.push("เคยวิ่งลูกค้าเจ้านี้");
      }
      if (isReefer) {
        const hasReeferExp =
          driverPastTrips.some(
            (item) =>
              Boolean(item.booking.temperature) ||
              item.trip.size.includes("Reefer")
          ) || (driver.note || "").toLowerCase().includes("reefer");
        if (hasReeferExp) {
          familiarity += 8;
          reasons.push("มีประสบการณ์ตู้เย็น Reefer");
        }
      } else {
        familiarity += 8;
      }

      // 4. Tractor Readiness (max 15 pts)
      let tractorReady = 0;
      let suggestedTractor = trip.tractor || "";
      if (driver.assignedTractor && !busyTractors.has(driver.assignedTractor)) {
        tractorReady = 15;
        suggestedTractor = driver.assignedTractor;
        reasons.push(`หัวลากประจำ ${driver.assignedTractor} ว่าง`);
      } else {
        const freeTractor = state.masters.vehicles.find(
          (v) => v.vehicleType === "หัวลาก" && !busyTractors.has(v.name)
        );
        if (freeTractor) {
          tractorReady = 8;
          suggestedTractor = freeTractor.name;
          reasons.push(`จับคู่หัวลากว่าง ${freeTractor.name}`);
        }
      }

      const suggestedTrailer = trip.trailer || availableTrailers[0] || "";
      const score = eligible
        ? Math.min(100, fairQueue + proximity + familiarity + tractorReady)
        : 0;

      return {
        driver,
        eligible,
        disqualifiedReasons,
        score,
        breakdown: { fairQueue, proximity, familiarity, tractorReady },
        reasons,
        totalTrips,
        suggestedTractor,
        suggestedTrailer,
      };
    }
  );

  return recommendations.sort((a, b) => {
    if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
    return b.score - a.score;
  });
}
