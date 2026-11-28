import React, { useState, useEffect } from 'react';
import {
  Truck, ShieldCheck, CalendarClock, Fuel, Receipt, TrendingUp, Lock, ArrowLeft, UserPlus, ScanLine, KeyRound, Plus, Trash2, X, Users, QrCode, Printer, Server
} from 'lucide-react';
import { api, printOfficialA4 } from '../api.js';

export const DEPARTMENTS = [
  {
    role: 'admin',
    title: 'ผู้บริหาร / เจ้าของกิจการ',
    subtitle: 'Admin & Executive Control',
    desc: 'ดูภาพรวมกำไรสุทธิ, คุมทุกแผนก, ล็อกงวดบัญชี, ดูประวัติ Audit Trail และจัดการรหัสพนักงาน',
    icon: ShieldCheck,
    color: 'from-slate-800 to-slate-950',
    badge: 'bg-emerald-500/20 text-emerald-300',
    sampleCode: 'ADM01',
    samplePin: '1234'
  },
  {
    role: 'dispatcher',
    title: 'ฝ่ายจัดรถ & วางแผนงาน',
    subtitle: 'Dispatch & 24/7 Shift Operations',
    desc: 'กระดานจัดคิว 10 หัว : 30 หาง, สลับหัวฉุกเฉินเมื่อรถเสีย, เช็กเวลาเข้าเมือง กทม. และส่งมอบกะ',
    icon: CalendarClock,
    color: 'from-blue-600 to-blue-800',
    badge: 'bg-white/20 text-white',
    sampleCode: 'DSP01',
    samplePin: '1111'
  },
  {
    role: 'fuel',
    title: 'ฝ่ายคุมน้ำมันเชื้อเพลิง',
    subtitle: 'Fuel Control & Audit',
    desc: 'คุมงบน้ำมันมาตรฐาน, สแกนบิล/ใบกำกับภาษี, เช็กเรทน้ำมันรายหางพ่วงและจับผิดการกินน้ำมัน',
    icon: Fuel,
    color: 'from-amber-500 to-orange-600',
    badge: 'bg-white/20 text-white',
    sampleCode: 'FUEL01',
    samplePin: '4444'
  },
  {
    role: 'accounting',
    title: 'ฝ่ายบัญชี & การเงิน',
    subtitle: 'Billing, Tax 50 ทวิ & Payroll',
    desc: 'ออกใบวางบิล/ใบเสร็จ/50 ทวิ, แยกเงินสำรองจ่าย, เงินเดือนคนขับ, สัญญาหักเงิน และปิดงบ/ล็อกงวด',
    icon: Receipt,
    color: 'from-emerald-600 to-teal-700',
    badge: 'bg-white/20 text-white',
    sampleCode: 'ACC01',
    samplePin: '2222'
  },
  {
    role: 'sales',
    title: 'ฝ่ายขาย & การตลาด B2B',
    subtitle: 'Sales CRM & Growth',
    desc: 'ติดตามลูกค้า CRM, วิเคราะห์ลูกค้าเกรด A/B/C, ขายเที่ยวเปล่าขากลับ, คำนวณราคาและเอกสารท่าเรือ',
    icon: TrendingUp,
    color: 'from-indigo-600 to-purple-700',
    badge: 'bg-white/20 text-white',
    sampleCode: 'SLS01',
    samplePin: '3333'
  },
  {
    role: 'it',
    title: 'ฝ่ายไอที & ดูแลระบบ (IT)',
    subtitle: 'Server, LAN, GPS & Helpdesk',
    desc: 'เช็กสถานะเครื่องแม่, วงแลน, สำรองฐานข้อมูล SQLite, คุมทะเบียน GPS/กล้องหน้ารถ, รับแจ้งซ่อม และดูประวัติ IP',
    icon: Server,
    color: 'from-cyan-600 to-sky-800',
    badge: 'bg-white/20 text-white',
    sampleCode: 'IT01',
    samplePin: '9999'
  }
];

