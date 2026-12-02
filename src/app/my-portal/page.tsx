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
  MapPin,
  Calculator,
  ExternalLink,
  Search,
  ChevronLeft,
  ChevronRight,
  Plus,
} from "lucide-react";
import { useTMS } from "@/components/TMSProvider";
import { DEPARTMENT_ROLES } from "@/types/tms";
import { formatMoney, formatThaiDate, todayISO } from "@/lib/calculations";

type PortalTab = "PROFILE" | "CALENDAR" | "LEAVE" | "VISITS" | "INCOME" | "REQUESTS";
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

interface CustomerVisitRecord {
  id: string;
  employeeCode: string;
  employeeName: string;
  visitDate: string;
  companyName: string;
  contactPerson: string;
  locationName: string;
  googleMapsUrl?: string;
  siteNote?: string; // เช่น แลกบัตรป้อม 2 / จอดรถตึก B ฟรี
  distanceKm: number; // ระยะทางไป-กลับ (กม.)
  fuelCost: number;
  tollCost: number;
  entertainmentCost: number;
  parkingOtherCost: number;
  totalExpense: number;
  summary: string;
  expenseStatus: "บันทึกเก็บข้อมูล" | "รอตรวจบัญชี" | "อนุมัติจ่ายแล้ว";
}

type ScheduleItemKind =
  | "ตารางนัดลูกค้า"
  | "แพลนงานรายวัน"
  | "ขอทำ OT"
  | "วันหยุดบริษัท";

interface WorkScheduleItem {
  id: string;
  date: string; // YYYY-MM-DD
  timeRange: string; // e.g. "09:30 - 11:00"
  kind: ScheduleItemKind;
  title: string;
  customerName?: string;
  otHours?: number;
  otMultiplier?: number; // 1.5x ปกติ / 2x-3x วันหยุด
  employeeCode: string;
  employeeName: string;
  status: "วางแผนแล้ว" | "รออนุมัติ OT" | "อนุมัติ OT แล้ว" | "เสร็จสิ้น";
}

// วันหยุดบริษัท / นักขัตฤกษ์ไทย (อ้างอิงปฏิทินบริษัทประจำปี)
const COMPANY_HOLIDAYS: Record<string, string> = {
  "01-01": "วันขึ้นปีใหม่",
  "04-06": "วันจักรี",
  "04-13": "วันสงกรานต์",
  "04-14": "วันสงกรานต์",
  "04-15": "วันสงกรานต์",
  "05-01": "วันแรงงานแห่งชาติ",
  "05-04": "วันฉัตรมงคล",
  "06-03": "วันเฉลิมพระชนมพรรษาพระราชินี",
  "07-28": "วันเฉลิมพระชนมพรรษา ร.10",
  "08-12": "วันแม่แห่งชาติ",
  "10-13": "วันนวมินทรมหาราช",
  "10-23": "วันปิยมหาราช",
  "12-05": "วันพ่อแห่งชาติ",
  "12-10": "วันรัฐธรรมนูญ",
  "12-31": "วันสิ้นปี",
};

const DEFAULT_SCHEDULES: WorkScheduleItem[] = [
  {
    id: "SCH-001",
    date: "2026-12-02",
    timeRange: "09:30 - 11:30",
    kind: "ตารางนัดลูกค้า",
    title: "เข้าพบคุณสมชาย เสนอเรทตู้เย็น 40'RF ประจำเดือน",
    customerName: "บจก. ไทยเบฟเวอเรจ แพ็คเกจจิ้ง",
    employeeCode: "SLS-001",
    employeeName: "เซลล์ก้อง",
    status: "วางแผนแล้ว",
  },
  {
    id: "SCH-002",
    date: "2026-12-02",
    timeRange: "14:00 - 16:00",
    kind: "แพลนงานรายวัน",
    title: "ติดตามใบเสนอราคา 3 เจ้า + สรุปรายงานยอดขายสัปดาห์",
    employeeCode: "SLS-001",
    employeeName: "เซลล์ก้อง",
    status: "วางแผนแล้ว",
  },
  {
    id: "SCH-003",
    date: "2026-12-05",
    timeRange: "09:00 - 12:00",
    kind: "ขอทำ OT",
    title: "ประสานงานลูกค้าส่งออกด่วนรอบวันหยุด (ตู้ Cut-off แหลมฉบัง)",
    customerName: "บจก. แปซิฟิค ห้องเย็น (มหาชัย)",
    otHours: 3,
    otMultiplier: 2,
    employeeCode: "SLS-001",
    employeeName: "เซลล์ก้อง",
    status: "รออนุมัติ OT",
  },
];

const STORAGE_KEY = "tms-my-portal-v1";

