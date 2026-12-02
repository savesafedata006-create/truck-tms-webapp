"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Shield, Truck, X, Sparkles } from "lucide-react";
import { useTMS } from "./TMSProvider";
import { DEPARTMENT_ROLES, type DepartmentRole } from "@/types/tms";

const roleKeys = Object.keys(DEPARTMENT_ROLES) as DepartmentRole[];

export function PortalLoginModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const { state, setActiveRole, showToast } = useTMS();
  const [empCode, setEmpCode] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");

  if (!open) return null;

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const normalized = empCode.trim().toUpperCase().replace(/-/g, "");
    const user = (state.users || []).find(
      (u) => u.employeeCode.toUpperCase().replace(/-/g, "") === normalized
    );
    if (!user) {
      setError(`ไม่พบรหัสพนักงาน "${empCode.trim().toUpperCase()}" ในระบบ`);
      return;
    }
    if (!user.active) {
      setError("บัญชีพนักงานนี้ถูกระงับการใช้งานโดยฝ่ายไอที");
      return;
    }
    if (pin.trim() !== user.pin) {
      setError("รหัส PIN ไม่ถูกต้อง (ค่าเริ่มต้นทดสอบ: 1234)");
      return;
    }

    setActiveRole(user.role);
    showToast(`เข้าสู่ระบบ: ${user.name} (${DEPARTMENT_ROLES[user.role].shortLabel})`);
    onClose();
    router.push(DEPARTMENT_ROLES[user.role].defaultPath);
  };

  const handleQuickLogin = (role: DepartmentRole) => {
    setActiveRole(role);
    showToast(`สลับเข้าใช้งานแผนก: ${DEPARTMENT_ROLES[role].label}`);
    onClose();
    router.push(DEPARTMENT_ROLES[role].defaultPath);
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#102336] text-white px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-cyan-500/20 border border-cyan-400/30 flex items-center justify-center text-cyan-300">
              <Truck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">
                เข้าสู่ระบบ Truck TMS Pro (8 แผนก)
              </h2>
              <p className="text-xs text-slate-300">
                ล็อกอินด้วยรหัสพนักงาน + PIN หรือเลือก Demo Quick Login 1 คลิก
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <form onSubmit={handleLogin} className="space-y-3">
            {error && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs font-semibold text-rose-700">
                {error}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  รหัสพนักงาน (เช่น ADM-001, DSP-001)
                </label>
                <input
                  required
                  value={empCode}
                  onChange={(e) => setEmpCode(e.target.value)}
                  placeholder="ADM-001"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono font-bold text-slate-900 focus:border-[#195c72] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  รหัส PIN 4 หลัก
                </label>
                <input
                  required
                  type="password"
                  inputMode="numeric"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="1234"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono tracking-widest text-slate-900 focus:border-[#195c72] focus:outline-none"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#195c72] hover:bg-[#134758] text-white text-sm font-bold flex items-center justify-center gap-2"
            >
              <Lock className="h-4 w-4" />
              เข้าสู่ระบบด้วยรหัสพนักงาน
            </button>
          </form>

          <div className="pt-4 border-t border-slate-200 space-y-2.5">
            <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              Demo Quick Login (เข้าทดสอบแยก 8 แผนกใน 1 คลิก)
            </div>
            <div className="grid grid-cols-2 gap-2">
              {roleKeys.map((rk) => (
                <button
                  key={rk}
                  type="button"
                  onClick={() => handleQuickLogin(rk)}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 hover:border-[#195c72] hover:bg-cyan-50/50 text-left transition-colors"
                >
                  <Shield className="h-3.5 w-3.5 text-[#195c72] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">
                      {DEPARTMENT_ROLES[rk].shortLabel}
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      {DEPARTMENT_ROLES[rk].defaultPath}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
