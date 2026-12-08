"use client";

import React, { useMemo, useState } from "react";
import {
  Anchor,
  CheckCircle2,
  AlertTriangle,
  Search,
  Download,
  RotateCcw,
  Minus,
  Plus,
  Check,
  Trash2,
  ListChecks,
  ShieldCheck,
} from "lucide-react";
import { useTMS } from "@/components/TMSProvider";
import {
  formatMoney,
  todayISO,
  validateIso6346Container,
} from "@/lib/calculations";
import type { Booking, ContainerTrip } from "@/types/tms";

const BANK_ACCOUNTS = [
  "กสิกรไทย (กระแสรายวัน)",
  "ไทยพาณิชย์ (ออมทรัพย์)",
  "กรุงเทพ (กระแสรายวัน)",
  "กรุงไทย (e-Payment ท่าเรือ)",
  "เงินสดย่อยหน้าท่า",
];

type ShoreViewMode = "ALL" | "CONFIRMED" | "MISSING";

function shiftIso(iso: string, delta: number): string {
  const base = iso || todayISO();
  const d = new Date(base.slice(0, 10) + "T12:00:00Z");
  if (Number.isNaN(d.getTime())) return todayISO();
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

function fmtShortDate(iso?: string, showYear = false): string {
  if (!iso) return "—";
  const parts = iso.slice(0, 10).split("-");
  if (parts.length !== 3) return iso;
  const [y, m, d] = parts;
  return showYear ? `${d}/${m}/${Number(y) + 543}` : `${d}/${m}`;
}

export default function ShoreManagementPage() {
  const {
    state,
    ready,
    saveShorePayment,
    confirmShorePayments,
    deleteShorePayment,
    showToast,
  } = useTMS();

  const shoreList = useMemo(
    () => state.shorePayments || [],
    [state.shorePayments]
  );

  // Left Panel: Lookup + Form
  const [lookupContainer, setLookupContainer] = useState("");
  const [matchedJob, setMatchedJob] = useState<{
    booking: Booking;
    trip: ContainerTrip;
  } | null>(null);

  const [form, setForm] = useState({
    receiptNo: "",
    shoreDate: todayISO(),
    vessel: "",
    voyage: "",
    returnYard: "",
    amount: 803,
    vatPct: 0,
    whtPct: 0,
    billingMode: "รายได้(วางบิลได้)" as "รายได้(วางบิลได้)" | "ต้นทุนบริษัท",
    bankAccount: BANK_ACCOUNTS[0],
    receiptOwner: "ใบเสร็จลูกค้า" as "ใบเสร็จลูกค้า" | "ใบเสร็จบริษัท",
    note: "",
  });

  // Right Panel: Filters & Selection
  const [viewMode, setViewMode] = useState<ShoreViewMode>("ALL");
  const [bankFilter, setBankFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [containerFilter, setContainerFilter] = useState("");
  const [showYear, setShowYear] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Active containers across all non-cancelled bookings
  const allTrips = useMemo(() => {
    return state.jobs
      .filter((b) => !b.cancelled)
      .flatMap((booking) =>
        booking.containers.map((trip) => ({ booking, trip }))
      );
  }, [state.jobs]);

  const paidTripIds = useMemo(
    () => new Set(shoreList.map((s) => s.tripId)),
    [shoreList]
  );

  // Containers that still don't have a Shore payment!
  const missingShoreTrips = useMemo(() => {
    return allTrips.filter(
      ({ trip }) =>
        trip.stage !== "คืนตู้" && !paidTripIds.has(trip.id)
    );
  }, [allTrips, paidTripIds]);

  const isoCheck = useMemo(
    () => validateIso6346Container(lookupContainer),
    [lookupContainer]
  );

  const loadTripIntoForm = (booking: Booking, trip: ContainerTrip) => {
    setMatchedJob({ booking, trip });
    setLookupContainer(trip.number || "");
    setForm((prev) => ({
      ...prev,
      vessel: booking.ship || prev.vessel,
      voyage: booking.voyage || prev.voyage,
      returnYard: booking.returnYard || prev.returnYard,
    }));
  };

  const handleLookup = () => {
    const q = lookupContainer.trim().toLowerCase();
    if (!q) return;
    const found = allTrips.find(
      ({ booking, trip }) =>
        (trip.number || "").toLowerCase().includes(q) ||
        booking.id.toLowerCase() === q
    );
    if (found) {
      loadTripIntoForm(found.booking, found.trip);
      showToast(`พบข้อมูลใบงาน ${found.booking.id} (${found.booking.customer}) ✓`);
    } else {
      setMatchedJob(null);
      showToast("ไม่พบหมายเลขตู้นี้ในใบงาน — สามารถกรอกข้อมูลชอเองได้เลย");
    }
  };

  const resetForm = () => {
    setLookupContainer("");
    setMatchedJob(null);
    setForm({
      receiptNo: "",
      shoreDate: todayISO(),
      vessel: "",
      voyage: "",
      returnYard: "",
      amount: 803,
      vatPct: 0,
      whtPct: 0,
      billingMode: "รายได้(วางบิลได้)",
      bankAccount: BANK_ACCOUNTS[0],
      receiptOwner: "ใบเสร็จลูกค้า",
      note: "",
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cNo = (lookupContainer || matchedJob?.trip.number || "").trim();
    if (!cNo) {
      showToast("กรุณาระบุหมายเลขตู้ก่อนบันทึก");
      return;
    }
    if (!form.receiptNo.trim()) {
      showToast("กรุณาระบุเลขที่ใบเสร็จค่าชอ");
      return;
    }
    saveShorePayment({
      bookingId: matchedJob?.booking.id || "—",
      tripId: matchedJob?.trip.id || `manual-${Date.now()}`,
      containerNo: cNo.toUpperCase(),
      containerSize: matchedJob?.booking.containerSize || "40'HC",
      customer: matchedJob?.booking.customer || "ลูกค้าทั่วไป",
      shoreDate: form.shoreDate || todayISO(),
      receiptNo: form.receiptNo.trim(),
      vessel: form.vessel.trim() || "—",
      voyage: form.voyage.trim() || "—",
      returnYard: form.returnYard.trim() || "—",
      amount: Number(form.amount) || 0,
      vatPct: Number(form.vatPct) || 0,
      whtPct: Number(form.whtPct) || 0,
      billingMode: form.billingMode,
      receiptOwner: form.receiptOwner,
      bankAccount: form.bankAccount,
      note: form.note.trim() || undefined,
      confirmed: false,
    });
    resetForm();
  };

  const filteredShore = useMemo(() => {
    const cq = containerFilter.trim().toLowerCase();
    return shoreList.filter((s) => {
      if (viewMode === "CONFIRMED" && !s.confirmed) return false;
      if (bankFilter && s.bankAccount !== bankFilter) return false;
      if (dateFilter && s.shoreDate !== dateFilter) return false;
      if (
        cq &&
        !`${s.containerNo} ${s.bookingId} ${s.customer} ${s.receiptNo}`
          .toLowerCase()
          .includes(cq)
      ) {
        return false;
      }
      return true;
    });
  }, [shoreList, viewMode, bankFilter, dateFilter, containerFilter]);

  const totalFilteredAmount = useMemo(
    () => filteredShore.reduce((sum, s) => sum + Number(s.amount || 0), 0),
    [filteredShore]
  );

  const handleExportCsv = () => {
    const header = [
      "ลำดับ",
      "สมุดบัญชี",
      "วันที่ทำชอ",
      "เลขที่ใบเสร็จ",
      "หมายเลขตู้",
      "ขนาดตู้",
      "สถานที่คืน",
      "Vessel",
      "Voyage",
      "ยอดเงิน",
      "ลูกค้า",
      "เลขงาน",
      "ประเภท",
      "ใบเสร็จ",
      "สถานะยืนยัน",
    ];
    const lines = [
      header.join(","),
      ...filteredShore.map((s, i) =>
        [
          i + 1,
          `"${s.bankAccount}"`,
          s.shoreDate,
          `"${s.receiptNo}"`,
          s.containerNo,
          s.containerSize || "",
          `"${s.returnYard}"`,
          `"${s.vessel}"`,
          `"${s.voyage}"`,
          s.amount,
          `"${s.customer}"`,
          s.bookingId,
          `"${s.billingMode}"`,
          `"${s.receiptOwner}"`,
          s.confirmed ? "ยืนยันแล้ว" : "รอยืนยัน",
        ].join(",")
      ),
    ];
    const blob = new Blob(["\uFEFF" + lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `shore-payments-${todayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!ready) {
    return (
      <div className="py-16 text-center text-slate-500 text-sm">
        กำลังโหลด...
      </div>
    );
  }

  const inputCls =
    "w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:text-sm text-slate-900 focus:border-[#1976d2] focus:outline-none";

  return (
    <div className="max-w-[1800px] mx-auto space-y-4">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Anchor className="h-6 w-6 text-[#1976d2]" />
          2.1 การจัดการค่าชอ (Shore / Port Lift-Off Management)
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          ตรวจสอบเบอร์ตู้ (ISO 6346), ยืนยัน Vessel/Voyage/ท่าเรือ, แยกใบเสร็จลูกค้า–บริษัท และเช็กตู้ที่ยังไม่ได้จ่ายค่าชอ
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT PANEL: Add Shore Form (Emily-1.8 style, 2x smoother) */}
        <form
          onSubmit={handleSave}
          className="xl:col-span-4 bg-white rounded-xl border border-slate-200 shadow-sm p-4 space-y-3.5"
        >
          <div className="text-sm font-bold text-slate-900">เพิ่มข้อมูลชอ</div>

          {/* Container Lookup + ISO 6346 Check */}
          <div className="space-y-1">
            <div className="flex gap-2">
              <input
                list="shore-containers-datalist"
                value={lookupContainer}
                onChange={(e) => setLookupContainer(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleLookup();
                  }
                }}
                placeholder="หมายเลขตู้ (เช่น EGHU9123456) หรือเลขบุ๊กกิ้ง"
                className={inputCls}
              />
              <button
                type="button"
                onClick={handleLookup}
                className="shrink-0 px-3.5 py-1.5 rounded-lg bg-[#1976d2] hover:bg-[#1565c0] text-white text-xs font-bold"
              >
                ตรวจสอบ
              </button>
            </div>
            <datalist id="shore-containers-datalist">
              {allTrips
                .filter((t) => t.trip.number)
                .map(({ booking, trip }) => (
                  <option
                    key={trip.id}
                    value={trip.number}
                  >{`${booking.id} • ${booking.customer}`}</option>
                ))}
            </datalist>
            {isoCheck.status !== "empty" && (
              <div
                className={`text-[11px] font-semibold flex items-center gap-1 ${
                  isoCheck.status === "valid"
                    ? "text-emerald-700"
                    : "text-rose-600"
                }`}
              >
                {isoCheck.status === "valid" ? (
                  <ShieldCheck className="h-3.5 w-3.5" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5" />
                )}
                {isoCheck.message}
              </div>
            )}
          </div>

          {/* Read-only Job Info Verification Box */}
          <div className="rounded-xl bg-slate-100/90 border border-slate-200 p-3 space-y-2 text-xs">
            <div className="font-bold text-slate-700">
              ข้อมูลใบงาน {matchedJob ? `(${matchedJob.booking.id})` : "(ยังไม่เลือกตู้)"}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded bg-white/80 px-2.5 py-1.5 border border-slate-200">
                <div className="text-[10px] text-slate-400">เวลานัดส่ง / Cut-off</div>
                <div className="font-semibold text-slate-800 truncate">
                  {matchedJob?.booking.cutoffDate || matchedJob?.booking.plannedPickup || "—"}
                </div>
              </div>
              <div className="rounded bg-white/80 px-2.5 py-1.5 border border-slate-200">
                <div className="text-[10px] text-slate-400">ขนาดตู้ / ลูกค้า</div>
                <div className="font-semibold text-slate-800 truncate">
                  {matchedJob
                    ? `${matchedJob.booking.containerSize || "40'HC"} • ${matchedJob.booking.customer}`
                    : "—"}
                </div>
              </div>
            </div>

            {/* 1-Click Verify Vessel / Voyage / Return Yard */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5">
                <div className="flex-1 rounded bg-white/80 px-2.5 py-1 border border-slate-200 truncate">
                  <span className="text-slate-400 mr-1">Vessel:</span>
                  <strong className="text-slate-800">
                    {matchedJob?.booking.ship || "—"}
                  </strong>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      vessel: matchedJob?.booking.ship || p.vessel,
                    }))
                  }
                  className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded bg-[#1976d2] hover:bg-[#1565c0] text-white text-[11px] font-bold"
                >
                  <Check className="h-3 w-3" /> ข้อมูลถูกต้อง
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="flex-1 rounded bg-white/80 px-2.5 py-1 border border-slate-200 truncate">
                  <span className="text-slate-400 mr-1">Voyage:</span>
                  <strong className="text-slate-800">
                    {matchedJob?.booking.voyage || "—"}
                  </strong>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      voyage: matchedJob?.booking.voyage || p.voyage,
                    }))
                  }
                  className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded bg-[#1976d2] hover:bg-[#1565c0] text-white text-[11px] font-bold"
                >
                  <Check className="h-3 w-3" /> ข้อมูลถูกต้อง
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="flex-1 rounded bg-white/80 px-2.5 py-1 border border-slate-200 truncate">
                  <span className="text-slate-400 mr-1">ท่าคืน:</span>
                  <strong className="text-slate-800">
                    {matchedJob?.booking.returnYard || "—"}
                  </strong>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      returnYard: matchedJob?.booking.returnYard || p.returnYard,
                    }))
                  }
                  className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded bg-[#1976d2] hover:bg-[#1565c0] text-white text-[11px] font-bold"
                >
                  <Check className="h-3 w-3" /> ดึงท่า
                </button>
              </div>
            </div>
          </div>

          {/* Shore Payment Input Fields */}
          <div className="space-y-2.5">
            <div className="text-xs font-bold text-slate-800">ข้อมูล ชอร์</div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-rose-700 mb-0.5">
                  เลขที่ใบเสร็จ *
                </label>
                <input
                  required
                  value={form.receiptNo}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, receiptNo: e.target.value }))
                  }
                  placeholder="เช่น RC-LCB-001"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">
                  วันที่ทำชอร์ *
                </label>
                <input
                  type="date"
                  required
                  value={form.shoreDate}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, shoreDate: e.target.value }))
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">
                  Vessel *
                </label>
                <input
                  required
                  value={form.vessel}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, vessel: e.target.value }))
                  }
                  placeholder="ชื่อเรือ"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">
                  Voyage *
                </label>
                <input
                  required
                  value={form.voyage}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, voyage: e.target.value }))
                  }
                  placeholder="วอยเรือ"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">
                  สถานที่คืน (ท่าเรือ) *
                </label>
                <input
                  required
                  value={form.returnYard}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, returnYard: e.target.value }))
                  }
                  placeholder="เช่น LCB ท่า B4"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">
                  จำนวนเงิน (บาท) *
                </label>
                <div className="flex gap-1">
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    required
                    value={form.amount || ""}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, amount: Number(e.target.value) }))
                    }
                    className={inputCls}
                  />
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, amount: 803 }))}
                    className="px-1.5 rounded border border-slate-300 text-[10px] font-bold text-slate-600 hover:bg-slate-100"
                    title="ค่าชอมาตรฐาน 803 บาท"
                  >
                    803
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">
                  VAT (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={form.vatPct}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, vatPct: Number(e.target.value) }))
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">
                  หัก ณ ที่จ่าย (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={form.whtPct}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, whtPct: Number(e.target.value) }))
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-emerald-700 mb-0.5">
                  รายได้-ต้นทุน *
                </label>
                <select
                  value={form.billingMode}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      billingMode: e.target.value as typeof p.billingMode,
                    }))
                  }
                  className={inputCls}
                >
                  <option value="รายได้(วางบิลได้)">รายได้(วางบิลได้)</option>
                  <option value="ต้นทุนบริษัท">ต้นทุนบริษัท</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">
                  สมุดบัญชีที่จ่าย *
                </label>
                <select
                  value={form.bankAccount}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, bankAccount: e.target.value }))
                  }
                  className={inputCls}
                >
                  {BANK_ACCOUNTS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Receipt Owner Radio */}
            <div className="flex items-center gap-4 pt-1 text-xs font-semibold text-slate-700">
              <span>ประเภทใบเสร็จ:</span>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  checked={form.receiptOwner === "ใบเสร็จบริษัท"}
                  onChange={() =>
                    setForm((p) => ({ ...p, receiptOwner: "ใบเสร็จบริษัท" }))
                  }
                />
                ใบเสร็จบริษัท
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  checked={form.receiptOwner === "ใบเสร็จลูกค้า"}
                  onChange={() =>
                    setForm((p) => ({ ...p, receiptOwner: "ใบเสร็จลูกค้า" }))
                  }
                />
                ใบเสร็จลูกค้า
              </label>
            </div>

            <input
              value={form.note}
              onChange={(e) => setForm((p) => ({ ...p, note: e.target.value }))}
              placeholder="หมายเหตุเพิ่มเติม (ถ้ามี)"
              className={inputCls}
            />

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={resetForm}
                className="px-3.5 py-2 rounded-lg bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold"
              >
                ล้างค่า
              </button>
              <button
                type="submit"
                className="flex-1 py-2 rounded-lg bg-[#1976d2] hover:bg-[#1565c0] text-white text-xs sm:text-sm font-bold shadow-sm"
              >
                เพิ่มข้อมูลค่าชอ
              </button>
            </div>
          </div>
        </form>

        {/* RIGHT PANEL: 3 Action Buttons + Filter Toolbar + Sky-Blue Data Grid */}
        <div className="xl:col-span-8 space-y-3">
          {/* Top Action & Filter Bar */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-3 space-y-2.5">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={() => {
                  confirmShorePayments(selectedIds);
                  setSelectedIds([]);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold shadow-sm ${
                  selectedIds.length > 0
                    ? "bg-emerald-700 hover:bg-emerald-800 text-white"
                    : "bg-[#1976d2]/50 text-white cursor-not-allowed"
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                ยืนยันยอดค่าชอ ({selectedIds.length})
              </button>

              <button
                type="button"
                onClick={() =>
                  setViewMode(viewMode === "CONFIRMED" ? "ALL" : "CONFIRMED")
                }
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold border ${
                  viewMode === "CONFIRMED"
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-[#1976d2] hover:bg-[#1565c0] text-white border-[#1976d2]"
                }`}
              >
                <ListChecks className="h-4 w-4" />
                รายการยืนยันยอด ({shoreList.filter((s) => s.confirmed).length})
              </button>

              <button
                type="button"
                onClick={() =>
                  setViewMode(viewMode === "MISSING" ? "ALL" : "MISSING")
                }
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold border ${
                  viewMode === "MISSING"
                    ? "bg-rose-700 text-white border-rose-700"
                    : "bg-amber-600 hover:bg-amber-700 text-white border-amber-600"
                }`}
              >
                <AlertTriangle className="h-4 w-4" />
                รายการตู้ไม่มีชอ ({missingShoreTrips.length})
              </button>

              {viewMode !== "ALL" && (
                <button
                  type="button"
                  onClick={() => setViewMode("ALL")}
                  className="text-xs font-bold text-[#1976d2] hover:underline ml-auto"
                >
                  ดูทั้งหมด ({shoreList.length})
                </button>
              )}
            </div>

            {viewMode !== "MISSING" && (
              <div className="flex items-center gap-2 flex-wrap pt-1 border-t border-slate-100">
                <select
                  value={bankFilter}
                  onChange={(e) => setBankFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800"
                >
                  <option value="">สมุดบัญชีทั้งหมด</option>
                  {BANK_ACCOUNTS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>

                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setDateFilter((d) => shiftIso(d, -1))}
                    className="h-7 w-7 rounded-full bg-[#1976d2] text-white inline-flex items-center justify-center"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <input
                    type="date"
                    value={dateFilter}
                    onChange={(e) => setDateFilter(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setDateFilter((d) => shiftIso(d, 1))}
                    className="h-7 w-7 rounded-full bg-[#1976d2] text-white inline-flex items-center justify-center"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>

                <div className="relative flex-1 min-w-[140px]">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    value={containerFilter}
                    onChange={(e) => setContainerFilter(e.target.value)}
                    placeholder="หมายเลขตู้ / ใบเสร็จ / ลูกค้า..."
                    className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-2.5 py-1.5 text-xs"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setBankFilter("");
                    setDateFilter("");
                    setContainerFilter("");
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold"
                >
                  <RotateCcw className="h-3 w-3" /> ล้างค่า
                </button>
              </div>
            )}
          </div>

          {/* Data Grid */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-4 py-2 border-b border-slate-200 flex items-center justify-between gap-2 flex-wrap text-xs">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1 font-bold text-[#1976d2] hover:underline"
                >
                  <Download className="h-3.5 w-3.5" /> EXPORT (.CSV)
                </button>
                <label className="inline-flex items-center gap-1.5 font-semibold text-[#1976d2] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showYear}
                    onChange={(e) => setShowYear(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#1976d2]"
                  />
                  แสดงปี
                </label>
              </div>
              {viewMode !== "MISSING" && (
                <div className="font-bold text-slate-700 tabular-nums">
                  ยอดรวมในตาราง: ฿{formatMoney(totalFilteredAmount)}
                </div>
              )}
            </div>

            {viewMode === "MISSING" ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-xs text-left border-collapse">
                  <thead className="bg-amber-100 text-amber-950 font-bold border-b border-amber-200">
                    <tr className="divide-x divide-amber-200">
                      <th className="px-3 py-2.5 text-center w-10">No.</th>
                      <th className="px-3 py-2.5">เลขงาน</th>
                      <th className="px-3 py-2.5">หมายเลขตู้</th>
                      <th className="px-3 py-2.5">ลูกค้า</th>
                      <th className="px-3 py-2.5">ท่าเรือคืนตู้</th>
                      <th className="px-3 py-2.5">สถานะตู้</th>
                      <th className="px-3 py-2.5 text-right">ดำเนินการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {missingShoreTrips.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-4 py-10 text-center text-emerald-700 font-semibold"
                        >
                          ✓ ตู้ที่กำลังวิ่งทั้งหมดทำชอครบเรียบร้อยแล้ว
                        </td>
                      </tr>
                    ) : (
                      missingShoreTrips.map(({ booking, trip }, i) => (
                        <tr key={trip.id} className="hover:bg-amber-50/50">
                          <td className="px-3 py-2 text-center text-slate-500">
                            {i + 1}
                          </td>
                          <td className="px-3 py-2 font-mono font-bold text-[#195c72] whitespace-nowrap">
                            {booking.id}
                          </td>
                          <td className="px-3 py-2 font-mono font-bold text-slate-900 whitespace-nowrap">
                            {trip.number || "รอระบุเบอร์ตู้"}
                          </td>
                          <td className="px-3 py-2 truncate max-w-[180px]">
                            {booking.customer}
                          </td>
                          <td className="px-3 py-2 truncate max-w-[160px]">
                            {booking.returnYard || "—"}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold">
                              {trip.stage}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => loadTripIntoForm(booking, trip)}
                              className="px-2.5 py-1 rounded-lg bg-[#1976d2] hover:bg-[#1565c0] text-white font-bold"
                            >
                              ดึงมาทำชอ →
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[980px] text-xs text-left border-collapse">
                  <thead className="bg-[#bfe3fb] text-slate-900 font-bold border-b border-sky-300">
                    <tr className="divide-x divide-sky-200">
                      <th className="px-2.5 py-2.5 text-center w-8">✓</th>
                      <th className="px-2.5 py-2.5 text-center w-10">No.</th>
                      <th className="px-3 py-2.5 whitespace-nowrap">บัญชี</th>
                      <th className="px-3 py-2.5 whitespace-nowrap">วันที่ทำชอร์</th>
                      <th className="px-3 py-2.5 whitespace-nowrap">หมายเลขตู้</th>
                      <th className="px-3 py-2.5 whitespace-nowrap">ขนาด</th>
                      <th className="px-3 py-2.5 whitespace-nowrap">สถานที่คืน</th>
                      <th className="px-3 py-2.5 whitespace-nowrap">Vessel / Voyage</th>
                      <th className="px-3 py-2.5 text-right whitespace-nowrap">Amnt</th>
                      <th className="px-3 py-2.5 whitespace-nowrap">ลูกค้า / ใบเสร็จ</th>
                      <th className="px-3 py-2.5 whitespace-nowrap">สถานะ</th>
                      <th className="px-2.5 py-2.5 text-center">ลบ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredShore.length === 0 ? (
                      <tr>
                        <td
                          colSpan={12}
                          className="px-4 py-12 text-center text-slate-400"
                        >
                          ไม่พบข้อมูลค่าชอ — กด &ldquo;รายการตู้ไม่มีชอ&rdquo; ด้านบนเพื่อดึงตู้มาบันทึกได้เลย
                        </td>
                      </tr>
                    ) : (
                      filteredShore.map((s, i) => {
                        const checked = selectedIds.includes(s.id);
                        return (
                          <tr
                            key={s.id}
                            className="hover:bg-sky-50/60 divide-x divide-slate-100"
                          >
                            <td className="px-2.5 py-2 text-center">
                              {!s.confirmed && (
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) =>
                                    setSelectedIds((prev) =>
                                      e.target.checked
                                        ? [...prev, s.id]
                                        : prev.filter((x) => x !== s.id)
                                    )
                                  }
                                />
                              )}
                            </td>
                            <td className="px-2.5 py-2 text-center text-slate-500">
                              {i + 1}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap text-slate-700">
                              {s.bankAccount}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap tabular-nums">
                              {fmtShortDate(s.shoreDate, showYear)}
                            </td>
                            <td className="px-3 py-2 font-mono font-bold text-[#195c72] whitespace-nowrap">
                              {s.containerNo}
                              <div className="text-[10px] text-slate-400 font-normal">
                                {s.receiptNo}
                              </div>
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap font-mono">
                              {s.containerSize || "—"}
                            </td>
                            <td className="px-3 py-2 truncate max-w-[140px]">
                              {s.returnYard}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap">
                              {s.vessel} / {s.voyage}
                            </td>
                            <td className="px-3 py-2 text-right font-bold text-slate-900 whitespace-nowrap tabular-nums">
                              ฿{formatMoney(s.amount)}
                            </td>
                            <td className="px-3 py-2 max-w-[160px]">
                              <div className="truncate font-semibold text-slate-800">
                                {s.customer}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {s.receiptOwner} • {s.billingMode}
                              </div>
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap">
                              {s.confirmed ? (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                                  ยืนยันแล้ว ✓
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px]">
                                  รอยืนยัน
                                </span>
                              )}
                            </td>
                            <td className="px-2.5 py-2 text-center">
                              <button
                                type="button"
                                onClick={() => deleteShorePayment(s.id)}
                                className="p-1 text-slate-400 hover:text-rose-600"
                                title="ลบรายการ"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
