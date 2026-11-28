import React, { useState, useEffect, useCallback } from 'react';
import {
  Award, Download, Plus, Trash2, ShieldAlert, Printer, X, CheckCircle2
} from 'lucide-react';
import { api, fmtMoney, fmtNum, printOfficialA4 } from '../api.js';

const WARNING_LEVELS = [
  'บันทึกพฤติกรรม / ตักเตือนด้วยวาจา',
  'หนังสือตักเตือนครั้งที่ 1 (ลายลักษณ์อักษร — มีผล 1 ปี)',
  'หนังสือตักเตือนครั้งที่ 2 (ขั้นเด็ดขาด / พักงาน)',
  'พิจารณาเลิกจ้าง (กระทำผิดซ้ำหนังสือตักเตือน)',
  'บันทึกชมเชย / รางวัลดีเด่น'
];

const INCIDENT_PRESETS = [
  { label: 'ขับเร็วเกิน GPS (>80 กม./ชม.)', delta: -5, rule: 'ข้อบังคับความปลอดภัยด้านความเร็วรถบรรทุกและกฎหมายกรมการขนส่งฯ' },
  { label: 'ไม่รูดใบขับขี่ / ขับเกิน 4 ชม. ไม่พัก', delta: -5, rule: 'พ.ร.บ. ขนส่งทางบก เรื่องการใช้เครื่องบันทึกข้อมูลการเดินทาง (GPS)' },
  { label: 'จอดติดเครื่องทิ้งไว้นาน (Idling) / น้ำมันเกินเกณฑ์', delta: -5, rule: 'ระเบียบการประหยัดพลังงานและการใช้น้ำมันเชื้อเพลิงของบริษัท' },
  { label: 'เข้าโหลด / ส่งสินค้าสายกว่ากำหนด / ไม่แจ้งล่วงหน้า', delta: -5, rule: 'ระเบียบวินัยการตรงต่อเวลาและการประสานงานจัดรถ' },
  { label: 'ดื่มสุรา / สารเสพติดขณะปฏิบัติหน้าที่ (ผิดร้ายแรง)', delta: -25, rule: 'ข้อบังคับความปลอดภัยร้ายแรง (เลิกจ้างได้ทันทีตาม ม.119)' },
  { label: 'อุบัติเหตุ / เฉี่ยวชน / สินค้าเสียหายจากความประมาท', delta: -15, rule: 'ระเบียบความปลอดภัยและการดูแลทรัพย์สินบริษัท/ลูกค้า' },
  { label: 'ลูกค้าร้องเรียนมารยาท / ฝ่าฝืนกฎเซฟตี้โรงงาน', delta: -10, rule: 'ระเบียบปฏิบัติการเข้าพื้นที่โรงงานลูกค้าและท่าเรือ' },
  { label: 'ลูกค้าชมเชย / ช่วยวิ่งงานด่วนแทนเพื่อน / ประหยัดน้ำมันดีเด่น', delta: +5, rule: 'เกณฑ์พิจารณาโบนัสและเบี้ยขยันประจำเดือน' }
];

