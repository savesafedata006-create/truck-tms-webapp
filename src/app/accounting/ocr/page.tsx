"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ScanLine,
  ShieldCheck,
  AlertTriangle,
  XCircle,
  Upload,
  Save,
  Plus,
  Trash2,
  ArrowLeft,
} from "lucide-react";
import { useTMS } from "@/components/TMSProvider";
import {
  validateOcrBill,
  type OcrBillItem,
} from "@/lib/thaiBillValidator";
import { formatMoney, todayISO } from "@/lib/calculations";

export default function AccountingOcrValidatorPage() {
  const { state, ready, addJobDocument, showToast } = useTMS();

  const [selectedBookingId, setSelectedBookingId] = useState("");
  const [billTitle, setBillTitle] = useState("ใบกำกับภาษีค่าน้ำมัน / ค่าผ่านท่า");
  const [docNo, setDocNo] = useState("INV-2026-0088");
  const [vendorTaxId, setVendorTaxId] = useState("0107561000013");
  const [documentDate, setDocumentDate] = useState("02/12/2569");
  const [items, setItems] = useState<OcrBillItem[]>([
    { description: "น้ำมันดีเซล B7 (100 ลิตร)", quantity: 100, unit_price: 32.94, total_price: 3294 },
  ]);
  const [subtotal, setSubtotal] = useState("3078.50");
  const [vat, setVat] = useState("215.50");
  const [grandTotal, setGrandTotal] = useState("3294.00");
  const [rawTextBaht, setRawTextBaht] = useState("สามพันสองร้อยเก้าสิบสี่บาทถ้วน");
  const [expenseScope, setExpenseScope] = useState<
    "ต้นทุนบริษัท" | "เบิกคืนลูกค้า"
  >("ต้นทุนบริษัท");
  const [previewUrl, setPreviewUrl] = useState("");
  const [fileName, setFileName] = useState("");

  const validation = useMemo(
    () =>
      validateOcrBill({
        vendor_tax_id: vendorTaxId,
        document_date: documentDate,
        items,
        subtotal,
        vat,
        grand_total: grandTotal,
        raw_text_baht: rawTextBaht,
      }),
    [vendorTaxId, documentDate, items, subtotal, vat, grandTotal, rawTextBaht]
  );

  const handleImageUpload = (file?: File) => {
    if (!file) return;
    if (file.size > 900 * 1024) {
      showToast("ไฟล์รูปบิลต้องไม่เกิน 900 KB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setPreviewUrl(String(reader.result || ""));
      setFileName(file.name);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveToJob = () => {
    const targetId = selectedBookingId || state.jobs[0]?.id;
    if (!targetId) {
      showToast("ยังไม่มีบุ๊กกิ้งในระบบ");
      return;
    }
    if (validation.status === "RED_BLOCKED") {
      showToast("ระบบล็อกการบันทึก! กรุณาแก้จุดผิดพลาดสีแดงก่อนบันทึก");
      return;
    }
    addJobDocument(targetId, {
      category:
        expenseScope === "เบิกคืนลูกค้า"
          ? "ใบเสร็จค่าผ่านท่า / ยกตู้"
          : "บิลน้ำมัน / ทางด่วน",
      title: billTitle.trim() || "บิลผ่านการตรวจ OCR",
      docNo: docNo.trim() || undefined,
      docDate: validation.normalized_date || todayISO(),
      amount: Number(grandTotal) || 0,
      expenseScope,
      fileName: fileName || undefined,
      fileDataUrl: previewUrl || undefined,
      note: `ผ่านตรวจ OCR ไฟจราจร [${validation.status}] · Tax ID: ${vendorTaxId}`,
    });
  };

  if (!ready) {
    return (
      <div className="py-16 text-center text-slate-500 text-sm">
        กำลังโหลดระบบตรวจบิล OCR ภาษาไทย...
      </div>
    );
  }

  const inputCls =
    "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#195c72] focus:outline-none";

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <Link
            href="/accounting"
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900 mb-1"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            กลับหน้าบัญชี & คลังเอกสาร
          </Link>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <ScanLine className="h-6 w-6 text-[#195c72]" />
            ตรวจบิล OCR ภาษาไทยกันอ่านมั่ว (3-Layer Anti-Hallucination)
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            ตรวจคณิตศาสตร์ 3 ชั้น (หน่วยสตางค์) • แปลงตัวอักษรเงินบาทไทยเทียบตัวเลข • เช็ก Modulo-11 เลขผู้เสียภาษี 13 หลัก • ล็อกปุ่มบันทึกอัตโนมัติเมื่อยอดไม่ตรง
          </p>
        </div>
      </div>

      {/* Traffic Light Status Banner */}
      <div
        className={`rounded-2xl border-2 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          validation.status === "GREEN_AUTO_PASS"
            ? "bg-emerald-50 border-emerald-400 text-emerald-950"
            : validation.status === "YELLOW_NEEDS_REVIEW"
            ? "bg-amber-50 border-amber-400 text-amber-950"
            : "bg-rose-50 border-rose-500 text-rose-950"
        }`}
      >
        <div className="flex items-start gap-3">
          {validation.status === "GREEN_AUTO_PASS" ? (
            <ShieldCheck className="h-7 w-7 text-emerald-600 shrink-0" />
          ) : validation.status === "YELLOW_NEEDS_REVIEW" ? (
            <AlertTriangle className="h-7 w-7 text-amber-600 shrink-0" />
          ) : (
            <XCircle className="h-7 w-7 text-rose-600 shrink-0" />
          )}
          <div>
            <div className="text-base font-bold">
              {validation.status === "GREEN_AUTO_PASS"
                ? "🟢 ผ่านการตรวจสอบทุกชั้น (GREEN AUTO-PASS)"
                : validation.status === "YELLOW_NEEDS_REVIEW"
                ? "🟡 มีข้อควรตรวจสอบ (YELLOW — บันทึกได้แต่ควรเช็ก)"
                : "🔴 พบความผิดพลาด/ยอดไม่ตรง (RED BLOCKED — ล็อกปุ่มบันทึก!)"}
            </div>
            <div className="text-xs mt-0.5">
              วันที่มาตรฐาน ISO:{" "}
              <strong>{validation.normalized_date || "ยังไม่ระบุ"}</strong> ·
              ตัวอักษรบาทไทยที่แปลงได้:{" "}
              <strong>
                {validation.parsed_baht_text_thb !== null
                  ? `฿${formatMoney(validation.parsed_baht_text_thb)}`
                  : "—"}
              </strong>
            </div>
          </div>
        </div>

        <button
          type="button"
          disabled={validation.status === "RED_BLOCKED"}
          onClick={handleSaveToJob}
          className={`inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold shadow-sm shrink-0 ${
            validation.status === "RED_BLOCKED"
              ? "bg-slate-300 text-slate-500 cursor-not-allowed"
              : "bg-[#195c72] hover:bg-[#134758] text-white"
          }`}
        >
          <Save className="h-4 w-4" />
          {validation.status === "RED_BLOCKED"
            ? "ล็อกการบันทึก (แก้สีแดงก่อน)"
            : "บันทึกบิลเข้าแฟ้มบัญชี"}
        </button>
      </div>

      {/* Errors & Warnings Detail */}
      {(validation.red_errors.length > 0 ||
        validation.yellow_warnings.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {validation.red_errors.map((err, i) => (
            <div
              key={`r-${i}`}
              className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-900"
            >
              <strong>🔴 [{err.code}] ({err.field}):</strong> {err.detail}
            </div>
          ))}
          {validation.yellow_warnings.map((w, i) => (
            <div
              key={`y-${i}`}
              className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900"
            >
              <strong>🟡 [{w.code}] ({w.field}):</strong> {w.detail}
            </div>
          ))}
        </div>
      )}

      {/* Split-Screen Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Bill Image Preview */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">
              รูปภาพบิลต้นฉบับ (Split-Screen เทียบตาเปล่า)
            </h2>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer">
              <Upload className="h-3.5 w-3.5" />
              อัปโหลดรูปบิล
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleImageUpload(e.target.files?.[0])}
              />
            </label>
          </div>
          {previewUrl ? (
            <img
              src={previewUrl}
              alt="Bill preview"
              className="w-full max-h-[520px] object-contain rounded-xl border border-slate-200 bg-slate-50"
            />
          ) : (
            <div className="h-80 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 flex flex-col items-center justify-center text-center p-6 text-xs text-slate-400">
              <ScanLine className="h-8 w-8 mb-2 text-slate-300" />
              อัปโหลดรูปใบกำกับภาษี / บิลน้ำมัน / บิลค่าผ่านท่า เพื่อเทียบกับตัวเลขฝั่งขวาแบบ Split-Screen
            </div>
          )}
        </div>

        {/* Right: Structured OCR Fields */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                ผูกเข้าบุ๊กกิ้งงาน
              </label>
              <select
                className={inputCls}
                value={selectedBookingId || state.jobs[0]?.id || ""}
                onChange={(e) => setSelectedBookingId(e.target.value)}
              >
                {state.jobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.id} · {j.customer}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                ประเภทค่าใช้จ่าย
              </label>
              <select
                className={inputCls}
                value={expenseScope}
                onChange={(e) =>
                  setExpenseScope(
                    e.target.value as "ต้นทุนบริษัท" | "เบิกคืนลูกค้า"
                  )
                }
              >
                <option value="ต้นทุนบริษัท">ต้นทุนบริษัท (ค่าน้ำมัน/ซ่อม/ทางด่วน)</option>
                <option value="เบิกคืนลูกค้า">สำรองจ่ายเบิกคืนลูกค้า (ค่าผ่านท่า/ยกตู้)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                ชื่อรายการบิล
              </label>
              <input
                className={inputCls}
                value={billTitle}
                onChange={(e) => setBillTitle(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                เลขที่ใบกำกับภาษี / ใบเสร็จ
              </label>
              <input
                className={inputCls}
                value={docNo}
                onChange={(e) => setDocNo(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                เลขประจำตัวผู้เสียภาษีผู้ขาย 13 หลัก (เช็ก Modulo-11)
              </label>
              <input
                className={`${inputCls} font-mono`}
                value={vendorTaxId}
                onChange={(e) => setVendorTaxId(e.target.value)}
                placeholder="0107561000013"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                วันที่ในบิล (รองรับ พ.ศ. / เลขไทย เช่น 02/12/2569)
              </label>
              <input
                className={inputCls}
                value={documentDate}
                onChange={(e) => setDocumentDate(e.target.value)}
              />
            </div>
          </div>

          {/* Line Items */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">
                รายการสินค้า/บริการในบิล (เช็ก จำนวน × ราคา = รวม)
              </span>
              <button
                type="button"
                onClick={() =>
                  setItems((p) => [
                    ...p,
                    { description: "", quantity: 1, unit_price: 0, total_price: 0 },
                  ])
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700"
              >
                <Plus className="h-3.5 w-3.5" />
                เพิ่มแถว
              </button>
            </div>
            {items.map((it, idx) => (
              <div
                key={idx}
                className="grid grid-cols-12 gap-1.5 items-center"
              >
                <input
                  className="col-span-5 rounded border border-slate-300 px-2 py-1.5 text-xs"
                  placeholder="รายการ"
                  value={it.description}
                  onChange={(e) =>
                    setItems((p) =>
                      p.map((x, i) =>
                        i === idx ? { ...x, description: e.target.value } : x
                      )
                    )
                  }
                />
                <input
                  type="number"
                  className="col-span-2 rounded border border-slate-300 px-2 py-1.5 text-xs text-right"
                  placeholder="จำนวน"
                  value={it.quantity ?? ""}
                  onChange={(e) =>
                    setItems((p) =>
                      p.map((x, i) =>
                        i === idx
                          ? { ...x, quantity: Number(e.target.value) }
                          : x
                      )
                    )
                  }
                />
                <input
                  type="number"
                  step="0.01"
                  className="col-span-2 rounded border border-slate-300 px-2 py-1.5 text-xs text-right"
                  placeholder="ราคา/หน่วย"
                  value={it.unit_price ?? ""}
                  onChange={(e) =>
                    setItems((p) =>
                      p.map((x, i) =>
                        i === idx ? { ...x, unit_price: e.target.value } : x
                      )
                    )
                  }
                />
                <input
                  type="number"
                  step="0.01"
                  className="col-span-2 rounded border border-slate-300 px-2 py-1.5 text-xs text-right font-bold"
                  placeholder="รวม"
                  value={it.total_price ?? ""}
                  onChange={(e) =>
                    setItems((p) =>
                      p.map((x, i) =>
                        i === idx ? { ...x, total_price: e.target.value } : x
                      )
                    )
                  }
                />
                <button
                  type="button"
                  onClick={() =>
                    setItems((p) => p.filter((_, i) => i !== idx))
                  }
                  className="col-span-1 p-1 text-slate-400 hover:text-rose-600 flex justify-center"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* Totals & Baht-Text Cross-Check */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                ยอดก่อน VAT (Subtotal)
              </label>
              <input
                type="number"
                step="0.01"
                className={inputCls}
                value={subtotal}
                onChange={(e) => setSubtotal(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                ภาษีมูลค่าเพิ่ม (VAT 7%)
              </label>
              <input
                type="number"
                step="0.01"
                className={inputCls}
                value={vat}
                onChange={(e) => setVat(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                ยอดรวมสุทธิ (Grand Total)
              </label>
              <input
                type="number"
                step="0.01"
                className={`${inputCls} font-bold text-[#195c72]`}
                value={grandTotal}
                onChange={(e) => setGrandTotal(e.target.value)}
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                ตัวอักษรเงินบาทไทยท้ายบิล (Baht-Text Cross-Check — ถ้าไม่ตรงกับยอดสุทธิ ล็อกสีแดงทันที!)
              </label>
              <input
                className={inputCls}
                value={rawTextBaht}
                onChange={(e) => setRawTextBaht(e.target.value)}
                placeholder="เช่น สามพันสองร้อยเก้าสิบสี่บาทถ้วน"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
