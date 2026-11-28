import React, { useState, useMemo } from 'react';
import {
  Plus, Download, CheckCircle, Clock, Trash2, Edit3, X, Fuel, Calculator, Camera, Eye, Ban, RotateCcw
} from 'lucide-react';
import { api, fmtMoney, fmtNum } from '../api.js';

const EMPTY_FORM = {
  job_date: new Date().toISOString().slice(0, 10),
  customer_name: '',
  route_id: '',
  route_name: '',
  job_type: 'ขาออก (Export)',
  booking_no: '',
  shipping_line: '',
  container_no: '',
  seal_no: '',
  container_size: "40' HQ",
  pickup_depot: '',
  return_depot: '',
  appointment_time: '',
  cutoff_time: '',
  gate_in_time: '',
  gate_out_time: '',
  waiting_hours: 0,
  site_contact: '',
  truck_id: '',
  trailer_id: '',
  driver_id: '',
  is_subcontract: 0,
  subcontractor_id: '',
  subcontract_cost: 0,
  empty_km: 0,
  loaded_km: 0,
  idle_fuel_allowance: 5,
  diesel_price: 32.94,
  base_freight: 0,
  extra_charge: 0,
  actual_fuel_liters: 0,
  fuel_bonus_rate: 5,
  driver_trip_fee: 0,
  driver_allowance: 0,
  toll_and_port_fee: 0,
  status: 'กำลังวิ่ง',
  pod_received: 0,
  notes: ''
};

