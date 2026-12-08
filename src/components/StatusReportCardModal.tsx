"use client";

import React, { useMemo, useState } from "react";
import {
  X,
  Copy,
  Check,
  ImageDown,
  MessageSquareText,
  Truck,
  Globe,
} from "lucide-react";
import type { Booking, ContainerTrip, MasterEntry } from "@/types/tms";
import { formatThaiDate } from "@/lib/calculations";

interface StatusReportCardModalProps {
  booking: Booking;
  initialTripId?: string;
  drivers?: MasterEntry[];
  loadingPlaces?: MasterEntry[];
  onClose: () => void;
}

type CardMode = "CUSTOMER_TH_CN" | "CUSTOMER_TH" | "DRIVER_LINE";
type StatusPreset = "STATUS_01" | "STATUS_02" | "STATUS_03";

const STATUS_META: Record<
  StatusPreset,
  {
    subHeader: string;
    thCnTitle: string;
    thTitle: string;
  }
> = {
  STATUS_01: {
    subHeader: "สถานะที่ 1 : รายละเอียดรถส่งให้ลูกค้า",
    thCnTitle: "*สถานะ 01 : แจ้งรถเข้ารับสินค้า* (柜子进厂)",
    thTitle: "*สถานะ 01 : แจ้งรถเข้ารับสินค้า*",
  },
  STATUS_02: {
    subHeader: "สถานะที่ 2 : แจ้งปล่อยตู้ออกจากโรงงาน / ล้ง",
    thCnTitle: "*สถานะ 02 : แจ้งปล่อยตู้ออกจากโรงงาน/ล้ง* (柜子离厂)",
    thTitle: "*สถานะ 02 : แจ้งปล่อยตู้ออกจากโรงงาน/ล้ง*",
  },
  STATUS_03: {
    subHeader: "สถานะที่ 3 : แจ้งส่งมอบและคืนตู้เรียบร้อย",
    thCnTitle: "*สถานะ 03 : แจ้งคืนตู้เรียบร้อย* (还柜完成)",
    thTitle: "*สถานะ 03 : แจ้งคืนตู้เรียบร้อย*",
  },
};

function formatSizeCn(size?: string): string {
  const s = (size || "40'HC").trim();
  if (s.startsWith("20")) return `20 ฟุต (20尺) [${s}]`;
  if (s.startsWith("45")) return `45 ฟุต (45尺) [${s}]`;
  return `40 ฟุต (40尺) [${s}]`;
}

