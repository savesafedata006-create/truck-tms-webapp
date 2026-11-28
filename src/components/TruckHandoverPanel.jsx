import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeftRight, Printer, X, CheckCircle2, Plus, Trash2, Download
} from 'lucide-react';
import { api, fmtMoney, printOfficialA4 } from '../api.js';

const DEFAULT_EQUIPMENT = [
  { name: 'แม่แรงไฮดรอลิก + ด้ามโยก', qty: '1 ชุด', status: 'ครบปกติ', note: '' },
  { name: 'บล็อกขันล้อ + แป๊บต่อ', qty: '1 ชุด', status: 'ครบปกติ', note: '' },
  { name: 'ยางอะไหล่ (หัว/หาง)', qty: '1 เส้น', status: 'ครบปกติ', note: '' },
  { name: 'ถังดับเพลิงประจำรถ', qty: '1 ถัง', status: 'ครบปกติ', note: '' },
  { name: 'หมอนรองล้อ (Wheel Chock)', qty: '2 ชิ้น', status: 'ครบปกติ', note: '' },
  { name: 'กรวยยาง / ป้ายสามเหลี่ยมฉุกเฉิน', qty: '1 ชุด', status: 'ครบปกติ', note: '' },
  { name: 'สายรัด / สเตย์ / โซ่รัดของ', qty: '4 เส้น', status: 'ครบปกติ', note: '' },
  { name: 'ผ้าใบคลุมสินค้า', qty: '1 ผืน', status: 'ครบปกติ', note: '' },
  { name: 'บัตรเติมน้ำมัน (Fleet Card)', qty: '1 ใบ', status: 'ครบปกติ', note: '' },
  { name: 'กุญแจรถ + กุญแจฝาถังน้ำมัน', qty: '1 พวง', status: 'ครบปกติ', note: '' },
  { name: 'แฟ้มเอกสารรถ (สำเนาทะเบียน/พรบ./ประกัน)', qty: '1 แฟ้ม', status: 'ครบปกติ', note: '' },
  { name: 'เครื่องรูดใบขับขี่ GPS + กล้องหน้ารถ', qty: '1 ชุด', status: 'ครบปกติ', note: '' }
];

