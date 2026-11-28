import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  FileText, Plus, Printer, CheckCircle2, Ban, Download, Building2, ShieldCheck, X, Receipt, HardDriveDownload, Search, Lock, Unlock
} from 'lucide-react';
import { api, fmtMoney, thaiBahtText, printOfficialA4 } from '../api.js';

export default function BillingTaxTab({ month, onRefreshAll }) {
  const [subTab, setSubTab] = useState('archive'); // 'archive' | 'create' | 'settings'
  const [documents, setDocuments] = useState([]);
  const [unbilledJobs, setUnbilledJobs] = useState([]);
  const [company, setCompany] = useState({});
  const [customers, setCustomers] = useState([]);
  const [lockedPeriods, setLockedPeriods] = useState([]);
  const [docFilter, setDocFilter] = useState('all');
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'รอชำระ' | 'รับเงินแล้ว' | 'missing_cert' | 'ยกเลิก'
  const [periodFilter, setPeriodFilter] = useState('all'); // 'all' | 'year' | 'month'

  // Create document state
  const [selectedCustomer, setSelectedCustomer] = useState('');
  const [onlyPodJobs, setOnlyPodJobs] = useState(true);
  const [selectedJobIds, setSelectedJobIds] = useState([]);
  const [docForm, setDocForm] = useState({
    doc_type: 'BN',
    issue_date: new Date().toISOString().slice(0, 10),
    due_date: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    vat_rate: 0,
    wht_rate: 1,
    reimbursable_amount: 0,
    reimbursable_note: '',
    payment_method: 'โอนเข้าบัญชีธนาคาร',
    notes: 'ค่าขนส่งสินค้าในประเทศ (ได้รับยกเว้นภาษีมูลค่าเพิ่มตาม ม.81(1)(ณ))'
  });

  // Modals
  const [previewDoc, setPreviewDoc] = useState(null);
  const [payModalDoc, setPayModalDoc] = useState(null);
  const [payForm, setPayForm] = useState({
    paid_date: new Date().toISOString().slice(0, 10),
    payment_method: 'โอนเข้าบัญชีธนาคาร',
    wht_cert_received: true,
    wht_cert_no: ''
  });
  const [certModalDoc, setCertModalDoc] = useState(null);
  const [certForm, setCertForm] = useState({ wht_cert_received: true, wht_cert_no: '' });

  // Customer form
  const [custForm, setCustForm] = useState({
    name: '', tax_id: '', branch: 'สำนักงานใหญ่', address: '', phone: '', credit_days: 30
  });
  const [savingMsg, setSavingMsg] = useState('');

  const loadBillingData = useCallback(async () => {
    const [docsRes, unbilledRes, compRes, custRes, lockRes] = await Promise.all([
      api('/api/documents?month=all'),
      api('/api/jobs/unbilled'),
      api('/api/company'),
      api('/api/customers'),
      api('/api/period-locks')
    ]);
    setDocuments(docsRes);
    setUnbilledJobs(unbilledRes);
    setCompany(compRes);
    setCustomers(custRes);
    setLockedPeriods(lockRes);
  }, []);

  const isCurrentMonthLocked = lockedPeriods.some((l) => l.month === month);
  const togglePeriodLock = async () => {
    const msg = isCurrentMonthLocked
      ? `ยืนยัน "ปลดล็อกงวดเดือน ${month}" เพื่อให้แก้ไขใบงาน/บิลได้อีกครั้ง?`
      : `ยืนยัน "ปิดงบและล็อกงวดเดือน ${month}"? (ป้องกันการแอบแก้ไขใบงานย้อนหลัง)`;
    if (!confirm(msg)) return;
    await api('/api/period-locks/toggle', { method: 'POST', body: JSON.stringify({ month }) });
    await loadBillingData();
  };

  useEffect(() => {
    loadBillingData();
  }, [loadBillingData]);

  // Unique customers from unbilled jobs
  const unbilledCustomers = useMemo(() => {
    const set = new Set(unbilledJobs.map((j) => j.customer_name).filter(Boolean));
    return Array.from(set);
  }, [unbilledJobs]);

  const filteredUnbilled = useMemo(() => {
    return unbilledJobs.filter((j) => {
      if (selectedCustomer && j.customer_name !== selectedCustomer) return false;
      if (onlyPodJobs && !j.pod_received) return false;
      return true;
    });
  }, [unbilledJobs, selectedCustomer, onlyPodJobs]);

  const handleSelectCustomer = (name) => {
    setSelectedCustomer(name);
    setSelectedJobIds([]);
    const cust = customers.find((c) => c.name === name);
    const creditDays = Number(cust?.credit_days || 30);
    const due = new Date(Date.now() + creditDays * 86400000).toISOString().slice(0, 10);
    setDocForm((f) => ({ ...f, due_date: due }));
  };

  const toggleJobSelection = (id) => {
    setSelectedJobIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const selectAllVisible = () => {
    setSelectedJobIds(filteredUnbilled.map((j) => j.id));
  };

  // Live totals for document creation
  const createTotals = useMemo(() => {
    const chosen = filteredUnbilled.filter((j) => selectedJobIds.includes(j.id));
    const subtotal = chosen.reduce((s, j) => s + Number(j.total_revenue || 0), 0);
    const vatAmount = Math.round(subtotal * (Number(docForm.vat_rate) / 100) * 100) / 100;
    const grandTotal = subtotal + vatAmount;
    const whtAmount = subtotal >= 1000 ? Math.round(subtotal * (Number(docForm.wht_rate) / 100) * 100) / 100 : 0;
    const reimbursable = Math.round(Number(docForm.reimbursable_amount || 0) * 100) / 100;
    const netReceivable = Math.round((grandTotal - whtAmount + reimbursable) * 100) / 100;
    return { chosen, subtotal, vatAmount, grandTotal, whtAmount, reimbursable, netReceivable };
  }, [filteredUnbilled, selectedJobIds, docForm]);

  const handleCreateDocument = async (e) => {
    e.preventDefault();
    if (!selectedCustomer) return alert('กรุณาเลือกลูกค้าก่อน');
    if (createTotals.chosen.length === 0) return alert('กรุณาติ๊กเลือกอย่างน้อย 1 เที่ยววิ่ง');

    const items = createTotals.chosen.map((j) => ({
      job_id: j.id,
      job_no: j.job_no,
      job_date: j.job_date,
      description: `ค่าขนส่งสินค้า เส้นทาง ${j.route_name || '-'} (รถ ${j.plate_head || '-'}${j.container_no ? ' / ตู้ ' + j.container_no : ''})`,
      amount: Number(j.total_revenue || 0)
    }));

    const res = await api('/api/documents', {
      method: 'POST',
      body: JSON.stringify({
        ...docForm,
        customer_name: selectedCustomer,
        job_ids: selectedJobIds,
        items
      })
    });

    setSelectedJobIds([]);
    await loadBillingData();
    onRefreshAll();
    setSubTab('archive');

    // Automatically open print preview of the newly created document
    const updatedDocs = await api('/api/documents?month=all');
    const created = updatedDocs.find((d) => d.id === res.id);
    if (created) setPreviewDoc(created);
  };

  const handleIssueReceipt = async (e) => {
    e.preventDefault();
    const res = await api(`/api/documents/${payModalDoc.id}/issue-receipt`, {
      method: 'POST',
      body: JSON.stringify(payForm)
    });
    setPayModalDoc(null);
    await loadBillingData();
    const updatedDocs = await api('/api/documents?month=all');
    const rc = updatedDocs.find((d) => d.id === res.id);
    if (rc) setPreviewDoc(rc);
  };

  const handleSaveCert = async (e) => {
    e.preventDefault();
    await api(`/api/documents/${certModalDoc.id}/tax-cert`, {
      method: 'PATCH',
      body: JSON.stringify(certForm)
    });
    setCertModalDoc(null);
    loadBillingData();
  };

  const handleVoidDoc = async (doc) => {
    if (!confirm(`ยืนยัน "ยกเลิก (Void)" เอกสารเลขที่ ${doc.doc_no} ?\n(ตามหลักสรรพากร เลขที่เอกสารจะยังคงเก็บไว้ในประวัติ และเที่ยววิ่งจะถูกปลดล็อกให้วางบิลใหม่ได้)`)) return;
    await api(`/api/documents/${doc.id}/void`, { method: 'PATCH' });
    loadBillingData();
    onRefreshAll();
  };

  const saveCompany = async (e) => {
    e.preventDefault();
    await api('/api/company', { method: 'PUT', body: JSON.stringify(company) });
    setSavingMsg('บันทึกข้อมูลนิติบุคคลของบริษัทเรียบร้อยแล้ว!');
    setTimeout(() => setSavingMsg(''), 3000);
  };

  const addCustomer = async (e) => {
    e.preventDefault();
    await api('/api/customers', { method: 'POST', body: JSON.stringify(custForm) });
    setCustForm({ name: '', tax_id: '', branch: 'สำนักงานใหญ่', address: '', phone: '', credit_days: 30 });
    loadBillingData();
  };

  const delCustomer = async (id) => {
    if (!confirm('ยืนยันการลบข้อมูลลูกค้านี้?')) return;
    await api(`/api/customers/${id}`, { method: 'DELETE' });
    loadBillingData();
  };

  // Summary KPIs
  const kpi = useMemo(() => {
    const activeDocs = documents.filter((d) => d.status !== 'ยกเลิก');
    const arPending = activeDocs
      .filter((d) => d.doc_type === 'BN' && d.status === 'รอชำระ')
      .reduce((s, d) => s + Number(d.net_receivable || 0), 0);
    const totalReceived = activeDocs
      .filter((d) => d.doc_type === 'RC')
      .reduce((s, d) => s + Number(d.net_receivable || 0), 0);
    const totalWhtCredit = activeDocs
      .filter((d) => d.doc_type === 'RC')
      .reduce((s, d) => s + Number(d.wht_amount || 0), 0);
    const missingCertCount = activeDocs
      .filter((d) => d.doc_type === 'RC' && Number(d.wht_amount) > 0 && !d.wht_cert_received).length;
    return { arPending, totalReceived, totalWhtCredit, missingCertCount };
  }, [documents]);

  const currentYear = (month || new Date().toISOString().slice(0, 7)).slice(0, 4);

  const visibleDocs = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return documents.filter((d) => {
      if (docFilter !== 'all' && d.doc_type !== docFilter) return false;
      if (periodFilter === 'month' && month && !String(d.issue_date || '').startsWith(month)) return false;
      if (periodFilter === 'year' && !String(d.issue_date || '').startsWith(currentYear)) return false;
      if (statusFilter === 'missing_cert') {
        if (d.status === 'ยกเลิก' || Number(d.wht_amount || 0) <= 0 || d.wht_cert_received) return false;
      } else if (statusFilter !== 'all' && d.status !== statusFilter) {
        return false;
      }
      if (q) {
        const hay = [
          d.doc_no, d.ref_doc_no, d.customer_name, d.customer_tax_id, d.wht_cert_no, d.notes,
          ...(d.items || []).map((i) => `${i.job_no} ${i.description}`)
        ].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [documents, docFilter, periodFilter, month, currentYear, statusFilter, searchText]);

  const filteredSummary = useMemo(() => {
    const nonVoid = visibleDocs.filter((d) => d.status !== 'ยกเลิก');
    return {
      count: visibleDocs.length,
      subtotal: nonVoid.reduce((s, d) => s + Number(d.subtotal || 0), 0),
      wht: nonVoid.reduce((s, d) => s + Number(d.wht_amount || 0), 0),
      net: nonVoid.reduce((s, d) => s + Number(d.net_receivable || 0), 0)
    };
  }, [visibleDocs]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-800">วางบิล • ใบเสร็จรับเงิน • ภาษี (สรรพากร)</h2>
          <p className="text-sm text-slate-500">
            ออกเอกสารรันเลขที่อัตโนมัติ หัก ณ ที่จ่าย 1% (ยกเว้น VAT ค่าขนส่ง) เก็บประวัติถาวรพร้อมส่งบัญชี/สรรพากร
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`/api/export/tax-report?year=${currentYear}`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700"
          >
            <Download className="h-4 w-4" />
            Export รายงานภาษีปี {currentYear} (Excel)
          </a>
          <a
            href="/api/backup/db"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            title="ดาวน์โหลดไฟล์ฐานข้อมูล SQLite สำรองเก็บไว้กันข้อมูลหาย"
          >
            <HardDriveDownload className="h-4 w-4 text-blue-600" />
            Backup ฐานข้อมูล (.db)
          </a>
          <button
            type="button"
            onClick={togglePeriodLock}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold shadow-xs transition ${
              isCurrentMonthLocked
                ? 'bg-rose-600 text-white hover:bg-rose-700'
                : 'border border-amber-400 bg-amber-50 text-amber-900 hover:bg-amber-100'
            }`}
            title="ปิดงบและล็อกงวดเดือนนี้ เพื่อป้องกันการแก้ไขใบงานย้อนหลัง"
          >
            {isCurrentMonthLocked ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
            {isCurrentMonthLocked ? `ล็อกงวด ${month} แล้ว (คลิกปลดล็อก)` : `ปิดงบ/ล็อกงวด ${month}`}
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
          <div className="text-xs text-amber-800">ยอดลูกหนี้รอรับชำระ (ใบวางบิล BN)</div>
          <div className="mt-1 text-2xl font-bold text-amber-700">฿{fmtMoney(kpi.arPending)}</div>
          <div className="mt-0.5 text-[11px] text-amber-600">รอวางบิลใหม่ {unbilledJobs.length} เที่ยว</div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
          <div className="text-xs text-emerald-800">ยอดรับเงินสุทธิแล้ว (ใบเสร็จ RC)</div>
          <div className="mt-1 text-2xl font-bold text-emerald-700">฿{fmtMoney(kpi.totalReceived)}</div>
          <div className="mt-0.5 text-[11px] text-emerald-600">หลังหัก ณ ที่จ่ายแล้ว</div>
        </div>
        <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4">
          <div className="text-xs text-blue-800">เครดิตภาษีถูกหัก ณ ที่จ่าย (1%)</div>
          <div className="mt-1 text-2xl font-bold text-blue-700">฿{fmtMoney(kpi.totalWhtCredit)}</div>
          <div className="mt-0.5 text-[11px] text-blue-600">
            {kpi.missingCertCount > 0 ? `ต้องตามใบ 50 ทวิอีก ${kpi.missingCertCount} ฉบับ` : 'ได้รับใบ 50 ทวิครบแล้ว'}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">เอกสารในคลังทั้งหมด</div>
          <div className="mt-1 text-2xl font-bold text-slate-800">{documents.length} ฉบับ</div>
          <div className="mt-0.5 text-[11px] text-slate-400">เก็บถาวรใน SQLite พร้อมพิมพ์ซ้ำ</div>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          onClick={() => setSubTab('archive')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
            subTab === 'archive' ? 'bg-blue-600 text-white shadow-xs' : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          <FileText className="h-4 w-4" /> คลังเอกสาร & 50 ทวิ ({documents.length})
        </button>
        <button
          onClick={() => setSubTab('create')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
            subTab === 'create' ? 'bg-blue-600 text-white shadow-xs' : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Plus className="h-4 w-4" /> ออกใบวางบิล / ใบเสร็จใหม่ ({unbilledJobs.length} เที่ยวรอวางบิล)
        </button>
        <button
          onClick={() => setSubTab('settings')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
            subTab === 'settings' ? 'bg-blue-600 text-white shadow-xs' : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Building2 className="h-4 w-4" /> ข้อมูลภาษีบริษัท & ลูกค้า
        </button>
      </div>

      {/* ==================== SUB-TAB 1: DOCUMENT ARCHIVE ==================== */}
      {subTab === 'archive' && (
        <div className="space-y-4">
          {/* Historical Search & Filter Bar */}
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs md:grid-cols-12">
            <div className="relative md:col-span-5">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="ค้นหาเลขที่บิล (BN/RC), ชื่อลูกค้า, เลขใบงาน (JOB), เลข 50 ทวิ..."
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-xs focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div className="md:col-span-2">
              <select
                value={docFilter}
                onChange={(e) => setDocFilter(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
              >
                <option value="all">ทุกประเภทเอกสาร</option>
                <option value="BN">เฉพาะใบวางบิล (BN)</option>
                <option value="RC">เฉพาะใบเสร็จรับเงิน (RC)</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <select
                value={periodFilter}
                onChange={(e) => setPeriodFilter(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
              >
                <option value="all">ย้อนหลังทั้งหมดทุกปี</option>
                <option value="year">เฉพาะปี {currentYear}</option>
                <option value="month">เฉพาะงวด {month}</option>
              </select>
            </div>
            <div className="md:col-span-3">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
              >
                <option value="all">ทุกสถานะ</option>
                <option value="รอชำระ">รอชำระเงิน (ลูกหนี้ค้าง)</option>
                <option value="รับเงินแล้ว">รับเงินแล้ว</option>
                <option value="missing_cert">ยังไม่ได้รับใบ 50 ทวิ</option>
                <option value="ยกเลิก">ยกเลิก (Void)</option>
              </select>
            </div>
          </div>

          {/* Filtered Summary Strip */}
          {visibleDocs.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-100 px-4 py-2 text-xs text-slate-600">
              <span>พบเอกสาร <b>{filteredSummary.count} ฉบับ</b> (ไม่รวมยอดที่ยกเลิก)</span>
              <div className="flex flex-wrap gap-4">
                <span>รวมก่อนภาษี: <b className="text-slate-800">฿{fmtMoney(filteredSummary.subtotal)}</b></span>
                <span>ถูกหัก ณ ที่จ่าย: <b className="text-rose-700">฿{fmtMoney(filteredSummary.wht)}</b></span>
                <span>ยอดรับสุทธิรวม: <b className="text-emerald-700">฿{fmtMoney(filteredSummary.net)}</b></span>
              </div>
            </div>
          )}

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">เลขที่เอกสาร / วันที่</th>
                    <th className="px-4 py-3">ลูกค้า</th>
                    <th className="px-3 py-3 text-right">ยอดก่อนภาษี</th>
                    <th className="px-3 py-3 text-right">หัก ณ ที่จ่าย</th>
                    <th className="px-3 py-3 text-right">ยอดรับสุทธิ</th>
                    <th className="px-3 py-3 text-center">สถานะ / 50 ทวิ</th>
                    <th className="px-4 py-3 text-center">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleDocs.map((d) => (
                    <tr key={d.id} className={d.status === 'ยกเลิก' ? 'bg-slate-50/70 opacity-60' : 'hover:bg-slate-50'}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            d.doc_type === 'RC' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'
                          }`}>
                            {d.doc_type === 'RC' ? 'ใบเสร็จ' : 'วางบิล'}
                          </span>
                          <span className="font-bold text-slate-800">{d.doc_no}</span>
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          ออก: {d.issue_date} {d.doc_type === 'BN' && d.due_date ? `| ครบกำหนด: ${d.due_date}` : ''}
                        </div>
                        {d.ref_doc_no && <div className="text-[11px] text-slate-400">อ้างอิง: {d.ref_doc_no}</div>}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-800">{d.customer_name}</div>
                        <div className="text-xs text-slate-400">
                          Tax ID: {d.customer_tax_id || '-'} • {d.items.length} เที่ยววิ่ง
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right">
                        <div>฿{fmtMoney(d.subtotal)}</div>
                        <div className="text-[11px] text-slate-400">
                          {d.vat_rate > 0 ? `VAT ${d.vat_rate}% (+฿${fmtMoney(d.vat_amount)})` : 'ยกเว้น VAT'}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right text-rose-600">
                        {d.wht_amount > 0 ? `-฿${fmtMoney(d.wht_amount)}` : '-'}
                        <div className="text-[11px] text-slate-400">({d.wht_rate}%)</div>
                      </td>
                      <td className="px-3 py-3 text-right font-bold text-emerald-700">
                        <div>฿{fmtMoney(d.net_receivable)}</div>
                        {Number(d.reimbursable_amount || 0) > 0 && (
                          <div className="text-[10px] font-medium text-sky-600">+สำรองจ่าย ฿{fmtMoney(d.reimbursable_amount)}</div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          d.status === 'รับเงินแล้ว' ? 'bg-emerald-100 text-emerald-700' :
                          d.status === 'ยกเลิก' ? 'bg-rose-100 text-rose-700 line-through' :
                          'bg-amber-100 text-amber-700'
                        }`}>
                          {d.status}
                        </span>
                        {d.status !== 'ยกเลิก' && d.wht_amount > 0 && (
                          <div className="mt-1">
                            <button
                              onClick={() => {
                                setCertModalDoc(d);
                                setCertForm({ wht_cert_received: !!d.wht_cert_received, wht_cert_no: d.wht_cert_no || '' });
                              }}
                              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium ${
                                d.wht_cert_received
                                  ? 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                                  : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                              }`}
                            >
                              <ShieldCheck className="h-3 w-3" />
                              {d.wht_cert_received ? `50 ทวิ: ${d.wht_cert_no || 'ครบ'}` : 'ยังไม่รับ 50 ทวิ'}
                            </button>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex flex-wrap items-center justify-center gap-1.5">
                          <button
                            onClick={() => setPreviewDoc(d)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <Printer className="h-3.5 w-3.5" /> ดู/พิมพ์ A4
                          </button>
                          {d.doc_type === 'BN' && d.status === 'รอชำระ' && (
                            <button
                              onClick={() => {
                                setPayModalDoc(d);
                                setPayForm({
                                  paid_date: new Date().toISOString().slice(0, 10),
                                  payment_method: 'โอนเข้าบัญชีธนาคาร',
                                  wht_cert_received: true,
                                  wht_cert_no: ''
                                });
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                            >
                              <Receipt className="h-3.5 w-3.5" /> รับเงิน/ออกใบเสร็จ
                            </button>
                          )}
                          {d.status !== 'ยกเลิก' && (
                            <button
                              onClick={() => handleVoidDoc(d)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              title="ยกเลิกเอกสาร (Void)"
                            >
                              <Ban className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {visibleDocs.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-400">
                        ยังไม่มีเอกสารในคลัง — กดแถบ "ออกใบวางบิล / ใบเสร็จใหม่" เพื่อสร้างใบวางบิลใบแรกได้เลยครับ
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== SUB-TAB 2: CREATE DOCUMENT ==================== */}
      {subTab === 'create' && (
        <form onSubmit={handleCreateDocument} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Select Customer & Unbilled Jobs */}
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-bold text-slate-800">1. เลือกลูกค้าและติ๊กเที่ยววิ่งที่ต้องการวางบิล</h3>
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600">
                <input type="checkbox" checked={onlyPodJobs} onChange={(e) => setOnlyPodJobs(e.target.checked)} className="h-4 w-4 rounded text-blue-600" />
                แสดงเฉพาะเที่ยวที่ส่งเอกสาร POD ครบแล้ว
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <select
                required
                value={selectedCustomer}
                onChange={(e) => handleSelectCustomer(e.target.value)}
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium"
              >
                <option value="">-- เลือกลูกค้าที่มีเที่ยววิ่งรอวางบิล --</option>
                {unbilledCustomers.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              {selectedCustomer && filteredUnbilled.length > 0 && (
                <button type="button" onClick={selectAllVisible} className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100">
                  เลือกทั้งหมด ({filteredUnbilled.length} เที่ยว)
                </button>
              )}
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                  <tr>
                    <th className="w-10 px-3 py-2.5 text-center">เลือก</th>
                    <th className="px-3 py-2.5">วันที่ / ใบงาน</th>
                    <th className="px-3 py-2.5">เส้นทาง / รถ / ตู้</th>
                    <th className="px-3 py-2.5 text-center">POD</th>
                    <th className="px-3 py-2.5 text-right">ยอดค่าขนส่ง</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUnbilled.map((j) => {
                    const checked = selectedJobIds.includes(j.id);
                    return (
                      <tr
                        key={j.id}
                        onClick={() => toggleJobSelection(j.id)}
                        className={`cursor-pointer transition ${checked ? 'bg-blue-50/70' : 'hover:bg-slate-50'}`}
                      >
                        <td className="px-3 py-2.5 text-center">
                          <input type="checkbox" checked={checked} onChange={() => {}} className="h-4 w-4 rounded text-blue-600" />
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-slate-800">{j.job_no}</div>
                          <div className="text-xs text-slate-500">{j.job_date}</div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium">{j.route_name}</div>
                          <div className="text-xs text-slate-500">รถ {j.plate_head || '-'} • ตู้ {j.container_no || '-'}</div>
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${j.pod_received ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                            {j.pod_received ? 'ครบ' : 'ค้าง'}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right font-bold text-slate-800">฿{fmtMoney(j.total_revenue)}</td>
                      </tr>
                    );
                  })}
                  {filteredUnbilled.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">
                        {selectedCustomer ? 'ไม่พบเที่ยววิ่งที่รอวางบิลตามเงื่อนไขนี้' : 'กรุณาเลือกลูกค้าด้านบนเพื่อดูเที่ยววิ่งที่รอวางบิล'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right: Tax Settings & Issue Button */}
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-4">
            <h3 className="font-bold text-slate-800">2. ตั้งค่าเอกสารและภาษี</h3>
            <div className="space-y-3 text-sm">
              <div>
                <label className="mb-1 block text-xs text-slate-600">ประเภทเอกสาร</label>
                <select value={docForm.doc_type} onChange={(e) => setDocForm({ ...docForm, doc_type: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-medium">
                  <option value="BN">ใบวางบิล / ใบแจ้งหนี้ (BN — รอรับชำระ)</option>
                  <option value="RC">ใบเสร็จรับเงิน (RC — รับเงินสด/โอนทันที)</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs text-slate-600">วันที่ออกเอกสาร</label>
                  <input type="date" required value={docForm.issue_date} onChange={(e) => setDocForm({ ...docForm, issue_date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs" />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-600">วันครบกำหนดชำระ</label>
                  <input type="date" value={docForm.due_date} onChange={(e) => setDocForm({ ...docForm, due_date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs text-slate-600">ภาษีมูลค่าเพิ่ม (VAT)</label>
                  <select value={docForm.vat_rate} onChange={(e) => setDocForm({ ...docForm, vat_rate: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-2 py-2 text-xs">
                    <option value={0}>0% (ยกเว้น VAT ขนส่ง)</option>
                    <option value={7}>7% (บริการเสริม/ห้องเย็น)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-600">หัก ณ ที่จ่าย (WHT)</label>
                  <select value={docForm.wht_rate} onChange={(e) => setDocForm({ ...docForm, wht_rate: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-2 py-2 text-xs">
                    <option value={1}>1% (ค่าขนส่งมาตรฐาน)</option>
                    <option value={3}>3% (ค่าบริการทั่วไป)</option>
                    <option value={0}>0% (ไม่หัก)</option>
                  </select>
                </div>
              </div>
              <div className="rounded-lg border border-sky-200 bg-sky-50/60 p-3 space-y-2">
                <div className="text-xs font-bold text-sky-900">เงินสำรองจ่ายตามจริง (ไม่คิด VAT / ไม่หัก ณ ที่จ่าย 1%)</div>
                <div className="grid grid-cols-1 gap-2">
                  <input
                    type="number"
                    min="0"
                    placeholder="ยอดเงินสำรองจ่าย (บาท) เช่น ค่ายกตู้/ค่าผ่านท่า"
                    value={docForm.reimbursable_amount}
                    onChange={(e) => setDocForm({ ...docForm, reimbursable_amount: e.target.value })}
                    className="w-full rounded-lg border border-sky-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                  />
                  <input
                    placeholder="รายละเอียดบิลสำรองจ่าย (แนบใบเสร็จชื่อลูกค้าตัวจริง)"
                    value={docForm.reimbursable_note}
                    onChange={(e) => setDocForm({ ...docForm, reimbursable_note: e.target.value })}
                    className="w-full rounded-lg border border-sky-200 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-600">หมายเหตุบนบิล</label>
                <input value={docForm.notes} onChange={(e) => setDocForm({ ...docForm, notes: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
              </div>
            </div>

            {/* Live Tax Summary */}
            <div className="space-y-1.5 rounded-xl bg-slate-900 p-4 text-sm text-white">
              <div className="flex justify-between text-slate-300">
                <span>รวมค่าขนส่ง ({createTotals.chosen.length} เที่ยว)</span>
                <span>฿{fmtMoney(createTotals.subtotal)}</span>
              </div>
              <div className="flex justify-between text-slate-400 text-xs">
                <span>VAT ({docForm.vat_rate === 0 ? 'ได้รับยกเว้น' : `${docForm.vat_rate}%`})</span>
                <span>฿{fmtMoney(createTotals.vatAmount)}</span>
              </div>
              <div className="flex justify-between text-rose-300 text-xs">
                <span>หัก ณ ที่จ่าย {docForm.wht_rate}% (ลูกค้าออก 50 ทวิ)</span>
                <span>-฿{fmtMoney(createTotals.whtAmount)}</span>
              </div>
              {createTotals.reimbursable > 0 && (
                <div className="flex justify-between text-sky-300 text-xs">
                  <span>บวก เงินสำรองจ่ายตามจริง (ไม่หัก 1%)</span>
                  <span>+฿{fmtMoney(createTotals.reimbursable)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-700 pt-2 text-base font-bold">
                <span>ยอดรับโอนสุทธิ</span>
                <span className="text-emerald-400">฿{fmtMoney(createTotals.netReceivable)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={createTotals.chosen.length === 0}
              className="w-full rounded-xl bg-blue-600 py-3 text-sm font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-40"
            >
              ออกเอกสารและบันทึกเข้าคลังถาวร
            </button>
          </div>
        </form>
      )}

      {/* ==================== SUB-TAB 3: COMPANY & CUSTOMER TAX PROFILES ==================== */}
      {subTab === 'settings' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Our Company Tax Profile */}
          <form onSubmit={saveCompany} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm text-sm">
            <h3 className="font-bold text-slate-800">ข้อมูลนิติบุคคลของบริษัทเรา (แสดงบนหัวบิลทุกใบ)</h3>
            <div>
              <label className="mb-1 block text-xs text-slate-600">ชื่อบริษัท / หจก.</label>
              <input required value={company.company_name || ''} onChange={(e) => setCompany({ ...company, company_name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs text-slate-600">เลขประจำตัวผู้เสียภาษี 13 หลัก</label>
                <input required value={company.tax_id || ''} onChange={(e) => setCompany({ ...company, tax_id: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-600">สาขา</label>
                <input value={company.branch || ''} onChange={(e) => setCompany({ ...company, branch: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-600">ที่อยู่จดทะเบียน</label>
              <textarea rows={2} value={company.address || ''} onChange={(e) => setCompany({ ...company, address: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs text-slate-600">เบอร์โทร</label>
                <input value={company.phone || ''} onChange={(e) => setCompany({ ...company, phone: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-600">อีเมลฝ่ายบัญชี</label>
                <input value={company.email || ''} onChange={(e) => setCompany({ ...company, email: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-600">ข้อมูลบัญชีธนาคารรับโอน (พิมพ์ท้ายใบวางบิล)</label>
              <input value={company.bank_info || ''} onChange={(e) => setCompany({ ...company, bank_info: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs font-medium text-emerald-600">{savingMsg}</span>
              <button type="submit" className="rounded-lg bg-blue-600 px-5 py-2 font-semibold text-white hover:bg-blue-700">
                บันทึกข้อมูลบริษัท
              </button>
            </div>
          </form>

          {/* Customer Tax Profiles */}
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="font-bold text-slate-800">ฐานข้อมูลเลขผู้เสียภาษีลูกค้า (สำหรับออกบิล)</h3>
            <form onSubmit={addCustomer} className="grid grid-cols-2 gap-2 text-xs">
              <input required placeholder="ชื่อบริษัทลูกค้า *" value={custForm.name} onChange={(e) => setCustForm({ ...custForm, name: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2" />
              <input placeholder="เลขผู้เสียภาษี 13 หลัก" value={custForm.tax_id} onChange={(e) => setCustForm({ ...custForm, tax_id: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2" />
              <input placeholder="สาขา (สำนักงานใหญ่)" value={custForm.branch} onChange={(e) => setCustForm({ ...custForm, branch: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2" />
              <input type="number" placeholder="เครดิต (วัน)" value={custForm.credit_days} onChange={(e) => setCustForm({ ...custForm, credit_days: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2" />
              <input placeholder="ที่อยู่จดทะเบียนลูกค้า" value={custForm.address} onChange={(e) => setCustForm({ ...custForm, address: e.target.value })}
                className="col-span-2 rounded-lg border border-slate-300 px-3 py-2" />
              <button type="submit" className="col-span-2 rounded-lg bg-slate-900 py-2 font-semibold text-white hover:bg-slate-800">
                + เพิ่ม / อัปเดตข้อมูลภาษีลูกค้า
              </button>
            </form>

            <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 text-xs">
              {customers.map((c) => (
                <div key={c.id} className="flex items-start justify-between p-3">
                  <div>
                    <div className="font-bold text-slate-800">{c.name} <span className="font-normal text-slate-400">({c.branch})</span></div>
                    <div className="text-slate-600">เลขผู้เสียภาษี: {c.tax_id || '-'} • เครดิต {c.credit_days} วัน</div>
                    <div className="text-slate-400">{c.address}</div>
                  </div>
                  <button onClick={() => delCustomer(c.id)} className="text-slate-400 hover:text-rose-600">ลบ</button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: OFFICIAL A4 PRINTABLE DOCUMENT ==================== */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="no-print flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-3">
              <div className="text-sm font-bold text-slate-700">
                เอกสารเลขที่ {previewDoc.doc_no} ({previewDoc.status})
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => printOfficialA4(`${previewDoc.doc_no} - ${previewDoc.customer_name}`)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <Printer className="h-4 w-4" /> พิมพ์ A4 / บันทึกเป็น PDF
                </button>
                <button onClick={() => setPreviewDoc(null)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-200">
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div id="printable-payslip" className="relative flex-1 overflow-y-auto bg-white p-8 text-slate-800">
              {previewDoc.status === 'ยกเลิก' && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <span className="-rotate-12 rounded-xl border-8 border-rose-500/40 px-10 py-4 text-6xl font-extrabold text-rose-500/40">
                    ยกเลิก / VOID
                  </span>
                </div>
              )}

              {/* Company Header */}
              <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4">
                <div className="max-w-md">
                  <h2 className="text-lg font-bold text-slate-900">
                    {previewDoc.company_snapshot?.company_name || company.company_name}
                  </h2>
                  <p className="text-xs text-slate-600">{previewDoc.company_snapshot?.address || company.address}</p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    เลขประจำตัวผู้เสียภาษี: <b>{previewDoc.company_snapshot?.tax_id || company.tax_id}</b> ({previewDoc.company_snapshot?.branch || company.branch})
                  </p>
                  <p className="text-xs text-slate-600">
                    โทร: {previewDoc.company_snapshot?.phone || company.phone} | อีเมล: {previewDoc.company_snapshot?.email || company.email}
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-xl font-extrabold text-blue-900">
                    {previewDoc.doc_type === 'RC' ? 'ใบเสร็จรับเงิน' : 'ใบวางบิล / ใบแจ้งหนี้'}
                  </div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {previewDoc.doc_type === 'RC' ? 'OFFICIAL RECEIPT' : 'BILLING NOTE / INVOICE'}
                  </div>
                  <div className="mt-2 text-xs">
                    <div><b>เลขที่เอกสาร:</b> {previewDoc.doc_no}</div>
                    <div><b>วันที่:</b> {previewDoc.issue_date}</div>
                    {previewDoc.doc_type === 'BN' && <div><b>ครบกำหนดชำระ:</b> {previewDoc.due_date}</div>}
                    {previewDoc.ref_doc_no && <div><b>อ้างอิงใบวางบิล:</b> {previewDoc.ref_doc_no}</div>}
                  </div>
                </div>
              </div>

              {/* Customer Box */}
              <div className="mt-4 rounded-lg border border-slate-300 p-3.5 text-xs">
                <div><span className="text-slate-500">ลูกค้า:</span> <b className="text-sm text-slate-900">{previewDoc.customer_name}</b> ({previewDoc.customer_branch || 'สำนักงานใหญ่'})</div>
                <div className="mt-0.5"><span className="text-slate-500">ที่อยู่:</span> {previewDoc.customer_address || '-'}</div>
                <div className="mt-0.5"><span className="text-slate-500">เลขประจำตัวผู้เสียภาษี 13 หลัก:</span> <b>{previewDoc.customer_tax_id || '-'}</b></div>
              </div>

              {/* Line Items Table */}
              <table className="mt-4 w-full border-collapse border border-slate-400 text-xs">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="w-10 border border-slate-400 px-2 py-2 text-center">ลำดับ</th>
                    <th className="w-24 border border-slate-400 px-2 py-2 text-left">วันที่วิ่ง</th>
                    <th className="w-32 border border-slate-400 px-2 py-2 text-left">เลขที่ใบงาน</th>
                    <th className="border border-slate-400 px-2 py-2 text-left">รายการขนส่งสินค้า</th>
                    <th className="w-28 border border-slate-400 px-2 py-2 text-right">จำนวนเงิน (บาท)</th>
                  </tr>
                </thead>
                <tbody>
                  {previewDoc.items.map((it, i) => (
                    <tr key={i}>
                      <td className="border border-slate-400 px-2 py-1.5 text-center">{i + 1}</td>
                      <td className="border border-slate-400 px-2 py-1.5">{it.job_date}</td>
                      <td className="border border-slate-400 px-2 py-1.5">{it.job_no}</td>
                      <td className="border border-slate-400 px-2 py-1.5">{it.description}</td>
                      <td className="border border-slate-400 px-2 py-1.5 text-right font-medium">{fmtMoney(it.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Totals & Thai Baht Text */}
              <div className="mt-4 grid grid-cols-12 gap-4 text-xs">
                <div className="col-span-7 flex flex-col justify-between">
                  <div className="rounded-lg bg-slate-100 p-3 font-semibold text-slate-800">
                    ยอดรับเงินสุทธิ (ตัวอักษร): ({thaiBahtText(previewDoc.net_receivable)})
                  </div>
                  <div className="mt-3 space-y-1 text-slate-600">
                    <div><b>การชำระเงิน:</b> {previewDoc.company_snapshot?.bank_info || company.bank_info}</div>
                    {previewDoc.notes && <div><b>หมายเหตุ:</b> {previewDoc.notes}</div>}
                    {previewDoc.doc_type === 'RC' && (
                      <div className="text-emerald-700">
                        <b>รับชำระแล้วเมื่อ:</b> {previewDoc.paid_date} ({previewDoc.payment_method})
                        {previewDoc.wht_cert_no ? ` | เลขที่ใบ 50 ทวิ: ${previewDoc.wht_cert_no}` : ''}
                      </div>
                    )}
                  </div>
                </div>
                <div className="col-span-5 space-y-1.5 rounded-lg border border-slate-300 p-3">
                  <div className="flex justify-between"><span>รวมเป็นเงิน</span><span>฿{fmtMoney(previewDoc.subtotal)}</span></div>
                  <div className="flex justify-between text-slate-500">
                    <span>ภาษีมูลค่าเพิ่ม ({previewDoc.vat_rate === 0 ? 'ยกเว้น VAT' : `${previewDoc.vat_rate}%`})</span>
                    <span>฿{fmtMoney(previewDoc.vat_amount)}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-1 font-semibold">
                    <span>ยอดรวมทั้งสิ้น</span>
                    <span>฿{fmtMoney(previewDoc.grand_total)}</span>
                  </div>
                  <div className="flex justify-between text-rose-700">
                    <span>หัก ภาษี ณ ที่จ่าย ({previewDoc.wht_rate}%)</span>
                    <span>-฿{fmtMoney(previewDoc.wht_amount)}</span>
                  </div>
                  {Number(previewDoc.reimbursable_amount || 0) > 0 && (
                    <div className="flex justify-between text-sky-800">
                      <span>บวก สำรองจ่ายตามจริง{previewDoc.reimbursable_note ? ` (${previewDoc.reimbursable_note})` : ''}</span>
                      <span>+฿{fmtMoney(previewDoc.reimbursable_amount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between border-t-2 border-slate-800 pt-1.5 text-sm font-extrabold text-slate-900">
                    <span>ยอดชำระสุทธิ</span>
                    <span>฿{fmtMoney(previewDoc.net_receivable)}</span>
                  </div>
                </div>
              </div>

              {/* Signatures */}
              <div className="mt-10 grid grid-cols-3 gap-6 text-center text-xs text-slate-600">
                <div>
                  <div className="mx-auto mb-1 w-40 border-b border-slate-400 pt-8"></div>
                  <div><b>ผู้วางบิล / ผู้รับเงิน</b></div>
                  <div className="text-[11px] text-slate-400">วันที่ ......../......../........</div>
                </div>
                <div>
                  <div className="mx-auto mb-1 w-40 border-b border-slate-400 pt-8"></div>
                  <div><b>ผู้ตรวจสอบ / ฝ่ายบัญชี</b></div>
                  <div className="text-[11px] text-slate-400">วันที่ ......../......../........</div>
                </div>
                <div>
                  <div className="mx-auto mb-1 w-40 border-b border-slate-400 pt-8"></div>
                  <div><b>ผู้รับวางบิล / ผู้มีอำนาจลงนาม</b></div>
                  <div className="text-[11px] text-slate-400">วันที่ ......../......../........</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: MARK PAID & ISSUE RECEIPT (RC) ==================== */}
      {payModalDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-slate-800">บันทึกรับเงิน & ออกใบเสร็จรับเงิน (RC)</h3>
            <p className="mt-1 text-xs text-slate-500">
              อ้างอิงใบวางบิล <b>{payModalDoc.doc_no}</b> ({payModalDoc.customer_name}) • ยอดโอนสุทธิ <b>฿{fmtMoney(payModalDoc.net_receivable)}</b>
            </p>
            <form onSubmit={handleIssueReceipt} className="mt-4 space-y-3 text-sm">
              <div>
                <label className="mb-1 block text-xs text-slate-600">วันที่ลูกค้าโอนเงิน</label>
                <input type="date" required value={payForm.paid_date} onChange={(e) => setPayForm({ ...payForm, paid_date: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-600">ช่องทางรับเงิน</label>
                <select value={payForm.payment_method} onChange={(e) => setPayForm({ ...payForm, payment_method: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2">
                  <option>โอนเข้าบัญชีธนาคาร</option>
                  <option>เช็คสั่งจ่ายบริษัท</option>
                  <option>เงินสด</option>
                </select>
              </div>
              <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs font-medium text-slate-700">
                <input type="checkbox" checked={payForm.wht_cert_received} onChange={(e) => setPayForm({ ...payForm, wht_cert_received: e.target.checked })}
                  className="h-4 w-4 rounded text-emerald-600" />
                ได้รับหนังสือรับรองหัก ณ ที่จ่าย (50 ทวิ) จากลูกค้าแล้ว
              </label>
              <div>
                <label className="mb-1 block text-xs text-slate-600">เลขที่ใบ 50 ทวิ (ถ้ามี)</label>
                <input value={payForm.wht_cert_no} onChange={(e) => setPayForm({ ...payForm, wht_cert_no: e.target.value })}
                  placeholder="เช่น WHT-2026-0042" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setPayModalDoc(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-slate-700">ยกเลิก</button>
                <button type="submit" className="rounded-lg bg-emerald-600 px-5 py-2 font-semibold text-white hover:bg-emerald-700">
                  ยืนยันรับเงิน & ออกใบเสร็จ (RC)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: UPDATE 50 TAWI STATUS ==================== */}
      {certModalDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-base font-bold text-slate-800">อัปเดตใบรับรองหัก ณ ที่จ่าย (50 ทวิ)</h3>
            <p className="text-xs text-slate-500">เอกสาร {certModalDoc.doc_no} • ยอดหัก ฿{fmtMoney(certModalDoc.wht_amount)}</p>
            <form onSubmit={handleSaveCert} className="mt-4 space-y-3 text-sm">
              <label className="flex cursor-pointer items-center gap-2 font-medium text-slate-700">
                <input type="checkbox" checked={certForm.wht_cert_received} onChange={(e) => setCertForm({ ...certForm, wht_cert_received: e.target.checked })}
                  className="h-4 w-4 rounded text-blue-600" />
                ได้รับใบ 50 ทวิตัวจริงแล้ว
              </label>
              <div>
                <label className="mb-1 block text-xs text-slate-600">เลขที่ใบ 50 ทวิ</label>
                <input value={certForm.wht_cert_no} onChange={(e) => setCertForm({ ...certForm, wht_cert_no: e.target.value })}
                  placeholder="กรอกเลขที่อ้างอิง" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setCertModalDoc(null)} className="rounded-lg border border-slate-300 px-4 py-1.5 text-slate-700">ยกเลิก</button>
                <button type="submit" className="rounded-lg bg-blue-600 px-4 py-1.5 font-semibold text-white">บันทึก</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
