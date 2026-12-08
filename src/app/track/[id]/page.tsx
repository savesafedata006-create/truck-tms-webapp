"use client";

import React, { useMemo } from "react";
import { useParams } from "next/navigation";
import {
  Truck,
  MapPin,
  Calendar,
  CheckCircle2,
  Clock,
  Ship,
  Snowflake,
  Package,
  ShieldCheck,
} from "lucide-react";
import { useTMS } from "@/components/TMSProvider";
import {
  formatRoute,
  formatThaiDate,
  getBookingProgress,
} from "@/lib/calculations";
import { TRIP_STAGES, type TripStage } from "@/types/tms";

function stageIndex(stage: TripStage): number {
  const idx = TRIP_STAGES.indexOf(stage);
  return idx >= 0 ? idx : 0;
}

export default function CustomerTrackingPage() {
  const params = useParams<{ id: string }>();
  const bookingId = decodeURIComponent(params?.id || "");
  const { state, ready } = useTMS();

  const booking = useMemo(
    () =>
      state.jobs.find(
        (j) => j.id.toLowerCase() === bookingId.trim().toLowerCase()
      ) || null,
    [state.jobs, bookingId]
  );

  if (!ready) {
    return (
      <div className="py-20 text-center text-slate-500 text-sm">
        กำลังโหลดสถานะการจัดส่ง...
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2 shadow-sm">
        <Truck className="h-10 w-10 text-slate-300 mx-auto" />
        <h1 className="text-lg font-bold text-slate-800">
          ไม่พบเลขที่งาน {bookingId || "—"}
        </h1>
        <p className="text-xs text-slate-500">
          กรุณาตรวจสอบลิงก์ติดตามสถานะอีกครั้ง หรือติดต่อเจ้าหน้าที่ฝ่ายลูกค้าสัมพันธ์ (CS)
        </p>
      </div>
    );
  }

  const progress = getBookingProgress(booking);
  const companyName = state.companyProfile?.name || "Truck TMS Pro Logistics";
  const companyPhone = state.companyProfile?.phone || "";

  return (
    <div className="space-y-5">
      {/* Branded Clean Header (Read-Only Customer Portal — ZERO internal costs) */}
      <div className="bg-gradient-to-r from-[#134758] to-[#195c72] text-white rounded-2xl p-5 sm:p-6 shadow-md">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-cyan-200">
              <ShieldCheck className="h-3.5 w-3.5" />
              {companyName} • Live Container Tracking
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold font-mono mt-1">
              {booking.id}
            </h1>
            <div className="text-sm text-cyan-100 mt-0.5 font-medium">
              {booking.customer}
            </div>
          </div>
          <div className="text-right">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                progress.done
                  ? "bg-emerald-400/20 text-emerald-100 border border-emerald-300/40"
                  : "bg-white/15 text-white border border-white/25"
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {progress.done
                ? "จัดส่งและคืนตู้ครบแล้ว"
                : `กำลังดำเนินการ (${progress.returned}/${booking.quantity} ตู้)`}
            </span>
            {booking.refDocNo && (
              <div className="text-xs text-cyan-100/90 mt-1.5 font-mono">
                Ref: {booking.refDocNo}
              </div>
            )}
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-4 pt-4 border-t border-white/15 text-xs">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-cyan-200 shrink-0" />
            <div className="min-w-0">
              <div className="text-cyan-200/80 text-[10px]">เส้นทางขนส่ง</div>
              <div className="font-semibold truncate">
                {formatRoute(booking) || "—"}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-cyan-200 shrink-0" />
            <div>
              <div className="text-cyan-200/80 text-[10px]">
                วันนัดรับตู้ / {booking.jobType === "Import" ? "Free Time" : "Cut-Off"}
              </div>
              <div className="font-semibold">
                {booking.plannedPickup
                  ? formatThaiDate(booking.plannedPickup)
                  : "—"}
                {booking.cutoffDate
                  ? ` • ${formatThaiDate(booking.cutoffDate)}`
                  : ""}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Ship className="h-4 w-4 text-cyan-200 shrink-0" />
            <div className="min-w-0">
              <div className="text-cyan-200/80 text-[10px]">
                ประเภทงาน &amp; สายเรือ
              </div>
              <div className="font-semibold truncate">
                {booking.jobType || "Export"} • {booking.containerSize || "—"}
                {booking.shippingLine ? ` • ${booking.shippingLine}` : ""}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Container Progress Cards */}
      <div className="space-y-4">
        <h2 className="text-sm font-bold text-slate-700 flex items-center gap-1.5">
          <Package className="h-4 w-4 text-[#195c72]" />
          สถานะตู้คอนเทนเนอร์ ({booking.containers.length} / {booking.quantity} ตู้)
        </h2>

        {booking.containers.map((c, idx) => {
          const curIdx = stageIndex(c.stage);
          const ts = c.actualTimestamps;
          const photoItems = [
            c.photos?.container
              ? { key: "container", label: "สภาพตู้ & เบอร์ตู้", url: c.photos.container }
              : null,
            c.photos?.seal
              ? { key: "seal", label: "ซีลล็อกประตูตู้", url: c.photos.seal }
              : null,
            c.photos?.eir
              ? { key: "eir", label: "ใบ EIR (รับ/คืนตู้)", url: c.photos.eir }
              : null,
            c.photos?.pod
              ? { key: "pod", label: "ใบเซ็นรับสินค้า (POD)", url: c.photos.pod }
              : null,
          ].filter((x): x is { key: string; label: string; url: string } => Boolean(x));
          return (
            <div
              key={c.id}
              className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4"
            >
              {/* Container Header */}
              <div className="flex items-start justify-between gap-2 flex-wrap">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-slate-400">
                      ตู้ #{idx + 1}
                    </span>
                    <span className="font-mono text-base font-extrabold text-slate-900">
                      {c.number || "รอระบุเบอร์ตู้"}
                    </span>
                    {c.seal && (
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-mono text-[11px] font-semibold">
                        Seal: {c.seal}
                      </span>
                    )}
                    {booking.temperature && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 text-[11px] font-bold border border-sky-200">
                        <Snowflake className="h-3 w-3" />
                        {booking.temperature}°C
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 mt-1 flex items-center gap-3 flex-wrap">
                    <span>
                      ทะเบียนรถ:{" "}
                      <strong className="text-slate-700">
                        {c.tractor || "กำลังจัดรถ"}
                      </strong>
                    </span>
                    {c.pickup && (
                      <span>
                        รับตู้: <strong>{formatThaiDate(c.pickup)}</strong>
                      </span>
                    )}
                    {c.returnDate && (
                      <span>
                        คืนตู้: <strong>{formatThaiDate(c.returnDate)}</strong>
                      </span>
                    )}
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-cyan-50 text-[#195c72] border border-cyan-200 whitespace-nowrap">
                  {c.stage}
                </span>
              </div>

              {/* Visual 5-Step Progress Stepper */}
              <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                {TRIP_STAGES.map((st, sIdx) => {
                  const done = sIdx <= curIdx;
                  const active = sIdx === curIdx;
                  return (
                    <div key={st} className="text-center space-y-1.5">
                      <div
                        className={`h-2 rounded-full transition-colors ${
                          done
                            ? active
                              ? "bg-[#195c72]"
                              : "bg-emerald-500"
                            : "bg-slate-200"
                        }`}
                      />
                      <div
                        className={`text-[10px] sm:text-xs font-semibold leading-tight ${
                          active
                            ? "text-[#195c72] font-bold"
                            : done
                            ? "text-emerald-700"
                            : "text-slate-400"
                        }`}
                      >
                        {st}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Timestamps if available */}
              {(ts?.pickupIn ||
                ts?.factoryIn ||
                ts?.factoryOut ||
                ts?.returnIn ||
                ts?.returnOut) && (
                <div className="rounded-xl bg-slate-50 border border-slate-100 px-3.5 py-2.5 flex items-center gap-4 flex-wrap text-[11px] text-slate-600">
                  <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  {ts?.pickupIn && (
                    <span>รับตู้จริง: <strong>{ts.pickupIn.replace("T", " ")}</strong></span>
                  )}
                  {ts?.factoryIn && (
                    <span>ถึงโรงงาน: <strong>{ts.factoryIn.replace("T", " ")}</strong></span>
                  )}
                  {ts?.factoryOut && (
                    <span>ออกโรงงาน: <strong>{ts.factoryOut.replace("T", " ")}</strong></span>
                  )}
                  {(ts?.returnOut || ts?.returnIn) && (
                    <span>
                      คืนตู้จริง:{" "}
                      <strong>{(ts.returnOut || ts.returnIn || "").replace("T", " ")}</strong>
                    </span>
                  )}
                </div>
              )}

              {/* Public POD/EIR Photo Proof (if uploaded by driver) */}
              {photoItems.length > 0 && (
                <div className="pt-2 border-t border-slate-100">
                  <div className="text-[11px] font-bold text-slate-500 mb-2">
                    ภาพถ่ายหลักฐานหน้างาน ({photoItems.length} รูป)
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {photoItems.map((ph) => (
                      <div
                        key={ph.key}
                        className="rounded-lg border border-slate-200 overflow-hidden bg-slate-50"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={ph.url}
                          alt={ph.label}
                          className="w-full h-24 object-cover"
                        />
                        <div className="px-2 py-1 text-[10px] font-semibold text-slate-600 truncate">
                          {ph.label}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer Contact */}
      <div className="text-center text-xs text-slate-400 pt-2">
        ข้อมูลสถานะอัปเดตจากระบบ {companyName}
        {companyPhone ? ` • ติดต่อฝ่าย CS โทร ${companyPhone}` : ""}
      </div>
    </div>
  );
}
