"use client";

import React, { useState } from "react";
import { Box, Package, Snowflake, AlertTriangle, X, Check } from "lucide-react";

export const CONTAINER_SIZE_OPTIONS = [
  { code: "20'GP", label: "20' GP (Dry)", desc: "ตู้แห้ง 20 ฟุต มาตรฐาน", isReefer: false },
  { code: "40'GP", label: "40' GP (Dry)", desc: "ตู้แห้ง 40 ฟุต มาตรฐาน", isReefer: false },
  { code: "40'HC", label: "40' HC (High Cube)", desc: "ตู้แห้ง 40 ฟุต สูงพิเศษ 9'6\"", isReefer: false },
  { code: "20'RF", label: "20' RF (Reefer)", desc: "ตู้เย็นควบคุมอุณหภูมิ 20 ฟุต", isReefer: true },
  { code: "40'RH", label: "40' RH (Reefer HC)", desc: "ตู้เย็นสูง 40 ฟุต (สายเรือ/ผลไม้/แช่แข็ง)", isReefer: true },
  { code: "20'OT", label: "20' OT (Open Top)", desc: "ตู้เปิดหลังคา โหลดเครนด้านบน", isReefer: false },
  { code: "40'OT", label: "40' OT (Open Top)", desc: "ตู้เปิดหลังคา 40 ฟุต เครื่องจักรสูง", isReefer: false },
  { code: "FR", label: "Flat Rack (20'/40')", desc: "ตู้พื้นเรียบ สินค้าขนาดใหญ่/กว้างพิเศษ", isReefer: false },
  { code: "ISO Tank", label: "ISO Tank 20'", desc: "ตู้แทงค์ของเหลว / เคมีภัณฑ์", isReefer: false },
] as const;

export const CARGO_CATEGORY_OPTIONS = [
  {
    key: "สินค้าทั่วไป (General)",
    desc: "ชิ้นส่วนยานยนต์, กล่องกระดาษ, พาเลท, อะไหล่",
    defaultTemp: "",
    defaultVent: "",
    defaultUnit: "%" as const,
    isDG: false,
  },
  {
    key: "อาหารแช่แข็ง (Frozen)",
    desc: "ไก่/หมู/อาหารทะเลแช่แข็ง (ปกติ -18°C, Vent 0%)",
    defaultTemp: "-18",
    defaultVent: "0",
    defaultUnit: "%" as const,
    isDG: false,
  },
  {
    key: "แช่เย็น / ผักผลไม้ส่งออก (Chilled/Fresh)",
    desc: "ทุเรียน, มังคุด, ผักสด (ตั้ง Set Temp + Vent %/CMH)",
    defaultTemp: "+13.5",
    defaultVent: "25",
    defaultUnit: "%" as const,
    isDG: false,
  },
  {
    key: "วัตถุอันตราย (DG Cargo)",
    desc: "เคมีภัณฑ์/ไวไฟ — บังคับระบุ UN No. / Class & พขร. ท.4",
    defaultTemp: "",
    defaultVent: "",
    defaultUnit: "%" as const,
    isDG: true,
  },
  {
    key: "น้ำหนักเกิน / ขนาดพิเศษ (OOG / Heavy)",
    desc: "เครื่องจักรหนัก, เหล็กม้วน, เกินพิกัดมาตรฐาน",
    defaultTemp: "",
    defaultVent: "",
    defaultUnit: "%" as const,
    isDG: false,
  },
] as const;

interface ContainerCargoPickerModalProps {
  open: boolean;
  onClose: () => void;
  containerSize: string;
  cargoCategory: string;
  cargo: string;
  dgUnClass: string;
  onApply: (data: {
    containerSize: string;
    cargoCategory: string;
    cargo: string;
    dgUnClass: string;
    suggestedTemp?: string;
    suggestedVent?: string;
    suggestedVentUnit?: "%" | "CMH";
  }) => void;
}

