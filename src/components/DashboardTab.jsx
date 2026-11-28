import React from 'react';
import {
  TrendingUp, Fuel, Users, Truck, AlertTriangle, FileWarning, CheckCircle2, Download, Plus, CalendarClock, Receipt, ScanLine, ArrowUpRight, BarChart3, ShieldCheck
} from 'lucide-react';
import { fmtMoney, fmtNum } from '../api.js';

export default function DashboardTab({ data, month, onNavigate }) {
  if (!data) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-44 rounded-3xl bg-slate-200/80" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => <div key={i} className="h-32 rounded-2xl bg-slate-200/70" />)}
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-8 h-64 rounded-2xl bg-slate-200/60" />
          <div className="lg:col-span-4 h-64 rounded-2xl bg-slate-200/60" />
        </div>
      </div>
    );
  }

  const { summary, truckAlerts, driverAlerts, fuelOverJobs, truckPerformance } = data;
  const profitMargin = summary.total_revenue > 0
    ? ((summary.total_profit / summary.total_revenue) * 100).toFixed(1)
    : '0.0';
  const netAfterMaint = summary.total_profit - summary.maintenance_cost;

  // POD Completion Rate for Donut Ring (Flexport / Stripe visual standard)
  const totalJobsCount = Number(summary.total_jobs || 0);
  const pendingPodCount = Number(summary.pending_pod || 0);
  const completedPodCount = Math.max(0, totalJobsCount - pendingPodCount);
  const podPct = totalJobsCount > 0 ? Math.round((completedPodCount / totalJobsCount) * 100) : 100;
  const ringRadius = 40;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (podPct / 100) * ringCircumference;

  // Fuel Efficiency Ratio (Actual vs Standard)
  const stdFuel = Number(summary.total_std_fuel || 0);
  const actFuel = Number(summary.total_actual_fuel || 0);
  const fuelDiffPct = stdFuel > 0 ? (((actFuel - stdFuel) / stdFuel) * 100).toFixed(1) : '0.0';

  // Top 6 Trucks for Bento Bar Visualization
  const topTrucks = [...(truckPerformance || [])]
    .sort((a, b) => (b.revenue || 0) - (a.revenue || 0))
    .slice(0, 6);
  const maxTruckRev = Math.max(1, ...topTrucks.map((t) => Number(t.revenue || 0)));

  const cards = [
    {
      label: 'รายรับค่าขนส่งรวม',
      value: `฿${fmtMoney(summary.total_revenue)}`,
      sub: `${summary.total_jobs} เที่ยววิ่ง • กำลังวิ่ง ${summary.active_jobs}`,
      badge: `${summary.total_jobs} เที่ยว`,
      badgeColor: 'bg-blue-50 text-blue-700',
      icon: TrendingUp,
      grad: 'from-blue-600 to-indigo-600',
      targetTab: 'jobs'
    },
    {
      label: 'ค่าน้ำมันจริงทั้งหมด',
      value: `฿${fmtMoney(summary.total_fuel_cost)}`,
      sub: `จริง ${fmtNum(actFuel)} ล. / เกณฑ์ ${fmtNum(stdFuel)} ล.`,
      badge: Number(fuelDiffPct) > 0 ? `+${fuelDiffPct}%` : `${fuelDiffPct}%`,
      badgeColor: Number(fuelDiffPct) > 3 ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700',
      icon: Fuel,
      grad: 'from-amber-500 to-orange-500',
      targetTab: 'fuel'
    },
    {
      label: 'ค่าเที่ยว + เบี้ยเลี้ยง + โบนัส',
      value: `฿${fmtMoney(summary.total_driver_cost)}`,
      sub: `ค้างส่งเอกสาร POD ${pendingPodCount} เที่ยว`,
      badge: `POD ${podPct}%`,
      badgeColor: podPct >= 85 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700',
      icon: Users,
      grad: 'from-indigo-600 to-violet-600',
      targetTab: 'payroll'
    },
    {
      label: 'กำไรขั้นต้น (จากเที่ยววิ่ง)',
      value: `฿${fmtMoney(summary.total_profit)}`,
      sub: `หักซ่อมแล้ว ฿${fmtMoney(netAfterMaint)}`,
      badge: `Margin ${profitMargin}%`,
      badgeColor: summary.total_profit >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700',
      icon: CheckCircle2,
      grad: summary.total_profit >= 0 ? 'from-emerald-500 to-teal-600' : 'from-rose-500 to-red-600',
      targetTab: 'billing'
    }
  ];

  const quickActions = [
    { id: 'jobs', label: 'เปิดใบงานใหม่', desc: 'จัดหัว+หาง / รถร่วม', icon: Plus, style: 'from-blue-600 to-blue-700' },
    { id: 'planning', label: 'วางแผน 24 ชม.', desc: '10 หัว:30 หาง / กะ', icon: CalendarClock, style: 'from-indigo-600 to-violet-700' },
    { id: 'billing', label: 'วางบิล / 50 ทวิ', desc: 'พิมพ์ A4 / ล็อกงบ', icon: Receipt, style: 'from-emerald-600 to-teal-700' },
    { id: 'scanner', label: 'สแกนบิล OCR', desc: 'ถ่ายสลิปปั๊ม/ซ่อม', icon: ScanLine, style: 'from-amber-500 to-orange-600' }
  ];

  return (
    <div className="space-y-6">
      {/* Executive Welcome Hero + Quick Actions (5-Second Rule) */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 p-5 sm:p-6 text-white shadow-xl ring-1 ring-white/10">
        <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-blue-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-emerald-500/15 blur-3xl" />

        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/15 border border-emerald-400/25 px-3 py-0.5 text-[11px] font-bold text-emerald-300">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              Live Operations • งวด {month || 'ทั้งหมด'}
            </div>
            <h2 className="mt-2 text-xl sm:text-2xl font-extrabold tracking-tight">ศูนย์ควบคุมภาพรวมการเดินรถ & กำไรขาดทุน</h2>
            <p className="text-xs sm:text-sm text-slate-300">ออกแบบตามมาตรฐาน Bento Grid + Management by Exception เห็นกำไร ต้นทุน และจุดเสี่ยงภายใน 5 วินาที</p>
          </div>
          <a
            href={`/api/export/jobs?month=${encodeURIComponent(month)}`}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 px-4 py-2.5 text-xs sm:text-sm font-extrabold text-slate-950 shadow-lg shadow-emerald-500/20 transition"
          >
            <Download className="h-4 w-4" />
            Export เที่ยววิ่ง (Excel)
          </a>
        </div>

        <div className="relative mt-5 grid grid-cols-2 lg:grid-cols-4 gap-3">
          {quickActions.map((qa) => {
            const Icon = qa.icon;
            return (
              <button
                key={qa.id}
                onClick={() => onNavigate(qa.id)}
                className={`group flex items-center gap-3 rounded-2xl bg-gradient-to-br ${qa.style} p-3.5 text-left shadow-md border border-white/15 hover:-translate-y-0.5 hover:shadow-xl transition`}
              >
                <div className="rounded-xl bg-white/20 p-2.5 text-white group-hover:scale-105 transition">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-extrabold text-sm text-white truncate">{qa.label}</div>
                  <div className="text-[11px] text-white/80 truncate">{qa.desc}</div>
                </div>
                <ArrowUpRight className="h-4 w-4 text-white/60 group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition shrink-0 hidden sm:block" />
              </button>
            );
          })}
        </div>
      </div>

      {/* KPI Bento Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <button
              key={c.label}
              onClick={() => onNavigate(c.targetTab)}
              className="bento-card group p-5 text-left hover:-translate-y-0.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-500">{c.label}</p>
                  <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums truncate">{c.value}</p>
                </div>
                <div className={`rounded-xl bg-gradient-to-br ${c.grad} p-2.5 text-white shadow-sm group-hover:scale-105 transition shrink-0`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-slate-500 truncate">{c.sub}</p>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${c.badgeColor}`}>
                  {c.badge}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Asymmetric 12-Col Bento Analytics Row (Stripe + Flexport + Samsara Standard) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left 8 Cols: Interactive Revenue vs Fuel & Profit Bar Chart per Truck */}
        <div className="bento-card lg:col-span-8 p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-800">
                <BarChart3 className="h-4 w-4 text-blue-600" />
                กราฟเปรียบเทียบรายรับ • ค่าน้ำมัน • กำไรรายคัน (Top 6 รถทำเงิน)
              </h3>
              <p className="text-[11px] text-slate-500">แสดงสัดส่วนต้นทุนเทียบรายรับจริง เพื่อจับสัญญาณรถที่กำไรต่ำทันที</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-600">
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-blue-500" />รายรับ</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-amber-400" />น้ำมัน</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />กำไร</span>
            </div>
          </div>

          {topTrucks.length === 0 ? (
            <div className="flex h-40 items-center justify-center rounded-xl bg-slate-50 text-xs text-slate-400">
              ยังไม่มีข้อมูลเที่ยววิ่งในงวดเดือนนี้
            </div>
          ) : (
            <div className="space-y-3">
              {topTrucks.map((t) => {
                const revW = Math.max(4, Math.round(((t.revenue || 0) / maxTruckRev) * 100));
                const fuelW = Math.max(2, Math.round(((t.fuel_cost || 0) / maxTruckRev) * 100));
                const profW = t.profit > 0 ? Math.max(2, Math.round((t.profit / maxTruckRev) * 100)) : 0;
                return (
                  <div key={t.id} className="group rounded-xl p-2 hover:bg-slate-50/90 transition">
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <div className="font-bold text-slate-800">
                        {t.plate_head} <span className="font-normal text-slate-400">({t.trips} เที่ยว)</span>
                      </div>
                      <div className="flex items-center gap-3 tabular-nums">
                        <span className="text-slate-500">รับ ฿{fmtMoney(t.revenue)}</span>
                        <span className={`font-extrabold ${t.profit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                          กำไร ฿{fmtMoney(t.profit)}
                        </span>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-500" style={{ width: `${revW}%` }} />
                      </div>
                      <div className="flex gap-1.5 h-1.5 w-full">
                        <div className="h-full rounded-full bg-amber-400 transition-all duration-500" style={{ width: `${fuelW}%` }} title={`น้ำมัน ฿${fmtMoney(t.fuel_cost)}`} />
                        {profW > 0 && (
                          <div className="h-full rounded-full bg-emerald-500 transition-all duration-500" style={{ width: `${profW}%` }} title={`กำไร ฿${fmtMoney(t.profit)}`} />
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right 4 Cols: POD Completion Donut Ring & Health Summary */}
        <div className="bento-card lg:col-span-4 p-5 flex flex-col justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-800">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              ความพร้อมเอกสาร POD & การวางบิล
            </h3>
            <p className="text-[11px] text-slate-500">สัดส่วนใบงานที่ส่งเอกสารเซ็นรับคืนครบแล้ว</p>
          </div>

          <div className="my-4 flex items-center justify-center gap-5">
            <div className="relative flex h-28 w-28 items-center justify-center">
              <svg className="h-28 w-28 -rotate-90" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r={ringRadius} fill="none" stroke="#e2e8f0" strokeWidth="10" />
                <circle
                  cx="50"
                  cy="50"
                  r={ringRadius}
                  fill="none"
                  stroke={podPct >= 80 ? '#10b981' : podPct >= 50 ? '#f59e0b' : '#ef4444'}
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-700"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl font-extrabold text-slate-900 tabular-nums">{podPct}%</span>
                <span className="text-[10px] font-semibold text-slate-400">POD ครบ</span>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div>
                <div className="text-slate-400">ส่ง POD แล้ว</div>
                <div className="font-extrabold text-emerald-600 tabular-nums">{completedPodCount} เที่ยว</div>
              </div>
              <div>
                <div className="text-slate-400">ค้างส่ง POD</div>
                <div className="font-extrabold text-amber-600 tabular-nums">{pendingPodCount} เที่ยว</div>
              </div>
              <div>
                <div className="text-slate-400">ค่าซ่อมบำรุงงวดนี้</div>
                <div className="font-extrabold text-slate-800 tabular-nums">฿{fmtMoney(summary.maintenance_cost || 0)}</div>
              </div>
            </div>
          </div>

          <button
            onClick={() => onNavigate('billing')}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 text-xs font-bold text-slate-700 hover:bg-blue-50 hover:border-blue-200 hover:text-blue-700 transition"
          >
            ไปหน้าวางบิล & ติดตามเอกสาร →
          </button>
        </div>
      </div>

      {/* Bottom Row: Profit Table & Management-by-Exception Alerts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Truck Performance Table */}
        <div className="bento-card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-bold text-slate-800">
              <Truck className="h-5 w-5 text-blue-600" />
              สรุปกำไรขาดทุนรายคัน (Profit per Truck)
            </h3>
            <button onClick={() => onNavigate('jobs')} className="text-xs font-semibold text-blue-600 hover:underline">
              ดูทุกเที่ยว →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="py-2">ทะเบียนหัวลาก</th>
                  <th className="py-2 text-center">เที่ยว</th>
                  <th className="py-2 text-right">รายรับ</th>
                  <th className="py-2 text-right">ค่าน้ำมัน</th>
                  <th className="py-2 text-right">กำไรสุทธิ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {truckPerformance.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/90 transition">
                    <td className="py-2.5 font-semibold text-slate-800">
                      {t.plate_head}
                      <div className="text-xs font-normal text-slate-400">{t.brand}</div>
                    </td>
                    <td className="py-2.5 text-center">{t.trips}</td>
                    <td className="py-2.5 text-right">฿{fmtMoney(t.revenue)}</td>
                    <td className="py-2.5 text-right text-amber-600">฿{fmtMoney(t.fuel_cost)}</td>
                    <td className={`py-2.5 text-right font-bold ${t.profit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                      ฿{fmtMoney(t.profit)}
                    </td>
                  </tr>
                ))}
                {truckPerformance.length === 0 && (
                  <tr><td colSpan={5} className="py-6 text-center text-slate-400">ยังไม่มีข้อมูลรถ</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Management-by-Exception Alerts Panel */}
        <div className="space-y-4">
          {/* Fuel Over-Budget Alerts */}
          <div className="rounded-2xl border border-amber-200/80 bg-amber-50/50 p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold text-amber-900">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                แจ้งเตือนน้ำมันเกินเกณฑ์ (&gt; 3 ลิตร)
              </h3>
              <button onClick={() => onNavigate('fuel')} className="text-[11px] font-bold text-amber-700 hover:underline">
                เช็กเรทน้ำมัน →
              </button>
            </div>
            {fuelOverJobs.length === 0 ? (
              <div className="rounded-xl bg-white/90 px-3.5 py-2.5 text-xs font-semibold text-emerald-700 border border-emerald-100">
                ✓ ปกติทั้งหมด — ไม่มีเที่ยววิ่งที่ใช้น้ำมันเกินเกณฑ์ผิดปกติ
              </div>
            ) : (
              <div className="space-y-2">
                {fuelOverJobs.map((j) => (
                  <div key={j.id} className="flex items-center justify-between rounded-xl bg-white p-3 text-sm shadow-2xs border border-amber-100">
                    <div>
                      <span className="font-bold text-slate-800">{j.job_no}</span> · {j.plate_head} ({j.driver_name})
                      <div className="text-xs text-slate-500">{j.route_name} ({j.job_date})</div>
                    </div>
                    <div className="text-right">
                      <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-700">
                        เกิน {fmtNum(Math.abs(j.fuel_diff_liters))} ลิตร
                      </span>
                      <div className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                        จริง {j.actual_fuel_liters} / เกณฑ์ {j.std_fuel_liters} ล.
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Document Expiry Alerts */}
          <div className="rounded-2xl border border-rose-200/80 bg-rose-50/50 p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold text-rose-900">
                <FileWarning className="h-4 w-4 text-rose-600" />
                เอกสารรถ / ใบขับขี่ใกล้หมดอายุ (45 วัน)
              </h3>
              <button onClick={() => onNavigate('master')} className="text-[11px] font-bold text-rose-700 hover:underline">
                จัดการคลังรถ →
              </button>
            </div>
            {truckAlerts.length === 0 && driverAlerts.length === 0 ? (
              <div className="rounded-xl bg-white/90 px-3.5 py-2.5 text-xs font-semibold text-emerald-700 border border-emerald-100">
                ✓ เอกสารรถและใบขับขี่ทั้งหมดยังอยู่ในอายุการใช้งาน
              </div>
            ) : (
              <ul className="space-y-2 text-xs">
                {truckAlerts.map((t) => (
                  <li key={`t-${t.id}`} className="rounded-xl bg-white px-3.5 py-2.5 text-slate-700 shadow-2xs border border-rose-100">
                    🚛 รถ <b>{t.plate_head}</b> — ภาษีหมด: <span className="font-bold text-rose-600">{t.tax_expiry || '-'}</span> | ประกันหมด: <span className="font-bold text-rose-600">{t.insurance_expiry || '-'}</span>
                  </li>
                ))}
                {driverAlerts.map((d) => (
                  <li key={`d-${d.id}`} className="rounded-xl bg-white px-3.5 py-2.5 text-slate-700 shadow-2xs border border-rose-100">
                    👤 คนขับ <b>{d.name}</b> ({d.license_type}) — ใบขับขี่หมดอายุ: <span className="font-bold text-rose-600">{d.license_expiry}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
