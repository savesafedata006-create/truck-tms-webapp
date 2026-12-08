"use client";

import React, { useMemo, useState } from "react";
import { CalendarDays } from "lucide-react";
import { useTMS } from "./TMSProvider";
import { formatMoney, todayISO } from "@/lib/calculations";

export function MonthlyTripMatrixPanel() {
  const { state, toggleDriverLeaveDate } = useTMS();
  const [monthStr, setMonthStr] = useState(todayISO().slice(0, 7)); // YYYY-MM

  const daysInMonth = useMemo(() => {
    const [y, m] = monthStr.split("-").map(Number);
    if (!y || !m) return 31;
    return new Date(y, m, 0).getDate();
  }, [monthStr]);

  const dayList = useMemo(
    () => Array.from({ length: daysInMonth }, (_, i) => i + 1),
    [daysInMonth]
  );

  // Build driver rows combining trips + dailyExpenses (DRIVER_CASH) + leave dates
  const matrixRows = useMemo(() => {
    const drivers = state.masters.drivers || [];
    const leaveMap = state.driverLeaveDates || {};
    const dailyCash = (state.dailyExpenses || []).filter(
      (e) => e.kind === "DRIVER_CASH" && e.date.startsWith(monthStr)
    );

    return drivers.map((d) => {
      const byDay: Record<number, number> = {};
      // Pull from bookings/trips
      for (const job of state.jobs) {
        if (job.cancelled) continue;
        for (const c of job.containers) {
          if ((c.driver || "").trim() !== d.name.trim()) continue;
          const dateStr = (c.returnDate || c.pickup || job.plannedPickup || "").slice(
            0,
            10
          );
          if (!dateStr.startsWith(monthStr)) continue;
          const day = Number(dateStr.slice(8, 10));
          if (day >= 1 && day <= 31) {
            byDay[day] = (byDay[day] || 0) + Number(c.cost?.driverFee || 0);
          }
        }
      }
      // Pull from dailyExpenses (DRIVER_CASH)
      for (const e of dailyCash) {
        if ((e.driver || "").trim() !== d.name.trim()) continue;
        const day = Number(e.date.slice(8, 10));
        if (day >= 1 && day <= 31) {
          byDay[day] = (byDay[day] || 0) + Number(e.amount || 0);
        }
      }

      const leaveSet = new Set(
        (leaveMap[d.name] || []).filter((dt) => dt.startsWith(monthStr))
      );
      const leaveDays = leaveSet.size;
      const tripDays = Object.values(byDay).filter((v) => v > 0).length;
      const totalPay = Object.values(byDay).reduce((s, v) => s + v, 0);
      const workDays = Math.max(1, daysInMonth - leaveDays);
      const avgPerDay = totalPay / workDays;

      return {
        id: d.id,
        name: d.name,
        tractor: d.assignedTractor || "—",
        byDay,
        leaveSet,
        leaveDays,
        tripDays,
        workDays,
        totalPay,
        avgPerDay,
      };
    });
  }, [
    state.masters.drivers,
    state.jobs,
    state.dailyExpenses,
    state.driverLeaveDates,
    monthStr,
    daysInMonth,
  ]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-1.5">
            <CalendarDays className="h-4 w-4 text-[#195c72]" />
            ตารางสรุปค่าเที่ยว พขร. รายเดือน (วันที่ 1–{daysInMonth})
          </h2>
          <p className="text-[11px] text-slate-500">
            คลิกช่องวันที่ว่างเพื่อติ๊กวันลา (&ldquo;ล&rdquo;) — ระบบคำนวณวันทำงานจริงและรายได้เฉลี่ย/วันให้อัตโนมัติ
          </p>
        </div>
        <input
          type="month"
          value={monthStr}
          onChange={(e) => setMonthStr(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800"
        />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[1200px] text-[11px] text-left border-collapse">
          <thead className="bg-[#bfe3fb] text-slate-900 font-bold border-b border-sky-300">
            <tr className="divide-x divide-sky-200">
              <th className="px-3 py-2 sticky left-0 z-10 bg-[#bfe3fb] min-w-[155px] whitespace-nowrap">
                คนขับ / รถ
              </th>
              <th className="px-2 py-2 text-center whitespace-nowrap">เที่ยว</th>
              <th className="px-2 py-2 text-center whitespace-nowrap">ลา</th>
              <th className="px-2.5 py-2 text-right whitespace-nowrap">รวม (฿)</th>
              <th className="px-2.5 py-2 text-right whitespace-nowrap">เฉลี่ย/วัน</th>
              {dayList.map((day) => (
                <th key={day} className="px-1 py-2 text-center w-9 tabular-nums">
                  {day}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {matrixRows.length === 0 ? (
              <tr>
                <td
                  colSpan={5 + daysInMonth}
                  className="px-4 py-8 text-center text-slate-400"
                >
                  ยังไม่มีรายชื่อ พขร. ในทะเบียน
                </td>
              </tr>
            ) : (
              matrixRows.map((r) => (
                <tr key={r.id} className="hover:bg-sky-50/40 divide-x divide-slate-100">
                  <td className="px-3 py-2 sticky left-0 z-10 bg-white border-r border-slate-200 whitespace-nowrap">
                    <div className="font-bold text-slate-900">{r.name}</div>
                    <div className="text-[10px] text-slate-400">{r.tractor}</div>
                  </td>
                  <td className="px-2 py-2 text-center font-bold text-[#195c72] tabular-nums">
                    {r.tripDays}
                  </td>
                  <td className="px-2 py-2 text-center font-bold text-rose-600 tabular-nums">
                    {r.leaveDays}
                  </td>
                  <td className="px-2.5 py-2 text-right font-bold text-slate-900 tabular-nums whitespace-nowrap">
                    {formatMoney(r.totalPay)}
                  </td>
                  <td className="px-2.5 py-2 text-right font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                    {formatMoney(r.avgPerDay)}
                  </td>
                  {dayList.map((day) => {
                    const iso = `${monthStr}-${String(day).padStart(2, "0")}`;
                    const isLeave = r.leaveSet.has(iso);
                    const amt = r.byDay[day] || 0;
                    return (
                      <td
                        key={day}
                        onClick={() => {
                          if (!amt) toggleDriverLeaveDate(r.name, iso);
                        }}
                        title={
                          amt > 0
                            ? `วันที่ ${day}: ฿${formatMoney(amt)}`
                            : `คลิกเพื่อสลับวันลา ("ล") วันที่ ${day}`
                        }
                        className={`px-1 py-1.5 text-center tabular-nums select-none ${
                          amt > 0
                            ? "bg-emerald-50 text-emerald-800 font-bold"
                            : isLeave
                            ? "bg-rose-100 text-rose-700 font-extrabold cursor-pointer"
                            : "text-slate-300 hover:bg-slate-100 cursor-pointer"
                        }`}
                      >
                        {amt > 0
                          ? Math.round(amt)
                          : isLeave
                          ? "ล"
                          : "·"}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
