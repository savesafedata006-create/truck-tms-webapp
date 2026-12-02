"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  X,
  Truck,
  Building2,
  Users,
  ClipboardList,
  ArrowRight,
  Compass,
} from "lucide-react";
import { useTMS } from "./TMSProvider";
import { canAccessPath } from "@/lib/permissions";

interface CommandItem {
  id: string;
  group: string;
  label: string;
  sublabel?: string;
  href: string;
  kind: "menu" | "booking" | "customer" | "vehicle" | "driver";
}

const ALL_MENUS: Array<{ label: string; sublabel: string; href: string }> = [
  { label: "ภาพรวม & Dashboard ผู้บริหาร", sublabel: "ดูสถานะงาน การเงิน เงินจม และแจ้งเตือนด่วน", href: "/" },
  { label: "ลงบุ๊กกิ้งใหม่ (1 Booking → N ตู้)", sublabel: "เปิดงานใหม่ Export / Import", href: "/bookings/new" },
  { label: "ตารางจ๊อบงาน & จัดคิวรถ", sublabel: "จัดคนขับ แนะนำคนขับอัตโนมัติ สลับหัวฉุกเฉิน", href: "/dispatch" },
  { label: "ฝ่ายขาย & ใบเสนอราคา A4", sublabel: "Pipeline 6 ขั้น ออกใบเสนอราคา แปลงเป็นบุ๊กกิ้ง", href: "/sales" },
  { label: "คำนวณเรทน้ำมัน & ราคาขาย", sublabel: "คำนวณน้ำมัน ตู้เย็น Genset กำไรเป้าหมาย", href: "/fuel-pricing" },
  { label: "บัญชี & คลังเอกสารงาน (วางบิล A4)", sublabel: "ใบวางบิล 3 หมวดภาษี เคลียร์เงินทอน 50 ทวิ ล็อกงวด", href: "/accounting" },
  { label: "ตรวจบิล OCR ภาษาไทยกันอ่านมั่ว", sublabel: "ไฟจราจร 🟢/🟡/🔴 เช็กคณิต 3 ชั้น ตัวอักษรบาทไทย Tax ID Mod-11", href: "/accounting/ocr" },
  { label: "สรุปค่าเที่ยว & เงินเดือน (พขร./ออฟฟิศ/รถร่วม)", sublabel: "สลิป A4 + เจ้าหนี้รถร่วมหัก 1% + Export Excel", href: "/payroll" },
  { label: "รายงานสรุป & Export Excel", sublabel: "สรุปรายได้ ต้นทุน กำไรสุทธิ ดาวน์โหลด CSV", href: "/reports" },
  { label: "ศูนย์คำขอข้อมูลข้ามแผนก (Live Hub)", sublabel: "ส่งคำขอข้ามฝ่าย ตั้งเวลาหมดอายุ ซ่อนกำไร/เงินเดือน", href: "/requests" },
  { label: "ใบงานคนขับรถ (A4)", sublabel: "พิมพ์ใบสั่งงาน พขร. หรือฟอร์มเปล่า", href: "/print" },
  { label: "ประวัติรถ & หางพ่วง (360°)", sublabel: "ประวัติวิ่งงานย้อนหลังหัวลาก หางพ่วง พขร.", href: "/history" },
  { label: "ฐานข้อมูลคนขับรถ (HR)", sublabel: "ใบขับขี่ ท.3/ท.4 บัตรท่าเรือ รหัส DRV-001", href: "/masters/drivers" },
  { label: "ฐานข้อมูลรถหัวลาก & หางพ่วง", sublabel: "ทะเบียนยาง ประวัติซ่อม ตรวจสภาพ 6 เดือน", href: "/masters/vehicles" },
  { label: "ฐานข้อมูลลูกค้า & พิกัด GPS", sublabel: "ชื่อออกใบเสร็จ เครดิตเทอม Google Maps", href: "/masters/customers" },
  { label: "ไอที & ตั้งค่าบริษัท / ผู้ใช้งาน 8 แผนก", sublabel: "หัวบริษัท บัญชีรับโอน Backup JSON Audit Log", href: "/it" },
];

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const { state, activeRole } = useTMS();
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const list: CommandItem[] = [];

    for (const m of ALL_MENUS) {
      if (canAccessPath(activeRole, m.href)) {
        list.push({
          id: `menu-${m.href}`,
          group: "เมนูระบบ",
          label: m.label,
          sublabel: m.sublabel,
          href: m.href,
          kind: "menu",
        });
      }
    }

    if (canAccessPath(activeRole, "/dispatch") || canAccessPath(activeRole, "/")) {
      for (const b of state.jobs) {
        const containerNums = b.containers.map((c) => c.number).filter(Boolean).join(", ");
        list.push({
          id: `bk-${b.id}`,
          group: "บุ๊กกิ้ง / ตู้สินค้า",
          label: `${b.id} · ${b.customer}`,
          sublabel: `${b.jobType || "Export"} · ${b.quantity} ตู้${containerNums ? ` (${containerNums})` : ""}`,
          href: `/bookings/${encodeURIComponent(b.id)}`,
          kind: "booking",
        });
      }
    }

    if (canAccessPath(activeRole, "/masters/customers")) {
      for (const c of state.masters.customers) {
        list.push({
          id: `cust-${c.id}`,
          group: "ลูกค้า",
          label: c.name,
          sublabel: `${c.customerCode || ""} ${c.province || ""}`.trim(),
          href: "/masters/customers",
          kind: "customer",
        });
      }
    }

    if (canAccessPath(activeRole, "/masters/vehicles")) {
      for (const v of state.masters.vehicles) {
        list.push({
          id: `veh-${v.id}`,
          group: "รถหัวลาก & หางพ่วง",
          label: `${v.fleetCode ? `[${v.fleetCode}] ` : ""}${v.name}`,
          sublabel: `${v.vehicleType || ""} · ${v.vehicleStatus || "พร้อมใช้งาน"}`,
          href: "/masters/vehicles",
          kind: "vehicle",
        });
      }
    }

    if (canAccessPath(activeRole, "/masters/drivers")) {
      for (const d of state.masters.drivers) {
        list.push({
          id: `drv-${d.id}`,
          group: "พนักงานขับรถ",
          label: `${d.employeeCode ? `[${d.employeeCode}] ` : ""}${d.name}`,
          sublabel: d.assignedTractor ? `ประจำรถ ${d.assignedTractor}` : d.phone || "",
          href: "/masters/drivers",
          kind: "driver",
        });
      }
    }

    return list;
  }, [activeRole, state.jobs, state.masters]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 12);
    return items
      .filter((it) =>
        `${it.label} ${it.sublabel || ""} ${it.group}`.toLowerCase().includes(q)
      )
      .slice(0, 16);
  }, [items, query]);

  if (!open) return null;

  const pickIcon = (kind: CommandItem["kind"]) => {
    switch (kind) {
      case "booking":
        return <ClipboardList className="h-4 w-4 text-cyan-600 shrink-0" />;
      case "customer":
        return <Building2 className="h-4 w-4 text-indigo-600 shrink-0" />;
      case "vehicle":
        return <Truck className="h-4 w-4 text-amber-600 shrink-0" />;
      case "driver":
        return <Users className="h-4 w-4 text-emerald-600 shrink-0" />;
      default:
        return <Compass className="h-4 w-4 text-slate-500 shrink-0" />;
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[1px] flex items-start justify-center pt-16 sm:pt-24 px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200">
          <Search className="h-5 w-5 text-slate-400 shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              if (e.key === "Enter" && filtered[0]) {
                router.push(filtered[0].href);
                onClose();
              }
            }}
            placeholder="ค้นหาด่วน: เมนู, เลขบุ๊กกิ้ง (BK-...), เบอร์ตู้, ลูกค้า, ทะเบียนรถ, คนขับ..."
            className="flex-1 bg-transparent text-sm text-slate-900 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              ไม่พบรายการที่ตรงกับ &quot;{query}&quot;
            </div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  router.push(item.href);
                  onClose();
                }}
                className="w-full px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 text-left transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {pickIcon(item.kind)}
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {item.label}
                    </div>
                    {item.sublabel && (
                      <div className="text-xs text-slate-500 truncate">
                        {item.sublabel}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-[10px] font-semibold text-slate-600">
                    {item.group}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                </div>
              </button>
            ))
          )}
        </div>

        <div className="px-4 py-2 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
          <span>กด Enter เพื่อไปรายการแรก · Esc เพื่อปิด</span>
          <span className="font-mono">Ctrl + K</span>
        </div>
      </div>
    </div>
  );
}
