"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Truck,
  Wrench,
  CalendarDays,
  AlertTriangle,
  Plus,
  Trash2,
  X,
  CheckCircle2,
  ShieldAlert,
  Gauge,
} from "lucide-react";
import { useTMS } from "@/components/TMSProvider";
import { BookingQuickViewModal } from "@/components/BookingQuickViewModal";
import {
  formatMoney,
  formatThaiDate,
  offsetDay,
  todayISO,
} from "@/lib/calculations";
import type { Booking, ContainerTrip } from "@/types/tms";

type FleetTab = "TIMELINE" | "MAINTENANCE";
type VehicleTypeFilter = "ALL" | "หัวลาก" | "หางพ่วง";

function daysUntil(dateStr?: string): number | null {
  if (!dateStr) return null;
  const clean = dateStr.slice(0, 10);
  const target = new Date(clean + "T00:00:00Z").getTime();
  const now = new Date(todayISO() + "T00:00:00Z").getTime();
  if (Number.isNaN(target)) return null;
  return Math.round((target - now) / (1000 * 60 * 60 * 24));
}

export default function FleetPage() {
  const {
    state,
    ready,
    activeRole,
    addVehicleMaintenance,
    deleteVehicleMaintenance,
    showToast,
  } = useTMS();

  const [activeTab, setActiveTab] = useState<FleetTab>("TIMELINE");
  const [typeFilter, setTypeFilter] = useState<VehicleTypeFilter>("ALL");
  const [quickBookingId, setQuickBookingId] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  const [maintForm, setMaintForm] = useState({
    vehicleId: "",
    date: todayISO(),
    garage: "",
    description: "",
    cost: 0,
    odometerKm: "",
  });

  // 7-day rolling window starting yesterday (-1 .. +5)
  const timelineDays = useMemo(() => {
    const today = todayISO();
    return [-1, 0, 1, 2, 3, 4, 5].map((off) => {
      const iso = offsetDay(off);
      return {
        iso,
        isToday: iso === today,
        label: formatThaiDate(iso),
      };
    });
  }, []);

  const vehicles = useMemo(() => {
    return state.masters.vehicles.filter((v) => {
      if (typeFilter === "ALL") return true;
      return (v.vehicleType || "หัวลาก") === typeFilter;
    });
  }, [state.masters.vehicles, typeFilter]);

  // Map trips onto vehicles (by tractor or trailer plate/name match)
  const vehicleAssignments = useMemo(() => {
    const map = new Map<
      string,
      Array<{ booking: Booking; trip: ContainerTrip; date: string }>
    >();
    const allVehicles = state.masters.vehicles;
    for (const v of allVehicles) map.set(v.id, []);

    for (const job of state.jobs) {
      if (job.cancelled) continue;
      for (const trip of job.containers) {
        const tripDate =
          (trip.pickup || job.plannedPickup || "").slice(0, 10) || todayISO();
        for (const v of allVehicles) {
          const vKeys = [v.name, v.plateNo, v.fleetCode]
            .filter(Boolean)
            .map((s) => String(s).trim().toLowerCase());
          const tTractor = (trip.tractor || "").trim().toLowerCase();
          const tTrailer = (trip.trailer || "").trim().toLowerCase();
          if (
            (tTractor && vKeys.some((k) => tTractor.includes(k) || k.includes(tTractor))) ||
            (tTrailer && vKeys.some((k) => tTrailer.includes(k) || k.includes(tTrailer)))
          ) {
            map.get(v.id)?.push({ booking: job, trip, date: tripDate });
          }
        }
      }
    }
    return map;
  }, [state.masters.vehicles, state.jobs]);

  // Fleet KPIs & Maintenance / Expiry Alerts
  const fleetStats = useMemo(() => {
    const all = state.masters.vehicles;
    let readyCount = 0;
    let repairCount = 0;
    let totalMaintCost = 0;
    const alerts: Array<{
      vehicleId: string;
      vehicleName: string;
      kind: string;
      detail: string;
      urgent: boolean;
    }> = [];
    const allLogs: Array<{
      vehicleId: string;
      vehicleName: string;
      vehicleType: string;
      id: string;
      date: string;
      garage: string;
      description: string;
      cost: number;
      odometerKm?: number;
    }> = [];

    for (const v of all) {
      if (v.vehicleStatus === "ซ่อมบำรุง") repairCount++;
      else readyCount++;

      // Check Tax / 6m Inspection / Insurance expiry within 30 days
      const checks: Array<{ label: string; date?: string }> = [
        { label: "ภาษี/พ.ร.บ.", date: v.taxExpiry },
        { label: "ตรวจสภาพ 6 เดือน (ตรอ.)", date: v.inspection6mExpiry },
        { label: "ประกันภัยรถ", date: v.insuranceExpiry },
      ];
      for (const chk of checks) {
        const d = daysUntil(chk.date);
        if (d !== null && d <= 30) {
          alerts.push({
            vehicleId: v.id,
            vehicleName: v.plateNo || v.name,
            kind: chk.label,
            detail:
              d < 0
                ? `หมดอายุแล้ว ${Math.abs(d)} วัน (${formatThaiDate(chk.date)})`
                : `เหลืออีก ${d} วัน (${formatThaiDate(chk.date)})`,
            urgent: d <= 7,
          });
        }
      }

      // Check Odometer vs Next Service KM
      if (
        v.odometerKm &&
        v.nextServiceKm &&
        v.nextServiceKm - v.odometerKm <= 2500
      ) {
        const rem = v.nextServiceKm - v.odometerKm;
        alerts.push({
          vehicleId: v.id,
          vehicleName: v.plateNo || v.name,
          kind: "เช็กระยะ PM",
          detail:
            rem <= 0
              ? `เกินระยะเช็ก ${Math.abs(rem).toLocaleString()} กม.`
              : `เหลืออีก ${rem.toLocaleString()} กม. (ครบ ${v.nextServiceKm.toLocaleString()} กม.)`,
          urgent: rem <= 500,
        });
      }

      for (const log of v.maintenanceLogs || []) {
        totalMaintCost += Number(log.cost || 0);
        allLogs.push({
          vehicleId: v.id,
          vehicleName: v.plateNo || v.name,
          vehicleType: v.vehicleType || "หัวลาก",
          ...log,
        });
      }
    }

    allLogs.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    alerts.sort((a, b) => Number(b.urgent) - Number(a.urgent));

    return {
      total: all.length,
      readyCount,
      repairCount,
      totalMaintCost,
      alerts,
      allLogs,
    };
  }, [state.masters.vehicles]);

  const handleAddMaintenance = (e: React.FormEvent) => {
    e.preventDefault();
    if (!maintForm.vehicleId || !maintForm.description.trim()) return;
    addVehicleMaintenance(maintForm.vehicleId, {
      date: maintForm.date || todayISO(),
      garage: maintForm.garage.trim() || "อู่ภายใน / ศูนย์บริการ",
      description: maintForm.description.trim(),
      cost: Number(maintForm.cost) || 0,
      odometerKm: maintForm.odometerKm ? Number(maintForm.odometerKm) : undefined,
    });
    showToast("บันทึกประวัติซ่อมบำรุง / PM เรียบร้อยแล้ว ✓");
    setMaintForm({
      vehicleId: "",
      date: todayISO(),
      garage: "",
      description: "",
      cost: 0,
      odometerKm: "",
    });
    setShowAddModal(false);
  };

  if (!ready) {
    return (
      <div className="py-16 text-center text-slate-500 text-sm">
        กำลังโหลด...
      </div>
    );
  }

  return (
    <div className="max-w-[1600px] mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            ปฏิทินคิวรถ &amp; ซ่อมบำรุง PM/CM (Fleet Center)
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            เช็กคิววิ่งหัวลาก–หางพ่วงแบบปฏิทิน 7 วัน พร้อมแจ้งเตือนเช็กระยะ PM / ภาษี และประวัติค่าซ่อมรายคัน
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Link
            href="/masters/vehicles"
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs sm:text-sm font-semibold text-slate-700"
          >
            จัดการทะเบียนรถ
          </Link>
          <button
            type="button"
            onClick={() => {
              setMaintForm((p) => ({
                ...p,
                vehicleId: p.vehicleId || state.masters.vehicles[0]?.id || "",
              }));
              setShowAddModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#195c72] hover:bg-[#134758] text-white text-xs sm:text-sm font-bold shadow-sm"
          >
            <Plus className="h-4 w-4" />
            บันทึกซ่อมบำรุง / PM
          </button>
        </div>
      </div>

      {/* 4 Clean KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>รถพร้อมวิ่งทั้งหมด</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-emerald-700 mt-1.5 tabular-nums">
            {fleetStats.readyCount}{" "}
            <span className="text-xs font-medium text-slate-400">
              / {fleetStats.total} คัน
            </span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>กำลังซ่อมบำรุง</span>
            <Wrench className="h-4 w-4 text-rose-500" />
          </div>
          <div className="text-2xl font-bold text-rose-600 mt-1.5 tabular-nums">
            {fleetStats.repairCount}{" "}
            <span className="text-xs font-medium text-slate-400">คัน</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>แจ้งเตือน PM / ภาษี / ประกัน</span>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold text-amber-700 mt-1.5 tabular-nums">
            {fleetStats.alerts.length}{" "}
            <span className="text-xs font-medium text-slate-400">รายการ</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>ค่าซ่อมบำรุงสะสม</span>
            <Gauge className="h-4 w-4 text-cyan-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">
            ฿{formatMoney(fleetStats.totalMaintCost)}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center justify-between gap-3 flex-wrap border-b border-slate-200 pb-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("TIMELINE")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-colors ${
              activeTab === "TIMELINE"
                ? "bg-[#195c72] text-white shadow-sm"
                : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
            }`}
          >
            <CalendarDays className="h-4 w-4" />
            ปฏิทินคิวรถ 7 วัน ({fleetStats.total})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("MAINTENANCE")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-colors ${
              activeTab === "MAINTENANCE"
                ? "bg-[#195c72] text-white shadow-sm"
                : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
            }`}
          >
            <Wrench className="h-4 w-4" />
            ซ่อมบำรุง PM/CM &amp; เตือนเอกสาร ({fleetStats.allLogs.length})
          </button>
        </div>

        {activeTab === "TIMELINE" && (
          <div className="flex items-center gap-1.5">
            {(["ALL", "หัวลาก", "หางพ่วง"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                  typeFilter === t
                    ? "bg-slate-900 text-white"
                    : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                }`}
              >
                {t === "ALL" ? "รถทั้งหมด" : t}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* TAB 1: 7-DAY VEHICLE UTILIZATION TIMELINE */}
      {activeTab === "TIMELINE" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-xs text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <tr>
                  <th className="px-4 py-3 w-[220px] whitespace-nowrap sticky left-0 z-10 bg-slate-50 border-r border-slate-200">
                    รถหัวลาก / หางพ่วง
                  </th>
                  {timelineDays.map((d) => (
                    <th
                      key={d.iso}
                      className={`px-2.5 py-3 text-center whitespace-nowrap border-r border-slate-100 ${
                        d.isToday ? "bg-cyan-50 text-[#195c72] font-bold" : ""
                      }`}
                    >
                      <div>{d.label}</div>
                      {d.isToday && (
                        <span className="text-[10px] font-extrabold text-[#195c72]">
                          วันนี้
                        </span>
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vehicles.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-4 py-10 text-center text-slate-400"
                    >
                      ยังไม่มีข้อมูลรถในทะเบียน
                    </td>
                  </tr>
                ) : (
                  vehicles.map((v) => {
                    const assigned = vehicleAssignments.get(v.id) || [];
                    const isRepair = v.vehicleStatus === "ซ่อมบำรุง";
                    return (
                      <tr key={v.id} className="hover:bg-slate-50/50">
                        <td className="px-4 py-3 sticky left-0 z-10 bg-white border-r border-slate-200 align-top">
                          <div className="flex items-center gap-1.5">
                            <Truck className="h-3.5 w-3.5 text-[#195c72] shrink-0" />
                            <span className="font-bold text-slate-900 whitespace-nowrap">
                              {v.plateNo || v.name}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold">
                              {v.vehicleType || "หัวลาก"}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5 truncate max-w-[190px]">
                            {v.brandModel || v.trailerType || v.name}
                          </div>
                          <div className="mt-1">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                isRepair
                                  ? "bg-rose-100 text-rose-700"
                                  : assigned.some((a) => a.trip.stage !== "คืนตู้")
                                  ? "bg-sky-100 text-sky-700"
                                  : "bg-emerald-100 text-emerald-700"
                              }`}
                            >
                              {isRepair
                                ? "ซ่อมบำรุง"
                                : assigned.some((a) => a.trip.stage !== "คืนตู้")
                                ? "มีคิววิ่งงาน"
                                : "ว่างพร้อมวิ่ง"}
                            </span>
                          </div>
                        </td>

                        {timelineDays.map((d) => {
                          const dayTrips = assigned.filter(
                            (a) => a.date === d.iso
                          );
                          const hasConflict = dayTrips.length > 1;
                          return (
                            <td
                              key={d.iso}
                              className={`px-2 py-2 align-top border-r border-slate-100 ${
                                d.isToday ? "bg-cyan-50/30" : ""
                              }`}
                            >
                              {isRepair && d.isToday ? (
                                <div className="rounded-lg bg-rose-50 border border-rose-200 px-2 py-1.5 text-[11px] font-bold text-rose-700 text-center">
                                  🔧 ซ่อมบำรุง
                                </div>
                              ) : dayTrips.length === 0 ? (
                                <div className="text-center text-slate-200 py-2">
                                  —
                                </div>
                              ) : (
                                <div className="space-y-1.5">
                                  {hasConflict && (
                                    <div className="text-[10px] font-bold text-rose-600 flex items-center gap-0.5">
                                      <AlertTriangle className="h-3 w-3" />
                                      คิวซ้อน {dayTrips.length} งาน
                                    </div>
                                  )}
                                  {dayTrips.map(({ booking, trip }) => (
                                    <button
                                      key={trip.id}
                                      type="button"
                                      onClick={() =>
                                        setQuickBookingId(booking.id)
                                      }
                                      className={`w-full text-left rounded-lg border px-2 py-1.5 transition-colors ${
                                        trip.stage === "คืนตู้"
                                          ? "bg-emerald-50 border-emerald-200 hover:bg-emerald-100"
                                          : "bg-sky-50 border-sky-200 hover:bg-sky-100"
                                      }`}
                                    >
                                      <div className="font-mono font-bold text-[#195c72] text-[11px] whitespace-nowrap">
                                        {booking.id}
                                      </div>
                                      <div className="text-[10px] text-slate-700 truncate max-w-[110px]">
                                        {booking.customer}
                                      </div>
                                      <div className="text-[10px] font-semibold text-slate-500 mt-0.5">
                                        {trip.stage}
                                      </div>
                                    </button>
                                  ))}
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: MAINTENANCE PM/CM & EXPIRY ALERTS */}
      {activeTab === "MAINTENANCE" && (
        <div className="space-y-5">
          {/* Expiry & PM Alerts */}
          {fleetStats.alerts.length > 0 && (
            <div className="bg-amber-50/80 border border-amber-200 rounded-2xl p-4 space-y-2.5">
              <div className="text-xs sm:text-sm font-bold text-amber-900 flex items-center gap-1.5">
                <ShieldAlert className="h-4 w-4 text-amber-600" />
                แจ้งเตือนรถใกล้ครบกำหนดเช็กระยะ PM / ภาษี / ตรอ. / ประกัน ({fleetStats.alerts.length} รายการ)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {fleetStats.alerts.map((al, i) => (
                  <div
                    key={`${al.vehicleId}-${i}`}
                    className={`rounded-xl border px-3 py-2.5 bg-white text-xs flex items-center justify-between gap-2 ${
                      al.urgent ? "border-rose-300" : "border-amber-200"
                    }`}
                  >
                    <div>
                      <div className="font-bold text-slate-900">
                        {al.vehicleName}{" "}
                        <span className="text-slate-400 font-normal">
                          • {al.kind}
                        </span>
                      </div>
                      <div
                        className={`text-[11px] font-semibold mt-0.5 ${
                          al.urgent ? "text-rose-600" : "text-amber-700"
                        }`}
                      >
                        {al.detail}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Maintenance Log Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                ประวัติซ่อมบำรุงรถทั้งหมด (PM / CM) — เชื่อมหักต้นทุนในรายงานกำไรรายคันอัตโนมัติ
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[740px] text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <tr>
                    <th className="px-4 py-3 whitespace-nowrap">วันที่</th>
                    <th className="px-4 py-3 whitespace-nowrap">ทะเบียนรถ</th>
                    <th className="px-4 py-3 whitespace-nowrap">อู่ / ศูนย์บริการ</th>
                    <th className="px-4 py-3">รายการซ่อม / เปลี่ยนอะไหล่</th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">เลขไมล์ (กม.)</th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">ค่าใช้จ่าย</th>
                    <th className="px-3 py-3 text-right whitespace-nowrap">ลบ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {fleetStats.allLogs.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-10 text-center text-slate-400 text-sm"
                      >
                        ยังไม่มีประวัติซ่อมบำรุง — กดปุ่ม &ldquo;บันทึกซ่อมบำรุง / PM&rdquo; ด้านบนเพื่อเพิ่มรายการแรก
                      </td>
                    </tr>
                  ) : (
                    fleetStats.allLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                          {formatThaiDate(log.date)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="font-bold text-slate-900">
                            {log.vehicleName}
                          </span>
                          <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">
                            {log.vehicleType}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                          {log.garage}
                        </td>
                        <td className="px-4 py-3 text-slate-800">
                          {log.description}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums text-slate-600">
                          {log.odometerKm
                            ? log.odometerKm.toLocaleString()
                            : "—"}
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-rose-700 whitespace-nowrap tabular-nums">
                          ฿{formatMoney(log.cost)}
                        </td>
                        <td className="px-3 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              deleteVehicleMaintenance(log.vehicleId, log.id);
                              showToast("ลบรายการซ่อมบำรุงแล้ว");
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                            title="ลบรายการ"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Add Maintenance Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-[100] bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setShowAddModal(false)}
        >
          <form
            onSubmit={handleAddMaintenance}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="font-bold text-slate-900 flex items-center gap-2">
                <Wrench className="h-4 w-4 text-[#195c72]" />
                บันทึกซ่อมบำรุง / เช็กระยะ PM
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-5 space-y-3.5 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  เลือกรถหัวลาก / หางพ่วง *
                </label>
                <select
                  required
                  value={maintForm.vehicleId}
                  onChange={(e) =>
                    setMaintForm((p) => ({ ...p, vehicleId: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">— เลือกรถ —</option>
                  {state.masters.vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.plateNo || v.name} ({v.vehicleType || "หัวลาก"})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    วันที่ซ่อม / เช็กระยะ
                  </label>
                  <input
                    type="date"
                    value={maintForm.date}
                    onChange={(e) =>
                      setMaintForm((p) => ({ ...p, date: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    เลขไมล์ ณ วันซ่อม (กม.)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={maintForm.odometerKm}
                    onChange={(e) =>
                      setMaintForm((p) => ({ ...p, odometerKm: e.target.value }))
                    }
                    placeholder="เช่น 185000"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  อู่ / ศูนย์บริการ
                </label>
                <input
                  value={maintForm.garage}
                  onChange={(e) =>
                    setMaintForm((p) => ({ ...p, garage: e.target.value }))
                  }
                  placeholder="เช่น ศูนย์ฮีโน่ แหลมฉบัง / อู่ช่างสมศักดิ์"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  รายการซ่อม / เปลี่ยนอะไหล่ *
                </label>
                <input
                  required
                  value={maintForm.description}
                  onChange={(e) =>
                    setMaintForm((p) => ({ ...p, description: e.target.value }))
                  }
                  placeholder="เช่น ถ่ายน้ำมันเครื่อง+กรอง, เปลี่ยนยาง 2 เส้น, ซ่อมลมเบรก"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ค่าใช้จ่ายรวม (บาท) *
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  step="0.01"
                  value={maintForm.cost || ""}
                  onChange={(e) =>
                    setMaintForm((p) => ({ ...p, cost: Number(e.target.value) }))
                  }
                  placeholder="0.00"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#195c72] hover:bg-[#134758] text-white text-xs font-bold"
              >
                บันทึกรายการ
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Booking Quick-View Popup */}
      <BookingQuickViewModal
        booking={
          quickBookingId
            ? state.jobs.find((x) => x.id === quickBookingId) || null
            : null
        }
        activeRole={activeRole}
        onClose={() => setQuickBookingId(null)}
      />
    </div>
  );
}
