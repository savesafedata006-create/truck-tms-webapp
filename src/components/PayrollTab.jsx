import React, { useState, useEffect, useCallback } from 'react';
import {
  Download, Edit3, X, CheckCircle2, AlertCircle, History, Printer, Clock, FileText
} from 'lucide-react';
import { api, fmtMoney, fmtNum, printOfficialA4 } from '../api.js';

export default function PayrollTab({ payroll, month, onlyPod, onToggleOnlyPod, onRefresh }) {
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  // Official A4 Payslip modal state
  const [slipDriver, setSlipDriver] = useState(null);
  const [slipJobs, setSlipJobs] = useState([]);
  const [companyName, setCompanyName] = useState('หจก./บจก. ขนส่งรถหัวลาก (ระบุชื่อบริษัท)');

  // Driver trip history modal state
  const [historyDriverId, setHistoryDriverId] = useState(null);
  const [historyScope, setHistoryScope] = useState('month'); // 'month' | 'all'
  const [historyData, setHistoryData] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  const openPayslip = async (payrollRow) => {
    setSlipDriver(payrollRow);
    setSlipJobs([]);
    try {
      const res = await api(`/api/drivers/${payrollRow.driver_id}/history?month=${encodeURIComponent(month)}`);
      const filtered = onlyPod ? res.jobs.filter((j) => j.pod_received) : res.jobs;
      setSlipJobs(filtered);
    } catch (err) {
      console.error(err);
    }
  };

  const loadHistory = useCallback(async (driverId, scope) => {
    if (!driverId) return;
    setHistoryLoading(true);
    try {
      const m = scope === 'all' ? 'all' : month;
      const res = await api(`/api/drivers/${driverId}/history?month=${encodeURIComponent(m)}`);
      setHistoryData(res);
    } finally {
      setHistoryLoading(false);
    }
  }, [month]);

  useEffect(() => {
    if (historyDriverId) {
      loadHistory(historyDriverId, historyScope);
    }
  }, [historyDriverId, historyScope, loadHistory]);

  const openHistory = (driverId) => {
    setHistoryScope('month');
    setHistoryDriverId(driverId);
  };

  const totalNetPay = payroll.reduce((sum, r) => sum + Number(r.net_pay || 0), 0);
  const totalTripFees = payroll.reduce((sum, r) => sum + Number(r.total_trip_fee || 0), 0);

  const saveAdjustment = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api('/api/payroll/adjustment', {
        method: 'POST',
        body: JSON.stringify({
          month,
          driver_id: editing.driver_id,
          diligence_bonus: editing.diligence_bonus,
          advance_deduction: editing.advance_deduction,
          social_security: editing.social_security,
          other_deduction: editing.other_deduction,
          note: editing.note
        })
      });
      setEditing(null);
      onRefresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-800">คำนวณค่าเที่ยว & เงินเดือนคนขับ (งวด {month})</h2>
          <p className="text-sm text-slate-500">คลิกชื่อคนขับหรือปุ่ม "ดูรายเที่ยว" เพื่อตรวจสอบประวัติย้อนหลังว่าแต่ละเที่ยวได้อะไรเท่าไหร่</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs">
            <input
              type="checkbox"
              checked={onlyPod}
              onChange={(e) => onToggleOnlyPod(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600"
            />
            คิดค่าเที่ยวเฉพาะงานที่ส่งเอกสาร POD ครบแล้ว
          </label>
          <a
            href={`/api/export/payroll?month=${encodeURIComponent(month)}&onlyPod=${onlyPod ? '1' : '0'}`}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-emerald-700"
          >
            <Download className="h-4 w-4" />
            Export สลิปเงินเดือน (Excel)
          </a>
        </div>
      </div>

      {/* Summary Banner */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-xs text-slate-500">จำนวนคนขับทั้งหมด</div>
          <div className="mt-1 text-2xl font-bold text-slate-800">{payroll.length} คน</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-xs text-slate-500">รวมค่าเที่ยวทั้งเดือน</div>
          <div className="mt-1 text-2xl font-bold text-blue-600">฿{fmtMoney(totalTripFees)}</div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 shadow-xs">
          <div className="text-xs text-emerald-700">ยอดโอนเงินเดือนสุทธิรวมทั้งบริษัท</div>
          <div className="mt-1 text-2xl font-bold text-emerald-700">฿{fmtMoney(totalNetPay)}</div>
        </div>
      </div>

      {/* Payroll Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">คนขับ / บัญชีธนาคาร</th>
                <th className="px-3 py-3 text-center">เที่ยวที่คิดเงิน</th>
                <th className="px-3 py-3 text-right">เงินเดือนฐาน</th>
                <th className="px-3 py-3 text-right">ค่าเที่ยว + ค่ารอ</th>
                <th className="px-3 py-3 text-right">โบนัสน้ำมัน + เบี้ยขยัน</th>
                <th className="px-3 py-3 text-right">รายการหักทั้งหมด</th>
                <th className="px-4 py-3 text-right">ยอดโอนสุทธิ</th>
                <th className="px-3 py-3 text-center">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payroll.map((r) => (
                <tr key={r.driver_id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <button
                      onClick={() => openHistory(r.driver_id)}
                      className="text-left font-semibold text-blue-700 hover:underline"
                    >
                      {r.driver_name}
                    </button>
                    <div className="text-xs text-slate-500">{r.bank_account || 'ยังไม่ระบุบัญชี'}</div>
                    {r.note && <div className="mt-0.5 text-[11px] text-amber-600">หมายเหตุ: {r.note}</div>}
                  </td>
                  <td className="px-3 py-3 text-center">
                    <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                      <CheckCircle2 className="h-3.5 w-3.5" /> {r.trip_count} เที่ยว
                    </span>
                    {r.pending_pod_count > 0 && (
                      <div className="mt-1 inline-flex items-center gap-1 text-[11px] text-amber-600">
                        <AlertCircle className="h-3 w-3" /> ค้าง POD {r.pending_pod_count} เที่ยว
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-3 text-right">฿{fmtMoney(r.base_salary)}</td>
                  <td className="px-3 py-3 text-right">
                    <div className="font-medium">฿{fmtMoney(r.total_trip_fee + r.total_allowance)}</div>
                    {r.total_allowance > 0 && <div className="text-[11px] text-slate-400">(ค่ารอ ฿{fmtMoney(r.total_allowance)})</div>}
                  </td>
                  <td className="px-3 py-3 text-right text-emerald-600">
                    +฿{fmtMoney(r.total_fuel_bonus + r.diligence_bonus)}
                    <div className="text-[11px] text-slate-400">
                      น้ำมัน ฿{fmtMoney(r.total_fuel_bonus)} / ขยัน ฿{fmtMoney(r.diligence_bonus)}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right text-rose-600">
                    -฿{fmtMoney(r.total_deduction)}
                    <div className="text-[11px] text-slate-400">
                      เบิก ฿{fmtMoney(r.advance_deduction)} / ปกส. ฿{fmtMoney(r.social_security)}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right text-base font-bold text-emerald-700">
                    ฿{fmtMoney(r.net_pay)}
                  </td>
                  <td className="px-3 py-3 text-center">
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      <button
                        onClick={() => openPayslip(r)}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                        title="พิมพ์ใบแจ้งยอดรายได้ / สลิปเงินเดือน A4"
                      >
                        <FileText className="h-3.5 w-3.5" /> สลิป A4
                      </button>
                      <button
                        onClick={() => openHistory(r.driver_id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100"
                        title="ดูประวัติเที่ยววิ่งย้อนหลังทีละเที่ยว"
                      >
                        <History className="h-3.5 w-3.5" /> รายเที่ยว
                      </button>
                      <button
                        onClick={() => setEditing({ ...r })}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <Edit3 className="h-3.5 w-3.5" /> เบิก/หัก
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Driver Trip History Modal */}
      {historyDriverId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            {/* Modal Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
              <div>
                <h3 className="text-lg font-bold text-slate-800">
                  ประวัติเที่ยววิ่งย้อนหลัง: {historyData?.driver?.name || '...'}
                </h3>
                <p className="text-xs text-slate-500">
                  ตรวจสอบรายได้แยกทีละเที่ยว (ค่าเที่ยว + ค่ารอ/ค้างคืน + โบนัสประหยัดน้ำมัน) และสถานะเอกสาร POD
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs">
                  <button
                    onClick={() => setHistoryScope('month')}
                    className={`rounded-md px-3 py-1.5 font-medium transition ${
                      historyScope === 'month' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    เฉพาะงวด {month}
                  </button>
                  <button
                    onClick={() => setHistoryScope('all')}
                    className={`rounded-md px-3 py-1.5 font-medium transition ${
                      historyScope === 'all' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    ย้อนหลังทั้งหมด
                  </button>
                </div>
                <a
                  href={`/api/export/driver-history/${historyDriverId}?month=${encodeURIComponent(historyScope === 'all' ? 'all' : month)}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <Download className="h-3.5 w-3.5" /> Export Excel
                </a>
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Printer className="h-3.5 w-3.5" /> พิมพ์
                </button>
                <button onClick={() => setHistoryDriverId(null)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-6">
              {historyLoading || !historyData ? (
                <div className="py-12 text-center text-slate-400">กำลังโหลดประวัติเที่ยววิ่ง...</div>
              ) : (
                <div className="space-y-5">
                  {/* Totals Cards */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                      <div className="text-xs text-slate-500">จำนวนเที่ยวทั้งหมด</div>
                      <div className="mt-1 text-xl font-bold text-slate-800">{historyData.totals.trip_count} เที่ยว</div>
                      <div className="text-[11px] text-slate-500">
                        POD ครบ {historyData.totals.pod_done_count} / ค้าง {historyData.totals.pod_pending_count} • {fmtMoney(historyData.totals.total_km)} กม.
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                      <div className="text-xs text-slate-500">รวมค่าเที่ยว</div>
                      <div className="mt-1 text-xl font-bold text-blue-700">฿{fmtMoney(historyData.totals.total_trip_fee)}</div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                      <div className="text-xs text-slate-500">ค่ารอคิว + โบนัสน้ำมัน</div>
                      <div className="mt-1 text-xl font-bold text-emerald-600">
                        +฿{fmtMoney(historyData.totals.total_allowance + historyData.totals.total_fuel_bonus)}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        ค่ารอ ฿{fmtMoney(historyData.totals.total_allowance)} / น้ำมัน ฿{fmtMoney(historyData.totals.total_fuel_bonus)}
                      </div>
                    </div>
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5">
                      <div className="text-xs text-emerald-700">รวมรายได้จากเที่ยววิ่ง</div>
                      <div className="mt-1 text-xl font-bold text-emerald-700">฿{fmtMoney(historyData.totals.total_earning)}</div>
                      <div className="text-[11px] text-emerald-600">(ยังไม่รวมเงินเดือนฐาน ฿{fmtMoney(historyData.driver.base_salary)})</div>
                    </div>
                  </div>

                  {/* Trip-by-trip Table */}
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                        <tr>
                          <th className="px-3.5 py-2.5">วันที่ / ใบงาน</th>
                          <th className="px-3.5 py-2.5">รถ / เส้นทาง / ลูกค้า</th>
                          <th className="px-3 py-2.5 text-right">น้ำมัน (จริง/เกณฑ์)</th>
                          <th className="px-3 py-2.5 text-right">ค่าเที่ยว</th>
                          <th className="px-3 py-2.5 text-right">ค่ารอ/ค้างคืน</th>
                          <th className="px-3 py-2.5 text-right">โบนัสน้ำมัน</th>
                          <th className="px-3.5 py-2.5 text-right">รวมเที่ยวนี้</th>
                          <th className="px-3 py-2.5 text-center">POD</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {historyData.jobs.map((j) => (
                          <tr key={j.id} className="hover:bg-slate-50">
                            <td className="px-3.5 py-2.5">
                              <div className="font-semibold text-slate-800">{j.job_date}</div>
                              <div className="text-xs text-slate-500">{j.job_no}</div>
                            </td>
                            <td className="px-3.5 py-2.5">
                              <div className="font-medium text-slate-800">{j.route_name || '-'}</div>
                              <div className="text-xs text-slate-500">
                                {j.customer_name} • รถ {j.plate_head || '-'} ({Number(j.empty_km || 0) + Number(j.loaded_km || 0)} กม.)
                              </div>
                              {j.notes && <div className="text-[11px] text-amber-600">หมายเหตุ: {j.notes}</div>}
                            </td>
                            <td className="px-3 py-2.5 text-right text-xs">
                              <div>{fmtNum(j.actual_fuel_liters)} / {fmtNum(j.std_fuel_liters)} ล.</div>
                              {j.actual_fuel_liters > 0 && (
                                <span className={j.fuel_diff_liters >= 0 ? 'font-medium text-emerald-600' : 'font-medium text-rose-600'}>
                                  {j.fuel_diff_liters >= 0 ? `ประหยัด ${fmtNum(j.fuel_diff_liters)} ล.` : `เกิน ${fmtNum(Math.abs(j.fuel_diff_liters))} ล.`}
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-right font-medium">฿{fmtMoney(j.driver_trip_fee)}</td>
                            <td className="px-3 py-2.5 text-right">฿{fmtMoney(j.driver_allowance)}</td>
                            <td className="px-3 py-2.5 text-right font-medium text-emerald-600">
                              {j.fuel_bonus_amount > 0 ? `+฿${fmtMoney(j.fuel_bonus_amount)}` : '-'}
                            </td>
                            <td className="px-3.5 py-2.5 text-right font-bold text-blue-700">
                              ฿{fmtMoney(j.driver_total_earning)}
                            </td>
                            <td className="px-3 py-2.5 text-center">
                              {j.pod_received ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                                  <CheckCircle2 className="h-3 w-3" /> ครบ
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                                  <Clock className="h-3 w-3" /> ค้าง
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                        {historyData.jobs.length === 0 && (
                          <tr>
                            <td colSpan={8} className="py-8 text-center text-slate-400">
                              ไม่พบประวัติเที่ยววิ่งในช่วงเวลานี้
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Official A4 Payslip Modal */}
      {slipDriver && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            {/* Action Bar (hidden when printing) */}
            <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-6 py-3">
              <div className="flex items-center gap-2 text-sm">
                <span className="font-semibold text-slate-700">ชื่อบริษัทบนหัวเอกสาร:</span>
                <input
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-64 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => printOfficialA4(`Payslip_${slipDriver.driver_name}_${month}`)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <Printer className="h-4 w-4" /> พิมพ์ A4 / บันทึกเป็น PDF
                </button>
                <button onClick={() => setSlipDriver(null)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-200">
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Printable A4 Payslip Content */}
            <div id="printable-payslip" className="flex-1 overflow-y-auto bg-white p-8 text-slate-800">
              <div className="border-b-2 border-slate-800 pb-3">
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">{companyName}</h2>
                    <p className="text-sm font-semibold text-blue-800">ใบแจ้งยอดรายได้และรายละเอียดเที่ยววิ่ง (Driver Payslip)</p>
                  </div>
                  <div className="text-right text-xs text-slate-600">
                    <div><b>งวดเดือน:</b> {month}</div>
                    <div><b>วันที่ออกเอกสาร:</b> {new Date().toLocaleDateString('th-TH')}</div>
                    <div><b>เงื่อนไข:</b> {onlyPod ? 'คิดเฉพาะเที่ยวที่ส่ง POD ครบ' : 'รวมทุกเที่ยว'}</div>
                  </div>
                </div>
              </div>

              {/* Driver Info */}
              <div className="mt-4 grid grid-cols-2 gap-4 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-sm">
                <div>
                  <span className="text-slate-500">ชื่อพนักงานขับรถ:</span>{' '}
                  <b className="text-slate-900">{slipDriver.driver_name}</b>
                </div>
                <div>
                  <span className="text-slate-500">บัญชีธนาคารรับโอน:</span>{' '}
                  <b className="text-slate-900">{slipDriver.bank_account || '-'}</b>
                </div>
                <div>
                  <span className="text-slate-500">จำนวนเที่ยวที่คิดเงิน:</span>{' '}
                  <b>{slipDriver.trip_count} เที่ยว</b>{' '}
                  {slipDriver.pending_pod_count > 0 && (
                    <span className="text-xs text-amber-700">(ค้างส่ง POD {slipDriver.pending_pod_count} เที่ยว — รอตัดยอดรอบถัดไป)</span>
                  )}
                </div>
                <div>
                  <span className="text-slate-500">หมายเหตุ:</span>{' '}
                  <span>{slipDriver.note || '-'}</span>
                </div>
              </div>

              {/* Income vs Deduction Table */}
              <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
                <div className="rounded-lg border border-slate-300 p-3.5">
                  <h4 className="mb-2 border-b border-slate-200 pb-1 font-bold text-emerald-800">รายการรายได้ (Income)</h4>
                  <div className="space-y-1.5">
                    <div className="flex justify-between"><span>เงินเดือนฐาน</span><span>฿{fmtMoney(slipDriver.base_salary)}</span></div>
                    <div className="flex justify-between"><span>ค่าเที่ยวรวม ({slipDriver.trip_count} เที่ยว)</span><span>฿{fmtMoney(slipDriver.total_trip_fee)}</span></div>
                    <div className="flex justify-between"><span>ค่าค้างคืน / ค่ารอคิว</span><span>฿{fmtMoney(slipDriver.total_allowance)}</span></div>
                    <div className="flex justify-between"><span>โบนัสประหยัดน้ำมัน</span><span>฿{fmtMoney(slipDriver.total_fuel_bonus)}</span></div>
                    <div className="flex justify-between"><span>เบี้ยขยัน / โบนัสพิเศษ</span><span>฿{fmtMoney(slipDriver.diligence_bonus)}</span></div>
                    <div className="flex justify-between border-t border-slate-300 pt-1.5 font-bold">
                      <span>รวมรายได้ทั้งหมด</span>
                      <span className="text-emerald-700">฿{fmtMoney(slipDriver.gross_income)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col justify-between rounded-lg border border-slate-300 p-3.5">
                  <div>
                    <h4 className="mb-2 border-b border-slate-200 pb-1 font-bold text-rose-800">รายการหัก (Deductions)</h4>
                    <div className="space-y-1.5">
                      <div className="flex justify-between"><span>หักประกันสังคม</span><span>฿{fmtMoney(slipDriver.social_security)}</span></div>
                      <div className="flex justify-between"><span>หักเบิกล่วงหน้า</span><span>฿{fmtMoney(slipDriver.advance_deduction)}</span></div>
                      <div className="flex justify-between"><span>หักอื่นๆ / น้ำมันเกินเกณฑ์</span><span>฿{fmtMoney(slipDriver.other_deduction)}</span></div>
                      <div className="flex justify-between border-t border-slate-300 pt-1.5 font-bold">
                        <span>รวมรายการหัก</span>
                        <span className="text-rose-700">฿{fmtMoney(slipDriver.total_deduction)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between rounded-lg bg-slate-900 px-3.5 py-2.5 text-white">
                    <span className="text-xs font-semibold">ยอดโอนสุทธิ (Net Pay)</span>
                    <span className="text-lg font-bold text-emerald-400">฿{fmtMoney(slipDriver.net_pay)}</span>
                  </div>
                </div>
              </div>

              {/* Detailed Trip Breakdown */}
              <div className="mt-5">
                <h4 className="mb-2 text-xs font-bold text-slate-700">รายละเอียดเที่ยววิ่งที่นำมาคิดเงินในงวดนี้ ({slipJobs.length} เที่ยว)</h4>
                <table className="w-full border-collapse border border-slate-300 text-xs">
                  <thead className="bg-slate-100">
                    <tr>
                      <th className="border border-slate-300 px-2 py-1.5 text-left">วันที่</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-left">เลขใบงาน</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-left">เส้นทาง / ลูกค้า</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-left">รถ</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-right">ค่าเที่ยว</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-right">ค่ารอ</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-right">โบนัสน้ำมัน</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-right">รวมเที่ยวนี้</th>
                    </tr>
                  </thead>
                  <tbody>
                    {slipJobs.map((j) => (
                      <tr key={j.id}>
                        <td className="border border-slate-300 px-2 py-1">{j.job_date}</td>
                        <td className="border border-slate-300 px-2 py-1">{j.job_no}</td>
                        <td className="border border-slate-300 px-2 py-1">{j.route_name} ({j.customer_name})</td>
                        <td className="border border-slate-300 px-2 py-1">{j.plate_head || '-'}</td>
                        <td className="border border-slate-300 px-2 py-1 text-right">{fmtMoney(j.driver_trip_fee)}</td>
                        <td className="border border-slate-300 px-2 py-1 text-right">{fmtMoney(j.driver_allowance)}</td>
                        <td className="border border-slate-300 px-2 py-1 text-right">{fmtMoney(j.fuel_bonus_amount)}</td>
                        <td className="border border-slate-300 px-2 py-1 text-right font-semibold">{fmtMoney(j.driver_total_earning)}</td>
                      </tr>
                    ))}
                    {slipJobs.length === 0 && (
                      <tr>
                        <td colSpan={8} className="border border-slate-300 py-4 text-center text-slate-400">ไม่มีรายการเที่ยววิ่งในงวดนี้</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Signatures */}
              <div className="mt-10 grid grid-cols-3 gap-6 text-center text-xs text-slate-600">
                <div>
                  <div className="mx-auto mb-1 w-40 border-b border-slate-400 pt-8"></div>
                  <div><b>ผู้จัดทำ (เจ้าหน้าที่จัดรถ)</b></div>
                  <div className="text-[11px] text-slate-400">วันที่ ......../......../........</div>
                </div>
                <div>
                  <div className="mx-auto mb-1 w-40 border-b border-slate-400 pt-8"></div>
                  <div><b>ผู้อนุมัติจ่าย (ฝ่ายบัญชี/ผู้จัดการ)</b></div>
                  <div className="text-[11px] text-slate-400">วันที่ ......../......../........</div>
                </div>
                <div>
                  <div className="mx-auto mb-1 w-40 border-b border-slate-400 pt-8"></div>
                  <div><b>ผู้รับเงิน ({slipDriver.driver_name})</b></div>
                  <div className="text-[11px] text-slate-400">วันที่ ......../......../........</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Payroll Adjustment Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-800">ปรับปรุงเงินเดือน: {editing.driver_name}</h3>
              <button onClick={() => setEditing(null)} className="rounded p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={saveAdjustment} className="space-y-3 text-sm">
              <div>
                <label className="mb-1 block text-xs text-slate-600">เบี้ยขยัน / โบนัสพิเศษ (บาท)</label>
                <input type="number" value={editing.diligence_bonus}
                  onChange={(e) => setEditing({ ...editing, diligence_bonus: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-600">หักเบิกล่วงหน้า (บาท)</label>
                <input type="number" value={editing.advance_deduction}
                  onChange={(e) => setEditing({ ...editing, advance_deduction: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-600">หักประกันสังคม (บาท)</label>
                <input type="number" value={editing.social_security}
                  onChange={(e) => setEditing({ ...editing, social_security: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-600">หักอื่นๆ (เช่น ค่าน้ำมันเกินเกณฑ์ / ค่าปรับ)</label>
                <input type="number" value={editing.other_deduction}
                  onChange={(e) => setEditing({ ...editing, other_deduction: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-600">หมายเหตุ</label>
                <input value={editing.note}
                  onChange={(e) => setEditing({ ...editing, note: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2" placeholder="รายละเอียดการเบิก/หัก..." />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setEditing(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-slate-700">ยกเลิก</button>
                <button type="submit" disabled={saving} className="rounded-lg bg-blue-600 px-5 py-2 font-semibold text-white hover:bg-blue-700">
                  {saving ? 'กำลังบันทึก...' : 'บันทึกยอด'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