export default function DriverKpiTab({ drivers, month }) {
  const [scope, setScope] = useState('month'); // 'month' | 'all'
  const [kpiList, setKpiList] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [company, setCompany] = useState({});
  const [printWarning, setPrintWarning] = useState(null);

  const [incForm, setIncForm] = useState({
    driver_id: drivers[0]?.id ? String(drivers[0].id) : '',
    incident_date: new Date().toISOString().slice(0, 10),
    warning_level: WARNING_LEVELS[0],
    category: INCIDENT_PRESETS[0].label,
    score_delta: INCIDENT_PRESETS[0].delta,
    location: '',
    rule_violated: INCIDENT_PRESETS[0].rule,
    description: ''
  });

  const activePeriod = scope === 'all' ? 'all' : month;

  const loadData = useCallback(async () => {
    const [kpiRes, incRes, compRes] = await Promise.all([
      api(`/api/kpi/drivers?month=${encodeURIComponent(activePeriod)}`),
      api('/api/incidents'),
      api('/api/company')
    ]);
    setKpiList(kpiRes);
    setIncidents(incRes);
    setCompany(compRes);
  }, [activePeriod]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handlePresetChange = (label) => {
    const found = INCIDENT_PRESETS.find((p) => p.label === label);
    setIncForm((f) => ({
      ...f,
      category: label,
      score_delta: found ? found.delta : f.score_delta,
      rule_violated: found ? found.rule : f.rule_violated,
      warning_level: found && found.delta > 0 ? WARNING_LEVELS[4] : f.warning_level
    }));
  };

  const addIncident = async (e) => {
    e.preventDefault();
    if (!incForm.driver_id) return alert('กรุณาเลือกคนขับ');
    await api('/api/incidents', { method: 'POST', body: JSON.stringify(incForm) });
    setIncForm((f) => ({ ...f, description: '', location: '' }));
    loadData();
  };

  const updateSignStatus = async (inc) => {
    const next = inc.signed_status === 'ลงนามรับทราบแล้ว'
      ? 'อ่านให้ฟังต่อหน้าพยาน 2 คน (พขร. ไม่ยอมเซ็น)'
      : 'ลงนามรับทราบแล้ว';
    await api(`/api/incidents/${inc.id}/sign`, { method: 'PATCH', body: JSON.stringify({ signed_status: next }) });
    loadData();
  };

  const delIncident = async (id) => {
    if (!confirm('ยืนยันลบประวัติรายการนี้?')) return;
    await api(`/api/incidents/${id}`, { method: 'DELETE' });
    loadData();
  };

  const gradeBadge = (g) => {
    if (g === 'A') return 'bg-emerald-600 text-white';
    if (g === 'B') return 'bg-blue-600 text-white';
    if (g === 'C') return 'bg-amber-500 text-white';
    return 'bg-rose-600 text-white';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-800">สถิติผลงาน & ประเมิน KPI พนักงานขับรถ (Driver Scorecard)</h2>
          <p className="text-sm text-slate-500">
            คำนวณคะแนนเต็ม 100 อัตโนมัติจาก: คุมน้ำมัน (30) + ส่ง POD ตรงเวลา (25) + ดูแลอุปกรณ์รถ (20) + ความปลอดภัย/GPS (25)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
            <button
              onClick={() => setScope('month')}
              className={`rounded-md px-3 py-1.5 font-semibold ${scope === 'month' ? 'bg-blue-600 text-white' : 'text-slate-600'}`}
            >
              เฉพาะงวด {month}
            </button>
            <button
              onClick={() => setScope('all')}
              className={`rounded-md px-3 py-1.5 font-semibold ${scope === 'all' ? 'bg-blue-600 text-white' : 'text-slate-600'}`}
            >
              สถิติสะสมทั้งหมด
            </button>
          </div>
          <a
            href={`/api/export/kpi?month=${encodeURIComponent(activePeriod)}`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700"
          >
            <Download className="h-4 w-4" /> Export KPI (Excel)
          </a>
        </div>
      </div>

      {/* Leaderboard Cards */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3 text-center">อันดับ</th>
                <th className="px-4 py-3">พนักงานขับรถ</th>
                <th className="px-3 py-3 text-center">สถิติวิ่งงาน</th>
                <th className="px-3 py-3 text-right">รายรับที่ทำได้</th>
                <th className="px-3 py-3 text-center">น้ำมัน (30)</th>
                <th className="px-3 py-3 text-center">POD (25)</th>
                <th className="px-3 py-3 text-center">อุปกรณ์ (20)</th>
                <th className="px-3 py-3 text-center">GPS/ปลอดภัย (25)</th>
                <th className="px-4 py-3 text-center">คะแนนรวม / เกรด</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {kpiList.map((r, idx) => (
                <tr key={r.driver_id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 text-center">
                    <span className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                      idx === 0 ? 'bg-amber-400 text-slate-900' : 'bg-slate-100 text-slate-600'
                    }`}>
                      {idx + 1}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-bold text-slate-800">{r.driver_name} {r.nickname ? `(${r.nickname})` : ''}</div>
                    <div className="text-[11px] text-slate-500">{r.recommendation}</div>
                  </td>
                  <td className="px-3 py-3 text-center text-xs">
                    <div className="font-bold text-slate-800">{r.trips} เที่ยว</div>
                    <div className="text-slate-400">{fmtMoney(r.total_km)} กม.</div>
                  </td>
                  <td className="px-3 py-3 text-right text-xs">
                    <div className="font-bold text-blue-700">฿{fmtMoney(r.revenue_generated)}</div>
                    <div className={r.net_fuel_diff >= 0 ? 'text-emerald-600' : 'text-rose-600'}>
                      น้ำมัน {r.net_fuel_diff >= 0 ? `ประหยัด ${fmtNum(r.net_fuel_diff)}` : `เกิน ${fmtNum(Math.abs(r.net_fuel_diff))}`} ล.
                    </div>
                  </td>
                  <td className="px-3 py-3 text-center font-semibold text-amber-700">{r.fuel_score}</td>
                  <td className="px-3 py-3 text-center">
                    <div className="font-semibold text-blue-700">{r.pod_score}</div>
                    <div className="text-[10px] text-slate-400">({r.pod_rate}%)</div>
                  </td>
                  <td className="px-3 py-3 text-center">
                    <div className="font-semibold text-indigo-700">{r.equip_score}</div>
                    {r.equip_issues > 0 && <div className="text-[10px] text-rose-600">({r.equip_issues} ชิ้น)</div>}
                  </td>
                  <td className="px-3 py-3 text-center font-semibold text-emerald-700">{r.safety_score}</td>
                  <td className="px-4 py-3 text-center">
                    <div className="flex items-center justify-center gap-2">
                      <span className="text-lg font-extrabold text-slate-900">{r.total_score}</span>
                      <span className={`inline-flex h-7 w-7 items-center justify-center rounded-lg text-sm font-extrabold shadow-xs ${gradeBadge(r.grade)}`}>
                        {r.grade}
                      </span>
                    </div>
                    <div className="mx-auto mt-1 h-1.5 w-24 overflow-hidden rounded-full bg-slate-200">
                      <div
                        className={`h-full ${r.total_score >= 85 ? 'bg-emerald-500' : r.total_score >= 70 ? 'bg-blue-500' : r.total_score >= 55 ? 'bg-amber-500' : 'bg-rose-500'}`}
                        style={{ width: `${r.total_score}%` }}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Incident / GPS Violation / Praise Logger */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form onSubmit={addIncident} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm text-sm lg:col-span-5">
          <h3 className="flex items-center gap-2 font-bold text-slate-800">
            <ShieldAlert className="h-5 w-5 text-rose-600" />
            บันทึกพฤติกรรม / แจ้งเตือน GPS / คำชมเชย
          </h3>
          <p className="text-xs text-slate-500">คะแนนจะถูกนำไปบวก/หักในหมวด "ความปลอดภัย & วินัย GPS (25 คะแนน)" ทันที</p>

          <div>
            <label className="mb-1 block text-xs text-slate-600">พนักงานขับรถ *</label>
            <select required value={incForm.driver_id} onChange={(e) => setIncForm({ ...incForm, driver_id: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2">
              <option value="">-- เลือกคนขับ --</option>
              {drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs text-slate-600">วันที่เกิดเหตุ</label>
              <input type="date" required value={incForm.incident_date} onChange={(e) => setIncForm({ ...incForm, incident_date: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-600">คะแนน (+/-)</label>
              <input type="number" required value={incForm.score_delta} onChange={(e) => setIncForm({ ...incForm, score_delta: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-bold" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-rose-700">ระดับการลงโทษ / ออกหนังสือตักเตือน (ตาม พ.ร.บ. คุ้มครองแรงงาน ม.119)</label>
            <select value={incForm.warning_level} onChange={(e) => setIncForm({ ...incForm, warning_level: e.target.value })}
              className="w-full rounded-lg border border-rose-300 bg-rose-50/40 px-3 py-2 text-xs font-semibold text-slate-800">
              {WARNING_LEVELS.map((lv) => <option key={lv} value={lv}>{lv}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-600">หัวข้อพฤติกรรม / เหตุการณ์</label>
            <select value={incForm.category} onChange={(e) => handlePresetChange(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs">
              {INCIDENT_PRESETS.map((p) => (
                <option key={p.label} value={p.label}>{p.label} ({p.delta > 0 ? `+${p.delta}` : p.delta} คะแนน)</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs text-slate-600">สถานที่เกิดเหตุ / เส้นทาง</label>
              <input value={incForm.location} onChange={(e) => setIncForm({ ...incForm, location: e.target.value })}
                placeholder="เช่น มอเตอร์เวย์ กม.65 / ท่า B4" className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-600">ข้อบังคับที่ฝ่าฝืน</label>
              <input value={incForm.rule_violated} onChange={(e) => setIncForm({ ...incForm, rule_violated: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-600">รายละเอียดข้อเท็จจริง / หลักฐาน (เช่น ภาพ GPS, เวลาเกิดเหตุ)</label>
            <textarea rows={2} value={incForm.description} onChange={(e) => setIncForm({ ...incForm, description: e.target.value })}
              placeholder="เช่น GPS แจ้งความเร็ว 92 กม./ชม. เวลา 14:20 น. เกินกว่าเกณฑ์ที่บริษัทกำหนด..." className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </div>
          <button type="submit" className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 py-2.5 text-xs font-bold text-white hover:bg-slate-800">
            <Plus className="h-4 w-4" /> บันทึกพฤติกรรม & ออกเลขหนังสือตักเตือน
          </button>
        </form>

        {/* Recent Incidents & Official Warnings History */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
          <h3 className="mb-3 flex items-center gap-2 font-bold text-slate-800">
            <Award className="h-5 w-5 text-blue-600" />
            ทะเบียนประวัติพฤติกรรม & หนังสือตักเตือนย้อนหลัง ({incidents.length} รายการ)
          </h3>
          <div className="max-h-[420px] overflow-y-auto divide-y divide-slate-100 text-xs">
            {incidents.map((inc) => {
              const isFormalWarning = Boolean(inc.warning_doc_no);
              return (
              <div key={inc.id} className="flex flex-wrap items-start justify-between gap-2 py-3">
                <div className="space-y-0.5 flex-1 min-w-[220px]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-slate-800">{inc.driver_name}</span>
                    <span className="text-slate-400">• {inc.incident_date}</span>
                    {isFormalWarning && (
                      <span className="rounded bg-rose-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-rose-800">
                        {inc.warning_doc_no}
                      </span>
                    )}
                  </div>
                  <div className="font-semibold text-slate-700">{inc.warning_level || 'บันทึกพฤติกรรม'} — {inc.category}</div>
                  {inc.location && <div className="text-slate-500">สถานที่: {inc.location}</div>}
                  {inc.description && <div className="text-slate-500">{inc.description}</div>}
                  {inc.score_delta < 0 && (
                    <div className="pt-1 flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateSignStatus(inc)}
                        className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold ${
                          inc.signed_status?.includes('ลงนาม') ? 'bg-emerald-100 text-emerald-800' :
                          inc.signed_status?.includes('พยาน') ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        <CheckCircle2 className="h-3 w-3" /> {inc.signed_status || 'รอลงนามรับทราบ'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPrintWarning(inc)}
                        className="inline-flex items-center gap-1 rounded bg-blue-50 border border-blue-200 px-2 py-0.5 text-[10px] font-bold text-blue-700 hover:bg-blue-100"
                      >
                        <Printer className="h-3 w-3" /> พิมพ์หนังสือตักเตือน A4
                      </button>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className={`rounded-full px-2.5 py-0.5 font-bold ${
                    inc.score_delta >= 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                  }`}>
                    {inc.score_delta > 0 ? `+${inc.score_delta}` : inc.score_delta} คะแนน
                  </span>
                  <button onClick={() => delIncident(inc.id)} className="text-slate-400 hover:text-rose-600">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              );
            })}
            {incidents.length === 0 && (
              <div className="py-10 text-center text-slate-400">ยังไม่มีบันทึกเหตุการณ์/คำชมเชย — ทุกคนเริ่มต้นเต็ม 25 คะแนน</div>
            )}
          </div>
        </div>
      </div>

      {/* Official A4 Printable Legal Warning Letter Modal */}
      {printWarning && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b bg-slate-50 px-6 py-3">
              <div className="text-sm font-bold text-slate-800">
                หนังสือตักเตือนเป็นลายลักษณ์อักษร ({printWarning.warning_doc_no || `INC-${printWarning.id}`})
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => printOfficialA4(`หนังสือตักเตือน_${printWarning.driver_name}_${printWarning.incident_date}`)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <Printer className="h-4 w-4" /> พิมพ์ A4 / บันทึก PDF
                </button>
                <button onClick={() => setPrintWarning(null)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-200">
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div id="printable-payslip" className="flex-1 overflow-y-auto bg-white p-10 text-slate-900 text-sm leading-relaxed">
              <div className="border-b-2 border-slate-900 pb-4 flex justify-between items-start">
                <div>
                  <h2 className="text-lg font-extrabold">{company.company_name || 'บริษัท ทรัค ทีเอ็มเอส โลจิสติกส์ จำกัด'}</h2>
                  <p className="text-xs text-slate-600">{company.address || '-'}</p>
                  <p className="text-xs text-slate-600">โทร: {company.phone || '-'} | เลขผู้เสียภาษี: {company.tax_id || '-'}</p>
                </div>
                <div className="text-right text-xs">
                  <div className="text-lg font-extrabold text-rose-800">หนังสือตักเตือน</div>
                  <div className="text-slate-500 font-semibold">OFFICIAL WARNING LETTER</div>
                  <div className="mt-1"><b>เลขที่เอกสาร:</b> {printWarning.warning_doc_no || `WRN-${printWarning.id}`}</div>
                  <div><b>วันที่ออกหนังสือ:</b> {printWarning.incident_date}</div>
                </div>
              </div>

              <div className="mt-5 space-y-3 text-sm">
                <p><b>เรื่อง:</b> {printWarning.warning_level || 'หนังสือตักเตือนเป็นลายลักษณ์อักษร'}</p>
                <p>
                  <b>เรียน:</b> นาย/นางสาว <b>{printWarning.driver_name}</b> &nbsp;&nbsp;
                  ตำแหน่ง: <b>พนักงานขับรถหัวลาก (พขร.)</b><br />
                  เลขบัตรประชาชน: <b>{printWarning.driver_id_card || '.........................................'}</b> &nbsp;&nbsp;
                  เลขใบขับขี่: <b>{printWarning.driver_license_no || '.............................'}</b>
                </p>

                <div className="rounded-lg border border-slate-300 bg-slate-50 p-4 space-y-2 text-xs">
                  <div><b>วันที่เกิดเหตุ:</b> {printWarning.incident_date} &nbsp;&nbsp;|&nbsp;&nbsp; <b>สถานที่เกิดเหตุ:</b> {printWarning.location || 'ระหว่างปฏิบัติหน้าที่ขนส่งสินค้า'}</div>
                  <div><b>พฤติกรรม / การกระทำความผิด:</b> {printWarning.category}</div>
                  <div><b>รายละเอียดข้อเท็จจริงและหลักฐาน:</b> {printWarning.description || '-'}</div>
                  <div><b>ข้อบังคับเกี่ยวกับการทำงานที่ฝ่าฝืน:</b> {printWarning.rule_violated || 'ข้อบังคับเกี่ยวกับการทำงานและระเบียบความปลอดภัยของบริษัท'}</div>
                </div>

                <p className="indent-8">
                  การกระทำดังกล่าวถือเป็นการฝ่าฝืนข้อบังคับเกี่ยวกับการทำงาน ระเบียบ หรือคำสั่งอันชอบด้วยกฎหมายของบริษัทฯ
                  บริษัทฯ จึงขอออก <b>{printWarning.warning_level}</b> ฉบับนี้ไว้เป็นหลักฐาน เพื่อให้ท่านปรับปรุงแก้ไขพฤติกรรมการปฏิบัติงานให้ถูกต้องตามระเบียบอย่างเคร่งครัดทันที
                </p>
                <p className="indent-8 font-semibold text-rose-900">
                  ทั้งนี้ หนังสือตักเตือนฉบับนี้มีผลบังคับใช้เป็นระยะเวลา 1 ปี นับแต่วันที่ท่านได้กระทำความผิด ตามพระราชบัญญัติคุ้มครองแรงงาน พ.ศ. 2541 มาตรา 119 (4)
                  หากท่านกระทำความผิดซ้ำในเรื่องเดิมหรือฝ่าฝืนข้อบังคับร้ายแรงอีกภายในกำหนดระยะเวลาดังกล่าว บริษัทฯ มีสิทธิพิจารณาลงโทษทางวินัยขั้นสูงสุดหรือเลิกจ้างได้ทันทีโดยไม่จ่ายค่าชดเชย
                </p>
              </div>

              <div className="mt-10 grid grid-cols-2 gap-8 text-center text-xs">
                <div className="space-y-8">
                  <div>
                    <div className="border-b border-dotted border-slate-500 w-56 mx-auto pt-8"></div>
                    <div className="mt-1 font-bold">( {printWarning.driver_name} )</div>
                    <div>พนักงานผู้รับทราบและรับมอบหนังสือตักเตือน</div>
                    <div>วันที่ ........../........../..........</div>
                  </div>
                  <div>
                    <div className="border-b border-dotted border-slate-500 w-56 mx-auto pt-6"></div>
                    <div className="mt-1">( ........................................................... )</div>
                    <div>พยานคนที่ 1 (รับรองการส่งมอบ/อ่านให้ฟังต่อหน้า)</div>
                  </div>
                </div>
                <div className="space-y-8">
                  <div>
                    <div className="border-b border-dotted border-slate-500 w-56 mx-auto pt-8"></div>
                    <div className="mt-1 font-bold">( ........................................................... )</div>
                    <div>ผู้มีอำนาจลงนาม / ผู้จัดการฝ่ายปฏิบัติการ</div>
                    <div>วันที่ ........../........../..........</div>
                  </div>
                  <div>
                    <div className="border-b border-dotted border-slate-500 w-56 mx-auto pt-6"></div>
                    <div className="mt-1">( ........................................................... )</div>
                    <div>พยานคนที่ 2 (กรณีพนักงานไม่ยอมลงนามรับทราบ)</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
