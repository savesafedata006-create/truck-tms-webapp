import React, { useState, useEffect, useCallback } from 'react';
import {
  FolderCheck, Ship, Plus, Copy, Check, Edit3, Trash2, X, AlertTriangle, CheckCircle2, Clock, ExternalLink
} from 'lucide-react';
import { api } from '../api.js';

const DOC_TEMPLATES = {
  'ส่งออกทางเรือ (Sea Export)': [
    { name: 'Booking Confirmation (ใบยืนยันจองเรือ)', required: true, received: false, received_date: '', expiry_date: '', note: 'เช็ก CY Cut-off & ลานรับตู้' },
    { name: 'Commercial Invoice (บัญชีราคาสินค้า)', required: true, received: false, received_date: '', expiry_date: '', note: 'ขอจากลูกค้า' },
    { name: 'Packing List (รายการบรรจุหีบห่อ)', required: true, received: false, received_date: '', expiry_date: '', note: 'เช็กน้ำหนักรวม & จำนวนกล่อง' },
    { name: 'SI (Shipping Instruction — ข้อมูลทำ B/L)', required: true, received: false, received_date: '', expiry_date: '', note: 'ยื่นสายเรือก่อน SI Cut-off' },
    { name: 'VGM (ใบแจ้งน้ำหนักตู้รวมสินค้า)', required: true, received: false, received_date: '', expiry_date: '', note: 'ยื่นก่อน VGM Cut-off' },
    { name: 'ใบขนสินค้าขาออก (Export Declaration)', required: true, received: false, received_date: '', expiry_date: '', note: 'ชิปปิ้งยื่นกรมศุลกากร' },
    { name: 'e-Gate / ใบจองคิวรถเข้าท่าเรือ', required: true, received: false, received_date: '', expiry_date: '', note: 'ลงทะเบียนทะเบียนรถ+คนขับ' },
    { name: 'ใบ EIR (รับตู้เปล่า + ส่งตู้หนักเข้าท่า)', required: true, received: false, received_date: '', expiry_date: '', note: 'คนขับเก็บตัวจริงส่งคืน' }
  ],
  'นำเข้าทางเรือ (Sea Import)': [
    { name: 'Bill of Lading (B/L — ใบตราส่งสินค้า)', required: true, received: false, received_date: '', expiry_date: '', note: 'ตัวจริง หรือ Surrender/Telex B/L' },
    { name: 'Delivery Order (D/O หรือ e-DO)', required: true, received: false, received_date: '', expiry_date: '', note: 'เช็กวันหมดอายุ Valid Until & ลานคืนตู้!' },
    { name: 'Commercial Invoice & Packing List', required: true, received: false, received_date: '', expiry_date: '', note: 'ใช้ประกอบพิธีการศุลกากร' },
    { name: 'ใบขนสินค้าขาเข้า (Import Declaration)', required: true, received: false, received_date: '', expiry_date: '', note: 'ชิปปิ้งเคลียร์ภาษีขาเข้าแล้ว' },
    { name: 'ใบเสร็จค่าภาระสายเรือ / มัดจำตู้ (ถ้ามี)', required: true, received: false, received_date: '', expiry_date: '', note: 'ออกในนามลูกค้าไว้เบิกคืน' },
    { name: 'e-Gate / ใบผ่านประตูรับตู้หนัก', required: true, received: false, received_date: '', expiry_date: '', note: 'คิวรถเข้าท่าเรือ/ICD' },
    { name: 'ใบส่งของเซ็นรับ (POD)', required: true, received: false, received_date: '', expiry_date: '', note: 'ลูกค้าเซ็น+ประทับตรา' },
    { name: 'ใบ EIR คืนตู้เปล่า (ต้องก่อนหมด Free Time)', required: true, received: false, received_date: '', expiry_date: '', note: 'ป้องกันค่า Detention' }
  ],
  'งานเครื่องบิน (Air Freight)': [
    { name: 'Air Waybill (MAWB / HAWB)', required: true, received: false, received_date: '', expiry_date: '', note: 'เช็กเลขไฟลต์ & Flight Cut-off' },
    { name: 'Commercial Invoice & Packing List', required: true, received: false, received_date: '', expiry_date: '', note: 'ขอจากลูกค้า' },
    { name: 'ใบขนสินค้าทางอากาศ (ศุลกากร)', required: true, received: false, received_date: '', expiry_date: '', note: 'ชิปปิ้งยื่นระบบ Paperless' },
    { name: 'ใบปล่อยของคลังสินค้า (TG / BFS Free Zone)', required: true, received: false, received_date: '', expiry_date: '', note: 'ยื่นหน้าคลังสุวรรณภูมิ' },
    { name: 'บัตรผ่านเข้าเขตปลอดอากร (Free Zone Pass)', required: true, received: false, received_date: '', expiry_date: '', note: 'คนขับ+รถต้องแลกบัตร' },
    { name: 'ใบ POD + ใบเสร็จค่าจอด/ค่าคลัง (ตัวจริง)', required: true, received: false, received_date: '', expiry_date: '', note: 'แนบวางบิลเบิกคืนลูกค้า' }
  ],
  'งานบก / ข้ามแดน (Land / Cross-Border)': [
    { name: 'ใบสั่งงาน / ใบสั่งซื้อลูกค้า (PO / DO)', required: true, received: false, received_date: '', expiry_date: '', note: 'ระบุจุดรับ–ส่งและเวลานัด' },
    { name: 'Invoice & Packing List', required: true, received: false, received_date: '', expiry_date: '', note: 'เช็กน้ำหนักรวมไม่เกินด่านชั่ง' },
    { name: 'ใบขนผ่านแดน / เอกสารด่าน (กรณีข้ามแดน)', required: false, received: false, received_date: '', expiry_date: '', note: 'แม่สอด / หนองคาย / สะเดา / อรัญฯ' },
    { name: 'ใบตรวจสภาพรถ & ชุด PPE เซฟตี้โรงงาน', required: true, received: false, received_date: '', expiry_date: '', note: 'ส่งให้ รปภ./จป. โรงงาน' },
    { name: 'ใบส่งของเซ็นรับ (POD)', required: true, received: false, received_date: '', expiry_date: '', note: 'ส่งคืนออฟฟิศเพื่อวางบิล' }
  ]
};

