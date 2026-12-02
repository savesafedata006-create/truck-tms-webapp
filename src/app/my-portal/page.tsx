"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  User,
  Calendar,
  Wallet,
  FileText,
  Send,
  CheckCircle2,
  Clock,
  XCircle,
  Printer,
  Building2,
  ShieldCheck,
  Briefcase,
} from "lucide-react";
import { useTMS } from "@/components/TMSProvider";
import { DEPARTMENT_ROLES } from "@/types/tms";
import { formatMoney, formatThaiDate, todayISO } from "@/lib/calculations";

type PortalTab = "PROFILE" | "LEAVE" | "INCOME" | "REQUESTS";
type LeaveType = "ลาป่วย" | "ลากิจ" | "ลาพักร้อน" | "ออกพบลูกค้านอกสถานที่";
type RequestType =
  | "ขอแก้ไขข้อมูลลูกค้า (Tax ID / ที่อยู่ / เครดิตเทอม)"
  | "ขอสลิปเงินเดือนตัวจริง / หนังสือรับรองเงินเดือน"
  | "ขอหนังสือรับรองการทำงาน (ไทย/อังกฤษ)"
  | "ขอหนังสือรับรองหัก ณ ที่จ่าย (50 ทวิ)"
  | "ขอแก้ไขข้อมูลส่วนตัวพนักงาน"
  | "ขอเบิกนามบัตร / ยูนิฟอร์ม / อุปกรณ์สำนักงาน";

interface LeaveRecord {
  id: string;
  employeeCode: string;
  employeeName: string;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  days: number;
  halfDay: "เต็มวัน" | "ครึ่งวันเช้า" | "ครึ่งวันบ่าย";
  reason: string;
  status: "รออนุมัติ" | "อนุมัติแล้ว" | "ไม่อนุมัติ";
  createdAt: string;
}

interface EmployeeRequestRecord {
  id: string;
  employeeCode: string;
  employeeName: string;
  requestType: RequestType;
  targetCustomer?: string;
  detail: string;
  status: "รออนุมัติ" | "กำลังดำเนินการ" | "เสร็จสิ้น" | "ตีกลับ";
  createdAt: string;
}

const STORAGE_KEY = "tms-my-portal-v1";

const DEFAULT_LEAVES: LeaveRecord[] = [
  {
    id: "LV-001",
    employeeCode: "SLS-001",
    employeeName: "เซลล์ก้อง",
    leaveType: "ลาพักร้อน",
    startDate: "2026-11-18",
    endDate: "2026-11-19",
    days: 2,
    halfDay: "เต็มวัน",
    reason: "พักผ่อนต่างจังหวัด (ฝากงานให้ทีมเรียบร้อย)",
    status: "อนุมัติแล้ว",
    createdAt: "2026-11-10",
  },
  {
    id: "LV-002",
    employeeCode: "SLS-001",
    employeeName: "เซลล์ก้อง",
    leaveType: "ลาป่วย",
    startDate: "2026-11-26",
    endDate: "2026-11-26",
    days: 1,
    halfDay: "เต็มวัน",
    reason: "มีไข้ ปวดศีรษะ",
    status: "อนุมัติแล้ว",
    createdAt: "2026-11-26",
  },
];

const DEFAULT_REQUESTS: EmployeeRequestRecord[] = [
  {
    id: "REQ-EMP-001",
    employeeCode: "SLS-001",
    employeeName: "เซลล์ก้อง",
    requestType: "ขอแก้ไขข้อมูลลูกค้า (Tax ID / ที่อยู่ / เครดิตเทอม)",
    targetCustomer: "บจก. ไทยเบฟเวอเรจ แพ็คเกจจิ้ง",
    detail: "ลูกค้าแจ้งขอเปลี่ยนที่อยู่เปิดใบกำกับภาษีเป็นสาขาสมุทรปราการ (แนบ ภ.พ.20 ใน LINE บัญชีแล้ว)",
    status: "กำลังดำเนินการ",
    createdAt: "2026-11-29",
  },
];

const LEAVE_QUOTAS: Record<Exclude<LeaveType, "ออกพบลูกค้านอกสถานที่">, number> = {
  ลาป่วย: 30,
  ลากิจ: 6,
  ลาพักร้อน: 6,
};

