"use client";

import React, { useState } from "react";
import { Box, Package, Snowflake, AlertTriangle, X, Check } from "lucide-react";

export const CONTAINER_SIZE_OPTIONS = [
  {
    code: "20'GP",
    label: "20' GP",
    abbrMeaning: "GP = General Purpose (ตู้แห้งมาตรฐาน)",
    dimensions: "ยาว 6.06 × กว้าง 2.44 × สูง 2.59 ม. • ~28 ตัน",
    desc: "ตู้แห้ง 20 ฟุต เหมาะกับสินค้าหนัก (เหล็ก, ข้าวสาร, เม็ดพลาสติก)",
    isReefer: false,
  },
  {
    code: "40'GP",
    label: "40' GP",
    abbrMeaning: "GP = General Purpose (ตู้แห้งมาตรฐาน)",
    dimensions: "ยาว 12.19 × กว้าง 2.44 × สูง 2.59 ม. • ~26 ตัน",
    desc: "ตู้แห้ง 40 ฟุต เหมาะกับสินค้ากล่อง/พาเลทน้ำหนักปานกลาง",
    isReefer: false,
  },
  {
    code: "40'HC",
    label: "40' HC",
    abbrMeaning: "HC = High Cube (ตู้สูงพิเศษ 9'6\")",
    dimensions: "ยาว 12.19 × กว้าง 2.44 × สูง 2.90 ม. • ~26 ตัน",
    desc: "ตู้แห้ง 40 ฟุต สูงพิเศษ ใส่ของได้เยอะขึ้น (นิยมที่สุด)",
    isReefer: false,
  },
  {
    code: "45'HC",
    label: "45' HC",
    abbrMeaning: "HC = High Cube (ตู้ยาวพิเศษ)",
    dimensions: "ยาว 13.72 × กว้าง 2.44 × สูง 2.90 ม. • ~25 ตัน",
    desc: "ตู้แห้งยาวพิเศษ 45 ฟุต เหมาะกับสินค้าเบาแต่กินพื้นที่มาก",
    isReefer: false,
  },
  {
    code: "20'RF",
    label: "20' RF",
    abbrMeaning: "RF = Reefer (ตู้เย็นควบคุมอุณหภูมิ)",
    dimensions: "ยาว 6.06 × กว้าง 2.44 × สูง 2.59 ม. • -25°C ถึง +25°C",
    desc: "ตู้เย็น 20 ฟุต สำหรับอาหารแช่แข็ง/แช่เย็นปริมาณไม่มาก",
    isReefer: true,
  },
  {
    code: "40'RH",
    label: "40' RH",
    abbrMeaning: "RH = Reefer High Cube (ตู้เย็นสูง 40')",
    dimensions: "ยาว 12.19 × กว้าง 2.44 × สูง 2.90 ม. • -25°C ถึง +25°C",
    desc: "ตู้เย็นสูง 40 ฟุต (ส่งออกทุเรียน, ผลไม้, อาหารทะเลแช่แข็ง)",
    isReefer: true,
  },
  {
    code: "45'RH",
    label: "45' RH",
    abbrMeaning: "RH = Reefer High Cube (ตู้เย็นยาว 45')",
    dimensions: "ยาว 13.72 × กว้าง 2.44 × สูง 2.90 ม. • -25°C ถึง +25°C",
    desc: "ตู้เย็นยาวพิเศษ 45 ฟุต (ส่งออกผลไม้/สินค้าแช่เย็นปริมาณมาก)",
    isReefer: true,
  },
  {
    code: "20'OT",
    label: "20' OT",
    abbrMeaning: "OT = Open Top (ตู้เปิดหลังคาผ้าใบ)",
    dimensions: "ยาว 6.06 × กว้าง 2.44 × สูง 2.59 ม.",
    desc: "ตู้เปิดหลังคา 20 ฟุต ใช้เครนยกของหนัก/สูงลงจากด้านบน",
    isReefer: false,
  },
  {
    code: "40'OT",
    label: "40' OT",
    abbrMeaning: "OT = Open Top (ตู้เปิดหลังคาผ้าใบ)",
    dimensions: "ยาว 12.19 × กว้าง 2.44 × สูง 2.59 ม.",
    desc: "ตู้เปิดหลังคา 40 ฟุต สำหรับเครื่องจักรสูงเกินหลังคาตู้ปกติ",
    isReefer: false,
  },
  {
    code: "20'FR",
    label: "20' FR",
    abbrMeaning: "FR = Flat Rack (ตู้พื้นเรียบไร้ผนังข้าง)",
    dimensions: "ยาว 6.06 × กว้าง 2.44 ม. (รับกว้าง/สูงพิเศษ)",
    desc: "ตู้พื้นเรียบ 20 ฟุต สำหรับเครื่องจักรขนาดใหญ่หรือเกินขนาด (OOG)",
    isReefer: false,
  },
  {
    code: "40'FR",
    label: "40' FR",
    abbrMeaning: "FR = Flat Rack (ตู้พื้นเรียบไร้ผนังข้าง)",
    dimensions: "ยาว 12.19 × กว้าง 2.44 ม. (รับกว้าง/สูงพิเศษ)",
    desc: "ตู้พื้นเรียบ 40 ฟุต สำหรับเรือ, ท่อใหญ่, เครื่องจักรโรงงาน",
    isReefer: false,
  },
  {
    code: "20'ISO Tank",
    label: "20' ISO Tank",
    abbrMeaning: "ISO Tank = ตู้แทงค์มาตรฐานสากล",
    dimensions: "ความจุ 21,000 – 26,000 ลิตร (กรอบ 20 ฟุต)",
    desc: "ตู้แทงค์บรรจุของเหลว / เคมีภัณฑ์ / น้ำมันพืช (มักใช้ พขร. ท.4)",
    isReefer: false,
  },
] as const;

