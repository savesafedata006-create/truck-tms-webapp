"use client";

import React, { useMemo, useState } from "react";
import {
  Fuel,
  Wallet,
  Plus,
  Minus,
  Trash2,
  Download,
  Banknote,
  Anchor,
  ArrowDownCircle,
  ArrowUpCircle,
} from "lucide-react";
import { useTMS } from "@/components/TMSProvider";
import { formatMoney, formatThaiDate, todayISO } from "@/lib/calculations";
import type { DailyExpenseEntry } from "@/types/tms";

function shiftIso(iso: string, delta: number): string {
  const d = new Date((iso || todayISO()).slice(0, 10) + "T12:00:00Z");
  if (Number.isNaN(d.getTime())) return todayISO();
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

const CHECKPOINT_PRESETS = [
  { label: "ค่าข้ามคนขับ", unitPrice: 1320 },
  { label: "ตม. / ด่านตรวจคนเข้าเมือง", unitPrice: 250 },
  { label: "ศุลกากรล่วงเวลา", unitPrice: 100 },
  { label: "ไซโต / ตรวจพืช", unitPrice: 520 },
  { label: "ค่าตรวจตู้ส่งออก", unitPrice: 1000 },
  { label: "ค่าผ่านท่า / Gate Charge", unitPrice: 130 },
  { label: "ค่าชั่งน้ำหนักตู้", unitPrice: 150 },
];

export default function DailyExpensesPage() {
  const {
    state,
    ready,
    addDailyExpense,
    deleteDailyExpense,
    setPettyCashOpening,
  } = useTMS();

  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [entryMode, setEntryMode] = useState<
    "FUEL" | "DRIVER_CASH" | "CHECKPOINT" | "PETTY_IN" | "PETTY_OUT"
  >("DRIVER_CASH");

  const allEntries = useMemo(
    () => state.dailyExpenses || [],
    [state.dailyExpenses]
  );

  // Forms
  const [fuelForm, setFuelForm] = useState({
    tractor: "",
    liters: 0,
    amount: 0,
    note: "",
  });

  const [driverForm, setDriverForm] = useState({
    driver: "",
    tractor: "",
    thaiTrip: 0,
    laosTrip: 0,
    detention: 0,
    toll: 0,
    returnGenset: 0,
    other: 0,
    note: "",
  });

  const [cpForm, setCpForm] = useState({
    checkpointZone: "ท่าเรือแหลมฉบัง",
    label: "ค่าข้ามคนขับ",
    unitPrice: 1320,
    qty: 1,
    note: "",
  });

  const [pettyForm, setPettyForm] = useState({
    label: "เงินโอนเติมจากสำนักงานใหญ่",
    amount: 0,
    note: "",
  });

  const [openingInput, setOpeningInput] = useState(
    String(state.pettyCashOpening ?? 50000)
  );

  // Entries for selectedDate
  const dayEntries = useMemo(
    () => allEntries.filter((e) => e.date === selectedDate),
    [allEntries, selectedDate]
  );

  const fuelRows = dayEntries.filter((e) => e.kind === "FUEL");
  const driverRows = dayEntries.filter((e) => e.kind === "DRIVER_CASH");
  const checkpointRows = dayEntries.filter((e) => e.kind === "CHECKPOINT");
  const pettyInRows = dayEntries.filter((e) => e.kind === "PETTY_IN");
  const pettyOutRows = dayEntries.filter((e) => e.kind === "PETTY_OUT");

  const sumFuelLiters = fuelRows.reduce((s, r) => s + Number(r.liters || 0), 0);
  const sumFuelCost = fuelRows.reduce((s, r) => s + Number(r.amount || 0), 0);
  const sumDriverCash = driverRows.reduce((s, r) => s + Number(r.amount || 0), 0);
  const sumCheckpoint = checkpointRows.reduce(
    (s, r) => s + Number(r.amount || 0),
    0
  );
  const sumPettyIn = pettyInRows.reduce((s, r) => s + Number(r.amount || 0), 0);
  const sumPettyOut = pettyOutRows.reduce(
    (s, r) => s + Number(r.amount || 0),
    0
  );

  // Auto carry-forward opening balance from all days BEFORE selectedDate!
  const openingBalance = useMemo(() => {
    let bal = Number(state.pettyCashOpening ?? 50000);
    for (const e of allEntries) {
      if (e.date >= selectedDate) continue;
      if (e.kind === "PETTY_IN") bal += Number(e.amount || 0);
      else if (
        e.kind === "DRIVER_CASH" ||
        e.kind === "CHECKPOINT" ||
        e.kind === "PETTY_OUT"
      ) {
        bal -= Number(e.amount || 0);
      }
    }
    return bal;
  }, [allEntries, selectedDate, state.pettyCashOpening]);

  const totalCashOutToday = sumDriverCash + sumCheckpoint + sumPettyOut;
  const closingBalance = openingBalance + sumPettyIn - totalCashOutToday;
  const grandOperatingCost = sumFuelCost + sumDriverCash + sumCheckpoint;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (entryMode === "FUEL") {
      if (!fuelForm.tractor.trim() || !fuelForm.amount) return;
      addDailyExpense({
        date: selectedDate,
        kind: "FUEL",
        tractor: fuelForm.tractor.trim(),
        liters: Number(fuelForm.liters) || 0,
        amount: Number(fuelForm.amount) || 0,
        note: fuelForm.note.trim() || undefined,
      });
      setFuelForm({ tractor: "", liters: 0, amount: 0, note: "" });
    } else if (entryMode === "DRIVER_CASH") {
      const total =
        (Number(driverForm.thaiTrip) || 0) +
        (Number(driverForm.laosTrip) || 0) +
        (Number(driverForm.detention) || 0) +
        (Number(driverForm.toll) || 0) +
        (Number(driverForm.returnGenset) || 0) +
        (Number(driverForm.other) || 0);
      if (!driverForm.driver.trim() || total <= 0) return;
      addDailyExpense({
        date: selectedDate,
        kind: "DRIVER_CASH",
        driver: driverForm.driver.trim(),
        tractor: driverForm.tractor.trim() || undefined,
        thaiTrip: Number(driverForm.thaiTrip) || 0,
        laosTrip: Number(driverForm.laosTrip) || 0,
        detention: Number(driverForm.detention) || 0,
        toll: Number(driverForm.toll) || 0,
        returnGenset: Number(driverForm.returnGenset) || 0,
        other: Number(driverForm.other) || 0,
        amount: total,
        note: driverForm.note.trim() || undefined,
      });
      setDriverForm({
        driver: "",
        tractor: "",
        thaiTrip: 0,
        laosTrip: 0,
        detention: 0,
        toll: 0,
        returnGenset: 0,
        other: 0,
        note: "",
      });
    } else if (entryMode === "CHECKPOINT") {
      const total = (Number(cpForm.unitPrice) || 0) * (Number(cpForm.qty) || 1);
      if (!cpForm.label.trim() || total <= 0) return;
      addDailyExpense({
        date: selectedDate,
        kind: "CHECKPOINT",
        checkpointZone: cpForm.checkpointZone,
        label: cpForm.label.trim(),
        unitPrice: Number(cpForm.unitPrice) || 0,
        qty: Number(cpForm.qty) || 1,
        amount: total,
        note: cpForm.note.trim() || undefined,
      });
      setCpForm((p) => ({ ...p, qty: 1, note: "" }));
    } else {
      if (!pettyForm.label.trim() || !pettyForm.amount) return;
      addDailyExpense({
        date: selectedDate,
        kind: entryMode,
        label: pettyForm.label.trim(),
        amount: Number(pettyForm.amount) || 0,
        note: pettyForm.note.trim() || undefined,
      });
      setPettyForm({
        label:
          entryMode === "PETTY_IN"
            ? "เงินโอนเติมจากสำนักงานใหญ่"
            : "ค่าใช้จ่ายออฟฟิศ",
        amount: 0,
        note: "",
      });
    }
  };

  const handleExportCsv = () => {
    const header = ["วันที่", "หมวด", "รถ/คนขับ/จุด", "รายการ", "จำนวนเงิน (บาท)", "หมายเหตุ"];
    const lines = [
      header.join(","),
      ...dayEntries.map((r: DailyExpenseEntry) =>
        [
          r.date,
          r.kind,
          `"${r.driver || r.tractor || r.checkpointZone || ""}"`,
          `"${r.label || (r.kind === "FUEL" ? `เติมน้ำมัน ${r.liters} ลิตร` : "โอนคนรถ")}"`,
          r.amount,
          `"${r.note || ""}"`,
        ].join(",")
      ),
    ];
    const blob = new Blob(["\uFEFF" + lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `daily-expenses-${selectedDate}.csv`;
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
    <div className="max-w-[1700px] mx-auto space-y-5">
      {/* Header + Date Stepper */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            💵 4.0 สมุดค่าใช้จ่ายประจำวัน &amp; เงินสดย่อย
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            แทนไฟล์ Excel 31 แท็บ — เลื่อนวันด้วยปุ่ม `- / +` ยอดเงินสดย่อยยกมา–ยกไปคำนวณต่อเนื่องข้ามวันอัตโนมัติ
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 shadow-sm">
            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftIso(d, -1))}
              className="h-7 w-7 rounded-full bg-[#1976d2] hover:bg-[#1565c0] text-white inline-flex items-center justify-center"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="text-xs sm:text-sm font-bold text-slate-800 px-1 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftIso(d, 1))}
              className="h-7 w-7 rounded-full bg-[#1976d2] hover:bg-[#1565c0] text-white inline-flex items-center justify-center"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-sm"
          >
            <Download className="h-4 w-4" />
            Export (.csv)
          </button>
        </div>
      </div>

      {/* 4 Daily KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>ค่าน้ำมันวันนี้ ({sumFuelLiters.toFixed(1)} ลิตร)</span>
            <Fuel className="h-4 w-4 text-orange-500" />
          </div>
          <div className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
            ฿{formatMoney(sumFuelCost)}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>เงินโอนคนรถ (6 หมวด)</span>
            <Banknote className="h-4 w-4 text-cyan-600" />
          </div>
          <div className="text-xl font-bold text-[#195c72] mt-1 tabular-nums">
            ฿{formatMoney(sumDriverCash)}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>ค่าด่าน / หน้าท่าวันนี้</span>
            <Anchor className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="text-xl font-bold text-indigo-700 mt-1 tabular-nums">
            ฿{formatMoney(sumCheckpoint)}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-emerald-800">
            <span>เงินสดย่อยคงเหลือยกไป</span>
            <Wallet className="h-4 w-4 text-emerald-600" />
          </div>
          <div
            className={`text-xl font-extrabold mt-1 tabular-nums ${
              closingBalance >= 0 ? "text-emerald-700" : "text-rose-600"
            }`}
          >
            ฿{formatMoney(closingBalance)}
          </div>
        </div>
      </div>

      {/* Quick Entry Bar */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3"
      >
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { key: "DRIVER_CASH", label: "💵 โอนเงินคนรถ (6 หมวด)" },
              { key: "FUEL", label: "⛽ บันทึกเติมน้ำมัน" },
              { key: "CHECKPOINT", label: "⚓ ค่าด่าน / หน้าท่า" },
              { key: "PETTY_IN", label: "➕ เงินเข้า (โอนเติม)" },
              { key: "PETTY_OUT", label: "➖ รายจ่ายออฟฟิศ" },
            ] as const
          ).map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => setEntryMode(m.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                entryMode === m.key
                  ? "bg-[#195c72] text-white border-[#195c72]"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {entryMode === "FUEL" && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 items-end">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                ทะเบียนรถ *
              </label>
              <input
                list="daily-vehicles-list"
                required
                value={fuelForm.tractor}
                onChange={(e) =>
                  setFuelForm((p) => ({ ...p, tractor: e.target.value }))
                }
                placeholder="เช่น 70-1234"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                จำนวนลิตร
              </label>
              <input
                type="number"
                step="0.1"
                value={fuelForm.liters || ""}
                onChange={(e) =>
                  setFuelForm((p) => ({ ...p, liters: Number(e.target.value) }))
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                ยอดเงิน (บาท) *
              </label>
              <input
                type="number"
                step="0.01"
                required
                value={fuelForm.amount || ""}
                onChange={(e) =>
                  setFuelForm((p) => ({ ...p, amount: Number(e.target.value) }))
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                หมายเหตุ/ปั๊ม
              </label>
              <input
                value={fuelForm.note}
                onChange={(e) =>
                  setFuelForm((p) => ({ ...p, note: e.target.value }))
                }
                placeholder="ปตท. แหลมฉบัง"
                className={inputCls}
              />
            </div>
            <button
              type="submit"
              className="py-2 rounded-lg bg-[#1976d2] hover:bg-[#1565c0] text-white text-xs font-bold"
            >
              + บันทึกน้ำมัน
            </button>
          </div>
        )}

        {entryMode === "DRIVER_CASH" && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 items-end">
              <div className="col-span-2">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  คนขับรถ *
                </label>
                <input
                  list="daily-drivers-list"
                  required
                  value={driverForm.driver}
                  onChange={(e) =>
                    setDriverForm((p) => ({ ...p, driver: e.target.value }))
                  }
                  placeholder="เลือกหรือพิมพ์ชื่อ พขร."
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  เที่ยวไทย
                </label>
                <input
                  type="number"
                  value={driverForm.thaiTrip || ""}
                  onChange={(e) =>
                    setDriverForm((p) => ({
                      ...p,
                      thaiTrip: Number(e.target.value),
                    }))
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  เที่ยวลาว/ข้ามแดน
                </label>
                <input
                  type="number"
                  value={driverForm.laosTrip || ""}
                  onChange={(e) =>
                    setDriverForm((p) => ({
                      ...p,
                      laosTrip: Number(e.target.value),
                    }))
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  ตกค้าง
                </label>
                <input
                  type="number"
                  value={driverForm.detention || ""}
                  onChange={(e) =>
                    setDriverForm((p) => ({
                      ...p,
                      detention: Number(e.target.value),
                    }))
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  ทางด่วน
                </label>
                <input
                  type="number"
                  value={driverForm.toll || ""}
                  onChange={(e) =>
                    setDriverForm((p) => ({ ...p, toll: Number(e.target.value) }))
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  คืนตู้/ปั่นไฟ
                </label>
                <input
                  type="number"
                  value={driverForm.returnGenset || ""}
                  onChange={(e) =>
                    setDriverForm((p) => ({
                      ...p,
                      returnGenset: Number(e.target.value),
                    }))
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  อื่นๆ
                </label>
                <input
                  type="number"
                  value={driverForm.other || ""}
                  onChange={(e) =>
                    setDriverForm((p) => ({ ...p, other: Number(e.target.value) }))
                  }
                  className={inputCls}
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-[#1976d2] hover:bg-[#1565c0] text-white text-xs font-bold"
              >
                + บันทึกเงินโอนคนรถ
              </button>
            </div>
          </div>
        )}

        {entryMode === "CHECKPOINT" && (
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 items-end">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                ด่าน / ท่าเรือ
              </label>
              <select
                value={cpForm.checkpointZone}
                onChange={(e) =>
                  setCpForm((p) => ({ ...p, checkpointZone: e.target.value }))
                }
                className={inputCls}
              >
                <option value="ท่าเรือแหลมฉบัง">ท่าเรือแหลมฉบัง</option>
                <option value="ด่านนครพนม">ด่านนครพนม</option>
                <option value="ด่านมุกดาหาร">ด่านมุกดาหาร</option>
                <option value="ด่านหนองคาย/เชียงของ">ด่านหนองคาย/เชียงของ</option>
              </select>
            </div>
            <div className="col-span-2">
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                รายการค่าใช้จ่าย *
              </label>
              <select
                value={cpForm.label}
                onChange={(e) => {
                  const found = CHECKPOINT_PRESETS.find(
                    (c) => c.label === e.target.value
                  );
                  setCpForm((p) => ({
                    ...p,
                    label: e.target.value,
                    unitPrice: found ? found.unitPrice : p.unitPrice,
                  }));
                }}
                className={inputCls}
              >
                {CHECKPOINT_PRESETS.map((c) => (
                  <option key={c.label} value={c.label}>
                    {c.label} (฿{c.unitPrice})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                ราคา/หน่วย
              </label>
              <input
                type="number"
                value={cpForm.unitPrice}
                onChange={(e) =>
                  setCpForm((p) => ({ ...p, unitPrice: Number(e.target.value) }))
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                จำนวน
              </label>
              <input
                type="number"
                min={1}
                value={cpForm.qty}
                onChange={(e) =>
                  setCpForm((p) => ({ ...p, qty: Number(e.target.value) }))
                }
                className={inputCls}
              />
            </div>
            <button
              type="submit"
              className="py-2 rounded-lg bg-[#1976d2] hover:bg-[#1565c0] text-white text-xs font-bold"
            >
              + บันทึก (฿{formatMoney(cpForm.unitPrice * cpForm.qty)})
            </button>
          </div>
        )}

        {(entryMode === "PETTY_IN" || entryMode === "PETTY_OUT") && (
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                รายการ *
              </label>
              <input
                required
                value={pettyForm.label}
                onChange={(e) =>
                  setPettyForm((p) => ({ ...p, label: e.target.value }))
                }
                placeholder={
                  entryMode === "PETTY_IN"
                    ? "เช่น เงินโอนเติมจากสำนักงานใหญ่"
                    : "เช่น ค่าน้ำออฟฟิศ / ค่าเอกสาร"
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                จำนวนเงิน (บาท) *
              </label>
              <input
                type="number"
                step="0.01"
                required
                value={pettyForm.amount || ""}
                onChange={(e) =>
                  setPettyForm((p) => ({ ...p, amount: Number(e.target.value) }))
                }
                className={inputCls}
              />
            </div>
            <button
              type="submit"
              className={`py-2 rounded-lg text-white text-xs font-bold ${
                entryMode === "PETTY_IN"
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : "bg-rose-600 hover:bg-rose-700"
              }`}
            >
              {entryMode === "PETTY_IN" ? "+ บันทึกเงินเข้า" : "+ บันทึกเงินออก"}
            </button>
          </div>
        )}

        <datalist id="daily-vehicles-list">
          {state.masters.vehicles.map((v) => (
            <option key={v.id} value={v.plateNo || v.name} />
          ))}
        </datalist>
        <datalist id="daily-drivers-list">
          {state.masters.drivers.map((d) => (
            <option key={d.id} value={d.name} />
          ))}
        </datalist>
      </form>

      {/* Bottom 2-Column Layout: Left = Driver/Fuel/Checkpoint Table, Right = Petty Cash Ledger */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left 7 cols: Today's Entries */}
        <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-[#bfe3fb] text-slate-900 font-bold text-sm flex items-center justify-between">
            <span>รายการประจำวันที่ {formatThaiDate(selectedDate)}</span>
            <span className="text-xs">
              รวมต้นทุนดำเนินงาน: ฿{formatMoney(grandOperatingCost)}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <tr>
                  <th className="px-3 py-2.5">หมวด</th>
                  <th className="px-3 py-2.5">รถ / คนขับ / จุด</th>
                  <th className="px-3 py-2.5">รายละเอียด</th>
                  <th className="px-3 py-2.5 text-right">จำนวนเงิน</th>
                  <th className="px-2 py-2.5 text-center">ลบ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dayEntries.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-10 text-center text-slate-400"
                    >
                      ยังไม่มีรายการของวันที่ {formatThaiDate(selectedDate)}
                    </td>
                  </tr>
                ) : (
                  dayEntries.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                            r.kind === "FUEL"
                              ? "bg-orange-100 text-orange-800"
                              : r.kind === "DRIVER_CASH"
                              ? "bg-cyan-100 text-[#195c72]"
                              : r.kind === "CHECKPOINT"
                              ? "bg-indigo-100 text-indigo-800"
                              : r.kind === "PETTY_IN"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-rose-100 text-rose-800"
                          }`}
                        >
                          {r.kind === "FUEL"
                            ? "น้ำมัน"
                            : r.kind === "DRIVER_CASH"
                            ? "โอนคนรถ"
                            : r.kind === "CHECKPOINT"
                            ? "ค่าด่าน/ท่า"
                            : r.kind === "PETTY_IN"
                            ? "เงินเข้า"
                            : "รายจ่ายออฟฟิศ"}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-slate-900 whitespace-nowrap">
                        {r.driver || r.tractor || r.checkpointZone || "ออฟฟิศ"}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        {r.kind === "FUEL"
                          ? `${r.liters || 0} ลิตร${r.note ? ` • ${r.note}` : ""}`
                          : r.kind === "DRIVER_CASH"
                          ? [
                              r.thaiTrip ? `ไทย ฿${r.thaiTrip}` : "",
                              r.laosTrip ? `ลาว ฿${r.laosTrip}` : "",
                              r.detention ? `ตกค้าง ฿${r.detention}` : "",
                              r.toll ? `ทางด่วน ฿${r.toll}` : "",
                              r.returnGenset ? `คืนตู้/ปั่นไฟ ฿${r.returnGenset}` : "",
                              r.other ? `อื่นๆ ฿${r.other}` : "",
                            ]
                              .filter(Boolean)
                              .join(" · ")
                          : r.kind === "CHECKPOINT"
                          ? `${r.label} (${r.unitPrice} × ${r.qty})`
                          : r.label}
                      </td>
                      <td className="px-3 py-2.5 text-right font-bold tabular-nums whitespace-nowrap">
                        {r.kind === "PETTY_IN" ? (
                          <span className="text-emerald-700">
                            +฿{formatMoney(r.amount)}
                          </span>
                        ) : (
                          <span className="text-slate-900">
                            ฿{formatMoney(r.amount)}
                          </span>
                        )}
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        <button
                          type="button"
                          onClick={() => deleteDailyExpense(r.id)}
                          className="p-1 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right 5 cols: Petty Cash Running Ledger (บัญชีเงินสดย่อย ยกมา/ยกไป) */}
        <div className="xl:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3.5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <div className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
              <Wallet className="h-4 w-4 text-emerald-600" />
              สมุดบัญชีเงินสดย่อย ({formatThaiDate(selectedDate)})
            </div>
            <div className="flex items-center gap-1 text-[11px]">
              <span className="text-slate-400">ตั้งต้น:</span>
              <input
                type="number"
                value={openingInput}
                onChange={(e) => setOpeningInput(e.target.value)}
                onBlur={() => setPettyCashOpening(Number(openingInput) || 0)}
                className="w-24 rounded border border-slate-200 px-1.5 py-0.5 text-right font-mono font-bold"
              />
            </div>
          </div>

          <div className="space-y-2 text-xs sm:text-sm">
            <div className="flex justify-between py-1.5 px-3 rounded-lg bg-slate-50 font-bold text-slate-800">
              <span>คงเหลือยกมา (จากวันก่อน)</span>
              <span className="tabular-nums">฿{formatMoney(openingBalance)}</span>
            </div>

            <div className="flex justify-between py-1.5 px-3 rounded-lg bg-emerald-50/70 text-emerald-800">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <ArrowDownCircle className="h-4 w-4" /> เงินเข้า (โอนเติมวันนี้)
              </span>
              <span className="font-bold tabular-nums">
                +฿{formatMoney(sumPettyIn)}
              </span>
            </div>

            <div className="space-y-1 pl-2 border-l-2 border-rose-200 text-xs">
              <div className="flex justify-between py-1 px-2 text-slate-700">
                <span className="inline-flex items-center gap-1">
                  <ArrowUpCircle className="h-3.5 w-3.5 text-rose-500" /> โอนคนรถ
                </span>
                <span className="font-semibold tabular-nums">
                  -฿{formatMoney(sumDriverCash)}
                </span>
              </div>
              <div className="flex justify-between py-1 px-2 text-slate-700">
                <span className="inline-flex items-center gap-1">
                  <ArrowUpCircle className="h-3.5 w-3.5 text-rose-500" /> ค่าด่าน / หน้าท่า
                </span>
                <span className="font-semibold tabular-nums">
                  -฿{formatMoney(sumCheckpoint)}
                </span>
              </div>
              <div className="flex justify-between py-1 px-2 text-slate-700">
                <span className="inline-flex items-center gap-1">
                  <ArrowUpCircle className="h-3.5 w-3.5 text-rose-500" /> รายจ่ายออฟฟิศ
                </span>
                <span className="font-semibold tabular-nums">
                  -฿{formatMoney(sumPettyOut)}
                </span>
              </div>
            </div>

            <div className="flex justify-between py-2.5 px-3 rounded-xl bg-emerald-700 text-white font-extrabold text-sm">
              <span>คงเหลือยกไปวันพรุ่งนี้</span>
              <span className="tabular-nums">฿{formatMoney(closingBalance)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
