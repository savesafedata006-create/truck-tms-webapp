"use client";

import React, { useEffect, useState } from "react";
import {
  Server,
  ShieldCheck,
  Users,
  Download,
  Upload,
  Plus,
  Trash2,
  Edit3,
  X,
  Save,
  Cloud,
  HardDrive,
  History,
  Building2,
} from "lucide-react";
import { useTMS } from "@/components/TMSProvider";
import {
  DEPARTMENT_ROLES,
  generateNextEmployeeCode,
  ROLE_CODE_PREFIX,
  THAI_BANKS,
  type DepartmentRole,
  type SystemUser,
  type TMSState,
} from "@/types/tms";
import { todayISO } from "@/lib/calculations";

const roleKeys = Object.keys(DEPARTMENT_ROLES) as DepartmentRole[];

const dateTimeFmt = new Intl.DateTimeFormat("th-TH", {
  timeZone: "Asia/Bangkok",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export default function ITAdminPage() {
  const {
    state,
    ready,
    mode,
    saveSystemUser,
    deleteSystemUser,
    updateCompanyProfile,
    importFullState,
    showToast,
  } = useTMS();

  const [companyForm, setCompanyForm] = useState({
    name: "",
    address: "",
    taxId: "",
    phone: "",
    bankAccount: "",
  });

  useEffect(() => {
    if (state.companyProfile) {
      setCompanyForm({
        name: state.companyProfile.name || "",
        address: state.companyProfile.address || "",
        taxId: state.companyProfile.taxId || "",
        phone: state.companyProfile.phone || "",
        bankAccount: state.companyProfile.bankAccount || "",
      });
    }
  }, [state.companyProfile]);

  const [showUserForm, setShowUserForm] = useState(false);
  const [editingUser, setEditingUser] = useState<SystemUser | null>(null);
  const [form, setForm] = useState({
    employeeCode: "",
    name: "",
    role: "dispatch" as DepartmentRole,
    pin: "1234",
    active: true,
    phone: "",
    baseSalary: 20000,
    bankName: THAI_BANKS[0],
    bankAccountNo: "",
  });

  const users = state.users || [];
  const logs = state.auditLogs || [];

  const openNewUser = () => {
    setEditingUser(null);
    const defaultRole: DepartmentRole = "dispatch";
    setForm({
      employeeCode: generateNextEmployeeCode(
        defaultRole,
        users.map((u) => u.employeeCode)
      ),
      name: "",
      role: defaultRole,
      pin: "1234",
      active: true,
      phone: "",
      baseSalary: 20000,
      bankName: THAI_BANKS[0],
      bankAccountNo: "",
    });
    setShowUserForm(true);
  };

  const openEditUser = (u: SystemUser) => {
    setEditingUser(u);
    setForm({
      employeeCode: u.employeeCode,
      name: u.name,
      role: u.role,
      pin: u.pin,
      active: u.active,
      phone: u.phone || "",
      baseSalary: Number(u.baseSalary || 0),
      bankName: u.bankName || THAI_BANKS[0],
      bankAccountNo: u.bankAccountNo || "",
    });
    setShowUserForm(true);
  };

  const handleSaveUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.employeeCode.trim() || !form.name.trim()) return;
    saveSystemUser(
      {
        employeeCode: form.employeeCode.trim().toUpperCase(),
        name: form.name.trim(),
        role: form.role,
        pin: form.pin.trim() || "1234",
        active: form.active,
        phone: form.phone.trim() || undefined,
        baseSalary: Number(form.baseSalary) || 0,
        bankName: form.bankName || undefined,
        bankAccountNo: form.bankAccountNo.trim() || undefined,
      },
      editingUser?.id
    );
    setShowUserForm(false);
    setEditingUser(null);
  };

  const handleExportBackup = () => {
    const json = JSON.stringify(state, null, 2);
    const blob = new Blob([json], { type: "application/json;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `truck-tms-backup-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("ดาวน์โหลดไฟล์ Backup (.json) เรียบร้อยแล้ว");
  };

  const handleImportBackup = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || "")) as TMSState;
        if (!parsed || !parsed.masters || !Array.isArray(parsed.jobs)) {
          showToast("ไฟล์ Backup ไม่ถูกต้อง");
          return;
        }
        if (
          confirm(
            "ยืนยันการกู้คืนข้อมูลจากไฟล์นี้? ข้อมูลปัจจุบันจะถูกแทนที่ด้วยไฟล์ Backup"
          )
        ) {
          importFullState(parsed);
        }
      } catch {
        showToast("อ่านไฟล์ JSON ไม่สำเร็จ");
      }
    };
    reader.readAsText(file);
  };

  if (!ready) {
    return (
      <div className="py-16 text-center text-slate-500 text-sm">
        กำลังโหลดศูนย์ควบคุมระบบไอที...
      </div>
    );
  }

  const inputCls =
    "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#195c72] focus:outline-none";

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Server className="h-6 w-6 text-[#195c72]" />
            ศูนย์ควบคุมไอที & จัดการผู้ใช้งาน (IT Admin)
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            ตรวจสอบสถานะระบบ/ฐานข้อมูล, จัดการสิทธิ์ 8 แผนก, สำรองข้อมูล Backup/Restore และตรวจ Audit Log
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleExportBackup}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
          >
            <Download className="h-4 w-4" />
            สำรองข้อมูล (.json)
          </button>
          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer">
            <Upload className="h-4 w-4 text-cyan-700" />
            กู้คืนข้อมูล (.json)
            <input
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => handleImportBackup(e.target.files?.[0])}
            />
          </label>
        </div>
      </div>

      {/* System Status Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>โหมดฐานข้อมูล</span>
            {mode === "supabase" ? (
              <Cloud className="h-4 w-4 text-emerald-600" />
            ) : (
              <HardDrive className="h-4 w-4 text-amber-600" />
            )}
          </div>
          <div className="text-lg font-bold text-slate-900 mt-1">
            {mode === "supabase" ? "Cloud Supabase" : "Local Storage"}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>บัญชีผู้ใช้ทั้งหมด</span>
            <Users className="h-4 w-4 text-cyan-700" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            {users.length}{" "}
            <span className="text-xs font-normal text-slate-500">บัญชี</span>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>บุ๊กกิ้ง / ลูกค้า / รถ</span>
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="text-sm font-bold text-slate-900 mt-2">
            {state.jobs.length} งาน · {state.masters.customers.length} ลูกค้า ·{" "}
            {state.masters.vehicles.length} รถ/หาง
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Audit Log สะสม</span>
            <History className="h-4 w-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            {logs.length}{" "}
            <span className="text-xs font-normal text-slate-500">รายการ</span>
          </div>
        </div>
      </div>

      {/* Company Profile Settings (Shared across all A4 Prints) */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!companyForm.name.trim()) return;
          updateCompanyProfile({
            name: companyForm.name.trim(),
            address: companyForm.address.trim(),
            taxId: companyForm.taxId.trim(),
            phone: companyForm.phone.trim(),
            bankAccount: companyForm.bankAccount.trim(),
          });
        }}
        className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4"
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Building2 className="h-4 w-4 text-[#195c72]" />
              ข้อมูลหัวบริษัท & บัญชีรับโอน (ใช้ร่วมกันทุกเอกสารพิมพ์ A4)
            </h2>
            <p className="text-xs text-slate-500">
              ข้อมูลชุดนี้จะถูกดึงไปแสดงอัตโนมัติบน ใบเสนอราคา, ใบวางบิล, ใบสั่งงาน พขร. และสลิปค่าเที่ยว
            </p>
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#195c72] hover:bg-[#134758] text-white text-xs font-semibold"
          >
            <Save className="h-3.5 w-3.5" />
            บันทึกข้อมูลบริษัท
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div className="sm:col-span-2 lg:col-span-1">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              ชื่อบริษัท *
            </label>
            <input
              required
              className={inputCls}
              value={companyForm.name}
              onChange={(e) =>
                setCompanyForm((p) => ({ ...p, name: e.target.value }))
              }
              placeholder="บริษัท ... ทรานสปอร์ต จำกัด"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              เลขประจำตัวผู้เสียภาษี (13 หลัก)
            </label>
            <input
              className={inputCls}
              value={companyForm.taxId}
              onChange={(e) =>
                setCompanyForm((p) => ({ ...p, taxId: e.target.value }))
              }
              placeholder="0205560012345"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              เบอร์โทรศัพท์ติดต่อบริษัท
            </label>
            <input
              className={inputCls}
              value={companyForm.phone}
              onChange={(e) =>
                setCompanyForm((p) => ({ ...p, phone: e.target.value }))
              }
              placeholder="038-123-456"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              ที่อยู่สำนักงานใหญ่ (บนหัวบิล)
            </label>
            <input
              className={inputCls}
              value={companyForm.address}
              onChange={(e) =>
                setCompanyForm((p) => ({ ...p, address: e.target.value }))
              }
              placeholder="เลขที่ ... ต.ทุ่งสุขลา อ.ศรีราชา จ.ชลบุรี 20230"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              เลขบัญชีธนาคารรับโอนเงิน (แสดงท้ายใบวางบิล A4)
            </label>
            <input
              className={inputCls}
              value={companyForm.bankAccount}
              onChange={(e) =>
                setCompanyForm((p) => ({ ...p, bankAccount: e.target.value }))
              }
              placeholder="ธ.กสิกรไทย เลขบัญชี xxx-x-xxxxx-x ชื่อบัญชี บจก. ..."
            />
          </div>
        </div>
      </form>

      {/* User & Department Role Management */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              จัดการบัญชีผู้ใช้งาน & สิทธิ์ 8 แผนก (RBAC)
            </h2>
            <p className="text-xs text-slate-500">
              รันรหัสพนักงานอัตโนมัติตามแผนก 3 หลัก (ออฟฟิศ:{" "}
              <span className="font-mono font-semibold text-slate-700">
                ADM / SLS / DSP / FLT / ACC / HR / IT-001
              </span>{" "}
              · พขร.:{" "}
              <span className="font-mono font-semibold text-slate-700">
                DRV-001
              </span>
              ) พร้อมเชื่อมข้อมูลเงินเดือนเข้าหน้า /payroll
            </p>
          </div>
          <button
            type="button"
            onClick={openNewUser}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#195c72] hover:bg-[#134758] text-white text-xs font-semibold"
          >
            <Plus className="h-4 w-4" />
            เพิ่มบัญชีพนักงาน
          </button>
        </div>

        {showUserForm && (
          <form
            onSubmit={handleSaveUser}
            className="rounded-xl border border-cyan-200 bg-cyan-50/30 p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900">
                {editingUser ? `แก้ไขบัญชี ${editingUser.employeeCode}` : "เพิ่มบัญชีพนักงานใหม่"}
              </h3>
              <button
                type="button"
                onClick={() => setShowUserForm(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  รหัสพนักงาน *
                </label>
                <input
                  required
                  className={inputCls}
                  value={form.employeeCode}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, employeeCode: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  ชื่อ–นามสกุล / ตำแหน่ง *
                </label>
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
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  แผนก / สิทธิ์การใช้งาน
                </label>
                <select
                  className={inputCls}
                  value={form.role}
                  onChange={(e) => {
                    const nextRole = e.target.value as DepartmentRole;
                    setForm((p) => ({
                      ...p,
                      role: nextRole,
                      employeeCode: editingUser
                        ? p.employeeCode
                        : generateNextEmployeeCode(
                            nextRole,
                            users.map((u) => u.employeeCode)
                          ),
                    }));
                  }}
                >
                  {roleKeys.map((rk) => (
                    <option key={rk} value={rk}>
                      [{ROLE_CODE_PREFIX[rk]}] {DEPARTMENT_ROLES[rk].label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  PIN เข้าใช้งาน
                </label>
                <input
                  className={inputCls}
                  value={form.pin}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, pin: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  เบอร์โทรติดต่อ
                </label>
                <input
                  className={inputCls}
                  value={form.phone}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, phone: e.target.value }))
                  }
                  placeholder="08x-xxx-xxxx"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  เงินเดือนพื้นฐาน (บาท/เดือน)
                </label>
                <input
                  type="number"
                  min={0}
                  className={inputCls}
                  value={form.baseSalary || ""}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      baseSalary: Number(e.target.value),
                    }))
                  }
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  ธนาคารรับเงินเดือน
                </label>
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
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  เลขบัญชีรับเงินเดือน
                </label>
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
            <div className="flex items-center justify-between pt-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, active: e.target.checked }))
                  }
                />
                เปิดใช้งานบัญชีนี้ (Active)
              </label>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#195c72] text-white text-xs font-semibold"
              >
                <Save className="h-3.5 w-3.5" />
                บันทึกบัญชี
              </button>
            </div>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-3 py-2.5">รหัส</th>
                <th className="px-3 py-2.5">ชื่อผู้ใช้งาน</th>
                <th className="px-3 py-2.5">แผนก / บทบาท</th>
                <th className="px-3 py-2.5">สถานะ</th>
                <th className="px-3 py-2.5 text-right">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/70">
                  <td className="px-3 py-2.5 font-mono font-bold text-slate-800">
                    {u.employeeCode}
                  </td>
                  <td className="px-3 py-2.5 font-semibold text-slate-900">
                    {u.name}
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="px-2 py-0.5 rounded-full bg-cyan-50 text-cyan-900 border border-cyan-200 font-semibold">
                      {DEPARTMENT_ROLES[u.role]?.shortLabel || u.role}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      className={`px-2 py-0.5 rounded-full font-bold ${
                        u.active
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {u.active ? "ใช้งานอยู่" : "ระงับสิทธิ์"}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right space-x-1.5">
                    <button
                      type="button"
                      onClick={() => openEditUser(u)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 text-slate-700 hover:bg-white"
                    >
                      <Edit3 className="h-3 w-3" />
                      แก้
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`ลบบัญชี ${u.employeeCode} ใช่ไหม?`)) {
                          deleteSystemUser(u.id);
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-rose-200 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* System-wide Audit Log */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <History className="h-4 w-4 text-amber-600" />
          ประวัติการเปลี่ยนแปลงข้อมูลทั้งระบบ (Audit Log ล่าสุด)
        </h2>
        {logs.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-6">
            ยังไม่มีประวัติการแก้ไขข้อมูล
          </p>
        ) : (
          <div className="divide-y divide-slate-100 text-xs">
            {logs.slice(0, 20).map((log) => (
              <div
                key={log.id}
                className="py-2.5 flex items-center justify-between gap-2 flex-wrap"
              >
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`px-2 py-0.5 rounded-full font-bold ${
                      log.action === "CREATE"
                        ? "bg-emerald-50 text-emerald-700"
                        : log.action === "UPDATE"
                        ? "bg-amber-50 text-amber-800"
                        : "bg-rose-50 text-rose-700"
                    }`}
                  >
                    {log.action}
                  </span>
                  <span className="font-mono text-slate-500">
                    [{log.entityType}]
                  </span>
                  <span className="font-semibold text-slate-900">
                    {log.entityName}
                  </span>
                  <span className="text-slate-500">{log.summary}</span>
                </div>
                <span className="text-slate-400">
                  {dateTimeFmt.format(new Date(log.timestamp))}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
