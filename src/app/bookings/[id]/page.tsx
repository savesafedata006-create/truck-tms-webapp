"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Edit3,
  Plus,
  Trash2,
  Container,
  Calculator,
  Wallet,
  Snowflake,
  Ban,
  RotateCcw,
} from "lucide-react";
import { useTMS } from "@/components/TMSProvider";
import {
  calcPendingReimbursable,
  calculateTripCost,
  formatMoney,
  formatRoute,
  formatThaiDate,
  getBookingProgress,
  isTripReturned,
} from "@/lib/calculations";

export default function BookingDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { state, ready, deleteBooking, cancelBooking, restoreBooking } =
    useTMS();
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [dryRunFee, setDryRunFee] = useState<number>(0);

  const bookingId = decodeURIComponent(params.id || "");
  const booking = state.jobs.find((j) => j.id === bookingId);

  if (!ready) {
    return <div className="py-16 text-center text-slate-500 text-sm">กำลังโหลด...</div>;
  }

  if (!booking) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
        <p className="text-slate-700 font-semibold">ไม่พบบุ๊กกิ้ง {bookingId}</p>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-[#195c72] font-semibold hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          กลับหน้าติดตามงาน
        </Link>
      </div>
    );
  }

  const progress = getBookingProgress(booking);
  const canAddMore = booking.containers.length < Number(booking.quantity);

  const infoItems = [
    ["ประเภทงาน / เลขที่อ้างอิง", [booking.jobType || "Export", booking.refDocNo].filter(Boolean).join(" · ")],
    ["ลูกค้าผู้ว่าจ้าง", booking.customer],
    ["จำนวนตู้", `${booking.quantity} ตู้`],
    ["วันที่นัดรับตู้", formatThaiDate(booking.plannedPickup)],
    [
      booking.jobType === "Import" ? "วันครบกำหนด Free Time" : "วัน Cut-off ท่าเรือ",
      formatThaiDate(booking.cutoffDate),
    ],
    ["ลานรับตู้", booking.pickupYard || "—"],
    ["ลานคืนตู้", booking.returnYard || "—"],
    ["ชนิดสินค้า", booking.cargo || "—"],
    [
      "อุณหภูมิตู้ก่อนรับ",
      booking.temperature ? `${booking.temperature} °C` : "—",
    ],
    [
      "ค่าขนส่งมาตรฐาน/ตู้",
      booking.freightRate ? `฿${formatMoney(booking.freightRate)}` : "—",
    ],
    ["ชื่อเรือ / วอยเรือ", [booking.ship, booking.voyage].filter(Boolean).join(" / ") || "—"],
    ["ชิปเปอร์", booking.shipper || "—"],
    ["ชื่อออกใบเสร็จ", booking.receiptName || "—"],
    ["ที่อยู่ออกใบเสร็จ", booking.receiptAddress || "—"],
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          กลับหน้าติดตามงาน
        </Link>
        <div className="flex items-center gap-2 flex-wrap">
          <Link
            href={`/bookings/${encodeURIComponent(booking.id)}/edit`}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Edit3 className="h-3.5 w-3.5" />
            แก้ไขบุ๊กกิ้ง
          </Link>
          {booking.cancelled ? (
            <button
              type="button"
              onClick={() => restoreBooking(booking.id)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              กู้คืนงาน (Restore)
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setCancelReason("");
                setDryRunFee(0);
                setShowCancelModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-amber-300 bg-amber-50 text-xs font-semibold text-amber-800 hover:bg-amber-100"
            >
              <Ban className="h-3.5 w-3.5" />
              ยกเลิกงาน (เก็บประวัติ)
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (
                confirm(
                  `ต้องการลบถาวรบุ๊กกิ้ง ${booking.id} ใช่ไหม? (แนะนำใช้ปุ่ม "ยกเลิกงาน (เก็บประวัติ)" แทนเพื่อเก็บ Audit)`
                )
              ) {
                deleteBooking(booking.id);
                router.push("/");
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-700 hover:bg-rose-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
            ลบถาวร
          </button>
        </div>
      </div>

      {/* Cancelled Banner (Soft-Cancel + Dry Run Fee) */}
      {booking.cancelled && (
        <div className="rounded-2xl border-2 border-rose-300 bg-rose-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-sm font-bold text-rose-800 flex items-center gap-1.5">
              <Ban className="h-4 w-4" />
              บุ๊กกิ้งนี้ถูกยกเลิกแล้ว (เก็บประวัติ 100%)
            </div>
            <div className="text-xs text-rose-700">
              เหตุผล: <strong>{booking.cancelReason || "—"}</strong>
              {Number(booking.dryRunFee || 0) > 0 && (
                <span className="ml-2 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold border border-amber-300">
                  ค่าเสียเที่ยว (Dry Run Fee): ฿{formatMoney(booking.dryRunFee)}
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => restoreBooking(booking.id)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            กู้คืนงานกลับเข้าคิว
          </button>
        </div>
      )}

      {/* Soft-Cancel Modal */}
      {showCancelModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!cancelReason.trim()) return;
              cancelBooking(booking.id, cancelReason, dryRunFee);
              setShowCancelModal(false);
            }}
            className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-6 shadow-2xl space-y-4"
          >
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Ban className="h-5 w-5 text-amber-600" />
              ยกเลิกบุ๊กกิ้ง {booking.id} (แบบเก็บประวัติ)
            </h3>
            <p className="text-xs text-slate-500">
              ระบบจะเก็บประวัติการยกเลิกและสามารถกดกู้คืนได้ทุกเมื่อ ไม่ลบทิ้งถาวร
            </p>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                เหตุผลการยกเลิก *
              </label>
              <textarea
                required
                rows={2}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="เช่น ลูกค้าเลื่อนเรือ, ยกเลิกหน้างานหลังรถออกแล้ว, เอกสารไม่พร้อม..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                ค่าเสียเที่ยวเรียกเก็บลูกค้า — Dry Run Fee (บาท, ถ้ามี)
              </label>
              <input
                type="number"
                min={0}
                value={dryRunFee || ""}
                onChange={(e) => setDryRunFee(Number(e.target.value))}
                placeholder="เช่น 2500"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold text-slate-900"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCancelModal(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
              >
                ปิด
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
              >
                ยืนยันยกเลิกงาน (เก็บประวัติ)
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl font-bold text-slate-900">{booking.id}</h1>
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                progress.done
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-rose-50 text-rose-700 border border-rose-200"
              }`}
            >
              {progress.done ? "สิ้นสุดแล้ว" : "กำลังดำเนินการ"}
            </span>
            {booking.temperature && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-200">
                <Snowflake className="h-3 w-3" />
                {booking.temperature}°C
              </span>
            )}
          </div>
          <p className="text-sm text-slate-600 mt-1">
            {booking.customer} · {formatRoute(booking) || "ยังไม่ระบุเส้นทาง"}
          </p>
        </div>
        <div className="text-sm text-right">
          <div className="text-xs text-slate-500">ความคืบหน้าตู้</div>
          <div className="font-bold text-slate-900">
            รับแล้ว {progress.received} · คืนแล้ว {progress.returned} /{" "}
            {booking.quantity} ตู้
          </div>
        </div>
      </div>

      {/* Containers Section */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Container className="h-5 w-5 text-[#195c72]" />
            ตู้คอนเทนเนอร์ในบุ๊กกิ้ง ({booking.containers.length}/{booking.quantity})
          </h2>
          {canAddMore && (
            <Link
              href={`/bookings/${encodeURIComponent(booking.id)}/trips/new`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#195c72] hover:bg-[#134758] text-white text-xs font-semibold"
            >
              <Plus className="h-4 w-4" />
              ลงข้อมูลตู้
            </Link>
          )}
        </div>

        {booking.containers.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
            ยังไม่มีข้อมูลตู้ในบุ๊กกิ้งนี้ กดปุ่ม &ldquo;ลงข้อมูลตู้&rdquo; เพื่อเริ่มปล่อยงาน
          </div>
        ) : (
          <div className="space-y-2.5">
            {booking.containers.map((c, idx) => {
              const returned = isTripReturned(c);
              const costSummary = c.cost
                ? calculateTripCost(c.cost, booking.freightRate)
                : null;
              const pending = calcPendingReimbursable(c.expenses || []);

              return (
                <Link
                  key={c.id}
                  href={`/bookings/${encodeURIComponent(booking.id)}/trips/${encodeURIComponent(c.id)}`}
                  className="block rounded-xl border border-slate-200 p-4 hover:border-[#195c72] hover:bg-slate-50/70 transition-all"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="font-bold text-slate-900">
                      {c.number || `ตู้ที่ ${idx + 1}`}{" "}
                      <span className="text-xs font-normal text-slate-500">
                        ({c.size})
                      </span>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                        returned
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : c.stage === "กำลังวิ่ง"
                          ? "bg-sky-50 text-sky-700 border border-sky-200"
                          : "bg-rose-50 text-rose-700 border border-rose-200"
                      }`}
                    >
                      {c.stage}
                    </span>
                  </div>

                  <div className="mt-1.5 text-xs text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
                    {c.driver && <span>พขร.: {c.driver}</span>}
                    {c.tractor && <span>หัวลาก: {c.tractor}</span>}
                    {c.trailer && <span>หาง: {c.trailer}</span>}
                    {c.returnDate && (
                      <span>คืนวันที่: {formatThaiDate(c.returnDate)}</span>
                    )}
                  </div>

                  <div className="mt-2.5 flex items-center gap-3 flex-wrap text-xs">
                    {costSummary && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                        <Calculator className="h-3.5 w-3.5 text-cyan-700" />
                        ต้นทุน ฿{formatMoney(costSummary.totalCost)} · กำไร{" "}
                        <strong
                          className={
                            costSummary.netProfit >= 0
                              ? "text-emerald-700"
                              : "text-rose-600"
                          }
                        >
                          ฿{formatMoney(costSummary.netProfit)}
                        </strong>
                      </span>
                    )}
                    {pending > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 font-medium">
                        <Wallet className="h-3.5 w-3.5" />
                        รอเบิกคืน ฿{formatMoney(pending)}
                      </span>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Booking Details Grid */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900 mb-4">รายละเอียดบุ๊กกิ้ง</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
          {infoItems.map(([label, val]) => (
            <div key={label} className="py-2 border-b border-slate-100">
              <div className="text-xs text-slate-500">{label}</div>
              <div className="text-sm font-medium text-slate-900 mt-0.5 break-words">
                {val}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
