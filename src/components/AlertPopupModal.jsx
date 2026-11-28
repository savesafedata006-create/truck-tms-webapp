import React from 'react';
import {
  BellRing, X, Receipt, Truck, UserCheck, Briefcase, ArrowRight, CheckCircle2
} from 'lucide-react';
import { fmtMoney } from '../api.js';

export default function AlertPopupModal({ alerts, open, onClose, onJump }) {
  if (!open || !alerts) return null;

  const { totalCount, overdueBills, truckDocs, driverDocs, salesFollowups } = alerts;

  const dayBadge = (daysLeft, expiredText = 'หมดอายุแล้ว') => {
    if (daysLeft < 0) {
      return (
        <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
          {expiredText} {Math.abs(daysLeft)} วัน!
        </span>
      );
    }
    if (daysLeft === 0) {
      return <span className="rounded-full bg-rose-500 px-2.5 py-0.5 text-[11px] font-bold text-white">ครบกำหนดวันนี้!</span>;
    }
    return (
      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
        อีก {daysLeft} วัน
      </span>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[1px]">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between bg-slate-900 px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-600 text-white shadow-md">
              <BellRing className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold">ศูนย์แจ้งเตือนด่วน (Truck TMS Alerts)</h3>
              <p className="text-xs text-slate-300">
                พบรายการที่ต้องดำเนินการทั้งหมด <b>{totalCount} รายการ</b> (วางบิลเลยกำหนด • ภาษี/พรบ.รถ • ใบขับขี่ • นัดลูกค้า)
              </p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {totalCount === 0 && (
            <div className="py-10 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
              <div className="mt-2 font-bold text-slate-800">ยอดเยี่ยม! ไม่มีรายการเลยกำหนดหรือเอกสารใกล้หมดอายุ</div>
              <p className="text-xs text-slate-500">ระบบจะตรวจสอบให้อัตโนมัติทุกครั้งที่เปิดใช้งาน</p>
            </div>
          )}

          {/* 1. OVERDUE CUSTOMER BILLING */}
          {overdueBills.length > 0 && (
            <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <h4 className="flex items-center gap-1.5 text-sm font-bold text-rose-900">
                  <Receipt className="h-4 w-4 text-rose-600" />
                  1. แจ้งเก็บเงินลูกค้าเลยกำหนด / ใกล้ครบเครดิต ({overdueBills.length} บิล)
                </h4>
                <button
                  onClick={() => { onJump('billing'); onClose(); }}
                  className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 hover:underline"
                >
                  ไปหน้าวางบิล <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="space-y-2">
                {overdueBills.map((b) => (
                  <div key={b.id} className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-xs shadow-2xs">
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

          {/* 2. TRUCK TAX / COMPULSORY INSURANCE */}
          {truckDocs.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <h4 className="flex items-center gap-1.5 text-sm font-bold text-amber-900">
                  <Truck className="h-4 w-4 text-amber-600" />
                  2. ภาษีรถ / พรบ. / ประกันภัยรถหัวลากใกล้หมดอายุ ({truckDocs.length} รายการ)
                </h4>
                <button
                  onClick={() => { onJump('master'); onClose(); }}
                  className="inline-flex items-center gap-1 text-xs font-bold text-amber-800 hover:underline"
                >
                  ไปหน้าทะเบียนรถ <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="space-y-2">
                {truckDocs.map((t) => (
                  <div key={t.id} className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-xs shadow-2xs">
                    <div>
                      <div className="font-bold text-slate-800">รถ {t.plate_head} — {t.doc_label}</div>
                      <div className="text-slate-500">วันหมดอายุ: {t.expiry_date}</div>
                    </div>
                    {dayBadge(t.days_left, 'หมดอายุแล้ว')}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. DRIVER LICENSE / ID CARD / PORT PASS */}
          {driverDocs.length > 0 && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <h4 className="flex items-center gap-1.5 text-sm font-bold text-indigo-900">
                  <UserCheck className="h-4 w-4 text-indigo-600" />
                  3. ใบขับขี่ / บัตรประชาชน / บัตรผ่านท่า พขร. ใกล้หมดอายุ ({driverDocs.length} รายการ)
                </h4>
                <button
                  onClick={() => { onJump('master'); onClose(); }}
                  className="inline-flex items-center gap-1 text-xs font-bold text-indigo-700 hover:underline"
                >
                  ไปหน้าข้อมูล พขร. <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="space-y-2">
                {driverDocs.map((d) => (
                  <div key={d.id} className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-xs shadow-2xs">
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

          {/* 4. SALES FOLLOW-UPS */}
          {salesFollowups.length > 0 && (
            <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <h4 className="flex items-center gap-1.5 text-sm font-bold text-blue-900">
                  <Briefcase className="h-4 w-4 text-blue-600" />
                  4. นัดติดตามลูกค้างานขายถึงกำหนด ({salesFollowups.length} ราย)
                </h4>
                <button
                  onClick={() => { onJump('sales'); onClose(); }}
                  className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 hover:underline"
                >
                  ไปหน้าเซลล์ <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="space-y-2">
                {salesFollowups.map((s) => (
                  <div key={s.id} className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-xs shadow-2xs">
                    <div>
                      <div className="font-bold text-slate-800">{s.company_name}</div>
                      <div className="text-slate-500">ผู้ติดต่อ: {s.contact_name || '-'} • นัดวันที่: {s.due_date}</div>
                    </div>
                    {dayBadge(s.days_left, 'เลยนัดแล้ว')}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-6 py-3">
          <span className="text-xs text-slate-500">กดปุ่มกระดิ่ง 🔔 มุมขวาบนเพื่อเปิดดูแจ้งเตือนนี้ได้ตลอดเวลา</span>
          <button
            onClick={onClose}
            className="rounded-lg bg-slate-900 px-5 py-2 text-xs font-bold text-white hover:bg-slate-800"
          >
            รับทราบ / ปิดหน้าต่าง
          </button>
        </div>
      </div>
    </div>
  );
}
