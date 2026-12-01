"use client";

import React, { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Printer, FileText, Truck } from "lucide-react";
import { useTMS } from "@/components/TMSProvider";
import { formatThaiDate } from "@/lib/calculations";

function PrintContent() {
  const searchParams = useSearchParams();
  const { state, ready } = useTMS();

  const initialBooking = searchParams.get("booking") || "";
  const initialTrip = searchParams.get("trip") || "";

  const [mode, setMode] = useState<"filled" | "blank">(
    initialBooking ? "filled" : "filled"
  );
  const [selectedKey, setSelectedKey] = useState<string>(
    initialBooking && initialTrip ? `${initialBooking}::${initialTrip}` : ""
  );
  const [companyNameOverride, setCompanyNameOverride] = useState<string | null>(null);
  const companyName =
    companyNameOverride ??
    state.companyProfile?.name ??
    "บริษัท ทรัค ทีเอ็มเอส ทรานสปอร์ต จำกัด";

  const allTripOptions = useMemo(() => {
    const opts: Array<{
      key: string;
      label: string;
      booking: (typeof state.jobs)[number];
      trip: (typeof state.jobs)[number]["containers"][number];
    }> = [];
    for (const b of state.jobs) {
      for (const c of b.containers) {
        opts.push({
          key: `${b.id}::${c.id}`,
          label: `${b.id} · ${c.number || "(ยังไม่ระบุเบอร์ตู้)"} · ${b.customer}${c.driver ? ` (${c.driver})` : ""}`,
          booking: b,
          trip: c,
        });
      }
    }
    return opts;
  }, [state.jobs]);

  const activeOption = useMemo(() => {
    if (mode === "blank") return undefined;
    if (selectedKey) {
      return allTripOptions.find((o) => o.key === selectedKey);
    }
    return allTripOptions[0];
  }, [mode, selectedKey, allTripOptions]);

  const booking = activeOption?.booking;
  const trip = activeOption?.trip;
  const isBlank = mode === "blank" || !booking || !trip;

  if (!ready) {
    return (
      <div className="py-16 text-center text-slate-500 text-sm">
        กำลังเตรียมใบงานคนขับรถ...
      </div>
    );
  }

  const jobType = booking?.jobType || "Export";
  const box = (checked: boolean) => (checked ? "☑" : "☐");

  return (
    <div className="space-y-5">
      {/* Control Bar (Hidden on Print) */}
      <div className="no-print bg-white rounded-2xl border border-slate-200 p-4 md:p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              ใบงานพนักงานขับรถ (Driver Job Order — A4)
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              เลือกพิมพ์จากข้อมูลตู้จริงในระบบ หรือพิมพ์แบบฟอร์มเปล่าให้คนขับพกไปจดหน้างาน
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#195c72] hover:bg-[#134758] text-white text-sm font-semibold shadow-sm"
          >
            <Printer className="h-4 w-4" />
            สั่งพิมพ์ A4 / บันทึก PDF
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-3 border-t border-slate-100">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMode("filled")}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                mode === "filled"
                  ? "bg-[#195c72] text-white border-[#195c72]"
                  : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
              }`}
            >
              <Truck className="h-3.5 w-3.5" />
              ดึงข้อมูลจากระบบ
            </button>
            <button
              type="button"
              onClick={() => setMode("blank")}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                mode === "blank"
                  ? "bg-[#195c72] text-white border-[#195c72]"
                  : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              ฟอร์มเปล่ากรอกมือ
            </button>
          </div>

          {mode === "filled" && (
            <div>
              <select
                value={activeOption?.key || ""}
                onChange={(e) => setSelectedKey(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              >
                {allTripOptions.length === 0 ? (
                  <option value="">ยังไม่มีตู้ในระบบ</option>
                ) : (
                  allTripOptions.map((o) => (
                    <option key={o.key} value={o.key}>
                      {o.label}
                    </option>
                  ))
                )}
              </select>
            </div>
          )}

          <div>
            <input
              type="text"
              value={companyName}
              onChange={(e) => setCompanyNameOverride(e.target.value)}
              placeholder="ชื่อบริษัทบนหัวใบงาน"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
            />
          </div>
        </div>
      </div>

      {/* Printable A4 Sheet */}
      <div className="bg-white rounded-2xl border border-slate-300 p-6 md:p-8 shadow-sm text-slate-900 print:border-0 print:shadow-none print:p-0 print:rounded-none">
        {/* Document Header */}
        <div className="border-b-2 border-slate-900 pb-3 mb-4 flex items-start justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-slate-600">
              {companyName}
            </div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              ใบสั่งงานพนักงานขับรถ (DRIVER JOB ORDER)
            </h2>
            <div className="text-xs text-slate-700 mt-1 flex items-center gap-3">
              <span>
                ประเภทงาน:{" "}
                {isBlank ? (
                  "☐ Export   ☐ Import   ☐ ย้ายตู้เปล่า"
                ) : (
                  <>
                    {box(jobType === "Export")} Export &nbsp;
                    {box(jobType === "Import")} Import &nbsp;
                    {box(jobType === "ย้ายตู้เปล่า")} ย้ายตู้เปล่า
                  </>
                )}
              </span>
            </div>
          </div>

          <div className="text-right text-xs border border-slate-800 rounded-lg px-3 py-2 shrink-0 min-w-[170px]">
            <div className="font-bold text-sm">
              เลขที่: {isBlank ? "BK-................" : booking.id}
            </div>
            <div>
              Ref/D/O: {isBlank ? "........................" : booking.refDocNo || "—"}
            </div>
            <div>
              นัดรับตู้:{" "}
              {isBlank
                ? "....../....../........"
                : formatThaiDate(booking.plannedPickup)}
            </div>
          </div>
        </div>

        {/* Box 1: Driver & Vehicle */}
        <div className="border border-slate-800 rounded-lg p-3 mb-3 text-xs">
          <div className="font-bold text-slate-900 border-b border-slate-300 pb-1 mb-2">
            1. ข้อมูลพนักงานขับรถ & รถขนส่ง
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-1.5">
            <div>
              <span className="font-semibold">ชื่อพนักงานขับรถ:</span>{" "}
              {isBlank ? "................................................" : trip.driver || "................................................"}
            </div>
            <div>
              <span className="font-semibold">เบอร์โทรศัพท์:</span>{" "}
              {isBlank ? "........................................" : trip.driverPhone || "........................................"}
            </div>
            <div>
              <span className="font-semibold">ทะเบียนหัวลาก:</span>{" "}
              {isBlank ? "........................................" : trip.tractor || "........................................"}
            </div>
            <div>
              <span className="font-semibold">ทะเบียนหางพ่วง:</span>{" "}
              {isBlank ? "........................................" : trip.trailer || "........................................"}
            </div>
            <div>
              <span className="font-semibold">เลขไมล์ตอนออกลาน:</span>{" "}
              .............................. กม.
            </div>
            <div>
              <span className="font-semibold">เลขไมล์ตอนกลับเข้าลาน:</span>{" "}
              .............................. กม.
            </div>
          </div>
        </div>

        {/* Box 2: Container & Cargo */}
        <div className="border border-slate-800 rounded-lg p-3 mb-3 text-xs">
          <div className="font-bold text-slate-900 border-b border-slate-300 pb-1 mb-2">
            2. ข้อมูลตู้คอนเทนเนอร์ สินค้า & กำหนดเวลาสำคัญ
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-1.5">
            <div>
              <span className="font-semibold">เบอร์ตู้ (Container No.):</span>{" "}
              <strong className="text-sm">
                {isBlank ? "...................................." : trip.number || "...................................."}
              </strong>
            </div>
            <div>
              <span className="font-semibold">ขนาดตู้ / เลขซีล:</span>{" "}
              {isBlank
                ? ".................. / ซีล ......................"
                : `${trip.size || "—"} / ซีล ${trip.seal || "...................."}`}
            </div>
            <div>
              <span className="font-semibold">ลูกค้าผู้ว่าจ้าง:</span>{" "}
              {isBlank ? "................................................" : trip.dispatchCustomer || booking.customer}
            </div>
            <div>
              <span className="font-semibold">ชนิดสินค้า / อุณหภูมิตู้:</span>{" "}
              {isBlank
                ? ".......................... / .......... °C"
                : `${booking.cargo || "—"}${booking.temperature ? ` (${booking.temperature} °C)` : ""}`}
            </div>
            <div>
              <span className="font-semibold">ชื่อเรือ / วอยเรือ:</span>{" "}
              {isBlank
                ? "................................................"
                : [booking.ship, booking.voyage].filter(Boolean).join(" / ") || "—"}
            </div>
            <div>
              <span className="font-semibold">Time Slot เข้าท่า / น้ำหนัก VGM:</span>{" "}
              {isBlank
                ? "....................... / ................ กก."
                : `${trip.portTimeSlot || "—"} / ${trip.vgmKg ? `${trip.vgmKg.toLocaleString()} กก.` : "—"}`}
            </div>
            <div>
              <span className="font-semibold">เงินทดรองจ่ายก่อนออกรถ:</span>{" "}
              {isBlank
                ? ".................................... บาท"
                : trip.driverAdvance
                ? `${trip.driverAdvance.toLocaleString()} บาท (เก็บใบเสร็จเคลียร์บัญชี)`
                : "ไม่มี"}
            </div>
            <div>
              <span className="font-semibold">
                {jobType === "Import" ? "กำหนด Free Time คืนตู้:" : "กำหนด Cut-off ท่าเรือ:"}
              </span>{" "}
              <strong>
                {isBlank
                  ? "....../....../........ เวลา ............"
                  : formatThaiDate(booking.cutoffDate)}
              </strong>
            </div>
          </div>
        </div>

        {/* Box 3: 3-Point Route & Timestamps Table */}
        <div className="border border-slate-800 rounded-lg overflow-hidden mb-3 text-xs">
          <div className="bg-slate-100 font-bold text-slate-900 px-3 py-1.5 border-b border-slate-800">
            3. เส้นทางวิ่งงาน & บันทึกเวลาเข้า–ออกจริง (ให้คนขับลงเวลาทุกจุด)
          </div>
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-slate-400 bg-slate-50 text-[11px]">
                <th className="p-2 text-left border-r border-slate-300 w-32">จุดปฏิบัติงาน</th>
                <th className="p-2 text-left border-r border-slate-300">สถานที่ / ที่อยู่</th>
                <th className="p-2 text-center border-r border-slate-300 w-24">เวลาเข้า</th>
                <th className="p-2 text-center border-r border-slate-300 w-24">เวลาออก</th>
                <th className="p-2 text-center w-24">ผู้ตรวจ/เซ็น</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-300">
              <tr>
                <td className="p-2 font-semibold border-r border-slate-300">
                  1. ลานรับตู้
                </td>
                <td className="p-2 border-r border-slate-300">
                  {isBlank ? "........................................................" : booking.pickupYard || "—"}
                  {!isBlank && trip.pickup && (
                    <div className="text-[10px] text-slate-500">
                      นัดรับ: {trip.pickup.replace("T", " ")}
                    </div>
                  )}
                </td>
                <td className="p-2 border-r border-slate-300 text-center">.....:.....</td>
                <td className="p-2 border-r border-slate-300 text-center">.....:.....</td>
                <td className="p-2 text-center">................</td>
              </tr>
              <tr>
                <td className="p-2 font-semibold border-r border-slate-300">
                  2. โรงงาน / บรรจุ
                </td>
                <td className="p-2 border-r border-slate-300">
                  {isBlank
                    ? "........................................................"
                    : [trip.loading, trip.district, trip.province]
                        .filter(Boolean)
                        .join(" ") || "—"}
                  {!isBlank && trip.delivery && (
                    <div className="text-[10px] text-slate-500">
                      นัดส่ง: {trip.delivery.replace("T", " ")}
                    </div>
                  )}
                </td>
                <td className="p-2 border-r border-slate-300 text-center">.....:.....</td>
                <td className="p-2 border-r border-slate-300 text-center">.....:.....</td>
                <td className="p-2 text-center">................</td>
              </tr>
              <tr>
                <td className="p-2 font-semibold border-r border-slate-300">
                  3. ท่าเรือ / คืนตู้
                </td>
                <td className="p-2 border-r border-slate-300">
                  {isBlank ? "........................................................" : booking.returnYard || "—"}
                  <div className="text-[10px] text-slate-500">
                    เลขที่ใบ EIR: ........................................
                  </div>
                </td>
                <td className="p-2 border-r border-slate-300 text-center">.....:.....</td>
                <td className="p-2 border-r border-slate-300 text-center">.....:.....</td>
                <td className="p-2 text-center">................</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Box 4: Field Expenses & Receipts */}
        <div className="border border-slate-800 rounded-lg overflow-hidden mb-3 text-xs">
          <div className="bg-slate-100 font-bold text-slate-900 px-3 py-1.5 border-b border-slate-800">
            4. บันทึกค่าใช้จ่ายหน้างาน & เงินสำรองจ่าย (แนบใบเสร็จส่งคืนออฟฟิศทุกใบ)
          </div>
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-slate-400 bg-slate-50 text-[11px]">
                <th className="p-1.5 text-left border-r border-slate-300">รายการค่าใช้จ่าย</th>
                <th className="p-1.5 text-right border-r border-slate-300 w-32">จำนวนเงิน (บาท)</th>
                <th className="p-1.5 text-center border-r border-slate-300 w-28">ใบเสร็จแนบ</th>
                <th className="p-1.5 text-left w-44">หมายเหตุ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-300">
              {[
                "ค่ารับตู้ / ค่ายกตู้",
                "ค่าผ่านท่า / ค่าบัตรเข้าท่า",
                "ค่าคืนตู้ / ค่าล้างตู้",
                "ค่าน้ำมัน / ทางด่วน / อื่น ๆ",
              ].map((item) => (
                <tr key={item}>
                  <td className="p-1.5 border-r border-slate-300">{item}</td>
                  <td className="p-1.5 border-r border-slate-300 text-right">
                    .........................
                  </td>
                  <td className="p-1.5 border-r border-slate-300 text-center">
                    ☐ มี &nbsp; ☐ ไม่มี
                  </td>
                  <td className="p-1.5" />
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Box 5: Notes */}
        <div className="border border-slate-800 rounded-lg p-2.5 mb-5 text-xs">
          <span className="font-bold">หมายเหตุ / คำสั่งพิเศษ: </span>
          <span>
            {isBlank
              ? "................................................................................................................................................"
              : trip.extra || "................................................................................................................................................"}
          </span>
        </div>

        {/* Box 6: 4-Party Signatures */}
        <div className="grid grid-cols-4 gap-4 pt-3 text-center text-[11px] text-slate-700">
          <div>
            <div className="border-b border-slate-500 h-9 mb-1" />
            ผู้สั่งงาน (ฝ่ายจัดรถ)
          </div>
          <div>
            <div className="border-b border-slate-500 h-9 mb-1" />
            พนักงานขับรถ (พขร.)
          </div>
          <div>
            <div className="border-b border-slate-500 h-9 mb-1" />
            ผู้รับ/ส่งสินค้า (ลูกค้า)
          </div>
          <div>
            <div className="border-b border-slate-500 h-9 mb-1" />
            บัญชีรับคืนใบงาน & EIR
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PrintPage() {
  return (
    <Suspense
      fallback={
        <div className="py-16 text-center text-slate-500 text-sm">
          กำลังเตรียมใบงานคนขับรถ...
        </div>
      }
    >
      <PrintContent />
    </Suspense>
  );
}
