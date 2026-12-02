"use client";

import React, { useState } from "react";
import { Anchor, Ship, X, Check, Search } from "lucide-react";

export interface ThaiPortTerminal {
  code: string;
  name: string;
  group:
    | "แหลมฉบัง (LCB)"
    | "ลาดกระบัง (ICD)"
    | "คลองเตย (BKP)"
    | "ท่าเรือเอกชน"
    | "ภูมิภาค / ข้ามแดน";
  queueSystem: string;
  note: string;
}

export const THAI_PORT_TERMINALS: ThaiPortTerminal[] = [
  // Laem Chabang (LCB)
  { code: "LCB-A0", name: "ท่าเรือแหลมฉบัง ท่า A0 (LCMT)", group: "แหลมฉบัง (LCB)", queueSystem: "e-Matching / Truck Q", note: "ตู้คอนเทนเนอร์ & Ro-Ro" },
  { code: "LCB-A1", name: "ท่าเรือแหลมฉบัง ท่า A1 (Thai Laemchabang)", group: "แหลมฉบัง (LCB)", queueSystem: "e-Matching", note: "ท่าเรือชุด A" },
  { code: "LCB-A2", name: "ท่าเรือแหลมฉบัง ท่า A2 (HPT)", group: "แหลมฉบัง (LCB)", queueSystem: "e-Matching / HPT", note: "Hutchison Ports" },
  { code: "LCB-A3", name: "ท่าเรือแหลมฉบัง ท่า A3 (HPT)", group: "แหลมฉบัง (LCB)", queueSystem: "e-Matching / HPT", note: "Hutchison Ports" },
  { code: "LCB-B1", name: "ท่าเรือแหลมฉบัง ท่า B1 (LCB1)", group: "แหลมฉบัง (LCB)", queueSystem: "e-Matching", note: "LCB Container Terminal 1" },
  { code: "LCB-B2", name: "ท่าเรือแหลมฉบัง ท่า B2 (Evergreen / TIPS)", group: "แหลมฉบัง (LCB)", queueSystem: "e-Matching", note: "ท่าเรือชุด B" },
  { code: "LCB-B3", name: "ท่าเรือแหลมฉบัง ท่า B3 (ESCO)", group: "แหลมฉบัง (LCB)", queueSystem: "e-Matching", note: "Eastern Sea Laem Chabang" },
  { code: "LCB-B4", name: "ท่าเรือแหลมฉบัง ท่า B4 (TIPS)", group: "แหลมฉบัง (LCB)", queueSystem: "e-Matching / Truck Q", note: "TIPS Co., Ltd." },
  { code: "LCB-B5", name: "ท่าเรือแหลมฉบัง ท่า B5 (LCIT)", group: "แหลมฉบัง (LCB)", queueSystem: "e-Matching / LCIT", note: "Laem Chabang Intl Terminal" },
  { code: "LCB-C0", name: "ท่าเรือแหลมฉบัง ท่า C0 (LCMT)", group: "แหลมฉบัง (LCB)", queueSystem: "e-Matching", note: "ท่าเรือชุด C" },
  { code: "LCB-C1C2", name: "ท่าเรือแหลมฉบัง ท่า C1–C2 (HPT)", group: "แหลมฉบัง (LCB)", queueSystem: "e-Matching / HPT", note: "Hutchison Ports" },
  { code: "LCB-C3", name: "ท่าเรือแหลมฉบัง ท่า C3 (LCIT)", group: "แหลมฉบัง (LCB)", queueSystem: "e-Matching / LCIT", note: "Laem Chabang Intl Terminal" },
  { code: "LCB-D1D3", name: "ท่าเรือแหลมฉบัง ท่า D1–D3 (HPT น้ำลึก)", group: "แหลมฉบัง (LCB)", queueSystem: "Truck Q / HPT App", note: "ท่าเรือน้ำลึกใหม่ (เครนอัตโนมัติ)" },
  // ICD Lat Krabang
  { code: "ICD-M1", name: "ICD ลาดกระบัง โมดูล 1 (ESCO)", group: "ลาดกระบัง (ICD)", queueSystem: "ICD Queue", note: "รับ-คืนตู้ / บรรจุสินค้า" },
  { code: "ICD-M2", name: "ICD ลาดกระบัง โมดูล 2 (TIPS)", group: "ลาดกระบัง (ICD)", queueSystem: "ICD Queue", note: "รับ-คืนตู้ / บรรจุสินค้า" },
  { code: "ICD-M3", name: "ICD ลาดกระบัง โมดูล 3 (Eastern Sea)", group: "ลาดกระบัง (ICD)", queueSystem: "ICD Queue", note: "รับ-คืนตู้ / บรรจุสินค้า" },
  { code: "ICD-M4", name: "ICD ลาดกระบัง โมดูล 4 (TIFFA)", group: "ลาดกระบัง (ICD)", queueSystem: "ICD Queue", note: "รับ-คืนตู้ / บรรจุสินค้า" },
  { code: "ICD-M5", name: "ICD ลาดกระบัง โมดูล 5 (Evergreen)", group: "ลาดกระบัง (ICD)", queueSystem: "ICD Queue", note: "รับ-คืนตู้ / บรรจุสินค้า" },
  { code: "ICD-M6", name: "ICD ลาดกระบัง โมดูล 6 (NYK)", group: "ลาดกระบัง (ICD)", queueSystem: "ICD Queue", note: "รับ-คืนตู้ / บรรจุสินค้า" },
  // Bangkok Port
  { code: "BKP-EAST", name: "ท่าเรือกรุงเทพ คลองเตย (เขื่อนตะวันออก)", group: "คลองเตย (BKP)", queueSystem: "PAT e-Gate", note: "ระวังติดเวลา กทม. 06:00–09:00 / 16:00–20:00" },
  { code: "BKP-WEST", name: "ท่าเรือกรุงเทพ คลองเตย (เขื่อนตะวันตก)", group: "คลองเตย (BKP)", queueSystem: "PAT e-Gate", note: "ระวังติดเวลา กทม. 06:00–09:00 / 16:00–20:00" },
  // Private River Ports
  { code: "SPT", name: "ท่าเรือสหไทย (Sahathai / SPT)", group: "ท่าเรือเอกชน", queueSystem: "SPT Portal", note: "พระประแดง สมุทรปราการ" },
  { code: "TCT", name: "ท่าเรือไทยเจริญทอง (TCT)", group: "ท่าเรือเอกชน", queueSystem: "Walk-in / Portal", note: "สมุทรปราการ" },
  { code: "BMT", name: "ท่าเรือบีเอ็มที แปซิฟิค (BMT)", group: "ท่าเรือเอกชน", queueSystem: "Portal", note: "สมุทรปราการ" },
  { code: "UNITHAI", name: "ท่าเรือยูนิไทย (Unithai)", group: "ท่าเรือเอกชน", queueSystem: "Portal", note: "สมุทรปราการ" },
  { code: "RACHA", name: "ท่าเรือราชา (Racha)", group: "ท่าเรือเอกชน", queueSystem: "Walk-in", note: "แม่น้ำเจ้าพระยา" },
  // Regional & Cross-Border
  { code: "MTP", name: "ท่าเรือมาบตาพุด (ระยอง)", group: "ภูมิภาค / ข้ามแดน", queueSystem: "Port Pass", note: "อุตสาหกรรม/ปิโตรเคมี" },
  { code: "SGZ", name: "ท่าเรือสงขลา", group: "ภูมิภาค / ข้ามแดน", queueSystem: "Walk-in", note: "ภาคใต้" },
  { code: "CB-SADAO", name: "ด่านศุลกากรสะเดา (ชายแดนมาเลเซีย)", group: "ภูมิภาค / ข้ามแดน", queueSystem: "Cross-Border", note: "สงขลา" },
  { code: "CB-MUK", name: "ด่านมุกดาหาร (สะพานมิตรภาพ 2 ลาว/เวียดนาม)", group: "ภูมิภาค / ข้ามแดน", queueSystem: "Cross-Border", note: "อีสาน" },
  { code: "CB-MAESOT", name: "ด่านแม่สอด (ชายแดนเมียนมา)", group: "ภูมิภาค / ข้ามแดน", queueSystem: "Cross-Border", note: "ตาก" },
  { code: "CB-ARAN", name: "ด่านอรัญประเทศ / บ้านคลองลึก (กัมพูชา)", group: "ภูมิภาค / ข้ามแดน", queueSystem: "Cross-Border", note: "สระแก้ว" },
];