export default function PortalLoginScreen({ onLoginSuccess }) {
  const [selectedDept, setSelectedDept] = useState(null);
  const [staffCode, setStaffCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoMode, setDemoMode] = useState(true);
  const [qrOpen, setQrOpen] = useState(false);
  const [lanUrl, setLanUrl] = useState('');

  useEffect(() => {
    api('/api/app-settings').then((r) => setDemoMode(Boolean(r.demo_mode))).catch(() => {});
    api('/api/job-postings').then((r) => {
      if (r.lan_urls?.length) setLanUrl(r.lan_urls[0]);
    }).catch(() => {});
  }, []);

  const handleDemoQuickLogin = async (dept) => {
    setLoading(true);
    setError('');
    try {
      const res = await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          role: dept.role,
          staff_code: dept.sampleCode,
          password: dept.samplePin
        })
      });
      onLoginSuccess(res.user);
    } catch (err) {
      // Fallback if default pin was already changed by user
      onLoginSuccess({
        id: 0,
        staff_code: `DEMO-${dept.role.toUpperCase()}`,
        full_name: `ทดลองใช้ (${dept.title})`,
        role: dept.role
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSelectDept = (dept) => {
    setSelectedDept(dept);
    setStaffCode('');
    setPassword('');
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedDept) return;
    setLoading(true);
    setError('');
    try {
      const res = await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          role: selectedDept.role,
          staff_code: staffCode,
          password
        })
      });
      onLoginSuccess(res.user);
    } catch (err) {
      setError(err.message || 'เข้าสู่ระบบไม่สำเร็จ');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="portal-mesh min-h-screen text-slate-100 flex flex-col justify-between p-4 sm:p-8">
      {/* Top Brand Header */}
      <div className="mx-auto w-full max-w-6xl animate-fade-up">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/5 px-5 py-4 backdrop-blur-md shadow-xl">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-500/30 ring-1 ring-white/20">
              <Truck className="h-7 w-7" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">Truck TMS</h1>
                <span className="rounded-full bg-emerald-500/20 border border-emerald-400/30 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">ENTERPRISE CLOUD</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-300">ระบบบริหารงานขนส่งรถหัวลาก ครบ 6 ฝ่าย • เลือกแผนกที่ต้องการเข้าใช้งานด้านล่าง</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setQrOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow-sm"
            >
              <QrCode className="h-4 w-4" /> QR เชื่อมมือถือ / สมัครงาน
            </button>
            <a
              href="/?board=jobs"
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20"
            >
              📢 บอร์ดรับสมัครงาน
            </a>
            <a
              href="/?register=driver"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-emerald-400 hover:bg-slate-800"
            >
              <UserPlus className="h-4 w-4" /> พขร. ลงทะเบียนเอง
            </a>
            <a
              href="/?scan=bill"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-sky-400 hover:bg-slate-800"
            >
              <ScanLine className="h-4 w-4" /> สแกนบิลจากมือถือ
            </a>
          </div>
        </div>

        {/* STEP 1: SELECT DEPARTMENT */}
        {!selectedDept ? (
          <div className="mt-8 space-y-6">
            {/* DEMO QUICK-LOGIN BAR (Automatically hidden when switched to Production Mode) */}
            {demoMode && (
              <div className="rounded-2xl border border-amber-400/40 bg-amber-500/10 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-extrabold text-amber-300">
                    🧪 โหมดเวอร์ชั่นทดลองใช้ (Demo Quick Login) — คลิกเข้าทดลองแต่ละฝ่ายได้ทันทีโดยไม่ต้องกรอกรหัส
                  </div>
                  <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[10px] font-bold text-amber-200">
                    เมื่อใช้งานจริง Admin กดปิดโหมด Demo ในระบบได้ใน 1 คลิก
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {DEPARTMENTS.map((d) => (
                    <button
                      key={`demo-${d.role}`}
                      type="button"
                      disabled={loading}
                      onClick={() => handleDemoQuickLogin(d)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow-sm transition disabled:opacity-50"
                    >
                      ⚡ ทดลองเข้า: {d.title}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="text-center space-y-1">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/15 border border-blue-500/30 px-3.5 py-1 text-xs font-bold text-blue-300">
                ขั้นตอนที่ 1 : เลือกฝ่ายที่ต้องการเข้าใช้งาน
              </div>
              <h2 className="text-2xl font-bold text-white">คุณกำลังเข้าสู่ระบบในฐานะฝ่ายใด?</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {DEPARTMENTS.map((dept) => {
                const Icon = dept.icon;
                return (
                  <button
                    key={dept.role}
                    type="button"
                    onClick={() => handleSelectDept(dept)}
                    className={`group relative overflow-hidden text-left rounded-3xl bg-gradient-to-br ${dept.color} p-6 shadow-xl border border-white/15 hover:-translate-y-1 hover:shadow-2xl hover:border-white/35 transition-all duration-200 flex flex-col justify-between min-h-[200px]`}
                  >
                    <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/10 blur-2xl group-hover:bg-white/20 transition" />
                    <div className="relative">
                      <div className="flex items-center justify-between">
                        <div className="rounded-2xl bg-white/15 backdrop-blur-xs p-3 text-white ring-1 ring-white/20 group-hover:scale-105 transition">
                          <Icon className="h-6 w-6" />
                        </div>
                        <span className={`rounded-full px-3 py-1 text-[11px] font-bold backdrop-blur-xs ${dept.badge}`}>
                          เข้าฝ่ายนี้ →
                        </span>
                      </div>
                      <h3 className="mt-4 text-lg font-extrabold text-white tracking-tight">{dept.title}</h3>
                      <div className="text-[11px] font-semibold text-white/70">{dept.subtitle}</div>
                      <p className="mt-2 text-xs leading-relaxed text-white/85">{dept.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          /* STEP 2: ENTER REGISTERED STAFF CODE & PASSWORD */
          <div className="mt-10 mx-auto max-w-md">
            <button
              type="button"
              onClick={() => setSelectedDept(null)}
              className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" /> กลับไปเลือกฝ่ายอื่น
            </button>

            <div className="overflow-hidden rounded-3xl bg-white text-slate-900 shadow-2xl">
              <div className={`bg-gradient-to-r ${selectedDept.color} p-6 text-white`}>
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-white/15 p-3">
                    {React.createElement(selectedDept.icon, { className: 'h-6 w-6' })}
                  </div>
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-white/75">ขั้นตอนที่ 2 : ยืนยันตัวตนเข้าสู่ระบบ</div>
                    <h2 className="text-xl font-extrabold">{selectedDept.title}</h2>
                  </div>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">
                    รหัสพนักงานที่ลงทะเบียน (ไม่บังคับ — ระบุเพื่อบันทึกชื่อในประวัติ)
                  </label>
                  <div className="relative">
                    <KeyRound className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      value={staffCode}
                      onChange={(e) => setStaffCode(e.target.value)}
                      placeholder={`เช่น ${selectedDept.sampleCode} (หรือเว้นว่างไว้)`}
                      className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2.5 text-sm font-semibold uppercase focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">
                    รหัสผ่าน / PIN ประจำตัวหรือประจำฝ่าย *
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="password"
                      autoFocus
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="กรอกรหัสผ่าน / PIN"
                      className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2.5 text-base font-bold tracking-widest focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>

                {error && (
                  <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                    ⚠️ {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className={`w-full rounded-xl bg-gradient-to-r ${selectedDept.color} py-3 text-sm font-extrabold text-white shadow-md hover:opacity-95 disabled:opacity-50`}
                >
                  {loading ? 'กำลังตรวจสอบสิทธิ์...' : `เข้าสู่ระบบ ${selectedDept.title}`}
                </button>

                {demoMode && (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-[11px] text-amber-900 text-center space-y-2">
                    <div>
                      โหมดทดลองใช้: รหัสพนักงาน <b>{selectedDept.sampleCode}</b> • PIN <b>{selectedDept.samplePin}</b>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDemoQuickLogin(selectedDept)}
                      className="rounded-lg bg-amber-400 hover:bg-amber-300 px-3 py-1.5 text-xs font-extrabold text-slate-950"
                    >
                      ⚡ เข้าทดลองใช้ฝ่ายนี้ทันที (ไม่ต้องพิมพ์รหัส)
                    </button>
                  </div>
                )}
              </form>
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="mx-auto mt-10 w-full max-w-6xl border-t border-slate-800 pt-4 text-center text-xs text-slate-400 space-y-1">
        <div>
          🌐 เครื่องอื่น / มือถือในวง Wi-Fi เดียวกันเข้าทดสอบระบบได้ที่:{' '}
          <span className="font-mono font-bold text-emerald-400">{lanUrl || window.location.origin}</span>
        </div>
        <div className="text-slate-500">
          Truck TMS Local Enterprise Edition • ฐานข้อมูล SQLite ปลอดภัยบนเครื่องบริษัท • บันทึกประวัติ IP & ผู้ใช้งานอัตโนมัติ
        </div>
      </div>

      {/* Instant QR Code Modal right from Home Portal */}
      {qrOpen && (() => {
        const isPublicOrigin = typeof window !== 'undefined' && !/^https?:\/\/(localhost|127\.0\.0\.1)/i.test(window.location.origin);
        const base = isPublicOrigin ? window.location.origin : (lanUrl || window.location.origin);
        const boardUrl = `${base}/?board=jobs`;
        const regUrl = `${base}/?register=driver`;
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4" onClick={() => setQrOpen(false)}>
            <div className="w-full max-w-4xl rounded-3xl bg-white text-slate-900 shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between border-b bg-slate-50 px-5 py-3.5">
                <div className="font-extrabold text-sm flex items-center gap-2 text-slate-800">
                  <QrCode className="h-5 w-5 text-emerald-600" /> QR Code เชื่อมต่อวงแลน Wi-Fi (สแกนเข้าทดสอบระบบ / สมัครงาน)
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => printOfficialA4('QR_TruckTMS_LAN')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-3.5 py-1.5 text-xs font-bold text-white"
                  >
                    <Printer className="h-4 w-4" /> พิมพ์ A4
                  </button>
                  <button type="button" onClick={() => setQrOpen(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-200"><X className="h-5 w-5" /></button>
                </div>
              </div>
              <div id="printable-payslip" className="p-6 text-center space-y-5">
                <div>
                  <div className="text-xl font-extrabold text-slate-900">เชื่อมต่อระบบ Truck TMS ผ่าน Wi-Fi วงแลนเดียวกัน</div>
                  <div className="text-xs text-slate-500 mt-0.5">เชื่อมต่อ Wi-Fi เดียวกับเครื่องแม่ แล้วเปิดกล้องมือถือสแกน QR Code ด้านล่างได้เลยครับ (ระบบเก็บประวัติ IP อัตโนมัติ)</div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="rounded-2xl border-2 border-slate-800 p-4 space-y-2">
                    <div className="rounded-lg bg-slate-900 text-white py-1.5 font-bold text-xs">1. เข้าทดสอบระบบ TMS (ทุกฝ่าย)</div>
                    <img src={`/api/qr?url=${encodeURIComponent(base)}`} alt="QR TMS App" className="mx-auto h-44 w-44" />
                    <div className="font-mono text-[11px] text-slate-600 break-all">{base}</div>
                  </div>
                  <div className="rounded-2xl border-2 border-blue-600 p-4 space-y-2">
                    <div className="rounded-lg bg-blue-600 text-white py-1.5 font-bold text-xs">2. บอร์ดตำแหน่งว่าง & ประกาศ</div>
                    <img src={`/api/qr?url=${encodeURIComponent(boardUrl)}`} alt="QR Board" className="mx-auto h-44 w-44" />
                    <div className="font-mono text-[11px] text-slate-600 break-all">{boardUrl}</div>
                  </div>
                  <div className="rounded-2xl border-2 border-emerald-600 p-4 space-y-2">
                    <div className="rounded-lg bg-emerald-600 text-white py-1.5 font-bold text-xs">3. สมัครงาน พขร. ออนไลน์</div>
                    <img src={`/api/qr?url=${encodeURIComponent(regUrl)}`} alt="QR Apply" className="mx-auto h-44 w-44" />
                    <div className="font-mono text-[11px] text-slate-600 break-all">{regUrl}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

export function StaffUsersModal({ open, onClose }) {
  const [users, setUsers] = useState([]);
  const [demoMode, setDemoMode] = useState(true);
  const [form, setForm] = useState({ staff_code: '', full_name: '', role: 'dispatcher', password_pin: '' });
  const [msg, setMsg] = useState('');

  const loadUsers = async () => {
    const [u, s] = await Promise.all([api('/api/staff-users'), api('/api/app-settings')]);
    setUsers(u);
    setDemoMode(Boolean(s.demo_mode));
  };

  const toggleDemoMode = async () => {
    const next = !demoMode;
    if (!next && !confirm('ยืนยันปิดโหมดทดลองใช้ (Demo)?\nปุ่มล็อกอิน Demo และคำใบ้รหัสผ่านหน้าแรกจะถูกซ่อนทั้งหมดเพื่อให้ใช้งานจริงอย่างปลอดภัย')) return;
    const res = await api('/api/app-settings', { method: 'POST', body: JSON.stringify({ demo_mode: next }) });
    setDemoMode(Boolean(res.demo_mode));
    setMsg(res.demo_mode ? 'เปิดโหมดทดลองใช้ (Demo) แล้ว' : 'ปิดโหมดทดลองใช้แล้ว — ระบบเข้าสู่โหมดใช้งานจริง (Production)!');
  };

  useEffect(() => {
    if (open) loadUsers();
  }, [open]);

  if (!open) return null;

  const handleAdd = async (e) => {
    e.preventDefault();
    setMsg('');
    try {
      await api('/api/staff-users', { method: 'POST', body: JSON.stringify(form) });
      setForm({ staff_code: '', full_name: '', role: 'dispatcher', password_pin: '' });
      setMsg('ลงทะเบียนรหัสพนักงานใหม่เรียบร้อยแล้ว');
      loadUsers();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('ยืนยันลบรหัสพนักงานนี้?')) return;
    try {
      await api(`/api/staff-users/${id}`, { method: 'DELETE' });
      loadUsers();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b pb-3">
          <div className="font-bold text-base text-slate-800 flex items-center gap-2">
            <Users className="h-5 w-5 text-blue-600" /> ลงทะเบียน & จัดการรหัสพนักงานแต่ละฝ่าย (Staff Access Registry)
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"><X className="h-5 w-5" /></button>
        </div>

        {/* Demo Mode vs Production Mode Toggle */}
        <div className={`rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs ${
          demoMode ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-emerald-50 border-emerald-300 text-emerald-950'
        }`}>
          <div>
            <div className="font-bold">
              {demoMode ? '🧪 สถานะปัจจุบัน: โหมดทดลองใช้ (Demo Mode เปิดอยู่)' : '🔒 สถานะปัจจุบัน: โหมดใช้งานจริง (Production Mode — ซ่อนปุ่ม Demo แล้ว)'}
            </div>
            <div className="text-[11px] opacity-80">
              {demoMode ? 'หน้าแรกจะมีปุ่มคลิกเดียวเข้าทดลองแต่ละฝ่าย — กดปุ่มขวาเพื่อปิดเมื่อพร้อมใช้งานจริง' : 'พนักงานทุกคนต้องกรอกรหัสที่ลงทะเบียนและรหัสผ่านจริงเท่านั้น'}
            </div>
          </div>
          <button
            type="button"
            onClick={toggleDemoMode}
            className={`rounded-lg px-3.5 py-2 font-bold text-white shadow-xs ${
              demoMode ? 'bg-rose-600 hover:bg-rose-700' : 'bg-amber-600 hover:bg-amber-700'
            }`}
          >
            {demoMode ? 'ปิดโหมด Demo (เริ่มใช้งานจริง)' : 'เปิดโหมด Demo ชั่วคราว'}
          </button>
        </div>

        <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-5 gap-2 rounded-xl bg-slate-50 border p-3.5 text-xs items-end">
          <div>
            <label className="text-slate-500 block mb-1">รหัสพนักงาน *</label>
            <input required placeholder="เช่น DSP02" value={form.staff_code} onChange={(e) => setForm({ ...form, staff_code: e.target.value })} className="w-full rounded-lg border bg-white px-2.5 py-1.5 uppercase font-bold" />
          </div>
          <div>
            <label className="text-slate-500 block mb-1">ชื่อ-นามสกุล *</label>
            <input required placeholder="นายเอก กะดึก" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="w-full rounded-lg border bg-white px-2.5 py-1.5" />
          </div>
          <div>
            <label className="text-slate-500 block mb-1">ฝ่ายงาน</label>
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="w-full rounded-lg border bg-white px-2 py-1.5">
              {DEPARTMENTS.map((d) => <option key={d.role} value={d.role}>{d.title}</option>)}
            </select>
          </div>
          <div>
            <label className="text-slate-500 block mb-1">รหัสผ่าน / PIN *</label>
            <input required placeholder="เช่น 5678" value={form.password_pin} onChange={(e) => setForm({ ...form, password_pin: e.target.value })} className="w-full rounded-lg border bg-white px-2.5 py-1.5 font-mono font-bold" />
          </div>
          <button type="submit" className="rounded-lg bg-blue-600 hover:bg-blue-700 py-2 font-bold text-white flex items-center justify-center gap-1">
            <Plus className="h-4 w-4" /> ลงทะเบียน
          </button>
        </form>
        {msg && <div className="text-xs font-semibold text-emerald-700">✅ {msg}</div>}

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b">
              <tr>
                <th className="px-3 py-2.5">รหัสพนักงาน</th>
                <th className="px-3 py-2.5">ชื่อ-นามสกุล</th>
                <th className="px-3 py-2.5">ฝ่ายงาน</th>
                <th className="px-3 py-2.5">รหัสผ่าน / PIN</th>
                <th className="px-3 py-2.5 text-center">ลบ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => {
                const dept = DEPARTMENTS.find((d) => d.role === u.role);
                return (
                  <tr key={u.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-mono font-bold text-blue-700">{u.staff_code}</td>
                    <td className="px-3 py-2 font-semibold text-slate-800">{u.full_name}</td>
                    <td className="px-3 py-2">{dept?.title || u.role}</td>
                    <td className="px-3 py-2 font-mono font-bold text-slate-600">{u.password_pin}</td>
                    <td className="px-3 py-2 text-center">
                      <button onClick={() => handleDelete(u.id)} className="text-rose-500 hover:bg-rose-50 p-1 rounded"><Trash2 className="h-4 w-4" /></button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
