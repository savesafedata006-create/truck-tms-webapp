import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeftRight, Plus, CheckCircle2, XCircle, Clock, RefreshCw, ShieldCheck, Radio, Send, Lock, Eye, Trash2, AlertCircle
} from 'lucide-react';
import { api } from '../api.js';

const DEPT_LABELS = {
  admin: 'เจ้าของ / Admin',
  dispatcher: 'ฝ่ายจัดรถ (Dispatcher)',
  fuel: 'ทีมคุมน้ำมัน (Fuel)',
  accounting: 'ฝ่ายบัญชี / การเงิน',
  sales: 'ฝ่ายขาย / เซลล์',
  it: 'ฝ่ายไอที (IT)'
};

const DATA_TYPES = [
  { id: 'job', label: 'ข้อมูลใบงาน & POD (ดึงสด Real-Time)' },
  { id: 'truck', label: 'ข้อมูลรถหัวลาก / เลขไมล์ / PM (ดึงสด Real-Time)' },
  { id: 'driver', label: 'ข้อมูลพนักงานขับรถ / ใบขับขี่ (ดึงสด Real-Time)' },
  { id: 'general', label: 'ขอเอกสาร / สอบถามข้อมูลทั่วไป' }
];

const PRIORITY_STYLE = {
  normal: { label: 'ปกติ', cls: 'bg-slate-100 text-slate-700' },
  urgent: { label: 'ด่วน', cls: 'bg-amber-100 text-amber-800' },
  critical: { label: 'ด่วนมาก!', cls: 'bg-rose-100 text-rose-700' }
};

const STATUS_STYLE = {
  pending: { label: 'รอฝ่ายปลายทางอนุมัติ', cls: 'bg-amber-100 text-amber-800' },
  approved: { label: 'อนุมัติแล้ว • ดูข้อมูลสดได้', cls: 'bg-emerald-100 text-emerald-800' },
  rejected: { label: 'ไม่อนุมัติ / ปฏิเสธ', cls: 'bg-rose-100 text-rose-700' },
  completed: { label: 'ปิดเคสเรียบร้อย', cls: 'bg-blue-100 text-blue-800' }
};

