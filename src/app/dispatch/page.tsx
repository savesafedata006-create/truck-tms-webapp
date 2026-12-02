"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  Search,
  Truck,
  UserCheck,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Check,
  X,
  Snowflake,
  ArrowRight,
  Clock,
  ShieldAlert,
  Printer,
} from "lucide-react";
import { useTMS } from "@/components/TMSProvider";
import {
  buildDriverLineMessage,
  formatRoute,
  formatThaiDate,
  getCutoffUrgency,
  todayISO,
} from "@/lib/calculations";
import {
  evaluateDriverCandidates,
  type DriverMatchRecommendation,
} from "@/lib/matcher";
import {
  TRIP_STAGES,
  type Booking,
  type ContainerTrip,
  type TripStage,
} from "@/types/tms";

interface JobRow {
  booking: Booking;
  trip: ContainerTrip;
}

export default function DispatchSchedulePage() {
  const {
    state,
    ready,
    saveTrip,
    updateTripStage,
    resolveTripIncident,
    emergencySwapTractor,
    showToast,
  } = useTMS();
  const [now, setNow] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"ALL" | "UNASSIGNED" | "IN_TRANSIT" | TripStage>("ALL");
  const [selectedRow, setSelectedRow] = useState<JobRow | null>(null);
  const [chosenTrailer, setChosenTrailer] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [smartMatchEnabled, setSmartMatchEnabled] = useState(true);
  const [compactMode, setCompactMode] = useState(true);
  const [swapTarget, setSwapTarget] = useState<{
    booking: Booking;
    trip: ContainerTrip;
    incidentId?: string;
  } | null>(null);
  const [swapForm, setSwapForm] = useState({
    handoverLocation: "",
    driverAFee: 450,
    markTractorAMaintenance: true,
    driverBRef: "",
    driverBName: "",
    driverBPhone: "",
    tractorB: "",
    driverBFee: 750,
  });

  useEffect(() => {
    setNow(todayISO());
    try {
      const saved = window.localStorage.getItem("truck-tms-smart-match");
      if (saved === "off") setSmartMatchEnabled(false);
    } catch {
      // ignore
    }
  }, []);

  const toggleSmartMatch = () => {
    setSmartMatchEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(
          "truck-tms-smart-match",
          next ? "on" : "off"
        );
      } catch {
        // ignore
      }
      showToast(
        next
          ? "เปิดโหมดแนะนำคนขับอัตโนมัติแล้ว"
          : "ปิดโหมดแนะนำแล้ว (จัดคิวเองแบบปกติ)"
      );
      return next;
    });
  };

  const allRows = useMemo<JobRow[]>(() => {
    const rows: JobRow[] = [];
    for (const b of state.jobs) {
      for (const c of b.containers) {
        rows.push({ booking: b, trip: c });
      }
    }
    // Sort: Unassigned & urgent cutoff first, then active, then returned
    return rows.sort((a, b) => {
      const aDone = a.trip.stage === "คืนตู้" ? 2 : a.trip.driver ? 1 : 0;
      const bDone = b.trip.stage === "คืนตู้" ? 2 : b.trip.driver ? 1 : 0;
      if (aDone !== bDone) return aDone - bDone;
      return (a.booking.cutoffDate || "9999").localeCompare(
        b.booking.cutoffDate || "9999"
      );
    });
  }, [state.jobs]);

  const bookingsMissingContainers = useMemo(
    () =>
      state.jobs.filter((b) => b.containers.length < Number(b.quantity || 1)),
    [state.jobs]
  );

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allRows.filter(({ booking, trip }) => {
      if (filter === "UNASSIGNED" && (trip.driver || trip.stage === "คืนตู้")) return false;
      if (filter === "IN_TRANSIT" && (!trip.driver || trip.stage === "คืนตู้")) return false;
      if (
        filter !== "ALL" &&
        filter !== "UNASSIGNED" &&
        filter !== "IN_TRANSIT" &&
        trip.stage !== filter
      ) {
        return false;
      }
      if (!q) return true;
      const hay = [
        booking.id,
        booking.customer,
        booking.pickupYard,
        booking.returnYard,
        trip.number,
        trip.driver,
        trip.tractor,
        trip.trailer,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [allRows, filter, query]);

  const stats = useMemo(() => {
    const unassigned = allRows.filter(
      (r) => !r.trip.driver && r.trip.stage !== "คืนตู้"
    ).length;
    const inTransit = allRows.filter((r) =>
      ["รับตู้แล้ว", "ถึงหน้างาน", "กำลังวิ่ง"].includes(r.trip.stage)
    ).length;
    const returned = allRows.filter((r) => r.trip.stage === "คืนตู้").length;

    const busyDrivers = new Set(
      allRows
        .filter((r) =>
          ["รับตู้แล้ว", "ถึงหน้างาน", "กำลังวิ่ง"].includes(r.trip.stage)
        )
        .flatMap((r) => [r.trip.driverRef, r.trip.driver].filter(Boolean))
    );
    const availableDrivers = state.masters.drivers.filter(
      (d) =>
        (d.driverStatus || "พร้อมวิ่งงาน") === "พร้อมวิ่งงาน" &&
        !busyDrivers.has(d.id) &&
        !busyDrivers.has(d.name)
    ).length;

    return { unassigned, inTransit, returned, availableDrivers };
  }, [allRows, state.masters.drivers]);

  const trailers = useMemo(
    () => state.masters.vehicles.filter((v) => v.vehicleType === "หางพ่วง"),
    [state.masters.vehicles]
  );

  const candidates = useMemo<DriverMatchRecommendation[]>(() => {
    if (!selectedRow) return [];
    return evaluateDriverCandidates(
      selectedRow.booking,
      selectedRow.trip,
      state,
      now
    );
  }, [selectedRow, state, now]);

  const handleAssignCandidate = (rec: DriverMatchRecommendation) => {
    if (!selectedRow) return;
    const { booking, trip } = selectedRow;
    const { id: _id, expenses: _exp, cost: _cost, ...rest } = trip;
    void _id;
    void _exp;
    void _cost;

    saveTrip(
      booking.id,
      {
        ...rest,
        driverRef: rec.driver.id,
        driver: rec.driver.name,
        driverPhone: rec.driver.phone || rest.driverPhone || "",
        tractor: rec.suggestedTractor || rest.tractor || "",
        trailer: chosenTrailer || rec.suggestedTrailer || rest.trailer || "",
        stage: trip.stage === "รอบรรจุ" ? "กำลังวิ่ง" : trip.stage,
      },
      trip.id
    );
    showToast(
      `จับคู่ ${rec.driver.name} (${rec.suggestedTractor || "ไม่ระบุหัวลาก"}) ให้ตู้ ${trip.number || booking.id} แล้ว`
    );
    setSelectedRow(null);
  };

  const copyLine = async (booking: Booking, trip: ContainerTrip) => {
    try {
      await navigator.clipboard.writeText(buildDriverLineMessage(booking, trip));
      setCopiedId(trip.id);
      showToast("คัดลอกข้อความส่ง LINE คนขับแล้ว");
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      showToast("ไม่สามารถคัดลอกข้อความได้");
    }
  };

  if (!ready) {
    return (
      <div className="py-16 text-center text-slate-500 text-sm">
        กำลังโหลดตารางจ๊อบงาน...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            ตารางจ๊อบงาน & จัดคิวคนขับ
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {smartMatchEnabled
              ? "โหมดแนะนำเปิดอยู่ — ระบบช่วยจัดอันดับและแนะนำคนขับที่เหมาะสมให้คุณตัดสินใจเลือก"
              : "โหมดจัดคิวเอง — เลือกจ่ายคนขับ หัวลาก และหางพ่วงได้เองตามต้องการ"}
          </p>
        </div>

        {/* Toggle Switch for Smart Match Recommendation */}
        <button
          type="button"
          onClick={toggleSmartMatch}
          className={`inline-flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border text-sm font-semibold shadow-sm transition-colors ${
            smartMatchEnabled
              ? "bg-cyan-50 border-cyan-300 text-cyan-900 hover:bg-cyan-100"
              : "bg-white border-slate-300 text-slate-700 hover:bg-slate-50"
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            <Sparkles
              className={`h-4 w-4 ${
                smartMatchEnabled ? "text-cyan-600" : "text-slate-400"
              }`}
            />
            โหมดแนะนำคนขับ
          </span>
          <span
            className={`px-2 py-0.5 rounded-full text-xs font-bold ${
              smartMatchEnabled
                ? "bg-cyan-600 text-white"
                : "bg-slate-200 text-slate-600"
            }`}
          >
            {smartMatchEnabled ? "เปิด (ON)" : "ปิด (OFF)"}
          </span>
        </button>
      </div>

      {/* Compact Clickable KPIs (Click to Filter!) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <button
          type="button"
          onClick={() => setFilter(filter === "UNASSIGNED" ? "ALL" : "UNASSIGNED")}
          className={`text-left bg-white rounded-xl border p-3 shadow-sm transition-all ${
            filter === "UNASSIGNED"
              ? "border-rose-500 ring-2 ring-rose-500/20 bg-rose-50/40"
              : "border-slate-200 hover:border-rose-300"
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span>🔴 ตู้รอจ่ายคนขับ</span>
            <Clock className="h-3.5 w-3.5 text-rose-500" />
          </div>
          <div className="text-xl font-extrabold text-rose-700 mt-0.5">
            {stats.unassigned}{" "}
            <span className="text-[11px] font-normal text-slate-500">ตู้</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilter(filter === "IN_TRANSIT" ? "ALL" : "IN_TRANSIT")}
          className={`text-left bg-white rounded-xl border p-3 shadow-sm transition-all ${
            filter === "IN_TRANSIT"
              ? "border-sky-500 ring-2 ring-sky-500/20 bg-sky-50/40"
              : "border-slate-200 hover:border-sky-300"
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span>🚚 กำลังวิ่งงาน</span>
            <Truck className="h-3.5 w-3.5 text-sky-600" />
          </div>
          <div className="text-xl font-extrabold text-sky-700 mt-0.5">
            {stats.inTransit}{" "}
            <span className="text-[11px] font-normal text-slate-500">ตู้</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilter(filter === "คืนตู้" ? "ALL" : "คืนตู้")}
          className={`text-left bg-white rounded-xl border p-3 shadow-sm transition-all ${
            filter === "คืนตู้"
              ? "border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/40"
              : "border-slate-200 hover:border-emerald-300"
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span>✅ คืนตู้เรียบร้อย</span>
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
          </div>
          <div className="text-xl font-extrabold text-emerald-700 mt-0.5">
            {stats.returned}{" "}
            <span className="text-[11px] font-normal text-slate-500">ตู้</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilter("ALL")}
          className="text-left bg-white rounded-xl border border-slate-200 hover:border-cyan-300 p-3 shadow-sm transition-all"
        >
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span>👤 พขร. ว่างพร้อมรับงาน</span>
            <UserCheck className="h-3.5 w-3.5 text-cyan-700" />
          </div>
          <div className="text-xl font-extrabold text-slate-900 mt-0.5">
            {stats.availableDrivers}{" "}
            <span className="text-[11px] font-normal text-slate-500">
              / {state.masters.drivers.length} คน
            </span>
          </div>
        </button>
      </div>

      {/* Live Driver Incident Alerts Banner */}
      {(() => {
        const openAlerts = allRows.flatMap(({ booking, trip }) =>
          (trip.incidents || [])
            .filter((inc) => !inc.resolved)
            .map((inc) => ({ booking, trip, inc }))
        );
        if (openAlerts.length === 0) return null;
        return (
          <div className="rounded-2xl border border-rose-300 bg-rose-50 p-4 space-y-2.5">
            <div className="text-sm font-bold text-rose-800 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-rose-600" />
              แจ้งเตือนปัญหาหน้างานจากพนักงานขับรถ ({openAlerts.length} เคส)
            </div>
            <div className="space-y-2">
              {openAlerts.map(({ booking, trip, inc }) => (
                <div
                  key={inc.id}
                  className="bg-white rounded-xl border border-rose-200 p-3 flex items-start justify-between gap-3 flex-wrap text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="font-bold text-rose-700">
                      🚨 {inc.issueType} · {booking.id} ({trip.number || "ตู้"}) — พขร.{" "}
                      {inc.reportedBy}
                    </div>
                    <div className="text-slate-800">{inc.detail}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setSwapTarget({ booking, trip, incidentId: inc.id });
                        setSwapForm({
                          handoverLocation: inc.detail.slice(0, 60),
                          driverAFee: 450,
                          markTractorAMaintenance: true,
                          driverBRef: "",
                          driverBName: "",
                          driverBPhone: "",
                          tractorB: "",
                          driverBFee: 750,
                        });
                      }}
                      className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
                    >
                      🔄 สลับหัวลากส่งต่อ พขร. B
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        resolveTripIncident(booking.id, trip.id, inc.id)
                      }
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                    >
                      รับทราบ / แก้ไขแล้ว
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {/* Bookings that still need container rows created */}
      {bookingsMissingContainers.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="text-xs text-amber-900">
            <strong>มีบุ๊กกิ้งที่ยังลงข้อมูลตู้ไม่ครบจำนวน:</strong>{" "}
            {bookingsMissingContainers
              .map(
                (b) =>
                  `${b.id} (${b.containers.length}/${b.quantity} ตู้)`
              )
              .join(" · ")}
          </div>
          <Link
            href={`/bookings/${encodeURIComponent(bookingsMissingContainers[0].id)}/trips/new`}
            className="inline-flex items-center gap-1 text-xs font-bold text-amber-900 hover:underline shrink-0"
          >
            ไปลงข้อมูลตู้เพิ่ม <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* Search & Clean 4-Tab Filter */}
      <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ค้นหาเลขบุ๊กกิ้ง, ลูกค้า, เบอร์ตู้, คนขับ หรือทะเบียนรถ..."
            className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2 text-sm text-slate-900 focus:border-[#195c72] focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
          />
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              ["ALL", `ทั้งหมด (${allRows.length})`],
              ["UNASSIGNED", `รอจ่ายรถ (${stats.unassigned})`],
              ["IN_TRANSIT", `กำลังวิ่ง (${stats.inTransit})`],
              ["คืนตู้", `คืนตู้แล้ว (${stats.returned})`],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setFilter(val)}
              className={`px-3 py-2 rounded-lg text-xs font-bold border transition-colors ${
                filter === val
                  ? "bg-[#195c72] text-white border-[#195c72]"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Job Schedule Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className={`w-full text-left ${compactMode ? "text-xs [&_td]:!py-2 [&_th]:!py-2" : "text-sm"}`}>
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">บุ๊กกิ้ง / กำหนดเวลา</th>
                <th className="px-4 py-3">ลูกค้า & เส้นทาง</th>
                <th className="px-4 py-3">ตู้คอนเทนเนอร์</th>
                <th className="px-4 py-3">สถานะ</th>
                <th className="px-4 py-3">คนขับ / หัวลาก / หาง</th>
                <th className="px-4 py-3 text-right">จัดคิว / ส่งงาน</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    ไม่พบรายการจ๊อบงานตามเงื่อนไขที่เลือก
                  </td>
                </tr>
              ) : (
                filteredRows.map(({ booking, trip }) => {
                  const cutoff =
                    trip.stage !== "คืนตู้"
                      ? getCutoffUrgency(booking.cutoffDate, now)
                      : null;
                  const deadlineLabel =
                    booking.jobType === "Import" ? "Free Time" : "Cut-off";

                  return (
                    <tr
                      key={trip.id}
                      className={`transition-colors ${
                        !trip.driver
                          ? "bg-rose-50/35 hover:bg-rose-50/70"
                          : trip.stage === "คืนตู้"
                          ? "bg-emerald-50/20 hover:bg-emerald-50/40"
                          : "hover:bg-slate-50/70"
                      }`}
                    >
                      <td className="px-4 py-3 align-top">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <Link
                            href={`/bookings/${encodeURIComponent(booking.id)}`}
                            className="font-mono text-xs font-bold text-[#195c72] hover:underline"
                          >
                            {booking.id}
                          </Link>
                          <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                            {booking.jobType || "Export"}
                          </span>
                        </div>
                        {booking.cutoffDate && (
                          <div
                            className={`text-[11px] mt-1 font-semibold ${
                              cutoff?.level === "overdue"
                                ? "text-rose-600"
                                : cutoff?.level === "soon"
                                ? "text-amber-700"
                                : "text-slate-500"
                            }`}
                          >
                            {deadlineLabel}: {formatThaiDate(booking.cutoffDate)}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3 align-top">
                        <div className="font-semibold text-slate-900">
                          {booking.customer}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {formatRoute(booking) || "—"}
                        </div>
                      </td>

                      <td className="px-4 py-3 align-top">
                        <div className="font-semibold text-slate-900">
                          {trip.number || "(ยังไม่ระบุเบอร์ตู้)"}
                        </div>
                        <div className="text-xs text-slate-500 flex items-center gap-1.5 flex-wrap mt-0.5">
                          <span>{booking.containerSize || trip.size}</span>
                          {booking.temperature && (
                            <span className="inline-flex items-center gap-0.5 text-sky-700 font-semibold">
                              <Snowflake className="h-3 w-3" />
                              {booking.temperature}°C
                              {booking.ventilationValue
                                ? ` · Vent ${booking.ventilationValue}${booking.ventilationUnit || "%"}`
                                : ""}
                            </span>
                          )}
                          {booking.needGenset && (
                            <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 text-[10px] font-bold">
                              Genset
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3 align-top">
                        <div className="space-y-1.5">
                          <select
                            aria-label="เปลี่ยนสถานะตู้"
                            value={trip.stage}
                            onChange={(e) =>
                              updateTripStage(
                                booking.id,
                                trip.id,
                                e.target.value as TripStage,
                                "ฝ่ายจัดรถ"
                              )
                            }
                            className={`rounded-lg px-2 py-1 text-xs font-bold border focus:outline-none cursor-pointer ${
                              trip.stage === "คืนตู้"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : trip.stage === "กำลังวิ่ง"
                                ? "bg-sky-50 text-sky-700 border-sky-200"
                                : trip.stage === "ถึงหน้างาน"
                                ? "bg-purple-50 text-purple-700 border-purple-200"
                                : trip.stage === "รับตู้แล้ว"
                                ? "bg-amber-50 text-amber-800 border-amber-200"
                                : "bg-rose-50 text-rose-700 border-rose-200"
                            }`}
                          >
                            {TRIP_STAGES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                          {(() => {
                            const idx = TRIP_STAGES.indexOf(trip.stage);
                            const nextStage =
                              idx >= 0 && idx < TRIP_STAGES.length - 1
                                ? TRIP_STAGES[idx + 1]
                                : null;
                            if (!nextStage) return null;
                            return (
                              <div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateTripStage(
                                      booking.id,
                                      trip.id,
                                      nextStage,
                                      "ฝ่ายจัดรถ"
                                    )
                                  }
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#195c72] hover:underline"
                                >
                                  ขั้นถัดไป: {nextStage} →
                                </button>
                              </div>
                            );
                          })()}
                          {trip.statusHistory && trip.statusHistory.length > 0 && (
                            <div className="text-[10px] text-slate-400">
                              อัปเดตล่าสุด:{" "}
                              {new Intl.DateTimeFormat("th-TH", {
                                timeZone: "Asia/Bangkok",
                                hour: "2-digit",
                                minute: "2-digit",
                              }).format(
                                new Date(
                                  trip.statusHistory[
                                    trip.statusHistory.length - 1
                                  ].timestamp
                                )
                              )}{" "}
                              น.
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3 align-top">
                        {trip.driver ? (
                          <div className="space-y-0.5">
                            <div className="font-semibold text-slate-900">
                              {trip.driver}
                            </div>
                            <div className="text-xs text-slate-500">
                              {[trip.tractor, trip.trailer]
                                .filter(Boolean)
                                .join(" / ") || "ยังไม่ระบุรถ"}
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-1">
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              รอจัดคนขับ
                            </span>
                            {smartMatchEnabled && (() => {
                              const top = evaluateDriverCandidates(
                                booking,
                                trip,
                                state,
                                now
                              ).find((r) => r.eligible);
                              if (!top) return null;
                              return (
                                <div className="text-[11px] text-cyan-800 bg-cyan-50 border border-cyan-200 rounded px-2 py-0.5 w-fit">
                                  💡 แนะนำ: <strong>{top.driver.name}</strong> ({top.score}/100)
                                </div>
                              );
                            })()}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3 align-top text-right">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          {trip.stage !== "คืนตู้" && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedRow({ booking, trip });
                                setChosenTrailer(trip.trailer || "");
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#195c72] hover:bg-[#134758] text-white text-xs font-semibold"
                            >
                              {smartMatchEnabled && (
                                <Sparkles className="h-3.5 w-3.5" />
                              )}
                              {smartMatchEnabled
                                ? trip.driver
                                  ? "ดูคำแนะนำ/เปลี่ยน"
                                  : "ดูคำแนะนำ & จ่ายงาน"
                                : trip.driver
                                ? "เปลี่ยนคนขับ"
                                : "เลือกจ่ายงาน"}
                            </button>
                          )}
                          {trip.driver && (
                            <button
                              type="button"
                              onClick={() => copyLine(booking, trip)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#06C755] hover:bg-[#05b04b] text-white text-xs font-semibold"
                            >
                              {copiedId === trip.id ? (
                                <Check className="h-3.5 w-3.5" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                              LINE
                            </button>
                          )}
                          <Link
                            href={`/print?booking=${encodeURIComponent(booking.id)}&trip=${encodeURIComponent(trip.id)}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            title="พิมพ์ใบงานคนขับ A4"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            ใบงาน
                          </Link>
                          <Link
                            href={`/bookings/${encodeURIComponent(booking.id)}/trips/${encodeURIComponent(trip.id)}`}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            รายละเอียด
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Emergency Tractor Swap Modal */}
      {swapTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!swapForm.driverBName.trim() || !swapForm.tractorB.trim()) return;
              emergencySwapTractor(
                swapTarget.booking.id,
                swapTarget.trip.id,
                {
                  incidentId: swapTarget.incidentId,
                  handoverLocation:
                    swapForm.handoverLocation.trim() || "จุดรถเสีย",
                  driverAFee: Number(swapForm.driverAFee) || 0,
                  markTractorAMaintenance: swapForm.markTractorAMaintenance,
                  driverBRef: swapForm.driverBRef || undefined,
                  driverBName: swapForm.driverBName.trim(),
                  driverBPhone: swapForm.driverBPhone || undefined,
                  tractorB: swapForm.tractorB.trim(),
                  driverBFee: Number(swapForm.driverBFee) || 0,
                }
              );
              setSwapTarget(null);
            }}
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  🔄 สลับหัวลากฉุกเฉิน (ส่งต่องานให้ พขร. B)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {swapTarget.booking.id} · {swapTarget.trip.number || "ตู้"} · เดิม:{" "}
                  <strong>{swapTarget.trip.driver || "—"}</strong> (
                  {swapTarget.trip.tractor || "—"})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSwapTarget(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  จุดจอดเสีย / จุดรับช่วงต่อหางพ่วง *
                </label>
                <input
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  value={swapForm.handoverLocation}
                  onChange={(e) =>
                    setSwapForm((p) => ({
                      ...p,
                      handoverLocation: e.target.value,
                    }))
                  }
                  placeholder="เช่น มอเตอร์เวย์ กม.45 ขาเข้าแหลมฉบัง"
                />
              </div>

              <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3 space-y-2">
                <div className="font-bold text-amber-900">
                  1. ปิดขาของ พขร. เดิม ({swapTarget.trip.driver || "A"})
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    ค่าเที่ยวที่จ่ายให้ พขร. เดิม (บาท)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="50"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5"
                    value={swapForm.driverAFee}
                    onChange={(e) =>
                      setSwapForm((p) => ({
                        ...p,
                        driverAFee: Number(e.target.value),
                      }))
                    }
                  />
                </div>
                <label className="inline-flex items-center gap-2 font-semibold text-amber-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={swapForm.markTractorAMaintenance}
                    onChange={(e) =>
                      setSwapForm((p) => ({
                        ...p,
                        markTractorAMaintenance: e.target.checked,
                      }))
                    }
                  />
                  เปลี่ยนสถานะหัวลาก {swapTarget.trip.tractor || "เดิม"} เป็น &ldquo;ซ่อมบำรุง&rdquo; อัตโนมัติ
                </label>
              </div>

              <div className="rounded-xl bg-cyan-50/70 border border-cyan-200 p-3 space-y-2">
                <div className="font-bold text-cyan-900">
                  2. เปิดขาใหม่ให้ พขร. B รับช่วงต่อ (หางเดิม: {swapTarget.trip.trailer || "—"})
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      เลือก พขร. B *
                    </label>
                    <select
                      required
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                      value={swapForm.driverBRef}
                      onChange={(e) => {
                        const d = state.masters.drivers.find(
                          (x) => x.id === e.target.value
                        );
                        setSwapForm((p) => ({
                          ...p,
                          driverBRef: e.target.value,
                          driverBName: d?.name || "",
                          driverBPhone: d?.phone || "",
                          tractorB: d?.assignedTractor || p.tractorB,
                        }));
                      }}
                    >
                      <option value="">-- เลือก พขร. B --</option>
                      {state.masters.drivers.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} {d.assignedTractor ? `(${d.assignedTractor})` : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      หัวลากคันใหม่ (B) *
                    </label>
                    <input
                      required
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                      value={swapForm.tractorB}
                      onChange={(e) =>
                        setSwapForm((p) => ({ ...p, tractorB: e.target.value }))
                      }
                      placeholder="เช่น 70-5678 ชลบุรี"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    ค่าเที่ยวที่จ่ายให้ พขร. B (บาท)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="50"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5"
                    value={swapForm.driverBFee}
                    onChange={(e) =>
                      setSwapForm((p) => ({
                        ...p,
                        driverBFee: Number(e.target.value),
                      }))
                    }
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSwapTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#195c72] hover:bg-[#134758] text-white text-xs font-semibold"
              >
                ยืนยันสลับหัว & บันทึกแบ่งค่าเที่ยว
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Smart Matching Recommendation Modal */}
      {selectedRow && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  {smartMatchEnabled && (
                    <Sparkles className="h-5 w-5 text-cyan-600" />
                  )}
                  <h2 className="text-lg font-bold text-slate-900">
                    {smartMatchEnabled
                      ? "คำแนะนำจับคู่คนขับ (เลือกยืนยันเอง)"
                      : "เลือกจ่ายงานคนขับ & หางพ่วง"}
                  </h2>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  {selectedRow.booking.id} ·{" "}
                  {selectedRow.trip.number || "ตู้ใหม่"} (
                  {selectedRow.trip.size}) · {selectedRow.booking.customer} ·{" "}
                  {formatRoute(selectedRow.booking)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRow(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {/* Optional Trailer override */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-700">
                  หางพ่วงที่จะจับคู่ (เว้นว่าง = ให้ระบบเลือกหางว่างให้อัตโนมัติ):
                </label>
                <select
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 sm:w-52"
                  value={chosenTrailer}
                  onChange={(e) => setChosenTrailer(e.target.value)}
                >
                  <option value="">-- อัตโนมัติ (หางว่าง) --</option>
                  {trailers.map((t) => (
                    <option key={t.id} value={t.name}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Ranked Candidates */}
              <div className="space-y-3">
                {candidates.map((rec, idx) => (
                  <div
                    key={rec.driver.id}
                    className={`rounded-xl border p-4 transition-all ${
                      rec.eligible
                        ? idx === 0
                          ? "border-cyan-400 bg-cyan-50/40"
                          : "border-slate-200 bg-white"
                        : "border-slate-200 bg-slate-50/80 opacity-70"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          {smartMatchEnabled && rec.eligible && idx === 0 && (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-cyan-600 text-white">
                              ⭐ แนะนำอันดับ 1
                            </span>
                          )}
                          <span className="font-bold text-slate-900">
                            {rec.driver.name}
                          </span>
                          {rec.driver.employeeCode && (
                            <span className="font-mono text-xs text-slate-500">
                              ({rec.driver.employeeCode})
                            </span>
                          )}
                        </div>

                        {rec.eligible ? (
                          smartMatchEnabled ? (
                            <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                              {rec.reasons.map((r, i) => (
                                <span
                                  key={i}
                                  className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200"
                                >
                                  ✓ {r}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <div className="mt-1 text-xs text-slate-500">
                              หัวลากประจำ: {rec.suggestedTractor || "—"} · เที่ยววิ่งสะสม {rec.totalTrips} เที่ยว
                            </div>
                          )
                        ) : (
                          <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                            {rec.disqualifiedReasons.map((r, i) => (
                              <span
                                key={i}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200"
                              >
                                <ShieldAlert className="h-3 w-3" />
                                {r}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-3">
                        {smartMatchEnabled && rec.eligible && (
                          <div className="text-right">
                            <div className="text-xs text-slate-500">
                              คะแนนแนะนำ
                            </div>
                            <div className="text-lg font-bold text-[#195c72]">
                              {rec.score}
                              <span className="text-xs font-normal text-slate-400">
                                /100
                              </span>
                            </div>
                          </div>
                        )}
                        <button
                          type="button"
                          disabled={!rec.eligible}
                          onClick={() => handleAssignCandidate(rec)}
                          className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                            rec.eligible
                              ? "bg-[#195c72] hover:bg-[#134758] text-white"
                              : "bg-slate-200 text-slate-500 cursor-not-allowed"
                          }`}
                        >
                          {rec.eligible ? "เลือกจ่ายงาน" : "ไม่พร้อม"}
                        </button>
                      </div>
                    </div>

                    {smartMatchEnabled && rec.eligible && (
                      <div className="mt-2.5 pt-2 border-t border-slate-100 text-[11px] text-slate-500 flex flex-wrap gap-x-4 gap-y-1">
                        <span>คิวยุติธรรม: {rec.breakdown.fairQueue}/35</span>
                        <span>โซน/ขากลับ: {rec.breakdown.proximity}/30</span>
                        <span>ความชำนาญ: {rec.breakdown.familiarity}/20</span>
                        <span>หัวลากพร้อม: {rec.breakdown.tractorReady}/15</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
