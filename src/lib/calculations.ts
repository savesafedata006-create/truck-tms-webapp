import type { Booking, ContainerTrip, TripCost, TripExpense } from "@/types/tms";

const isoDateFormatter = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Bangkok",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const thaiDateFormatter = new Intl.DateTimeFormat("th-TH", {
  timeZone: "Asia/Bangkok",
  year: "numeric",
  month: "short",
  day: "numeric",
});

export function todayISO(): string {
  return isoDateFormatter.format(new Date());
}

export function offsetDay(offset: number): string {
  const date = new Date(todayISO() + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function formatThaiDate(date?: string): string {
  if (!date) return "—";
  const clean = date.slice(0, 10);
  const parsed = new Date(clean + "T05:00:00Z");
  if (Number.isNaN(parsed.getTime())) return date;
  return thaiDateFormatter.format(parsed);
}

export function formatMoney(amount?: number): string {
  const n = Number(amount || 0);
  return n.toLocaleString("th-TH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Convert numeric THB amount to official Thai Baht text
 * e.g. 2302.10 -> "สองพันสามร้อยสองบาทสิบสตางค์", 7500 -> "เจ็ดพันห้าร้อยบาทถ้วน"
 */
export function numberToThaiBahtText(amount?: number): string {
  const num = Number(amount || 0);
  if (!Number.isFinite(num) || Math.abs(num) < 0.005) return "ศูนย์บาทถ้วน";
  const isNeg = num < 0;
  const totalSatang = Math.round(Math.abs(num) * 100);
  const baht = Math.floor(totalSatang / 100);
  const satang = totalSatang % 100;

  const digits = ["", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า"];
  const positions = ["", "สิบ", "ร้อย", "พัน", "หมื่น", "แสน"];

  const readInt = (n: number): string => {
    if (n === 0) return "";
    if (n >= 1_000_000) {
      return readInt(Math.floor(n / 1_000_000)) + "ล้าน" + readInt(n % 1_000_000);
    }
    const str = String(n);
    let out = "";
    for (let i = 0; i < str.length; i++) {
      const d = Number(str[i]);
      const pos = str.length - 1 - i;
      if (d === 0) continue;
      if (pos === 0 && d === 1 && str.length > 1) {
        out += "เอ็ด";
      } else if (pos === 1 && d === 2) {
        out += "ยี่สิบ";
      } else if (pos === 1 && d === 1) {
        out += "สิบ";
      } else {
        out += digits[d] + positions[pos];
      }
    }
    return out;
  };

  let result = "";
  if (baht > 0) result += readInt(baht) + "บาท";
  if (satang === 0) {
    result += "ถ้วน";
  } else {
    result += readInt(satang) + "สตางค์";
  }
  return (isNeg ? "ลบ" : "") + result;
}

export function generateId(): string {
  if (typeof globalThis !== "undefined" && globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function formatRoute(b: Pick<Booking, "pickupYard" | "returnYard">): string {
  return [b.pickupYard, b.returnYard].filter(Boolean).join(" → ");
}

export function isTripReturned(c: ContainerTrip): boolean {
  return c.stage === "คืนตู้" && Boolean(c.returnDate);
}

export function getBookingProgress(b: Booking) {
  const closed = b.containers.filter(isTripReturned);
  const received = b.containers.filter(
    (c) => c.pickup || c.number || isTripReturned(c)
  ).length;
  const returned = closed.length;
  const done = returned >= Number(b.quantity || 1);
  const closedDate =
    closed
      .map((c) => c.returnDate || "")
      .sort()
      .at(-1) || "";
  return { received, returned, done, closedDate };
}

function queueRank(b: Booking, now: string): number {
  if (!b.plannedPickup || getBookingProgress(b).received >= Number(b.quantity)) {
    return 2;
  }
  return b.plannedPickup >= now ? 0 : 1;
}

export function compareActiveBookings(a: Booking, b: Booking, now: string): number {
  const first = queueRank(a, now);
  const second = queueRank(b, now);
  if (first !== second) return first - second;
  if (first === 0) {
    return (
      (a.plannedPickup || "").localeCompare(b.plannedPickup || "") ||
      b.id.localeCompare(a.id)
    );
  }
  if (first === 1) {
    return (
      (b.plannedPickup || "").localeCompare(a.plannedPickup || "") ||
      b.id.localeCompare(a.id)
    );
  }
  return b.id.localeCompare(a.id);
}

export function calcPendingReimbursable(items: TripExpense[]): number {
  return items
    .filter((e) => e.status !== "รับเงินแล้ว")
    .reduce((sum, e) => sum + Number(e.billed || 0), 0);
}

export const FUEL_RATE_HEAVY = 2.6; // km/L
export const FUEL_RATE_LIGHT = 3.4; // km/L
export const DEPRECIATION_PER_KM = 5; // THB/km
export const GENSET_LITERS_PER_HOUR = 4.7; // L/hr (มาตรฐานปั่นไฟตู้เย็น)

/**
 * ISO 6346 Container Check-Digit Validator (11 chars: 4 letters + 7 digits)
 * Prevents typos before truck reaches Laem Chabang / ICD gate!
 */
const ISO_LETTER_VALUES: Record<string, number> = {
  A: 10, B: 12, C: 13, D: 14, E: 15, F: 16, G: 17, H: 18, I: 19, J: 20,
  K: 21, L: 23, M: 24, N: 25, O: 26, P: 27, Q: 28, R: 29, S: 30, T: 31,
  U: 32, V: 34, W: 35, X: 36, Y: 37, Z: 38,
};

export function validateIso6346Container(raw?: string): {
  status: "empty" | "valid" | "invalid";
  normalized: string;
  expectedDigit?: number;
  message: string;
} {
  const normalized = (raw || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  if (!normalized) {
    return { status: "empty", normalized: "", message: "" };
  }
  if (!/^[A-Z]{4}\d{7}$/.test(normalized)) {
    return {
      status: "invalid",
      normalized,
      message: "ต้องเป็นตัวอักษร 4 ตัว + ตัวเลข 7 หลัก (เช่น EGHU9123456)",
    };
  }
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    const ch = normalized[i];
    const val = i < 4 ? ISO_LETTER_VALUES[ch] : Number(ch);
    sum += val * Math.pow(2, i);
  }
  const expected = (sum % 11) % 10;
  const actual = Number(normalized[10]);
  if (expected === actual) {
    return {
      status: "valid",
      normalized,
      expectedDigit: expected,
      message: "เบอร์ตู้ถูกต้องตามมาตรฐาน ISO 6346 ✓",
    };
  }
  return {
    status: "invalid",
    normalized,
    expectedDigit: expected,
    message: `เบอร์ตู้ผิด! หลักตรวจสอบท้ายควรเป็น ${expected} (ไม่ใช่ ${actual})`,
  };
}

export function calcGensetFuelCost(hours: number, dieselPrice: number) {
  const hrs = Math.max(0, Number(hours) || 0);
  const liters = hrs * GENSET_LITERS_PER_HOUR;
  return {
    hours: hrs,
    liters,
    cost: liters * (Number(dieselPrice) || 0),
  };
}

export function calculateTripCost(
  cost?: Partial<TripCost>,
  fallbackRevenue = 0,
  subcontract?: { isSubcontract?: boolean; subcontractCost?: number }
) {
  const heavy = Number(cost?.heavy || 0);
  const light = Number(cost?.light || 0);
  const diesel = Number(cost?.diesel || 0);
  const driverFee = Number(cost?.driverFee || 0);
  const freightRevenue =
    cost?.freightRevenue !== undefined && cost.freightRevenue !== null
      ? Number(cost.freightRevenue)
      : Number(fallbackRevenue || 0);
  const waitingFee = Number(cost?.waitingFee || 0);
  const revenue = freightRevenue + waitingFee;

  const isSub = Boolean(subcontract?.isSubcontract);
  const subcontractCost = isSub ? Number(subcontract?.subcontractCost || 0) : 0;

  const liters = isSub
    ? 0
    : heavy / FUEL_RATE_HEAVY + light / FUEL_RATE_LIGHT;
  const fuelCost = isSub ? 0 : liters * diesel;
  const depreciation = isSub ? 0 : (heavy + light) * DEPRECIATION_PER_KM;
  const totalCost = isSub
    ? subcontractCost
    : fuelCost + depreciation + driverFee;
  const netProfit = revenue - totalCost;

  return {
    heavy,
    light,
    diesel,
    driverFee: isSub ? 0 : driverFee,
    freightRevenue,
    waitingFee,
    revenue,
    liters,
    fuelCost,
    depreciation,
    subcontractCost,
    subcontractWht1: subcontractCost * 0.01,
    totalCost,
    netProfit,
  };
}

export function getCutoffUrgency(
  cutoffDate?: string,
  now?: string
): { level: "overdue" | "soon" | "normal"; daysLeft: number } | null {
  if (!cutoffDate || !now) return null;
  const target = new Date(cutoffDate.slice(0, 10) + "T12:00:00Z").getTime();
  const current = new Date(now.slice(0, 10) + "T12:00:00Z").getTime();
  if (Number.isNaN(target) || Number.isNaN(current)) return null;
  const daysLeft = Math.round((target - current) / (24 * 60 * 60 * 1000));
  if (daysLeft < 0) return { level: "overdue", daysLeft };
  if (daysLeft <= 2) return { level: "soon", daysLeft };
  return { level: "normal", daysLeft };
}

export function buildDriverLineMessage(
  b: Booking,
  c: ContainerTrip,
  origin?: string
): string {
  const deadlineLabel = b.jobType === "Import" ? "Free Time คืนตู้" : "Cut-off เรือ";
  const baseUrl =
    origin ||
    (typeof window !== "undefined" ? window.location.origin : "");
  const driverLink = baseUrl
    ? `${baseUrl}/driver?booking=${encodeURIComponent(b.id)}&trip=${encodeURIComponent(c.id)}`
    : "";
  const lines = [
    `🚛 ใบสั่งงานขนส่ง ${b.id} (${b.jobType || "Export"})`,
    b.refDocNo ? `📄 เลขที่อ้างอิง/D/O: ${b.refDocNo}` : "",
    `🏢 ลูกค้า: ${c.dispatchCustomer || b.customer}`,
    `📦 ตู้: ${c.number || "รอระบุเบอร์ตู้"} (${c.size})${c.seal ? ` · ซีล: ${c.seal}` : ""}`,
    b.temperature ? `❄️ อุณหภูมิตู้เย็น: ${b.temperature} °C` : "",
    b.cargo ? `📋 สินค้า: ${b.cargo}` : "",
    `🚚 รถ: หัวลาก ${c.tractor || "-"} / หาง ${c.trailer || "-"}`,
    `👤 คนขับ: ${c.driver || "-"}${c.driverPhone ? ` (${c.driverPhone})` : ""}`,
    `📍 รับตู้: ${b.pickupYard || "-"}${c.pickup ? ` (${c.pickup.replace("T", " ")})` : ""}`,
    `🏭 จุดบรรจุ/ลงของ: ${[c.loading, c.district, c.province].filter(Boolean).join(" ") || "-"}${c.delivery ? ` (${c.delivery.replace("T", " ")})` : ""}`,
    `⚓ คืนตู้: ${b.returnYard || "-"}`,
    c.portTimeSlot ? `🎫 Time Slot ท่าเรือ: ${c.portTimeSlot}` : "",
    c.vgmKg ? `⚖️ น้ำหนัก VGM: ${c.vgmKg.toLocaleString()} กก.` : "",
    c.driverAdvance
      ? `💵 เงินทดรองหน้างาน: ฿${formatMoney(c.driverAdvance)} (เก็บใบเสร็จมาเคลียร์บัญชี)`
      : "",
    b.cutoffDate ? `⏰ ${deadlineLabel}: ${formatThaiDate(b.cutoffDate)}` : "",
    c.extra ? `📝 หมายเหตุ: ${c.extra}` : "",
    driverLink ? `📲 กดลิงก์อัปเดตสถานะ/แจ้งปัญหา/ส่งรูป: ${driverLink}` : "",
  ];
  return lines.filter(Boolean).join("\n");
}

export function buildBookingsCSV(jobs: Booking[]): string {
  const headers = [
    "เลขบุ๊กกิ้ง",
    "ประเภทงาน",
    "เลข Booking/DO",
    "ลูกค้า",
    "ลานรับตู้",
    "ลานคืนตู้",
    "วันนัดรับตู้",
    "Cut-off / Free Time",
    "เบอร์ตู้",
    "ขนาดตู้",
    "สถานะตู้",
    "ทะเบียนหัวลาก",
    "ทะเบียนหาง",
    "คนขับ",
    "วันคืนตู้",
    "ค่าขนส่ง (บาท)",
    "รวมต้นทุน (บาท)",
    "กำไรสุทธิ (บาท)",
    "ยอดเบิกคืนรอรับ (บาท)",
  ];

  const rows: string[][] = [];

  for (const job of jobs) {
    if (job.containers.length === 0) {
      rows.push([
        job.id,
        job.jobType || "Export",
        job.refDocNo || "",
        job.customer,
        job.pickupYard || "",
        job.returnYard || "",
        job.plannedPickup || "",
        job.cutoffDate || "",
        "(ยังไม่ระบุตู้)",
        "",
        "รอลงข้อมูลตู้",
        "",
        "",
        "",
        "",
        String(job.freightRate || 0),
        "0",
        String(job.freightRate || 0),
        "0",
      ]);
      continue;
    }

    for (const c of job.containers) {
      const calc = calculateTripCost(c.cost, job.freightRate, {
        isSubcontract: c.isSubcontract,
        subcontractCost: c.subcontractCost,
      });
      const pending = calcPendingReimbursable(c.expenses || []);
      rows.push([
        job.id,
        job.jobType || "Export",
        job.refDocNo || "",
        job.customer,
        job.pickupYard || "",
        job.returnYard || "",
        job.plannedPickup || "",
        job.cutoffDate || "",
        c.number || "",
        c.size || "",
        c.stage,
        c.tractor || "",
        c.trailer || "",
        c.driver || "",
        c.returnDate || "",
        calc.revenue.toFixed(2),
        calc.totalCost.toFixed(2),
        calc.netProfit.toFixed(2),
        pending.toFixed(2),
      ]);
    }
  }

  const escapeCell = (val: string) => {
    let str = String(val ?? "");
    // Prevent Excel CSV Formula Injection (=, +, -, @ at cell start unless pure negative number)
    if (/^[=+@\t\r]/.test(str) || (/^-/.test(str) && !/^-\d+(\.\d+)?$/.test(str))) {
      str = `'${str}`;
    }
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  // UTF-8 BOM ensures Excel opens Thai text cleanly without garbled characters
  return (
    "\uFEFF" +
    [headers, ...rows].map((row) => row.map(escapeCell).join(",")).join("\r\n")
  );
}
