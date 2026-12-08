"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Save,
  Trash2,
  Edit3,
  X,
  Search,
  AlertTriangle,
  Phone,
  CreditCard,
  ShieldCheck,
  Truck,
  UserCheck,
  Users,
  ChevronDown,
  ChevronUp,
  Table2,
  LayoutGrid,
  FolderOpen,
  Download,
  Upload,
} from "lucide-react";
import { useTMS } from "./TMSProvider";
import {
  DRIVER_DISPATCH_ALLOWED_DOCS,
  DRIVER_DOC_CATEGORIES,
  DRIVER_LICENSE_TYPES,
  DRIVER_STATUSES,
  generateNextEmployeeCode,
  THAI_BANKS,
  type DriverDocCategory,
  type DriverDocument,
  type DriverLicenseType,
  type DriverStatus,
  type MasterEntry,
} from "@/types/tms";
import { formatMoney, formatThaiDate, generateId, todayISO } from "@/lib/calculations";

function expiryStatus(
  dateStr?: string,
  now?: string
): { level: "expired" | "soon" | "ok"; daysLeft: number } | null {
  if (!dateStr || !now) return null;
  const target = new Date(dateStr.slice(0, 10) + "T12:00:00Z").getTime();
  const current = new Date(now.slice(0, 10) + "T12:00:00Z").getTime();
  if (Number.isNaN(target) || Number.isNaN(current)) return null;
  const daysLeft = Math.round((target - current) / (24 * 60 * 60 * 1000));
  if (daysLeft < 0) return { level: "expired", daysLeft };
  if (daysLeft <= 45) return { level: "soon", daysLeft };
  return { level: "ok", daysLeft };
}

const EMPTY_FORM = {
  employeeCode: "",
  driverAffiliation: "พขร. ประจำบริษัท" as "พขร. ประจำบริษัท" | "พขร. รถร่วม",
  subcontractCompany: "",
  name: "",
  nickname: "",
  idCardNo: "",
  phone: "",
  lineId: "",
  driverStatus: "พร้อมวิ่งงาน" as DriverStatus,
  hireDate: "",
  assignedTractor: "",
  licenseType: "ท.3 (รถพ่วง/หัวลาก)" as DriverLicenseType,
  licenseNo: "",
  licenseExpiry: "",
  portPassNo: "",
  portPassExpiry: "",
  baseSalary: 0,
  bankName: THAI_BANKS[0],
  bankAccountNo: "",
  emergencyContact: "",
  emergencyPhone: "",
  guarantorName: "",
  guarantorPhone: "",
  note: "",
};

