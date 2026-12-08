"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Download,
  TrendingUp,
  Wallet,
  Truck,
  Fuel,
  Search,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Clock,
  BarChart3,
  MapPin,
  Package,
} from "lucide-react";
import { useTMS } from "@/components/TMSProvider";
import {
  buildBookingsCSV,
  calcPendingReimbursable,
  calculateTripCost,
  formatMoney,
  formatRoute,
  formatThaiDate,
  todayISO,
} from "@/lib/calculations";

type ReportTab = "TRIPS" | "AR_AGING" | "TRUCK_PNL";
type StageFilter = "ALL" | "รอบรรจุ" | "กำลังวิ่ง" | "คืนตู้" | "PENDING";

const STAGE_BADGE: Record<string, string> = {
  คืนตู้: "bg-emerald-50 text-emerald-700 border-emerald-200",
  กำลังวิ่ง: "bg-sky-50 text-sky-700 border-sky-200",
  ถึงหน้างาน: "bg-indigo-50 text-indigo-700 border-indigo-200",
  รับตู้แล้ว: "bg-cyan-50 text-cyan-700 border-cyan-200",
  รอบรรจุ: "bg-amber-50 text-amber-700 border-amber-200",
};

export default function ReportsPage() {
  const { state, ready, moduleVisibility } = useTMS();

  const [activeTab, setActiveTab] = useState<ReportTab>("TRIPS");
  const [query, setQuery] = useState("");
  const [stageFilter, setStageFilter] = useState<StageFilter>("ALL");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const rows = useMemo(() => {
    return state.jobs.flatMap((job) =>
      job.containers.map((c) => {
        const calc = calculateTripCost(c.cost, job.freightRate, {
          isSubcontract: c.isSubcontract,
          subcontractCost: c.subcontractCost,
        });
        const pending = calcPendingReimbursable(c.expenses || []);
        const marginPct =
          calc.revenue > 0 ? (calc.netProfit / calc.revenue) * 100 : 0;
        return {
          bookingId: job.id,
          jobType: job.jobType || "Export",
          customer: job.customer,
          route: formatRoute(job) || "—",
          containerSize: job.containerSize || "—",
          shippingLine: job.shippingLine || "",
          tripId: c.id,
          containerNo: c.number || "ยังไม่ระบุเบอร์ตู้",
          tractor:
            c.tractor ||
            (c.isSubcontract ? "รถร่วม (Subcontract)" : "ยังไม่ระบุรถ"),
          isSubcontract: Boolean(c.isSubcontract),
          stage: c.stage,
          driver: c.driver || "—",
          returnDate: c.returnDate,
          expensesCount: (c.expenses || []).length,
          calc,
          marginPct,
          pending,
        };
      })
    );
  }, [state.jobs]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (stageFilter === "PENDING" && r.pending <= 0) return false;
      if (
        stageFilter !== "ALL" &&
        stageFilter !== "PENDING" &&
        r.stage !== stageFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        r.bookingId.toLowerCase().includes(q) ||
        r.containerNo.toLowerCase().includes(q) ||
        r.customer.toLowerCase().includes(q) ||
        r.driver.toLowerCase().includes(q) ||
        r.tractor.toLowerCase().includes(q) ||
        r.route.toLowerCase().includes(q)
      );
    });
  }, [rows, query, stageFilter]);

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
          plannedPickup: j.plannedPickup,
          ageDays,
          amount,
        };
      })
      .sort((a, b) => b.ageDays - a.ageDays);
    return {
      buckets,
      unpaid,
      totalUnpaid: unpaid.reduce((s, u) => s + u.amount, 0),
    };
  }, [state.jobs]);

  // Per-Truck P&L (กำไรขาดทุนรายคัน — รวมค่าซ่อมบำรุง PM/CM จากทะเบียนรถ)
  const truckPnl = useMemo(() => {
    const maintByKey = new Map<string, number>();
    for (const v of state.masters.vehicles) {
      const mSum = (v.maintenanceLogs || []).reduce(
        (s, l) => s + Number(l.cost || 0),
        0
      );
      if (mSum <= 0) continue;
      for (const key of [v.name, v.plateNo, v.fleetCode]) {
        if (key?.trim()) {
          maintByKey.set(key.trim().toLowerCase(), mSum);
        }
      }
    }

    const map = new Map<
      string,
      {
        tractor: string;
        trips: number;
        revenue: number;
        fuelCost: number;
        maintenanceCost: number;
        cost: number;
        profit: number;
      }
    >();
    for (const r of rows) {
      const cur = map.get(r.tractor) || {
        tractor: r.tractor,
        trips: 0,
        revenue: 0,
        fuelCost: 0,
        maintenanceCost: maintByKey.get(r.tractor.trim().toLowerCase()) || 0,
        cost: 0,
        profit: 0,
      };
      cur.trips += 1;
      cur.revenue += r.calc.revenue;
      cur.fuelCost += r.calc.fuelCost;
      cur.cost += r.calc.totalCost;
      map.set(r.tractor, cur);
    }
    return Array.from(map.values())
      .map((item) => ({
        ...item,
        profit: item.revenue - item.cost - item.maintenanceCost,
      }))
      .sort((a, b) => b.profit - a.profit);
  }, [rows, state.masters.vehicles]);

  const totals = useMemo(() => {
    const src = filteredRows;
    return src.reduce(
      (acc, r) => ({
        revenue: acc.revenue + r.calc.revenue,
        fuelCost: acc.fuelCost + r.calc.fuelCost,
        totalCost: acc.totalCost + r.calc.totalCost,
        netProfit: acc.netProfit + r.calc.netProfit,
        pending: acc.pending + r.pending,
      }),
      { revenue: 0, fuelCost: 0, totalCost: 0, netProfit: 0, pending: 0 }
    );
  }, [filteredRows]);

  const overallMarginPct =
    totals.revenue > 0 ? (totals.netProfit / totals.revenue) * 100 : 0;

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
    return (
      <div className="py-16 text-center text-slate-500 text-sm">
        กำลังโหลด...
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            รายงานสรุป &amp; Export Excel
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            สรุปรายได้ ต้นทุน กำไรสุทธิ และยอดเบิกคืน — คลิกที่แถวเพื่อดูรายละเอียดต้นทุนครบทุกบาท
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCSV}
          className="shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold shadow-sm transition-colors"
        >
          <Download className="h-4 w-4" />
          ดาวน์โหลด Excel (.csv)
        </button>
      </div>

      {/* 4 Clean KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>รายได้ค่าขนส่งรวม</span>
            <Truck className="h-4 w-4 text-cyan-600" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">
            ฿{formatMoney(totals.revenue)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            จาก {filteredRows.length} เที่ยวตู้
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>ต้นทุนรวม (น้ำมัน+พขร.+เสื่อม)</span>
            <Fuel className="h-4 w-4 text-orange-500" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">
            ฿{formatMoney(totals.totalCost)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
            เฉพาะน้ำมัน ฿{formatMoney(totals.fuelCost)}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>กำไรสุทธิรวม</span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <div
            className={`text-xl sm:text-2xl font-bold mt-1.5 tabular-nums ${
              totals.netProfit >= 0 ? "text-emerald-700" : "text-rose-600"
            }`}
          >
            ฿{formatMoney(totals.netProfit)}
          </div>
          <div className="text-[11px] font-semibold text-emerald-700 mt-1 tabular-nums">
            อัตรากำไร {overallMarginPct.toFixed(1)}%
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>ยอดเบิกคืนรอรับ</span>
            <Wallet className="h-4 w-4 text-amber-600" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-amber-700 mt-1.5 tabular-nums">
            ฿{formatMoney(totals.pending)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            สำรองจ่ายหน้าท่า / ค่าใช้จ่ายลูกค้า
          </div>
        </div>
      </div>

      {/* Clean Segmented Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab("TRIPS")}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-colors ${
            activeTab === "TRIPS"
              ? "bg-[#195c72] text-white shadow-sm"
              : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
          }`}
        >
          <BarChart3 className="h-4 w-4" />
          สรุปรายเที่ยว ({rows.length})
        </button>

        {moduleVisibility.arAgingAndTruckPnl && (
          <>
            <button
              type="button"
              onClick={() => setActiveTab("AR_AGING")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-colors ${
                activeTab === "AR_AGING"
                  ? "bg-[#195c72] text-white shadow-sm"
                  : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
              }`}
            >
              <Clock className="h-4 w-4" />
              อายุหนี้ลูกหนี้ AR Aging ({arAging.unpaid.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("TRUCK_PNL")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-colors ${
                activeTab === "TRUCK_PNL"
                  ? "bg-[#195c72] text-white shadow-sm"
                  : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
              }`}
            >
              <Truck className="h-4 w-4" />
              กำไรรายคัน ({truckPnl.length})
            </button>
          </>
        )}
      </div>

      {/* TAB 1: TRIPS P&L TABLE (Zero Squish + Click-to-Expand Breakdown) */}
      {activeTab === "TRIPS" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          {/* Search & Quick Filter Bar */}
          <div className="p-3.5 sm:p-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-50/50">
            <div className="relative flex-1 max-w-md">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ค้นหา เลขบุ๊กกิ้ง, เบอร์ตู้, ลูกค้า, คนขับ, ทะเบียน..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm text-slate-800 focus:border-[#195c72] focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {(
                [
                  { key: "ALL", label: "ทั้งหมด" },
                  { key: "รอบรรจุ", label: "รอบรรจุ" },
                  { key: "กำลังวิ่ง", label: "กำลังวิ่ง" },
                  { key: "คืนตู้", label: "คืนตู้แล้ว" },
                  { key: "PENDING", label: "มีรอเบิกคืน" },
                ] as const
              ).map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setStageFilter(f.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    stageFilter === f.key
                      ? "bg-[#195c72] text-white"
                      : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                <tr>
                  <th className="w-8 pl-3 py-3" />
                  <th className="px-3 py-3 whitespace-nowrap">บุ๊กกิ้ง / เบอร์ตู้</th>
                  <th className="px-3 py-3 whitespace-nowrap">ลูกค้า &amp; เส้นทาง</th>
                  <th className="px-3 py-3 whitespace-nowrap">คนขับ / รถ</th>
                  <th className="px-3 py-3 whitespace-nowrap">สถานะ</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">ค่าขนส่ง</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">ต้นทุนรวม</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">กำไรสุทธิ</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">รอเบิกคืน</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="px-4 py-10 text-center text-slate-400 text-sm"
                    >
                      ไม่พบรายการที่ตรงกับเงื่อนไข
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((r) => {
                    const isOpen = expandedId === r.tripId;
                    const badgeCls =
                      STAGE_BADGE[r.stage] ||
                      "bg-slate-100 text-slate-700 border-slate-200";
                    return (
                      <React.Fragment key={r.tripId}>
                        <tr
                          onClick={() =>
                            setExpandedId(isOpen ? null : r.tripId)
                          }
                          className={`cursor-pointer transition-colors ${
                            isOpen
                              ? "bg-cyan-50/40"
                              : "hover:bg-slate-50/80"
                          }`}
                        >
                          <td className="pl-3 py-3.5 text-slate-400">
                            {isOpen ? (
                              <ChevronDown className="h-4 w-4 text-[#195c72]" />
                            ) : (
                              <ChevronRight className="h-4 w-4" />
                            )}
                          </td>

                          {/* Booking / Container */}
                          <td className="px-3 py-3.5 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-[#195c72] font-mono text-xs sm:text-sm">
                                {r.bookingId}
                              </span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 font-semibold">
                                {r.containerSize}
                              </span>
                            </div>
                            <div className="text-xs text-slate-500 font-mono mt-0.5">
                              {r.containerNo}
                            </div>
                          </td>

                          {/* Customer & Route */}
                          <td className="px-3 py-3.5 max-w-[230px]">
                            <div
                              className="font-semibold text-slate-800 truncate"
                              title={r.customer}
                            >
                              {r.customer}
                            </div>
                            <div
                              className="text-xs text-slate-400 truncate mt-0.5"
                              title={r.route}
                            >
                              {r.route}
                            </div>
                          </td>

                          {/* Driver & Tractor */}
                          <td className="px-3 py-3.5 whitespace-nowrap">
                            <div className="text-slate-700 font-medium">
                              {r.driver}
                            </div>
                            <div className="text-xs text-slate-400 mt-0.5">
                              {r.tractor}
                            </div>
                          </td>

                          {/* Stage */}
                          <td className="px-3 py-3.5 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${badgeCls}`}
                            >
                              {r.stage}
                            </span>
                            {r.returnDate && (
                              <div className="text-[11px] text-slate-400 mt-0.5 whitespace-nowrap">
                                {formatThaiDate(r.returnDate)}
                              </div>
                            )}
                          </td>

                          {/* Revenue */}
                          <td className="px-3 py-3.5 text-right font-medium text-slate-800 whitespace-nowrap tabular-nums">
                            ฿{formatMoney(r.calc.revenue)}
                          </td>

                          {/* Total Cost */}
                          <td className="px-3 py-3.5 text-right text-slate-600 whitespace-nowrap tabular-nums">
                            ฿{formatMoney(r.calc.totalCost)}
                          </td>

                          {/* Net Profit + Margin */}
                          <td className="px-3 py-3.5 text-right whitespace-nowrap tabular-nums">
                            <div
                              className={`font-bold ${
                                r.calc.netProfit >= 0
                                  ? "text-emerald-700"
                                  : "text-rose-600"
                              }`}
                            >
                              ฿{formatMoney(r.calc.netProfit)}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {r.marginPct.toFixed(0)}%
                            </div>
                          </td>

                          {/* Pending Reimbursable */}
                          <td className="px-4 py-3.5 text-right font-semibold whitespace-nowrap tabular-nums">
                            {r.pending > 0 ? (
                              <span className="text-amber-700">
                                ฿{formatMoney(r.pending)}
                              </span>
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>
                        </tr>

                        {/* Expandable Full Detail Row */}
                        {isOpen && (
                          <tr className="bg-slate-50/90">
                            <td colSpan={9} className="px-5 py-4">
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                                {/* Col 1: Job & Route Info */}
                                <div className="rounded-xl bg-white border border-slate-200 p-3.5 space-y-1.5">
                                  <div className="font-bold text-slate-700 flex items-center gap-1.5 mb-2">
                                    <MapPin className="h-3.5 w-3.5 text-[#195c72]" />
                                    รายละเอียดงาน &amp; เส้นทาง
                                  </div>
                                  <div className="flex justify-between gap-2">
                                    <span className="text-slate-500">ประเภทงาน</span>
                                    <span className="font-semibold text-slate-800">
                                      {r.jobType} • {r.containerSize}
                                    </span>
                                  </div>
                                  {r.shippingLine && (
                                    <div className="flex justify-between gap-2">
                                      <span className="text-slate-500">สายเรือ</span>
                                      <span className="font-semibold text-slate-800">
                                        {r.shippingLine}
                                      </span>
                                    </div>
                                  )}
                                  <div className="flex justify-between gap-2">
                                    <span className="text-slate-500">เส้นทาง</span>
                                    <span className="font-semibold text-slate-800 text-right">
                                      {r.route}
                                    </span>
                                  </div>
                                  <div className="flex justify-between gap-2">
                                    <span className="text-slate-500">รถ / พขร.</span>
                                    <span className="font-semibold text-slate-800">
                                      {r.tractor} ({r.driver})
                                    </span>
                                  </div>
                                </div>

                                {/* Col 2: Cost Breakdown */}
                                <div className="rounded-xl bg-white border border-slate-200 p-3.5 space-y-1.5">
                                  <div className="font-bold text-slate-700 flex items-center gap-1.5 mb-2">
                                    <Fuel className="h-3.5 w-3.5 text-orange-500" />
                                    แจกแจงต้นทุนจริง
                                  </div>
                                  {r.isSubcontract ? (
                                    <>
                                      <div className="flex justify-between">
                                        <span className="text-slate-500">
                                          ค่ารถร่วม (Subcontract)
                                        </span>
                                        <span className="font-semibold tabular-nums">
                                          ฿{formatMoney(r.calc.subcontractCost)}
                                        </span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-slate-500">
                                          หัก ณ ที่จ่าย 1%
                                        </span>
                                        <span className="font-semibold text-slate-600 tabular-nums">
                                          ฿{formatMoney(r.calc.subcontractWht1)}
                                        </span>
                                      </div>
                                    </>
                                  ) : (
                                    <>
                                      <div className="flex justify-between">
                                        <span className="text-slate-500">
                                          ค่าน้ำมัน ({r.calc.liters.toFixed(1)} ลิตร)
                                        </span>
                                        <span className="font-semibold tabular-nums">
                                          ฿{formatMoney(r.calc.fuelCost)}
                                        </span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-slate-500">
                                          ค่าเที่ยว พขร.
                                        </span>
                                        <span className="font-semibold tabular-nums">
                                          ฿{formatMoney(r.calc.driverFee)}
                                        </span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-slate-500">
                                          ค่าเสื่อม ({r.calc.heavy + r.calc.light} กม.)
                                        </span>
                                        <span className="font-semibold tabular-nums">
                                          ฿{formatMoney(r.calc.depreciation)}
                                        </span>
                                      </div>
                                    </>
                                  )}
                                  <div className="flex justify-between pt-1.5 border-t border-slate-100 font-bold text-slate-900">
                                    <span>รวมต้นทุน</span>
                                    <span className="tabular-nums">
                                      ฿{formatMoney(r.calc.totalCost)}
                                    </span>
                                  </div>
                                </div>

                                {/* Col 3: Revenue, Profit & Action */}
                                <div className="rounded-xl bg-white border border-slate-200 p-3.5 flex flex-col justify-between gap-2">
                                  <div className="space-y-1.5">
                                    <div className="font-bold text-slate-700 flex items-center gap-1.5 mb-2">
                                      <Package className="h-3.5 w-3.5 text-emerald-600" />
                                      สรุปรายได้ &amp; กำไร
                                    </div>
                                    <div className="flex justify-between">
                                      <span className="text-slate-500">ค่าขนส่ง</span>
                                      <span className="font-semibold tabular-nums">
                                        ฿{formatMoney(r.calc.freightRevenue)}
                                      </span>
                                    </div>
                                    {r.calc.waitingFee > 0 && (
                                      <div className="flex justify-between">
                                        <span className="text-slate-500">ค่ารอคอย</span>
                                        <span className="font-semibold tabular-nums">
                                          ฿{formatMoney(r.calc.waitingFee)}
                                        </span>
                                      </div>
                                    )}
                                    <div className="flex justify-between pt-1.5 border-t border-slate-100 font-bold">
                                      <span className="text-slate-700">
                                        กำไรสุทธิ ({r.marginPct.toFixed(1)}%)
                                      </span>
                                      <span
                                        className={`tabular-nums ${
                                          r.calc.netProfit >= 0
                                            ? "text-emerald-700"
                                            : "text-rose-600"
                                        }`}
                                      >
                                        ฿{formatMoney(r.calc.netProfit)}
                                      </span>
                                    </div>
                                  </div>

                                  <div className="flex items-center justify-end pt-2">
                                    <Link
                                      href={`/bookings/${encodeURIComponent(
                                        r.bookingId
                                      )}/trips/${encodeURIComponent(r.tripId)}`}
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#195c72] hover:bg-[#134758] text-white font-semibold text-xs transition-colors"
                                    >
                                      เปิดใบงานเที่ยวนี้
                                      <ExternalLink className="h-3.5 w-3.5" />
                                    </Link>
                                  </div>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: AR AGING */}
      {activeTab === "AR_AGING" && moduleVisibility.arAgingAndTruckPnl && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                รายงานอายุหนี้ลูกหนี้ (AR Aging 30/60/90 วัน)
              </h2>
              <p className="text-xs text-slate-500">
                ยอดค้างรับทั้งหมด ฿{formatMoney(arAging.totalUnpaid)} ({arAging.unpaid.length} ใบงาน)
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
              <div className="text-emerald-700 font-bold">0–30 วัน (ปกติ)</div>
              <div className="text-base font-extrabold text-emerald-900 mt-1 tabular-nums">
                ฿{formatMoney(arAging.buckets.b0_30)}
              </div>
            </div>
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3">
              <div className="text-amber-700 font-bold">31–60 วัน (เริ่มติดตาม)</div>
              <div className="text-base font-extrabold text-amber-900 mt-1 tabular-nums">
                ฿{formatMoney(arAging.buckets.b31_60)}
              </div>
            </div>
            <div className="rounded-xl bg-orange-50 border border-orange-200 p-3">
              <div className="text-orange-700 font-bold">61–90 วัน (เร่งด่วน)</div>
              <div className="text-base font-extrabold text-orange-900 mt-1 tabular-nums">
                ฿{formatMoney(arAging.buckets.b61_90)}
              </div>
            </div>
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3">
              <div className="text-rose-700 font-bold">&gt;90 วัน (เกินกำหนดมาก)</div>
              <div className="text-base font-extrabold text-rose-900 mt-1 tabular-nums">
                ฿{formatMoney(arAging.buckets.b90plus)}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full min-w-[680px] text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                <tr>
                  <th className="px-4 py-3 whitespace-nowrap">เลขบุ๊กกิ้ง</th>
                  <th className="px-4 py-3 whitespace-nowrap">ลูกค้า</th>
                  <th className="px-4 py-3 whitespace-nowrap">สถานะบิล</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">ค้างชำระ</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">ยอดค้างรับ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {arAging.unpaid.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-8 text-center text-slate-400 text-sm"
                    >
                      ไม่มีรายการค้างรับ — เก็บเงินครบทุกรายการแล้ว
                    </td>
                  </tr>
                ) : (
                  arAging.unpaid.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <Link
                          href={`/bookings/${encodeURIComponent(u.id)}`}
                          className="font-mono font-bold text-[#195c72] hover:underline"
                        >
                          {u.id}
                        </Link>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-800">
                        {u.customer}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 whitespace-nowrap">
                          {u.billingStatus}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <span
                          className={`text-xs font-bold ${
                            u.ageDays > 60
                              ? "text-rose-600"
                              : u.ageDays > 30
                              ? "text-amber-600"
                              : "text-slate-500"
                          }`}
                        >
                          {u.ageDays} วัน
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-slate-900 whitespace-nowrap tabular-nums">
                        ฿{formatMoney(u.amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: PER-TRUCK P&L */}
      {activeTab === "TRUCK_PNL" && moduleVisibility.arAgingAndTruckPnl && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              กำไรขาดทุนรายคัน (Per-Truck P&amp;L)
            </h2>
            <p className="text-xs text-slate-500">
              เปรียบเทียบรายได้ ต้นทุน และกำไรสุทธิแยกตามทะเบียนรถหัวลาก / รถร่วม
            </p>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full min-w-[700px] text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                <tr>
                  <th className="px-4 py-3 whitespace-nowrap">ทะเบียนรถ / รถร่วม</th>
                  <th className="px-4 py-3 text-center whitespace-nowrap">จำนวนเที่ยว</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">รายได้รวม</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">ค่าน้ำมัน</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">ค่าซ่อม PM/CM</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">ต้นทุนวิ่ง</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">กำไรสุทธิ</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">อัตรากำไร</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {truckPnl.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-4 py-8 text-center text-slate-400 text-sm"
                    >
                      ยังไม่มีข้อมูลการวิ่งรถ
                    </td>
                  </tr>
                ) : (
                  truckPnl.map((t) => {
                    const m = t.revenue > 0 ? (t.profit / t.revenue) * 100 : 0;
                    return (
                      <tr key={t.tractor} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-semibold text-slate-800 whitespace-nowrap">
                          {t.tractor}
                        </td>
                        <td className="px-4 py-3 text-center whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
                            {t.trips} เที่ยว
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-medium whitespace-nowrap tabular-nums">
                          ฿{formatMoney(t.revenue)}
                        </td>
                        <td className="px-4 py-3 text-right text-slate-600 whitespace-nowrap tabular-nums">
                          ฿{formatMoney(t.fuelCost)}
                        </td>
                        <td className="px-4 py-3 text-right text-rose-600 whitespace-nowrap tabular-nums">
                          {t.maintenanceCost > 0
                            ? `฿${formatMoney(t.maintenanceCost)}`
                            : "—"}
                        </td>
                        <td className="px-4 py-3 text-right text-slate-600 whitespace-nowrap tabular-nums">
                          ฿{formatMoney(t.cost)}
                        </td>
                        <td
                          className={`px-4 py-3 text-right font-bold whitespace-nowrap tabular-nums ${
                            t.profit >= 0
                              ? "text-emerald-700"
                              : "text-rose-600"
                          }`}
                        >
                          ฿{formatMoney(t.profit)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                              m >= 30
                                ? "bg-emerald-50 text-emerald-700"
                                : m >= 15
                                ? "bg-amber-50 text-amber-700"
                                : "bg-rose-50 text-rose-700"
                            }`}
                          >
                            {m.toFixed(1)}%
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
