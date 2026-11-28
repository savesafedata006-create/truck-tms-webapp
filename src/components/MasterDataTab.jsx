import React, { useState } from 'react';
import { Truck, Users, MapPin, Wrench, Plus, Trash2, Edit3, Printer, X, ArrowLeftRight, Link2, ExternalLink, Check, Layers, Handshake, Disc, QrCode, ShieldAlert } from 'lucide-react';
import { api, fmtMoney, printOfficialA4 } from '../api.js';
import TruckHandoverPanel from './TruckHandoverPanel.jsx';
import { TrailersPoolPanel, SubcontractorsPanel, TiresRegistryPanel } from './FleetExtraPanels.jsx';
import { JobBoardAdminPanel } from './PublicJobBoardPage.jsx';
import DriverBlacklistPanel from './DriverBlacklistPanel.jsx';

const EMPTY_DRIVER = {
  driver_doc_no: '', assigned_set: '',
  name: '', nickname: '', id_card_no: '', id_card_expiry: '', birth_date: '', blood_type: '', medical_info: '',
  phone: '', line_id: '', address: '', registered_address: '',
  license_type: 'ท.3', license_no: '', license_expiry: '',
  port_pass_no: '', port_pass_expiry: '', health_check_date: '',
  start_date: '', base_salary: 13000, bank_account: '',
  deposit_amount: 0, deposit_target: 10000, deposit_monthly: 1000,
  emergency_contact: '',
  emergency_name_1: '', emergency_relation_1: '', emergency_phone_1: '',
  emergency_name_2: '', emergency_relation_2: '', emergency_phone_2: '',
  guarantor_name: '', guarantor_id_card: '', guarantor_phone: '', guarantor_address: '',
  status: 'พร้อมใช้งาน', notes: ''
};