export default function TruckHandoverPanel({ trucks, drivers, onRefresh }) {
  const [handovers, setHandovers] = useState([]);
  const [filterTruckId, setFilterTruckId] = useState('');
  const [filterDriverId, setFilterDriverId] = useState('');
  const [onlyIssues, setOnlyIssues] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [printRecord, setPrintRecord] = useState(null);

  const [form, setForm] = useState({
    truck_id: '',
    driver_id: '',
    action_type: 'รับรถ (ประจำ/ถาวร)',
    handover_date: new Date().toISOString().slice(0, 10),
    mileage: 0,
    fuel_level: '1/2 ถัง',
    equipment_check: DEFAULT_EQUIPMENT.map((x) => ({ ...x })),
    damage_notes: '',
    deduct_amount: 0,
    recorded_by: 'เจ้าหน้าที่จัดรถ'
  });

  const loadHandovers = useCallback(async () => {
    const q = filterTruckId ? `?truck_id=${filterTruckId}` : '';
    const rows = await api(`/api/handovers${q}`);
    setHandovers(rows);
  }, [filterTruckId]);

  useEffect(() => {
    loadHandovers();
  }, [loadHandovers]);

  const openHandoverModal = (truck) => {
    setForm({
      truck_id: truck ? String(truck.id) : (trucks[0]?.id ? String(trucks[0].id) : ''),
      driver_id: truck?.assigned_driver_id ? String(truck.assigned_driver_id) : (drivers[0]?.id ? String(drivers[0].id) : ''),
      action_type: truck?.assigned_driver_id ? 'คืนรถ (ลงจากรถ)' : 'รับรถ (ประจำ/ถาวร)',
      handover_date: new Date().toISOString().slice(0, 10),
      mileage: truck?.current_mileage || 0,
      fuel_level: '1/2 ถัง',
      equipment_check: DEFAULT_EQUIPMENT.map((x) => ({ ...x })),
      damage_notes: '',
      deduct_amount: 0,
      recorded_by: 'เจ้าหน้าที่จัดรถ'
    });
    setModalOpen(true);
  };

  const setEquipStatus = (idx, status) => {
    setForm((f) => {
      const next = [...f.equipment_check];
      next[idx] = { ...next[idx], status };
      return { ...f, equipment_check: next };
    });
  };

  const setEquipNote = (idx, note) => {
    setForm((f) => {
      const next = [...f.equipment_check];
      next[idx] = { ...next[idx], note };
      return { ...f, equipment_check: next };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await api('/api/handovers', { method: 'POST', body: JSON.stringify(form) });
    setModalOpen(false);
    await loadHandovers();
    onRefresh();
  };

  const handleDelete = async (id) => {
    if (!confirm('ยืนยันลบประวัติการส่งมอบนี้?')) return;
    await api(`/api/handovers/${id}`, { method: 'DELETE' });
    loadHandovers();
  };

  const filteredHandovers = handovers.filter((h) => {
    if (filterDriverId && String(h.driver_id) !== String(filterDriverId)) return false;
    if (onlyIssues) {
      const hasIssue = (h.equipment_check || []).some((e) => e.status === 'ชำรุด' || e.status === 'สูญหาย') || Number(h.deduct_amount || 0) > 0;
      if (!hasIssue) return false;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* 1. Current Truck Occupancy Status */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-slate-800">สถานะผู้ถือครองรถหัวลากปัจจุบัน (ขึ้นถาวร / ชั่วคราว / ว่าง / จอดซ่อม)</h3>
            <p className="text-xs text-slate-500">กดปุ่ม "รับ–ส่งมอบรถ" เพื่อบันทึกคนขึ้น–ลงรถและตรวจเช็กอุปกรณ์ประจำรถ 12 รายการ</p>
          </div>
          <button
            onClick={() => openHandoverModal(trucks[0])}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" /> บันทึกรับ–ส่งมอบรถใหม่
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {trucks.map((t) => {
            const type = t.assignment_type || 'ว่าง / ไม่มีคนขับ';
            const badgeColor =
              type.includes('ประจำ') ? 'bg-emerald-100 text-emerald-800' :
              type.includes('ชั่วคราว') ? 'bg-blue-100 text-blue-800' :
              type.includes('ซ่อม') ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800';
            return (
              <div key={t.id} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">{t.plate_head}</span>
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badgeColor}`}>{type}</span>
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">{t.brand} ({t.trailer_type})</div>
                  <div className="mt-2 rounded-lg bg-white px-3 py-2 text-xs">
                    <span className="text-slate-400">ผู้ถือรถปัจจุบัน: </span>
                    <b className="text-slate-800">{t.assigned_driver_name || 'ไม่มีคนขับประจำ'}</b>
                  </div>
                </div>
                <button
                  onClick={() => openHandoverModal(t)}
                  className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-white py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  {t.assigned_driver_id ? 'คืนรถ / เปลี่ยนคนขับ / ส่งซ่อม' : 'จ่ายรถให้คนขับ / ส่งซ่อม'}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Handover History Log */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-slate-800">ประวัติการขึ้น–ลงรถ & ตรวจอุปกรณ์ย้อนหลัง ({filteredHandovers.length} รายการ)</h3>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterTruckId}
              onChange={(e) => setFilterTruckId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium"
            >
              <option value="">รถทุกคัน</option>
              {trucks.map((t) => <option key={t.id} value={t.id}>เฉพาะรถ {t.plate_head}</option>)}
            </select>
            <select
              value={filterDriverId}
              onChange={(e) => setFilterDriverId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium"
            >
              <option value="">คนขับทุกคน</option>
              {drivers.map((d) => <option key={d.id} value={d.id}>เฉพาะ {d.name}</option>)}
            </select>
            <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50/50 px-2.5 py-1.5 text-xs font-medium text-rose-800">
              <input type="checkbox" checked={onlyIssues} onChange={(e) => setOnlyIssues(e.target.checked)} className="h-3.5 w-3.5 rounded text-rose-600" />
              เฉพาะที่มีของหาย/ชำรุด
            </label>
            <a
              href="/api/export/handovers"
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <Download className="h-3.5 w-3.5" /> Export Excel
            </a>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
              <tr>
                <th className="px-3 py-2.5">วันที่ / รายการ</th>
                <th className="px-3 py-2.5">ทะเบียนรถ & คนขับ</th>
                <th className="px-3 py-2.5">ไมล์ / น้ำมัน</th>
                <th className="px-3 py-2.5">ผลตรวจอุปกรณ์ประจำรถ (12 รายการ)</th>
                <th className="px-3 py-2.5 text-right">ค่าเสียหาย</th>
                <th className="px-3 py-2.5 text-center">ใบเซ็นรับ–คืน</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredHandovers.map((h) => {
                const damaged = (h.equipment_check || []).filter((e) => e.status === 'ชำรุด');
                const missing = (h.equipment_check || []).filter((e) => e.status === 'สูญหาย');
                return (
                  <tr key={h.id} className="hover:bg-slate-50">
                    <td className="px-3 py-3">
                      <div className="font-bold text-slate-800">{h.handover_date}</div>
                      <span className={`mt-1 inline-block rounded px-2 py-0.5 text-[11px] font-semibold ${
                        h.action_type.includes('ถาวร') ? 'bg-emerald-100 text-emerald-800' :
                        h.action_type.includes('ชั่วคราว') ? 'bg-blue-100 text-blue-800' :
                        h.action_type.includes('ซ่อม') ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {h.action_type}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-bold text-slate-800">{h.plate_head}</div>
                      <div className="text-slate-600">คนขับ: {h.driver_name || '-'}</div>
                    </td>
                    <td className="px-3 py-3">
                      <div>{fmtMoney(h.mileage)} กม.</div>
                      <div className="text-slate-400">น้ำมัน: {h.fuel_level}</div>
                    </td>
                    <td className="px-3 py-3">
                      {damaged.length === 0 && missing.length === 0 ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" /> อุปกรณ์ครบปกติทุกชิ้น
                        </span>
                      ) : (
                        <div className="space-y-1">
                          {missing.length > 0 && (
                            <div className="font-semibold text-rose-700">
                              ❌ สูญหาย ({missing.length}): {missing.map((x) => x.name).join(', ')}
                            </div>
                          )}
                          {damaged.length > 0 && (
                            <div className="font-semibold text-amber-700">
                              ⚠️ ชำรุด ({damaged.length}): {damaged.map((x) => x.name).join(', ')}
                            </div>
                          )}
                        </div>
                      )}
                      {h.damage_notes && <div className="mt-0.5 text-slate-500">หมายเหตุ: {h.damage_notes}</div>}
                    </td>
                    <td className="px-3 py-3 text-right font-bold text-rose-600">
                      {h.deduct_amount > 0 ? `฿${fmtMoney(h.deduct_amount)}` : '-'}
                    </td>
                    <td className="px-3 py-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button onClick={() => setPrintRecord(h)} className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-slate-700 hover:bg-blue-50 hover:text-blue-700">
                          <Printer className="h-3.5 w-3.5" /> พิมพ์ A4
                        </button>
                        <button onClick={() => handleDelete(h.id)} className="rounded p-1 text-slate-400 hover:text-rose-600">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredHandovers.length === 0 && (
                <tr><td colSpan={6} className="py-8 text-center text-slate-400">ยังไม่มีประวัติการรับ–ส่งมอบรถ กดปุ่ม "บันทึกรับ–ส่งมอบรถใหม่" ด้านบนเพื่อเริ่มต้น</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Record Handover & Equipment Check */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
              <h3 className="text-lg font-bold text-slate-800">บันทึกรับ–ส่งมอบรถ & ตรวจเช็กอุปกรณ์ประจำรถ</h3>
              <button onClick={() => setModalOpen(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-6 text-sm">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">ทะเบียนรถ *</label>
                  <select required value={form.truck_id} onChange={(e) => setForm({ ...form, truck_id: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2">
                    {trucks.map((t) => <option key={t.id} value={t.id}>{t.plate_head} ({t.brand})</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">ประเภทรายการ *</label>
                  <select value={form.action_type} onChange={(e) => setForm({ ...form, action_type: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-blue-50/40 px-3 py-2 font-semibold">
                    <option>รับรถ (ประจำ/ถาวร)</option>
                    <option>รับรถ (ชั่วคราว/ขับแทน)</option>
                    <option>คืนรถ (ลงจากรถ)</option>
                    <option>ส่งเข้าซ่อม</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">พนักงานขับรถ (พขร.)</label>
                  <select value={form.driver_id} onChange={(e) => setForm({ ...form, driver_id: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2">
                    <option value="">-- ไม่มีคนขับ / อู่ซ่อม --</option>
                    {drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-600">วันที่รับ/ส่งมอบ</label>
                  <input type="date" required value={form.handover_date} onChange={(e) => setForm({ ...form, handover_date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-600">เลขไมล์ปัจจุบัน (กม.)</label>
                  <input type="number" value={form.mileage} onChange={(e) => setForm({ ...form, mileage: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-600">ระดับน้ำมันในถัง</label>
                  <select value={form.fuel_level} onChange={(e) => setForm({ ...form, fuel_level: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2">
                    <option>เต็มถัง</option><option>3/4 ถัง</option><option>1/2 ถัง</option><option>1/4 ถัง</option><option>ใกล้หมดถัง</option>
                  </select>
                </div>
              </div>

              {/* Equipment Checklist */}
              <div className="rounded-xl border border-slate-200 p-4">
                <h4 className="mb-3 text-xs font-bold text-slate-800">เช็กลิสต์อุปกรณ์ประจำรถตั้งต้น (คลิกเลือกสถานะแต่ละชิ้น)</h4>
                <div className="divide-y divide-slate-100">
                  {form.equipment_check.map((eq, idx) => (
                    <div key={eq.name} className="grid grid-cols-1 items-center gap-2 py-2 sm:grid-cols-12">
                      <div className="text-xs font-medium text-slate-800 sm:col-span-5">
                        {idx + 1}. {eq.name} <span className="text-slate-400">({eq.qty})</span>
                      </div>
                      <div className="flex gap-1 sm:col-span-4">
                        {['ครบปกติ', 'ชำรุด', 'สูญหาย'].map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setEquipStatus(idx, st)}
                            className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                              eq.status === st
                                ? st === 'ครบปกติ' ? 'bg-emerald-600 text-white' : st === 'ชำรุด' ? 'bg-amber-500 text-white' : 'bg-rose-600 text-white'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                      <div className="sm:col-span-3">
                        <input
                          value={eq.note}
                          onChange={(e) => setEquipNote(idx, e.target.value)}
                          placeholder="หมายเหตุ (ถ้ามี)"
                          className="w-full rounded border border-slate-200 px-2 py-1 text-xs"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs text-slate-600">หมายเหตุสภาพตัวรถ / รอยชน / รายละเอียดของเสียหาย</label>
                  <input value={form.damage_notes} onChange={(e) => setForm({ ...form, damage_notes: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2" placeholder="เช่น กระจกมองข้างซ้ายร้าว, สายรัดหาย 1 เส้น..." />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-rose-700">ยอดประเมินหักค่าเสียหาย (บาท)</label>
                  <input type="number" value={form.deduct_amount} onChange={(e) => setForm({ ...form, deduct_amount: e.target.value })}
                    className="w-full rounded-lg border border-rose-300 px-3 py-2 font-bold text-rose-700" />
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-slate-700">ยกเลิก</button>
                <button type="submit" className="rounded-lg bg-blue-600 px-6 py-2 font-semibold text-white hover:bg-blue-700">บันทึกการรับ–ส่งมอบรถ</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Handover Form A4 */}
      {printRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="no-print flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-3">
              <span className="text-sm font-bold text-slate-700">ใบรับ–ส่งมอบรถและตรวจเช็กอุปกรณ์ประจำรถ (A4)</span>
              <div className="flex gap-2">
                <button onClick={() => printOfficialA4(`Handover_${printRecord.plate_head}`)} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white">
                  <Printer className="h-4 w-4" /> พิมพ์ A4 / PDF
                </button>
                <button onClick={() => setPrintRecord(null)} className="rounded p-1 text-slate-400 hover:bg-slate-200"><X className="h-5 w-5" /></button>
              </div>
            </div>
            <div id="printable-payslip" className="flex-1 overflow-y-auto p-8 text-xs text-slate-800">
              <div className="border-b-2 border-slate-900 pb-3 text-center">
                <h2 className="text-lg font-bold">ใบรับ–ส่งมอบรถหัวลากและตรวจเช็กอุปกรณ์ประจำรถ</h2>
                <p className="text-xs font-semibold text-blue-800">รายการ: {printRecord.action_type} • วันที่ {printRecord.handover_date}</p>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-lg border border-slate-300 p-3.5">
                <div><b>ทะเบียนรถ (หัว/หาง):</b> {printRecord.plate_head} / {printRecord.plate_tail || '-'} ({printRecord.brand})</div>
                <div><b>พนักงานขับรถ:</b> {printRecord.driver_name || '-'}</div>
                <div><b>เลขไมล์ ณ วันตรวจ:</b> {fmtMoney(printRecord.mileage)} กม.</div>
                <div><b>ระดับน้ำมันในถัง:</b> {printRecord.fuel_level}</div>
              </div>

              <table className="mt-4 w-full border-collapse border border-slate-400">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="w-10 border border-slate-400 px-2 py-1.5 text-center">ที่</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-left">รายการอุปกรณ์ประจำรถ</th>
                    <th className="w-20 border border-slate-400 px-2 py-1.5 text-center">จำนวน</th>
                    <th className="w-24 border border-slate-400 px-2 py-1.5 text-center">สถานะ</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-left">หมายเหตุ</th>
                  </tr>
                </thead>
                <tbody>
                  {(printRecord.equipment_check || []).map((eq, i) => (
                    <tr key={i}>
                      <td className="border border-slate-400 px-2 py-1 text-center">{i + 1}</td>
                      <td className="border border-slate-400 px-2 py-1">{eq.name}</td>
                      <td className="border border-slate-400 px-2 py-1 text-center">{eq.qty}</td>
                      <td className={`border border-slate-400 px-2 py-1 text-center font-bold ${
                        eq.status === 'สูญหาย' ? 'text-rose-700' : eq.status === 'ชำรุด' ? 'text-amber-700' : 'text-emerald-700'
                      }`}>{eq.status}</td>
                      <td className="border border-slate-400 px-2 py-1">{eq.note || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="mt-3 rounded-lg border border-slate-300 p-3">
                <div><b>หมายเหตุสภาพรถ / ความเสียหาย:</b> {printRecord.damage_notes || 'ไม่มี'}</div>
                {printRecord.deduct_amount > 0 && (
                  <div className="mt-1 font-bold text-rose-700">ยอดประเมินหักค่าเสียหายอุปกรณ์: ฿{fmtMoney(printRecord.deduct_amount)}</div>
                )}
              </div>

              <div className="mt-10 grid grid-cols-2 gap-8 pt-4 text-center">
                <div><div className="mx-auto mb-1 w-48 border-b border-slate-400 pt-8"></div><b>พนักงานขับรถ ({printRecord.driver_name || '....................'})</b><div className="text-[11px] text-slate-400">รับทราบรายการอุปกรณ์และสภาพรถข้างต้น</div></div>
                <div><div className="mx-auto mb-1 w-48 border-b border-slate-400 pt-8"></div><b>ผู้ตรวจรับ / ส่งมอบ ({printRecord.recorded_by})</b><div className="text-[11px] text-slate-400">วันที่ ......../......../........</div></div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
