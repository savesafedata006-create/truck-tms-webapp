"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  FolderOpen,
  FileCheck2,
  Receipt,
  StickyNote,
  Plus,
  Trash2,
  Download,
  Upload,
  Search,
  CheckCircle2,
  Circle,
  Wallet,
  Calculator,
  ExternalLink,
  Printer,
  X,
  SlidersHorizontal,
  Layers,
  FileSpreadsheet,
  Landmark,
} from "lucide-react";
import { useTMS } from "@/components/TMSProvider";
import {
  AccountingModuleSettingsModal,
  ConsolidatedBillingPanel,
  ThaiTaxCenterPanel,
  AssetsAndBankPanel,
} from "@/components/AccountingProModules";
import {
  JOB_BILLING_STATUSES,
  JOB_DOC_CATEGORIES,
  WHT_STATUSES,
  type JobBillingStatus,
  type JobDocCategory,
  type JobNoteEntry,
  type Wht50TawiStatus,
} from "@/types/tms";
import {
  calcPendingReimbursable,
  calculateTripCost,
  formatMoney,
  formatRoute,
  formatThaiDate,
  numberToThaiBahtText,
  todayISO,
} from "@/lib/calculations";

const dateTimeFmt = new Intl.DateTimeFormat("th-TH", {
  timeZone: "Asia/Bangkok",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const REQUIRED_CHECKLIST: JobDocCategory[] = [
  "Booking / D/O",
  "EIR (รับ-คืนตู้)",
  "POD (ใบเซ็นรับสินค้า)",
  "ใบเสร็จค่าผ่านท่า / ยกตู้",
  "ใบวางบิล / ใบเสร็จ (BN/RC)",
  "หนังสือรับรอง 50 ทวิ (1%)",
];

export default function AccountingVaultPage() {
  const {
    state,
    ready,
    updateBookingAccounting,
    addJobDocument,
    deleteJobDocument,
    addJobNote,
    deleteJobNote,
    toggleLockedPeriod,
    showToast,
    moduleVisibility,
  } = useTMS();

  const [accTab, setAccTab] = useState<
    "VAULT" | "CONSOLIDATED" | "TAX" | "ASSETS"
  >("VAULT");
  const [showModuleSettings, setShowModuleSettings] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [payForm, setPayForm] = useState({
    paidDate: todayISO(),
    paidBank: "ธ.กสิกรไทย (KBANK)",
    paidAmount: "",
    paidWhtAmount: "",
    refNo: "",
    fileName: "",
    fileDataUrl: "",
    isPartial: false,
  });

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | JobBillingStatus>("ALL");
  const [selectedBookingId, setSelectedBookingId] = useState<string>("");
  const [showBillingPreview, setShowBillingPreview] = useState(false);
  const [printDocType, setPrintDocType] = useState<
    "IV" | "ADV" | "BN" | "RC" | "WHT"
  >("IV");

  // Add Document Form + 5-Item Port Advance Quick Entry (Advance Payment)
  const [showDocForm, setShowDocForm] = useState(false);
  const [showPortAdvForm, setShowPortAdvForm] = useState(false);
  const [portAdv, setPortAdv] = useState({
    gateCharge: "299.60",
    liftOnOff: "1070.00",
    heavyLift: "802.50",
    portPass: "130.00",
    other: "0",
    docDate: todayISO(),
  });
  const [docForm, setDocForm] = useState({
    category: "ใบเสร็จค่าผ่านท่า / ยกตู้" as JobDocCategory,
    title: "",
    docNo: "",
    docDate: "",
    amount: "",
    expenseScope: "เบิกคืนลูกค้า" as "ต้นทุนบริษัท" | "เบิกคืนลูกค้า" | "เอกสารทั่วไป",
    tripId: "",
    fileName: "",
    fileDataUrl: "",
    note: "",
  });

  // Add Note Form
  const [noteAuthor, setNoteAuthor] = useState("ฝ่ายบัญชี");
  const [noteTag, setNoteTag] = useState<JobNoteEntry["tag"]>("บัญชี/วางบิล");
  const [noteContent, setNoteContent] = useState("");

  const filteredJobs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.jobs.filter((j) => {
      const st = j.billingStatus || "ยังไม่วางบิล";
      if (statusFilter !== "ALL" && st !== statusFilter) return false;
      if (!q) return true;
      const hay = [j.id, j.customer, j.refDocNo, j.billingNoteNo]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [state.jobs, query, statusFilter]);

  const activeBooking = useMemo(() => {
    if (selectedBookingId) {
      const found = state.jobs.find((j) => j.id === selectedBookingId);
      if (found) return found;
    }
    return filteredJobs[0] || state.jobs[0];
  }, [selectedBookingId, state.jobs, filteredJobs]);

  // Global KPIs
  const kpis = useMemo(() => {
    let pendingBillingJobs = 0;
    let totalFreight = 0;
    let totalReimburse = 0;
    let totalDocs = 0;

    for (const j of state.jobs) {
      const st = j.billingStatus || "ยังไม่วางบิล";
      if (st === "ยังไม่วางบิล" || st === "รอเอกสารครบ") pendingBillingJobs++;
      totalDocs += (j.documents || []).length;
      if (j.containers.length > 0) {
        for (const c of j.containers) {
          totalFreight += calculateTripCost(c.cost, j.freightRate, {
            isSubcontract: c.isSubcontract,
            subcontractCost: c.subcontractCost,
          }).revenue;
          totalReimburse += calcPendingReimbursable(c.expenses || []);
          if (c.podImage) totalDocs++;
        }
      } else {
        totalFreight += Number(j.freightRate || 0) * Number(j.quantity || 1);
      }
    }
    return {
      pendingBillingJobs,
      totalFreight,
      totalWht1: totalFreight * 0.01,
      totalReimburse,
      totalDocs,
    };
  }, [state.jobs]);

  // Selected Booking Financial Summary (3 Thai Tax Sections + Driver Petty Cash Clearing)
  const bookingSummary = useMemo(() => {
    if (!activeBooking) return null;
    let freight = 0;
    let serviceFee = 0;
    let totalCost = 0;
    let tripReimburse = 0;
    let totalDriverAdvance = 0;
    let totalDriverSpent = 0;

    if (activeBooking.containers.length > 0) {
      for (const c of activeBooking.containers) {
        const calc = calculateTripCost(c.cost, activeBooking.freightRate, {
          isSubcontract: c.isSubcontract,
          subcontractCost: c.subcontractCost,
        });
        const wFee = Number(c.cost?.waitingFee || 0);
        const wHasVat = c.cost?.waitingFeeHasVat ?? true;
        if (wFee > 0 && wHasVat) {
          freight += calc.freightRevenue;
          serviceFee += wFee;
        } else {
          freight += calc.revenue;
        }
        totalCost += calc.totalCost;
        totalDriverAdvance += Number(c.driverAdvance || 0);
        tripReimburse += (c.expenses || []).reduce(
          (sum, e) => sum + Number(e.billed || 0),
          0
        );
        totalDriverSpent += (c.expenses || []).reduce(
          (sum, e) => sum + Number(e.paid || 0),
          0
        );
      }
    } else {
      freight =
        Number(activeBooking.freightRate || 0) *
        Number(activeBooking.quantity || 1);
    }

    const docReimburse = (activeBooking.documents || [])
      .filter((d) => d.expenseScope === "เบิกคืนลูกค้า")
      .reduce((sum, d) => sum + Number(d.amount || 0), 0);

    const noWht = activeBooking.wht50TawiStatus === "ไม่หัก";
    const wht1 = noWht ? 0 : freight * 0.01;
    const serviceVat7 = serviceFee * 0.07;
    const serviceWht3 = noWht ? 0 : serviceFee * 0.03;
    const totalReimburse = Math.max(tripReimburse, docReimburse);
    const netReceivable =
      freight - wht1 + serviceFee + serviceVat7 - serviceWht3 + totalReimburse;
    const grossProfit = freight + serviceFee - totalCost;
    const driverAdvanceDiff = totalDriverAdvance - totalDriverSpent;

    return {
      freight,
      wht1,
      serviceFee,
      serviceVat7,
      serviceWht3,
      totalReimburse,
      netReceivable,
      totalCost,
      grossProfit,
      totalDriverAdvance,
      totalDriverSpent,
      driverAdvanceDiff,
    };
  }, [activeBooking]);

  const handleFileChange = (file?: File) => {
    if (!file) return;
    if (file.size > 900 * 1024) {
      showToast("ไฟล์แนบต้องขนาดไม่เกิน 900 KB (สำหรับโหมด Local)");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setDocForm((p) => ({
        ...p,
        fileName: file.name,
        fileDataUrl: String(reader.result || ""),
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleAddDoc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBooking || !docForm.title.trim()) return;
    addJobDocument(activeBooking.id, {
      category: docForm.category,
      title: docForm.title.trim(),
      docNo: docForm.docNo.trim() || undefined,
      docDate: docForm.docDate || todayISO(),
      amount: docForm.amount ? Number(docForm.amount) : undefined,
      expenseScope: docForm.expenseScope,
      tripId: docForm.tripId || undefined,
      fileName: docForm.fileName || undefined,
      fileDataUrl: docForm.fileDataUrl || undefined,
      note: docForm.note.trim() || undefined,
    });
    setDocForm({
      category: "ใบเสร็จค่าผ่านท่า / ยกตู้",
      title: "",
      docNo: "",
      docDate: "",
      amount: "",
      expenseScope: "เบิกคืนลูกค้า",
      tripId: "",
      fileName: "",
      fileDataUrl: "",
      note: "",
    });
    setShowDocForm(false);
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBooking || !noteContent.trim()) return;
    addJobNote(activeBooking.id, {
      author: noteAuthor.trim() || "ฝ่ายบัญชี",
      tag: noteTag,
      content: noteContent.trim(),
    });
    setNoteContent("");
  };

  if (!ready) {
    return (
      <div className="py-16 text-center text-slate-500 text-sm">
        กำลังโหลดระบบบัญชีและคลังเอกสารงาน...
      </div>
    );
  }

  const inputCls =
    "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#195c72] focus:outline-none focus:ring-2 focus:ring-cyan-500/20";

  return (
    <div className="space-y-5">
      <div className={showBillingPreview ? "no-print space-y-5" : "space-y-5"}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            บัญชี & คลังเอกสารประจำจ๊อบงาน
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            เช็กลิสต์เอกสารครบ/ขาด, วางบิลรวมหลายเที่ยว (Line-Item VAT/WHT), 50 ทวิ (1%), ศูนย์ภาษีไทย และระบบเปิด/ปิดเมนูตามขนาดธุรกิจ
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowModuleSettings(true)}
          className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-bold shadow-sm"
        >
          <SlidersHorizontal className="h-4 w-4 text-[#195c72]" />
          ตั้งค่าเปิด/ปิดเมนูบัญชี
        </button>
      </div>

      {/* Dynamic Accounting Sub-Tabs (Driven by Module Visibility Toggle!) */}
      <div className="flex items-center gap-2 flex-wrap border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setAccTab("VAULT")}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
            accTab === "VAULT"
              ? "bg-[#195c72] text-white shadow-sm"
              : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
          }`}
        >
          <FolderOpen className="h-4 w-4" />
          คลังเอกสาร & บิลรายจ๊อบ
        </button>
        {moduleVisibility.consolidatedBilling && (
          <button
            type="button"
            onClick={() => setAccTab("CONSOLIDATED")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
              accTab === "CONSOLIDATED"
                ? "bg-[#195c72] text-white shadow-sm"
                : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            <Layers className="h-4 w-4" />
            ใบวางบิลรวมหลายเที่ยว + VAT/WHT + CN/DN
          </button>
        )}
        {moduleVisibility.thaiTaxCenter && (
          <button
            type="button"
            onClick={() => setAccTab("TAX")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
              accTab === "TAX"
                ? "bg-[#195c72] text-white shadow-sm"
                : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            <FileSpreadsheet className="h-4 w-4" />
            ศูนย์ภาษีไทย (ภ.พ.30 / RD Prep)
          </button>
        )}
        {moduleVisibility.assetsAndBank && (
          <button
            type="button"
            onClick={() => setAccTab("ASSETS")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
              accTab === "ASSETS"
                ? "bg-[#195c72] text-white shadow-sm"
                : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            <Landmark className="h-4 w-4" />
            สินทรัพย์/ค่าเสื่อม & กระทบยอดธนาคาร
          </button>
        )}
      </div>

      {accTab === "CONSOLIDATED" && moduleVisibility.consolidatedBilling && (
        <ConsolidatedBillingPanel />
      )}
      {accTab === "TAX" && moduleVisibility.thaiTaxCenter && (
        <ThaiTaxCenterPanel />
      )}
      {accTab === "ASSETS" && moduleVisibility.assetsAndBank && (
        <AssetsAndBankPanel />
      )}

      {accTab === "VAULT" && (
        <>
      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>จ๊อบรอเอกสาร / รอวางบิล</span>
            <FolderOpen className="h-4 w-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-amber-700 mt-1">
            {kpis.pendingBillingJobs}{" "}
            <span className="text-xs font-normal text-slate-500">จ๊อบ</span>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>ค่าขนส่งรวม (WHT 1%)</span>
            <Calculator className="h-4 w-4 text-cyan-700" />
          </div>
          <div className="text-lg md:text-xl font-bold text-slate-900 mt-1">
            ฿{formatMoney(kpis.totalFreight)}
          </div>
          <div className="text-[11px] text-slate-500">
            50 ทวิ (1%): ฿{formatMoney(kpis.totalWht1)}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>สำรองจ่ายรอเบิกคืน</span>
            <Wallet className="h-4 w-4 text-rose-600" />
          </div>
          <div className="text-lg md:text-xl font-bold text-rose-700 mt-1">
            ฿{formatMoney(kpis.totalReimburse)}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>เอกสาร & บิลในคลัง</span>
            <FileCheck2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">
            {kpis.totalDocs}{" "}
            <span className="text-xs font-normal text-slate-500">ฉบับ</span>
          </div>
        </div>
      </div>

      {/* Master-Detail Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT: Job Selector List (Sticky on Desktop) */}
        <div className="lg:col-span-4 space-y-3 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto lg:pr-1">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ค้นหาบุ๊กกิ้ง, ลูกค้า, เลข BN..."
              className="w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs text-slate-900"
            />
          </div>

          <div className="flex items-center gap-1 flex-wrap">
            {(["ALL", ...JOB_BILLING_STATUSES] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                  statusFilter === st
                    ? "bg-[#195c72] text-white border-[#195c72]"
                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                }`}
              >
                {st === "ALL" ? "ทั้งหมด" : st}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            {filteredJobs.map((j) => {
              const selected = activeBooking?.id === j.id;
              const st = j.billingStatus || "ยังไม่วางบิล";
              const docCount = (j.documents || []).length;
              const noteCount = (j.accountingNotes || []).length;

              return (
                <button
                  key={j.id}
                  type="button"
                  onClick={() => {
                    setSelectedBookingId(j.id);
                    setShowDocForm(false);
                  }}
                  className={`w-full text-left rounded-xl border p-3.5 transition-all ${
                    selected
                      ? "bg-cyan-50/70 border-[#195c72] ring-1 ring-[#195c72]"
                      : "bg-white border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-slate-800">
                      {j.id}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        st === "รับเงินแล้ว"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : st === "วางบิลแล้ว"
                          ? "bg-sky-50 text-sky-700 border-sky-200"
                          : st === "รอเอกสารครบ"
                          ? "bg-amber-50 text-amber-800 border-amber-200"
                          : "bg-slate-100 text-slate-600 border-slate-200"
                      }`}
                    >
                      {st}
                    </span>
                  </div>
                  <div className="font-semibold text-sm text-slate-900 mt-1 truncate">
                    {j.customer}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                    {formatRoute(j) || "—"}
                  </div>
                  <div className="flex items-center gap-3 mt-2 text-[11px] text-slate-500">
                    <span>📄 {docCount} เอกสาร</span>
                    <span>📝 {noteCount} โน้ต</span>
                    <span>📦 {j.containers.length}/{j.quantity} ตู้</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* RIGHT: Selected Job Accounting & Document Vault */}
        {activeBooking && bookingSummary ? (
          <div className="lg:col-span-8 space-y-4">
            {/* 1. Job Header & Billing Control */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-xl font-bold text-slate-900">
                      แฟ้มบัญชีจ๊อบ {activeBooking.id}
                    </h2>
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      {activeBooking.jobType || "Export"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {activeBooking.customer} · {formatRoute(activeBooking)}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      setPrintDocType("IV");
                      setShowBillingPreview(true);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#195c72] hover:bg-[#134758] text-white text-xs font-semibold"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    ใบแจ้งหนี้ (IV)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPrintDocType("ADV");
                      setShowBillingPreview(true);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-semibold"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    สำรองจ่าย (ADV)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPrintDocType("BN");
                      setShowBillingPreview(true);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    ใบวางบิล (BN)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPrintDocType("RC");
                      setShowBillingPreview(true);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    ใบเสร็จ (RC)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPrintDocType("WHT");
                      setShowBillingPreview(true);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    50 ทวิ (1%)
                  </button>
                  <Link
                    href="/accounting/ocr"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-cyan-300 bg-cyan-50 text-cyan-800 hover:bg-cyan-100 text-xs font-semibold"
                  >
                    ตรวจบิล OCR
                  </Link>
                  <Link
                    href={`/bookings/${encodeURIComponent(activeBooking.id)}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#195c72] hover:underline ml-1"
                  >
                    เปิดบุ๊กกิ้ง <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>

              {/* Period Lock Bar */}
              {(() => {
                const periodYm = (
                  activeBooking.plannedPickup || todayISO()
                ).slice(0, 7);
                const isLocked = (state.lockedPeriods || []).includes(periodYm);
                return (
                  <div
                    className={`rounded-xl border px-3.5 py-2 flex items-center justify-between gap-2 text-xs ${
                      isLocked
                        ? "bg-rose-50 border-rose-200 text-rose-800"
                        : "bg-slate-50 border-slate-200 text-slate-600"
                    }`}
                  >
                    <span>
                      {isLocked
                        ? `🔒 งวดบัญชี ${periodYm} ถูกล็อกปิดงบแล้ว (ห้ามแก้ไขสถานะวางบิลย้อนหลัง)`
                        : `งวดบัญชีของจ๊อบนี้: ${periodYm} (เปิดให้แก้ไขได้)`}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleLockedPeriod(periodYm)}
                      className={`px-2.5 py-1 rounded-lg font-bold text-[11px] shrink-0 ${
                        isLocked
                          ? "bg-white border border-rose-300 text-rose-700 hover:bg-rose-100"
                          : "bg-slate-800 text-white hover:bg-slate-700"
                      }`}
                    >
                      {isLocked ? "🔓 ปลดล็อกงวด" : "🔒 ล็อกงวดบัญชี"}
                    </button>
                  </div>
                );
              })()}

              {/* Billing Status + BN No + 50 Tawi + Due Date & Record Payment Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-100">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    สถานะวางบิล / รับเงิน
                  </label>
                  <select
                    disabled={(state.lockedPeriods || []).includes(
                      (activeBooking.plannedPickup || todayISO()).slice(0, 7)
                    )}
                    className={`${inputCls} disabled:opacity-50 disabled:cursor-not-allowed`}
                    value={activeBooking.billingStatus || "ยังไม่วางบิล"}
                    onChange={(e) =>
                      updateBookingAccounting(activeBooking.id, {
                        billingStatus: e.target.value as JobBillingStatus,
                      })
                    }
                  >
                    {JOB_BILLING_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    เลขที่ใบวางบิล (BN / Invoice)
                  </label>
                  <input
                    className={inputCls}
                    defaultValue={activeBooking.billingNoteNo || ""}
                    key={`bn-${activeBooking.id}`}
                    placeholder="เช่น BN-202612-001"
                    onBlur={(e) => {
                      if (e.target.value !== (activeBooking.billingNoteNo || "")) {
                        updateBookingAccounting(activeBooking.id, {
                          billingNoteNo: e.target.value.trim(),
                        });
                      }
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    วันครบกำหนดชำระ (Due Date)
                  </label>
                  <input
                    type="date"
                    className={inputCls}
                    value={activeBooking.invoiceDueDate || ""}
                    onChange={(e) =>
                      updateBookingAccounting(activeBooking.id, {
                        invoiceDueDate: e.target.value,
                      })
                    }
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    สถานะใบ 50 ทวิ (หัก ณ ที่จ่าย 1%)
                  </label>
                  <select
                    className={inputCls}
                    value={activeBooking.wht50TawiStatus || "ยังไม่ได้รับ"}
                    onChange={(e) =>
                      updateBookingAccounting(activeBooking.id, {
                        wht50TawiStatus: e.target.value as Wht50TawiStatus,
                      })
                    }
                  >
                    {WHT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Overdue Alert & 1-Click Record Payment / Attach Receipt Bar */}
              {(() => {
                const isPaid = activeBooking.billingStatus === "รับเงินแล้ว";
                const due = activeBooking.invoiceDueDate;
                const overdueDays =
                  !isPaid && due
                    ? Math.floor(
                        (new Date(todayISO()).getTime() - new Date(due).getTime()) /
                          (1000 * 60 * 60 * 24)
                      )
                    : 0;
                const paidAmt = Number(activeBooking.paidAmount || 0);
                const netReceivable = bookingSummary ? bookingSummary.netReceivable : 0;
                const remaining = Math.max(0, netReceivable - paidAmt);
                return (
                  <div
                    className={`rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs ${
                      isPaid
                        ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                        : overdueDays > 0
                        ? "bg-rose-50 border-rose-300 text-rose-900"
                        : "bg-cyan-50/70 border-cyan-200 text-slate-800"
                    }`}
                  >
                    <div className="space-y-0.5">
                      {isPaid ? (
                        <div className="font-bold text-emerald-800">
                          ✅ รับชำระเงินครบแล้ว — ฿{formatMoney(paidAmt || netReceivable)}
                          {activeBooking.paidDate ? ` (วันที่ ${formatThaiDate(activeBooking.paidDate)})` : ""}
                          {activeBooking.paidBank ? ` • ${activeBooking.paidBank}` : ""}
                        </div>
                      ) : overdueDays > 0 ? (
                        <div className="font-bold text-rose-700">
                          🚨 เกินกำหนดชำระแล้ว {overdueDays} วัน! (ครบกำหนด {formatThaiDate(due!)}) • คงค้าง ฿{formatMoney(remaining)}
                        </div>
                      ) : (
                        <div className="font-semibold text-slate-700">
                          {due
                            ? `📅 ครบกำหนดชำระ: ${formatThaiDate(due)} • ยอดสุทธิรอรับ ฿${formatMoney(remaining)}`
                            : `💰 ยอดสุทธิรอรับชำระ: ฿${formatMoney(remaining)}`}
                          {paidAmt > 0 && (
                            <span className="ml-2 text-emerald-700 font-bold">
                              (รับบางส่วนแล้ว ฿{formatMoney(paidAmt)})
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setPayForm({
                          paidDate: todayISO(),
                          paidBank: activeBooking.paidBank || "ธ.กสิกรไทย (KBANK)",
                          paidAmount: String(remaining > 0 ? remaining : netReceivable),
                          paidWhtAmount: String(bookingSummary?.wht1 || 0),
                          refNo: activeBooking.billingNoteNo || "",
                          fileName: "",
                          fileDataUrl: "",
                          isPartial: false,
                        });
                        setShowPaymentModal(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm"
                    >
                      <Wallet className="h-3.5 w-3.5" />
                      บันทึกการรับเงิน &amp; แนบสลิป/ใบเสร็จ
                    </button>
                  </div>
                );
              })()}

              {/* Financial Breakdown (Thai Transport Tax Rules) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs">
                <div>
                  <div className="text-slate-500">ค่าขนส่ง (ยกเว้น VAT)</div>
                  <div className="font-bold text-slate-900 text-sm mt-0.5">
                    ฿{formatMoney(bookingSummary.freight)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">หัก ณ ที่จ่าย 1% (50 ทวิ)</div>
                  <div className="font-bold text-rose-700 text-sm mt-0.5">
                    −฿{formatMoney(bookingSummary.wht1)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">สำรองจ่ายเบิกคืน (ไม่หัก)</div>
                  <div className="font-bold text-amber-700 text-sm mt-0.5">
                    +฿{formatMoney(bookingSummary.totalReimburse)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">ยอดรับโอนสุทธิ</div>
                  <div className="font-bold text-emerald-700 text-sm mt-0.5">
                    ฿{formatMoney(bookingSummary.netReceivable)}
                  </div>
                </div>
              </div>

              {(bookingSummary.serviceFee > 0 ||
                bookingSummary.totalDriverAdvance > 0) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {bookingSummary.serviceFee > 0 && (
                    <div className="rounded-xl bg-indigo-50/70 border border-indigo-200 p-3">
                      <div className="font-bold text-indigo-900">
                        หมวดบริการเสริม / ค่ารอคอย (VAT 7% • หัก 3%)
                      </div>
                      <div className="text-indigo-800 mt-1">
                        ฐานบริการ ฿{formatMoney(bookingSummary.serviceFee)} · +VAT
                        7% ฿{formatMoney(bookingSummary.serviceVat7)} · −หัก 3% ฿
                        {formatMoney(bookingSummary.serviceWht3)}
                      </div>
                    </div>
                  )}
                  {bookingSummary.totalDriverAdvance > 0 && (
                    <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3">
                      <div className="font-bold text-amber-900">
                        เคลียร์เงินทดรอง พขร. (Petty Cash)
                      </div>
                      <div className="text-amber-800 mt-1">
                        โอนไป ฿{formatMoney(bookingSummary.totalDriverAdvance)} ·
                        บิลจริง ฿{formatMoney(bookingSummary.totalDriverSpent)} →{" "}
                        <strong>
                          {bookingSummary.driverAdvanceDiff > 0
                            ? `พขร. คืนเงินทอน ฿${formatMoney(bookingSummary.driverAdvanceDiff)}`
                            : bookingSummary.driverAdvanceDiff < 0
                            ? `โอนคืน พขร. เพิ่ม ฿${formatMoney(Math.abs(bookingSummary.driverAdvanceDiff))}`
                            : "เคลียร์ลงตัว ฿0.00"}
                        </strong>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 2. Document Completeness Checklist */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <FileCheck2 className="h-4 w-4 text-[#195c72]" />
                เช็กลิสต์เอกสารสำคัญประจำจ๊อบ
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {REQUIRED_CHECKLIST.map((cat) => {
                  const hasDoc =
                    (activeBooking.documents || []).some(
                      (d) => d.category === cat
                    ) ||
                    (cat === "POD (ใบเซ็นรับสินค้า)" &&
                      activeBooking.containers.some((c) => Boolean(c.podImage))) ||
                    (cat === "ใบเสร็จค่าผ่านท่า / ยกตู้" &&
                      activeBooking.containers.some(
                        (c) => (c.expenses || []).length > 0
                      ));

                  return (
                    <div
                      key={cat}
                      className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium ${
                        hasDoc
                          ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                          : "bg-slate-50 border-slate-200 text-slate-500"
                      }`}
                    >
                      {hasDoc ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                      ) : (
                        <Circle className="h-4 w-4 text-slate-300 shrink-0" />
                      )}
                      <span className="truncate">{cat}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 3. Documents & Bills Vault */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Receipt className="h-4 w-4 text-[#195c72]" />
                  คลังบิล & เอกสารแนบทั้งหมด ({(activeBooking.documents || []).length})
                </h3>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setShowPortAdvForm((p) => !p)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    ชุดสำรองจ่ายหน้าท่า 5 รายการ (ADV)
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowDocForm((p) => !p)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#195c72] hover:bg-[#134758] text-white text-xs font-semibold"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    เพิ่มเอกสาร / แนบบิล
                  </button>
                </div>
              </div>

              {showPortAdvForm && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!activeBooking) return;
                    const items: Array<[string, number]> = [
                      ["ค่า Gate Charge", Number(portAdv.gateCharge) || 0],
                      ["ค่า Lift on-off", Number(portAdv.liftOnOff) || 0],
                      ["ค่ายกตู้หนัก (ค่าช.ตู้หนัก)", Number(portAdv.heavyLift) || 0],
                      ["ค่าผ่านท่า", Number(portAdv.portPass) || 0],
                      ["ค่าใช้จ่ายหน้าท่าอื่นๆ (Other)", Number(portAdv.other) || 0],
                    ];
                    let count = 0;
                    for (const [title, amount] of items) {
                      if (amount > 0) {
                        addJobDocument(activeBooking.id, {
                          category: "ใบเสร็จค่าผ่านท่า / ยกตู้",
                          title,
                          docDate: portAdv.docDate || todayISO(),
                          amount,
                          expenseScope: "เบิกคืนลูกค้า",
                        });
                        count++;
                      }
                    }
                    setShowPortAdvForm(false);
                    if (count > 0) {
                      showToast(`เพิ่มรายการสำรองจ่ายหน้าท่า ${count} รายการ (เบิกคืนลูกค้า) เรียบร้อย!`);
                    }
                  }}
                  className="rounded-xl border border-amber-300 bg-amber-50/50 p-4 space-y-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <div className="font-bold text-amber-950">
                      🚢 กรอกชุดสำรองจ่ายทางเรือ / หน้าท่า 5 รายการ (Advance Payment — ไม่หัก 1%)
                    </div>
                    <span className="font-extrabold text-amber-900">
                      รวม ฿
                      {formatMoney(
                        (Number(portAdv.gateCharge) || 0) +
                          (Number(portAdv.liftOnOff) || 0) +
                          (Number(portAdv.heavyLift) || 0) +
                          (Number(portAdv.portPass) || 0) +
                          (Number(portAdv.other) || 0)
                      )}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">ค่า Gate Charge</label>
                      <input type="number" step="0.01" min={0} className={inputCls} value={portAdv.gateCharge} onChange={(e) => setPortAdv((p) => ({ ...p, gateCharge: e.target.value }))} />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">ค่า Lift on-off</label>
                      <input type="number" step="0.01" min={0} className={inputCls} value={portAdv.liftOnOff} onChange={(e) => setPortAdv((p) => ({ ...p, liftOnOff: e.target.value }))} />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">ค่ายกตู้หนัก</label>
                      <input type="number" step="0.01" min={0} className={inputCls} value={portAdv.heavyLift} onChange={(e) => setPortAdv((p) => ({ ...p, heavyLift: e.target.value }))} />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">ค่าผ่านท่า</label>
                      <input type="number" step="0.01" min={0} className={inputCls} value={portAdv.portPass} onChange={(e) => setPortAdv((p) => ({ ...p, portPass: e.target.value }))} />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Other (อื่นๆ)</label>
                      <input type="number" step="0.01" min={0} className={inputCls} value={portAdv.other} onChange={(e) => setPortAdv((p) => ({ ...p, other: e.target.value }))} />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setShowPortAdvForm(false)} className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold text-slate-700">
                      ยกเลิก
                    </button>
                    <button type="submit" className="px-4 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold">
                      บันทึกชุดสำรองจ่าย (เบิกคืนลูกค้า)
                    </button>
                  </div>
                </form>
              )}

              {showDocForm && (
                <form
                  onSubmit={handleAddDoc}
                  className="rounded-xl border border-cyan-200 bg-cyan-50/30 p-4 space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        หมวดเอกสาร *
                      </label>
                      <select
                        className={inputCls}
                        value={docForm.category}
                        onChange={(e) =>
                          setDocForm((p) => ({
                            ...p,
                            category: e.target.value as JobDocCategory,
                          }))
                        }
                      >
                        {JOB_DOC_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        ชื่อเอกสาร / รายการบิล *
                      </label>
                      <input
                        required
                        className={inputCls}
                        value={docForm.title}
                        onChange={(e) =>
                          setDocForm((p) => ({ ...p, title: e.target.value }))
                        }
                        placeholder="เช่น ใบเสร็จค่าผ่านท่า, บิลน้ำมัน PTT"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        เลขที่เอกสาร / เลขที่ใบเสร็จ
                      </label>
                      <input
                        className={inputCls}
                        value={docForm.docNo}
                        onChange={(e) =>
                          setDocForm((p) => ({ ...p, docNo: e.target.value }))
                        }
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        วันที่เอกสาร
                      </label>
                      <input
                        type="date"
                        className={inputCls}
                        value={docForm.docDate}
                        onChange={(e) =>
                          setDocForm((p) => ({ ...p, docDate: e.target.value }))
                        }
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        ยอดเงินในบิล (บาท — ถ้ามี)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min={0}
                        className={inputCls}
                        value={docForm.amount}
                        onChange={(e) =>
                          setDocForm((p) => ({ ...p, amount: e.target.value }))
                        }
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        ประเภททางบัญชี
                      </label>
                      <select
                        className={inputCls}
                        value={docForm.expenseScope}
                        onChange={(e) =>
                          setDocForm((p) => ({
                            ...p,
                            expenseScope: e.target.value as
                              | "ต้นทุนบริษัท"
                              | "เบิกคืนลูกค้า"
                              | "เอกสารทั่วไป",
                          }))
                        }
                      >
                        <option value="เบิกคืนลูกค้า">เบิกคืนลูกค้า (เงินสำรองจ่าย)</option>
                        <option value="ต้นทุนบริษัท">ต้นทุนบริษัท (น้ำมัน/ทางด่วน/ซ่อม)</option>
                        <option value="เอกสารทั่วไป">เอกสารทั่วไป (Booking/EIR/POD/50 ทวิ)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        ผูกกับตู้คอนเทนเนอร์
                      </label>
                      <select
                        className={inputCls}
                        value={docForm.tripId}
                        onChange={(e) =>
                          setDocForm((p) => ({ ...p, tripId: e.target.value }))
                        }
                      >
                        <option value="">-- ทั้งบุ๊กกิ้ง --</option>
                        {activeBooking.containers.map((c, idx) => (
                          <option key={c.id} value={c.id}>
                            {c.number || `ตู้ที่ ${idx + 1}`}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        แนบไฟล์รูป / PDF (ไม่เกิน 900 KB)
                      </label>
                      <label className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-600 cursor-pointer hover:bg-slate-50">
                        <Upload className="h-3.5 w-3.5 text-cyan-700" />
                        <span className="truncate">
                          {docForm.fileName || "เลือกไฟล์รูปภาพหรือ PDF..."}
                        </span>
                        <input
                          type="file"
                          accept="image/*,.pdf"
                          className="hidden"
                          onChange={(e) => handleFileChange(e.target.files?.[0])}
                        />
                      </label>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        หมายเหตุเอกสาร
                      </label>
                      <input
                        className={inputCls}
                        value={docForm.note}
                        onChange={(e) =>
                          setDocForm((p) => ({ ...p, note: e.target.value }))
                        }
                        placeholder="เช่น บิลตัวจริงอยู่กับ พขร. รอส่งวันศุกร์"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowDocForm(false)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700"
                    >
                      ยกเลิก
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 rounded-lg bg-[#195c72] text-white text-xs font-semibold"
                    >
                      บันทึกเอกสาร
                    </button>
                  </div>
                </form>
              )}

              {/* Vault Documents List */}
              {(activeBooking.documents || []).length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-4">
                  ยังไม่มีเอกสารแนบในคลังของจ๊อบนี้
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {(activeBooking.documents || []).map((doc) => {
                    const linkedTrip = activeBooking.containers.find(
                      (c) => c.id === doc.tripId
                    );
                    return (
                      <div
                        key={doc.id}
                        className="py-3 flex items-start justify-between gap-3 flex-wrap"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-bold">
                              {doc.category}
                            </span>
                            {doc.expenseScope && (
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  doc.expenseScope === "เบิกคืนลูกค้า"
                                    ? "bg-amber-50 text-amber-800"
                                    : doc.expenseScope === "ต้นทุนบริษัท"
                                    ? "bg-rose-50 text-rose-700"
                                    : "bg-sky-50 text-sky-700"
                                }`}
                              >
                                {doc.expenseScope}
                              </span>
                            )}
                            {linkedTrip && (
                              <span className="text-[11px] font-mono text-cyan-800">
                                [{linkedTrip.number || "ตู้"}]
                              </span>
                            )}
                          </div>
                          <div className="font-semibold text-sm text-slate-900">
                            {doc.title}
                          </div>
                          <div className="text-xs text-slate-500 flex flex-wrap gap-x-3">
                            {doc.docNo && <span>เลขที่: {doc.docNo}</span>}
                            {doc.docDate && (
                              <span>วันที่: {formatThaiDate(doc.docDate)}</span>
                            )}
                            {doc.amount ? (
                              <span className="font-bold text-slate-800">
                                ยอดเงิน: ฿{formatMoney(doc.amount)}
                              </span>
                            ) : null}
                          </div>
                          {doc.note && (
                            <div className="text-xs text-slate-500">
                              หมายเหตุ: {doc.note}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          {doc.fileDataUrl && (
                            <a
                              href={doc.fileDataUrl}
                              download={doc.fileName || `doc-${doc.id}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                            >
                              <Download className="h-3.5 w-3.5" />
                              เปิด/โหลดไฟล์
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              deleteJobDocument(activeBooking.id, doc.id)
                            }
                            className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                            title="ลบเอกสาร"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Synced Trip Expenses & Driver e-PODs Summary */}
              {activeBooking.containers.some(
                (c) => (c.expenses || []).length > 0 || c.podImage
              ) && (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2">
                  <div className="text-xs font-bold text-slate-700">
                    รายการบิล & รูป e-POD ที่ดึงอัตโนมัติจากแต่ละตู้ในจ๊อบนี้:
                  </div>
                  {activeBooking.containers.map((c) => (
                    <div key={c.id} className="space-y-1 text-xs text-slate-600">
                      {c.podImage && (
                        <div className="flex items-center justify-between">
                          <span>
                            📷 รูป e-POD/EIR จากคนขับ ({c.number || "ตู้"})
                          </span>
                          <a
                            href={c.podImage}
                            download={`POD-${c.number || c.id}.jpg`}
                            className="text-emerald-700 font-semibold hover:underline"
                          >
                            ดาวน์โหลด
                          </a>
                        </div>
                      )}
                      {(c.expenses || []).map((e) => (
                        <div
                          key={e.id}
                          className="flex items-center justify-between"
                        >
                          <span>
                            🧾 {e.type} ({c.number || "ตู้"}) · เรียกเก็บ ฿
                            {formatMoney(e.billed)} [{e.status}]
                          </span>
                          {e.receipt && (
                            <a
                              href={e.receipt}
                              download={`receipt-${e.id}`}
                              className="text-[#195c72] font-semibold hover:underline"
                            >
                              โหลดรูปบิล
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 4. Accounting & Job Notes */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <StickyNote className="h-4 w-4 text-amber-600" />
                สมุดโน้ตบัญชี & ข้อความเพิ่มเติมประจำจ๊อบ
              </h3>

              <form onSubmit={handleAddNote} className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    className={inputCls}
                    value={noteAuthor}
                    onChange={(e) => setNoteAuthor(e.target.value)}
                    placeholder="ผู้บันทึก (เช่น ฝ่ายบัญชี)"
                  />
                  <select
                    className={inputCls}
                    value={noteTag}
                    onChange={(e) =>
                      setNoteTag(e.target.value as JobNoteEntry["tag"])
                    }
                  >
                    <option value="บัญชี/วางบิล">แท็ก: บัญชี/วางบิล</option>
                    <option value="เอกสารขาด">แท็ก: เอกสารขาด</option>
                    <option value="ค่าใช้จ่ายเพิ่ม">แท็ก: ค่าใช้จ่ายเพิ่ม</option>
                    <option value="ทั่วไป">แท็ก: ทั่วไป</option>
                  </select>
                  <button
                    type="submit"
                    className="rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-3 py-2"
                  >
                    + บันทึกโน้ต
                  </button>
                </div>
                <textarea
                  rows={2}
                  className={inputCls}
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  placeholder="พิมพ์โน้ตเพิ่มเติม เช่น ตามใบ 50 ทวิกับคุณอรุณี, ลูกค้าขอวางบิลแยก 2 ใบ, ค่าค้างคืนอนุมัติแล้ว..."
                />
              </form>

              <div className="space-y-2">
                {(activeBooking.accountingNotes || []).length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-3">
                    ยังไม่มีโน้ตบันทึกไว้ในจ๊อบนี้
                  </p>
                ) : (
                  (activeBooking.accountingNotes || []).map((n) => (
                    <div
                      key={n.id}
                      className="rounded-xl bg-amber-50/50 border border-amber-200/80 p-3 flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap text-[11px]">
                          <span className="px-2 py-0.5 rounded-full font-bold bg-amber-100 text-amber-900">
                            {n.tag}
                          </span>
                          <span className="font-semibold text-slate-800">
                            {n.author}
                          </span>
                          <span className="text-slate-400">
                            {dateTimeFmt.format(new Date(n.timestamp))}
                          </span>
                        </div>
                        <p className="text-xs text-slate-800 whitespace-pre-wrap">
                          {n.content}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteJobNote(activeBooking.id, n.id)}
                        className="p-1 text-slate-400 hover:text-rose-600"
                        title="ลบโน้ต"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            เลือกจ๊อบงานทางด้านซ้ายเพื่อดูแฟ้มบัญชีและเอกสารแนบ
          </div>
        )}
      </div>
        </>
      )}
      </div>

      <AccountingModuleSettingsModal
        open={showModuleSettings}
        onClose={() => setShowModuleSettings(false)}
      />

      {/* Record Payment + Receipt/Slip Attachment Modal */}
      {showPaymentModal && activeBooking && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-emerald-50">
              <div>
                <h3 className="text-sm font-bold text-emerald-950 flex items-center gap-2">
                  <Wallet className="h-4 w-4 text-emerald-700" />
                  บันทึกการรับชำระเงิน &amp; แนบไฟล์สลิป/ใบเสร็จ ({activeBooking.id})
                </h3>
                <p className="text-[11px] text-emerald-800 mt-0.5">
                  ลูกค้า: {activeBooking.customer} • แนบสลิปแล้วระบบจะเก็บลงคลังเอกสารและตัดสถานะบิลทันที
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPaymentModal(false)}
                className="p-1 rounded-lg text-slate-500 hover:bg-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const amt = Number(payForm.paidAmount) || 0;
                const wht = Number(payForm.paidWhtAmount) || 0;
                const prevPaid = Number(activeBooking.paidAmount || 0);
                const newPaidTotal = payForm.isPartial ? prevPaid + amt : amt;
                updateBookingAccounting(activeBooking.id, {
                  billingStatus: payForm.isPartial ? "วางบิลแล้ว" : "รับเงินแล้ว",
                  paidAmount: newPaidTotal,
                  paidDate: payForm.paidDate,
                  paidBank: payForm.paidBank,
                  paidWhtAmount: wht,
                  wht50TawiStatus: wht > 0 ? "ได้รับแล้ว" : activeBooking.wht50TawiStatus,
                });
                addJobDocument(activeBooking.id, {
                  category: "ใบวางบิล / ใบเสร็จ (BN/RC)",
                  title: payForm.isPartial
                    ? `สลิป/ใบเสร็จรับชำระบางส่วน (${payForm.paidBank})`
                    : `สลิป/ใบเสร็จรับชำระเงินครบ (${payForm.paidBank})`,
                  docNo: payForm.refNo || activeBooking.billingNoteNo || undefined,
                  docDate: payForm.paidDate,
                  amount: amt,
                  expenseScope: "เอกสารทั่วไป",
                  fileName: payForm.fileName || undefined,
                  fileDataUrl: payForm.fileDataUrl || undefined,
                  note: wht > 0 ? `หัก ณ ที่จ่าย 50 ทวิ ฿${formatMoney(wht)}` : undefined,
                });
                setShowPaymentModal(false);
                showToast("บันทึกการรับเงินและแนบไฟล์ใบเสร็จเรียบร้อย!");
              }}
              className="p-5 space-y-3.5 text-xs"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">วันที่รับโอนเงิน</label>
                  <input
                    type="date"
                    required
                    className={inputCls}
                    value={payForm.paidDate}
                    onChange={(e) => setPayForm((p) => ({ ...p, paidDate: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">ธนาคารที่รับโอน</label>
                  <select
                    className={inputCls}
                    value={payForm.paidBank}
                    onChange={(e) => setPayForm((p) => ({ ...p, paidBank: e.target.value }))}
                  >
                    <option value="ธ.กสิกรไทย (KBANK)">ธ.กสิกรไทย (KBANK)</option>
                    <option value="ธ.ไทยพาณิชย์ (SCB)">ธ.ไทยพาณิชย์ (SCB)</option>
                    <option value="ธ.กรุงเทพ (BBL)">ธ.กรุงเทพ (BBL)</option>
                    <option value="ธ.กรุงไทย (KTB)">ธ.กรุงไทย (KTB)</option>
                    <option value="ธ.กรุงศรีอยุธยา (BAY)">ธ.กรุงศรีอยุธยา (BAY)</option>
                    <option value="เช็คธนาคาร / เงินสด">เช็คธนาคาร / เงินสด</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">ยอดเงินที่โอนเข้าจริง (บาท) *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    step="0.01"
                    className={inputCls}
                    value={payForm.paidAmount}
                    onChange={(e) => setPayForm((p) => ({ ...p, paidAmount: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">ยอดถูกหัก 50 ทวิ (บาท)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    className={inputCls}
                    value={payForm.paidWhtAmount}
                    onChange={(e) => setPayForm((p) => ({ ...p, paidWhtAmount: e.target.value }))}
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">เลขที่ใบเสร็จ / เลขอ้างอิงการโอน</label>
                <input
                  type="text"
                  className={inputCls}
                  value={payForm.refNo}
                  onChange={(e) => setPayForm((p) => ({ ...p, refNo: e.target.value }))}
                  placeholder="เช่น RC-202612-001 หรือเลขอ้างอิงสลิป"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  แนบไฟล์สลิปโอนเงิน / ใบเสร็จรับเงิน (รูปภาพหรือ PDF)
                </label>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:text-emerald-700 file:font-semibold hover:file:bg-emerald-100"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      setPayForm((p) => ({
                        ...p,
                        fileName: file.name,
                        fileDataUrl: String(reader.result || ""),
                      }));
                    };
                    reader.readAsDataURL(file);
                  }}
                />
                {payForm.fileName && (
                  <div className="text-[11px] text-emerald-700 font-semibold mt-1">
                    ✓ แนบไฟล์แล้ว: {payForm.fileName}
                  </div>
                )}
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-amber-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={payForm.isPartial}
                  onChange={(e) => setPayForm((p) => ({ ...p, isPartial: e.target.checked }))}
                  className="h-4 w-4 rounded border-amber-400"
                />
                รับชำระบางส่วน (Partial Payment — ยังไม่ปิดสถานะรับเงินครบ)
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 font-semibold text-slate-700"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-sm"
                >
                  บันทึกรับเงิน &amp; เก็บใบเสร็จ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Billing Note (BN) A4 Modal */}
      {showBillingPreview && activeBooking && bookingSummary && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 print:static print:bg-white print:p-0 print:block">
          <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden print:max-w-none print:max-h-none print:shadow-none print:rounded-none">
            <div className="no-print px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="font-bold text-slate-900 text-sm">
                พรีวิวใบวางบิล (Billing Note) — {activeBooking.id}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#195c72] text-white text-xs font-semibold"
                >
                  <Printer className="h-4 w-4" />
                  สั่งพิมพ์ A4 / PDF
                </button>
                <button
                  type="button"
                  onClick={() => setShowBillingPreview(false)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="relative p-8 overflow-y-auto text-slate-900 print:p-0 print:overflow-visible space-y-5 text-xs">
              {activeBooking.cancelled && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-10">
                  <div className="-rotate-12 border-4 border-rose-600/75 text-rose-600/75 px-8 py-3 rounded-xl text-4xl font-black tracking-widest uppercase">
                    CANCELLED / ยกเลิก
                  </div>
                </div>
              )}
              <div className="border-b-2 border-slate-900 pb-3 flex items-start justify-between">
                <div>
                  <div className="text-sm font-bold text-slate-800">
                    {state.companyProfile?.name || "บริษัท ทรัค ทีเอ็มเอส ทรานสปอร์ต จำกัด"}
                  </div>
                  {state.companyProfile?.address && (
                    <div className="text-[11px] text-slate-600">
                      {state.companyProfile.address}
                    </div>
                  )}
                  <div className="text-[11px] text-slate-500">
                    {state.companyProfile?.taxId ? `เลขผู้เสียภาษี: ${state.companyProfile.taxId}` : ""}
                    {state.companyProfile?.phone ? ` · โทร: ${state.companyProfile.phone}` : ""}
                  </div>
                  <h2 className="text-xl font-bold mt-1">
                    {printDocType === "IV"
                      ? "ใบแจ้งหนี้ค่าขนส่ง (INVOICE)"
                      : printDocType === "ADV"
                      ? "สรุปค่าใช้จ่ายทางเรือ / สำรองจ่าย (ADVANCE PAYMENT)"
                      : printDocType === "RC"
                      ? "ใบเสร็จรับเงิน (RECEIPT)"
                      : printDocType === "WHT"
                      ? "หนังสือรับรองการหักภาษี ณ ที่จ่าย (50 ทวิ — 1%)"
                      : "ใบวางบิล / ใบแจ้งหนี้ (BILLING NOTE)"}
                  </h2>
                </div>
                <div className="text-right">
                  <div className="font-bold text-sm">
                    เลขที่:{" "}
                    {printDocType === "IV"
                      ? `IV-${activeBooking.id}`
                      : printDocType === "ADV"
                      ? `ADV-${activeBooking.id}`
                      : printDocType === "RC"
                      ? `RC-${activeBooking.id}`
                      : printDocType === "WHT"
                      ? `WHT-${activeBooking.id}`
                      : activeBooking.billingNoteNo || `BN-${activeBooking.id}`}
                  </div>
                  <div>อ้างอิงบุ๊กกิ้ง: {activeBooking.id}</div>
                  <div>วันที่ออกบิล: {formatThaiDate(todayISO())}</div>
                </div>
              </div>

              {(() => {
                const cust = state.masters.customers.find(
                  (c) =>
                    c.id === activeBooking.customerRef ||
                    c.name === activeBooking.customer
                );
                return (
                  <div className="border border-slate-300 rounded-lg p-3 space-y-1">
                    <div>
                      <strong>ชื่อลูกค้า (ออกใบเสร็จ):</strong>{" "}
                      {activeBooking.receiptName || cust?.receiptName || activeBooking.customer}
                    </div>
                    <div>
                      <strong>ที่อยู่:</strong>{" "}
                      {activeBooking.receiptAddress || cust?.receiptAddress || "—"}
                    </div>
                    <div className="flex gap-6 flex-wrap">
                      <span>
                        <strong>เลขประจำตัวผู้เสียภาษี:</strong> {cust?.taxId || "—"}
                      </span>
                      <span>
                        <strong>เครดิตเทอม:</strong> {cust?.creditTermDays ?? 30} วัน
                      </span>
                    </div>
                  </div>
                );
              })()}

              {/* Table 1: 10-Column Freight Table (Hidden in ADV-only mode) */}
              {printDocType !== "ADV" && (
                <div>
                  <div className="font-bold mb-1.5">
                    ส่วนที่ 1: ค่าบริการขนส่งตู้คอนเทนเนอร์ (ยกเว้น VAT 0% • หัก ณ ที่จ่าย 1%)
                  </div>
                  <table className="w-full border-collapse border border-slate-800 text-[11px]">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-800">
                        <th className="p-1.5 text-center border-r border-slate-400">NO.</th>
                        <th className="p-1.5 text-left border-r border-slate-400">BOOKING NO.</th>
                        <th className="p-1.5 text-center border-r border-slate-400">วันที่บรรจุ</th>
                        <th className="p-1.5 text-left border-r border-slate-400">สถานที่บรรจุ</th>
                        <th className="p-1.5 text-left border-r border-slate-400">อำเภอ/จังหวัด</th>
                        <th className="p-1.5 text-center border-r border-slate-400">Size/Type</th>
                        <th className="p-1.5 text-center border-r border-slate-400">ทะเบียนรถ</th>
                        <th className="p-1.5 text-left border-r border-slate-400">เลขตู้</th>
                        <th className="p-1.5 text-center border-r border-slate-400">สถานะ</th>
                        <th className="p-1.5 text-right">จำนวนเงิน</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-300">
                      {activeBooking.containers.length > 0 ? (
                        activeBooking.containers.map((c, idx) => (
                          <tr key={c.id}>
                            <td className="p-1.5 text-center border-r border-slate-400">{idx + 1}</td>
                            <td className="p-1.5 font-mono border-r border-slate-400">
                              {activeBooking.refDocNo || activeBooking.id}
                            </td>
                            <td className="p-1.5 text-center border-r border-slate-400">
                              {formatThaiDate(c.pickup?.slice(0, 10) || activeBooking.plannedPickup)}
                            </td>
                            <td className="p-1.5 border-r border-slate-400">
                              {c.loading || formatRoute(activeBooking)}
                            </td>
                            <td className="p-1.5 border-r border-slate-400">
                              {[c.district, c.province].filter(Boolean).join("/") || "—"}
                            </td>
                            <td className="p-1.5 text-center border-r border-slate-400">
                              {c.size}
                            </td>
                            <td className="p-1.5 text-center border-r border-slate-400">
                              {c.tractor || "—"}
                            </td>
                            <td className="p-1.5 font-mono border-r border-slate-400">
                              {c.number || `ตู้ที่ ${idx + 1}`}
                            </td>
                            <td className="p-1.5 text-center border-r border-slate-400">
                              {c.stage}
                            </td>
                            <td className="p-1.5 text-right font-semibold">
                              {formatMoney(
                                calculateTripCost(c.cost, activeBooking.freightRate, {
                                  isSubcontract: c.isSubcontract,
                                  subcontractCost: c.subcontractCost,
                                }).freightRevenue
                              )}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td className="p-1.5 text-center border-r border-slate-400">1</td>
                          <td className="p-1.5 font-mono border-r border-slate-400" colSpan={8}>
                            ค่าขนส่ง ({activeBooking.quantity} ตู้) · {formatRoute(activeBooking)}
                          </td>
                          <td className="p-1.5 text-right font-semibold">
                            {formatMoney(bookingSummary.freight)}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Table 2: Extra Services / Waiting Fee (VAT 7%, WHT 3%) */}
              {printDocType !== "ADV" && bookingSummary.serviceFee > 0 && (
                <div>
                  <div className="font-bold mb-1.5">
                    ส่วนที่ 2: ค่ารอคอย / ค่าค้างคืน / ค่าบริการเสริม (รวม VAT 7% • หัก ณ ที่จ่าย 3%)
                  </div>
                  <table className="w-full border-collapse border border-slate-800">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-800">
                        <th className="p-2 text-left border-r border-slate-400">รายการบริการเสริม</th>
                        <th className="p-2 text-right w-32">จำนวนเงิน (บาท)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-300">
                      {activeBooking.containers
                        .filter((c) => Number(c.cost?.waitingFee || 0) > 0 && (c.cost?.waitingFeeHasVat ?? true))
                        .map((c, idx) => (
                          <tr key={c.id}>
                            <td className="p-2 border-r border-slate-400">
                              ค่ารอคอย / บริการเสริม ({c.number || `ตู้ที่ ${idx + 1}`})
                            </td>
                            <td className="p-2 text-right font-semibold">
                              {formatMoney(c.cost?.waitingFee)}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Table 3: Reimbursable Advance Payments (No VAT, No WHT) */}
              {bookingSummary.totalReimburse > 0 && (
                <div>
                  <div className="font-bold mb-1.5">
                    ส่วนที่ {bookingSummary.serviceFee > 0 ? "3" : "2"}: ค่าสำรองจ่ายแทนลูกค้า (ตามบิลแนบ • ไม่รวม VAT และไม่หัก ณ ที่จ่าย)
                  </div>
                  <table className="w-full border-collapse border border-slate-800">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-800">
                        <th className="p-2 text-left border-r border-slate-400">รายการสำรองจ่าย</th>
                        <th className="p-2 text-right w-32">จำนวนเงิน (บาท)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-300">
                      {activeBooking.containers.flatMap((c) =>
                        (c.expenses || []).map((e) => (
                          <tr key={e.id}>
                            <td className="p-2 border-r border-slate-400">
                              {e.type} ({c.number || "ตู้"}) · วันที่ {formatThaiDate(e.date)}
                            </td>
                            <td className="p-2 text-right font-semibold">
                              {formatMoney(e.billed)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Thai Baht-Text Official Box */}
              <div className="border border-slate-800 rounded-lg px-4 py-2 text-center font-bold text-slate-900 bg-slate-50">
                #{" "}
                {numberToThaiBahtText(
                  printDocType === "ADV"
                    ? bookingSummary.totalReimburse
                    : bookingSummary.netReceivable
                )}{" "}
                #
              </div>

              {/* Bank Transfer Info + Totals */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                <div className="border border-slate-300 rounded-lg p-3 space-y-1 bg-slate-50/70">
                  <div className="font-bold text-slate-800">ช่องทางโอนเงินชำระค่าบริการ:</div>
                  <div className="text-slate-700">
                    {state.companyProfile?.bankAccount ||
                      "ธ.กสิกรไทย (ตั้งค่าเลขบัญชีได้ที่เมนู ไอที & ระบบ)"}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    กรุณาส่งหลักฐานการโอนเงินและหนังสือรับรองหัก ณ ที่จ่าย (50 ทวิ) มายังฝ่ายบัญชี
                  </div>
                </div>

                <div className="border border-slate-800 rounded-lg p-3 space-y-1.5">
                  <div className="flex justify-between">
                    <span>รวมค่าขนส่ง (Exempt VAT)</span>
                    <span className="font-semibold">฿{formatMoney(bookingSummary.freight)}</span>
                  </div>
                  <div className="flex justify-between text-rose-700">
                    <span>หัก ภาษี ณ ที่จ่าย 1% (ค่าขนส่ง)</span>
                    <span>−฿{formatMoney(bookingSummary.wht1)}</span>
                  </div>
                  {bookingSummary.serviceFee > 0 && (
                    <>
                      <div className="flex justify-between">
                        <span>บวก ค่ารอคอย/บริการเสริม</span>
                        <span>+฿{formatMoney(bookingSummary.serviceFee)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>บวก ภาษีมูลค่าเพิ่ม VAT 7%</span>
                        <span>+฿{formatMoney(bookingSummary.serviceVat7)}</span>
                      </div>
                      <div className="flex justify-between text-rose-700">
                        <span>หัก ภาษี ณ ที่จ่าย 3% (ค่าบริการ)</span>
                        <span>−฿{formatMoney(bookingSummary.serviceWht3)}</span>
                      </div>
                    </>
                  )}
                  <div className="flex justify-between">
                    <span>บวก ค่าสำรองจ่ายตามบิลแนบ</span>
                    <span>+฿{formatMoney(bookingSummary.totalReimburse)}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-800 pt-1.5 text-sm font-bold">
                    <span>ยอดโอนชำระสุทธิ</span>
                    <span>฿{formatMoney(bookingSummary.netReceivable)}</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-5 pt-6 text-center text-[11px]">
                <div className="border border-slate-200 rounded-lg p-3 space-y-1.5">
                  <div className="font-bold text-slate-900">
                    Received By / ผู้รับวางบิล
                  </div>
                  <div className="border-b border-slate-400 h-10" />
                  <div className="text-slate-600">( ............................................ )</div>
                  <div className="text-[10px] text-slate-500">วันที่รับ / Date: ......../......../..............</div>
                  <div className="text-[10px] text-slate-500">วันนัดรับเช็ค-โอน: ......../......../..............</div>
                </div>
                <div className="border border-slate-200 rounded-lg p-3 space-y-1.5">
                  <div className="font-bold text-slate-900">
                    Prepared By / ผู้วางบิล
                  </div>
                  <div className="border-b border-slate-400 h-10" />
                  <div className="text-slate-600">( ............................................ )</div>
                  <div className="text-[10px] text-slate-500">ฝ่ายบัญชีและการเงิน</div>
                  <div className="text-[10px] text-slate-500">วันที่ / Date: {formatThaiDate(todayISO())}</div>
                </div>
                <div className="border border-slate-200 rounded-lg p-3 space-y-1.5">
                  <div className="font-bold text-slate-900">
                    Authorized Signature / ผู้อนุมัติ
                  </div>
                  <div className="border-b border-slate-400 h-10" />
                  <div className="text-slate-600">( ............................................ )</div>
                  <div className="text-[10px] text-slate-500">ผู้มีอำนาจลงนาม (ประทับตราบริษัท)</div>
                  <div className="text-[10px] text-slate-500">วันที่ / Date: ......../......../..............</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