export function DriversMasterView() {
  const {
    state,
    ready,
    activeRole,
    saveMaster,
    deleteMaster,
    addBlacklistEntry,
    deleteBlacklistEntry,
  } = useTMS();
  const canViewSensitiveHR =
    activeRole === "admin" || activeRole === "hr" || activeRole === "accounting";
  const [now, setNow] = useState("");
  const [query, setQuery] = useState("");
  const [affiliationFilter, setAffiliationFilter] = useState<
    "ทั้งหมด" | "พขร. ประจำบริษัท" | "พขร. รถร่วม"
  >("ทั้งหมด");
  const [statusFilter, setStatusFilter] = useState<string>("ทั้งหมด");
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");
  const [showHrExtra, setShowHrExtra] = useState(false);
  const [docDriverId, setDocDriverId] = useState<string | null>(null);
  const [docCategory, setDocCategory] = useState<DriverDocCategory>("สำเนาใบขับขี่ ท.3 / ท.4");
  const [docNote, setDocNote] = useState("");
  const [docFile, setDocFile] = useState<{ name: string; dataUrl: string } | null>(null);
  const [editing, setEditing] = useState<MasterEntry | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [showBlacklist, setShowBlacklist] = useState(false);
  const [blForm, setBlForm] = useState({
    fullName: "",
    idCardMasked: "",
    phone: "",
    reason: "",
    incidentDate: "",
    severity: "สูง" as "สูง" | "กลาง",
  });

  const blacklist = state.driverBlacklist || [];
  const blacklistMatch = useMemo(() => {
    const nameQ = form.name.trim().toLowerCase();
    const phoneQ = form.phone.replace(/\D/g, "");
    const idTail = form.idCardNo.replace(/\D/g, "").slice(-3);
    if (!nameQ && !phoneQ && !idTail) return null;
    return (
      blacklist.find((b) => {
        if (nameQ && nameQ.length >= 3 && b.fullName.toLowerCase().includes(nameQ))
          return true;
        if (phoneQ && phoneQ.length >= 6 && (b.phone || "").replace(/\D/g, "").includes(phoneQ))
          return true;
        if (idTail && idTail.length === 3 && b.idCardMasked.replace(/\D/g, "").endsWith(idTail))
          return true;
        return false;
      }) || null
    );
  }, [blacklist, form.name, form.phone, form.idCardNo]);

  useEffect(() => {
    setNow(todayISO());
  }, []);

  const tractors = useMemo(
    () => state.masters.vehicles.filter((v) => v.vehicleType === "หัวลาก"),
    [state.masters.vehicles]
  );

  const drivers = useMemo(
    () =>
      [...(state.masters.drivers || [])].sort((a, b) =>
        (a.employeeCode || a.name).localeCompare(
          b.employeeCode || b.name,
          "th"
        )
      ),
    [state.masters.drivers]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return drivers.filter((d) => {
      const st = d.driverStatus || "พร้อมวิ่งงาน";
      const aff = d.driverAffiliation || "พขร. ประจำบริษัท";
      if (affiliationFilter !== "ทั้งหมด" && aff !== affiliationFilter) return false;
      if (statusFilter !== "ทั้งหมด" && st !== statusFilter) return false;
      if (!q) return true;
      const hay = [
        d.employeeCode,
        d.name,
        d.nickname,
        d.subcontractCompany,
        d.phone,
        d.licenseNo,
        d.portPassNo,
        d.assignedTractor,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [drivers, query, statusFilter, affiliationFilter]);

  const kpis = useMemo(() => {
    let activeCount = 0;
    let expiringAlerts = 0;
    for (const d of drivers) {
      if ((d.driverStatus || "พร้อมวิ่งงาน") === "พร้อมวิ่งงาน") activeCount++;
      const lic = expiryStatus(d.licenseExpiry, now);
      const port = expiryStatus(d.portPassExpiry, now);
      if (
        (lic && lic.level !== "ok") ||
        (port && port.level !== "ok")
      ) {
        expiringAlerts++;
      }
    }
    return { total: drivers.length, activeCount, expiringAlerts };
  }, [drivers, now]);

  const openNew = () => {
    setEditing(null);
    const nextCode = generateNextEmployeeCode(
      "driver",
      drivers.map((d) => d.employeeCode)
    );
    setForm({ ...EMPTY_FORM, employeeCode: nextCode });
    setShowForm(true);
  };

  const openEdit = (d: MasterEntry) => {
    setEditing(d);
    setForm({
      employeeCode: d.employeeCode || "",
      driverAffiliation: d.driverAffiliation || "พขร. ประจำบริษัท",
      subcontractCompany: d.subcontractCompany || "",
      name: d.name || "",
      nickname: d.nickname || "",
      idCardNo: d.idCardNo || "",
      phone: d.phone || "",
      lineId: d.lineId || "",
      driverStatus: d.driverStatus || "พร้อมวิ่งงาน",
      hireDate: d.hireDate || "",
      assignedTractor: d.assignedTractor || "",
      licenseType: d.licenseType || "ท.3 (รถพ่วง/หัวลาก)",
      licenseNo: d.licenseNo || "",
      licenseExpiry: d.licenseExpiry || "",
      portPassNo: d.portPassNo || "",
      portPassExpiry: d.portPassExpiry || "",
      baseSalary: Number(d.baseSalary || 0),
      bankName: d.bankName || THAI_BANKS[0],
      bankAccountNo: d.bankAccountNo || "",
      emergencyContact: d.emergencyContact || "",
      emergencyPhone: d.emergencyPhone || "",
      guarantorName: d.guarantorName || "",
      guarantorPhone: d.guarantorPhone || "",
      note: d.note || "",
    });
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    saveMaster(
      "drivers",
      {
        ...form,
        name: form.name.trim(),
        baseSalary: Number(form.baseSalary) || 0,
      },
      editing?.id
    );
    setShowForm(false);
    setEditing(null);
  };

  if (!ready) {
    return (
      <div className="py-16 text-center text-slate-500 text-sm">
        กำลังโหลดฐานข้อมูลพนักงานขับรถ...
      </div>
    );
  }

  const inputCls =
    "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#195c72] focus:outline-none focus:ring-2 focus:ring-cyan-500/20";
  const labelCls = "block text-xs font-semibold text-slate-700 mb-1";

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            ฐานข้อมูลพนักงานขับรถ (พขร.)
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            ทะเบียนประวัติ ใบขับขี่ ท.3/ท.4 บัตรผ่านท่าเรือ บัญชีเงินเดือน และผู้ติดต่อฉุกเฉิน
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {canViewSensitiveHR && (
          <button
            type="button"
            onClick={() => setShowBlacklist((p) => !p)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-colors ${
              showBlacklist
                ? "bg-rose-700 text-white border-rose-700"
                : "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100"
            }`}
          >
            <AlertTriangle className="h-4 w-4" />
            บัญชีดำคนขับ PDPA ({blacklist.length})
          </button>
          )}
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#195c72] hover:bg-[#134758] text-white text-sm font-semibold shadow-sm"
          >
            <Plus className="h-4 w-4" />
            เพิ่มพนักงานขับรถ
          </button>
        </div>
      </div>

      {/* Driver Blacklist PDPA Panel */}
      {showBlacklist && canViewSensitiveHR && (
        <div className="bg-white rounded-2xl border-2 border-rose-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h2 className="text-base font-bold text-rose-800 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4" />
                ระบบบัญชีดำคนขับ (Driver Blacklist — PDPA Safe)
              </h2>
              <p className="text-xs text-slate-500">
                ระบบซ่อนเลขบัตรประชาชนบางส่วนอัตโนมัติตาม PDPA และตรวจเตือนทันทีเมื่อ HR กดรับสมัคร พขร. ใหม่
              </p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!blForm.fullName.trim() || !blForm.reason.trim()) return;
              addBlacklistEntry({
                fullName: blForm.fullName.trim(),
                idCardMasked: blForm.idCardMasked,
                phone: blForm.phone.trim() || undefined,
                reason: blForm.reason.trim(),
                incidentDate: blForm.incidentDate || now || todayISO(),
                severity: blForm.severity,
                addedBy: "ฝ่ายบุคคล (HR)",
              });
              setBlForm({
                fullName: "",
                idCardMasked: "",
                phone: "",
                reason: "",
                incidentDate: "",
                severity: "สูง",
              });
            }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 rounded-xl bg-rose-50/50 border border-rose-200 p-3.5"
          >
            <input
              required
              placeholder="ชื่อ–นามสกุล *"
              value={blForm.fullName}
              onChange={(e) => setBlForm((p) => ({ ...p, fullName: e.target.value }))}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            />
            <input
              placeholder="เลขบัตร 13 หลัก (จะซ่อนอัตโนมัติ)"
              value={blForm.idCardMasked}
              onChange={(e) => setBlForm((p) => ({ ...p, idCardMasked: e.target.value }))}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            />
            <input
              placeholder="เบอร์โทร"
              value={blForm.phone}
              onChange={(e) => setBlForm((p) => ({ ...p, phone: e.target.value }))}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            />
            <input
              required
              placeholder="เหตุผล/พฤติการณ์ (เช่น ทิ้งรถ, ดูดน้ำมัน) *"
              value={blForm.reason}
              onChange={(e) => setBlForm((p) => ({ ...p, reason: e.target.value }))}
              className="sm:col-span-2 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            />
            <button
              type="submit"
              className="rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold px-3 py-1.5"
            >
              + บันทึกบัญชีดำ
            </button>
          </form>

          {blacklist.length === 0 ? (
            <div className="text-xs text-slate-400 text-center py-4">
              ยังไม่มีรายชื่อในบัญชีดำ
            </div>
          ) : (
            <div className="space-y-2">
              {blacklist.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-rose-100 bg-rose-50/30 px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-bold text-rose-900">{b.fullName}</span>
                    <span className="ml-2 font-mono text-[11px] text-slate-600">
                      บัตร: {b.idCardMasked}
                    </span>
                    {b.phone && (
                      <span className="ml-2 text-slate-600">โทร: {b.phone}</span>
                    )}
                    <div className="text-rose-700 mt-0.5">
                      เหตุผล: {b.reason} ({formatThaiDate(b.incidentDate)})
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteBlacklistEntry(b.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-700"
                    title="ลบออกจากบัญชีดำ"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>พขร. ทั้งหมดในระบบ</span>
            <Users className="h-4 w-4 text-slate-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            {kpis.total}{" "}
            <span className="text-xs font-normal text-slate-500">คน</span>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>พร้อมวิ่งงาน</span>
            <UserCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">
            {kpis.activeCount}{" "}
            <span className="text-xs font-normal text-slate-500">คน</span>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>ใบขับขี่ / บัตรท่าใกล้หมดอายุ (45 วัน)</span>
            <AlertTriangle className="h-4 w-4 text-amber-600" />
          </div>
          <div
            className={`text-2xl font-bold mt-1 ${
              kpis.expiringAlerts > 0 ? "text-amber-700" : "text-slate-900"
            }`}
          >
            {kpis.expiringAlerts}{" "}
            <span className="text-xs font-normal text-slate-500">คน</span>
          </div>
        </div>
      </div>

      {/* Add / Edit Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border border-cyan-200 p-5 md:p-6 shadow-sm space-y-6"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-lg font-bold text-slate-900">
              {editing
                ? `แก้ไขประวัติ พขร. — ${editing.name}`
                : "เพิ่มประวัติพนักงานขับรถใหม่"}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="p-1 text-slate-400 hover:text-slate-700"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Auto Blacklist Match Alert */}
          {blacklistMatch && (
            <div className="rounded-xl border-2 border-rose-500 bg-rose-50 px-4 py-3 text-xs text-rose-900 font-semibold flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                🚨 <strong>พบประวัติตรงกับบัญชีดำ (Blacklist)!</strong> —{" "}
                {blacklistMatch.fullName} (บัตร {blacklistMatch.idCardMasked}) ·
                เหตุผล: {blacklistMatch.reason}
              </div>
            </div>
          )}

          {/* Section 1: Basic Info */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#195c72]">
              1. ข้อมูลทั่วไปและการจ้างงาน
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className={labelCls}>สังกัด พขร. *</label>
                <select
                  className={inputCls}
                  value={form.driverAffiliation}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      driverAffiliation: e.target.value as
                        | "พขร. ประจำบริษัท"
                        | "พขร. รถร่วม",
                    }))
                  }
                >
                  <option value="พขร. ประจำบริษัท">พขร. ประจำบริษัท</option>
                  <option value="พขร. รถร่วม">พขร. รถร่วม (Subcontract)</option>
                </select>
              </div>
              {form.driverAffiliation === "พขร. รถร่วม" && (
                <div>
                  <label className={labelCls}>ชื่อบริษัทรถร่วม *</label>
                  <input
                    required
                    className={inputCls}
                    value={form.subcontractCompany}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        subcontractCompany: e.target.value,
                      }))
                    }
                    placeholder="เช่น บจก. พีเอสพี ทรานสปอร์ต / หจก. ..."
                  />
                </div>
              )}
              <div>
                <label className={labelCls}>รหัสพนักงาน</label>
                <input
                  className={inputCls}
                  value={form.employeeCode}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, employeeCode: e.target.value }))
                  }
                  placeholder="เช่น DRV-001"
                />
              </div>
              <div>
                <label className={labelCls}>ชื่อ-นามสกุล *</label>
                <input
                  required
                  className={inputCls}
                  value={form.name}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, name: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>ชื่อเล่น</label>
                <input
                  className={inputCls}
                  value={form.nickname}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, nickname: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>เลขบัตรประชาชน 13 หลัก</label>
                <input
                  className={inputCls}
                  value={form.idCardNo}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, idCardNo: e.target.value }))
                  }
                  placeholder="x-xxxx-xxxxx-xx-x"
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
                <label className={labelCls}>LINE ID</label>
                <input
                  className={inputCls}
                  value={form.lineId}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, lineId: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>สถานะการทำงาน</label>
                <select
                  className={inputCls}
                  value={form.driverStatus}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      driverStatus: e.target.value as DriverStatus,
                    }))
                  }
                >
                  {DRIVER_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>วันเริ่มงาน</label>
                <input
                  type="date"
                  className={inputCls}
                  value={form.hireDate}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, hireDate: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>ทะเบียนหัวลากประจำ</label>
                <input
                  list="driver-tractors"
                  className={inputCls}
                  value={form.assignedTractor}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, assignedTractor: e.target.value }))
                  }
                  placeholder="เลือกหรือพิมพ์ทะเบียนรถ"
                />
                <datalist id="driver-tractors">
                  {tractors.map((v) => (
                    <option key={v.id} value={v.name} />
                  ))}
                </datalist>
              </div>
            </div>
          </div>

          {/* Section 2: Licenses & Port Pass */}
          <div className="space-y-3 pt-3 border-t border-slate-100">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#195c72]">
              2. ใบอนุญาตขับขี่ & บัตรผ่านท่าเรือ
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className={labelCls}>ประเภทใบขับขี่</label>
                <select
                  className={inputCls}
                  value={form.licenseType}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      licenseType: e.target.value as DriverLicenseType,
                    }))
                  }
                >
                  {DRIVER_LICENSE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>เลขที่ใบขับขี่</label>
                <input
                  className={inputCls}
                  value={form.licenseNo}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, licenseNo: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>วันหมดอายุใบขับขี่</label>
                <input
                  type="date"
                  className={inputCls}
                  value={form.licenseExpiry}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, licenseExpiry: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>เลขบัตรผ่านท่าเรือ (LCB / PAT)</label>
                <input
                  className={inputCls}
                  value={form.portPassNo}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, portPassNo: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>วันหมดอายุบัตรผ่านท่าเรือ</label>
                <input
                  type="date"
                  className={inputCls}
                  value={form.portPassExpiry}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, portPassExpiry: e.target.value }))
                  }
                />
              </div>
            </div>
          </div>

          {/* Collapsible HR / Payroll / Guarantor Toggle */}
          <div className="pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowHrExtra((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#195c72] hover:underline"
            >
              {showHrExtra ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              {showHrExtra
                ? "ซ่อนข้อมูลเพิ่มเติม (เงินเดือน • บัญชีธนาคาร • ผู้ค้ำประกัน)"
                : "แสดงข้อมูลเพิ่มเติม (เงินเดือน • บัญชีธนาคาร • ผู้ค้ำประกัน / ฉุกเฉิน)"}
            </button>
          </div>

          {showHrExtra && (
          <>
          {/* Section 3: Payroll & Bank (Hidden from Dispatch) */}
          {canViewSensitiveHR && (
          <div className="space-y-3 pt-3 border-t border-slate-100">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#195c72]">
              3. เงินเดือน & บัญชีธนาคารสำหรับโอนค่าเที่ยว
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className={labelCls}>เงินเดือนฐาน (บาท)</label>
                <input
                  type="number"
                  min={0}
                  step="100"
                  className={inputCls}
                  value={form.baseSalary}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      baseSalary: Number(e.target.value),
                    }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>ธนาคาร</label>
                <select
                  className={inputCls}
                  value={form.bankName}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, bankName: e.target.value }))
                  }
                >
                  {THAI_BANKS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>เลขบัญชีธนาคาร</label>
                <input
                  className={inputCls}
                  value={form.bankAccountNo}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, bankAccountNo: e.target.value }))
                  }
                  placeholder="xxx-x-xxxxx-x"
                />
              </div>
            </div>
          </div>
          )}

          {/* Section 4: Emergency & Guarantor */}
          <div className="space-y-3 pt-3 border-t border-slate-100">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#195c72]">
              4. ผู้ติดต่อฉุกเฉิน ผู้ค้ำประกัน & หมายเหตุ
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>ชื่อผู้ติดต่อฉุกเฉิน (ความสัมพันธ์)</label>
                <input
                  className={inputCls}
                  value={form.emergencyContact}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, emergencyContact: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>เบอร์โทรผู้ติดต่อฉุกเฉิน</label>
                <input
                  type="tel"
                  className={inputCls}
                  value={form.emergencyPhone}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, emergencyPhone: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>ชื่อผู้ค้ำประกัน</label>
                <input
                  className={inputCls}
                  value={form.guarantorName}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, guarantorName: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>เบอร์โทรผู้ค้ำประกัน</label>
                <input
                  type="tel"
                  className={inputCls}
                  value={form.guarantorPhone}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, guarantorPhone: e.target.value }))
                  }
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>หมายเหตุ / ประวัติสุขภาพ / ความชำนาญเส้นทาง</label>
                <textarea
                  rows={2}
                  className={inputCls}
                  value={form.note}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, note: e.target.value }))
                  }
                />
              </div>
            </div>
          </div>
          </>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#195c72] hover:bg-[#134758] text-white text-sm font-semibold"
            >
              <Save className="h-4 w-4" />
              บันทึกประวัติ พขร.
            </button>
          </div>
        </form>
      )}

      {/* Affiliation Filter Tabs (Company vs Subcontract) */}
      <div className="flex items-center gap-2 flex-wrap">
        {(["ทั้งหมด", "พขร. ประจำบริษัท", "พขร. รถร่วม"] as const).map((aff) => {
          const cnt =
            aff === "ทั้งหมด"
              ? drivers.length
              : drivers.filter(
                  (d) => (d.driverAffiliation || "พขร. ประจำบริษัท") === aff
                ).length;
          return (
            <button
              key={aff}
              type="button"
              onClick={() => setAffiliationFilter(aff)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                affiliationFilter === aff
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {aff} ({cnt})
            </button>
          );
        })}
      </div>

      {/* Search & Status Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ค้นหารหัสพนักงาน, ชื่อ, เบอร์โทร, เลขใบขับขี่, บัตรท่าเรือ หรือทะเบียนรถ..."
            className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 focus:border-[#195c72] focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
          />
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {["ทั้งหมด", ...DRIVER_STATUSES].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                statusFilter === st
                  ? "bg-[#195c72] text-white border-[#195c72]"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {st}
            </button>
          ))}
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 ml-1">
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-bold ${
                viewMode === "table"
                  ? "bg-[#195c72] text-white"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              ตารางย่อ
            </button>
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-bold ${
                viewMode === "cards"
                  ? "bg-[#195c72] text-white"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              การ์ดละเอียด
            </button>
          </div>
        </div>
      </div>

      {/* Compact Table View (Default — 1 row per driver, 6 daily essentials) */}
      {viewMode === "table" ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              ไม่พบข้อมูลพนักงานขับรถตามเงื่อนไขที่ค้นหา
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-3.5 py-2.5 font-bold">รหัส / ชื่อ พขร.</th>
                    <th className="px-3 py-2.5 font-bold">เบอร์โทร</th>
                    <th className="px-3 py-2.5 font-bold">หัวลากประจำ</th>
                    <th className="px-3 py-2.5 font-bold">ใบขับขี่</th>
                    <th className="px-3 py-2.5 font-bold">บัตรผ่านท่าเรือ</th>
                    <th className="px-3 py-2.5 font-bold">สถานะ</th>
                    <th className="px-3 py-2.5 font-bold text-right">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((d) => {
                    const st = d.driverStatus || "พร้อมวิ่งงาน";
                    const licExp = expiryStatus(d.licenseExpiry, now);
                    const portExp = expiryStatus(d.portPassExpiry, now);
                    const maskedId = d.idCardNo
                      ? d.idCardNo.replace(/^(\d).+(\d{3})$/, "$1-xxxx-xxxxx-$2")
                      : "";
                    return (
                      <tr key={d.id} className="hover:bg-slate-50/70">
                        <td className="px-3.5 py-2.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {d.employeeCode && (
                              <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                                {d.employeeCode}
                              </span>
                            )}
                            <span className="font-bold text-slate-900">
                              {d.name}
                              {d.nickname ? ` (${d.nickname})` : ""}
                            </span>
                            {d.driverAffiliation === "พขร. รถร่วม" ? (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 whitespace-nowrap">
                                รถร่วม{d.subcontractCompany ? ` • ${d.subcontractCompany}` : ""}
                              </span>
                            ) : (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-cyan-50 text-[#195c72] whitespace-nowrap">
                                ประจำบริษัท
                              </span>
                            )}
                          </div>
                          {maskedId && (
                            <div className="text-[10px] text-slate-400 mt-0.5">
                              บัตร ปชช. (PDPA): {maskedId}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">
                          {d.phone || "—"}
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-slate-800 whitespace-nowrap">
                          {d.assignedTractor || "—"}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-slate-800">
                            {d.licenseType?.split(" ")[0] || "ท.3"} {d.licenseNo ? `· ${d.licenseNo}` : ""}
                          </div>
                          {licExp && licExp.level !== "ok" ? (
                            <span className={`inline-block mt-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded ${licExp.level === "expired" ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-800"}`}>
                              {licExp.level === "expired" ? "หมดอายุแล้ว!" : `อีก ${licExp.daysLeft} วัน`}
                            </span>
                          ) : d.licenseExpiry ? (
                            <div className="text-[10px] text-slate-400">หมด {formatThaiDate(d.licenseExpiry)}</div>
                          ) : null}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-slate-800">{d.portPassNo || "—"}</div>
                          {portExp && portExp.level !== "ok" ? (
                            <span className={`inline-block mt-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded ${portExp.level === "expired" ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-800"}`}>
                              {portExp.level === "expired" ? "หมดอายุแล้ว!" : `อีก ${portExp.daysLeft} วัน`}
                            </span>
                          ) : d.portPassExpiry ? (
                            <div className="text-[10px] text-slate-400">หมด {formatThaiDate(d.portPassExpiry)}</div>
                          ) : null}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                              st === "พร้อมวิ่งงาน"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : st === "ลาหยุด"
                                ? "bg-amber-50 text-amber-800 border-amber-200"
                                : "bg-rose-50 text-rose-700 border-rose-200"
                            }`}
                          >
                            {st}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setDocDriverId(d.id);
                                setDocFile(null);
                                setDocNote("");
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-cyan-200 bg-cyan-50/70 text-[11px] font-bold text-[#195c72] hover:bg-cyan-100"
                              title="เปิดแฟ้มเอกสาร พขร. (บัตร ปชช./ใบขับขี่/สัญญาจ้าง)"
                            >
                              <FolderOpen className="h-3.5 w-3.5" />
                              เอกสาร ({(d.driverDocuments || []).length})
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(d)}
                              className="px-2 py-1 rounded-lg border border-slate-300 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                            >
                              ดู/แก้ไข
                            </button>
                            {canViewSensitiveHR && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (confirm(`ต้องการลบข้อมูล พขร. "${d.name}" ใช่ไหม?`)) {
                                    deleteMaster("drivers", d.id);
                                  }
                                }}
                                className="p-1 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                                title="ลบ"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
      /* Driver Cards */
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            ไม่พบข้อมูลพนักงานขับรถตามเงื่อนไขที่ค้นหา
          </div>
        ) : (
          filtered.map((d) => {
            const st = d.driverStatus || "พร้อมวิ่งงาน";
            const licExp = expiryStatus(d.licenseExpiry, now);
            const portExp = expiryStatus(d.portPassExpiry, now);

            return (
              <div
                key={d.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:border-slate-300 transition-all space-y-3"
              >
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    {d.employeeCode && (
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {d.employeeCode}
                      </span>
                    )}
                    <h3 className="text-base font-bold text-slate-900">
                      {d.name}
                      {d.nickname && (
                        <span className="text-sm font-normal text-slate-500 ml-1.5">
                          ({d.nickname})
                        </span>
                      )}
                    </h3>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                        st === "พร้อมวิ่งงาน"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : st === "ลาหยุด"
                          ? "bg-amber-50 text-amber-800 border-amber-200"
                          : "bg-rose-50 text-rose-700 border-rose-200"
                      }`}
                    >
                      {st}
                    </span>
                    {licExp && licExp.level !== "ok" && (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold border ${
                          licExp.level === "expired"
                            ? "bg-rose-100 text-rose-800 border-rose-300"
                            : "bg-amber-100 text-amber-800 border-amber-300"
                        }`}
                      >
                        <AlertTriangle className="h-3 w-3" />
                        {licExp.level === "expired"
                          ? "ใบขับขี่หมดอายุแล้ว!"
                          : `ใบขับขี่หมดอายุใน ${licExp.daysLeft} วัน`}
                      </span>
                    )}
                    {portExp && portExp.level !== "ok" && (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold border ${
                          portExp.level === "expired"
                            ? "bg-rose-100 text-rose-800 border-rose-300"
                            : "bg-amber-100 text-amber-800 border-amber-300"
                        }`}
                      >
                        <AlertTriangle className="h-3 w-3" />
                        {portExp.level === "expired"
                          ? "บัตรผ่านท่าหมดอายุแล้ว!"
                          : `บัตรผ่านท่าหมดอายุใน ${portExp.daysLeft} วัน`}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setDocDriverId(d.id);
                        setDocFile(null);
                        setDocNote("");
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-cyan-200 bg-cyan-50/70 text-xs font-bold text-[#195c72] hover:bg-cyan-100"
                    >
                      <FolderOpen className="h-3.5 w-3.5" />
                      แฟ้มเอกสาร ({(d.driverDocuments || []).length})
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(d)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      แก้ไข
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`ต้องการลบข้อมูล พขร. "${d.name}" ใช่ไหม?`)) {
                          deleteMaster("drivers", d.id);
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      ลบ
                    </button>
                  </div>
                </div>

                {/* Details Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-slate-600 pt-2 border-t border-slate-100">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                      <Phone className="h-3.5 w-3.5 text-cyan-700" />
                      ติดต่อ & รถประจำ
                    </div>
                    <div>โทร: {d.phone || "—"}{d.lineId ? ` · LINE: ${d.lineId}` : ""}</div>
                    <div className="flex items-center gap-1">
                      <Truck className="h-3.5 w-3.5 text-slate-400" />
                      หัวลากประจำ: <strong>{d.assignedTractor || "ยังไม่ระบุ"}</strong>
                    </div>
                    {d.hireDate && <div>เริ่มงาน: {formatThaiDate(d.hireDate)}</div>}
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                      <ShieldCheck className="h-3.5 w-3.5 text-cyan-700" />
                      ใบขับขี่ & บัตรผ่านท่าเรือ
                    </div>
                    <div>
                      {d.licenseType || "ใบขับขี่"}: <strong>{d.licenseNo || "—"}</strong>
                      {d.licenseExpiry && ` (หมด ${formatThaiDate(d.licenseExpiry)})`}
                    </div>
                    <div>
                      บัตรผ่านท่า: <strong>{d.portPassNo || "—"}</strong>
                      {d.portPassExpiry && ` (หมด ${formatThaiDate(d.portPassExpiry)})`}
                    </div>
                  </div>

                  {canViewSensitiveHR && (
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                      <CreditCard className="h-3.5 w-3.5 text-cyan-700" />
                      บัญชีเงินเดือน & ฉุกเฉิน
                    </div>
                    <div>
                      เงินเดือนฐาน:{" "}
                      <strong>
                        {d.baseSalary ? `฿${formatMoney(d.baseSalary)}` : "—"}
                      </strong>
                    </div>
                    <div>
                      {d.bankName || "ธนาคาร"}: {d.bankAccountNo || "—"}
                    </div>
                    {d.emergencyContact && (
                      <div>
                        ฉุกเฉิน: {d.emergencyContact}{" "}
                        {d.emergencyPhone ? `(${d.emergencyPhone})` : ""}
                      </div>
                    )}
                  </div>
                  )}
                </div>

                {d.note && (
                  <div className="text-xs text-slate-500 bg-slate-50 rounded-lg px-3 py-2">
                    หมายเหตุ: {d.note}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
      )}

      {/* Driver Document Vault Modal (12 Categories + Role-Based Privacy) */}
      {(() => {
        const docDriver = docDriverId
          ? state.masters.drivers.find((x) => x.id === docDriverId)
          : null;
        if (!docDriver) return null;
        const allDocs = docDriver.driverDocuments || [];
        const visibleDocs = canViewSensitiveHR
          ? allDocs
          : allDocs.filter((doc) =>
              DRIVER_DISPATCH_ALLOWED_DOCS.includes(doc.category)
            );
        const allowedCats = canViewSensitiveHR
          ? [...DRIVER_DOC_CATEGORIES]
          : DRIVER_DISPATCH_ALLOWED_DOCS;

        const handleUploadDoc = (e: React.FormEvent) => {
          e.preventDefault();
          if (!docFile) return;
          const nextDoc: DriverDocument = {
            id: generateId(),
            category: docCategory,
            fileName: docFile.name,
            fileDataUrl: docFile.dataUrl,
            note: docNote.trim() || undefined,
            uploadedAt: new Date().toISOString(),
          };
          const { id, ...rest } = docDriver;
          saveMaster(
            "drivers",
            { ...rest, driverDocuments: [nextDoc, ...allDocs] },
            id
          );
          setDocFile(null);
          setDocNote("");
        };

        const handleDeleteDoc = (docId: string) => {
          const { id, ...rest } = docDriver;
          saveMaster(
            "drivers",
            { ...rest, driverDocuments: allDocs.filter((x) => x.id !== docId) },
            id
          );
        };

        return (
          <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <FolderOpen className="h-4 w-4 text-[#195c72]" />
                    แฟ้มเอกสารประวัติ พขร. — {docDriver.name}
                    {docDriver.employeeCode ? ` (${docDriver.employeeCode})` : ""}
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {canViewSensitiveHR
                      ? `สิทธิ์ HR/Admin: แนบและดูได้ครบทั้ง 12 หมวด (แนบแล้ว ${allDocs.length} ไฟล์)`
                      : `สิทธิ์ฝ่ายจัดรถ: แสดงเฉพาะเอกสารหน้างาน (รูปถ่าย / ใบขับขี่ / บัตรผ่านท่า / ใบอบรม Safety)`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDocDriverId(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-4">
                {/* Upload Form */}
                <form
                  onSubmit={handleUploadDoc}
                  className="rounded-xl border border-cyan-200 bg-cyan-50/40 p-3.5 space-y-3 text-xs"
                >
                  <div className="font-bold text-[#195c72] flex items-center gap-1.5">
                    <Upload className="h-3.5 w-3.5" />
                    อัปโหลดเอกสารใหม่ (รูปภาพ / PDF)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        หมวดเอกสาร
                      </label>
                      <select
                        value={
                          allowedCats.includes(docCategory)
                            ? docCategory
                            : allowedCats[0]
                        }
                        onChange={(e) =>
                          setDocCategory(e.target.value as DriverDocCategory)
                        }
                        className={inputCls}
                      >
                        {allowedCats.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        หมายเหตุ (เช่น หมดอายุ 2570)
                      </label>
                      <input
                        type="text"
                        value={docNote}
                        onChange={(e) => setDocNote(e.target.value)}
                        placeholder="ระบุรายละเอียดเพิ่มเติม (ไม่บังคับ)"
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const reader = new FileReader();
                        reader.onload = () =>
                          setDocFile({
                            name: f.name,
                            dataUrl: String(reader.result || ""),
                          });
                        reader.readAsDataURL(f);
                      }}
                      className="text-xs text-slate-600 file:mr-2.5 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-[#195c72] file:text-white file:font-semibold"
                    />
                    <button
                      type="submit"
                      disabled={!docFile}
                      className="shrink-0 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-bold text-xs"
                    >
                      บันทึกไฟล์เข้าแฟ้ม
                    </button>
                  </div>
                </form>

                {/* Attached Documents List */}
                {visibleDocs.length === 0 ? (
                  <div className="text-center py-8 text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
                    ยังไม่มีไฟล์เอกสารในแฟ้มนี้ — เลือกหมวดด้านบนแล้วอัปโหลดไฟล์รูป/PDF ได้เลยครับ
                  </div>
                ) : (
                  <div className="space-y-2">
                    {visibleDocs.map((doc) => (
                      <div
                        key={doc.id}
                        className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-white hover:border-cyan-200 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900">
                            {doc.category}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {doc.fileName}
                            {doc.note ? ` • ${doc.note}` : ""}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <a
                            href={doc.fileDataUrl}
                            download={doc.fileName}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold text-[11px] hover:bg-emerald-100"
                          >
                            <Download className="h-3.5 w-3.5" />
                            เปิด/โหลด
                          </a>
                          {canViewSensitiveHR && (
                            <button
                              type="button"
                              onClick={() => handleDeleteDoc(doc.id)}
                              className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                              title="ลบไฟล์"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
