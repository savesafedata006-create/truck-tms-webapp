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
  const { state, ready, moduleVisibility } = useTMS();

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
          tractor: c.tractor || (c.isSubcontract ? "รถร่วม (Subcontract)" : "ยังไม่ระบุรถ"),
          stage: c.stage,
          driver: c.driver || "—",
          returnDate: c.returnDate,
          calc,
          pending,
        };
      })
    );
  }, [state.jobs]);

  // AR Aging (0-30 / 31-60 / 61-90 / >90 days)
  const arAging = useMemo(() => {
    const todayMs = new Date(todayISO()).getTime();
    const buckets = { b0_30: 0, b31_60: 0, b61_90: 0, b90plus: 0 };
    const unpaid = state.jobs
      .filter((j) => !j.cancelled && j.billingStatus !== "รับเงินแล้ว")
      .map((j) => {
        const amount = Number(j.freightRate || 0) * Number(j.quantity || 1);
        const refMs = j.plannedPickup
          ? new Date(j.plannedPickup).getTime()
          : todayMs;
        const ageDays = Math.max(
          0,
          Math.floor((todayMs - refMs) / (1000 * 60 * 60 * 24))
        );
        if (ageDays <= 30) buckets.b0_30 += amount;
        else if (ageDays <= 60) buckets.b31_60 += amount;
        else if (ageDays <= 90) buckets.b61_90 += amount;
        else buckets.b90plus += amount;
        return {
          id: j.id,
          customer: j.customer,
          billingStatus: j.billingStatus || "ยังไม่วางบิล",
          ageDays,
          amount,
        };
      })
      .sort((a, b) => b.ageDays - a.ageDays);
    return { buckets, unpaid, totalUnpaid: unpaid.reduce((s, u) => s + u.amount, 0) };
  }, [state.jobs]);

  // Per-Truck P&L (กำไรขาดทุนรายคัน)
  const truckPnl = useMemo(() => {
    const map = new Map<
      string,
      { tractor: string; trips: number; revenue: number; cost: number; profit: number }
    >();
    for (const r of rows) {
      const cur = map.get(r.tractor) || {
        tractor: r.tractor,
        trips: 0,
        revenue: 0,
        cost: 0,
        profit: 0,
      };
      cur.trips += 1;
      cur.revenue += r.calc.revenue;
      cur.cost += r.calc.totalCost;
      cur.profit += r.calc.netProfit;
      map.set(r.tractor, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.profit - a.profit);
  }, [rows]);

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

      {/* AR Aging (30/60/90 Days) + Per-Truck P&L (Toggleable via Module Visibility) */}
      {moduleVisibility.arAgingAndTruckPnl && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* AR Aging */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  รายงานอายุหนี้ลูกหนี้ (AR Aging 30/60/90 วัน)
                </h2>
                <p className="text-xs text-slate-500">
                  ยอดค้างรับทั้งหมด: ฿{formatMoney(arAging.totalUnpaid)} ({arAging.unpaid.length} ใบงาน)
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5">
                <div className="text-[10px] text-emerald-700 font-bold">0–30 วัน</div>
                <div className="font-extrabold text-emerald-900 mt-0.5">
                  ฿{formatMoney(arAging.buckets.b0_30)}
                </div>
              </div>
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5">
                <div className="text-[10px] text-amber-700 font-bold">31–60 วัน</div>
                <div className="font-extrabold text-amber-900 mt-0.5">
                  ฿{formatMoney(arAging.buckets.b31_60)}
                </div>
              </div>
              <div className="rounded-xl bg-orange-50 border border-orange-200 p-2.5">
                <div className="text-[10px] text-orange-700 font-bold">61–90 วัน</div>
                <div className="font-extrabold text-orange-900 mt-0.5">
                  ฿{formatMoney(arAging.buckets.b61_90)}
                </div>
              </div>
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-2.5">
                <div className="text-[10px] text-rose-700 font-bold">&gt;90 วัน</div>
                <div className="font-extrabold text-rose-900 mt-0.5">
                  ฿{formatMoney(arAging.buckets.b90plus)}
                </div>
              </div>
            </div>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden text-xs max-h-60 overflow-y-auto">
              {arAging.unpaid.slice(0, 10).map((u) => (
                <div key={u.id} className="p-2.5 flex items-center justify-between gap-2">
                  <div>
                    <span className="font-mono font-bold text-[#195c72] mr-1.5">
                      {u.id}
                    </span>
                    <span className="font-semibold text-slate-800">{u.customer}</span>
                    <span className="ml-1.5 text-[10px] text-slate-500">
                      ({u.billingStatus})
                    </span>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-slate-900">
                      ฿{formatMoney(u.amount)}
                    </div>
                    <div
                      className={`text-[10px] font-bold ${
                        u.ageDays > 60
                          ? "text-rose-600"
                          : u.ageDays > 30
                          ? "text-amber-600"
                          : "text-slate-400"
                      }`}
                    >
                      ค้าง {u.ageDays} วัน
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Per-Truck P&L */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                กำไรขาดทุนรายคัน (Per-Truck P&amp;L)
              </h2>
              <p className="text-xs text-slate-500">
                สรุปรายได้ ต้นทุน และกำไรสุทธิแยกตามทะเบียนรถหัวลาก / รถร่วม
              </p>
            </div>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden text-xs max-h-80 overflow-y-auto">
              {truckPnl.map((t) => (
                <div key={t.tractor} className="p-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900">{t.tractor}</div>
                    <div className="text-[11px] text-slate-500">
                      {t.trips} เที่ยว • รายได้ ฿{formatMoney(t.revenue)} • ต้นทุน ฿
                      {formatMoney(t.cost)}
                    </div>
                  </div>
                  <div
                    className={`font-extrabold text-sm ${
                      t.profit >= 0 ? "text-emerald-700" : "text-rose-600"
                    }`}
                  >
                    {t.profit >= 0 ? "+" : ""}฿{formatMoney(t.profit)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
