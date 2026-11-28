import React, { useState, useEffect } from 'react';
import {
  Printer, FileCheck2, ClipboardCheck, FileSpreadsheet, Wallet, ShieldAlert, Globe, Package, FileSignature, Eye, Download, X
} from 'lucide-react';
import { api, fmtMoney, fmtNum, thaiBahtText } from '../api.js';

const SAFETY_ITEMS = [
  '1. สภาพยาง ลมยาง และน็อตล้อทุกเส้น (หัวลาก + หางพ่วง 18–22 เส้น)',
  '2. ระบบเบรก ลมเบรก สายลม และวาล์วเบรกหางพ่วง (ไม่มีลมรั่ว)',
  '3. สลักล็อกตู้คอนเทนเนอร์ (Twist Lock ทั้ง 4 มุม) แข็งแรงล็อกสนิท',
  '4. จานพ่วง (Fifth Wheel) และคิงพิน ล็อกเข้าที่เรียบร้อย',
  '5. ระบบไฟส่องสว่าง ไฟเลี้ยว ไฟเบรก ไฟหรี่ และไฟราวข้างหางพ่วง',
  '6. ระดับน้ำมันเครื่อง น้ำหล่อเย็น น้ำมันพาวเวอร์ และน้ำกลั่นแบตเตอรี่',
  '7. กระจกมองข้าง ที่ปัดน้ำฝน และแตรสัญญาณ ใช้งานได้ปกติ',
  '8. อุปกรณ์ฉุกเฉิน: ถังดับเพลิง, กรวยยาง/ป้ายสามเหลี่ยม, หมอนรองล้อ',
  '9. อุปกรณ์ความปลอดภัยคนขับ (PPE): รองเท้าเซฟตี้, เสื้อสะท้อนแสง, หมวกนิรภัย',
  '10. เอกสารติดรถครบ: สำเนาทะเบียนรถ, พรบ., ประกันภัย, ใบขับขี่ ท.3/ท.4',
  '11. สภาพความพร้อมร่างกายคนขับ: พักผ่อนเพียงพอ ปลอดแอลกอฮอล์/สารเสพติด',
  '12. ระบบ GPS กรมการขนส่งทางบก และเครื่องรูดใบขับขี่ทำงานปกติ'
];

