"use client";

import React, { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Printer, FileText, Truck, Copy, Check, ShieldCheck } from "lucide-react";
import { useTMS } from "@/components/TMSProvider";
import {
  CorporateDocHeader,
  CorporateSignatureBlock,
} from "@/components/CorporateA4Document";
import { formatThaiDate } from "@/lib/calculations";

function PrintContent() {
  const searchParams = useSearchParams();
  const { state, ready, showToast } = useTMS();

  const initialBooking = searchParams.get("booking") || "";
  const initialTrip = searchParams.get("trip") || "";

  const [mode, setMode] = useState<"filled" | "blank">(
    initialBooking ? "filled" : "filled"
  );
  const [docFormType, setDocFormType] = useState<"jobwork" | "truck_request">("jobwork");
  const [copiedType, setCopiedType] = useState<"" | "jobwork" | "truck">("");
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

  const driverMaster = state.masters.drivers.find(
    (d) => d.name === trip?.driver || d.id === trip?.driverRef
  );
  const maskedIdCard = driverMaster?.idCardNo
    ? driverMaster.idCardNo.replace(/^(\d).+(\d{3})$/, "$1-xxxx-xxxxx-$2")
    : "—";

  const ventText = booking?.ventilationValue
    ? `${booking.ventilationValue}${booking.ventilationUnit || "%"}`
    : "—";
  const tempText = booking?.temperature ? `${booking.temperature}°C` : "—";

  const handleCopyText = async (kind: "jobwork" | "truck") => {
    if (!booking || !trip) return;
    const text =
      kind === "jobwork"
        ? [
            `📋 [JOBWORK ส่งต่องาน] ${booking.id} (${booking.jobType || "Export"})`,
            `ลูกค้า: ${booking.customer}`,
            `Booking/DO: ${booking.refDocNo || "—"} | เรือ/วอย: ${booking.ship || "—"} ${booking.voyage || ""}`,
            `วันนัดรับ: ${booking.plannedPickup ? formatThaiDate(booking.plannedPickup) : "—"} | Cut-Off/Free Time: ${booking.cutoffDate ? formatThaiDate(booking.cutoffDate) : "—"}`,
            `ขนาดตู้: ${booking.containerSize || trip.size || "—"} | เบอร์ตู้: ${trip.number || "รอระบุ"} | ซีล: ${trip.seal || "—"}`,
            `สินค้า: ${booking.cargo || "—"} (${booking.cargoCategory || "General"})${booking.cargoWeightTon ? ` • ~${booking.cargoWeightTon} ตัน` : ""}${booking.dgUnClass ? ` [DG: ${booking.dgUnClass}]` : ""}`,
            `รูปแบบวิ่ง: ${booking.operationMode || "วิ่งรอโหลดกลับเลย (Live Load)"}${booking.needGenset ? " | ⚡ ต้องใช้ Genset" : ""}`,
            `❄️ ตู้เย็น: Set Temp ${tempText} | Vent ${ventText}${booking.humidityPct ? ` | Humidity ${booking.humidityPct}` : ""}${booking.preCooling ? " | Pre-Cooling" : ""}`,
            `ลานรับตู้: ${booking.pickupYard || "—"} → ลานคืนตู้: ${booking.returnYard || "—"}`,
            booking.factoryRequirements ? `⚠️ เงื่อนไขหน้าโรงงาน: ${booking.factoryRequirements}` : null,
            `🚛 พขร.: ${trip.driver || "รอจัดรถ"} (${trip.driverPhone || "—"}) | หัวลาก: ${trip.tractor || "—"} | หาง: ${trip.trailer || "—"}`,
          ]
            .filter(Boolean)
            .join("\n")
        : [
            `🚛 [ใบแจ้งขอรถ & ยืนยันทะเบียนเข้าหน้างาน]`,
            `อ้างอิงงาน: ${booking.id} / Booking: ${booking.refDocNo || "—"}`,
            `ลูกค้า/โรงงาน: ${booking.customer}`,
            `วันนัดเข้าโหลด: ${booking.plannedPickup ? formatThaiDate(booking.plannedPickup) : "—"} | Cut-Off: ${booking.cutoffDate ? formatThaiDate(booking.cutoffDate) : "—"}`,
            `ทะเบียนหัวลาก: ${trip.tractor || "—"}`,
            `ทะเบียนหางพ่วง: ${trip.trailer || "—"}`,
            `พนักงานขับรถ: ${trip.driver || "—"}`,
            `เบอร์โทร พขร.: ${trip.driverPhone || driverMaster?.phone || "—"}`,
            `เลขบัตร ปชช. (PDPA): ${maskedIdCard}`,
            `ขนาดตู้: ${booking.containerSize || trip.size || "—"} | เบอร์ตู้: ${trip.number || "รับตู้หน้าลาน"}${booking.cargoWeightTon ? ` | น้ำหนัก ~${booking.cargoWeightTon} ตัน` : ""}`,
            `รูปแบบวิ่ง: ${booking.operationMode || "Live Load"}${booking.needGenset ? " • มี Genset" : ""}`,
            `Set Temp: ${tempText} | Vent: ${ventText} | ลานรับตู้: ${booking.pickupYard || "—"}`,
            booking.factoryRequirements ? `หมายเหตุโรงงาน: ${booking.factoryRequirements}` : null,
          ]
            .filter(Boolean)
            .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(kind);
      showToast(
        kind === "jobwork"
          ? "คัดลอกข้อความ Jobwork ส่งต่อ (LINE) เรียบร้อย!"
          : "คัดลอกใบแจ้งขอรถใส่ทะเบียนส่งลูกค้า/รปภ. เรียบร้อย!"
      );
      setTimeout(() => setCopiedType(""), 2500);
    } catch {
      showToast("ไม่สามารถคัดลอกได้ กรุณาคัดลอกจากหน้าพิมพ์");
    }
  };

  return (
    <div className="space-y-5">
      {/* Control Bar (Hidden on Print) */}
      <div className="no-print bg-white rounded-2xl border border-slate-200 p-4 md:p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              ใบสั่งงาน (Jobwork A4) &amp; ใบแจ้งขอรถใส่ทะเบียนรถ
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              สลับพิมพ์ใบสั่งงานคนขับรถ / ใบแจ้งขอรถยืนยันทะเบียนเข้าโรงงาน พร้อมปุ่มคัดลอกส่ง LINE 1 คลิก
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!isBlank && (
              <>
                <button
                  type="button"
                  onClick={() => handleCopyText("jobwork")}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold"
                >
                  {copiedType === "jobwork" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  คัดลอก Jobwork ส่ง LINE
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyText("truck")}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-cyan-50 hover:bg-cyan-100 border border-cyan-200 text-[#195c72] text-xs font-bold"
                >
                  {copiedType === "truck" ? <Check className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                  คัดลอกแจ้งขอรถ/ทะเบียน
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#195c72] hover:bg-[#134758] text-white text-xs font-bold shadow-sm"
            >
              <Printer className="h-4 w-4" />
              สั่งพิมพ์ A4 / PDF
            </button>
          </div>
        </div>

        {/* Form Type Switcher: Jobwork vs Truck Request */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setDocFormType("jobwork")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
              docFormType === "jobwork"
                ? "bg-[#195c72] text-white border-[#195c72]"
                : "bg-white text-slate-600 border-slate-300 hover:bg-slate-50"
            }`}
          >
            📋 1. ใบสั่งงานคนขับ (Jobwork / Driver Job Order)
          </button>
          <button
            type="button"
            onClick={() => setDocFormType("truck_request")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
              docFormType === "truck_request"
                ? "bg-emerald-700 text-white border-emerald-700"
                : "bg-white text-slate-600 border-slate-300 hover:bg-slate-50"
            }`}
          >
            🚛 2. ใบแจ้งขอรถ &amp; ยืนยันทะเบียนรถ (ส่งลูกค้า / รปภ.เข้าโหลด)
          </button>
        </div>

        {/* Sea-Freight Reefer / Truck Request Quick Preview Banner */}
        {!isBlank && docFormType === "truck_request" && (
          <div className="rounded-xl border-2 border-emerald-600 bg-white p-5 space-y-3 text-xs text-slate-800">
            <div className="flex justify-between items-start border-b border-slate-200 pb-3">
              <div>
                <div className="text-base font-extrabold text-slate-900">{companyName}</div>
                <div className="text-sm font-bold text-emerald-700 mt-0.5">
                  ใบแจ้งขอรถ &amp; ยืนยันทะเบียนรถเข้าหน้างาน (TRUCK REQUEST &amp; GATE PASS)
                </div>
              </div>
              <div className="text-right">
                <div className="font-bold">อ้างอิง: {booking.id}</div>
                <div className="text-slate-500">Booking/DO: {booking.refDocNo || "—"}</div>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-emerald-50/60 border border-emerald-200 rounded-xl p-3">
              <div><span className="text-slate-500 block">ทะเบียนหัวลาก</span><strong className="text-sm text-slate-900">{trip.tractor || "—"}</strong></div>
              <div><span className="text-slate-500 block">ทะเบียนหางพ่วง</span><strong className="text-sm text-slate-900">{trip.trailer || "—"}</strong></div>
              <div><span className="text-slate-500 block">พนักงานขับรถ</span><strong className="text-sm text-slate-900">{trip.driver || "—"}</strong></div>
              <div><span className="text-slate-500 block">เบอร์โทร / บัตร (PDPA)</span><strong className="text-slate-900">{trip.driverPhone || driverMaster?.phone || "—"}</strong><div className="text-[10px] text-slate-500">{maskedIdCard}</div></div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div><span className="text-slate-500">ลูกค้า/โรงงาน:</span> <strong>{booking.customer}</strong></div>
              <div><span className="text-slate-500">ขนาดตู้ / สินค้า:</span> <strong>{booking.containerSize || trip.size || "—"} • {booking.cargo || "—"}{booking.cargoWeightTon ? ` (${booking.cargoWeightTon} ตัน)` : ""}</strong></div>
              <div><span className="text-slate-500">ลานรับตู้:</span> <strong>{booking.pickupYard || "—"}</strong></div>
              <div><span className="text-slate-500">วันนัดรับ / Cut-Off:</span> <strong>{booking.plannedPickup ? formatThaiDate(booking.plannedPickup) : "—"} / {booking.cutoffDate ? formatThaiDate(booking.cutoffDate) : "—"}</strong></div>
              <div><span className="text-slate-500">รูปแบบวิ่ง / Genset:</span> <strong>{booking.operationMode || "Live Load"}{booking.needGenset ? " • ⚡ Genset" : ""}</strong></div>
              <div><span className="text-slate-500">Set Temp / Vent:</span> <strong className="text-sky-700">{tempText} / {ventText}</strong></div>
              {booking.factoryRequirements && (
                <div className="col-span-2 sm:col-span-3 rounded-lg bg-amber-50 border border-amber-200 px-3 py-1.5 text-amber-900">
                  <strong>⚠️ ข้อกำหนดหน้าโรงงาน:</strong> {booking.factoryRequirements}
                </div>
              )}
            </div>
          </div>
        )}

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

      {/* Printable A4 Sheet (Executive Corporate A4) */}
      <div className="bg-slate-200/60 p-3 sm:p-6 rounded-2xl print:bg-white print:p-0">
        <div className="bg-white max-w-[210mm] mx-auto border border-slate-300 shadow-lg px-7 py-6 sm:px-9 sm:py-8 text-slate-900 space-y-4 print:border-0 print:shadow-none print:px-0 print:py-0 print:max-w-none">
          {/* Executive Header */}
          <CorporateDocHeader
            companyProfile={{
              ...(state.companyProfile || {
                name: companyName,
                address: "",
                taxId: "",
                phone: "",
                bankAccount: "",
              }),
              name: companyName,
            }}
            docTitleEn={
              docFormType === "truck_request"
                ? "TRUCK REQUEST"
                : "DRIVER JOB ORDER"
            }
            docTitleTh={
              docFormType === "truck_request"
                ? "ใบแจ้งลากตู้คอนเทนเนอร์ / คำสั่งจองรถ"
                : "ใบสั่งงานพนักงานขับรถขนส่งตู้คอนเทนเนอร์"
            }
            badgeText={isBlank ? "BLANK FORM" : jobType}
            metaRows={[
              {
                label: "เลขที่งาน / Job No.",
                value: isBlank ? "BK-____________" : booking.id,
                mono: true,
                highlight: true,
              },
              {
                label: "Booking / D/O No.",
                value: isBlank ? "________________" : booking.refDocNo || "—",
                mono: true,
              },
              {
                label: "นัดรับตู้ / Pickup",
                value: isBlank
                  ? "____/____/________"
                  : formatThaiDate(booking.plannedPickup),
              },
              {
                label: jobType === "Import" ? "Free Time คืนตู้" : "Cut-off ท่าเรือ",
                value: isBlank
                  ? "____/____/________"
                  : formatThaiDate(booking.cutoffDate),
                highlight: !isBlank && Boolean(booking.cutoffDate),
              },
            ]}
          />

          {/* Job Type Checkbox Strip */}
          <div className="flex items-center justify-between flex-wrap gap-2 rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2 text-[11px]">
            <div className="flex items-center gap-3 text-slate-700 font-medium">
              <span className="font-bold text-slate-900">ประเภทงาน:</span>
              {isBlank ? (
                <span>☐ Export &nbsp;&nbsp; ☐ Import &nbsp;&nbsp; ☐ ย้ายตู้เปล่า &nbsp;&nbsp; ☐ ในประเทศ</span>
              ) : (
                <span>
                  {box(jobType === "Export")} Export &nbsp;&nbsp;
                  {box(jobType === "Import")} Import &nbsp;&nbsp;
                  {box(jobType === "ย้ายตู้เปล่า")} ย้ายตู้เปล่า &nbsp;&nbsp;
                  {box(jobType === "งานในประเทศ")} ในประเทศ
                </span>
              )}
            </div>
            {!isBlank && booking.temperature && (
              <span className="font-bold text-sky-800 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded">
                ❄ Set Temp: {booking.temperature}°C
                {booking.ventilationValue
                  ? ` · Vent ${booking.ventilationValue}${booking.ventilationUnit || "%"}`
                  : ""}
                {booking.needGenset ? " · Genset" : ""}
              </span>
            )}
          </div>

          {/* Section 1 & 2 Side-by-Side Clean Hairline Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-[11.5px]">
            {/* 1. Driver & Vehicle */}
            <div className="rounded-lg border border-slate-200 overflow-hidden">
              <div className="bg-slate-100/90 px-3.5 py-1.5 border-b border-slate-200 text-[11px] font-bold text-[#0f3d4c]">
                1. ข้อมูลพนักงานขับรถ & รถขนส่ง
              </div>
              <div className="p-3 space-y-1.5">
                {[
                  ["พนักงานขับรถ", isBlank ? "" : trip.driver || ""],
                  ["เบอร์โทรศัพท์", isBlank ? "" : trip.driverPhone || ""],
                  ["ทะเบียนหัวลาก", isBlank ? "" : trip.tractor || ""],
                  ["ทะเบียนหางพ่วง", isBlank ? "" : trip.trailer || ""],
                  ["ไมล์ออก / ไมล์เข้า", ""],
                ].map(([label, val]) => (
                  <div key={label} className="flex items-baseline gap-2">
                    <span className="text-slate-500 w-28 shrink-0">{label}:</span>
                    {val ? (
                      <span className="font-semibold text-slate-900">{val}</span>
                    ) : (
                      <span className="flex-1 border-b border-dotted border-slate-400 h-3.5" />
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* 2. Container & Cargo */}
            <div className="rounded-lg border border-slate-200 overflow-hidden">
              <div className="bg-slate-100/90 px-3.5 py-1.5 border-b border-slate-200 text-[11px] font-bold text-[#0f3d4c]">
                2. ข้อมูลตู้คอนเทนเนอร์ & สินค้า
              </div>
              <div className="p-3 space-y-1.5">
                {[
                  [
                    "เบอร์ตู้ / ขนาด",
                    isBlank
                      ? ""
                      : `${trip.number || "—"} (${booking.containerSize || trip.size || "—"})`,
                  ],
                  [
                    "เลขซีล / ISO",
                    isBlank
                      ? ""
                      : [trip.seal, trip.isoCode].filter(Boolean).join(" · "),
                  ],
                  [
                    "ลูกค้าผู้ว่าจ้าง",
                    isBlank ? "" : trip.dispatchCustomer || booking.customer,
                  ],
                  [
                    "สายเรือ / เรือ",
                    isBlank
                      ? ""
                      : [booking.shippingLine, booking.ship, booking.voyage]
                          .filter(Boolean)
                          .join(" / "),
                  ],
                  [
                    "Time Slot / VGM",
                    isBlank
                      ? ""
                      : [
                          trip.portTimeSlot,
                          trip.vgmKg ? `${trip.vgmKg.toLocaleString()} กก.` : "",
                        ]
                          .filter(Boolean)
                          .join(" · "),
                  ],
                  [
                    "เงินทดรองจ่าย",
                    isBlank
                      ? ""
                      : trip.driverAdvance
                      ? `฿${trip.driverAdvance.toLocaleString()} (เก็บใบเสร็จ)`
                      : "ไม่มี",
                  ],
                ].map(([label, val]) => (
                  <div key={label} className="flex items-baseline gap-2">
                    <span className="text-slate-500 w-28 shrink-0">{label}:</span>
                    {val ? (
                      <span className="font-semibold text-slate-900">{val}</span>
                    ) : (
                      <span className="flex-1 border-b border-dotted border-slate-400 h-3.5" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Section 3: 3-Point Route & Actual Timestamps */}
          <div className="space-y-1">
            <div className="text-[11px] font-bold text-[#0f3d4c] flex items-center gap-2">
              <span className="w-1.5 h-3.5 rounded-sm bg-[#0f3d4c] inline-block" />
              3. เส้นทางวิ่งงาน & บันทึกเวลาเข้า–ออกจริง (ให้คนขับลงเวลาทุกจุด)
            </div>
            <table className="w-full border-collapse text-[11px] border-y border-slate-300">
              <thead>
                <tr className="bg-[#0f3d4c] text-white text-[10.5px]">
                  <th className="py-2 px-2.5 text-left w-32 font-semibold">จุดปฏิบัติงาน</th>
                  <th className="py-2 px-2.5 text-left font-semibold">สถานที่ / เวลานัดหมาย</th>
                  <th className="py-2 px-2 text-center w-24 font-semibold">เวลาเข้า</th>
                  <th className="py-2 px-2 text-center w-24 font-semibold">เวลาออก</th>
                  <th className="py-2 px-2 text-center w-24 font-semibold">ผู้ตรวจ/เซ็น</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                <tr>
                  <td className="py-2.5 px-2.5 font-bold text-slate-800">1. ลานรับตู้</td>
                  <td className="py-2.5 px-2.5">
                    <div className="font-medium text-slate-900">
                      {isBlank ? "" : booking.pickupYard || "—"}
                    </div>
                    {!isBlank && trip.pickup && (
                      <div className="text-[10px] text-slate-500">
                        นัดรับ: {trip.pickup.replace("T", " ")}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono text-slate-700">
                    {!isBlank && trip.actualTimestamps?.pickupIn
                      ? trip.actualTimestamps.pickupIn.slice(11, 16)
                      : "____ : ____"}
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono text-slate-700">
                    {!isBlank && trip.actualTimestamps?.pickupOut
                      ? trip.actualTimestamps.pickupOut.slice(11, 16)
                      : "____ : ____"}
                  </td>
                  <td className="py-2.5 px-2 text-center text-slate-400">_________</td>
                </tr>
                <tr className="bg-slate-50/50">
                  <td className="py-2.5 px-2.5 font-bold text-slate-800">2. โรงงาน / บรรจุ</td>
                  <td className="py-2.5 px-2.5">
                    <div className="font-medium text-slate-900">
                      {isBlank
                        ? ""
                        : [trip.loading, trip.district, trip.province]
                            .filter(Boolean)
                            .join(" ") || "—"}
                    </div>
                    {!isBlank && trip.delivery && (
                      <div className="text-[10px] text-slate-500">
                        นัดส่ง: {trip.delivery.replace("T", " ")}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono text-slate-700">
                    {!isBlank && trip.actualTimestamps?.factoryIn
                      ? trip.actualTimestamps.factoryIn.slice(11, 16)
                      : "____ : ____"}
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono text-slate-700">
                    {!isBlank && trip.actualTimestamps?.factoryOut
                      ? trip.actualTimestamps.factoryOut.slice(11, 16)
                      : "____ : ____"}
                  </td>
                  <td className="py-2.5 px-2 text-center text-slate-400">_________</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-2.5 font-bold text-slate-800">3. ท่าเรือ / คืนตู้</td>
                  <td className="py-2.5 px-2.5">
                    <div className="font-medium text-slate-900">
                      {isBlank ? "" : booking.returnYard || "—"}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      เลขที่ใบ EIR: ________________________
                    </div>
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono text-slate-700">
                    {!isBlank && trip.actualTimestamps?.returnIn
                      ? trip.actualTimestamps.returnIn.slice(11, 16)
                      : "____ : ____"}
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono text-slate-700">
                    {!isBlank && trip.actualTimestamps?.returnOut
                      ? trip.actualTimestamps.returnOut.slice(11, 16)
                      : "____ : ____"}
                  </td>
                  <td className="py-2.5 px-2 text-center text-slate-400">_________</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Section 4: Field Expenses & Receipts */}
          <div className="space-y-1">
            <div className="text-[11px] font-bold text-[#0f3d4c] flex items-center gap-2">
              <span className="w-1.5 h-3.5 rounded-sm bg-slate-700 inline-block" />
              4. บันทึกค่าใช้จ่ายหน้างาน & เงินสำรองจ่าย (แนบใบเสร็จส่งคืนออฟฟิศทุกใบ)
            </div>
            <table className="w-full border-collapse text-[11px] border-y border-slate-300">
              <thead>
                <tr className="bg-slate-100 text-slate-700 border-b border-slate-300 text-[10.5px]">
                  <th className="py-1.5 px-2.5 text-left font-semibold">รายการค่าใช้จ่าย</th>
                  <th className="py-1.5 px-2.5 text-right w-32 font-semibold">จำนวนเงิน (บาท)</th>
                  <th className="py-1.5 px-2.5 text-center w-28 font-semibold">ใบเสร็จแนบ</th>
                  <th className="py-1.5 px-2.5 text-left w-44 font-semibold">หมายเหตุ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {[
                  "ค่ารับตู้ / ค่ายกตู้ (Lift on-off)",
                  "ค่าผ่านท่า / Gate Charge / ค่าชั่งตู้หนัก",
                  "ค่าคืนตู้ / ค่าล้างตู้",
                  "ค่าน้ำมัน / ทางด่วน / อื่น ๆ",
                ].map((item, idx) => (
                  <tr key={item} className={idx % 2 === 1 ? "bg-slate-50/40" : ""}>
                    <td className="py-2 px-2.5 text-slate-800">{item}</td>
                    <td className="py-2 px-2.5 text-right text-slate-400">_____________</td>
                    <td className="py-2 px-2.5 text-center text-slate-600">
                      ☐ มี &nbsp; ☐ ไม่มี
                    </td>
                    <td className="py-2 px-2.5" />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Section 5: Notes */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2 text-[11px] flex items-baseline gap-2">
            <span className="font-bold text-slate-800 shrink-0">หมายเหตุ / คำสั่งพิเศษ:</span>
            {!isBlank && (trip.dispatchNote || trip.extra) ? (
              <span className="text-slate-800">
                {[trip.dispatchNote, trip.extra].filter(Boolean).join(" · ")}
              </span>
            ) : (
              <span className="flex-1 border-b border-dotted border-slate-400 h-3.5" />
            )}
          </div>

          {/* Section 6: 4-Party Executive Signatures */}
          <CorporateSignatureBlock
            slots={[
              {
                titleTh: "ผู้สั่งงาน",
                titleEn: "Dispatcher",
                position: "ฝ่ายจัดรถ",
              },
              {
                titleTh: "พนักงานขับรถ",
                titleEn: "Driver",
                signerName: isBlank ? undefined : trip.driver || undefined,
                position: "พขร. ผู้รับงาน",
              },
              {
                titleTh: "ผู้รับ/ส่งสินค้า",
                titleEn: "Customer / Factory",
                position: "ฝ่ายคลังลูกค้า",
              },
              {
                titleTh: "ฝ่ายบัญชีรับคืน",
                titleEn: "Accounting",
                position: "ตรวจใบงาน & EIR",
              },
            ]}
          />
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
