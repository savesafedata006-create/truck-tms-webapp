"use client";

import React, { useMemo, useState } from "react";
import {
  Send,
  Clock,
  CheckCircle2,
  XCircle,
  ShieldAlert,
  Inbox,
} from "lucide-react";
import { useTMS } from "@/components/TMSProvider";
import { DEPARTMENT_ROLES, type DepartmentRole } from "@/types/tms";

const OFFICE_ROLES: DepartmentRole[] = [
  "admin",
  "sales",
  "dispatch",
  "fleet_fuel",
  "accounting",
  "hr",
  "it",
];

const timeFmt = new Intl.DateTimeFormat("th-TH", {
  timeZone: "Asia/Bangkok",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

export default function CrossDeptRequestsPage() {
  const { state, ready, activeRole, createDeptRequest, respondDeptRequest } =
    useTMS();

  const [toRole, setToRole] = useState<DepartmentRole>("dispatch");
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [bookingId, setBookingId] = useState("");
  const [expireHours, setExpireHours] = useState(12);
  const [replyMap, setReplyMap] = useState<Record<string, string>>({});

  const requests = useMemo(() => {
    const all = state.deptRequests || [];
    if (activeRole === "admin") return all;
    return all.filter(
      (r) => r.fromRole === activeRole || r.toRole === activeRole
    );
  }, [state.deptRequests, activeRole]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !detail.trim()) return;
    const expiresAt = new Date(
      Date.now() + expireHours * 60 * 60 * 1000
    ).toISOString();
    createDeptRequest({
      fromRole: activeRole,
      toRole,
      title: title.trim(),
      detail: detail.trim(),
      bookingId: bookingId || undefined,
      expiresAt,
    });
    setTitle("");
    setDetail("");
    setBookingId("");
  };

  if (!ready) {
    return (
      <div className="py-16 text-center text-slate-500 text-sm">
        กำลังโหลดศูนย์คำขอข้อมูลข้ามแผนก...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Inbox className="h-6 w-6 text-[#195c72]" />
          ศูนย์คำขอข้อมูลข้ามแผนก (Cross-Dept Live Hub)
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          ส่งคำขอข้อมูลสดข้ามฝ่าย พร้อมตั้งเวลาหมดอายุอัตโนมัติ (ระบบซ่อนกำไรบริษัทและเงินเดือนพนักงานตามหลักควบคุมภายใน)
        </p>
      </div>

      {/* Privacy Notice */}
      <div className="rounded-xl bg-cyan-50 border border-cyan-200 px-4 py-3 text-xs text-cyan-900 flex items-center gap-2">
        <ShieldAlert className="h-4 w-4 text-cyan-700 shrink-0" />
        <span>
          <strong>ความปลอดภัยข้ามแผนก:</strong> คำขอจะเด้งแจ้งเตือนตรงเฉพาะแผนกปลายทาง และจะหมดอายุตามเวลาที่กำหนดโดยอัตโนมัติ
        </span>
      </div>

      {/* Create New Cross-Dept Request */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4"
      >
        <div className="text-sm font-bold text-slate-900">
          สร้างคำขอข้อมูลใหม่ (จากแผนก:{" "}
          <span className="text-[#195c72]">
            {DEPARTMENT_ROLES[activeRole].shortLabel}
          </span>
          )
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              ส่งถึงแผนก *
            </label>
            <select
              value={toRole}
              onChange={(e) => setToRole(e.target.value as DepartmentRole)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
            >
              {OFFICE_ROLES.map((r) => (
                <option key={r} value={r}>
                  {DEPARTMENT_ROLES[r].label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              อ้างอิงบุ๊กกิ้ง (ถ้ามี)
            </label>
            <select
              value={bookingId}
              onChange={(e) => setBookingId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
            >
              <option value="">— ไม่ระบุบุ๊กกิ้ง —</option>
              {state.jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.id} · {j.customer}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              อายุคำขอ (หมดอายุอัตโนมัติ)
            </label>
            <select
              value={expireHours}
              onChange={(e) => setExpireHours(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
            >
              <option value={2}>2 ชั่วโมง (ด่วน)</option>
              <option value={12}>12 ชั่วโมง</option>
              <option value={24}>24 ชั่วโมง</option>
              <option value={72}>3 วัน</option>
            </select>
          </div>
          <div className="sm:col-span-3">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              หัวข้อคำขอ *
            </label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น ขอเช็กคิวรถว่างพรุ่งนี้ 2 คัน, ขอสถานะเครดิตลูกค้าสยามฟู้ดส์, ขอสำเนา EIR..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              รายละเอียดเพิ่มเติม *
            </label>
            <textarea
              required
              rows={2}
              value={detail}
              onChange={(e) => setDetail(e.target.value)}
              placeholder="ระบุข้อมูลที่ต้องการและช่วงเวลาที่ต้องใช้..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#195c72] hover:bg-[#134758] text-white text-xs font-bold"
          >
            <Send className="h-3.5 w-3.5" />
            ส่งคำขอแจ้งเตือนทันที
          </button>
        </div>
      </form>

      {/* Requests Feed */}
      <div className="space-y-3">
        {requests.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            ยังไม่มีคำขอข้อมูลข้ามแผนกสำหรับฝ่ายนี้
          </div>
        ) : (
          requests.map((req) => {
            const isExpired =
              req.status === "รออนุมัติ" &&
              new Date(req.expiresAt).getTime() < Date.now();
            const canRespond =
              !isExpired &&
              req.status === "รออนุมัติ" &&
              (activeRole === "admin" || activeRole === req.toRole);

            return (
              <div
                key={req.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-2 flex-wrap">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap text-xs">
                      <span className="font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {req.id}
                      </span>
                      <span className="font-semibold text-slate-700">
                        {DEPARTMENT_ROLES[req.fromRole]?.shortLabel} →{" "}
                        <strong className="text-[#195c72]">
                          {DEPARTMENT_ROLES[req.toRole]?.shortLabel}
                        </strong>
                      </span>
                      {req.bookingId && (
                        <span className="px-2 py-0.5 rounded bg-cyan-50 text-cyan-800 border border-cyan-200 font-mono font-bold">
                          {req.bookingId}
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-slate-900 mt-1">
                      {req.title}
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">{req.detail}</p>
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-bold border shrink-0 ${
                      isExpired
                        ? "bg-slate-100 text-slate-500 border-slate-300"
                        : req.status === "อนุมัติแล้ว"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : req.status === "ปฏิเสธ"
                        ? "bg-rose-50 text-rose-700 border-rose-200"
                        : "bg-amber-50 text-amber-800 border-amber-200"
                    }`}
                  >
                    {isExpired ? "หมดอายุแล้ว" : req.status}
                  </span>
                </div>

                <div className="text-[11px] text-slate-400 flex items-center gap-3 flex-wrap">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    ส่งเมื่อ {timeFmt.format(new Date(req.createdAt))}
                  </span>
                  <span>
                    หมดอายุ: {timeFmt.format(new Date(req.expiresAt))}
                  </span>
                </div>

                {req.responseData && (
                  <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-950">
                    <strong>คำตอบจาก {req.respondedBy}:</strong>{" "}
                    {req.responseData}
                  </div>
                )}

                {canRespond && (
                  <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row gap-2">
                    <input
                      value={replyMap[req.id] || ""}
                      onChange={(e) =>
                        setReplyMap((p) => ({ ...p, [req.id]: e.target.value }))
                      }
                      placeholder="พิมพ์ข้อมูลตอบกลับ (เช่น มีหัวลากว่าง 2 คัน TR-01, TR-02 / เครดิตปกติ)..."
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          respondDeptRequest(
                            req.id,
                            "อนุมัติแล้ว",
                            replyMap[req.id] || "อนุมัติและส่งข้อมูลเรียบร้อย",
                            DEPARTMENT_ROLES[activeRole].shortLabel
                          )
                        }
                        className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        อนุมัติ & ส่งข้อมูล
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          respondDeptRequest(
                            req.id,
                            "ปฏิเสธ",
                            replyMap[req.id] || "ไม่สามารถอนุมัติข้อมูลได้",
                            DEPARTMENT_ROLES[activeRole].shortLabel
                          )
                        }
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        ปฏิเสธ
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