export default function DeptRequestsTab({
  currentUser,
  role,
  jobs = [],
  trucks = [],
  drivers = [],
  onBadgeChange
}) {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterView, setFilterView] = useState('all'); // all | incoming | outgoing
  const [showForm, setShowForm] = useState(false);

  // New Request Form
  const [toRole, setToRole] = useState(role === 'dispatcher' ? 'accounting' : 'dispatcher');
  const [dataType, setDataType] = useState('job');
  const [targetRef, setTargetRef] = useState('');
  const [subject, setSubject] = useState('');
  const [detail, setDetail] = useState('');
  const [priority, setPriority] = useState('normal');
  const [submitting, setSubmitting] = useState(false);

  // Approval state per request id
  const [approveNote, setApproveNote] = useState({});
  const [approveHours, setApproveHours] = useState({});

  // Live Data Viewer Modal
  const [liveModal, setLiveModal] = useState(null); // { req, data, loading, error }

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api(`/api/dept-requests?role=${encodeURIComponent(role)}`);
      setRequests(res.requests || []);
      if (onBadgeChange) onBadgeChange(res.pendingIncomingCount || 0);
    } catch (err) {
      console.error('Failed to load dept requests:', err);
    } finally {
      setLoading(false);
    }
  }, [role, onBadgeChange]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!subject.trim()) return;
    setSubmitting(true);
    try {
      let targetLabel = targetRef;
      if (dataType === 'job' && targetRef) {
        const j = jobs.find((x) => String(x.id) === String(targetRef));
        if (j) targetLabel = `${j.job_no} • ${j.customer_name || j.route_name || ''}`;
      } else if (dataType === 'truck' && targetRef) {
        const t = trucks.find((x) => String(x.id) === String(targetRef));
        if (t) targetLabel = `${t.plate_head} (${t.brand || 'หัวลาก'})`;
      } else if (dataType === 'driver' && targetRef) {
        const d = drivers.find((x) => String(x.id) === String(targetRef));
        if (d) targetLabel = `${d.name} (${d.phone || '-'})`;
      }

      await api('/api/dept-requests', {
        method: 'POST',
        body: JSON.stringify({
          from_role: role,
          from_user: `${currentUser?.full_name || 'พนักงาน'} [${currentUser?.staff_code || ''}]`,
          to_role: toRole,
          data_type: dataType,
          target_ref: targetRef,
          target_label: targetLabel,
          subject: subject.trim(),
          detail: detail.trim(),
          priority
        })
      });
      setSubject('');
      setDetail('');
      setTargetRef('');
      setShowForm(false);
      await loadRequests();
    } catch (err) {
      alert('ส่งคำขอไม่สำเร็จ: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateStatus = async (reqItem, status) => {
    try {
      const hrs = approveHours[reqItem.id] !== undefined ? Number(approveHours[reqItem.id]) : 24;
      await api(`/api/dept-requests/${reqItem.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          duration_hours: status === 'approved' ? hrs : undefined,
          response_note: approveNote[reqItem.id] || '',
          approved_by: `${currentUser?.full_name || 'ผู้อนุมัติ'} [${currentUser?.staff_code || ''}]`
        })
      });
      await loadRequests();
    } catch (err) {
      alert('อัปเดตสถานะไม่สำเร็จ: ' + err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('ยืนยันลบรายการคำขอนี้?')) return;
    await api(`/api/dept-requests/${id}`, { method: 'DELETE' });
    await loadRequests();
  };

  const openLiveData = async (reqItem) => {
    setLiveModal({ req: reqItem, data: null, loading: true, error: '' });
    try {
      const res = await api(`/api/dept-requests/${reqItem.id}/live-data?role=${encodeURIComponent(role)}`);
      setLiveModal({ req: reqItem, data: res, loading: false, error: '' });
    } catch (err) {
      setLiveModal({ req: reqItem, data: null, loading: false, error: err.message || 'ไม่สามารถดึงข้อมูลสดได้' });
    }
  };

  const incomingCount = requests.filter((r) => r.status === 'pending' && (r.to_role === role || role === 'admin')).length;
  const outgoingCount = requests.filter((r) => r.from_role === role).length;
  const activeLiveCount = requests.filter((r) => r.status === 'approved' && !r.is_expired).length;

  const filtered = requests.filter((r) => {
    if (filterView === 'incoming') return r.to_role === role || (role === 'admin' && r.status === 'pending');
    if (filterView === 'outgoing') return r.from_role === role;
    return true;
  });

  return (
    <div className="space-y-5">
      {/* Hero Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 p-5 sm:p-6 text-white shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 px-3 py-0.5 text-[11px] font-bold text-emerald-300">
              <Radio className="h-3 w-3 animate-pulse" />
              Live Cross-Department Sharing • ดึงข้อมูลสด Real-Time 100%
            </div>
            <h2 className="mt-2 text-xl sm:text-2xl font-extrabold tracking-tight">ศูนย์คำขอและแชร์ข้อมูลข้ามแผนก</h2>
            <p className="text-xs sm:text-sm text-slate-300">
              ขอข้อมูลจากฝ่ายอื่นได้ทันทีโดยไม่ต้องแชร์รหัสผ่าน • ข้อมูลที่อนุมัติจะดึงสดจากฐานข้อมูลกลางและซ่อนความลับ (กำไร/เงินเดือน) อัตโนมัติ
            </p>
          </div>
          <button
            onClick={() => setShowForm((s) => !s)}
            className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-400 hover:to-indigo-400 px-4 py-2.5 text-xs sm:text-sm font-extrabold text-white shadow-lg"
          >
            <Plus className="h-4 w-4" />
            {showForm ? 'ปิดฟอร์มคำขอ' : 'ขอข้อมูลจากฝ่ายอื่น'}
          </button>
        </div>

        {/* Summary KPI Strip */}
        <div className="mt-5 grid grid-cols-3 gap-3">
          <div className="rounded-2xl bg-white/10 border border-white/10 p-3.5">
            <div className="text-[11px] text-amber-300 font-bold">รอฝ่ายเราอนุมัติ</div>
            <div className="mt-1 text-2xl font-extrabold tabular-nums">{incomingCount}</div>
          </div>
          <div className="rounded-2xl bg-white/10 border border-white/10 p-3.5">
            <div className="text-[11px] text-sky-300 font-bold">คำขอที่เราส่งไป</div>
            <div className="mt-1 text-2xl font-extrabold tabular-nums">{outgoingCount}</div>
          </div>
          <div className="rounded-2xl bg-white/10 border border-white/10 p-3.5">
            <div className="text-[11px] text-emerald-300 font-bold">เปิดดูข้อมูลสดอยู่</div>
            <div className="mt-1 text-2xl font-extrabold tabular-nums">{activeLiveCount}</div>
          </div>
        </div>
      </div>

      {/* New Request Form */}
      {showForm && (
        <form onSubmit={handleCreate} className="bento-card p-5 space-y-4 animate-fade-up border-blue-200">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
              <Send className="h-4 w-4 text-blue-600" />
              สร้างคำขอข้อมูลข้ามแผนก (ใช้เวลาไม่เกิน 10 วินาที)
            </h3>
            <span className="text-[11px] text-slate-500">ผู้ขอ: <b>{DEPT_LABELS[role] || role}</b></span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">ขอจากฝ่าย (ปลายทาง)</label>
              <select
                value={toRole}
                onChange={(e) => setToRole(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
              >
                {Object.entries(DEPT_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>{lbl}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">ประเภทข้อมูลที่ต้องการ</label>
              <select
                value={dataType}
                onChange={(e) => { setDataType(e.target.value); setTargetRef(''); }}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
              >
                {DATA_TYPES.map((dt) => (
                  <option key={dt.id} value={dt.id}>{dt.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {dataType === 'job' ? 'ผูกกับเลขใบงาน (Live)' : dataType === 'truck' ? 'ผูกกับรถหัวลาก (Live)' : dataType === 'driver' ? 'ผูกกับ พขร. (Live)' : 'อ้างอิงเอกสาร (ถ้ามี)'}
              </label>
              {dataType === 'job' ? (
                <select value={targetRef} onChange={(e) => setTargetRef(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs">
                  <option value="">-- เลือกใบงาน --</option>
                  {jobs.slice(0, 60).map((j) => (
                    <option key={j.id} value={j.id}>{j.job_no} • {j.customer_name || j.route_name}</option>
                  ))}
                </select>
              ) : dataType === 'truck' ? (
                <select value={targetRef} onChange={(e) => setTargetRef(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs">
                  <option value="">-- เลือกรถหัวลาก --</option>
                  {trucks.map((t) => (
                    <option key={t.id} value={t.id}>{t.plate_head} ({t.brand || 'หัวลาก'})</option>
                  ))}
                </select>
              ) : dataType === 'driver' ? (
                <select value={targetRef} onChange={(e) => setTargetRef(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs">
                  <option value="">-- เลือกพนักงานขับรถ --</option>
                  {drivers.map((d) => (
                    <option key={d.id} value={d.id}>{d.name} ({d.phone || '-'})</option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={targetRef}
                  onChange={(e) => setTargetRef(e.target.value)}
                  placeholder="เช่น เลขบิล, ชื่อลูกค้า..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">ความเร่งด่วน</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
              >
                <option value="normal">ปกติ</option>
                <option value="urgent">ด่วน (ต้องใช้วันนี้)</option>
                <option value="critical">ด่วนมาก (เร่งด่วนทันที)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">หัวข้อที่ขอข้อมูล *</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="เช่น ขอเช็กสถานะ POD และเวลา Gate-out เพื่อวางบิล"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">รายละเอียดเพิ่มเติม</label>
              <input
                type="text"
                value={detail}
                onChange={(e) => setDetail(e.target.value)}
                placeholder="ระบุสิ่งที่ต้องการเพิ่มเพื่อให้ฝ่ายปลายทางตอบได้ไวขึ้น"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-600">
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-5 py-2 text-xs font-extrabold text-white shadow-sm"
            >
              <Send className="h-3.5 w-3.5" />
              {submitting ? 'กำลังส่ง...' : 'ส่งคำขอข้ามแผนก'}
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-2xl bg-slate-200/70 p-1 text-xs font-bold">
          {[
            { id: 'all', label: `📋 ทั้งหมด (${requests.length})` },
            { id: 'incoming', label: `📥 ขาเข้า / รอฝ่ายเรา (${incomingCount})` },
            { id: 'outgoing', label: `📤 ขาออก / เราส่งขอ (${outgoingCount})` }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilterView(tab.id)}
              className={`rounded-xl px-3.5 py-1.5 transition ${
                filterView === tab.id ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <button
          onClick={loadRequests}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          รีเฟรชรายการ
        </button>
      </div>

      {/* Request Cards List */}
      {loading ? (
        <div className="space-y-3 animate-pulse">
          {[1, 2].map((i) => <div key={i} className="h-28 rounded-2xl bg-slate-200/70" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bento-card p-10 text-center">
          <ArrowLeftRight className="mx-auto h-10 w-10 text-slate-300" />
          <div className="mt-2 text-sm font-bold text-slate-700">ยังไม่มีรายการคำขอข้ามแผนกในหมวดนี้</div>
          <p className="mt-1 text-xs text-slate-500">กดปุ่ม &ldquo;ขอข้อมูลจากฝ่ายอื่น&rdquo; ด้านบน เพื่อส่งคำขอดึงข้อมูลสดแบบ Real-Time ได้ทันที</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((r) => {
            const st = STATUS_STYLE[r.status] || STATUS_STYLE.pending;
            const pr = PRIORITY_STYLE[r.priority] || PRIORITY_STYLE.normal;
            const canApprove = r.status === 'pending' && (r.to_role === role || role === 'admin');
            const canViewLive = (r.status === 'approved' || r.status === 'completed') && r.data_type !== 'general' && r.target_ref && !r.is_expired;

            return (
              <div key={r.id} className="bento-card p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="font-mono font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md">{r.req_no}</span>
                      <span className={`rounded-full px-2 py-0.5 font-bold ${pr.cls}`}>{pr.label}</span>
                      <span className={`rounded-full px-2.5 py-0.5 font-bold ${r.is_expired ? 'bg-slate-200 text-slate-600' : st.cls}`}>
                        {r.is_expired ? 'หมดอายุสิทธิ์ดูชั่วคราวแล้ว' : st.label}
                      </span>
                    </div>
                    <h4 className="text-sm font-extrabold text-slate-900">{r.subject}</h4>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      <span>จาก: <b className="text-slate-700">{DEPT_LABELS[r.from_role] || r.from_role}</b> ({r.from_user})</span>
                      <span>→ ถึง: <b className="text-blue-700">{DEPT_LABELS[r.to_role] || r.to_role}</b></span>
                      {r.target_label && <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">อ้างอิง: {r.target_label}</span>}
                    </div>
                    {r.detail && <p className="text-xs text-slate-600">{r.detail}</p>}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {canViewLive && (
                      <button
                        onClick={() => openLiveData(r)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 px-3.5 py-2 text-xs font-extrabold text-white shadow-sm"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        ดูข้อมูลสด (Live)
                      </button>
                    )}
                    {(role === 'admin' || r.from_role === role) && (
                      <button
                        onClick={() => handleDelete(r.id)}
                        className="rounded-xl border border-slate-200 p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="ลบรายการ"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Approval Response Box for Incoming Pending Requests */}
                {canApprove && (
                  <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-2.5">
                    <div className="text-xs font-bold text-slate-700">ดำเนินการอนุมัติ / ตอบกลับคำขอนี้:</div>
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <input
                        type="text"
                        value={approveNote[r.id] || ''}
                        onChange={(e) => setApproveNote((p) => ({ ...p, [r.id]: e.target.value }))}
                        placeholder="ข้อความตอบกลับ / หมายเหตุถึงฝ่ายผู้ขอ..."
                        className="sm:col-span-6 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
                      />
                      <select
                        value={approveHours[r.id] ?? 24}
                        onChange={(e) => setApproveHours((p) => ({ ...p, [r.id]: e.target.value }))}
                        className="sm:col-span-3 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                        title="กำหนดเวลาหมดอายุสิทธิ์ดูข้อมูลสด"
                      >
                        <option value={2}>เปิดดูสด 2 ชม.</option>
                        <option value={24}>เปิดดูสด 24 ชม.</option>
                        <option value={168}>เปิดดูสด 7 วัน</option>
                        <option value={0}>เปิดดูไม่จำกัดเวลา</option>
                      </select>
                      <div className="sm:col-span-3 flex gap-1.5">
                        <button
                          onClick={() => handleUpdateStatus(r, 'approved')}
                          className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> อนุมัติ
                        </button>
                        <button
                          onClick={() => handleUpdateStatus(r, 'rejected')}
                          className="inline-flex items-center justify-center rounded-xl bg-rose-100 hover:bg-rose-200 px-2.5 py-1.5 text-xs font-bold text-rose-700"
                          title="ปฏิเสธคำขอ"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Existing Response Note & Expiry Info */}
                {(r.response_note || r.approved_by) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50/70 border border-emerald-200/70 px-3.5 py-2 text-xs text-emerald-900">
                    <div>
                      <b>ตอบกลับโดย {r.approved_by || '-'}:</b> {r.response_note || 'อนุมัติให้ดึงข้อมูลสดแล้ว'}
                    </div>
                    {r.expires_at && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                        <Clock className="h-3 w-3" />
                        หมดอายุสิทธิ์: {new Date(r.expires_at).toLocaleString('th-TH')}
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Live Real-Time Data Viewer Modal */}
      {liveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4" onClick={() => setLiveModal(null)}>
          <div className="animate-fade-up w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl space-y-4 max-h-[88vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  Live Database Query • อ่านอย่างเดียว (Read-Only)
                </div>
                <h3 className="mt-1.5 text-base font-extrabold text-slate-900">{liveModal.req.subject}</h3>
                <div className="text-xs text-slate-500">{liveModal.req.req_no} • {liveModal.req.target_label}</div>
              </div>
              <button
                onClick={() => openLiveData(liveModal.req)}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2.5 py-1.5 text-xs font-bold text-slate-700"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${liveModal.loading ? 'animate-spin' : ''}`} />
                ดึงสดใหม่
              </button>
            </div>

            {liveModal.loading ? (
              <div className="py-10 text-center text-xs text-slate-500">กำลังดึงข้อมูลล่าสุดจากฐานข้อมูลกลาง...</div>
            ) : liveModal.error ? (
              <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-xs font-bold text-rose-700 flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {liveModal.error}
              </div>
            ) : !liveModal.data?.live_record ? (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-800">
                ไม่พบข้อมูลต้นทางที่ผูกไว้ในระบบ (อาจถูกลบออกแล้ว)
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between text-[11px] text-slate-500 bg-slate-50 rounded-xl px-3 py-2">
                  <span>ดึงข้อมูลสด ณ วันที่ {liveModal.data.fetched_date} เวลา <b className="text-emerald-700">{liveModal.data.fetched_at}</b></span>
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                </div>

                <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 overflow-hidden">
                  {Object.entries(liveModal.data.live_record).map(([k, v]) => {
                    if (k === 'รูปหลักฐาน_POD') {
                      return v ? (
                        <div key={k} className="p-3 bg-slate-50">
                          <div className="text-[11px] font-bold text-slate-500 mb-2">รูปหลักฐานส่งมอบ (e-POD ล่าสุด):</div>
                          <img src={v} alt="POD" className="max-h-56 rounded-xl border border-slate-200 object-contain mx-auto" />
                        </div>
                      ) : null;
                    }
                    return (
                      <div key={k} className="flex items-center justify-between gap-4 px-3.5 py-2.5 text-xs">
                        <span className="font-semibold text-slate-500">{k.replace(/_/g, ' ')}</span>
                        <span className="font-bold text-slate-900 text-right">{String(v || '-')}</span>
                      </div>
                    );
                  })}
                </div>

                {liveModal.data.masked_fields?.length > 0 && (
                  <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-amber-900">
                    <Lock className="h-3.5 w-3.5 mt-0.5 shrink-0 text-amber-600" />
                    <span>
                      <b>ระบบความปลอดภัย RBAC:</b> ซ่อนข้อมูลความลับอัตโนมัติ ({liveModal.data.masked_fields.join(', ')}) ตามสิทธิ์ของฝ่ายคุณ
                    </span>
                  </div>
                )}
              </>
            )}

            <div className="flex justify-end">
              <button
                onClick={() => setLiveModal(null)}
                className="rounded-xl bg-slate-900 hover:bg-slate-800 px-5 py-2 text-xs font-bold text-white"
              >
                ปิดหน้าต่าง
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