export default function JobsTab({ jobs, trucks, drivers, routes, fuelRates, trailers = [], subcontractors = [], canSeeProfit = true, month, onRefresh }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [podModalUrl, setPodModalUrl] = useState('');
  const [filterTrailerId, setFilterTrailerId] = useState('');
  const [cancelModalJob, setCancelModalJob] = useState(null);
  const [cancelReason, setCancelReason] = useState('ลูกค้ายกเลิก / แคนเซิลตู้');
  const [dryRunFee, setDryRunFee] = useState(0);

  const submitCancelJob = async (e) => {
    e.preventDefault();
    if (!cancelModalJob) return;
    await api(`/api/jobs/${cancelModalJob.id}/cancel`, {
      method: 'PATCH',
      body: JSON.stringify({
        cancel_reason: cancelReason,
        dry_run_fee: Number(dryRunFee || 0),
        cancelled_by: localStorage.getItem('tms_user_name') || 'ผู้ใช้งาน'
      })
    });
    setCancelModalJob(null);
    setCancelReason('ลูกค้ายกเลิก / แคนเซิลตู้');
    setDryRunFee(0);
    onRefresh();
  };

  const restoreJob = async (id) => {
    if (!confirm('ยืนยันกู้คืนใบงานนี้กลับมาเป็น "กำลังวิ่ง"?')) return;
    await api(`/api/jobs/${id}/restore`, { method: 'PATCH' });
    onRefresh();
  };

  const displayedJobs = useMemo(() => {
    if (!filterTrailerId) return jobs;
    const selectedTr = trailers.find((t) => String(t.id) === String(filterTrailerId));
    return jobs.filter((j) =>
      String(j.trailer_id || '') === String(filterTrailerId) ||
      (!j.trailer_id && selectedTr && j.trailer_plate === selectedTr.plate_tail)
    );
  }, [jobs, filterTrailerId, trailers]);

  const uploadPodPhoto = async (jobId, file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await api(`/api/jobs/${jobId}/pod-photo`, {
          method: 'POST',
          body: JSON.stringify({ image_base64: reader.result })
        });
        onRefresh();
      } catch (err) {
        alert('อัปโหลดรูป e-POD ไม่สำเร็จ: ' + err.message);
      }
    };
    reader.readAsDataURL(file);
  };

  const openNew = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      job_date: new Date().toISOString().slice(0, 10),
      truck_id: trucks[0]?.id || '',
      driver_id: drivers[0]?.id || ''
    });
    setModalOpen(true);
  };

  const openEdit = (job) => {
    setEditingId(job.id);
    setForm({
      ...EMPTY_FORM,
      ...job,
      route_id: job.route_id || '',
      truck_id: job.truck_id || '',
      trailer_id: job.trailer_id || '',
      driver_id: job.driver_id || '',
      subcontractor_id: job.subcontractor_id || '',
      is_subcontract: job.is_subcontract ? 1 : 0
    });
    setModalOpen(true);
  };

  const handleRouteSelect = (routeId) => {
    const r = routes.find((x) => String(x.id) === String(routeId));
    if (!r) {
      setForm((f) => ({ ...f, route_id: '' }));
      return;
    }
    setForm((f) => ({
      ...f,
      route_id: r.id,
      customer_name: r.customer_name,
      route_name: r.route_name,
      empty_km: r.empty_km,
      loaded_km: r.loaded_km,
      base_freight: r.base_freight_price,
      driver_trip_fee: r.standard_trip_fee
    }));
  };

  // Live preview calculation
  const preview = useMemo(() => {
    const truck = trucks.find((t) => String(t.id) === String(form.truck_id));
    const emptyRate = Number(truck?.empty_km_per_liter || 3.5);
    const loadedRate = Number(truck?.loaded_km_per_liter || 2.4);
    const diesel = Number(form.diesel_price || 0);
    const baseFreight = Number(form.base_freight || 0);
    const extraCharge = Number(form.extra_charge || 0);

    const tier = fuelRates.find((r) => diesel >= Number(r.min_price) && diesel <= Number(r.max_price));
    const fuelSurcharge = tier
      ? Math.round((baseFreight * (Number(tier.surcharge_percent) / 100) + Number(tier.surcharge_flat)) * 100) / 100
      : 0;

    const totalRevenue = baseFreight + fuelSurcharge + extraCharge;
    const stdFuel = Math.round(((Number(form.empty_km || 0) / emptyRate) + (Number(form.loaded_km || 0) / loadedRate) + Number(form.idle_fuel_allowance || 0)) * 100) / 100;
    const actualFuel = Number(form.actual_fuel_liters || 0);
    const actualFuelCost = actualFuel * diesel;
    const diffLiters = actualFuel > 0 ? Math.round((stdFuel - actualFuel) * 100) / 100 : 0;
    const fuelBonus = diffLiters > 0 ? Math.round(diffLiters * Number(form.fuel_bonus_rate || 0) * 100) / 100 : 0;
    const totalCost = form.is_subcontract
      ? Number(form.subcontract_cost || 0) + Number(form.toll_and_port_fee || 0)
      : actualFuelCost + Number(form.driver_trip_fee || 0) + Number(form.driver_allowance || 0) + Number(form.toll_and_port_fee || 0) + fuelBonus;
    const netProfit = totalRevenue - totalCost;

    return { emptyRate, loadedRate, tier, fuelSurcharge, totalRevenue, stdFuel, actualFuelCost, diffLiters, fuelBonus, netProfit };
  }, [form, trucks, fuelRates]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        await api(`/api/jobs/${editingId}`, { method: 'PUT', body: JSON.stringify(form) });
      } else {
        await api('/api/jobs', { method: 'POST', body: JSON.stringify(form) });
      }
      setModalOpen(false);
      onRefresh();
    } catch (err) {
      alert('บันทึกไม่สำเร็จ: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const togglePod = async (id) => {
    await api(`/api/jobs/${id}/pod`, { method: 'PATCH' });
    onRefresh();
  };

  const deleteJob = async (id, jobNo) => {
    if (!confirm(`ยืนยันการลบใบงาน ${jobNo} ?`)) return;
    await api(`/api/jobs/${id}`, { method: 'DELETE' });
    onRefresh();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-800">รับงาน & จัดรถหัวลาก (Dispatch)</h2>
          <p className="text-sm text-slate-500">
            บันทึกใบสั่งงาน คำนวณเรทปรับน้ำมันลูกค้า คุมงบน้ำมัน และติดตามเอกสาร POD
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filterTrailerId}
            onChange={(e) => setFilterTrailerId(e.target.value)}
            className="rounded-lg border border-blue-300 bg-blue-50/50 px-3 py-2 text-xs font-semibold text-blue-900"
            title="กรองดูเฉพาะเที่ยววิ่งที่ใช้หางพ่วงนี้"
          >
            <option value="">กรองหางพ่วง: ทั้งหมด ({jobs.length})</option>
            {trailers.map((tr) => (
              <option key={tr.id} value={tr.id}>หาง {tr.plate_tail} ({tr.status})</option>
            ))}
          </select>
          <a
            href={`/api/export/jobs?month=${encodeURIComponent(month)}`}
            className="inline-flex items-center gap-2 rounded-lg border border-emerald-600 bg-white px-3.5 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-50"
          >
            <Download className="h-4 w-4" />
            Export Excel
          </a>
          <button
            onClick={openNew}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            เปิดใบงานใหม่
          </button>
        </div>
      </div>

      {/* Jobs Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">ใบงาน / วันที่</th>
                <th className="px-4 py-3">ลูกค้า & เส้นทาง</th>
                <th className="px-4 py-3">รถ & คนขับ</th>
                <th className="px-4 py-3 text-right">รายรับ (รวมเรทน้ำมัน)</th>
                <th className="px-4 py-3 text-right">น้ำมัน (จริง / เกณฑ์)</th>
                <th className="px-4 py-3 text-right">ค่าเที่ยว / รถร่วม</th>
                {canSeeProfit && <th className="px-4 py-3 text-right">กำไรสุทธิ</th>}
                <th className="px-4 py-3 text-center">เอกสาร e-POD</th>
                <th className="px-4 py-3 text-center">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayedJobs.map((j) => {
                const isOver = j.fuel_diff_liters < -1;
                const isSaved = j.fuel_diff_liters > 0;
                const isCancelled = j.status === 'ยกเลิก';
                return (
                  <tr key={j.id} className={isCancelled ? 'bg-rose-50/40 opacity-75' : 'hover:bg-slate-50'}>
                    <td className="px-4 py-3">
                      <div className={`font-semibold ${isCancelled ? 'line-through text-slate-500' : 'text-slate-800'}`}>{j.job_no}</div>
                      <div className="text-xs text-slate-500">{j.job_date}</div>
                      <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        j.status === 'ปิดงาน' ? 'bg-emerald-100 text-emerald-700' :
                        j.status === 'กำลังวิ่ง' ? 'bg-blue-100 text-blue-700' :
                        j.status === 'ยกเลิก' ? 'bg-rose-100 text-rose-700 font-bold' :
                        'bg-amber-100 text-amber-700'
                      }`}>
                        {j.status}
                      </span>
                      {isCancelled && j.cancel_reason && (
                        <div className="mt-1 text-[10px] text-rose-700 max-w-[160px]">
                          เหตุผล: {j.cancel_reason}
                          {Number(j.dry_run_fee) > 0 && ` (ค่าเสียเที่ยว ฿${fmtMoney(j.dry_run_fee)})`}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">{j.customer_name}</div>
                      <div className="text-xs text-slate-500">{j.route_name}</div>
                      {(j.booking_no || j.container_no) && (
                        <div className="mt-0.5 text-xs text-indigo-700">
                          {j.booking_no ? `Book: ${j.booking_no} ` : ''}
                          {j.container_no ? `| ตู้: ${j.container_no} (${j.container_size})` : `(${j.container_size})`}
                        </div>
                      )}
                      {(j.pickup_depot || j.return_depot) && (
                        <div className="text-[11px] text-slate-400">
                          {j.pickup_depot ? `รับตู้: ${j.pickup_depot}` : ''} {j.return_depot ? `→ ส่ง/คืน: ${j.return_depot}` : ''}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {j.is_subcontract ? (
                        <div>
                          <span className="inline-block rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-indigo-800">รถร่วม / 3PL</span>
                          <div className="font-medium text-indigo-900 mt-0.5">{j.subcontractor_name || 'ไม่ระบุรถร่วม'}</div>
                        </div>
                      ) : (
                        <>
                          <div className="font-medium text-slate-800">
                            {j.plate_head || '-'}
                            {j.trailer_plate && <span className="ml-1 text-xs font-normal text-blue-600">+ หาง {j.trailer_plate}</span>}
                          </div>
                          <div className="text-xs text-slate-500">{j.driver_name || '-'}</div>
                        </>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="font-semibold text-slate-800">฿{fmtMoney(j.total_revenue)}</div>
                      {j.fuel_surcharge > 0 && (
                        <div className="text-xs text-blue-600">+เรทน้ำมัน ฿{fmtMoney(j.fuel_surcharge)}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {j.is_subcontract ? (
                        <span className="text-xs text-slate-400">รถร่วมรับผิดชอบ</span>
                      ) : (
                        <>
                          <div className="font-medium text-slate-800">
                            {fmtNum(j.actual_fuel_liters)} / {fmtNum(j.std_fuel_liters)} ล.
                          </div>
                          <div className="text-xs text-slate-500">฿{fmtMoney(j.actual_fuel_cost)}</div>
                          {j.actual_fuel_liters > 0 && (
                            <span className={`inline-block rounded px-1.5 py-0.5 text-[11px] font-medium ${
                              isOver ? 'bg-rose-100 text-rose-700' : isSaved ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'
                            }`}>
                              {isOver ? `เกิน ${fmtNum(Math.abs(j.fuel_diff_liters))} ล.` : isSaved ? `ประหยัด ${fmtNum(j.fuel_diff_liters)} ล.` : 'พอดีเกณฑ์'}
                            </span>
                          )}
                        </>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {j.is_subcontract ? (
                        <div className="font-medium text-indigo-700">จ้าง ฿{fmtMoney(j.subcontract_cost)}</div>
                      ) : (
                        <>
                          <div className="font-medium">฿{fmtMoney(j.driver_trip_fee)}</div>
                          {j.fuel_bonus_amount > 0 && (
                            <div className="text-xs text-emerald-600">+โบนัส ฿{fmtMoney(j.fuel_bonus_amount)}</div>
                          )}
                        </>
                      )}
                    </td>
                    {canSeeProfit && (
                      <td className={`px-4 py-3 text-right font-bold ${j.net_profit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                        ฿{fmtMoney(j.net_profit)}
                      </td>
                    )}
                    <td className="px-4 py-3 text-center">
                      <div className="flex flex-col items-center gap-1">
                        <button
                          onClick={() => togglePod(j.id)}
                          title="คลิกเพื่อสลับสถานะส่งเอกสาร POD"
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition ${
                            j.pod_received
                              ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200'
                              : 'bg-amber-100 text-amber-700 hover:bg-amber-200'
                          }`}
                        >
                          {j.pod_received ? <CheckCircle className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
                          {j.pod_received ? 'ส่งครบแล้ว' : 'ค้าง POD'}
                        </button>
                        <div className="flex items-center gap-1">
                          <label className="cursor-pointer inline-flex items-center gap-1 rounded bg-slate-100 hover:bg-blue-100 hover:text-blue-700 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                            <Camera className="h-3 w-3" /> {j.pod_image ? 'เปลี่ยนรูป' : 'แนบ e-POD'}
                            <input
                              type="file"
                              accept="image/*"
                              capture="environment"
                              className="hidden"
                              onChange={(e) => uploadPodPhoto(j.id, e.target.files?.[0])}
                            />
                          </label>
                          {j.pod_image && (
                            <button
                              type="button"
                              onClick={() => setPodModalUrl(j.pod_image)}
                              className="inline-flex items-center gap-0.5 rounded bg-emerald-50 hover:bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-700"
                            >
                              <Eye className="h-3 w-3" /> ดูรูป
                            </button>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        {isCancelled ? (
                          <button
                            onClick={() => restoreJob(j.id)}
                            title="กู้คืนใบงานกลับมาใช้งาน"
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 px-2 py-1 text-[11px] font-bold text-emerald-700"
                          >
                            <RotateCcw className="h-3.5 w-3.5" /> กู้คืน
                          </button>
                        ) : (
                          <>
                            <button onClick={() => openEdit(j)} title="แก้ไขใบงาน" className="rounded p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-600">
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => { setCancelModalJob(j); setCancelReason('ลูกค้ายกเลิก / แคนเซิลตู้'); setDryRunFee(0); }}
                              title="ยกเลิกงานแบบเก็บประวัติ (Soft-Cancel)"
                              className="rounded p-1.5 text-amber-600 hover:bg-amber-50 hover:text-amber-700"
                            >
                              <Ban className="h-4 w-4" />
                            </button>
                          </>
                        )}
                        <button onClick={() => deleteJob(j.id, j.job_no)} title="ลบถาวร" className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {jobs.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400">
                    ยังไม่มีรายการเที่ยววิ่งในเดือนนี้ — กดปุ่ม "เปิดใบงานใหม่" เพื่อเริ่มต้น
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Form */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
              <h3 className="text-lg font-bold text-slate-800">
                {editingId ? 'แก้ไขใบสั่งงาน / บันทึกผลเที่ยววิ่ง' : 'เปิดใบสั่งงานใหม่ (Dispatch Job)'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5 p-6">
              {/* Route Preset & Basic Info */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">วันที่วิ่งงาน</label>
                  <input type="date" required value={form.job_date} onChange={(e) => setForm({ ...form, job_date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div className="md:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-600">เลือกเส้นทางมาตรฐาน (ดึงระยะทาง/ราคา/ค่าเที่ยวอัตโนมัติ)</label>
                  <select value={form.route_id} onChange={(e) => handleRouteSelect(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-blue-50/40 px-3 py-2 text-sm">
                    <option value="">-- กำหนดเอง หรือเลือกจากฐานข้อมูลเส้นทาง --</option>
                    {routes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.customer_name} | {r.route_name} (ฐาน ฿{fmtMoney(r.base_freight_price)} / ค่าเที่ยว ฿{fmtMoney(r.standard_trip_fee)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">ชื่อลูกค้า *</label>
                  <input required value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="บจก. ..." />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">เส้นทางวิ่งงาน</label>
                  <input value={form.route_name} onChange={(e) => setForm({ ...form, route_name: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="ต้นทาง - ปลายทาง" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">ประเภทงาน</label>
                  <select value={form.job_type} onChange={(e) => setForm({ ...form, job_type: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                    <option>ขาออก (Export)</option>
                    <option>ขาเข้า (Import)</option>
                    <option>ขนส่งทั่วไป</option>
                  </select>
                </div>
              </div>

              {/* Port & Container Pickup Details */}
              <div className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4">
                <h4 className="text-xs font-bold text-indigo-900">
                  📦 ข้อมูลใบงานเข้าท่า / รับตู้คอนเทนเนอร์ (Booking, เลขตู้, ลานรับ–คืนตู้, เวลา Cut-off)
                </h4>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  <div>
                    <label className="mb-1 block text-xs text-slate-600">เลขบุ๊คกิ้ง / B/L</label>
                    <input value={form.booking_no} onChange={(e) => setForm({ ...form, booking_no: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm" placeholder="BKK9948210" />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-slate-600">สายเรือ / เอเย่นต์</label>
                    <input value={form.shipping_line} onChange={(e) => setForm({ ...form, shipping_line: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm" placeholder="ONE, MAERSK, MSC" />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-slate-600">เลขตู้คอนเทนเนอร์</label>
                    <input value={form.container_no} onChange={(e) => setForm({ ...form, container_no: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm" placeholder="MSKU9048215" />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-slate-600">เลขซีล (Seal No.)</label>
                    <input value={form.seal_no} onChange={(e) => setForm({ ...form, seal_no: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm" placeholder="SL-88291" />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-slate-600">ขนาดตู้</label>
                    <select value={form.container_size} onChange={(e) => setForm({ ...form, container_size: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm">
                      <option>40' HQ</option>
                      <option>40' GP</option>
                      <option>20' GP</option>
                      <option>ตู้เปล่า</option>
                      <option>สินค้าทั่วไป</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-indigo-800">ลานรับตู้เปล่า / ท่าเรือรับตู้</label>
                    <input value={form.pickup_depot} onChange={(e) => setForm({ ...form, pickup_depot: e.target.value })}
                      className="w-full rounded-lg border border-indigo-300 bg-white px-2.5 py-1.5 text-sm" placeholder="เช่น ลานทิพย์ แหลมฉบัง" />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-indigo-800">ลานคืนตู้ / ท่าเรือส่งตู้หนัก</label>
                    <input value={form.return_depot} onChange={(e) => setForm({ ...form, return_depot: e.target.value })}
                      className="w-full rounded-lg border border-indigo-300 bg-white px-2.5 py-1.5 text-sm" placeholder="เช่น ท่าเรือแหลมฉบัง ท่า B4" />
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <div>
                      <label className="mb-1 block text-xs text-slate-600">เวลานัดโหลด</label>
                      <input value={form.appointment_time} onChange={(e) => setForm({ ...form, appointment_time: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm" placeholder="09:00 น." />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-rose-700">ปิดตู้ Cut-off</label>
                      <input value={form.cutoff_time} onChange={(e) => setForm({ ...form, cutoff_time: e.target.value })}
                        className="w-full rounded-lg border border-rose-300 bg-rose-50/40 px-2 py-1.5 text-sm" placeholder="17:00 น." />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-slate-600">ผู้ติดต่อหน้างาน / ชิปปิ้ง</label>
                    <input value={form.site_contact} onChange={(e) => setForm({ ...form, site_contact: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm" placeholder="คุณเอก 081-xxx-xxxx" />
                  </div>
                </div>
                {/* Gate-In / Gate-Out & Detention Calculator */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-indigo-200/70 items-end">
                  <div>
                    <label className="mb-1 block text-xs text-slate-600">เวลาถึงโรงงาน (Gate-In)</label>
                    <input type="time" value={form.gate_in_time || ''} onChange={(e) => {
                      const gi = e.target.value;
                      let wh = form.waiting_hours;
                      if (gi && form.gate_out_time) {
                        const [h1, m1] = gi.split(':').map(Number);
                        const [h2, m2] = form.gate_out_time.split(':').map(Number);
                        let d = (h2 * 60 + m2) - (h1 * 60 + m1);
                        if (d < 0) d += 1440;
                        wh = Math.round((d / 60) * 10) / 10;
                      }
                      setForm({ ...form, gate_in_time: gi, waiting_hours: wh });
                    }} className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs" />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-slate-600">เวลาโหลดเสร็จ (Gate-Out)</label>
                    <input type="time" value={form.gate_out_time || ''} onChange={(e) => {
                      const go = e.target.value;
                      let wh = form.waiting_hours;
                      if (form.gate_in_time && go) {
                        const [h1, m1] = form.gate_in_time.split(':').map(Number);
                        const [h2, m2] = go.split(':').map(Number);
                        let d = (h2 * 60 + m2) - (h1 * 60 + m1);
                        if (d < 0) d += 1440;
                        wh = Math.round((d / 60) * 10) / 10;
                      }
                      setForm({ ...form, gate_out_time: go, waiting_hours: wh });
                    }} className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs" />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-slate-600">เวลารอรวม (ชม. / ฟรี 3 ชม.)</label>
                    <input type="number" step="0.5" value={form.waiting_hours || 0} onChange={(e) => setForm({ ...form, waiting_hours: Number(e.target.value) })}
                      className={`w-full rounded-lg border px-2 py-1.5 text-xs font-bold ${Number(form.waiting_hours) > 3 ? 'border-rose-400 bg-rose-50 text-rose-700' : 'border-slate-300 bg-white'}`} />
                  </div>
                  <div>
                    {Number(form.waiting_hours) > 3 ? (
                      <button
                        type="button"
                        onClick={() => {
                          const extraHrs = Math.ceil(Number(form.waiting_hours) - 3);
                          const fee = extraHrs * 300;
                          setForm((f) => ({ ...f, extra_charge: Number(f.extra_charge || 0) + fee }));
                        }}
                        className="w-full rounded-lg bg-rose-600 hover:bg-rose-700 px-2.5 py-1.5 text-xs font-bold text-white"
                      >
                        + เก็บค่า Detention ฿{fmtMoney(Math.ceil(Number(form.waiting_hours) - 3) * 300)}
                      </button>
                    ) : (
                      <div className="text-[11px] text-slate-400 pb-1.5">เกิน 3 ชม. กดคิดค่ารอ 300 บ./ชม.</div>
                    )}
                  </div>
                </div>
              </div>

              {/* Truck, Trailer (Drop & Hook), Subcontractor & Driver */}
              <div className="space-y-3 rounded-xl bg-slate-50 p-4 border border-slate-200">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-700">🚛 การจัดรถ (รถบริษัท Drop & Hook หรือ ส่งงานให้รถร่วม 3PL)</span>
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-indigo-100 px-3 py-1 text-xs font-bold text-indigo-900">
                    <input
                      type="checkbox"
                      checked={!!form.is_subcontract}
                      onChange={(e) => setForm({ ...form, is_subcontract: e.target.checked ? 1 : 0 })}
                      className="h-4 w-4 rounded text-indigo-600"
                    />
                    ส่งต่อให้รถร่วม (Subcontract / 3PL)
                  </label>
                </div>

                {form.is_subcontract ? (
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-3 rounded-lg bg-indigo-50/70 p-3 border border-indigo-200">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-indigo-900">เลือกบริษัทรถร่วม *</label>
                      <select value={form.subcontractor_id} onChange={(e) => setForm({ ...form, subcontractor_id: e.target.value })}
                        className="w-full rounded-lg border border-indigo-300 bg-white px-3 py-2 text-sm">
                        <option value="">-- เลือกรถร่วม --</option>
                        {subcontractors.map((s) => (
                          <option key={s.id} value={s.id}>{s.company_name} ({s.contact_phone || '-'})</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-indigo-900">ค่าจ้างรถร่วม (บาท) *</label>
                      <input type="number" value={form.subcontract_cost} onChange={(e) => setForm({ ...form, subcontract_cost: e.target.value })}
                        className="w-full rounded-lg border border-indigo-300 bg-white px-3 py-2 text-sm font-bold text-indigo-900" placeholder="เช่น 5500" />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">สถานะงาน</label>
                      <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                        <option>รอรับตู้</option>
                        <option>กำลังวิ่ง</option>
                        <option>ส่งถึงแล้ว</option>
                        <option>ปิดงาน</option>
                      </select>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">ทะเบียนหัวลาก</label>
                      <select value={form.truck_id} onChange={(e) => setForm({ ...form, truck_id: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm">
                        <option value="">-- เลือกหัวลาก --</option>
                        {trucks.map((t) => (
                          <option key={t.id} value={t.id}>{t.plate_head} ({t.empty_km_per_liter}/{t.loaded_km_per_liter})</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-blue-700">ทะเบียนหาง (Drop & Hook)</label>
                      <select value={form.trailer_id} onChange={(e) => setForm({ ...form, trailer_id: e.target.value })}
                        className="w-full rounded-lg border border-blue-300 bg-white px-2.5 py-2 text-sm">
                        <option value="">-- หางประจำ / ไม่ระบุ --</option>
                        {trailers.map((tr) => (
                          <option key={tr.id} value={tr.id}>{tr.plate_tail} ({tr.status})</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">คนขับ (พขร.)</label>
                      <select value={form.driver_id} onChange={(e) => setForm({ ...form, driver_id: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm">
                        <option value="">-- เลือกคนขับ --</option>
                        {drivers.map((d) => (
                          <option key={d.id} value={d.id}>{d.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">สถานะงาน</label>
                      <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm">
                        <option>รอรับตู้</option>
                        <option>กำลังวิ่ง</option>
                        <option>ส่งถึงแล้ว</option>
                        <option>ปิดงาน</option>
                      </select>
                    </div>
                    <div className="flex items-end pb-1">
                      <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                        <input type="checkbox" checked={!!form.pod_received} onChange={(e) => setForm({ ...form, pod_received: e.target.checked ? 1 : 0 })}
                          className="h-4 w-4 rounded border-slate-300 text-emerald-600" />
                        ส่ง POD ครบแล้ว
                      </label>
                    </div>
                  </div>
                )}
              </div>

              {/* Revenue & Fuel Section */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {/* Fuel & Distance */}
                <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/40 p-4">
                  <h4 className="flex items-center gap-1.5 text-sm font-bold text-amber-900">
                    <Fuel className="h-4 w-4 text-amber-600" />
                    คำนวณน้ำมันและระยะทาง (เกณฑ์รถ: เปล่า {preview.emptyRate} / หนัก {preview.loadedRate} กม./ล.)
                  </h4>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="mb-1 block text-xs text-slate-600">วิ่งเปล่า (กม.)</label>
                      <input type="number" step="0.1" value={form.empty_km} onChange={(e) => setForm({ ...form, empty_km: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm" />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-slate-600">วิ่งหนัก (กม.)</label>
                      <input type="number" step="0.1" value={form.loaded_km} onChange={(e) => setForm({ ...form, loaded_km: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm" />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-slate-600">เผื่อติดเครื่อง (ล.)</label>
                      <input type="number" step="0.5" value={form.idle_fuel_allowance} onChange={(e) => setForm({ ...form, idle_fuel_allowance: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm" />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="mb-1 block text-xs text-slate-600">ดีเซล (บาท/ล.)</label>
                      <input type="number" step="0.01" value={form.diesel_price} onChange={(e) => setForm({ ...form, diesel_price: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm" />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-amber-900">เติมจริง (ลิตร)</label>
                      <input type="number" step="0.1" value={form.actual_fuel_liters} onChange={(e) => setForm({ ...form, actual_fuel_liters: e.target.value })}
                        className="w-full rounded-lg border border-amber-400 bg-white px-2.5 py-1.5 text-sm font-semibold" />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-slate-600">โบนัส (บาท/ล.)</label>
                      <input type="number" step="1" value={form.fuel_bonus_rate} onChange={(e) => setForm({ ...form, fuel_bonus_rate: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm" />
                    </div>
                  </div>
                </div>

                {/* Money */}
                <div className="space-y-3 rounded-xl border border-blue-200 bg-blue-50/40 p-4">
                  <h4 className="flex items-center gap-1.5 text-sm font-bold text-blue-900">
                    <Calculator className="h-4 w-4 text-blue-600" />
                    ค่าขนส่ง & ค่าใช้จ่ายเที่ยววิ่ง
                  </h4>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-xs text-slate-600">ค่าขนส่งฐาน (บาท)</label>
                      <input type="number" value={form.base_freight} onChange={(e) => setForm({ ...form, base_freight: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm" />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-slate-600">ค่ารอ/เพิ่ม (เก็บลูกค้า)</label>
                      <input type="number" value={form.extra_charge} onChange={(e) => setForm({ ...form, extra_charge: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm" />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="mb-1 block text-xs text-slate-600">ค่าเที่ยวคนขับ</label>
                      <input type="number" value={form.driver_trip_fee} onChange={(e) => setForm({ ...form, driver_trip_fee: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm" />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-slate-600">ค่าค้างคืน/รอคิว</label>
                      <input type="number" value={form.driver_allowance} onChange={(e) => setForm({ ...form, driver_allowance: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm" />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-slate-600">ทางด่วน/ผ่านท่า</label>
                      <input type="number" value={form.toll_and_port_fee} onChange={(e) => setForm({ ...form, toll_and_port_fee: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Live Calculation Summary Banner */}
              <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-900 p-4 text-white sm:grid-cols-5">
                <div>
                  <div className="text-[11px] text-slate-400">ปรับเรทน้ำมันอัตโนมัติ</div>
                  <div className="text-base font-bold text-sky-400">+฿{fmtMoney(preview.fuelSurcharge)}</div>
                  <div className="text-[10px] text-slate-400">{preview.tier ? preview.tier.note : 'ไม่พบช่วงเรท'}</div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">รายรับรวมทั้งหมด</div>
                  <div className="text-base font-bold">฿{fmtMoney(preview.totalRevenue)}</div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">งบน้ำมันมาตรฐาน</div>
                  <div className="text-base font-bold text-amber-400">{fmtNum(preview.stdFuel)} ลิตร</div>
                  <div className="text-[10px] text-slate-400">
                    {preview.diffLiters > 0 ? `ประหยัด ${preview.diffLiters} ล. (โบนัส ฿${fmtMoney(preview.fuelBonus)})` :
                     preview.diffLiters < 0 ? `เกินเกณฑ์ ${Math.abs(preview.diffLiters)} ล.` : 'ยังไม่กรอกลิตรจริง'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">ค่าน้ำมันจริง</div>
                  <div className="text-base font-bold text-rose-300">฿{fmtMoney(preview.actualFuelCost)}</div>
                </div>
                {canSeeProfit && (
                  <div>
                    <div className="text-[11px] text-slate-400">กำไรสุทธิเที่ยวนี้</div>
                    <div className={`text-lg font-bold ${preview.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      ฿{fmtMoney(preview.netProfit)}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">หมายเหตุเพิ่มเติม</label>
                <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="เช่น รอโหลด 2 ชม., ปั๊ม ปตท. กม.45..." />
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50">
                  ยกเลิก
                </button>
                <button type="submit" disabled={saving} className="rounded-lg bg-blue-600 px-6 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
                  {saving ? 'กำลังบันทึก...' : 'บันทึกใบสั่งงาน'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* e-POD Photo Preview Modal */}
      {podModalUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 p-4" onClick={() => setPodModalUrl('')}>
          <div className="relative max-w-3xl max-h-[90vh] overflow-hidden rounded-2xl bg-white p-3 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between pb-2 mb-2 border-b">
              <span className="font-bold text-sm text-slate-800">หลักฐานการส่งมอบสินค้า (e-POD / EIR)</span>
              <button onClick={() => setPodModalUrl('')} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>
            <img src={podModalUrl} alt="e-POD" className="max-h-[78vh] w-auto mx-auto rounded-lg object-contain" />
          </div>
        </div>
      )}

      {/* Soft-Cancel Job Modal (เก็บประวัติ 100% + เหตุผล + ค่าเสียเที่ยว) */}
      {cancelModalJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4" onClick={() => setCancelModalJob(null)}>
          <form onSubmit={submitCancelJob} className="animate-fade-up w-full max-w-md rounded-2xl bg-white p-5 sm:p-6 shadow-2xl space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-base font-extrabold text-amber-800">
                <Ban className="h-5 w-5 text-amber-600" />
                ยกเลิกใบงาน (เก็บประวัติ 100%)
              </h3>
              <button type="button" onClick={() => setCancelModalJob(null)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>
            <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-700">
              ใบงาน: <b>{cancelModalJob.job_no}</b> • {cancelModalJob.customer_name} ({cancelModalJob.route_name})
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">เหตุผลการยกเลิก *</label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {['ลูกค้ายกเลิก / แคนเซิลตู้', 'เรือดีเลย์ / เลื่อนเปิดตู้', 'รถเสีย / เปลี่ยนแผนจัดรถ', 'เอกสารท่าเรือไม่พร้อม'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setCancelReason(preset)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold border ${
                      cancelReason === preset ? 'bg-amber-100 border-amber-400 text-amber-900' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <input
                type="text"
                required
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                placeholder="ระบุเหตุผลการยกเลิก..."
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">ค่าเสียเที่ยว / Dry Run Fee (บาท — ถ้าไม่คิดเงินใส่ 0)</label>
              <input
                type="number"
                min="0"
                value={dryRunFee}
                onChange={(e) => setDryRunFee(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setCancelModalJob(null)} className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-600">ปิด</button>
              <button type="submit" className="rounded-xl bg-amber-600 hover:bg-amber-700 px-5 py-2 text-xs font-extrabold text-white">ยืนยันยกเลิกงาน (เก็บประวัติ)</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
