import React, { useEffect, useState } from 'react';
import { api, fmtMoney } from '../api.js';
import { Plus, Trash2, MapPin, Disc, RefreshCw } from 'lucide-react';

const TRAILER_STATUSES = [
  'ว่างที่ลาน',
  'พ่วงกับหัวลาก',
  'วางจอดที่โรงงานลูกค้า (Drop)',
  'ซ่อมบำรุง'
];

export function TrailersPoolPanel({ trailers = [], trucks = [], onChanged }) {
  const [form, setForm] = useState({
    plate_tail: '',
    trailer_type: 'หางก้าง 40 ฟุต (3 เพลา)',
    axles: 3,
    status: 'ว่างที่ลาน',
    current_location: 'ลานจอดบริษัท',
    assigned_truck_id: '',
    notes: ''
  });

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!form.plate_tail.trim()) return;
    await api('/api/trailers', { method: 'POST', body: JSON.stringify(form) });
    setForm({
      plate_tail: '',
      trailer_type: 'หางก้าง 40 ฟุต (3 เพลา)',
      axles: 3,
      status: 'ว่างที่ลาน',
      current_location: 'ลานจอดบริษัท',
      assigned_truck_id: '',
      notes: ''
    });
    onChanged();
  };

  const quickUpdate = async (tr, patch) => {
    await api(`/api/trailers/${tr.id}`, { method: 'PUT', body: JSON.stringify({ ...tr, ...patch }) });
    onChanged();
  };

  const handleDelete = async (id) => {
    if (!confirm('ยืนยันลบข้อมูลหางพ่วงคันนี้?')) return;
    await api(`/api/trailers/${id}`, { method: 'DELETE' });
    onChanged();
  };

  const countBy = (st) => trailers.filter((t) => t.status === st).length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
          <div className="text-xs text-emerald-700">ว่างที่ลาน (พร้อมพ่วง)</div>
          <div className="text-2xl font-bold text-emerald-800">{countBy('ว่างที่ลาน')} หาง</div>
        </div>
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-3">
          <div className="text-xs text-blue-700">พ่วงกับหัวลาก (กำลังวิ่ง)</div>
          <div className="text-2xl font-bold text-blue-800">{countBy('พ่วงกับหัวลาก')} หาง</div>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
          <div className="text-xs text-amber-700">วางจอดโรงงานลูกค้า (Drop)</div>
          <div className="text-2xl font-bold text-amber-800">{countBy('วางจอดที่โรงงานลูกค้า (Drop)')} หาง</div>
        </div>
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-3">
          <div className="text-xs text-rose-700">ซ่อมบำรุง / ยาง / เบรค</div>
          <div className="text-2xl font-bold text-rose-800">{countBy('ซ่อมบำรุง')} หาง</div>
        </div>
      </div>

      <form onSubmit={handleAdd} className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 md:grid-cols-6 gap-2.5 items-end">
        <div>
          <label className="text-xs text-slate-500">ทะเบียนหางพ่วง *</label>
          <input required value={form.plate_tail} onChange={(e) => setForm({ ...form, plate_tail: e.target.value })} placeholder="เช่น 71-9001 ชบ" className="w-full border rounded-lg px-2.5 py-1.5 text-sm" />
        </div>
        <div>
          <label className="text-xs text-slate-500">ประเภทหาง</label>
          <select value={form.trailer_type} onChange={(e) => setForm({ ...form, trailer_type: e.target.value })} className="w-full border rounded-lg px-2.5 py-1.5 text-sm">
            <option>หางก้าง 40 ฟุต (3 เพลา)</option>
            <option>หางก้าง 20 ฟุต (2 เพลา)</option>
            <option>หางพื้นเรียบ (Flatbed 40 ฟุต)</option>
            <option>หางดั๊มพ์ / คอกสูง</option>
          </select>
        </div>
        <div>
          <label className="text-xs text-slate-500">สถานะปัจจุบัน</label>
          <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full border rounded-lg px-2.5 py-1.5 text-sm">
            {TRAILER_STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs text-slate-500">พิกัด / โรงงานที่วางหาง</label>
          <input value={form.current_location} onChange={(e) => setForm({ ...form, current_location: e.target.value })} placeholder="ลานจอดบริษัท / นิคมฯ" className="w-full border rounded-lg px-2.5 py-1.5 text-sm" />
        </div>
        <div>
          <label className="text-xs text-slate-500">พ่วงหัวลาก (ถ้ามี)</label>
          <select value={form.assigned_truck_id} onChange={(e) => setForm({ ...form, assigned_truck_id: e.target.value })} className="w-full border rounded-lg px-2.5 py-1.5 text-sm">
            <option value="">-- ไม่ได้พ่วง --</option>
            {trucks.map((t) => <option key={t.id} value={t.id}>{t.plate_head}</option>)}
          </select>
        </div>
        <button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-3 py-1.5 text-sm font-medium flex items-center justify-center gap-1.5">
          <Plus className="w-4 h-4" /> เพิ่มหางพ่วง
        </button>
      </form>

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600 text-xs">
            <tr>
              <th className="text-left px-3 py-2.5">ทะเบียนหาง</th>
              <th className="text-left px-3 py-2.5">ประเภท</th>
              <th className="text-left px-3 py-2.5">สถานะ (สลับหัว-หาง Drop & Hook)</th>
              <th className="text-left px-3 py-2.5">พิกัดที่วางหางปัจจุบัน</th>
              <th className="text-left px-3 py-2.5">หัวลากที่พ่วงอยู่</th>
              <th className="text-center px-3 py-2.5">ลบ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {trailers.map((tr) => (
              <tr key={tr.id} className="hover:bg-slate-50">
                <td className="px-3 py-2 font-bold text-slate-800">{tr.plate_tail}</td>
                <td className="px-3 py-2 text-slate-600">{tr.trailer_type}</td>
                <td className="px-3 py-2">
                  <select
                    value={tr.status}
                    onChange={(e) => quickUpdate(tr, { status: e.target.value })}
                    className={`text-xs font-medium rounded-lg px-2 py-1 border ${
                      tr.status.includes('Drop') ? 'bg-amber-50 border-amber-300 text-amber-800' :
                      tr.status === 'ว่างที่ลาน' ? 'bg-emerald-50 border-emerald-300 text-emerald-800' :
                      tr.status === 'ซ่อมบำรุง' ? 'bg-rose-50 border-rose-300 text-rose-800' :
                      'bg-blue-50 border-blue-300 text-blue-800'
                    }`}
                  >
                    {TRAILER_STATUSES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </td>
                <td className="px-3 py-2">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <input
                      defaultValue={tr.current_location}
                      onBlur={(e) => {
                        if (e.target.value !== tr.current_location) quickUpdate(tr, { current_location: e.target.value });
                      }}
                      className="border border-transparent hover:border-slate-300 focus:border-blue-500 rounded px-1.5 py-0.5 text-xs w-48 bg-transparent focus:bg-white"
                    />
                  </div>
                </td>
                <td className="px-3 py-2">
                  <select
                    value={tr.assigned_truck_id || ''}
                    onChange={(e) => quickUpdate(tr, { assigned_truck_id: e.target.value || null, status: e.target.value ? 'พ่วงกับหัวลาก' : tr.status })}
                    className="border rounded px-2 py-1 text-xs"
                  >
                    <option value="">-- ถอดหาง (อิสระ) --</option>
                    {trucks.map((t) => <option key={t.id} value={t.id}>{t.plate_head}</option>)}
                  </select>
                </td>
                <td className="px-3 py-2 text-center">
                  <button onClick={() => handleDelete(tr.id)} className="text-rose-500 hover:bg-rose-50 p-1 rounded"><Trash2 className="w-4 h-4" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function SubcontractorsPanel({ subcontractors = [], onChanged }) {
  const [form, setForm] = useState({
    company_name: '',
    contact_phone: '',
    truck_plate: '',
    tax_id: '',
    bank_account: '',
    wht_rate: 1,
    notes: ''
  });

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!form.company_name.trim()) return;
    await api('/api/subcontractors', { method: 'POST', body: JSON.stringify(form) });
    setForm({ company_name: '', contact_phone: '', truck_plate: '', tax_id: '', bank_account: '', wht_rate: 1, notes: '' });
    onChanged();
  };

  const handleDelete = async (id) => {
    if (!confirm('ยืนยันลบข้อมูลรถร่วมรายนี้?')) return;
    await api(`/api/subcontractors/${id}`, { method: 'DELETE' });
    onChanged();
  };

  const sumPayable = subcontractors.reduce((s, r) => s + Number(r.total_payable || 0), 0);
  const sumWht = subcontractors.reduce((s, r) => s + Number(r.wht_amount || 0), 0);
  const sumNet = subcontractors.reduce((s, r) => s + Number(r.net_payable || 0), 0);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3">
          <div className="text-xs text-indigo-700">ยอดจ้างรถร่วมสะสมทั้งหมด</div>
          <div className="text-xl font-bold text-indigo-900">฿{fmtMoney(sumPayable)}</div>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
          <div className="text-xs text-amber-700">หัก ณ ที่จ่าย 1% (นำส่ง ภ.ง.ด.3 / 53)</div>
          <div className="text-xl font-bold text-amber-900">฿{fmtMoney(sumWht)}</div>
        </div>
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
          <div className="text-xs text-emerald-700">ยอดโอนจ่ายสุทธิให้รถร่วม</div>
          <div className="text-xl font-bold text-emerald-900">฿{fmtMoney(sumNet)}</div>
        </div>
      </div>

      <form onSubmit={handleAdd} className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 md:grid-cols-6 gap-2.5 items-end">
        <div className="md:col-span-2">
          <label className="text-xs text-slate-500">ชื่อบริษัทรถร่วม / เจ้าของรถ *</label>
          <input required value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} placeholder="หจก. เจริญกิจทรานสปอร์ต" className="w-full border rounded-lg px-2.5 py-1.5 text-sm" />
        </div>
        <div>
          <label className="text-xs text-slate-500">เบอร์โทร / ทะเบียนรถ</label>
          <input value={form.contact_phone} onChange={(e) => setForm({ ...form, contact_phone: e.target.value })} placeholder="081-xxx-xxxx" className="w-full border rounded-lg px-2.5 py-1.5 text-sm" />
        </div>
        <div>
          <label className="text-xs text-slate-500">เลขผู้เสียภาษี 13 หลัก</label>
          <input value={form.tax_id} onChange={(e) => setForm({ ...form, tax_id: e.target.value })} placeholder="01035xxxxxxxx" className="w-full border rounded-lg px-2.5 py-1.5 text-sm" />
        </div>
        <div>
          <label className="text-xs text-slate-500">เลขบัญชีรับโอน</label>
          <input value={form.bank_account} onChange={(e) => setForm({ ...form, bank_account: e.target.value })} placeholder="กสิกร 123-4-xxxxx-x" className="w-full border rounded-lg px-2.5 py-1.5 text-sm" />
        </div>
        <button type="submit" className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg px-3 py-1.5 text-sm font-medium flex items-center justify-center gap-1.5">
          <Plus className="w-4 h-4" /> เพิ่มรถร่วม
        </button>
      </form>

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600 text-xs">
            <tr>
              <th className="text-left px-3 py-2.5">ชื่อรถร่วม / 3PL</th>
              <th className="text-left px-3 py-2.5">เบอร์โทร / เลขภาษี</th>
              <th className="text-left px-3 py-2.5">บัญชีธนาคาร</th>
              <th className="text-right px-3 py-2.5">จำนวนเที่ยว</th>
              <th className="text-right px-3 py-2.5">ยอดจ้างรวม</th>
              <th className="text-right px-3 py-2.5">หัก ณ ที่จ่าย 1%</th>
              <th className="text-right px-3 py-2.5">โอนสุทธิ</th>
              <th className="text-center px-3 py-2.5">ลบ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {subcontractors.map((s) => (
              <tr key={s.id} className="hover:bg-slate-50">
                <td className="px-3 py-2 font-bold text-slate-800">
                  {s.company_name}
                  {s.truck_plate && <div className="text-[11px] font-normal text-slate-400">ทะเบียน: {s.truck_plate}</div>}
                </td>
                <td className="px-3 py-2 text-xs text-slate-600">
                  <div>{s.contact_phone || '-'}</div>
                  <div className="text-slate-400">{s.tax_id || '-'}</div>
                </td>
                <td className="px-3 py-2 text-xs text-slate-600">{s.bank_account || '-'}</td>
                <td className="px-3 py-2 text-right font-medium">{s.total_trips || 0} เที่ยว</td>
                <td className="px-3 py-2 text-right font-medium">฿{fmtMoney(s.total_payable || 0)}</td>
                <td className="px-3 py-2 text-right text-amber-700">-฿{fmtMoney(s.wht_amount || 0)}</td>
                <td className="px-3 py-2 text-right font-bold text-emerald-700">฿{fmtMoney(s.net_payable || 0)}</td>
                <td className="px-3 py-2 text-center">
                  <button onClick={() => handleDelete(s.id)} className="text-rose-500 hover:bg-rose-50 p-1 rounded"><Trash2 className="w-4 h-4" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function TiresRegistryPanel({ trucks = [] }) {
  const [tires, setTires] = useState([]);
  const [form, setForm] = useState({
    truck_id: trucks[0]?.id || '',
    position: 'ล้อหน้าซ้าย (1L)',
    serial_no: '',
    brand: 'Bridgestone R156',
    install_date: new Date().toISOString().slice(0, 10),
    install_mileage: 0,
    price: 12500,
    status: 'ใช้งานอยู่'
  });

  const loadTires = async () => {
    const rows = await api('/api/tires');
    setTires(rows);
  };

  useEffect(() => {
    loadTires();
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!form.serial_no.trim() || !form.truck_id) return;
    await api('/api/tires', { method: 'POST', body: JSON.stringify(form) });
    setForm({ ...form, serial_no: '' });
    loadTires();
  };

  const handleDelete = async (id) => {
    if (!confirm('ลบทะเบียนยางเส้นนี้?')) return;
    await api(`/api/tires/${id}`, { method: 'DELETE' });
    loadTires();
  };

  return (
    <div className="space-y-4">
      <div className="bg-slate-800 text-white rounded-xl p-4 flex items-center justify-between">
        <div>
          <div className="font-bold flex items-center gap-2"><Disc className="w-5 h-5 text-amber-400" /> ทะเบียนคุมซีเรียลยางรถหัวลาก (Tire Serial Registry)</div>
          <div className="text-xs text-slate-300 mt-0.5">ป้องกันการสลับยาง/ขโมยยางระหว่างทาง และเช็กอายุการใช้งานจริงต่อเส้น</div>
        </div>
        <button onClick={loadTires} className="bg-slate-700 hover:bg-slate-600 px-3 py-1.5 rounded-lg text-xs flex items-center gap-1"><RefreshCw className="w-3.5 h-3.5" /> รีเฟรช</button>
      </div>

      <form onSubmit={handleAdd} className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 md:grid-cols-7 gap-2.5 items-end">
        <div>
          <label className="text-xs text-slate-500">รถหัวลาก *</label>
          <select required value={form.truck_id} onChange={(e) => setForm({ ...form, truck_id: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm">
            <option value="">-- เลือกรถ --</option>
            {trucks.map((t) => <option key={t.id} value={t.id}>{t.plate_head}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs text-slate-500">ตำแหน่งล้อ</label>
          <select value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm">
            <option>ล้อหน้าซ้าย (1L)</option>
            <option>ล้อหน้าขวา (1R)</option>
            <option>เพลาขับหน้า-ซ้ายนอก (2LO)</option>
            <option>เพลาขับหน้า-ซ้ายใน (2LI)</option>
            <option>เพลาขับหน้า-ขวานอก (2RO)</option>
            <option>เพลาขับหน้า-ขวาใน (2RI)</option>
            <option>เพลาขับหลัง-ซ้าย (3L)</option>
            <option>เพลาขับหลัง-ขวา (3R)</option>
            <option>ยางอะไหล่</option>
          </select>
        </div>
        <div>
          <label className="text-xs text-slate-500">เลขซีเรียลยาง (Serial) *</label>
          <input required value={form.serial_no} onChange={(e) => setForm({ ...form, serial_no: e.target.value })} placeholder="BS-2026-0018" className="w-full border rounded-lg px-2 py-1.5 text-sm" />
        </div>
        <div>
          <label className="text-xs text-slate-500">ยี่ห้อ/รุ่น</label>
          <input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
        </div>
        <div>
          <label className="text-xs text-slate-500">เลขไมล์ตอนใส่</label>
          <input type="number" value={form.install_mileage} onChange={(e) => setForm({ ...form, install_mileage: Number(e.target.value) })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
        </div>
        <div>
          <label className="text-xs text-slate-500">ราคา/เส้น (฿)</label>
          <input type="number" value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
        </div>
        <button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-3 py-1.5 text-sm font-medium flex items-center justify-center gap-1">
          <Plus className="w-4 h-4" /> บันทึกยาง
        </button>
      </form>

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600 text-xs">
            <tr>
              <th className="text-left px-3 py-2.5">ทะเบียนรถ</th>
              <th className="text-left px-3 py-2.5">ตำแหน่งล้อ</th>
              <th className="text-left px-3 py-2.5">Serial No.</th>
              <th className="text-left px-3 py-2.5">ยี่ห้อ/รุ่น</th>
              <th className="text-left px-3 py-2.5">วันที่ติดตั้ง</th>
              <th className="text-right px-3 py-2.5">ไมล์ตอนใส่</th>
              <th className="text-right px-3 py-2.5">ระยะทางที่วิ่งแล้ว</th>
              <th className="text-center px-3 py-2.5">ลบ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {tires.length === 0 ? (
              <tr><td colSpan="8" className="text-center py-6 text-slate-400">ยังไม่มีข้อมูลทะเบียนยาง กดเพิ่มด้านบนได้เลย</td></tr>
            ) : tires.map((t) => {
              const ranKm = Math.max(0, Number(t.current_mileage || 0) - Number(t.install_mileage || 0));
              return (
              <tr key={t.id} className="hover:bg-slate-50">
                <td className="px-3 py-2 font-bold text-slate-800">{t.plate_head || '-'}</td>
                <td className="px-3 py-2 text-slate-700">{t.position}</td>
                <td className="px-3 py-2 font-mono text-xs bg-slate-100 rounded px-1.5">{t.serial_no}</td>
                <td className="px-3 py-2 text-slate-600">{t.brand}</td>
                <td className="px-3 py-2 text-slate-600">{t.install_date}</td>
                <td className="px-3 py-2 text-right">{Number(t.install_mileage || 0).toLocaleString()} กม.</td>
                <td className="px-3 py-2 text-right font-semibold text-blue-700">{ranKm.toLocaleString()} กม.</td>
                <td className="px-3 py-2 text-center">
                  <button onClick={() => handleDelete(t.id)} className="text-rose-500 hover:bg-rose-50 p-1 rounded"><Trash2 className="w-4 h-4" /></button>
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
