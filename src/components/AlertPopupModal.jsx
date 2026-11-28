import React from 'react';
import {
  BellRing, X, Receipt, Truck, UserCheck, Briefcase, ArrowRight, CheckCircle2, Fuel, FileClock, Cpu, ArrowLeftRight
} from 'lucide-react';
import { fmtMoney, fmtNum } from '../api.js';

export default function AlertPopupModal({ alerts, open, onClose, onJump, roleLabel = 'ทุกฝ่าย' }) {
  if (!open || !alerts) return null;

  const {
    totalCount = 0,
    overdueBills = [],
    truckDocs = [],
    driverDocs = [],
    salesFollowups = [],
    fuelOverAlerts = [],
    pendingPodAlerts = [],
    itTicketAlerts = [],
    deptRequests = []
  } = alerts;

  const dayBadge = (daysLeft, expiredText = 'หมดอายุแล้ว') => {
    if (daysLeft < 0) {
      return (
        <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-bold text-white shrink-0">
          {expiredText} {Math.abs(daysLeft)} วัน!
        </span>
      );
    }
    if (daysLeft === 0) {
      return <span className="rounded-full bg-rose-500 px-2.5 py-0.5 text-[11px] font-bold text-white shrink-0">ครบกำหนดวันนี้!</span>;
    }
    return (
      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 shrink-0">
        อีก {daysLeft} วัน
      </span>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs" onClick={onClose}>
      <div className="animate-fade-up flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between bg-slate-900 px-5 sm:px-6 py-4 text-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white shadow-md">
              <BellRing className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm sm:text-base font-extrabold">แจ้งเตือนด่วนเฉพาะแผนก</h3>
                <span className="rounded-full bg-blue-500/25 border border-blue-400/40 px-2.5 py-0.5 text-[10px] font-bold text-blue-200">
                  {roleLabel}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                คัดกรองเฉพาะงานที่เกี่ยวข้องกับฝ่ายคุณ: <b>{totalCount} รายการ</b>
              </p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {totalCount === 0 && (
            <div className="py-10 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
              <div className="mt-2 font-bold text-slate-800">ยอดเยี่ยม! ไม่มีรายการด่วนค้างในส่วนของ {roleLabel}</div>
              <p className="text-xs text-slate-500 mt-1">ระบบคัดกรองแจ้งเตือนเฉพาะเรื่องที่เกี่ยวกับแผนกคุณเท่านั้น</p>
            </div>
          )}

          {/* Cross-Department Pending Requests (ALL ROLES) */}
          {deptRequests.length > 0 && (
            <div className="rounded-2xl border border-cyan-200 bg-cyan-50/70 p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <h4 className="flex items-center gap-1.5 text-sm font-bold text-cyan-900">
                  <ArrowLeftRight className="h-4 w-4 text-cyan-600" />
                  คำขอข้อมูลข้ามแผนกที่รอฝ่ายคุณอนุมัติ ({deptRequests.length} รายการ)
                </h4>
                <button onClick={() => { onJump('requests'); onClose(); }} className="inline-flex items-center gap-1 text-xs font-bold text-cyan-800 hover:underline">
                  ไปตอบคำขอ <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="space-y-2">
                {deptRequests.map((r) => (
                  <div key={r.id} className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs shadow-2xs">
                    <div className="min-w-0">
                      <div className="font-bold text-slate-800 truncate">{r.req_no} · {r.subject}</div>
                      <div className="text-slate-500">ขอจากฝ่าย: {r.from_role}</div>
                    </div>
                    <span className="rounded-full bg-cyan-100 px-2.5 py-0.5 text-[10px] font-bold text-cyan-800 shrink-0">รออนุมัติ</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ACCOUNTING / ADMIN: Overdue Billing */}
          {overdueBills.length > 0 && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <h4 className="flex items-center gap-1.5 text-sm font-bold text-rose-900">
                  <Receipt className="h-4 w-4 text-rose-600" />
                  บิลวางเงินลูกค้าเลยกำหนด / ใกล้ครบเครดิต ({overdueBills.length} บิล)
                </h4>
                <button onClick={() => { onJump('billing'); onClose(); }} className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 hover:underline">
                  ไปหน้าวางบิล <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="space-y-2">
                {overdueBills.map((b) => (
                  <div key={b.id} className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs shadow-2xs">
                    <div>
                      <div className="font-bold text-slate-800">{b.doc_no} · {b.customer_name}</div>
                      <div className="text-slate-500">ครบกำหนด: {b.due_date} • ยอดรับสุทธิ: <b className="text-rose-700">฿{fmtMoney(b.net_receivable)}</b></div>
                    </div>
                    {dayBadge(b.days_left, 'เลยกำหนดชำระ')}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ACCOUNTING / ADMIN: Pending POD Jobs */}
          {pendingPodAlerts.length > 0 && (
            <div className="rounded-2xl border border-orange-200 bg-orange-50/70 p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <h4 className="flex items-center gap-1.5 text-sm font-bold text-orange-900">
                  <FileClock className="h-4 w-4 text-orange-600" />
                  ใบงานค้างส่งเอกสาร POD (ยังวางบิลไม่ได้ {pendingPodAlerts.length} เที่ยว)
                </h4>
                <button onClick={() => { onJump('billing'); onClose(); }} className="inline-flex items-center gap-1 text-xs font-bold text-orange-800 hover:underline">
                  ติดตาม POD <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="space-y-2">
                {pendingPodAlerts.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs shadow-2xs">
                    <div>
                      <div className="font-bold text-slate-800">{p.job_no} · {p.customer_name}</div>
                      <div className="text-slate-500">{p.job_date} • {p.route_name}</div>
                    </div>
                    <span className="font-bold text-orange-700 tabular-nums">฿{fmtMoney(p.total_revenue)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* FUEL / ADMIN: Fuel Over-Budget */}
          {fuelOverAlerts.length > 0 && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <h4 className="flex items-center gap-1.5 text-sm font-bold text-amber-900">
                  <Fuel className="h-4 w-4 text-amber-600" />
                  เที่ยววิ่งใช้น้ำมันเกินเกณฑ์มาตรฐาน (&gt; 3 ลิตร • {fuelOverAlerts.length} เที่ยว)
                </h4>
                <button onClick={() => { onJump('fuel'); onClose(); }} className="inline-flex items-center gap-1 text-xs font-bold text-amber-800 hover:underline">
                  ตรวจเรทน้ำมัน <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="space-y-2">
                {fuelOverAlerts.map((f) => (
                  <div key={f.id} className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs shadow-2xs">
                    <div>
                      <div className="font-bold text-slate-800">{f.job_no} · {f.plate_head || '-'} ({f.driver_name || '-'})</div>
                      <div className="text-slate-500">{f.route_name} ({f.job_date})</div>
                    </div>
                    <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 shrink-0">
                      เกิน {fmtNum(Math.abs(f.fuel_diff_liters))} ลิตร
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* DISPATCHER / ADMIN: Truck Docs & PM */}
          {truckDocs.length > 0 && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <h4 className="flex items-center gap-1.5 text-sm font-bold text-amber-900">
                  <Truck className="h-4 w-4 text-amber-600" />
                  ภาษี / พรบ. / รอบซ่อม PM / หางพ่วง Drop ค้าง ({truckDocs.length} รายการ)
                </h4>
                <button onClick={() => { onJump('master'); onClose(); }} className="inline-flex items-center gap-1 text-xs font-bold text-amber-800 hover:underline">
                  ไปหน้าคลังรถ <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="space-y-2">
                {truckDocs.map((t) => (
                  <div key={t.id} className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs shadow-2xs">
                    <div>
                      <div className="font-bold text-slate-800">รถ {t.plate_head} — {t.doc_label}</div>
                      <div className="text-slate-500">{t.expiry_date}</div>
                    </div>
                    {dayBadge(t.days_left, 'หมดอายุแล้ว')}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* DISPATCHER / ADMIN: Driver Docs */}
          {driverDocs.length > 0 && (
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <h4 className="flex items-center gap-1.5 text-sm font-bold text-indigo-900">
                  <UserCheck className="h-4 w-4 text-indigo-600" />
                  ใบขับขี่ / บัตรประชาชน / บัตรผ่านท่า พขร. ใกล้หมดอายุ ({driverDocs.length} รายการ)
                </h4>
                <button onClick={() => { onJump('master'); onClose(); }} className="inline-flex items-center gap-1 text-xs font-bold text-indigo-700 hover:underline">
                  ไปหน้าข้อมูล พขร. <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="space-y-2">
                {driverDocs.map((d) => (
                  <div key={d.id} className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs shadow-2xs">
                    <div>
                      <div className="font-bold text-slate-800">{d.name} — {d.doc_label}</div>
                      <div className="text-slate-500">วันหมดอายุ: {d.expiry_date}</div>
                    </div>
                    {dayBadge(d.days_left, 'หมดอายุแล้ว')}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SALES / ADMIN: Sales Follow-ups */}
          {salesFollowups.length > 0 && (
            <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <h4 className="flex items-center gap-1.5 text-sm font-bold text-blue-900">
                  <Briefcase className="h-4 w-4 text-blue-600" />
                  นัดติดตามลูกค้างานขายถึงกำหนด ({salesFollowups.length} ราย)
                </h4>
                <button onClick={() => { onJump('sales'); onClose(); }} className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 hover:underline">
                  ไปหน้าเซลล์ <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="space-y-2">
                {salesFollowups.map((s) => (
                  <div key={s.id} className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs shadow-2xs">
                    <div>
                      <div className="font-bold text-slate-800">{s.company_name}</div>
                      <div className="text-slate-500">ผู้ติดต่อ: {s.contact_name || '-'} • นัดวันที่: {s.due_date}</div>
                    </div>
                    {dayBadge(s.days_left, 'เลยนัด')}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* IT / ADMIN: Open IT Tickets */}
          {itTicketAlerts.length > 0 && (
            <div className="rounded-2xl border border-violet-200 bg-violet-50/70 p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <h4 className="flex items-center gap-1.5 text-sm font-bold text-violet-900">
                  <Cpu className="h-4 w-4 text-violet-600" />
                  รายการแจ้งซ่อมไอที (IT Tickets) ค้างดำเนินการ ({itTicketAlerts.length} รายการ)
                </h4>
                <button onClick={() => { onJump('it'); onClose(); }} className="inline-flex items-center gap-1 text-xs font-bold text-violet-800 hover:underline">
                  ไปหน้าไอที <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="space-y-2">
                {itTicketAlerts.map((tk) => (
                  <div key={tk.id} className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs shadow-2xs">
                    <div>
                      <div className="font-bold text-slate-800">{tk.ticket_no} · {tk.title}</div>
                      <div className="text-slate-500">ผู้แจ้ง: {tk.requester || '-'} • สถานะ: {tk.status}</div>
                    </div>
                    <span className="rounded-full bg-violet-100 px-2.5 py-0.5 text-[10px] font-bold text-violet-800 shrink-0">{tk.priority}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-slate-100 bg-slate-50 px-5 py-3">
          <button onClick={onClose} className="rounded-xl bg-slate-900 hover:bg-slate-800 px-5 py-2 text-xs font-bold text-white">
            รับทราบ / ปิดหน้าต่าง
          </button>
        </div>
      </div>
    </div>
  );
}
