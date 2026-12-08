"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import {
  X,
  MapPin,
  Calendar,
  Snowflake,
  Truck,
  Ship,
  Package,
  Printer,
  Pencil,
  ExternalLink,
  AlertTriangle,
  Clock,
  Share2,
  Check,
  MessageSquareText,
} from "lucide-react";
import { useTMS } from "./TMSProvider";
import { StatusReportCardModal } from "./StatusReportCardModal";
import type { Booking } from "@/types/tms";
import {
  formatMoney,
  formatRoute,
  formatThaiDate,
  getBookingProgress,
} from "@/lib/calculations";

interface BookingQuickViewModalProps {
  booking: Booking | null;
  activeRole?: string;
  onClose: () => void;
}

const STAGE_BADGE: Record<string, string> = {
  คืนตู้: "bg-emerald-50 text-emerald-700 border-emerald-200",
  กำลังวิ่ง: "bg-sky-50 text-sky-700 border-sky-200",
  ถึงหน้างาน: "bg-indigo-50 text-indigo-700 border-indigo-200",
  รับตู้แล้ว: "bg-cyan-50 text-cyan-700 border-cyan-200",
  รอบรรจุ: "bg-amber-50 text-amber-700 border-amber-200",
};

export function BookingQuickViewModal({
  booking,
  activeRole,
  onClose,
}: BookingQuickViewModalProps) {
  const { state } = useTMS();
  const [copiedTrack, setCopiedTrack] = React.useState(false);
  const [showReportCard, setShowReportCard] = React.useState(false);

  const handleCopyTrackLink = () => {
    if (!booking) return;
    const url = `${window.location.origin}/track/${encodeURIComponent(
      booking.id
    )}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedTrack(true);
    setTimeout(() => setCopiedTrack(false), 2000);
  };
  useEffect(() => {
    if (!booking) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [booking, onClose]);

  if (!booking) return null;

  const progress = getBookingProgress(booking);
  const canSeePrice =
    activeRole === "admin" ||
    activeRole === "sales" ||
    activeRole === "accounting";
  const isReefer =
    /rf|rh|reefer|เย็น|แช่แข็ง|ผลไม้/i.test(
      `${booking.containerSize || ""} ${booking.cargoCategory || ""}`
    ) || Boolean(booking.temperature);

  return (
    <div
      className="fixed inset-0 z-[100] bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`รายละเอียดบุ๊กกิ้ง ${booking.id}`}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/80 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-lg font-extrabold text-[#195c72]">
                {booking.id}
              </span>
              <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-cyan-100 text-[#195c72]">
                {booking.jobType || "Export"}
              </span>
              {booking.containerSize && (
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-slate-200 text-slate-700">
                  {booking.containerSize} × {booking.quantity} ตู้
                </span>
              )}
              <span
                className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                  progress.done
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                คืนแล้ว {progress.returned}/{booking.quantity} ตู้
              </span>
            </div>
            <div className="text-sm font-bold text-slate-900 mt-1 truncate">
              {booking.customer}
            </div>
            {booking.refDocNo && (
              <div className="text-xs text-slate-500 mt-0.5">
                {booking.jobType === "Import" ? "เลข D/O:" : "Booking สายเรือ:"}{" "}
                <span className="font-mono font-semibold text-slate-700">
                  {booking.refDocNo}
                </span>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors shrink-0"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs sm:text-sm">
          {/* 2-Column Overview Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Route & Port */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 space-y-1.5">
              <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5 mb-1">
                <MapPin className="h-3.5 w-3.5 text-[#195c72]" />
                เส้นทาง &amp; ท่าเรือ / สายเรือ
              </div>
              <div className="font-semibold text-slate-900">
                {formatRoute(booking) || "—"}
              </div>
              {(booking.shippingLine || booking.terminalCode) && (
                <div className="flex items-center gap-1.5 flex-wrap text-xs text-slate-600">
                  <Ship className="h-3.5 w-3.5 text-cyan-700" />
                  {booking.shippingLine && (
                    <span className="font-semibold text-[#195c72]">
                      {booking.shippingLine}
                    </span>
                  )}
                  {booking.terminalCode && (
                    <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono text-[11px]">
                      {booking.terminalCode}
                    </span>
                  )}
                </div>
              )}
              {(booking.ship || booking.voyage) && (
                <div className="text-xs text-slate-500">
                  เรือ: {booking.ship || "—"} {booking.voyage ? `(${booking.voyage})` : ""}
                </div>
              )}
              {booking.shipper && (
                <div className="text-xs text-slate-500">
                  Shipper: {booking.shipper}
                </div>
              )}
            </div>

            {/* Schedule & Deadlines */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 space-y-1.5">
              <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5 mb-1">
                <Calendar className="h-3.5 w-3.5 text-[#195c72]" />
                กำหนดการ &amp; Deadlines
              </div>
              <div className="flex justify-between gap-2 text-xs">
                <span className="text-slate-500">วันนัดรับตู้</span>
                <span className="font-semibold text-slate-900">
                  {booking.plannedPickup
                    ? formatThaiDate(booking.plannedPickup)
                    : "ยังไม่ระบุ"}
                </span>
              </div>
              <div className="flex justify-between gap-2 text-xs">
                <span className="text-slate-500">
                  {booking.jobType === "Import" ? "Free Time คืนตู้" : "Cut-Off ท่าเรือ"}
                </span>
                <span className="font-semibold text-rose-700">
                  {booking.cutoffDate ? formatThaiDate(booking.cutoffDate) : "—"}
                </span>
              </div>
              {booking.jobType === "Import" &&
                (booking.demurrageDate || booking.detentionDate) && (
                  <div className="pt-1 border-t border-slate-200/80 space-y-1 text-xs">
                    {booking.demurrageDate && (
                      <div className="flex justify-between gap-2">
                        <span className="text-amber-700 flex items-center gap-1">
                          <Clock className="h-3 w-3" /> Demurrage
                        </span>
                        <span className="font-bold text-amber-800">
                          {formatThaiDate(booking.demurrageDate)}
                        </span>
                      </div>
                    )}
                    {booking.detentionDate && (
                      <div className="flex justify-between gap-2">
                        <span className="text-amber-700 flex items-center gap-1">
                          <Clock className="h-3 w-3" /> Detention
                        </span>
                        <span className="font-bold text-amber-800">
                          {formatThaiDate(booking.detentionDate)}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              {canSeePrice && booking.freightRate ? (
                <div className="flex justify-between gap-2 text-xs pt-1 border-t border-slate-200/80">
                  <span className="text-slate-500">ค่าขนส่งมาตรฐาน/ตู้</span>
                  <span className="font-bold text-emerald-700 tabular-nums">
                    ฿{formatMoney(booking.freightRate)}
                  </span>
                </div>
              ) : null}
            </div>
          </div>

          {/* Operation Mode / Cargo / Factory Requirements */}
          <div className="rounded-xl border border-slate-200 p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <div className="text-slate-400 font-semibold mb-0.5 flex items-center gap-1">
                <Truck className="h-3 w-3" /> รูปแบบการวิ่ง
              </div>
              <div className="font-bold text-slate-800">
                {booking.operationMode || "วิ่งรอโหลดกลับเลย (Live Load)"}
              </div>
            </div>
            <div>
              <div className="text-slate-400 font-semibold mb-0.5 flex items-center gap-1">
                <Package className="h-3 w-3" /> สินค้า &amp; น้ำหนัก
              </div>
              <div className="font-bold text-slate-800">
                {booking.cargo || booking.cargoCategory || "สินค้าทั่วไป"}
                {booking.cargoWeightTon ? ` (${booking.cargoWeightTon} ตัน)` : ""}
              </div>
            </div>
            <div>
              <div className="text-slate-400 font-semibold mb-0.5 flex items-center gap-1">
                <AlertTriangle className="h-3 w-3 text-amber-600" /> เงื่อนไขหน้าโรงงาน
              </div>
              <div className="font-semibold text-slate-700">
                {booking.factoryRequirements || "ไม่มีเงื่อนไขพิเศษ"}
              </div>
            </div>
          </div>

          {/* Reefer Specs (Conditional) */}
          {isReefer && (
            <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 flex items-center gap-3 flex-wrap text-xs">
              <div className="font-bold text-sky-900 flex items-center gap-1.5">
                <Snowflake className="h-4 w-4 text-sky-600" />
                สเปกตู้เย็น (Reefer):
              </div>
              <span className="px-2 py-0.5 rounded-full bg-white border border-sky-200 font-bold text-sky-900">
                Temp: {booking.temperature || "—"}°C
              </span>
              {booking.ventilationValue && (
                <span className="px-2 py-0.5 rounded-full bg-white border border-sky-200 font-semibold text-sky-800">
                  Vent: {booking.ventilationValue} {booking.ventilationUnit || "%"}
                </span>
              )}
              {booking.humidityPct && (
                <span className="px-2 py-0.5 rounded-full bg-white border border-sky-200 font-semibold text-sky-800">
                  Humidity: {booking.humidityPct}%
                </span>
              )}
              {booking.preCooling && (
                <span className="px-2 py-0.5 rounded-full bg-sky-600 text-white font-bold">
                  Pre-Cooling
                </span>
              )}
              {booking.needGenset && (
                <span className="px-2 py-0.5 rounded-full bg-amber-500 text-white font-bold">
                  ต้องใช้ Genset
                </span>
              )}
            </div>
          )}

          {/* Containers List inside Booking */}
          <div>
            <div className="text-xs font-bold text-slate-700 mb-2">
              รายการตู้ในบุ๊กกิ้งนี้ ({booking.containers.length} / {booking.quantity} ตู้)
            </div>
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                    <tr>
                      <th className="px-3 py-2 whitespace-nowrap">เบอร์ตู้</th>
                      <th className="px-3 py-2 whitespace-nowrap">รถหัวลาก / หาง</th>
                      <th className="px-3 py-2 whitespace-nowrap">พขร.</th>
                      <th className="px-3 py-2 whitespace-nowrap">สถานะ</th>
                      <th className="px-3 py-2 text-right whitespace-nowrap">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {booking.containers.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-3 py-5 text-center text-slate-400"
                        >
                          ยังไม่มีแถวตู้ในบุ๊กกิ้งนี้
                        </td>
                      </tr>
                    ) : (
                      booking.containers.map((c) => {
                        const badgeCls =
                          STAGE_BADGE[c.stage] ||
                          "bg-slate-100 text-slate-700 border-slate-200";
                        return (
                          <tr key={c.id} className="hover:bg-slate-50/70">
                            <td className="px-3 py-2 font-mono font-bold text-slate-800 whitespace-nowrap">
                              {c.number || "ยังไม่ระบุเบอร์ตู้"}
                            </td>
                            <td className="px-3 py-2 text-slate-700 whitespace-nowrap">
                              {c.isSubcontract
                                ? `รถร่วม (${c.tractor || "—"})`
                                : c.tractor || "—"}
                              {c.trailer ? ` / ${c.trailer}` : ""}
                            </td>
                            <td className="px-3 py-2 text-slate-700 whitespace-nowrap">
                              {c.driver || "ยังไม่จ่ายงาน"}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap">
                              <span
                                className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${badgeCls}`}
                              >
                                {c.stage}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-right whitespace-nowrap">
                              <Link
                                href={`/bookings/${encodeURIComponent(
                                  booking.id
                                )}/trips/${encodeURIComponent(c.id)}`}
                                className="text-[#195c72] font-semibold hover:underline"
                              >
                                ดูเที่ยวนี้ →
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
        </div>

        {/* Footer Quick Actions */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/80 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <Link
              href={`/print?booking=${encodeURIComponent(booking.id)}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700"
            >
              <Printer className="h-3.5 w-3.5" />
              พิมพ์ใบสั่งงาน
            </Link>
            <button
              type="button"
              onClick={() => setShowReportCard(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2b7ab8] hover:bg-[#226498] text-white text-xs font-bold shadow-sm"
              title="เปิดการ์ดส่ง CS / ลูกค้า (ไทย–จีน) และข้อความส่ง พขร. ลง LINE / WeChat"
            >
              <MessageSquareText className="h-3.5 w-3.5" />
              การ์ดส่ง LINE / WeChat
            </button>
            <button
              type="button"
              onClick={handleCopyTrackLink}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-xs font-bold text-emerald-800"
              title="คัดลอกลิงก์ติดตามสถานะส่งให้ลูกค้า (ไม่เห็นต้นทุนภายใน)"
            >
              {copiedTrack ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  คัดลอกลิงก์ลูกค้าแล้ว!
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5" />
                  ลิงก์ติดตามให้ลูกค้า
                </>
              )}
            </button>
            <Link
              href={`/bookings/${encodeURIComponent(booking.id)}/edit`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700"
            >
              <Pencil className="h-3.5 w-3.5" />
              แก้ไขบุ๊กกิ้ง
            </Link>
            <Link
              href={`/bookings/${encodeURIComponent(booking.id)}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-cyan-300 bg-cyan-50 hover:bg-cyan-100 text-xs font-bold text-[#195c72]"
            >
              เปิดหน้าเต็ม
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-[#195c72] hover:bg-[#134758] text-white text-xs font-bold"
          >
            ปิด
          </button>
        </div>
      </div>

      {showReportCard && (
        <StatusReportCardModal
          booking={booking}
          drivers={state.masters.drivers}
          loadingPlaces={state.masters.loading}
          onClose={() => setShowReportCard(false)}
        />
      )}
    </div>
  );
}