const SHIPPING_LINES = [
  { name: 'MAERSK', portal: 'https://www.maersk.com', terminal: 'LCB B1 / C1-C2 / D1', edo: 'รองรับ e-DO ออนไลน์ 100%', tip: 'จองเรือ + ยื่น SI/VGM ผ่าน Maersk.com เช็ก Cut-off แม่นยำมาก (ปรับค่า No-show หากยกเลิกตู้ช้า)' },
  { name: 'ONE (Ocean Network Express)', portal: 'https://www.one-line.com', terminal: 'LCB B4 (TIPS) / B5 / C3', edo: 'รองรับ e-DO ออนไลน์', tip: 'สายเรือญี่ปุ่น (รวม NYK/MOL/K-Line) ตู้สีชมพู ยื่น SI/VGM ผ่าน ONE eCommerce' },
  { name: 'EVERGREEN', portal: 'https://www.shipmentlink.com', terminal: 'LCB B2 (Evergreen) / ICD Mod C', edo: 'ใช้ ShipmentLink / e-DO', tip: 'ตู้สีเขียว ท่าหลักอยู่ B2 แหลมฉบัง ต้องเช็กคิวรถล่วงหน้าช่วงวันศุกร์–เสาร์' },
  { name: 'MSC', portal: 'https://www.mymsc.com', terminal: 'LCB C1-C2 / D1', edo: 'รองรับ e-DO ผ่าน myMSC', tip: 'สายเรือใหญ่ระดับโลก เช็กวันหมด Free Time และค่ามัดจำตู้ (Container Deposit) ให้ดี' },
  { name: 'CMA CGM', portal: 'https://www.cma-cgm.com', terminal: 'LCB B5 / C1-C2 / D1', edo: 'รองรับ e-DO ออนไลน์', tip: 'เช็กกำหนด VGM Cut-off และ SI Cut-off บนหน้า Booking Confirmation ทุกครั้ง' },
  { name: 'COSCO / OOCL', portal: 'https://elines.coscoshipping.com', terminal: 'LCB B3 / B4 / C1-C2', edo: 'รองรับ e-DO ออนไลน์', tip: 'เด่นเส้นทางจีน–เอเชีย ตรวจชื่อท่าเรือส่งตู้ให้ชัดเพราะเข้าได้หลายท่าในแหลมฉบัง' }
];

