import React, { useState, useEffect, useCallback } from 'react';
import {
  FileSignature, Plus, Printer, CheckCircle2, Clock, Trash2, X, ShieldCheck
} from 'lucide-react';
import { api, fmtMoney, thaiBahtText, printOfficialA4 } from '../api.js';

const AGREEMENT_TYPES = [
  'หนังสือรับสภาพหนี้และยินยอมให้หักค่าจ้าง (ทำของ/รถ/อุปกรณ์เสียหาย)',
  'หนังสือสัญญาขอเบิกเงินล่วงหน้า (Cash Advance)',
  'สัญญาเงินประกันการทำงานและประกันสินค้า (ม.10)'
];

export default function DriverAgreementsTab({ drivers }) {
  const [agreements, setAgreements] = useState([]);
  const [company, setCompany] = useState({});
  const [filterDriverId, setFilterDriverId] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState(null);

  const [form, setForm] = useState({
    agreement_type: AGREEMENT_TYPES[0],
    agreement_date: new Date().toISOString().slice(0, 10),
    driver_id: drivers[0]?.id ? String(drivers[0].id) : '',
    total_amount: 3000,
    installment_count: 3,
    installment_amount: 1000,
    incident_detail: '',
    ref_job_no: '',
    witness_1: 'เจ้าหน้าที่จัดรถ',
    witness_2: 'เจ้าหน้าที่ฝ่ายบัญชี'
  });

  const loadData = useCallback(async () => {
    const q = filterDriverId ? `?driver_id=${filterDriverId}` : '';
    const [agRes, compRes] = await Promise.all([
      api(`/api/agreements${q}`),
      api('/api/company')
    ]);
    setAgreements(agRes);
    setCompany(compRes);
  }, [filterDriverId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAmountOrCountChange = (patch) => {
    setForm((f) => {
      const next = { ...f, ...patch };
      const tot = Number(next.total_amount || 0);
      const cnt = Math.max(1, parseInt(next.installment_count || 1, 10));
      next.installment_amount = Math.ceil(tot / cnt);
      return next;
    });
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.driver_id) return alert('กรุณาเลือกพนักงานขับรถ');
    const created = await api('/api/agreements', { method: 'POST', body: JSON.stringify(form) });
    setModalOpen(false);
    await loadData();
    const list = await api('/api/agreements');
    const found = list.find((x) => x.id === created.id);
    if (found) setPreviewDoc(found);
  };

  const toggleSign = async (id) => {
    await api(`/api/agreements/${id}/sign`, { method: 'PATCH' });
    loadData();
  };

  const handleDelete = async (id, docNo) => {
    if (!confirm(`ยืนยันลบเอกสารสัญญา ${docNo} ?`)) return;
    await api(`/api/agreements/${id}`, { method: 'DELETE' });
    loadData();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-800">สัญญา & บันทึกการหักเงิน พขร. (Legal HR Agreements)</h2>
          <p className="text-sm text-slate-500">
            ร่างหนังสือยินยอมหักค่าจ้าง (ม.76), สัญญาเบิกล่วงหน้า และสัญญาเงินประกันสินค้า (ม.10) พร้อมเก็บประวัติว่าใครเซ็นอะไรไปแล้วบ้าง
          </p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" /> ออกสัญญา / หนังสือยินยอมใหม่
        </button>
      </div>

      {/* Legal Reminder Strip */}
      <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-950">
        <div className="flex items-start gap-2">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div>
            <b>ข้อควรปฏิบัติตามกฎหมายแรงงาน (พ.ร.บ. คุ้มครองแรงงาน ม.76 & ม.10):</b> ทุกครั้งที่มีการเบิกเงินล่วงหน้า, หักค่าเสียหายสินค้า/อุปกรณ์ หรือหักเงินประกันการทำงาน <b>ต้องให้คนขับลงนามยินยอมเป็นลายลักษณ์อักษรต่อหน้าพยาน 2 คน</b> และเก็บเอกสารฉบับจริงเข้าแฟ้มประวัติคู่กับข้อมูลในระบบนี้เสมอ
          </div>
        </div>
      </div>

      {/* Filter + Archive Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-slate-800">ประวัติเอกสารสัญญาและหนังสือยินยอมที่ออกไปแล้ว ({agreements.length} ฉบับ)</h3>
          <select
            value={filterDriverId}
            onChange={(e) => setFilterDriverId(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium"
          >
            <option value="">แสดงประวัติคนขับทุกคน</option>
            {drivers.map((d) => <option key={d.id} value={d.id}>เฉพาะ {d.name}</option>)}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-3 py-2.5">เลขที่สัญญา / วันที่</th>
                <th className="px-3 py-2.5">พนักงานขับรถ</th>
                <th className="px-3 py-2.5">ประเภทข้อตกลง & รายละเอียด</th>
                <th className="px-3 py-2.5 text-right">ยอดเงิน / แผนผ่อนหัก</th>
                <th className="px-3 py-2.5 text-center">สถานะการลงนาม</th>
                <th className="px-3 py-2.5 text-center">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {agreements.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50">
                  <td className="px-3 py-3">
                    <div className="font-mono font-bold text-slate-900">{a.doc_no}</div>
                    <div className="text-slate-500">{a.agreement_date}</div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="font-bold text-slate-800">{a.driver_name}</div>
                    <div className="text-slate-400">ปชช: {a.driver_id_card || '-'}</div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="font-semibold text-blue-800">{a.agreement_type}</div>
                    <div className="text-slate-600">{a.incident_detail || '-'}</div>
                    {a.ref_job_no && <div className="text-[11px] text-slate-400">อ้างอิงใบงาน: {a.ref_job_no}</div>}
                  </td>
                  <td className="px-3 py-3 text-right">
                    <div className="text-sm font-bold text-rose-700">฿{fmtMoney(a.total_amount)}</div>
                    <div className="text-slate-500">หัก ฿{fmtMoney(a.installment_amount)} × {a.installment_count} งวด</div>
                  </td>
                  <td className="px-3 py-3 text-center">
                    <button
                      onClick={() => toggleSign(a.id)}
                      title="คลิกเพื่อสลับสถานะการลงนาม"
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                        a.signed_status === 'ลงนามแล้ว'
                          ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200'
                          : 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                      }`}
                    >
                      {a.signed_status === 'ลงนามแล้ว' ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
                      {a.signed_status}
                    </button>
                    {a.signed_date && <div className="mt-0.5 text-[10px] text-slate-400">เซ็นเมื่อ {a.signed_date}</div>}
                  </td>
                  <td className="px-3 py-3 text-center">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        onClick={() => setPreviewDoc(a)}
                        className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 font-semibold text-blue-700 hover:bg-blue-100"
                      >
                        <Printer className="h-3.5 w-3.5" /> ดู/พิมพ์ A4
                      </button>
                      <button onClick={() => handleDelete(a.id, a.doc_no)} className="rounded p-1 text-slate-400 hover:text-rose-600">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {agreements.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    ยังไม่มีเอกสารสัญญาในระบบ — กดปุ่ม "+ ออกสัญญา / หนังสือยินยอมใหม่" เพื่อสร้างเอกสารฉบับแรก
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Agreement Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h3 className="flex items-center gap-2 text-lg font-bold text-slate-800">
                <FileSignature className="h-5 w-5 text-blue-600" />
                ออกสัญญา / หนังสือยินยอมหักเงิน พขร.
              </h3>
              <button onClick={() => setModalOpen(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4 p-6 text-sm">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">ประเภทเอกสารข้อตกลง *</label>
                <select value={form.agreement_type} onChange={(e) => setForm({ ...form, agreement_type: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-blue-50/40 px-3 py-2 font-semibold">
                  {AGREEMENT_TYPES.map((t) => <option key={t}>{t}</option>)}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">พนักงานขับรถ *</label>
                  <select required value={form.driver_id} onChange={(e) => setForm({ ...form, driver_id: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2">
                    <option value="">-- เลือกคนขับ --</option>
                    {drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-600">วันที่ทำสัญญา</label>
                  <input type="date" required value={form.agreement_date} onChange={(e) => setForm({ ...form, agreement_date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-600">อ้างอิงเลขใบงาน (ถ้ามี)</label>
                  <input value={form.ref_job_no} onChange={(e) => setForm({ ...form, ref_job_no: e.target.value })}
                    placeholder="JOB-..." className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 rounded-xl bg-slate-50 p-4">
                <div>
                  <label className="mb-1 block text-xs font-bold text-rose-700">ยอดเงินรวม (บาท) *</label>
                  <input type="number" required value={form.total_amount}
                    onChange={(e) => handleAmountOrCountChange({ total_amount: e.target.value })}
                    className="w-full rounded-lg border border-rose-300 bg-white px-3 py-2 font-bold" />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-600">แบ่งหักกี่งวด (เดือน)</label>
                  <input type="number" min="1" required value={form.installment_count}
                    onChange={(e) => handleAmountOrCountChange({ installment_count: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-600">หักงวดละ (บาท)</label>
                  <input type="number" required value={form.installment_amount}
                    onChange={(e) => setForm({ ...form, installment_amount: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold" />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">รายละเอียดเหตุการณ์ / ความเสียหาย / วัตถุประสงค์การเบิก *</label>
                <textarea rows={3} required value={form.incident_detail} onChange={(e) => setForm({ ...form, incident_detail: e.target.value })}
                  placeholder="ระบุข้อเท็จจริงให้ชัดเจน เช่น วันที่... เกิดเหตุ... สินค้า/อุปกรณ์เสียหายตามใบเสร็จแนบ เป็นเงิน..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-slate-600">พยานคนที่ 1</label>
                  <input value={form.witness_1} onChange={(e) => setForm({ ...form, witness_1: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-600">พยานคนที่ 2</label>
                  <input value={form.witness_2} onChange={(e) => setForm({ ...form, witness_2: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-slate-700">ยกเลิก</button>
                <button type="submit" className="rounded-lg bg-blue-600 px-6 py-2 font-semibold text-white hover:bg-blue-700">บันทึก & เปิดพิมพ์สัญญา A4</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Official Printable Legal Agreement A4 Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="no-print flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-3">
              <span className="text-sm font-bold text-slate-700">เอกสารสัญญาเลขที่ {previewDoc.doc_no} ({previewDoc.signed_status})</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => printOfficialA4(`${previewDoc.doc_no}_${previewDoc.driver_name}`)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <Printer className="h-4 w-4" /> สั่งพิมพ์ A4 / Save PDF
                </button>
                <button onClick={() => setPreviewDoc(null)} className="rounded p-1 text-slate-400 hover:bg-slate-200"><X className="h-5 w-5" /></button>
              </div>
            </div>

            <div id="printable-payslip" className="flex-1 overflow-y-auto bg-white p-10 text-xs leading-7 text-slate-900">
              <div className="border-b-2 border-slate-900 pb-3 text-center">
                <div className="text-base font-bold">{company.company_name || 'บริษัท ขนส่งรถหัวลาก จำกัด'}</div>
                <div className="text-[11px] text-slate-600">{company.address || '-'} | เลขผู้เสียภาษี {company.tax_id || '-'}</div>
                <h2 className="mt-2 text-lg font-extrabold text-slate-900">{previewDoc.agreement_type}</h2>
              </div>

              <div className="mt-4 flex justify-between text-xs">
                <div><b>เลขที่เอกสาร:</b> {previewDoc.doc_no}</div>
                <div><b>ทำที่:</b> สำนักงานบริษัท &nbsp;|&nbsp; <b>วันที่:</b> {previewDoc.agreement_date}</div>
              </div>

              <div className="mt-4 space-y-3 rounded-xl border border-slate-300 p-5">
                <p>
                  ข้าพเจ้า <b>{previewDoc.driver_name}</b> ถือบัตรประจำตัวประชาชนเลขที่ <b>{previewDoc.driver_id_card || '........................................'}</b>
                  ตำแหน่ง <b>พนักงานขับรถ (พขร.)</b> ของ <b>{company.company_name || 'บริษัทฯ'}</b> (ซึ่งต่อไปนี้เรียกว่า "ลูกจ้าง") ขอทำหนังสือข้อตกลงและให้ความยินยอมฉบับนี้ไว้แก่บริษัทฯ (ซึ่งต่อไปนี้เรียกว่า "นายจ้าง") ดังมีข้อความต่อไปนี้:
                </p>

                <p>
                  <b>ข้อ 1. ข้อเท็จจริงและมูลหนี้/รายการ:</b><br />
                  {previewDoc.incident_detail}
                  {previewDoc.ref_job_no ? ` (อ้างอิงเลขใบงาน: ${previewDoc.ref_job_no})` : ''}
                </p>

                <p>
                  <b>ข้อ 2. จำนวนเงินและเงื่อนไขการหักชำระคืน:</b><br />
                  ลูกจ้างตกลงยอมรับยอดเงินจำนวนทั้งสิ้น <b>{fmtMoney(previewDoc.total_amount)} บาท ({thaiBahtText(previewDoc.total_amount)})</b>
                  และให้ความยินยอมโดยสมัครใจตาม <b>พ.ร.บ. คุ้มครองแรงงาน พ.ศ. 2541 มาตรา 76</b> ให้นายจ้างหักเงินดังกล่าวจากเงินเดือนหรือค่าเที่ยวของลูกจ้าง
                  จำนวน <b>{previewDoc.installment_count} งวด</b> งวดละ <b>{fmtMoney(previewDoc.installment_amount)} บาท</b> จนกว่าจะครบถ้วนตามจำนวน
                </p>

                <p>
                  <b>ข้อ 3. กรณีพ้นสภาพการเป็นพนักงาน:</b><br />
                  หากลูกจ้างลาออกหรือพ้นสภาพพนักงานก่อนชำระครบถ้วน ลูกจ้างยินยอมให้นายจ้างหักยอดคงค้างจากค่าจ้างค้างจ่าย ค่าเที่ยว หรือเงินประกันการทำงานได้ทันที (และหากเป็นสัญญาเงินประกันการทำงานตามมาตรา 10 เมื่อพ้นสภาพโดยไม่มีความเสียหายค้างชำระ นายจ้างจะคืนเงินประกันภายใน 7 วัน)
                </p>

                <p>
                  ลูกจ้างได้อ่านและเข้าใจข้อความในหนังสือฉบับนี้โดยตลอดแล้วเห็นว่าถูกต้องตรงตามความประสงค์ทุกประการ จึงลงลายมือชื่อไว้เป็นหลักฐานต่อหน้าพยาน
                </p>
              </div>

              <div className="mt-10 grid grid-cols-2 gap-10 pt-4 text-center">
                <div>
                  <div className="mx-auto mb-1 w-48 border-b border-slate-500 pt-10"></div>
                  <div><b>ลงชื่อผู้ให้ความยินยอม / ลูกจ้าง</b></div>
                  <div>({previewDoc.driver_name})</div>
                </div>
                <div>
                  <div className="mx-auto mb-1 w-48 border-b border-slate-500 pt-10"></div>
                  <div><b>ลงชื่อนายจ้าง / ผู้มีอำนาจอนุมัติ</b></div>
                  <div>({company.company_name || 'ผู้จัดการ/กรรมการ'})</div>
                </div>
                <div>
                  <div className="mx-auto mb-1 w-48 border-b border-slate-500 pt-8"></div>
                  <div><b>ลงชื่อพยาน (1)</b></div>
                  <div>({previewDoc.witness_1 || '....................................'})</div>
                </div>
                <div>
                  <div className="mx-auto mb-1 w-48 border-b border-slate-500 pt-8"></div>
                  <div><b>ลงชื่อพยาน (2)</b></div>
                  <div>({previewDoc.witness_2 || '....................................'})</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