const DEFAULT_VISITS: CustomerVisitRecord[] = [
  {
    id: "VST-001",
    employeeCode: "SLS-001",
    employeeName: "เซลล์ก้อง",
    visitDate: "2026-11-24",
    companyName: "บจก. ไทยเบฟเวอเรจ แพ็คเกจจิ้ง",
    contactPerson: "คุณสมชาย (ผจก.จัดส่ง)",
    locationName: "นิคมอุตสาหกรรมบางพลี สมุทรปราการ",
    googleMapsUrl: "https://maps.google.com/?q=Bang+Phli+Industrial+Estate",
    siteNote: "แลกบัตรป้อม รปภ. ประตู 2, จอดรถผู้มาติดต่อหน้าอาคารสำนักงานฟรี",
    distanceKm: 86,
    fuelCost: 340,
    tollCost: 110,
    entertainmentCost: 260,
    parkingOtherCost: 0,
    totalExpense: 710,
    summary: "เสนอเรทตู้ 40'RF ไปแหลมฉบัง 7,500 บ. ลูกค้าขอเทียบ 2 เจ้า นัดตามวันศุกร์",
    expenseStatus: "อนุมัติจ่ายแล้ว",
  },
  {
    id: "VST-002",
    employeeCode: "SLS-001",
    employeeName: "เซลล์ก้อง",
    visitDate: "2026-11-28",
    companyName: "บจก. แปซิฟิค ห้องเย็น (มหาชัย)",
    contactPerson: "คุณวิภา (ฝ่ายส่งออก)",
    locationName: "มหาชัย สมุทรสาคร (ถนนพระราม 2)",
    googleMapsUrl: "https://maps.google.com/?q=Mahachai+Samut+Sakhon",
    siteNote: "แนะนำออกก่อน 08:00 น. เลี่ยงรถติดพระราม 2, มีที่จอดในโรงงาน",
    distanceKm: 124,
    fuelCost: 490,
    tollCost: 150,
    entertainmentCost: 180,
    parkingOtherCost: 40,
    totalExpense: 860,
    summary: "ตรวจจุดโหลดตู้เย็นและเก็บเรทวิ่งประจำ 15 เที่ยว/เดือน",
    expenseStatus: "รอตรวจบัญชี",
  },
];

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
  const { state, ready, activeRole, addSalesExpense, pushAlert, showToast } =
    useTMS();

  const [tab, setTab] = useState<PortalTab>("CALENDAR");
  const [selectedEmpCode, setSelectedEmpCode] = useState<string>("");
  const [leaves, setLeaves] = useState<LeaveRecord[]>(DEFAULT_LEAVES);
  const [empRequests, setEmpRequests] =
    useState<EmployeeRequestRecord[]>(DEFAULT_REQUESTS);
  const [visits, setVisits] = useState<CustomerVisitRecord[]>(DEFAULT_VISITS);
  const [schedules, setSchedules] =
    useState<WorkScheduleItem[]>(DEFAULT_SCHEDULES);
  const [calYear, setCalYear] = useState<number>(2026);
  const [calMonth, setCalMonth] = useState<number>(11); // 0-indexed (11 = Dec)
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [schKind, setSchKind] = useState<ScheduleItemKind>("ตารางนัดลูกค้า");
  const [schTime, setSchTime] = useState("09:00 - 11:00");
  const [schTitle, setSchTitle] = useState("");
  const [schCustomer, setSchCustomer] = useState("");
  const [schOtHours, setSchOtHours] = useState("2");
  const [showPayslipModal, setShowPayslipModal] = useState(false);

  // Customer Visit Form state
  const [visitDate, setVisitDate] = useState("");
  const [visitCompany, setVisitCompany] = useState("");
  const [visitContact, setVisitContact] = useState("");
  const [visitLocation, setVisitLocation] = useState("");
  const [visitMapsUrl, setVisitMapsUrl] = useState("");
  const [visitSiteNote, setVisitSiteNote] = useState("");
  const [visitDistanceKm, setVisitDistanceKm] = useState("");
  const [visitFuelCost, setVisitFuelCost] = useState("");
  const [visitTollCost, setVisitTollCost] = useState("");
  const [visitEntertainCost, setVisitEntertainCost] = useState("");
  const [visitParkingCost, setVisitParkingCost] = useState("");
  const [visitSummary, setVisitSummary] = useState("");
  const [visitSendToAccounting, setVisitSendToAccounting] = useState(true);
  const [visitSearch, setVisitSearch] = useState("");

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
    setVisitDate(today);
    setSelectedDate(today);
    const d = new Date(today);
    if (!Number.isNaN(d.getTime())) {
      setCalYear(d.getFullYear());
      setCalMonth(d.getMonth());
    }
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.leaves)) setLeaves(parsed.leaves);
        if (Array.isArray(parsed.empRequests)) setEmpRequests(parsed.empRequests);
        if (Array.isArray(parsed.visits)) setVisits(parsed.visits);
        if (Array.isArray(parsed.schedules)) setSchedules(parsed.schedules);
      }
    } catch {
      // ignore
    }
  }, []);

  const persist = (
    nextLeaves: LeaveRecord[],
    nextReqs: EmployeeRequestRecord[],
    nextVisits: CustomerVisitRecord[] = visits,
    nextSchedules: WorkScheduleItem[] = schedules
  ) => {
    setLeaves(nextLeaves);
    setEmpRequests(nextReqs);
    setVisits(nextVisits);
    setSchedules(nextSchedules);
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          leaves: nextLeaves,
          empRequests: nextReqs,
          visits: nextVisits,
          schedules: nextSchedules,
        })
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

  const currentUser = useMemo(() => {
    const isHrOrAdmin = activeRole === "admin" || activeRole === "hr";
    const bySelected = selectedEmpCode
      ? officeStaff.find((u) => u.employeeCode === selectedEmpCode)
      : undefined;
    if (bySelected && (isHrOrAdmin || bySelected.role === activeRole)) {
      return bySelected;
    }
    const byRole = officeStaff.find((u) => u.role === activeRole);
    if (byRole) return byRole;
    return {
      id: `u-${activeRole}`,
      employeeCode: `${activeRole.slice(0, 3).toUpperCase()}-001`,
      name: DEPARTMENT_ROLES[activeRole]?.shortLabel || "พนักงาน",
      role: activeRole,
      department: DEPARTMENT_ROLES[activeRole]?.label || activeRole,
      active: true,
      phone: "",
      email: "",
      baseSalary: 0,
    };
  }, [officeStaff, selectedEmpCode, activeRole]);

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

  // Next-Visit Auto Estimator: match past visits for the currently typed/selected company
  const nextVisitEstimate = useMemo(() => {
    const key = visitCompany.trim().toLowerCase();
    if (!key) return null;
    const matched = visits.filter(
      (v) => v.companyName.trim().toLowerCase() === key
    );
    if (matched.length === 0) return null;
    const latest = matched[0];
    const avgKm = Math.round(
      matched.reduce((s, v) => s + Number(v.distanceKm || 0), 0) / matched.length
    );
    const avgFuel = Math.round(
      matched.reduce((s, v) => s + Number(v.fuelCost || 0), 0) / matched.length
    );
    const avgToll = Math.round(
      matched.reduce((s, v) => s + Number(v.tollCost || 0), 0) / matched.length
    );
    const avgTotal = Math.round(
      matched.reduce((s, v) => s + Number(v.totalExpense || 0), 0) / matched.length
    );
    return {
      count: matched.length,
      latest,
      avgKm,
      avgFuel,
      avgToll,
      avgTotal,
    };
  }, [visitCompany, visits]);

  const filteredVisits = useMemo(() => {
    const base =
      canApprove || activeRole === "accounting"
        ? visits
        : visits.filter((v) => v.employeeCode === currentUser.employeeCode);
    const q = visitSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter((v) =>
      [
        v.companyName,
        v.contactPerson,
        v.locationName,
        v.siteNote,
        v.summary,
        v.employeeName,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [visits, canApprove, activeRole, currentUser.employeeCode, visitSearch]);

  const handleSubmitVisit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!visitCompany.trim() || !visitLocation.trim()) return;
    const fuel = Number(visitFuelCost) || 0;
    const toll = Number(visitTollCost) || 0;
    const ent = Number(visitEntertainCost) || 0;
    const park = Number(visitParkingCost) || 0;
    const total = fuel + toll + ent + park;

    const rec: CustomerVisitRecord = {
      id: `VST-${Date.now().toString().slice(-4)}`,
      employeeCode: currentUser.employeeCode,
      employeeName: currentUser.name,
      visitDate: visitDate || todayISO(),
      companyName: visitCompany.trim(),
      contactPerson: visitContact.trim() || "—",
      locationName: visitLocation.trim(),
      googleMapsUrl: visitMapsUrl.trim() || undefined,
      siteNote: visitSiteNote.trim() || undefined,
      distanceKm: Number(visitDistanceKm) || 0,
      fuelCost: fuel,
      tollCost: toll,
      entertainmentCost: ent,
      parkingOtherCost: park,
      totalExpense: total,
      summary: visitSummary.trim() || "บันทึกการเข้าพบลูกค้า",
      expenseStatus:
        visitSendToAccounting && total > 0 ? "รอตรวจบัญชี" : "บันทึกเก็บข้อมูล",
    };

    const nextVisits = [rec, ...visits];
    persist(leaves, empRequests, nextVisits);

    if (visitSendToAccounting && total > 0) {
      addSalesExpense({
        date: rec.visitDate,
        salesOwner: `[${currentUser.employeeCode}] ${currentUser.name}`,
        customerName: rec.companyName,
        category: fuel >= ent ? "ค่าน้ำมันพบลูกค้า" : "ค่ารับรองลูกค้า",
        amount: total,
        note: `ออกพบลูกค้าที่ ${rec.locationName} (${rec.distanceKm} กม. | น้ำมัน ${fuel} + ทางด่วน ${toll} + รับรอง ${ent} + จอดรถ ${park})`,
      });
      pushAlert({
        level: "info",
        title: `🚗 ส่งเบิกค่าออกพบลูกค้า: ${currentUser.name} (฿${formatMoney(total)})`,
        message: `${rec.companyName} — ${rec.locationName}`,
        href: "/my-portal",
        targetRoles: ["admin", "accounting"],
      });
    }

    setVisitContact("");
    setVisitFuelCost("");
    setVisitTollCost("");
    setVisitEntertainCost("");
    setVisitParkingCost("");
    setVisitSummary("");
    showToast(
      visitSendToAccounting && total > 0
        ? "บันทึกประวัติออกพบลูกค้า & ส่งเบิกบัญชีเรียบร้อยแล้ว ✓"
        : "บันทึกประวัติออกพบลูกค้าและสถานที่เรียบร้อยแล้ว ✓"
    );
  };

  const approveVisitExpense = (id: string) => {
    const next = visits.map((v) =>
      v.id === id ? { ...v, expenseStatus: "อนุมัติจ่ายแล้ว" as const } : v
    );
    persist(leaves, empRequests, next);
    showToast("อนุมัติจ่ายค่าใช้จ่ายออกพบลูกค้าแล้ว ✓");
  };

  // Calendar helpers & daily schedule aggregation
  const calendarDays = useMemo(() => {
    const firstDay = new Date(calYear, calMonth, 1);
    const startWeekday = firstDay.getDay(); // 0 = Sun
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const cells: Array<{ iso: string | null; day: number | null; isSun?: boolean }> = [];
    for (let i = 0; i < startWeekday; i++) {
      cells.push({ iso: null, day: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const wd = new Date(calYear, calMonth, d).getDay();
      cells.push({ iso, day: d, isSun: wd === 0 });
    }
    return cells;
  }, [calYear, calMonth]);

  const getHolidayName = (iso: string) => {
    const mmdd = iso.slice(5, 10);
    const custom = schedules.find(
      (s) => s.date === iso && s.kind === "วันหยุดบริษัท"
    );
    if (custom) return custom.title;
    return COMPANY_HOLIDAYS[mmdd] || null;
  };

  const getDaySummary = (iso: string) => {
    const holiday = getHolidayName(iso);
    const daySchedules = schedules.filter(
      (s) =>
        s.date === iso &&
        s.kind !== "วันหยุดบริษัท" &&
        (canApprove || s.employeeCode === currentUser.employeeCode)
    );
    const dayFollowUps = (state.salesLeads || []).filter(
      (l) =>
        l.nextFollowUpDate === iso &&
        l.stage !== "ปิดดีลได้งาน" &&
        l.stage !== "ไม่ผ่าน"
    );
    const dayVisits = visits.filter(
      (v) =>
        v.visitDate === iso &&
        (canApprove || v.employeeCode === currentUser.employeeCode)
    );
    const dayLeaves = leaves.filter(
      (l) =>
        l.status !== "ไม่อนุมัติ" &&
        iso >= l.startDate &&
        iso <= l.endDate &&
        (canApprove || l.employeeCode === currentUser.employeeCode)
    );
    const hasOt = daySchedules.some((s) => s.kind === "ขอทำ OT");
    return { holiday, daySchedules, dayFollowUps, dayVisits, dayLeaves, hasOt };
  };

  const selectedDayInfo = useMemo(
    () => (selectedDate ? getDaySummary(selectedDate) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedDate, schedules, state.salesLeads, visits, leaves, currentUser.employeeCode, canApprove]
  );

  const monthOtTotal = useMemo(() => {
    const prefix = `${calYear}-${String(calMonth + 1).padStart(2, "0")}`;
    return schedules
      .filter(
        (s) =>
          s.kind === "ขอทำ OT" &&
          s.date.startsWith(prefix) &&
          (canApprove || s.employeeCode === currentUser.employeeCode)
      )
      .reduce((sum, s) => sum + Number(s.otHours || 0), 0);
  }, [schedules, calYear, calMonth, canApprove, currentUser.employeeCode]);

  const handleAddSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDate || !schTitle.trim()) return;
    const isHolidayOrSun =
      Boolean(getHolidayName(selectedDate)) ||
      new Date(selectedDate).getDay() === 0;
    const isOt = schKind === "ขอทำ OT";
    const rec: WorkScheduleItem = {
      id: `SCH-${Date.now().toString().slice(-4)}`,
      date: selectedDate,
      timeRange: schKind === "วันหยุดบริษัท" ? "ตลอดวัน" : schTime || "09:00 - 17:00",
      kind: schKind,
      title: schTitle.trim(),
      customerName: schCustomer.trim() || undefined,
      otHours: isOt ? Number(schOtHours) || 1 : undefined,
      otMultiplier: isOt ? (isHolidayOrSun ? 2 : 1.5) : undefined,
      employeeCode: currentUser.employeeCode,
      employeeName: currentUser.name,
      status: isOt ? "รออนุมัติ OT" : "วางแผนแล้ว",
    };
    const next = [rec, ...schedules];
    persist(leaves, empRequests, visits, next);
    setSchTitle("");
    setSchCustomer("");
    if (isOt) {
      pushAlert({
        level: "urgent",
        title: `⏱️ คำขอทำ OT: ${currentUser.name} (${rec.otHours} ชม. • x${rec.otMultiplier})`,
        message: `วันที่ ${selectedDate} (${rec.timeRange}) — ${rec.title}`,
        href: "/my-portal",
        targetRoles: ["admin", "hr"],
      });
      showToast("บันทึกหลักฐานขอทำ OT และแจ้งหัวหน้า/HR แล้ว ✓");
    } else {
      showToast(`เพิ่ม "${schKind}" ลงปฏิทินวันที่ ${formatThaiDate(selectedDate)} แล้ว ✓`);
    }
  };

  const approveOt = (id: string) => {
    const next = schedules.map((s) =>
      s.id === id ? { ...s, status: "อนุมัติ OT แล้ว" as const } : s
    );
    persist(leaves, empRequests, visits, next);
    showToast("อนุมัติชั่วโมง OT เรียบร้อยแล้ว ✓");
  };

  const toggleScheduleDone = (id: string) => {
    const next = schedules.map((s) =>
      s.id === id
        ? {
            ...s,
            status:
              s.status === "เสร็จสิ้น"
                ? ("วางแผนแล้ว" as const)
                : ("เสร็จสิ้น" as const),
          }
        : s
    );
    persist(leaves, empRequests, visits, next);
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
          <div className="h-12 w-12 shrink-0 rounded-2xl bg-[#195c72] text-white flex items-center justify-center font-bold text-lg shadow-sm">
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

        {/* Employee Switcher — Only for Admin / HR to inspect staff */}
        {canApprove && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2 min-w-0 w-full sm:w-auto">
          <label className="text-xs font-semibold text-slate-500 whitespace-nowrap">
            ดูแทนพนักงาน (HR/Admin):
          </label>
          <select
            aria-label="เลือกรหัสพนักงาน"
            value={currentUser.employeeCode}
            onChange={(e) => setSelectedEmpCode(e.target.value)}
            className="w-full sm:w-auto max-w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800"
          >
            {officeStaff.map((u) => (
              <option key={u.id} value={u.employeeCode}>
                [{u.employeeCode}] {u.name}
              </option>
            ))}
          </select>
        </div>
        )}
      </div>

      {/* 6 Clean Underline Sub-Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar border-b border-slate-200">
        {(
          [
            ["CALENDAR", "ปฏิทินงาน / วันหยุด / OT", Calendar],
            ["VISITS", "ออกพบลูกค้า & ค่าใช้จ่าย", MapPin],
            ["LEAVE", "แจ้งลางาน & วันลาคงเหลือ", Clock],
            ["INCOME", "คาดการณ์รายได้ & ขอสลิป", Wallet],
            ["REQUESTS", "ยื่นขอเอกสาร & แก้ไขข้อมูลลูกค้า", FileText],
            ["PROFILE", "โปรไฟล์ & ประวัติพนักงาน", User],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold border-b-2 -mb-px transition-colors whitespace-nowrap ${
              tab === key
                ? "border-[#0f5e78] text-[#0f5e78]"
                : "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300"
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {/* TAB: MONTHLY WORK CALENDAR, COMPANY HOLIDAYS, OT & DAILY SCHEDULE */}
      {tab === "CALENDAR" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Monthly Calendar Grid */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-[#195c72]" />
                  ปฏิทินการทำงาน วันหยุดบริษัท & ตารางนัดลูกค้า
                </h2>
                <p className="text-[11px] text-slate-500">
                  คลิกเลือกวันที่เพื่อดูตารางงานรายวัน แพลนพบลูกค้า และบันทึกหลักฐาน OT (รวม OT เดือนนี้:{" "}
                  <strong className="text-amber-700">{monthOtTotal} ชม.</strong>)
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (calMonth === 0) {
                      setCalYear((y) => y - 1);
                      setCalMonth(11);
                    } else {
                      setCalMonth((m) => m - 1);
                    }
                  }}
                  className="p-1.5 rounded-lg border border-slate-300 hover:bg-slate-50"
                  aria-label="เดือนก่อนหน้า"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="px-3 py-1 rounded-lg bg-slate-100 text-xs font-bold text-slate-800 min-w-[120px] text-center">
                  {new Date(calYear, calMonth, 1).toLocaleDateString("th-TH", {
                    month: "long",
                    year: "numeric",
                  })}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (calMonth === 11) {
                      setCalYear((y) => y + 1);
                      setCalMonth(0);
                    } else {
                      setCalMonth((m) => m + 1);
                    }
                  }}
                  className="p-1.5 rounded-lg border border-slate-300 hover:bg-slate-50"
                  aria-label="เดือนถัดไป"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Legend */}
            <div className="flex items-center gap-3 flex-wrap text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> วันหยุดบริษัท
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-cyan-600" /> นัดลูกค้า / แพลนงาน
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> โอที (OT)
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-purple-500" /> วันลา
              </span>
            </div>

            {/* Day-of-week header */}
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-slate-500">
              {["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."].map((d, idx) => (
                <div
                  key={d}
                  className={`py-1 ${idx === 0 ? "text-rose-600" : ""}`}
                >
                  {d}
                </div>
              ))}
            </div>

            {/* Calendar cells */}
            <div className="grid grid-cols-7 gap-1.5">
              {calendarDays.map((cell, idx) => {
                if (!cell.iso || !cell.day) {
                  return <div key={`empty-${idx}`} className="h-16 rounded-xl bg-slate-50/40" />;
                }
                const info = getDaySummary(cell.iso);
                const isSelected = selectedDate === cell.iso;
                const taskCount =
                  info.daySchedules.length +
                  info.dayFollowUps.length +
                  info.dayVisits.length;

                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => setSelectedDate(cell.iso!)}
                    className={`h-16 rounded-xl border p-1.5 text-left flex flex-col justify-between transition-all ${
                      isSelected
                        ? "border-[#195c72] ring-2 ring-[#195c72]/25 bg-cyan-50/60"
                        : info.holiday
                        ? "border-rose-200 bg-rose-50/60 hover:bg-rose-50"
                        : cell.isSun
                        ? "border-slate-200 bg-slate-50/90 hover:bg-slate-100"
                        : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span
                        className={`text-xs font-bold ${
                          info.holiday || cell.isSun
                            ? "text-rose-600"
                            : "text-slate-800"
                        }`}
                      >
                        {cell.day}
                      </span>
                      {taskCount > 0 && (
                        <span className="text-[9px] font-bold px-1 rounded bg-[#195c72] text-white">
                          {taskCount}
                        </span>
                      )}
                    </div>
                    <div className="space-y-0.5 overflow-hidden">
                      {info.holiday && (
                        <div className="text-[9px] font-bold text-rose-700 truncate">
                          {info.holiday}
                        </div>
                      )}
                      <div className="flex items-center gap-1 flex-wrap">
                        {info.hasOt && (
                          <span className="h-2 w-2 rounded-full bg-amber-500" title="มี OT" />
                        )}
                        {(info.daySchedules.length > 0 ||
                          info.dayFollowUps.length > 0 ||
                          info.dayVisits.length > 0) && (
                          <span
                            className="h-2 w-2 rounded-full bg-cyan-600"
                            title="มีนัดลูกค้า/แพลนงาน"
                          />
                        )}
                        {info.dayLeaves.length > 0 && (
                          <span className="h-2 w-2 rounded-full bg-purple-500" title="วันลา" />
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Panel: Selected Day Schedule & Add Plan / OT */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <div>
                  <div className="text-xs text-slate-500">ตารางงานประจำวัน</div>
                  <div className="text-base font-bold text-slate-900">
                    {selectedDate ? formatThaiDate(selectedDate) : "เลือกวันที่"}
                  </div>
                </div>
                {selectedDayInfo?.holiday && (
                  <span className="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-800 text-xs font-bold">
                    วันหยุด: {selectedDayInfo.holiday}
                  </span>
                )}
              </div>

              {/* Items for the selected day */}
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {selectedDayInfo &&
                selectedDayInfo.daySchedules.length === 0 &&
                selectedDayInfo.dayFollowUps.length === 0 &&
                selectedDayInfo.dayVisits.length === 0 &&
                selectedDayInfo.dayLeaves.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                    ยังไม่มีนัดลูกค้า แพลนงาน หรือ OT ในวันนี้
                  </div>
                ) : (
                  <>
                    {selectedDayInfo?.dayLeaves.map((lv) => (
                      <div
                        key={`lv-${lv.id}`}
                        className="p-2.5 rounded-xl bg-purple-50 border border-purple-200 text-xs"
                      >
                        <div className="font-bold text-purple-900">
                          [วันลา] {lv.leaveType} ({lv.halfDay}) — {lv.employeeName}
                        </div>
                        <div className="text-purple-700 text-[11px]">{lv.reason}</div>
                      </div>
                    ))}

                    {selectedDayInfo?.dayFollowUps.map((fl) => (
                      <div
                        key={`fl-${fl.id}`}
                        className="p-2.5 rounded-xl bg-cyan-50 border border-cyan-200 text-xs"
                      >
                        <div className="font-bold text-[#195c72]">
                          [นัดติดตามลูกค้าจากฝ่ายขาย] {fl.companyName}
                        </div>
                        <div className="text-slate-600 text-[11px]">
                          {fl.quoteNo} • โทร {fl.phone || "—"} • {fl.stage}
                        </div>
                      </div>
                    ))}

                    {selectedDayInfo?.dayVisits.map((vs) => (
                      <div
                        key={`vs-${vs.id}`}
                        className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs"
                      >
                        <div className="font-bold text-emerald-900">
                          [บันทึกออกพบลูกค้า] {vs.companyName}
                        </div>
                        <div className="text-emerald-800 text-[11px]">
                          {vs.locationName} • ค่าใช้จ่าย ฿{formatMoney(vs.totalExpense)}
                        </div>
                      </div>
                    ))}

                    {selectedDayInfo?.daySchedules.map((sc) => (
                      <div
                        key={sc.id}
                        className={`p-2.5 rounded-xl border text-xs space-y-1 ${
                          sc.kind === "ขอทำ OT"
                            ? "bg-amber-50 border-amber-200"
                            : sc.status === "เสร็จสิ้น"
                            ? "bg-slate-50 border-slate-200 opacity-75"
                            : "bg-white border-slate-200"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900">
                            {sc.timeRange} • {sc.kind}
                            {sc.otHours
                              ? ` (${sc.otHours} ชม. • x${sc.otMultiplier || 1.5})`
                              : ""}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              sc.status === "อนุมัติ OT แล้ว" || sc.status === "เสร็จสิ้น"
                                ? "bg-emerald-100 text-emerald-800"
                                : sc.status === "รออนุมัติ OT"
                                ? "bg-amber-200 text-amber-900"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {sc.status}
                          </span>
                        </div>
                        <div
                          className={
                            sc.status === "เสร็จสิ้น"
                              ? "line-through text-slate-500"
                              : "text-slate-700"
                          }
                        >
                          {sc.title}
                        </div>
                        {sc.customerName && (
                          <div className="text-[11px] text-[#195c72] font-semibold">
                            ลูกค้า: {sc.customerName}
                          </div>
                        )}
                        <div className="flex items-center gap-2 pt-1">
                          {sc.kind !== "ขอทำ OT" && (
                            <button
                              type="button"
                              onClick={() => toggleScheduleDone(sc.id)}
                              className="text-[11px] font-bold text-[#195c72] hover:underline"
                            >
                              {sc.status === "เสร็จสิ้น"
                                ? "ย้อนกลับเป็นกำลังทำ"
                                : "✓ ทำเสร็จแล้ว"}
                            </button>
                          )}
                          {canApprove && sc.status === "รออนุมัติ OT" && (
                            <button
                              type="button"
                              onClick={() => approveOt(sc.id)}
                              className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold"
                            >
                              อนุมัติ OT
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </>
                )}
              </div>
            </div>

            {/* Add Daily Plan / Customer Appointment / OT Evidence Form */}
            <form
              onSubmit={handleAddSchedule}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3"
            >
              <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <Plus className="h-4 w-4 text-[#195c72]" />
                เพิ่มตารางงาน / นัดลูกค้า / หลักฐาน OT ({selectedDate ? formatThaiDate(selectedDate) : ""})
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    ประเภท
                  </label>
                  <select
                    value={schKind}
                    onChange={(e) => setSchKind(e.target.value as ScheduleItemKind)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  >
                    <option value="ตารางนัดลูกค้า">ตารางนัดลูกค้า</option>
                    <option value="แพลนงานรายวัน">แพลนงานรายวัน</option>
                    <option value="ขอทำ OT">ขอทำ OT (เก็บหลักฐาน)</option>
                    {canApprove && (
                      <option value="วันหยุดบริษัท">กำหนดวันหยุดบริษัท</option>
                    )}
                  </select>
                </div>
                {schKind === "ขอทำ OT" ? (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      จำนวนชั่วโมง OT
                    </label>
                    <input
                      type="number"
                      min={0.5}
                      step={0.5}
                      value={schOtHours}
                      onChange={(e) => setSchOtHours(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      ช่วงเวลา
                    </label>
                    <input
                      value={schTime}
                      onChange={(e) => setSchTime(e.target.value)}
                      placeholder="09:00 - 11:00"
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                )}
              </div>

              {(schKind === "ตารางนัดลูกค้า" || schKind === "ขอทำ OT") && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    บริษัทลูกค้า (ถ้ามี)
                  </label>
                  <input
                    list="my-portal-customers"
                    value={schCustomer}
                    onChange={(e) => setSchCustomer(e.target.value)}
                    placeholder="เลือกหรือพิมพ์ชื่อบริษัทลูกค้า..."
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  รายละเอียดงาน / เหตุผลขอทำ OT *
                </label>
                <input
                  required
                  value={schTitle}
                  onChange={(e) => setSchTitle(e.target.value)}
                  placeholder={
                    schKind === "ขอทำ OT"
                      ? "เช่น ประสานงานตู้ Cut-off ด่วนวันหยุดที่ท่าเรือแหลมฉบัง"
                      : "เช่น เข้าพบฝ่ายจัดส่ง เสนอเรทวิ่งประจำ"
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#195c72] hover:bg-[#134758] text-white text-xs font-bold"
              >
                <Send className="h-3.5 w-3.5" />
                {schKind === "ขอทำ OT"
                  ? "บันทึกหลักฐาน OT & ส่งอนุมัติ"
                  : "บันทึกลงปฏิทินวันนี้"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 0: CUSTOMER VISITS & NEXT-VISIT EXPENSE ESTIMATOR */}
      {tab === "VISITS" && (
        <div className="space-y-4">
          {/* Next-Visit Auto Estimator Banner */}
          {nextVisitEstimate && (
            <div className="rounded-2xl bg-cyan-50 border border-cyan-200 p-4 shadow-sm space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#195c72]">
                  <Calculator className="h-4 w-4" />
                  พบประวัติออกพบ "{nextVisitEstimate.latest.companyName}" เคยไปแล้ว{" "}
                  {nextVisitEstimate.count} ครั้ง — คาดการณ์งบรอบหน้าอัตโนมัติ:
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const lt = nextVisitEstimate.latest;
                    setVisitContact(lt.contactPerson || "");
                    setVisitLocation(lt.locationName || "");
                    setVisitMapsUrl(lt.googleMapsUrl || "");
                    setVisitSiteNote(lt.siteNote || "");
                    setVisitDistanceKm(String(nextVisitEstimate.avgKm));
                    setVisitFuelCost(String(nextVisitEstimate.avgFuel));
                    setVisitTollCost(String(nextVisitEstimate.avgToll));
                    showToast("ดึงสถานที่ & ค่าใช้จ่ายเฉลี่ยเดิมมาเติมแล้ว ✓");
                  }}
                  className="px-3 py-1 rounded-lg bg-[#195c72] text-white text-xs font-bold"
                >
                  ดึงสถานที่ & ค่าใช้จ่ายเดิมมาเติม (1 คลิก)
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="bg-white rounded-lg p-2 border border-cyan-100">
                  <div className="text-[10px] text-slate-500">ระยะทางเฉลี่ยไป-กลับ</div>
                  <div className="font-bold text-slate-900">
                    {nextVisitEstimate.avgKm} กม.
                  </div>
                </div>
                <div className="bg-white rounded-lg p-2 border border-cyan-100">
                  <div className="text-[10px] text-slate-500">ค่าน้ำมันเฉลี่ย</div>
                  <div className="font-bold text-slate-900">
                    ฿{formatMoney(nextVisitEstimate.avgFuel)}
                  </div>
                </div>
                <div className="bg-white rounded-lg p-2 border border-cyan-100">
                  <div className="text-[10px] text-slate-500">ค่าทางด่วนเฉลี่ย</div>
                  <div className="font-bold text-slate-900">
                    ฿{formatMoney(nextVisitEstimate.avgToll)}
                  </div>
                </div>
                <div className="bg-white rounded-lg p-2 border border-cyan-100">
                  <div className="text-[10px] text-slate-500">งบรวมเฉลี่ยต่อทริป</div>
                  <div className="font-bold text-[#195c72]">
                    ฿{formatMoney(nextVisitEstimate.avgTotal)}
                  </div>
                </div>
              </div>
              {nextVisitEstimate.latest.siteNote && (
                <div className="text-[11px] text-cyan-900">
                  <strong>โน้ตสถานที่เดิม:</strong> {nextVisitEstimate.latest.siteNote}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Visit Form */}
            <form
              onSubmit={handleSubmitVisit}
              className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3"
            >
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-[#195c72]" />
                บันทึกการออกพบลูกค้า & ค่าใช้จ่ายทริป
              </h2>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    ชื่อบริษัทลูกค้า * (เลือกจากทะเบียนเพื่อเช็กประวัติเดิมทันที)
                  </label>
                  <input
                    list="my-portal-customers"
                    required
                    value={visitCompany}
                    onChange={(e) => setVisitCompany(e.target.value)}
                    placeholder="พิมพ์หรือเลือกชื่อบริษัทลูกค้า..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <datalist id="my-portal-customers">
                    {Array.from(
                      new Set([
                        ...state.masters.customers.map((c) => c.name),
                        ...visits.map((v) => v.companyName),
                      ])
                    ).map((name) => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    วันที่เข้าพบ
                  </label>
                  <input
                    type="date"
                    value={visitDate}
                    onChange={(e) => setVisitDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    ผู้ที่เข้าพบ / ตำแหน่ง
                  </label>
                  <input
                    value={visitContact}
                    onChange={(e) => setVisitContact(e.target.value)}
                    placeholder="เช่น คุณสมชาย (ผจก.จัดส่ง)"
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    สถานที่ / นิคม / จังหวัด *
                  </label>
                  <input
                    required
                    value={visitLocation}
                    onChange={(e) => setVisitLocation(e.target.value)}
                    placeholder="เช่น นิคมอุตสาหกรรมบางพลี สมุทรปราการ"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    ลิงก์ Google Maps (เก็บไว้กดนำทางรอบหน้า)
                  </label>
                  <input
                    value={visitMapsUrl}
                    onChange={(e) => setVisitMapsUrl(e.target.value)}
                    placeholder="https://maps.google.com/..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    โน้ตสถานที่ (ที่จอดรถ / ป้อมแลกบัตร / เวลาที่ควรไป)
                  </label>
                  <input
                    value={visitSiteNote}
                    onChange={(e) => setVisitSiteNote(e.target.value)}
                    placeholder="เช่น แลกบัตรป้อม 2, จอดฟรีหน้าตึก B"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              {/* Expense Breakdown */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
                <div className="text-[11px] font-bold text-slate-700">
                  บันทึกค่าใช้จ่าย & ระยะทาง (ใช้คำนวณงบรอบหน้าอัตโนมัติ)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-500">
                      ระยะทางไป-กลับ (กม.)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={visitDistanceKm}
                      onChange={(e) => setVisitDistanceKm(e.target.value)}
                      placeholder="80"
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500">
                      ค่าน้ำมัน (บาท)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={visitFuelCost}
                      onChange={(e) => setVisitFuelCost(e.target.value)}
                      placeholder="350"
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500">
                      ค่าทางด่วน (บาท)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={visitTollCost}
                      onChange={(e) => setVisitTollCost(e.target.value)}
                      placeholder="100"
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500">
                      ค่ารับรอง/กาแฟ (บาท)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={visitEntertainCost}
                      onChange={(e) => setVisitEntertainCost(e.target.value)}
                      placeholder="200"
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500">
                      ค่าจอดรถ/อื่นๆ (บาท)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={visitParkingCost}
                      onChange={(e) => setVisitParkingCost(e.target.value)}
                      placeholder="0"
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                    />
                  </div>
                  <div className="flex flex-col justify-end">
                    <div className="text-[10px] text-slate-500">รวมทริปนี้</div>
                    <div className="text-sm font-extrabold text-[#195c72]">
                      ฿
                      {formatMoney(
                        (Number(visitFuelCost) || 0) +
                          (Number(visitTollCost) || 0) +
                          (Number(visitEntertainCost) || 0) +
                          (Number(visitParkingCost) || 0)
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  สรุปผลการเข้าพบ & สิ่งที่ต้องทำต่อ
                </label>
                <textarea
                  rows={2}
                  value={visitSummary}
                  onChange={(e) => setVisitSummary(e.target.value)}
                  placeholder="เช่น ส่งเรทราคาแล้ว ลูกค้าจะเริ่มวิ่งเดือนหน้า 10 ตู้"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 font-medium">
                <input
                  type="checkbox"
                  checked={visitSendToAccounting}
                  onChange={(e) => setVisitSendToAccounting(e.target.checked)}
                />
                ส่งยอดค่าใช้จ่ายทริปนี้เข้าคิวเบิกบัญชีอัตโนมัติ
              </label>

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#195c72] hover:bg-[#134758] text-white text-xs font-bold"
              >
                <Send className="h-3.5 w-3.5" />
                บันทึกประวัติออกพบลูกค้า & ค่าใช้จ่าย
              </button>
            </form>

            {/* Visit History List */}
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="text-sm font-bold text-slate-900">
                  ประวัติการออกพบลูกค้า & สถานที่ที่บันทึกไว้ ({filteredVisits.length})
                </h2>
                <div className="relative w-full sm:w-64">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={visitSearch}
                    onChange={(e) => setVisitSearch(e.target.value)}
                    placeholder="ค้นหาชื่อบริษัท / สถานที่..."
                    className="w-full rounded-lg border border-slate-300 pl-8 pr-3 py-1.5 text-xs"
                  />
                </div>
              </div>

              {filteredVisits.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  ยังไม่มีประวัติการออกพบลูกค้า
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredVisits.map((v) => (
                    <div
                      key={v.id}
                      className="rounded-xl border border-slate-200 p-3.5 space-y-2 text-xs hover:bg-slate-50/70"
                    >
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-slate-900 text-sm">
                              {v.companyName}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                                v.expenseStatus === "อนุมัติจ่ายแล้ว"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : v.expenseStatus === "รอตรวจบัญชี"
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {v.expenseStatus}
                            </span>
                          </div>
                          <div className="text-slate-500 mt-0.5">
                            {formatThaiDate(v.visitDate)} • พบ {v.contactPerson} • โดย{" "}
                            {v.employeeName}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-extrabold text-[#195c72] text-sm">
                            ฿{formatMoney(v.totalExpense)}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {v.distanceKm} กม. (ไป-กลับ)
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap text-slate-700 bg-slate-50 rounded-lg px-2.5 py-1.5 border border-slate-100">
                        <MapPin className="h-3.5 w-3.5 text-[#195c72] shrink-0" />
                        <span className="font-semibold">{v.locationName}</span>
                        {v.googleMapsUrl && (
                          <a
                            href={v.googleMapsUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-0.5 text-cyan-700 hover:underline font-bold ml-auto"
                          >
                            เปิด Google Maps
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>

                      {v.siteNote && (
                        <div className="text-[11px] text-amber-800 bg-amber-50/70 rounded px-2.5 py-1 border border-amber-100">
                          <strong>โน้ตหน้างาน:</strong> {v.siteNote}
                        </div>
                      )}

                      <div className="text-slate-600">
                        <strong>สรุปการเข้าพบ:</strong> {v.summary}
                      </div>

                      <div className="flex items-center justify-between gap-2 flex-wrap pt-1 border-t border-slate-100 text-[11px] text-slate-500">
                        <span>
                          น้ำมัน ฿{formatMoney(v.fuelCost)} • ทางด่วน ฿
                          {formatMoney(v.tollCost)} • รับรอง ฿
                          {formatMoney(v.entertainmentCost)} • จอดรถ ฿
                          {formatMoney(v.parkingOtherCost)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setVisitCompany(v.companyName);
                              setVisitContact(v.contactPerson);
                              setVisitLocation(v.locationName);
                              setVisitMapsUrl(v.googleMapsUrl || "");
                              setVisitSiteNote(v.siteNote || "");
                              setVisitDistanceKm(String(v.distanceKm));
                              setVisitFuelCost(String(v.fuelCost));
                              setVisitTollCost(String(v.tollCost));
                              showToast("ดึงข้อมูลสถานที่และงบเดิมมาเตรียมไปรอบหน้าแล้ว ✓");
                            }}
                            className="px-2 py-0.5 rounded bg-cyan-50 text-cyan-800 border border-cyan-200 font-bold"
                          >
                            ใช้ข้อมูลนี้ไปรอบหน้า
                          </button>
                          {(canApprove || activeRole === "accounting") &&
                            v.expenseStatus === "รอตรวจบัญชี" && (
                              <button
                                type="button"
                                onClick={() => approveVisitExpense(v.id)}
                                className="px-2 py-0.5 rounded bg-emerald-600 text-white font-bold"
                              >
                                อนุมัติเบิก
                              </button>
                            )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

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
