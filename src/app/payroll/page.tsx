"use client";

import React, { useMemo, useState } from "react";
import {
  Wallet,
  Printer,
  Download,
  Users,
  X,
  CreditCard,
} from "lucide-react";
import { useTMS } from "@/components/TMSProvider";
import { MonthlyTripMatrixPanel } from "@/components/MonthlyTripMatrixPanel";
import { DEPARTMENT_ROLES } from "@/types/tms";
import { formatMoney, formatThaiDate, todayISO } from "@/lib/calculations";

interface DriverTripLine {
  bookingId: string;
  containerNo: string;
  customer: string;
  role: string;
  date: string;
  fee: number;
  allowance: number;
}

interface DriverPayrollRow {
  driverId: string;
  employeeCode: string;
  name: string;
  bankName: string;
  bankAccountNo: string;
  baseSalary: number;
  lines: DriverTripLine[];
  totalTripFee: number;
  totalAllowance: number;
}

export default function DriverPayrollPage() {
  const { state, ready } = useTMS();
  const [adjustments, setAdjustments] = useState<
    Record<string, { bonus: number; deduction: number }>
  >({});
  const [slipTarget, setSlipTarget] = useState<DriverPayrollRow | null>(null);

  const rows = useMemo<DriverPayrollRow[]>(() => {
    const map = new Map<string, DriverPayrollRow>();

    for (const d of state.masters.drivers) {
      map.set(d.name, {
        driverId: d.id,
        employeeCode: d.employeeCode || "—",
        name: d.name,
        bankName: d.bankName || "—",
        bankAccountNo: d.bankAccountNo || "—",
        baseSalary: Number(d.baseSalary || 0),
        lines: [],
        totalTripFee: 0,
        totalAllowance: 0,
      });
    }

    const ensureRow = (name: string) => {
      if (!map.has(name)) {
        map.set(name, {
          driverId: name,
          employeeCode: "—",
          name,
          bankName: "—",
          bankAccountNo: "—",
          baseSalary: 0,
          lines: [],
          totalTripFee: 0,
          totalAllowance: 0,
        });
      }
      return map.get(name)!;
    };

    for (const job of state.jobs) {
      for (const c of job.containers) {
        if (c.isSubcontract) continue; // แยกรถร่วม Subcontract ไปตารางเจ้าหนี้รถร่วม (หัก 1%)
        if (c.legs && c.legs.length > 0) {
          for (const leg of c.legs) {
            if (!leg.driver) continue;
            const row = ensureRow(leg.driver);
            const fee = Number(leg.driverFee || 0);
            const allowance = Number(leg.allowance || 0);
            row.lines.push({
              bookingId: job.id,
              containerNo: c.number || "ตู้",
              customer: job.customer,
              role: leg.role,
              date: leg.startAt?.slice(0, 10) || c.returnDate || job.plannedPickup || "",
              fee,
              allowance,
            });
            row.totalTripFee += fee;
            row.totalAllowance += allowance;
          }
        } else if (c.driver) {
          const row = ensureRow(c.driver);
          const fee = Number(c.cost?.driverFee || 0);
          row.lines.push({
            bookingId: job.id,
            containerNo: c.number || "ตู้",
            customer: job.customer,
            role: "วิ่งเต็มเที่ยว",
            date: c.returnDate || c.pickup?.slice(0, 10) || job.plannedPickup || "",
            fee,
            allowance: 0,
          });
          row.totalTripFee += fee;
        }
      }
    }

    return Array.from(map.values()).sort((a, b) =>
      a.employeeCode.localeCompare(b.employeeCode, "th")
    );
  }, [state.masters.drivers, state.jobs]);

  const getAdj = (name: string) =>
    adjustments[name] || { bonus: 0, deduction: 0 };

  const setAdj = (
    name: string,
    key: "bonus" | "deduction",
    val: number
  ) => {
    setAdjustments((prev) => ({
      ...prev,
      [name]: { ...getAdj(name), [key]: val },
    }));
  };

  const grandTotals = useMemo(() => {
    let base = 0;
    let trip = 0;
    let net = 0;
    for (const r of rows) {
      const adj = getAdj(r.name);
      base += r.baseSalary;
      trip += r.totalTripFee + r.totalAllowance;
      net +=
        r.baseSalary +
        r.totalTripFee +
        r.totalAllowance +
        adj.bonus -
        adj.deduction;
    }
    return { base, trip, net };
  }, [rows, adjustments]);

  const officeRows = useMemo<DriverPayrollRow[]>(() => {
    return (state.users || [])
      .filter((u) => u.role !== "driver" && u.active)
      .map((u) => ({
        driverId: u.id,
        employeeCode: u.employeeCode,
        name: `${u.name} (${DEPARTMENT_ROLES[u.role]?.shortLabel || u.role})`,
        bankName: u.bankName || "—",
        bankAccountNo: u.bankAccountNo || "—",
        baseSalary: Number(u.baseSalary || 0),
        lines: [],
        totalTripFee: 0,
        totalAllowance: 0,
      }))
      .sort((a, b) => a.employeeCode.localeCompare(b.employeeCode, "th"));
  }, [state.users]);

  const subcontractRows = useMemo(() => {
    const map = new Map<
      string,
      { vendor: string; trips: number; gross: number; wht1: number; net: number }
    >();
    for (const job of state.jobs) {
      for (const c of job.containers) {
        if (!c.isSubcontract) continue;
        const vendor = c.subcontractName?.trim() || "รถร่วม (ไม่ระบุชื่อ)";
        const gross = Number(c.subcontractCost || 0);
        const curr = map.get(vendor) || {
          vendor,
          trips: 0,
          gross: 0,
          wht1: 0,
          net: 0,
        };
        curr.trips += 1;
        curr.gross += gross;
        curr.wht1 = curr.gross * 0.01;
        curr.net = curr.gross - curr.wht1;
        map.set(vendor, curr);
      }
    }
    return Array.from(map.values()).sort((a, b) => b.gross - a.gross);
  }, [state.jobs]);

  const exportPayrollCSV = () => {
    const headers = [
      "รหัสพนักงาน",
      "ชื่อพนักงานขับรถ",
      "ธนาคาร",
      "เลขบัญชี",
      "จำนวนเที่ยว/ขา",
      "เงินเดือนฐาน",
      "รวมค่าเที่ยว+เบี้ยเลี้ยง",
      "โบนัส/บวกเพิ่ม",
      "รายการหัก",
      "ยอดโอนสุทธิ",
    ];
    const body = rows.map((r) => {
      const adj = getAdj(r.name);
      const net =
        r.baseSalary +
        r.totalTripFee +
        r.totalAllowance +
        adj.bonus -
        adj.deduction;
      return [
        r.employeeCode,
        r.name,
        r.bankName,
        r.bankAccountNo,
        String(r.lines.length),
        r.baseSalary.toFixed(2),
        (r.totalTripFee + r.totalAllowance).toFixed(2),
        adj.bonus.toFixed(2),
        adj.deduction.toFixed(2),
        net.toFixed(2),
      ];
    });
    const csv =
      "\uFEFF" +
      [headers, ...body]
        .map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
        .join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `driver-payroll-${todayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!ready) {
    return (
      <div className="py-16 text-center text-slate-500 text-sm">
        กำลังคำนวณค่าเที่ยวและเงินเดือน พขร....
      </div>
    );
  }

  const companyName =
    state.companyProfile?.name || "บริษัท ทรัค ทีเอ็มเอส ทรานสปอร์ต จำกัด";

  return (
    <div className="space-y-5">
      <div className={slipTarget ? "no-print space-y-5" : "space-y-5"}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              สรุปค่าเที่ยว & เงินเดือนคนขับ (Driver Payroll)
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              ดึงยอดค่าเที่ยวจากทุกขาวิ่ง (รวมทอยตู้ / วิ่งยาว / มือ 1+มือ 2 / สลับหัวฉุกเฉิน) พร้อมพิมพ์สลิป A4 และ Export โอนเงิน
            </p>
          </div>
          <button
            type="button"
            onClick={exportPayrollCSV}
            className="shrink-0 whitespace-nowrap inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold shadow-sm"
          >
            <Download className="h-4 w-4 shrink-0" />
            Export Excel โอนเงิน (.csv)
          </button>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>จำนวน พขร. ในงวด</span>
              <Users className="h-4 w-4 text-cyan-700" />
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1 tms-kpi-value">
              {rows.length}{" "}
              <span className="text-xs font-normal text-slate-500">คน</span>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>รวมค่าเที่ยว & เบี้ยเลี้ยงทั้งหมด</span>
              <Wallet className="h-4 w-4 text-amber-600" />
            </div>
            <div className="text-xl font-bold text-amber-700 mt-1 tms-kpi-value">
              ฿{formatMoney(grandTotals.trip)}
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>ยอดโอนสุทธิรวมทั้งบริษัท</span>
              <CreditCard className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="text-xl font-bold text-emerald-700 mt-1 tms-kpi-value">
              ฿{formatMoney(grandTotals.net)}
            </div>
          </div>
        </div>

        {/* Monthly 1-31 Driver Trip Matrix (with Leave "ล" & Avg Daily Pay) */}
        <MonthlyTripMatrixPanel />

        {/* Payroll Table */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-3">พนักงานขับรถ / บัญชี</th>
                  <th className="px-3 py-3 text-center">เที่ยว/ขา</th>
                  <th className="px-3 py-3 text-right">เงินเดือนฐาน</th>
                  <th className="px-3 py-3 text-right">ค่าเที่ยว+เบี้ยเลี้ยง</th>
                  <th className="px-3 py-3 text-right w-28">โบนัส/บวก (+)</th>
                  <th className="px-3 py-3 text-right w-28">เบิกล่วงหน้า/หัก (−)</th>
                  <th className="px-4 py-3 text-right">ยอดโอนสุทธิ</th>
                  <th className="px-4 py-3 text-right">สลิป A4</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => {
                  const adj = getAdj(r.name);
                  const net =
                    r.baseSalary +
                    r.totalTripFee +
                    r.totalAllowance +
                    adj.bonus -
                    adj.deduction;
                  return (
                    <tr key={r.name} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900 text-sm">
                          {r.name}{" "}
                          <span className="font-mono text-[11px] font-normal text-slate-500">
                            ({r.employeeCode})
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {r.bankName} · {r.bankAccountNo}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-center font-bold">
                        {r.lines.length}
                      </td>
                      <td className="px-3 py-3 text-right">
                        ฿{formatMoney(r.baseSalary)}
                      </td>
                      <td className="px-3 py-3 text-right font-semibold text-[#195c72]">
                        ฿{formatMoney(r.totalTripFee + r.totalAllowance)}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <input
                          type="number"
                          min={0}
                          step="50"
                          value={adj.bonus}
                          onChange={(e) =>
                            setAdj(r.name, "bonus", Number(e.target.value))
                          }
                          className="w-24 text-right rounded border border-slate-300 px-2 py-1 text-xs"
                        />
                      </td>
                      <td className="px-3 py-3 text-right">
                        <input
                          type="number"
                          min={0}
                          step="50"
                          value={adj.deduction}
                          onChange={(e) =>
                            setAdj(r.name, "deduction", Number(e.target.value))
                          }
                          className="w-24 text-right rounded border border-slate-300 px-2 py-1 text-xs text-rose-700"
                        />
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-sm text-emerald-700">
                        ฿{formatMoney(net)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSlipTarget(r)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          สลิป
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Office Staff Payroll Table */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between flex-wrap gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                เงินเดือนพนักงานออฟฟิศ (Office Staff — รันรหัสตามแผนก ADM / SLS / DSP / FLT / ACC / HR / IT)
              </h2>
              <p className="text-[11px] text-slate-500">
                ดึงจากทะเบียนพนักงานในเมนู ไอที & ระบบ (ตั้งค่าเงินเดือนและเลขบัญชีได้ในหน้า /it)
              </p>
            </div>
            <span className="text-xs font-bold text-[#195c72]">
              {officeRows.length} คน · รวมสุทธิ ฿
              {formatMoney(
                officeRows.reduce((s, r) => {
                  const adj = getAdj(r.name);
                  return s + r.baseSalary + adj.bonus - adj.deduction;
                }, 0)
              )}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">รหัส / พนักงานออฟฟิศ</th>
                  <th className="px-4 py-2.5">บัญชีรับเงิน</th>
                  <th className="px-4 py-2.5 text-right">เงินเดือนฐาน</th>
                  <th className="px-4 py-2.5 text-right">โบนัส / OT (+)</th>
                  <th className="px-4 py-2.5 text-right">หัก ปกส./อื่น (−)</th>
                  <th className="px-4 py-2.5 text-right">ยอดโอนสุทธิ</th>
                  <th className="px-4 py-2.5 text-right">สลิป A4</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {officeRows.map((r) => {
                  const adj = getAdj(r.name);
                  const net = r.baseSalary + adj.bonus - adj.deduction;
                  return (
                    <tr key={r.driverId} className="hover:bg-slate-50/60">
                      <td className="px-4 py-2.5">
                        <div className="font-bold text-slate-900">{r.name}</div>
                        <div className="text-xs font-mono text-slate-500">
                          {r.employeeCode}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-600">
                        <div>{r.bankName}</div>
                        <div className="font-mono text-slate-500">
                          {r.bankAccountNo}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        ฿{formatMoney(r.baseSalary)}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <input
                          type="number"
                          min={0}
                          value={adj.bonus || ""}
                          placeholder="0"
                          onChange={(e) =>
                            setAdj(r.name, "bonus", Number(e.target.value))
                          }
                          className="w-24 text-right rounded border border-slate-300 px-2 py-1 text-xs"
                        />
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <input
                          type="number"
                          min={0}
                          value={adj.deduction || ""}
                          placeholder="0"
                          onChange={(e) =>
                            setAdj(r.name, "deduction", Number(e.target.value))
                          }
                          className="w-24 text-right rounded border border-slate-300 px-2 py-1 text-xs text-rose-700"
                        />
                      </td>
                      <td className="px-4 py-2.5 text-right font-bold text-sm text-emerald-700">
                        ฿{formatMoney(net)}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => setSlipTarget(r)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          สลิป
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Subcontract / Outsource AP Summary (WHT 1% per RD Order TP 104/2544) */}
        <div className="bg-white rounded-2xl border border-amber-200 overflow-hidden shadow-sm">
          <div className="px-5 py-3.5 border-b border-amber-100 bg-amber-50/50 flex items-center justify-between flex-wrap gap-2">
            <div>
              <h2 className="text-sm font-bold text-amber-950">
                สรุปเจ้าหนี้รถร่วม / Subcontract (หัก ณ ที่จ่าย 1% ตามคำสั่ง ท.ป.104/2544)
              </h2>
              <p className="text-[11px] text-amber-800">
                ดึงอัตโนมัติจากตู้ที่ติ๊กโหมด &quot;จ้างรถร่วม&quot; แยกออกจากเงินเดือนพนักงานขับรถประจำ
              </p>
            </div>
            <span className="text-xs font-bold text-amber-900">
              {subcontractRows.length} เจ้า · รวมโอนสุทธิ ฿
              {formatMoney(subcontractRows.reduce((s, r) => s + r.net, 0))}
            </span>
          </div>
          {subcontractRows.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              ยังไม่มีรายการจ้างรถร่วม (Subcontract) ในระบบ — สามารถติ๊กเลือกได้ที่หน้าปล่อยงานตู้
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">ชื่อบริษัทรถร่วม / เจ้าของรถ</th>
                    <th className="px-4 py-2.5 text-center">จำนวนตู้</th>
                    <th className="px-4 py-2.5 text-right">ค่าจ้างรวม (ยกเว้น VAT)</th>
                    <th className="px-4 py-2.5 text-right text-rose-700">หัก ณ ที่จ่าย 1%</th>
                    <th className="px-4 py-2.5 text-right text-emerald-700">ยอดโอนสุทธิ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {subcontractRows.map((sub) => (
                    <tr key={sub.vendor}>
                      <td className="px-4 py-2.5 font-semibold text-slate-900">
                        {sub.vendor}
                      </td>
                      <td className="px-4 py-2.5 text-center text-xs font-bold">
                        {sub.trips} ตู้
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        ฿{formatMoney(sub.gross)}
                      </td>
                      <td className="px-4 py-2.5 text-right text-rose-700">
                        −฿{formatMoney(sub.wht1)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-bold text-emerald-700">
                        ฿{formatMoney(sub.net)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* A4 Payslip Preview Modal */}
      {slipTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 print:static print:bg-white print:p-0 print:block">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden print:max-w-none print:max-h-none print:shadow-none print:rounded-none">
            <div className="no-print px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="font-bold text-slate-900 text-sm">
                สลิปเงินเดือน & ค่าเที่ยว — {slipTarget.name}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#195c72] text-white text-xs font-semibold"
                >
                  <Printer className="h-4 w-4" />
                  พิมพ์สลิป A4 / PDF
                </button>
                <button
                  type="button"
                  onClick={() => setSlipTarget(null)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="p-7 overflow-y-auto text-slate-900 text-xs space-y-4 print:p-0">
              <div className="border-b-2 border-slate-900 pb-3 flex items-end justify-between">
                <div>
                  <div className="font-semibold text-slate-600">{companyName}</div>
                  <h2 className="text-xl font-bold">
                    ใบแจ้งยอดเงินเดือนและค่าเที่ยว (PAYSLIP)
                  </h2>
                </div>
                <div className="text-right">
                  <div>วันที่พิมพ์: {formatThaiDate(todayISO())}</div>
                  <div>รหัส: {slipTarget.employeeCode}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 border border-slate-300 rounded-lg p-3">
                <div>
                  <strong>ชื่อ–นามสกุล:</strong> {slipTarget.name}
                </div>
                <div>
                  <strong>บัญชีรับโอน:</strong> {slipTarget.bankName} ({slipTarget.bankAccountNo})
                </div>
              </div>

              {/* Trip breakdown */}
              <div>
                <div className="font-bold mb-1">รายละเอียดเที่ยววิ่ง / ขาวิ่ง ({slipTarget.lines.length} รายการ)</div>
                <table className="w-full border-collapse border border-slate-800">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-800">
                      <th className="p-1.5 text-left border-r border-slate-400">บุ๊กกิ้ง / ตู้</th>
                      <th className="p-1.5 text-left border-r border-slate-400">บทบาท / ลูกค้า</th>
                      <th className="p-1.5 text-right w-28">ค่าเที่ยว+เบี้ยเลี้ยง</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-300">
                    {slipTarget.lines.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="p-3 text-center text-slate-400">
                          ไม่มีรายการเที่ยววิ่งในงวดนี้
                        </td>
                      </tr>
                    ) : (
                      slipTarget.lines.map((l, i) => (
                        <tr key={i}>
                          <td className="p-1.5 border-r border-slate-300">
                            {l.bookingId} · {l.containerNo}
                          </td>
                          <td className="p-1.5 border-r border-slate-300">
                            [{l.role}] {l.customer}
                          </td>
                          <td className="p-1.5 text-right font-semibold">
                            ฿{formatMoney(l.fee + l.allowance)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Summary */}
              {(() => {
                const adj = getAdj(slipTarget.name);
                const net =
                  slipTarget.baseSalary +
                  slipTarget.totalTripFee +
                  slipTarget.totalAllowance +
                  adj.bonus -
                  adj.deduction;
                return (
                  <div className="ml-auto max-w-xs border border-slate-800 rounded-lg p-3 space-y-1">
                    <div className="flex justify-between">
                      <span>เงินเดือนฐาน</span>
                      <span>฿{formatMoney(slipTarget.baseSalary)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>รวมค่าเที่ยว & เบี้ยเลี้ยง</span>
                      <span>
                        ฿{formatMoney(slipTarget.totalTripFee + slipTarget.totalAllowance)}
                      </span>
                    </div>
                    <div className="flex justify-between text-emerald-700">
                      <span>โบนัส / บวกเพิ่ม</span>
                      <span>+฿{formatMoney(adj.bonus)}</span>
                    </div>
                    <div className="flex justify-between text-rose-700">
                      <span>เบิกล่วงหน้า / หัก</span>
                      <span>−฿{formatMoney(adj.deduction)}</span>
                    </div>
                    <div className="flex justify-between border-t border-slate-800 pt-1.5 text-sm font-bold">
                      <span>ยอดโอนสุทธิ</span>
                      <span>฿{formatMoney(net)}</span>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
