"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Save, Box, Snowflake, Wind } from "lucide-react";
import { useTMS } from "./TMSProvider";
import { ContainerCargoPickerModal } from "./ContainerCargoPickerModal";
import { JOB_TYPES, type Booking, type JobType } from "@/types/tms";

interface BookingFormProps {
  existing?: Booking;
}

export function BookingForm({ existing }: BookingFormProps) {
  const router = useRouter();
  const { state, saveBooking } = useTMS();

  const [showPicker, setShowPicker] = useState(false);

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
    cargo: existing?.cargo || "",
    shipper: existing?.shipper || "",
    receiptName: existing?.receiptName || "",
    receiptAddress: existing?.receiptAddress || "",
    ship: existing?.ship || "",
    voyage: existing?.voyage || "",
    freightRate: existing?.freightRate ?? 0,
  });

  const minQty = Math.max(existing?.containers.length || 0, 1);

  const handleCustomerPick = (id: string) => {
    const found = state.masters.customers.find((c) => c.id === id);
    if (!found) {
      setForm((prev) => ({ ...prev, customerRef: "" }));
      return;
    }
    setForm((prev) => ({
      ...prev,
      customerRef: found.id,
      customer: found.name,
      receiptName: found.receiptName || prev.receiptName,
      receiptAddress: found.receiptAddress || prev.receiptAddress,
    }));
  };

  const handlePickupPick = (id: string) => {
    const found = state.masters.pickup.find((p) => p.id === id);
    setForm((prev) => ({
      ...prev,
      pickupYardRef: id,
      pickupYard: found ? found.name : prev.pickupYard,
    }));
  };

  const handleReturnPick = (id: string) => {
    const found = state.masters.returns.find((r) => r.id === id);
    setForm((prev) => ({
      ...prev,
      returnYardRef: id,
      returnYard: found ? found.name : prev.returnYard,
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.customer.trim()) return;
    const id = saveBooking(
      {
        ...form,
        customer: form.customer.trim(),
        quantity: Math.max(Number(form.quantity) || 1, minQty),
        freightRate: Number(form.freightRate) || 0,
      },
      existing?.id
    );
    router.push(`/bookings/${encodeURIComponent(id)}`);
  };

  const inputCls =
    "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-[#195c72] focus:outline-none focus:ring-2 focus:ring-cyan-500/20";
  const labelCls = "block text-xs font-semibold text-slate-700 mb-1.5";

  return (
    <div className="space-y-4">
      <Link
        href={existing ? `/bookings/${encodeURIComponent(existing.id)}` : "/"}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        {existing ? `กลับหน้าบุ๊กกิ้ง ${existing.id}` : "กลับหน้าติดตามงาน"}
      </Link>

      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {existing ? `แก้ไขบุ๊กกิ้ง ${existing.id}` : "ลงบุ๊กกิ้งใหม่"}
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          เลือกจากข้อมูลหลักเพื่อให้ระบบเติมชื่อ ลานรับ-คืน และข้อมูลออกใบเสร็จให้อัตโนมัติ
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 md:p-6 space-y-6"
      >
        {/* Section 1: Customer & Booking Info */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>ประเภทงานขนส่ง</label>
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
          <div>
            <label className={labelCls}>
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

          <div>
            <label className={labelCls}>เลือกลูกค้าจากข้อมูลหลัก</label>
            <select
              className={inputCls}
              value={form.customerRef}
              onChange={(e) => handleCustomerPick(e.target.value)}
            >
              <option value="">-- เลือกจากข้อมูลหลัก --</option>
              {state.masters.customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>ชื่อลูกค้าผู้ว่าจ้าง *</label>
            <input
              required
              className={inputCls}
              value={form.customer}
              onChange={(e) =>
                setForm((p) => ({ ...p, customer: e.target.value }))
              }
              placeholder="ระบุชื่อบริษัทลูกค้า"
            />
          </div>

          <div>
            <label className={labelCls}>จำนวนตู้ *</label>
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
            <label className={labelCls}>วันที่นัดรับตู้</label>
            <input
              type="date"
              className={inputCls}
              value={form.plannedPickup}
              onChange={(e) =>
                setForm((p) => ({ ...p, plannedPickup: e.target.value }))
              }
            />
          </div>
          <div className="md:col-span-2">
            <label className={labelCls}>
              {form.jobType === "Import"
                ? "วันครบกำหนด Free Time คืนตู้ (แจ้งเตือนกันค่าปรับ Detention)"
                : "วันครบกำหนด Cut-off / Closing Time ท่าเรือ"}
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

          <div>
            <label className={labelCls}>เลือกลานรับตู้ (ข้อมูลหลัก)</label>
            <select
              className={inputCls}
              value={form.pickupYardRef}
              onChange={(e) => handlePickupPick(e.target.value)}
            >
              <option value="">-- เลือกลานรับตู้ --</option>
              {state.masters.pickup.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>ลานรับตู้</label>
            <input
              className={inputCls}
              value={form.pickupYard}
              onChange={(e) =>
                setForm((p) => ({ ...p, pickupYard: e.target.value }))
              }
              placeholder="เช่น ลานลาดกระบัง (ICD)"
            />
          </div>

          <div>
            <label className={labelCls}>เลือกลานคืนตู้ (ข้อมูลหลัก)</label>
            <select
              className={inputCls}
              value={form.returnYardRef}
              onChange={(e) => handleReturnPick(e.target.value)}
            >
              <option value="">-- เลือกลานคืนตู้ --</option>
              {state.masters.returns.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>ลานคืนตู้</label>
            <input
              className={inputCls}
              value={form.returnYard}
              onChange={(e) =>
                setForm((p) => ({ ...p, returnYard: e.target.value }))
              }
              placeholder="เช่น ท่าเรือแหลมฉบัง (LCB)"
            />
          </div>

          {/* Container Size & Cargo Category Quick Popup Picker */}
          <div className="md:col-span-2 rounded-xl border border-cyan-200 bg-cyan-50/50 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-[#195c72] flex items-center gap-1.5">
                  <Box className="h-4 w-4" />
                  ขนาดตู้คอนเทนเนอร์ &amp; ประเภทสินค้า (คลิกเปิด Popup เลือกได้ทันที)
                </div>
                <div className="text-xs text-slate-600 mt-0.5">
                  ที่เลือก:{" "}
                  <strong className="text-slate-900">{form.containerSize}</strong> •{" "}
                  <strong className="text-emerald-700">{form.cargoCategory}</strong>
                  {form.dgUnClass && (
                    <span className="ml-1.5 px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 font-bold text-[11px]">
                      DG: {form.dgUnClass}
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPicker(true)}
                className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#195c72] hover:bg-[#134758] text-white text-xs font-bold shadow-sm"
              >
                <Box className="h-3.5 w-3.5" />
                เปิด Popup เลือกขนาดตู้ / สินค้า
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>ชนิดสินค้า (รายละเอียดเพิ่มเติม)</label>
                <input
                  className={inputCls}
                  value={form.cargo}
                  onChange={(e) => setForm((p) => ({ ...p, cargo: e.target.value }))}
                  placeholder="เช่น ทุเรียนส่งออก, อาหารแช่แข็ง, ชิ้นส่วนยานยนต์"
                />
              </div>
              <div>
                <label className={labelCls}>ขนาดตู้ที่เลือก</label>
                <input
                  className={inputCls}
                  value={form.containerSize}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, containerSize: e.target.value }))
                  }
                  placeholder="เช่น 20'GP, 40'HC, 40'RH"
                />
              </div>
            </div>
          </div>

          {/* Sea-Freight Reefer Specs: Set Temp + Vent (%/CMH) + Humidity + Pre-Cooling */}
          <div className="md:col-span-2 rounded-xl border border-sky-200 bg-sky-50/60 p-4 space-y-3">
            <div className="text-xs font-bold text-sky-900 flex items-center gap-1.5">
              <Snowflake className="h-4 w-4 text-sky-600" />
              สเปกตู้เย็นสายงานเรือ (Reefer: Set Temp • Vent % / CMH • Humidity)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className={labelCls}>Set Temp อุณหภูมิที่ตั้ง (°C)</label>
                <input
                  type="text"
                  className={inputCls}
                  value={form.temperature}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, temperature: e.target.value }))
                  }
                  placeholder="เช่น -18, +2, +13.5"
                />
              </div>
              <div>
                <label className={labelCls} title="ช่องระบายอากาศตู้เย็นสายเรือ">
                  <span className="inline-flex items-center gap-1">
                    <Wind className="h-3.5 w-3.5 text-sky-600" />
                    ค่า Vent (ช่องระบายอากาศ)
                  </span>
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.ventilationValue}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, ventilationValue: e.target.value }))
                    }
                    placeholder="เช่น 0, 15, 25, 30"
                  />
                  <select
                    aria-label="หน่วย Vent"
                    className="rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs font-bold text-slate-800"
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
              </div>
              <div>
                <label className={labelCls}>ความชื้น Humidity (%)</label>
                <input
                  type="text"
                  className={inputCls}
                  value={form.humidityPct}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, humidityPct: e.target.value }))
                  }
                  placeholder="เช่น 65% (ผลไม้)"
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-sky-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.preCooling}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, preCooling: e.target.checked }))
                    }
                    className="h-4 w-4 rounded border-sky-400 text-[#195c72]"
                  />
                  ต้อง Pre-Cooling ก่อนบรรจุ
                </label>
              </div>
            </div>
          </div>

          <div>
            <label className={labelCls}>ชื่อเรือ (Vessel)</label>
            <input
              className={inputCls}
              value={form.ship}
              onChange={(e) => setForm((p) => ({ ...p, ship: e.target.value }))}
            />
          </div>
          <div>
            <label className={labelCls}>วอยเรือ (Voyage)</label>
            <input
              className={inputCls}
              value={form.voyage}
              onChange={(e) =>
                setForm((p) => ({ ...p, voyage: e.target.value }))
              }
            />
          </div>

          <div>
            <label className={labelCls}>ชื่อชิปเปอร์ (Shipper)</label>
            <input
              className={inputCls}
              value={form.shipper}
              onChange={(e) =>
                setForm((p) => ({ ...p, shipper: e.target.value }))
              }
            />
          </div>
          <div>
            <label className={labelCls}>ค่าขนส่งมาตรฐานต่อตู้ (บาท — ไว้คำนวณกำไร)</label>
            <input
              type="number"
              min={0}
              step="0.01"
              className={inputCls}
              value={form.freightRate}
              onChange={(e) =>
                setForm((p) => ({ ...p, freightRate: Number(e.target.value) }))
              }
            />
          </div>

          <div className="md:col-span-2">
            <label className={labelCls}>ชื่อออกใบเสร็จ</label>
            <input
              className={inputCls}
              value={form.receiptName}
              onChange={(e) =>
                setForm((p) => ({ ...p, receiptName: e.target.value }))
              }
            />
          </div>
          <div className="md:col-span-2">
            <label className={labelCls}>ที่อยู่ออกใบเสร็จ</label>
            <textarea
              rows={2}
              className={inputCls}
              value={form.receiptAddress}
              onChange={(e) =>
                setForm((p) => ({ ...p, receiptAddress: e.target.value }))
              }
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
          <Link
            href={existing ? `/bookings/${encodeURIComponent(existing.id)}` : "/"}
            className="px-4 py-2.5 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            ยกเลิก
          </Link>
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#195c72] hover:bg-[#134758] text-white text-sm font-semibold shadow-sm"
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
    </div>
  );
}
