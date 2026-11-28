import React, { useState, useEffect, useCallback } from 'react';
import {
  Server, Cpu, HardDrive, Wifi, ShieldCheck, Wrench, Plus, Trash2, Download, RefreshCw, Copy, Check, Users, Globe
} from 'lucide-react';
import { api } from '../api.js';

export default function ItSystemTab({ onOpenStaffModal, onNavigate }) {
  const [subTab, setSubTab] = useState('health'); // 'health' | 'assets' | 'tickets'
  const [health, setHealth] = useState(null);
  const [assets, setAssets] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [copiedUrl, setCopiedUrl] = useState('');
  const [backupMsg, setBackupMsg] = useState('');

  const [assetForm, setAssetForm] = useState({
    asset_code: '',
    category: 'GPS ติดรถ',
    name: '',
    serial_or_sim: '',
    assigned_to: '',
    expiry_date: '',
    status: 'ใช้งานปกติ',
    notes: ''
  });

  const [ticketForm, setTicketForm] = useState({
    reporter_name: '',
    department: 'ฝ่ายจัดรถ',
    category: 'GPS ไม่ออนไลน์',
    priority: 'ปกติ',
    detail: ''
  });

  const loadAll = useCallback(async () => {
    const [h, a, t] = await Promise.all([
      api('/api/it/system-health'),
      api('/api/it/assets'),
      api('/api/it/tickets')
    ]);
    setHealth(h);
    setAssets(a);
    setTickets(t);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const copyText = async (txt) => {
    try {
      await navigator.clipboard.writeText(txt);
      setCopiedUrl(txt);
      setTimeout(() => setCopiedUrl(''), 1800);
    } catch { /* ignore */ }
  };

  const runServerBackup = async () => {
    const res = await api('/api/it/backup-now', { method: 'POST' });
    setBackupMsg(`สำรองไฟล์ฐานข้อมูลสำเร็จ: data/backups/${res.fileName}`);
    loadAll();
  };

  const toggleDemo = async () => {
    const next = !health?.demo_mode;
    await api('/api/app-settings', { method: 'POST', body: JSON.stringify({ demo_mode: next }) });
    loadAll();
  };

  const addAsset = async (e) => {
    e.preventDefault();
    if (!assetForm.name.trim()) return;
    await api('/api/it/assets', { method: 'POST', body: JSON.stringify(assetForm) });
    setAssetForm({ asset_code: '', category: 'GPS ติดรถ', name: '', serial_or_sim: '', assigned_to: '', expiry_date: '', status: 'ใช้งานปกติ', notes: '' });
    loadAll();
  };

  const updateAssetStatus = async (item, status) => {
    await api(`/api/it/assets/${item.id}`, { method: 'PUT', body: JSON.stringify({ ...item, status }) });
    loadAll();
  };

  const delAsset = async (id) => {
    if (!confirm('ลบอุปกรณ์ไอทีรายการนี้?')) return;
    await api(`/api/it/assets/${id}`, { method: 'DELETE' });
    loadAll();
  };

  const addTicket = async (e) => {
    e.preventDefault();
    if (!ticketForm.detail.trim()) return;
    await api('/api/it/tickets', { method: 'POST', body: JSON.stringify(ticketForm) });
    setTicketForm({ reporter_name: '', department: 'ฝ่ายจัดรถ', category: 'GPS ไม่ออนไลน์', priority: 'ปกติ', detail: '' });
    loadAll();
  };

  const updateTicket = async (tk, patch) => {
    await api(`/api/it/tickets/${tk.id}`, { method: 'PUT', body: JSON.stringify({ ...tk, ...patch }) });
    loadAll();
  };

  const delTicket = async (id) => {
    if (!confirm('ลบใบแจ้งซ่อมนี้?')) return;
    await api(`/api/it/tickets/${id}`, { method: 'DELETE' });
    loadAll();
  };

  const fmtUptime = (sec = 0) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    return `${h} ชม. ${m} นาที`;
  };

  const openTickets = tickets.filter((t) => t.status !== 'แก้ไขเสร็จแล้ว').length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <Server className="h-6 w-6 text-cyan-600" />
            ศูนย์ควบคุมระบบไอที • เซิร์ฟเวอร์ • GPS & แจ้งซ่อม (IT System Admin)
          </h2>
          <p className="text-sm text-slate-500">
            ตรวจสอบสถานะเครื่องแม่, ลิงก์วงแลน LAN, สำรองฐานข้อมูล SQLite, คุมทะเบียน GPS/กล้องหน้ารถ และรับแจ้งซ่อมไอที
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onOpenStaffModal && (
            <button onClick={onOpenStaffModal} className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-300 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-800 hover:bg-indigo-100">
              <Users className="h-4 w-4" /> จัดการรหัสพนักงาน
            </button>
          )}
          {onNavigate && (
            <button onClick={() => onNavigate('history')} className="inline-flex items-center gap-1.5 rounded-lg border border-blue-300 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-800 hover:bg-blue-100">
              <Globe className="h-4 w-4" /> ดูประวัติ IP & Audit Log
            </button>
          )}
          <button onClick={loadAll} className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800">
            <RefreshCw className="h-3.5 w-3.5" /> รีเฟรช
          </button>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button onClick={() => setSubTab('health')} className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold ${subTab === 'health' ? 'bg-cyan-700 text-white' : 'bg-white border text-slate-600 hover:bg-slate-100'}`}>
          <Cpu className="h-4 w-4" /> สถานะเซิร์ฟเวอร์, วงแลน & Backup
        </button>
        <button onClick={() => setSubTab('assets')} className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold ${subTab === 'assets' ? 'bg-cyan-700 text-white' : 'bg-white border text-slate-600 hover:bg-slate-100'}`}>
          <HardDrive className="h-4 w-4" /> ทะเบียน GPS / กล้อง / อุปกรณ์ IT ({assets.length})
        </button>
        <button onClick={() => setSubTab('tickets')} className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold ${subTab === 'tickets' ? 'bg-cyan-700 text-white' : 'bg-white border text-slate-600 hover:bg-slate-100'}`}>
          <Wrench className="h-4 w-4" /> แจ้งซ่อมไอที / ปัญหา GPS ({openTickets} งานค้าง)
        </button>
      </div>

      {/* ==================== TAB 1: SERVER HEALTH & BACKUP ==================== */}
      {subTab === 'health' && health && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="rounded-xl bg-white border p-4">
              <div className="text-xs text-slate-500">เครื่องแม่เซิร์ฟเวอร์ (Host)</div>
              <div className="text-base font-bold text-slate-800 mt-0.5 truncate">{health.hostname}</div>
              <div className="text-[11px] text-slate-400">{health.platform} • Node {health.node_version}</div>
            </div>
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4">
              <div className="text-xs text-emerald-700">สถานะออนไลน์ / Uptime</div>
              <div className="text-lg font-extrabold text-emerald-800 mt-0.5">● ออนไลน์ปกติ</div>
              <div className="text-[11px] text-emerald-700">เปิดต่อเนื่อง: {fmtUptime(health.uptime_seconds)}</div>
            </div>
            <div className="rounded-xl bg-blue-50 border border-blue-200 p-4">
              <div className="text-xs text-blue-700">ขนาดฐานข้อมูล SQLite (tms.db)</div>
              <div className="text-xl font-extrabold text-blue-900 mt-0.5">{health.db_size_kb} KB</div>
              <div className="text-[11px] text-blue-700">รูปสลิป/e-POD: {health.receipts_count} ไฟล์ ({health.receipts_size_kb} KB)</div>
            </div>
            <div className="rounded-xl bg-slate-900 text-white p-4">
              <div className="text-xs text-slate-400">หน่วยความจำ (RAM App)</div>
              <div className="text-xl font-extrabold text-cyan-400 mt-0.5">{health.ram_used_mb} MB</div>
              <div className="text-[11px] text-slate-400">ว่างบนเครื่อง: {health.os_free_mem_mb.toLocaleString()} / {health.os_total_mem_mb.toLocaleString()} MB</div>
            </div>
          </div>

          {/* LAN URLs & Demo Toggle */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
                <Wifi className="h-4 w-4 text-blue-600" /> ลิงก์เชื่อมต่อสำหรับเครื่องลูกในวงแลน (LAN / Tailscale)
              </h3>
              <div className="space-y-2 text-xs">
                {(health.lan_urls || []).map((u) => (
                  <div key={u} className="flex items-center justify-between rounded-lg bg-slate-50 border px-3 py-2">
                    <span className="font-mono font-bold text-blue-700">{u}</span>
                    <button onClick={() => copyText(u)} className="inline-flex items-center gap-1 rounded bg-white border px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-blue-50">
                      {copiedUrl === u ? <><Check className="h-3 w-3 text-emerald-600" /> คัดลอกแล้ว</> : <><Copy className="h-3 w-3" /> คัดลอก</>}
                    </button>
                  </div>
                ))}
              </div>
              <div className="pt-2 border-t flex items-center justify-between text-xs">
                <div>
                  <div className="font-bold text-slate-800">โหมดทดลองใช้ (Demo Quick Login)</div>
                  <div className="text-[11px] text-slate-500">{health.demo_mode ? 'เปิดอยู่ — หน้าแรกมีปุ่มคลิกเดียวเข้าทดลอง' : 'ปิดแล้ว — บังคับกรอกรหัสผ่านจริงเท่านั้น'}</div>
                </div>
                <button onClick={toggleDemo} className={`rounded-lg px-3 py-1.5 font-bold text-white ${health.demo_mode ? 'bg-rose-600 hover:bg-rose-700' : 'bg-amber-600 hover:bg-amber-700'}`}>
                  {health.demo_mode ? 'ปิดโหมด Demo' : 'เปิดโหมด Demo'}
                </button>
              </div>
            </div>

            {/* Database Backup Center */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" /> ศูนย์สำรองฐานข้อมูล (SQLite Backup)
                </h3>
                <div className="flex gap-1.5">
                  <button onClick={runServerBackup} className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white">
                    + สำรองลงดิสก์ทันที
                  </button>
                  <a href="/api/backup/db" className="inline-flex items-center gap-1 rounded-lg border border-blue-600 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-50">
                    <Download className="h-3.5 w-3.5" /> โหลด .db
                  </a>
                </div>
              </div>
              {backupMsg && <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-800">✅ {backupMsg}</div>}
              <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 text-xs">
                {health.backups.length === 0 ? (
                  <div className="py-5 text-center text-slate-400">ยังไม่มีไฟล์สำรองในโฟลเดอร์ data/backups — กด "+ สำรองลงดิสก์ทันที" ได้เลย</div>
                ) : health.backups.map((b) => (
                  <div key={b.name} className="py-1.5 flex justify-between">
                    <span className="font-mono text-slate-700">{b.name}</span>
                    <span className="text-slate-500">{b.size_kb} KB • {b.created_at}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* DB Record Counts */}
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs font-bold text-slate-600 mb-2">สรุปปริมาณข้อมูลในฐานข้อมูล SQLite ปัจจุบัน</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 text-center text-xs">
              {Object.entries(health.counts || {}).map(([k, v]) => (
                <div key={k} className="rounded-lg bg-slate-50 border p-2">
                  <div className="text-[10px] text-slate-500 uppercase">{k}</div>
                  <div className="text-base font-extrabold text-slate-800">{v}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: IT ASSETS & GPS REGISTRY ==================== */}
      {subTab === 'assets' && (
        <div className="space-y-4">
          <form onSubmit={addAsset} className="rounded-xl border border-slate-200 bg-white p-4 grid grid-cols-1 md:grid-cols-7 gap-2.5 text-xs items-end">
            <div>
              <label className="text-slate-500 block mb-1">ประเภทอุปกรณ์</label>
              <select value={assetForm.category} onChange={(e) => setAssetForm({ ...assetForm, category: e.target.value })} className="w-full rounded-lg border px-2 py-1.5">
                <option>GPS ติดรถ</option>
                <option>กล้องหน้ารถ (Dashcam)</option>
                <option>คอมพิวเตอร์ / โน้ตบุ๊ก</option>
                <option>เครื่องพิมพ์ / ปรินเตอร์</option>
                <option>Router / Wi-Fi</option>
                <option>มือถือ / แท็บเล็ต</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="text-slate-500 block mb-1">ชื่ออุปกรณ์ / รุ่น *</label>
              <input required placeholder="เช่น กล่อง GPS กรมขนส่ง / คอมบัญชี" value={assetForm.name} onChange={(e) => setAssetForm({ ...assetForm, name: e.target.value })} className="w-full rounded-lg border px-2.5 py-1.5" />
            </div>
            <div>
              <label className="text-slate-500 block mb-1">Serial / เบอร์ซิม / IMEI</label>
              <input placeholder="SIM / SN..." value={assetForm.serial_or_sim} onChange={(e) => setAssetForm({ ...assetForm, serial_or_sim: e.target.value })} className="w-full rounded-lg border px-2.5 py-1.5" />
            </div>
            <div>
              <label className="text-slate-500 block mb-1">ติดตั้งที่รถ / ผู้ใช้งาน</label>
              <input placeholder="70-4821 ชบ / โต๊ะจัดรถ" value={assetForm.assigned_to} onChange={(e) => setAssetForm({ ...assetForm, assigned_to: e.target.value })} className="w-full rounded-lg border px-2.5 py-1.5" />
            </div>
            <div>
              <label className="text-slate-500 block mb-1">วันหมดอายุ GPS/ประกัน</label>
              <input type="date" value={assetForm.expiry_date} onChange={(e) => setAssetForm({ ...assetForm, expiry_date: e.target.value })} className="w-full rounded-lg border px-2 py-1.5" />
            </div>
            <button type="submit" className="rounded-lg bg-cyan-700 hover:bg-cyan-800 py-2 font-bold text-white flex items-center justify-center gap-1">
              <Plus className="h-4 w-4" /> เพิ่มอุปกรณ์
            </button>
          </form>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">รหัส</th>
                  <th className="px-3 py-2.5">ประเภท / ชื่ออุปกรณ์</th>
                  <th className="px-3 py-2.5">Serial / ซิม / IMEI</th>
                  <th className="px-3 py-2.5">ติดตั้งที่ / ผู้ถือครอง</th>
                  <th className="px-3 py-2.5">วันหมดอายุ</th>
                  <th className="px-3 py-2.5">สถานะ</th>
                  <th className="px-3 py-2.5 text-center">ลบ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {assets.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-mono font-bold text-cyan-800">{a.asset_code}</td>
                    <td className="px-3 py-2">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 mr-1.5">{a.category}</span>
                      <span className="font-bold text-slate-800">{a.name}</span>
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-600">{a.serial_or_sim || '-'}</td>
                    <td className="px-3 py-2 font-medium text-slate-700">{a.assigned_to || '-'}</td>
                    <td className="px-3 py-2 text-slate-600">{a.expiry_date || '-'}</td>
                    <td className="px-3 py-2">
                      <select
                        value={a.status}
                        onChange={(e) => updateAssetStatus(a, e.target.value)}
                        className={`rounded border px-2 py-0.5 text-[11px] font-bold ${
                          a.status === 'ใช้งานปกติ' ? 'bg-emerald-50 border-emerald-300 text-emerald-800' :
                          a.status === 'ส่งซ่อม' ? 'bg-rose-50 border-rose-300 text-rose-800' : 'bg-slate-50 text-slate-700'
                        }`}
                      >
                        <option>ใช้งานปกติ</option>
                        <option>ส่งซ่อม</option>
                        <option>สำรอง</option>
                        <option>ปลดระวาง</option>
                      </select>
                    </td>
                    <td className="px-3 py-2 text-center">
                      <button onClick={() => delAsset(a.id)} className="text-rose-500 hover:bg-rose-50 p-1 rounded"><Trash2 className="h-4 w-4" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================== TAB 3: IT HELPDESK TICKETS ==================== */}
      {subTab === 'tickets' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={addTicket} className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-5 space-y-3 text-xs">
            <h3 className="font-bold text-sm text-slate-800 flex items-center gap-1.5"><Wrench className="h-4 w-4 text-rose-600" /> เปิดใบแจ้งซ่อมไอที / ปัญหา GPS</h3>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-slate-500 block mb-1">ผู้แจ้ง</label>
                <input required placeholder="ชื่อพนักงาน" value={ticketForm.reporter_name} onChange={(e) => setTicketForm({ ...ticketForm, reporter_name: e.target.value })} className="w-full rounded-lg border px-2.5 py-1.5" />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">ฝ่ายงาน</label>
                <input value={ticketForm.department} onChange={(e) => setTicketForm({ ...ticketForm, department: e.target.value })} className="w-full rounded-lg border px-2.5 py-1.5" />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">หมวดปัญหา</label>
                <select value={ticketForm.category} onChange={(e) => setTicketForm({ ...ticketForm, category: e.target.value })} className="w-full rounded-lg border px-2 py-1.5">
                  <option>GPS ไม่ออนไลน์</option>
                  <option>กล้องหน้ารถเสีย</option>
                  <option>ระบบ TMS / วงแลน</option>
                  <option>คอมพิวเตอร์ / ปริ้นเตอร์</option>
                  <option>อินเทอร์เน็ต / Wi-Fi</option>
                  <option>ขอเพิ่มสิทธิ์ / ลืมรหัสผ่าน</option>
                </select>
              </div>
              <div>
                <label className="text-slate-500 block mb-1">ความเร่งด่วน</label>
                <select value={ticketForm.priority} onChange={(e) => setTicketForm({ ...ticketForm, priority: e.target.value })} className="w-full rounded-lg border px-2 py-1.5">
                  <option>ปกติ</option>
                  <option>ด่วนมาก</option>
                </select>
              </div>
            </div>
            <div>
              <label className="text-slate-500 block mb-1">รายละเอียดอาการเสีย / ปัญหา *</label>
              <textarea required rows={3} placeholder="เช่น GPS คัน 70-4821 สัญญาณขาดหายตั้งแต่เมื่อคืน..." value={ticketForm.detail} onChange={(e) => setTicketForm({ ...ticketForm, detail: e.target.value })} className="w-full rounded-lg border px-3 py-2" />
            </div>
            <button type="submit" className="w-full rounded-xl bg-cyan-700 hover:bg-cyan-800 py-2.5 font-bold text-white">
              ส่งใบแจ้งซ่อมเข้าคิว IT
            </button>
          </form>

          <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="font-bold text-sm text-slate-800">รายการแจ้งซ่อมไอที & GPS ทั้งหมด ({tickets.length})</h3>
            <div className="space-y-2.5 max-h-[500px] overflow-y-auto">
              {tickets.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">ยังไม่มีรายการแจ้งซ่อมไอที</div>
              ) : tickets.map((tk) => (
                <div key={tk.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-cyan-800">{tk.ticket_no}</span>
                      <span className={`rounded px-2 py-0.5 font-bold text-[10px] ${tk.priority === 'ด่วนมาก' ? 'bg-rose-100 text-rose-800' : 'bg-slate-200 text-slate-700'}`}>{tk.priority}</span>
                      <span className="font-bold text-slate-800">{tk.category}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={tk.status}
                        onChange={(e) => updateTicket(tk, { status: e.target.value })}
                        className={`rounded-lg border px-2 py-1 font-bold text-[11px] ${
                          tk.status === 'แก้ไขเสร็จแล้ว' ? 'bg-emerald-100 border-emerald-300 text-emerald-800' :
                          tk.status === 'กำลังแก้ไข' ? 'bg-amber-100 border-amber-300 text-amber-800' : 'bg-rose-100 border-rose-300 text-rose-800'
                        }`}
                      >
                        <option>รอรับเรื่อง</option>
                        <option>กำลังแก้ไข</option>
                        <option>แก้ไขเสร็จแล้ว</option>
                      </select>
                      <button onClick={() => delTicket(tk.id)} className="text-rose-500 hover:bg-rose-50 p-1 rounded"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </div>
                  <div className="text-slate-700">{tk.detail}</div>
                  <div className="text-[11px] text-slate-500">ผู้แจ้ง: {tk.reporter_name} ({tk.department}) • วันที่ {tk.report_date}</div>
                  <input
                    defaultValue={tk.resolution_note || ''}
                    onBlur={(e) => { if (e.target.value !== tk.resolution_note) updateTicket(tk, { resolution_note: e.target.value }); }}
                    placeholder="บันทึกผลการแก้ไขของฝ่ายไอที..."
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
