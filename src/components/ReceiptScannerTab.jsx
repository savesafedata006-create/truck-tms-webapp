import React, { useState, useEffect, useCallback } from 'react';
import {
  Camera, ScanLine, Upload, Loader2, CheckCircle2, Trash2, Download, Eye, X, Link2, Check, Image as ImageIcon
} from 'lucide-react';
import { api, fmtMoney, fmtNum } from '../api.js';

const CATEGORIES = [
  'ค่าน้ำมัน',
  'ค่าทางด่วน',
  'ค่าผ่านท่า / ค่ายกตู้ / ใบฝาก',
  'ค่าซ่อมบำรุง / เปลี่ยนยาง',
  'ค่าล้างตู้ / ซ่อมตู้',
  'ค่าใช้จ่ายอื่นๆ'
];

function parseThaiReceiptText(text) {
  const clean = String(text || '');
  const lower = clean.toLowerCase();

  // 1. Auto-detect category & vendor
  let category = 'ค่าใช้จ่ายอื่นๆ';
  let vendor_name = '';
  if (/ปตท|ptt|บางจาก|bangchak|shell|เชลล์|esso|caltex|pt\s|ดีเซล|diesel/i.test(clean)) {
    category = 'ค่าน้ำมัน';
    if (/ปตท|ptt/i.test(clean)) vendor_name = 'สถานีบริการน้ำมัน ปตท. (PTT)';
    else if (/บางจาก|bangchak/i.test(clean)) vendor_name = 'สถานีบริการน้ำมัน บางจาก';
    else if (/เชลล์|shell/i.test(clean)) vendor_name = 'สถานีบริการน้ำมัน เชลล์';
    else vendor_name = 'ปั๊มน้ำมัน';
  } else if (/ทางด่วน|การทางพิเศษ|exat|m-flow|easy\s*pass|มอเตอร์เวย์|motorway|ด่าน/i.test(clean)) {
    category = 'ค่าทางด่วน';
    vendor_name = 'การทางพิเศษ / มอเตอร์เวย์';
  } else if (/ท่าเรือ|แหลมฉบัง|tips|hutchison|lcit|krc|eir|ยกตู้|ฝากตู้|depot|terminal/i.test(clean)) {
    category = 'ค่าผ่านท่า / ค่ายกตู้ / ใบฝาก';
    vendor_name = 'ท่าเรือ / ลานตู้คอนเทนเนอร์';
  } else if (/ยาง|ซ่อม|อะไหล่|อู่|เบรก|น้ำมันเครื่อง|service|tire/i.test(clean)) {
    category = 'ค่าซ่อมบำรุง / เปลี่ยนยาง';
    vendor_name = 'อู่ซ่อมรถ / ร้านยาง';
  }

  // 2. Extract 13-digit Thai Tax ID
  const taxMatch = clean.replace(/[- ]/g, '').match(/(0\d{12})/);
  const vendor_tax_id = taxMatch ? taxMatch[1] : '';

  // 3. Extract Total Amount (prioritize keywords like รวมทั้งสิ้น / สุทธิ / TOTAL / AMOUNT)
  let amount = 0;
  const totalKeywordMatch = clean.match(/(?:รวมทั้งสิ้น|ยอดสุทธิ|รวมเงิน|สุทธิ|total|net\s*amount|grand\s*total)[^\d]{0,18}([\d,]+\.\d{2})/i);
  if (totalKeywordMatch) {
    amount = parseFloat(totalKeywordMatch[1].replace(/,/g, ''));
  } else {
    const allDecimals = [...clean.matchAll(/([\d,]+\.\d{2})/g)]
      .map((m) => parseFloat(m[1].replace(/,/g, '')))
      .filter((n) => n > 0 && n < 500000);
    if (allDecimals.length > 0) {
      amount = Math.max(...allDecimals);
    }
  }

  // 4. Extract Liters (for fuel receipts)
  let liters = 0;
  const literMatch = clean.match(/(\d+(?:\.\d{1,3})?)\s*(?:ลิตร|ltr|litre|liter|l\b)/i);
  if (literMatch) {
    liters = parseFloat(literMatch[1]);
  }

  // 5. Extract Date (DD/MM/YYYY or DD-MM-YYYY, converting BE 25xx -> AD 20xx)
  let expense_date = new Date().toISOString().slice(0, 10);
  const dateMatch = clean.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/);
  if (dateMatch) {
    const dd = String(dateMatch[1]).padStart(2, '0');
    const mm = String(dateMatch[2]).padStart(2, '0');
    let yyyy = parseInt(dateMatch[3], 10);
    if (yyyy < 100) yyyy += 2000;
    if (yyyy > 2400) yyyy -= 543; // Buddhist Era -> Christian Era
    if (yyyy >= 2020 && yyyy <= 2035 && Number(mm) >= 1 && Number(mm) <= 12 && Number(dd) >= 1 && Number(dd) <= 31) {
      expense_date = `${yyyy}-${mm}-${dd}`;
    }
  }

  const is_tax_invoice = /ใบกำกับภาษี|tax\s*invoice|เลขประจำตัวผู้เสียภาษี/i.test(lower) ? 1 : 0;

  return { category, vendor_name, vendor_tax_id, amount, liters, expense_date, is_tax_invoice };
}

