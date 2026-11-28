import React, { useState, useEffect, useCallback } from 'react';
import { ShieldAlert, Search, Plus, CheckCircle2, Ban, Trash2, AlertTriangle, Lock } from 'lucide-react';
import { api } from '../api.js';

const OFFENSE_OPTIONS = [
  'ทิ้งรถ / ทิ้งงานกลางทาง',
  'ทุจริต / ดูดน้ำมัน',
  'เชิดเงินเบิกล่วงหน้า',
  'เมาแล้วขับ / สารเสพติด',
  'ทำรถ/ตู้สินค้าเสียหายแล้วหนี',
  'เจ้าอื่นแจ้งประวัติไม่พึงประสงค์',
  'อื่นๆ'
];

export default function DriverBlacklistPanel({ drivers = [], onRefresh }) {
  const [list, setList] = useState([]);
  const [checkQuery, setCheckQuery] = useState('');
  const [checkResult, setCheckResult] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    driver_id: '',
    full_name: '',
    id_card: '',
    phone: '',
    offense_type: OFFENSE_OPTIONS[0],
    source_org: 'เจ้าอื่นแจ้งประวัติ',
    incident_date: new Date().toISOString().slice(0, 10),
    detail: ''
  });

  const loadList = useCallback(async () => {
    try {
      const rows = await api('/api/driver-blacklist');
      setList(rows || []);
    } catch (err) {
      console.error('Failed to load blacklist:', err);
    }
  }, []);

  useEffect(() => { loadList(); }, [loadList]);

  const handleCheck = async (e) => {
    e.preventDefault();
    if (!checkQuery.trim()) return;
    const res = await api(`/api/driver-blacklist/check?q=${encodeURIComponent(checkQuery.trim())}`);
    setCheckResult(res);
  };

  const handlePickInternalDriver = (driverId) => {
    const d = drivers.find((x) => String(x.id) === String(driverId));
    if (!d) {
      setForm((f) => ({ ...f, driver_id: '' }));
      return;
    }
    setForm((f) => ({
      ...f,
      driver_id: String(d.id),
      full_name: d.name || '',
      id_card: d.id_card_no || '',
      phone: d.phone || '',
      source_org: 'ภายในบริษัท'
    }));
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!form.full_name.trim()) return;
    await api('/api/driver-blacklist', {
      method: 'POST',
      body: JSON.stringify({
        ...form,
        recorded_by: localStorage.getItem('tms_user_name') || 'ผู้ดูแลระบบ'
      })
    });
    setForm({
      driver_id: '',
      full_name: '',
      id_card: '',
      phone: '',
      offense_type: OFFENSE_OPTIONS[0],
      source_org: 'เจ้าอื่นแจ้งประวัติ',
      incident_date: new Date().toISOString().slice(0, 10),
      detail: ''
    });
    setShowForm(false);
    await loadList();
    if (onRefresh) onRefresh();
  };

  const toggleStatus = async (item) => {
    const next = item.status === 'active' ? 'cleared' : 'active';
    await api(`/api/driver-blacklist/${item.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: next })
    });
    await loadList();
  };

  const removeItem = async (id) => {
    if (!confirm('ลบรายชื่อนี้ออกจากทะเบียนบัญชีดำ?')) return;
    await api(`/api/driver-blacklist/${id}`, { method: 'DELETE' });
    await loadList();
  };

  const activeCount = list.filter((x) => x.status === 'active').length;

  return (
    <div className="space-y-4">
      {/* Header + PDPA Notice */}
      <div className="rounded-2xl bg-gradient-to-r from-rose-950 via-slate-900 to-slate-900 p-4 sm:p-5 text-white">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 border border-rose-400/30 px-2.5 py-0.5 text-[11px] font-bold text-rose-200">
              <Lock className="h-3 w-3" /> ข้อมูลลับคัดกรองภายในองค์กร (PDPA) • กำลังขึ้นบัญชีดำ {activeCount} ราย
            </div>
            <h3 className="mt-1.5 text-lg font-extrabold">ระบบบัญชีดำคนขับ & ตรวจประวัติก่อนรับเข้าทำงาน</h3>
            <p className="text-xs text-slate-300">บันทึกได้ทั้ง พขร. เก่าที่ทิ้งงาน และรายชื่อที่มีเจ้าอื่นแจ้งประวัติ เพื่อสกัดไม่ให้วนกลับมาสมัครซ้ำ</p>
          </div>
          <button
            onClick={() => setShowForm((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 px-4 py-2 text-xs font-extrabold text-white shadow-md"
          >
            <Plus className="h-4 w-4" />
            {showForm ? 'ปิดฟอร์ม' : 'ขึ้นบัญชีดำ พขร.'}
          </button>
        </div>

        {/* Instant Screening Bar */}
        <form onSubmit={handleCheck} className="mt-4 flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={checkQuery}
              onChange={(e) => setCheckQuery(e.target.value)}
              placeholder="ตรวจประวัติก่อนรับสมัคร: พิมพ์ชื่อ-สกุล, เลขบัตร ปชช., หรือเบอร์โทร..."
              className="w-full rounded-xl border border-white/15 bg-white/10 pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-400"
            />
          </div>
          <button type="submit" className="rounded-xl bg-white text-slate-900 hover:bg-slate-100 px-4 py-2 text-xs font-extrabold">
            ตรวจสอบประวัติทันที
          </button>
        </form>

        {checkResult && (
          <div className={`mt-3 rounded-xl p-3 text-xs font-bold ${
            checkResult.matched
              ? 'bg-rose-500/25 border border-rose-400/50 text-rose-100'
              : 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-100'
          }`}>
            {checkResult.matched ? (
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-rose-200">
                  <AlertTriangle className="h-4 w-4" />
                  พบประวัติอยู่ในบัญชีดำ {checkResult.records.length} รายการ! ห้ามรับเข้าทำงานโดยไม่ตรวจสอบ
                </div>
                {checkResult.records.map((r) => (
                  <div key={r.id} className="rounded-lg bg-black/25 px-2.5 py-1.5 font-normal">
                    <b>{r.full_name}</b> • {r.offense_type} (แหล่งข่าว: {r.source_org}) — {r.detail || 'ไม่มีรายละเอียดเพิ่ม'}
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4" />
                ไม่พบประวัติ &ldquo;{checkQuery}&rdquo; ในทะเบียนบัญชีดำของบริษัท
              </div>
            )}
          </div>
        )}
      </div>

      {/* Add Blacklist Form */}
      {showForm && (
        <form onSubmit={handleAdd} className="bento-card p-4 sm:p-5 space-y-3 border-rose-200 animate-fade-up">
          <div className="text-sm font-extrabold text-rose-800 flex items-center gap-1.5">
            <ShieldAlert className="h-4 w-4" /> บันทึกขึ้นบัญชีดำคนขับ (ทั้งภายในและเจ้าอื่นแจ้งมา)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block font-bold text-slate-600 mb-1">ดึงจาก พขร. ในบริษัท (ถ้ามี)</label>
              <select
                value={form.driver_id}
                onChange={(e) => handlePickInternalDriver(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              >
                <option value="">-- คนขับภายนอก / พิมพ์ชื่อเอง --</option>
                {drivers.map((d) => <option key={d.id} value={d.id}>{d.name} ({d.phone || '-'})</option>)}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">ชื่อ-นามสกุล พขร. *</label>
              <input type="text" required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2" placeholder="ระบุชื่อ-นามสกุล" />
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">เลขบัตรประชาชน (ถ้ามี)</label>
              <input type="text" value={form.id_card} onChange={(e) => setForm({ ...form, id_card: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2" placeholder="1-xxxx-xxxxx-xx-x" />
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">เบอร์โทรศัพท์</label>
              <input type="text" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2" placeholder="08x-xxx-xxxx" />
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">ประเภทพฤติกรรม / ความผิด</label>
              <select value={form.offense_type} onChange={(e) => setForm({ ...form, offense_type: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-semibold">
                {OFFENSE_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">แหล่งข่าว / ผู้แจ้ง</label>
              <input type="text" value={form.source_org} onChange={(e) => setForm({ ...form, source_org: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2" placeholder="เช่น ภายในบริษัท / บจก.คู่ค้า / กลุ่มอู่รถ" />
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">วันที่เกิดเหตุ</label>
              <input type="date" value={form.incident_date} onChange={(e) => setForm({ ...form, incident_date: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">รายละเอียดเหตุการณ์</label>
              <input type="text" value={form.detail} onChange={(e) => setForm({ ...form, detail: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2" placeholder="ระบุเหตุการณ์ที่เกิดขึ้น" />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-600">ยกเลิก</button>
            <button type="submit" className="rounded-xl bg-rose-600 hover:bg-rose-700 px-5 py-2 text-xs font-extrabold text-white">บันทึกขึ้นบัญชีดำ</button>
          </div>
        </form>
      )}

      {/* Blacklist Table */}
      <div className="bento-card overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
            <tr>
              <th className="px-4 py-2.5">ชื่อ พขร. / บัตร / โทร</th>
              <th className="px-4 py-2.5">พฤติกรรม / เหตุผล</th>
              <th className="px-4 py-2.5">แหล่งที่แจ้ง</th>
              <th className="px-4 py-2.5">สถานะ</th>
              <th className="px-4 py-2.5 text-right">จัดการ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {list.map((r) => (
              <tr key={r.id} className={r.status === 'active' ? 'bg-rose-50/30 hover:bg-rose-50/60' : 'opacity-65 hover:bg-slate-50'}>
                <td className="px-4 py-2.5">
                  <div className="font-bold text-slate-900">{r.full_name}</div>
                  <div className="text-[11px] text-slate-500">
                    {r.id_card ? `บัตร: ${r.id_card} ` : ''}{r.phone ? `• โทร: ${r.phone}` : ''}
                  </div>
                </td>
                <td className="px-4 py-2.5">
                  <span className="inline-block rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">{r.offense_type}</span>
                  {r.detail && <div className="mt-0.5 text-xs text-slate-600">{r.detail}</div>}
                </td>
                <td className="px-4 py-2.5 text-xs text-slate-600">
                  <div className="font-semibold">{r.source_org}</div>
                  <div className="text-[11px] text-slate-400">{r.incident_date}</div>
                </td>
                <td className="px-4 py-2.5">
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    r.status === 'active' ? 'bg-rose-600 text-white' : 'bg-emerald-100 text-emerald-700'
                  }`}>
                    {r.status === 'active' ? 'บัญชีดำ (ห้ามรับ)' : 'ปลดบัญชีดำแล้ว'}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-right space-x-1.5 whitespace-nowrap">
                  <button
                    onClick={() => toggleStatus(r)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700"
                  >
                    {r.status === 'active' ? <><CheckCircle2 className="h-3 w-3 text-emerald-600" /> ปลดบัญชีดำ</> : <><Ban className="h-3 w-3 text-rose-600" /> ขึ้นบัญชีดำ</>}
                  </button>
                  <button onClick={() => removeItem(r.id)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-100 hover:text-rose-600">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
            {list.length === 0 && (
              <tr><td colSpan={5} className="py-8 text-center text-slate-400">ยังไม่มีรายชื่อในทะเบียนบัญชีดำ</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
