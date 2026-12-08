"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Download,
  Columns3,
  Copy,
  Check,
  Printer,
  Clock,
  Snowflake,
} from "lucide-react";
import {
  DISPATCH_FIVE_LEGS,
  TRIP_STAGES,
  type Booking,
  type ContainerTrip,
  type DispatchLegKey,
  type MasterEntry,
  type TripStage,
} from "@/types/tms";
import {
  formatThaiDate,
  getCutoffUrgency,
  validateIso6346Container,
} from "@/lib/calculations";
import {
  countRecordedTimestamps,
  diffMinutes,
  formatDurationThai,
  getLegByKey,
} from "./DispatchFiveLegModals";

interface DispatchSheetViewProps {
  rows: { booking: Booking; trip: ContainerTrip }[];
  drivers: MasterEntry[];
  tractors: MasterEntry[];
  trailers: MasterEntry[];
  now: string;
  onUpdateStage: (bookingId: string, tripId: string, stage: TripStage) => void;
  onPatchTrip: (
    bookingId: string,
    trip: ContainerTrip,
    patch: Partial<ContainerTrip>
  ) => void;
  onOpenLegModal: (
    bookingId: string,
    tripId: string,
    legKey: DispatchLegKey
  ) => void;
  onOpenTimeModal: (bookingId: string, tripId: string) => void;
  onOpenBookingModal?: (bookingId: string) => void;
  onCopyLine: (booking: Booking, trip: ContainerTrip) => void;
  copiedId: string | null;
  onExportToast: (msg: string) => void;
}

