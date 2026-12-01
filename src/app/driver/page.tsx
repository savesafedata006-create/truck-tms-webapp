"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Smartphone,
  CheckCircle2,
  Camera,
  MapPin,
  Snowflake,
  Clock,
  Truck,
  ArrowRight,
  AlertOctagon,
  Navigation,
  Send,
  ArrowLeft,
  Receipt,
  Wallet,
  ClipboardCheck,
  Timer,
  LogOut,
  Lock,
  Wifi,
  WifiOff,
  ShieldCheck,
} from "lucide-react";
import { useTMS } from "@/components/TMSProvider";
import {
  EXPENSE_TYPES,
  INCIDENT_TYPES,
  TRIP_STAGES,
  type ExpenseType,
  type IncidentType,
  type TripPhotoSlot,
} from "@/types/tms";
import {
  formatMoney,
  formatRoute,
  formatThaiDate,
  todayISO,
} from "@/lib/calculations";
import { compressAndWatermarkPhoto } from "@/lib/photoWatermark";

const DRIVER_SESSION_KEY = "tms_driver_session_v1";

type DriverTab = "jobs" | "photos" | "expenses" | "earnings";

const timeFmt = new Intl.DateTimeFormat("th-TH", {
  timeZone: "Asia/Bangkok",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

const PHOTO_SLOTS: Array<{
  slot: TripPhotoSlot;
  title: string;
  hint: string;
}> = [
  {
    slot: "container",
    title: "1. สภาพตู้ & เบอร์ตู้",
    hint: "ถ่ายรอบตู้/รอยบุบเดิม ป้องกันข้อพิพาท",
  },
  {
    slot: "seal",
    title: "2. ซีลล็อกประตูตู้",
    hint: "ให้เห็นเลขซีลและสายล็อกชัดเจน",
  },
  {
    slot: "eir",
    title: "3. ใบ EIR (รับ/คืนตู้)",
    hint: "ถ่ายเอกสาร EIR ท่าเรือ/ลานตู้เต็มใบ",
  },
  {
    slot: "pod",
    title: "4. ใบเซ็นรับสินค้า (POD)",
    hint: "ถ่ายใบส่งของที่มีลายเซ็นผู้รับชัดเจน",
  },
];

function DriverAppContent() {
  const searchParams = useSearchParams();
  const {
    state,
    ready,
    activeRole,
    updateTripStage,
    saveTripPreCheck,
    saveTripPhoto,
    toggleTripWaitingTimer,
    reportTripIncident,
    saveExpense,
    showToast,
  } = useTMS();

  const linkBookingId = searchParams.get("booking") || "";
  const linkTripId = searchParams.get("trip") || "";
  const isDirectJobLink = Boolean(linkBookingId && linkTripId);

  // Driver Login Session
  const [loggedInDriverId, setLoggedInDriverId] = useState<string>("");
  const [loginCode, setLoginCode] = useState("");
  const [loginPin, setLoginPin] = useState("");
  const [loginError, setLoginError] = useState("");

  // Online / Offline indicator
  const [isOnline, setIsOnline] = useState(true);

  // Bottom 4-Tab Navigation
  const [activeTab, setActiveTab] = useState<DriverTab>("jobs");
  const [selectedTripKey, setSelectedTripKey] = useState<string>("");

  // Pre-trip check panel
  const [preCheckTripId, setPreCheckTripId] = useState<string | null>(null);
  const [preCheckForm, setPreCheckForm] = useState({
    startOdometerKm: "",
    tiresOk: true,
    brakesOk: true,
    twistLocksOk: true,
    lightsOk: true,
    documentsOk: true,
    note: "",
  });

  // Incident form
  const [incidentTripId, setIncidentTripId] = useState<string | null>(null);
  const [issueType, setIssueType] = useState<IncidentType>(INCIDENT_TYPES[0]);
  const [issueDetail, setIssueDetail] = useState("");
  const [issuePhoto, setIssuePhoto] = useState("");
  const [processingPhoto, setProcessingPhoto] = useState(false);

  // Expense form
  const [expType, setExpType] = useState<ExpenseType>("ค่าผ่านท่า");
  const [expAmount, setExpAmount] = useState("");
  const [expNote, setExpNote] = useState("");
  const [expReceipt, setExpReceipt] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    setIsOnline(navigator.onLine);
    const onUp = () => setIsOnline(true);
    const onDown = () => setIsOnline(false);
    window.addEventListener("online", onUp);
    window.addEventListener("offline", onDown);

    const saved = window.localStorage.getItem(DRIVER_SESSION_KEY);
    if (saved) setLoggedInDriverId(saved);

    return () => {
      window.removeEventListener("online", onUp);
      window.removeEventListener("offline", onDown);
    };
  }, []);

  const activeDriver = useMemo(() => {
    if (!loggedInDriverId) return undefined;
    const found = state.masters.drivers.find((d) => d.id === loggedInDriverId);
    if (!found) return undefined;
    if (found.driverStatus === "พักงาน" || found.driverStatus === "ลาออก") {
      return undefined;
    }
    return found;
  }, [loggedInDriverId, state.masters.drivers]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    const code = loginCode.trim().toUpperCase().replace(/\s+/g, "");
    const pin = loginPin.trim();
    if (!code || !pin) {
      setLoginError("กรุณากรอกรหัสพนักงานและ PIN 4 หลัก");
      return;
    }

    const driver = state.masters.drivers.find(
      (d) =>
        (d.employeeCode || "").toUpperCase().replace(/-/g, "") ===
        code.replace(/-/g, "")
    );
    if (!driver) {
      setLoginError(`ไม่พบรหัสพนักงาน "${code}" ในทะเบียน พขร.`);
      return;
    }
    if (driver.driverStatus === "พักงาน" || driver.driverStatus === "ลาออก") {
      setLoginError(
        `รหัส ${driver.employeeCode} ถูกระงับสิทธิ์ใช้งาน (${driver.driverStatus})`
      );
      return;
    }

    const userRow = (state.users || []).find(
      (u) =>
        u.employeeCode.toUpperCase().replace(/-/g, "") ===
        (driver.employeeCode || "").toUpperCase().replace(/-/g, "")
    );
    if (userRow && !userRow.active) {
      setLoginError("บัญชีนี้ถูกปิดการใช้งานโดยฝ่ายไอที");
      return;
    }
    const expectedPin = userRow?.pin || "1234";
    if (pin !== expectedPin) {
      setLoginError("รหัส PIN ไม่ถูกต้อง (ค่าเริ่มต้นทดสอบ: 1234)");
      return;
    }

    setLoggedInDriverId(driver.id);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(DRIVER_SESSION_KEY, driver.id);
    }
    showToast(`เข้าสู่ระบบสำเร็จ: ${driver.name}`);
  };

  const handleLogout = () => {
    setLoggedInDriverId("");
    setLoginCode("");
    setLoginPin("");
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(DRIVER_SESSION_KEY);
    }
  };

  // Trips strictly scoped to this driver (or single direct LINE job link)
  const myTrips = useMemo(() => {
    if (isDirectJobLink) {
      const b = state.jobs.find((j) => j.id === linkBookingId);
      const c = b?.containers.find((t) => t.id === linkTripId);
      return b && c ? [{ booking: b, trip: c }] : [];
    }
    if (!activeDriver) return [];
    const list: Array<{
      booking: (typeof state.jobs)[number];
      trip: (typeof state.jobs)[number]["containers"][number];
    }> = [];
    for (const b of state.jobs) {
      for (const c of b.containers) {
        const isPrimary =
          c.driverRef === activeDriver.id || c.driver === activeDriver.name;
        const isLegDriver = (c.legs || []).some(
          (l) => l.driverRef === activeDriver.id || l.driver === activeDriver.name
        );
        if (isPrimary || isLegDriver) {
          list.push({ booking: b, trip: c });
        }
      }
    }
    return list.sort((a, b) => {
      const aDone = a.trip.stage === "คืนตู้" ? 1 : 0;
      const bDone = b.trip.stage === "คืนตู้" ? 1 : 0;
      return aDone - bDone;
    });
  }, [isDirectJobLink, linkBookingId, linkTripId, activeDriver, state.jobs]);

  const focusedEntry = useMemo(() => {
    if (myTrips.length === 0) return undefined;
    if (selectedTripKey) {
      const found = myTrips.find(
        (m) => `${m.booking.id}::${m.trip.id}` === selectedTripKey
      );
      if (found) return found;
    }
    return myTrips[0];
  }, [myTrips, selectedTripKey]);

  // Driver's own earnings (NEVER exposes freight rate or other drivers!)
  const myEarnings = useMemo(() => {
    if (!activeDriver) return { total: 0, lines: [] as Array<{ bookingId: string; containerNo: string; role: string; date: string; fee: number }> };
    const lines: Array<{
      bookingId: string;
      containerNo: string;
      role: string;
      date: string;
      fee: number;
    }> = [];
    let total = 0;

    for (const { booking, trip } of myTrips) {
      if (trip.isSubcontract) continue;
      if (trip.legs && trip.legs.length > 0) {
        for (const leg of trip.legs) {
          if (
            leg.driverRef === activeDriver.id ||
            leg.driver === activeDriver.name
          ) {
            const fee = Number(leg.driverFee || 0) + Number(leg.allowance || 0);
            total += fee;
            lines.push({
              bookingId: booking.id,
              containerNo: trip.number || "รอระบุตู้",
              role: leg.role,
              date: leg.startAt?.slice(0, 10) || trip.returnDate || booking.plannedPickup || "",
              fee,
            });
          }
        }
      } else if (
        trip.driverRef === activeDriver.id ||
        trip.driver === activeDriver.name
      ) {
        const fee = Number(trip.cost?.driverFee || 0);
        total += fee;
        lines.push({
          bookingId: booking.id,
          containerNo: trip.number || "รอระบุตู้",
          role: "วิ่งเต็มเที่ยว",
          date: trip.returnDate || booking.plannedPickup || "",
          fee,
        });
      }
    }
    return { total, lines };
  }, [activeDriver, myTrips]);

  const handleWatermarkedSlotPhoto = async (
    bookingId: string,
    tripId: string,
    slot: TripPhotoSlot,
    metaLabel: string,
    file?: File
  ) => {
    if (!file) return;
    setProcessingPhoto(true);
    try {
      const dataUrl = await compressAndWatermarkPhoto(file, metaLabel);
      saveTripPhoto(bookingId, tripId, slot, dataUrl);
    } catch {
      showToast("ประมวลผลรูปภาพไม่สำเร็จ กรุณาลองใหม่");
    } finally {
      setProcessingPhoto(false);
    }
  };

  const handleWatermarkedGenericPhoto = async (
    file: File | undefined,
    metaLabel: string,
    setter: (v: string) => void
  ) => {
    if (!file) return;
    setProcessingPhoto(true);
    try {
      const dataUrl = await compressAndWatermarkPhoto(file, metaLabel);
      setter(dataUrl);
      showToast("ย่อรูปและปั๊มเวลา/GPS เรียบร้อย ✓");
    } catch {
      showToast("อ่านรูปภาพไม่สำเร็จ");
    } finally {
      setProcessingPhoto(false);
    }
  };

  const submitIncident = (
    e: React.FormEvent,
    bookingId: string,
    tripId: string,
    driverName: string
  ) => {
    e.preventDefault();
    if (!issueDetail.trim()) return;
    reportTripIncident(bookingId, tripId, {
      issueType,
      detail: issueDetail.trim(),
      reportedBy: driverName,
      photoDataUrl: issuePhoto || undefined,
    });
    setIncidentTripId(null);
    setIssueDetail("");
    setIssuePhoto("");
  };

  const submitExpense = (
    e: React.FormEvent,
    bookingId: string,
    tripId: string,
    driverName: string
  ) => {
    e.preventDefault();
    const amt = Number(expAmount);
    if (!amt || amt <= 0) {
      showToast("กรุณาระบุจำนวนเงินให้ถูกต้อง");
      return;
    }
    saveExpense(bookingId, tripId, {
      type: expType,
      date: todayISO(),
      paid: amt,
      billed: amt,
      status: "รอวางบิล",
      receipt: expReceipt || undefined,
      note: `[พขร. ${driverName}] ${expNote.trim()}`.trim(),
    });
    setExpAmount("");
    setExpNote("");
    setExpReceipt("");
  };

  if (!ready) {
    return (
      <div className="py-16 text-center text-slate-500 text-sm">
        กำลังโหลดแอปพนักงานขับรถ...
      </div>
    );
  }

  // LOGIN GATE (unless opened via direct job link from LINE)
  if (!isDirectJobLink && !activeDriver) {
    return (
      <div className="min-h-[80vh] flex flex-col justify-center space-y-5">
        <div className="bg-[#102336] text-white rounded-2xl p-6 shadow-lg text-center space-y-2">
          <div className="h-14 w-14 mx-auto rounded-2xl bg-cyan-500/20 border border-cyan-400/30 flex items-center justify-center text-cyan-300">
            <Smartphone className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-bold">Truck TMS — แอปพนักงานขับรถ</h1>
          <p className="text-xs text-slate-300">
            เข้าสู่ระบบด้วยรหัสพนักงานและ PIN 4 หลัก เพื่อดูเฉพาะงานของตนเอง
          </p>
        </div>

        <form
          onSubmit={handleLogin}
          className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4"
        >
          {loginError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
              {loginError}
            </div>
          )}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              รหัสพนักงานขับรถ (เช่น DRV-001)
            </label>
            <input
              required
              autoCapitalize="characters"
              value={loginCode}
              onChange={(e) => setLoginCode(e.target.value)}
              placeholder="DRV-001"
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base font-mono font-bold text-slate-900 focus:border-[#195c72] focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              รหัส PIN 4 หลัก
            </label>
            <input
              required
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={loginPin}
              onChange={(e) => setLoginPin(e.target.value)}
              placeholder="••••"
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base font-mono tracking-widest text-slate-900 focus:border-[#195c72] focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
            />
          </div>

          <button
            type="submit"
            className="w-full py-3.5 rounded-xl bg-[#195c72] hover:bg-[#134758] text-white text-base font-bold shadow-sm flex items-center justify-center gap-2"
          >
            <Lock className="h-4 w-4" />
            เข้าสู่ระบบคนขับรถ
          </button>

          {activeRole !== "driver" && (
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <div className="text-[11px] text-slate-500 text-center">
                โหมดทดสอบผู้บริหาร/จัดรถ: แตะเลือกรหัสทดสอบ (PIN: <strong>1234</strong>)
              </div>
              <div className="flex flex-wrap justify-center gap-1.5">
                {state.masters.drivers.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      setLoginCode(d.employeeCode || "");
                      setLoginPin("1234");
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-mono font-semibold text-slate-700"
                  >
                    {d.employeeCode} · {d.name.split(" ")[0]}
                  </button>
                ))}
              </div>
              <div className="text-center pt-1">
                <Link
                  href="/dispatch"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#195c72] hover:underline"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  กลับหน้าออฟฟิศ
                </Link>
              </div>
            </div>
          )}
        </form>
      </div>
    );
  }

  const displayDriverName =
    activeDriver?.name || focusedEntry?.trip.driver || "พนักงานขับรถ";
  const displayDriverCode = activeDriver?.employeeCode || "LINE-JOB";

  return (
    <div className="space-y-4 pb-24">
      {/* Top App Bar */}
      <div className="bg-[#102336] text-white rounded-2xl p-4 shadow-md space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-cyan-500/20 border border-cyan-400/30 flex items-center justify-center text-cyan-300 shrink-0">
              <Smartphone className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-200">
                  {displayDriverCode}
                </span>
                <span className="font-bold text-sm truncate">
                  {displayDriverName}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slate-300 mt-0.5">
                {isOnline ? (
                  <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold">
                    <Wifi className="h-3 w-3" />
                    ออนไลน์
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                    <WifiOff className="h-3 w-3" />
                    ออฟไลน์ (เซฟในเครื่อง)
                  </span>
                )}
                {activeDriver?.assignedTractor && (
                  <span>· หัวลาก {activeDriver.assignedTractor}</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {activeRole !== "driver" && (
              <Link
                href="/dispatch"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 font-medium"
              >
                <ArrowLeft className="h-3 w-3" />
                ออฟฟิศ
              </Link>
            )}
            {!isDirectJobLink && (
              <button
                type="button"
                onClick={handleLogout}
                className="p-2 rounded-lg bg-slate-800 hover:bg-rose-900/60 text-slate-300 hover:text-rose-200"
                title="ออกจากระบบ"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {processingPhoto && (
          <div className="rounded-lg bg-cyan-900/60 border border-cyan-500/40 px-3 py-1.5 text-xs text-cyan-200 text-center font-semibold">
            กำลังย่อรูปและปั๊มเวลา + พิกัด GPS...
          </div>
        )}
      </div>

      {/* TAB 1: MY JOBS */}
      {activeTab === "jobs" && (
        <div className="space-y-4">
          {myTrips.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              ยังไม่มีใบงานที่ได้รับมอบหมายในขณะนี้
            </div>
          ) : (
            myTrips.map(({ booking, trip }) => {
              const stageIdx = TRIP_STAGES.indexOf(trip.stage);
              const nextStage =
                stageIdx >= 0 && stageIdx < TRIP_STAGES.length - 1
                  ? TRIP_STAGES[stageIdx + 1]
                  : null;
              const isDone = trip.stage === "คืนตู้";

              const customerRecord = state.masters.customers.find(
                (c) =>
                  c.id === booking.customerRef || c.name === booking.customer
              );
              const mapsUrl =
                customerRecord?.googleMapsUrl ||
                (customerRecord?.latitude && customerRecord?.longitude
                  ? `https://maps.google.com/?q=${customerRecord.latitude},${customerRecord.longitude}`
                  : "");

              const activeWait = (trip.waitingLogs || []).find(
                (w) => !w.endedAt
              );
              const totalWaitMins = (trip.waitingLogs || []).reduce(
                (s, w) => s + Number(w.minutes || 0),
                0
              );
              const photoCount = [
                trip.photos?.container,
                trip.photos?.seal,
                trip.photos?.eir,
                trip.photos?.pod || trip.podImage,
              ].filter(Boolean).length;

              return (
                <div
                  key={trip.id}
                  className={`bg-white rounded-2xl border p-4 shadow-sm space-y-3.5 ${
                    isDone
                      ? "border-emerald-200 bg-emerald-50/20"
                      : "border-slate-200"
                  }`}
                >
                  {/* Trip Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                          {booking.id}
                        </span>
                        <span className="text-xs font-bold px-2 py-0.5 rounded bg-cyan-50 text-cyan-800 border border-cyan-200">
                          {booking.jobType || "Export"}
                        </span>
                        {booking.temperature && (
                          <span className="inline-flex items-center gap-0.5 text-xs font-bold px-2 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200">
                            <Snowflake className="h-3 w-3" />
                            {booking.temperature}°C
                          </span>
                        )}
                      </div>
                      <h2 className="text-xl font-bold text-slate-900 mt-1">
                        {trip.number || "รอระบุเบอร์ตู้"}{" "}
                        <span className="text-xs font-normal text-slate-500">
                          ({trip.size})
                        </span>
                      </h2>
                      <div className="text-sm font-semibold text-slate-700">
                        {booking.customer}
                      </div>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold border shrink-0 ${
                        isDone
                          ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                          : "bg-amber-100 text-amber-900 border-amber-300"
                      }`}
                    >
                      {trip.stage}
                    </span>
                  </div>

                  {/* Route, VGM, Time Slot, Advance & Maps */}
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-700 space-y-1.5">
                    <div className="flex items-center gap-1.5 font-bold text-slate-900 text-sm">
                      <MapPin className="h-4 w-4 text-cyan-700 shrink-0" />
                      <span>{formatRoute(booking) || "—"}</span>
                    </div>
                    {trip.loading && (
                      <div>
                        จุดบรรจุ/ลงของ: <strong>{trip.loading}</strong>{" "}
                        {[trip.district, trip.province].filter(Boolean).join(" ")}
                      </div>
                    )}
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Truck className="h-3.5 w-3.5 text-slate-500" />
                      หัวลาก: <strong>{trip.tractor || "—"}</strong> · หาง:{" "}
                      <strong>{trip.trailer || "—"}</strong>
                      {trip.seal && (
                        <span>
                          · ซีล: <strong>{trip.seal}</strong>
                        </span>
                      )}
                    </div>
                    {(trip.portTimeSlot || trip.vgmKg) && (
                      <div className="flex items-center gap-3 flex-wrap text-cyan-900 font-semibold">
                        {trip.portTimeSlot && (
                          <span>🎫 Time Slot: {trip.portTimeSlot}</span>
                        )}
                        {trip.vgmKg ? (
                          <span>⚖️ VGM: {trip.vgmKg.toLocaleString()} กก.</span>
                        ) : null}
                      </div>
                    )}
                    {booking.cutoffDate && (
                      <div className="text-rose-700 font-bold">
                        ⏰{" "}
                        {booking.jobType === "Import" ? "Free Time" : "Cut-off"}:{" "}
                        {formatThaiDate(booking.cutoffDate)}
                      </div>
                    )}
                    {mapsUrl && (
                      <div className="pt-1">
                        <a
                          href={mapsUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm"
                        >
                          <Navigation className="h-3.5 w-3.5" />
                          เปิดนำทาง Google Maps
                        </a>
                      </div>
                    )}
                  </div>

                  {/* Pre-trip 5-Point Check Banner */}
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs">
                    <div className="flex items-center gap-2">
                      <ClipboardCheck
                        className={`h-4 w-4 ${
                          trip.preTripCheck
                            ? "text-emerald-600"
                            : "text-amber-600"
                        }`}
                      />
                      <div>
                        <div className="font-bold text-slate-800">
                          {trip.preTripCheck
                            ? `ตรวจเช็กก่อนออกรถแล้ว ✓ (ไมล์ ${trip.preTripCheck.startOdometerKm?.toLocaleString() || "—"})`
                            : "เช็กสภาพรถก่อนออกวิ่ง (5 จุด + เลขไมล์)"}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (preCheckTripId === trip.id) {
                          setPreCheckTripId(null);
                        } else {
                          setPreCheckTripId(trip.id);
                          setPreCheckForm({
                            startOdometerKm: String(
                              trip.preTripCheck?.startOdometerKm || ""
                            ),
                            tiresOk: trip.preTripCheck?.tiresOk ?? true,
                            brakesOk: trip.preTripCheck?.brakesOk ?? true,
                            twistLocksOk: trip.preTripCheck?.twistLocksOk ?? true,
                            lightsOk: trip.preTripCheck?.lightsOk ?? true,
                            documentsOk: trip.preTripCheck?.documentsOk ?? true,
                            note: trip.preTripCheck?.note || "",
                          });
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold text-slate-700 shrink-0"
                    >
                      {trip.preTripCheck ? "ดู/แก้ไข" : "เช็กเลย"}
                    </button>
                  </div>

                  {preCheckTripId === trip.id && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        saveTripPreCheck(booking.id, trip.id, {
                          checkedAt: new Date().toISOString(),
                          startOdometerKm:
                            Number(preCheckForm.startOdometerKm) || undefined,
                          tiresOk: preCheckForm.tiresOk,
                          brakesOk: preCheckForm.brakesOk,
                          twistLocksOk: preCheckForm.twistLocksOk,
                          lightsOk: preCheckForm.lightsOk,
                          documentsOk: preCheckForm.documentsOk,
                          note: preCheckForm.note.trim() || undefined,
                        });
                        setPreCheckTripId(null);
                      }}
                      className="rounded-xl border border-cyan-200 bg-cyan-50/40 p-3.5 space-y-2.5 text-xs"
                    >
                      <div className="font-bold text-[#195c72]">
                        เช็กลิสต์ก่อนออกวิ่ง 5 จุด (eDVIR)
                      </div>
                      {(
                        [
                          ["tiresOk", "1. ลมยาง + น็อตล้อ 10/12 ล้อ ปกติ"],
                          ["brakesOk", "2. ระบบเบรก ลมเบรก & สายลมหางพ่วง ปกติ"],
                          ["twistLocksOk", "3. ตัวล็อกตู้ Twist Lock ล็อกสนิททุกจุด"],
                          ["lightsOk", "4. ไฟหน้า/ไฟท้าย/ไฟเลี้ยว/ไฟราวข้าง ปกติ"],
                          ["documentsOk", "5. ใบขับขี่ ท.3 + บัตรท่าเรือ + เอกสารงานครบ"],
                        ] as const
                      ).map(([key, label]) => (
                        <label
                          key={key}
                          className="flex items-center gap-2.5 bg-white rounded-lg border border-slate-200 px-3 py-2 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={preCheckForm[key]}
                            onChange={(e) =>
                              setPreCheckForm((p) => ({
                                ...p,
                                [key]: e.target.checked,
                              }))
                            }
                            className="h-4 w-4 rounded text-[#195c72]"
                          />
                          <span className="font-medium text-slate-800">
                            {label}
                          </span>
                        </label>
                      ))}
                      <input
                        type="number"
                        inputMode="numeric"
                        value={preCheckForm.startOdometerKm}
                        onChange={(e) =>
                          setPreCheckForm((p) => ({
                            ...p,
                            startOdometerKm: e.target.value,
                          }))
                        }
                        placeholder="เลขไมล์เริ่มต้นตอนออกลาน (กม.)"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                      <button
                        type="submit"
                        className="w-full py-2.5 rounded-xl bg-[#195c72] text-white font-bold"
                      >
                        ยืนยันเช็กสภาพรถพร้อมออกวิ่ง ✓
                      </button>
                    </form>
                  )}

                  {/* 5-step Visual Progress */}
                  <div className="grid grid-cols-5 gap-1">
                    {TRIP_STAGES.map((st, idx) => {
                      const active = idx <= stageIdx;
                      return (
                        <div key={st} className="text-center">
                          <div
                            className={`h-2 rounded-full mb-1 ${
                              active ? "bg-[#195c72]" : "bg-slate-200"
                            }`}
                          />
                          <div
                            className={`text-[10px] leading-tight ${
                              idx === stageIdx
                                ? "font-bold text-[#195c72]"
                                : active
                                ? "text-slate-600"
                                : "text-slate-400"
                            }`}
                          >
                            {st}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Big 1-Tap Next Stage Button */}
                  {nextStage ? (
                    <button
                      type="button"
                      onClick={() =>
                        updateTripStage(
                          booking.id,
                          trip.id,
                          nextStage,
                          `พขร. ${displayDriverName}`
                        )
                      }
                      className="w-full py-3.5 px-4 rounded-xl bg-[#195c72] hover:bg-[#134758] active:scale-[0.99] text-white text-base font-bold shadow-sm flex items-center justify-center gap-2 transition-all"
                    >
                      <span>กดแจ้งสถานะ: {nextStage}</span>
                      <ArrowRight className="h-5 w-5" />
                    </button>
                  ) : (
                    <div className="w-full py-3 px-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold flex items-center justify-center gap-2">
                      <CheckCircle2 className="h-5 w-5" />
                      จบงานคืนตู้เรียบร้อยแล้ว
                    </div>
                  )}

                  {/* Quick Field Actions: Waiting Timer, Photos Shortcut, Report Incident */}
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        toggleTripWaitingTimer(
                          booking.id,
                          trip.id,
                          trip.loading || booking.pickupYard
                        )
                      }
                      className={`flex flex-col items-center justify-center gap-1 px-2 py-2.5 rounded-xl border text-[11px] font-bold text-center ${
                        activeWait
                          ? "bg-amber-500 text-white border-amber-600 animate-pulse"
                          : "bg-amber-50 text-amber-900 border-amber-300"
                      }`}
                    >
                      <Timer className="h-4 w-4 shrink-0" />
                      <span>
                        {activeWait
                          ? "หยุดนับรอคิว"
                          : totalWaitMins > 0
                          ? `รอคิว (${totalWaitMins} น.)`
                          : "จับเวลารอคิว"}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTripKey(`${booking.id}::${trip.id}`);
                        setActiveTab("photos");
                      }}
                      className="flex flex-col items-center justify-center gap-1 px-2 py-2.5 rounded-xl border border-cyan-300 bg-cyan-50 text-[11px] font-bold text-cyan-900 text-center"
                    >
                      <Camera className="h-4 w-4 shrink-0" />
                      <span>รูปหลักฐาน ({photoCount}/4)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setIncidentTripId(
                          incidentTripId === trip.id ? null : trip.id
                        )
                      }
                      className="flex flex-col items-center justify-center gap-1 px-2 py-2.5 rounded-xl border border-rose-300 bg-rose-50 text-[11px] font-bold text-rose-700 text-center"
                    >
                      <AlertOctagon className="h-4 w-4 shrink-0" />
                      <span>แจ้งปัญหา</span>
                    </button>
                  </div>

                  {/* Incident Reporting Form */}
                  {incidentTripId === trip.id && (
                    <form
                      onSubmit={(e) =>
                        submitIncident(
                          e,
                          booking.id,
                          trip.id,
                          displayDriverName
                        )
                      }
                      className="rounded-xl border border-rose-200 bg-rose-50/50 p-3.5 space-y-3"
                    >
                      <div className="text-xs font-bold text-rose-800 flex items-center gap-1.5">
                        <AlertOctagon className="h-4 w-4" />
                        แจ้งปัญหาหน้างานส่งตรงถึงฝ่ายจัดรถ
                      </div>
                      <select
                        className="w-full rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                        value={issueType}
                        onChange={(e) =>
                          setIssueType(e.target.value as IncidentType)
                        }
                      >
                        {INCIDENT_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                      <textarea
                        required
                        rows={2}
                        value={issueDetail}
                        onChange={(e) => setIssueDetail(e.target.value)}
                        placeholder="เช่น ยางหลังขวาแตก กม.45, รอคิวเข้าท่าเกิน 3 ชม..."
                        className="w-full rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs text-slate-900"
                      />
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 cursor-pointer">
                          <Camera className="h-3.5 w-3.5 text-rose-600" />
                          {issuePhoto ? "แนบรูปปั๊ม GPS แล้ว ✓" : "ถ่ายรูปประกอบ"}
                          <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            className="hidden"
                            onChange={(e) =>
                              handleWatermarkedGenericPhoto(
                                e.target.files?.[0],
                                `${displayDriverCode} · ปัญหา ${trip.number || booking.id}`,
                                setIssuePhoto
                              )
                            }
                          />
                        </label>
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                        >
                          <Send className="h-3.5 w-3.5" />
                          ส่งแจ้งจัดรถ
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Waiting Queue History */}
                  {(trip.waitingLogs || []).length > 0 && (
                    <div className="rounded-xl bg-amber-50/60 border border-amber-200 p-3 space-y-1 text-[11px] text-amber-950">
                      <div className="font-bold flex items-center gap-1">
                        <Timer className="h-3.5 w-3.5" />
                        บันทึกเวลารอคิวหน้างาน (รวม {totalWaitMins} นาที)
                      </div>
                      {(trip.waitingLogs || []).map((w) => (
                        <div key={w.id} className="flex justify-between">
                          <span>
                            • {w.location || "หน้างาน"} (เริ่ม{" "}
                            {timeFmt.format(new Date(w.startedAt))})
                          </span>
                          <span className="font-bold">
                            {w.endedAt ? `${w.minutes} นาที` : "กำลังนับ..."}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Status Timestamp History */}
                  {trip.statusHistory && trip.statusHistory.length > 0 && (
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1">
                      <div className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        ประวัติเวลาอัปเดตสถานะ
                      </div>
                      {trip.statusHistory.map((h, i) => (
                        <div
                          key={i}
                          className="flex items-center justify-between text-[11px] text-slate-600"
                        >
                          <span>
                            • <strong>{h.stage}</strong>
                          </span>
                          <span className="text-slate-400">
                            {timeFmt.format(new Date(h.timestamp))}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: 4-SLOT WATERMARKED EVIDENCE PHOTOS */}
      {activeTab === "photos" && (
        <div className="space-y-4">
          {!focusedEntry ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              ไม่มีใบงานสำหรับแนบรูปหลักฐาน
            </div>
          ) : (
            <>
              {myTrips.length > 1 && (
                <select
                  value={`${focusedEntry.booking.id}::${focusedEntry.trip.id}`}
                  onChange={(e) => setSelectedTripKey(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-bold text-slate-900"
                >
                  {myTrips.map(({ booking, trip }) => (
                    <option
                      key={`${booking.id}::${trip.id}`}
                      value={`${booking.id}::${trip.id}`}
                    >
                      {booking.id} · {trip.number || "รอระบุตู้"} ({trip.stage})
                    </option>
                  ))}
                </select>
              )}

              <div className="rounded-xl bg-cyan-50 border border-cyan-200 p-3 text-xs text-cyan-900 flex items-start gap-2">
                <ShieldCheck className="h-4 w-4 text-cyan-700 shrink-0 mt-0.5" />
                <span>
                  ทุกรูปจะถูก <strong>ย่อขนาดอัตโนมัติ</strong> และ{" "}
                  <strong>ปั๊มวันเวลา + พิกัด GPS</strong> ลงมุมภาพ เพื่อใช้เป็นหลักฐานป้องกันข้อพิพาท (ส่งแล้วไม่สามารถลบเองได้)
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3">
                {PHOTO_SLOTS.map(({ slot, title, hint }) => {
                  const existingImg =
                    focusedEntry.trip.photos?.[slot] ||
                    (slot === "pod" ? focusedEntry.trip.podImage : undefined);
                  return (
                    <div
                      key={slot}
                      className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-slate-900">
                            {title}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {hint}
                          </div>
                        </div>
                        {existingImg ? (
                          <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                            ส่งแล้ว ✓
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-500 text-[11px] font-semibold">
                            รอถ่ายรูป
                          </span>
                        )}
                      </div>

                      {existingImg && (
                        <img
                          src={existingImg}
                          alt={title}
                          className="w-full max-h-56 object-cover rounded-xl border border-slate-200"
                        />
                      )}

                      <label className="w-full py-2.5 px-4 rounded-xl bg-[#195c72] hover:bg-[#134758] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer">
                        <Camera className="h-4 w-4" />
                        <span>
                          {existingImg ? "ถ่ายรูปอัปเดตใหม่" : `ถ่ายรูป: ${title}`}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          className="hidden"
                          onChange={(e) =>
                            handleWatermarkedSlotPhoto(
                              focusedEntry.booking.id,
                              focusedEntry.trip.id,
                              slot,
                              `${displayDriverCode} · ${focusedEntry.trip.number || focusedEntry.booking.id} · ${title}`,
                              e.target.files?.[0]
                            )
                          }
                        />
                      </label>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 3: EXPENSES & PETTY CASH */}
      {activeTab === "expenses" && (
        <div className="space-y-4">
          {!focusedEntry ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              ไม่มีใบงานสำหรับส่งบิลเบิกค่าใช้จ่าย
            </div>
          ) : (
            <>
              {myTrips.length > 1 && (
                <select
                  value={`${focusedEntry.booking.id}::${focusedEntry.trip.id}`}
                  onChange={(e) => setSelectedTripKey(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-bold text-slate-900"
                >
                  {myTrips.map(({ booking, trip }) => (
                    <option
                      key={`${booking.id}::${trip.id}`}
                      value={`${booking.id}::${trip.id}`}
                    >
                      {booking.id} · {trip.number || "รอระบุตู้"}
                    </option>
                  ))}
                </select>
              )}

              {/* Read-only Petty Cash Summary */}
              {(() => {
                const advance = Number(focusedEntry.trip.driverAdvance || 0);
                const spent = focusedEntry.trip.expenses.reduce(
                  (s, x) => s + Number(x.paid || 0),
                  0
                );
                const diff = advance - spent;
                return (
                  <div className="bg-white rounded-2xl border border-amber-200 p-4 shadow-sm grid grid-cols-3 gap-2 text-center">
                    <div>
                      <div className="text-[11px] text-slate-500">
                        เงินทดรองที่รับมา
                      </div>
                      <div className="text-base font-bold text-slate-900 mt-0.5">
                        ฿{formatMoney(advance)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">
                        บิลที่ส่งแล้ว
                      </div>
                      <div className="text-base font-bold text-cyan-800 mt-0.5">
                        ฿{formatMoney(spent)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">
                        {diff >= 0 ? "เงินทอนคืนบริษัท" : "เบิกเพิ่ม"}
                      </div>
                      <div
                        className={`text-base font-bold mt-0.5 ${
                          diff > 0
                            ? "text-amber-700"
                            : diff < 0
                            ? "text-rose-700"
                            : "text-emerald-700"
                        }`}
                      >
                        ฿{formatMoney(Math.abs(diff))}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Submit New Receipt Form */}
              <form
                onSubmit={(e) =>
                  submitExpense(
                    e,
                    focusedEntry.booking.id,
                    focusedEntry.trip.id,
                    displayDriverName
                  )
                }
                className="bg-white rounded-2xl border border-emerald-200 p-4 shadow-sm space-y-3"
              >
                <div className="text-sm font-bold text-emerald-900 flex items-center gap-1.5">
                  <Receipt className="h-4 w-4" />
                  ส่งบิลค่าใช้จ่ายหน้างานเข้าบัญชี
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <select
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-900"
                    value={expType}
                    onChange={(e) => setExpType(e.target.value as ExpenseType)}
                  >
                    {EXPENSE_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    inputMode="decimal"
                    required
                    min={1}
                    step="0.01"
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    placeholder="จำนวนเงิน (บาท) *"
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-bold text-slate-900"
                  />
                </div>
                <input
                  type="text"
                  value={expNote}
                  onChange={(e) => setExpNote(e.target.value)}
                  placeholder="หมายเหตุ เช่น บิลท่าเรือ B4, ด่านมอเตอร์เวย์"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs text-slate-900"
                />
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer">
                    <Camera className="h-4 w-4 text-emerald-700" />
                    {expReceipt ? "แนบรูปใบเสร็จแล้ว ✓" : "ถ่ายรูปใบเสร็จ"}
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={(e) =>
                        handleWatermarkedGenericPhoto(
                          e.target.files?.[0],
                          `${displayDriverCode} · บิล${expType}`,
                          setExpReceipt
                        )
                      }
                    />
                  </label>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                  >
                    <Send className="h-3.5 w-3.5" />
                    ส่งบิลให้บัญชี
                  </button>
                </div>
              </form>

              {/* Submitted Receipts List (Read-only, cannot delete) */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2">
                <div className="text-xs font-bold text-slate-700">
                  รายการบิลที่ส่งเข้าระบบแล้ว ({focusedEntry.trip.expenses.length})
                </div>
                {focusedEntry.trip.expenses.length === 0 ? (
                  <div className="text-xs text-slate-400 text-center py-4">
                    ยังไม่มีรายการบิลที่ส่งในตู้นี้
                  </div>
                ) : (
                  focusedEntry.trip.expenses.map((ex) => (
                    <div
                      key={ex.id}
                      className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                    >
                      <div>
                        <div className="font-bold text-slate-900">{ex.type}</div>
                        <div className="text-[11px] text-slate-500">
                          {formatThaiDate(ex.date)} {ex.note ? `· ${ex.note}` : ""}
                        </div>
                      </div>
                      <div className="font-bold text-emerald-700 shrink-0 ml-2">
                        ฿{formatMoney(ex.paid)}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 4: MY TRIP EARNINGS (Driver's Own Only!) */}
      {activeTab === "earnings" && (
        <div className="space-y-4">
          <div className="bg-gradient-to-br from-[#102336] to-[#195c72] text-white rounded-2xl p-5 shadow-md space-y-1">
            <div className="text-xs text-cyan-200">
              สรุปค่าเที่ยวสะสมของฉัน ({displayDriverCode})
            </div>
            <div className="text-3xl font-bold">
              ฿{formatMoney(myEarnings.total)}
            </div>
            <div className="text-[11px] text-slate-300">
              จากทั้งหมด {myEarnings.lines.length} เที่ยว / ขาวิ่ง (ยังไม่รวมเงินเดือนฐานและโบนัส)
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2.5">
            <div className="text-xs font-bold text-slate-800">
              รายละเอียดค่าเที่ยวรายใบงาน
            </div>
            {myEarnings.lines.length === 0 ? (
              <div className="text-xs text-slate-400 text-center py-6">
                ยังไม่มีรายการค่าเที่ยวที่บันทึกไว้
              </div>
            ) : (
              myEarnings.lines.map((line, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900">
                      {line.bookingId} · {line.containerNo}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {line.role} · {formatThaiDate(line.date)}
                    </div>
                  </div>
                  <div className="font-bold text-sm text-emerald-700 shrink-0">
                    +฿{formatMoney(line.fee)}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Bottom 4-Tab Thumb-Zone Bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 shadow-[0_-4px_16px_rgba(15,23,42,0.08)]">
        <div className="max-w-md mx-auto grid grid-cols-4">
          {(
            [
              ["jobs", "งานของฉัน", Truck],
              ["photos", "รูปหลักฐาน", Camera],
              ["expenses", "บิลเบิก", Receipt],
              ["earnings", "ค่าเที่ยว", Wallet],
            ] as const
          ).map(([id, label, Icon]) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex flex-col items-center justify-center py-2.5 gap-1 text-[11px] font-bold transition-colors ${
                  active
                    ? "text-[#195c72] bg-cyan-50/70 border-t-2 border-[#195c72]"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export default function DriverMobilePortalPage() {
  return (
    <Suspense
      fallback={
        <div className="py-16 text-center text-slate-500 text-sm">
          กำลังโหลดแอปพนักงานขับรถ...
        </div>
      }
    >
      <DriverAppContent />
    </Suspense>
  );
}
