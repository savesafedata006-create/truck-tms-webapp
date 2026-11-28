import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Briefcase, Plus, Phone, Copy, Check, CheckCircle2, Edit3, Trash2, X, Search, CalendarClock, MessageSquare
} from 'lucide-react';
import { api, fmtMoney } from '../api.js';

const STAGES = [
  'ลูกค้าใหม่ (Lead)',
  'ขอราคา (RFQ)',
  'ส่งใบเสนอราคาแล้ว',
  'กำลังต่อรอง',
  'ปิดดีลได้งาน (Won)',
  'ไม่ผ่าน (Lost)'
];

const EMPTY_LEAD = {
  company_name: '',
  customer_type: 'โรงงานในนิคมฯ',
  contact_name: '',
  contact_phone: '',
  contact_line: '',
  sales_owner: 'เซลล์หลัก',
  route_interest: '',
  container_type: "40' HQ",
  est_trips_per_month: 10,
  quoted_price: 0,
  commission_pct: 2,
  stage: 'ลูกค้าใหม่ (Lead)',
  next_followup_date: new Date().toISOString().slice(0, 10),
  special_requirements: '',
  last_note: ''
};

export default function SalesCrmTab({ onRefreshAll }) {
  const [leads, setLeads] = useState([]);
  const [company, setCompany] = useState({});
  const [stageFilter, setStageFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_LEAD);
  const [copiedId, setCopiedId] = useState('');

  const loadData = useCallback(async () => {
    const [leadsRes, compRes] = await Promise.all([
      api('/api/sales-leads'),
      api('/api/company')
    ]);
    setLeads(leadsRes);
    setCompany(compRes);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openNew = () => {
    setEditingId(null);
    setForm(EMPTY_LEAD);
    setModalOpen(true);
  };

  const openEdit = (l) => {
    setEditingId(l.id);
    setForm({ ...EMPTY_LEAD, ...l });
    setModalOpen(true);
  };

  const saveLead = async (e) => {
    e.preventDefault();
    if (editingId) {
      await api(`/api/sales-leads/${editingId}`, { method: 'PUT', body: JSON.stringify(form) });
    } else {
      await api('/api/sales-leads', { method: 'POST', body: JSON.stringify(form) });
    }
    setModalOpen(false);
    loadData();
  };

  const convertLead = async (lead) => {
    if (!confirm(`ยืนยันปิดดีลกับ "${lead.company_name}" และส่งต่อเส้นทาง "${lead.route_interest}" เข้าฐานข้อมูลฝ่ายจัดรถเลยหรือไม่?`)) return;
    await api(`/api/sales-leads/${lead.id}/convert`, { method: 'POST' });
    await loadData();
    onRefreshAll();
    alert('ปิดดีลสำเร็จ! เพิ่มลูกค้าและเส้นทางมาตรฐานเข้าฐานข้อมูลเรียบร้อย สามารถเปิดใบงานในหน้า "รับงาน & จัดรถ" ได้ทันทีครับ');
  };

  const deleteLead = async (id) => {
    if (!confirm('ยืนยันลบข้อมูลลูกค้าเป้าหมายนี้?')) return;
    await api(`/api/sales-leads/${id}`, { method: 'DELETE' });
    loadData();
  };

  const copyLineScript = async (key, lead, type) => {
    const compName = company.company_name || 'บริษัทขนส่งรถหัวลากของเรา';
    let text = '';
    if (type === 'intro') {
      text = `สวัสดีครับ ${lead.contact_name || 'คุณลูกค้า'} 🙏\nผมจาก ${compName} ให้บริการรถหัวลากตู้คอนเทนเนอร์ (20'/40' HQ) วิ่งท่าเรือแหลมฉบัง – ICD ลาดกระบัง และนิคมอุตสาหกรรมทั่วประเทศครับ\n✅ รถติด GPS กรมขนส่งทุกคัน ตรงเวลา ไม่ตก Cut-off\n✅ ออกเอกสารใบวางบิล/ใบเสร็จครบ (ยกเว้น VAT 7% หัก ณ ที่จ่าย 1%)\nหากมีเส้นทาง "${lead.route_interest || 'งานขนส่ง'}" หรือต้องการเทียบราคา ยินดีทำใบเสนอราคาให้ดูฟรีครับ 🚛`;
    } else {
      text = `สวัสดีครับ ${lead.contact_name || 'คุณลูกค้า'} 🙏\nขออนุญาตติดตามผลใบเสนอราคาเส้นทาง "${lead.route_interest}" (${lead.container_type}) ราคาเที่ยวละ ${fmtMoney(lead.quoted_price)} บาทครับ\nไม่ทราบว่าทาง ${lead.company_name} มีแผนเริ่มวิ่งงานช่วงวันไหน หรือต้องการให้ปรับเงื่อนไขเพิ่มเติมตรงไหน แจ้งผมได้เลยนะครับ ยินดีดูแลเต็มที่ครับ 🚛`;
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => setCopiedId(''), 2000);
    } catch {
      alert(text);
    }
  };

  const today = new Date().toISOString().slice(0, 10);

  const kpi = useMemo(() => {
    const active = leads.filter((l) => l.stage !== 'ไม่ผ่าน (Lost)');
    const pipelineVal = active.reduce((s, l) => s + Number(l.est_trips_per_month || 0) * Number(l.quoted_price || 0), 0);
    const won = leads.filter((l) => l.stage === 'ปิดดีลได้งาน (Won)');
    const wonVal = won.reduce((s, l) => s + Number(l.est_trips_per_month || 0) * Number(l.quoted_price || 0), 0);
    const wonComm = won.reduce((s, l) => s + Number(l.est_trips_per_month || 0) * Number(l.quoted_price || 0) * (Number(l.commission_pct || 0) / 100), 0);
    const dueToday = active.filter((l) => l.stage !== 'ปิดดีลได้งาน (Won)' && l.next_followup_date && l.next_followup_date <= today).length;
    return { count: active.length, pipelineVal, wonCount: won.length, wonVal, wonComm, dueToday };
  }, [leads, today]);

  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((l) => {
      if (stageFilter !== 'all' && l.stage !== stageFilter) return false;
      if (q) {
        const hay = `${l.company_name} ${l.contact_name} ${l.route_interest} ${l.sales_owner} ${l.customer_type}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [leads, stageFilter, search]);

  const stageBadge = (st) => {
    if (st.includes('Won')) return 'bg-emerald-100 text-emerald-800';
    if (st.includes('Lost')) return 'bg-slate-200 text-slate-600';
    if (st.includes('ต่อรอง')) return 'bg-amber-100 text-amber-800';
    if (st.includes('เสนอราคา')) return 'bg-blue-100 text-blue-800';
    return 'bg-indigo-100 text-indigo-800';
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-800">เซลล์หางาน & ประสานงานลูกค้า (Sales CRM)</h2>
          <p className="text-sm text-slate-500">
            ติดตามลูกค้าเป้าหมาย (โรงงาน/ชิปปิ้ง/Forwarder) นัดติดตามงาน ทัก LINE เสนอราคา และส่งต่อฝ่ายจัดรถทันทีเมื่อปิดดีล
          </p>
        </div>
        <button
          onClick={openNew}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" /> เพิ่มลูกค้าเป้าหมาย / งานใหม่
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-xs text-slate-500">ลูกค้าใน Pipeline ทั้งหมด</div>
          <div className="mt-1 text-2xl font-bold text-slate-800">{kpi.count} ราย</div>
          <div className="text-[11px] text-slate-400">ปิดดีลแล้ว {kpi.wonCount} ราย</div>
        </div>
        <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 shadow-xs">
          <div className="text-xs text-blue-800">มูลค่าโอกาสขายรวม (ต่อเดือน)</div>
          <div className="mt-1 text-2xl font-bold text-blue-700">฿{fmtMoney(kpi.pipelineVal)}</div>
          <div className="text-[11px] text-blue-600">คำนวณจากเที่ยว/เดือน × ราคาที่เสนอ</div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-xs">
          <div className="text-xs text-emerald-800">ยอดปิดดีลแล้ว / ค่าคอมฯ เซลล์</div>
          <div className="mt-1 text-2xl font-bold text-emerald-700">฿{fmtMoney(kpi.wonVal)}</div>
          <div className="text-[11px] text-emerald-700">ค่าคอมมิชชั่นประมาณการ: ฿{fmtMoney(kpi.wonComm)}/เดือน</div>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 shadow-xs">
          <div className="text-xs text-amber-800">ต้องโทร / ทัก LINE ติดตามวันนี้</div>
          <div className="mt-1 text-2xl font-bold text-amber-700">{kpi.dueToday} ราย</div>
          <div className="text-[11px] text-amber-700">ถึงวันนัดหรือเลยกำหนดติดตามแล้ว</div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหาชื่อบริษัท, ชิปปิ้ง, เส้นทาง, ชื่อผู้ติดต่อ หรือชื่อเซลล์..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-xs"
          />
        </div>
        <div className="flex flex-wrap gap-1.5 text-xs">
          <button
            onClick={() => setStageFilter('all')}
            className={`rounded-full px-3 py-1 font-medium ${stageFilter === 'all' ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-600'}`}
          >
            ทั้งหมด ({leads.length})
          </button>
          {STAGES.map((st) => (
            <button
              key={st}
              onClick={() => setStageFilter(st)}
              className={`rounded-full px-3 py-1 font-medium ${stageFilter === st ? 'bg-blue-600 text-white' : 'border border-slate-200 bg-white text-slate-600'}`}
            >
              {st.split(' ')[0]}
            </button>
          ))}
        </div>
      </div>

      {/* Leads Cards Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {filteredLeads.map((l) => {
          const monthlyVal = Number(l.est_trips_per_month || 0) * Number(l.quoted_price || 0);
          const isOverdue = l.stage !== 'ปิดดีลได้งาน (Won)' && l.stage !== 'ไม่ผ่าน (Lost)' && l.next_followup_date && l.next_followup_date <= today;

          return (
            <div key={l.id} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900">{l.company_name}</h3>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">{l.customer_type}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                      <span>👤 {l.contact_name || '-'}</span>
                      {l.contact_phone && <span>📞 {l.contact_phone}</span>}
                      {l.contact_line && <span className="text-emerald-700">LINE: {l.contact_line}</span>}
                    </div>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${stageBadge(l.stage)}`}>
                    {l.stage}
                  </span>
                </div>

                {/* Deal Details */}
                <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-3 text-xs">
                  <div className="col-span-3 sm:col-span-1">
                    <div className="text-slate-400">เส้นทาง & ตู้</div>
                    <div className="font-semibold text-slate-800">{l.route_interest || '-'}</div>
                    <div className="text-[11px] text-slate-500">{l.container_type} • เซลล์: {l.sales_owner}</div>
                  </div>
                  <div>
                    <div className="text-slate-400">ราคาที่เสนอ / เที่ยว</div>
                    <div className="font-bold text-blue-700">฿{fmtMoney(l.quoted_price)}</div>
                    <div className="text-[11px] text-slate-500">~{l.est_trips_per_month} เที่ยว/เดือน</div>
                  </div>
                  <div>
                    <div className="text-slate-400">มูลค่าต่อเดือน (คอมฯ {l.commission_pct}%)</div>
                    <div className="font-bold text-emerald-700">฿{fmtMoney(monthlyVal)}</div>
                    <div className="text-[11px] text-emerald-600">คอมฯ ฿{fmtMoney(monthlyVal * (Number(l.commission_pct || 0) / 100))}</div>
                  </div>
                </div>

                {/* Special Requirements & Last Note */}
                <div className="mt-2.5 space-y-1 text-xs">
                  {l.special_requirements && (
                    <div className="text-slate-600"><b>เงื่อนไขลูกค้า:</b> {l.special_requirements}</div>
                  )}
                  {l.last_note && (
                    <div className="rounded-lg bg-amber-50/70 px-2.5 py-1.5 text-amber-900">
                      <b>บันทึกล่าสุด:</b> {l.last_note}
                    </div>
                  )}
                  {l.next_followup_date && (
                    <div className={`inline-flex items-center gap-1 pt-0.5 text-[11px] font-semibold ${isOverdue ? 'text-rose-600' : 'text-slate-500'}`}>
                      <CalendarClock className="h-3.5 w-3.5" />
                      นัดติดตามครั้งถัดไป: {l.next_followup_date} {isOverdue ? '(ถึงกำหนดแล้ว!)' : ''}
                    </div>
                  )}
                </div>
              </div>

              {/* Action Bar */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    onClick={() => copyLineScript(`intro-${l.id}`, l, 'intro')}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#06C755] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#05b34c]"
                  >
                    {copiedId === `intro-${l.id}` ? <Check className="h-3.5 w-3.5" /> : <MessageSquare className="h-3.5 w-3.5" />}
                    {copiedId === `intro-${l.id}` ? 'ก็อปปี้แล้ว!' : 'ทักแนะนำตัว LINE'}
                  </button>
                  <button
                    onClick={() => copyLineScript(`follow-${l.id}`, l, 'follow')}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                  >
                    {copiedId === `follow-${l.id}` ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedId === `follow-${l.id}` ? 'ก็อปปี้แล้ว!' : 'ทักตามใบเสนอราคา'}
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  {!l.converted_route_id && l.stage !== 'ไม่ผ่าน (Lost)' && (
                    <button
                      onClick={() => convertLead(l)}
                      className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-700"
                      title="ปิดดีลและโอนข้อมูลเข้าฐานลูกค้า & เส้นทางมาตรฐานให้ฝ่ายจัดรถ"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> ปิดดีล → ส่งจัดรถ
                    </button>
                  )}
                  <button onClick={() => openEdit(l)} className="rounded p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-600">
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button onClick={() => deleteLead(l.id)} className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
        {filteredLeads.length === 0 && (
          <div className="col-span-full rounded-xl border border-slate-200 bg-white py-12 text-center text-slate-400">
            ไม่พบข้อมูลลูกค้าเป้าหมายในเงื่อนไขนี้
          </div>
        )}
      </div>

      {/* Add / Edit Lead Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="sticky top-0 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
              <h3 className="text-lg font-bold text-slate-800">
                {editingId ? 'แก้ไขข้อมูลลูกค้าเป้าหมาย & บันทึกการติดตาม' : 'เพิ่มลูกค้าเป้าหมายใหม่ (Sales Lead)'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>

            <form onSubmit={saveLead} className="space-y-4 p-6 text-sm">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-600">ชื่อบริษัทลูกค้า / ชิปปิ้ง *</label>
                  <input required value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2" placeholder="บจก. ..." />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-600">ประเภทลูกค้า</label>
                  <select value={form.customer_type} onChange={(e) => setForm({ ...form, customer_type: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2">
                    <option>โรงงานในนิคมฯ</option>
                    <option>ชิปปิ้ง (Customs Broker)</option>
                    <option>Freight Forwarder</option>
                    <option>บริษัทนำเข้า–ส่งออก</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-600">ชื่อผู้ติดต่อ (จัดซื้อ/CS)</label>
                  <input value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-600">เบอร์โทรผู้ติดต่อ</label>
                  <input value={form.contact_phone} onChange={(e) => setForm({ ...form, contact_phone: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-600">LINE ID ผู้ติดต่อ</label>
                  <input value={form.contact_line} onChange={(e) => setForm({ ...form, contact_line: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-3">
                <div className="col-span-2 sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-700">เส้นทางที่ลูกค้าต้องการวิ่ง</label>
                  <input value={form.route_interest} onChange={(e) => setForm({ ...form, route_interest: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" placeholder="เช่น แหลมฉบัง – นิคมฯ บางพลี" />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-600">ขนาดตู้ / ประเภทรถ</label>
                  <select value={form.container_type} onChange={(e) => setForm({ ...form, container_type: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
                    <option>40' HQ</option><option>40' GP</option><option>20' GP</option><option>40' RF (ห้องเย็น)</option><option>หางพื้นเรียบ</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-600">จำนวนเที่ยว/เดือน (ประมาณ)</label>
                  <input type="number" value={form.est_trips_per_month} onChange={(e) => setForm({ ...form, est_trips_per_month: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-blue-700">ราคาที่เสนอ (บาท/เที่ยว)</label>
                  <input type="number" value={form.quoted_price} onChange={(e) => setForm({ ...form, quoted_price: e.target.value })}
                    className="w-full rounded-lg border border-blue-300 bg-white px-3 py-2 font-bold" />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-600">ค่าคอมมิชชั่นเซลล์ (%)</label>
                  <input type="number" step="0.5" value={form.commission_pct} onChange={(e) => setForm({ ...form, commission_pct: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">สถานะงานขาย (Stage)</label>
                  <select value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-semibold">
                    {STAGES.map((st) => <option key={st}>{st}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-amber-700">วันนัดติดตามครั้งถัดไป</label>
                  <input type="date" value={form.next_followup_date} onChange={(e) => setForm({ ...form, next_followup_date: e.target.value })}
                    className="w-full rounded-lg border border-amber-300 px-3 py-2" />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-600">ชื่อเซลล์ผู้ดูแล</label>
                  <input value={form.sales_owner} onChange={(e) => setForm({ ...form, sales_owner: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-xs text-slate-600">เงื่อนไขพิเศษของโรงงาน/ลูกค้า (เครดิตเทอม, กฎเซฟตี้, เวลาโหลด)</label>
                  <input value={form.special_requirements} onChange={(e) => setForm({ ...form, special_requirements: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-xs text-slate-600">บันทึกการคุย / ความคืบหน้าล่าสุด</label>
                  <textarea rows={2} value={form.last_note} onChange={(e) => setForm({ ...form, last_note: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-slate-700">ยกเลิก</button>
                <button type="submit" className="rounded-lg bg-blue-600 px-6 py-2 font-semibold text-white hover:bg-blue-700">บันทึกข้อมูลงานขาย</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
