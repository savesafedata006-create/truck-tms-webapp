import React from 'react';
import {
  TrendingUp, Fuel, Users, Truck, AlertTriangle, FileWarning, CheckCircle2, Download
} from 'lucide-react';
import { fmtMoney, fmtNum } from '../api.js';

export default function DashboardTab({ data, month, onNavigate }) {
  if (!data) {
    return <div className="p-8 text-center text-slate-400">กำลังโหลดข้อมูลภาพรวม...</div>;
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
      color: 'bg-blue-600'
    },
    {
      label: 'ค่าน้ำมันจริงทั้งหมด',
      value: `฿${fmtMoney(summary.total_fuel_cost)}`,
      sub: `เติมจริง ${fmtNum(summary.total_actual_fuel)} ลิตร / เกณฑ์ ${fmtNum(summary.total_std_fuel)} ลิตร`,
      icon: Fuel,
      color: 'bg-amber-500'
    },
    {
      label: 'ค่าเที่ยว + เบี้ยเลี้ยง + โบนัส',
      value: `฿${fmtMoney(summary.total_driver_cost)}`,
      sub: `ค้างส่งเอกสาร POD ${summary.pending_pod} เที่ยว`,
      icon: Users,
      color: 'bg-indigo-600'
    },
    {
      label: 'กำไรขั้นต้น (จากเที่ยววิ่ง)',
      value: `฿${fmtMoney(summary.total_profit)}`,
      sub: `อัตรากำไร ${profitMargin}% | หักซ่อมบำรุงแล้ว ฿${fmtMoney(netAfterMaint)}`,
      icon: CheckCircle2,
      color: summary.total_profit >= 0 ? 'bg-emerald-600' : 'bg-rose-600'
    }
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-800">ภาพรวมการเดินรถและกำไรขาดทุน</h2>
          <p className="text-sm text-slate-500">สรุปรายรับ ต้นทุนน้ำมัน ค่าเที่ยว และแจ้งเตือนสำคัญประจำงวด {month || 'ทั้งหมด'}</p>
        </div>
        <a
          href={`/api/export/jobs?month=${encodeURIComponent(month)}`}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-emerald-700"
        >
          <Download className="h-4 w-4" />
          Export รายงานเที่ยววิ่ง (Excel)
        </a>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">{c.label}</p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">{c.value}</p>
                </div>
                <div className={`rounded-lg p-2.5 text-white ${c.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-3 text-xs text-slate-500">{c.sub}</p>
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