export default function FormsTab({ jobs, trucks, drivers, routes, fuelRates }) {
  const [formType, setFormType] = useState('job_order'); // job_order | pod | quotation | voucher | safety | commercial_invoice | packing_list | poa
  const [blankMode, setBlankMode] = useState(false); // false = คอมใส่ข้อมูล, true = ฟอร์มเปล่ากรอกมือ
  const [previewOpen, setPreviewOpen] = useState(false);
  const [company, setCompany] = useState({});

  const v = (val, dots = '........................................') => (blankMode ? dots : (val || dots));

  const buildStandaloneHtml = () => {
    const el = document.getElementById('printable-payslip');
    if (!el) return '';
    // Inline all loaded CSS rules so downloaded .html files NEVER lose styling on any Mac/Windows computer
    let inlineCss = '';
    for (const sheet of Array.from(document.styleSheets)) {
      try {
        const rules = Array.from(sheet.cssRules || []);
        inlineCss += rules.map((r) => r.cssText).join('\n') + '\n';
      } catch {
        // Skip cross-origin font sheets; we link Google Fonts separately below
      }
    }
    return `<!doctype html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <title>Truck TMS Official A4 Form - ${formType}</title>
  <link href="https://fonts.googleapis.com/css2?family=Kanit:wght@300;400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    ${inlineCss}
    @page { size: A4 portrait; margin: 10mm 12mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body {
      font-family: 'Kanit', 'Thonburi', 'Tahoma', sans-serif;
      background: #e2e8f0;
      margin: 0;
      padding: 20px;
      color: #0f172a;
    }
    .a4-sheet {
      width: 210mm;
      min-height: 297mm;
      margin: 0 auto;
      background: #ffffff;
      padding: 14mm 15mm;
      box-shadow: 0 10px 30px rgba(15, 23, 42, 0.15);
    }
    .print-bar {
      width: 210mm;
      margin: 0 auto 12px auto;
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }
    .print-btn {
      background: #2563eb;
      color: #fff;
      border: none;
      padding: 8px 18px;
      border-radius: 8px;
      font-family: inherit;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    @media print {
      body { background: #ffffff !important; padding: 0 !important; margin: 0 !important; }
      .print-bar { display: none !important; }
      .a4-sheet {
        width: 100% !important;
        min-height: auto !important;
        padding: 0 !important;
        margin: 0 !important;
        box-shadow: none !important;
      }
      table { page-break-inside: auto; }
      tr { page-break-inside: avoid; break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div class="print-bar">
    <button class="print-btn" onclick="window.print()">🖨️ สั่งพิมพ์ A4 / Save as PDF</button>
  </div>
  <div class="a4-sheet">${el.innerHTML}</div>
</body>
</html>`;
  };

  const handlePrintA4 = () => {
    const html = buildStandaloneHtml();
    const win = window.open('', '_blank', 'width=900,height=1100');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
      win.focus();
      setTimeout(() => {
        win.print();
      }, 400);
    } else {
      window.print();
    }
  };

  const handleDownloadHtml = () => {
    const html = buildStandaloneHtml();
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TruckTMS_${formType}_${blankMode ? 'Blank' : 'Filled'}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const [selectedJobId, setSelectedJobId] = useState(jobs[0]?.id ? String(jobs[0].id) : '');
  const [selectedTruckId, setSelectedTruckId] = useState(trucks[0]?.id ? String(trucks[0].id) : '');
  const [selectedDriverId, setSelectedDriverId] = useState(drivers[0]?.id ? String(drivers[0].id) : '');

  // Quotation form state
  const [quote, setQuote] = useState({
    quote_no: `QT-${new Date().toISOString().slice(0, 7).replace('-', '')}-001`,
    date: new Date().toISOString().slice(0, 10),
    valid_days: 30,
    customer_name: routes[0]?.customer_name || 'บจก. ลูกค้า',
    contact_name: 'ฝ่ายจัดซื้อ / โลจิสติกส์',
    credit_days: 30,
    note: 'ราคาค่าขนส่งในประเทศได้รับยกเว้น VAT 7% (ม.81(1)(ณ)) และหักภาษี ณ ที่จ่าย 1% • ฟรีเวลารอโหลด 2 ชม. (เกินคิด ชม.ละ 300 บาท)'
  });

  // Cash Advance Voucher state
  const [voucher, setVoucher] = useState({
    voucher_no: `PV-${new Date().toISOString().slice(0, 7).replace('-', '')}-001`,
    date: new Date().toISOString().slice(0, 10),
    category: 'เบิกล่วงหน้าค่าเที่ยว',
    amount: 2000,
    detail: 'เบิกเงินล่วงหน้าสำหรับค่าใช้จ่ายระหว่างวิ่งงาน'
  });

  // Customs Commercial Invoice & Packing List state
  const [customs, setCustoms] = useState({
    inv_no: `CI-${new Date().toISOString().slice(0, 7).replace('-', '')}-001`,
    date: new Date().toISOString().slice(0, 10),
    shipper: 'SIAM AUTO PARTS CO., LTD. (BANGKOK, THAILAND)',
    consignee: 'GLOBAL TRADING IMPORT CO., LTD. (TOKYO, JAPAN)',
    pol: 'LAEM CHABANG PORT, THAILAND',
    pod: 'TOKYO PORT, JAPAN',
    vessel: 'ONE APUS V.012E',
    incoterm: 'FOB LAEM CHABANG',
    currency: 'USD',
    hs_code: '8708.99.90',
    description: 'AUTOMOTIVE SPARE PARTS (AS PER PO#2026-88)',
    qty: 200,
    unit: 'CTNS',
    unit_price: 45,
    net_weight: 4800,
    gross_weight: 5200,
    cbm: 28.5
  });

  // Power of Attorney (POA) state
  const [poa, setPoa] = useState({
    date: new Date().toISOString().slice(0, 10),
    grantor_company: routes[0]?.customer_name || 'บจก. สยามออโต้พาร์ท',
    grantor_rep: 'นายสมศักดิ์ ผู้มีอำนาจลงนาม',
    grantee_name: 'นายสมชาย ใจดี (หรือตัวแทนชิปปิ้ง)',
    grantee_id: '1-1001-00223-44-5',
    purpose: 'ดำเนินการพิธีการศุลกากร ตรวจปล่อยสินค้า รับใบ D/O และรับ–คืนตู้คอนเทนเนอร์ ณ ท่าเรือแหลมฉบัง / ICD ลาดกระบัง / กรมศุลกากร',
    ref_bl_booking: 'BKK9948210'
  });

  useEffect(() => {
    api('/api/company').then(setCompany).catch(() => {});
  }, []);

  const job = jobs.find((j) => String(j.id) === String(selectedJobId)) || jobs[0] || {};
  const truck = trucks.find((t) => String(t.id) === String(selectedTruckId)) || trucks[0] || {};
  const driver = drivers.find((d) => String(d.id) === String(selectedDriverId)) || drivers[0] || {};

  const formButtons = [
    { id: 'job_order', label: '1. ใบสั่งงานเข้าท่า / ปล่อยรถ', icon: FileCheck2 },
    { id: 'pod', label: '2. ใบรับ–ส่งสินค้า (POD)', icon: ClipboardCheck },
    { id: 'quotation', label: '3. ใบเสนอราคาค่าขนส่ง', icon: FileSpreadsheet },
    { id: 'voucher', label: '4. ใบเบิกเงินล่วงหน้า / สำรองจ่าย', icon: Wallet },
    { id: 'safety', label: '5. ใบตรวจสภาพรถก่อนออกวิ่ง', icon: ShieldAlert },
    { id: 'commercial_invoice', label: '6. Commercial Invoice (พิธีการ)', icon: Globe },
    { id: 'packing_list', label: '7. Packing List (บรรจุหีบห่อ)', icon: Package },
    { id: 'poa', label: '8. หนังสือมอบอำนาจ (POA)', icon: FileSignature }
  ];

  const CompanyHeader = ({ titleTh, titleEn, docNo, docDate }) => (
    <div className="flex items-start justify-between border-b-2 border-slate-900 pb-3">
      <div className="max-w-md">
        <h2 className="text-base font-bold text-slate-900">{company.company_name || 'บริษัท ขนส่งรถหัวลาก จำกัด'}</h2>
        <p className="text-[11px] text-slate-600">{company.address || '-'}</p>
        <p className="text-[11px] text-slate-600">
          เลขผู้เสียภาษี: <b>{company.tax_id || '-'}</b> ({company.branch || 'สำนักงานใหญ่'}) | โทร: {company.phone || '-'}
        </p>
      </div>
      <div className="text-right">
        <div className="text-lg font-extrabold text-blue-900">{titleTh}</div>
        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">{titleEn}</div>
        <div className="mt-1.5 text-xs">
          {docNo && <div><b>เลขที่:</b> {v(docNo, '............................')}</div>}
          <div><b>วันที่:</b> {v(docDate || new Date().toISOString().slice(0, 10), '......../......../............')}</div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-800">ศูนย์พิมพ์เอกสารมาตรฐาน (ฟอร์ม A4 / PDF)</h2>
          <p className="text-sm text-slate-500">
            สลับได้ทั้งแบบ <b>คอมใส่ข้อมูลอัตโนมัติ</b> และ <b>ฟอร์มเปล่ามีเส้นประให้กรอกมือ</b> ครบทั้ง 8 แบบฟอร์ม
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-slate-200 bg-white p-1 text-xs shadow-xs">
            <button
              onClick={() => setBlankMode(false)}
              className={`rounded-lg px-3.5 py-2 font-bold transition ${
                !blankMode ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              🖥️ คอมใส่ข้อมูล
            </button>
            <button
              onClick={() => setBlankMode(true)}
              className={`rounded-lg px-3.5 py-2 font-bold transition ${
                blankMode ? 'bg-amber-500 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              ✍️ ฟอร์มเปล่ากรอกมือ
            </button>
          </div>
          <button
            onClick={() => setPreviewOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-600 bg-white px-4 py-2 text-xs font-bold text-blue-700 hover:bg-blue-50"
          >
            <Eye className="h-4 w-4" />
            พรีวิวเต็มจอ A4
          </button>
          <button
            onClick={handlePrintA4}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
          >
            <Printer className="h-4 w-4" />
            สั่งพิมพ์ A4 / PDF
          </button>
          <button
            onClick={handleDownloadHtml}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
          >
            <Download className="h-4 w-4" />
            ดาวน์โหลดฟอร์ม
          </button>
        </div>
      </div>

      {/* Form Selector Tabs */}
      <div className="flex flex-wrap gap-2">
        {formButtons.map((b) => {
          const Icon = b.icon;
          return (
            <button
              key={b.id}
              onClick={() => setFormType(b.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                formType === b.id
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-4 w-4" />
              {b.label}
            </button>
          );
        })}
      </div>

      {/* Dynamic Control Bar for Selected Form (hidden in Blank Handwriting Mode) */}
      {blankMode ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
          ✍️ <b>กำลังแสดงโหมด "ฟอร์มเปล่ากรอกมือ"</b> — ช่องข้อมูลทั้งหมดถูกเปลี่ยนเป็นเส้นประ/ตารางเปล่าเรียบร้อย สามารถกดปุ่ม <b>"พิมพ์ A4 / PDF"</b> ด้านบนเพื่อพิมพ์เก็บไว้กรอกด้วยปากกาได้เลยครับ
        </div>
      ) : (
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
        {(formType === 'job_order' || formType === 'pod') && (
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="font-semibold text-slate-700">เลือกใบงานที่จะดึงข้อมูลมาพิมพ์:</span>
            <select
              value={selectedJobId}
              onChange={(e) => setSelectedJobId(e.target.value)}
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.job_no} | {j.job_date} | {j.customer_name} ({j.route_name}) — รถ {j.plate_head || '-'}
                </option>
              ))}
            </select>
          </div>
        )}

        {formType === 'quotation' && (
          <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            <input value={quote.quote_no} onChange={(e) => setQuote({ ...quote, quote_no: e.target.value })} placeholder="เลขที่ใบเสนอราคา" className="rounded-lg border border-slate-300 px-3 py-2" />
            <input value={quote.customer_name} onChange={(e) => setQuote({ ...quote, customer_name: e.target.value })} placeholder="ชื่อบริษัทลูกค้า" className="rounded-lg border border-slate-300 px-3 py-2" />
            <input value={quote.contact_name} onChange={(e) => setQuote({ ...quote, contact_name: e.target.value })} placeholder="เรียน (ชื่อผู้ติดต่อ)" className="rounded-lg border border-slate-300 px-3 py-2" />
            <input type="number" value={quote.credit_days} onChange={(e) => setQuote({ ...quote, credit_days: e.target.value })} placeholder="เครดิต (วัน)" className="rounded-lg border border-slate-300 px-3 py-2" />
          </div>
        )}

        {formType === 'voucher' && (
          <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-5">
            <select value={selectedDriverId} onChange={(e) => setSelectedDriverId(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-2">
              {drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <select value={voucher.category} onChange={(e) => setVoucher({ ...voucher, category: e.target.value })} className="rounded-lg border border-slate-300 px-2.5 py-2">
              <option>เบิกล่วงหน้าค่าเที่ยว</option>
              <option>เบิกค่าน้ำมันเงินสด</option>
              <option>เบิกค่าผ่านท่า / ค่ายกตู้</option>
              <option>เบิกค่าทางด่วน</option>
              <option>เบิกค่าซ่อมรถฉุกเฉิน</option>
            </select>
            <input type="number" value={voucher.amount} onChange={(e) => setVoucher({ ...voucher, amount: e.target.value })} placeholder="จำนวนเงิน (บาท)" className="rounded-lg border border-slate-300 px-3 py-2 font-bold" />
            <input value={voucher.detail} onChange={(e) => setVoucher({ ...voucher, detail: e.target.value })} placeholder="รายละเอียดการเบิก" className="rounded-lg border border-slate-300 px-3 py-2 sm:col-span-2" />
          </div>
        )}

        {formType === 'safety' && (
          <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-500">เลือกรถหัวลากที่จะตรวจสภาพ</label>
              <select value={selectedTruckId} onChange={(e) => setSelectedTruckId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2">
                {trucks.map((t) => <option key={t.id} value={t.id}>{t.plate_head} / {t.plate_tail} ({t.brand})</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-500">เลือกพนักงานขับรถผู้ตรวจ</label>
              <select value={selectedDriverId} onChange={(e) => setSelectedDriverId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2">
                {drivers.map((d) => <option key={d.id} value={d.id}>{d.name} ({d.license_type})</option>)}
              </select>
            </div>
          </div>
        )}

        {(formType === 'commercial_invoice' || formType === 'packing_list') && (
          <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
            <input value={customs.inv_no} onChange={(e) => setCustoms({ ...customs, inv_no: e.target.value })} placeholder="Invoice No." className="rounded-lg border border-slate-300 px-2.5 py-2" />
            <input value={customs.shipper} onChange={(e) => setCustoms({ ...customs, shipper: e.target.value })} placeholder="Shipper (ผู้ส่งออก)" className="rounded-lg border border-slate-300 px-2.5 py-2" />
            <input value={customs.consignee} onChange={(e) => setCustoms({ ...customs, consignee: e.target.value })} placeholder="Consignee (ผู้รับสินค้า)" className="rounded-lg border border-slate-300 px-2.5 py-2" />
            <input value={customs.vessel} onChange={(e) => setCustoms({ ...customs, vessel: e.target.value })} placeholder="Vessel / Flight" className="rounded-lg border border-slate-300 px-2.5 py-2" />
            <input value={customs.description} onChange={(e) => setCustoms({ ...customs, description: e.target.value })} placeholder="รายละเอียดสินค้า (Description)" className="col-span-2 rounded-lg border border-slate-300 px-2.5 py-2" />
            <input value={customs.hs_code} onChange={(e) => setCustoms({ ...customs, hs_code: e.target.value })} placeholder="HS Code (พิกัดศุลกากร)" className="rounded-lg border border-slate-300 px-2.5 py-2" />
            <div className="grid grid-cols-2 gap-1">
              <input type="number" value={customs.qty} onChange={(e) => setCustoms({ ...customs, qty: Number(e.target.value) })} placeholder="Qty" className="rounded-lg border border-slate-300 px-2 py-2" />
              <input type="number" value={customs.unit_price} onChange={(e) => setCustoms({ ...customs, unit_price: Number(e.target.value) })} placeholder="Unit Price" className="rounded-lg border border-slate-300 px-2 py-2" />
            </div>
          </div>
        )}

        {formType === 'poa' && (
          <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-3">
            <input value={poa.grantor_company} onChange={(e) => setPoa({ ...poa, grantor_company: e.target.value })} placeholder="บริษัทผู้มอบอำนาจ (ลูกค้า)" className="rounded-lg border border-slate-300 px-2.5 py-2" />
            <input value={poa.grantor_rep} onChange={(e) => setPoa({ ...poa, grantor_rep: e.target.value })} placeholder="ชื่อผู้มีอำนาจลงนาม" className="rounded-lg border border-slate-300 px-2.5 py-2" />
            <input value={poa.ref_bl_booking} onChange={(e) => setPoa({ ...poa, ref_bl_booking: e.target.value })} placeholder="อ้างอิง Booking / B/L" className="rounded-lg border border-slate-300 px-2.5 py-2" />
            <input value={poa.grantee_name} onChange={(e) => setPoa({ ...poa, grantee_name: e.target.value })} placeholder="ชื่อผู้รับมอบอำนาจ (ชิปปิ้ง/คนขับ)" className="rounded-lg border border-slate-300 px-2.5 py-2" />
            <input value={poa.grantee_id} onChange={(e) => setPoa({ ...poa, grantee_id: e.target.value })} placeholder="เลขบัตร ปชช. ผู้รับมอบอำนาจ" className="rounded-lg border border-slate-300 px-2.5 py-2" />
            <input value={poa.purpose} onChange={(e) => setPoa({ ...poa, purpose: e.target.value })} placeholder="ขอบเขตการมอบอำนาจ" className="rounded-lg border border-slate-300 px-2.5 py-2" />
          </div>
        )}
      </div>
      )}

      {/* ==================== PRINTABLE A4 SHEET PREVIEW ==================== */}
      <div className="mx-auto max-w-4xl overflow-hidden rounded-2xl border-2 border-slate-300 bg-white shadow-md">
        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-100 px-5 py-2.5 text-xs">
          <span className="font-bold text-slate-700">
            📄 ตัวอย่างหน้ากระดาษ A4 ({blankMode ? 'โหมดฟอร์มเปล่ากรอกมือ' : 'โหมดคอมใส่ข้อมูล'})
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => setPreviewOpen(true)} className="inline-flex items-center gap-1 rounded-lg border border-blue-300 bg-white px-3 py-1.5 font-semibold text-blue-700 hover:bg-blue-50">
              <Eye className="h-3.5 w-3.5" /> พรีวิวเต็มจอ
            </button>
            <button onClick={handlePrintA4} className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 font-semibold text-white hover:bg-blue-700">
              <Printer className="h-3.5 w-3.5" /> สั่งพิมพ์ A4 / Save PDF
            </button>
            <button onClick={handleDownloadHtml} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700">
              <Download className="h-3.5 w-3.5" /> ดาวน์โหลดไฟล์ (.html)
            </button>
          </div>
        </div>
        <div id="printable-payslip" className="bg-white p-8 text-slate-800">
          {/* FORM 1: JOB ORDER & PORT SHEET */}
          {formType === 'job_order' && (
            <div className="space-y-4 text-xs">
              <CompanyHeader titleTh="ใบสั่งงานเข้าท่า / ใบปล่อยรถ" titleEn="JOB ORDER & PORT DISPATCH" docNo={job.job_no || 'JOB-...'} docDate={job.job_date} />
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-300 p-3.5">
                <div><b>ประเภทงาน:</b> {v(job.job_type, '[ ] ขาออก  [ ] ขาเข้า  [ ] ทั่วไป')}</div>
                <div><b>ลูกค้า:</b> {v(job.customer_name)}</div>
                <div><b>พนักงานขับรถ:</b> {v(job.driver_name)}</div>
                <div><b>ทะเบียนรถ (หัว/หาง):</b> {v(job.plate_head, '....................')} / {v(job.plate_tail, '....................')}</div>
                <div><b>เส้นทางวิ่งงาน:</b> {v(job.route_name)}</div>
                <div><b>ผู้ติดต่อหน้างาน:</b> {v(job.site_contact)}</div>
              </div>

              <div className="rounded-lg border border-slate-400 p-3.5">
                <div className="mb-2 border-b border-slate-200 pb-1 font-bold text-blue-900">ข้อมูลตู้คอนเทนเนอร์และลานรับ–คืนตู้</div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div><b>เลข Booking / B/L:</b> {v(job.booking_no)}</div>
                  <div><b>สายเรือ / เอเย่นต์:</b> {v(job.shipping_line)}</div>
                  <div><b>เลขตู้คอนเทนเนอร์:</b> {v(job.container_no, '..............................')} ({v(job.container_size, "20'/40'")})</div>
                  <div><b>เลขซีล (Seal No.):</b> {v(job.seal_no)}</div>
                  <div><b>1. ลานรับตู้เปล่า / ท่าเรือรับตู้:</b> {v(job.pickup_depot)}</div>
                  <div><b>2. ลานคืนตู้ / ท่าเรือส่งตู้:</b> {v(job.return_depot)}</div>
                  <div><b>เวลานัดเข้าโหลด:</b> {v(job.appointment_time, '....................')}</div>
                  <div className="font-bold text-rose-700"><b>เวลาปิดตู้ (Cut-off):</b> {v(job.cutoff_time, '....................')}</div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 rounded-lg border border-slate-300 bg-slate-50 p-3">
                <div><b>งบน้ำมันมาตรฐาน:</b> {blankMode ? '...............' : fmtNum(job.std_fuel_liters)} ลิตร</div>
                <div><b>ระยะทางรวม:</b> {blankMode ? '...............' : (Number(job.empty_km || 0) + Number(job.loaded_km || 0))} กม.</div>
                <div><b>ค่าเที่ยวคนขับ:</b> {blankMode ? '............... บาท' : `฿${fmtMoney(job.driver_trip_fee)}`}</div>
                <div><b>เลขไมล์ขาออก:</b> ........................</div>
                <div><b>เลขไมล์ขากลับ:</b> ........................</div>
                <div><b>เติมน้ำมันจริง:</b> ............... ลิตร</div>
              </div>

              <div className="rounded-lg border border-slate-300 p-3">
                <b>เอกสารที่คนขับต้องนำส่งคืนออฟฟิศ:</b> &nbsp; [ &nbsp; ] ใบ EIR รับตู้ &nbsp;&nbsp; [ &nbsp; ] ใบ EIR ส่ง/คืนตู้ &nbsp;&nbsp; [ &nbsp; ] ใบ POD เซ็นรับ &nbsp;&nbsp; [ &nbsp; ] บิลน้ำมัน &nbsp;&nbsp; [ &nbsp; ] บิลทางด่วน/ผ่านท่า
                <div className="mt-2"><b>หมายเหตุ:</b> {v(job.notes, '....................................................................................................................................')}</div>
              </div>

              <div className="mt-10 grid grid-cols-3 gap-6 pt-6 text-center">
                <div><div className="mx-auto mb-1 w-40 border-b border-slate-400 pt-8"></div><b>เจ้าหน้าที่จัดรถ (ผู้ออกใบงาน)</b></div>
                <div><div className="mx-auto mb-1 w-40 border-b border-slate-400 pt-8"></div><b>พนักงานขับรถ (ผู้รับงาน)</b></div>
                <div><div className="mx-auto mb-1 w-40 border-b border-slate-400 pt-8"></div><b>ผู้ตรวจรับเอกสารคืน (ปิดงาน)</b></div>
              </div>
            </div>
          )}

          {/* FORM 2: DELIVERY NOTE / POD */}
          {formType === 'pod' && (
            <div className="space-y-4 text-xs">
              <CompanyHeader titleTh="ใบรับ–ส่งสินค้า (POD)" titleEn="PROOF OF DELIVERY NOTE" docNo={`POD-${job.job_no || '001'}`} docDate={job.job_date} />
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-300 p-3.5">
                <div><b>ชื่อลูกค้า / ผู้รับสินค้า:</b> {v(job.customer_name)}</div>
                <div><b>อ้างอิงใบงาน:</b> {v(job.job_no)}</div>
                <div><b>เส้นทาง / สถานที่ส่ง:</b> {v(job.route_name)}</div>
                <div><b>ทะเบียนรถ / คนขับ:</b> {v(job.plate_head, '....................')} / {v(job.driver_name, '....................')}</div>
                <div><b>เลข Booking / B/L:</b> {v(job.booking_no)}</div>
                <div><b>เลขตู้ / ซีล:</b> {v(job.container_no, '.......................')} / ซีล: {v(job.seal_no, '...................')}</div>
              </div>

              <table className="w-full border-collapse border border-slate-400">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="w-12 border border-slate-400 px-2 py-2 text-center">ลำดับ</th>
                    <th className="border border-slate-400 px-2 py-2 text-left">รายการสินค้า / รายละเอียดการขนส่ง</th>
                    <th className="w-24 border border-slate-400 px-2 py-2 text-center">ขนาดตู้</th>
                    <th className="w-28 border border-slate-400 px-2 py-2 text-center">สภาพซีล/สินค้า</th>
                  </tr>
                </thead>
                <tbody>
                  {blankMode ? (
                    [1, 2, 3, 4].map((n) => (
                      <tr key={n} className="h-10">
                        <td className="border border-slate-400 px-2 text-center">{n}</td>
                        <td className="border border-slate-400 px-2"></td>
                        <td className="border border-slate-400 px-2"></td>
                        <td className="border border-slate-400 px-2 text-center">[ &nbsp; ] ปกติ &nbsp; [ &nbsp; ] ชำรุด</td>
                      </tr>
                    ))
                  ) : (
                    <>
                      <tr>
                        <td className="border border-slate-400 px-2 py-3 text-center">1</td>
                        <td className="border border-slate-400 px-2 py-3">
                          บริการขนส่งสินค้า เส้นทาง {job.route_name || '-'} (เลขตู้: {job.container_no || '-'})
                        </td>
                        <td className="border border-slate-400 px-2 py-3 text-center">{job.container_size || '-'}</td>
                        <td className="border border-slate-400 px-2 py-3 text-center">[ &nbsp; ] ปกติ &nbsp; [ &nbsp; ] ชำรุด</td>
                      </tr>
                      <tr className="h-14"><td className="border border-slate-400"></td><td className="border border-slate-400"></td><td className="border border-slate-400"></td><td className="border border-slate-400"></td></tr>
                    </>
                  )}
                </tbody>
              </table>

              <div className="rounded-lg border border-slate-400 bg-slate-50 p-3.5">
                <div className="mb-2 font-bold text-slate-800">บันทึกเวลาหน้างาน (สำหรับตรวจสอบเวลารอคิว / Detention)</div>
                <div className="grid grid-cols-3 gap-3">
                  <div><b>เวลารถถึงหน้างาน:</b> ............ : ............ น.</div>
                  <div><b>เวลาเริ่มขึ้น/ลงของ:</b> ............ : ............ น.</div>
                  <div><b>เวลาเสร็จ/รถออก:</b> ............ : ............ น.</div>
                </div>
              </div>

              <div className="mt-10 grid grid-cols-2 gap-8 pt-6 text-center">
                <div>
                  <div className="mx-auto mb-1 w-48 border-b border-slate-400 pt-10"></div>
                  <div><b>ผู้ส่งสินค้า (พนักงานขับรถ: {v(job.driver_name, '........................')})</b></div>
                  <div className="text-[11px] text-slate-400">วันที่ ......../......../........</div>
                </div>
                <div>
                  <div className="mx-auto mb-1 w-48 border-b border-slate-400 pt-10"></div>
                  <div><b>ผู้รับสินค้า (เซ็นชื่อพร้อมประทับตราบริษัท)</b></div>
                  <div className="text-[11px] text-slate-400">ได้รับสินค้าครบถ้วนถูกต้องแล้ว วันที่ ......../......../........</div>
                </div>
              </div>
            </div>
          )}

          {/* FORM 3: FREIGHT QUOTATION */}
          {formType === 'quotation' && (
            <div className="space-y-4 text-xs">
              <CompanyHeader titleTh="ใบเสนอราคาค่าขนส่ง" titleEn="FREIGHT QUOTATION" docNo={quote.quote_no} docDate={quote.date} />
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-300 p-3.5">
                <div><b>เสนอราคาแก่:</b> {v(quote.customer_name)}</div>
                <div><b>เรียน:</b> {v(quote.contact_name)}</div>
                <div><b>ยืนยันราคาภายใน:</b> {blankMode ? '......... วัน' : `${quote.valid_days} วัน`}</div>
                <div><b>เงื่อนไขการชำระเงิน:</b> {blankMode ? 'เครดิต ......... วันหลังวางบิล' : `เครดิต ${quote.credit_days} วันหลังวางบิล`}</div>
              </div>

              <table className="w-full border-collapse border border-slate-400">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="w-10 border border-slate-400 px-2 py-2 text-center">ที่</th>
                    <th className="border border-slate-400 px-2 py-2 text-left">เส้นทางขนส่ง (ต้นทาง – ปลายทาง)</th>
                    <th className="w-24 border border-slate-400 px-2 py-2 text-center">ระยะทางรวม</th>
                    <th className="w-28 border border-slate-400 px-2 py-2 text-right">อัตราค่าขนส่ง (บาท/เที่ยว)</th>
                  </tr>
                </thead>
                <tbody>
                  {blankMode ? (
                    [1, 2, 3, 4, 5].map((n) => (
                      <tr key={n} className="h-9">
                        <td className="border border-slate-400 px-2 text-center">{n}</td>
                        <td className="border border-slate-400 px-2"></td>
                        <td className="border border-slate-400 px-2"></td>
                        <td className="border border-slate-400 px-2"></td>
                      </tr>
                    ))
                  ) : (
                    routes.map((r, idx) => (
                      <tr key={r.id}>
                        <td className="border border-slate-400 px-2 py-1.5 text-center">{idx + 1}</td>
                        <td className="border border-slate-400 px-2 py-1.5 font-medium">{r.route_name} ({r.origin} – {r.destination})</td>
                        <td className="border border-slate-400 px-2 py-1.5 text-center">{Number(r.empty_km) + Number(r.loaded_km)} กม.</td>
                        <td className="border border-slate-400 px-2 py-1.5 text-right font-bold">฿{fmtMoney(r.base_freight_price)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>

              <div className="rounded-lg border border-slate-300 p-3">
                <div className="mb-1.5 font-bold text-slate-800">ตารางปรับเรทค่าน้ำมัน (อ้างอิงราคาดีเซล ปตท. กทม.–ปริมณฑล)</div>
                <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                  {fuelRates.map((fr) => (
                    <div key={fr.id} className="rounded bg-slate-50 px-2 py-1">
                      ดีเซล {fr.min_price.toFixed(2)}–{fr.max_price.toFixed(2)} บ.: <b>+{fr.surcharge_percent}%</b>
                    </div>
                  ))}
                </div>
                <div className="mt-2 text-[11px] text-slate-600"><b>เงื่อนไขเพิ่มเติม:</b> {quote.note}</div>
              </div>

              <div className="mt-10 grid grid-cols-2 gap-8 pt-6 text-center">
                <div><div className="mx-auto mb-1 w-44 border-b border-slate-400 pt-10"></div><b>ผู้เสนอราคา ({company.company_name})</b></div>
                <div><div className="mx-auto mb-1 w-44 border-b border-slate-400 pt-10"></div><b>ผู้อนุมัติสั่งจ้าง (ลูกค้าเซ็นยืนยัน)</b></div>
              </div>
            </div>
          )}

          {/* FORM 4: CASH ADVANCE VOUCHER */}
          {formType === 'voucher' && (
            <div className="space-y-4 text-xs">
              <CompanyHeader titleTh="ใบเบิกเงินล่วงหน้า / เงินสำรองจ่าย" titleEn="CASH ADVANCE / PAYMENT VOUCHER" docNo={voucher.voucher_no} docDate={voucher.date} />
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-300 p-4 text-sm">
                <div><b>ผู้ขอเบิก (คนขับ):</b> {v(driver.name)}</div>
                <div><b>เลขบัตรประชาชน:</b> {v(driver.id_card_no)}</div>
                <div><b>ประเภทการเบิก:</b> {v(voucher.category)}</div>
                <div><b>เลขบัญชีรับโอน:</b> {v(driver.bank_account)}</div>
              </div>

              <table className="w-full border-collapse border border-slate-400 text-sm">
                <thead className="bg-slate-100 text-xs">
                  <tr>
                    <th className="border border-slate-400 px-3 py-2 text-left">รายการขอเบิกเงิน</th>
                    <th className="w-36 border border-slate-400 px-3 py-2 text-right">จำนวนเงิน (บาท)</th>
                  </tr>
                </thead>
                <tbody>
                  {blankMode ? (
                    [1, 2, 3].map((n) => (
                      <tr key={n} className="h-10">
                        <td className="border border-slate-400 px-3"></td>
                        <td className="border border-slate-400 px-3"></td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td className="border border-slate-400 px-3 py-4">{voucher.category} — {voucher.detail}</td>
                      <td className="border border-slate-400 px-3 py-4 text-right font-bold">฿{fmtMoney(voucher.amount)}</td>
                    </tr>
                  )}
                  <tr className="bg-slate-50 font-bold">
                    <td className="border border-slate-400 px-3 py-2">
                      ยอดเงินสุทธิ (ตัวอักษร): ({blankMode ? '.......................................................................' : thaiBahtText(voucher.amount)})
                    </td>
                    <td className="border border-slate-400 px-3 py-2 text-right text-base text-blue-800">
                      {blankMode ? '....................' : `฿${fmtMoney(voucher.amount)}`}
                    </td>
                  </tr>
                </tbody>
              </table>

              <p className="text-[11px] text-slate-500">
                * ข้าพเจ้าขอรับรองว่าได้รับเงินตามจำนวนข้างต้นเรียบร้อยแล้ว และยินยอมให้บริษัทหักยอดเบิกล่วงหน้าออกจากเงินเดือน/ค่าเที่ยวในงวดประจำเดือน หรือนำใบเสร็จตัวจริงมาเคลียร์ภายใน 3 วัน
              </p>

              <div className="mt-10 grid grid-cols-3 gap-6 pt-6 text-center">
                <div><div className="mx-auto mb-1 w-40 border-b border-slate-400 pt-10"></div><b>ผู้ขอเบิก / ผู้รับเงิน ({v(driver.name, '....................')})</b></div>
                <div><div className="mx-auto mb-1 w-40 border-b border-slate-400 pt-10"></div><b>ผู้ตรวจสอบ (คนจัดรถ)</b></div>
                <div><div className="mx-auto mb-1 w-40 border-b border-slate-400 pt-10"></div><b>ผู้อนุมัติจ่าย (บัญชี/ผู้จัดการ)</b></div>
              </div>
            </div>
          )}

          {/* FORM 5: PRE-TRIP TRUCK SAFETY CHECKLIST */}
          {formType === 'safety' && (
            <div className="space-y-4 text-xs">
              <CompanyHeader titleTh="ใบตรวจสภาพรถหัวลากก่อนออกวิ่ง" titleEn="PRE-TRIP SAFETY INSPECTION CHECKLIST" docNo={`CHK-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`} docDate={new Date().toISOString().slice(0, 10)} />
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-300 p-3">
                <div><b>ทะเบียนหัวลาก / หางพ่วง:</b> {v(truck.plate_head, '....................')} / {v(truck.plate_tail, '....................')}</div>
                <div><b>รุ่นรถ / ประเภทหาง:</b> {v(truck.brand, '....................')} ({v(truck.trailer_type, '....................')})</div>
                <div><b>พนักงานขับรถ:</b> {v(driver.name, '............................')} (ใบขับขี่ {v(driver.license_type, '.......')})</div>
                <div><b>เลขไมล์ปัจจุบัน:</b> {blankMode ? '........................' : fmtMoney(truck.current_mileage)} กม.</div>
              </div>

              <table className="w-full border-collapse border border-slate-400">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="border border-slate-400 px-2.5 py-2 text-left">รายการตรวจเช็กความปลอดภัยก่อนออกปฏิบัติงาน</th>
                    <th className="w-16 border border-slate-400 px-2 py-2 text-center">ปกติ</th>
                    <th className="w-20 border border-slate-400 px-2 py-2 text-center">ชำรุด/แก้ไข</th>
                    <th className="w-36 border border-slate-400 px-2 py-2 text-left">หมายเหตุ</th>
                  </tr>
                </thead>
                <tbody>
                  {SAFETY_ITEMS.map((item) => (
                    <tr key={item}>
                      <td className="border border-slate-400 px-2.5 py-1.5">{item}</td>
                      <td className="border border-slate-400 text-center">[ &nbsp; ]</td>
                      <td className="border border-slate-400 text-center">[ &nbsp; ]</td>
                      <td className="border border-slate-400"></td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="mt-8 grid grid-cols-2 gap-8 pt-4 text-center">
                <div><div className="mx-auto mb-1 w-44 border-b border-slate-400 pt-8"></div><b>พนักงานขับรถ (ผู้ตรวจเช็ก)</b></div>
                <div><div className="mx-auto mb-1 w-44 border-b border-slate-400 pt-8"></div><b>เจ้าหน้าที่จัดรถ / จป. (ผู้รับรองปล่อยรถ)</b></div>
              </div>
            </div>
          )}

          {/* FORM 6: COMMERCIAL INVOICE (CUSTOMS) */}
          {formType === 'commercial_invoice' && (
            <div className="space-y-4 text-xs">
              <div className="border-b-2 border-slate-900 pb-3 text-center">
                <h2 className="text-xl font-extrabold tracking-wide text-slate-900">COMMERCIAL INVOICE</h2>
                <p className="text-[11px] text-slate-500">บัญชีราคาสินค้าสำหรับประกอบพิธีการศุลกากร (Export / Import)</p>
              </div>
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-300 p-3.5">
                <div><b>SHIPPER / EXPORTER:</b><br />{v(customs.shipper, '................................................................')}</div>
                <div className="text-right">
                  <div><b>INVOICE NO.:</b> {v(customs.inv_no, '............................')}</div>
                  <div><b>DATE:</b> {v(customs.date, '......../......../............')}</div>
                  <div><b>INCOTERM:</b> {v(customs.incoterm, '............................')}</div>
                </div>
                <div className="border-t border-slate-200 pt-2"><b>CONSIGNEE / IMPORTER:</b><br />{v(customs.consignee, '................................................................')}</div>
                <div className="border-t border-slate-200 pt-2 text-right">
                  <div><b>PORT OF LOADING:</b> {v(customs.pol, '............................')}</div>
                  <div><b>PORT OF DISCHARGE:</b> {v(customs.pod, '............................')}</div>
                  <div><b>VESSEL / FLIGHT:</b> {v(customs.vessel, '............................')}</div>
                </div>
              </div>
              <table className="w-full border-collapse border border-slate-400">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="border border-slate-400 px-2 py-2 text-left">DESCRIPTION OF GOODS</th>
                    <th className="w-24 border border-slate-400 px-2 py-2 text-center">HS CODE</th>
                    <th className="w-24 border border-slate-400 px-2 py-2 text-right">QTY</th>
                    <th className="w-24 border border-slate-400 px-2 py-2 text-right">UNIT ({blankMode ? '....' : customs.currency})</th>
                    <th className="w-28 border border-slate-400 px-2 py-2 text-right">AMOUNT ({blankMode ? '....' : customs.currency})</th>
                  </tr>
                </thead>
                <tbody>
                  {blankMode ? (
                    [1, 2, 3, 4].map((n) => (
                      <tr key={n} className="h-9">
                        <td className="border border-slate-400"></td><td className="border border-slate-400"></td><td className="border border-slate-400"></td><td className="border border-slate-400"></td><td className="border border-slate-400"></td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td className="border border-slate-400 px-2 py-4">{customs.description}</td>
                      <td className="border border-slate-400 px-2 py-4 text-center font-mono">{customs.hs_code}</td>
                      <td className="border border-slate-400 px-2 py-4 text-right">{fmtMoney(customs.qty)} {customs.unit}</td>
                      <td className="border border-slate-400 px-2 py-4 text-right">{fmtMoney(customs.unit_price)}</td>
                      <td className="border border-slate-400 px-2 py-4 text-right font-bold">{fmtMoney(customs.qty * customs.unit_price)}</td>
                    </tr>
                  )}
                  <tr className="bg-slate-50 font-bold">
                    <td colSpan={4} className="border border-slate-400 px-2 py-2 text-right">TOTAL ({blankMode ? '................' : customs.incoterm})</td>
                    <td className="border border-slate-400 px-2 py-2 text-right text-sm">{blankMode ? '' : `${customs.currency} ${fmtMoney(customs.qty * customs.unit_price)}`}</td>
                  </tr>
                </tbody>
              </table>
              <div className="pt-10 text-right">
                <div className="ml-auto w-56 border-b border-slate-400 pt-10"></div>
                <div className="mt-1 font-bold">AUTHORIZED SIGNATURE & COMPANY STAMP</div>
              </div>
            </div>
          )}

          {/* FORM 7: PACKING LIST (CUSTOMS) */}
          {formType === 'packing_list' && (
            <div className="space-y-4 text-xs">
              <div className="border-b-2 border-slate-900 pb-3 text-center">
                <h2 className="text-xl font-extrabold tracking-wide text-slate-900">PACKING LIST</h2>
                <p className="text-[11px] text-slate-500">บัญชีรายละเอียดการบรรจุหีบห่อ น้ำหนัก และปริมาตร (สำหรับพิธีการศุลกากร & VGM)</p>
              </div>
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-300 p-3.5">
                <div><b>SHIPPER:</b> {v(customs.shipper)}</div>
                <div className="text-right"><b>REF INVOICE NO.:</b> {v(customs.inv_no, '.......................')} | <b>DATE:</b> {v(customs.date, '...../...../.......')}</div>
                <div><b>CONSIGNEE:</b> {v(customs.consignee)}</div>
                <div className="text-right"><b>VESSEL / FLIGHT:</b> {v(customs.vessel, '............................')}</div>
              </div>
              <table className="w-full border-collapse border border-slate-400">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="border border-slate-400 px-2 py-2 text-left">MARKS & DESCRIPTION</th>
                    <th className="w-24 border border-slate-400 px-2 py-2 text-right">QUANTITY</th>
                    <th className="w-24 border border-slate-400 px-2 py-2 text-right">NET WT (KGS)</th>
                    <th className="w-24 border border-slate-400 px-2 py-2 text-right">GROSS WT (KGS)</th>
                    <th className="w-24 border border-slate-400 px-2 py-2 text-right">MEAS. (CBM)</th>
                  </tr>
                </thead>
                <tbody>
                  {blankMode ? (
                    [1, 2, 3, 4].map((n) => (
                      <tr key={n} className="h-9">
                        <td className="border border-slate-400"></td><td className="border border-slate-400"></td><td className="border border-slate-400"></td><td className="border border-slate-400"></td><td className="border border-slate-400"></td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td className="border border-slate-400 px-2 py-4">{customs.description}<div className="text-[11px] text-slate-500">HS CODE: {customs.hs_code}</div></td>
                      <td className="border border-slate-400 px-2 py-4 text-right">{fmtMoney(customs.qty)} {customs.unit}</td>
                      <td className="border border-slate-400 px-2 py-4 text-right">{fmtMoney(customs.net_weight)}</td>
                      <td className="border border-slate-400 px-2 py-4 text-right font-bold">{fmtMoney(customs.gross_weight)}</td>
                      <td className="border border-slate-400 px-2 py-4 text-right">{fmtNum(customs.cbm, 2)}</td>
                    </tr>
                  )}
                  <tr className="bg-slate-50 font-bold">
                    <td className="border border-slate-400 px-2 py-2 text-right">TOTAL</td>
                    <td className="border border-slate-400 px-2 py-2 text-right">{blankMode ? '' : `${fmtMoney(customs.qty)} ${customs.unit}`}</td>
                    <td className="border border-slate-400 px-2 py-2 text-right">{blankMode ? '' : `${fmtMoney(customs.net_weight)} KGS`}</td>
                    <td className="border border-slate-400 px-2 py-2 text-right">{blankMode ? '' : `${fmtMoney(customs.gross_weight)} KGS`}</td>
                    <td className="border border-slate-400 px-2 py-2 text-right">{blankMode ? '' : `${fmtNum(customs.cbm, 2)} CBM`}</td>
                  </tr>
                </tbody>
              </table>
              <div className="pt-10 text-right">
                <div className="ml-auto w-56 border-b border-slate-400 pt-10"></div>
                <div className="mt-1 font-bold">AUTHORIZED SIGNATURE & COMPANY STAMP</div>
              </div>
            </div>
          )}

          {/* FORM 8: POWER OF ATTORNEY (POA) */}
          {formType === 'poa' && (
            <div className="space-y-4 text-sm leading-relaxed">
              <div className="border-b-2 border-slate-900 pb-3 text-center">
                <h2 className="text-xl font-bold">หนังสือมอบอำนาจ (POWER OF ATTORNEY)</h2>
                <p className="text-xs text-slate-500">สำหรับดำเนินการพิธีการศุลกากร ตรวจปล่อยสินค้า รับใบ D/O และรับ–คืนตู้คอนเทนเนอร์</p>
              </div>
              <div className="text-right text-xs">
                <div>ทำที่: {v(poa.grantor_company, '................................................')}</div>
                <div>วันที่: {v(poa.date, '......../......../............')}</div>
              </div>
              <div className="space-y-3 rounded-xl border border-slate-300 p-5 text-xs leading-7">
                <p>
                  โดยหนังสือฉบับนี้ ข้าพเจ้า <b>{v(poa.grantor_company, '............................................................')}</b> โดย <b>{v(poa.grantor_rep, '................................................')}</b> ผู้มีอำนาจลงนามผูกพันบริษัท
                  ขอมอบอำนาจให้ <b>{v(poa.grantee_name, '............................................................')}</b> ถือบัตรประจำตัวประชาชนเลขที่ <b>{v(poa.grantee_id, '........................................')}</b> เป็นผู้รับมอบอำนาจดำเนินการแทนข้าพเจ้าในเรื่องดังต่อไปนี้:
                </p>
                <p className="rounded-lg bg-slate-50 p-3 font-medium">
                  <b>ขอบเขตอำนาจ:</b> {v(poa.purpose, '.......................................................................................................................................')} <br />
                  <b>เอกสารอ้างอิง (Booking / B/L / AWB):</b> {v(poa.ref_bl_booking, '............................................................')}
                </p>
                <p>
                  การใดที่ผู้รับมอบอำนาจได้กระทำไปภายใต้ขอบเขตแห่งหนังสือมอบอำนาจฉบับนี้ ให้ถือเสมือนหนึ่งว่าข้าพเจ้าได้กระทำด้วยตนเองทุกประการ เพื่อเป็นหลักฐานจึงได้ลงลายมือชื่อและประทับตราสำคัญของบริษัทไว้เป็นสำคัญต่อหน้าพยาน
                </p>
                <p className="text-[11px] text-slate-500">* แนบสำเนาหนังสือรับรองบริษัท (ไม่เกิน 6 เดือน) และสำเนาบัตรประชาชนของผู้มอบอำนาจและผู้รับมอบอำนาจพร้อมรับรองสำเนาถูกต้อง (ติดอากรแสตมป์ 10 / 30 บาทตามกฎหมาย)</p>
              </div>
              <div className="mt-10 grid grid-cols-2 gap-8 pt-4 text-center text-xs">
                <div><div className="mx-auto mb-1 w-48 border-b border-slate-400 pt-10"></div><b>ผู้มอบอำนาจ ({v(poa.grantor_rep, '........................')})</b><div className="text-[11px] text-slate-400">ประทับตราบริษัท</div></div>
                <div><div className="mx-auto mb-1 w-48 border-b border-slate-400 pt-10"></div><b>ผู้รับมอบอำนาจ ({v(poa.grantee_name, '........................')})</b></div>
                <div><div className="mx-auto mb-1 w-48 border-b border-slate-400 pt-8"></div><b>พยาน (1)</b></div>
                <div><div className="mx-auto mb-1 w-48 border-b border-slate-400 pt-8"></div><b>พยาน (2)</b></div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Full-Screen A4 Preview Modal */}
      {previewOpen && (
        <div className="fixed inset-0 z-50 flex flex-col bg-slate-900/80 p-4 backdrop-blur-xs">
          <div className="mx-auto mb-3 flex w-full max-w-4xl items-center justify-between rounded-xl bg-white px-5 py-3 shadow-lg">
            <span className="text-sm font-bold text-slate-800">👁️ พรีวิวเอกสาร A4 เต็มหน้ากระดาษ</span>
            <div className="flex items-center gap-2">
              <button onClick={handlePrintA4} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700">
                <Printer className="h-4 w-4" /> สั่งพิมพ์ A4 / Save PDF
              </button>
              <button onClick={handleDownloadHtml} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700">
                <Download className="h-4 w-4" /> ดาวน์โหลดไฟล์ (.html)
              </button>
              <button onClick={() => setPreviewOpen(false)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>
          <div className="mx-auto flex-1 w-full max-w-4xl overflow-y-auto rounded-xl bg-white p-8 shadow-2xl">
            <div dangerouslySetInnerHTML={{ __html: document.getElementById('printable-payslip')?.innerHTML || '' }} />
          </div>
        </div>
      )}
    </div>
  );
}