export default function MyPortalPage() {
  const { state, ready, activeRole, pushAlert, showToast } = useTMS();

  const [tab, setTab] = useState<PortalTab>("LEAVE");
  const [selectedEmpCode, setSelectedEmpCode] = useState<string>("");
  const [leaves, setLeaves] = useState<LeaveRecord[]>(DEFAULT_LEAVES);
  const [empRequests, setEmpRequests] =
    useState<EmployeeRequestRecord[]>(DEFAULT_REQUESTS);
  const [showPayslipModal, setShowPayslipModal] = useState(false);

  // Leave form state
  const [leaveType, setLeaveType] = useState<LeaveType>("ลากิจ");
  const [leaveHalf, setLeaveHalf] = useState<
    "เต็มวัน" | "ครึ่งวันเช้า" | "ครึ่งวันบ่าย"
  >("เต็มวัน");
  const [leaveStart, setLeaveStart] = useState("");
  const [leaveEnd, setLeaveEnd] = useState("");
  const [leaveReason, setLeaveReason] = useState("");

  // Document / Data Change Request form state
  const [reqType, setReqType] = useState<RequestType>(
    "ขอแก้ไขข้อมูลลูกค้า (Tax ID / ที่อยู่ / เครดิตเทอม)"
  );
  const [reqCustomer, setReqCustomer] = useState("");
  const [reqDetail, setReqDetail] = useState("");

  // Load persisted personal portal data
  useEffect(() => {
    const today = todayISO();
    setLeaveStart(today);
    setLeaveEnd(today);
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.leaves)) setLeaves(parsed.leaves);
        if (Array.isArray(parsed.empRequests)) setEmpRequests(parsed.empRequests);
      }
    } catch {
      // ignore
    }
  }, []);

  const persist = (
    nextLeaves: LeaveRecord[],
    nextReqs: EmployeeRequestRecord[]
  ) => {
    setLeaves(nextLeaves);
    setEmpRequests(nextReqs);
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ leaves: nextLeaves, empRequests: nextReqs })
      );
    } catch {
      // ignore
    }
  };

  // Active office staff list
  const officeStaff = useMemo(
    () => (state.users || []).filter((u) => u.active && u.role !== "driver"),
    [state.users]
  );

  // Auto-select employee matching activeRole
  useEffect(() => {
    if (!officeStaff.length) return;
    const matchRole = officeStaff.find((u) => u.role === activeRole);
    const chosen = matchRole || officeStaff[0];
    setSelectedEmpCode((prev) => {
      if (prev && officeStaff.some((u) => u.employeeCode === prev)) {
        if (activeRole === "admin" || activeRole === "hr") return prev;
        if (matchRole) return matchRole.employeeCode;
        return prev;
      }
      return chosen.employeeCode;
    });
  }, [officeStaff, activeRole]);

  const currentUser = useMemo(
    () =>
      officeStaff.find((u) => u.employeeCode === selectedEmpCode) ||
      officeStaff[0] || {
        id: "u-default",
        employeeCode: "SLS-001",
        name: "เซลล์ก้อง",
        role: activeRole,
        department: DEPARTMENT_ROLES[activeRole].label,
        active: true,
        phone: "081-234-5678",
        email: "sales@trucktms.co.th",
        baseSalary: 18000,
      },
    [officeStaff, selectedEmpCode, activeRole]
  );

  const canApprove = activeRole === "admin" || activeRole === "hr";

  // Personal leave records & remaining quota
  const myLeaves = useMemo(
    () =>
      canApprove
        ? leaves
        : leaves.filter((l) => l.employeeCode === currentUser.employeeCode),
    [leaves, currentUser.employeeCode, canApprove]
  );

  const leaveUsage = useMemo(() => {
    const mine = leaves.filter(
      (l) =>
        l.employeeCode === currentUser.employeeCode &&
        l.status !== "ไม่อนุมัติ"
    );
    const used = {
      ลาป่วย: mine
        .filter((l) => l.leaveType === "ลาป่วย")
        .reduce((s, l) => s + l.days, 0),
      ลากิจ: mine
        .filter((l) => l.leaveType === "ลากิจ")
        .reduce((s, l) => s + l.days, 0),
      ลาพักร้อน: mine
        .filter((l) => l.leaveType === "ลาพักร้อน")
        .reduce((s, l) => s + l.days, 0),
      ออกพบลูกค้านอกสถานที่: mine
        .filter((l) => l.leaveType === "ออกพบลูกค้านอกสถานที่")
        .reduce((s, l) => s + l.days, 0),
    };
    return used;
  }, [leaves, currentUser.employeeCode]);

  // Personal requests
  const myRequests = useMemo(
    () =>
      canApprove || activeRole === "accounting"
        ? empRequests
        : empRequests.filter(
            (r) => r.employeeCode === currentUser.employeeCode
          ),
    [empRequests, currentUser.employeeCode, canApprove, activeRole]
  );

  // Personal income & sales commission estimate
  const incomeEstimate = useMemo(() => {
    const baseSalary = 18000;
    const phoneAllow = currentUser.role === "sales" ? 1000 : 500;
    const fuelAllow = currentUser.role === "sales" ? 3000 : 0;
    const myLeads = (state.salesLeads || []).filter(
      (l) =>
        (l.ownerName || "").includes(currentUser.employeeCode) ||
        (l.ownerName || "").includes(currentUser.name)
    );
    const wonLeads = myLeads.filter((l) => l.stage === "ปิดดีลได้งาน");
    const wonTotal = wonLeads.reduce(
      (s, l) => s + Number(l.quotedRate || 0) * Number(l.monthlyVolume || 1),
      0
    );
    const paidTotal = wonLeads.reduce((s, l) => {
      if (!l.convertedBookingId) return s;
      const bk = (state.jobs || []).find((j) => j.id === l.convertedBookingId);
      if (bk?.billingStatus === "รับเงินแล้ว") {
        return s + Number(l.quotedRate || 0) * Number(l.monthlyVolume || 1);
      }
      return s;
    }, 0);
    const commPaid = Math.round(paidTotal * 0.02);
    const commPending = Math.round(Math.max(0, wonTotal - paidTotal) * 0.02);
    const gross = baseSalary + phoneAllow + fuelAllow + commPaid;
    const sso = Math.min(750, Math.round(baseSalary * 0.05));
    const net = gross - sso;
    return {
      baseSalary,
      phoneAllow,
      fuelAllow,
      commPaid,
      commPending,
      gross,
      sso,
      net,
    };
  }, [currentUser, state.salesLeads, state.jobs]);

  const handleSubmitLeave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveStart || !leaveReason.trim()) return;
    const s = new Date(leaveStart);
    const en = new Date(leaveEnd || leaveStart);
    const diffDays =
      leaveHalf !== "เต็มวัน"
        ? 0.5
        : Math.max(
            1,
            Math.round((en.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1
          );
    const rec: LeaveRecord = {
      id: `LV-${Date.now().toString().slice(-4)}`,
      employeeCode: currentUser.employeeCode,
      employeeName: currentUser.name,
      leaveType,
      startDate: leaveStart,
      endDate: leaveEnd || leaveStart,
      days: diffDays,
      halfDay: leaveHalf,
      reason: leaveReason.trim(),
      status: "รออนุมัติ",
      createdAt: todayISO(),
    };
    persist([rec, ...leaves], empRequests);
    setLeaveReason("");
    pushAlert({
      level: "info",
      title: `📅 คำขอลางานใหม่: ${currentUser.name} (${leaveType} ${diffDays} วัน)`,
      message: `${leaveStart} — ${rec.reason}`,
      href: "/my-portal",
      targetRoles: ["admin", "hr"],
    });
    showToast("ส่งใบลางานเรียบร้อยแล้ว รอหัวหน้า/HR อนุมัติ ✓");
  };

  const updateLeaveStatus = (
    id: string,
    status: "อนุมัติแล้ว" | "ไม่อนุมัติ"
  ) => {
    const next = leaves.map((l) => (l.id === id ? { ...l, status } : l));
    persist(next, empRequests);
    showToast(`อัปเดตสถานะใบลาเป็น "${status}" แล้ว ✓`);
  };

  const handleSubmitRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqDetail.trim()) return;
    const rec: EmployeeRequestRecord = {
      id: `REQ-${Date.now().toString().slice(-4)}`,
      employeeCode: currentUser.employeeCode,
      employeeName: currentUser.name,
      requestType: reqType,
      targetCustomer: reqCustomer || undefined,
      detail: reqDetail.trim(),
      status: "รออนุมัติ",
      createdAt: todayISO(),
    };
    persist(leaves, [rec, ...empRequests]);
    setReqDetail("");
    setReqCustomer("");
    const isCustomerEdit = reqType.includes("ข้อมูลลูกค้า");
    pushAlert({
      level: isCustomerEdit ? "urgent" : "info",
      title: `📝 คำขอจากพนักงาน ${currentUser.name}: ${reqType}`,
      message: rec.targetCustomer
        ? `ลูกค้า: ${rec.targetCustomer} — ${rec.detail}`
        : rec.detail,
      href: "/my-portal",
      targetRoles: isCustomerEdit
        ? ["admin", "accounting"]
        : ["admin", "hr", "accounting"],
    });
    showToast("ส่งคำขอเรียบร้อยแล้ว แจ้งเตือนฝ่ายที่เกี่ยวข้องทันที ✓");
  };

  const updateRequestStatus = (
    id: string,
    status: "กำลังดำเนินการ" | "เสร็จสิ้น" | "ตีกลับ"
  ) => {
    const next = empRequests.map((r) => (r.id === id ? { ...r, status } : r));
    persist(leaves, next);
    showToast(`อัปเดตสถานะคำขอเป็น "${status}" แล้ว ✓`);
  };

  if (!ready) {
    return (
      <div className="py-16 text-center text-slate-500 text-sm">
        กำลังโหลดพื้นที่ส่วนตัวพนักงาน...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-[#195c72] text-white flex items-center justify-center font-bold text-lg shadow-sm">
            {currentUser.name.slice(0, 2)}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-bold text-slate-900">
                พื้นที่ส่วนตัวพนักงาน (My Portal)
              </h1>
              <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-cyan-50 text-[#195c72] border border-cyan-200">
                {currentUser.employeeCode}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {currentUser.name} • {DEPARTMENT_ROLES[currentUser.role]?.label || currentUser.role} — ข้อมูลส่วนตัว ลางาน คาดการณ์รายได้ สลิป และยื่นคำขอต่างๆ (เห็นเฉพาะของรหัสตัวเอง)
            </p>
          </div>
        </div>

        {/* Employee Switcher (for demo / admin preview) */}
        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold text-slate-500 whitespace-nowrap">
            รหัสพนักงาน:
          </label>
          <select
            aria-label="เลือกรหัสพนักงาน"
            value={currentUser.employeeCode}
            onChange={(e) => setSelectedEmpCode(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800"
          >
            {officeStaff.map((u) => (
              <option key={u.id} value={u.employeeCode}>
                [{u.employeeCode}] {u.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 4 Clean Sub-Tabs */}
      <div className="flex items-center gap-2 flex-wrap">
        {(
          [
            ["LEAVE", "แจ้งลางาน & วันลาคงเหลือ", Calendar],
            ["INCOME", "คาดการณ์รายได้ & ขอสลิป", Wallet],
            ["REQUESTS", "ยื่นขอเอกสาร & แก้ไขข้อมูลลูกค้า", FileText],
            ["PROFILE", "โปรไฟล์ & ประวัติพนักงาน", User],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold border transition-colors ${
              tab === key
                ? "bg-[#195c72] text-white border-[#195c72] shadow-sm"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: LEAVE & QUOTA */}
      {tab === "LEAVE" && (
        <div className="space-y-4">
          {/* Quota Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {(
              [
                ["ลาป่วย", LEAVE_QUOTAS["ลาป่วย"], leaveUsage["ลาป่วย"], "text-rose-700 bg-rose-50 border-rose-200"],
                ["ลากิจ", LEAVE_QUOTAS["ลากิจ"], leaveUsage["ลากิจ"], "text-amber-700 bg-amber-50 border-amber-200"],
                ["ลาพักร้อน", LEAVE_QUOTAS["ลาพักร้อน"], leaveUsage["ลาพักร้อน"], "text-emerald-700 bg-emerald-50 border-emerald-200"],
              ] as const
            ).map(([label, total, used, cls]) => (
              <div
                key={label}
                className={`rounded-2xl border p-4 shadow-sm ${cls}`}
              >
                <div className="text-xs font-bold">{label} (สิทธิ์ {total} วัน/ปี)</div>
                <div className="text-2xl font-extrabold mt-1">
                  เหลือ {Math.max(0, total - used)}{" "}
                  <span className="text-xs font-semibold">วัน</span>
                </div>
                <div className="text-[11px] opacity-80 mt-0.5">
                  ใช้ไปแล้ว {used} วัน
                </div>
              </div>
            ))}
            <div className="rounded-2xl border border-cyan-200 bg-cyan-50 text-cyan-800 p-4 shadow-sm">
              <div className="text-xs font-bold">ออกพบลูกค้านอกสถานที่</div>
              <div className="text-2xl font-extrabold mt-1">
                {leaveUsage["ออกพบลูกค้านอกสถานที่"]}{" "}
                <span className="text-xs font-semibold">ครั้ง</span>
              </div>
              <div className="text-[11px] opacity-80 mt-0.5">
                ไม่หักวันลา (สำหรับเซลล์/ภาคสนาม)
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Leave Form */}
            <form
              onSubmit={handleSubmitLeave}
              className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3"
            >
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Send className="h-4 w-4 text-[#195c72]" />
                ยื่นใบลางาน / แจ้งออกพบลูกค้า
              </h2>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    ประเภท
                  </label>
                  <select
                    value={leaveType}
                    onChange={(e) => setLeaveType(e.target.value as LeaveType)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                  >
                    <option value="ลากิจ">ลากิจ</option>
                    <option value="ลาป่วย">ลาป่วย</option>
                    <option value="ลาพักร้อน">ลาพักร้อน</option>
                    <option value="ออกพบลูกค้านอกสถานที่">
                      ออกพบลูกค้านอกสถานที่
                    </option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    ช่วงเวลา
                  </label>
                  <select
                    value={leaveHalf}
                    onChange={(e) =>
                      setLeaveHalf(
                        e.target.value as "เต็มวัน" | "ครึ่งวันเช้า" | "ครึ่งวันบ่าย"
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                  >
                    <option value="เต็มวัน">เต็มวัน</option>
                    <option value="ครึ่งวันเช้า">ครึ่งวันเช้า (0.5 วัน)</option>
                    <option value="ครึ่งวันบ่าย">ครึ่งวันบ่าย (0.5 วัน)</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    ตั้งแต่วันที่
                  </label>
                  <input
                    type="date"
                    required
                    value={leaveStart}
                    onChange={(e) => setLeaveStart(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    ถึงวันที่
                  </label>
                  <input
                    type="date"
                    required
                    value={leaveEnd}
                    onChange={(e) => setLeaveEnd(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  เหตุผล / สถานที่ไปพบลูกค้า *
                </label>
                <textarea
                  rows={2}
                  required
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                  placeholder="เช่น ติดธุระส่วนตัว / เข้าพบลูกค้า บจก. ไทยเบฟฯ ที่นิคมบางพลี"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#195c72] hover:bg-[#134758] text-white text-xs font-bold"
              >
                <Send className="h-3.5 w-3.5" />
                ส่งคำขอลางาน
              </button>
            </form>

            {/* Leave History */}
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">
                  ประวัติการลา {canApprove ? "(ทั้งหมด — สิทธิ์อนุมัติ HR/Admin)" : "(ของฉัน)"}
                </h2>
                <span className="text-xs text-slate-500">
                  {myLeaves.length} รายการ
                </span>
              </div>
              {myLeaves.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  ยังไม่มีประวัติการลา
                </div>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {myLeaves.map((l) => (
                    <div
                      key={l.id}
                      className="p-3 flex items-start justify-between gap-2 flex-wrap text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-bold text-slate-700">
                            {l.employeeCode}
                          </span>
                          <span className="font-bold text-slate-900">
                            {l.leaveType} ({l.days} วัน • {l.halfDay})
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                              l.status === "อนุมัติแล้ว"
                                ? "bg-emerald-100 text-emerald-800"
                                : l.status === "ไม่อนุมัติ"
                                ? "bg-rose-100 text-rose-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {l.status}
                          </span>
                        </div>
                        <div className="text-slate-600">
                          {formatThaiDate(l.startDate)}
                          {l.endDate !== l.startDate
                            ? ` – ${formatThaiDate(l.endDate)}`
                            : ""}{" "}
                          • {l.reason}
                        </div>
                      </div>
                      {canApprove && l.status === "รออนุมัติ" && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => updateLeaveStatus(l.id, "อนุมัติแล้ว")}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            อนุมัติ
                          </button>
                          <button
                            type="button"
                            onClick={() => updateLeaveStatus(l.id, "ไม่อนุมัติ")}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold"
                          >
                            <XCircle className="h-3 w-3" />
                            ไม่อนุมัติ
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: INCOME ESTIMATE & PAYSLIP */}
      {tab === "INCOME" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Wallet className="h-4 w-4 text-[#195c72]" />
                คาดการณ์รายได้เดือนนี้ ({currentUser.name})
              </h2>
              <button
                type="button"
                onClick={() => setShowPayslipModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#195c72] text-white text-xs font-bold"
              >
                <Printer className="h-3.5 w-3.5" />
                ดู / พิมพ์ E-Payslip ตัวอย่าง
              </button>
            </div>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl text-xs">
              <div className="p-3 flex justify-between">
                <span className="text-slate-600">เงินเดือนฐาน (Base Salary)</span>
                <span className="font-bold text-slate-900">
                  ฿{formatMoney(incomeEstimate.baseSalary)}
                </span>
              </div>
              <div className="p-3 flex justify-between">
                <span className="text-slate-600">ค่าโทรศัพท์ / สื่อสาร</span>
                <span className="font-bold text-slate-900">
                  ฿{formatMoney(incomeEstimate.phoneAllow)}
                </span>
              </div>
              {incomeEstimate.fuelAllow > 0 && (
                <div className="p-3 flex justify-between">
                  <span className="text-slate-600">ค่าน้ำมันเหมาจ่ายฝ่ายขาย</span>
                  <span className="font-bold text-slate-900">
                    ฿{formatMoney(incomeEstimate.fuelAllow)}
                  </span>
                </div>
              )}
              <div className="p-3 flex justify-between bg-emerald-50/60">
                <span className="text-emerald-800 font-semibold">
                  ค่าคอมมิชชันพร้อมจ่ายงวดนี้ (2% จากดีลที่ลูกค้ารับเงินแล้ว)
                </span>
                <span className="font-bold text-emerald-700">
                  +฿{formatMoney(incomeEstimate.commPaid)}
                </span>
              </div>
              <div className="p-3 flex justify-between bg-amber-50/50">
                <span className="text-amber-800">
                  ค่าคอมมิชชันรอรับชำระ (ยังไม่รวมในงวดนี้)
                </span>
                <span className="font-semibold text-amber-700">
                  ฿{formatMoney(incomeEstimate.commPending)}
                </span>
              </div>
              <div className="p-3 flex justify-between text-rose-700">
                <span>หัก ประกันสังคม (5% สูงสุด 750 บ.)</span>
                <span className="font-bold">-฿{formatMoney(incomeEstimate.sso)}</span>
              </div>
              <div className="p-3.5 flex justify-between bg-slate-900 text-white rounded-b-xl">
                <span className="font-bold">ยอดรับสุทธิโดยประมาณ (Net Estimate)</span>
                <span className="text-base font-extrabold text-emerald-300">
                  ฿{formatMoney(incomeEstimate.net)}
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="text-sm font-bold text-slate-900">
              ยื่นขอสลิปตัวจริง / หนังสือรับรองเงินเดือน
            </h2>
            <p className="text-xs text-slate-500">
              สำหรับยื่นขอสินเชื่อ ทำบัตรเครดิต หรือทำธุรกรรมธนาคาร (ประทับตราบริษัทโดยฝ่ายบัญชี/HR)
            </p>
            <div className="space-y-2">
              {(
                [
                  "ขอสลิปเงินเดือนตัวจริง / หนังสือรับรองเงินเดือน",
                  "ขอหนังสือรับรองการทำงาน (ไทย/อังกฤษ)",
                  "ขอหนังสือรับรองหัก ณ ที่จ่าย (50 ทวิ)",
                ] as const
              ).map((label) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    setReqType(label);
                    setTab("REQUESTS");
                  }}
                  className="w-full text-left px-3.5 py-2.5 rounded-xl border border-slate-200 hover:border-[#195c72] hover:bg-cyan-50/40 text-xs font-semibold text-slate-800 flex items-center justify-between"
                >
                  <span>{label}</span>
                  <span className="text-[#195c72] font-bold">ยื่นคำขอ →</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: DOCUMENT & CUSTOMER DATA CHANGE REQUESTS */}
      {tab === "REQUESTS" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <form
            onSubmit={handleSubmitRequest}
            className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3"
          >
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <FileText className="h-4 w-4 text-[#195c72]" />
              ยื่นคำขอเอกสาร / ขอแก้ไขข้อมูลลูกค้า
            </h2>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                ประเภทคำขอ
              </label>
              <select
                value={reqType}
                onChange={(e) => setReqType(e.target.value as RequestType)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              >
                <option value="ขอแก้ไขข้อมูลลูกค้า (Tax ID / ที่อยู่ / เครดิตเทอม)">
                  ขอแก้ไขข้อมูลลูกค้า (Tax ID / ที่อยู่ / เครดิตเทอม)
                </option>
                <option value="ขอสลิปเงินเดือนตัวจริง / หนังสือรับรองเงินเดือน">
                  ขอสลิปเงินเดือนตัวจริง / หนังสือรับรองเงินเดือน
                </option>
                <option value="ขอหนังสือรับรองการทำงาน (ไทย/อังกฤษ)">
                  ขอหนังสือรับรองการทำงาน (ไทย/อังกฤษ)
                </option>
                <option value="ขอหนังสือรับรองหัก ณ ที่จ่าย (50 ทวิ)">
                  ขอหนังสือรับรองหัก ณ ที่จ่าย (50 ทวิ)
                </option>
                <option value="ขอแก้ไขข้อมูลส่วนตัวพนักงาน">
                  ขอแก้ไขข้อมูลส่วนตัวพนักงาน
                </option>
                <option value="ขอเบิกนามบัตร / ยูนิฟอร์ม / อุปกรณ์สำนักงาน">
                  ขอเบิกนามบัตร / ยูนิฟอร์ม / อุปกรณ์สำนักงาน
                </option>
              </select>
            </div>

            {reqType.includes("ข้อมูลลูกค้า") && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  เลือกบริษัทลูกค้าที่ต้องการขอแก้ไข
                </label>
                <select
                  value={reqCustomer}
                  onChange={(e) => setReqCustomer(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                >
                  <option value="">— เลือกจากทะเบียนลูกค้า —</option>
                  {state.masters.customers.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.customerCode ? `[${c.customerCode}] ` : ""}
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                รายละเอียดคำขอ / ข้อมูลใหม่ที่ต้องการ *
              </label>
              <textarea
                rows={3}
                required
                value={reqDetail}
                onChange={(e) => setReqDetail(e.target.value)}
                placeholder="เช่น ขอเปลี่ยนเครดิตเทอมจาก 30 วันเป็น 45 วัน ตามอนุมัติผู้บริหาร / ขอหนังสือรับรองเงินเดือนภาษาไทย 1 ฉบับ"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#195c72] hover:bg-[#134758] text-white text-xs font-bold"
            >
              <Send className="h-3.5 w-3.5" />
              ส่งคำขอเข้าคิวอนุมัติ
            </button>
          </form>

          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                ติดตามสถานะคำขอทั้งหมด ({myRequests.length})
              </h2>
            </div>
            {myRequests.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                ยังไม่มีคำขอในระบบ
              </div>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {myRequests.map((r) => (
                  <div
                    key={r.id}
                    className="p-3.5 space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-bold text-slate-600">
                          {r.id}
                        </span>
                        <span className="font-bold text-slate-900">
                          {r.requestType}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                            r.status === "เสร็จสิ้น"
                              ? "bg-emerald-100 text-emerald-800"
                              : r.status === "ตีกลับ"
                              ? "bg-rose-100 text-rose-800"
                              : r.status === "กำลังดำเนินการ"
                              ? "bg-cyan-100 text-cyan-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {r.status}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {formatThaiDate(r.createdAt)} • {r.employeeName}
                      </span>
                    </div>
                    {r.targetCustomer && (
                      <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#195c72]">
                        <Building2 className="h-3 w-3" />
                        ลูกค้า: {r.targetCustomer}
                      </div>
                    )}
                    <div className="text-slate-600">{r.detail}</div>
                    {(canApprove || activeRole === "accounting") &&
                      r.status !== "เสร็จสิ้น" && (
                        <div className="flex items-center gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              updateRequestStatus(r.id, "กำลังดำเนินการ")
                            }
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-cyan-50 text-cyan-800 border border-cyan-200 text-[11px] font-bold"
                          >
                            <Clock className="h-3 w-3" />
                            รับเรื่อง
                          </button>
                          <button
                            type="button"
                            onClick={() => updateRequestStatus(r.id, "เสร็จสิ้น")}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-600 text-white text-[11px] font-bold"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            อนุมัติ/เสร็จสิ้น
                          </button>
                        </div>
                      )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: PROFILE */}
      {tab === "PROFILE" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2 border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-[#195c72]" />
              ข้อมูลส่วนตัวและประวัติพนักงาน (PDPA Protected)
            </h2>
            <button
              type="button"
              onClick={() => {
                setReqType("ขอแก้ไขข้อมูลส่วนตัวพนักงาน");
                setTab("REQUESTS");
              }}
              className="px-3 py-1.5 rounded-lg border border-[#195c72] text-[#195c72] text-xs font-bold hover:bg-cyan-50"
            >
              ยื่นขอแก้ไขข้อมูลส่วนตัว
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-slate-400">รหัสพนักงาน</div>
              <div className="font-mono font-bold text-slate-900 mt-0.5">
                {currentUser.employeeCode}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-slate-400">ชื่อ-นามสกุล</div>
              <div className="font-bold text-slate-900 mt-0.5">
                {currentUser.name}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-slate-400">แผนก / บทบาท</div>
              <div className="font-bold text-slate-900 mt-0.5 flex items-center gap-1">
                <Briefcase className="h-3.5 w-3.5 text-[#195c72]" />
                {DEPARTMENT_ROLES[currentUser.role]?.label || currentUser.role}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-slate-400">เบอร์โทรติดต่อ</div>
              <div className="font-bold text-slate-900 mt-0.5">
                {currentUser.phone || "081-234-5678"}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-slate-400">บัญชีรับเงินเดือน (ปิดบางหลัก)</div>
              <div className="font-mono font-bold text-slate-900 mt-0.5">
                กสิกรไทย xxx-x-x8421-x
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-slate-400">สิทธิ์ประกันสังคม / สถานะงาน</div>
              <div className="font-bold text-emerald-700 mt-0.5">
                พนักงานประจำ (ผ่านทดลองงานแล้ว)
              </div>
            </div>
          </div>
        </div>
      )}

      {/* E-Payslip Preview Modal */}
      {showPayslipModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <div className="text-base font-bold text-slate-900">
                  {state.companyProfile?.name || "บริษัท ทรัค ทีเอ็มเอส ทรานสปอร์ต จำกัด"}
                </div>
                <div className="text-xs text-slate-500">
                  ใบแจ้งเงินเดือนอิเล็กทรอนิกส์ (E-Payslip Estimate)
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPayslipModal(false)}
                className="text-xs font-bold text-slate-500 hover:text-slate-800"
              >
                ปิด ✕
              </button>
            </div>
            <div className="text-xs space-y-1">
              <div>
                <strong>พนักงาน:</strong> [{currentUser.employeeCode}] {currentUser.name}
              </div>
              <div>
                <strong>แผนก:</strong> {DEPARTMENT_ROLES[currentUser.role]?.label}
              </div>
            </div>
            <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 text-xs">
              <div className="p-2.5 flex justify-between">
                <span>เงินเดือนฐาน</span>
                <span>฿{formatMoney(incomeEstimate.baseSalary)}</span>
              </div>
              <div className="p-2.5 flex justify-between">
                <span>ค่าโทรศัพท์ + ค่าน้ำมัน</span>
                <span>฿{formatMoney(incomeEstimate.phoneAllow + incomeEstimate.fuelAllow)}</span>
              </div>
              <div className="p-2.5 flex justify-between">
                <span>ค่าคอมมิชชันงวดนี้</span>
                <span>฿{formatMoney(incomeEstimate.commPaid)}</span>
              </div>
              <div className="p-2.5 flex justify-between text-rose-700">
                <span>หัก ประกันสังคม (5%)</span>
                <span>-฿{formatMoney(incomeEstimate.sso)}</span>
              </div>
              <div className="p-3 flex justify-between font-bold bg-slate-50">
                <span>รายได้สุทธิ (Net Pay)</span>
                <span className="text-[#195c72]">฿{formatMoney(incomeEstimate.net)}</span>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#195c72] text-white text-xs font-bold"
              >
                <Printer className="h-3.5 w-3.5" />
                พิมพ์ / บันทึก PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