export default function MasterDataTab({ trucks, drivers, routes, maintenance, trailers = [], subcontractors = [], onRefresh }) {
  const [subTab, setSubTab] = useState('trucks');
  const [driverModalOpen, setDriverModalOpen] = useState(false);
  const [editingDriverId, setEditingDriverId] = useState(null);
  const [printDriver, setPrintDriver] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const registerUrl = `${window.location.origin}/?register=driver`;
  const copyRegisterLink = async () => {
    try {
      await navigator.clipboard.writeText(registerUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      alert(`ลิงก์ให้คนขับกรอกเอง: ${registerUrl}`);
    }
  };

  const [truckForm, setTruckForm] = useState({
    plate_head: '', plate_tail: '', trailer_type: 'หางก้าง 40 ฟุต', brand: '',
    empty_km_per_liter: 3.5, loaded_km_per_liter: 2.4, tax_expiry: '', insurance_expiry: '', current_mileage: 0, next_pm_mileage: 0
  });
  const [driverForm, setDriverForm] = useState(EMPTY_DRIVER);
  const [routeForm, setRouteForm] = useState({
    customer_name: '', route_name: '', origin: '', destination: '',
    empty_km: 0, loaded_km: 0, base_freight_price: 0, standard_trip_fee: 0, credit_days: 30
  });
  const [maintForm, setMaintForm] = useState({
    truck_id: trucks[0]?.id || '', service_date: new Date().toISOString().slice(0, 10),
    category: 'ถ่ายน้ำมันเครื่อง', description: '', cost: 0, mileage: 0
  });

  const addTruck = async (e) => {
    e.preventDefault();
    await api('/api/trucks', { method: 'POST', body: JSON.stringify(truckForm) });
    setTruckForm({ plate_head: '', plate_tail: '', trailer_type: 'หางก้าง 40 ฟุต', brand: '', empty_km_per_liter: 3.5, loaded_km_per_liter: 2.4, tax_expiry: '', insurance_expiry: '', current_mileage: 0, next_pm_mileage: 0 });
    onRefresh();
  };

  const updateTruckPm = async (t, nextPm) => {
    await api(`/api/trucks/${t.id}`, { method: 'PUT', body: JSON.stringify({ ...t, next_pm_mileage: Number(nextPm || 0) }) });
    onRefresh();
  };

  const openNewDriver = () => {
    setEditingDriverId(null);
    setDriverForm(EMPTY_DRIVER);
    setDriverModalOpen(true);
  };

  const openEditDriver = (d) => {
    setEditingDriverId(d.id);
    setDriverForm({ ...EMPTY_DRIVER, ...d });
    setDriverModalOpen(true);
  };

  const saveDriver = async (e) => {
    e.preventDefault();
    if (editingDriverId) {
      await api(`/api/drivers/${editingDriverId}`, { method: 'PUT', body: JSON.stringify(driverForm) });
    } else {
      await api('/api/drivers', { method: 'POST', body: JSON.stringify(driverForm) });
    }
    setDriverModalOpen(false);
    onRefresh();
  };

  const addRoute = async (e) => {
    e.preventDefault();
    await api('/api/routes', { method: 'POST', body: JSON.stringify(routeForm) });
    setRouteForm({ customer_name: '', route_name: '', origin: '', destination: '', empty_km: 0, loaded_km: 0, base_freight_price: 0, standard_trip_fee: 0, credit_days: 30 });
    onRefresh();
  };

  const addMaint = async (e) => {
    e.preventDefault();
    await api('/api/maintenance', { method: 'POST', body: JSON.stringify(maintForm) });
    setMaintForm({ truck_id: trucks[0]?.id || '', service_date: new Date().toISOString().slice(0, 10), category: 'ถ่ายน้ำมันเครื่อง', description: '', cost: 0, mileage: 0 });
    onRefresh();
  };

  const delItem = async (endpoint, id) => {
    if (!confirm('ยืนยันการลบข้อมูลนี้?')) return;
    await api(`/api/${endpoint}/${id}`, { method: 'DELETE' });
    onRefresh();
  };

  const tabs = [
    { id: 'trucks', label: `รถหัวลาก (${trucks.length})`, icon: Truck },
    { id: 'trailers', label: `หางพ่วง Drop&Hook (${trailers.length})`, icon: Layers },
    { id: 'subcontractors', label: `รถร่วม/3PL (${subcontractors.length})`, icon: Handshake },
    { id: 'tires', label: 'ทะเบียนยาง', icon: Disc },
    { id: 'handover', label: 'รับ–ส่งมอบรถ & อุปกรณ์', icon: ArrowLeftRight },
    { id: 'drivers', label: `คนขับ พขร. (${drivers.length})`, icon: Users },
    { id: 'blacklist', label: 'บัญชีดำ พขร. (PDPA)', icon: ShieldAlert },
    { id: 'jobboard', label: 'บอร์ดสมัครงาน & QR ติดออฟฟิศ', icon: QrCode },
    { id: 'routes', label: `ลูกค้า & เส้นทาง (${routes.length})`, icon: MapPin },
    { id: 'maint', label: `ประวัติซ่อมบำรุง (${maintenance.length})`, icon: Wrench }
  ];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-800">ฐานข้อมูลหลัก (Master Data & ซ่อมบำรุง)</h2>
        <p className="text-sm text-slate-500">จัดการทะเบียนรถหัวลาก เกณฑ์กินน้ำมัน คนขับ เส้นทางลูกค้า และประวัติซ่อมบำรุง</p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
                active ? 'bg-blue-600 text-white shadow-sm' : 'bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TRUCKS */}
      {subTab === 'trucks' && (
        <div className="space-y-4">
          <form onSubmit={addTruck} className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-4 text-xs shadow-xs sm:grid-cols-5">
            <input required placeholder="ทะเบียนหัว *" value={truckForm.plate_head} onChange={(e) => setTruckForm({ ...truckForm, plate_head: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2" />
            <input placeholder="ทะเบียนหาง" value={truckForm.plate_tail} onChange={(e) => setTruckForm({ ...truckForm, plate_tail: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2" />
            <input placeholder="ยี่ห้อ/รุ่น (เช่น Hino 700)" value={truckForm.brand} onChange={(e) => setTruckForm({ ...truckForm, brand: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2" />
            <input type="number" step="0.1" placeholder="วิ่งเปล่า (กม./ล.)" value={truckForm.empty_km_per_liter} onChange={(e) => setTruckForm({ ...truckForm, empty_km_per_liter: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2" />
            <input type="number" step="0.1" placeholder="วิ่งหนัก (กม./ล.)" value={truckForm.loaded_km_per_liter} onChange={(e) => setTruckForm({ ...truckForm, loaded_km_per_liter: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2" />
            <input placeholder="ประเภทหาง" value={truckForm.trailer_type} onChange={(e) => setTruckForm({ ...truckForm, trailer_type: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2" />
            <div>
              <span className="text-[10px] text-slate-400">วันหมดภาษี</span>
              <input type="date" value={truckForm.tax_expiry} onChange={(e) => setTruckForm({ ...truckForm, tax_expiry: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2 py-1.5" />
            </div>
            <div>
              <span className="text-[10px] text-slate-400">วันหมดประกัน</span>
              <input type="date" value={truckForm.insurance_expiry} onChange={(e) => setTruckForm({ ...truckForm, insurance_expiry: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2 py-1.5" />
            </div>
            <input type="number" placeholder="เลขไมล์ปัจจุบัน" value={truckForm.current_mileage} onChange={(e) => setTruckForm({ ...truckForm, current_mileage: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2" />
            <input type="number" placeholder="ไมล์เช็กระยะ PM ถัดไป" value={truckForm.next_pm_mileage} onChange={(e) => setTruckForm({ ...truckForm, next_pm_mileage: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2" />
            <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700">
              <Plus className="h-4 w-4" /> เพิ่มรถหัวลาก
            </button>
          </form>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-3">ทะเบียนหัว / หาง</th>
                  <th className="px-4 py-3">รุ่น / ประเภทหาง</th>
                  <th className="px-4 py-3 text-center">เกณฑ์น้ำมัน (เปล่า / หนัก)</th>
                  <th className="px-4 py-3">ภาษี / ประกันหมดอายุ</th>
                  <th className="px-4 py-3 text-right">เลขไมล์ / เป้า PM ถัดไป</th>
                  <th className="px-4 py-3 text-center">ลบ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {trucks.map((t) => {
                  const kmLeft = Number(t.next_pm_mileage || 0) - Number(t.current_mileage || 0);
                  const pmDue = Number(t.next_pm_mileage || 0) > 0 && kmLeft <= 1000;
                  return (
                  <tr key={t.id}>
                    <td className="px-4 py-3 font-semibold">{t.plate_head} <span className="font-normal text-slate-400">/ {t.plate_tail || '-'}</span></td>
                    <td className="px-4 py-3">{t.brand} <div className="text-xs text-slate-400">{t.trailer_type}</div></td>
                    <td className="px-4 py-3 text-center font-medium text-amber-700">{t.empty_km_per_liter} / {t.loaded_km_per_liter} กม./ล.</td>
                    <td className="px-4 py-3 text-xs">ภาษี: {t.tax_expiry || '-'} <br />ประกัน: {t.insurance_expiry || '-'}</td>
                    <td className="px-4 py-3 text-right">
                      <div>{fmtMoney(t.current_mileage)} กม.</div>
                      <div className="mt-0.5 flex items-center justify-end gap-1 text-[11px]">
                        <span className={pmDue ? 'font-bold text-rose-600' : 'text-slate-400'}>PM:</span>
                        <input
                          type="number"
                          defaultValue={t.next_pm_mileage || 0}
                          onBlur={(e) => {
                            if (Number(e.target.value) !== Number(t.next_pm_mileage || 0)) updateTruckPm(t, e.target.value);
                          }}
                          className={`w-24 rounded border px-1.5 py-0.5 text-right text-[11px] ${pmDue ? 'border-rose-300 bg-rose-50 font-bold text-rose-700' : 'border-slate-200 text-slate-600'}`}
                        />
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button onClick={() => delItem('trucks', t.id)} className="text-slate-400 hover:text-rose-600"><Trash2 className="h-4 w-4" /></button>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TRAILERS DROP & HOOK POOL */}
      {subTab === 'trailers' && (
        <TrailersPoolPanel trailers={trailers} trucks={trucks} onChanged={onRefresh} />
      )}

      {/* SUBCONTRACTORS / 3PL */}
      {subTab === 'subcontractors' && (
        <SubcontractorsPanel subcontractors={subcontractors} onChanged={onRefresh} />
      )}

      {/* TIRE SERIAL REGISTRY */}
      {subTab === 'tires' && (
        <TiresRegistryPanel trucks={trucks} />
      )}

      {/* JOB BOARD & WALK-IN QR POSTER */}
      {subTab === 'jobboard' && (
        <JobBoardAdminPanel />
      )}

      {/* HANDOVER & EQUIPMENT */}
      {subTab === 'handover' && (
        <TruckHandoverPanel trucks={trucks} drivers={drivers} onRefresh={onRefresh} />
      )}

      {/* DRIVERS */}
      {subTab === 'drivers' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/50 p-3.5">
            <div className="text-xs text-blue-950">
              <div className="font-bold">ส่งลิงก์ให้คนขับกรอกประวัติเองได้ทันที! (รันเลขเอกสาร DRV-... อัตโนมัติ)</div>
              <div className="text-blue-700">พอคนขับกรอกเสร็จ ข้อมูลจะเด้งเข้ามาในตารางด้านล่าง แล้วแอดมินกด "ดินสอ" เพื่อระบุว่าใครได้ชุดรถ/ชุดอุปกรณ์ไหน</div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={copyRegisterLink}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#06C755] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#05b34c]"
              >
                {copiedLink ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
                {copiedLink ? 'ก็อปปี้ลิงก์แล้ว! ส่ง LINE ได้เลย' : 'ก็อปปี้ลิงก์ให้คนขับกรอกเอง'}
              </button>
              <a
                href="/?register=driver"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-300 bg-white px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50"
              >
                <ExternalLink className="h-3.5 w-3.5" /> เปิดดูหน้าฟอร์มคนขับ
              </a>
              <button
                onClick={openNewDriver}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700"
              >
                <Plus className="h-4 w-4" /> เพิ่มคนขับเอง
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-3">เลขเอกสาร / ชื่อคนขับ</th>
                  <th className="px-3 py-3">ชุดรถ & ชุดอุปกรณ์ที่ได้</th>
                  <th className="px-3 py-3">ติดต่อ / ฉุกเฉิน</th>
                  <th className="px-3 py-3">ใบขับขี่ & บัตรผ่านท่า</th>
                  <th className="px-3 py-3 text-right">เงินเดือน / ประกันสินค้า</th>
                  <th className="px-4 py-3 text-center">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {drivers.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                        {d.driver_doc_no || `DRV-${d.id}`}
                      </span>
                      <div className="mt-1 font-semibold text-slate-800">
                        {d.name} {d.nickname ? <span className="font-normal text-slate-500">({d.nickname})</span> : ''}
                      </div>
                      <div className="text-xs text-slate-400">ปชช: {d.id_card_no || '-'}</div>
                      <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        d.status === 'พร้อมใช้งาน' ? 'bg-emerald-100 text-emerald-700' :
                        d.status === 'กำลังวิ่ง' ? 'bg-blue-100 text-blue-700' :
                        String(d.status || '').includes('รอ') ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'
                      }`}>
                        {d.status || 'พร้อมใช้งาน'}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-xs">
                      {d.assigned_set ? (
                        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 font-semibold text-emerald-800">
                          {d.assigned_set}
                        </div>
                      ) : (
                        <button
                          onClick={() => openEditDriver(d)}
                          className="rounded-lg border border-dashed border-amber-400 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                        >
                          + คลิกจัดชุดรถ / ชุดอุปกรณ์
                        </button>
                      )}
                      {d.guarantor_name && <div className="mt-1 text-[11px] text-slate-400">ผู้ค้ำ: {d.guarantor_name}</div>}
                    </td>
                    <td className="px-3 py-3 text-xs">
                      <div className="font-medium text-slate-700">📞 {d.phone || '-'} {d.blood_type ? <span className="ml-1 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">กรุ๊ป {d.blood_type}</span> : ''}</div>
                      {d.line_id && <div className="text-emerald-700">LINE: {d.line_id}</div>}
                      {(d.emergency_name_1 || d.emergency_phone_1 || d.emergency_contact) && (
                        <div className="text-rose-600">
                          ฉุกเฉิน: {d.emergency_name_1 ? `${d.emergency_name_1} (${d.emergency_relation_1 || 'ญาติ'}) ${d.emergency_phone_1}` : d.emergency_contact}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3 text-xs">
                      <div><b>{d.license_type}</b> {d.license_no ? `(${d.license_no})` : ''} — หมด {d.license_expiry || '-'}</div>
                      <div className="text-slate-500">Port Pass: {d.port_pass_no || '-'} {d.port_pass_expiry ? `(หมด ${d.port_pass_expiry})` : ''}</div>
                      {d.health_check_date && <div className="text-slate-400">ตรวจสุขภาพ/สารเสพติด: {d.health_check_date}</div>}
                    </td>
                    <td className="px-3 py-3 text-right text-xs">
                      <div className="text-sm font-semibold text-slate-800">฿{fmtMoney(d.base_salary)}</div>
                      <div className="text-amber-700">
                        ประกันสินค้า: ฿{fmtMoney(d.deposit_amount || 0)} / {fmtMoney(d.deposit_target || 10000)}
                      </div>
                      <div className="text-[10px] text-slate-400">(หักเดือนละ ฿{fmtMoney(d.deposit_monthly || 0)})</div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button onClick={() => openEditDriver(d)} className="rounded p-1.5 text-blue-600 hover:bg-blue-50" title="ดู/แก้ไขประวัติละเอียด">
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button onClick={() => setPrintDriver(d)} className="rounded p-1.5 text-emerald-600 hover:bg-emerald-50" title="พิมพ์ใบประวัติคนขับ A4">
                          <Printer className="h-4 w-4" />
                        </button>
                        <button onClick={() => delItem('drivers', d.id)} className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="ลบ">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Add/Edit Detailed Driver Modal */}
          {driverModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
              <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
                <div className="sticky top-0 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
                  <h3 className="text-lg font-bold text-slate-800">
                    {editingDriverId ? 'แก้ไขประวัติพนักงานขับรถแบบละเอียด' : 'เพิ่มประวัติพนักงานขับรถใหม่'}
                  </h3>
                  <button onClick={() => setDriverModalOpen(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <form onSubmit={saveDriver} className="space-y-4 p-6 text-sm">
                  {/* Admin Assignment Banner: Doc No & Truck/Equipment Set */}
                  <div className="grid grid-cols-1 gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-emerald-900">เลขที่เอกสารทะเบียน พขร.</label>
                      <div className="rounded-lg bg-slate-900 px-3 py-2 font-mono text-sm font-bold text-white">
                        {driverForm.driver_doc_no || 'รันอัตโนมัติ (DRV-...)'}
                      </div>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-bold text-emerald-900">จัดชุดรถ / ชุดอุปกรณ์ / บัตรน้ำมันที่ได้รับ (กรอกโดยแอดมิน)</label>
                      <input
                        value={driverForm.assigned_set || ''}
                        onChange={(e) => setDriverForm({ ...driverForm, assigned_set: e.target.value })}
                        placeholder="เช่น ชุดที่ 1: รถ 70-4821 ชบ + หาง 70-9102 + บัตร Fleet Card #01 + อุปกรณ์ครบ"
                        className="w-full rounded-lg border border-emerald-400 bg-white px-3 py-2 text-sm font-medium"
                      />
                    </div>
                  </div>

                  {/* Section 1: Personal, ID Card & Medical */}
                  <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                    <h4 className="text-xs font-bold text-slate-800">1. ข้อมูลส่วนตัว บัตรประชาชน และข้อมูลการแพทย์ฉุกเฉิน</h4>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-xs text-slate-600">ชื่อ-นามสกุล *</label>
                        <input required value={driverForm.name} onChange={(e) => setDriverForm({ ...driverForm, name: e.target.value })}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-slate-600">ชื่อเล่น</label>
                        <input value={driverForm.nickname} onChange={(e) => setDriverForm({ ...driverForm, nickname: e.target.value })}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" placeholder="เช่น พี่ชาย" />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-slate-600">วันเกิด</label>
                        <input type="date" value={driverForm.birth_date} onChange={(e) => setDriverForm({ ...driverForm, birth_date: e.target.value })}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">เลขบัตรประชาชน 13 หลัก</label>
                        <input value={driverForm.id_card_no} onChange={(e) => setDriverForm({ ...driverForm, id_card_no: e.target.value })}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" placeholder="1-xxxx-xxxxx-xx-x" />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-slate-600">วันหมดอายุบัตรประชาชน</label>
                        <input type="date" value={driverForm.id_card_expiry} onChange={(e) => setDriverForm({ ...driverForm, id_card_expiry: e.target.value })}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-slate-600">สถานะพนักงาน</label>
                        <select value={driverForm.status} onChange={(e) => setDriverForm({ ...driverForm, status: e.target.value })}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
                          <option>พร้อมใช้งาน</option><option>กำลังวิ่ง</option><option>ลาหยุด</option><option>ลาออก</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-slate-600">เบอร์โทรศัพท์ส่วนตัว</label>
                        <input value={driverForm.phone} onChange={(e) => setDriverForm({ ...driverForm, phone: e.target.value })}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-slate-600">LINE ID</label>
                        <input value={driverForm.line_id} onChange={(e) => setDriverForm({ ...driverForm, line_id: e.target.value })}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-rose-700">กรุ๊ปเลือด (กรณีฉุกเฉิน)</label>
                        <select value={driverForm.blood_type} onChange={(e) => setDriverForm({ ...driverForm, blood_type: e.target.value })}
                          className="w-full rounded-lg border border-rose-200 bg-white px-3 py-2">
                          <option value="">-- ไม่ระบุ --</option>
                          <option>A</option><option>B</option><option>AB</option><option>O</option>
                        </select>
                      </div>
                      <div className="sm:col-span-3">
                        <label className="mb-1 block text-xs text-rose-700">โรคประจำตัว / การแพ้ยา (กรณีฉุกเฉินส่งโรงพยาบาล)</label>
                        <input value={driverForm.medical_info} onChange={(e) => setDriverForm({ ...driverForm, medical_info: e.target.value })}
                          className="w-full rounded-lg border border-rose-200 bg-white px-3 py-2" placeholder="เช่น ไม่มี / แพ้ยาเพนิซิลลิน / ความดันสูง" />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="mb-1 block text-xs text-slate-600">ที่อยู่ปัจจุบัน (ที่พักจริง)</label>
                        <input value={driverForm.address} onChange={(e) => setDriverForm({ ...driverForm, address: e.target.value })}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" placeholder="บ้านเลขที่ หมู่ ตำบล อำเภอ จังหวัด..." />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="mb-1 block text-xs text-slate-600">ที่อยู่ตามทะเบียนบ้าน</label>
                        <input value={driverForm.registered_address} onChange={(e) => setDriverForm({ ...driverForm, registered_address: e.target.value })}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" placeholder="ตามบัตรประชาชน/ทะเบียนบ้าน..." />
                      </div>
                    </div>
                  </div>

                  {/* Section 2: License & Port Pass */}
                  <div className="space-y-3 rounded-xl border border-blue-200 bg-blue-50/40 p-4">
                    <h4 className="text-xs font-bold text-blue-900">2. ใบขับขี่ บัตรผ่านท่าเรือ (Port Pass) และตรวจสุขภาพ/สารเสพติด</h4>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-xs text-blue-900">ประเภทใบขับขี่</label>
                        <select value={driverForm.license_type} onChange={(e) => setDriverForm({ ...driverForm, license_type: e.target.value })}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
                          <option>ท.3</option><option>ท.4</option><option>ท.2</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-blue-900">เลขที่ใบขับขี่</label>
                        <input value={driverForm.license_no} onChange={(e) => setDriverForm({ ...driverForm, license_no: e.target.value })}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-blue-900">วันหมดอายุใบขับขี่</label>
                        <input type="date" value={driverForm.license_expiry} onChange={(e) => setDriverForm({ ...driverForm, license_expiry: e.target.value })}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-blue-900">เลขบัตรผ่านท่าเรือ (Port Pass)</label>
                        <input value={driverForm.port_pass_no} onChange={(e) => setDriverForm({ ...driverForm, port_pass_no: e.target.value })}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" placeholder="LCB-xxxx" />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-blue-900">วันหมดอายุ Port Pass</label>
                        <input type="date" value={driverForm.port_pass_expiry} onChange={(e) => setDriverForm({ ...driverForm, port_pass_expiry: e.target.value })}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-blue-900">วันตรวจสุขภาพ/สารเสพติดล่าสุด</label>
                        <input type="date" value={driverForm.health_check_date} onChange={(e) => setDriverForm({ ...driverForm, health_check_date: e.target.value })}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
                      </div>
                    </div>
                  </div>

                  {/* Section 3: Salary & Cargo Security Deposit */}
                  <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/40 p-4">
                    <h4 className="text-xs font-bold text-amber-900">3. เงินเดือน บัญชีธนาคาร และเงินประกันสินค้าที่หักสะสม</h4>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-xs text-slate-600">วันเริ่มงาน</label>
                        <input type="date" value={driverForm.start_date} onChange={(e) => setDriverForm({ ...driverForm, start_date: e.target.value })}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-slate-600">เงินเดือนฐาน (บาท)</label>
                        <input type="number" value={driverForm.base_salary} onChange={(e) => setDriverForm({ ...driverForm, base_salary: e.target.value })}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-amber-800">หักเงินประกันสินค้าเดือนละ (บาท)</label>
                        <input type="number" value={driverForm.deposit_monthly} onChange={(e) => setDriverForm({ ...driverForm, deposit_monthly: e.target.value })}
                          className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2" />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-amber-800">ยอดเงินประกันสินค้าสะสมแล้ว (บาท)</label>
                        <input type="number" value={driverForm.deposit_amount} onChange={(e) => setDriverForm({ ...driverForm, deposit_amount: e.target.value })}
                          className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 font-bold" />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-slate-600">เพดานเงินประกันเป้าหมาย (บาท)</label>
                        <input type="number" value={driverForm.deposit_target} onChange={(e) => setDriverForm({ ...driverForm, deposit_target: e.target.value })}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-slate-600">คงเหลือต้องหักเพิ่ม</label>
                        <div className="rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 font-semibold text-slate-700">
                          ฿{fmtMoney(Math.max(0, Number(driverForm.deposit_target || 0) - Number(driverForm.deposit_amount || 0)))}
                        </div>
                      </div>
                      <div className="sm:col-span-3">
                        <label className="mb-1 block text-xs text-slate-600">เลขบัญชีธนาคารรับเงินเดือน</label>
                        <input value={driverForm.bank_account} onChange={(e) => setDriverForm({ ...driverForm, bank_account: e.target.value })}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" placeholder="ธนาคาร... เลขที่บัญชี..." />
                      </div>
                    </div>
                  </div>

                  {/* Section 4: Emergency Relatives (2 people) & Guarantor */}
                  <div className="space-y-3 rounded-xl border border-rose-200 bg-rose-50/40 p-4">
                    <h4 className="text-xs font-bold text-rose-900">4. ข้อมูลติดต่อฉุกเฉิน (ญาติพี่น้อง / เบอร์ด่วน 2 ท่าน) และผู้ค้ำประกัน</h4>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      <input value={driverForm.emergency_name_1} onChange={(e) => setDriverForm({ ...driverForm, emergency_name_1: e.target.value })}
                        placeholder="ชื่อผู้ติดต่อฉุกเฉินคนที่ 1" className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs" />
                      <input value={driverForm.emergency_relation_1} onChange={(e) => setDriverForm({ ...driverForm, emergency_relation_1: e.target.value })}
                        placeholder="ความสัมพันธ์ (เช่น ภรรยา / แม่)" className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs" />
                      <input value={driverForm.emergency_phone_1} onChange={(e) => setDriverForm({ ...driverForm, emergency_phone_1: e.target.value })}
                        placeholder="เบอร์ด่วนคนที่ 1 (08x-xxx-xxxx)" className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold" />

                      <input value={driverForm.emergency_name_2} onChange={(e) => setDriverForm({ ...driverForm, emergency_name_2: e.target.value })}
                        placeholder="ชื่อผู้ติดต่อฉุกเฉินคนที่ 2 (ญาติ/พี่น้อง)" className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs" />
                      <input value={driverForm.emergency_relation_2} onChange={(e) => setDriverForm({ ...driverForm, emergency_relation_2: e.target.value })}
                        placeholder="ความสัมพันธ์ (เช่น พี่ชาย / พ่อ)" className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs" />
                      <input value={driverForm.emergency_phone_2} onChange={(e) => setDriverForm({ ...driverForm, emergency_phone_2: e.target.value })}
                        placeholder="เบอร์ด่วนคนที่ 2 (08x-xxx-xxxx)" className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold" />
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 border-t border-rose-200 pt-3 sm:grid-cols-3">
                      <input value={driverForm.guarantor_name} onChange={(e) => setDriverForm({ ...driverForm, guarantor_name: e.target.value })}
                        placeholder="ชื่อ-สกุล ผู้ค้ำประกันการทำงาน" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs" />
                      <input value={driverForm.guarantor_id_card} onChange={(e) => setDriverForm({ ...driverForm, guarantor_id_card: e.target.value })}
                        placeholder="เลขบัตร ปชช. ผู้ค้ำประกัน" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs" />
                      <input value={driverForm.guarantor_phone} onChange={(e) => setDriverForm({ ...driverForm, guarantor_phone: e.target.value })}
                        placeholder="เบอร์โทรผู้ค้ำประกัน" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs" />
                      <input value={driverForm.guarantor_address} onChange={(e) => setDriverForm({ ...driverForm, guarantor_address: e.target.value })}
                        placeholder="ที่อยู่ผู้ค้ำประกัน" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-3" />
                      <input value={driverForm.notes} onChange={(e) => setDriverForm({ ...driverForm, notes: e.target.value })}
                        placeholder="หมายเหตุ / ประวัติพฤติกรรม / การเคลมสินค้า" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-3" />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                    <button type="button" onClick={() => setDriverModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-slate-700">ยกเลิก</button>
                    <button type="submit" className="rounded-lg bg-blue-600 px-6 py-2 font-semibold text-white hover:bg-blue-700">บันทึกประวัติคนขับ</button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Printable Driver HR Sheet Modal (A4) */}
          {printDriver && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
              <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
                <div className="no-print flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-3">
                  <span className="text-sm font-bold text-slate-700">ใบทะเบียนประวัติพนักงานขับรถ (A4)</span>
                  <div className="flex gap-2">
                    <button onClick={() => printOfficialA4(`DriverProfile_${printDriver.name}`)} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white">
                      <Printer className="h-4 w-4" /> พิมพ์ A4 / PDF
                    </button>
                    <button onClick={() => setPrintDriver(null)} className="rounded p-1 text-slate-400 hover:bg-slate-200">
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                </div>
                <div id="printable-payslip" className="flex-1 overflow-y-auto p-8 text-xs text-slate-800">
                  <div className="border-b-2 border-slate-900 pb-3 text-center">
                    <h2 className="text-lg font-bold">ใบทะเบียนประวัติพนักงานขับรถ (Driver HR & Emergency Profile)</h2>
                    <p className="text-[11px] text-slate-500">เอกสารสำหรับแฟ้ม HR, เบอร์ติดต่อฉุกเฉิน, เงินประกันสินค้า และยื่นทำบัตรผ่านเข้าโรงงาน/ท่าเรือ</p>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-xl border border-slate-300 p-4">
                    <div><b>ชื่อ-นามสกุล:</b> {printDriver.name} {printDriver.nickname ? `(${printDriver.nickname})` : ''}</div>
                    <div><b>วันเกิด / กรุ๊ปเลือด:</b> {printDriver.birth_date || '-'} / กรุ๊ป <b>{printDriver.blood_type || '-'}</b></div>
                    <div><b>เลขบัตรประชาชน:</b> {printDriver.id_card_no || '-'}</div>
                    <div><b>หมดอายุบัตร ปชช.:</b> {printDriver.id_card_expiry || '-'}</div>
                    <div><b>เบอร์โทร / LINE:</b> {printDriver.phone || '-'} / {printDriver.line_id || '-'}</div>
                    <div><b>โรคประจำตัว / แพ้ยา:</b> {printDriver.medical_info || 'ไม่มี'}</div>
                    <div className="col-span-2"><b>ที่อยู่ปัจจุบัน:</b> {printDriver.address || '-'}</div>
                    <div className="col-span-2"><b>ที่อยู่ตามทะเบียนบ้าน:</b> {printDriver.registered_address || '-'}</div>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2.5 rounded-xl border border-slate-300 p-4">
                    <div><b>ใบขับขี่:</b> {printDriver.license_type} ({printDriver.license_no || '-'}) หมด {printDriver.license_expiry || '-'}</div>
                    <div><b>บัตรผ่านท่า (Port Pass):</b> {printDriver.port_pass_no || '-'} หมด {printDriver.port_pass_expiry || '-'}</div>
                    <div><b>ตรวจสุขภาพ/สารเสพติด:</b> {printDriver.health_check_date || '-'}</div>
                    <div><b>วันเริ่มงาน:</b> {printDriver.start_date || '-'}</div>
                    <div><b>เงินเดือนฐาน:</b> ฿{fmtMoney(printDriver.base_salary)} | <b>บัญชี:</b> {printDriver.bank_account || '-'}</div>
                    <div><b>เงินประกันสินค้าสะสม:</b> ฿{fmtMoney(printDriver.deposit_amount || 0)} / ฿{fmtMoney(printDriver.deposit_target || 10000)} (หักเดือนละ ฿{fmtMoney(printDriver.deposit_monthly || 0)})</div>
                  </div>
                  <div className="mt-3 space-y-1.5 rounded-xl border border-rose-300 bg-rose-50/30 p-4">
                    <div className="font-bold text-rose-900">ข้อมูลติดต่อฉุกเฉิน (ญาติพี่น้อง / เบอร์ด่วน) & ผู้ค้ำประกัน</div>
                    <div><b>ผู้ติดต่อฉุกเฉิน 1:</b> {printDriver.emergency_name_1 || '-'} ({printDriver.emergency_relation_1 || '-'}) โทร: <b>{printDriver.emergency_phone_1 || printDriver.emergency_contact || '-'}</b></div>
                    <div><b>ผู้ติดต่อฉุกเฉิน 2:</b> {printDriver.emergency_name_2 || '-'} ({printDriver.emergency_relation_2 || '-'}) โทร: <b>{printDriver.emergency_phone_2 || '-'}</b></div>
                    <div className="border-t border-rose-200 pt-1.5">
                      <b>ผู้ค้ำประกัน:</b> {printDriver.guarantor_name || '-'} | ปชช: {printDriver.guarantor_id_card || '-'} | โทร: {printDriver.guarantor_phone || '-'}
                    </div>
                    <div><b>ที่อยู่ผู้ค้ำประกัน:</b> {printDriver.guarantor_address || '-'}</div>
                    <div><b>หมายเหตุ:</b> {printDriver.notes || '-'}</div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ROUTES */}
      {subTab === 'routes' && (
        <div className="space-y-4">
          <form onSubmit={addRoute} className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-4 text-xs shadow-xs sm:grid-cols-4">
            <input required placeholder="ชื่อลูกค้า *" value={routeForm.customer_name} onChange={(e) => setRouteForm({ ...routeForm, customer_name: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2" />
            <input required placeholder="ชื่อเส้นทาง (เช่น แหลมฉบัง-อยุธยา) *" value={routeForm.route_name} onChange={(e) => setRouteForm({ ...routeForm, route_name: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2" />
            <input type="number" placeholder="ระยะวิ่งเปล่า (กม.)" value={routeForm.empty_km} onChange={(e) => setRouteForm({ ...routeForm, empty_km: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2" />
            <input type="number" placeholder="ระยะวิ่งหนัก (กม.)" value={routeForm.loaded_km} onChange={(e) => setRouteForm({ ...routeForm, loaded_km: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2" />
            <input type="number" placeholder="ค่าขนส่งฐาน (บาท)" value={routeForm.base_freight_price} onChange={(e) => setRouteForm({ ...routeForm, base_freight_price: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2" />
            <input type="number" placeholder="ค่าเที่ยวคนขับมาตรฐาน (บาท)" value={routeForm.standard_trip_fee} onChange={(e) => setRouteForm({ ...routeForm, standard_trip_fee: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2" />
            <input type="number" placeholder="เครดิต (วัน)" value={routeForm.credit_days} onChange={(e) => setRouteForm({ ...routeForm, credit_days: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2" />
            <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700">
              <Plus className="h-4 w-4" /> เพิ่มเส้นทาง
            </button>
          </form>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-3">ลูกค้า</th>
                  <th className="px-4 py-3">เส้นทาง</th>
                  <th className="px-4 py-3 text-center">ระยะทาง (เปล่า / หนัก)</th>
                  <th className="px-4 py-3 text-right">ค่าขนส่งฐาน</th>
                  <th className="px-4 py-3 text-right">ค่าเที่ยวมาตรฐาน</th>
                  <th className="px-4 py-3 text-center">ลบ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {routes.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-semibold">{r.customer_name}</td>
                    <td className="px-4 py-3">{r.route_name}</td>
                    <td className="px-4 py-3 text-center">{r.empty_km} / {r.loaded_km} กม.</td>
                    <td className="px-4 py-3 text-right font-semibold text-blue-700">฿{fmtMoney(r.base_freight_price)}</td>
                    <td className="px-4 py-3 text-right">฿{fmtMoney(r.standard_trip_fee)}</td>
                    <td className="px-4 py-3 text-center">
                      <button onClick={() => delItem('routes', r.id)} className="text-slate-400 hover:text-rose-600"><Trash2 className="h-4 w-4" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MAINTENANCE */}
      {subTab === 'maint' && (
        <div className="space-y-4">
          <form onSubmit={addMaint} className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-4 text-xs shadow-xs sm:grid-cols-6">
            <select required value={maintForm.truck_id} onChange={(e) => setMaintForm({ ...maintForm, truck_id: e.target.value })} className="rounded-lg border border-slate-300 px-2 py-2">
              <option value="">-- เลือกรถ --</option>
              {trucks.map((t) => <option key={t.id} value={t.id}>{t.plate_head}</option>)}
            </select>
            <input type="date" required value={maintForm.service_date} onChange={(e) => setMaintForm({ ...maintForm, service_date: e.target.value })} className="rounded-lg border border-slate-300 px-2 py-2" />
            <select value={maintForm.category} onChange={(e) => setMaintForm({ ...maintForm, category: e.target.value })} className="rounded-lg border border-slate-300 px-2 py-2">
              <option>ถ่ายน้ำมันเครื่อง</option><option>เปลี่ยนยาง</option><option>ซ่อมเบรก/ช่วงล่าง</option><option>ซ่อมเครื่องยนต์</option><option>อื่นๆ</option>
            </select>
            <input placeholder="รายละเอียดการซ่อม" value={maintForm.description} onChange={(e) => setMaintForm({ ...maintForm, description: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 sm:col-span-2" />
            <input type="number" required placeholder="ค่าใช้จ่าย (บาท)" value={maintForm.cost} onChange={(e) => setMaintForm({ ...maintForm, cost: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2" />
            <input type="number" placeholder="เลขไมล์ขณะซ่อม" value={maintForm.mileage} onChange={(e) => setMaintForm({ ...maintForm, mileage: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 sm:col-span-2" />
            <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700 sm:col-span-2">
              <Plus className="h-4 w-4" /> บันทึกประวัติซ่อม
            </button>
          </form>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-3">วันที่</th>
                  <th className="px-4 py-3">ทะเบียนรถ</th>
                  <th className="px-4 py-3">หมวดหมู่</th>
                  <th className="px-4 py-3">รายละเอียด</th>
                  <th className="px-4 py-3 text-right">ค่าซ่อม (บาท)</th>
                  <th className="px-4 py-3 text-center">ลบ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {maintenance.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-3">{m.service_date}</td>
                    <td className="px-4 py-3 font-semibold">{m.plate_head}</td>
                    <td className="px-4 py-3">{m.category}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{m.description}</td>
                    <td className="px-4 py-3 text-right font-semibold text-rose-600">฿{fmtMoney(m.cost)}</td>
                    <td className="px-4 py-3 text-center">
                      <button onClick={() => delItem('maintenance', m.id)} className="text-slate-400 hover:text-rose-600"><Trash2 className="h-4 w-4" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {subTab === 'blacklist' && (
        <DriverBlacklistPanel drivers={drivers} onRefresh={onRefresh} />
      )}
    </div>
  );
}
