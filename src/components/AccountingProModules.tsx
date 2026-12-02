"use client";

import React, { useMemo, useState } from "react";
import {
  SlidersHorizontal,
  Layers,
  FileSpreadsheet,
  Landmark,
  Printer,
  Download,
  Plus,
  Trash2,
  CheckCircle2,
  X,
  Truck,
} from "lucide-react";
import { useTMS } from "./TMSProvider";
import type { ModuleVisibility } from "@/types/tms";
import {
  formatMoney,
  formatThaiDate,
  numberToThaiBahtText,
  todayISO,
} from "@/lib/calculations";

const MODULE_META: Array<{
  key: keyof ModuleVisibility;
  label: string;
  desc: string;
  tier: "Core" | "Pro" | "Advanced";
}> = [
  {
    key: "consolidatedBilling",
    label: "ใบวางบิลรวมหลายเที่ยว + Line-Item VAT/WHT + CN/DN",
    desc: "รวมหลาย Booking เป็นใบวางบิลเดียว แยกขนส่ง 0%/1% + บริการ 7%/3% + สำรองจ่าย",
    tier: "Core",
  },
  {
    key: "arAgingAndTruckPnl",
    label: "รายงานอายุหนี้ลูกหนี้ (AR Aging 30/60/90) + กำไรรายคัน",
    desc: "แสดงในหน้ารายงาน (/reports) เพื่อตามลูกหนี้ค้างชำระและเช็กกำไรรถแต่ละคัน",
    tier: "Core",
  },
  {
    key: "ocrScanner",
    label: "สแกนตรวจบิล OCR Anti-Hallucination (🟢/🟡/🔴)",
    desc: "แสดง/ซ่อนเมนูตรวจบิล OCR ในแถบเมนูซ้าย",
    tier: "Pro",
  },
  {
    key: "thaiTaxCenter",
    label: "ศูนย์ภาษีไทย (ภ.พ.30 + Export .txt RD Prep ภ.ง.ด.53)",
    desc: "สรุปยอดหัก ณ ที่จ่าย 1%/3% และส่งออกไฟล์นำเข้าโปรแกรม RD Prep สรรพากร",
    tier: "Pro",
  },
  {
    key: "periodLock",
    label: "ล็อกงวดบัญชีประจำเดือน (Period Lock)",
    desc: "ป้องกันการแก้ไขเอกสารย้อนหลังหลังปิดงบประจำเดือน",
    tier: "Pro",
  },
  {
    key: "assetsAndBank",
    label: "ทะเบียนสินทรัพย์/ค่าเสื่อมราคารถ + กระทบยอดธนาคาร",
    desc: "คำนวณค่าเสื่อมรถหัวลาก 20%/ปี และเช็กยอดเงินเข้าบัญชีเทียบใบเสร็จ",
    tier: "Advanced",
  },
];