const ABBR_GLOSSARY = [
  ["GP / DC", "General Purpose / Dry Container = ตู้แห้งมาตรฐาน"],
  ["HC / HQ", "High Cube = ตู้ทรงสูงพิเศษ (สูง 9 ฟุต 6 นิ้ว / ~2.90 ม.)"],
  ["RF", "Reefer = ตู้เย็นควบคุมอุณหภูมิ (ต้องใช้ชุดปั่นไฟ Genset)"],
  ["RH", "Reefer High Cube = ตู้เย็นทรงสูงพิเศษ 40 ฟุต"],
  ["OT", "Open Top = ตู้เปิดหลังคาคลุมผ้าใบ สำหรับใช้เครนยกด้านบน"],
  ["FR", "Flat Rack = ตู้พื้นเรียบไม่มีผนังข้าง/หลังคา สำหรับของใหญ่พิเศษ"],
  ["DG", "Dangerous Goods = วัตถุอันตราย/เคมี (ต้องระบุ UN Class + พขร. ท.4)"],
  ["OOG", "Out of Gauge = สินค้ากว้าง/สูง/ยาวเกินขอบเขตตู้ปกติ"],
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
                    <div className="text-[10px] font-bold text-[#195c72] mt-0.5">
                      {opt.abbrMeaning}
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      {opt.dimensions}
                    </div>
                    <div className="text-[11px] text-slate-600 mt-1 leading-snug">
                      {opt.desc}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Abbreviation Glossary Box */}
            <div className="mt-3 rounded-xl bg-slate-50 border border-slate-200 p-3">
              <div className="text-[11px] font-bold text-slate-700 mb-1.5">
                คำอธิบายตัวย่อตู้คอนเทนเนอร์สากล (เผื่อทีมงานเช็กความหมาย)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-[10.5px] text-slate-600">
                {ABBR_GLOSSARY.map(([code, meaning]) => (
                  <div key={code}>
                    <strong className="font-mono text-[#195c72]">{code}:</strong>{" "}
                    {meaning}
                  </div>
                ))}
              </div>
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
