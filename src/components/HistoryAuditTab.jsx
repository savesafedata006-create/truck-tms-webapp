import React, { useState, useEffect, useCallback } from 'react';
import {
  History, Search, Download, Truck, Users, Building2, ShieldAlert, ChevronDown, ChevronUp, FileText, Wrench, Fuel, CheckCircle2, Clock, Layers, MapPin, Globe
} from 'lucide-react';
import { api, fmtMoney, fmtNum } from '../api.js';

const ACTION_BADGE = {
  CREATE: 'bg-emerald-100 text-emerald-800',
  UPDATE: 'bg-blue-100 text-blue-800',
  DELETE: 'bg-rose-100 text-rose-800',
  VOID: 'bg-amber-100 text-amber-800',
  PAYMENT: 'bg-indigo-100 text-indigo-800',
  UPLOAD: 'bg-sky-100 text-sky-800',
  SYSTEM: 'bg-slate-200 text-slate-700'
};

function parseSafe(str) {
  if (!str) return null;
  try { return JSON.parse(str); } catch { return null; }
}

function DiffViewer({ beforeJson, afterJson }) {
  const before = parseSafe(beforeJson);
  const after = parseSafe(afterJson);
  if (!before && !after) return <div className="text-xs text-slate-400">ไม่มีรายละเอียด JSON เพิ่มเติม</div>;

  const keys = Array.from(new Set([...Object.keys(before || {}), ...Object.keys(after || {})]))
    .filter((k) => k !== 'created_at' && k !== 'updated_at');

  const changedKeys = before && after
    ? keys.filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]))
    : keys;

  return (
    <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
      <div className="font-bold text-slate-700 mb-1.5">
        {before && after ? `ฟิลด์ที่มีการเปลี่ยนแปลง (${changedKeys.length} รายการ)` : before ? 'ข้อมูลก่อนลบ (Snapshot)' : 'ข้อมูลที่บันทึก (Snapshot)'}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 max-h-64 overflow-y-auto">
        {changedKeys.slice(0, 40).map((k) => (
          <div key={k} className="rounded bg-white border border-slate-200 px-2 py-1">
            <span className="font-mono font-semibold text-slate-600">{k}:</span>{' '}
            {before && after ? (
              <>
                <span className="line-through text-rose-600">{String(before[k] ?? '-')}</span>
                <span className="mx-1 text-slate-400">→</span>
                <span className="font-bold text-emerald-700">{String(after[k] ?? '-')}</span>
              </>
            ) : (
              <span className="text-slate-800">{String((after || before)[k] ?? '-')}</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function HistoryAuditTab({ trucks = [], trailers = [], drivers = [], canSeeProfit = true }) {
  const [subTab, setSubTab] = useState('audit'); // 'audit' | 'truck' | 'trailer' | 'driver' | 'customer' | 'search'

  // Audit Log state
  const [logs, setLogs] = useState([]);
  const [expandedId, setExpandedId] = useState(null);
  const [auditFilter, setAuditFilter] = useState({ from: '', to: '', module: 'all', action: 'all', q: '' });

  // Truck 360 state
  const [truckId, setTruckId] = useState(trucks[0]?.id || '');
  const [truckRange, setTruckRange] = useState({ from: '', to: '' });
  const [truckHist, setTruckHist] = useState(null);

  // Trailer 360 & Fuel Usage state
  const [trailerId, setTrailerId] = useState(trailers[0]?.id || '');
  const [trailerFilter, setTrailerFilter] = useState({ from: '', to: '', driver_id: '', truck_id: '' });
  const [trailerHist, setTrailerHist] = useState(null);

  // Driver 360 state
  const [driverId, setDriverId] = useState(drivers[0]?.id || '');
  const [driverRange, setDriverRange] = useState({ from: '', to: '' });
  const [driverHist, setDriverHist] = useState(null);

  // Customer 360 state
  const [customerList, setCustomerList] = useState([]);
  const [customerName, setCustomerName] = useState('');
  const [custRange, setCustRange] = useState({ from: '', to: '' });
  const [custHist, setCustHist] = useState(null);

  // Global Deep Search state
  const [deepFilter, setDeepFilter] = useState({ q: '', from: '', to: '' });
  const [deepRes, setDeepRes] = useState(null);

  // Visitor IP Access Logs state
  const [ipFilter, setIpFilter] = useState({ from: '', to: '', q: '' });
  const [ipData, setIpData] = useState(null);

  const loadIpLogs = useCallback(async () => {
    const qs = new URLSearchParams(ipFilter).toString();
    setIpData(await api(`/api/access-logs?${qs}`));
  }, [ipFilter]);

  useEffect(() => {
    if (subTab === 'ip') loadIpLogs();
  }, [subTab, loadIpLogs]);

  const loadAudit = useCallback(async () => {
    const qs = new URLSearchParams(auditFilter).toString();
    const rows = await api(`/api/audit-logs?${qs}`);
    setLogs(rows);
  }, [auditFilter]);

  useEffect(() => {
    if (subTab === 'audit') loadAudit();
  }, [subTab, loadAudit]);

  const loadTruckHist = useCallback(async () => {
    if (!truckId) return;
    const qs = new URLSearchParams(truckRange).toString();
    setTruckHist(await api(`/api/history/truck/${truckId}?${qs}`));
  }, [truckId, truckRange]);

  useEffect(() => {
    if (subTab === 'truck' && truckId) loadTruckHist();
  }, [subTab, truckId, loadTruckHist]);

  const loadTrailerHist = useCallback(async () => {
    if (!trailerId) return;
    const qs = new URLSearchParams(trailerFilter).toString();
    setTrailerHist(await api(`/api/history/trailer/${trailerId}?${qs}`));
  }, [trailerId, trailerFilter]);

  useEffect(() => {
    if (subTab === 'trailer' && trailerId) loadTrailerHist();
  }, [subTab, trailerId, loadTrailerHist]);

  const loadDriverHist = useCallback(async () => {
    if (!driverId) return;
    const qs = new URLSearchParams(driverRange).toString();
    setDriverHist(await api(`/api/history/driver/${driverId}?${qs}`));
  }, [driverId, driverRange]);

  useEffect(() => {
    if (subTab === 'driver' && driverId) loadDriverHist();
  }, [subTab, driverId, loadDriverHist]);

  useEffect(() => {
    if (subTab === 'customer' && customerList.length === 0) {
      api('/api/history/customer').then((r) => {
        const list = r.customers || [];
        setCustomerList(list);
        if (list.length > 0 && !customerName) setCustomerName(list[0]);
      });
    }
  }, [subTab, customerList.length, customerName]);

  const loadCustHist = useCallback(async () => {
    if (!customerName) return;
    const qs = new URLSearchParams({ name: customerName, ...custRange }).toString();
    setCustHist(await api(`/api/history/customer?${qs}`));
  }, [customerName, custRange]);

  useEffect(() => {
    if (subTab === 'customer' && customerName) loadCustHist();
  }, [subTab, customerName, loadCustHist]);

  const runDeepSearch = async (e) => {
    if (e) e.preventDefault();
    const qs = new URLSearchParams(deepFilter).toString();
    setDeepRes(await api(`/api/history/search?${qs}`));
  };

  useEffect(() => {
    if (subTab === 'search' && !deepRes) runDeepSearch();
  }, [subTab]);

  const tabs = [
    { id: 'audit', label: 'ประวัติการแก้ไข (Audit Trail)', icon: ShieldAlert },
    { id: 'ip', label: 'ประวัติ IP ผู้เข้าดู & สแกน QR', icon: Globe },
    { id: 'trailer', label: 'เช็กหางพ่วง & เรทน้ำมัน (ใครใช้/ที่ไหน)', icon: Layers },
    { id: 'truck', label: 'ประวัติย้อนหลังรายคันรถ (360°)', icon: Truck },
    { id: 'driver', label: 'ประวัติย้อนหลังรายคนขับ (360°)', icon: Users },
    { id: 'customer', label: 'ประวัติย้อนหลังรายลูกค้า (360°)', icon: Building2 },
    { id: 'search', label: 'ค้นหาเอกสาร/ใบงานทุกปี', icon: Search }
  ];

  const modules = [
    'all', 'ใบงาน / จัดรถ', 'วางบิล / ใบเสร็จ / ภาษี', 'บิลค่าใช้จ่าย', 'หางพ่วง Drop&Hook',
    'รถร่วม / 3PL', 'รถหัวลาก', 'คนขับ พขร.', 'รับ–ส่งมอบรถ', 'สัญญา & หักเงิน พขร.',
    'ซ่อมบำรุง', 'ทะเบียนยาง', 'เงินเดือน & ค่าเที่ยว', 'เซลล์ CRM'
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <History className="h-6 w-6 text-blue-600" />
            ศูนย์เก็บประวัติ & ตรวจสอบข้อมูลย้อนหลังแบบละเอียด (Audit Trail & 360° History)
          </h2>
          <p className="text-sm text-slate-500">
            บันทึกทุกการเพิ่ม/แก้ไข/ลบ/รับเงินอัตโนมัติ พร้อมตรวจสอบประวัติย้อนหลังแยกตามคันรถ คนขับ ลูกค้า และค้นหาข้ามปี
          </p>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                active ? 'bg-slate-900 text-white shadow-sm' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* ==================== TAB 1: AUDIT TRAIL ==================== */}
      {subTab === 'audit' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-6 gap-2.5 rounded-xl border border-slate-200 bg-white p-3.5 text-xs items-end">
            <div>
              <label className="text-slate-500 block mb-1">ตั้งแต่วันที่</label>
              <input type="date" value={auditFilter.from} onChange={(e) => setAuditFilter({ ...auditFilter, from: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5" />
            </div>
            <div>
              <label className="text-slate-500 block mb-1">ถึงวันที่</label>
              <input type="date" value={auditFilter.to} onChange={(e) => setAuditFilter({ ...auditFilter, to: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5" />
            </div>
            <div>
              <label className="text-slate-500 block mb-1">หมวดงาน</label>
              <select value={auditFilter.module} onChange={(e) => setAuditFilter({ ...auditFilter, module: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2 py-1.5">
                {modules.map((m) => <option key={m} value={m}>{m === 'all' ? 'ทุกหมวดงาน' : m}</option>)}
              </select>
            </div>
            <div>
              <label className="text-slate-500 block mb-1">ประเภทการกระทำ</label>
              <select value={auditFilter.action} onChange={(e) => setAuditFilter({ ...auditFilter, action: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2 py-1.5">
                <option value="all">ทุกประเภท</option>
                <option value="CREATE">เพิ่มใหม่ (CREATE)</option>
                <option value="UPDATE">แก้ไข (UPDATE)</option>
                <option value="PAYMENT">รับเงิน/ใบเสร็จ (PAYMENT)</option>
                <option value="VOID">ยกเลิกเอกสาร (VOID)</option>
                <option value="UPLOAD">อัปโหลด e-POD (UPLOAD)</option>
                <option value="DELETE">ลบข้อมูล (DELETE)</option>
              </select>
            </div>
            <div>
              <label className="text-slate-500 block mb-1">ค้นหาคำ / เลขอ้างอิง</label>
              <input placeholder="JOB-..., BN-..., ทะเบียน..." value={auditFilter.q} onChange={(e) => setAuditFilter({ ...auditFilter, q: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5" />
            </div>
            <div className="flex gap-1.5">
              <button onClick={loadAudit} className="flex-1 rounded-lg bg-blue-600 px-3 py-1.5 font-semibold text-white hover:bg-blue-700">ค้นหา</button>
              <a
                href={`/api/export/audit-logs?from=${encodeURIComponent(auditFilter.from)}&to=${encodeURIComponent(auditFilter.to)}&module=${encodeURIComponent(auditFilter.module)}`}
                className="inline-flex items-center justify-center rounded-lg border border-emerald-600 px-2.5 py-1.5 font-semibold text-emerald-700 hover:bg-emerald-50"
                title="Export ประวัติเป็น Excel"
              >
                <Download className="h-4 w-4" />
              </a>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="divide-y divide-slate-100">
              {logs.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-400">ไม่พบประวัติในช่วงเวลาหรือเงื่อนไขที่เลือก</div>
              ) : logs.map((log) => {
                const isOpen = expandedId === log.id;
                return (
                  <div key={log.id} className="p-3.5 hover:bg-slate-50/70 transition">
                    <div className="flex flex-wrap items-center justify-between gap-2 cursor-pointer" onClick={() => setExpandedId(isOpen ? null : log.id)}>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono text-slate-500">{log.created_at}</span>
                        <span className={`rounded px-2 py-0.5 font-bold text-[10px] ${ACTION_BADGE[log.action] || 'bg-slate-100 text-slate-700'}`}>
                          {log.action}
                        </span>
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">{log.actor_role}</span>
                        {log.ip_address && <span className="rounded bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] text-blue-700">IP: {log.ip_address}</span>}
                        <span className="font-medium text-slate-800">{log.summary}</span>
                      </div>
                      <button className="inline-flex items-center gap-1 text-xs text-blue-600 font-medium">
                        {isOpen ? <><ChevronUp className="h-4 w-4" /> ซ่อนรายละเอียด</> : <><ChevronDown className="h-4 w-4" /> ดูค่าก่อน–หลัง</>}
                      </button>
                    </div>
                    {isOpen && <DiffViewer beforeJson={log.before_json} afterJson={log.after_json} />}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 1.2: VISITOR IP & DEVICE ACCESS LOG ==================== */}
      {subTab === 'ip' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5 rounded-xl border border-slate-200 bg-white p-3.5 text-xs items-end">
            <div>
              <label className="text-slate-500 block mb-1">ตั้งแต่วันที่</label>
              <input type="date" value={ipFilter.from} onChange={(e) => setIpFilter({ ...ipFilter, from: e.target.value })} className="w-full rounded-lg border px-2.5 py-1.5" />
            </div>
            <div>
              <label className="text-slate-500 block mb-1">ถึงวันที่</label>
              <input type="date" value={ipFilter.to} onChange={(e) => setIpFilter({ ...ipFilter, to: e.target.value })} className="w-full rounded-lg border px-2.5 py-1.5" />
            </div>
            <div className="md:col-span-2">
              <label className="text-slate-500 block mb-1">ค้นหา IP / อุปกรณ์ / หน้าที่เข้าดู</label>
              <input placeholder="เช่น 192.168., iPhone, Android, QR..." value={ipFilter.q} onChange={(e) => setIpFilter({ ...ipFilter, q: e.target.value })} className="w-full rounded-lg border px-2.5 py-1.5" />
            </div>
            <div className="flex gap-1.5">
              <button onClick={loadIpLogs} className="flex-1 rounded-lg bg-blue-600 px-3 py-1.5 font-bold text-white hover:bg-blue-700">รีเฟรช</button>
              <a href="/api/export/access-logs" className="inline-flex items-center justify-center rounded-lg border border-emerald-600 px-2.5 py-1.5 text-emerald-700 hover:bg-emerald-50" title="Export IP Log เป็น Excel">
                <Download className="h-4 w-4" />
              </a>
            </div>
          </div>

          {ipData && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="rounded-xl bg-white border p-3.5">
                  <div className="text-xs text-slate-500">จำนวนการเข้าดูทั้งหมด</div>
                  <div className="text-2xl font-bold text-slate-800">{ipData.summary.total_visits} ครั้ง</div>
                </div>
                <div className="rounded-xl bg-blue-50 border border-blue-200 p-3.5">
                  <div className="text-xs text-blue-700">จำนวนเครื่อง / IP ที่ไม่ซ้ำกัน</div>
                  <div className="text-2xl font-bold text-blue-900">{ipData.summary.unique_ips} เครื่อง</div>
                </div>
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5">
                  <div className="text-xs text-emerald-700">จำนวนคนสแกน QR ดูบอร์ด/สมัครงาน</div>
                  <div className="text-2xl font-bold text-emerald-900">{ipData.summary.qr_job_visits} ครั้ง</div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                  <h3 className="font-bold text-sm text-slate-800 flex items-center gap-1.5">
                    <Globe className="h-4 w-4 text-blue-600" /> สรุปรายเครื่อง (Unique IP Addresses)
                  </h3>
                  <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 text-xs">
                    {ipData.byIp.length === 0 ? <div className="py-6 text-center text-slate-400">ยังไม่มีประวัติ IP</div> : ipData.byIp.map((r) => (
                      <div key={r.ip_address} className="py-2.5 flex justify-between gap-2">
                        <div>
                          <div className="font-mono font-bold text-blue-700">{r.ip_address} <span className="font-sans font-normal text-slate-500">({r.device_type})</span></div>
                          <div className="text-[11px] text-slate-500">{r.pages}</div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-bold text-slate-800">{r.visit_count} ครั้ง</div>
                          <div className="text-[10px] text-slate-400">{r.last_seen}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                  <h3 className="font-bold text-sm text-slate-800">ไทม์ไลน์ประวัติผู้เข้าดูทั้งหมด ({ipData.logs.length} รายการ)</h3>
                  <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 text-xs">
                    {ipData.logs.length === 0 ? <div className="py-6 text-center text-slate-400">ยังไม่มีประวัติ</div> : ipData.logs.map((l) => (
                      <div key={l.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-mono text-slate-400 mr-2">{l.visited_at}</span>
                          <span className="rounded bg-blue-50 px-1.5 py-0.5 font-mono font-bold text-blue-700 mr-1.5">{l.ip_address}</span>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600 mr-1.5">{l.device_type}</span>
                          <span className="font-semibold text-slate-800">{l.page_label}</span>
                        </div>
                        <div className="text-[11px] text-slate-500">{l.actor_name}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ==================== TAB 1.5: TRAILER 360° & FUEL RATE TRACKING ==================== */}
      {subTab === 'trailer' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-6 gap-2.5 rounded-xl border border-blue-200 bg-white p-4 text-xs items-end">
            <div className="col-span-2">
              <label className="text-blue-800 font-semibold block mb-1">เลือกทะเบียนหางพ่วง (ดูว่าใครลากไปไหน / กินน้ำมันเท่าไหร่)</label>
              <select value={trailerId} onChange={(e) => setTrailerId(e.target.value)} className="w-full rounded-lg border border-blue-300 bg-blue-50/40 px-3 py-2 text-sm font-bold text-slate-800">
                {trailers.map((tr) => (
                  <option key={tr.id} value={tr.id}>{tr.plate_tail} — {tr.trailer_type} ({tr.status})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-slate-500 block mb-1">กรองเฉพาะคนขับ</label>
              <select value={trailerFilter.driver_id} onChange={(e) => setTrailerFilter({ ...trailerFilter, driver_id: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2">
                <option value="">-- คนขับทุกคน --</option>
                {drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-slate-500 block mb-1">กรองเฉพาะหัวลาก</label>
              <select value={trailerFilter.truck_id} onChange={(e) => setTrailerFilter({ ...trailerFilter, truck_id: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2">
                <option value="">-- หัวลากทุกคัน --</option>
                {trucks.map((t) => <option key={t.id} value={t.id}>{t.plate_head}</option>)}
              </select>
            </div>
            <div>
              <label className="text-slate-500 block mb-1">ตั้งแต่ – ถึงวันที่</label>
              <div className="flex gap-1">
                <input type="date" value={trailerFilter.from} onChange={(e) => setTrailerFilter({ ...trailerFilter, from: e.target.value })} className="w-1/2 rounded-lg border border-slate-300 px-1.5 py-1.5" />
                <input type="date" value={trailerFilter.to} onChange={(e) => setTrailerFilter({ ...trailerFilter, to: e.target.value })} className="w-1/2 rounded-lg border border-slate-300 px-1.5 py-1.5" />
              </div>
            </div>
            <div>
              {trailerId && (
                <a
                  href={`/api/export/trailer-history/${trailerId}?from=${encodeURIComponent(trailerFilter.from)}&to=${encodeURIComponent(trailerFilter.to)}`}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-600 bg-emerald-50 px-3 py-2 font-bold text-emerald-700 hover:bg-emerald-100"
                >
                  <Download className="h-4 w-4" /> Export Excel
                </a>
              )}
            </div>
          </div>

          {trailerHist && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-900 px-4 py-3 text-xs text-white">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-bold text-base text-sky-400">หาง {trailerHist.trailer.plate_tail}</span>
                  <span className="rounded-full bg-slate-700 px-2.5 py-0.5">{trailerHist.trailer.trailer_type}</span>
                  <span className="rounded-full bg-amber-500/20 text-amber-300 px-2.5 py-0.5 font-semibold">สถานะ: {trailerHist.trailer.status}</span>
                </div>
                <div className="flex items-center gap-1 text-emerald-300">
                  <MapPin className="h-3.5 w-3.5" /> พิกัดล่าสุด: <b>{trailerHist.trailer.current_location || '-'}</b>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
                <div className="rounded-xl bg-white border p-3">
                  <div className="text-xs text-slate-500">จำนวนเที่ยวที่ลาก</div>
                  <div className="text-xl font-bold text-slate-800">{trailerHist.summary.total_trips} เที่ยว</div>
                  <div className="text-[11px] text-slate-400">ผ่านมือ {trailerHist.summary.unique_drivers} คนขับ</div>
                </div>
                <div className="rounded-xl bg-white border p-3">
                  <div className="text-xs text-slate-500">วิ่งเปล่า / วิ่งหนัก</div>
                  <div className="text-base font-bold text-blue-700">{fmtMoney(trailerHist.summary.total_empty_km)} / {fmtMoney(trailerHist.summary.total_loaded_km)} กม.</div>
                  <div className="text-[11px] text-slate-400">รวม {fmtMoney(trailerHist.summary.total_empty_km + trailerHist.summary.total_loaded_km)} กม.</div>
                </div>
                <div className="rounded-xl bg-white border p-3">
                  <div className="text-xs text-slate-500">เกณฑ์น้ำมันมาตรฐาน</div>
                  <div className="text-xl font-bold text-slate-800">{fmtNum(trailerHist.summary.total_std_fuel)} ล.</div>
                </div>
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3">
                  <div className="text-xs text-amber-700">เติมน้ำมันจริงรวม</div>
                  <div className="text-xl font-bold text-amber-900">{fmtNum(trailerHist.summary.total_actual_fuel)} ล.</div>
                  <div className="text-[11px] text-amber-700">฿{fmtMoney(trailerHist.summary.total_fuel_cost)}</div>
                </div>
                <div className={`rounded-xl border p-3 md:col-span-2 ${trailerHist.summary.net_fuel_diff >= 0 ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200'}`}>
                  <div className={`text-xs ${trailerHist.summary.net_fuel_diff >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>ส่วนต่างน้ำมันสะสมของหางนี้ (เกณฑ์ − เติมจริง)</div>
                  <div className={`text-2xl font-bold ${trailerHist.summary.net_fuel_diff >= 0 ? 'text-emerald-800' : 'text-rose-700'}`}>
                    {trailerHist.summary.net_fuel_diff > 0 ? '+' : ''}{fmtNum(trailerHist.summary.net_fuel_diff)} ลิตร
                  </div>
                  <div className="text-[11px] text-slate-600">
                    {trailerHist.summary.net_fuel_diff < -5 ? '⚠️ กินน้ำมันเกินเกณฑ์มาก — แนะนำเช็กเบรคติด/ลูกปืนล้อหางหรือเทียบรายคนขับด้านล่าง' : '✅ อัตราสิ้นเปลืองอยู่ในเกณฑ์ปกติ'}
                  </div>
                </div>
              </div>

              {/* Driver-by-driver fuel comparison on THIS trailer */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                <h3 className="font-bold text-sm text-slate-800 flex items-center gap-1.5">
                  <Users className="h-4 w-4 text-blue-600" /> สรุปใครใช้หางนี้บ้าง & เทียบเรทน้ำมันรายคนขับ (เช็กได้ทันทีว่าผิดที่หางหรือผิดที่คนขับ)
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600 border-b">
                      <tr>
                        <th className="px-3 py-2">คนขับ (พขร.)</th>
                        <th className="px-3 py-2 text-right">จำนวนเที่ยว</th>
                        <th className="px-3 py-2 text-right">กม.เปล่า / หนัก</th>
                        <th className="px-3 py-2 text-right">น้ำมันเกณฑ์ (ล.)</th>
                        <th className="px-3 py-2 text-right">เติมจริง (ล.)</th>
                        <th className="px-3 py-2 text-right">ส่วนต่าง (ล.)</th>
                        <th className="px-3 py-2">เส้นทางล่าสุดที่ลากไป</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {trailerHist.by_driver.length === 0 ? (
                        <tr><td colSpan={7} className="py-5 text-center text-slate-400">ยังไม่มีเที่ยววิ่งที่ระบุหางนี้ในช่วงเวลาที่เลือก</td></tr>
                      ) : trailerHist.by_driver.map((d) => (
                        <tr key={d.driver_name} className="hover:bg-slate-50">
                          <td className="px-3 py-2 font-bold text-slate-800">{d.driver_name}</td>
                          <td className="px-3 py-2 text-right">{d.trips} เที่ยว</td>
                          <td className="px-3 py-2 text-right">{fmtMoney(d.empty_km)} / {fmtMoney(d.loaded_km)}</td>
                          <td className="px-3 py-2 text-right">{fmtNum(d.std_fuel)}</td>
                          <td className="px-3 py-2 text-right font-semibold">{fmtNum(d.actual_fuel)}</td>
                          <td className={`px-3 py-2 text-right font-bold ${d.fuel_diff >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                            {d.fuel_diff > 0 ? `+${fmtNum(d.fuel_diff)} (ประหยัด)` : `${fmtNum(d.fuel_diff)} (เกิน)`}
                          </td>
                          <td className="px-3 py-2 text-slate-500">{d.last_date} • {d.last_route}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Detailed Timeline of every trip with this trailer */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                <h3 className="font-bold text-sm text-slate-800 flex items-center gap-1.5">
                  <Fuel className="h-4 w-4 text-amber-600" /> ประวัติละเอียดทุกเที่ยวที่ลากหาง {trailerHist.trailer.plate_tail} ({trailerHist.jobs.length} เที่ยว)
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600 border-b">
                      <tr>
                        <th className="px-3 py-2">วันที่ / ใบงาน</th>
                        <th className="px-3 py-2">หัวลาก & คนขับ</th>
                        <th className="px-3 py-2">ลูกค้า / เส้นทาง / จุดรับ-ส่ง</th>
                        <th className="px-3 py-2 text-right">กม. (เปล่า/หนัก)</th>
                        <th className="px-3 py-2 text-right">น้ำมัน (จริง/เกณฑ์)</th>
                        <th className="px-3 py-2 text-right">ส่วนต่าง</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {trailerHist.jobs.length === 0 ? (
                        <tr><td colSpan={6} className="py-6 text-center text-slate-400">ยังไม่มีประวัติเที่ยววิ่งสำหรับหางนี้ — สามารถเลือกหางพ่วงได้ในหน้า "รับงาน & จัดรถ"</td></tr>
                      ) : trailerHist.jobs.map((j) => (
                        <tr key={j.id} className="hover:bg-slate-50">
                          <td className="px-3 py-2">
                            <div className="font-bold text-slate-800">{j.job_date}</div>
                            <div className="text-slate-500">{j.job_no}</div>
                          </td>
                          <td className="px-3 py-2">
                            <div className="font-semibold text-blue-700">{j.plate_head || '-'}</div>
                            <div className="text-slate-600">{j.driver_name || '-'}</div>
                          </td>
                          <td className="px-3 py-2">
                            <div className="font-medium text-slate-800">{j.customer_name} • {j.route_name}</div>
                            {(j.pickup_depot || j.return_depot) && (
                              <div className="text-[11px] text-slate-400">{j.pickup_depot || '-'} → {j.return_depot || '-'}</div>
                            )}
                          </td>
                          <td className="px-3 py-2 text-right">{j.empty_km} / {j.loaded_km}</td>
                          <td className="px-3 py-2 text-right">
                            <span className="font-bold">{fmtNum(j.actual_fuel_liters)}</span> / {fmtNum(j.std_fuel_liters)} ล.
                          </td>
                          <td className={`px-3 py-2 text-right font-bold ${j.fuel_diff_liters >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                            {j.fuel_diff_liters > 0 ? `+${fmtNum(j.fuel_diff_liters)}` : fmtNum(j.fuel_diff_liters)} ล.
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ==================== TAB 2: TRUCK 360° HISTORY ==================== */}
      {subTab === 'truck' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 rounded-xl border border-slate-200 bg-white p-4 text-xs items-end">
            <div className="md:col-span-2">
              <label className="text-slate-500 block mb-1">เลือกรถหัวลากที่ต้องการเช็กประวัติย้อนหลัง</label>
              <select value={truckId} onChange={(e) => setTruckId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold">
                {trucks.map((t) => <option key={t.id} value={t.id}>{t.plate_head} — {t.brand} (ไมล์ {fmtMoney(t.current_mileage)} กม.)</option>)}
              </select>
            </div>
            <div>
              <label className="text-slate-500 block mb-1">ตั้งแต่วันที่</label>
              <input type="date" value={truckRange.from} onChange={(e) => setTruckRange({ ...truckRange, from: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2" />
            </div>
            <div>
              <label className="text-slate-500 block mb-1">ถึงวันที่</label>
              <input type="date" value={truckRange.to} onChange={(e) => setTruckRange({ ...truckRange, to: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2" />
            </div>
          </div>

          {truckHist && (
            <>
              <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
                <div className="rounded-xl bg-white border p-3"><div className="text-xs text-slate-500">เที่ยววิ่งสะสม</div><div className="text-xl font-bold text-slate-800">{truckHist.summary.total_trips} เที่ยว</div></div>
                <div className="rounded-xl bg-white border p-3"><div className="text-xs text-slate-500">ระยะทางวิ่งรวม</div><div className="text-xl font-bold text-blue-700">{fmtMoney(truckHist.summary.total_km)} กม.</div></div>
                <div className="rounded-xl bg-white border p-3"><div className="text-xs text-slate-500">รายรับรวม</div><div className="text-lg font-bold text-slate-800">฿{fmtMoney(truckHist.summary.total_revenue)}</div></div>
                {canSeeProfit && <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3"><div className="text-xs text-emerald-700">กำไรสุทธิสะสม</div><div className="text-lg font-bold text-emerald-800">฿{fmtMoney(truckHist.summary.total_profit)}</div></div>}
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3"><div className="text-xs text-amber-700">ค่าน้ำมันจริง</div><div className="text-lg font-bold text-amber-900">฿{fmtMoney(truckHist.summary.total_fuel_cost)}</div></div>
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3"><div className="text-xs text-rose-700">ค่าซ่อมบำรุง</div><div className="text-lg font-bold text-rose-800">฿{fmtMoney(truckHist.summary.total_maint_cost)}</div></div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                  <h3 className="font-bold text-sm text-slate-800 flex items-center gap-1.5"><Fuel className="h-4 w-4 text-blue-600" /> ประวัติเที่ยววิ่ง ({truckHist.jobs.length} เที่ยว)</h3>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 text-xs">
                    {truckHist.jobs.length === 0 ? <div className="py-4 text-slate-400">ไม่มีประวัติเที่ยววิ่ง</div> : truckHist.jobs.map((j) => (
                      <div key={j.id} className="py-2 flex justify-between gap-2">
                        <div>
                          <div className="font-bold text-slate-800">{j.job_date} • {j.job_no} ({j.customer_name})</div>
                          <div className="text-slate-500">{j.route_name} • พขร. {j.driver_name || '-'}{j.trailer_plate ? ` • หาง ${j.trailer_plate}` : ''}</div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-bold">฿{fmtMoney(j.total_revenue)}</div>
                          {canSeeProfit && <div className={j.net_profit >= 0 ? 'text-emerald-600' : 'text-rose-600'}>กำไร ฿{fmtMoney(j.net_profit)}</div>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                  <h3 className="font-bold text-sm text-slate-800 flex items-center gap-1.5"><Wrench className="h-4 w-4 text-rose-600" /> ประวัติซ่อมบำรุง ({truckHist.maintenance.length}) • ยาง ({truckHist.tires.length}) • รับส่งรถ ({truckHist.handovers.length})</h3>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 text-xs">
                    {truckHist.maintenance.map((m) => (
                      <div key={`m-${m.id}`} className="py-2 flex justify-between">
                        <div><span className="rounded bg-rose-100 text-rose-800 px-1.5 py-0.5 text-[10px] font-bold mr-1">ซ่อม</span> <b>{m.service_date}</b> — {m.category}: {m.description}</div>
                        <div className="font-bold text-rose-700 shrink-0">฿{fmtMoney(m.cost)}</div>
                      </div>
                    ))}
                    {truckHist.handovers.map((h) => (
                      <div key={`h-${h.id}`} className="py-2 flex justify-between">
                        <div><span className="rounded bg-blue-100 text-blue-800 px-1.5 py-0.5 text-[10px] font-bold mr-1">{h.action_type}</span> <b>{h.handover_date}</b> — พขร. {h.driver_name} (ไมล์ {fmtMoney(h.mileage)})</div>
                        {h.deduct_amount > 0 && <div className="font-bold text-rose-600">หัก ฿{fmtMoney(h.deduct_amount)}</div>}
                      </div>
                    ))}
                    {truckHist.tires.map((ti) => (
                      <div key={`t-${ti.id}`} className="py-2 flex justify-between">
                        <div><span className="rounded bg-amber-100 text-amber-800 px-1.5 py-0.5 text-[10px] font-bold mr-1">ยาง</span> {ti.position} • SN: <span className="font-mono">{ti.serial_no}</span> ({ti.brand})</div>
                        <div className="text-slate-500">ใส่ {ti.install_date}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ==================== TAB 3: DRIVER 360° HISTORY ==================== */}
      {subTab === 'driver' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 rounded-xl border border-slate-200 bg-white p-4 text-xs items-end">
            <div className="md:col-span-2">
              <label className="text-slate-500 block mb-1">เลือกพนักงานขับรถ (พขร.)</label>
              <select value={driverId} onChange={(e) => setDriverId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold">
                {drivers.map((d) => <option key={d.id} value={d.id}>{d.name} ({d.license_type} • {d.phone || '-'})</option>)}
              </select>
            </div>
            <div>
              <label className="text-slate-500 block mb-1">ตั้งแต่วันที่</label>
              <input type="date" value={driverRange.from} onChange={(e) => setDriverRange({ ...driverRange, from: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2" />
            </div>
            <div>
              <label className="text-slate-500 block mb-1">ถึงวันที่</label>
              <input type="date" value={driverRange.to} onChange={(e) => setDriverRange({ ...driverRange, to: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2" />
            </div>
          </div>

          {driverHist && (
            <>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                <div className="rounded-xl bg-white border p-3"><div className="text-xs text-slate-500">จำนวนเที่ยววิ่ง</div><div className="text-xl font-bold">{driverHist.summary.total_trips} เที่ยว</div></div>
                <div className="rounded-xl bg-white border p-3"><div className="text-xs text-slate-500">ส่ง POD ครบ</div><div className="text-xl font-bold text-emerald-700">{driverHist.summary.pod_rate}%</div></div>
                <div className="rounded-xl bg-white border p-3"><div className="text-xs text-slate-500">ส่วนต่างน้ำมันสะสม</div><div className={`text-xl font-bold ${driverHist.summary.net_fuel_diff >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>{fmtNum(driverHist.summary.net_fuel_diff)} ล.</div></div>
                <div className="rounded-xl bg-blue-50 border border-blue-200 p-3"><div className="text-xs text-blue-700">ค่าเที่ยว+เบี้ยเลี้ยง+โบนัส</div><div className="text-lg font-bold text-blue-900">฿{fmtMoney(driverHist.summary.total_trip_fee)}</div></div>
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3"><div className="text-xs text-rose-700">ยอดสัญญา/เบิกค้างหัก</div><div className="text-lg font-bold text-rose-800">฿{fmtMoney(driverHist.summary.active_debt)}</div></div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                  <h3 className="font-bold text-sm text-slate-800">ประวัติเที่ยววิ่งของ พขร. ({driverHist.jobs.length} เที่ยว)</h3>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 text-xs">
                    {driverHist.jobs.map((j) => (
                      <div key={j.id} className="py-2 flex justify-between">
                        <div>
                          <div className="font-bold">{j.job_date} • {j.job_no} ({j.plate_head || '-'})</div>
                          <div className="text-slate-500">{j.customer_name} — {j.route_name}</div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-bold text-blue-700">ค่าเที่ยว ฿{fmtMoney(j.driver_trip_fee)}</div>
                          <div className={j.pod_received ? 'text-emerald-600' : 'text-amber-600'}>{j.pod_received ? 'ส่ง POD แล้ว' : 'ค้าง POD'}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                  <h3 className="font-bold text-sm text-slate-800">ประวัติสัญญา/เบิกเงิน ({driverHist.agreements.length}) • ใบเตือน/KPI ({driverHist.incidents.length})</h3>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 text-xs">
                    {driverHist.agreements.map((a) => (
                      <div key={`a-${a.id}`} className="py-2 flex justify-between">
                        <div><span className="rounded bg-amber-100 text-amber-800 px-1.5 py-0.5 text-[10px] font-bold mr-1">{a.agreement_type}</span> <b>{a.agreement_date}</b> ({a.doc_no}) — {a.incident_detail || '-'}</div>
                        <div className="text-right shrink-0"><div className="font-bold text-rose-700">฿{fmtMoney(a.total_amount)}</div><div className="text-[10px] text-slate-500">{a.signed_status}</div></div>
                      </div>
                    ))}
                    {driverHist.incidents.map((inc) => (
                      <div key={`i-${inc.id}`} className="py-2 flex justify-between">
                        <div><span className="rounded bg-slate-100 text-slate-700 px-1.5 py-0.5 text-[10px] font-bold mr-1">KPI</span> <b>{inc.incident_date}</b> — {inc.category}: {inc.description}</div>
                        <div className={`font-bold ${inc.score_delta >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{inc.score_delta > 0 ? `+${inc.score_delta}` : inc.score_delta} คะแนน</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ==================== TAB 4: CUSTOMER 360° HISTORY ==================== */}
      {subTab === 'customer' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 rounded-xl border border-slate-200 bg-white p-4 text-xs items-end">
            <div className="md:col-span-2">
              <label className="text-slate-500 block mb-1">เลือกลูกค้าที่ต้องการเช็กประวัติย้อนหลัง</label>
              <select value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold">
                {customerList.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="text-slate-500 block mb-1">ตั้งแต่วันที่</label>
              <input type="date" value={custRange.from} onChange={(e) => setCustRange({ ...custRange, from: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2" />
            </div>
            <div>
              <label className="text-slate-500 block mb-1">ถึงวันที่</label>
              <input type="date" value={custRange.to} onChange={(e) => setCustRange({ ...custRange, to: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2" />
            </div>
          </div>

          {custHist && (
            <>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                <div className="rounded-xl bg-white border p-3"><div className="text-xs text-slate-500">เที่ยววิ่งทั้งหมด</div><div className="text-xl font-bold">{custHist.summary.total_trips} เที่ยว</div><div className="text-[11px] text-amber-600">รอวางบิล {custHist.summary.unbilled_trips} เที่ยว</div></div>
                <div className="rounded-xl bg-white border p-3"><div className="text-xs text-slate-500">ยอดใช้บริการสะสม</div><div className="text-lg font-bold">฿{fmtMoney(custHist.summary.total_revenue)}</div></div>
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3"><div className="text-xs text-amber-700">ยอดลูกหนี้รอชำระ</div><div className="text-lg font-bold text-amber-900">฿{fmtMoney(custHist.summary.outstanding_amount)}</div></div>
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3"><div className="text-xs text-emerald-700">รับเงินแล้วทั้งหมด</div><div className="text-lg font-bold text-emerald-800">฿{fmtMoney(custHist.summary.paid_amount)}</div></div>
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3"><div className="text-xs text-rose-700">ค้างใบ 50 ทวิ</div><div className="text-xl font-bold text-rose-800">{custHist.summary.missing_wht_certs} ฉบับ</div></div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                  <h3 className="font-bold text-sm text-slate-800">ประวัติใบงานทั้งหมด ({custHist.jobs.length})</h3>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 text-xs">
                    {custHist.jobs.map((j) => (
                      <div key={j.id} className="py-2 flex justify-between">
                        <div>
                          <div className="font-bold">{j.job_date} • {j.job_no} {j.container_no ? `(ตู้ ${j.container_no})` : ''}</div>
                          <div className="text-slate-500">{j.route_name} • รถ {j.plate_head || '-'}</div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-bold">฿{fmtMoney(j.total_revenue)}</div>
                          <div className={j.billing_doc_id ? 'text-emerald-600' : 'text-amber-600'}>{j.billing_doc_id ? 'วางบิลแล้ว' : 'ยังไม่วางบิล'}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                  <h3 className="font-bold text-sm text-slate-800">ประวัติใบวางบิล & ใบเสร็จรับเงิน ({custHist.documents.length})</h3>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 text-xs">
                    {custHist.documents.map((d) => (
                      <div key={d.id} className="py-2 flex justify-between">
                        <div>
                          <div className="font-bold">{d.doc_no} ({d.doc_type === 'RC' ? 'ใบเสร็จ' : 'วางบิล'}) • {d.issue_date}</div>
                          <div className="text-slate-500">สถานะ: {d.status} • 50 ทวิ: {d.wht_cert_received ? (d.wht_cert_no || 'ครบแล้ว') : 'ยังไม่ได้รับ'}</div>
                        </div>
                        <div className="text-right font-bold text-emerald-700 shrink-0">฿{fmtMoney(d.net_receivable)}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ==================== TAB 5: GLOBAL DEEP SEARCH ==================== */}
      {subTab === 'search' && (
        <div className="space-y-4">
          <form onSubmit={runDeepSearch} className="grid grid-cols-1 md:grid-cols-5 gap-2.5 rounded-xl border border-slate-200 bg-white p-4 text-xs items-end">
            <div className="md:col-span-2">
              <label className="text-slate-500 block mb-1">คำค้นหาย้อนหลังทุกปี (เลขใบงาน / เลขตู้ / Booking / เลขบิล / ทะเบียนรถ / ลูกค้า / ปั๊ม)</label>
              <input value={deepFilter.q} onChange={(e) => setDeepFilter({ ...deepFilter, q: e.target.value })} placeholder="พิมพ์คำค้นหา เช่น MSKU, BN-2026, 70-1234..." className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-slate-500 block mb-1">ตั้งแต่วันที่</label>
              <input type="date" value={deepFilter.from} onChange={(e) => setDeepFilter({ ...deepFilter, from: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2" />
            </div>
            <div>
              <label className="text-slate-500 block mb-1">ถึงวันที่</label>
              <input type="date" value={deepFilter.to} onChange={(e) => setDeepFilter({ ...deepFilter, to: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2" />
            </div>
            <button type="submit" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white hover:bg-blue-700 flex items-center justify-center gap-1.5">
              <Search className="h-4 w-4" /> ค้นหาทั้งระบบ
            </button>
          </form>

          {deepRes && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                <h3 className="font-bold text-sm text-slate-800 flex items-center gap-1.5"><FileText className="h-4 w-4 text-blue-600" /> ใบงานที่พบ ({deepRes.jobs.length})</h3>
                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 text-xs">
                  {deepRes.jobs.length === 0 ? <div className="py-4 text-slate-400">ไม่พบใบงาน</div> : deepRes.jobs.map((j) => (
                    <div key={j.id} className="py-2">
                      <div className="flex justify-between font-bold"><span>{j.job_no}</span><span>฿{fmtMoney(j.total_revenue)}</span></div>
                      <div className="text-slate-600">{j.job_date} • {j.customer_name}</div>
                      <div className="text-slate-400">{j.plate_head || '-'} • ตู้ {j.container_no || '-'} • {j.status}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                <h3 className="font-bold text-sm text-slate-800 flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-emerald-600" /> ใบวางบิล / ใบเสร็จ ({deepRes.documents.length})</h3>
                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 text-xs">
                  {deepRes.documents.length === 0 ? <div className="py-4 text-slate-400">ไม่พบเอกสาร</div> : deepRes.documents.map((d) => (
                    <div key={d.id} className="py-2">
                      <div className="flex justify-between font-bold"><span>{d.doc_no}</span><span className="text-emerald-700">฿{fmtMoney(d.net_receivable)}</span></div>
                      <div className="text-slate-600">{d.issue_date} • {d.customer_name}</div>
                      <div className="text-slate-400">สถานะ: {d.status} • 50 ทวิ: {d.wht_cert_no || '-'}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                <h3 className="font-bold text-sm text-slate-800 flex items-center gap-1.5"><Clock className="h-4 w-4 text-amber-600" /> บิลค่าใช้จ่าย ({deepRes.expenses.length})</h3>
                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 text-xs">
                  {deepRes.expenses.length === 0 ? <div className="py-4 text-slate-400">ไม่พบค่าใช้จ่าย</div> : deepRes.expenses.map((ex) => (
                    <div key={ex.id} className="py-2">
                      <div className="flex justify-between font-bold"><span>{ex.category}</span><span className="text-rose-700">฿{fmtMoney(ex.amount)}</span></div>
                      <div className="text-slate-600">{ex.expense_date} • {ex.vendor_name || '-'}</div>
                      <div className="text-slate-400">รถ {ex.plate_head || '-'} • {ex.notes || '-'}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
