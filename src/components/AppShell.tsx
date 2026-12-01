"use client";

import React, { useState } from "react";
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
} from "lucide-react";
import { useTMS } from "./TMSProvider";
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
  customers: <Building2 className="h-4 w-4" />,
  loading: <MapPin className="h-4 w-4" />,
  pickup: <Warehouse className="h-4 w-4" />,
  returns: <Anchor className="h-4 w-4" />,
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { mode, syncing, toast, activeRole, setActiveRole, resetDemoData } =
    useTMS();
  const [mobileOpen, setMobileOpen] = useState(false);

  const roleKeys = Object.keys(DEPARTMENT_ROLES) as DepartmentRole[];

  const departmentGroups: Array<{
    title: string;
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
      title: "ผู้บริหาร & ภาพรวม",
      roles: ["admin", "dispatch", "accounting"],
      items: [
        {
          href: "/",
          label: "ติดตามงานขนส่ง (ภาพรวม)",
          icon: <ClipboardList className="h-4 w-4" />,
          active: pathname === "/" || pathname.startsWith("/bookings/BK-"),
          roles: ["admin", "dispatch", "accounting"],
        },
        {
          href: "/reports",
          label: "รายงาน & Export Excel",
          icon: <BarChart3 className="h-4 w-4" />,
          active: pathname === "/reports",
          roles: ["admin", "accounting"],
        },
      ],
    },
    {
      title: "ฝ่ายขาย & ตั้งราคา",
      roles: ["admin", "sales", "fleet_fuel"],
      items: [
        {
          href: "/sales",
          label: "ฝ่ายขาย & ใบเสนอราคา",
          icon: <Briefcase className="h-4 w-4" />,
          active: pathname === "/sales",
          roles: ["admin", "sales"],
        },
        {
          href: "/fuel-pricing",
          label: "คำนวณเรทน้ำมัน & ราคาขาย",
          icon: <Fuel className="h-4 w-4" />,
          active: pathname === "/fuel-pricing",
          roles: ["admin", "sales", "fleet_fuel", "accounting"],
        },
      ],
    },
    {
      title: "ฝ่ายจัดรถ & ปฏิบัติการ",
      roles: ["admin", "dispatch", "fleet_fuel", "hr"],
      items: [
        {
          href: "/bookings/new",
          label: "ลงบุ๊กกิ้งใหม่",
          icon: <PlusCircle className="h-4 w-4" />,
          active: pathname === "/bookings/new",
          roles: ["admin", "dispatch"],
        },
        {
          href: "/dispatch",
          label: "ตารางจ๊อบงาน & จัดคิว",
          icon: <Sparkles className="h-4 w-4" />,
          active: pathname === "/dispatch",
          roles: ["admin", "dispatch"],
        },
        {
          href: "/print",
          label: "ใบงานคนขับรถ (A4)",
          icon: <Printer className="h-4 w-4" />,
          active: pathname === "/print",
          roles: ["admin", "dispatch"],
        },
        {
          href: "/history",
          label: "ประวัติรถ & หางพ่วง (360°)",
          icon: <History className="h-4 w-4" />,
          active: pathname === "/history",
          roles: ["admin", "dispatch", "fleet_fuel", "hr"],
        },
      ],
    },
    {
      title: "หน้าจอพนักงานขับรถ (Mobile App)",
      roles: ["admin", "dispatch", "driver"],
      items: [
        {
          href: "/driver",
          label: "เปิดหน้าจอคนขับรถ (e-POD / บิลเบิก)",
          icon: <Smartphone className="h-4 w-4 text-emerald-400" />,
          active: pathname === "/driver",
          roles: ["admin", "dispatch", "driver"],
        },
      ],
    },
    {
      title: "ฝ่ายบัญชี & การเงิน",
      roles: ["admin", "accounting", "hr"],
      items: [
        {
          href: "/accounting",
          label: "บัญชี & คลังเอกสารงาน",
          icon: <FolderOpen className="h-4 w-4" />,
          active: pathname === "/accounting",
          roles: ["admin", "accounting"],
        },
        {
          href: "/payroll",
          label: "ค่าเที่ยว & เงินเดือน พขร.",
          icon: <Users className="h-4 w-4" />,
          active: pathname === "/payroll",
          roles: ["admin", "accounting", "hr"],
        },
      ],
    },
    {
      title: "ฝ่ายบุคคล (HR) & ไอที (IT)",
      roles: ["admin", "hr", "it"],
      items: [
        {
          href: "/masters/drivers",
          label: "HR • ฐานข้อมูล พขร.",
          icon: <Users className="h-4 w-4" />,
          active: pathname === "/masters/drivers",
          roles: ["admin", "hr", "dispatch"],
        },
        {
          href: "/it",
          label: "IT • ผู้ใช้งาน & Backup",
          icon: <Server className="h-4 w-4" />,
          active: pathname === "/it",
          roles: ["admin", "it"],
        },
      ],
    },
  ];

  const visibleGroups = departmentGroups
    .map((g) => ({
      ...g,
      items: g.items.filter(
        (i) => !i.roles || i.roles.includes(activeRole)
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
            className="no-print fixed bottom-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-4 py-3 rounded-xl bg-slate-900 text-white text-sm font-medium shadow-lg border border-slate-700 whitespace-nowrap"
          >
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>{toast}</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-slate-100 text-slate-900">
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/50 md:hidden no-print"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`no-print fixed md:sticky top-0 left-0 z-40 h-screen w-64 shrink-0 bg-[#102336] text-slate-200 flex flex-col transition-transform duration-200 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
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
          {visibleGroups.map((group) => (
            <div key={group.title} className="space-y-1">
              <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-cyan-300/80 mb-1.5">
                {group.title}
              </p>
              {group.items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    item.active
                      ? "bg-cyan-600 text-white shadow-sm"
                      : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </Link>
              ))}
            </div>
          ))}

          {visibleMasters.length > 0 && (
            <div className="space-y-1 pt-2 border-t border-slate-800/80">
              <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                ฐานข้อมูลกลาง (Master Data)
              </p>
              {visibleMasters.map((kind) => {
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

        <div className="p-3 border-t border-slate-800/80 space-y-2">
          <div className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-slate-900/60 text-xs">
            <span className="flex items-center gap-1.5 text-slate-300">
              {mode === "supabase" ? (
                <>
                  <Cloud className="h-3.5 w-3.5 text-emerald-400" />
                  Cloud Supabase
                </>
              ) : (
                <>
                  <HardDrive className="h-3.5 w-3.5 text-amber-400" />
                  Local Mode
                </>
              )}
            </span>
            <span className="text-[11px] text-slate-400">
              {syncing ? "กำลังบันทึก..." : "พร้อมใช้งาน"}
            </span>
          </div>
          {mode === "local" && (
            <button
              type="button"
              onClick={() => {
                if (confirm("ต้องการรีเซ็ตข้อมูลตัวอย่างกลับเป็นค่าเริ่มต้นใช่ไหม?")) {
                  resetDemoData();
                }
              }}
              className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              รีเซ็ตข้อมูลตัวอย่าง
            </button>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print sticky top-0 z-20 h-15 bg-white/95 backdrop-blur border-b border-slate-200 px-4 md:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="md:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50"
            >
              <Menu className="h-4 w-4" />
              เมนู
            </button>
            <span className="font-semibold text-slate-800 text-sm md:text-base">
              ระบบบริหารและติดตามงานขนส่งตู้คอนเทนเนอร์
            </span>
          </div>
          <div className="flex items-center gap-2">
            {/* 8-Department Role Switcher */}
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-xs">
              <Shield className="h-3.5 w-3.5 text-[#195c72] shrink-0" />
              <select
                aria-label="สลับมุมมองแผนก"
                value={activeRole}
                onChange={(e) => {
                  const nextRole = e.target.value as DepartmentRole;
                  setActiveRole(nextRole);
                  router.push(DEPARTMENT_ROLES[nextRole].defaultPath);
                }}
                className="bg-transparent font-semibold text-slate-800 focus:outline-none cursor-pointer"
              >
                {roleKeys.map((rk) => (
                  <option key={rk} value={rk}>
                    {DEPARTMENT_ROLES[rk].shortLabel}
                  </option>
                ))}
              </select>
            </div>
            <span
              className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
                mode === "supabase"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-amber-50 text-amber-800 border-amber-200"
              }`}
            >
              {mode === "supabase" ? "Cloud" : "Local"}
            </span>
            <Link
              href="/bookings/new"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#195c72] hover:bg-[#134758] text-white text-sm font-semibold shadow-sm transition-colors"
            >
              <PlusCircle className="h-4 w-4" />
              <span className="hidden sm:inline">ลงบุ๊กกิ้งใหม่</span>
              <span className="sm:hidden">เพิ่มงาน</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 md:px-8 py-6">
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
