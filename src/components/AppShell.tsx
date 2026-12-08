"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Truck,
  ClipboardList,
  PlusCircle,
  BarChart3,
  Printer,
  Users,
  Building2,
  MapPin,
  Warehouse,
  Anchor,
  Menu,
  X,
  Cloud,
  HardDrive,
  CheckCircle2,
  RotateCcw,
  Sparkles,
  Smartphone,
  FolderOpen,
  Briefcase,
  Fuel,
  History,
  Server,
  Shield,
  Lock,
  Bell,
  AlertTriangle,
  Search,
  Sun,
  Moon,
  BookOpen,
  Type,
  Layers,
  LogIn,
  User,
  FileText,
  ChevronDown,
  ChevronRight,
  Share2,
  PanelLeftClose,
  PanelLeftOpen,
  Clock,
  MessageSquarePlus,
  Copy,
  Box,
  Wrench,
} from "lucide-react";
import { useTMS } from "./TMSProvider";
import { CommandPalette } from "./CommandPalette";
import { PortalLoginModal } from "./PortalLoginModal";
import { canAccessPath } from "@/lib/permissions";
import {
  DEPARTMENT_ROLES,
  MASTER_CATALOG,
  type DepartmentRole,
  type MasterKind,
} from "@/types/tms";

const masterIcons: Record<MasterKind, React.ReactNode> = {
  drivers: <Users className="h-4 w-4" />,
  vehicles: <Truck className="h-4 w-4" />,
  containers: <Box className="h-4 w-4" />,
  customers: <Building2 className="h-4 w-4" />,
  loading: <MapPin className="h-4 w-4" />,
  pickup: <Warehouse className="h-4 w-4" />,
  returns: <Anchor className="h-4 w-4" />,
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    mode,
    syncing,
    toast,
    activeRole,
    setActiveRole,
    resetDemoData,
    alerts,
    activePopups,
    dismissPopup,
    markAllAlertsRead,
    pushAlert,
    moduleVisibility,
  } = useTMS();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("truck-tms-sidebar-open");
      if (saved === "0") setDesktopSidebarOpen(false);
    } catch {
      // ignore
    }
  }, []);

  const toggleDesktopSidebar = () => {
    setDesktopSidebarOpen((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("truck-tms-sidebar-open", next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  };
  const [bellOpen, setBellOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [startupMode, setStartupMode] = useState(false);
  const [themeMode, setThemeMode] = useState<"light" | "warm" | "dark">("light");
  const [fontMode, setFontMode] = useState<"normal" | "large" | "xlarge">("normal");
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [mastersExpanded, setMastersExpanded] = useState(false);
  const [salesTab, setSalesTab] = useState<string>("pipeline");
  const [shareOpen, setShareOpen] = useState(false);
  const [shareRole, setShareRole] = useState<DepartmentRole>("sales");
  const [shareDays, setShareDays] = useState<number>(2);
  const [shareCopied, setShareCopied] = useState(false);
  const [linkExpiresAt, setLinkExpiresAt] = useState<number | null>(null);
  const [linkExpired, setLinkExpired] = useState(false);
  const [roleLocked, setRoleLocked] = useState(false);

  // Floating Tester Feedback Widget (for mobile/LINE UAT review across all departments)
  const [fbOpen, setFbOpen] = useState(false);
  const [fbCategory, setFbCategory] = useState<
    "สิ่งที่ขาด / อยากเพิ่ม" | "ใช้งานยาก / เกะกะ" | "ข้อมูลผิด / บัค" | "อื่นๆ"
  >("สิ่งที่ขาด / อยากเพิ่ม");
  const [fbAuthor, setFbAuthor] = useState("");
  const [fbNote, setFbNote] = useState("");
  const [fbCopied, setFbCopied] = useState(false);
  const [fbList, setFbList] = useState<
    Array<{
      id: string;
      page: string;
      role: string;
      category: string;
      author: string;
      note: string;
      at: string;
    }>
  >([]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("tms-tester-feedback-v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setFbList(parsed);
      }
    } catch {
      // ignore
    }
  }, []);

  const saveFbList = (next: typeof fbList) => {
    setFbList(next);
    try {
      window.localStorage.setItem("tms-tester-feedback-v1", JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleAddFeedback = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbNote.trim()) return;
    const entry = {
      id: `FB-${Date.now().toString().slice(-4)}`,
      page: pathname,
      role: DEPARTMENT_ROLES[activeRole]?.label || activeRole,
      category: fbCategory,
      author: fbAuthor.trim() || "ผู้ทดสอบระบบ",
      note: fbNote.trim(),
      at: new Date().toLocaleString("th-TH", {
        dateStyle: "short",
        timeStyle: "short",
      }),
    };
    saveFbList([entry, ...fbList]);
    setFbNote("");
    setFbCopied(false);
  };

  const handleCopyAllFeedback = async () => {
    if (fbList.length === 0) return;
    const lines = [
      `📝 สรุปฟีดแบ็กจากการทดสอบ Truck TMS Pro (${fbList.length} ข้อ)`,
      `--------------------------------`,
      ...fbList.map(
        (f, i) =>
          `${i + 1}. [${f.category}] หน้า ${f.page} (${f.role})\n   - ${f.note} (โดย ${f.author} • ${f.at})`
      ),
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setFbCopied(true);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    const syncTab = () => {
      const t = new URLSearchParams(window.location.search).get("tab") || "pipeline";
      setSalesTab(t);
    };
    syncTab();
    const onCustom = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (detail) setSalesTab(detail);
    };
    window.addEventListener("tms-sales-tab-change", onCustom);
    window.addEventListener("popstate", syncTab);
    return () => {
      window.removeEventListener("tms-sales-tab-change", onCustom);
      window.removeEventListener("popstate", syncTab);
    };
  }, [pathname]);

  const toggleGroup = (title: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [title]: !prev[title] }));
  };

  // Role-Aware Smart Alerts (Never disturb unrelated departments!)
  const roleAlerts = alerts.filter(
    (a) => !a.targetRoles || a.targetRoles.includes(activeRole)
  );
  const rolePopups = activePopups.filter(
    (p) => !p.targetRoles || p.targetRoles.includes(activeRole)
  );
  const unreadCount = roleAlerts.filter((a) => !a.read).length;

  // Load theme/font/startup preferences, ?role= deep-link & bind Cmd+K / Ctrl+K shortcut
  useEffect(() => {
    if (typeof window === "undefined") return;
    const urlParams = new URLSearchParams(window.location.search);
    const roleParam = urlParams.get("role") as DepartmentRole | null;
    if (roleParam && roleParam in DEPARTMENT_ROLES) {
      setActiveRole(roleParam);
    }
    // Expiring Temporary Share Link Gate (?exp=<unix_ms>&lock=1)
    const expParam = urlParams.get("exp");
    const lockParam = urlParams.get("lock");
    const storedExp = window.sessionStorage.getItem("tms-share-exp");
    const storedLock = window.sessionStorage.getItem("tms-role-lock");
    const effectiveExp = expParam ? Number(expParam) : storedExp ? Number(storedExp) : null;
    if (effectiveExp && Number.isFinite(effectiveExp)) {
      if (expParam) window.sessionStorage.setItem("tms-share-exp", String(effectiveExp));
      setLinkExpiresAt(effectiveExp);
      if (Date.now() > effectiveExp) {
        setLinkExpired(true);
      }
    }
    if (lockParam === "1" || storedLock === "1") {
      if (lockParam === "1") window.sessionStorage.setItem("tms-role-lock", "1");
      setRoleLocked(true);
    }
    const savedTheme = window.localStorage.getItem("tms-theme") as
      | "light"
      | "warm"
      | "dark"
      | null;
    const savedFont = window.localStorage.getItem("tms-font") as
      | "normal"
      | "large"
      | "xlarge"
      | null;
    const savedStartup = window.localStorage.getItem("tms-startup-mode");
    if (savedTheme) {
      setThemeMode(savedTheme);
      document.documentElement.setAttribute("data-theme", savedTheme);
    }
    if (savedFont) {
      setFontMode(savedFont);
      document.documentElement.setAttribute("data-font", savedFont);
    }
    if (savedStartup === "1") setStartupMode(true);

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((p) => !p);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const cycleTheme = () => {
    const order: Array<"light" | "warm" | "dark"> = ["light", "warm", "dark"];
    const next = order[(order.indexOf(themeMode) + 1) % order.length];
    setThemeMode(next);
    document.documentElement.setAttribute("data-theme", next);
    try {
      window.localStorage.setItem("tms-theme", next);
    } catch {
      // ignore
    }
  };

  const cycleFont = () => {
    const order: Array<"normal" | "large" | "xlarge"> = [
      "normal",
      "large",
      "xlarge",
    ];
    const next = order[(order.indexOf(fontMode) + 1) % order.length];
    setFontMode(next);
    document.documentElement.setAttribute("data-font", next);
    try {
      window.localStorage.setItem("tms-font", next);
    } catch {
      // ignore
    }
  };

  const toggleStartupMode = () => {
    setStartupMode((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("tms-startup-mode", next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  };

  const roleKeys = Object.keys(DEPARTMENT_ROLES) as DepartmentRole[];

  const departmentGroups: Array<{
    title: string;
    defaultCollapsedForAdmin?: boolean;
    roles: DepartmentRole[];
    items: Array<{
      href: string;
      label: string;
      icon: React.ReactNode;
      active: boolean;
      roles?: DepartmentRole[];
    }>;
  }> = [
    {
      title: "1. สายพานงานรายวัน (Daily Flow)",
      roles: ["admin", "sales", "dispatch", "accounting", "hr"],
      items: [
        {
          href: "/sales",
          label: "① งานขาย & ใบเสนอราคา",
          icon: <Briefcase className="h-4 w-4 shrink-0" />,
          active: pathname === "/sales",
          roles: ["admin", "sales"],
        },
        {
          href: "/bookings/new",
          label: "② เปิดบุ๊กกิ้ง / แจ้งขอรถ",
          icon: <PlusCircle className="h-4 w-4 shrink-0" />,
          active: pathname === "/bookings/new",
          roles: ["admin", "sales", "dispatch"],
        },
        {
          href: "/dispatch",
          label: "③ จัดคิวรถ & จ๊อบงาน",
          icon: <Sparkles className="h-4 w-4 shrink-0" />,
          active: pathname === "/dispatch",
          roles: ["admin", "dispatch"],
        },
        {
          href: "/shore",
          label: "⚓ จัดการค่าชอ (Shore)",
          icon: <Anchor className="h-4 w-4 shrink-0" />,
          active: pathname === "/shore",
          roles: ["admin", "dispatch", "accounting", "sales"],
        },
        {
          href: "/fleet",
          label: "③.5 ปฏิทินคิวรถ 7 วัน",
          icon: <Truck className="h-4 w-4 shrink-0" />,
          active: pathname === "/fleet",
          roles: ["admin", "dispatch", "fleet_fuel", "accounting"],
        },
        {
          href: "/fleet?tab=MAINTENANCE",
          label: "🔧 ห้องซ่อม & แจ้งซ่อมรถ",
          icon: <Wrench className="h-4 w-4 shrink-0" />,
          active: false,
          roles: ["admin", "fleet_fuel", "dispatch", "accounting"],
        },
        {
          href: "/fleet?tab=INVENTORY",
          label: "📦 คลังยาง & อะไหล่รถ",
          icon: <Box className="h-4 w-4 shrink-0" />,
          active: false,
          roles: ["admin", "fleet_fuel", "accounting"],
        },
        {
          href: "/daily-expenses",
          label: "💵 ค่าใช้จ่ายรายวัน & เงินสดย่อย",
          icon: <FileText className="h-4 w-4 shrink-0" />,
          active: pathname === "/daily-expenses",
          roles: ["admin", "accounting"],
        },
        {
          href: "/print",
          label: "④ ใบแจ้งขอรถ / Jobwork (A4)",
          icon: <Printer className="h-4 w-4 shrink-0" />,
          active: pathname === "/print",
          roles: ["admin", "sales", "dispatch"],
        },
        {
          href: "/accounting",
          label: "⑤ บัญชี & คลังเอกสาร",
          icon: <FolderOpen className="h-4 w-4 shrink-0" />,
          active: pathname === "/accounting",
          roles: ["admin", "accounting"],
        },
        ...(moduleVisibility.ocrScanner
          ? [
              {
                href: "/accounting/ocr",
                label: "ตรวจบิล OCR",
                icon: <CheckCircle2 className="h-4 w-4 shrink-0" />,
                active: pathname === "/accounting/ocr",
                roles: ["admin", "accounting"] as DepartmentRole[],
              },
            ]
          : []),
        {
          href: "/payroll",
          label: "⑥ ค่าเที่ยว & เงินเดือน",
          icon: <Users className="h-4 w-4 shrink-0" />,
          active: pathname === "/payroll",
          roles: ["admin", "accounting", "hr"],
        },
        {
          href: "/",
          label: "⑦ ภาพรวมติดตามงาน",
          icon: <ClipboardList className="h-4 w-4 shrink-0" />,
          active: pathname === "/" || pathname.startsWith("/bookings/BK-"),
          roles: ["admin", "sales", "dispatch", "accounting"],
        },
        {
          href: "/reports",
          label: "⑧ รายงาน & Export Excel",
          icon: <BarChart3 className="h-4 w-4 shrink-0" />,
          active: pathname === "/reports",
          roles: ["admin", "accounting"],
        },
      ],
    },
    {
      title: "2. เครื่องมือช่วยคิด (Tools)",
      roles: ["admin", "sales", "dispatch", "fleet_fuel", "accounting"],
      items: [
        {
          href: "/fuel-pricing",
          label: "คำนวณน้ำมัน & ตั้งราคา",
          icon: <Fuel className="h-4 w-4 shrink-0" />,
          active: pathname === "/fuel-pricing",
          roles: ["admin", "sales", "dispatch", "fleet_fuel", "accounting"],
        },
      ],
    },
    {
      title: "3. ประวัติรถ & HR",
      defaultCollapsedForAdmin: true,
      roles: ["admin", "dispatch", "fleet_fuel", "hr"],
      items: [
        {
          href: "/history",
          label: "ประวัติรถ & คนขับ (360°)",
          icon: <History className="h-4 w-4 shrink-0" />,
          active: pathname === "/history",
          roles: ["admin", "dispatch", "fleet_fuel", "hr"],
        },
        {
          href: "/masters/drivers",
          label: "ฐานข้อมูล พขร. (HR)",
          icon: <Users className="h-4 w-4 shrink-0" />,
          active: pathname === "/masters/drivers",
          roles: ["admin", "hr", "dispatch"],
        },
      ],
    },
    {
      title: "4. ออฟฟิศ & ระบบ (Office / IT)",
      defaultCollapsedForAdmin: true,
      roles: ["admin", "sales", "dispatch", "fleet_fuel", "accounting", "hr", "it"],
      items: [
        {
          href: "/my-portal",
          label: "พื้นที่ส่วนตัวพนักงาน",
          icon: <User className="h-4 w-4 shrink-0" />,
          active: pathname === "/my-portal",
          roles: ["admin", "sales", "dispatch", "fleet_fuel", "accounting", "hr", "it"],
        },
        {
          href: "/requests",
          label: "กล่องคำขอข้ามแผนก",
          icon: <Bell className="h-4 w-4 shrink-0" />,
          active: pathname === "/requests",
          roles: ["admin", "sales", "dispatch", "fleet_fuel", "accounting", "hr", "it"],
        },
        {
          href: "/it",
          label: "IT • ผู้ใช้งาน & Backup",
          icon: <Server className="h-4 w-4 shrink-0" />,
          active: pathname === "/it",
          roles: ["admin", "it"],
        },
      ],
    },
  ];

  const STARTUP_CORE_PATHS = new Set([
    "/",
    "/bookings/new",
    "/dispatch",
    "/print",
    "/driver",
    "/accounting",
    "/payroll",
    "/sales",
    "/sales?tab=dashboard",
    "/sales?tab=documents",
    "/sales?tab=team",
    "/fuel-pricing",
    "/my-portal",
    "/masters/drivers",
    "/it",
  ]);

  const visibleGroups = departmentGroups
    .map((g) => ({
      ...g,
      items: g.items.filter(
        (i) =>
          (!i.roles || i.roles.includes(activeRole)) &&
          (!startupMode || STARTUP_CORE_PATHS.has(i.href))
      ),
    }))
    .filter((g) => g.items.length > 0);

  const allowedMastersByRole: Record<DepartmentRole, MasterKind[]> = {
    admin: ["drivers", "vehicles", "customers", "loading", "pickup", "returns"],
    sales: ["customers", "loading", "pickup", "returns"],
    dispatch: ["drivers", "vehicles", "customers", "loading", "pickup", "returns"],
    fleet_fuel: ["vehicles"],
    accounting: ["customers", "drivers"],
    hr: ["drivers"],
    it: [],
    driver: [],
  };
  const visibleMasters = allowedMastersByRole[activeRole] || [];
  const hasRouteAccess = canAccessPath(activeRole, pathname);

  const masterKinds = Object.keys(MASTER_CATALOG) as MasterKind[];
  const isDriverApp = pathname.startsWith("/driver");
  const isPublicTrack = pathname.startsWith("/track/");

  // Expiring Temporary Share Link Lock Screen
  if (linkExpired) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-7 text-center shadow-lg space-y-3">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
            <Clock className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-bold text-slate-900">
            ลิงก์ทดสอบชั่วคราวนี้หมดอายุแล้ว
          </h1>
          <p className="text-sm text-slate-600">
            ลิงก์สำหรับดูตัวอย่างระบบถูกตั้งเวลาไว้ชั่วคราวและครบกำหนดแล้ว
            กรุณาขอลิงก์เวอร์ชันล่าสุดจากผู้ดูแลระบบครับ
          </p>
          {linkExpiresAt && (
            <div className="text-xs text-slate-400">
              หมดอายุเมื่อ:{" "}
              {new Date(linkExpiresAt).toLocaleString("th-TH", {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Standalone Customer Live Tracking Portal (zero office sidebar or internal financials)
  if (isPublicTrack) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <main className="w-full max-w-4xl mx-auto px-4 py-6 pb-14">
          {children}
        </main>
      </div>
    );
  }

  // Standalone Mobile Driver App Shell (no office sidebar or financial menus)
  if (isDriverApp) {
    return (
      <div className="min-h-screen bg-slate-100 text-slate-900">
        <main className="w-full max-w-xl mx-auto px-3.5 py-4 pb-12">
          {children}
        </main>
        {toast && (
          <div
            role="status"
            className="no-print fixed bottom-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-4 py-3 rounded-xl bg-slate-900 text-white text-sm font-medium shadow-lg border border-slate-700 max-w-[calc(100vw-2rem)]"
          >
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>{toast}</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-[var(--tms-bg-canvas)] text-slate-900">
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/50 md:hidden no-print"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`no-print fixed md:sticky top-0 left-0 z-40 h-screen w-60 lg:w-56 xl:w-60 shrink-0 bg-[#102336] text-slate-200 flex flex-col transition-transform duration-200 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        } ${!desktopSidebarOpen ? "md:hidden" : ""}`}
      >
        <div className="flex items-center justify-between px-5 py-5 border-b border-slate-800/80">
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2.5"
          >
            <div className="h-9 w-9 rounded-lg bg-cyan-500/20 border border-cyan-400/30 flex items-center justify-center text-cyan-300">
              <Truck className="h-5 w-5" />
            </div>
            <div>
              <div className="font-bold text-white leading-tight text-base">
                Truck TMS Pro
              </div>
              <div className="text-[11px] text-slate-400">
                ระบบงานขนส่งรถหัวลาก
              </div>
            </div>
          </Link>
          <button
            type="button"
            className="md:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            onClick={() => setMobileOpen(false)}
            aria-label="ปิดเมนู"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-4">
          {visibleGroups.map((group) => {
            const hasActiveChild = group.items.some((i) => i.active);
            const explicitState = collapsedGroups[group.title];
            const isCollapsed =
              explicitState !== undefined
                ? explicitState
                : Boolean(
                    activeRole === "admin" &&
                      group.defaultCollapsedForAdmin &&
                      !hasActiveChild
                  );
            return (
              <div key={group.title} className="space-y-0.5">
                <button
                  type="button"
                  onClick={() =>
                    setCollapsedGroups((prev) => ({
                      ...prev,
                      [group.title]: !isCollapsed,
                    }))
                  }
                  className="w-full flex items-center justify-between px-3 py-1.5 rounded-md text-[11px] font-semibold tracking-wide text-slate-400 hover:text-slate-100 hover:bg-white/5 transition-colors"
                >
                  <span>{group.title}</span>
                  <span className="inline-flex items-center gap-1.5">
                    {isCollapsed && (
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-white/10 text-slate-300">
                        {group.items.length}
                      </span>
                    )}
                    {isCollapsed ? (
                      <ChevronRight className="h-3.5 w-3.5 opacity-70" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 opacity-70" />
                    )}
                  </span>
                </button>
                {!isCollapsed &&
                  group.items.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13.5px] transition-colors ${
                        item.active
                          ? "bg-[#0f5e78] text-white font-semibold border-l-2 border-cyan-300"
                          : "text-slate-300 font-medium hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      {item.icon}
                      <span className="truncate">{item.label}</span>
                    </Link>
                  ))}
              </div>
            );
          })}

          {visibleMasters.length > 0 && (
            <div className="space-y-1 pt-2 border-t border-slate-800/80">
              <button
                type="button"
                onClick={() => setMastersExpanded((v) => !v)}
                className="w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 transition-colors"
              >
                <span>
                  ฐานข้อมูลกลาง ({visibleMasters.length})
                </span>
                {mastersExpanded || pathname.startsWith("/masters/") ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
              </button>
              {(mastersExpanded || pathname.startsWith("/masters/")) &&
                visibleMasters.map((kind) => {
                  const href = `/masters/${kind}`;
                  const active = pathname === href;
                  return (
                    <Link
                      key={kind}
                      href={href}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors ${
                        active
                          ? "bg-slate-700/90 text-white font-medium"
                          : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
                      }`}
                    >
                      {masterIcons[kind]}
                      <span>{MASTER_CATALOG[kind].title}</span>
                    </Link>
                  );
                })}
            </div>
          )}
        </nav>

        <div className="p-2.5 border-t border-slate-800/80 space-y-1.5">
          {!roleLocked && (
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={toggleStartupMode}
                className={`flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                  startupMode
                    ? "bg-emerald-600/20 text-emerald-300 border border-emerald-500/30"
                    : "bg-white/5 text-slate-300 hover:bg-white/10"
                }`}
                title="สลับระหว่างโหมดเริ่มต้น (10 เมนูหลัก) กับโหมดเต็มระบบ"
              >
                <Layers className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{startupMode ? "โหมด 10 เมนู" : "เต็มระบบ"}</span>
              </button>

              <button
                type="button"
                onClick={() => setLoginOpen(true)}
                className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 text-[11px] font-semibold border border-cyan-400/20 transition-colors"
              >
                <LogIn className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">ล็อกอิน 8 แผนก</span>
              </button>
            </div>
          )}

          {activeRole === "admin" && (
            <button
              type="button"
              onClick={() => {
                setShareCopied(false);
                setShareOpen(true);
              }}
              className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-[11px] font-semibold border border-amber-400/25 transition-colors"
            >
              <Share2 className="h-3.5 w-3.5 shrink-0" />
              <span>แชร์ลิงก์ทดสอบชั่วคราว</span>
            </button>
          )}

          <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-900/60 text-[11px]">
            <span className="flex items-center gap-1.5 text-slate-300 min-w-0 truncate">
              {mode === "supabase" ? (
                <>
                  <Cloud className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  <span>Cloud</span>
                </>
              ) : (
                <>
                  <HardDrive className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                  <span>Local</span>
                </>
              )}
              <span className="text-slate-500">•</span>
              <span className="text-slate-400 truncate">
                {syncing ? "กำลังบันทึก..." : "พร้อมใช้"}
              </span>
            </span>
            {mode === "local" && (
              <button
                type="button"
                onClick={() => {
                  if (confirm("ต้องการรีเซ็ตข้อมูลตัวอย่างกลับเป็นค่าเริ่มต้นใช่ไหม?")) {
                    resetDemoData();
                  }
                }}
                title="รีเซ็ตข้อมูลตัวอย่าง"
                className="shrink-0 p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {linkExpiresAt && !linkExpired && (
          <div className="no-print bg-amber-50 border-b border-amber-200 px-4 py-1.5 text-center text-[11px] font-semibold text-amber-900 flex items-center justify-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-amber-600 shrink-0" />
            <span>
              ลิงก์ทดสอบชั่วคราว • ใช้งานได้ถึง{" "}
              {new Date(linkExpiresAt).toLocaleString("th-TH", {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </span>
          </div>
        )}
        <header className="no-print sticky top-0 z-20 min-h-[56px] py-2 bg-white border-b border-slate-200 px-3 sm:px-4 lg:px-6 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3 shrink-0 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="เปิดเมนู"
              className="md:hidden shrink-0 inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs sm:text-sm font-medium hover:bg-slate-50"
            >
              <Menu className="h-4 w-4" />
              <span className="hidden sm:inline">เมนู</span>
            </button>
            <button
              type="button"
              onClick={toggleDesktopSidebar}
              aria-label={desktopSidebarOpen ? "ย่อเมนูซ้ายเพื่อขยายเต็มจอ" : "แสดงเมนูซ้าย"}
              title={desktopSidebarOpen ? "ซ่อนเมนูซ้าย (ดูเต็มจอ)" : "แสดงเมนูซ้าย"}
              className="hidden md:inline-flex shrink-0 items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50"
            >
              {desktopSidebarOpen ? (
                <PanelLeftClose className="h-4 w-4 text-slate-500" />
              ) : (
                <PanelLeftOpen className="h-4 w-4 text-[#195c72]" />
              )}
              <span className="hidden 2xl:inline">
                {desktopSidebarOpen ? "เต็มจอ" : "แสดงเมนู"}
              </span>
            </button>
            <span className="hidden sm:inline md:hidden font-bold text-slate-800 text-sm truncate">
              Truck TMS
            </span>
            <span className="hidden xl:inline font-semibold text-slate-800 text-sm xl:text-base truncate">
              ระบบบริหารและติดตามงานขนส่งตู้คอนเทนเนอร์
            </span>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            {/* Global Search Cmd+K Button */}
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              aria-label="ค้นหาด่วน"
              className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-2 sm:py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs text-slate-600"
              title="ค้นหาด่วน (Ctrl+K)"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">ค้นหา</span>
              <span className="hidden xl:inline font-mono text-[10px] px-1 rounded bg-white border border-slate-200 text-slate-500">
                Ctrl+K
              </span>
            </button>

            {/* 3 Eye-Care Themes Switcher */}
            <button
              type="button"
              onClick={cycleTheme}
              aria-label="สลับโหมดถนอมสายตา"
              className="hidden sm:inline-flex shrink-0 items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs text-slate-700"
              title="สลับโหมดถนอมสายตา (สว่าง / กระดาษอุ่น / กะดึก)"
            >
              {themeMode === "light" ? (
                <Sun className="h-3.5 w-3.5 text-amber-500" />
              ) : themeMode === "warm" ? (
                <BookOpen className="h-3.5 w-3.5 text-amber-700" />
              ) : (
                <Moon className="h-3.5 w-3.5 text-cyan-400" />
              )}
              <span className="hidden xl:inline text-[11px] font-medium">
                {themeMode === "light"
                  ? "สว่าง"
                  : themeMode === "warm"
                  ? "กระดาษอุ่น"
                  : "กะดึก"}
              </span>
            </button>

            {/* 3 Font Sizes Switcher */}
            <button
              type="button"
              onClick={cycleFont}
              className="hidden sm:inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
              title="ปรับขนาดตัวอักษร (ปกติ / ใหญ่ / ใหญ่พิเศษ)"
            >
              <Type className="h-3.5 w-3.5 text-slate-500" />
              <span className="text-[11px]">
                {fontMode === "normal" ? "ก" : fontMode === "large" ? "ก+" : "ก++"}
              </span>
            </button>

            {/* 8-Department Role Switcher (Locked when viewing via ?lock=1 guest link) */}
            {roleLocked ? (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-cyan-50 border border-cyan-200 text-xs font-bold text-[#195c72]">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                <span>{DEPARTMENT_ROLES[activeRole].shortLabel}</span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-xs">
                <Shield className="h-3.5 w-3.5 text-[#195c72] shrink-0" />
                <select
                  aria-label="สลับมุมมองแผนก"
                  value={activeRole}
                  onChange={(e) => {
                    const nextRole = e.target.value as DepartmentRole;
                    setActiveRole(nextRole);
                    router.push(DEPARTMENT_ROLES[nextRole].defaultPath);
                  }}
                  className="bg-transparent font-semibold text-slate-800 focus:outline-none cursor-pointer max-w-[96px] sm:max-w-[115px] lg:max-w-[160px] xl:max-w-none truncate"
                >
                  {roleKeys.map((rk) => (
                    <option key={rk} value={rk}>
                      {DEPARTMENT_ROLES[rk].shortLabel}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <span
              className={`hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
                mode === "supabase"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-amber-50 text-amber-800 border-amber-200"
              }`}
            >
              {mode === "supabase" ? "Cloud" : "Local"}
            </span>

            {/* Real-Time Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setBellOpen((p) => !p);
                  if (!bellOpen && unreadCount > 0) markAllAlertsRead();
                }}
                className="relative p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                title="แจ้งเตือนเรียลไทม์"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center animate-pulse">
                    {unreadCount}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 max-w-[calc(100vw-1.5rem)] rounded-2xl bg-white border border-slate-200 shadow-xl z-50 overflow-hidden tms-modal-in">
                  <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex items-center justify-between gap-2">
                    <div className="text-xs font-bold text-slate-900">
                      แจ้งเตือนแผนกฉัน ({roleAlerts.length})
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          pushAlert({
                            level: "urgent",
                            title: "🚨 ทดสอบ Popup ด่วน: รถเสียหน้างาน",
                            message:
                              "BK-2026-001 · พขร. สมชาย แจ้งยางหลังขวาแตก กม.45 ต้องการสลับหัวลาก",
                            href: "/dispatch",
                          })
                        }
                        className="text-[11px] font-semibold text-[#195c72] hover:underline"
                      >
                        ทดสอบเด้ง Popup
                      </button>
                      <button
                        type="button"
                        onClick={() => setBellOpen(false)}
                        className="text-slate-400 hover:text-slate-700"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {roleAlerts.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-400">
                        ยังไม่มีการแจ้งเตือนสำหรับแผนกนี้ — ระบบกรองแจ้งเตือนแยกเฉพาะแผนกไม่กวนข้ามฝ่าย
                      </div>
                    ) : (
                      roleAlerts.map((al) => (
                        <Link
                          key={al.id}
                          href={al.href || "/dispatch"}
                          onClick={() => setBellOpen(false)}
                          className="block px-4 py-3 hover:bg-slate-50 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-xs font-bold ${
                                al.level === "urgent"
                                  ? "text-rose-700"
                                  : al.level === "success"
                                  ? "text-emerald-700"
                                  : "text-cyan-800"
                              }`}
                            >
                              {al.title}
                            </span>
                            <span className="text-[10px] text-slate-400 shrink-0">
                              {new Date(al.timestamp).toLocaleTimeString(
                                "th-TH",
                                { hour: "2-digit", minute: "2-digit" }
                              )}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-600 mt-0.5">
                            {al.message}
                          </div>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
            {(activeRole === "admin" || activeRole === "sales" || activeRole === "dispatch") && (
              <Link
                href="/bookings/new"
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-lg bg-[#0f5e78] hover:bg-[#0c4d63] text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors whitespace-nowrap"
              >
                <PlusCircle className="h-4 w-4 shrink-0" />
                <span className="hidden lg:inline">
                  {activeRole === "dispatch" ? "บุ๊กกิ้งด่วน" : "เปิดบุ๊กกิ้งใหม่"}
                </span>
                <span className="lg:hidden">เพิ่มงาน</span>
              </Link>
            )}
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1920px] mx-auto px-3 sm:px-4 lg:px-6 pt-4 sm:pt-5 pb-20 sm:pb-8 safe-bottom">
          {hasRouteAccess ? (
            children
          ) : (
            <div className="max-w-md mx-auto my-16 bg-white rounded-2xl border border-rose-200 p-8 text-center shadow-sm space-y-4">
              <div className="h-12 w-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
                <Lock className="h-6 w-6" />
              </div>
              <h2 className="text-lg font-bold text-slate-900">
                แผนกของคุณไม่มีสิทธิ์เข้าถึงหน้านี้
              </h2>
              <p className="text-xs text-slate-500">
                สิทธิ์ปัจจุบัน: <strong>{DEPARTMENT_ROLES[activeRole].label}</strong>{" "}
                — ระบบล็อกการเข้าถึงข้ามแผนกเพื่อความปลอดภัยและ PDPA
              </p>
              <button
                type="button"
                onClick={() => router.push(DEPARTMENT_ROLES[activeRole].defaultPath)}
                className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-[#195c72] hover:bg-[#134758] text-white text-xs font-semibold"
              >
                กลับหน้าหลักของแผนกฉัน
              </button>
            </div>
          )}
        </main>
      </div>

      {/* Real-Time Top-Right Popup Notification Stack (Role-Aware) */}
      {rolePopups.length > 0 && (
        <div className="no-print fixed top-16 right-3 sm:right-4 z-50 w-[calc(100vw-1.5rem)] max-w-sm space-y-2.5 pointer-events-none">
          {rolePopups.map((pop) => {
            const isUrgent = pop.level === "urgent";
            const isSuccess = pop.level === "success";
            return (
              <div
                key={pop.id}
                role="alert"
                className={`pointer-events-auto tms-popup-in rounded-xl border-2 bg-white p-3.5 sm:p-4 shadow-xl ${
                  isUrgent
                    ? "border-rose-500 ring-4 ring-rose-500/15"
                    : isSuccess
                    ? "border-emerald-500"
                    : "border-cyan-500"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div
                      className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 ${
                        isUrgent
                          ? "bg-rose-100 text-rose-600"
                          : isSuccess
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-cyan-100 text-cyan-700"
                      }`}
                    >
                      {isUrgent ? (
                        <AlertTriangle className="h-4 w-4" />
                      ) : (
                        <Bell className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div
                        className={`text-xs font-bold ${
                          isUrgent
                            ? "text-rose-700"
                            : isSuccess
                            ? "text-emerald-800"
                            : "text-slate-900"
                        }`}
                      >
                        {pop.title}
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5 leading-snug">
                        {pop.message}
                      </div>
                      {pop.href && (
                        <Link
                          href={pop.href}
                          onClick={() => dismissPopup(pop.id)}
                          className="inline-block mt-2 text-[11px] font-bold text-[#195c72] hover:underline"
                        >
                          เปิดดูรายละเอียดทันที →
                        </Link>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => dismissPopup(pop.id)}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 shrink-0"
                    aria-label="ปิดแจ้งเตือน"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Command Palette (Ctrl+K) & Portal Login Modal */}
      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
      <PortalLoginModal open={loginOpen} onClose={() => setLoginOpen(false)} />

      {/* Temporary Expiring Share Link Generator Modal */}
      {shareOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl overflow-hidden border border-slate-200">
            <div className="flex items-center justify-between px-5 py-4 bg-[#195c72] text-white">
              <div className="flex items-center gap-2">
                <Share2 className="h-4 w-4" />
                <span className="text-sm font-bold">
                  สร้างลิงก์แชร์ชั่วคราว (กำหนดวันหมดอายุได้)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShareOpen(false)}
                className="p-1 rounded hover:bg-white/15"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  บทบาทที่ให้ผู้รับเปิดดู
                </label>
                <select
                  value={shareRole}
                  onChange={(e) => setShareRole(e.target.value as DepartmentRole)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold"
                >
                  <option value="sales">ฝ่ายขาย (Sales) — เปิดหน้า /sales</option>
                  <option value="dispatch">ฝ่ายจัดรถ (Dispatch) — เปิดหน้า /dispatch</option>
                  <option value="accounting">ฝ่ายบัญชี (Accounting) — เปิดหน้า /accounting</option>
                  <option value="hr">ฝ่ายบุคคล (HR) — เปิดหน้า /my-portal</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  ระยะเวลาที่ลิงก์ใช้งานได้
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {[1, 2, 3, 7].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        setShareDays(d);
                        setShareCopied(false);
                      }}
                      className={`py-2 rounded-lg font-bold border ${
                        shareDays === d
                          ? "bg-[#195c72] text-white border-[#195c72]"
                          : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {d} วัน
                    </button>
                  ))}
                </div>
              </div>
              {(() => {
                const origin =
                  typeof window !== "undefined" ? window.location.origin : "";
                const targetPath =
                  shareRole === "sales"
                    ? "/sales"
                    : shareRole === "dispatch"
                    ? "/dispatch"
                    : shareRole === "accounting"
                    ? "/accounting"
                    : "/my-portal";
                const expMs = Date.now() + shareDays * 24 * 60 * 60 * 1000;
                const url = `${origin}${targetPath}?role=${shareRole}&lock=1&exp=${expMs}`;
                return (
                  <div className="space-y-2 pt-1">
                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 font-mono text-[11px] break-all text-slate-700">
                      {url}
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(url);
                          setShareCopied(true);
                        } catch {
                          // ignore
                        }
                      }}
                      className="w-full py-2.5 rounded-xl bg-[#195c72] hover:bg-[#134758] text-white font-bold"
                    >
                      {shareCopied
                        ? "✓ คัดลอกลิงก์ชั่วคราวแล้ว ส่งเข้า LINE ได้เลย!"
                        : `คัดลอกลิงก์ (ใช้ได้ ${shareDays} วัน)`}
                    </button>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* Floating Feedback Button & Modal (Works across all departments on PC & Mobile) */}
      <button
        type="button"
        onClick={() => {
          setFbCopied(false);
          setFbOpen(true);
        }}
        className="no-print fixed bottom-3 right-3 sm:bottom-4 sm:right-4 z-40 inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 sm:py-2.5 rounded-full bg-slate-900 hover:bg-[#0f5e78] text-white text-xs font-bold shadow-lg border border-slate-700 transition-colors"
      >
        <MessageSquarePlus className="h-4 w-4 text-amber-300 shrink-0" />
        <span className="hidden sm:inline">จดฟีดแบ็ก / สิ่งที่ขาด</span>
        <span className="sm:hidden">ฟีดแบ็ก</span>
        {fbList.length > 0 && (
          <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-extrabold">
            {fbList.length}
          </span>
        )}
      </button>

      {fbOpen && (
        <div className="no-print fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white rounded-t-2xl sm:rounded-2xl max-w-lg w-full max-h-[88vh] flex flex-col shadow-2xl overflow-hidden border border-slate-200">
            <div className="flex items-center justify-between px-5 py-3.5 bg-slate-900 text-white">
              <div className="flex items-center gap-2">
                <MessageSquarePlus className="h-4 w-4 text-amber-300" />
                <div>
                  <div className="text-sm font-bold">
                    จดฟีดแบ็ก / แจ้งสิ่งที่ขาดเพื่อปรับปรุงระบบ
                  </div>
                  <div className="text-[10px] text-slate-300">
                    หน้าปัจจุบัน: <span className="font-mono">{pathname}</span> •{" "}
                    {DEPARTMENT_ROLES[activeRole]?.label}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFbOpen(false)}
                className="p-1 rounded hover:bg-white/15"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 space-y-4 overflow-y-auto text-xs">
              <form onSubmit={handleAddFeedback} className="space-y-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      "สิ่งที่ขาด / อยากเพิ่ม",
                      "ใช้งานยาก / เกะกะ",
                      "ข้อมูลผิด / บัค",
                      "อื่นๆ",
                    ] as const
                  ).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setFbCategory(cat)}
                      className={`px-2.5 py-1 rounded-lg font-bold border text-[11px] ${
                        fbCategory === cat
                          ? "bg-[#195c72] text-white border-[#195c72]"
                          : "bg-slate-50 text-slate-600 border-slate-200"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <input
                  value={fbAuthor}
                  onChange={(e) => setFbAuthor(e.target.value)}
                  placeholder="ชื่อผู้แจ้ง (เช่น เซลล์ก้อง / บัญชี / จัดรถ)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <textarea
                  rows={2}
                  required
                  value={fbNote}
                  onChange={(e) => setFbNote(e.target.value)}
                  placeholder="พิมพ์สิ่งที่อยากให้เพิ่ม แก้ไข หรือจุดที่ใช้งานติดขัดในหน้านี้..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="w-full py-2 rounded-xl bg-[#195c72] hover:bg-[#134758] text-white font-bold"
                >
                  + บันทึกข้อเสนอแนะนี้
                </button>
              </form>

              <div className="space-y-2 border-t border-slate-100 pt-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-700">
                    รายการที่จดไว้ ({fbList.length} ข้อ)
                  </span>
                  {fbList.length > 0 && (
                    <button
                      type="button"
                      onClick={handleCopyAllFeedback}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#06C755] hover:bg-[#05b04b] text-white font-bold text-[11px]"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      {fbCopied
                        ? "✓ คัดลอกแล้ว วางส่ง LINE ได้เลย!"
                        : "คัดลอกทั้งหมดส่งเข้า LINE"}
                    </button>
                  )}
                </div>

                {fbList.length === 0 ? (
                  <div className="py-4 text-center text-slate-400">
                    ยังไม่มีรายการที่จดไว้ — พิมพ์ด้านบนแล้วกดบันทึกได้เลยครับ
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {fbList.map((f) => (
                      <div
                        key={f.id}
                        className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start justify-between gap-2"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[10px]">
                              {f.category}
                            </span>
                            <span className="font-mono text-[10px] text-slate-500">
                              {f.page}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              • {f.author} ({f.at})
                            </span>
                          </div>
                          <div className="text-slate-800">{f.note}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            saveFbList(fbList.filter((x) => x.id !== f.id))
                          }
                          className="text-slate-400 hover:text-rose-600 p-0.5"
                          aria-label="ลบข้อเสนอแนะ"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="no-print fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-xl bg-slate-900 text-white text-sm font-medium shadow-lg border border-slate-700"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