export function StatusReportCardModal({
  booking,
  initialTripId,
  drivers = [],
  loadingPlaces = [],
  onClose,
}: StatusReportCardModalProps) {
  const [selectedTripId, setSelectedTripId] = useState<string>(
    initialTripId || booking.containers[0]?.id || ""
  );
  const [mode, setMode] = useState<CardMode>("CUSTOMER_TH_CN");
  const [statusPreset, setStatusPreset] = useState<StatusPreset>("STATUS_01");
  const [copied, setCopied] = useState(false);

  const trip: ContainerTrip | undefined =
    booking.containers.find((c) => c.id === selectedTripId) ||
    booking.containers[0];

  // Auto-lookup Driver Phone & Loading Place Google Maps / Contact (zero #N/A!)
  const matchedDriver = useMemo(() => {
    if (!trip?.driver) return undefined;
    const dName = trip.driver.trim().toLowerCase();
    return drivers.find(
      (d) =>
        d.name.trim().toLowerCase() === dName ||
        (d.employeeCode && dName.includes(d.employeeCode.toLowerCase()))
    );
  }, [trip?.driver, drivers]);

  const matchedLoading = useMemo(() => {
    const yard = (booking.pickupYard || "").trim().toLowerCase();
    if (!yard) return undefined;
    return loadingPlaces.find(
      (l) =>
        l.name.trim().toLowerCase().includes(yard) ||
        yard.includes(l.name.trim().toLowerCase())
    );
  }, [booking.pickupYard, loadingPlaces]);

  const driverPhone =
    trip?.driverPhone || matchedDriver?.phone || "—";
  const siteContact = matchedLoading?.contactPerson
    ? `${matchedLoading.contactPerson}${matchedLoading.phone ? ` ${matchedLoading.phone}` : ""}`
    : matchedLoading?.phone || "—";
  const siteMapUrl = matchedLoading?.googleMapsUrl || "";

  const isReefer =
    /rf|rh|reefer|เย็น|แช่แข็ง|ผลไม้/i.test(
      `${booking.containerSize || ""} ${booking.cargoCategory || ""} ${booking.cargo || ""}`
    ) || Boolean(booking.temperature);

  const tempVentText = isReefer
    ? `${booking.temperature ? `${booking.temperature}°C` : "ลูกค้าจะแจ้งเอง"} & ${
        booking.ventilationValue
          ? `${booking.ventilationValue}${booking.ventilationUnit || "%"}`
          : "ลูกค้าจะแจ้งเอง"
      }`
    : "ตู้แห้ง (Dry Container)";

  const etaText =
    trip?.actualTimestamps?.factoryIn?.replace("T", " ") ||
    (booking.plannedPickup ? `${formatThaiDate(booking.plannedPickup)} 08:00` : "—");

  const destText = booking.returnYard || booking.terminalCode || "—";
  const cargoLine = `${booking.cargo || booking.cargoCategory || "สินค้าทั่วไป"} → ${destText}`;
  const placeName = booking.pickupYard || "—";
  const fleetOwner = trip?.isSubcontract
    ? "รถร่วม (Subcontract)"
    : booking.shippingLine || "รถบริษัท";

  const customerRows = useMemo(() => {
    const isBilingual = mode === "CUSTOMER_TH_CN";
    return [
      {
        label: isBilingual ? "ตู้สำหรับใส่ (货物名称) :" : "สินค้า / ปลายทาง :",
        value: cargoLine,
      },
      {
        label: isBilingual
          ? "เวลาที่คาดว่าจะถึงที่บรรจุสินค้า (预计到工厂时间) :"
          : "เวลาคาดว่าจะถึงหน้างาน :",
        value: etaText,
      },
      {
        label: isBilingual ? "ลูกค้า (客户) :" : "ลูกค้า :",
        value: booking.customer || "—",
      },
      {
        label: isBilingual ? "เข้าล้ง / โรงงาน (工厂) :" : "สถานที่รับ/บรรจุสินค้า :",
        value: placeName,
      },
      {
        label: isBilingual ? "เบอร์ตู้ (柜号) :" : "เบอร์ตู้คอนเทนเนอร์ :",
        value: trip?.number || "รอระบุเบอร์ตู้",
      },
      {
        label: isBilingual
          ? "อุณหภูมิ (设置温度) & เว็นท์ (风口) :"
          : "อุณหภูมิ & ช่องระบายอากาศ :",
        value: tempVentText,
      },
      {
        label: isBilingual ? "ขนาดตู้คอนเทนเนอร์ (尺寸) :" : "ขนาดตู้ :",
        value: isBilingual
          ? formatSizeCn(booking.containerSize)
          : booking.containerSize || "40'HC",
      },
      {
        label: isBilingual ? "หัวรถ / สังกัด (车头) :" : "สังกัดรถ :",
        value: fleetOwner,
      },
      {
        label: isBilingual ? "ทะเบียนหัว (车牌号) :" : "ทะเบียนหัวลาก :",
        value: trip?.tractor || "รอจัดรถ",
      },
      {
        label: isBilingual ? "ทะเบียนหาง (车挂号) :" : "ทะเบียนหางพ่วง :",
        value: trip?.trailer || "—",
      },
      {
        label: isBilingual ? "คนขับ (司机) :" : "พนักงานขับรถ :",
        value: trip?.driver || "รอจัดคนขับ",
      },
      {
        label: isBilingual ? "เบอร์โทร (电话) :" : "เบอร์โทร พขร. :",
        value: driverPhone,
      },
    ];
  }, [
    mode,
    cargoLine,
    etaText,
    booking.customer,
    booking.containerSize,
    placeName,
    trip?.number,
    trip?.tractor,
    trip?.trailer,
    trip?.driver,
    tempVentText,
    fleetOwner,
    driverPhone,
  ]);

  const driverLineText = useMemo(() => {
    const lines = [
      "แจ้งเตือนเข้ารับงาน",
      `รหัสงาน : ${booking.id}${booking.refDocNo ? ` (${booking.refDocNo})` : ""}`,
      `ชื่อรถ : ${trip?.tractor || "รอจัดรถ"}${trip?.trailer ? ` / หาง ${trip.trailer}` : ""}`,
      `คนขับขึ้นของ : ${trip?.driver || "รอจัดคนขับ"}`,
      `เบอร์ตู้ : ${trip?.number || "รอระบุเบอร์ตู้"} (${booking.containerSize || "40'HC"})`,
      `สินค้า : ${booking.cargo || booking.cargoCategory || "สินค้าทั่วไป"} / ${destText}`,
    ];
    if (isReefer) {
      lines.push(`อุณหภูมิ & เว็นท์ : ${tempVentText}`);
    }
    lines.push(`กำหนดการณ์ถึงหน้างาน : ${etaText}`);
    lines.push(`สถานที่ : ${placeName}`);
    if (siteContact !== "—") {
      lines.push(`เบอร์โทรติดต่อ : ${siteContact}`);
    }
    if (siteMapUrl) {
      lines.push(`พิกัด : ${siteMapUrl}`);
    }
    if (booking.factoryRequirements) {
      lines.push(`หมายเหตุ : ${booking.factoryRequirements}`);
    } else {
      lines.push("หมายเหตุ : รบกวนโทรคอนเฟิร์มหน้างานก่อนเข้าถึงทุกครั้งครับ");
    }
    return lines.join("\n");
  }, [
    booking,
    trip,
    destText,
    isReefer,
    tempVentText,
    etaText,
    placeName,
    siteContact,
    siteMapUrl,
  ]);

  const customerCopyText = useMemo(() => {
    const meta = STATUS_META[statusPreset];
    const header =
      mode === "CUSTOMER_TH_CN" ? meta.thCnTitle : meta.thTitle;
    const refLine = `${placeName} | ${booking.id}${booking.refDocNo ? ` (${booking.refDocNo})` : ""}`;
    return [
      header,
      refLine,
      ...customerRows.map((r) => `${r.label} ${r.value}`),
    ].join("\n");
  }, [statusPreset, mode, placeName, booking.id, booking.refDocNo, customerRows]);

  const handleCopy = () => {
    const text = mode === "DRIVER_LINE" ? driverLineText : customerCopyText;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Download crisp PNG of the visual C.Report card (identical to Google Sheet card, zero #N/A!)
  const handleDownloadPng = () => {
    const width = 920;
    const rowH = 38;
    const headerH = 190;
    const rowsToDraw =
      mode === "DRIVER_LINE"
        ? driverLineText.split("\n").slice(1).map((line) => {
            const idx = line.indexOf(":");
            return idx > 0
              ? { label: line.slice(0, idx + 1).trim(), value: line.slice(idx + 1).trim() }
              : { label: "หมายเหตุ :", value: line };
          })
        : customerRows;
    const height = headerH + rowsToDraw.length * rowH + 40;

    const canvas = document.createElement("canvas");
    canvas.width = width * 2;
    canvas.height = height * 2;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(2, 2);

    // Background
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);

    const pad = 28;
    const boxW = width - pad * 2;

    // Top Blue Banner
    ctx.fillStyle = "#2b7ab8";
    ctx.fillRect(pad, 20, boxW, 44);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 18px 'Sarabun', 'Noto Sans Thai', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(
      mode === "DRIVER_LINE"
        ? "แจ้งเตือนเข้ารับงาน — ข้อมูลส่งพนักงานขับรถ (LINE)"
        : "ข้อมูลสำหรับส่งให้ CS ทางวีแชท และส่งรายการให้ลูกค้าทางไลน์",
      width / 2,
      48
    );

    // Subheader + Booking No
    ctx.textAlign = "left";
    ctx.fillStyle = "#1e293b";
    ctx.font = "bold 14px 'Sarabun', 'Noto Sans Thai', sans-serif";
    ctx.fillText(
      mode === "DRIVER_LINE"
        ? "เอกสารแจ้งงาน พขร. (Driver Dispatch Card)"
        : STATUS_META[statusPreset].subHeader,
      pad,
      86
    );
    ctx.font = "13px 'Sarabun', 'Noto Sans Thai', sans-serif";
    ctx.fillText(`Booking / RN : ${booking.id}`, pad, 108);

    // Coral / Red Accent Bar (2 columns)
    const tableTop = 122;
    const col1W = Math.round(boxW * 0.54);
    ctx.fillStyle = mode === "DRIVER_LINE" ? "#195c72" : "#ef5350";
    ctx.fillRect(pad, tableTop, boxW, 34);
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 1;
    ctx.strokeRect(pad, tableTop, boxW, 34);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 15px 'Sarabun', 'Noto Sans Thai', sans-serif";
    ctx.fillText(placeName.slice(0, 42), pad + 10, tableTop + 22);
    ctx.fillText(booking.refDocNo || booking.id, pad + col1W + 10, tableTop + 22);

    // Status sub-bar
    const subTop = tableTop + 34;
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(pad, subTop, boxW, 34);
    ctx.strokeRect(pad, subTop, boxW, 34);
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 14px 'Sarabun', 'Noto Sans Thai', sans-serif";
    const statusLine =
      mode === "DRIVER_LINE"
        ? `แจ้งเตือนเข้ารับงาน • ${booking.jobType || "Export"} (${booking.containerSize || "40'HC"})`
        : mode === "CUSTOMER_TH_CN"
        ? STATUS_META[statusPreset].thCnTitle
        : STATUS_META[statusPreset].thTitle;
    ctx.fillText(statusLine, pad + 10, subTop + 22);

    // Table rows
    let y = subTop + 34;
    rowsToDraw.forEach((r) => {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(pad, y, boxW, rowH);
      ctx.strokeStyle = "#334155";
      ctx.strokeRect(pad, y, col1W, rowH);
      ctx.strokeRect(pad + col1W, y, boxW - col1W, rowH);

      ctx.fillStyle = "#0f172a";
      ctx.font = "bold 13px 'Sarabun', 'Noto Sans Thai', sans-serif";
      ctx.fillText(r.label.slice(0, 52), pad + 10, y + 24);

      ctx.font = "13px 'Sarabun', 'Noto Sans Thai', sans-serif";
      ctx.fillText(r.value.slice(0, 46), pad + col1W + 10, y + 24);
      y += rowH;
    });

    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `${booking.id}-${trip?.number || "card"}-${mode.toLowerCase()}.png`;
    a.click();
  };

  return (
    <div
      className="fixed inset-0 z-[110] bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Controls */}
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-slate-900 text-sm">
              การ์ดส่งงาน LINE / WeChat — {booking.id}
            </span>
            {booking.containers.length > 1 && (
              <select
                value={selectedTripId}
                onChange={(e) => setSelectedTripId(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-[#195c72]"
              >
                {booking.containers.map((c, i) => (
                  <option key={c.id} value={c.id}>
                    ตู้ #{i + 1}: {c.number || "รอเบอร์ตู้"} ({c.driver || "รอคนขับ"})
                  </option>
                ))}
              </select>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode & Status Switcher */}
        <div className="px-5 py-3 border-b border-slate-100 bg-white flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setMode("CUSTOMER_TH_CN")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold ${
                mode === "CUSTOMER_TH_CN"
                  ? "bg-[#2b7ab8] text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
              แจ้งลูกค้า / CS (ไทย–จีน)
            </button>
            <button
              type="button"
              onClick={() => setMode("CUSTOMER_TH")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold ${
                mode === "CUSTOMER_TH"
                  ? "bg-[#195c72] text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <MessageSquareText className="h-3.5 w-3.5" />
              แจ้งลูกค้า (ไทยล้วน)
            </button>
            <button
              type="button"
              onClick={() => setMode("DRIVER_LINE")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold ${
                mode === "DRIVER_LINE"
                  ? "bg-emerald-700 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <Truck className="h-3.5 w-3.5" />
              ส่ง พขร. (LINE)
            </button>
          </div>

          {mode !== "DRIVER_LINE" && (
            <select
              value={statusPreset}
              onChange={(e) => setStatusPreset(e.target.value as StatusPreset)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
            >
              <option value="STATUS_01">สถานะ 01 : แจ้งรถเข้ารับสินค้า</option>
              <option value="STATUS_02">สถานะ 02 : แจ้งปล่อยตู้ออกจากล้ง/โรงงาน</option>
              <option value="STATUS_03">สถานะ 03 : แจ้งคืนตู้เรียบร้อย</option>
            </select>
          )}
        </div>

        {/* Visual Preview Body (Matches C.Report Sheet Card!) */}
        <div className="p-5 overflow-y-auto bg-slate-100/70">
          {mode !== "DRIVER_LINE" ? (
            <div className="bg-white rounded-xl border border-slate-300 shadow-sm p-4 space-y-2.5">
              {/* Top Blue Banner */}
              <div className="bg-[#2b7ab8] text-white text-center font-bold text-sm sm:text-base py-2 px-3 rounded">
                ข้อมูลสำหรับส่งให้ CS ทางวีแชท และส่งรายการให้ลูกค้าทางไลน์
              </div>

              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-700 px-1">
                <span>{STATUS_META[statusPreset].subHeader}</span>
                <span className="font-mono border border-slate-300 px-2.5 py-0.5 bg-slate-50">
                  RN / BK : {booking.id}
                </span>
              </div>

              {/* Coral Header + Bordered 2-Col Table */}
              <div className="border border-slate-700 text-xs sm:text-sm">
                <div className="grid grid-cols-2 bg-[#ef5350] text-white font-bold border-b border-slate-700">
                  <div className="px-3 py-1.5 border-r border-slate-700 truncate">
                    {placeName}
                  </div>
                  <div className="px-3 py-1.5 font-mono truncate">
                    {booking.refDocNo || booking.id}
                  </div>
                </div>
                <div className="px-3 py-1.5 bg-slate-50 font-bold text-slate-900 border-b border-slate-700">
                  {mode === "CUSTOMER_TH_CN"
                    ? STATUS_META[statusPreset].thCnTitle
                    : STATUS_META[statusPreset].thTitle}
                </div>
                {customerRows.map((r) => (
                  <div
                    key={r.label}
                    className="grid grid-cols-12 border-b last:border-b-0 border-slate-400"
                  >
                    <div className="col-span-6 px-3 py-1.5 font-semibold text-slate-800 border-r border-slate-400 bg-white">
                      {r.label}
                    </div>
                    <div className="col-span-6 px-3 py-1.5 text-slate-900 bg-white break-words">
                      {r.value}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-emerald-200 shadow-sm p-4 space-y-2">
              <div className="text-xs font-bold text-emerald-800">
                ข้อความพร้อมส่ง LINE พนักงานขับรถ (ดึงข้อมูลรถ/ตู้/อุณหภูมิ/เบอร์โทร/พิกัดอัตโนมัติ)
              </div>
              <pre className="whitespace-pre-wrap font-sans text-xs sm:text-sm text-slate-800 bg-emerald-50/60 border border-emerald-200 rounded-xl p-4 leading-relaxed">
                {driverLineText}
              </pre>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-white flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-bold shadow-sm"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4" />
                  คัดลอกลงคลิปบอร์ดแล้ว!
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  คัดลอกข้อความ (LINE / WeChat)
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-cyan-300 bg-cyan-50 hover:bg-cyan-100 text-[#195c72] text-xs sm:text-sm font-bold"
            >
              <ImageDown className="h-4 w-4" />
              บันทึกรูปการ์ด (.png)
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            ปิด
          </button>
        </div>
      </div>
    </div>
  );
}
