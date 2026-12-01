"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  TrendingUp,
  Wallet,
  Truck,
  AlertTriangle,
  Building2,
  Briefcase,
  BellRing,
  ArrowRight,
  FileWarning,
  ShieldAlert,
} from "lucide-react";
import { useTMS } from "./TMSProvider";
import {
  calcPendingReimbursable,
  calculateTripCost,
  formatMoney,
  formatThaiDate,
  getBookingProgress,
  getCutoffUrgency,
} from "@/lib/calculations";

function daysUntil(dateStr?: string, now?: string): number | null {
  if (!dateStr || !now) return null;
  const t = new Date(dateStr.slice(0, 10) + "T12:00:00Z").getTime();
  const c = new Date(now.slice(0, 10) + "T12:00:00Z").getTime();
  if (Number.isNaN(t) || Number.isNaN(c)) return null;
  return Math.round((t - c) / (24 * 60 * 60 * 1000));
}

export function ExecutiveDashboardPanel({ now }: { now: string }) {
  const { state } = useTMS();

  const data = useMemo(() => {
    // 1. Financial & Cashflow
    let totalRevenue = 0;
    let totalCost = 0;
    let unbilledAmount = 0;
    let billedWaitingCash = 0;
    let pendingReimburse = 0;
    let pending50Tawi = 0;

    // 2. Profit per Truck & 4. Top Customers
    const truckMap = new Map<
      string,
      { plate: string; trips: number; revenue: number; cost: number; profit: number }
    >();
    const customerMap = new Map<
      string,
      { name: string; trips: number; revenue: number; profit: number; pendingReimburse: number }
    >();

    // 3. Alerts
    const incidentAlerts: Array<{
      id: string;
      text: string;
      href: string;
    }> = [];
    const cutoffAlerts: Array<{
      id: string;
      text: string;
      urgent: boolean;
      href: string;
    }> = [];
    const complianceAlerts: Array<{
      id: string;
      text: string;
      urgent: boolean;
      href: string;
    }> = [];

    for (const job of state.jobs) {
      const progress = getBookingProgress(job);
      let jobRevenue = 0;
      let jobPendingReimburse = 0;

      if (!progress.done) {
        const cutoff = getCutoffUrgency(job.cutoffDate, now);
        if (cutoff && (cutoff.level === "overdue" || cutoff.level === "soon")) {
          const lbl = job.jobType === "Import" ? "Free Time" : "Cut-off";
          cutoffAlerts.push({
            id: job.id,
            text: `${job.id} (${job.customer}) — ${
              cutoff.level === "overdue"
                ? `เลย ${lbl} (${formatThaiDate(job.cutoffDate)})`
                : cutoff.daysLeft === 0
                ? `${lbl} วันนี้!`
                : `${lbl} อีก ${cutoff.daysLeft} วัน`
            }`,
            urgent: cutoff.level === "overdue",
            href: `/bookings/${encodeURIComponent(job.id)}`,
          });
        }
      }

      if (job.containers.length > 0) {
        for (const c of job.containers) {
          const calc = calculateTripCost(c.cost, job.freightRate, {
            isSubcontract: c.isSubcontract,
            subcontractCost: c.subcontractCost,
          });
          const pending = calcPendingReimbursable(c.expenses || []);
          totalRevenue += calc.revenue;
          totalCost += calc.totalCost;
          pendingReimburse += pending;
          jobRevenue += calc.revenue;

          // Truck P&L
          if (c.tractor) {
            const prev = truckMap.get(c.tractor) || {
              plate: c.tractor,
              trips: 0,
              revenue: 0,
              cost: 0,
              profit: 0,
            };
            prev.trips += 1;
            prev.revenue += calc.revenue;
            prev.cost += calc.totalCost;
            prev.profit += calc.netProfit;
            truckMap.set(c.tractor, prev);
          }

          // Customer P&L
          const cPrev = customerMap.get(job.customer) || {
            name: job.customer,
            trips: 0,
            revenue: 0,
            profit: 0,
            pendingReimburse: 0,
          };
          cPrev.trips += 1;
          cPrev.revenue += calc.revenue;
          cPrev.profit += calc.netProfit;
          cPrev.pendingReimburse += pending;
          customerMap.set(job.customer, cPrev);

          // Driver Incidents
          for (const inc of c.incidents || []) {
            if (!inc.resolved) {
              incidentAlerts.push({
                id: inc.id,
                text: `${inc.issueType} · ${job.id} (${c.number || "ตู้"}) — พขร. ${inc.reportedBy}`,
                href: "/dispatch",
              });
            }
          }
        }
      } else {
        jobRevenue = Number(job.freightRate || 0) * Number(job.quantity || 1);
        totalRevenue += jobRevenue;
      }

      const bStatus = job.billingStatus || "ยังไม่วางบิล";
      if (bStatus === "ยังไม่วางบิล" || bStatus === "รอเอกสารครบ") {
        unbilledAmount += jobRevenue;
      } else if (bStatus === "วางบิลแล้ว") {
        billedWaitingCash += jobRevenue;
      }

      if ((job.wht50TawiStatus || "ยังไม่ได้รับ") === "ยังไม่ได้รับ") {
        pending50Tawi += jobRevenue * 0.01;
      }
    }

    // Fleet Status & Expiry Alerts (45 days)
    let tractorsRunning = 0;
    let tractorsFree = 0;
    let tractorsRepair = 0;
    let trailersDropped = 0;
    let trailersFree = 0;

    for (const v of state.masters.vehicles) {
      const st = v.vehicleStatus || "พร้อมใช้งาน";
      if (v.vehicleType === "หัวลาก") {
        if (st === "กำลังวิ่ง") tractorsRunning++;
        else if (st === "ซ่อมบำรุง" || st === "งดใช้") tractorsRepair++;
        else tractorsFree++;
      } else {
        if (st === "วาง Drop หน้างาน") trailersDropped++;
        else if (st === "พร้อมใช้งาน") trailersFree++;
      }

      const taxDays = daysUntil(v.taxExpiry, now);
      if (taxDays !== null && taxDays <= 45) {
        complianceAlerts.push({
          id: `tax-${v.id}`,
          text: `${v.vehicleType} ${v.name}: ${
            taxDays < 0 ? "ภาษี/พ.ร.บ. หมดอายุแล้ว!" : `ภาษี/พ.ร.บ. หมดใน ${taxDays} วัน`
          }`,
          urgent: taxDays < 0,
          href: "/masters/vehicles",
        });
      }
      const insp6mDays = daysUntil(v.inspection6mExpiry, now);
      if (insp6mDays !== null && insp6mDays <= 45) {
        complianceAlerts.push({
          id: `insp6m-${v.id}`,
          text: `${v.vehicleType} ${v.name}: ${
            insp6mDays < 0
              ? "เลยรอบตรวจสภาพ 6 เดือน (กรมขนส่ง)!"
              : `ครบตรวจสภาพ 6 เดือนใน ${insp6mDays} วัน`
          }`,
          urgent: insp6mDays < 0,
          href: "/masters/vehicles",
        });
      }
      const insDays = daysUntil(v.insuranceExpiry, now);
      if (insDays !== null && insDays <= 45) {
        complianceAlerts.push({
          id: `ins-${v.id}`,
          text: `${v.vehicleType} ${v.name}: ${
            insDays < 0 ? "ประกันภัยหมดอายุแล้ว!" : `ประกันภัยหมดใน ${insDays} วัน`
          }`,
          urgent: insDays < 0,
          href: "/masters/vehicles",
        });
      }
      const wornTires = (v.tires || []).filter(
        (t) => t.condition === "ใกล้หมด/ควรเปลี่ยน"
      ).length;
      if (wornTires > 0) {
        complianceAlerts.push({
          id: `tire-${v.id}`,
          text: `${v.vehicleType} ${v.name}: มียางใกล้หมด/ควรเปลี่ยน ${wornTires} เส้น`,
          urgent: false,
          href: "/masters/vehicles",
        });
      }
    }

    for (const d of state.masters.drivers) {
      const licDays = daysUntil(d.licenseExpiry, now);
      if (licDays !== null && licDays <= 45) {
        complianceAlerts.push({
          id: `lic-${d.id}`,
          text: `พขร. ${d.name}: ${
            licDays < 0 ? "ใบขับขี่หมดอายุแล้ว!" : `ใบขับขี่หมดใน ${licDays} วัน`
          }`,
          urgent: licDays < 0,
          href: "/masters/drivers",
        });
      }
      const portDays = daysUntil(d.portPassExpiry, now);
      if (portDays !== null && portDays <= 45) {
        complianceAlerts.push({
          id: `port-${d.id}`,
          text: `พขร. ${d.name}: ${
            portDays < 0 ? "บัตรผ่านท่าหมดอายุแล้ว!" : `บัตรผ่านท่าหมดใน ${portDays} วัน`
          }`,
          urgent: portDays < 0,
          href: "/masters/drivers",
        });
      }
    }

    // 5. Sales Pipeline Forecast
    const activeLeads = (state.salesLeads || []).filter(
      (l) => l.stage !== "ปิดดีลได้งาน" && l.stage !== "ไม่ผ่าน"
    );
    const salesMonthlyForecast = activeLeads.reduce(
      (sum, l) => sum + Number(l.quotedRate || 0) * Number(l.monthlyVolume || 1),
      0
    );
    const salesDueToday = activeLeads.filter(
      (l) => Boolean(l.nextFollowUpDate) && Boolean(now) && (l.nextFollowUpDate || "") <= now
    ).length;

    const netProfit = totalRevenue - totalCost;
    const marginPct = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;

    return {
      totalRevenue,
      totalCost,
      netProfit,
      marginPct,
      unbilledAmount,
      billedWaitingCash,
      pendingReimburse,
      pending50Tawi,
      tractorsRunning,
      tractorsFree,
      tractorsRepair,
      trailersDropped,
      trailersFree,
      topTrucks: Array.from(truckMap.values()).sort((a, b) => b.profit - a.profit),
      topCustomers: Array.from(customerMap.values()).sort(
        (a, b) => b.profit - a.profit
      ),
      incidentAlerts,
      cutoffAlerts,
      complianceAlerts,
      totalAlerts:
        incidentAlerts.length + cutoffAlerts.length + complianceAlerts.length,
      salesActiveCount: activeLeads.length,
      salesMonthlyForecast,
      salesDueToday,
    };
  }, [state, now]);

  return (
    <div className="space-y-5">
      {/* 1. Financial & Cashflow Health */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>กำไรสุทธิ & Margin</span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <div
            className={`text-xl font-bold mt-1.5 ${
              data.netProfit >= 0 ? "text-emerald-700" : "text-rose-600"
            }`}
          >
            ฿{formatMoney(data.netProfit)}{" "}
            <span className="text-xs font-bold">
              ({data.marginPct.toFixed(1)}%)
            </span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            รายรับ ฿{formatMoney(data.totalRevenue)} · ทุน ฿{formatMoney(data.totalCost)}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>เงินจม / รอวางบิล & รอโอน</span>
            <Wallet className="h-4 w-4 text-amber-600" />
          </div>
          <div className="text-xl font-bold text-amber-700 mt-1.5">
            ฿{formatMoney(data.unbilledAmount + data.billedWaitingCash)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            รอวางบิล ฿{formatMoney(data.unbilledAmount)} · สำรองจ่าย ฿
            {formatMoney(data.pendingReimburse)}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>50 ทวิ (1%) รอรับตัวจริง</span>
            <FileWarning className="h-4 w-4 text-rose-600" />
          </div>
          <div className="text-xl font-bold text-slate-900 mt-1.5">
            ฿{formatMoney(data.pending50Tawi)}
          </div>
          <Link
            href="/accounting"
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#195c72] hover:underline mt-1"
          >
            ติดตามในแฟ้มบัญชี <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>โอกาสขายเดือนหน้า (Sales)</span>
            <Briefcase className="h-4 w-4 text-cyan-700" />
          </div>
          <div className="text-xl font-bold text-[#195c72] mt-1.5">
            ฿{formatMoney(data.salesMonthlyForecast)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 flex items-center justify-between">
            <span>{data.salesActiveCount} ดีลกำลังคุย</span>
            {data.salesDueToday > 0 && (
              <Link
                href="/sales"
                className="font-bold text-rose-600 hover:underline inline-flex items-center gap-0.5"
              >
                <BellRing className="h-3 w-3" />
                ตามวันนี้ {data.salesDueToday}
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* 3. Red Alert Center (Incidents + Cut-off + 45-Day Compliance/Tires) */}
      {data.totalAlerts > 0 && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4 md:p-5 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-sm font-bold text-rose-800 flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-rose-600" />
              ศูนย์แจ้งเตือนความเสี่ยงด่วน (Red Alert Center — {data.totalAlerts} รายการ)
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            {/* Driver Incidents */}
            <div className="bg-white rounded-xl border border-rose-200/80 p-3 space-y-1.5">
              <div className="font-bold text-rose-700">
                🚨 ปัญหาหน้างานจาก พขร. ({data.incidentAlerts.length})
              </div>
              {data.incidentAlerts.length === 0 ? (
                <div className="text-slate-400">ไม่มีแจ้งปัญหาค้าง</div>
              ) : (
                data.incidentAlerts.slice(0, 4).map((a) => (
                  <Link
                    key={a.id}
                    href={a.href}
                    className="block text-slate-800 hover:text-rose-700 hover:underline truncate"
                  >
                    • {a.text}
                  </Link>
                ))
              )}
            </div>

            {/* Cut-off / Free Time */}
            <div className="bg-white rounded-xl border border-amber-200/80 p-3 space-y-1.5">
              <div className="font-bold text-amber-800">
                ⏰ ใกล้ Cut-off / Free Time ({data.cutoffAlerts.length})
              </div>
              {data.cutoffAlerts.length === 0 ? (
                <div className="text-slate-400">ไม่มีตู้ใกล้ครบกำหนด</div>
              ) : (
                data.cutoffAlerts.slice(0, 4).map((a) => (
                  <Link
                    key={a.id}
                    href={a.href}
                    className={`block hover:underline truncate ${
                      a.urgent ? "text-rose-700 font-semibold" : "text-slate-800"
                    }`}
                  >
                    • {a.text}
                  </Link>
                ))
              )}
            </div>

            {/* 45-Day Expiries & Worn Tires */}
            <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-1.5">
              <div className="font-bold text-slate-800 flex items-center gap-1">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                เอกสารใกล้หมด (45 วัน) & ยาง ({data.complianceAlerts.length})
              </div>
              {data.complianceAlerts.length === 0 ? (
                <div className="text-slate-400">เอกสารและยางปกติทุกรายการ</div>
              ) : (
                data.complianceAlerts.slice(0, 4).map((a) => (
                  <Link
                    key={a.id}
                    href={a.href}
                    className={`block hover:underline truncate ${
                      a.urgent ? "text-rose-700 font-semibold" : "text-slate-700"
                    }`}
                  >
                    • {a.text}
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. Fleet Status & Profit per Truck + 4. Top Customers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Profit per Truck + Fleet Readiness */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Truck className="h-4 w-4 text-[#195c72]" />
              ประสิทธิภาพกองรถ & กำไรรายคัน
            </h2>
            <Link
              href="/masters/vehicles"
              className="text-xs font-semibold text-[#195c72] hover:underline"
            >
              จัดการกองรถ →
            </Link>
          </div>

          <div className="flex items-center gap-2 flex-wrap text-xs">
            <span className="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-800 border border-sky-200 font-semibold">
              หัวลากวิ่ง: {data.tractorsRunning}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
              หัวลากว่าง: {data.tractorsFree}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 font-semibold">
              ซ่อมบำรุง: {data.tractorsRepair}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
              หางวาง Drop: {data.trailersDropped}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="p-2">ทะเบียนหัวลาก</th>
                  <th className="p-2 text-center">เที่ยว</th>
                  <th className="p-2 text-right">รายรับ</th>
                  <th className="p-2 text-right">กำไรสุทธิ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.topTrucks.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-4 text-center text-slate-400">
                      ยังไม่มีข้อมูลกำไรรายคัน
                    </td>
                  </tr>
                ) : (
                  data.topTrucks.slice(0, 5).map((t) => (
                    <tr key={t.plate}>
                      <td className="p-2 font-semibold text-slate-900">
                        {t.plate}
                      </td>
                      <td className="p-2 text-center">{t.trips}</td>
                      <td className="p-2 text-right">
                        ฿{formatMoney(t.revenue)}
                      </td>
                      <td
                        className={`p-2 text-right font-bold ${
                          t.profit >= 0 ? "text-emerald-700" : "text-rose-600"
                        }`}
                      >
                        ฿{formatMoney(t.profit)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Top Customers */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Building2 className="h-4 w-4 text-[#195c72]" />
              วิเคราะห์ลูกค้าทำเงิน (Top Customers)
            </h2>
            <Link
              href="/masters/customers"
              className="text-xs font-semibold text-[#195c72] hover:underline"
            >
              ฐานข้อมูลลูกค้า →
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="p-2">ชื่อลูกค้า</th>
                  <th className="p-2 text-center">ตู้</th>
                  <th className="p-2 text-right">กำไรสุทธิ</th>
                  <th className="p-2 text-right">สำรองจ่ายค้าง</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.topCustomers.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-4 text-center text-slate-400">
                      ยังไม่มีข้อมูลลูกค้า
                    </td>
                  </tr>
                ) : (
                  data.topCustomers.slice(0, 5).map((c) => (
                    <tr key={c.name}>
                      <td className="p-2 font-semibold text-slate-900 truncate max-w-[180px]">
                        {c.name}
                      </td>
                      <td className="p-2 text-center">{c.trips}</td>
                      <td
                        className={`p-2 text-right font-bold ${
                          c.profit >= 0 ? "text-emerald-700" : "text-rose-600"
                        }`}
                      >
                        ฿{formatMoney(c.profit)}
                      </td>
                      <td className="p-2 text-right text-amber-700 font-medium">
                        {c.pendingReimburse > 0
                          ? `฿${formatMoney(c.pendingReimburse)}`
                          : "—"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