const STAGE_STYLE: Record<TripStage, string> = {
  รอบรรจุ: "bg-rose-50 text-rose-700 border-rose-200",
  รับตู้แล้ว: "bg-amber-50 text-amber-800 border-amber-200",
  ถึงหน้างาน: "bg-purple-50 text-purple-700 border-purple-200",
  กำลังวิ่ง: "bg-sky-50 text-sky-700 border-sky-200",
  คืนตู้: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

function shortTime(iso?: string): string {
  if (!iso) return "";
  if (iso.length >= 16 && iso.includes("T")) return iso.slice(11, 16);
  return iso;
}

export function DispatchSheetView({
  rows,
  drivers,
  tractors,
  trailers,
  now,
  onUpdateStage,
  onPatchTrip,
  onOpenLegModal,
  onOpenTimeModal,
  onOpenBookingModal,
  onCopyLine,
  copiedId,
  onExportToast,
}: DispatchSheetViewProps) {
  const [showCols, setShowCols] = useState({
    route: true,
    spec: true,
    fiveLegs: true,
    timestamps: false,
    note: true,
  });
  const [showColMenu, setShowColMenu] = useState(false);

  const exportCsv = () => {
    const headers = [
      "ลำดับ",
      "บุ๊กกิ้ง",
      "ประเภทงาน",
      "Cut-off/FreeTime",
      "ลูกค้า",
      "รับตู้",
      "ส่ง/โรงงาน",
      "คืนตู้",
      "เบอร์ตู้",
      "ขนาด",
      "ซีล",
      "สถานะ",
      "พขร.หลัก",
      "หัวลาก",
      "หางพ่วง",
      "ขา1-รับ",
      "ขา2-พักรับ",
      "ขา3-ส่ง",
      "ขา4-พักคืน",
      "ขา5-คืน",
      "เข้ารับ",
      "ออกรับ",
      "ถึงโรงงาน",
      "ออกโรงงาน",
      "เข้าคืน",
      "ออกคืน",
      "หมายเหตุ",
    ];
    const esc = (v: unknown) => {
      const s = String(v ?? "").replace(/"/g, '""');
      return `"${s}"`;
    };
    const lines = [
      headers.map(esc).join(","),
      ...rows.map(({ booking, trip }, idx) =>
        [
          idx + 1,
          booking.id,
          booking.jobType || "Export",
          booking.cutoffDate || "",
          booking.customer,
          booking.pickupYard || "",
          trip.loading || "",
          booking.returnYard || "",
          trip.number || "",
          booking.containerSize || trip.size || "",
          trip.seal || "",
          trip.stage,
          trip.driver || "",
          trip.tractor || "",
          trip.trailer || "",
          getLegByKey(trip, "pickup")?.driver || "",
          getLegByKey(trip, "parkPickup")?.driver || "",
          getLegByKey(trip, "deliver")?.driver || "",
          getLegByKey(trip, "parkReturn")?.driver || "",
          getLegByKey(trip, "return")?.driver || "",
          shortTime(trip.actualTimestamps?.pickupIn),
          shortTime(trip.actualTimestamps?.pickupOut),
          shortTime(trip.actualTimestamps?.factoryIn),
          shortTime(trip.actualTimestamps?.factoryOut),
          shortTime(trip.actualTimestamps?.returnIn),
          shortTime(trip.actualTimestamps?.returnOut),
          trip.dispatchNote || "",
        ]
          .map(esc)
          .join(",")
      ),
    ];
    const blob = new Blob(["\uFEFF" + lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `truck-tms-dispatch-${now || "sheet"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onExportToast("ส่งออกไฟล์ CSV (เปิดใน Google Sheets / Excel ได้ทันที) แล้ว ✓");
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-300 shadow-sm overflow-hidden">
      {/* Google Sheets–style Toolbar */}
      <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 flex-wrap text-xs">
        <div className="flex items-center gap-2 text-slate-600">
          <span className="inline-flex items-center gap-1.5 font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md">
            📊 โหมดตารางชีต (แก้ไขในช่องได้ทันที)
          </span>
          <span className="text-[11px] text-slate-500 hidden sm:inline">
            แสดง <strong>{rows.length}</strong> รายการ · คลิกแก้เบอร์ตู้/ซีล/พขร./รถ/หมายเหตุในตารางได้เลย
          </span>
        </div>

        <div className="flex items-center gap-2 relative">
          <button
            type="button"
            onClick={() => setShowColMenu((v) => !v)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold"
          >
            <Columns3 className="h-3.5 w-3.5" />
            เลือกคอลัมน์
          </button>

          {showColMenu && (
            <div className="absolute right-0 top-10 z-30 w-52 rounded-xl border border-slate-200 bg-white shadow-xl p-2.5 space-y-1.5 text-xs">
              <div className="font-bold text-slate-800 pb-1 border-b border-slate-100">
                แสดงกลุ่มคอลัมน์
              </div>
              {(
                [
                  ["route", "เส้นทาง (รับ / ส่ง / คืน)"],
                  ["spec", "ขนาดตู้ / ซีล / อุณหภูมิ"],
                  ["fiveLegs", "จ่ายงานแยก 5 ขา"],
                  ["timestamps", "เวลาจริง (เข้า-ออก 6 จุด)"],
                  ["note", "หมายเหตุจัดรถ"],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-center gap-2 cursor-pointer py-0.5 text-slate-700 hover:text-slate-900"
                >
                  <input
                    type="checkbox"
                    checked={showCols[key]}
                    onChange={(e) =>
                      setShowCols((p) => ({ ...p, [key]: e.target.checked }))
                    }
                  />
                  {label}
                </label>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold shadow-sm"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Datalists for fast inline autocomplete */}
      <datalist id="sheet-tractors-datalist">
        {tractors.map((v) => (
          <option key={v.id} value={v.plateNo || v.name} />
        ))}
      </datalist>
      <datalist id="sheet-trailers-datalist">
        {trailers.map((v) => (
          <option key={v.id} value={v.plateNo || v.name} />
        ))}
      </datalist>

      {/* Spreadsheet Grid */}
      <div className="overflow-x-auto max-h-[72vh]">
        <table className="w-full border-collapse text-[12px] whitespace-nowrap">
          <thead className="sticky top-0 z-20 bg-slate-100 text-slate-700 font-bold select-none">
            <tr className="border-b border-slate-300">
              <th className="sticky left-0 z-30 bg-slate-100 border-r border-slate-300 px-1 py-2 text-center w-[36px] min-w-[36px] max-w-[36px] text-slate-500">
                #
              </th>
              <th className="sticky left-[36px] z-30 bg-slate-100 border-r border-slate-300 px-2.5 py-2 text-left w-[96px] min-w-[96px] max-w-[96px]">
                บุ๊กกิ้ง
              </th>
              <th className="sticky left-[132px] z-30 bg-slate-100 border-r border-slate-300 px-2.5 py-2 text-left w-[165px] min-w-[165px] max-w-[165px] shadow-[3px_0_6px_-2px_rgba(0,0,0,0.12)]">
                ลูกค้า
              </th>
              <th className="border-r border-slate-200 px-2 py-2 text-center">
                ประเภท
              </th>
              <th className="border-r border-slate-200 px-2 py-2 text-center">
                Cut-off / FT
              </th>
              {showCols.route && (
                <>
                  <th className="border-r border-slate-200 px-2.5 py-2 text-left">
                    รับตู้
                  </th>
                  <th className="border-r border-slate-200 px-2.5 py-2 text-left">
                    โรงงาน / ส่ง
                  </th>
                  <th className="border-r border-slate-200 px-2.5 py-2 text-left">
                    คืนตู้
                  </th>
                </>
              )}
              <th className="border-r border-slate-200 px-2.5 py-2 text-left min-w-[130px]">
                เบอร์ตู้ ✎
              </th>
              {showCols.spec && (
                <>
                  <th className="border-r border-slate-200 px-2 py-2 text-center">
                    ขนาด / ❄
                  </th>
                  <th className="border-r border-slate-200 px-2 py-2 text-left min-w-[100px]">
                    ซีล ✎
                  </th>
                </>
              )}
              <th className="border-r border-slate-200 px-2 py-2 text-center">
                สถานะ ▾
              </th>
              <th className="border-r border-slate-200 px-2 py-2 text-left min-w-[140px]">
                พขร.หลัก ▾
              </th>
              <th className="border-r border-slate-200 px-2 py-2 text-left min-w-[105px]">
                หัวลาก ✎
              </th>
              <th className="border-r border-slate-200 px-2 py-2 text-left min-w-[105px]">
                หางพ่วง ✎
              </th>
              {showCols.fiveLegs &&
                DISPATCH_FIVE_LEGS.map((l) => (
                  <th
                    key={l.key}
                    className="border-r border-slate-200 px-2 py-2 text-center bg-cyan-50/70 text-[#0f3d4c] min-w-[74px]"
                  >
                    {l.label}
                  </th>
                ))}
              <th className="border-r border-slate-200 px-2 py-2 text-center">
                เวลาจริง
              </th>
              {showCols.timestamps && (
                <>
                  <th className="border-r border-slate-200 px-2 py-2 text-center bg-slate-50">
                    เข้ารับ
                  </th>
                  <th className="border-r border-slate-200 px-2 py-2 text-center bg-slate-50">
                    ออกรับ
                  </th>
                  <th className="border-r border-slate-200 px-2 py-2 text-center bg-slate-50">
                    ถึง รง.
                  </th>
                  <th className="border-r border-slate-200 px-2 py-2 text-center bg-slate-50">
                    ออก รง.
                  </th>
                  <th className="border-r border-slate-200 px-2 py-2 text-center bg-slate-50">
                    เข้าคืน
                  </th>
                  <th className="border-r border-slate-200 px-2 py-2 text-center bg-slate-50">
                    ออกคืน
                  </th>
                </>
              )}
              {showCols.note && (
                <th className="border-r border-slate-200 px-2.5 py-2 text-left min-w-[160px]">
                  หมายเหตุจัดรถ ✎
                </th>
              )}
              <th className="px-2.5 py-2 text-center">คำสั่ง</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200">
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={26}
                  className="py-12 text-center text-slate-500 text-sm"
                >
                  ไม่พบรายการงานตามเงื่อนไขที่กรองอยู่
                </td>
              </tr>
            ) : (
              rows.map(({ booking, trip }, idx) => {
                const cutoff =
                  trip.stage !== "คืนตู้"
                    ? getCutoffUrgency(booking.cutoffDate, now)
                    : null;
                const tsCount = countRecordedTimestamps(trip.actualTimestamps);
                const factoryWait = diffMinutes(
                  trip.actualTimestamps?.factoryIn,
                  trip.actualTimestamps?.factoryOut
                );
                const rowBg = !trip.driver
                  ? "bg-rose-50/40"
                  : trip.stage === "คืนตู้"
                  ? "bg-emerald-50/30"
                  : idx % 2 === 1
                  ? "bg-slate-50/60"
                  : "bg-white";
                const stickyBg = !trip.driver
                  ? "bg-[#fff5f6]"
                  : trip.stage === "คืนตู้"
                  ? "bg-[#f2fbf7]"
                  : idx % 2 === 1
                  ? "bg-[#f8fafc]"
                  : "bg-white";

                return (
                  <tr
                    key={trip.id}
                    className={`${rowBg} hover:bg-cyan-50/50 transition-colors group`}
                  >
                    {/* Sticky # */}
                    <td
                      className={`sticky left-0 z-20 ${stickyBg} group-hover:bg-[#ecfeff] border-r border-slate-300 px-1 py-1.5 text-center w-[36px] min-w-[36px] max-w-[36px] text-slate-400 font-mono text-[11px]`}
                    >
                      {idx + 1}
                    </td>

                    {/* Sticky Booking ID */}
                    <td
                      className={`sticky left-[36px] z-20 ${stickyBg} group-hover:bg-[#ecfeff] border-r border-slate-300 px-2.5 py-1.5 w-[96px] min-w-[96px] max-w-[96px] font-mono font-bold`}
                    >
                      {onOpenBookingModal ? (
                        <button
                          type="button"
                          onClick={() => onOpenBookingModal(booking.id)}
                          className="text-[#195c72] hover:underline text-left"
                        >
                          {booking.id}
                        </button>
                      ) : (
                        <Link
                          href={`/bookings/${encodeURIComponent(booking.id)}`}
                          className="text-[#195c72] hover:underline"
                        >
                          {booking.id}
                        </Link>
                      )}
                    </td>

                    {/* Sticky Customer */}
                    <td
                      className={`sticky left-[132px] z-20 ${stickyBg} group-hover:bg-[#ecfeff] border-r border-slate-300 px-2.5 py-1.5 w-[165px] min-w-[165px] max-w-[165px] font-semibold text-slate-900 truncate shadow-[3px_0_6px_-2px_rgba(0,0,0,0.12)]`}
                      title={booking.customer}
                    >
                      {booking.customer}
                    </td>

                    {/* Job Type */}
                    <td className="border-r border-slate-200 px-2 py-1.5 text-center">
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[11px]">
                        {booking.jobType || "Export"}
                      </span>
                    </td>

                    {/* Cutoff */}
                    <td
                      className={`border-r border-slate-200 px-2 py-1.5 text-center font-medium tabular-nums ${
                        cutoff?.level === "overdue"
                          ? "text-rose-600 font-bold"
                          : cutoff?.level === "soon"
                          ? "text-amber-700 font-bold"
                          : "text-slate-600"
                      }`}
                    >
                      {booking.cutoffDate ? formatThaiDate(booking.cutoffDate) : "—"}
                    </td>

                    {/* Route 3 Columns */}
                    {showCols.route && (
                      <>
                        <td
                          className="border-r border-slate-200 px-2.5 py-1.5 text-slate-700 max-w-[140px] truncate"
                          title={booking.pickupYard || ""}
                        >
                          {booking.pickupYard || "—"}
                        </td>
                        <td
                          className="border-r border-slate-200 px-2.5 py-1.5 text-slate-700 max-w-[150px] truncate"
                          title={trip.loading || ""}
                        >
                          {trip.loading || "—"}
                        </td>
                        <td
                          className="border-r border-slate-200 px-2.5 py-1.5 text-slate-700 max-w-[140px] truncate"
                          title={booking.returnYard || ""}
                        >
                          {booking.returnYard || "—"}
                        </td>
                      </>
                    )}

                    {/* Inline Editable Container No + Live ISO 6346 Check */}
                    <td className="border-r border-slate-200 p-0">
                      {(() => {
                        const iso = validateIso6346Container(trip.number);
                        return (
                          <div className="relative">
                            <input
                              type="text"
                              defaultValue={trip.number || ""}
                              key={`num-${trip.id}-${trip.number || ""}`}
                              placeholder="ใส่เบอร์ตู้..."
                              title={iso.message || "กรอกเบอร์ตู้ 11 หลัก (ตรวจ ISO 6346 อัตโนมัติ)"}
                              onBlur={(e) => {
                                const v = e.target.value.trim().toUpperCase();
                                if (v !== (trip.number || "")) {
                                  onPatchTrip(booking.id, trip, { number: v });
                                }
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") e.currentTarget.blur();
                              }}
                              className={`w-full h-full px-2.5 py-1.5 bg-transparent font-mono font-bold uppercase focus:bg-white focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#195c72] ${
                                iso.status === "invalid"
                                  ? "text-rose-600 bg-rose-50/70"
                                  : "text-slate-900"
                              }`}
                            />
                            {iso.status === "invalid" && (
                              <div className="px-2 pb-1 text-[9px] font-bold text-rose-600 leading-tight">
                                ⚠️ {iso.expectedDigit !== undefined ? `หลักท้ายควรเป็น ${iso.expectedDigit}` : "รูปแบบผิด"}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </td>

                    {/* Size / Temp & Seal */}
                    {showCols.spec && (
                      <>
                        <td className="border-r border-slate-200 px-2 py-1.5 text-center text-slate-700">
                          <span>{booking.containerSize || trip.size || "—"}</span>
                          {booking.temperature && (
                            <span className="ml-1 inline-flex items-center gap-0.5 text-sky-700 font-bold">
                              <Snowflake className="h-3 w-3" />
                              {booking.temperature}°
                            </span>
                          )}
                        </td>
                        <td className="border-r border-slate-200 p-0">
                          <input
                            type="text"
                            defaultValue={trip.seal || ""}
                            key={`seal-${trip.id}-${trip.seal || ""}`}
                            placeholder="ซีล..."
                            onBlur={(e) => {
                              const v = e.target.value.trim();
                              if (v !== (trip.seal || "")) {
                                onPatchTrip(booking.id, trip, {
                                  seal: v || undefined,
                                });
                              }
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") e.currentTarget.blur();
                            }}
                            className="w-full h-full px-2 py-1.5 bg-transparent font-mono text-slate-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#195c72]"
                          />
                        </td>
                      </>
                    )}

                    {/* Inline Stage Dropdown */}
                    <td className="border-r border-slate-200 px-1.5 py-1 text-center">
                      <select
                        aria-label="สถานะ"
                        value={trip.stage}
                        onChange={(e) =>
                          onUpdateStage(
                            booking.id,
                            trip.id,
                            e.target.value as TripStage
                          )
                        }
                        className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold border cursor-pointer focus:outline-none ${STAGE_STYLE[trip.stage]}`}
                      >
                        {TRIP_STAGES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>

                    {/* Inline Driver Select */}
                    <td className="border-r border-slate-200 p-0">
                      <select
                        aria-label="เลือก พขร."
                        value={trip.driverRef || ""}
                        onChange={(e) => {
                          const id = e.target.value;
                          if (!id) {
                            onPatchTrip(booking.id, trip, {
                              driverRef: undefined,
                              driver: "",
                              driverPhone: "",
                            });
                            return;
                          }
                          const d = drivers.find((x) => x.id === id);
                          if (!d) return;
                          onPatchTrip(booking.id, trip, {
                            driverRef: d.id,
                            driver: d.name,
                            driverPhone: d.phone || trip.driverPhone || "",
                            tractor: d.assignedTractor || trip.tractor || "",
                            stage:
                              trip.stage === "รอบรรจุ"
                                ? "กำลังวิ่ง"
                                : trip.stage,
                          });
                        }}
                        className={`w-full px-2 py-1.5 bg-transparent font-semibold cursor-pointer focus:bg-white focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#195c72] ${
                          trip.driver ? "text-slate-900" : "text-rose-600"
                        }`}
                      >
                        <option value="">
                          {trip.driver && !trip.driverRef
                            ? trip.driver
                            : "— รอจัด พขร. —"}
                        </option>
                        {drivers.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </td>

                    {/* Inline Tractor */}
                    <td className="border-r border-slate-200 p-0">
                      <input
                        type="text"
                        list="sheet-tractors-datalist"
                        defaultValue={trip.tractor || ""}
                        key={`tr-${trip.id}-${trip.tractor || ""}`}
                        placeholder="หัวลาก..."
                        onBlur={(e) => {
                          const v = e.target.value.trim();
                          if (v !== (trip.tractor || "")) {
                            onPatchTrip(booking.id, trip, { tractor: v });
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") e.currentTarget.blur();
                        }}
                        className="w-full px-2 py-1.5 bg-transparent text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#195c72]"
                      />
                    </td>

                    {/* Inline Trailer */}
                    <td className="border-r border-slate-200 p-0">
                      <input
                        type="text"
                        list="sheet-trailers-datalist"
                        defaultValue={trip.trailer || ""}
                        key={`tl-${trip.id}-${trip.trailer || ""}`}
                        placeholder="หางพ่วง..."
                        onBlur={(e) => {
                          const v = e.target.value.trim();
                          if (v !== (trip.trailer || "")) {
                            onPatchTrip(booking.id, trip, { trailer: v });
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") e.currentTarget.blur();
                        }}
                        className="w-full px-2 py-1.5 bg-transparent text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#195c72]"
                      />
                    </td>

                    {/* 5-Leg Columns */}
                    {showCols.fiveLegs &&
                      DISPATCH_FIVE_LEGS.map((l) => {
                        const assigned = getLegByKey(trip, l.key);
                        return (
                          <td
                            key={l.key}
                            className="border-r border-slate-200 px-1 py-1 text-center"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                onOpenLegModal(booking.id, trip.id, l.key)
                              }
                              title={
                                assigned
                                  ? `${l.fullLabel}: ${assigned.driver}`
                                  : `คลิกจ่าย ${l.fullLabel}`
                              }
                              className={`w-full px-1.5 py-0.5 rounded text-[11px] font-semibold truncate max-w-[82px] transition-colors ${
                                assigned
                                  ? assigned.isSubcontract
                                    ? "bg-amber-100 text-amber-900 hover:bg-amber-200"
                                    : "bg-emerald-100 text-emerald-900 hover:bg-emerald-200"
                                  : "text-slate-400 hover:bg-slate-100 hover:text-[#195c72]"
                              }`}
                            >
                              {assigned ? assigned.driver : "+"}
                            </button>
                          </td>
                        );
                      })}

                    {/* Actual Time Summary Button */}
                    <td className="border-r border-slate-200 px-1.5 py-1 text-center">
                      <button
                        type="button"
                        onClick={() => onOpenTimeModal(booking.id, trip.id)}
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-bold border ${
                          factoryWait !== null && factoryWait > 180
                            ? "bg-rose-50 text-rose-700 border-rose-300"
                            : tsCount > 0
                            ? "bg-cyan-50 text-cyan-900 border-cyan-200"
                            : "bg-white text-slate-500 border-slate-200 hover:bg-slate-50"
                        }`}
                        title={
                          factoryWait !== null
                            ? `รอโรงงาน ${formatDurationThai(factoryWait)}`
                            : "คลิกปั๊มเวลาจริง 7 จุด"
                        }
                      >
                        <Clock className="h-3 w-3" />
                        {tsCount}/7
                      </button>
                    </td>

                    {/* Optional 6 Actual Timestamp Cells */}
                    {showCols.timestamps && (
                      <>
                        {(
                          [
                            "pickupIn",
                            "pickupOut",
                            "factoryIn",
                            "factoryOut",
                            "returnIn",
                            "returnOut",
                          ] as const
                        ).map((k) => (
                          <td
                            key={k}
                            onClick={() => onOpenTimeModal(booking.id, trip.id)}
                            className="border-r border-slate-200 px-2 py-1.5 text-center font-mono text-[11px] text-slate-700 cursor-pointer hover:bg-cyan-50"
                          >
                            {shortTime(trip.actualTimestamps?.[k]) || "—"}
                          </td>
                        ))}
                      </>
                    )}

                    {/* Inline Dispatch Note */}
                    {showCols.note && (
                      <td className="border-r border-slate-200 p-0">
                        <input
                          type="text"
                          defaultValue={trip.dispatchNote || ""}
                          key={`note-${trip.id}-${trip.dispatchNote || ""}`}
                          placeholder="เพิ่มหมายเหตุ..."
                          onBlur={(e) => {
                            const v = e.target.value.trim();
                            if (v !== (trip.dispatchNote || "")) {
                              onPatchTrip(booking.id, trip, {
                                dispatchNote: v || undefined,
                              });
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") e.currentTarget.blur();
                          }}
                          className="w-full px-2.5 py-1.5 bg-transparent text-slate-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#195c72]"
                        />
                      </td>
                    )}

                    {/* Quick Actions */}
                    <td className="px-2 py-1 text-center">
                      <div className="inline-flex items-center gap-1">
                        {trip.driver && (
                          <button
                            type="button"
                            onClick={() => onCopyLine(booking, trip)}
                            title="คัดลอกส่ง LINE คนขับ"
                            className="p-1 rounded bg-[#06C755] hover:bg-[#05b04b] text-white"
                          >
                            {copiedId === trip.id ? (
                              <Check className="h-3 w-3" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                          </button>
                        )}
                        <Link
                          href={`/print?booking=${encodeURIComponent(
                            booking.id
                          )}&trip=${encodeURIComponent(trip.id)}`}
                          title="พิมพ์ใบงาน A4"
                          className="p-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700"
                        >
                          <Printer className="h-3 w-3" />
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
  );
}
