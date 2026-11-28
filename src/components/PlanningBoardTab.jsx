import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  CalendarClock, Truck, Layers, AlertTriangle, RefreshCw, ArrowLeftRight, Clock, MapPin, CheckCircle2, Send, ShieldAlert, X, Wrench
} from 'lucide-react';
import { api, fmtMoney } from '../api.js';

export default function PlanningBoardTab({ onRefreshAll }) {
  const [subTab, setSubTab] = useState('board'); // 'board' | 'drop' | 'city' | 'shift'
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [mode, setMode] = useState('all_active'); // 'all_active' | 'date_only'
  const [data, setData] = useState(null);

  // Emergency Swap Modal
  const [swapJob, setSwapJob] = useState(null);
  const [swapForm, setSwapForm] = useState({
    is_subcontract: false,
    new_truck_id: '',
    new_driver_id: '',
    subcontractor_id: '',
    subcontract_cost: 0,
    breakdown_reason: 'ยางระเบิด / ระบบลมเบรคขัดข้อง',
    breakdown_location: '',
    mark_old_truck_broken: true
  });

  // City Time-Window Calculator
  const [cityCalc, setCityCalc] = useState({
    targetTime: '14:00',
    travelMinutes: 120,
    loadingBuffer: 60,
    entersCity: true
  });

  // Shift Handover Form
  const [shiftForm, setShiftForm] = useState({
    shift_date: new Date().toISOString().slice(0, 10),
    shift_name: 'กะเช้า (08:00–17:00) → ส่งต่อกะดึก',
    from_staff: '',
    to_staff: '',
    urgent_notes: '',
    breakdown_notes: '',
    fuel_notes: ''
  });

  const loadBoard = useCallback(async () => {
    const res = await api(`/api/planning/board?date=${encodeURIComponent(date)}&mode=${mode}`);
    setData(res);
  }, [date, mode]);

  useEffect(() => {
    loadBoard();
  }, [loadBoard]);

  const openSwapModal = (job) => {
    const availTruck = data?.trucks?.find((t) => t.id !== job.truck_id && t.status === 'พร้อมใช้งาน');
    setSwapJob(job);
    setSwapForm({
      is_subcontract: false,
      new_truck_id: availTruck?.id || '',
      new_driver_id: job.driver_id || '',
      subcontractor_id: data?.subcontractors?.[0]?.id || '',
      subcontract_cost: Math.round(Number(job.base_freight || 0) * 0.8),
      breakdown_reason: 'ระบบลม / เครื่องยนต์ขัดข้อง',
      breakdown_location: '',
      mark_old_truck_broken: true
    });
  };

  const submitEmergencySwap = async (e) => {
    e.preventDefault();
    if (!swapJob) return;
    await api(`/api/jobs/${swapJob.id}/emergency-swap`, {
      method: 'POST',
      body: JSON.stringify(swapForm)
    });
    setSwapJob(null);
    await loadBoard();
    if (onRefreshAll) onRefreshAll();
  };

  const quickUpdateTrailer = async (tr, patch) => {
    await api(`/api/trailers/${tr.id}`, { method: 'PUT', body: JSON.stringify({ ...tr, ...patch }) });
    await loadBoard();
    if (onRefreshAll) onRefreshAll();
  };

  const submitShiftHandover = async (e) => {
    e.preventDefault();
    if (!shiftForm.from_staff.trim()) return alert('กรุณากรอกชื่อผู้ส่งมอบกะ');
    await api('/api/shift-handovers', { method: 'POST', body: JSON.stringify(shiftForm) });
    setShiftForm({ ...shiftForm, urgent_notes: '', breakdown_notes: '', fuel_notes: '' });
    await loadBoard();
  };

  const ackShift = async (id) => {
    const name = prompt('กรอกชื่อผู้รับมอบกะ (เพื่อบันทึกเวลาลงประวัติ):');
    if (!name) return;
    await api(`/api/shift-handovers/${id}/ack`, { method: 'PATCH', body: JSON.stringify({ acknowledged_by: name }) });
    await loadBoard();
  };

  // City Time-Window Calculation (Bangkok 10-wheel / 18-wheel ban: 06:00-09:00 & 16:00-20:00)
  const cityPlan = useMemo(() => {
    const [hh, mm] = (cityCalc.targetTime || '14:00').split(':').map(Number);
    const targetMins = (hh || 0) * 60 + (mm || 0);
    const totalLead = Number(cityCalc.travelMinutes || 0) + Number(cityCalc.loadingBuffer || 0);
    let departMins = targetMins - totalLead;
    let adjustedReason = '';

    const fmtMin = (m) => {
      const norm = ((m % 1440) + 1440) % 1440;
      const h = Math.floor(norm / 60);
      const mi = norm % 60;
      const prevDay = m < 0 ? ' (คืนก่อนหน้า)' : '';
      return `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')} น.${prevDay}`;
    };

    const hitsMorningBan = cityCalc.entersCity && targetMins > 360 && targetMins < 540;
    const hitsEveningBan = cityCalc.entersCity && targetMins > 960 && targetMins < 1200;

    if (hitsMorningBan) {
      departMins = Math.min(departMins, 355 - Number(cityCalc.travelMinutes || 0));
      adjustedReason = 'เวลานัดอยู่ในช่วงติดเวลาเช้า (06:00–09:00) ต้องวิ่งเข้าพื้นที่ก่อน 06:00 น. หรือเลื่อนนัดหลัง 09:30 น.';
    } else if (hitsEveningBan) {
      departMins = Math.min(departMins, 955 - Number(cityCalc.travelMinutes || 0));
      adjustedReason = 'เวลานัดอยู่ในช่วงติดเวลาเย็น (16:00–20:00) ต้องเข้าพื้นที่ก่อน 16:00 น. หรือวิ่งรอบดึกหลัง 20:00 น.';
    }

    return {
      departText: fmtMin(departMins),
      hitsBan: hitsMorningBan || hitsEveningBan,
      adjustedReason
    };
  }, [cityCalc]);

  const trucks = data?.trucks || [];
  const trailers = data?.trailers || [];
  const jobs = data?.jobs || [];
  const handovers = data?.handovers || [];

  const subJobs = jobs.filter((j) => j.is_subcontract);
  const unassignedJobs = jobs.filter((j) => !j.is_subcontract && !j.truck_id);
  const banAlertJobs = jobs.filter((j) => j.city_ban_warning);

  const tabs = [
    { id: 'board', label: `กระดานจัดคิวรถ (${jobs.length} งาน)`, icon: CalendarClock },
    { id: 'drop', label: `เรดาร์หางพ่วง Drop & Hook (${trailers.length} หาง)`, icon: Layers },
    { id: 'city', label: 'เช็กเวลาห้ามเข้าเมือง กทม. & Cut-off', icon: Clock },
    { id: 'shift', label: `สมุดส่งมอบกะ เช้า↔ดึก (${handovers.length})`, icon: ArrowLeftRight }
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <CalendarClock className="h-6 w-6 text-blue-600" />
            ศูนย์วางแผนงาน จัดคิวรถ & ส่งมอบกะ 24 ชม. (Operations Planning Center)
          </h2>
          <p className="text-sm text-slate-500">
            คุมคิวหัวลาก–หางพ่วงแบบ 10 หัว : 30 หาง, สลับหัวฉุกเฉินเมื่อรถเสีย, เช็กเวลาห้ามเข้าเมือง กทม. และสมุดส่งมอบกะเช้า–ดึก
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
          >
            <option value="all_active">แสดงงานค้างทั้งหมด + วันนี้</option>
            <option value="date_only">แสดงเฉพาะวันที่เลือก</option>
          </select>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
          />
          <button
            onClick={loadBoard}
            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <RefreshCw className="h-3.5 w-3.5" /> รีเฟรช
          </button>
        </div>
      </div>

      {/* Quick Top Alert Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="rounded-xl bg-blue-50 border border-blue-200 p-3">
          <div className="text-xs text-blue-700">หัวลากพร้อมใช้งาน / ทั้งหมด</div>
          <div className="text-xl font-bold text-blue-900">
            {trucks.filter((t) => t.status === 'พร้อมใช้งาน').length} / {trucks.length} หัว
          </div>
        </div>
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-3">
          <div className="text-xs text-amber-700">หางวาง Drop ที่โรงงานลูกค้า</div>
          <div className="text-xl font-bold text-amber-900">
            {trailers.filter((tr) => tr.status.includes('Drop')).length} หาง
          </div>
        </div>
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
          <div className="text-xs text-emerald-700">หางว่างพร้อมเกี่ยวที่ลาน</div>
          <div className="text-xl font-bold text-emerald-900">
            {trailers.filter((tr) => tr.status === 'ว่างที่ลาน').length} หาง
          </div>
        </div>
        <div className={`rounded-xl border p-3 ${banAlertJobs.length > 0 ? 'bg-rose-50 border-rose-300' : 'bg-slate-50 border-slate-200'}`}>
          <div className={`text-xs ${banAlertJobs.length > 0 ? 'text-rose-700' : 'text-slate-500'}`}>งานเสี่ยงติดเวลาห้ามเข้าเมือง</div>
          <div className={`text-xl font-bold ${banAlertJobs.length > 0 ? 'text-rose-800' : 'text-slate-700'}`}>
            {banAlertJobs.length} งาน
          </div>
        </div>
      </div>

      {/* Sub Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                active ? 'bg-blue-600 text-white shadow-sm' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* ==================== TAB 1: FLEET DISPATCH BOARD ==================== */}
      {subTab === 'board' && (
        <div className="space-y-4">
          {unassignedJobs.length > 0 && (
            <div className="rounded-xl border-2 border-amber-300 bg-amber-50 p-4 space-y-2">
              <div className="font-bold text-sm text-amber-900 flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 text-amber-600" /> งานรอจัดหัวลาก ({unassignedJobs.length} งาน)
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {unassignedJobs.map((j) => (
                  <div key={j.id} className="rounded-lg bg-white border border-amber-200 p-3 text-xs flex justify-between items-center">
                    <div>
                      <div className="font-bold text-slate-800">{j.job_no} • {j.customer_name}</div>
                      <div className="text-slate-500">{j.route_name} • นัด {j.appointment_time || '-'} / Cut-off {j.cutoff_time || '-'}</div>
                    </div>
                    <button onClick={() => openSwapModal(j)} className="rounded-lg bg-blue-600 px-3 py-1.5 font-semibold text-white hover:bg-blue-700">
                      จัดหัวลากทันที
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Per-Head-Truck Board */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {trucks.map((t) => {
              const tJobs = jobs.filter((j) => !j.is_subcontract && Number(j.truck_id) === Number(t.id));
              const isBroken = t.status === 'ซ่อมบำรุง';
              return (
                <div key={t.id} className={`rounded-xl border bg-white p-4 shadow-xs space-y-3 ${isBroken ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200'}`}>
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <div className="flex items-center gap-2">
                      <div className={`rounded-lg p-2 ${isBroken ? 'bg-rose-100 text-rose-700' : tJobs.length > 0 ? 'bg-blue-100 text-blue-700' : 'bg-emerald-100 text-emerald-700'}`}>
                        <Truck className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="font-bold text-slate-800">{t.plate_head} <span className="text-xs font-normal text-slate-400">({t.brand})</span></div>
                        <div className="text-[11px] text-slate-500">หางประจำ: {t.plate_tail || '-'} • ไมล์ {fmtMoney(t.current_mileage)} กม.</div>
                      </div>
                    </div>
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      isBroken ? 'bg-rose-100 text-rose-700' : tJobs.length > 0 ? 'bg-blue-100 text-blue-700' : 'bg-emerald-100 text-emerald-700'
                    }`}>
                      {isBroken ? 'ซ่อมบำรุง' : tJobs.length > 0 ? `มีคิว ${tJobs.length} งาน` : 'ว่างพร้อมรับงาน'}
                    </span>
                  </div>

                  {tJobs.length === 0 ? (
                    <div className="rounded-lg bg-slate-50 py-4 text-center text-xs text-slate-400">
                      {isBroken ? 'รถจอดซ่อมอยู่ — งดจ่ายงาน' : 'หัวลากว่าง — สามารถส่งไปเกี่ยวหาง Drop หรือรับงานใหม่ได้ทันที'}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {tJobs.map((j) => (
                        <div key={j.id} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <div className="font-bold text-slate-800">
                              {j.job_no} <span className="font-normal text-slate-500">({j.job_date})</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {j.city_ban_warning && (
                                <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                                  ⚠️ ใกล้ติดเวลาเข้าเมือง
                                </span>
                              )}
                              <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-blue-800">{j.status}</span>
                            </div>
                          </div>
                          <div className="text-slate-700 font-medium">{j.customer_name} — {j.route_name}</div>
                          <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-slate-500">
                            <span>พขร: <b>{j.driver_name || '-'}</b></span>
                            <span>หาง: <b className="text-blue-700">{j.trailer_plate || t.plate_tail || '-'}</b></span>
                            {j.container_no && <span>ตู้: <b>{j.container_no}</b></span>}
                          </div>
                          {(j.appointment_time || j.cutoff_time) && (
                            <div className="text-[11px] text-slate-600">
                              เวลานัด: <b>{j.appointment_time || '-'}</b> | <span className="text-rose-700 font-bold">Cut-off: {j.cutoff_time || '-'}</span>
                            </div>
                          )}
                          <div className="pt-1 flex justify-end">
                            <button
                              onClick={() => openSwapModal(j)}
                              className="inline-flex items-center gap-1 rounded-md border border-rose-300 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                            >
                              <Wrench className="h-3 w-3" /> รถเสีย / สลับหัวลากฉุกเฉิน
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {subJobs.length > 0 && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-2">
              <div className="font-bold text-sm text-indigo-900">งานที่กระจายให้รถร่วม / 3PL ({subJobs.length} งาน)</div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                {subJobs.map((j) => (
                  <div key={j.id} className="rounded-lg bg-white border border-indigo-200 p-3 flex justify-between">
                    <div>
                      <div className="font-bold text-indigo-900">{j.job_no} • {j.subcontractor_name}</div>
                      <div className="text-slate-600">{j.customer_name} — {j.route_name}</div>
                    </div>
                    <div className="text-right">
                      <span className="rounded bg-indigo-100 text-indigo-800 px-2 py-0.5 text-[10px] font-bold">{j.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 2: DROP & HOOK RADAR ==================== */}
      {subTab === 'drop' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {['ว่างที่ลาน', 'วางจอดที่โรงงานลูกค้า (Drop)', 'พ่วงกับหัวลาก', 'ซ่อมบำรุง'].map((st) => {
            const list = trailers.filter((tr) => tr.status === st);
            const color =
              st === 'ว่างที่ลาน' ? 'border-emerald-300 bg-emerald-50/40' :
              st.includes('Drop') ? 'border-amber-300 bg-amber-50/40' :
              st === 'ซ่อมบำรุง' ? 'border-rose-300 bg-rose-50/40' : 'border-blue-300 bg-blue-50/40';
            return (
              <div key={st} className={`rounded-xl border p-3.5 space-y-2.5 ${color}`}>
                <div className="font-bold text-sm text-slate-800 flex justify-between">
                  <span>{st}</span>
                  <span className="rounded-full bg-white px-2 py-0.5 text-xs shadow-2xs">{list.length}</span>
                </div>
                {list.length === 0 ? (
                  <div className="text-xs text-slate-400 py-4 text-center">ไม่มีหางในสถานะนี้</div>
                ) : list.map((tr) => (
                  <div key={tr.id} className="rounded-lg bg-white border border-slate-200 p-3 text-xs space-y-1.5 shadow-2xs">
                    <div className="font-bold text-slate-800 text-sm">{tr.plate_tail}</div>
                    <div className="text-[11px] text-slate-500">{tr.trailer_type}</div>
                    <div className="flex items-center gap-1 text-slate-700">
                      <MapPin className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                      <input
                        defaultValue={tr.current_location}
                        onBlur={(e) => { if (e.target.value !== tr.current_location) quickUpdateTrailer(tr, { current_location: e.target.value }); }}
                        className="w-full border-b border-transparent hover:border-slate-300 focus:border-blue-500 text-xs py-0.5 bg-transparent focus:outline-none"
                      />
                    </div>
                    <select
                      value={tr.status}
                      onChange={(e) => quickUpdateTrailer(tr, { status: e.target.value })}
                      className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium"
                    >
                      <option>ว่างที่ลาน</option>
                      <option>พ่วงกับหัวลาก</option>
                      <option>วางจอดที่โรงงานลูกค้า (Drop)</option>
                      <option>ซ่อมบำรุง</option>
                    </select>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}

      {/* ==================== TAB 3: CITY TIME-WINDOW & CUT-OFF CALCULATOR ==================== */}
      {subTab === 'city' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <h3 className="font-bold text-base text-slate-800 flex items-center gap-2">
              <Clock className="h-5 w-5 text-blue-600" /> คำนวณเวลาปล่อยรถให้ไม่ติดเวลาห้ามเข้าเมือง กทม.
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <label className="text-xs text-slate-500 block mb-1">เวลานัดโหลด / Cut-off ที่ต้องถึง</label>
                <input type="time" value={cityCalc.targetTime} onChange={(e) => setCityCalc({ ...cityCalc, targetTime: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-bold" />
              </div>
              <div>
                <label className="text-xs text-slate-500 block mb-1">เวลาวิ่งเดินทางปกติ (นาที)</label>
                <input type="number" value={cityCalc.travelMinutes} onChange={(e) => setCityCalc({ ...cityCalc, travelMinutes: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="text-xs text-slate-500 block mb-1">เผื่อเวลารถติด/แลกบัตร/รอคิว (นาที)</label>
                <input type="number" value={cityCalc.loadingBuffer} onChange={(e) => setCityCalc({ ...cityCalc, loadingBuffer: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input type="checkbox" checked={cityCalc.entersCity} onChange={(e) => setCityCalc({ ...cityCalc, entersCity: e.target.checked })} className="h-4 w-4 rounded text-blue-600" />
                  เส้นทางผ่านเขตติดเวลา กทม./ปริมณฑล
                </label>
              </div>
            </div>

            <div className={`rounded-xl p-4 ${cityPlan.hitsBan ? 'bg-rose-50 border border-rose-300' : 'bg-emerald-50 border border-emerald-300'}`}>
              <div className="text-xs font-semibold text-slate-600">เวลาที่ควรปล่อยรถออกจากลานอย่างช้าสุด:</div>
              <div className="text-3xl font-extrabold text-slate-900 mt-1">{cityPlan.departText}</div>
              {cityPlan.adjustedReason ? (
                <div className="mt-2 text-xs font-semibold text-rose-700">⚠️ {cityPlan.adjustedReason}</div>
              ) : (
                <div className="mt-2 text-xs font-semibold text-emerald-700">✅ ช่วงเวลานี้ปลอดภัย ไม่ติดเวลาห้ามรถบรรทุก 10–18 ล้อเข้าเมือง</div>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-900 text-white p-5 space-y-3 text-xs">
            <h3 className="font-bold text-base text-amber-400 flex items-center gap-2">
              <ShieldAlert className="h-5 w-5" /> ตารางเวลาห้ามรถบรรทุก 10 ล้อ / หัวลาก 18 ล้อ (อ้างอิง บช.น.)
            </h3>
            <ul className="space-y-2 text-slate-200 list-disc pl-4">
              <li><b>ถนนในเขต กทม. (พื้นราบ):</b> ห้ามวิ่งเวลา <b className="text-rose-300">06:00–09:00 น.</b> และ <b className="text-rose-300">16:00–20:00 น.</b> (รถพ่วง/หัวลากบางสายห้าม 06:00–21:00 น. ยกเว้นทางด่วน/วงแหวน)</li>
              <li><b>ทางด่วน (Expressway):</b> รถบรรทุก 10 ล้อขึ้นไป ห้ามขึ้นเวลา <b className="text-rose-300">06:00–09:00 น.</b> และ <b className="text-rose-300">16:00–20:00 น.</b></li>
              <li><b>ท่าเรือคลองเตย / ลาดกระบัง ICD:</b> ควรวางแผนเข้าลานรับ–คืนตู้ช่วงกลางวัน (10:00–15:00 น.) หรือรอบดึก (21:00–05:00 น.) เพื่อลดค่าน้ำมันติดเครื่องรอคิว</li>
              <li><b>ท่าเรือแหลมฉบัง / มอเตอร์เวย์สาย 7:</b> วิ่งได้ 24 ชม. แต่ต้องเผื่อเวลาคิวหน้าท่า B1–B5 และ C0–D1 อย่างน้อย 2–3 ชม. ก่อน Cut-off เรือ</li>
            </ul>
          </div>
        </div>
      )}

      {/* ==================== TAB 4: SHIFT HANDOVER LOG (24/7) ==================== */}
      {subTab === 'shift' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={submitShiftHandover} className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-3 text-xs">
            <h3 className="font-bold text-base text-slate-800 flex items-center gap-2">
              <Send className="h-4 w-4 text-blue-600" /> บันทึกส่งมอบกะ (กะเช้า ↔ กะดึก)
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-slate-500 block mb-1">วันที่</label>
                <input type="date" value={shiftForm.shift_date} onChange={(e) => setShiftForm({ ...shiftForm, shift_date: e.target.value })} className="w-full rounded-lg border px-2.5 py-1.5" />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">รอบกะ</label>
                <select value={shiftForm.shift_name} onChange={(e) => setShiftForm({ ...shiftForm, shift_name: e.target.value })} className="w-full rounded-lg border px-2 py-1.5">
                  <option>กะเช้า (08:00–17:00) → ส่งต่อกะดึก</option>
                  <option>กะดึก (17:00–02:00) → ส่งต่อกะเช้า</option>
                  <option>กะพิเศษวันหยุด / เสาร์-อาทิตย์</option>
                </select>
              </div>
              <div>
                <label className="text-slate-500 block mb-1">ผู้ส่งมอบกะ *</label>
                <input required placeholder="ชื่อคนจัดรถกะออก" value={shiftForm.from_staff} onChange={(e) => setShiftForm({ ...shiftForm, from_staff: e.target.value })} className="w-full rounded-lg border px-2.5 py-1.5" />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">ส่งต่อให้ (กะเข้า)</label>
                <input placeholder="ชื่อคนจัดรถกะถัดไป" value={shiftForm.to_staff} onChange={(e) => setShiftForm({ ...shiftForm, to_staff: e.target.value })} className="w-full rounded-lg border px-2.5 py-1.5" />
              </div>
            </div>
            <div>
              <label className="text-rose-700 font-semibold block mb-1">งานด่วน / ตู้ใกล้ Cut-off / หาง Drop ที่ต้องตามต่อ</label>
              <textarea rows={3} placeholder="เช่น ตู้ MSKU9048 ต้องเข้าท่า B4 ก่อน 22:00 น., หาง 70-9244 รอไปเกี่ยวกลับจากลาดกระบัง..." value={shiftForm.urgent_notes} onChange={(e) => setShiftForm({ ...shiftForm, urgent_notes: e.target.value })} className="w-full rounded-lg border border-rose-200 px-3 py-2" />
            </div>
            <div>
              <label className="text-slate-600 block mb-1">รถเสีย / ปัญหาหน้างาน (ถ้ามี)</label>
              <input placeholder="เช่น หัว 70-4821 นัดเข้าอู่เช็กเบรคพรุ่งนี้เช้า" value={shiftForm.breakdown_notes} onChange={(e) => setShiftForm({ ...shiftForm, breakdown_notes: e.target.value })} className="w-full rounded-lg border px-3 py-1.5" />
            </div>
            <div>
              <label className="text-slate-600 block mb-1">ฝากแจ้งทีมน้ำมัน / การเงิน</label>
              <input placeholder="เช่น พขร.สมชาย รอโอนค่าน้ำมันเพิ่ม 1,500 บ." value={shiftForm.fuel_notes} onChange={(e) => setShiftForm({ ...shiftForm, fuel_notes: e.target.value })} className="w-full rounded-lg border px-3 py-1.5" />
            </div>
            <button type="submit" className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white hover:bg-blue-700">
              บันทึกส่งมอบกะเข้าประวัติถาวร
            </button>
          </form>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="font-bold text-base text-slate-800">ประวัติการส่งมอบกะล่าสุด ({handovers.length})</h3>
            <div className="space-y-3 max-h-[540px] overflow-y-auto">
              {handovers.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-400">ยังไม่มีบันทึกส่งมอบกะ กรอกด้านซ้ายเพื่อเริ่มใช้งานได้เลย</div>
              ) : handovers.map((h) => (
                <div key={h.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-bold text-slate-800">{h.shift_date} • {h.shift_name}</div>
                    {h.acknowledged_by ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 font-bold text-emerald-800">
                        <CheckCircle2 className="h-3.5 w-3.5" /> รับกะแล้ว: {h.acknowledged_by} ({h.acknowledged_at})
                      </span>
                    ) : (
                      <button onClick={() => ackShift(h.id)} className="rounded-lg bg-emerald-600 px-3 py-1 font-bold text-white hover:bg-emerald-700">
                        กดยืนยันรับมอบกะ
                      </button>
                    )}
                  </div>
                  <div className="text-slate-600">
                    ผู้ส่ง: <b>{h.from_staff}</b> → ผู้รับ: <b>{h.to_staff || '-'}</b> | งานค้างขณะส่งกะ: <b>{h.active_jobs_count} งาน</b> • หาง Drop: <b>{h.dropped_trailers_count} หาง</b>
                  </div>
                  {h.urgent_notes && <div className="rounded bg-rose-50 border border-rose-200 p-2 text-rose-900"><b>งานด่วน:</b> {h.urgent_notes}</div>}
                  {h.breakdown_notes && <div className="text-amber-800"><b>รถเสีย/ซ่อม:</b> {h.breakdown_notes}</div>}
                  {h.fuel_notes && <div className="text-blue-800"><b>ฝากทีมน้ำมัน:</b> {h.fuel_notes}</div>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: EMERGENCY BREAKDOWN SWAP ==================== */}
      {swapJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <form onSubmit={submitEmergencySwap} className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl space-y-4 text-sm">
            <div className="flex items-center justify-between border-b pb-3">
              <div className="font-bold text-rose-700 flex items-center gap-2">
                <Wrench className="h-5 w-5" /> สลับหัวลาก / ส่งรถร่วมฉุกเฉิน ({swapJob.job_no})
              </div>
              <button type="button" onClick={() => setSwapJob(null)} className="p-1 text-slate-400 hover:bg-slate-100 rounded"><X className="h-5 w-5" /></button>
            </div>

            <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
              <b>ลูกค้า:</b> {swapJob.customer_name} • <b>เส้นทาง:</b> {swapJob.route_name}<br />
              <b>รถเดิม:</b> {swapJob.plate_head || 'ยังไม่ระบุ'} • <b>ตู้:</b> {swapJob.container_no || '-'}
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <label className="text-slate-500 block mb-1">อาการเสีย / สาเหตุ</label>
                <input value={swapForm.breakdown_reason} onChange={(e) => setSwapForm({ ...swapForm, breakdown_reason: e.target.value })} className="w-full rounded-lg border px-2.5 py-1.5" />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">จุดที่รถเสีย (กม./ถนน)</label>
                <input placeholder="เช่น มอเตอร์เวย์ กม.82" value={swapForm.breakdown_location} onChange={(e) => setSwapForm({ ...swapForm, breakdown_location: e.target.value })} className="w-full rounded-lg border px-2.5 py-1.5" />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-bold text-indigo-800 bg-indigo-50 p-2.5 rounded-lg cursor-pointer">
              <input type="checkbox" checked={swapForm.is_subcontract} onChange={(e) => setSwapForm({ ...swapForm, is_subcontract: e.target.checked })} className="h-4 w-4 rounded" />
              กรณีหัวลากบริษัทไม่ว่าง: ส่งต่อให้รถร่วม (Subcontract / 3PL) วิ่งแทนทันที
            </label>

            {swapForm.is_subcontract ? (
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <label className="text-slate-500 block mb-1">เลือกรถร่วม</label>
                  <select value={swapForm.subcontractor_id} onChange={(e) => setSwapForm({ ...swapForm, subcontractor_id: e.target.value })} className="w-full rounded-lg border px-2.5 py-2">
                    {(data?.subcontractors || []).map((s) => <option key={s.id} value={s.id}>{s.company_name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-slate-500 block mb-1">ค่าจ้างรถร่วม (บาท)</label>
                  <input type="number" value={swapForm.subcontract_cost} onChange={(e) => setSwapForm({ ...swapForm, subcontract_cost: Number(e.target.value) })} className="w-full rounded-lg border px-2.5 py-2 font-bold" />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <label className="text-slate-500 block mb-1">เลือกหัวลากสำรองที่ไปเกี่ยวหางต่อ</label>
                  <select required value={swapForm.new_truck_id} onChange={(e) => setSwapForm({ ...swapForm, new_truck_id: e.target.value })} className="w-full rounded-lg border px-2.5 py-2 font-bold">
                    <option value="">-- เลือกหัวลากสำรอง --</option>
                    {trucks.map((t) => <option key={t.id} value={t.id}>{t.plate_head} ({t.status})</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-slate-500 block mb-1">คนขับที่ไปวิ่งต่อ</label>
                  <select value={swapForm.new_driver_id} onChange={(e) => setSwapForm({ ...swapForm, new_driver_id: e.target.value })} className="w-full rounded-lg border px-2.5 py-2">
                    {(data?.drivers || []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
              </div>
            )}

            <label className="flex items-center gap-2 text-xs text-rose-700 cursor-pointer">
              <input type="checkbox" checked={swapForm.mark_old_truck_broken} onChange={(e) => setSwapForm({ ...swapForm, mark_old_truck_broken: e.target.checked })} className="h-4 w-4 rounded" />
              ปรับสถานะหัวลากคันเดิมเป็น "ซ่อมบำรุง" อัตโนมัติ
            </label>

            <div className="flex justify-end gap-2 border-t pt-3">
              <button type="button" onClick={() => setSwapJob(null)} className="rounded-lg border px-4 py-2 text-xs text-slate-600">ยกเลิก</button>
              <button type="submit" className="rounded-lg bg-rose-600 px-5 py-2 text-xs font-bold text-white hover:bg-rose-700">ยืนยันสลับรถฉุกเฉินทันที</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
