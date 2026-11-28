import React, { useState } from 'react';
import { Truck, CheckCircle2, Send, ArrowLeft } from 'lucide-react';
import { api } from '../api.js';

const INITIAL = {
  name: '', nickname: '', id_card_no: '', id_card_expiry: '', birth_date: '', blood_type: '', medical_info: '',
  phone: '', line_id: '', address: '', registered_address: '',
  license_type: 'ท.3', license_no: '', license_expiry: '',
  port_pass_no: '', port_pass_expiry: '', health_check_date: '',
  bank_account: '',
  emergency_name_1: '', emergency_relation_1: '', emergency_phone_1: '',
  emergency_name_2: '', emergency_relation_2: '', emergency_phone_2: '',
  guarantor_name: '', guarantor_id_card: '', guarantor_phone: '', guarantor_address: ''
};

export default function DriverSelfRegisterPage() {
  const [form, setForm] = useState(INITIAL);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api('/api/drivers/register', {
        method: 'POST',
        body: JSON.stringify(form)
      });
      setResult(res);
    } catch (err) {
      alert('ส่งข้อมูลไม่สำเร็จ: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-xl">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <CheckCircle2 className="h-10 w-10" />
          </div>
          <h2 className="mt-4 text-xl font-bold text-slate-900">ลงทะเบียนประวัติ พขร. สำเร็จ!</h2>
          <p className="mt-1 text-sm text-slate-500">กรุณาแคปหน้าจอนี้ส่งเข้ากลุ่ม LINE ออฟฟิศเพื่อรอจัดชุดรถ</p>

          <div className="mt-5 rounded-xl border-2 border-dashed border-blue-400 bg-blue-50 p-4">
            <div className="text-xs font-medium text-blue-700">เลขที่เอกสารทะเบียนคนขับของคุณ</div>
            <div className="mt-1 text-3xl font-extrabold tracking-wide text-blue-900">{result.driver_doc_no}</div>
            <div className="mt-1 text-sm font-semibold text-slate-700">ชื่อ: {form.name}</div>
          </div>

          <div className="mt-6 flex flex-col gap-2">
            <button
              onClick={() => { setResult(null); setForm(INITIAL); }}
              className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              ลงทะเบียนคนขับคนถัดไป
            </button>
            <a
              href="/"
              className="inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> กลับหน้าหลักระบบออฟฟิศ
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 px-4 py-6">
      <div className="mx-auto max-w-2xl overflow-hidden rounded-2xl bg-white shadow-lg">
        {/* Header */}
        <div className="bg-slate-900 px-6 py-5 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600">
              <Truck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold">แบบฟอร์มลงทะเบียนประวัติพนักงานขับรถ (พขร.)</h1>
              <p className="text-xs text-slate-300">กรอกข้อมูลให้ครบถ้วน ระบบจะรันเลขที่เอกสาร (DRV-...) ให้อัตโนมัติทันที</p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6 text-sm">
          {/* 1. Personal */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <h3 className="text-xs font-bold text-slate-800">1. ข้อมูลส่วนตัว บัตรประชาชน และข้อมูลการแพทย์ฉุกเฉิน</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">ชื่อ–นามสกุล *</label>
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" placeholder="นาย..." />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-600">ชื่อเล่น</label>
                <input value={form.nickname} onChange={(e) => setForm({ ...form, nickname: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">เลขบัตรประชาชน 13 หลัก *</label>
                <input required value={form.id_card_no} onChange={(e) => setForm({ ...form, id_card_no: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" placeholder="1-xxxx-xxxxx-xx-x" />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-600">วันหมดอายุบัตรประชาชน</label>
                <input type="date" value={form.id_card_expiry} onChange={(e) => setForm({ ...form, id_card_expiry: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">เบอร์โทรศัพท์ *</label>
                <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" placeholder="08x-xxx-xxxx" />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-600">LINE ID</label>
                <input value={form.line_id} onChange={(e) => setForm({ ...form, line_id: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-600">วันเดือนปีเกิด</label>
                <input type="date" value={form.birth_date} onChange={(e) => setForm({ ...form, birth_date: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-rose-700">กรุ๊ปเลือด</label>
                <select value={form.blood_type} onChange={(e) => setForm({ ...form, blood_type: e.target.value })}
                  className="w-full rounded-lg border border-rose-200 bg-white px-3 py-2">
                  <option value="">-- เลือกกรุ๊ปเลือด --</option>
                  <option>A</option><option>B</option><option>AB</option><option>O</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-rose-700">โรคประจำตัว / การแพ้ยา (ถ้าไม่มีให้พิมพ์ "ไม่มี")</label>
                <input value={form.medical_info} onChange={(e) => setForm({ ...form, medical_info: e.target.value })}
                  className="w-full rounded-lg border border-rose-200 bg-white px-3 py-2" placeholder="ไม่มี / แพ้ยา..." />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-slate-600">ที่อยู่ปัจจุบัน (ที่พักจริง)</label>
                <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-slate-600">ที่อยู่ตามทะเบียนบ้าน</label>
                <input value={form.registered_address} onChange={(e) => setForm({ ...form, registered_address: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
              </div>
            </div>
          </div>

          {/* 2. License & Port Pass */}
          <div className="space-y-3 rounded-xl border border-blue-200 bg-blue-50/40 p-4">
            <h3 className="text-xs font-bold text-blue-900">2. ข้อมูลใบขับขี่ บัตรผ่านท่าเรือ และบัญชีรับเงินเดือน</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs text-blue-900">ประเภทใบขับขี่</label>
                <select value={form.license_type} onChange={(e) => setForm({ ...form, license_type: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
                  <option>ท.3</option><option>ท.4</option><option>ท.2</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-blue-900">เลขที่ใบขับขี่ *</label>
                <input required value={form.license_no} onChange={(e) => setForm({ ...form, license_no: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
              </div>
              <div>
                <label className="mb-1 block text-xs text-blue-900">วันหมดอายุใบขับขี่ *</label>
                <input required type="date" value={form.license_expiry} onChange={(e) => setForm({ ...form, license_expiry: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
              </div>
              <div>
                <label className="mb-1 block text-xs text-blue-900">เลขบัตรผ่านท่า (ถ้ามี)</label>
                <input value={form.port_pass_no} onChange={(e) => setForm({ ...form, port_pass_no: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
              </div>
              <div>
                <label className="mb-1 block text-xs text-blue-900">หมดอายุบัตรผ่านท่า</label>
                <input type="date" value={form.port_pass_expiry} onChange={(e) => setForm({ ...form, port_pass_expiry: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
              </div>
              <div>
                <label className="mb-1 block text-xs text-blue-900">วันตรวจสุขภาพล่าสุด</label>
                <input type="date" value={form.health_check_date} onChange={(e) => setForm({ ...form, health_check_date: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs font-semibold text-blue-900">ชื่อธนาคาร + เลขบัญชีรับเงินเดือน *</label>
                <input required value={form.bank_account} onChange={(e) => setForm({ ...form, bank_account: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" placeholder="เช่น กสิกรไทย 012-3-45678-9" />
              </div>
            </div>
          </div>

          {/* 3. Emergency Contacts & Guarantor */}
          <div className="space-y-3 rounded-xl border border-rose-200 bg-rose-50/40 p-4">
            <h3 className="text-xs font-bold text-rose-900">3. บุคคลติดต่อกรณีฉุกเฉิน (ญาติพี่น้อง / เบอร์ด่วน 2 ท่าน) & ผู้ค้ำประกัน</h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <input required value={form.emergency_name_1} onChange={(e) => setForm({ ...form, emergency_name_1: e.target.value })}
                placeholder="ชื่อผู้ติดต่อฉุกเฉินคนที่ 1 *" className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs" />
              <input required value={form.emergency_relation_1} onChange={(e) => setForm({ ...form, emergency_relation_1: e.target.value })}
                placeholder="ความสัมพันธ์ (ภรรยา/แม่) *" className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs" />
              <input required value={form.emergency_phone_1} onChange={(e) => setForm({ ...form, emergency_phone_1: e.target.value })}
                placeholder="เบอร์ด่วนคนที่ 1 *" className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold" />

              <input value={form.emergency_name_2} onChange={(e) => setForm({ ...form, emergency_name_2: e.target.value })}
                placeholder="ชื่อผู้ติดต่อฉุกเฉินคนที่ 2" className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs" />
              <input value={form.emergency_relation_2} onChange={(e) => setForm({ ...form, emergency_relation_2: e.target.value })}
                placeholder="ความสัมพันธ์ (พี่/น้อง/พ่อ)" className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs" />
              <input value={form.emergency_phone_2} onChange={(e) => setForm({ ...form, emergency_phone_2: e.target.value })}
                placeholder="เบอร์ด่วนคนที่ 2" className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold" />
            </div>

            <div className="grid grid-cols-1 gap-2.5 border-t border-rose-200 pt-3 sm:grid-cols-3">
              <input value={form.guarantor_name} onChange={(e) => setForm({ ...form, guarantor_name: e.target.value })}
                placeholder="ชื่อ-สกุล ผู้ค้ำประกัน" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs" />
              <input value={form.guarantor_id_card} onChange={(e) => setForm({ ...form, guarantor_id_card: e.target.value })}
                placeholder="เลขบัตร ปชช. ผู้ค้ำ" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs" />
              <input value={form.guarantor_phone} onChange={(e) => setForm({ ...form, guarantor_phone: e.target.value })}
                placeholder="เบอร์โทรผู้ค้ำ" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs" />
              <input value={form.guarantor_address} onChange={(e) => setForm({ ...form, guarantor_address: e.target.value })}
                placeholder="ที่อยู่ผู้ค้ำประกัน" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-3" />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 text-base font-bold text-white shadow-md hover:bg-blue-700 disabled:opacity-50"
          >
            <Send className="h-5 w-5" />
            {submitting ? 'กำลังส่งข้อมูล...' : 'ส่งข้อมูลลงทะเบียน & รับเลขที่เอกสาร'}
          </button>
        </form>
      </div>
    </div>
  );
}
