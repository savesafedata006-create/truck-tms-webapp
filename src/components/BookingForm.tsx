"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Save,
  Box,
  Snowflake,
  Wind,
  Copy,
  ChevronDown,
  ChevronRight,
  Anchor,
  Ship,
  Clock,
} from "lucide-react";
import { useTMS } from "./TMSProvider";
import { ContainerCargoPickerModal } from "./ContainerCargoPickerModal";
import { PortShippingPickerModal } from "./PortShippingPickerModal";
import { JOB_TYPES, type Booking, type JobType } from "@/types/tms";

interface BookingFormProps {
  existing?: Booking;
}

export function BookingForm({ existing }: BookingFormProps) {
  const router = useRouter();
  const { state, activeRole, saveBooking, saveMaster, showToast } = useTMS();

  const [showPicker, setShowPicker] = useState(false);
  const [portPickerTarget, setPortPickerTarget] = useState<
    "pickup" | "return" | null
  >(null);
  const [showMoreDetails, setShowMoreDetails] = useState(
    Boolean(existing?.ship || existing?.voyage || existing?.shipper)
  );

  const canSeePrice =
    activeRole === "admin" ||
    activeRole === "sales" ||
    activeRole === "accounting";

  const [form, setForm] = useState({
    jobType: (existing?.jobType || "Export") as JobType,
    refDocNo: existing?.refDocNo || "",
    customerRef: existing?.customerRef || "",
    customer: existing?.customer || "",
    quantity: existing?.quantity ?? 1,
    plannedPickup: existing?.plannedPickup || "",
    cutoffDate: existing?.cutoffDate || "",
    pickupYardRef: existing?.pickupYardRef || "",
    pickupYard: existing?.pickupYard || "",
    returnYardRef: existing?.returnYardRef || "",
    returnYard: existing?.returnYard || "",
    containerSize: existing?.containerSize || "40'HC",
    cargoCategory: existing?.cargoCategory || "สินค้าทั่วไป (General)",
    dgUnClass: existing?.dgUnClass || "",
    temperature: existing?.temperature || "",
    ventilationValue: existing?.ventilationValue || "",
    ventilationUnit: (existing?.ventilationUnit || "%") as "%" | "CMH",
    humidityPct: existing?.humidityPct || "",
    preCooling: existing?.preCooling ?? false,
    needGenset: existing?.needGenset ?? false,
    cargoWeightTon: existing?.cargoWeightTon ?? 0,
    operationMode: (existing?.operationMode ||
      "วิ่งรอโหลดกลับเลย (Live Load)") as NonNullable<Booking["operationMode"]>,
    factoryRequirements: existing?.factoryRequirements || "",
    cargo: existing?.cargo || "",
    shipper: existing?.shipper || "",
    receiptName: existing?.receiptName || "",
    receiptAddress: existing?.receiptAddress || "",
    ship: existing?.ship || "",
    voyage: existing?.voyage || "",
    shippingLine: existing?.shippingLine || "",
    terminalCode: existing?.terminalCode || "",
    demurrageDate: existing?.demurrageDate || "",
    detentionDate: existing?.detentionDate || "",
    freightRate: existing?.freightRate ?? 0,
  });

  const minQty = Math.max(existing?.containers.length || 0, 1);

  // Smart Autocomplete pools pulled from previous bookings & customer masters
  const knownVessels = useMemo(() => {
    const set = new Set<string>();
    for (const j of state.jobs) {
      if (j.ship?.trim()) set.add(j.ship.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [state.jobs]);

  const knownShippers = useMemo(() => {
    const set = new Set<string>();
    for (const j of state.jobs) {
      if (j.shipper?.trim()) set.add(j.shipper.trim());
    }
    for (const c of state.masters.customers) {
      if (c.name?.trim()) set.add(c.name.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [state.jobs, state.masters.customers]);

  // Smart Conditional: Only show Reefer specs when container or cargo is actually Reefer!
  const isReefer =
    /rf|rh|reefer|เย็น|แช่แข็ง|ผลไม้/i.test(
      `${form.containerSize} ${form.cargoCategory}`
    ) || Boolean(form.temperature);

  const handleCustomerChange = (val: string) => {
    const found = state.masters.customers.find(
      (c) => c.name.trim().toLowerCase() === val.trim().toLowerCase()
    );
    setForm((prev) => ({
      ...prev,
      customer: val,
      customerRef: found ? found.id : "",
      receiptName: found?.receiptName || prev.receiptName,
      receiptAddress: found?.receiptAddress || prev.receiptAddress,
    }));
  };

  const handleDuplicateFrom = (bookingId: string) => {
    const src = state.jobs.find((j) => j.id === bookingId);
    if (!src) return;
    setForm((prev) => ({
      ...prev,
      jobType: src.jobType || "Export",
      customerRef: src.customerRef || "",
      customer: src.customer || "",
      quantity: src.quantity || 1,
      pickupYardRef: src.pickupYardRef || "",
      pickupYard: src.pickupYard || "",
      returnYardRef: src.returnYardRef || "",
      returnYard: src.returnYard || "",
      containerSize: src.containerSize || "40'HC",
      cargoCategory: src.cargoCategory || "สินค้าทั่วไป (General)",
      dgUnClass: src.dgUnClass || "",
      temperature: src.temperature || "",
      ventilationValue: src.ventilationValue || "",
      ventilationUnit: src.ventilationUnit || "%",
      humidityPct: src.humidityPct || "",
      preCooling: src.preCooling ?? false,
      cargo: src.cargo || "",
      shipper: src.shipper || "",
      receiptName: src.receiptName || "",
      receiptAddress: src.receiptAddress || "",
      shippingLine: src.shippingLine || "",
      terminalCode: src.terminalCode || "",
      freightRate: src.freightRate ?? 0,
      refDocNo: "",
      plannedPickup: "",
      cutoffDate: "",
      demurrageDate: "",
      detentionDate: "",
    }));
    showToast(`ก๊อปข้อมูลจาก ${src.id} (${src.customer}) แล้ว — แก้แค่วันที่และเลข Booking ได้เลย ✓`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const custName = form.customer.trim();
    if (!custName) return;

    // Auto-Save to Masters (Single Entry -> Auto-Split into Customers / Pickup / Returns Masters)
    const autoSaved: string[] = [];
    const hasCustomer = state.masters.customers.some(
      (c) => c.name.trim().toLowerCase() === custName.toLowerCase()
    );
    if (!hasCustomer) {
      saveMaster("customers", {
        name: custName,
        receiptName: form.receiptName.trim() || custName,
        receiptAddress: form.receiptAddress.trim() || undefined,
      });
      autoSaved.push(`ลูกค้า "${custName}"`);
    }

    const pickupName = form.pickupYard.trim();
    if (
      pickupName &&
      !state.masters.pickup.some(
        (p) => p.name.trim().toLowerCase() === pickupName.toLowerCase()
      )
    ) {
      saveMaster("pickup", { name: pickupName });
      autoSaved.push(`ลานรับตู้ "${pickupName}"`);
    }

    const returnName = form.returnYard.trim();
    if (
      returnName &&
      !state.masters.returns.some(
        (r) => r.name.trim().toLowerCase() === returnName.toLowerCase()
      )
    ) {
      saveMaster("returns", { name: returnName });
      autoSaved.push(`ลานคืนตู้ "${returnName}"`);
    }

    const id = saveBooking(
      {
        ...form,
        customer: custName,
        pickupYard: pickupName,
        returnYard: returnName,
        quantity: Math.max(Number(form.quantity) || 1, minQty),
        freightRate: Number(form.freightRate) || 0,
      },
      existing?.id
    );

    if (autoSaved.length > 0) {
      showToast(
        `บันทึกบุ๊กกิ้ง ${id} + แยกเก็บเข้าฐานข้อมูลกลางอัตโนมัติ: ${autoSaved.join(", ")}`
      );
    }
    router.push(`/bookings/${encodeURIComponent(id)}`);
  };

  const inputCls =
    "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#195c72] focus:outline-none focus:ring-2 focus:ring-cyan-500/20";
  const labelCls = "block text-xs font-semibold text-slate-700 mb-1";

  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <Link
          href={
            existing
              ? `/bookings/${encodeURIComponent(existing.id)}`
              : activeRole === "sales"
              ? "/sales"
              : "/dispatch"
          }
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          {existing
            ? `กลับหน้าบุ๊กกิ้ง ${existing.id}`
            : activeRole === "sales"
            ? "กลับหน้าฝ่ายขาย + CS"
            : "กลับตารางจัดคิวรถ"}
        </Link>

        {/* 1-Click Duplicate Booking for Repeat Contract Customers */}
        {!existing && state.jobs.length > 0 && (
          <div className="flex items-center gap-1.5 min-w-0 max-w-full w-full sm:w-auto">
            <Copy className="h-3.5 w-3.5 text-[#195c72] shrink-0" />
            <select
              aria-label="ก๊อปข้อมูลจากงานเดิม 1 คลิก"
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) handleDuplicateFrom(e.target.value);
              }}
              className="w-full sm:w-auto max-w-full min-w-0 truncate rounded-lg border border-cyan-300 bg-cyan-50 px-2.5 py-1.5 text-xs font-bold text-[#195c72]"
            >
              <option value="">ก๊อปจากงานเดิม (1 คลิก — ลูกค้าประจำ)</option>
              {state.jobs.slice(0, 20).map((j) => (
                <option key={j.id} value={j.id}>
                  {j.id} • {j.customer} ({j.pickupYard || "—"} → {j.returnYard || "—"})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {existing ? `แก้ไขบุ๊กกิ้ง ${existing.id}` : "เปิดบุ๊กกิ้งงานขนส่ง (โหมดไว 6 ช่อง)"}
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          {activeRole === "sales"
            ? "ฝ่ายขาย + CS เปิดบุ๊กกิ้งแล้วส่งเข้าคิวให้ฝ่ายจัดรถจ่ายหัวลาก–พขร. ต่อทันที"
            : "กรอกเฉพาะ 6 ข้อมูลหลักที่จำเป็น ส่วนรายละเอียดเรือ/ใบเสร็จพับเก็บไว้ด้านล่างไม่ให้ลายตา"}
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 md:p-6 space-y-5"
      >
        {/* 6 CORE FIELDS (Clean, Zero Clutter!) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* 1. Job Type */}
          <div>
            <label className={labelCls}>1. ประเภทงานขนส่ง</label>
            <select
              className={inputCls}
              value={form.jobType}
              onChange={(e) =>
                setForm((p) => ({ ...p, jobType: e.target.value as JobType }))
              }
            >
              {JOB_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          {/* 2. Ref Doc / Booking No */}
          <div>
            <label className={labelCls}>
              2.{" "}
              {form.jobType === "Import"
                ? "เลขที่ใบ D/O (Delivery Order)"
                : "เลขที่ Booking สายเรือ / อ้างอิง"}
            </label>
            <input
              className={inputCls}
              value={form.refDocNo}
              onChange={(e) =>
                setForm((p) => ({ ...p, refDocNo: e.target.value }))
              }
              placeholder={
                form.jobType === "Import" ? "เช่น DO-MSK882410" : "เช่น EGV-TH26120147"
              }
            />
          </div>

          {/* 3. Customer (Single Smart Combo Input) */}
          <div className="md:col-span-2">
            <label className={labelCls}>
              3. ลูกค้าผู้ว่าจ้าง * (พิมพ์หรือเลือกจากทะเบียน — เติมใบเสร็จให้อัตโนมัติ)
            </label>
            <input
              list="booking-customers-list"
              required
              className={inputCls}
              value={form.customer}
              onChange={(e) => handleCustomerChange(e.target.value)}
              placeholder="พิมพ์ชื่อบริษัทลูกค้า หรือคลิกเลือกจากทะเบียน..."
            />
            <datalist id="booking-customers-list">
              {state.masters.customers.map((c) => (
                <option key={c.id} value={c.name} />
              ))}
            </datalist>
          </div>

          {/* 4. Quantity + Container Size & Cargo */}
          <div>
            <label className={labelCls}>4. จำนวนตู้ (แตกแถวอัตโนมัติ) *</label>
            <input
              type="number"
              required
              min={minQty}
              max={999}
              className={inputCls}
              value={form.quantity}
              onChange={(e) =>
                setForm((p) => ({ ...p, quantity: Number(e.target.value) }))
              }
            />
          </div>
          <div>
            <label className={labelCls}>ขนาดตู้ &amp; ประเภทสินค้า</label>
            <div className="flex gap-2">
              <input
                className={inputCls}
                value={`${form.containerSize}${form.cargo ? ` • ${form.cargo}` : ""}`}
                readOnly
                onClick={() => setShowPicker(true)}
              />
              <button
                type="button"
                onClick={() => setShowPicker(true)}
                className="shrink-0 inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#195c72] hover:bg-[#134758] text-white text-xs font-bold"
              >
                <Box className="h-3.5 w-3.5" />
                เลือกตู้
              </button>
            </div>
          </div>

          {/* 5. Planned Pickup & Cut-off */}
          <div>
            <label className={labelCls}>5. วันที่นัดรับตู้</label>
            <input
              type="date"
              className={inputCls}
              value={form.plannedPickup}
              onChange={(e) =>
                setForm((p) => ({ ...p, plannedPickup: e.target.value }))
              }
            />
          </div>
          <div>
            <label className={labelCls}>
              {form.jobType === "Import"
                ? "วันครบกำหนด Free Time คืนตู้"
                : "วันครบกำหนด Cut-off ท่าเรือ"}
            </label>
            <input
              type="date"
              className={inputCls}
              value={form.cutoffDate}
              onChange={(e) =>
                setForm((p) => ({ ...p, cutoffDate: e.target.value }))
              }
            />
          </div>

          {/* 6. Route: Pickup Yard -> Return Yard (Single Smart Combo Inputs + Port Picker) */}
          <div>
            <label className={labelCls}>6. ลานรับตู้ / ท่าเรือต้นทาง</label>
            <div className="flex gap-2">
              <input
                list="booking-pickup-list"
                className={inputCls}
                value={form.pickupYard}
                onChange={(e) =>
                  setForm((p) => ({ ...p, pickupYard: e.target.value }))
                }
                placeholder="เช่น ลานลาดกระบัง (ICD)"
              />
              <button
                type="button"
                onClick={() => setPortPickerTarget("pickup")}
                className="shrink-0 inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-cyan-300 bg-cyan-50 hover:bg-cyan-100 text-[#195c72] text-xs font-bold"
                title="เลือกท่าเรือ / เทอร์มินอล / สายเรือ"
              >
                <Anchor className="h-3.5 w-3.5" />
                เลือกท่า
              </button>
            </div>
            <datalist id="booking-pickup-list">
              {state.masters.pickup.map((p) => (
                <option key={p.id} value={p.name} />
              ))}
            </datalist>
          </div>
          <div>
            <label className={labelCls}>ลานคืนตู้ / ท่าเรือปลายทาง</label>
            <div className="flex gap-2">
              <input
                list="booking-return-list"
                className={inputCls}
                value={form.returnYard}
                onChange={(e) =>
                  setForm((p) => ({ ...p, returnYard: e.target.value }))
                }
                placeholder="เช่น ท่าเรือแหลมฉบัง ท่า B4"
              />
              <button
                type="button"
                onClick={() => setPortPickerTarget("return")}
                className="shrink-0 inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-cyan-300 bg-cyan-50 hover:bg-cyan-100 text-[#195c72] text-xs font-bold"
                title="เลือกท่าเรือ / เทอร์มินอล / สายเรือ"
              >
                <Anchor className="h-3.5 w-3.5" />
                เลือกท่า
              </button>
            </div>
            <datalist id="booking-return-list">
              {state.masters.returns.map((r) => (
                <option key={r.id} value={r.name} />
              ))}
            </datalist>
          </div>

          {/* Selected Shipping Line / Terminal Badge (shown when picked) */}
          {(form.shippingLine || form.terminalCode) && (
            <div className="md:col-span-2 flex items-center justify-between gap-2 flex-wrap rounded-xl bg-cyan-50/70 border border-cyan-200 px-3.5 py-2 text-xs">
              <div className="flex items-center gap-2 flex-wrap text-slate-700">
                <Ship className="h-4 w-4 text-[#195c72]" />
                {form.shippingLine && (
                  <span>
                    สายเรือ:{" "}
                    <strong className="text-[#195c72]">{form.shippingLine}</strong>
                  </span>
                )}
                {form.terminalCode && (
                  <span className="px-2 py-0.5 rounded-full bg-white border border-cyan-200 font-mono text-[11px] font-bold text-[#195c72]">
                    {form.terminalCode}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setPortPickerTarget("return")}
                className="text-[11px] font-bold text-[#195c72] hover:underline"
              >
                เปลี่ยนท่าเรือ / สายเรือ
              </button>
            </div>
          )}

          {/* Smart Conditional: Import Demurrage & Detention Free Time */}
          {form.jobType === "Import" && (
            <div className="md:col-span-2 rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 space-y-2.5">
              <div className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-amber-600" />
                วันฟรีงานขาเข้า (Import Free Time — กันค่าปรับ Demurrage / Detention)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>
                    Demurrage Free Time (วันฟรีจอดตู้ในท่าเรือ)
                  </label>
                  <input
                    type="date"
                    className={inputCls}
                    value={form.demurrageDate}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, demurrageDate: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label className={labelCls}>
                    Detention Free Time (วันฟรีคืนตู้เปล่าสายเรือ)
                  </label>
                  <input
                    type="date"
                    className={inputCls}
                    value={form.detentionDate}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, detentionDate: e.target.value }))
                    }
                  />
                </div>
              </div>
            </div>
          )}

          {/* Freight Rate (Visible ONLY to Sales+CS, Accounting, Admin — hidden from Dispatch!) */}
          {canSeePrice && (() => {
            const matchedRate = (state.routeRates || []).find((r) => {
              const p = (form.pickupYard || "").toLowerCase();
              const ret = (form.returnYard || "").toLowerCase();
              const orig = r.origin.toLowerCase();
              const dest = r.destination.toLowerCase();
              return (
                (p && (p.includes(orig) || orig.includes(p)) && ret && (ret.includes(dest) || dest.includes(ret))) ||
                (p && (p.includes(dest) || dest.includes(p)) && ret && (ret.includes(orig) || orig.includes(ret)))
              );
            });
            return (
              <div className="md:col-span-2">
                <div className="flex items-center justify-between gap-2 flex-wrap mb-1">
                  <label className="text-xs font-semibold text-slate-700">
                    ค่าขนส่งมาตรฐานต่อตู้ (บาท — เห็นเฉพาะ ฝ่ายขาย+CS / บัญชี / ผู้บริหาร)
                  </label>
                  {matchedRate && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm((p) => ({
                          ...p,
                          freightRate: matchedRate.sellingRate,
                        }))
                      }
                      className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-800 text-[11px] font-bold hover:bg-emerald-100"
                    >
                      ✨ ใช้เรทมาตรฐาน ({matchedRate.origin} → {matchedRate.destination}): ฿
                      {matchedRate.sellingRate.toLocaleString()}
                    </button>
                  )}
                </div>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  className={inputCls}
                  value={form.freightRate}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, freightRate: Number(e.target.value) }))
                  }
                  placeholder="0.00"
                />
              </div>
            );
          })()}
        </div>

        {/* SMART CONDITIONAL: Reefer Specs (ONLY shown when Reefer is selected!) */}
        {isReefer && (
          <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="text-xs font-bold text-sky-900 flex items-center gap-1.5">
                <Snowflake className="h-4 w-4 text-sky-600" />
                ตั้งค่าตู้เย็น (Reefer) — กดเลือกสูตรมาตรฐาน 1 คลิก หรือกรอกเองได้
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {(
                  [
                    {
                      label: "🧊 แช่แข็ง (-18°C)",
                      temp: "-18",
                      vent: "0",
                      unit: "%" as const,
                      hum: "",
                      pre: false,
                      gen: true,
                    },
                    {
                      label: "🍈 ทุเรียนส่งออก (+13.5°C)",
                      temp: "+13.5",
                      vent: "25",
                      unit: "CMH" as const,
                      hum: "65",
                      pre: true,
                      gen: true,
                    },
                    {
                      label: "🥬 ผัก/ผลไม้สด (+2°C)",
                      temp: "+2",
                      vent: "25",
                      unit: "%" as const,
                      hum: "85",
                      pre: true,
                      gen: true,
                    },
                    {
                      label: "🧪 แช่เย็นทั่วไป (+15°C)",
                      temp: "+15",
                      vent: "0",
                      unit: "%" as const,
                      hum: "",
                      pre: true,
                      gen: true,
                    },
                  ] as const
                ).map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        temperature: preset.temp,
                        ventilationValue: preset.vent,
                        ventilationUnit: preset.unit,
                        humidityPct: preset.hum,
                        preCooling: preset.pre,
                        needGenset: preset.gen,
                      }))
                    }
                    className="px-2.5 py-1 rounded-lg bg-white hover:bg-sky-100 border border-sky-300 text-[11px] font-bold text-sky-900 transition-colors"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className={labelCls}>อุณหภูมิตู้ (Set Temp °C)</label>
                <input
                  type="text"
                  className={inputCls}
                  value={form.temperature}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, temperature: e.target.value }))
                  }
                  placeholder="-18 หรือ +13.5"
                />
                <div className="text-[10px] text-sky-800/80 mt-0.5">
                  แช่แข็งใส่ติดลบ (-) • แช่เย็นใส่บวก (+)
                </div>
              </div>
              <div>
                <label className={labelCls}>
                  <span className="inline-flex items-center gap-1">
                    <Wind className="h-3.5 w-3.5 text-sky-600" />
                    ช่องระบายอากาศ (Vent)
                  </span>
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-[#195c72] focus:outline-none"
                    value={form.ventilationValue}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, ventilationValue: e.target.value }))
                    }
                    placeholder="0 = ปิด"
                  />
                  <select
                    aria-label="หน่วย Vent"
                    className="shrink-0 rounded-lg border border-slate-300 bg-white px-2 text-xs font-bold text-slate-800"
                    value={form.ventilationUnit}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        ventilationUnit: e.target.value as "%" | "CMH",
                      }))
                    }
                  >
                    <option value="%">%</option>
                    <option value="CMH">CMH</option>
                  </select>
                </div>
                <div className="text-[10px] text-sky-800/80 mt-0.5">
                  แช่แข็ง = 0 (ปิด) • ผลไม้ = 15–30
                </div>
              </div>
              <div>
                <label className={labelCls}>ความชื้น Humidity (%) — ไม่บังคับ</label>
                <input
                  type="text"
                  className={inputCls}
                  value={form.humidityPct}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, humidityPct: e.target.value }))
                  }
                  placeholder="เว้นว่างได้ (ผลไม้ 65–85)"
                />
                <div className="text-[10px] text-sky-800/80 mt-0.5">
                  กรอกเฉพาะสินค้าที่สายเรือระบุคุมชื้น
                </div>
              </div>
              <div className="flex flex-col justify-center gap-1.5 rounded-lg bg-white/80 border border-sky-200 px-3 py-2">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-sky-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.preCooling}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, preCooling: e.target.checked }))
                    }
                    className="h-4 w-4 rounded border-sky-400"
                  />
                  ทำเย็นล่วงหน้า (Pre-Cool)
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-bold text-sky-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.needGenset}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, needGenset: e.target.checked }))
                    }
                    className="h-4 w-4 rounded border-sky-400"
                  />
                  ต้องใช้ Genset ปั่นไฟ
                </label>
              </div>
            </div>
          </div>
        )}

        {/* CS Truck Request Details (Sales & CS -> Dispatch) */}
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-3">
          <div className="text-xs font-bold text-emerald-900">
            🚛 ข้อมูลแจ้งขอรถส่งฝ่ายจัดรถ (Sales &amp; CS → Dispatch)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>น้ำหนักสินค้าโดยประมาณ (ตัน)</label>
              <input
                type="number"
                min={0}
                step="0.1"
                className={inputCls}
                value={form.cargoWeightTon || ""}
                onChange={(e) =>
                  setForm((p) => ({ ...p, cargoWeightTon: Number(e.target.value) }))
                }
                placeholder="เช่น 22.5 (เช็กพิกัด 50.5 ตัน)"
              />
            </div>
            <div>
              <label className={labelCls}>รูปแบบการวิ่ง / โหลดสินค้า</label>
              <select
                className={inputCls}
                value={form.operationMode}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    operationMode: e.target.value as NonNullable<
                      Booking["operationMode"]
                    >,
                  }))
                }
              >
                <option value="วิ่งรอโหลดกลับเลย (Live Load)">
                  1. วิ่งรอโหลดกลับเลย (Live Load)
                </option>
                <option value="วางหางทิ้งไว้ (Drop Trailer)">
                  2. วางหางทิ้งไว้ (Drop Trailer)
                </option>
                <option value="สลับหาง / ชนหาง (Drop & Hook)">
                  3. สลับหาง / ชนหาง (Drop &amp; Hook)
                </option>
                <option value="ทอยตู้ / ชัทเทิล (Shuttle)">
                  4. ทอยตู้ / ชัทเทิล (Shuttle)
                </option>
                <option value="แวะโหลดหลายจุด (Multi-Stop)">
                  5. แวะโหลดหลายจุด (Multi-Stop)
                </option>
                <option value="วางตู้ลงพื้น (Sideloader / Crane)">
                  6. วางตู้ลงพื้น (Sideloader / Crane)
                </option>
                <option value="ลาก 2 ตู้ 20' พร้อมกัน (Twin-20)">
                  7. ลาก 2 ตู้ 20&apos; พร้อมกัน (Twin-20)
                </option>
                <option value="ตีตู้เวียน (Street Turn)">
                  8. ตีตู้เวียน (Street Turn — ขาเข้าต่อขาออก)
                </option>
              </select>
              <div className="text-[11px] mt-1 font-medium text-emerald-800/90">
                {form.operationMode === "วิ่งรอโหลดกลับเลย (Live Load)" &&
                  "ℹ️ ฟรีรอโหลดปกติ 2–4 ชม. — เกินเวลาคิดค่ารอคอย (Waiting Charge)"}
                {form.operationMode === "วางหางทิ้งไว้ (Drop Trailer)" &&
                  "⚠️ ปลดหาง+ตู้ไว้โรงงาน — จัดรถเช็กคิวหางพ่วง & บัญชีเช็กค่าวางหางค้างคืน"}
                {form.operationMode === "สลับหาง / ชนหาง (Drop & Hook)" &&
                  "✅ วางตู้ใหม่แล้วลากหางเก่าออกในเที่ยวเดียว — คุ้มน้ำมันและรอบหัวลากที่สุด"}
                {(form.operationMode === "ทอยตู้ / ชัทเทิล (Shuttle)" ||
                  form.operationMode === "ทอยตู้เปล่า / สลับหัว") &&
                  "🔄 วิ่งรอบสั้น ท่าเรือ ↔ ลานพักตู้ — คิดค่าเที่ยวแบบรอบสั้น/เหมา"}
                {form.operationMode === "แวะโหลดหลายจุด (Multi-Stop)" &&
                  "⚠️ แวะมากกว่า 1 โรงงาน — แจ้งบัญชีบวกค่าแวะจุดเพิ่ม (Extra Stop Fee)"}
                {form.operationMode === "วางตู้ลงพื้น (Sideloader / Crane)" &&
                  "🏗️ จัดรถต้องส่งรถเครนข้าง (Sideloader) หรือเช็กว่าโรงงานมีเครนยก"}
                {form.operationMode === "ลาก 2 ตู้ 20' พร้อมกัน (Twin-20)" &&
                  "⚖️ หาง 40' วาง 20' คู่ — เช็กน้ำหนักรวมรถ+ตู้+สินค้า ไม่เกิน 50.5 ตัน"}
                {form.operationMode === "ตีตู้เวียน (Street Turn)" &&
                  "♻️ ขาเข้าลงของเสร็จแล้วใช้ตู้ใบเดิมโหลดขาออกต่อเลย (ประหยัดเที่ยวเข้า-ออกลาน)"}
              </div>
            </div>
            <div>
              <label className={labelCls}>ข้อกำหนดพิเศษหน้าโรงงาน</label>
              <input
                className={inputCls}
                value={form.factoryRequirements}
                onChange={(e) =>
                  setForm((p) => ({ ...p, factoryRequirements: e.target.value }))
                }
                placeholder="เช่น ชุดเซฟตี้/รองเท้าหัวเหล็ก/แจ้งทะเบียนก่อน 1 วัน"
              />
            </div>
          </div>
        </div>

        {/* COLLAPSIBLE ACCORDION: Vessel, Voyage, Shipper, Receipt Details (Hidden by default!) */}
        <div className="border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={() => setShowMoreDetails((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-[#195c72]"
          >
            {showMoreDetails ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
            รายละเอียดเพิ่มเติม (ชื่อเรือ / Voyage / ชิปเปอร์ / ข้อมูลออกใบเสร็จ — ไม่บังคับ)
          </button>

          {showMoreDetails && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div>
                <label className={labelCls}>
                  ชื่อเรือ (Vessel — เลือกจากประวัติหรือพิมพ์ใหม่)
                </label>
                <input
                  list="booking-vessels-list"
                  className={inputCls}
                  value={form.ship}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, ship: e.target.value }))
                  }
                  placeholder="เช่น EVER GENIUS, MSC OSCAR..."
                />
                <datalist id="booking-vessels-list">
                  {knownVessels.map((v) => (
                    <option key={v} value={v} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className={labelCls}>วอยเรือ (Voyage — กรอกตามใบ Booking)</label>
                <input
                  className={inputCls}
                  value={form.voyage}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, voyage: e.target.value }))
                  }
                  placeholder="เช่น 042E, 118W"
                />
              </div>
              <div>
                <label className={labelCls}>
                  ชื่อชิปเปอร์ (Shipper — ดึงจากประวัติ/ทะเบียนลูกค้าได้)
                </label>
                <input
                  list="booking-shippers-list"
                  className={inputCls}
                  value={form.shipper}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, shipper: e.target.value }))
                  }
                  placeholder="เลือกจากประวัติหรือพิมพ์ชื่อ Shipper..."
                />
                <datalist id="booking-shippers-list">
                  {knownShippers.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </div>
              {canSeePrice && (
                <>
                  <div className="md:col-span-3">
                    <label className={labelCls}>ชื่อออกใบเสร็จ</label>
                    <input
                      className={inputCls}
                      value={form.receiptName}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, receiptName: e.target.value }))
                      }
                    />
                  </div>
                  <div className="md:col-span-3">
                    <label className={labelCls}>ที่อยู่ออกใบเสร็จ</label>
                    <textarea
                      rows={2}
                      className={inputCls}
                      value={form.receiptAddress}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          receiptAddress: e.target.value,
                        }))
                      }
                    />
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
          <Link
            href={
              existing
                ? `/bookings/${encodeURIComponent(existing.id)}`
                : activeRole === "sales"
                ? "/sales"
                : "/dispatch"
            }
            className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            ยกเลิก
          </Link>
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#195c72] hover:bg-[#134758] text-white text-sm font-semibold shadow-sm"
          >
            <Save className="h-4 w-4" />
            บันทึกบุ๊กกิ้ง
          </button>
        </div>
      </form>

      <ContainerCargoPickerModal
        open={showPicker}
        onClose={() => setShowPicker(false)}
        containerSize={form.containerSize}
        cargoCategory={form.cargoCategory}
        cargo={form.cargo}
        dgUnClass={form.dgUnClass}
        onApply={(picked) =>
          setForm((p) => ({
            ...p,
            containerSize: picked.containerSize,
            cargoCategory: picked.cargoCategory,
            cargo: picked.cargo,
            dgUnClass: picked.dgUnClass,
            temperature: picked.suggestedTemp ?? p.temperature,
            ventilationValue: picked.suggestedVent ?? p.ventilationValue,
            ventilationUnit: picked.suggestedVentUnit ?? p.ventilationUnit,
          }))
        }
      />

      <PortShippingPickerModal
        open={portPickerTarget !== null}
        onClose={() => setPortPickerTarget(null)}
        targetField={portPickerTarget || "return"}
        currentPort={
          portPickerTarget === "pickup" ? form.pickupYard : form.returnYard
        }
        currentTerminalCode={form.terminalCode}
        currentShippingLine={form.shippingLine}
        onApply={(picked) =>
          setForm((p) => ({
            ...p,
            pickupYard:
              portPickerTarget === "pickup" && picked.portName
                ? picked.portName
                : p.pickupYard,
            returnYard:
              portPickerTarget === "return" && picked.portName
                ? picked.portName
                : p.returnYard,
            terminalCode: picked.terminalCode || p.terminalCode,
            shippingLine: picked.shippingLine || p.shippingLine,
          }))
        }
      />
    </div>
  );
}
