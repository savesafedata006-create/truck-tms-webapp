"use client";

import React, { Suspense, useMemo, useState } from "react";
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
  Download,
  AlertOctagon,
  Navigation,
  Send,
  ArrowLeft,
  Receipt,
} from "lucide-react";
import { useTMS } from "@/components/TMSProvider";
import {
  EXPENSE_TYPES,
  INCIDENT_TYPES,
  TRIP_STAGES,
  type ExpenseType,
  type IncidentType,
  type TripStage,
} from "@/types/tms";
import {
  formatMoney,
  formatRoute,
  formatThaiDate,
  todayISO,
} from "@/lib/calculations";

const timeFmt = new Intl.DateTimeFormat("th-TH", {
  timeZone: "Asia/Bangkok",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

function DriverAppContent() {
  const searchParams = useSearchParams();
  const {
    state,
    ready,
    updateTripStage,
    reportTripIncident,
    saveExpense,
    showToast,
  } = useTMS();

  const linkBookingId = searchParams.get("booking") || "";
  const linkTripId = searchParams.get("trip") || "";
  const isDirectJobLink = Boolean(linkBookingId && linkTripId);

  const [selectedDriverId, setSelectedDriverId] = useState<string>("");
  const [incidentTripId, setIncidentTripId] = useState<string | null>(null);
  const [issueType, setIssueType] = useState<IncidentType>(INCIDENT_TYPES[0]);
  const [issueDetail, setIssueDetail] = useState("");
  const [issuePhoto, setIssuePhoto] = useState("");

  const [expenseTripId, setExpenseTripId] = useState<string | null>(null);
  const [expType, setExpType] = useState<ExpenseType>("ค่าผ่านท่า");
  const [expAmount, setExpAmount] = useState<string>("");
  const [expNote, setExpNote] = useState("");
  const [expReceipt, setExpReceipt] = useState("");

  const activeDriver = useMemo(() => {
    if (!selectedDriverId && state.masters.drivers.length > 0) {
      return state.masters.drivers[0];
    }
    return state.masters.drivers.find((d) => d.id === selectedDriverId);
  }, [selectedDriverId, state.masters.drivers]);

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
        if (c.driverRef === activeDriver.id || c.driver === activeDriver.name) {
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

  const handlePodUpload = (
    bookingId: string,
    tripId: string,
    currentStage: TripStage,
    driverName: string,
    file?: File
  ) => {
    if (!file) return;
    if (file.size > 900 * 1024) {
      showToast("รูปภาพต้องขนาดไม่เกิน 900 KB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      updateTripStage(
        bookingId,
        tripId,
        currentStage,
        `พขร. ${driverName} (แนบรูป e-POD)`,
        String(reader.result || "")
      );
    };
    reader.readAsDataURL(file);
  };

  const handleIssuePhoto = (file?: File) => {
    if (!file) return;
    if (file.size > 900 * 1024) {
      showToast("รูปภาพประกอบต้องขนาดไม่เกิน 900 KB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setIssuePhoto(String(reader.result || ""));
    reader.readAsDataURL(file);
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
      reportedBy: driverName || "พนักงานขับรถ",
      photoDataUrl: issuePhoto || undefined,
    });
    setIncidentTripId(null);
    setIssueDetail("");
    setIssuePhoto("");
  };

  const handleExpensePhoto = (file?: File) => {
    if (!file) return;
    if (file.size > 900 * 1024) {
      showToast("รูปใบเสร็จต้องขนาดไม่เกิน 900 KB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setExpReceipt(String(reader.result || ""));
    reader.readAsDataURL(file);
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
    setExpenseTripId(null);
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

  return (
    <div className="space-y-4">
      {/* Clean Mobile App Header (No Office Sidebar!) */}
      <div className="bg-[#102336] text-white rounded-2xl p-4 shadow-md space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-cyan-500/20 border border-cyan-400/30 flex items-center justify-center text-cyan-300">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold leading-tight">
                Truck TMS — เวอร์ชันพนักงานขับรถ
              </h1>
              <p className="text-[11px] text-slate-300">
                {isDirectJobLink
                  ? `ใบงานเฉพาะเที่ยว ${linkBookingId}`
                  : "ดูรายละเอียดงาน • อัปเดตสถานะ • ส่งรูป EIR/POD • แจ้งปัญหา"}
              </p>
            </div>
          </div>
          <Link
            href="/dispatch"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-300 font-medium shrink-0"
          >
            <ArrowLeft className="h-3 w-3" />
            ออฟฟิศ
          </Link>
        </div>

        {!isDirectJobLink && (
          <div>
            <label className="block text-[11px] text-slate-300 mb-1">
              เข้าใช้งานในชื่อพนักงานขับรถ:
            </label>
            <select
              value={activeDriver?.id || ""}
              onChange={(e) => setSelectedDriverId(e.target.value)}
              className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-white font-semibold focus:outline-none focus:border-cyan-400"
            >
              {state.masters.drivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.employeeCode ? `[${d.employeeCode}] ` : ""}
                  {d.name} {d.assignedTractor ? `(${d.assignedTractor})` : ""}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Trip Cards */}
      {myTrips.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          ไม่พบใบงานที่ได้รับมอบหมาย
        </div>
      ) : (
        <div className="space-y-4">
          {myTrips.map(({ booking, trip }) => {
            const stageIdx = TRIP_STAGES.indexOf(trip.stage);
            const nextStage =
              stageIdx >= 0 && stageIdx < TRIP_STAGES.length - 1
                ? TRIP_STAGES[stageIdx + 1]
                : null;
            const isDone = trip.stage === "คืนตู้";
            const driverName = trip.driver || activeDriver?.name || "พขร.";

            const customerRecord = state.masters.customers.find(
              (c) =>
                c.id === booking.customerRef || c.name === booking.customer
            );
            const mapsUrl =
              customerRecord?.googleMapsUrl ||
              (customerRecord?.latitude && customerRecord?.longitude
                ? `https://maps.google.com/?q=${customerRecord.latitude},${customerRecord.longitude}`
                : "");

            const openIncidents = (trip.incidents || []).filter(
              (i) => !i.resolved
            );

            return (
              <div
                key={trip.id}
                className={`bg-white rounded-2xl border p-4 sm:p-5 shadow-sm space-y-4 ${
                  isDone
                    ? "border-emerald-200 bg-emerald-50/20"
                    : "border-slate-200"
                }`}
              >
                {/* Header */}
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
                    <h2 className="text-xl font-bold text-slate-900 mt-1.5">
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

                {/* Route, Seal, Vehicle & Google Maps Navigation */}
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-700 space-y-1.5">
                  <div className="flex items-center gap-1.5 font-bold text-slate-900 text-sm">
                    <MapPin className="h-4 w-4 text-cyan-700 shrink-0" />
                    <span>{formatRoute(booking) || "—"}</span>
                  </div>
                  {trip.loading && (
                    <div>
                      โรงงาน/จุดบรรจุ: <strong>{trip.loading}</strong>{" "}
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
                  {booking.cutoffDate && (
                    <div className="text-rose-700 font-bold">
                      ⏰ กำหนด{" "}
                      {booking.jobType === "Import" ? "Free Time" : "Cut-off"}:{" "}
                      {formatThaiDate(booking.cutoffDate)}
                    </div>
                  )}
                  {(trip.portTimeSlot || trip.vgmKg) && (
                    <div className="flex items-center gap-3 flex-wrap text-cyan-900 font-semibold">
                      {trip.portTimeSlot && (
                        <span>🎫 Time Slot ท่าเรือ: {trip.portTimeSlot}</span>
                      )}
                      {trip.vgmKg ? (
                        <span>⚖️ VGM: {trip.vgmKg.toLocaleString()} กก.</span>
                      ) : null}
                    </div>
                  )}
                  {Number(trip.driverAdvance || 0) > 0 && (
                    <div className="text-amber-800 font-semibold">
                      💵 เงินทดรองหน้างาน: ฿{formatMoney(trip.driverAdvance)} ·
                      ส่งบิลแล้ว ฿
                      {formatMoney(
                        trip.expenses.reduce((s, x) => s + Number(x.paid || 0), 0)
                      )}
                    </div>
                  )}
                  {mapsUrl && (
                    <div className="pt-1.5">
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                        เปิดนำทาง Google Maps ไปลูกค้า
                      </a>
                    </div>
                  )}
                </div>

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
                        `พขร. ${driverName}`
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

                {/* Action Row: Upload EIR/POD + Submit Expense Receipt + Report Incident */}
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <label className="flex flex-col items-center justify-center gap-1 px-2 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-bold text-slate-800 cursor-pointer text-center">
                    <Camera className="h-4 w-4 text-cyan-700 shrink-0" />
                    <span>{trip.podImage ? "เปลี่ยน EIR/POD" : "ถ่าย EIR / POD"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={(e) =>
                        handlePodUpload(
                          booking.id,
                          trip.id,
                          trip.stage,
                          driverName,
                          e.target.files?.[0]
                        )
                      }
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      setIncidentTripId(null);
                      setExpenseTripId(
                        expenseTripId === trip.id ? null : trip.id
                      );
                    }}
                    className="flex flex-col items-center justify-center gap-1 px-2 py-2.5 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-[11px] font-bold text-emerald-800 text-center"
                  >
                    <Receipt className="h-4 w-4 shrink-0" />
                    <span>ส่งบิลเบิก ({trip.expenses.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setExpenseTripId(null);
                      setIncidentTripId(
                        incidentTripId === trip.id ? null : trip.id
                      );
                    }}
                    className="flex flex-col items-center justify-center gap-1 px-2 py-2.5 rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 text-[11px] font-bold text-rose-700 text-center"
                  >
                    <AlertOctagon className="h-4 w-4 shrink-0" />
                    <span>แจ้งปัญหา</span>
                  </button>
                </div>

                {/* Expense Receipt Submission Form */}
                {expenseTripId === trip.id && (
                  <form
                    onSubmit={(e) =>
                      submitExpense(e, booking.id, trip.id, driverName)
                    }
                    className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 space-y-3"
                  >
                    <div className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                      <Receipt className="h-4 w-4" />
                      ส่งบิลค่าใช้จ่ายหน้างานเข้าฝ่ายบัญชีอัตโนมัติ
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        className="rounded-lg border border-emerald-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900"
                        value={expType}
                        onChange={(e) =>
                          setExpType(e.target.value as ExpenseType)
                        }
                      >
                        {EXPENSE_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        required
                        min={1}
                        step="0.01"
                        value={expAmount}
                        onChange={(e) => setExpAmount(e.target.value)}
                        placeholder="จำนวนเงิน (บาท) *"
                        className="rounded-lg border border-emerald-200 bg-white px-2.5 py-2 text-xs text-slate-900"
                      />
                    </div>
                    <input
                      type="text"
                      value={expNote}
                      onChange={(e) => setExpNote(e.target.value)}
                      placeholder="หมายเหตุ เช่น บิลท่าเรือ B4, ด่านมอเตอร์เวย์, ค่าน้ำมันปั๊ม ปตท."
                      className="w-full rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs text-slate-900"
                    />
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 cursor-pointer">
                        <Camera className="h-3.5 w-3.5 text-emerald-700" />
                        {expReceipt ? "แนบรูปบิลแล้ว ✓" : "ถ่ายรูปใบเสร็จ"}
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          className="hidden"
                          onChange={(e) => handleExpensePhoto(e.target.files?.[0])}
                        />
                      </label>
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                      >
                        <Send className="h-3.5 w-3.5" />
                        ส่งบิลให้บัญชี
                      </button>
                    </div>
                  </form>
                )}

                {trip.expenses.length > 0 && (
                  <div className="rounded-xl bg-emerald-50/40 border border-emerald-200/80 p-3 space-y-1.5">
                    <div className="text-[11px] font-bold text-emerald-900">
                      บิลค่าใช้จ่ายที่ส่งแล้ว ({trip.expenses.length} รายการ · รวม{" "}
                      {formatMoney(
                        trip.expenses.reduce((s, x) => s + Number(x.paid || 0), 0)
                      )}
                      )
                    </div>
                    {trip.expenses.map((ex) => (
                      <div
                        key={ex.id}
                        className="flex items-center justify-between text-xs bg-white rounded-lg border border-emerald-100 px-2.5 py-1.5"
                      >
                        <span className="text-slate-700">
                          <strong>{ex.type}</strong>{" "}
                          {ex.note && (
                            <span className="text-slate-500">· {ex.note}</span>
                          )}
                        </span>
                        <span className="font-bold text-emerald-800 shrink-0 ml-2">
                          {formatMoney(ex.paid)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {trip.podImage && (
                  <div className="text-center">
                    <a
                      href={trip.podImage}
                      download={`POD-${trip.number || booking.id}.jpg`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                    >
                      <Download className="h-3.5 w-3.5" />
                      มีรูปใบ EIR / POD แนบไว้แล้ว (แตะเพื่อดู/โหลด)
                    </a>
                  </div>
                )}

                {/* Incident Reporting Form */}
                {incidentTripId === trip.id && (
                  <form
                    onSubmit={(e) =>
                      submitIncident(e, booking.id, trip.id, driverName)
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
                      placeholder="พิมพ์รายละเอียดสั้นๆ เช่น รอคิวเข้าท่าแหลมฉบัง 3 ชม., ยางหลังขวาแตก กม.45..."
                      className="w-full rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs text-slate-900"
                    />
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 cursor-pointer">
                        <Camera className="h-3.5 w-3.5 text-rose-600" />
                        {issuePhoto ? "แนบรูปแล้ว ✓" : "ถ่ายรูปประกอบ (ถ้ามี)"}
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          className="hidden"
                          onChange={(e) => handleIssuePhoto(e.target.files?.[0])}
                        />
                      </label>
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                      >
                        <Send className="h-3.5 w-3.5" />
                        ส่งแจ้งออฟฟิศ
                      </button>
                    </div>
                  </form>
                )}

                {/* Reported Incidents List */}
                {(trip.incidents || []).length > 0 && (
                  <div className="rounded-xl bg-rose-50/40 border border-rose-200/80 p-3 space-y-2">
                    <div className="text-[11px] font-bold text-rose-800">
                      รายการแจ้งปัญหา ({openIncidents.length} รอแก้ไข)
                    </div>
                    {(trip.incidents || []).map((inc) => (
                      <div
                        key={inc.id}
                        className="text-xs bg-white rounded-lg border border-rose-100 p-2.5 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-rose-700">
                            {inc.issueType}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              inc.resolved
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-rose-100 text-rose-800"
                            }`}
                          >
                            {inc.resolved ? "ออฟฟิศแก้ไขแล้ว" : "รอตรวจสอบ"}
                          </span>
                        </div>
                        <div className="text-slate-700">{inc.detail}</div>
                        <div className="text-[10px] text-slate-400">
                          {timeFmt.format(new Date(inc.timestamp))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Timestamp History */}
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
                          • <strong>{h.stage}</strong>{" "}
                          {h.by ? `(${h.by})` : ""}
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
          })}
        </div>
      )}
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
