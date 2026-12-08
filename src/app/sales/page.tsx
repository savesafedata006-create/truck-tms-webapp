"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Briefcase,
  Plus,
  Save,
  Trash2,
  Edit3,
  X,
  Printer,
  ArrowRightCircle,
  TrendingUp,
  CheckCircle2,
  Phone,
  MapPin,
  BellRing,
  Calculator,
  Search,
  Filter,
  History,
  Calendar,
  FileText,
  LayoutDashboard,
  Truck,
  Clock,
  Users,
  ArrowLeftRight,
  AlertTriangle,
} from "lucide-react";
import { useTMS } from "@/components/TMSProvider";
import {
  CorporateDocHeader,
  CorporateSignatureBlock,
} from "@/components/CorporateA4Document";
import {
  JOB_TYPES,
  SALES_STAGES,
  type JobType,
  type OceanFreightItem,
  type SalesLead,
  type SalesLineItem,
  type SalesStage,
} from "@/types/tms";
import {
  formatMoney,
  formatThaiDate,
  numberToThaiBahtText,
  todayISO,
} from "@/lib/calculations";

const RATE_CARD_PRESETS = [
  {
    label: "บางพลี → แหลมฉบัง (40'RF)",
    pickupYard: "ลานลาดกระบัง (ICD)",
    loadingPlace: "นิคมอุตสาหกรรมบางพลี สมุทรปราการ",
    returnYard: "ท่าเรือแหลมฉบัง (LCB)",
    containerSpec: "40' Reefer (-18°C)",
    quotedRate: 7500,
    estimatedCost: 5200,
  },
  {
    label: "มหาชัย → แหลมฉบัง (40'RH)",
    pickupYard: "ลานบางนา กม.19",
    loadingPlace: "แปซิฟิค ห้องเย็น (มหาชัย สมุทรสาคร)",
    returnYard: "ท่าเรือแหลมฉบัง (LCB)",
    containerSpec: "40' RH (-18°C)",
    quotedRate: 8500,
    estimatedCost: 6100,
  },
  {
    label: "เวลโกรว์ → แหลมฉบัง (40'HC)",
    pickupYard: "ลานลาดกระบัง (ICD)",
    loadingPlace: "นิคมอุตสาหกรรมเวลโกรว์ ฉะเชิงเทรา",
    returnYard: "ท่าเรือแหลมฉบัง (LCB)",
    containerSpec: "40' HC",
    quotedRate: 7200,
    estimatedCost: 5000,
  },
  {
    label: "จันทบุรี → แหลมฉบัง (ทุเรียน)",
    pickupYard: "ลานแหลมฉบัง",
    loadingPlace: "ล้งทุเรียน จันทบุรี",
    returnYard: "ท่าเรือแหลมฉบัง (LCB)",
    containerSpec: "40' Reefer (13°C)",
    quotedRate: 20000,
    estimatedCost: 13500,
  },
];

const EMPTY_FORM = {
  companyName: "",
  customerCode: "",
  customerTaxId: "",
  contactPerson: "",
  phone: "",
  jobType: "Export" as JobType,
  pickupYard: "",
  loadingPlace: "",
  returnYard: "",
  containerSpec: "40' HC",
  monthlyVolume: 10,
  quotedRate: 7000,
  oceanFreightItems: [] as OceanFreightItem[],
  lineItems: [] as SalesLineItem[],
  validUntil: "",
  estimatedCost: 5000,
  nextFollowUpDate: "",
  lostReason: "",
  creditTermDays: 30,
  stage: "ลูกค้าใหม่" as SalesStage,
  ownerName: "",
  note: "",
  internalNote: "",
};

export default function SalesPipelinePage() {
  return (
    <Suspense
      fallback={
        <div className="py-16 text-center text-slate-500 text-sm">
          กำลังโหลดหน้าฝ่ายขาย...
        </div>
      }
    >
      <SalesPipelineInner />
    </Suspense>
  );
}

function SalesPipelineInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    state,
    ready,
    activeRole,
    saveSalesLead,
    deleteSalesLead,
    convertLeadToBooking,
    addSalesActivity,
    addSalesExpense,
    approveSalesExpense,
    pushAlert,
    showToast,
  } = useTMS();

  const [now, setNow] = useState("");
  const [stageFilter, setStageFilter] = useState<"ALL" | SalesStage>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [ownerFilter, setOwnerFilter] = useState("ALL");
  const [jobTypeFilter, setJobTypeFilter] = useState<"ALL" | JobType>("ALL");
  const [onlyDueToday, setOnlyDueToday] = useState(false);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [periodPreset, setPeriodPreset] = useState<
    "ALL" | "THIS_MONTH" | "LAST_MONTH" | "LAST_3M" | "THIS_YEAR"
  >("ALL");
  const [sortBy, setSortBy] = useState<"NEWEST" | "OLDEST" | "VALUE_DESC">(
    "NEWEST"
  );
  const [showAdvFilters, setShowAdvFilters] = useState(false);
  const [historyCompany, setHistoryCompany] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<
    "DASHBOARD" | "PIPELINE" | "DOCUMENTS" | "TEAM"
  >("PIPELINE");
  const [teamOwnerFilter, setTeamOwnerFilter] = useState("ALL");
  const [teamSearch, setTeamSearch] = useState("");
  const [handoverTarget, setHandoverTarget] = useState<{
    companyName: string;
    currentOwner: string;
    leadIds: string[];
  } | null>(null);
  const [handoverNewOwner, setHandoverNewOwner] = useState("");
  const [handoverMode, setHandoverMode] = useState<
    "โอนถาวร (เปลี่ยนผู้ดูแลหลัก)" | "ฝากดูแลชั่วคราว (ช่วงลางาน)"
  >("โอนถาวร (เปลี่ยนผู้ดูแลหลัก)");
  const [handoverCommRule, setHandoverCommRule] = useState<
    | "ยกให้ผู้รับช่วงต่อ 100%"
    | "แบ่งค่าคอมฯ 50:50"
    | "ดีลเดิมเป็นของคนเดิม (คนใหม่ดูแลงานใหม่)"
  >("ยกให้ผู้รับช่วงต่อ 100%");
  const [handoverNote, setHandoverNote] = useState("");
  const [dashJobSearch, setDashJobSearch] = useState("");
  const [dashBillingFilter, setDashBillingFilter] = useState("ALL");
  const [dashStageFilter, setDashStageFilter] = useState("ALL");
  const [docSearch, setDocSearch] = useState("");
  const [docTypeFilter, setDocTypeFilter] = useState<
    "ALL" | "QT_IV" | "INVOICE_BN" | "JOB_DOC"
  >("ALL");
  const [docDateFrom, setDocDateFrom] = useState("");
  const [docDateTo, setDocDateTo] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<SalesLead | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [quotePreview, setQuotePreview] = useState<SalesLead | null>(null);
  const [previewDocMode, setPreviewDocMode] = useState<"QT" | "IV">("QT");
  const [commissionPct, setCommissionPct] = useState(2);
  const [showExpensesPanel, setShowExpensesPanel] = useState(false);
  const [expForm, setExpForm] = useState({
    category: "ค่าน้ำมันพบลูกค้า" as
      | "ค่าน้ำมันพบลูกค้า"
      | "ค่าทางด่วน"
      | "ค่ารับรองลูกค้า"
      | "ค่าจอดรถ/อื่นๆ",
    amount: "",
    customerName: "",
    note: "",
    receiptDataUrl: "",
  });
  const [openActLeadId, setOpenActLeadId] = useState<string | null>(null);
  const [actChannel, setActChannel] = useState<"โทร" | "LINE" | "เข้าพบ" | "อีเมล">("โทร");
  const [actNote, setActNote] = useState("");
  const [notifiedDue, setNotifiedDue] = useState(false);

  const tabParam = searchParams.get("tab");

  useEffect(() => {
    setNow(todayISO());
  }, []);

  useEffect(() => {
    if (tabParam === "documents") setActiveTab("DOCUMENTS");
    else if (tabParam === "dashboard") setActiveTab("DASHBOARD");
    else if (tabParam === "team") setActiveTab("TEAM");
    else setActiveTab("PIPELINE");
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("tms-sales-tab-change", { detail: tabParam || "pipeline" })
      );
    }
  }, [tabParam]);

  const selectTab = useCallback(
    (next: "DASHBOARD" | "PIPELINE" | "DOCUMENTS" | "TEAM") => {
      setActiveTab(next);
      const params = new URLSearchParams(searchParams.toString());
      if (next === "PIPELINE") params.delete("tab");
      else params.set("tab", next.toLowerCase());
      const qs = params.toString();
      router.replace(qs ? `/sales?${qs}` : "/sales", { scroll: false });
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("tms-sales-tab-change", {
            detail: next === "PIPELINE" ? "pipeline" : next.toLowerCase(),
          })
        );
      }
    },
    [router, searchParams]
  );

  const leads = useMemo(() => state.salesLeads || [], [state.salesLeads]);

  // Normalize owner name (e.g. "เซลล์ก้อง" -> "[SLS-001] เซลล์ก้อง") to prevent duplicate reps
  const normalizeOwner = useCallback(
    (raw?: string) => {
      const cleaned = (raw || "").trim();
      if (!cleaned) return "ยังไม่ระบุผู้ดูแล";
      const match = (state.users || []).find(
        (u) =>
          u.active &&
          u.role !== "driver" &&
          (cleaned === `[${u.employeeCode}] ${u.name}` ||
            cleaned === u.name ||
            cleaned.includes(u.employeeCode))
      );
      return match ? `[${match.employeeCode}] ${match.name}` : cleaned;
    },
    [state.users]
  );

  const ownerFilterOptions = useMemo(() => {
    const set = new Set<string>();
    for (const u of state.users || []) {
      if (u.active && u.role !== "driver") {
        set.add(`[${u.employeeCode}] ${u.name}`);
      }
    }
    for (const l of leads) {
      if (l.ownerName?.trim()) set.add(normalizeOwner(l.ownerName));
    }
    return Array.from(set);
  }, [leads, state.users, normalizeOwner]);

  const hasActiveFilters =
    stageFilter !== "ALL" ||
    searchQuery.trim() !== "" ||
    ownerFilter !== "ALL" ||
    jobTypeFilter !== "ALL" ||
    onlyDueToday ||
    dateFrom !== "" ||
    dateTo !== "" ||
    periodPreset !== "ALL" ||
    sortBy !== "NEWEST";

  const clearAllFilters = () => {
    setStageFilter("ALL");
    setSearchQuery("");
    setOwnerFilter("ALL");
    setJobTypeFilter("ALL");
    setOnlyDueToday(false);
    setDateFrom("");
    setDateTo("");
    setPeriodPreset("ALL");
    setSortBy("NEWEST");
  };

  const applyPeriodPreset = (
    preset: "ALL" | "THIS_MONTH" | "LAST_MONTH" | "LAST_3M" | "THIS_YEAR"
  ) => {
    setPeriodPreset(preset);
    if (preset === "ALL") {
      setDateFrom("");
      setDateTo("");
      return;
    }
    const base = now ? new Date(now) : new Date();
    const y = base.getFullYear();
    const m = base.getMonth();
    const fmt = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

    if (preset === "THIS_MONTH") {
      setDateFrom(fmt(new Date(y, m, 1)));
      setDateTo(fmt(new Date(y, m + 1, 0)));
    } else if (preset === "LAST_MONTH") {
      setDateFrom(fmt(new Date(y, m - 1, 1)));
      setDateTo(fmt(new Date(y, m, 0)));
    } else if (preset === "LAST_3M") {
      setDateFrom(fmt(new Date(y, m - 2, 1)));
      setDateTo(fmt(new Date(y, m + 1, 0)));
    } else if (preset === "THIS_YEAR") {
      setDateFrom(`${y}-01-01`);
      setDateTo(`${y}-12-31`);
    }
  };

  const allCompanyNames = useMemo(() => {
    const set = new Set<string>();
    for (const l of leads) {
      if (l.companyName?.trim()) set.add(l.companyName.trim());
    }
    for (const c of state.masters.customers || []) {
      if (c.name?.trim()) set.add(c.name.trim());
    }
    for (const j of state.jobs || []) {
      if (j.customer?.trim()) set.add(j.customer.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "th"));
  }, [leads, state.masters.customers, state.jobs]);

  const companyHistoryData = useMemo(() => {
    if (!historyCompany) return null;
    const key = historyCompany.trim().toLowerCase();
    const master = (state.masters.customers || []).find(
      (c) => c.name.trim().toLowerCase() === key
    );
    const companyLeads = leads
      .filter((l) => l.companyName.trim().toLowerCase() === key)
      .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
    const companyJobs = (state.jobs || [])
      .filter((j) => (j.customer || "").trim().toLowerCase() === key)
      .sort((a, b) =>
        (b.plannedPickup || b.id).localeCompare(a.plannedPickup || a.id)
      );
    const allActivities = companyLeads
      .flatMap((l) =>
        (l.activities || []).map((act) => ({
          ...act,
          quoteNo: l.quoteNo,
          stage: l.stage,
        }))
      )
      .sort((a, b) => (b.timestamp || "").localeCompare(a.timestamp || ""));
    const wonLeads = companyLeads.filter((l) => l.stage === "ปิดดีลได้งาน");
    const winRate =
      companyLeads.length > 0
        ? Math.round((wonLeads.length / companyLeads.length) * 100)
        : 0;
    const totalJobValue = companyJobs
      .filter((j) => !j.cancelled)
      .reduce(
        (sum, j) => sum + Number(j.freightRate || 0) * Number(j.quantity || 1),
        0
      );
    const companyDocs = companyJobs
      .flatMap((j) =>
        (j.documents || []).map((d) => ({
          ...d,
          bookingId: j.id,
          billingNoteNo: j.billingNoteNo,
        }))
      )
      .sort((a, b) =>
        (b.docDate || b.uploadedAt || "").localeCompare(
          a.docDate || a.uploadedAt || ""
        )
      );
    return {
      name: historyCompany,
      master,
      companyLeads,
      companyJobs,
      companyDocs,
      allActivities,
      wonCount: wonLeads.length,
      winRate,
      totalJobValue,
    };
  }, [historyCompany, leads, state.masters.customers, state.jobs]);

  const unifiedDocuments = useMemo(() => {
    type DocRow = {
      id: string;
      kind: "QT_IV" | "INVOICE_BN" | "JOB_DOC";
      kindLabel: string;
      docNo: string;
      subNo?: string;
      companyName: string;
      date: string;
      amount?: number;
      status: string;
      detail: string;
      lead?: SalesLead;
      bookingId?: string;
      fileDataUrl?: string;
      fileName?: string;
    };

    const rows: DocRow[] = [];

    for (const l of leads) {
      rows.push({
        id: `qt-${l.id}`,
        kind: "QT_IV",
        kindLabel: "QT / Proforma IV",
        docNo: l.quoteNo,
        subNo: `IV-${l.quoteNo}`,
        companyName: l.companyName,
        date: (l.createdAt || "").slice(0, 10),
        amount: Number(l.quotedRate || 0) * Number(l.monthlyVolume || 1),
        status: l.stage,
        detail: `${l.jobType} • ${l.pickupYard || "—"} → ${l.returnYard || "—"} (${l.ownerName || "ฝ่ายขาย"})`,
        lead: l,
        bookingId: l.convertedBookingId,
      });
    }

    for (const j of state.jobs || []) {
      const invNo = j.billingNoteNo || `IV-${j.id}`;
      rows.push({
        id: `inv-${j.id}`,
        kind: "INVOICE_BN",
        kindLabel: "Invoice / ใบวางบิลจริง",
        docNo: invNo,
        subNo: [j.id, j.refDocNo].filter(Boolean).join(" • "),
        companyName: j.customer || "—",
        date: (j.plannedPickup || "").slice(0, 10),
        amount: Number(j.freightRate || 0) * Number(j.quantity || 1),
        status: j.cancelled ? "ยกเลิกแล้ว" : j.billingStatus || "ยังไม่วางบิล",
        detail: `${j.jobType || "ขนส่ง"} • ${j.quantity} ตู้ • 50 ทวิ: ${j.wht50TawiStatus || "ยังไม่ได้รับ"}`,
        bookingId: j.id,
      });

      for (const d of j.documents || []) {
        rows.push({
          id: `doc-${j.id}-${d.id}`,
          kind: "JOB_DOC",
          kindLabel: d.category,
          docNo: d.docNo || d.title,
          subNo: `${j.id}${j.billingNoteNo ? ` • ${j.billingNoteNo}` : ""}`,
          companyName: j.customer || "—",
          date: (d.docDate || d.uploadedAt || "").slice(0, 10),
          amount: d.amount,
          status: d.expenseScope || "เอกสารงาน",
          detail: [d.title, d.fileName, d.note].filter(Boolean).join(" • "),
          bookingId: j.id,
          fileDataUrl: d.fileDataUrl,
          fileName: d.fileName,
        });
      }
    }

    const q = docSearch.trim().toLowerCase();
    return rows
      .filter((r) => {
        if (docTypeFilter !== "ALL" && r.kind !== docTypeFilter) return false;
        if (docDateFrom && (!r.date || r.date < docDateFrom)) return false;
        if (docDateTo && (!r.date || r.date > docDateTo)) return false;
        if (q) {
          const hay = [
            r.docNo,
            r.subNo,
            r.companyName,
            r.kindLabel,
            r.status,
            r.detail,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  }, [leads, state.jobs, docSearch, docTypeFilter, docDateFrom, docDateTo]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const result = leads.filter((l) => {
      if (stageFilter !== "ALL" && l.stage !== stageFilter) return false;
      if (ownerFilter !== "ALL" && normalizeOwner(l.ownerName) !== ownerFilter) {
        return false;
      }
      if (jobTypeFilter !== "ALL" && l.jobType !== jobTypeFilter) return false;
      if (dateFrom || dateTo) {
        const createdDay = (l.createdAt || "").slice(0, 10);
        if (dateFrom && (!createdDay || createdDay < dateFrom)) return false;
        if (dateTo && (!createdDay || createdDay > dateTo)) return false;
      }
      if (onlyDueToday) {
        const isActive =
          l.stage !== "ปิดดีลได้งาน" && l.stage !== "ไม่ผ่าน";
        const isDue =
          Boolean(l.nextFollowUpDate) &&
          Boolean(now) &&
          (l.nextFollowUpDate || "") <= now;
        if (!isActive || !isDue) return false;
      }
      if (q) {
        const activityText = (l.activities || [])
          .map((a) => `${a.channel} ${a.note} ${a.by}`)
          .join(" ");
        const haystack = [
          l.companyName,
          l.quoteNo,
          l.customerCode,
          l.customerTaxId,
          l.contactPerson,
          l.phone,
          l.jobType,
          l.pickupYard,
          l.loadingPlace,
          l.returnYard,
          l.containerSpec,
          l.ownerName,
          l.note,
          l.internalNote,
          activityText,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return [...result].sort((a, b) => {
      if (sortBy === "OLDEST") {
        return (a.createdAt || "").localeCompare(b.createdAt || "");
      }
      if (sortBy === "VALUE_DESC") {
        const va = Number(a.quotedRate || 0) * Number(a.monthlyVolume || 1);
        const vb = Number(b.quotedRate || 0) * Number(b.monthlyVolume || 1);
        return vb - va;
      }
      return (b.createdAt || "").localeCompare(a.createdAt || "");
    });
  }, [
    leads,
    stageFilter,
    ownerFilter,
    jobTypeFilter,
    dateFrom,
    dateTo,
    onlyDueToday,
    searchQuery,
    now,
    sortBy,
  ]);

  const dashboardStats = useMemo(() => {
    const stageCounts = SALES_STAGES.map((st) => {
      const list = leads.filter((l) => l.stage === st);
      const val = list.reduce(
        (s, l) => s + Number(l.quotedRate || 0) * Number(l.monthlyVolume || 1),
        0
      );
      return { stage: st, count: list.length, value: val };
    });

    const activeJobs = (state.jobs || []).filter((j) => !j.cancelled);
    const allTrips = activeJobs.flatMap((j) => j.containers || []);
    const tripStages = {
      รอบรรจุ: allTrips.filter((t) => t.stage === "รอบรรจุ").length,
      รับตู้แล้ว: allTrips.filter((t) => t.stage === "รับตู้แล้ว").length,
      ถึงหน้างาน: allTrips.filter((t) => t.stage === "ถึงหน้างาน").length,
      กำลังวิ่ง: allTrips.filter((t) => t.stage === "กำลังวิ่ง").length,
      คืนตู้: allTrips.filter((t) => t.stage === "คืนตู้").length,
    };

    const waitingDocsCount = activeJobs.filter(
      (j) => j.billingStatus === "รอเอกสารครบ"
    ).length;

    const q = dashJobSearch.trim().toLowerCase();
    const visibleJobs = activeJobs
      .filter((j) => {
        if (
          dashBillingFilter !== "ALL" &&
          (j.billingStatus || "ยังไม่วางบิล") !== dashBillingFilter
        ) {
          return false;
        }
        if (
          dashStageFilter !== "ALL" &&
          !(j.containers || []).some((c) => c.stage === dashStageFilter)
        ) {
          return false;
        }
        if (q) {
          const hay = [
            j.id,
            j.customer,
            j.refDocNo,
            j.pickupYard,
            j.returnYard,
            j.billingNoteNo,
            ...(j.containers || []).map(
              (c) => `${c.number} ${c.stage} ${c.driver || ""} ${c.tractor || ""}`
            ),
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) =>
        (b.plannedPickup || b.id).localeCompare(a.plannedPickup || a.id)
      );

    const winRate =
      leads.length > 0
        ? Math.round(
            (leads.filter((l) => l.stage === "ปิดดีลได้งาน").length /
              leads.length) *
              100
          )
        : 0;

    return {
      stageCounts,
      tripStages,
      totalTrips: allTrips.length,
      activeJobsCount: activeJobs.length,
      waitingDocsCount,
      visibleJobs,
      winRate,
    };
  }, [leads, state.jobs, dashJobSearch, dashBillingFilter, dashStageFilter]);

  // Team Portfolio & Customer Ownership (Sales Manager View)
  const teamPortfolio = useMemo(() => {
    const todayMs = now ? new Date(now).getTime() : Date.now();
    const companyMap = new Map<
      string,
      {
        companyName: string;
        customerCode?: string;
        creditTermDays?: number;
        ownerName: string;
        leadIds: string[];
        activeCount: number;
        wonCount: number;
        pipelineValue: number;
        lastTouch: string;
        dormantDays: number;
      }
    >();

    // Seed from master customers first so unassigned companies are also visible
    for (const c of state.masters.customers || []) {
      const key = c.name.trim().toLowerCase();
      if (!key) continue;
      companyMap.set(key, {
        companyName: c.name.trim(),
        customerCode: c.customerCode,
        creditTermDays: c.creditTermDays ?? 30,
        ownerName: "ยังไม่ระบุผู้ดูแล",
        leadIds: [],
        activeCount: 0,
        wonCount: 0,
        pipelineValue: 0,
        lastTouch: "",
        dormantDays: 0,
      });
    }

    for (const l of leads) {
      const key = l.companyName.trim().toLowerCase();
      if (!key) continue;
      const existing = companyMap.get(key) || {
        companyName: l.companyName.trim(),
        customerCode: l.customerCode,
        creditTermDays: l.creditTermDays ?? 30,
        ownerName: "ยังไม่ระบุผู้ดูแล",
        leadIds: [],
        activeCount: 0,
        wonCount: 0,
        pipelineValue: 0,
        lastTouch: "",
        dormantDays: 0,
      };
      existing.leadIds.push(l.id);
      if (l.ownerName?.trim()) existing.ownerName = normalizeOwner(l.ownerName);
      if (!existing.customerCode && l.customerCode) {
        existing.customerCode = l.customerCode;
      }
      if (l.stage === "ปิดดีลได้งาน") {
        existing.wonCount += 1;
      } else if (l.stage !== "ไม่ผ่าน") {
        existing.activeCount += 1;
        existing.pipelineValue +=
          Number(l.quotedRate || 0) * Number(l.monthlyVolume || 1);
      }
      const actDates = (l.activities || []).map((a) => a.timestamp || "");
      const latestForLead = [l.createdAt || "", ...actDates]
        .filter(Boolean)
        .sort()
        .pop();
      if (latestForLead && latestForLead > existing.lastTouch) {
        existing.lastTouch = latestForLead;
      }
      companyMap.set(key, existing);
    }

    const companies = Array.from(companyMap.values()).map((c) => {
      let dormantDays = 0;
      if (c.lastTouch) {
        const t = new Date(c.lastTouch.slice(0, 10)).getTime();
        if (!Number.isNaN(t)) {
          dormantDays = Math.max(
            0,
            Math.floor((todayMs - t) / (1000 * 60 * 60 * 24))
          );
        }
      }
      return { ...c, dormantDays };
    });

    // Per-rep workload summary
    const repNames = new Set<string>();
    for (const o of ownerFilterOptions) repNames.add(o);
    for (const c of companies) repNames.add(c.ownerName);

    const reps = Array.from(repNames).map((rep) => {
      const mine = companies.filter((c) => c.ownerName === rep);
      const repLeads = leads.filter(
        (l) => normalizeOwner(l.ownerName) === rep
      );
      const won = repLeads.filter((l) => l.stage === "ปิดดีลได้งาน").length;
      const active = repLeads.filter(
        (l) => l.stage !== "ปิดดีลได้งาน" && l.stage !== "ไม่ผ่าน"
      ).length;
      const value = mine.reduce((s, c) => s + c.pipelineValue, 0);
      const winRate =
        repLeads.length > 0 ? Math.round((won / repLeads.length) * 100) : 0;
      return {
        rep,
        companyCount: mine.length,
        activeCount: active,
        wonCount: won,
        winRate,
        value,
      };
    });

    const q = teamSearch.trim().toLowerCase();
    const filteredCompanies = companies
      .filter((c) => {
        if (teamOwnerFilter !== "ALL" && c.ownerName !== teamOwnerFilter) {
          return false;
        }
        if (q) {
          const hay = `${c.companyName} ${c.customerCode || ""} ${c.ownerName}`
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.pipelineValue - a.pipelineValue || b.dormantDays - a.dormantDays);

    return { reps, filteredCompanies, totalCompanies: companies.length };
  }, [leads, state.masters.customers, ownerFilterOptions, now, teamOwnerFilter, teamSearch]);

  // Account Conflict Lock: warn if quoting a company already owned by another Sales rep
  const conflictOwner = useMemo(() => {
    const key = form.companyName.trim().toLowerCase();
    if (!key) return null;
    const existing = leads.find(
      (l) =>
        l.id !== editing?.id &&
        l.companyName.trim().toLowerCase() === key &&
        l.ownerName?.trim() &&
        l.ownerName.trim() !== form.ownerName.trim()
    );
    return existing?.ownerName?.trim() || null;
  }, [form.companyName, form.ownerName, leads, editing?.id]);

  const handleConfirmHandover = (e: React.FormEvent) => {
    e.preventDefault();
    if (!handoverTarget || !handoverNewOwner || !handoverNote.trim()) return;
    const targetLeads = leads.filter((l) =>
      handoverTarget.leadIds.includes(l.id)
    );
    for (const l of targetLeads) {
      const { id: _id, quoteNo: _q, createdAt: _c, ...rest } = l;
      void _id;
      void _q;
      void _c;
      saveSalesLead({ ...rest, ownerName: handoverNewOwner }, l.id);
    }
    if (targetLeads.length > 0) {
      addSalesActivity(targetLeads[0].id, {
        channel: "เข้าพบ",
        by: "หัวหน้าฝ่ายขาย / Admin",
        note: `[โอนงานทีม] ${handoverTarget.currentOwner} → ${handoverNewOwner} (${handoverMode} | ${handoverCommRule}) — ${handoverNote.trim()}`,
      });
    }
    pushAlert({
      level: "urgent",
      title: `🤝 ส่งต่อลูกค้าให้ดูแล: ${handoverTarget.companyName}`,
      message: `โอนจาก ${handoverTarget.currentOwner} → ${handoverNewOwner} (${handoverMode}) — ${handoverNote.trim()}`,
      href: "/sales",
      targetRoles: ["admin", "sales"],
    });
    showToast(
      `โอนลูกค้า "${handoverTarget.companyName}" ให้ ${handoverNewOwner} เรียบร้อยแล้ว ✓`
    );
    setHandoverTarget(null);
    setHandoverNote("");
  };

  const stats = useMemo(() => {
    const active = leads.filter(
      (l) => l.stage !== "ปิดดีลได้งาน" && l.stage !== "ไม่ผ่าน"
    );
    const won = leads.filter((l) => l.stage === "ปิดดีลได้งาน");
    const monthlyPotential = active.reduce(
      (sum, l) => sum + Number(l.quotedRate || 0) * Number(l.monthlyVolume || 1),
      0
    );
    const wonRevenue = won.reduce(
      (sum, l) => sum + Number(l.quotedRate || 0) * Number(l.monthlyVolume || 1),
      0
    );
    const paidCommissionBase = won.reduce((sum, l) => {
      if (!l.convertedBookingId) return sum;
      const bk = state.jobs.find((j) => j.id === l.convertedBookingId);
      if (bk?.billingStatus === "รับเงินแล้ว") {
        return sum + Number(l.quotedRate || 0) * Number(l.monthlyVolume || 1);
      }
      return sum;
    }, 0);
    const dueToday = active.filter(
      (l) => Boolean(l.nextFollowUpDate) && Boolean(now) && (l.nextFollowUpDate || "") <= now
    ).length;
    return {
      total: leads.length,
      activeCount: active.length,
      wonCount: won.length,
      wonRevenue,
      paidCommissionBase,
      monthlyPotential,
      dueToday,
    };
  }, [leads, now, state.jobs]);

  // Role-Aware Sales Follow-Up Popup Alert
  useEffect(() => {
    if (!ready || !now || notifiedDue) return;
    if (stats.dueToday > 0 && (activeRole === "sales" || activeRole === "admin")) {
      setNotifiedDue(true);
      pushAlert({
        level: "urgent",
        title: `⏰ แจ้งเตือนฝ่ายขาย: ถึงนัดติดตามลูกค้าวันนี้ ${stats.dueToday} ราย`,
        message: "กรุณาโทร/ทัก LINE ติดตามลูกค้าในหน้าฝ่ายขายเพื่อปิดดีล",
        href: "/sales",
        targetRoles: ["admin", "sales"],
      });
    }
  }, [ready, now, notifiedDue, stats.dueToday, activeRole, pushAlert]);

  const salesStaffOptions = useMemo(() => {
    const activeUsers = (state.users || []).filter(
      (u) => u.active && u.role !== "driver"
    );
    return [...activeUsers].sort((a, b) => {
      const aPri = a.role === "sales" ? 0 : a.role === "admin" ? 1 : 2;
      const bPri = b.role === "sales" ? 0 : b.role === "admin" ? 1 : 2;
      return aPri - bPri || a.employeeCode.localeCompare(b.employeeCode);
    });
  }, [state.users]);

  const defaultOwnerLabel = useMemo(() => {
    const first = salesStaffOptions[0];
    return first ? `[${first.employeeCode}] ${first.name}` : "";
  }, [salesStaffOptions]);

  const openNew = () => {
    selectTab("PIPELINE");
    setEditing(null);
    setForm({ ...EMPTY_FORM, ownerName: defaultOwnerLabel });
    setShowForm(true);
  };

  const openEdit = (l: SalesLead) => {
    setEditing(l);
    setForm({
      companyName: l.companyName,
      customerCode: l.customerCode || "",
      customerTaxId: l.customerTaxId || "",
      contactPerson: l.contactPerson || "",
      phone: l.phone || "",
      jobType: l.jobType,
      pickupYard: l.pickupYard || "",
      loadingPlace: l.loadingPlace || "",
      returnYard: l.returnYard || "",
      containerSpec: l.containerSpec || "",
      monthlyVolume: l.monthlyVolume ?? 10,
      quotedRate: l.quotedRate ?? 0,
      oceanFreightItems: l.oceanFreightItems ? [...l.oceanFreightItems] : [],
      lineItems: l.lineItems ? [...l.lineItems] : [],
      validUntil: l.validUntil || "",
      estimatedCost: l.estimatedCost ?? 0,
      nextFollowUpDate: l.nextFollowUpDate || "",
      lostReason: l.lostReason || "",
      creditTermDays: l.creditTermDays ?? 30,
      stage: l.stage,
      ownerName: l.ownerName || "",
      note: l.note || "",
      internalNote: l.internalNote || "",
    });
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.companyName.trim()) return;
    saveSalesLead(
      {
        ...form,
        companyName: form.companyName.trim(),
        monthlyVolume: Number(form.monthlyVolume) || 1,
        quotedRate: Number(form.quotedRate) || 0,
        estimatedCost: Number(form.estimatedCost) || 0,
        nextFollowUpDate: form.nextFollowUpDate || undefined,
        lostReason: form.lostReason.trim() || undefined,
        creditTermDays: Number(form.creditTermDays) || 30,
      },
      editing?.id
    );
    setShowForm(false);
    setEditing(null);
  };

  if (!ready) {
    return (
      <div className="py-16 text-center text-slate-500 text-sm">
        กำลังโหลดข้อมูลฝ่ายขาย...
      </div>
    );
  }

  const inputCls =
    "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#195c72] focus:outline-none focus:ring-2 focus:ring-cyan-500/20";
  const labelCls = "block text-xs font-semibold text-slate-700 mb-1";

  return (
    <div className="space-y-5">
      <div className={quotePreview ? "no-print space-y-5" : "space-y-5"}>
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              ฝ่ายขาย & ใบเสนอราคา (Sales Pipeline)
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              รับโจทย์ลูกค้า ออกใบเสนอราคา A4 และกดส่งต่อเปิดบุ๊กกิ้งให้ฝ่ายจัดรถทำงานต่อได้ใน 1 คลิก
            </p>
          </div>
          <button
            type="button"
            onClick={openNew}
            className="shrink-0 whitespace-nowrap inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#195c72] hover:bg-[#134758] text-white text-sm font-semibold shadow-sm"
          >
            <Plus className="h-4 w-4 shrink-0" />
            เพิ่มลูกค้าเป้าหมาย / ใบเสนอราคา
          </button>
        </div>

        {/* Mode Switcher: Clean Underline Tabs (Uncluttered Navigation) */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar border-b border-slate-200">
          <button
            type="button"
            onClick={() => selectTab("DASHBOARD")}
            className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold border-b-2 -mb-px transition-colors whitespace-nowrap ${
              activeTab === "DASHBOARD"
                ? "border-[#0f5e78] text-[#0f5e78]"
                : "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300"
            }`}
          >
            <LayoutDashboard className="h-4 w-4" />
            แดชบอร์ดภาพรวม & สถานะงาน
          </button>
          <button
            type="button"
            onClick={() => selectTab("PIPELINE")}
            className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold border-b-2 -mb-px transition-colors whitespace-nowrap ${
              activeTab === "PIPELINE"
                ? "border-[#0f5e78] text-[#0f5e78]"
                : "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300"
            }`}
          >
            <Briefcase className="h-4 w-4" />
            งานขาย & ใบเสนอราคา ({leads.length})
          </button>
          <button
            type="button"
            onClick={() => selectTab("DOCUMENTS")}
            className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold border-b-2 -mb-px transition-colors whitespace-nowrap ${
              activeTab === "DOCUMENTS"
                ? "border-[#0f5e78] text-[#0f5e78]"
                : "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300"
            }`}
          >
            <FileText className="h-4 w-4" />
            ค้นหาอินวอย & ประวัติเอกสาร ({unifiedDocuments.length})
          </button>
          {activeRole === "admin" && (
          <button
            type="button"
            onClick={() => selectTab("TEAM")}
            className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold border-b-2 -mb-px transition-colors whitespace-nowrap ${
              activeTab === "TEAM"
                ? "border-[#0f5e78] text-[#0f5e78]"
                : "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300"
            }`}
          >
            <Users className="h-4 w-4" />
            หัวหน้าเซลล์ & โอนงานทีม ({teamPortfolio.totalCompanies})
          </button>
          )}
        </div>

        {/* Sales Manager: Team Customer Ownership & Handover Tab (Admin Only) */}
        {activeTab === "TEAM" && activeRole === "admin" && (
          <div className="space-y-4">
            {/* Per-Rep Workload Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {teamPortfolio.reps.map((r) => {
                const selected = teamOwnerFilter === r.rep;
                return (
                  <button
                    key={r.rep}
                    type="button"
                    onClick={() =>
                      setTeamOwnerFilter(selected ? "ALL" : r.rep)
                    }
                    className={`text-left rounded-2xl border p-4 shadow-sm transition-all ${
                      selected
                        ? "bg-cyan-50 border-[#195c72] ring-2 ring-[#195c72]/20"
                        : r.rep === "ยังไม่ระบุผู้ดูแล"
                        ? "bg-amber-50/60 border-amber-200 hover:bg-amber-50"
                        : "bg-white border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <div className="text-xs font-bold text-slate-900 truncate">
                      {r.rep}
                    </div>
                    <div className="text-xl font-extrabold text-[#195c72] mt-1">
                      {r.companyCount}{" "}
                      <span className="text-xs font-semibold text-slate-500">
                        บริษัท
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 mt-0.5">
                      กำลังตาม {r.activeCount} • ปิดดีล {r.wonCount} (Win {r.winRate}%)
                    </div>
                    <div className="text-[11px] font-bold text-emerald-700 mt-0.5">
                      Pipeline ฿{formatMoney(r.value)}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Customer Ownership Table */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <Users className="h-4 w-4 text-[#195c72]" />
                    ตารางคุมลูกค้ารายทีม — ใครดูแลบริษัทไหน & ส่งต่องาน ({teamPortfolio.filteredCompanies.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    คลิกการ์ดเซลล์ด้านบนเพื่อกรองดูพอร์ตของแต่ละคน หรือกดปุ่ม &quot;โอน / ส่งต่องาน&quot; เพื่อย้ายลูกค้าให้คนในทีมพร้อมเก็บประวัติอัตโนมัติ
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="relative">
                    <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={teamSearch}
                      onChange={(e) => setTeamSearch(e.target.value)}
                      placeholder="ค้นหาชื่อบริษัท หรือเซลล์..."
                      className="rounded-lg border border-slate-300 pl-8 pr-3 py-1.5 text-xs"
                    />
                  </div>
                  {teamOwnerFilter !== "ALL" && (
                    <button
                      type="button"
                      onClick={() => setTeamOwnerFilter("ALL")}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold"
                    >
                      แสดงทุกเซลล์
                    </button>
                  )}
                </div>
              </div>

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {teamPortfolio.filteredCompanies.map((c) => (
                  <div
                    key={c.companyName}
                    className="p-3.5 flex items-center justify-between gap-3 flex-wrap hover:bg-slate-50 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        {c.customerCode && (
                          <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                            {c.customerCode}
                          </span>
                        )}
                        <span className="font-bold text-slate-900 text-sm">
                          {c.companyName}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                            c.ownerName === "ยังไม่ระบุผู้ดูแล"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-cyan-100 text-cyan-800"
                          }`}
                        >
                          ผู้ดูแล: {c.ownerName}
                        </span>
                        {c.dormantDays >= 14 && (
                          <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-700 font-bold text-[10px]">
                            เงียบเกิน {c.dormantDays} วัน
                          </span>
                        )}
                      </div>
                      <div className="text-slate-500">
                        ดีลกำลังตาม {c.activeCount} • ปิดดีลแล้ว {c.wonCount} • มูลค่า Pipeline ฿
                        {formatMoney(c.pipelineValue)} • เครดิต {c.creditTermDays ?? 30} วัน
                        {c.lastTouch
                          ? ` • อัปเดตล่าสุด ${formatThaiDate(c.lastTouch)}`
                          : ""}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setHistoryCompany(c.companyName)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
                      >
                        ประวัติบริษัท
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setHandoverTarget({
                            companyName: c.companyName,
                            currentOwner: c.ownerName,
                            leadIds: c.leadIds,
                          });
                          setHandoverNewOwner(
                            ownerFilterOptions.find((o) => o !== c.ownerName) ||
                              ownerFilterOptions[0] ||
                              ""
                          );
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#195c72] hover:bg-[#134758] text-white font-bold"
                      >
                        <ArrowLeftRight className="h-3.5 w-3.5" />
                        โอน / ส่งต่องาน
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Sales Overview & Live Job Status Dashboard (Customer-Facing Safe View) */}
        {activeTab === "DASHBOARD" && (
          <div className="space-y-4">
            {/* Top Summary Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                <div className="text-xs font-semibold text-slate-500">
                  อัตราปิดดีล (Win Rate)
                </div>
                <div className="text-2xl font-extrabold text-emerald-700 mt-1">
                  {dashboardStats.winRate}%
                </div>
                <div className="text-[11px] text-slate-400">
                  ปิดดีลได้ {stats.wonCount} / {stats.total} ดีล
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                <div className="text-xs font-semibold text-slate-500">
                  ใบงานลูกค้าที่กำลังวิ่งอยู่
                </div>
                <div className="text-2xl font-extrabold text-[#195c72] mt-1">
                  {dashboardStats.activeJobsCount} ใบงาน
                </div>
                <div className="text-[11px] text-slate-400">
                  รวมทั้งหมด {dashboardStats.totalTrips} ตู้คอนเทนเนอร์
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-amber-200 bg-amber-50/40 p-4 shadow-sm">
                <div className="text-xs font-semibold text-amber-800">
                  งานรอเอกสารครบ (ช่วยตามลูกค้า)
                </div>
                <div className="text-2xl font-extrabold text-amber-700 mt-1">
                  {dashboardStats.waitingDocsCount} ใบงาน
                </div>
                <div className="text-[11px] text-amber-700/80">
                  ช่วยตาม POD / EIR เพื่อวางบิลไวขึ้น
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-rose-200 bg-rose-50/40 p-4 shadow-sm">
                <div className="text-xs font-semibold text-rose-800">
                  นัดติดตามลูกค้าวันนี้
                </div>
                <div className="text-2xl font-extrabold text-rose-700 mt-1">
                  {stats.dueToday} ราย
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setOnlyDueToday(true);
                    selectTab("PIPELINE");
                  }}
                  className="text-[11px] font-bold text-rose-700 hover:underline mt-0.5"
                >
                  กดดูรายชื่อที่ต้องตามวันนี้ →
                </button>
              </div>
            </div>

            {/* 2-Column Visual Breakdown: Sales Funnel + Live Container Status */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Sales Pipeline Stage Breakdown */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <TrendingUp className="h-4 w-4 text-[#195c72]" />
                  สถานะงานขายแยกตามขั้นตอน (Sales Funnel)
                </h2>
                <div className="space-y-2.5">
                  {dashboardStats.stageCounts.map((s) => {
                    const pct =
                      leads.length > 0
                        ? Math.round((s.count / leads.length) * 100)
                        : 0;
                    return (
                      <div key={s.stage} className="space-y-1 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-700">
                            {s.stage}
                          </span>
                          <span className="text-slate-600">
                            <strong>{s.count} ดีล</strong> • ฿
                            {formatMoney(s.value)} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              s.stage === "ปิดดีลได้งาน"
                                ? "bg-emerald-500"
                                : s.stage === "ไม่ผ่าน"
                                ? "bg-rose-400"
                                : "bg-[#195c72]"
                            }`}
                            style={{ width: `${Math.max(pct, s.count > 0 ? 6 : 0)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Live Container Operation Status (for answering customer calls) */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Truck className="h-4 w-4 text-[#195c72]" />
                  สถานะตู้คอนเทนเนอร์หน้างานแบบเรียลไทม์ (ไว้ตอบลูกค้า)
                </h2>
                <div className="grid grid-cols-5 gap-2 text-center">
                  {(
                    [
                      ["รอบรรจุ", dashboardStats.tripStages["รอบรรจุ"], "bg-slate-100 text-slate-800 border-slate-200"],
                      ["รับตู้แล้ว", dashboardStats.tripStages["รับตู้แล้ว"], "bg-cyan-50 text-cyan-800 border-cyan-200"],
                      ["ถึงหน้างาน", dashboardStats.tripStages["ถึงหน้างาน"], "bg-amber-50 text-amber-800 border-amber-200"],
                      ["กำลังวิ่ง", dashboardStats.tripStages["กำลังวิ่ง"], "bg-blue-50 text-blue-800 border-blue-200"],
                      ["คืนตู้", dashboardStats.tripStages["คืนตู้"], "bg-emerald-50 text-emerald-800 border-emerald-200"],
                    ] as const
                  ).map(([label, cnt, cls]) => {
                    const isPicked = dashStageFilter === label;
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() =>
                          setDashStageFilter(isPicked ? "ALL" : label)
                        }
                        className={`rounded-xl border p-2.5 transition-all ${cls} ${
                          isPicked ? "ring-2 ring-[#195c72] scale-[1.02]" : "hover:opacity-90"
                        }`}
                      >
                        <div className="text-lg font-extrabold">{cnt}</div>
                        <div className="text-[10px] font-bold mt-0.5">{label}</div>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-500">
                  * คลิกที่กล่องสถานะด้านบนเพื่อกรองดูเฉพาะจ๊อบที่อยู่ขั้นตอนนั้น (ซ่อนต้นทุนคนขับและกำไรภายในตามสิทธิ์ความปลอดภัย)
                </p>
              </div>
            </div>

            {/* Live Customer Bookings Status Table */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-[#195c72]" />
                  ติดตามสถานะงานวิ่งจริงของลูกค้า — จ๊อบไหนถึงขั้นไหนแล้ว ({dashboardStats.visibleJobs.length} ใบงาน)
                </h2>
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="relative">
                    <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={dashJobSearch}
                      onChange={(e) => setDashJobSearch(e.target.value)}
                      placeholder="ค้นหาบริษัท, เลข BK, เบอร์ตู้, คนขับ..."
                      className="rounded-lg border border-slate-300 pl-8 pr-3 py-1.5 text-xs"
                    />
                  </div>
                  <select
                    aria-label="กรองตามขั้นสถานะงาน"
                    value={dashStageFilter}
                    onChange={(e) => setDashStageFilter(e.target.value)}
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  >
                    <option value="ALL">สถานะจ๊อบ: ทุกขั้น</option>
                    <option value="รอบรรจุ">1. รอบรรจุ</option>
                    <option value="รับตู้แล้ว">2. รับตู้แล้ว</option>
                    <option value="ถึงหน้างาน">3. ถึงหน้างาน</option>
                    <option value="กำลังวิ่ง">4. กำลังวิ่ง</option>
                    <option value="คืนตู้">5. คืนตู้แล้ว</option>
                  </select>
                  <select
                    aria-label="กรองตามสถานะวางบิล"
                    value={dashBillingFilter}
                    onChange={(e) => setDashBillingFilter(e.target.value)}
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  >
                    <option value="ALL">สถานะบิล: ทั้งหมด</option>
                    <option value="ยังไม่วางบิล">ยังไม่วางบิล</option>
                    <option value="รอเอกสารครบ">รอเอกสารครบ</option>
                    <option value="วางบิลแล้ว">วางบิลแล้ว</option>
                    <option value="รับเงินแล้ว">รับเงินแล้ว</option>
                  </select>
                </div>
              </div>

              {dashboardStats.visibleJobs.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  ไม่พบใบงานที่ตรงกับเงื่อนไข
                </div>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {dashboardStats.visibleJobs.map((jb) => {
                    const STEPS = [
                      "รอบรรจุ",
                      "รับตู้แล้ว",
                      "ถึงหน้างาน",
                      "กำลังวิ่ง",
                      "คืนตู้",
                    ] as const;
                    const trips = jb.containers || [];
                    const maxStepIdx =
                      trips.length > 0
                        ? Math.max(
                            ...trips.map((t) =>
                              Math.max(0, STEPS.indexOf(t.stage))
                            )
                          )
                        : 0;
                    const avgPct =
                      trips.length > 0
                        ? Math.round(
                            (trips.reduce(
                              (s, t) => s + (Math.max(0, STEPS.indexOf(t.stage)) + 1) * 20,
                              0
                            ) /
                              trips.length)
                          )
                        : 20;
                    const currentStageLabel = STEPS[maxStepIdx] || "รอบรรจุ";

                    return (
                      <div
                        key={jb.id}
                        className="p-4 space-y-2.5 hover:bg-slate-50/70 text-xs"
                      >
                        <div className="flex items-start justify-between gap-3 flex-wrap">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono font-bold text-[#195c72]">
                                {jb.id}
                              </span>
                              <span className="font-bold text-slate-900 text-sm">
                                {jb.customer}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                                {jb.jobType || "ขนส่ง"} • {jb.quantity} ตู้
                              </span>
                              <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-bold text-[10px]">
                                ล่าสุด: {currentStageLabel} ({avgPct}%)
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                                  jb.billingStatus === "รับเงินแล้ว"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : jb.billingStatus === "วางบิลแล้ว"
                                    ? "bg-cyan-100 text-cyan-800"
                                    : jb.billingStatus === "รอเอกสารครบ"
                                    ? "bg-amber-100 text-amber-800"
                                    : "bg-slate-100 text-slate-600"
                                }`}
                              >
                                บิล: {jb.billingStatus || "ยังไม่วางบิล"}
                              </span>
                            </div>
                            <div className="text-slate-600">
                              {jb.pickupYard || "—"} → {jb.returnYard || "—"}
                              {jb.plannedPickup
                                ? ` • วันวิ่ง ${formatThaiDate(jb.plannedPickup)}`
                                : ""}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <Link
                              href={`/bookings/${encodeURIComponent(jb.id)}`}
                              className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 font-semibold"
                            >
                              ดูใบงาน
                            </Link>
                            <button
                              type="button"
                              onClick={() => setHistoryCompany(jb.customer)}
                              className="px-2.5 py-1 rounded-lg bg-cyan-50 text-cyan-800 border border-cyan-200 font-semibold"
                            >
                              ประวัติบริษัท
                            </button>
                          </div>
                        </div>

                        {/* Visual 5-Step Progress Stepper */}
                        <div className="grid grid-cols-5 gap-1.5 pt-1">
                          {STEPS.map((st, idx) => {
                            const reached = idx <= maxStepIdx;
                            const isCurrent = idx === maxStepIdx;
                            return (
                              <div key={st} className="space-y-1">
                                <div
                                  className={`h-1.5 rounded-full ${
                                    reached
                                      ? idx === 4
                                        ? "bg-emerald-500"
                                        : "bg-[#195c72]"
                                      : "bg-slate-200"
                                  }`}
                                />
                                <div
                                  className={`text-[10px] text-center truncate ${
                                    isCurrent
                                      ? "font-extrabold text-[#195c72]"
                                      : reached
                                      ? "font-semibold text-slate-700"
                                      : "text-slate-400"
                                  }`}
                                >
                                  {idx + 1}. {st}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Per-Container Status Detail */}
                        {trips.length > 0 && (
                          <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                            {trips.map((c) => (
                              <span
                                key={c.id}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-700"
                              >
                                <span className="font-mono font-bold text-slate-900">
                                  {c.number || "รอระบุตู้"}
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-white border border-cyan-200 text-[#195c72] font-bold text-[10px]">
                                  {c.stage}
                                </span>
                                {c.tractor && (
                                  <span className="text-slate-500">
                                    รถ {c.tractor}
                                  </span>
                                )}
                                {c.driver && (
                                  <span className="text-slate-500">
                                    • พขร. {c.driver}
                                  </span>
                                )}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Invoice & Document History Panel (Read-Only Lookup for Sales) */}
        {activeTab === "DOCUMENTS" && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
                  <FileText className="h-4 w-4 text-[#195c72]" />
                  ค้นหาอินวอย (IV / ใบวางบิล) & คลังประวัติเอกสารสำหรับฝ่ายขาย
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  ค้นหาย้อนหลังได้ทั้งเลข QT, เลข Invoice/ใบวางบิล (BN/IV), เลข Booking, ชื่อบริษัท และเอกสารแนบ (POD / EIR / D/O / 50 ทวิ) — สิทธิ์ดูและส่งสำเนาให้ลูกค้า (แก้ไขยอดจริงได้ที่ฝ่ายบัญชีเท่านั้น)
                </p>
              </div>
              <span className="text-xs font-semibold text-slate-500">
                พบ{" "}
                <span className="font-bold text-[#195c72]">
                  {unifiedDocuments.length}
                </span>{" "}
                เอกสาร
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-12 gap-2.5 items-center">
              <div className="sm:col-span-2 xl:col-span-5 relative">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={docSearch}
                  onChange={(e) => setDocSearch(e.target.value)}
                  placeholder="พิมพ์เลข Invoice, เลข QT, เลข BN, เลข Booking, ชื่อบริษัท, POD/EIR..."
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white pl-9 pr-8 text-sm focus:outline-none focus:ring-2 focus:ring-[#195c72]/30"
                />
                {docSearch && (
                  <button
                    type="button"
                    onClick={() => setDocSearch("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              <div className="sm:col-span-1 xl:col-span-3">
                <select
                  aria-label="ประเภทเอกสาร"
                  value={docTypeFilter}
                  onChange={(e) =>
                    setDocTypeFilter(
                      e.target.value as "ALL" | "QT_IV" | "INVOICE_BN" | "JOB_DOC"
                    )
                  }
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="ALL">เอกสารทุกประเภท</option>
                  <option value="INVOICE_BN">Invoice / ใบวางบิลจริง (บัญชี)</option>
                  <option value="QT_IV">ใบเสนอราคา (QT) / Proforma IV</option>
                  <option value="JOB_DOC">เอกสารแนบงาน (POD / EIR / D/O / 50 ทวิ)</option>
                </select>
              </div>
              <div className="sm:col-span-1 xl:col-span-4 flex items-center gap-1.5 min-w-0">
                <input
                  type="date"
                  aria-label="ตั้งแต่วันที่เอกสาร"
                  value={docDateFrom}
                  onChange={(e) => setDocDateFrom(e.target.value)}
                  className="flex-1 min-w-0 h-10 rounded-lg border border-slate-300 bg-white px-2 text-xs"
                />
                <span className="text-xs text-slate-400 shrink-0">ถึง</span>
                <input
                  type="date"
                  aria-label="ถึงวันที่เอกสาร"
                  value={docDateTo}
                  onChange={(e) => setDocDateTo(e.target.value)}
                  className="flex-1 min-w-0 h-10 rounded-lg border border-slate-300 bg-white px-2 text-xs"
                />
                {(docSearch || docTypeFilter !== "ALL" || docDateFrom || docDateTo) && (
                  <button
                    type="button"
                    onClick={() => {
                      setDocSearch("");
                      setDocTypeFilter("ALL");
                      setDocDateFrom("");
                      setDocDateTo("");
                    }}
                    className="shrink-0 h-10 px-2.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold whitespace-nowrap"
                  >
                    ล้าง
                  </button>
                )}
              </div>
            </div>

            {unifiedDocuments.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-400 border border-dashed border-slate-200 rounded-xl">
                ไม่พบเอกสารหรืออินวอยที่ตรงกับเงื่อนไขการค้นหา
              </div>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {unifiedDocuments.map((doc) => (
                  <div
                    key={doc.id}
                    className="p-3.5 flex items-center justify-between gap-3 flex-wrap hover:bg-slate-50 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                            doc.kind === "INVOICE_BN"
                              ? "bg-emerald-100 text-emerald-800"
                              : doc.kind === "QT_IV"
                              ? "bg-cyan-100 text-cyan-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {doc.kindLabel}
                        </span>
                        <span className="font-mono font-bold text-slate-900">
                          {doc.docNo}
                        </span>
                        {doc.subNo && (
                          <span className="font-mono text-[11px] text-slate-500">
                            ({doc.subNo})
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                          {doc.status}
                        </span>
                        {doc.date && (
                          <span className="text-slate-400">
                            วันที่ {formatThaiDate(doc.date)}
                          </span>
                        )}
                      </div>
                      <div className="font-semibold text-slate-800">
                        {doc.companyName}
                        <span className="font-normal text-slate-500 ml-2">
                          — {doc.detail}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      {typeof doc.amount === "number" && doc.amount > 0 && (
                        <span className="font-bold text-[#195c72] mr-1">
                          ฿{formatMoney(doc.amount)}
                        </span>
                      )}
                      {doc.lead && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setPreviewDocMode("QT");
                              setQuotePreview(doc.lead!);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-cyan-50 text-[#0f5e78] border border-cyan-200 hover:bg-cyan-100 font-semibold"
                          >
                            เปิด QT
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPreviewDocMode("IV");
                              setQuotePreview(doc.lead!);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 font-semibold"
                          >
                            เปิด IV
                          </button>
                        </>
                      )}
                      {doc.bookingId && (
                        <Link
                          href={`/bookings/${encodeURIComponent(doc.bookingId)}`}
                          className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 font-semibold"
                        >
                          ดูใบงาน {doc.bookingId}
                        </Link>
                      )}
                      {doc.fileDataUrl && (
                        <a
                          href={doc.fileDataUrl}
                          download={doc.fileName || `${doc.docNo}.png`}
                          className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-semibold"
                        >
                          ดาวน์โหลดไฟล์
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => setHistoryCompany(doc.companyName)}
                        className="px-2.5 py-1 rounded-lg bg-cyan-50 text-cyan-800 border border-cyan-200 font-semibold"
                      >
                        ประวัติบริษัท
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* PIPELINE TAB BODY (Only shown when activeTab === "PIPELINE" — zero UI duplication!) */}
        {activeTab === "PIPELINE" && (
          <>
        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>ดีลกำลังติดตาม</span>
              <Briefcase className="h-4 w-4 text-cyan-700" />
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1">
              {stats.activeCount}{" "}
              <span className="text-xs font-normal text-slate-500">
                / {stats.total} ราย
              </span>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>ต้องโทร / ทักตามวันนี้</span>
              <BellRing className="h-4 w-4 text-rose-600" />
            </div>
            <div
              className={`text-2xl font-bold mt-1 ${
                stats.dueToday > 0 ? "text-rose-700" : "text-slate-900"
              }`}
            >
              {stats.dueToday}{" "}
              <span className="text-xs font-normal text-slate-500">ราย</span>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>มูลค่าโอกาสขายต่อเดือน</span>
              <TrendingUp className="h-4 w-4 text-amber-600" />
            </div>
            <div className="text-xl font-bold text-amber-700 mt-1">
              ฿{formatMoney(stats.monthlyPotential)}
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>ปิดดีลได้งานแล้ว</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-bold text-emerald-700 mt-1">
              {stats.wonCount}{" "}
              <span className="text-xs font-normal text-slate-500">ราย</span>
            </div>
          </div>
        </div>

        {/* Sales Commission Summary + Sales Expenses Toggle */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-4 flex-wrap text-xs">
              <div>
                <div className="text-slate-500">ยอดขายที่ปิดดีลแล้ว</div>
                <div className="text-base font-bold text-slate-900">
                  ฿{formatMoney(stats.wonRevenue)}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500">เรทคอมฯ</span>
                <input
                  type="number"
                  min={0}
                  max={20}
                  step="0.5"
                  value={commissionPct}
                  onChange={(e) => setCommissionPct(Number(e.target.value) || 0)}
                  className="w-14 rounded border border-slate-300 px-1.5 py-0.5 text-center font-bold text-slate-900"
                />
                <span className="text-slate-500">%</span>
              </div>
              <div>
                <div className="text-slate-500">รอรับคอมฯ (ลูกค้ายังไม่โอน)</div>
                <div className="text-sm font-bold text-amber-700">
                  ฿
                  {formatMoney(
                    ((stats.wonRevenue - stats.paidCommissionBase) *
                      commissionPct) /
                      100
                  )}
                </div>
              </div>
              <div>
                <div className="text-slate-500">พร้อมจ่ายคอมฯ (รับเงินแล้ว)</div>
                <div className="text-sm font-bold text-emerald-700">
                  ฿{formatMoney((stats.paidCommissionBase * commissionPct) / 100)}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowExpensesPanel((p) => !p)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold shrink-0 ${
                showExpensesPanel
                  ? "bg-[#195c72] text-white border-[#195c72]"
                  : "bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100"
              }`}
            >
              🧾 บิลเบิกค่าใช้จ่ายงานขาย ({(state.salesExpenses || []).length})
            </button>
          </div>

          {showExpensesPanel && (
            <div className="pt-3 border-t border-slate-100 space-y-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const amt = Number(expForm.amount);
                  if (!amt || amt <= 0) return;
                  addSalesExpense({
                    date: now || todayISO(),
                    salesOwner: defaultOwnerLabel || "ฝ่ายขาย",
                    category: expForm.category,
                    amount: amt,
                    customerName: expForm.customerName.trim() || undefined,
                    note: expForm.note.trim() || undefined,
                    receiptDataUrl: expForm.receiptDataUrl || undefined,
                  });
                  setExpForm({
                    category: "ค่าน้ำมันพบลูกค้า",
                    amount: "",
                    customerName: "",
                    note: "",
                    receiptDataUrl: "",
                  });
                }}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200"
              >
                <select
                  value={expForm.category}
                  onChange={(e) =>
                    setExpForm((p) => ({
                      ...p,
                      category: e.target.value as typeof expForm.category,
                    }))
                  }
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                >
                  <option value="ค่าน้ำมันพบลูกค้า">ค่าน้ำมันพบลูกค้า</option>
                  <option value="ค่าทางด่วน">ค่าทางด่วน</option>
                  <option value="ค่ารับรองลูกค้า">ค่ารับรองลูกค้า (Entertain)</option>
                  <option value="ค่าจอดรถ/อื่นๆ">ค่าจอดรถ/อื่นๆ</option>
                </select>
                <input
                  required
                  type="number"
                  min={1}
                  step="0.01"
                  value={expForm.amount}
                  onChange={(e) =>
                    setExpForm((p) => ({ ...p, amount: e.target.value }))
                  }
                  placeholder="จำนวนเงิน (บาท) *"
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  value={expForm.customerName}
                  onChange={(e) =>
                    setExpForm((p) => ({ ...p, customerName: e.target.value }))
                  }
                  placeholder="ลูกค้าที่ไปพบ (ถ้ามี)"
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  value={expForm.note}
                  onChange={(e) =>
                    setExpForm((p) => ({ ...p, note: e.target.value }))
                  }
                  placeholder="หมายเหตุ / ปั๊ม / ร้าน"
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <label className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                  {expForm.receiptDataUrl ? "แนบใบเสร็จแล้ว ✓" : "แนบรูปใบเสร็จ"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      if (f.size > 900 * 1024) {
                        showToast("รูปใบเสร็จต้องไม่เกิน 900 KB");
                        return;
                      }
                      const reader = new FileReader();
                      reader.onload = () =>
                        setExpForm((p) => ({
                          ...p,
                          receiptDataUrl: String(reader.result || ""),
                        }));
                      reader.readAsDataURL(f);
                    }}
                  />
                </label>
                <button
                  type="submit"
                  className="rounded-lg bg-[#195c72] hover:bg-[#134758] text-white text-xs font-bold px-3 py-1.5"
                >
                  + ส่งเบิกบัญชี
                </button>
              </form>

              {(state.salesExpenses || []).length > 0 && (
                <div className="space-y-1.5">
                  {(state.salesExpenses || []).map((ex) => (
                    <div
                      key={ex.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-bold text-slate-900">
                          {ex.category}
                        </span>{" "}
                        <span className="text-slate-500">
                          · {formatThaiDate(ex.date)} · {ex.salesOwner}
                          {ex.customerName ? ` · ลูกค้า: ${ex.customerName}` : ""}
                          {ex.note ? ` (${ex.note})` : ""}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-bold text-slate-900">
                          ฿{formatMoney(ex.amount)}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            ex.status === "อนุมัติจ่ายแล้ว"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-amber-50 text-amber-800"
                          }`}
                        >
                          {ex.status}
                        </span>
                        {ex.status === "รอตรวจบัญชี" &&
                          (activeRole === "admin" ||
                            activeRole === "accounting") && (
                            <button
                              type="button"
                              onClick={() => approveSalesExpense(ex.id)}
                              className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold"
                            >
                              อนุมัติจ่าย
                            </button>
                          )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Add / Edit Form */}
        {showForm && (
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-2xl border border-cyan-200 p-5 md:p-6 shadow-sm space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-slate-900">
                {editing
                  ? `แก้ไขใบเสนอราคา ${editing.quoteNo}`
                  : "สร้างรายการขาย / ใบเสนอราคาใหม่"}
              </h2>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Quick-Pick Existing Customer + Standard Rate Card Presets */}
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block text-[11px] font-bold text-[#195c72] mb-1">
                    ดึงข้อมูลลูกค้าเดิมอัตโนมัติ (1 คลิก)
                  </label>
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      const c = state.masters.customers.find(
                        (x) => x.id === e.target.value
                      );
                      if (!c) return;
                      setForm((p) => ({
                        ...p,
                        companyName: c.name,
                        customerCode: c.customerCode || "",
                        customerTaxId: c.taxId || "",
                        contactPerson: c.contactPerson || "",
                        phone: c.phone || "",
                        creditTermDays: c.creditTermDays ?? 30,
                      }));
                    }}
                    className={inputCls}
                  >
                    <option value="">— เลือกลูกค้าจากทะเบียนเพื่อเติมข้อมูลอัตโนมัติ —</option>
                    {state.masters.customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.customerCode ? `[${c.customerCode}] ` : ""}
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#195c72] mb-1">
                    เลือกเรทเส้นทางมาตรฐาน (Rate Card Preset)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {RATE_CARD_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            pickupYard: preset.pickupYard,
                            loadingPlace: preset.loadingPlace,
                            returnYard: preset.returnYard,
                            containerSpec: preset.containerSpec,
                            quotedRate: preset.quotedRate,
                            estimatedCost: preset.estimatedCost,
                          }))
                        }
                        className="px-2 py-1 rounded-lg bg-white border border-slate-300 hover:border-[#195c72] hover:bg-cyan-50 text-[11px] font-semibold text-slate-700"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className={labelCls}>ชื่อบริษัทลูกค้า *</label>
                <input
                  required
                  className={inputCls}
                  value={form.companyName}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, companyName: e.target.value }))
                  }
                />
                {conflictOwner && (
                  <div className="mt-1.5 flex items-center gap-1.5 rounded-lg bg-amber-50 border border-amber-300 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                    แจ้งเตือนกันชนลูกค้า: บริษัทนี้อยู่ในความดูแลของ{" "}
                    <strong>{conflictOwner}</strong> อยู่แล้ว (กรุณาประสานหัวหน้าทีมก่อนเสนอราคาซ้ำ)
                  </div>
                )}
              </div>
              <div>
                <label className={labelCls}>สถานะงานขาย</label>
                <select
                  className={inputCls}
                  value={form.stage}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      stage: e.target.value as SalesStage,
                    }))
                  }
                >
                  {SALES_STAGES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>ผู้ติดต่อ</label>
                <input
                  className={inputCls}
                  value={form.contactPerson}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, contactPerson: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>เบอร์โทรศัพท์</label>
                <input
                  type="tel"
                  className={inputCls}
                  value={form.phone}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, phone: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>เซลล์ผู้ดูแล / รหัสพนักงานผู้ทำ *</label>
                <select
                  required
                  className={inputCls}
                  value={form.ownerName}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, ownerName: e.target.value }))
                  }
                >
                  <option value="">— เลือกรหัสพนักงานผู้ทำเอกสาร —</option>
                  {salesStaffOptions.map((u) => {
                    const label = `[${u.employeeCode}] ${u.name}`;
                    return (
                      <option key={u.id} value={label}>
                        {label}
                      </option>
                    );
                  })}
                  {form.ownerName &&
                    !salesStaffOptions.some(
                      (u) => `[${u.employeeCode}] ${u.name}` === form.ownerName
                    ) && (
                      <option value={form.ownerName}>{form.ownerName}</option>
                    )}
                </select>
              </div>
              <div>
                <label className={labelCls}>ประเภทงาน</label>
                <select
                  className={inputCls}
                  value={form.jobType}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, jobType: e.target.value as JobType }))
                  }
                >
                  {JOB_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>ลานรับตู้</label>
                <input
                  className={inputCls}
                  value={form.pickupYard}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, pickupYard: e.target.value }))
                  }
                  placeholder="เช่น ลานลาดกระบัง (ICD)"
                />
              </div>
              <div>
                <label className={labelCls}>ลานคืนตู้ / ท่าเรือ</label>
                <input
                  className={inputCls}
                  value={form.returnYard}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, returnYard: e.target.value }))
                  }
                  placeholder="เช่น ท่าเรือแหลมฉบัง (LCB)"
                />
              </div>
              <div>
                <label className={labelCls}>โรงงาน / จุดบรรจุ</label>
                <input
                  className={inputCls}
                  value={form.loadingPlace}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, loadingPlace: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>ขนาดตู้ / ประเภทสินค้า</label>
                <input
                  className={inputCls}
                  value={form.containerSpec}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, containerSpec: e.target.value }))
                  }
                  placeholder="40' Reefer (-18°C)"
                />
              </div>
              <div>
                <label className={labelCls}>ปริมาณคาดการณ์ (ตู้/เดือน)</label>
                <input
                  type="number"
                  min={1}
                  className={inputCls}
                  value={form.monthlyVolume}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      monthlyVolume: Number(e.target.value),
                    }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>ราคาเสนอค่าขนส่งต่อตู้ (บาท) *</label>
                <input
                  type="number"
                  required
                  min={0}
                  step="50"
                  className={inputCls}
                  value={form.quotedRate}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      quotedRate: Number(e.target.value),
                    }))
                  }
                />
              </div>
              {(activeRole === "admin" || activeRole === "accounting") && (
              <div>
                <label className={labelCls}>
                  ต้นทุนประมาณการ/ตู้ (บาท — ไว้เช็กกำไร)
                </label>
                <input
                  type="number"
                  min={0}
                  step="50"
                  className={inputCls}
                  value={form.estimatedCost}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      estimatedCost: Number(e.target.value),
                    }))
                  }
                />
              </div>
              )}
              <div>
                <label className={labelCls}>วันนัดโทร / ทัก LINE ติดตาม</label>
                <input
                  type="date"
                  className={inputCls}
                  value={form.nextFollowUpDate}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, nextFollowUpDate: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>เครดิตเทอม (วัน)</label>
                <input
                  type="number"
                  min={0}
                  className={inputCls}
                  value={form.creditTermDays}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      creditTermDays: Number(e.target.value),
                    }))
                  }
                />
              </div>
              {form.stage === "ไม่ผ่าน" && (
                <div className="sm:col-span-2">
                  <label className={labelCls}>เหตุผลที่ปิดดีลไม่ผ่าน (Lost Reason)</label>
                  <input
                    className={inputCls}
                    value={form.lostReason}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, lostReason: e.target.value }))
                    }
                    placeholder="เช่น แพงกว่าเจ้าเดิม 300 บ., ไม่มีรถตู้เย็น, เครดิตสั้น"
                  />
                </div>
              )}
              {(activeRole === "admin" || activeRole === "accounting") &&
                form.quotedRate > 0 &&
                form.estimatedCost > 0 && (
                <div className="sm:col-span-2 lg:col-span-3 rounded-xl bg-slate-50 border border-slate-200 px-4 py-2.5 text-xs flex items-center justify-between flex-wrap gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                    <Calculator className="h-4 w-4 text-cyan-700" />
                    ประมาณการกำไรต่อตู้:{" "}
                    <strong
                      className={
                        form.quotedRate - form.estimatedCost >= 0
                          ? "text-emerald-700"
                          : "text-rose-600"
                      }
                    >
                      ฿{formatMoney(form.quotedRate - form.estimatedCost)} (
                      {(
                        ((form.quotedRate - form.estimatedCost) /
                          form.quotedRate) *
                        100
                      ).toFixed(1)}
                      %)
                    </strong>
                  </span>
                  <Link
                    href="/fuel-pricing"
                    className="text-[#195c72] font-semibold hover:underline"
                  >
                    คำนวณต้นทุนน้ำมันละเอียด →
                  </Link>
                </div>
              )}
              {/* Section 1: Ocean Freight (USD) Items — Optional for Sea Freight / Durian Export */}
              <div className="sm:col-span-2 lg:col-span-3 rounded-xl border border-sky-200 bg-sky-50/40 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="text-xs font-bold text-sky-900">
                    🚢 หมวด 1: OCEAN FREIGHT / ค่าขนส่งสินค้าทางเรือ (สกุลเงิน USD — สำหรับงานเรือ)
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        oceanFreightItems: [
                          ...p.oceanFreightItems,
                          {
                            goods: "ทุเรียนสด / สินค้าส่งออก",
                            pol: "Laem Chabang",
                            pod: "Nansha",
                            sizeCont: p.containerSpec || "40'RH",
                            etd: "",
                            qty: 1,
                            rateUsd: 1200,
                            remark: "",
                          },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-700 hover:bg-sky-800 text-white text-[11px] font-bold"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    เพิ่มรายการ Ocean Freight (USD)
                  </button>
                </div>
                {form.oceanFreightItems.length > 0 && (
                  <div className="space-y-2">
                    {form.oceanFreightItems.map((of, idx) => (
                      <div key={idx} className="grid grid-cols-2 sm:grid-cols-12 gap-1.5 items-center bg-white p-2 rounded-lg border border-sky-200 text-xs">
                        <input
                          className="sm:col-span-2 rounded border border-slate-300 px-2 py-1 text-xs"
                          value={of.goods}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              oceanFreightItems: p.oceanFreightItems.map((x, i) =>
                                i === idx ? { ...x, goods: e.target.value } : x
                              ),
                            }))
                          }
                          placeholder="Goods / สินค้า"
                        />
                        <input
                          className="sm:col-span-2 rounded border border-slate-300 px-2 py-1 text-xs"
                          value={of.pol}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              oceanFreightItems: p.oceanFreightItems.map((x, i) =>
                                i === idx ? { ...x, pol: e.target.value } : x
                              ),
                            }))
                          }
                          placeholder="POL (ต้นทาง)"
                        />
                        <input
                          className="sm:col-span-2 rounded border border-slate-300 px-2 py-1 text-xs"
                          value={of.pod}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              oceanFreightItems: p.oceanFreightItems.map((x, i) =>
                                i === idx ? { ...x, pod: e.target.value } : x
                              ),
                            }))
                          }
                          placeholder="POD (ปลายทาง)"
                        />
                        <input
                          className="sm:col-span-1 rounded border border-slate-300 px-2 py-1 text-xs"
                          value={of.sizeCont}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              oceanFreightItems: p.oceanFreightItems.map((x, i) =>
                                i === idx ? { ...x, sizeCont: e.target.value } : x
                              ),
                            }))
                          }
                          placeholder="40'RH"
                        />
                        <input
                          className="sm:col-span-2 rounded border border-slate-300 px-2 py-1 text-xs"
                          value={of.etd}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              oceanFreightItems: p.oceanFreightItems.map((x, i) =>
                                i === idx ? { ...x, etd: e.target.value } : x
                              ),
                            }))
                          }
                          placeholder="ETD"
                        />
                        <input
                          type="number"
                          min={0}
                          className="sm:col-span-2 rounded border border-slate-300 px-2 py-1 text-xs font-bold text-right"
                          value={of.rateUsd}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              oceanFreightItems: p.oceanFreightItems.map((x, i) =>
                                i === idx ? { ...x, rateUsd: Number(e.target.value) } : x
                              ),
                            }))
                          }
                          placeholder="USD"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setForm((p) => ({
                              ...p,
                              oceanFreightItems: p.oceanFreightItems.filter((_, i) => i !== idx),
                            }))
                          }
                          className="sm:col-span-1 p-1 rounded text-rose-600 hover:bg-rose-50 flex justify-center"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Multi-line Quotation / Invoice Items */}
              <div className="sm:col-span-2 lg:col-span-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="text-xs font-bold text-slate-800">
                    รายการย่อยในใบเสนอราคา / Invoice (เพิ่มได้หลายบรรทัด เช่น ค่าพิธีการศุลกากร + ค่าขนส่ง)
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        lineItems: [
                          ...p.lineItems,
                          {
                            code: `TLC-${p.lineItems.length + 1}`,
                            description: "",
                            unit: "ต่อตู้",
                            qty: 1,
                            unitPrice: 0,
                          },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-xs font-bold text-slate-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    เพิ่มบรรทัดรายการ
                  </button>
                </div>
                {form.lineItems.length > 0 && (
                  <div className="space-y-2">
                    {form.lineItems.map((it, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <input
                          className="col-span-2 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs font-mono"
                          value={it.code}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              lineItems: p.lineItems.map((x, i) =>
                                i === idx ? { ...x, code: e.target.value } : x
                              ),
                            }))
                          }
                          placeholder="TLC-1"
                        />
                        <input
                          className="col-span-5 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                          value={it.description}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              lineItems: p.lineItems.map((x, i) =>
                                i === idx
                                  ? { ...x, description: e.target.value }
                                  : x
                              ),
                            }))
                          }
                          placeholder="เช่น ตรวจปล่อยพิธีการศุลกากร / ค่าขนส่ง"
                        />
                        <input
                          className="col-span-2 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                          value={it.unit}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              lineItems: p.lineItems.map((x, i) =>
                                i === idx ? { ...x, unit: e.target.value } : x
                              ),
                            }))
                          }
                          placeholder="ต่อตู้"
                        />
                        <input
                          type="number"
                          className="col-span-2 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs text-right font-bold"
                          value={it.unitPrice || ""}
                          onChange={(e) => {
                            const price = Number(e.target.value) || 0;
                            setForm((p) => {
                              const nextItems = p.lineItems.map((x, i) =>
                                i === idx ? { ...x, unitPrice: price } : x
                              );
                              const sum = nextItems.reduce(
                                (s, x) => s + Number(x.unitPrice || 0) * Number(x.qty || 1),
                                0
                              );
                              return {
                                ...p,
                                lineItems: nextItems,
                                quotedRate: sum > 0 ? sum : p.quotedRate,
                              };
                            });
                          }}
                          placeholder="ราคา"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setForm((p) => {
                              const nextItems = p.lineItems.filter(
                                (_, i) => i !== idx
                              );
                              const sum = nextItems.reduce(
                                (s, x) => s + Number(x.unitPrice || 0) * Number(x.qty || 1),
                                0
                              );
                              return {
                                ...p,
                                lineItems: nextItems,
                                quotedRate: sum > 0 ? sum : p.quotedRate,
                              };
                            })
                          }
                          className="col-span-1 p-1 text-slate-400 hover:text-rose-600 flex justify-center"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="sm:col-span-2 lg:col-span-3">
                <label className={labelCls}>
                  เงื่อนไขเสนอราคาลูกค้า (แสดงบนใบเสนอราคา A4)
                </label>
                <textarea
                  rows={2}
                  className={inputCls}
                  value={form.note}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, note: e.target.value }))
                  }
                  placeholder="เช่น ค่าผ่านท่า/ยกตู้เบิกตามบิลจริง, ฟรีเวลารอโหลด 4 ชม."
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className={labelCls}>
                  โน้ตภายในบริษัท (เฉพาะทีมงาน — ไม่แสดงบนใบเสนอราคาลูกค้า)
                </label>
                <textarea
                  rows={2}
                  className={inputCls}
                  value={form.internalNote}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, internalNote: e.target.value }))
                  }
                  placeholder="เช่น ต้นทุนจริง, ราคาคู่แข่ง, บันทึกการต่อรองภายใน"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#195c72] hover:bg-[#134758] text-white text-sm font-semibold"
              >
                <Save className="h-4 w-4" />
                บันทึกใบเสนอราคา
              </button>
            </div>
          </form>
        )}

        {/* Clean Compact Search & Progressive-Disclosure Filter Bar */}
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 shadow-sm space-y-3">
          {/* Row 1: Search + Due Today + Toggle Advanced Filters */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาชื่อบริษัท, เลข QT, เบอร์โทร, เส้นทาง..."
                className="w-full h-10 rounded-lg border border-slate-300 bg-white pl-9 pr-8 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f5e78]/25 focus:border-[#0f5e78]"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="ล้างคำค้นหา"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap sm:flex-nowrap">
              <button
                type="button"
                onClick={() => setOnlyDueToday((v) => !v)}
                className={`h-10 inline-flex items-center justify-center gap-1.5 px-3 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                  onlyDueToday
                    ? "bg-amber-500 text-white border-amber-500"
                    : "bg-amber-50/70 text-amber-800 border-amber-200 hover:bg-amber-100"
                }`}
              >
                <BellRing className="h-3.5 w-3.5 shrink-0" />
                ต้องตามวันนี้ ({stats.dueToday})
              </button>

              {(() => {
                const advCount =
                  (ownerFilter !== "ALL" ? 1 : 0) +
                  (jobTypeFilter !== "ALL" ? 1 : 0) +
                  (periodPreset !== "ALL" || dateFrom || dateTo ? 1 : 0) +
                  (sortBy !== "NEWEST" ? 1 : 0);
                return (
                  <button
                    type="button"
                    onClick={() => setShowAdvFilters((v) => !v)}
                    className={`h-10 inline-flex items-center justify-center gap-1.5 px-3 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                      showAdvFilters || advCount > 0
                        ? "bg-cyan-50 text-[#0f5e78] border-cyan-200"
                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <Filter className="h-3.5 w-3.5 shrink-0" />
                    <span>ตัวกรองเพิ่ม</span>
                    {advCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-[#0f5e78] text-white text-[10px] leading-none">
                        {advCount}
                      </span>
                    )}
                  </button>
                );
              })()}

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="h-10 inline-flex items-center gap-1 px-2.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold whitespace-nowrap"
                >
                  <X className="h-3.5 w-3.5" />
                  ล้าง
                </button>
              )}
            </div>
          </div>

          {/* Collapsible Advanced Filters (Hidden by default to keep screen uncluttered) */}
          {showAdvFilters && (
            <div className="pt-3 border-t border-slate-100 space-y-2.5 tms-animate-in">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                <select
                  aria-label="กรองตามเซลล์ผู้ดูแล"
                  value={ownerFilter}
                  onChange={(e) => setOwnerFilter(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                >
                  <option value="ALL">เซลล์ผู้ดูแล: ทั้งหมด</option>
                  {ownerFilterOptions.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="กรองตามประเภทงาน"
                  value={jobTypeFilter}
                  onChange={(e) =>
                    setJobTypeFilter(e.target.value as "ALL" | JobType)
                  }
                  className="w-full h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                >
                  <option value="ALL">ประเภทงาน: ทั้งหมด</option>
                  {JOB_TYPES.map((jt) => (
                    <option key={jt} value={jt}>
                      {jt}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="เรียงลำดับ"
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(
                      e.target.value as "NEWEST" | "OLDEST" | "VALUE_DESC"
                    )
                  }
                  className="w-full h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                >
                  <option value="NEWEST">เรียง: ล่าสุดก่อน</option>
                  <option value="OLDEST">เรียง: เก่าสุดก่อน</option>
                  <option value="VALUE_DESC">เรียง: มูลค่าสูงสุด</option>
                </select>

                <select
                  aria-label="เปิดประวัติบริษัทย้อนหลัง"
                  value=""
                  onChange={(e) => {
                    if (e.target.value) setHistoryCompany(e.target.value);
                  }}
                  className="w-full h-9 rounded-lg border border-cyan-200 bg-cyan-50/70 text-[#0f5e78] px-2.5 text-xs font-semibold"
                >
                  <option value="">ดูประวัติบริษัทย้อนหลัง...</option>
                  {allCompanyNames.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 mr-0.5">
                    <Calendar className="h-3.5 w-3.5 text-[#0f5e78]" />
                    ช่วงเวลา:
                  </span>
                  {(
                    [
                      ["ALL", "ทั้งหมด"],
                      ["THIS_MONTH", "เดือนนี้"],
                      ["LAST_MONTH", "เดือนที่แล้ว"],
                      ["LAST_3M", "3 เดือน"],
                      ["THIS_YEAR", "ปีนี้"],
                    ] as const
                  ).map(([code, label]) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => applyPeriodPreset(code)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
                        periodPreset === code
                          ? "bg-[#0f5e78] text-white border-[#0f5e78]"
                          : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5 min-w-0">
                  <input
                    type="date"
                    aria-label="ตั้งแต่วันที่"
                    value={dateFrom}
                    onChange={(e) => {
                      setDateFrom(e.target.value);
                      setPeriodPreset("ALL");
                    }}
                    className="flex-1 min-w-0 h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs"
                  />
                  <span className="text-xs text-slate-400 shrink-0">ถึง</span>
                  <input
                    type="date"
                    aria-label="ถึงวันที่"
                    value={dateTo}
                    onChange={(e) => {
                      setDateTo(e.target.value);
                      setPeriodPreset("ALL");
                    }}
                    className="flex-1 min-w-0 h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Row 2: Clean Stage Filter Strip + Result Count */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {(["ALL", ...SALES_STAGES] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStageFilter(st)}
                  className={`shrink-0 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                    stageFilter === st
                      ? "bg-[#0f5e78] text-white border-[#0f5e78]"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {st === "ALL" ? "ทั้งหมด" : st}
                </button>
              ))}
            </div>
            <span className="shrink-0 text-[11px] font-semibold text-slate-500 whitespace-nowrap">
              {filtered.length}/{leads.length} รายการ
            </span>
          </div>
        </div>

        {/* Lead Cards */}
        <div className="space-y-3">
          {filtered.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500 space-y-2">
              <div>ไม่พบรายการขายที่ตรงกับเงื่อนไขการค้นหา / ตัวกรอง</div>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#195c72] text-white text-xs font-semibold"
                >
                  <X className="h-3.5 w-3.5" />
                  ล้างตัวกรองทั้งหมด
                </button>
              )}
            </div>
          ) : (
            filtered.map((l) => (
              <div
                key={l.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {l.quoteNo}
                      </span>
                      <span className="text-xs font-bold px-2 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200">
                        {l.jobType}
                      </span>
                      <select
                        aria-label="เปลี่ยนสถานะงานขาย"
                        value={l.stage}
                        onChange={(e) => {
                          const { id: _id, quoteNo: _q, createdAt: _c, ...rest } = l;
                          void _id;
                          void _q;
                          void _c;
                          saveSalesLead(
                            { ...rest, stage: e.target.value as SalesStage },
                            l.id
                          );
                        }}
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold border cursor-pointer focus:outline-none ${
                          l.stage === "ปิดดีลได้งาน"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : l.stage === "ไม่ผ่าน"
                            ? "bg-rose-50 text-rose-700 border-rose-200"
                            : "bg-amber-50 text-amber-800 border-amber-200"
                        }`}
                      >
                        {SALES_STAGES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                      {l.nextFollowUpDate &&
                        l.stage !== "ปิดดีลได้งาน" &&
                        l.stage !== "ไม่ผ่าน" && (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                              now && l.nextFollowUpDate <= now
                                ? "bg-rose-100 text-rose-800 border-rose-300"
                                : "bg-sky-50 text-sky-700 border-sky-200"
                            }`}
                          >
                            <BellRing className="h-3 w-3" />
                            {now && l.nextFollowUpDate <= now
                              ? `ต้องตามวันนี้! (${formatThaiDate(l.nextFollowUpDate)})`
                              : `นัดตาม ${formatThaiDate(l.nextFollowUpDate)}`}
                          </span>
                        )}
                      {l.ownerName && (
                        <span className="text-xs text-slate-500">
                          เซลล์: {l.ownerName}
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-slate-900">
                      {l.companyName}
                    </h3>
                    {l.convertedBookingId && (() => {
                      const linkedJob = (state.jobs || []).find(
                        (j) => j.id === l.convertedBookingId
                      );
                      if (!linkedJob) return null;
                      const STEPS = [
                        "รอบรรจุ",
                        "รับตู้แล้ว",
                        "ถึงหน้างาน",
                        "กำลังวิ่ง",
                        "คืนตู้",
                      ] as const;
                      const trips = linkedJob.containers || [];
                      const maxIdx =
                        trips.length > 0
                          ? Math.max(
                              ...trips.map((t) =>
                                Math.max(0, STEPS.indexOf(t.stage))
                              )
                            )
                          : 0;
                      const pct = (maxIdx + 1) * 20;
                      return (
                        <div className="mt-1 inline-flex items-center gap-2 flex-wrap rounded-lg bg-blue-50 border border-blue-200 px-2.5 py-1 text-[11px]">
                          <Truck className="h-3.5 w-3.5 text-blue-700 shrink-0" />
                          <span className="font-bold text-blue-900">
                            สถานะจ๊อบ {linkedJob.id}: {STEPS[maxIdx]} ({pct}%)
                          </span>
                          <span className="text-blue-700">
                            • บิล: {linkedJob.billingStatus || "ยังไม่วางบิล"}
                          </span>
                        </div>
                      );
                    })()}
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    {l.convertedBookingId ? (
                      <Link
                        href={`/bookings/${encodeURIComponent(l.convertedBookingId)}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold"
                      >
                        ✓ เปิดบุ๊กกิ้งแล้ว ({l.convertedBookingId})
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            confirm(
                              `ยืนยันปิดดีลและส่งต่อ "${l.companyName}" ไปเปิดบุ๊กกิ้งให้ฝ่ายจัดรถทันทีใช่ไหม?`
                            )
                          ) {
                            const bkId = convertLeadToBooking(l.id);
                            if (bkId) {
                              router.push(`/bookings/${encodeURIComponent(bkId)}`);
                            }
                          }
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0f5e78] hover:bg-[#0c4d63] text-white text-xs font-semibold"
                      >
                        <ArrowRightCircle className="h-3.5 w-3.5" />
                        ปิดดีล & เปิดบุ๊กกิ้ง
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewDocMode("QT");
                        setQuotePreview(l);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                    >
                      <Printer className="h-3.5 w-3.5 text-slate-500" />
                      ใบเสนอราคา (QT)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewDocMode("IV");
                        setQuotePreview(l);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                    >
                      ใบแจ้งหนี้ (IV)
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const routeStr = [l.pickupYard, l.loadingPlace, l.returnYard]
                          .filter(Boolean)
                          .join(" → ");
                        const lines = [
                          `📋 ใบเสนอราคาค่าขนส่ง (${l.quoteNo})`,
                          `เรียน: ${l.companyName}${l.contactPerson ? ` (${l.contactPerson})` : ""}`,
                          `ประเภทงาน: ${l.jobType} | ตู้: ${l.containerSpec || "40'"}`,
                          routeStr ? `เส้นทาง: ${routeStr}` : "",
                          `💰 อัตราค่าขนส่ง: ฿${formatMoney(l.quotedRate)} / ตู้ (ยกเว้น VAT 0%, หัก ณ ที่จ่าย 1%)`,
                          `เครดิตเทอม: ${l.creditTermDays ? `${l.creditTermDays} วัน` : "เงินสด (Cash)"}`,
                          l.note ? `หมายเหตุ: ${l.note}` : "",
                          `ผู้เสนอราคา: ${l.ownerName || "ฝ่ายขาย"} (${state.companyProfile?.name || "Truck TMS Pro"})`,
                        ].filter(Boolean);
                        try {
                          await navigator.clipboard.writeText(lines.join("\n"));
                          showToast("คัดลอกข้อความเสนอราคาสำหรับส่ง LINE ลูกค้าแล้ว ✓");
                        } catch {
                          showToast("ไม่สามารถคัดลอกอัตโนมัติได้");
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50/70 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold"
                    >
                      ก๊อป LINE
                    </button>
                    <button
                      type="button"
                      onClick={() => setHistoryCompany(l.companyName)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-medium"
                    >
                      <History className="h-3.5 w-3.5 text-slate-400" />
                      ประวัติ
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(l)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-medium"
                    >
                      <Edit3 className="h-3.5 w-3.5 text-slate-400" />
                      แก้ไข
                    </button>
                    {activeRole === "admin" && (
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`ลบรายการขาย "${l.companyName}" ใช่ไหม?`)) {
                          deleteSalesLead(l.id);
                        }
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      title="ลบรายการ"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-slate-600 pt-2 border-t border-slate-100">
                  <div className="space-y-1">
                    <div className="font-semibold text-slate-800 flex items-center gap-1">
                      <Phone className="h-3.5 w-3.5 text-cyan-700" />
                      ผู้ติดต่อ
                    </div>
                    <div>{l.contactPerson || "—"}</div>
                    <div>โทร: {l.phone || "—"}</div>
                  </div>
                  <div className="space-y-1">
                    <div className="font-semibold text-slate-800 flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-cyan-700" />
                      เส้นทาง & สเปกตู้
                    </div>
                    <div>
                      {[l.pickupYard, l.loadingPlace, l.returnYard]
                        .filter(Boolean)
                        .join(" → ") || "—"}
                    </div>
                    <div>สเปก: {l.containerSpec || "—"}</div>
                  </div>
                  <div className="space-y-1">
                    <div className="font-semibold text-slate-800">
                      ราคาเสนอ & เครดิต
                    </div>
                    <div className="text-sm font-bold text-[#195c72]">
                      ฿{formatMoney(l.quotedRate)} / ตู้
                    </div>
                    {(activeRole === "admin" || activeRole === "accounting") &&
                    l.estimatedCost ? (
                      <div
                        className={`text-[11px] font-semibold ${
                          l.quotedRate - l.estimatedCost >= 0
                            ? "text-emerald-700"
                            : "text-rose-600"
                        }`}
                      >
                        กำไรคาดการณ์ ฿{formatMoney(l.quotedRate - l.estimatedCost)} (
                        {(
                          ((l.quotedRate - l.estimatedCost) /
                            Math.max(l.quotedRate, 1)) *
                          100
                        ).toFixed(0)}
                        %)
                      </div>
                    ) : null}
                    <div>
                      ~{l.monthlyVolume || 1} ตู้/เดือน · เครดิต{" "}
                      {l.creditTermDays ?? 30} วัน
                    </div>
                  </div>
                </div>

                {l.note && (
                  <div className="text-xs text-slate-600 bg-slate-50 rounded-lg px-3 py-2">
                    เงื่อนไขเสนอราคา: {l.note}
                  </div>
                )}
                {l.internalNote && (
                  <div className="text-xs text-amber-900 bg-amber-50/70 border border-amber-200/80 rounded-lg px-3 py-2">
                    🔒 โน้ตภายใน (ไม่โชว์บนใบเสนอราคา): {l.internalNote}
                  </div>
                )}

                {/* Sales Call / LINE Activity Log per Deal */}
                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenActLeadId(openActLeadId === l.id ? null : l.id)
                      }
                      className="text-xs font-bold text-[#195c72] hover:underline"
                    >
                      📞 ประวัติการคุย / ติดตามลูกค้า ({(l.activities || []).length} ครั้ง)
                    </button>
                  </div>
                  {openActLeadId === l.id && (
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2.5">
                      <div className="flex flex-col sm:flex-row gap-2">
                        <select
                          value={actChannel}
                          onChange={(e) =>
                            setActChannel(
                              e.target.value as "โทร" | "LINE" | "เข้าพบ" | "อีเมล"
                            )
                          }
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                        >
                          <option value="โทร">📞 โทรศัพท์</option>
                          <option value="LINE">💬 ทัก LINE</option>
                          <option value="เข้าพบ">🤝 เข้าพบหน้างาน</option>
                          <option value="อีเมล">✉️ อีเมล</option>
                        </select>
                        <input
                          value={actNote}
                          onChange={(e) => setActNote(e.target.value)}
                          placeholder="บันทึกสั้นๆ เช่น ลูกค้าขอต่อราคา 200 บ., นัดยืนยันวันศุกร์..."
                          className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!actNote.trim()) return;
                            addSalesActivity(l.id, {
                              channel: actChannel,
                              note: actNote.trim(),
                              by: l.ownerName || defaultOwnerLabel || "ฝ่ายขาย",
                            });
                            setActNote("");
                          }}
                          className="px-3.5 py-1.5 rounded-lg bg-[#195c72] text-white text-xs font-bold shrink-0"
                        >
                          + บันทึกประวัติ
                        </button>
                      </div>
                      {(l.activities || []).length === 0 ? (
                        <div className="text-[11px] text-slate-400 text-center py-2">
                          ยังไม่มีประวัติการคุยของลูกค้ารายนี้
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          {(l.activities || []).map((a) => (
                            <div
                              key={a.id}
                              className="flex items-start justify-between gap-2 bg-white rounded-lg border border-slate-100 px-3 py-1.5 text-xs"
                            >
                              <div>
                                <span className="font-bold text-cyan-800 mr-1.5">
                                  [{a.channel}]
                                </span>
                                <span className="text-slate-800">{a.note}</span>
                                <span className="text-[10px] text-slate-400 ml-1.5">
                                  — {a.by}
                                </span>
                              </div>
                              <span className="text-[10px] text-slate-400 shrink-0">
                                {formatThaiDate(a.timestamp)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
          </>
        )}
      </div>

      {/* A4 Quotation / Proforma Invoice Preview Modal (Executive Corporate A4) */}
      {quotePreview && (
        <div className="fixed inset-0 z-[100] bg-slate-950/70 flex items-center justify-center p-3 sm:p-5 print:static print:bg-white print:p-0 print:block">
          <div className="bg-slate-200/80 rounded-2xl shadow-2xl max-w-4xl w-full max-h-[94vh] flex flex-col overflow-hidden print:bg-white print:max-w-none print:max-h-none print:shadow-none print:rounded-none">
            {/* Top Action Bar (Hidden on Print) */}
            <div className="no-print px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-white">
              <div className="flex items-center gap-2.5">
                <span className="px-2 py-0.5 rounded bg-[#0f3d4c] text-white text-[10px] font-bold tracking-wider">
                  A4 OFFICIAL
                </span>
                <span className="font-bold text-slate-900 text-sm">
                  {previewDocMode === "IV"
                    ? `ใบแจ้งหนี้ / Proforma Invoice — IV-${quotePreview.quoteNo.replace(/^QT-/, "")}`
                    : `ใบเสนอราคา / Quotation — ${quotePreview.quoteNo}`}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0f3d4c] hover:bg-[#0b2e3a] text-white text-xs font-bold shadow-sm"
                >
                  <Printer className="h-4 w-4" />
                  สั่งพิมพ์ A4 / บันทึก PDF
                </button>
                <button
                  type="button"
                  onClick={() => setQuotePreview(null)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* True A4 Paper Canvas */}
            <div className="overflow-y-auto p-4 sm:p-6 print:p-0 print:overflow-visible">
              <div className="relative bg-white max-w-[210mm] mx-auto border border-slate-300 shadow-lg px-8 py-7 sm:px-10 sm:py-9 text-slate-900 space-y-5 print:border-0 print:shadow-none print:px-0 print:py-0 print:max-w-none">
                {quotePreview.stage === "ไม่ผ่าน" && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-10">
                    <div className="-rotate-12 border-4 border-rose-600/60 text-rose-600/60 px-8 py-3 rounded-xl text-4xl font-black tracking-widest uppercase">
                      CANCELLED / ยกเลิก
                    </div>
                  </div>
                )}

                {/* Executive Letterhead */}
                <CorporateDocHeader
                  companyProfile={state.companyProfile}
                  docTitleEn={
                    previewDocMode === "IV" ? "PROFORMA INVOICE" : "QUOTATION"
                  }
                  docTitleTh={
                    previewDocMode === "IV"
                      ? "ใบแจ้งหนี้ค่าขนส่ง / ใบแจ้งยอดชำระ"
                      : "ใบเสนอราคาค่าบริการขนส่ง"
                  }
                  badgeText={previewDocMode === "IV" ? "ORIGINAL" : "OFFICIAL"}
                  metaRows={[
                    {
                      label: previewDocMode === "IV" ? "เลขที่เอกสาร / No." : "เลขที่ / Quote No.",
                      value:
                        previewDocMode === "IV"
                          ? `IV-${quotePreview.quoteNo.replace(/^QT-/, "")}`
                          : `${quotePreview.quoteNo}${
                              quotePreview.revision ? ` (Rev.${quotePreview.revision})` : ""
                            }`,
                      mono: true,
                      highlight: true,
                    },
                    {
                      label: "วันที่ / Date",
                      value: formatThaiDate(quotePreview.createdAt),
                    },
                    {
                      label: previewDocMode === "IV" ? "อ้างอิง / Ref." : "ยืนราคา / Validity",
                      value:
                        previewDocMode === "IV"
                          ? quotePreview.quoteNo
                          : "30 วัน (30 Days)",
                    },
                    {
                      label: "เงื่อนไขชำระ / Terms",
                      value: quotePreview.creditTermDays
                        ? `เครดิต ${quotePreview.creditTermDays} วัน`
                        : "เงินสด / โอนชำระ",
                    },
                  ]}
                />

                {/* Customer & Job Info Grid (Hairline Corporate Style) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[11.5px] border border-slate-200 rounded-lg overflow-hidden">
                  <div className="p-3.5 space-y-1.5 bg-slate-50/60 sm:border-r border-slate-200">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Customer / ข้อมูลลูกค้าผู้ว่าจ้าง
                    </div>
                    <div className="text-[13px] font-extrabold text-slate-900">
                      {quotePreview.companyName}
                    </div>
                    <div className="grid grid-cols-[88px_1fr] gap-y-0.5 text-slate-600">
                      <span className="text-slate-400">ผู้ติดต่อ / Attn:</span>
                      <span className="font-medium text-slate-800">
                        {quotePreview.contactPerson || "—"}
                      </span>
                      <span className="text-slate-400">โทรศัพท์ / Tel:</span>
                      <span className="font-medium text-slate-800 tabular-nums">
                        {quotePreview.phone || "—"}
                      </span>
                    </div>
                  </div>
                  <div className="p-3.5 space-y-1.5 bg-white">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Shipment Overview / รายละเอียดงาน
                    </div>
                    <div className="grid grid-cols-[96px_1fr] gap-y-1 text-slate-600 pt-0.5">
                      <span className="text-slate-400">ประเภทงาน:</span>
                      <span className="font-semibold text-slate-900">
                        {quotePreview.jobType}
                      </span>
                      <span className="text-slate-400">ขนาดตู้ / สเปก:</span>
                      <span className="font-semibold text-slate-900">
                        {quotePreview.containerSpec || "40'HC / ตามตกลง"}
                      </span>
                      <span className="text-slate-400">ผู้เสนอราคา:</span>
                      <span className="font-semibold text-slate-900">
                        {quotePreview.ownerName || "ฝ่ายขาย / Marketing"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Section 1: Ocean Freight (USD) — Optional */}
                {quotePreview.oceanFreightItems &&
                  quotePreview.oceanFreightItems.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#0f3d4c] flex items-center gap-2">
                        <span className="w-1.5 h-3.5 rounded-sm bg-[#0f3d4c] inline-block" />
                        1. Ocean Freight / ค่าขนส่งสินค้าทางเรือ (USD)
                      </div>
                      <table className="w-full border-collapse text-[11.5px] border-y border-slate-300">
                        <thead>
                          <tr className="bg-[#0f3d4c] text-white text-[10.5px] uppercase tracking-wider">
                            <th className="py-2 px-2.5 text-center w-10 font-semibold">#</th>
                            <th className="py-2 px-2.5 text-left font-semibold">Goods / สินค้า</th>
                            <th className="py-2 px-2.5 text-left font-semibold">POL → POD</th>
                            <th className="py-2 px-2.5 text-center w-20 font-semibold">Size</th>
                            <th className="py-2 px-2.5 text-center w-24 font-semibold">ETD</th>
                            <th className="py-2 px-2.5 text-right w-28 font-semibold">Amount (USD)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {quotePreview.oceanFreightItems.map((of, idx) => (
                            <tr key={idx} className={idx % 2 === 1 ? "bg-slate-50/50" : ""}>
                              <td className="py-2.5 px-2.5 text-center text-slate-500 tabular-nums">
                                {idx + 1}
                              </td>
                              <td className="py-2.5 px-2.5 font-semibold text-slate-900">
                                {of.goods || "—"}
                              </td>
                              <td className="py-2.5 px-2.5 text-slate-700">
                                {of.pol || "—"} → {of.pod || "—"}
                              </td>
                              <td className="py-2.5 px-2.5 text-center text-slate-700">
                                {of.sizeCont || "40'"}
                              </td>
                              <td className="py-2.5 px-2.5 text-center text-slate-600 tabular-nums">
                                {of.etd || "TBA"}
                              </td>
                              <td className="py-2.5 px-2.5 text-right font-bold text-slate-900 tabular-nums">
                                USD {formatMoney(Number(of.rateUsd || 0) * Number(of.qty || 1))}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                {/* Section 2: Thailand Local Charge (THB) */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                    <span className="w-1.5 h-3.5 rounded-sm bg-slate-800 inline-block" />
                    {quotePreview.oceanFreightItems &&
                    quotePreview.oceanFreightItems.length > 0
                      ? "2. Thailand Local Charge / ค่าบริการขนส่งในประเทศไทย (THB)"
                      : "Service & Rate Schedule / รายละเอียดอัตราค่าบริการขนส่ง (THB)"}
                  </div>
                  <table className="w-full border-collapse text-[11.5px] border-y border-slate-300">
                    <thead>
                      <tr className="bg-[#0f3d4c] text-white text-[10.5px] uppercase tracking-wider">
                        <th className="py-2.5 px-2.5 text-center w-16 font-semibold">Code</th>
                        <th className="py-2.5 px-3 text-left font-semibold">
                          Description / รายละเอียดบริการและเส้นทาง
                        </th>
                        <th className="py-2.5 px-2.5 text-center w-24 font-semibold">
                          Container
                        </th>
                        <th className="py-2.5 px-2.5 text-center w-20 font-semibold">
                          Unit
                        </th>
                        <th className="py-2.5 px-3 text-right w-32 font-semibold">
                          Amount (THB)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {quotePreview.lineItems && quotePreview.lineItems.length > 0 ? (
                        quotePreview.lineItems.map((it, idx) => (
                          <tr key={idx} className={idx % 2 === 1 ? "bg-slate-50/50" : ""}>
                            <td className="py-2.5 px-2.5 text-center font-mono text-[11px] text-slate-500">
                              {it.code || `TLC-${idx + 1}`}
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-slate-900">
                                {it.description}
                              </div>
                            </td>
                            <td className="py-2.5 px-2.5 text-center text-slate-700">
                              {quotePreview.containerSpec || "40'"}
                            </td>
                            <td className="py-2.5 px-2.5 text-center text-slate-600">
                              {it.unit || "ต่อตู้"}
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold text-slate-900 tabular-nums">
                              {formatMoney(Number(it.unitPrice || 0) * Number(it.qty || 1))}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td className="py-3 px-2.5 text-center font-mono text-[11px] text-slate-500">
                            TLC-1
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-semibold text-slate-900">
                              ค่าบริการขนส่งตู้คอนเทนเนอร์ ({quotePreview.jobType})
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              เส้นทาง:{" "}
                              {[
                                quotePreview.pickupYard,
                                quotePreview.loadingPlace,
                                quotePreview.returnYard,
                              ]
                                .filter(Boolean)
                                .join(" → ") || "ตามตกลง"}
                            </div>
                          </td>
                          <td className="py-3 px-2.5 text-center text-slate-700">
                            {quotePreview.containerSpec || "40'"}
                          </td>
                          <td className="py-3 px-2.5 text-center text-slate-600">ต่อตู้</td>
                          <td className="py-3 px-3 text-right font-bold text-slate-900 tabular-nums">
                            {formatMoney(quotePreview.quotedRate)}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Balanced 2-Column Footer: Left (Baht Text + Bank Info) / Right (Financial Totals) */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start pt-1">
                  <div className="sm:col-span-7 space-y-2.5">
                    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-[11px]">
                      <span className="text-slate-500 font-medium">จำนวนเงินตัวอักษร: </span>
                      <strong className="text-slate-900">
                        (
                        {numberToThaiBahtText(
                          previewDocMode === "IV"
                            ? quotePreview.quotedRate * 0.99
                            : quotePreview.quotedRate
                        )}
                        )
                      </strong>
                    </div>

                    {previewDocMode === "IV" && (
                      <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-[11px] space-y-0.5">
                        <div className="font-bold text-[#0f3d4c]">
                          ช่องทางโอนเงินชำระค่าบริการ (Bank Transfer)
                        </div>
                        <div className="text-slate-800 font-medium">
                          {state.companyProfile?.bankAccount ||
                            "ธ.กสิกรไทย (ตั้งค่าเลขบัญชีได้ที่เมนู ไอที & ระบบ)"}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          กรุณาส่งหลักฐานการโอนเงินพร้อมหนังสือรับรองหัก ณ ที่จ่าย 1% (50 ทวิ) มายังฝ่ายบัญชี
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="sm:col-span-5 rounded-lg border border-slate-200 overflow-hidden text-[11.5px]">
                    <div className="px-3.5 py-2 space-y-1.5 bg-white">
                      <div className="flex justify-between text-slate-600">
                        <span>รวมค่าบริการ (Subtotal)</span>
                        <span className="font-semibold text-slate-900 tabular-nums">
                          ฿{formatMoney(quotePreview.quotedRate)}
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-500">
                        <span>ภาษีมูลค่าเพิ่ม (VAT 0% ขนส่ง)</span>
                        <span className="tabular-nums">฿0.00</span>
                      </div>
                      {previewDocMode === "IV" && (
                        <div className="flex justify-between text-rose-700">
                          <span>หัก ณ ที่จ่าย 1% (50 ทวิ)</span>
                          <span className="tabular-nums">
                            −฿{formatMoney(quotePreview.quotedRate * 0.01)}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="px-3.5 py-2.5 bg-[#0f3d4c] text-white flex justify-between items-center">
                      <span className="text-xs font-bold">
                        {previewDocMode === "IV"
                          ? "ยอดโอนชำระสุทธิ"
                          : "ยอดรวมสุทธิ (THB)"}
                      </span>
                      <span className="text-sm font-black tabular-nums">
                        ฿
                        {formatMoney(
                          previewDocMode === "IV"
                            ? quotePreview.quotedRate * 0.99
                            : quotePreview.quotedRate
                        )}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Clean Terms & Conditions */}
                <div className="border-t border-slate-200 pt-3 text-[10.5px] text-slate-600 space-y-1 leading-relaxed">
                  <div className="font-bold text-slate-800 uppercase tracking-wider text-[10px]">
                    Terms & Conditions / เงื่อนไขการให้บริการและภาษี
                  </div>
                  <ol className="list-decimal pl-4 space-y-0.5">
                    <li>
                      ค่าขนส่งในประเทศได้รับยกเว้นภาษีมูลค่าเพิ่ม (VAT 0%) และหักภาษี ณ ที่จ่าย 1% (50 ทวิ)
                    </li>
                    <li>
                      อัตราข้างต้นไม่รวม Local Charge สายเรือ และค่าสำรองจ่ายหน้าท่า (Gate Charge, Lift on-off, ค่าชั่งตู้หนัก, ค่าผ่านท่า) ซึ่งเรียกเก็บตามใบเสร็จตัวจริง
                    </li>
                    {quotePreview.note && (
                      <li className="text-slate-800 font-medium">
                        หมายเหตุเพิ่มเติม: {quotePreview.note}
                      </li>
                    )}
                  </ol>
                </div>

                {/* Unified Executive 3-Column Signatures */}
                <CorporateSignatureBlock
                  slots={[
                    {
                      titleTh:
                        previewDocMode === "IV"
                          ? "ผู้รับวางบิล"
                          : "ยืนยันสั่งจ้าง",
                      titleEn:
                        previewDocMode === "IV"
                          ? "Received By"
                          : "Confirmed By",
                      position: "ผู้มีอำนาจลงนามฝ่ายลูกค้า",
                      companyStampLabel: `${quotePreview.companyName} (ประทับตรา)`,
                    },
                    {
                      titleTh:
                        previewDocMode === "IV" ? "ผู้จัดทำเอกสาร" : "ผู้เสนอราคา",
                      titleEn: "Prepared By",
                      signerName: quotePreview.ownerName || undefined,
                      position: "ฝ่ายขาย / Marketing",
                      dateText: formatThaiDate(quotePreview.createdAt),
                    },
                    {
                      titleTh: "ผู้อนุมัติ",
                      titleEn: "Authorized Signature",
                      position: "ผู้มีอำนาจลงนาม",
                      companyStampLabel: `${
                        state.companyProfile?.name || "Truck TMS Pro"
                      } (Company Stamp)`,
                    },
                  ]}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Company Historical Record Modal (ประวัติบริษัทย้อนหลังทั้งหมด) */}
      {companyHistoryData && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto print:hidden">
          <div className="bg-white rounded-2xl max-w-4xl w-full shadow-2xl overflow-hidden my-8 border border-slate-200">
            <div className="flex items-center justify-between px-5 py-4 bg-[#195c72] text-white">
              <div className="flex items-center gap-2.5">
                <History className="h-5 w-5" />
                <div>
                  <h2 className="text-base font-bold leading-tight">
                    ประวัติบริษัทย้อนหลัง: {companyHistoryData.name}
                  </h2>
                  <p className="text-[11px] text-cyan-100">
                    {companyHistoryData.master?.customerCode
                      ? `รหัสลูกค้า: ${companyHistoryData.master.customerCode} • `
                      : ""}
                    {companyHistoryData.master?.taxId
                      ? `Tax ID: ${companyHistoryData.master.taxId} • `
                      : ""}
                    เครดิตเทอม {companyHistoryData.master?.creditTermDays ?? 30} วัน
                    {companyHistoryData.master?.phone
                      ? ` • โทร ${companyHistoryData.master.phone}`
                      : ""}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHistoryCompany(null)}
                className="p-1.5 rounded-lg hover:bg-white/15"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 space-y-5 max-h-[78vh] overflow-y-auto">
              {/* Summary KPIs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <div className="text-[11px] text-slate-500">ใบเสนอราคาที่เคยออก</div>
                  <div className="text-xl font-bold text-slate-900">
                    {companyHistoryData.companyLeads.length} ใบ
                  </div>
                </div>
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
                  <div className="text-[11px] text-emerald-700">ปิดดีลสำเร็จ (Win Rate)</div>
                  <div className="text-xl font-bold text-emerald-800">
                    {companyHistoryData.wonCount} ดีล ({companyHistoryData.winRate}%)
                  </div>
                </div>
                <div className="rounded-xl bg-cyan-50 border border-cyan-200 p-3">
                  <div className="text-[11px] text-cyan-700">งานวิ่งจริง (Bookings)</div>
                  <div className="text-xl font-bold text-cyan-900">
                    {companyHistoryData.companyJobs.length} ใบจอง
                  </div>
                </div>
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3">
                  <div className="text-[11px] text-amber-700">ยอดงานวิ่งจริงสะสม</div>
                  <div className="text-xl font-bold text-amber-900">
                    ฿{formatMoney(companyHistoryData.totalJobValue)}
                  </div>
                </div>
              </div>

              {/* Past Quotations */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  1. ประวัติใบเสนอราคา & เรทที่เคยเสนอ ({companyHistoryData.companyLeads.length})
                </h3>
                {companyHistoryData.companyLeads.length === 0 ? (
                  <div className="text-xs text-slate-400 italic">ยังไม่มีใบเสนอราคา</div>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                    {companyHistoryData.companyLeads.map((ql) => (
                      <div
                        key={ql.id}
                        className="p-3 flex items-center justify-between gap-3 flex-wrap hover:bg-slate-50 text-xs"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono font-bold text-slate-800">
                              {ql.quoteNo}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                              {ql.stage}
                            </span>
                            <span className="text-slate-400">
                              วันที่ {formatThaiDate(ql.createdAt)}
                            </span>
                            {ql.ownerName && (
                              <span className="text-slate-500">• {ql.ownerName}</span>
                            )}
                          </div>
                          <div className="text-slate-600">
                            {ql.jobType} • {ql.pickupYard || "—"} →{" "}
                            {ql.loadingPlace || "—"} → {ql.returnYard || "—"} (
                            {ql.containerSpec || "—"})
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="text-right">
                            <div className="font-bold text-[#195c72]">
                              ฿{formatMoney(ql.quotedRate)} / เที่ยว
                            </div>
                            <div className="text-[10px] text-slate-400">
                              ประมาณ {ql.monthlyVolume || 1} เที่ยว/เดือน
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setHistoryCompany(null);
                              setPreviewDocMode("QT");
                              setQuotePreview(ql);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[#195c72] text-white text-[11px] font-semibold"
                          >
                            เปิด QT
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setHistoryCompany(null);
                              setPreviewDocMode("IV");
                              setQuotePreview(ql);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold"
                          >
                            เปิด IV
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Past Actual Bookings */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  2. ประวัติใบจอง / งานวิ่งจริงที่ผ่านมา ({companyHistoryData.companyJobs.length})
                </h3>
                {companyHistoryData.companyJobs.length === 0 ? (
                  <div className="text-xs text-slate-400 italic">ยังไม่มีใบจองวิ่งงานจริงในระบบ</div>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                    {companyHistoryData.companyJobs.map((jb) => (
                      <div
                        key={jb.id}
                        className="p-3 flex items-center justify-between gap-3 flex-wrap hover:bg-slate-50 text-xs"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <Link
                              href={`/bookings/${encodeURIComponent(jb.id)}`}
                              className="font-mono font-bold text-[#195c72] hover:underline"
                            >
                              {jb.id}
                            </Link>
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                              {jb.jobType || "ขนส่ง"}
                            </span>
                            {jb.cancelled ? (
                              <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-700 font-bold">
                                ยกเลิกแล้ว
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold">
                                {jb.billingStatus || "ยังไม่วางบิล"}
                              </span>
                            )}
                            {jb.plannedPickup && (
                              <span className="text-slate-400">
                                วันวิ่ง {formatThaiDate(jb.plannedPickup)}
                              </span>
                            )}
                          </div>
                          <div className="text-slate-600">
                            {jb.pickupYard || "—"} → {jb.returnYard || "—"} • {jb.quantity} ตู้
                          </div>
                        </div>
                        <div className="font-bold text-slate-800">
                          ฿{formatMoney(Number(jb.freightRate || 0) * Number(jb.quantity || 1))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Combined Activity Timeline */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  3. ประวัติการโทร / LINE / เข้าพบทั้งหมด ({companyHistoryData.allActivities.length})
                </h3>
                {companyHistoryData.allActivities.length === 0 ? (
                  <div className="text-xs text-slate-400 italic">ยังไม่มีบันทึกการติดตามลูกค้า</div>
                ) : (
                  <div className="space-y-1.5">
                    {companyHistoryData.allActivities.map((a) => (
                      <div
                        key={a.id}
                        className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs flex items-start justify-between gap-2"
                      >
                        <div>
                          <span className="font-bold text-[#195c72] mr-1.5">
                            [{a.channel}]
                          </span>
                          <span className="text-slate-800">{a.note}</span>
                          <span className="ml-2 text-[10px] font-mono text-slate-400">
                            ({a.quoteNo})
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-500 whitespace-nowrap">
                          {formatThaiDate(a.timestamp)} • {a.by}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Company Attached Documents Vault */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  4. ประวัติเอกสารแนบของบริษัทนี้ (POD / EIR / ใบวางบิล / 50 ทวิ) ({companyHistoryData.companyDocs.length})
                </h3>
                {companyHistoryData.companyDocs.length === 0 ? (
                  <div className="text-xs text-slate-400 italic">
                    ยังไม่มีไฟล์เอกสารแนบในระบบ
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                    {companyHistoryData.companyDocs.map((d) => (
                      <div
                        key={d.id}
                        className="p-2.5 flex items-center justify-between gap-2 flex-wrap text-xs"
                      >
                        <div>
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[10px] mr-1.5">
                            {d.category}
                          </span>
                          <span className="font-semibold text-slate-800">
                            {d.docNo || d.title}
                          </span>
                          <span className="text-slate-400 ml-1.5">
                            ({d.bookingId}
                            {d.billingNoteNo ? ` • ${d.billingNoteNo}` : ""})
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-slate-500">
                            {formatThaiDate(d.docDate || d.uploadedAt)}
                          </span>
                          {d.fileDataUrl && (
                            <a
                              href={d.fileDataUrl}
                              download={d.fileName || `${d.docNo || d.title}.png`}
                              className="px-2 py-0.5 rounded bg-amber-500 text-white text-[10px] font-bold"
                            >
                              ดาวน์โหลด
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Sales Manager Handover Modal (โอน / ส่งต่อลูกค้าให้คนในทีม) */}
      {handoverTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 print:hidden">
          <form
            onSubmit={handleConfirmHandover}
            className="bg-white rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden border border-slate-200"
          >
            <div className="flex items-center justify-between px-5 py-4 bg-[#195c72] text-white">
              <div className="flex items-center gap-2">
                <ArrowLeftRight className="h-5 w-5" />
                <div>
                  <h2 className="text-sm font-bold">
                    โอน / ส่งต่อลูกค้าให้คนในทีมดูแลต่อ
                  </h2>
                  <p className="text-[11px] text-cyan-100">
                    {handoverTarget.companyName} (จำนวน {handoverTarget.leadIds.length} ดีล)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHandoverTarget(null)}
                className="p-1 rounded-lg hover:bg-white/15"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <div className="text-slate-500">ผู้ดูแลปัจจุบัน</div>
                <div className="font-bold text-slate-900 mt-0.5">
                  {handoverTarget.currentOwner}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  เลือกเซลล์ผู้รับช่วงต่อ *
                </label>
                <select
                  required
                  value={handoverNewOwner}
                  onChange={(e) => setHandoverNewOwner(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold"
                >
                  <option value="">— เลือกพนักงานในทีม —</option>
                  {ownerFilterOptions.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    รูปแบบการโอน
                  </label>
                  <select
                    value={handoverMode}
                    onChange={(e) =>
                      setHandoverMode(
                        e.target.value as
                          | "โอนถาวร (เปลี่ยนผู้ดูแลหลัก)"
                          | "ฝากดูแลชั่วคราว (ช่วงลางาน)"
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                  >
                    <option value="โอนถาวร (เปลี่ยนผู้ดูแลหลัก)">
                      โอนถาวร (เปลี่ยนผู้ดูแลหลัก)
                    </option>
                    <option value="ฝากดูแลชั่วคราว (ช่วงลางาน)">
                      ฝากดูแลชั่วคราว (ช่วงลางาน)
                    </option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    กติกาค่าคอมมิชชัน
                  </label>
                  <select
                    value={handoverCommRule}
                    onChange={(e) =>
                      setHandoverCommRule(
                        e.target.value as
                          | "ยกให้ผู้รับช่วงต่อ 100%"
                          | "แบ่งค่าคอมฯ 50:50"
                          | "ดีลเดิมเป็นของคนเดิม (คนใหม่ดูแลงานใหม่)"
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                  >
                    <option value="ยกให้ผู้รับช่วงต่อ 100%">
                      ยกให้ผู้รับช่วงต่อ 100%
                    </option>
                    <option value="แบ่งค่าคอมฯ 50:50">แบ่งค่าคอมฯ 50:50</option>
                    <option value="ดีลเดิมเป็นของคนเดิม (คนใหม่ดูแลงานใหม่)">
                      ดีลเดิมเป็นของคนเดิม (คนใหม่ดูแลงานใหม่)
                    </option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  เหตุผล / โน้ตส่งมอบงานให้คนใหม่ * (บันทึกเข้าประวัติอัตโนมัติ)
                </label>
                <textarea
                  rows={3}
                  required
                  value={handoverNote}
                  onChange={(e) => setHandoverNote(e.target.value)}
                  placeholder="เช่น เซลล์ก้องลาพักร้อน ฝากตามใบเสนอราคา QT-001 และนัดส่งเรท 40'RF ให้คุณสมชาย"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setHandoverTarget(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-semibold"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#195c72] hover:bg-[#134758] text-white font-bold"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  ยืนยันโอน & แจ้งเตือนผู้รับช่วงต่อ
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
