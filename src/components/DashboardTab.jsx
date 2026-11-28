import React from 'react';
import {
  TrendingUp, Fuel, Users, Truck, AlertTriangle, FileWarning, CheckCircle2, Download, Plus, CalendarClock, Receipt, ScanLine
} from 'lucide-react';
import { fmtMoney, fmtNum } from '../api.js';

export default function DashboardTab({ data, month, onNavigate }) {
  if (!data) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 animate-pulse">
        {[1, 2, 3, 4].map((i) => <div key={i} className="h-32 rounded-2xl bg-slate-200/70" />)}
      </div>
    );
  }

  const { summary, truckAlerts, driverAlerts, fuelOverJobs, truckPerformance } = data;
  const profitMargin = summary.total_revenue > 0
    ? ((summary.total_profit / summary.total_revenue) * 100).toFixed(1)
    : '0.0';
  const netAfterMaint = summary.total_profit - summary.maintenance_cost;

  const cards = [
    {
      label: 'รายรับค่าขนส่งรวม',
      value: `฿${fmtMoney(summary.total_revenue)}`,
      sub: `${summary.total_jobs} เที่ยววิ่ง (กำลังวิ่ง ${summary.active_jobs})`,
      icon: TrendingUp,
      grad: 'from-blue-600 to-indigo-600',
      ring: 'border-blue-100'
    },
    {
      label: 'ค่าน้ำมันจริงทั้งหมด',
      value: `฿${fmtMoney(summary.total_fuel_cost)}`,
      sub: `เติมจริง ${fmtNum(summary.total_actual_fuel)} ลิตร / เกณฑ์ ${fmtNum(summary.total_std_fuel)} ลิตร`,
      icon: Fuel,
      grad: 'from-amber-500 to-orange-500',
      ring: 'border-amber-100'
    },
    {
      label: 'ค่าเที่ยว + เบี้ยเลี้ยง + โบนัส',
      value: `฿${fmtMoney(summary.total_driver_cost)}`,
      sub: `ค้างส่งเอกสาร POD ${summary.pending_pod} เที่ยว`,
      icon: Users,
      grad: 'from-indigo-600 to-violet-600',
      ring: 'border-indigo-100'
    },
    {
      label: 'กำไรขั้นต้น (จากเที่ยววิ่ง)',
      value: `฿${fmtMoney(summary.total_profit)}`,
      sub: `Margin ${profitMargin}% • หักซ่อมแล้ว ฿${fmtMoney(netAfterMaint)}`,
      icon: CheckCircle2,
      grad: summary.total_profit >= 0 ? 'from-emerald-500 to-teal-600' : 'from-rose-500 to-red-600',
      ring: summary.total_profit >= 0 ? 'border-emerald-100' : 'border-rose-100'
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
      {/* Executive Welcome Hero + Quick Actions */}
      <div className="rounded-3xl bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 p-5 sm:p-6 text-white shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-0.5 text-[11px] font-bold text-emerald-300">
              ● Live Operations • งวด {month || 'ทั้งหมด'}
            </div>
            <h2 className="mt-1.5 text-xl sm:text-2xl font-extrabold tracking-tight">ศูนย์ควบคุมภาพรวมการเดินรถ & กำไรขาดทุน</h2>
            <p className="text-xs sm:text-sm text-slate-300">สรุปรายรับ ต้นทุนน้ำมัน ค่าเที่ยว กำไรรายคัน และแจ้งเตือนเอกสารสำคัญแบบเรียลไทม์</p>
          </div>
          <a
            href={`/api/export/jobs?month=${encodeURIComponent(month)}`}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 px-4 py-2.5 text-xs sm:text-sm font-extrabold text-slate-950 shadow-md transition"
          >
            <Download className="h-4 w-4" />
            Export เที่ยววิ่ง (Excel)
          </a>
        </div>

        <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-3">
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
                <div className="min-w-0">
                  <div className="font-extrabold text-sm text-white truncate">{qa.label}</div>
                  <div className="text-[11px] text-white/80 truncate">{qa.desc}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className={`rounded-2xl border ${c.ring} bg-white p-5 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition`}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold text-slate-500">{c.label}</p>
                  <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums">{c.value}</p>
                </div>
                <div className={`rounded-xl bg-gradient-to-br ${c.grad} p-2.5 text-white shadow-sm`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-3 text-xs font-medium text-slate-500">{c.sub}</p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Truck Performance */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-semibold text-slate-800">
              <Truck className="h-5 w-5 text-blue-600" />
              สรุปกำไรขาดทุนรายคัน (Profit per Truck)
            </h3>
            <button onClick={() => onNavigate('jobs')} className="text-xs text-blue-600 hover:underline">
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
                  <tr key={t.id} className="hover:bg-slate-50">
                    <td className="py-2.5 font-medium text-slate-800">
                      {t.plate_head}
                      <div className="text-xs font-normal text-slate-400">{t.brand}</div>
                    </td>
                    <td className="py-2.5 text-center">{t.trips}</td>
                    <td className="py-2.5 text-right">฿{fmtMoney(t.revenue)}</td>
                    <td className="py-2.5 text-right text-amber-600">฿{fmtMoney(t.fuel_cost)}</td>
                    <td className={`py-2.5 text-right font-semibold ${t.profit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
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

        {/* Alerts Panel */}
        <div className="space-y-4">
          {/* Fuel Over-Budget Alerts */}
          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-5">
            <h3 className="mb-3 flex items-center gap-2 font-semibold text-amber-900">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
              แจ้งเตือนเที่ยววิ่งที่ใช้น้ำมันเกินเกณฑ์ (&gt; 3 ลิตร)
            </h3>
            {fuelOverJobs.length === 0 ? (
              <p className="text-sm text-emerald-700">เยี่ยมมาก! ไม่มีเที่ยววิ่งที่น้ำมันเกินเกณฑ์ผิดปกติ</p>
            ) : (
              <div className="space-y-2">
                {fuelOverJobs.map((j) => (
                  <div key={j.id} className="flex items-center justify-between rounded-lg bg-white p-3 text-sm shadow-xs">
                    <div>
                      <span className="font-semibold text-slate-800">{j.job_no}</span> · {j.plate_head} ({j.driver_name})
                      <div className="text-xs text-slate-500">{j.route_name} ({j.job_date})</div>
                    </div>
                    <div className="text-right">
                      <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                        เกิน {fmtNum(Math.abs(j.fuel_diff_liters))} ลิตร
                      </span>
                      <div className="mt-0.5 text-xs text-slate-500">
                        จริง {j.actual_fuel_liters} / เกณฑ์ {j.std_fuel_liters} ล.
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Document Expiry Alerts */}
          <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-5">
            <h3 className="mb-3 flex items-center gap-2 font-semibold text-rose-900">
              <FileWarning className="h-5 w-5 text-rose-600" />
              แจ้งเตือนเอกสารรถ / ใบขับขี่ใกล้หมดอายุ (ภายใน 45 วัน)
            </h3>
            {truckAlerts.length === 0 && driverAlerts.length === 0 ? (
              <p className="text-sm text-emerald-700">เอกสารรถและใบขับขี่ทั้งหมดยังอยู่ในอายุการใช้งาน</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {truckAlerts.map((t) => (
                  <li key={`t-${t.id}`} className="rounded-lg bg-white px-3 py-2 text-slate-700 shadow-xs">
                    🚛 รถ <b>{t.plate_head}</b> — ภาษีหมด: <span className="text-rose-600">{t.tax_expiry || '-'}</span> | ประกันหมด: <span className="text-rose-600">{t.insurance_expiry || '-'}</span>
                  </li>
                ))}
                {driverAlerts.map((d) => (
                  <li key={`d-${d.id}`} className="rounded-lg bg-white px-3 py-2 text-slate-700 shadow-xs">
                    👤 คนขับ <b>{d.name}</b> ({d.license_type}) — ใบขับขี่หมดอายุ: <span className="text-rose-600">{d.license_expiry}</span>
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
