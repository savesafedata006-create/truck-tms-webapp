"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Search,
  Plus,
  Download,
  RotateCcw,
  Minus,
  ChevronDown,
  ChevronRight,
  Snowflake,
  AlertTriangle,
  BarChart3,
} from "lucide-react";
import { useTMS } from "@/components/TMSProvider";
import { ExecutiveDashboardPanel } from "@/components/ExecutiveDashboardPanel";
import { BookingQuickViewModal } from "@/components/BookingQuickViewModal";
import { canViewExecutiveMetrics } from "@/lib/permissions";
import {
  buildBookingsCSV,
  compareActiveBookings,
  getBookingProgress,
  getCutoffUrgency,
  todayISO,
} from "@/lib/calculations";
import type { Booking } from "@/types/tms";

type BookingStatusFilter = "ALL" | "ACTIVE" | "DONE" | "CANCELLED";

function shiftIsoDate(iso: string, deltaDays: number): string {
  const base = iso || todayISO();
  const d = new Date(base.slice(0, 10) + "T12:00:00Z");
  if (Number.isNaN(d.getTime())) return todayISO();
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

function formatGridDate(iso?: string, showYear = false): string {
  if (!iso) return "—";
  const clean = iso.slice(0, 10);
  const parts = clean.split("-");
  if (parts.length !== 3) return iso;
  const [y, m, d] = parts;
  if (!showYear) return `${d}/${m}`;
  const beYear = Number(y) + 543;
  return `${d}/${m}/${beYear}`;
}

export default function HomePage() {
  const { state, ready, activeRole } = useTMS();
  const [now, setNow] = useState("");
  const [statusFilter, setStatusFilter] = useState<BookingStatusFilter>("ACTIVE");
  const [dateFilter, setDateFilter] = useState("");
  const [bookingNoQuery, setBookingNoQuery] = useState("");
  const [customerQuery, setCustomerQuery] = useState("");
  const [showYear, setShowYear] = useState(false);
  const [showExecutivePanel, setShowExecutivePanel] = useState(false);
  const [quickBookingId, setQuickBookingId] = useState<string | null>(null);

  useEffect(() => {
    setNow(todayISO());
  }, []);

  const resetFilters = () => {
    setStatusFilter("ALL");
    setDateFilter("");
    setBookingNoQuery("");
    setCustomerQuery("");
  };

  const rows = useMemo(() => {
    const bq = bookingNoQuery.trim().toLowerCase();
    const cq = customerQuery.trim().toLowerCase();

    return state.jobs
      .filter((b) => {
        const progress = getBookingProgress(b);
        if (statusFilter === "ACTIVE" && (progress.done || b.cancelled)) {
          return false;
        }
        if (statusFilter === "DONE" && (!progress.done || b.cancelled)) {
          return false;
        }
        if (statusFilter === "CANCELLED" && !b.cancelled) {
          return false;
        }
        if (dateFilter && (b.plannedPickup || "").slice(0, 10) !== dateFilter) {
          return false;
        }
        if (bq) {
          const hay = `${b.id} ${b.refDocNo || ""}`.toLowerCase();
          if (!hay.includes(bq)) return false;
        }
        if (cq) {
          const hay = [
            b.customer,
            b.pickupYard,
            b.returnYard,
            b.cargo,
            b.shipper,
            ...b.containers.map((c) => `${c.number || ""} ${c.driver || ""}`),
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          if (!hay.includes(cq)) return false;
        }
        return true;
      })
      .sort((a, b) => compareActiveBookings(a, b, now));
  }, [state.jobs, statusFilter, dateFilter, bookingNoQuery, customerQuery, now]);

  const counts = useMemo(() => {
    let active = 0;
    let done = 0;
    let cancelled = 0;
    for (const j of state.jobs) {
      if (j.cancelled) cancelled++;
      else if (getBookingProgress(j).done) done++;
      else active++;
    }
    return { all: state.jobs.length, active, done, cancelled };
  }, [state.jobs]);

  const handleExport = () => {
    const csv = buildBookingsCSV(rows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bookings-${todayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderStatusPill = (b: Booking) => {
    if (b.cancelled) {
      return (
        <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-200 text-slate-600 whitespace-nowrap">
          ยกเลิก
        </span>
      );
    }
    const p = getBookingProgress(b);
    if (p.done) {
      return (
        <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 whitespace-nowrap">
          คืนครบ ({p.returned}/{b.quantity})
        </span>
      );
    }
    if (p.received === 0) {
      return (
        <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 whitespace-nowrap">
          รอจัดรถ (0/{b.quantity})
        </span>
      );
    }
    return (
      <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold bg-sky-100 text-sky-800 whitespace-nowrap">
        กำลังวิ่ง ({p.returned}/{b.quantity})
      </span>
    );
  };

  if (!ready) {
    return (
      <div className="py-16 text-center text-slate-500 text-sm">
        กำลังโหลดข้อมูลการจองรถ...
      </div>
    );
  }

  return (
    <div className="max-w-[1800px] mx-auto space-y-4">
      {/* Page Title Bar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            1.0 การจองรถ &amp; รายการบุ๊กกิ้ง (Booking Data Grid)
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            คลิกที่แถวงานเพื่อเปิด Popup ดูรายละเอียด, การ์ดส่ง LINE/WeChat, หรือส่งลิงก์ติดตามให้ลูกค้าได้ทันที
          </p>
        </div>

        {canViewExecutiveMetrics(activeRole) && (
          <button
            type="button"
            onClick={() => setShowExecutivePanel((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
          >
            <BarChart3 className="h-3.5 w-3.5 text-[#195c72]" />
            ภาพรวมผู้บริหาร
            {showExecutivePanel ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" />
            )}
          </button>
        )}
      </div>

      {/* Collapsible Executive KPI Panel (Hidden by default to keep Data Grid super clean!) */}
      {canViewExecutiveMetrics(activeRole) && showExecutivePanel && (
        <ExecutiveDashboardPanel now={now} />
      )}

      {/* Single-Row Enterprise Action & Filter Toolbar (Emily TMS style) */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-3 flex flex-wrap items-center gap-2">
        <Link
          href="/bookings/new"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1976d2] hover:bg-[#1565c0] text-white text-xs sm:text-sm font-bold shadow-sm whitespace-nowrap transition-colors"
        >
          <Plus className="h-4 w-4" />
          เพิ่มการจอง
        </Link>

        {/* Status Dropdown */}
        <select
          aria-label="สถานะการจอง"
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as BookingStatusFilter)
          }
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm font-semibold text-slate-800 focus:border-[#1976d2] focus:outline-none"
        >
          <option value="ACTIVE">กำลังวิ่ง / รอจัดรถ ({counts.active})</option>
          <option value="ALL">สถานะทั้งหมด ({counts.all})</option>
          <option value="DONE">คืนตู้ครบแล้ว ({counts.done})</option>
          <option value="CANCELLED">ยกเลิก ({counts.cancelled})</option>
        </select>

        {/* Date Picker with - / + Day Stepper */}
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => setDateFilter((d) => shiftIsoDate(d, -1))}
            className="h-8 w-8 rounded-full bg-[#1976d2] hover:bg-[#1565c0] text-white inline-flex items-center justify-center shrink-0"
            title="ย้อนหลัง 1 วัน"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <input
            type="date"
            aria-label="วันที่วิ่งงาน"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:text-sm text-slate-800 focus:border-[#1976d2] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setDateFilter((d) => shiftIsoDate(d, 1))}
            className="h-8 w-8 rounded-full bg-[#1976d2] hover:bg-[#1565c0] text-white inline-flex items-center justify-center shrink-0"
            title="ถัดไป 1 วัน"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Booking No Input */}
        <div className="relative">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={bookingNoQuery}
            onChange={(e) => setBookingNoQuery(e.target.value)}
            placeholder="เลขที่จองงาน / Ref"
            className="w-36 sm:w-44 rounded-lg border border-slate-300 bg-white pl-8 pr-2.5 py-2 text-xs sm:text-sm text-slate-800 focus:border-[#1976d2] focus:outline-none"
          />
        </div>

        {/* Customer / Route Input */}
        <input
          type="text"
          value={customerQuery}
          onChange={(e) => setCustomerQuery(e.target.value)}
          placeholder="ชื่อลูกค้า / เบอร์ตู้ / สถานที่..."
          className="flex-1 min-w-[160px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-800 focus:border-[#1976d2] focus:outline-none"
        />

        {/* Reset Button */}
        <button
          type="button"
          onClick={resetFilters}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-purple-700 hover:bg-purple-800 text-white text-xs sm:text-sm font-bold whitespace-nowrap transition-colors"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          ล้างค่า
        </button>
      </div>

      {/* Data Grid Card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Table Utility Bar */}
        <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between gap-3 flex-wrap bg-white">
          <div className="flex items-center gap-4 flex-wrap">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1976d2] hover:underline uppercase tracking-wide"
            >
              <Download className="h-4 w-4" />
              EXPORT (.CSV)
            </button>

            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1976d2] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showYear}
                onChange={(e) => setShowYear(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-[#1976d2]"
              />
              แสดงปี
            </label>
          </div>

          <div className="text-xs text-slate-500 font-medium">
            แสดง <strong className="text-slate-900">{rows.length}</strong> จาก{" "}
            {state.jobs.length} รายการ
          </div>
        </div>

        {/* Crisp Single-Line Data Grid */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1060px] text-xs sm:text-[13px] text-left border-collapse">
            <thead className="bg-[#bfe3fb] text-slate-900 font-bold border-b border-sky-300">
              <tr className="divide-x divide-sky-200">
                <th className="px-3 py-2.5 text-center w-12 whitespace-nowrap">
                  ลำดับ
                </th>
                <th className="px-3 py-2.5 whitespace-nowrap">สถานะการจอง</th>
                <th className="px-3 py-2.5 whitespace-nowrap">เลขที่จองงาน</th>
                <th className="px-3 py-2.5 whitespace-nowrap">วันที่วิ่งงาน</th>
                <th className="px-3 py-2.5 whitespace-nowrap">
                  Cut-off / Free Time
                </th>
                <th className="px-3 py-2.5 whitespace-nowrap">ประเภทงาน</th>
                <th className="px-3 py-2.5 whitespace-nowrap">ลูกค้า</th>
                <th className="px-3 py-2.5 whitespace-nowrap">สถานที่รับ</th>
                <th className="px-3 py-2.5 whitespace-nowrap">
                  สถานที่คืน / ท่าเรือ
                </th>
                <th className="px-3 py-2.5 whitespace-nowrap">ขนาดตู้ / สเปก</th>
                <th className="px-3 py-2.5 text-center whitespace-nowrap">
                  จำนวน
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={11}
                    className="px-4 py-12 text-center text-slate-400 text-sm"
                  >
                    ไม่พบรายการจองรถตามเงื่อนไขที่เลือก
                  </td>
                </tr>
              ) : (
                rows.map((b, idx) => {
                  const cutoff = !getBookingProgress(b).done
                    ? getCutoffUrgency(b.cutoffDate, now)
                    : null;
                  return (
                    <tr
                      key={b.id}
                      onClick={() => setQuickBookingId(b.id)}
                      className="cursor-pointer hover:bg-sky-50/70 transition-colors divide-x divide-slate-100"
                    >
                      <td className="px-3 py-2.5 text-center text-slate-500 tabular-nums whitespace-nowrap">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        {renderStatusPill(b)}
                      </td>
                      <td className="px-3 py-2.5 font-mono font-bold text-[#195c72] whitespace-nowrap">
                        {b.id}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700 tabular-nums whitespace-nowrap">
                        {formatGridDate(b.plannedPickup, showYear)}
                      </td>
                      <td className="px-3 py-2.5 tabular-nums whitespace-nowrap">
                        {b.cutoffDate ? (
                          <span
                            className={`inline-flex items-center gap-1 font-semibold ${
                              cutoff?.level === "overdue"
                                ? "text-rose-600"
                                : cutoff?.level === "soon"
                                ? "text-amber-700"
                                : "text-slate-600"
                            }`}
                          >
                            {(cutoff?.level === "overdue" ||
                              cutoff?.level === "soon") && (
                              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                            )}
                            {formatGridDate(b.cutoffDate, showYear)}
                          </span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-slate-800 font-medium">
                        {b.jobType || "Export"}
                      </td>
                      <td
                        className="px-3 py-2.5 font-semibold text-slate-900 max-w-[210px] truncate"
                        title={b.customer}
                      >
                        {b.customer}
                      </td>
                      <td
                        className="px-3 py-2.5 text-slate-700 max-w-[180px] truncate"
                        title={b.pickupYard || ""}
                      >
                        {b.pickupYard || "—"}
                      </td>
                      <td
                        className="px-3 py-2.5 text-slate-700 max-w-[180px] truncate"
                        title={b.returnYard || ""}
                      >
                        {b.returnYard || "—"}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <span className="font-mono font-semibold text-slate-700">
                            {b.containerSize || "40'HC"}
                          </span>
                          {b.temperature && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 text-[10px] font-bold">
                              <Snowflake className="h-3 w-3" />
                              {b.temperature}°C
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-center font-bold text-slate-900 tabular-nums whitespace-nowrap">
                        {b.quantity}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Booking Quick-View Popup Modal (Stay on the Data Grid!) */}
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
