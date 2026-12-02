"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  History,
  Truck,
  Wrench,
  Users,
  Calendar,
  MapPin,
  ExternalLink,
  Search,
} from "lucide-react";
import { useTMS } from "@/components/TMSProvider";
import {
  formatMoney,
  formatRoute,
  formatThaiDate,
} from "@/lib/calculations";
import type { Booking, ContainerTrip } from "@/types/tms";

type HistoryMode = "tractor" | "trailer" | "driver";

interface FlatTrip {
  rowKey: string;
  booking: Booking;
  trip: ContainerTrip;
  driver: string;
  driverPhone?: string;
  tractor: string;
  trailer: string;
  roleLabel?: string;
  routeNote?: string;
  legFee?: number;
  startDate: string; // YYYY-MM-DD for filtering & sorting
  startTimeText: string;
  endDateText: string;
}

export default function FleetHistoryPage() {
  const { state, ready } = useTMS();
  const [mode, setMode] = useState<HistoryMode>("tractor");
  const [selectedValue, setSelectedValue] = useState<string>("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [searchText, setSearchText] = useState("");

  const allTrips = useMemo<FlatTrip[]>(() => {
    const list: FlatTrip[] = [];
    for (const b of state.jobs) {
      for (const c of b.containers) {
        if (c.legs && c.legs.length > 0) {
          for (const leg of c.legs) {
            const startDate =
              leg.startAt?.slice(0, 10) ||
              c.pickup?.slice(0, 10) ||
              b.plannedPickup ||
              c.returnDate ||
              "";
            list.push({
              rowKey: `${c.id}-${leg.id}`,
              booking: b,
              trip: c,
              driver: leg.driver,
              driverPhone: leg.driverPhone,
              tractor: leg.tractor || c.tractor || "",
              trailer: c.trailer || "",
              roleLabel: leg.role,
              routeNote: leg.routeSegment,
              legFee: Number(leg.driverFee || 0) + Number(leg.allowance || 0),
              startDate,
              startTimeText: leg.startAt
                ? leg.startAt.replace("T", " ")
                : c.pickup
                ? c.pickup.replace("T", " ")
                : formatThaiDate(b.plannedPickup),
              endDateText: leg.endAt
                ? leg.endAt.replace("T", " ")
                : c.returnDate
                ? formatThaiDate(c.returnDate)
                : c.stage === "คืนตู้"
                ? "คืนแล้ว"
                : "ยังไม่คืนตู้",
            });
          }
        } else {
          const startDate =
            c.pickup?.slice(0, 10) || b.plannedPickup || c.returnDate || "";
          list.push({
            rowKey: c.id,
            booking: b,
            trip: c,
            driver: c.driver || "",
            driverPhone: c.driverPhone,
            tractor: c.tractor || "",
            trailer: c.trailer || "",
            legFee: c.cost?.driverFee,
            startDate,
            startTimeText: c.pickup
              ? c.pickup.replace("T", " ")
              : b.plannedPickup
              ? formatThaiDate(b.plannedPickup)
              : "—",
            endDateText: c.returnDate
              ? formatThaiDate(c.returnDate)
              : c.stage === "คืนตู้"
              ? "คืนแล้ว"
              : "ยังไม่คืนตู้",
          });
        }
      }
    }
    return list.sort((a, b) => b.startDate.localeCompare(a.startDate));
  }, [state.jobs]);

  const tractorOptions = useMemo(() => {
    const set = new Set<string>();
    for (const v of state.masters.vehicles) {
      if (v.vehicleType === "หัวลาก") set.add(v.name);
    }
    for (const t of allTrips) {
      if (t.tractor) set.add(t.tractor);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "th"));
  }, [state.masters.vehicles, allTrips]);

  const trailerOptions = useMemo(() => {
    const set = new Set<string>();
    for (const v of state.masters.vehicles) {
      if (v.vehicleType === "หางพ่วง") set.add(v.name);
    }
    for (const t of allTrips) {
      if (t.trailer) set.add(t.trailer);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "th"));
  }, [state.masters.vehicles, allTrips]);

  const driverOptions = useMemo(() => {
    const set = new Set<string>();
    for (const d of state.masters.drivers) set.add(d.name);
    for (const t of allTrips) {
      if (t.driver) set.add(t.driver);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "th"));
  }, [state.masters.drivers, allTrips]);

  const currentOptions =
    mode === "tractor"
      ? tractorOptions
      : mode === "trailer"
      ? trailerOptions
      : driverOptions;

  const activeSelection =
    selectedValue && currentOptions.includes(selectedValue)
      ? selectedValue
      : currentOptions[0] || "";

  const matchedTrips = useMemo(() => {
    if (!activeSelection) return [];
    const q = searchText.trim().toLowerCase();
    return allTrips.filter((item) => {
      if (mode === "tractor" && item.tractor !== activeSelection)
        return false;
      if (mode === "trailer" && item.trailer !== activeSelection)
        return false;
      if (mode === "driver" && item.driver !== activeSelection)
        return false;

      if (dateFrom && item.startDate && item.startDate < dateFrom) return false;
      if (dateTo && item.startDate && item.startDate > dateTo) return false;

      if (q) {
        const hay = [
          item.booking.id,
          item.booking.customer,
          item.booking.pickupYard,
          item.booking.returnYard,
          item.trip.number,
          item.driver,
          item.tractor,
          item.trailer,
          item.trip.loading,
          item.roleLabel,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allTrips, mode, activeSelection, dateFrom, dateTo, searchText]);

  // Summary stats for selected entity
  const summary = useMemo(() => {
    const uniqueDrivers = new Map<string, number>();
    const uniqueTractors = new Map<string, number>();
    const uniqueTrailers = new Map<string, number>();
    const uniqueCustomers = new Set<string>();
    let totalKm = 0;
    let totalDriverFee = 0;

    for (const item of matchedTrips) {
      if (item.driver) {
        uniqueDrivers.set(
          item.driver,
          (uniqueDrivers.get(item.driver) || 0) + 1
        );
      }
      if (item.tractor) {
        uniqueTractors.set(
          item.tractor,
          (uniqueTractors.get(item.tractor) || 0) + 1
        );
      }
      if (item.trailer) {
        uniqueTrailers.set(
          item.trailer,
          (uniqueTrailers.get(item.trailer) || 0) + 1
        );
      }
      if (item.booking.customer) uniqueCustomers.add(item.booking.customer);
      if (item.trip.cost) {
        totalKm +=
          Number(item.trip.cost.heavy || 0) + Number(item.trip.cost.light || 0);
      }
      totalDriverFee += Number(item.legFee || 0);
    }

    const masterRecord =
      mode === "driver"
        ? state.masters.drivers.find((d) => d.name === activeSelection)
        : state.masters.vehicles.find((v) => v.name === activeSelection);

    return {
      tripCount: matchedTrips.length,
      driversList: Array.from(uniqueDrivers.entries()).sort((a, b) => b[1] - a[1]),
      tractorsList: Array.from(uniqueTractors.entries()).sort((a, b) => b[1] - a[1]),
      trailersList: Array.from(uniqueTrailers.entries()).sort((a, b) => b[1] - a[1]),
      customerCount: uniqueCustomers.size,
      totalKm,
      totalDriverFee,
      masterRecord,
    };
  }, [matchedTrips, mode, activeSelection, state.masters]);

  if (!ready) {
    return (
      <div className="py-16 text-center text-slate-500 text-sm">
        กำลังโหลดประวัติการใช้งานรถและหางพ่วง...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <History className="h-6 w-6 text-[#195c72]" />
          ประวัติการใช้งานรถหัวลาก • หางพ่วง • คนขับ (360° History)
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          ตรวจสอบย้อนหลังได้ทันทีว่าหัวลากคันนี้ใครเคยขับช่วงไหน หางพ่วงนี้ใครลากไปโรงงาน/ท่าเรือไหนบ้าง
        </p>
      </div>

      {/* Mode Switch Underline Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar border-b border-slate-200">
        <button
          type="button"
          onClick={() => {
            setMode("tractor");
            setSelectedValue("");
          }}
          className={`shrink-0 inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 -mb-px transition-colors whitespace-nowrap ${
            mode === "tractor"
              ? "border-[#0f5e78] text-[#0f5e78]"
              : "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300"
          }`}
        >
          <Truck className="h-4 w-4" />
          ประวัติรถหัวลาก (ใครเคยขับ)
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("trailer");
            setSelectedValue("");
          }}
          className={`shrink-0 inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 -mb-px transition-colors whitespace-nowrap ${
            mode === "trailer"
              ? "border-[#0f5e78] text-[#0f5e78]"
              : "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300"
          }`}
        >
          <Wrench className="h-4 w-4" />
          ประวัติหางพ่วง (ใครใช้ / ไปไหนบ้าง)
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("driver");
            setSelectedValue("");
          }}
          className={`shrink-0 inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 -mb-px transition-colors whitespace-nowrap ${
            mode === "driver"
              ? "border-[#0f5e78] text-[#0f5e78]"
              : "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300"
          }`}
        >
          <Users className="h-4 w-4" />
          ประวัติรายคนขับ (ขับคันไหนบ้าง)
        </button>
      </div>

      {/* Selector & Date Range Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            {mode === "tractor"
              ? "เลือกทะเบียนรถหัวลาก"
              : mode === "trailer"
              ? "เลือกทะเบียนหางพ่วง"
              : "เลือกชื่อพนักงานขับรถ"}
          </label>
          <select
            value={activeSelection}
            onChange={(e) => setSelectedValue(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900"
          >
            {currentOptions.length === 0 ? (
              <option value="">ยังไม่มีข้อมูล</option>
            ) : (
              currentOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))
            )}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            ตั้งแต่วันที่
          </label>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            ถึงวันที่
          </label>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            ค้นหาเพิ่มเติม (ลูกค้า/เบอร์ตู้/เส้นทาง)
          </label>
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="กรองรายการ..."
              className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900"
            />
          </div>
        </div>
      </div>

      {/* Summary Banner for Selected Entity */}
      {activeSelection && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div>
              <div className="text-xs font-semibold text-cyan-700 uppercase">
                {mode === "tractor"
                  ? "ทะเบียนรถหัวลาก"
                  : mode === "trailer"
                  ? "ทะเบียนหางพ่วง"
                  : "พนักงานขับรถ"}
              </div>
              <h2 className="text-xl font-bold text-slate-900 mt-0.5">
                {activeSelection}
                {summary.masterRecord?.fleetCode && (
                  <span className="ml-2 font-mono text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                    {summary.masterRecord.fleetCode}
                  </span>
                )}
              </h2>
              {summary.masterRecord?.currentLocation && (
                <div className="text-xs text-slate-600 mt-1 flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                  ตำแหน่งล่าสุด:{" "}
                  <strong>{summary.masterRecord.currentLocation}</strong>
                  {summary.masterRecord.vehicleStatus && (
                    <span className="ml-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold">
                      {summary.masterRecord.vehicleStatus}
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-4 text-right">
              <div>
                <div className="text-xs text-slate-500">จำนวนเที่ยวที่พบ</div>
                <div className="text-xl font-bold text-[#195c72]">
                  {summary.tripCount} เที่ยว
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">ระยะทางรวม</div>
                <div className="text-xl font-bold text-slate-900">
                  {summary.totalKm.toLocaleString()} กม.
                </div>
              </div>
              {mode === "driver" && (
                <div>
                  <div className="text-xs text-slate-500">ค่าเที่ยวสะสม</div>
                  <div className="text-xl font-bold text-emerald-700">
                    ฿{formatMoney(summary.totalDriverFee)}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Who used this vehicle / Which vehicles this driver used */}
          <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-2 text-xs">
            {mode !== "driver" && (
              <>
                <span className="font-semibold text-slate-600 py-1">
                  คนที่เคยขับ/ใช้งาน ({summary.driversList.length} คน):
                </span>
                {summary.driversList.length === 0 ? (
                  <span className="text-slate-400 py-1">ยังไม่มีประวัติ</span>
                ) : (
                  summary.driversList.map(([name, count]) => (
                    <span
                      key={name}
                      className="px-2.5 py-1 rounded-full bg-cyan-50 text-cyan-900 border border-cyan-200 font-semibold"
                    >
                      👤 {name} ({count} เที่ยว)
                    </span>
                  ))
                )}
              </>
            )}

            {mode === "trailer" && summary.tractorsList.length > 0 && (
              <>
                <span className="font-semibold text-slate-600 py-1 ml-2">
                  หัวลากที่เคยมาเกี่ยว:
                </span>
                {summary.tractorsList.map(([plate, count]) => (
                  <span
                    key={plate}
                    className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 border border-slate-200 font-semibold"
                  >
                    🚛 {plate} ({count})
                  </span>
                ))}
              </>
            )}

            {mode === "driver" && summary.tractorsList.length > 0 && (
              <>
                <span className="font-semibold text-slate-600 py-1">
                  หัวลากที่เคยขับ:
                </span>
                {summary.tractorsList.map(([plate, count]) => (
                  <span
                    key={plate}
                    className="px-2.5 py-1 rounded-full bg-cyan-50 text-cyan-900 border border-cyan-200 font-semibold"
                  >
                    🚛 {plate} ({count} เที่ยว)
                  </span>
                ))}
              </>
            )}
          </div>
        </div>
      )}

      {/* Detailed Timeline Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">ช่วงวัน–เวลาวิ่งงาน</th>
                <th className="px-4 py-3">คนขับ (พขร.)</th>
                <th className="px-4 py-3">หัวลาก / หางพ่วง</th>
                <th className="px-4 py-3">บุ๊กกิ้ง & เบอร์ตู้</th>
                <th className="px-4 py-3">ลูกค้า & เส้นทางที่ไป</th>
                <th className="px-4 py-3">สถานะ</th>
                <th className="px-4 py-3 text-right">ดูใบงาน</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {matchedTrips.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    ไม่พบประวัติการวิ่งงานตามเงื่อนไขที่เลือก
                  </td>
                </tr>
              ) : (
                matchedTrips.map((item) => {
                  const {
                    rowKey,
                    booking,
                    trip,
                    driver,
                    driverPhone,
                    tractor,
                    trailer,
                    roleLabel,
                    routeNote,
                    startTimeText,
                    endDateText,
                  } = item;
                  return (
                  <tr key={rowKey} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 align-top text-xs">
                      <div className="font-semibold text-slate-900 flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-cyan-700" />
                        ออก: {startTimeText}
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        จบขา/คืนตู้: {endDateText}
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <div className="font-semibold text-slate-900">
                        {driver || "—"}
                      </div>
                      {roleLabel && (
                        <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-cyan-50 text-cyan-800 text-[10px] font-bold">
                          {roleLabel}
                        </span>
                      )}
                      {driverPhone && (
                        <div className="text-xs text-slate-500">
                          {driverPhone}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top text-xs">
                      <div>
                        หัวลาก: <strong>{tractor || "—"}</strong>
                      </div>
                      <div className="text-slate-600 mt-0.5">
                        หาง: <strong>{trailer || "—"}</strong>
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top text-xs">
                      <div className="font-mono font-bold text-[#195c72]">
                        {booking.id}
                      </div>
                      <div className="font-semibold text-slate-800 mt-0.5">
                        {trip.number || "(ยังไม่ระบุเบอร์ตู้)"} ({trip.size})
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top text-xs">
                      <div className="font-semibold text-slate-900">
                        {booking.customer}
                      </div>
                      <div className="text-slate-600 mt-0.5">
                        {routeNote || formatRoute(booking) || "—"}
                      </div>
                      {trip.loading && (
                        <div className="text-slate-500">
                          โรงงาน: {trip.loading}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-xs font-bold border ${
                          trip.stage === "คืนตู้"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-sky-50 text-sky-700 border-sky-200"
                        }`}
                      >
                        {trip.stage}
                      </span>
                    </td>
                    <td className="px-4 py-3 align-top text-right">
                      <Link
                        href={`/bookings/${encodeURIComponent(booking.id)}/trips/${encodeURIComponent(trip.id)}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#195c72] hover:underline"
                      >
                        เปิดดู <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