export default function DocChecklistTab() {
  const [subTab, setSubTab] = useState('tracker'); // 'tracker' | 'lines'
  const [checklists, setChecklists] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [copiedId, setCopiedId] = useState('');

  const [form, setForm] = useState({
    customer_name: '',
    freight_mode: 'ส่งออกทางเรือ (Sea Export)',
    shipping_line: 'ONE',
    booking_or_bl: '',
    vessel_or_flight: '',
    etd_eta: '',
    cutoff_or_freetime: '',
    docs: DOC_TEMPLATES['ส่งออกทางเรือ (Sea Export)'].map((d) => ({ ...d })),
    notes: ''
  });

  const loadData = useCallback(async () => {
    const rows = await api('/api/doc-checklists');
    setChecklists(rows);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openNew = () => {
    setEditingId(null);
    const mode = 'ส่งออกทางเรือ (Sea Export)';
    setForm({
      customer_name: '',
      freight_mode: mode,
      shipping_line: 'ONE',
      booking_or_bl: '',
      vessel_or_flight: '',
      etd_eta: '',
      cutoff_or_freetime: '',
      docs: DOC_TEMPLATES[mode].map((d) => ({ ...d })),
      notes: ''
    });
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditingId(item.id);
    setForm({ ...item, docs: (item.docs || []).map((d) => ({ ...d })) });
    setModalOpen(true);
  };

  const handleModeChange = (mode) => {
    setForm((f) => ({
      ...f,
      freight_mode: mode,
      docs: DOC_TEMPLATES[mode] ? DOC_TEMPLATES[mode].map((d) => ({ ...d })) : f.docs
    }));
  };

  const updateDocRow = (idx, patch) => {
    setForm((f) => {
      const next = [...f.docs];
      next[idx] = { ...next[idx], ...patch };
      if (patch.received === true && !next[idx].received_date) {
        next[idx].received_date = new Date().toISOString().slice(0, 10);
      }
      return { ...f, docs: next };
    });
  };

  const saveChecklist = async (e) => {
    e.preventDefault();
    if (editingId) {
      await api(`/api/doc-checklists/${editingId}`, { method: 'PUT', body: JSON.stringify(form) });
    } else {
      await api('/api/doc-checklists', { method: 'POST', body: JSON.stringify(form) });
    }
    setModalOpen(false);
    loadData();
  };

  const deleteItem = async (id) => {
    if (!confirm('ยืนยันลบเช็กลิสต์เอกสารนี้?')) return;
    await api(`/api/doc-checklists/${id}`, { method: 'DELETE' });
    loadData();
  };

  const copyMissingToLine = async (item) => {
    const missing = (item.docs || []).filter((d) => !d.received);
    const lines = [
      `📄 แจ้งขอเอกสารเพิ่มเติม (${item.ref_no})`,
      `🏭 ลูกค้า: ${item.customer_name}`,
      `📦 ประเภทงาน: ${item.freight_mode}`,
      item.booking_or_bl ? `🔖 Booking / B/L / AWB: ${item.booking_or_bl} (${item.shipping_line || '-'})` : '',
      item.cutoff_or_freetime ? `⏰ กำหนด Cut-off / Free Time: ${item.cutoff_or_freetime}` : '',
      '',
      missing.length > 0 ? `❌ เอกสารที่ยังขาดอยู่ (${missing.length} รายการ):` : '✅ เอกสารได้รับครบถ้วนทุกรายการแล้วครับ!',
      ...missing.map((m, i) => `${i + 1}. ${m.name}${m.expiry_date ? ` (ต้องใช้ก่อน ${m.expiry_date})` : ''}${m.note ? ` — ${m.note}` : ''}`),
      '',
      missing.length > 0 ? 'รบกวนส่งเอกสารที่ขาดมาให้ทางเราเพื่อดำเนินการจองคิว/ปล่อยรถให้ทันเวลาด้วยนะครับ ขอบคุณครับ 🙏' : ''
    ].filter((x) => x !== '');

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(''), 2000);
    } catch {
      alert(lines.join('\n'));
    }
  };

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-800">เช็กลิสต์เอกสารลูกค้า & คู่มือจองเรือ (Doc Tracker)</h2>
          <p className="text-sm text-slate-500">
            เช็กได้ทันทีว่างานนี้ต้องขอเอกสารอะไรบ้าง ขาดอะไร ได้วันไหน หมดอายุวันไหน พร้อมปุ่มทวงเอกสารส่ง LINE ลูกค้า
          </p>
        </div>
        <button
          onClick={openNew}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" /> สร้างเช็กลิสต์เอกสารใหม่
        </button>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          onClick={() => setSubTab('tracker')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
            subTab === 'tracker' ? 'bg-blue-600 text-white shadow-xs' : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          <FolderCheck className="h-4 w-4" /> ติดตามเอกสารลูกค้า ({checklists.length} งาน)
        </button>
        <button
          onClick={() => setSubTab('lines')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
            subTab === 'lines' ? 'bg-blue-600 text-white shadow-xs' : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Ship className="h-4 w-4" /> คู่มือจองเรือ & พอร์ทัลสายเรือหลัก
        </button>
      </div>

      {/* ================= SUB-TAB 1: DOCUMENT TRACKER ================= */}
      {subTab === 'tracker' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {checklists.map((c) => {
            const total = (c.docs || []).length;
            const done = (c.docs || []).filter((d) => d.received).length;
            const missing = total - done;
            const pct = total > 0 ? Math.round((done / total) * 100) : 0;
            const expiringDocs = (c.docs || []).filter((d) => d.expiry_date && d.expiry_date <= today);

            return (
              <div key={c.id} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white">{c.ref_no}</span>
                        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">{c.freight_mode}</span>
                      </div>
                      <h3 className="mt-1.5 text-base font-bold text-slate-900">{c.customer_name}</h3>
                      <div className="text-xs text-slate-500">
                        {c.shipping_line ? `สายเรือ/สายการบิน: ${c.shipping_line} • ` : ''}
                        {c.booking_or_bl ? `Ref: ${c.booking_or_bl}` : ''}
                        {c.cutoff_or_freetime ? ` • ⏰ ${c.cutoff_or_freetime}` : ''}
                      </div>
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
                      missing === 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'
                    }`}>
                      {missing === 0 ? 'ครบแล้ว 100%' : `ขาด ${missing} รายการ`}
                    </span>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-3">
                    <div className="mb-1 flex justify-between text-[11px] text-slate-500">
                      <span>ความคืบหน้าเอกสาร: {done}/{total} รายการ</span>
                      <span className="font-bold">{pct}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div className={`h-full transition-all ${missing === 0 ? 'bg-emerald-500' : 'bg-blue-600'}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>

                  {/* Mini Docs List */}
                  <div className="mt-3 max-h-48 space-y-1 overflow-y-auto rounded-lg bg-slate-50 p-2.5 text-xs">
                    {(c.docs || []).map((d, i) => (
                      <div key={i} className="flex items-center justify-between gap-2">
                        <span className={`flex items-center gap-1.5 ${d.received ? 'text-emerald-700 line-through' : 'font-medium text-slate-800'}`}>
                          {d.received ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" /> : <Clock className="h-3.5 w-3.5 shrink-0 text-amber-500" />}
                          {d.name}
                        </span>
                        <span className="shrink-0 text-[10px] text-slate-500">
                          {d.received && d.received_date ? `ได้ ${d.received_date}` : ''}
                          {d.expiry_date ? <span className={`ml-1 ${d.expiry_date <= today ? 'font-bold text-rose-600' : ''}`}>(หมด {d.expiry_date})</span> : ''}
                        </span>
                      </div>
                    ))}
                  </div>

                  {expiringDocs.length > 0 && (
                    <div className="mt-2 flex items-center gap-1.5 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700">
                      <AlertTriangle className="h-3.5 w-3.5" /> มีเอกสารครบกำหนด/หมดอายุแล้ว {expiringDocs.length} รายการ!
                    </div>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <button
                    onClick={() => copyMissingToLine(c)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#06C755] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#05b34c]"
                  >
                    {copiedId === c.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedId === c.id ? 'ก็อปปี้แล้ว! ส่ง LINE ลูกค้าได้เลย' : 'ก็อปปี้รายการที่ขาดส่ง LINE'}
                  </button>
                  <div className="flex gap-1">
                    <button onClick={() => openEdit(c)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700">
                      <Edit3 className="h-3.5 w-3.5" /> อัปเดตเอกสาร
                    </button>
                    <button onClick={() => deleteItem(c.id)} className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
          {checklists.length === 0 && (
            <div className="col-span-full rounded-xl border border-slate-200 bg-white py-12 text-center text-slate-400">
              ยังไม่มีเช็กลิสต์เอกสาร — กดปุ่ม "+ สร้างเช็กลิสต์เอกสารใหม่" เพื่อเริ่มติดตามเอกสารขอจากลูกค้าได้เลยครับ
            </div>
          )}
        </div>
      )}

      {/* ================= SUB-TAB 2: SHIPPING LINES BOOKING GUIDE ================= */}
      {subTab === 'lines' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {SHIPPING_LINES.map((sl) => (
            <div key={sl.name} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <div>
                <div className="flex items-center justify-between">
                  <span className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-bold text-white">{sl.name}</span>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">{sl.edo}</span>
                </div>
                <div className="mt-2.5 text-xs font-semibold text-blue-700">ท่าเรือหลัก: {sl.terminal}</div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{sl.tip}</p>
              </div>
              <div className="mt-3 border-t border-slate-100 pt-2.5">
                <a
                  href={sl.portal}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> เปิดเว็บจองเรือ / เช็กสถานะตู้ ({sl.name})
                </a>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal: Create / Edit Document Checklist */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
              <h3 className="text-lg font-bold text-slate-800">
                {editingId ? 'อัปเดตสถานะเอกสารลูกค้า (ได้วันไหน / หมดอายุวันไหน)' : 'สร้างเช็กลิสต์เอกสารลูกค้าใหม่'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>

            <form onSubmit={saveChecklist} className="space-y-4 p-6 text-sm">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">ชื่อลูกค้า *</label>
                  <input required value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2" placeholder="บจก. ..." />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-blue-700">หมวดงาน (โหลดเอกสารมาตรฐานอัตโนมัติ)</label>
                  <select value={form.freight_mode} onChange={(e) => handleModeChange(e.target.value)}
                    className="w-full rounded-lg border border-blue-300 bg-blue-50/40 px-3 py-2 font-semibold">
                    {Object.keys(DOC_TEMPLATES).map((m) => <option key={m}>{m}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-600">สายเรือ / สายการบิน</label>
                  <input value={form.shipping_line} onChange={(e) => setForm({ ...form, shipping_line: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2" placeholder="MAERSK / ONE / TG..." />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-600">เลข Booking / B/L / AWB</label>
                  <input value={form.booking_or_bl} onChange={(e) => setForm({ ...form, booking_or_bl: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-600">ชื่อเรือ / เที่ยวบิน (Vessel/Flight)</label>
                  <input value={form.vessel_or_flight} onChange={(e) => setForm({ ...form, vessel_or_flight: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-rose-700">กำหนด Cut-off / วันหมด Free Time</label>
                  <input value={form.cutoff_or_freetime} onChange={(e) => setForm({ ...form, cutoff_or_freetime: e.target.value })}
                    className="w-full rounded-lg border border-rose-300 bg-rose-50/40 px-3 py-2" placeholder="เช่น 25 พ.ย. 17:00 น." />
                </div>
              </div>

              {/* Checklist Rows */}
              <div className="rounded-xl border border-slate-200 p-4">
                <h4 className="mb-2.5 text-xs font-bold text-slate-800">รายการเอกสารที่ต้องขอและยื่น (ติ๊กเมื่อได้รับแล้ว + ระบุวันได้/วันหมดอายุ)</h4>
                <div className="divide-y divide-slate-100">
                  {form.docs.map((d, idx) => (
                    <div key={idx} className="grid grid-cols-1 items-center gap-2 py-2 sm:grid-cols-12">
                      <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-800 sm:col-span-5">
                        <input
                          type="checkbox"
                          checked={!!d.received}
                          onChange={(e) => updateDocRow(idx, { received: e.target.checked })}
                          className="h-4 w-4 rounded text-emerald-600"
                        />
                        <span className={d.received ? 'text-emerald-700 line-through' : ''}>{d.name}</span>
                      </label>
                      <div className="sm:col-span-2">
                        <span className="block text-[10px] text-slate-400">วันที่ได้รับ</span>
                        <input type="date" value={d.received_date || ''} onChange={(e) => updateDocRow(idx, { received_date: e.target.value })}
                          className="w-full rounded border border-slate-200 px-1.5 py-1 text-[11px]" />
                      </div>
                      <div className="sm:col-span-2">
                        <span className="block text-[10px] text-rose-500">หมดอายุ/Cut-off</span>
                        <input type="date" value={d.expiry_date || ''} onChange={(e) => updateDocRow(idx, { expiry_date: e.target.value })}
                          className="w-full rounded border border-rose-200 px-1.5 py-1 text-[11px]" />
                      </div>
                      <div className="sm:col-span-3">
                        <span className="block text-[10px] text-slate-400">หมายเหตุ</span>
                        <input value={d.note || ''} onChange={(e) => updateDocRow(idx, { note: e.target.value })}
                          className="w-full rounded border border-slate-200 px-2 py-1 text-[11px]" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-slate-700">ยกเลิก</button>
                <button type="submit" className="rounded-lg bg-blue-600 px-6 py-2 font-semibold text-white hover:bg-blue-700">บันทึกเช็กลิสต์เอกสาร</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