export function AccountingModuleSettingsModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { moduleVisibility, setModuleVisibility, showToast } = useTMS();
  if (!open) return null;

  const applyPreset = (mode: "sme" | "standard" | "full") => {
    if (mode === "sme") {
      setModuleVisibility({
        consolidatedBilling: true,
        arAgingAndTruckPnl: true,
        ocrScanner: false,
        thaiTaxCenter: false,
        periodLock: false,
        assetsAndBank: false,
      });
      showToast("เปลี่ยนเป็นโหมด SME เริ่มต้น (แสดงเฉพาะเมนูหลัก) ✓");
    } else if (mode === "standard") {
      setModuleVisibility({
        consolidatedBilling: true,
        arAgingAndTruckPnl: true,
        ocrScanner: true,
        thaiTaxCenter: true,
        periodLock: true,
        assetsAndBank: false,
      });
      showToast("เปลี่ยนเป็นโหมดขนส่งมาตรฐาน ✓");
    } else {
      setModuleVisibility({
        consolidatedBilling: true,
        arAgingAndTruckPnl: true,
        ocrScanner: true,
        thaiTaxCenter: true,
        periodLock: true,
        assetsAndBank: true,
      });
      showToast("เปิดครบทุกโมดูลบัญชีครบวงจรแล้ว ✓");
    }
  };

  return (
    <div className="no-print fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-xl w-full shadow-2xl overflow-hidden border border-slate-200">
        <div className="flex items-center justify-between px-5 py-4 bg-[#195c72] text-white">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4" />
            <div>
              <div className="text-sm font-bold">
                ตั้งค่าเปิด / ปิด การแสดงเมนูบัญชี (Module Visibility)
              </div>
              <div className="text-[11px] text-cyan-100">
                ซ่อนฟีเจอร์ที่ยังไม่ใช้ไม่ให้รกหน้าจอ — ข้อมูลเดิมไม่หาย เปิดกลับมาดูได้ตลอด
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-white/15"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {/* 3 Quick Presets */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => applyPreset("sme")}
              className="p-2.5 rounded-xl border border-slate-200 hover:border-[#195c72] bg-slate-50 text-left"
            >
              <div className="font-bold text-slate-900">SME เริ่มต้น</div>
              <div className="text-[10px] text-slate-500">เปิดเฉพาะที่จำเป็น</div>
            </button>
            <button
              type="button"
              onClick={() => applyPreset("standard")}
              className="p-2.5 rounded-xl border border-cyan-200 hover:border-[#195c72] bg-cyan-50/50 text-left"
            >
              <div className="font-bold text-[#195c72]">ขนส่งมาตรฐาน</div>
              <div className="text-[10px] text-slate-500">ครบวางบิล+OCR+ภาษี</div>
            </button>
            <button
              type="button"
              onClick={() => applyPreset("full")}
              className="p-2.5 rounded-xl border border-emerald-200 hover:border-emerald-600 bg-emerald-50/50 text-left"
            >
              <div className="font-bold text-emerald-800">บัญชีครบวงจร</div>
              <div className="text-[10px] text-slate-500">เปิดทุกโมดูล 100%</div>
            </button>
          </div>

          {/* Individual Toggles */}
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
            {MODULE_META.map((m) => {
              const on = moduleVisibility[m.key];
              return (
                <div
                  key={m.key}
                  className="p-3 flex items-center justify-between gap-3 bg-white hover:bg-slate-50/70"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-slate-900">{m.label}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                          m.tier === "Core"
                            ? "bg-emerald-100 text-emerald-800"
                            : m.tier === "Pro"
                            ? "bg-cyan-100 text-cyan-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {m.tier}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">{m.desc}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setModuleVisibility({ [m.key]: !on })}
                    className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] font-bold transition-colors ${
                      on
                        ? "bg-emerald-600 text-white"
                        : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {on ? "แสดง" : "ซ่อนไว้"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

type ExtraTaxRule =
  | "TRANSPORT_0_1"
  | "SERVICE_7_3"
  | "REIMBURSE_0_0"
  | "CREDIT_NOTE"
  | "DEBIT_NOTE";

interface ExtraBillingLine {
  id: string;
  description: string;
  taxRule: ExtraTaxRule;
  amount: number;
}

export function ConsolidatedBillingPanel() {
  const { state, showToast } = useTMS();

  const customers = useMemo(() => {
    const set = new Set<string>();
    for (const j of state.jobs) {
      if (!j.cancelled && j.customer?.trim()) set.add(j.customer.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "th"));
  }, [state.jobs]);

  const [selectedCustomer, setSelectedCustomer] = useState<string>(
    customers[0] || ""
  );
  const [selectedJobIds, setSelectedJobIds] = useState<string[]>([]);
  const [docNo, setDocNo] = useState(`BL-${todayISO().replace(/-/g, "").slice(0, 6)}-001`);
  const [docMode, setDocMode] = useState<"BL" | "INV" | "CN" | "DN">("BL");
  const [extraLines, setExtraLines] = useState<ExtraBillingLine[]>([]);
  const [newDesc, setNewDesc] = useState("");
  const [newRule, setNewRule] = useState<ExtraTaxRule>("SERVICE_7_3");
  const [newAmt, setNewAmt] = useState("");
  const [showPrint, setShowPrint] = useState(false);

  const customerJobs = useMemo(
    () =>
      state.jobs.filter(
        (j) =>
          !j.cancelled &&
          j.customer.trim().toLowerCase() ===
            (selectedCustomer || customers[0] || "").trim().toLowerCase()
      ),
    [state.jobs, selectedCustomer, customers]
  );

  const activeJobIds =
    selectedJobIds.length > 0
      ? selectedJobIds.filter((id) => customerJobs.some((j) => j.id === id))
      : customerJobs.map((j) => j.id);

  const pickedJobs = customerJobs.filter((j) => activeJobIds.includes(j.id));

  const totals = useMemo(() => {
    let transportBase = pickedJobs.reduce(
      (s, j) => s + Number(j.freightRate || 0) * Number(j.quantity || 1),
      0
    );
    let serviceBase = 0;
    let reimburseBase = 0;
    let adjustment = 0;

    for (const ln of extraLines) {
      if (ln.taxRule === "TRANSPORT_0_1") transportBase += ln.amount;
      else if (ln.taxRule === "SERVICE_7_3") serviceBase += ln.amount;
      else if (ln.taxRule === "REIMBURSE_0_0") reimburseBase += ln.amount;
      else if (ln.taxRule === "CREDIT_NOTE") adjustment -= Math.abs(ln.amount);
      else if (ln.taxRule === "DEBIT_NOTE") adjustment += Math.abs(ln.amount);
    }

    const vat7 = Number((serviceBase * 0.07).toFixed(2));
    const wht1 = Number((transportBase * 0.01).toFixed(2));
    const wht3 = Number((serviceBase * 0.03).toFixed(2));
    const grandBeforeWht =
      transportBase + serviceBase + vat7 + reimburseBase + adjustment;
    const netPayable = Number((grandBeforeWht - wht1 - wht3).toFixed(2));

    return {
      transportBase,
      serviceBase,
      vat7,
      reimburseBase,
      adjustment,
      wht1,
      wht3,
      grandBeforeWht,
      netPayable,
    };
  }, [pickedJobs, extraLines]);

  const toggleJob = (id: string) => {
    setSelectedJobIds((prev) => {
      const base = prev.length > 0 ? prev : customerJobs.map((j) => j.id);
      return base.includes(id) ? base.filter((x) => x !== id) : [...base, id];
    });
  };

  const addLine = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(newAmt);
    if (!newDesc.trim() || !amt) return;
    setExtraLines((prev) => [
      ...prev,
      {
        id: `EL-${Date.now()}`,
        description: newDesc.trim(),
        taxRule: newRule,
        amount: amt,
      },
    ]);
    setNewDesc("");
    setNewAmt("");
  };

  const customerMaster = state.masters.customers.find(
    (c) =>
      c.name.trim().toLowerCase() ===
      (selectedCustomer || customers[0] || "").trim().toLowerCase()
  );

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
              <Layers className="h-4 w-4 text-[#195c72]" />
              ใบวางบิลรวมหลายเที่ยว (Consolidated Billing) + แยก VAT/WHT รายบรรทัด + CN/DN
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              สไตล์ FlowAccount สำหรับงานขนส่งไทย: แยกค่าขนส่ง (VAT 0% / หัก 1%) + ค่าบริการเสริม (VAT 7% / หัก 3%) + ค่าสำรองจ่ายท่าเรือ (0%) ในใบเดียว
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (pickedJobs.length === 0 && extraLines.length === 0) {
                showToast("กรุณาเลือกอย่างน้อย 1 เที่ยวหรือเพิ่มรายการ");
                return;
              }
              setShowPrint(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#195c72] hover:bg-[#134758] text-white text-xs font-bold"
          >
            <Printer className="h-4 w-4" />
            พรีวิว / พิมพ์เอกสาร A4
          </button>
        </div>

        {/* Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-600 mb-1">
              เลือกลูกค้า
            </label>
            <select
              value={selectedCustomer || customers[0] || ""}
              onChange={(e) => {
                setSelectedCustomer(e.target.value);
                setSelectedJobIds([]);
              }}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-semibold"
            >
              {customers.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-600 mb-1">
              ประเภทเอกสาร
            </label>
            <select
              value={docMode}
              onChange={(e) =>
                setDocMode(e.target.value as "BL" | "INV" | "CN" | "DN")
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-semibold"
            >
              <option value="BL">ใบวางบิลรวม (Billing Note - BL)</option>
              <option value="INV">ใบแจ้งหนี้ / ใบกำกับภาษี (Tax Invoice - INV)</option>
              <option value="CN">ใบลดหนี้ (Credit Note - CN)</option>
              <option value="DN">ใบเพิ่มหนี้ (Debit Note - DN)</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-600 mb-1">
              เลขที่เอกสาร
            </label>
            <input
              value={docNo}
              onChange={(e) => setDocNo(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono font-bold"
            />
          </div>
        </div>

        {/* Select Bookings to Consolidate */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-slate-700">
            1. เลือกใบงาน (Bookings) ที่จะรวมเข้าใบวางบิลนี้ ({pickedJobs.length} /{" "}
            {customerJobs.length} งาน)
          </div>
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden text-xs">
            {customerJobs.map((j) => {
              const checked = activeJobIds.includes(j.id);
              const amt = Number(j.freightRate || 0) * Number(j.quantity || 1);
              return (
                <label
                  key={j.id}
                  className={`p-3 flex items-center justify-between gap-3 cursor-pointer ${
                    checked ? "bg-cyan-50/40" : "bg-white hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleJob(j.id)}
                    />
                    <div>
                      <span className="font-mono font-bold text-[#195c72] mr-2">
                        {j.id}
                      </span>
                      <span className="text-slate-700">
                        {j.pickupYard || "—"} → {j.returnYard || "—"} ({j.quantity} ตู้)
                      </span>
                      <span className="ml-2 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                        ขนส่ง VAT 0% • หัก 1%
                      </span>
                    </div>
                  </div>
                  <span className="font-bold text-slate-900">
                    ฿{formatMoney(amt)}
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        {/* Add Line-Item VAT/WHT or CN/DN */}
        <form
          onSubmit={addLine}
          className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5 text-xs"
        >
          <div className="font-bold text-slate-700">
            2. เพิ่มรายการพิเศษแยกรายบรรทัด (ค่าจอดรอ VAT 7% หัก 3% / สำรองจ่ายท่าเรือ 0% / ใบลดหนี้ CN / เพิ่มหนี้ DN)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="เช่น ค่าจอดรอโหลดเกิน 4 ชม. / ค่า Gate Charge ท่าเรือ / ส่วนลด CN"
              className="sm:col-span-5 rounded-lg border border-slate-300 bg-white px-3 py-2"
            />
            <select
              value={newRule}
              onChange={(e) => setNewRule(e.target.value as ExtraTaxRule)}
              className="sm:col-span-4 rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-semibold"
            >
              <option value="SERVICE_7_3">ค่าบริการเสริม (VAT 7% / หัก 3%)</option>
              <option value="REIMBURSE_0_0">สำรองจ่ายท่าเรือ (ไม่คิด VAT/WHT)</option>
              <option value="TRANSPORT_0_1">ค่าขนส่งเพิ่ม (VAT 0% / หัก 1%)</option>
              <option value="CREDIT_NOTE">ใบลดหนี้ CN (หักยอด -)</option>
              <option value="DEBIT_NOTE">ใบเพิ่มหนี้ DN (บวกยอด +)</option>
            </select>
            <input
              type="number"
              value={newAmt}
              onChange={(e) => setNewAmt(e.target.value)}
              placeholder="จำนวนเงิน (บาท)"
              className="sm:col-span-2 rounded-lg border border-slate-300 bg-white px-2.5 py-2"
            />
            <button
              type="submit"
              className="sm:col-span-1 inline-flex items-center justify-center rounded-lg bg-[#195c72] text-white font-bold py-2"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
          {extraLines.length > 0 && (
            <div className="space-y-1 pt-1">
              {extraLines.map((ln) => (
                <div
                  key={ln.id}
                  className="flex items-center justify-between bg-white border border-slate-200 rounded-lg px-3 py-1.5"
                >
                  <span>
                    <strong>{ln.description}</strong>{" "}
                    <span className="text-[10px] text-slate-500">
                      ({ln.taxRule})
                    </span>
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#195c72]">
                      {ln.taxRule === "CREDIT_NOTE" ? "-" : ""}฿
                      {formatMoney(Math.abs(ln.amount))}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setExtraLines((prev) => prev.filter((x) => x.id !== ln.id))
                      }
                      className="text-rose-500 hover:text-rose-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </form>

        {/* Tax Summary Box */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
            <div className="text-[10px] text-slate-500">ค่าขนส่ง (VAT 0%)</div>
            <div className="font-bold text-slate-900">
              ฿{formatMoney(totals.transportBase)}
            </div>
            <div className="text-[10px] text-rose-600">
              หัก 1%: -฿{formatMoney(totals.wht1)}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
            <div className="text-[10px] text-slate-500">บริการเสริม + VAT 7%</div>
            <div className="font-bold text-slate-900">
              ฿{formatMoney(totals.serviceBase + totals.vat7)}
            </div>
            <div className="text-[10px] text-rose-600">
              VAT ฿{formatMoney(totals.vat7)} • หัก 3%: -฿{formatMoney(totals.wht3)}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
            <div className="text-[10px] text-slate-500">สำรองจ่าย (0%)</div>
            <div className="font-bold text-slate-900">
              ฿{formatMoney(totals.reimburseBase)}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
            <div className="text-[10px] text-slate-500">รวมก่อนหัก ณ ที่จ่าย</div>
            <div className="font-bold text-slate-900">
              ฿{formatMoney(totals.grandBeforeWht)}
            </div>
          </div>
          <div className="rounded-xl bg-[#195c72] text-white p-3">
            <div className="text-[10px] text-cyan-100">ยอดรับเงินสุทธิ</div>
            <div className="text-base font-extrabold">
              ฿{formatMoney(totals.netPayable)}
            </div>
          </div>
        </div>
      </div>

      {/* A4 Consolidated Print Modal */}
      {showPrint && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 shadow-2xl space-y-4 my-8 print:shadow-none print:rounded-none">
            <div className="no-print flex justify-between items-center border-b border-slate-200 pb-3">
              <span className="text-sm font-bold text-slate-800">
                พรีวิวเอกสารวางบิลรวม A4 ({docNo})
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3.5 py-1.5 rounded-lg bg-[#195c72] text-white text-xs font-bold"
                >
                  พิมพ์ / บันทึก PDF
                </button>
                <button
                  type="button"
                  onClick={() => setShowPrint(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold"
                >
                  ปิด
                </button>
              </div>
            </div>

            <div className="space-y-4 text-xs text-slate-800">
              <div className="flex justify-between border-b-2 border-slate-900 pb-3">
                <div>
                  <div className="text-base font-extrabold text-slate-900">
                    {state.companyProfile?.name || "บริษัท ทรัค ทีเอ็มเอส ทรานสปอร์ต จำกัด"}
                  </div>
                  <div className="text-[11px] text-slate-600">
                    {state.companyProfile?.address || "สมุทรปราการ ประเทศไทย"}
                  </div>
                  <div className="text-[11px] text-slate-600">
                    Tax ID: {state.companyProfile?.taxId || "0115560001234"}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-base font-extrabold text-[#195c72]">
                    {docMode === "BL"
                      ? "ใบวางบิลรวม / BILLING NOTE"
                      : docMode === "INV"
                      ? "ใบแจ้งหนี้ / TAX INVOICE"
                      : docMode === "CN"
                      ? "ใบลดหนี้ / CREDIT NOTE"
                      : "ใบเพิ่มหนี้ / DEBIT NOTE"}
                  </div>
                  <div className="font-mono font-bold">เลขที่: {docNo}</div>
                  <div>วันที่: {formatThaiDate(todayISO())}</div>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 p-3 bg-slate-50/50">
                <div>
                  <strong>ลูกค้า / Customer:</strong>{" "}
                  {selectedCustomer || customers[0]}
                </div>
                {customerMaster?.taxId && (
                  <div>
                    <strong>เลขผู้เสียภาษี:</strong> {customerMaster.taxId} • เครดิต{" "}
                    {customerMaster.creditTermDays ?? 30} วัน
                  </div>
                )}
              </div>

              <table className="w-full border-collapse border border-slate-300 text-xs">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-300 p-2 text-left">#</th>
                    <th className="border border-slate-300 p-2 text-left">รายการ</th>
                    <th className="border border-slate-300 p-2 text-center">ภาษี</th>
                    <th className="border border-slate-300 p-2 text-right">จำนวนเงิน (บาท)</th>
                  </tr>
                </thead>
                <tbody>
                  {pickedJobs.map((j, idx) => (
                    <tr key={j.id}>
                      <td className="border border-slate-300 p-2">{idx + 1}</td>
                      <td className="border border-slate-300 p-2">
                        ค่าขนส่งตู้คอนเทนเนอร์ {j.id} ({j.pickupYard} → {j.returnYard}) ×{" "}
                        {j.quantity} ตู้
                      </td>
                      <td className="border border-slate-300 p-2 text-center">
                        VAT 0% / หัก 1%
                      </td>
                      <td className="border border-slate-300 p-2 text-right font-mono">
                        {formatMoney(Number(j.freightRate || 0) * Number(j.quantity || 1))}
                      </td>
                    </tr>
                  ))}
                  {extraLines.map((ln, idx) => (
                    <tr key={ln.id}>
                      <td className="border border-slate-300 p-2">
                        {pickedJobs.length + idx + 1}
                      </td>
                      <td className="border border-slate-300 p-2">{ln.description}</td>
                      <td className="border border-slate-300 p-2 text-center">
                        {ln.taxRule === "SERVICE_7_3"
                          ? "VAT 7% / หัก 3%"
                          : ln.taxRule === "REIMBURSE_0_0"
                          ? "สำรองจ่าย 0%"
                          : ln.taxRule === "CREDIT_NOTE"
                          ? "ลดหนี้ (CN)"
                          : ln.taxRule === "DEBIT_NOTE"
                          ? "เพิ่มหนี้ (DN)"
                          : "VAT 0% / หัก 1%"}
                      </td>
                      <td className="border border-slate-300 p-2 text-right font-mono">
                        {ln.taxRule === "CREDIT_NOTE" ? "-" : ""}
                        {formatMoney(Math.abs(ln.amount))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="flex justify-between items-start gap-4 pt-2">
                <div className="text-xs bg-slate-50 border border-slate-200 rounded-lg p-3 flex-1">
                  <strong>ตัวอักษร:</strong> (
                  {numberToThaiBahtText(Math.max(0, totals.netPayable))})
                </div>
                <div className="w-64 space-y-1 text-right">
                  <div>รวมก่อนภาษี: ฿{formatMoney(totals.transportBase + totals.serviceBase + totals.reimburseBase + totals.adjustment)}</div>
                  <div>ภาษีมูลค่าเพิ่ม (VAT 7%): ฿{formatMoney(totals.vat7)}</div>
                  <div className="text-rose-700">
                    หัก ณ ที่จ่าย (1% + 3%): -฿{formatMoney(totals.wht1 + totals.wht3)}
                  </div>
                  <div className="text-sm font-extrabold text-[#195c72] border-t border-slate-300 pt-1">
                    ยอดสุทธิต้องชำระ: ฿{formatMoney(totals.netPayable)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function ThaiTaxCenterPanel() {
  const { state, showToast } = useTMS();

  const taxSummary = useMemo(() => {
    const activeJobs = state.jobs.filter((j) => !j.cancelled);
    const transportRev = activeJobs.reduce(
      (s, j) => s + Number(j.freightRate || 0) * Number(j.quantity || 1),
      0
    );
    const wht1Receivable = Number((transportRev * 0.01).toFixed(2));

    // Subcontract AP WHT 1% (ภ.ง.ด.53 / ภ.ง.ด.3)
    const subTrips = activeJobs.flatMap((j) =>
      (j.containers || [])
        .filter((c) => c.isSubcontract && Number(c.subcontractCost || 0) > 0)
        .map((c) => ({
          bookingId: j.id,
          date: j.plannedPickup || todayISO(),
          vendor: c.subcontractName || "รถร่วมขนส่ง",
          amount: Number(c.subcontractCost || 0),
          wht1: Number((Number(c.subcontractCost || 0) * 0.01).toFixed(2)),
        }))
    );
    const totalSubPay = subTrips.reduce((s, x) => s + x.amount, 0);
    const totalSubWht = subTrips.reduce((s, x) => s + x.wht1, 0);
    return {
      transportRev,
      wht1Receivable,
      subTrips,
      totalSubPay,
      totalSubWht,
    };
  }, [state.jobs]);

  const exportRdPrepTxt = () => {
    const lines = taxSummary.subTrips.map((t, i) =>
      [
        i + 1,
        "0000000000000",
        t.vendor,
        t.date,
        "ค่าขนส่ง (ท.ป.104/2544)",
        "1.00",
        t.amount.toFixed(2),
        t.wht1.toFixed(2),
        "1",
      ].join("|")
    );
    const content =
      lines.length > 0
        ? lines.join("\r\n")
        : `1|0000000000000|ตัวอย่างรถร่วมขนส่ง|${todayISO()}|ค่าขนส่ง (ท.ป.104/2544)|1.00|0.00|0.00|1`;
    const blob = new Blob([content], { type: "text/plain;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `RD_PREP_PND53_${todayISO()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("ดาวน์โหลดไฟล์ .txt สำหรับนำเข้า RD Prep (ภ.ง.ด.53) แล้ว ✓");
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
            <FileSpreadsheet className="h-4 w-4 text-[#195c72]" />
            ศูนย์ภาษีไทย (ภ.พ.30 + ส่งออก RD Prep ภ.ง.ด.3 / ภ.ง.ด.53)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            สรุปภาษีหัก ณ ที่จ่ายค่าขนส่ง 1% (ท.ป.104/2544) และส่งออกไฟล์ `.txt` นำเข้าโปรแกรม RD Prep สรรพากรได้ทันที
          </p>
        </div>
        <button
          type="button"
          onClick={exportRdPrepTxt}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold"
        >
          <Download className="h-4 w-4" />
          Export .txt (RD Prep ภ.ง.ด.53)
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
          <div className="text-slate-500">รายได้ค่าขนส่ง (ยกเว้น VAT ภ.พ.30)</div>
          <div className="text-lg font-extrabold text-slate-900 mt-0.5">
            ฿{formatMoney(taxSummary.transportRev)}
          </div>
          <div className="text-[11px] text-cyan-700">
            เครดิตภาษี 50 ทวิ (1%) ที่ต้องได้รับ: ฿{formatMoney(taxSummary.wht1Receivable)}
          </div>
        </div>
        <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3.5">
          <div className="text-amber-800">ยอดจ่ายรถร่วม (Subcontract AP)</div>
          <div className="text-lg font-extrabold text-amber-900 mt-0.5">
            ฿{formatMoney(taxSummary.totalSubPay)}
          </div>
          <div className="text-[11px] text-amber-700">
            จำนวน {taxSummary.subTrips.length} เที่ยวรถร่วม
          </div>
        </div>
        <div className="rounded-xl bg-rose-50/70 border border-rose-200 p-3.5">
          <div className="text-rose-800">ภาษีหัก ณ ที่จ่ายต้องนำส่ง (ภ.ง.ด.53 • 1%)</div>
          <div className="text-lg font-extrabold text-rose-800 mt-0.5">
            ฿{formatMoney(taxSummary.totalSubWht)}
          </div>
          <div className="text-[11px] text-rose-700">
            ยื่นภายในวันที่ 15 ของเดือนถัดไป (e-Filing)
          </div>
        </div>
      </div>
    </div>
  );
}

export function AssetsAndBankPanel() {
  const { state, showToast } = useTMS();
  const [reconciledIds, setReconciledIds] = useState<string[]>([]);

  const vehicles = state.masters.vehicles || [];
  const receivedJobs = state.jobs.filter(
    (j) => !j.cancelled && j.billingStatus === "รับเงินแล้ว"
  );

  return (
    <div className="space-y-4">
      {/* Fixed Assets & Depreciation */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
          <Truck className="h-4 w-4 text-[#195c72]" />
          ทะเบียนสินทรัพย์ถาวร & ค่าเสื่อมราคารถหัวลาก / หางพ่วง (วิธีเส้นตรง 5 ปี • 20%/ปี)
        </h2>
        <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden text-xs">
          {vehicles.slice(0, 8).map((v) => {
            const estCost = v.vehicleType === "หัวลาก" ? 2800000 : 650000;
            const monthlyDep = Math.round(estCost / 60);
            return (
              <div
                key={v.id}
                className="p-3 flex items-center justify-between gap-2 flex-wrap"
              >
                <div>
                  <span className="font-bold text-slate-900 mr-2">{v.name}</span>
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold">
                    {v.vehicleType || "รถขนส่ง"}
                  </span>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-slate-500">
                    ราคาทุนประเมิน ฿{formatMoney(estCost)}
                  </span>
                  <span className="font-bold text-[#195c72]">
                    ค่าเสื่อม ฿{formatMoney(monthlyDep)} / เดือน
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bank Reconciliation */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <Landmark className="h-4 w-4 text-[#195c72]" />
            กระทบยอดธนาคาร (Bank Reconciliation) — เทียบใบงานที่รับเงินแล้ว ({receivedJobs.length})
          </h2>
          <span className="text-xs font-bold text-emerald-700">
            กระทบยอดแล้ว {reconciledIds.length} / {receivedJobs.length}
          </span>
        </div>
        {receivedJobs.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400">
            ยังไม่มีใบงานสถานะ &quot;รับเงินแล้ว&quot; สำหรับกระทบยอด
          </div>
        ) : (
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden text-xs">
            {receivedJobs.map((j) => {
              const done = reconciledIds.includes(j.id);
              const net = Math.round(
                Number(j.freightRate || 0) * Number(j.quantity || 1) * 0.99
              );
              return (
                <div
                  key={j.id}
                  className="p-3 flex items-center justify-between gap-2 flex-wrap"
                >
                  <div>
                    <span className="font-mono font-bold text-[#195c72] mr-2">
                      {j.id}
                    </span>
                    <span className="font-semibold text-slate-800">{j.customer}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-slate-900">
                      ยอดโอนสุทธิ (หัก 1%): ฿{formatMoney(net)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setReconciledIds((prev) =>
                          prev.includes(j.id)
                            ? prev.filter((x) => x !== j.id)
                            : [...prev, j.id]
                        );
                        showToast("อัปเดตสถานะกระทบยอดธนาคารแล้ว ✓");
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold text-[11px] ${
                        done
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {done ? "ตรง Statement แล้ว" : "ติ๊กตรงยอดธนาคาร"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