export function ContainerCargoPickerModal({
  open,
  onClose,
  containerSize,
  cargoCategory,
  cargo,
  dgUnClass,
  onApply,
}: ContainerCargoPickerModalProps) {
  const [size, setSize] = useState(containerSize || "40'HC");
  const [cat, setCat] = useState(cargoCategory || "สินค้าทั่วไป (General)");
  const [cargoText, setCargoText] = useState(cargo || "");
  const [dg, setDg] = useState(dgUnClass || "");

  if (!open) return null;

  const selectedCatObj = CARGO_CATEGORY_OPTIONS.find((c) => c.key === cat);

  const handleConfirm = () => {
    onApply({
      containerSize: size,
      cargoCategory: cat,
      cargo: cargoText.trim() || cat,
      dgUnClass: selectedCatObj?.isDG ? dg.trim() : "",
      suggestedTemp: selectedCatObj?.defaultTemp || undefined,
      suggestedVent: selectedCatObj?.defaultVent || undefined,
      suggestedVentUnit: selectedCatObj?.defaultUnit,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Box className="h-5 w-5 text-[#195c72]" />
              เลือกขนาดตู้คอนเทนเนอร์ &amp; ประเภทสินค้า (Quick Popup)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              กดเลือกขนาดตู้และหมวดสินค้า ระบบจะแนะนำ Set Temp และ Vent สำหรับตู้เย็นให้อัตโนมัติ
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {/* 1. Container Size */}
          <div>
            <div className="text-xs font-bold text-slate-700 mb-2 flex items-center gap-1.5">
              <Box className="h-4 w-4 text-[#195c72]" />
              1. ขนาดและประเภทตู้คอนเทนเนอร์
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {CONTAINER_SIZE_OPTIONS.map((opt) => {
                const active = size === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => setSize(opt.code)}
                    className={`text-left p-2.5 rounded-xl border transition-all ${
                      active
                        ? "border-[#195c72] bg-cyan-50 ring-2 ring-cyan-500/20"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-extrabold text-slate-900">
                        {opt.label}
                      </span>
                      {opt.isReefer && (
                        <Snowflake className="h-3.5 w-3.5 text-sky-600 shrink-0" />
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                      {opt.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Cargo Category */}
          <div>
            <div className="text-xs font-bold text-slate-700 mb-2 flex items-center gap-1.5">
              <Package className="h-4 w-4 text-emerald-600" />
              2. หมวดหมู่ประเภทสินค้า
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {CARGO_CATEGORY_OPTIONS.map((opt) => {
                const active = cat === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setCat(opt.key)}
                    className={`text-left p-2.5 rounded-xl border transition-all ${
                      active
                        ? "border-emerald-600 bg-emerald-50 ring-2 ring-emerald-500/20"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">
                        {opt.key}
                      </span>
                      {opt.isDG && (
                        <AlertTriangle className="h-3.5 w-3.5 text-rose-600 shrink-0" />
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {opt.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Cargo Detail + DG UN Class */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ชื่อสินค้าเฉพาะ (ระบุเพิ่มเติมได้)
              </label>
              <input
                type="text"
                value={cargoText}
                onChange={(e) => setCargoText(e.target.value)}
                placeholder="เช่น ทุเรียนหมอนทองส่งออก, ชิ้นส่วนรถยนต์"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#195c72] focus:outline-none"
              />
            </div>
            {selectedCatObj?.isDG && (
              <div>
                <label className="block text-xs font-semibold text-rose-700 mb-1">
                  UN Number / IMO Class (บังคับสำหรับ DG)
                </label>
                <input
                  type="text"
                  value={dg}
                  onChange={(e) => setDg(e.target.value)}
                  placeholder="เช่น UN 1203 / Class 3 (ต้องใช้ พขร. ท.4)"
                  className="w-full rounded-lg border border-rose-300 bg-rose-50/40 px-3 py-2 text-xs text-slate-900 focus:border-rose-500 focus:outline-none"
                />
              </div>
            )}
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-white"
          >
            ยกเลิก
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#195c72] hover:bg-[#134758] text-white text-xs font-bold shadow-sm"
          >
            <Check className="h-4 w-4" />
            ยืนยันเลือก {size}
          </button>
        </div>
      </div>
    </div>
  );
}
