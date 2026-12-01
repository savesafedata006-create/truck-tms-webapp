"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Search,
  AlertTriangle,
  CheckCircle2,
  Container,
  Wallet,
  TrendingUp,
  Plus,
  Snowflake,
  ArrowRight,
} from "lucide-react";
import { useTMS } from "@/components/TMSProvider";
import {
  calcPendingReimbursable,
  calculateTripCost,
  compareActiveBookings,
  formatMoney,
  formatRoute,
  formatThaiDate,
  getBookingProgress,
  getCutoffUrgency,
  todayISO,
} from "@/lib/calculations";
import type { Booking } from "@/types/tms";

export default function HomePage() {
  const { state, ready } = useTMS();
  const [query, setQuery] = useState("");
  const [now, setNow] = useState("");

  useEffect(() => {
    setNow(todayISO());
  }, []);

  const filteredJobs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return state.jobs;
    return state.jobs.filter((b) => {
      const hay = [
        b.id,
        b.customer,
        b.pickupYard,
        b.returnYard,
        b.cargo,
        b.ship,
        ...b.containers.flatMap((c) => [c.number, c.driver, c.tractor, c.trailer]),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [state.jobs, query]);

  const activeJobs = useMemo(
    () =>
      filteredJobs
        .filter((b) => !getBookingProgress(b).done)
        .sort((a, b) => compareActiveBookings(a, b, now)),
    [filteredJobs, now]
  );

  const doneJobs = useMemo(
    () =>
      filteredJobs
        .filter((b) => getBookingProgress(b).done)
        .sort(
          (a, b) =>
            getBookingProgress(b).closedDate.localeCompare(
              getBookingProgress(a).closedDate
            ) || b.id.localeCompare(a.id)
        ),
    [filteredJobs]
  );

  const stats = useMemo(() => {
    let activeBookings = 0;
    let totalContainers = 0;
    let returnedContainers = 0;
    let pendingReimburse = 0;
    let estimatedProfit = 0;

    for (const job of state.jobs) {
      const p = getBookingProgress(job);
      if (!p.done) activeBookings += 1;
      totalContainers += Number(job.quantity || 0);
      returnedContainers += p.returned;
      for (const c of job.containers) {
        pendingReimburse += calcPendingReimbursable(c.expenses || []);
        if (c.cost) {
          estimatedProfit += calculateTripCost(c.cost, job.freightRate).netProfit;
        }
      }
    }
    return {
      activeBookings,
      totalContainers,
      returnedContainers,
      pendingReimburse,
      estimatedProfit,
    };
  }, [state.jobs]);

  const renderCard = (b: Booking, isActive: boolean) => {
    const progress = getBookingProgress(b);
    const pending = calcPendingReimbursable(
      b.containers.flatMap((c) => c.expenses || [])
    );
    const isOverdue =
      !progress.done &&
      Boolean(b.plannedPickup) &&
      Boolean(now) &&
      (b.plannedPickup || "") < now &&
      progress.received < Number(b.quantity);
    const cutoff = !progress.done ? getCutoffUrgency(b.cutoffDate, now) : null;
    const deadlineLabel = b.jobType === "Import" ? "Free Time" : "Cut-off";

    return (
      <Link
        key={b.id}
        href={`/bookings/${encodeURIComponent(b.id)}`}
        className={`block bg-white rounded-xl border p-4 hover:shadow-md transition-all ${
          isActive
            ? "border-slate-200 border-l-4 border-l-rose-500 hover:border-slate-300"
            : "border-slate-200 hover:border-slate-300"
        }`}
      >
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
              {b.id}
            </span>
            <span
              className={`text-[11px] font-bold px-2 py-0.5 rounded border ${
                b.jobType === "Import"
                  ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                  : b.jobType === "ย้ายตู้เปล่า"
                  ? "bg-slate-100 text-slate-600 border-slate-200"
                  : "bg-teal-50 text-teal-700 border-teal-200"
              }`}
            >
              {b.jobType || "Export"}
            </span>
            <span className="text-sm font-semibold text-slate-700">
              {b.customer}
            </span>
            {b.temperature && (
              <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200">
                <Snowflake className="h-3 w-3" />
                {b.temperature}°C
              </span>
            )}
            {cutoff && (cutoff.level === "overdue" || cutoff.level === "soon") && (
              <span
                className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full border ${
                  cutoff.level === "overdue"
                    ? "bg-rose-100 text-rose-800 border-rose-300"
                    : "bg-amber-100 text-amber-800 border-amber-300"
                }`}
              >
                <AlertTriangle className="h-3 w-3" />
                {cutoff.level === "overdue"
                  ? `เลย ${deadlineLabel} (${formatThaiDate(b.cutoffDate)})`
                  : cutoff.daysLeft === 0
                  ? `${deadlineLabel} วันนี้!`
                  : `${deadlineLabel} อีก ${cutoff.daysLeft} วัน`}
              </span>
            )}
          </div>
          <span
            className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
              progress.done
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-rose-50 text-rose-700 border border-rose-200"
            }`}
          >
            {progress.done ? "คืนตู้ครบแล้ว" : "กำลังดำเนินการ"}
          </span>
        </div>

        <h3 className="text-base font-bold text-slate-900 mt-2 flex items-center gap-1.5">
          {formatRoute(b) || b.customer}
        </h3>

        <div className="mt-2 flex items-center justify-between gap-2 flex-wrap text-xs text-slate-600">
          <div className="flex items-center gap-3 flex-wrap">
            <span>
              {progress.done
                ? `สิ้นสุด ${formatThaiDate(progress.closedDate)} · คืนครบ ${progress.returned} ตู้`
                : `รับแล้ว ${progress.received} · คืนแล้ว ${progress.returned} / ${b.quantity} ตู้`}
            </span>
            {b.plannedPickup && !progress.done && (
              <span
                className={`inline-flex items-center gap-1 font-semibold ${
                  isOverdue ? "text-rose-600" : "text-amber-700"
                }`}
              >
                {isOverdue && <AlertTriangle className="h-3.5 w-3.5" />}
                {isOverdue ? "เลยวันนัดรับตู้" : "นัดรับตู้"}{" "}
                {formatThaiDate(b.plannedPickup)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {pending > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
                รอเบิกคืน {formatMoney(pending)} บ.
              </span>
            )}
            <span className="inline-flex items-center gap-0.5 text-[#195c72] font-semibold">
              ดูรายละเอียด <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </div>
        </div>
      </Link>
    );
  };

  if (!ready) {
    return (
      <div className="py-20 text-center text-slate-500 text-sm">
        กำลังโหลดข้อมูลงานขนส่ง...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900">
            ติดตามงานขนส่ง
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            ภาพรวมคิวบุ๊กกิ้ง การปล่อยตู้คอนเทนเนอร์ ต้นทุนเที่ยวรถ และยอดเบิกคืนลูกค้า
          </p>
        </div>
        <Link
          href="/bookings/new"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#195c72] hover:bg-[#134758] text-white text-sm font-semibold shadow-sm"
        >
          <Plus className="h-4 w-4" />
          ลงบุ๊กกิ้งใหม่
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>บุ๊กกิ้งกำลังวิ่ง</span>
            <Container className="h-4 w-4 text-rose-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5">
            {stats.activeBookings}{" "}
            <span className="text-xs font-normal text-slate-500">บุ๊กกิ้ง</span>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>ตู้คืนแล้ว / ทั้งหมด</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5">
            {stats.returnedContainers}
            <span className="text-sm font-normal text-slate-400">
              {" "}
              / {stats.totalContainers} ตู้
            </span>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>ยอดรอเบิกคืนลูกค้า</span>
            <Wallet className="h-4 w-4 text-amber-600" />
          </div>
          <div className="text-xl md:text-2xl font-bold text-amber-700 mt-1.5">
            ฿{formatMoney(stats.pendingReimburse)}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>กำไรสุทธิสะสม (ที่ลงต้นทุน)</span>
            <TrendingUp className="h-4 w-4 text-cyan-600" />
          </div>
          <div
            className={`text-xl md:text-2xl font-bold mt-1.5 ${
              stats.estimatedProfit >= 0 ? "text-emerald-700" : "text-rose-600"
            }`}
          >
            ฿{formatMoney(stats.estimatedProfit)}
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="ค้นหาเลขบุ๊กกิ้ง (BK-...), ชื่อลูกค้า, เบอร์ตู้, คนขับ หรือทะเบียนรถ..."
          className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 focus:border-[#195c72] focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
        />
      </div>

      {/* Active Queue */}
      <section className="rounded-2xl border border-rose-200 bg-rose-50/60 p-4 md:p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-rose-800">กำลังดำเนินการ</h2>
          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800">
            {activeJobs.length} บุ๊กกิ้ง
          </span>
        </div>
        {activeJobs.length > 0 ? (
          <div className="space-y-2.5">
            {activeJobs.map((b) => renderCard(b, true))}
          </div>
        ) : (
          <p className="text-sm text-slate-500 py-4 text-center">
            ไม่มีบุ๊กกิ้งที่กำลังดำเนินการ
          </p>
        )}
      </section>

      {/* Completed Queue */}
      <section className="rounded-2xl border border-slate-200 bg-slate-200/50 p-4 md:p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-800">สิ้นสุดแล้ว</h2>
          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-200 text-slate-700">
            {doneJobs.length} บุ๊กกิ้ง
          </span>
        </div>
        {doneJobs.length > 0 ? (
          <div className="space-y-2.5">
            {doneJobs.map((b) => renderCard(b, false))}
          </div>
        ) : (
          <p className="text-sm text-slate-500 py-4 text-center">
            ยังไม่มีบุ๊กกิ้งที่สิ้นสุด
          </p>
        )}
      </section>
    </div>
  );
}