function compressImageFile(file, maxWidth = 1200) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = reject;
      img.src = ev.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function ReceiptScannerTab({ trucks = [], drivers = [], month = '', standalone = false }) {
  const [expenses, setExpenses] = useState([]);
  const [scanning, setScanning] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [previewImg, setPreviewImg] = useState('');
  const [viewReceipt, setViewReceipt] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [savedToast, setSavedToast] = useState('');

  const [form, setForm] = useState({
    expense_date: new Date().toISOString().slice(0, 10),
    category: 'ค่าน้ำมัน',
    vendor_name: '',
    vendor_tax_id: '',
    amount: '',
    liters: '',
    truck_id: trucks[0]?.id ? String(trucks[0].id) : '',
    driver_id: drivers[0]?.id ? String(drivers[0].id) : '',
    is_tax_invoice: true,
    ocr_raw_text: '',
    notes: ''
  });

  const loadExpenses = useCallback(async () => {
    if (standalone) return;
    const q = month ? `?month=${encodeURIComponent(month)}` : '';
    const rows = await api(`/api/expenses${q}`);
    setExpenses(rows);
  }, [month, standalone]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  const handleFileSelected = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSavedToast('');
    try {
      const base64 = await compressImageFile(file);
      setPreviewImg(base64);
      setScanning(true);
      setOcrProgress(5);

      const { createWorker } = await import('tesseract.js');
      const worker = await createWorker('tha+eng', 1, {
        logger: (m) => {
          if (m.status === 'recognizing text' && typeof m.progress === 'number') {
            setOcrProgress(Math.max(10, Math.round(m.progress * 100)));
          }
        }
      });
      const { data: { text } } = await worker.recognize(base64);
      await worker.terminate();

      const parsed = parseThaiReceiptText(text);
      setForm((f) => ({
        ...f,
        expense_date: parsed.expense_date || f.expense_date,
        category: parsed.category || f.category,
        vendor_name: parsed.vendor_name || f.vendor_name,
        vendor_tax_id: parsed.vendor_tax_id || f.vendor_tax_id,
        amount: parsed.amount || f.amount,
        liters: parsed.liters || f.liters,
        is_tax_invoice: parsed.is_tax_invoice === 1,
        ocr_raw_text: text
      }));
    } catch (err) {
      alert('สแกนรูปไม่สำเร็จ (สามารถกรอกยอดเองและบันทึกรูปบิลเก็บไว้ได้): ' + err.message);
    } finally {
      setScanning(false);
      setOcrProgress(0);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    await api('/api/expenses', {
      method: 'POST',
      body: JSON.stringify({
        ...form,
        image_base64: previewImg
      })
    });
    setPreviewImg('');
    setForm((f) => ({
      ...f,
      vendor_name: '',
      vendor_tax_id: '',
      amount: '',
      liters: '',
      ocr_raw_text: '',
      notes: ''
    }));
    setSavedToast('บันทึกบิลและเก็บรูปถ่ายลงฐานข้อมูลเรียบร้อยแล้ว!');
    setTimeout(() => setSavedToast(''), 3000);
    loadExpenses();
  };

  const deleteExpense = async (id) => {
    if (!confirm('ยืนยันลบบิลค่าใช้จ่ายนี้?')) return;
    await api(`/api/expenses/${id}`, { method: 'DELETE' });
    loadExpenses();
  };

  const copyScanLink = async () => {
    const url = `${window.location.origin}/?scan=bill`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      alert(url);
    }
  };

  const totalAmount = expenses.reduce((s, r) => s + Number(r.amount || 0), 0);
  const taxInvoiceCount = expenses.filter((r) => r.is_tax_invoice).length;

  return (
    <div className={standalone ? 'min-h-screen bg-slate-100 p-4' : 'space-y-6'}>
      <div className={standalone ? 'mx-auto max-w-xl space-y-4' : 'space-y-6'}>
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-800">สแกนบิลด้วยมือถือ & บันทึกค่าใช้จ่าย (Receipt OCR)</h2>
            <p className="text-sm text-slate-500">
              ถ่ายรูปบิลน้ำมัน, ทางด่วน, ใบฝาก/ค่ายกตู้, อู่ซ่อม — ระบบ OCR อ่านยอดเงิน/ลิตร/วันที่ให้อัตโนมัติและเก็บรูปบิลตัวจริงถาวร
            </p>
          </div>
          {!standalone && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={copyScanLink}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#06C755] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#05b34c]"
              >
                {copiedLink ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
                {copiedLink ? 'ก็อปปี้ลิงก์แล้ว! ส่งให้คนขับถ่ายบิลได้เลย' : 'ลิงก์มือถือถ่ายบิลส่งออฟฟิศ'}
              </button>
              <a
                href={`/api/export/expenses?month=${encodeURIComponent(month || 'all')}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Download className="h-4 w-4" /> Export บิลค่าใช้จ่าย (Excel)
              </a>
            </div>
          )}
        </div>

        {/* Scanner + Form Card */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Camera / Upload + Preview */}
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
            <h3 className="flex items-center gap-2 font-bold text-slate-800">
              <Camera className="h-5 w-5 text-blue-600" />
              1. ถ่ายรูปบิลด้วยมือถือ หรือเลือกรูปบิล
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-blue-400 bg-blue-50/50 p-4 text-center transition hover:bg-blue-50">
                <Camera className="h-7 w-7 text-blue-600" />
                <span className="text-xs font-bold text-blue-800">เปิดกล้องถ่ายบิล (มือถือ)</span>
                <input type="file" accept="image/*" capture="environment" onChange={handleFileSelected} className="hidden" />
              </label>

              <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-4 text-center transition hover:bg-slate-100">
                <Upload className="h-7 w-7 text-slate-600" />
                <span className="text-xs font-bold text-slate-700">เลือกรูปบิลจากเครื่อง</span>
                <input type="file" accept="image/*" onChange={handleFileSelected} className="hidden" />
              </label>
            </div>

            {scanning && (
              <div className="space-y-2 rounded-xl border border-blue-200 bg-blue-50 p-3.5">
                <div className="flex items-center gap-2 text-xs font-bold text-blue-800">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  กำลังสแกนอ่านตัวอักษรไทย/อังกฤษจากบิล (OCR)... {ocrProgress}%
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-blue-200">
                  <div className="h-full bg-blue-600 transition-all" style={{ width: `${ocrProgress}%` }} />
                </div>
              </div>
            )}

            {previewImg ? (
              <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
                <img src={previewImg} alt="Receipt Preview" className="mx-auto max-h-72 object-contain" />
                <button
                  type="button"
                  onClick={() => setPreviewImg('')}
                  className="absolute right-2 top-2 rounded-full bg-slate-900/80 p-1 text-white hover:bg-rose-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="flex h-44 flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-400">
                <ScanLine className="mb-2 h-8 w-8 text-slate-300" />
                รูปบิลที่ถ่ายจะแสดงที่นี่ พร้อมอ่านยอดเงินอัตโนมัติ
              </div>
            )}
          </div>

          {/* Right: Parsed Data Form */}
          <form onSubmit={handleSave} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm text-sm lg:col-span-7">
            <h3 className="font-bold text-slate-800">2. ตรวจสอบข้อมูลที่ดึงได้จากบิล & บันทึกเก็บถาวร</h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs text-slate-600">วันที่ในบิล *</label>
                <input type="date" required value={form.expense_date} onChange={(e) => setForm({ ...form, expense_date: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">หมวดหมู่ค่าใช้จ่าย *</label>
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-medium">
                  {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-blue-700">ยอดเงินรวม (บาท) *</label>
                <input type="number" step="0.01" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  placeholder="0.00" className="w-full rounded-lg border border-blue-400 bg-blue-50/40 px-3 py-2 text-base font-bold text-blue-900" />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-600">จำนวนลิตร (กรณีบิลน้ำมัน)</label>
                <input type="number" step="0.01" value={form.liters} onChange={(e) => setForm({ ...form, liters: e.target.value })}
                  placeholder="0.00" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-600">เลขผู้เสียภาษีร้านค้า (13 หลัก)</label>
                <input value={form.vendor_tax_id} onChange={(e) => setForm({ ...form, vendor_tax_id: e.target.value })}
                  placeholder="0105..." className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs text-slate-600">ชื่อร้านค้า / ปั๊มน้ำมัน / อู่ซ่อม / ท่าเรือ</label>
                <input value={form.vendor_name} onChange={(e) => setForm({ ...form, vendor_name: e.target.value })}
                  placeholder="เช่น ปตท. กม.45 ชลบุรี / ลานทิพย์..." className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              {!standalone && (
                <>
                  <div>
                    <label className="mb-1 block text-xs text-slate-600">ทะเบียนรถ</label>
                    <select value={form.truck_id} onChange={(e) => setForm({ ...form, truck_id: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-2">
                      <option value="">-- ไม่ระบุรถ --</option>
                      {trucks.map((t) => <option key={t.id} value={t.id}>{t.plate_head}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-slate-600">คนขับผู้เบิก/จ่าย</label>
                    <select value={form.driver_id} onChange={(e) => setForm({ ...form, driver_id: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-2">
                      <option value="">-- ไม่ระบุคนขับ --</option>
                      {drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                    </select>
                  </div>
                </>
              )}
              <div className="flex items-end pb-1">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-emerald-800">
                  <input type="checkbox" checked={!!form.is_tax_invoice} onChange={(e) => setForm({ ...form, is_tax_invoice: e.target.checked })}
                    className="h-4 w-4 rounded text-emerald-600" />
                  บิลออกในนามบริษัท (ลงรายจ่ายภาษีได้)
                </label>
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs text-slate-600">หมายเหตุเพิ่มเติม</label>
                <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="เช่น ค่ายกตู้เปล่า ใบงาน JOB-..." className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
            </div>

            {savedToast && (
              <div className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" /> {savedToast}
              </div>
            )}

            <button type="submit" disabled={scanning} className="w-full rounded-xl bg-blue-600 py-3 text-sm font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50">
              บันทึกบิลค่าใช้จ่าย & เก็บรูปถ่ายลงระบบ
            </button>
          </form>
        </div>

        {/* Expense Archive Table (Admin Mode) */}
        {!standalone && (
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-slate-800">
                คลังบิลค่าใช้จ่ายที่สแกนเก็บไว้ ({expenses.length} บิล • รวม ฿{fmtMoney(totalAmount)})
              </h3>
              <span className="text-xs text-emerald-700">
                บิลออกชื่อบริษัทลงภาษีได้: <b>{taxInvoiceCount}/{expenses.length} บิล</b>
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">วันที่ / หมวดหมู่</th>
                    <th className="px-3 py-2.5">ร้านค้า / เลขผู้เสียภาษี</th>
                    <th className="px-3 py-2.5">รถ & คนขับ</th>
                    <th className="px-3 py-2.5 text-right">ยอดเงิน / ลิตร</th>
                    <th className="px-3 py-2.5 text-center">ลงภาษีได้</th>
                    <th className="px-3 py-2.5 text-center">รูปบิล / ลบ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {expenses.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2.5">
                        <div className="font-bold text-slate-800">{r.expense_date}</div>
                        <span className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">{r.category}</span>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-medium text-slate-800">{r.vendor_name || '-'}</div>
                        <div className="text-slate-400">Tax ID: {r.vendor_tax_id || '-'}</div>
                        {r.notes && <div className="text-amber-700">{r.notes}</div>}
                      </td>
                      <td className="px-3 py-2.5">
                        <div>{r.plate_head || '-'}</div>
                        <div className="text-slate-500">{r.driver_name || '-'}</div>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <div className="text-sm font-bold text-slate-900">฿{fmtMoney(r.amount)}</div>
                        {r.liters > 0 && <div className="text-amber-600">{fmtNum(r.liters, 2)} ลิตร</div>}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${r.is_tax_invoice ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                          {r.is_tax_invoice ? 'ใบกำกับชื่อบริษัท' : 'บิลเงินสด'}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          {r.receipt_image ? (
                            <button onClick={() => setViewReceipt(r)} className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-1 text-blue-700 hover:bg-blue-100">
                              <Eye className="h-3.5 w-3.5" /> ดูรูปบิล
                            </button>
                          ) : (
                            <span className="text-slate-300"><ImageIcon className="h-4 w-4" /></span>
                          )}
                          <button onClick={() => deleteExpense(r.id)} className="rounded p-1 text-slate-400 hover:text-rose-600">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {expenses.length === 0 && (
                    <tr><td colSpan={6} className="py-8 text-center text-slate-400">ยังไม่มีรายการบิลค่าใช้จ่ายในงวดนี้ ลองถ่ายรูปหรืออัปโหลดรูปบิลด้านบนได้เลยครับ</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* View Saved Receipt Image Modal */}
        {viewReceipt && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4">
            <div className="max-h-[90vh] w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
                <div className="text-sm font-bold text-slate-800">
                  รูปบิล: {viewReceipt.vendor_name || viewReceipt.category} (฿{fmtMoney(viewReceipt.amount)})
                </div>
                <button onClick={() => setViewReceipt(null)} className="rounded p-1 text-slate-400 hover:bg-slate-100"><X className="h-5 w-5" /></button>
              </div>
              <div className="max-h-[75vh] overflow-y-auto bg-slate-900 p-4 text-center">
                <img src={viewReceipt.receipt_image} alt="Saved Receipt" className="mx-auto max-h-[70vh] rounded object-contain" />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
