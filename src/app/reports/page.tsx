"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { Download, TrendingUp, Wallet, Truck, Fuel } from "lucide-react";
import { useTMS } from "@/components/TMSProvider";
import {
  buildBookingsCSV,
  calcPendingReimbursable,
  calculateTripCost,
  formatMoney,
  formatThaiDate,
  todayISO,
} from "@/lib/calculations";

export default function ReportsPage() {
  const { state, ready } = useTMS();

  const rows = useMemo(() => {
    return state.jobs.flatMap((job) =>
      job.containers.map((c) => {
        const calc = calculateTripCost(c.cost, job.freightRate, {
          isSubcontract: c.isSubcontract,
          subcontractCost: c.subcontractCost,
        });
        const pending = calcPendingReimbursable(c.expenses || []);
        return {
          bookingId: job.id,
          customer: job.customer,
          tripId: c.id,
          containerNo: c.number || "(ยังไม่ระบุเบอร์ตู้)",
          stage: c.stage,
          driver: c.driver || "—",
          returnDate: c.returnDate,
          calc,
          pending,
        };
      })
    );
  }, [state.jobs]);

  const totals = useMemo(() => {
    return rows.reduce(
      (acc, r) => ({
        revenue: acc.revenue + r.calc.revenue,
        fuelCost: acc.fuelCost + r.calc.fuelCost,
        totalCost: acc.totalCost + r.calc.totalCost,
        netProfit: acc.netProfit + r.calc.netProfit,
        pending: acc.pending + r.pending,
      }),
      { revenue: 0, fuelCost: 0, totalCost: 0, netProfit: 0, pending: 0 }
    );
  }, [rows]);

  const handleExportCSV = () => {
    const csv = buildBookingsCSV(state.jobs);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `truck-tms-report-${todayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!ready) {
    return <div className="py-16 text-center text-slate-500 text-sm">กำลังโหลด...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            รายงานสรุป & Export Excel
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            สรุปรายได้ ต้นทุนน้ำมัน ค่าเที่ยว กำไรสุทธิ และยอดเบิกคืนลูกค้าทั้งหมด
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCSV}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold shadow-sm"
        >
          <Download className="h-4 w-4" />
          ดาวน์โหลด Excel (.csv)
        </button>
      </div>

      {/* Totals */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>รายได้ค่าขนส่งรวม</span>
            <Truck className="h-4 w-4 text-cyan-600" />
          </div>
          <div className="text-xl font-bold text-slate-900 mt-1.5">
            ฿{formatMoney(totals.revenue)}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>ค่าน้ำมันรวม</span>
            <Fuel className="h-4 w-4 text-orange-500" />
          </div>
          <div className="text-xl font-bold text-slate-900 mt-1.5">
            ฿{formatMoney(totals.fuelCost)}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>กำไรสุทธิรวม</span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <div
            className={`text-xl font-bold mt-1.5 ${
              totals.netProfit >= 0 ? "text-emerald-700" : "text-rose-600"
            }`}
          >
            ฿{formatMoney(totals.netProfit)}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>ยอดเบิกคืนรอรับ</span>
            <Wallet className="h-4 w-4 text-amber-600" />
          </div>
          <div className="text-xl font-bold text-amber-700 mt-1.5">
            ฿{formatMoney(totals.pending)}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">บุ๊กกิ้ง / ตู้</th>
                <th className="px-4 py-3">ลูกค้า</th>
                <th className="px-4 py-3">คนขับ</th>
                <th className="px-4 py-3">สถานะ</th>
                <th className="px-4 py-3 text-right">ค่าขนส่ง</th>
                <th className="px-4 py-3 text-right">ต้นทุนรวม</th>
                <th className="px-4 py-3 text-right">กำไรสุทธิ</th>
                <th className="px-4 py-3 text-right">รอเบิกคืน</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    ยังไม่มีรายการตู้ในระบบ
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.tripId} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <Link
                        href={`/bookings/${encodeURIComponent(r.bookingId)}/trips/${encodeURIComponent(r.tripId)}`}
                        className="font-semibold text-[#195c72] hover:underline"
                      >
                        {r.bookingId}
                      </Link>
                      <div className="text-xs text-slate-500">
                        {r.containerNo}
                      </div>
                    </td>
                    <td className="px-4 py-3">{r.customer}</td>
                    <td className="px-4 py-3 text-slate-600">{r.driver}</td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                        {r.stage}
                      </span>
                      {r.returnDate && (
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {formatThaiDate(r.returnDate)}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-medium">
                      ฿{formatMoney(r.calc.revenue)}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600">
                      ฿{formatMoney(r.calc.totalCost)}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-bold ${
                        r.calc.netProfit >= 0
                          ? "text-emerald-700"
                          : "text-rose-600"
                      }`}
                    >
                      ฿{formatMoney(r.calc.netProfit)}
                    </td>
                    <td className="px-4 py-3 text-right text-amber-700 font-medium">
                      {r.pending > 0 ? `฿${formatMoney(r.pending)}` : "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