export const SHIPPING_LINES = [
  "Maersk",
  "MSC",
  "CMA CGM",
  "Evergreen",
  "COSCO",
  "ONE (Ocean Network Express)",
  "Hapag-Lloyd",
  "OOCL",
  "Yang Ming",
  "Wan Hai",
  "RCL",
  "SITC",
  "KMTC",
  "HMM",
] as const;

interface PortShippingPickerModalProps {
  open: boolean;
  onClose: () => void;
  targetField: "pickup" | "return";
  currentPort: string;
  currentTerminalCode: string;
  currentShippingLine: string;
  onApply: (data: {
    portName: string;
    terminalCode: string;
    shippingLine: string;
  }) => void;
}

export function PortShippingPickerModal({
  open,
  onClose,
  targetField,
  currentPort,
  currentTerminalCode,
  currentShippingLine,
  onApply,
}: PortShippingPickerModalProps) {
  const [groupFilter, setGroupFilter] = useState<string>("ALL");
  const [query, setQuery] = useState("");
  const [pickedPort, setPickedPort] = useState(currentPort || "");
  const [pickedCode, setPickedCode] = useState(currentTerminalCode || "");
  const [pickedLine, setPickedLine] = useState(currentShippingLine || "");

  if (!open) return null;

  const groups = [
    "ALL",
    "แหลมฉบัง (LCB)",
    "ลาดกระบัง (ICD)",
    "คลองเตย (BKP)",
    "ท่าเรือเอกชน",
    "ภูมิภาค / ข้ามแดน",
  ] as const;

  const q = query.trim().toLowerCase();
  const visiblePorts = THAI_PORT_TERMINALS.filter((p) => {
    if (groupFilter !== "ALL" && p.group !== groupFilter) return false;
    if (q) {
      const hay = `${p.code} ${p.name} ${p.group} ${p.note}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const handleConfirm = () => {
    onApply({
      portName: pickedPort || currentPort,
      terminalCode: pickedCode,
      shippingLine: pickedLine,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-[#195c72] text-white">
          <div className="flex items-center gap-2">
            <Anchor className="h-5 w-5" />
            <div>
              <h3 className="text-sm font-bold">
                เลือกท่าเรือ / เทอร์มินอล &amp; สายเรือ (
                {targetField === "pickup" ? "ลานรับตู้ / ท่าเรือรับ" : "ลานคืนตู้ / ท่าเรือส่ง"})
              </h3>
              <p className="text-[11px] text-cyan-100">
                รวมท่าเรือแหลมฉบัง A0–D3, ICD โมดูล 1–6, คลองเตย, ท่าเรือเอกชน และสายเรือมาตรฐาน 14 เจ้า
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/15"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5 text-xs">
          {/* 1. Shipping Line */}
          <div className="space-y-2">
            <div className="font-bold text-slate-700 flex items-center gap-1.5">
              <Ship className="h-4 w-4 text-[#195c72]" />
              1. เลือกสายเรือ (Shipping Line — ไม่บังคับ)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SHIPPING_LINES.map((line) => {
                const active = pickedLine === line;
                return (
                  <button
                    key={line}
                    type="button"
                    onClick={() => setPickedLine(active ? "" : line)}
                    className={`px-2.5 py-1.5 rounded-lg font-bold border transition-colors ${
                      active
                        ? "bg-[#195c72] text-white border-[#195c72]"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {line}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Port / Terminal Picker */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="font-bold text-slate-700 flex items-center gap-1.5">
                <Anchor className="h-4 w-4 text-[#195c72]" />
                2. เลือกท่าเรือ / เทอร์มินอล ({visiblePorts.length} แห่ง)
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="ค้นหา เช่น B4, D1, ICD, สหไทย..."
                  className="w-full rounded-lg border border-slate-300 pl-8 pr-3 py-1.5 text-xs"
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {groups.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGroupFilter(g)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                    groupFilter === g
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {g === "ALL" ? "ทั้งหมด" : g}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
              {visiblePorts.map((p) => {
                const active = pickedCode === p.code || pickedPort === p.name;
                return (
                  <button
                    key={p.code}
                    type="button"
                    onClick={() => {
                      setPickedPort(p.name);
                      setPickedCode(p.code);
                    }}
                    className={`text-left p-2.5 rounded-xl border transition-all ${
                      active
                        ? "border-[#195c72] bg-cyan-50 ring-2 ring-cyan-500/20"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-[11px] font-extrabold text-[#195c72]">
                        {p.code}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold">
                        {p.queueSystem}
                      </span>
                    </div>
                    <div className="font-bold text-slate-900 mt-0.5">
                      {p.name}
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      {p.note}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2 flex-wrap">
          <div className="text-xs text-slate-600">
            ที่เลือก:{" "}
            <strong className="text-[#195c72]">
              {pickedCode ? `[${pickedCode}] ` : ""}
              {pickedPort || "ยังไม่เลือกท่า"}
            </strong>
            {pickedLine && (
              <span className="ml-1.5 text-slate-800">• สายเรือ {pickedLine}</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
            >
              ยกเลิก
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#195c72] hover:bg-[#134758] text-white text-xs font-bold"
            >
              <Check className="h-3.5 w-3.5" />
              ยืนยันเลือกท่า &amp; สายเรือ
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
