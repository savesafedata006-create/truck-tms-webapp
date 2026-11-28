import React, { useState } from 'react';
import {
  Send, Copy, Check, Smartphone, Users, Truck, Navigation, Fuel, CheckCircle2, PlayCircle, PackageCheck
} from 'lucide-react';
import { api, fmtMoney, fmtNum } from '../api.js';

export default function DriverDispatchTab({ jobs, trucks, drivers, onRefresh }) {
  const [viewMode, setViewMode] = useState('dispatcher'); // 'dispatcher' | 'driver'
  const [selectedDriverId, setSelectedDriverId] = useState(drivers[0]?.id ? String(drivers[0].id) : '');
  const [copiedId, setCopiedId] = useState(null);

  // Driver inline report state
  const [fuelInputs, setFuelInputs] = useState({});
  const [noteInputs, setNoteInputs] = useState({});
  const [savingId, setSavingId] = useState(null);

  const buildLineMessage = (j) => {
    const totalKm = Number(j.empty_km || 0) + Number(j.loaded_km || 0);
    return [
      `🚛 ใบสั่งงานเข้าท่า / รับตู้ (${j.job_no})`,
      `📅 วันที่: ${j.job_date}${j.appointment_time ? ` | นัดโหลด: ${j.appointment_time}` : ''}`,
      j.cutoff_time ? `⏰ ปิดตู้ (Cut-off): ${j.cutoff_time}` : '',
      `👤 คนขับ: ${j.driver_name || '-'} | 🚚 รถ: ${j.plate_head || '-'} ${j.plate_tail ? '/ ' + j.plate_tail : ''}`,
      `📦 ประเภท: ${j.job_type || 'ขาออก'} | ขนาดตู้: ${j.container_size}`,
      j.booking_no ? `🔖 Booking / B/L: ${j.booking_no}${j.shipping_line ? ` (สายเรือ ${j.shipping_line})` : ''}` : '',
      j.container_no ? `🔢 เลขตู้: ${j.container_no}${j.seal_no ? ` | เลขซีล: ${j.seal_no}` : ''}` : '',
      j.pickup_depot ? `1️⃣ ลานรับตู้: ${j.pickup_depot}` : '',
      `2️⃣ ลูกค้า / เส้นทาง: ${j.customer_name} (${j.route_name || '-'})`,
      j.site_contact ? `   📞 ติดต่อหน้างาน: ${j.site_contact}` : '',
      j.return_depot ? `3️⃣ ลานคืนตู้ / ท่าเรือส่งตู้: ${j.return_depot}` : '',
      `⛽ งบน้ำมันมาตรฐาน: ${fmtNum(j.std_fuel_liters)} ลิตร (ระยะรวม ${totalKm} กม.)`,
      `💰 ค่าเที่ยว: ${fmtMoney(j.driver_trip_fee)} บาท (โบนัสประหยัดน้ำมัน ${j.fuel_bonus_rate} บ./ล.)`,
      j.notes ? `📝 หมายเหตุ: ${j.notes}` : '',
      `✅ ส่งของเสร็จแล้วรบกวนถ่ายรูปใบ EIR (รับ-คืนตู้), ใบ POD และบิลน้ำมันส่งกลับด้วยครับ`
    ].filter(Boolean).join('\n');
  };

  const copyLineMsg = async (job) => {
    try {
      await navigator.clipboard.writeText(buildLineMessage(job));
      setCopiedId(job.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      alert('ไม่สามารถก็อปปี้ได้อัตโนมัติ กรุณาคัดลอกข้อความด้วยตนเอง');
    }
  };

  const driverUpdateJob = async (jobId, payload) => {
    setSavingId(jobId);
    try {
      await api(`/api/jobs/${jobId}/driver-update`, {
        method: 'PATCH',
        body: JSON.stringify(payload)
      });
      onRefresh();
    } catch (err) {
      alert('อัปเดตไม่สำเร็จ: ' + err.message);
    } finally {
      setSavingId(null);
    }
  };

  // Busy truck IDs (jobs currently 'กำลังวิ่ง' or 'รอรับตู้')
  const busyTruckIds = new Set(
    jobs.filter((j) => j.status === 'กำลังวิ่ง' || j.status === 'รอรับตู้').map((j) => j.truck_id)
  );
  const availableTrucks = trucks.filter((t) => !busyTruckIds.has(t.id) && t.status !== 'ซ่อมบำรุง');
  const busyTrucks = trucks.filter((t) => busyTruckIds.has(t.id));

  const driverJobs = jobs.filter((j) => String(j.driver_id) === String(selectedDriverId));

  return (
    <div className="space-y-5">
      {/* Header & Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-800">หน้าแจ้งงานคนขับ & คิวรถ (Driver Dispatch)</h2>
          <p className="text-sm text-slate-500">
            ส่งคำสั่งงานเข้า LINE ให้คนขับ หรือสลับเป็นโหมดมือถือให้คนขับกดรับงานและส่งยอดน้ำมันเองได้
          </p>
        </div>

        <div className="flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
          <button
            onClick={() => setViewMode('dispatcher')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              viewMode === 'dispatcher' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Send className="h-4 w-4" /> โหมดคนจัดรถ (ส่งงาน/LINE)
          </button>
          <button
            onClick={() => setViewMode('driver')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              viewMode === 'driver' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Smartphone className="h-4 w-4" /> โหมดมือถือคนขับ (ดูงาน/แจ้งสถานะ)
          </button>
        </div>
      </div>

      {/* ================= DISPATCHER MODE ================= */}
      {viewMode === 'dispatcher' && (
        <div className="space-y-6">
          {/* Quick Truck Queue Status */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
              <h3 className="mb-2.5 flex items-center gap-2 text-sm font-bold text-emerald-900">
                <Truck className="h-4 w-4 text-emerald-600" />
                คิวรถว่างพร้อมรับงาน ({availableTrucks.length} คัน)
              </h3>
              <div className="flex flex-wrap gap-2">
                {availableTrucks.map((t, idx) => (
                  <div key={t.id} className="rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs shadow-2xs">
                    <span className="mr-1.5 rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">คิว {idx + 1}</span>
                    <b className="text-slate-800">{t.plate_head}</b>
                    <span className="ml-1 text-slate-400">({t.trailer_type})</span>
                  </div>
                ))}
                {availableTrucks.length === 0 && (
                  <p className="text-xs text-slate-500">ไม่มีรถว่างในขณะนี้ (ติดวิ่งงานทุกคัน)</p>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4">
              <h3 className="mb-2.5 flex items-center gap-2 text-sm font-bold text-blue-900">
                <Navigation className="h-4 w-4 text-blue-600" />
                รถที่กำลังวิ่งงาน / รอรับตู้ ({busyTrucks.length} คัน)
              </h3>
              <div className="flex flex-wrap gap-2">
                {busyTrucks.map((t) => {
                  const activeJob = jobs.find((j) => j.truck_id === t.id && (j.status === 'กำลังวิ่ง' || j.status === 'รอรับตู้'));
                  return (
                    <div key={t.id} className="rounded-lg border border-blue-200 bg-white px-3 py-2 text-xs shadow-2xs">
                      <b className="text-blue-800">{t.plate_head}</b>
                      <span className="ml-1.5 text-slate-500">→ {activeJob?.route_name || '-'}</span>
                      <span className="ml-1.5 text-[11px] text-slate-400">({activeJob?.driver_name})</span>
                    </div>
                  );
                })}
                {busyTrucks.length === 0 && (
                  <p className="text-xs text-slate-500">ยังไม่มีรถที่กำลังวิ่งงาน</p>
                )}
              </div>
            </div>
          </div>

          {/* Job Dispatch Cards with 1-Click LINE Copy */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {jobs.map((j) => (
              <div key={j.id} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-sm font-bold text-slate-800">{j.job_no}</span>
                      <span className="ml-2 text-xs text-slate-500">({j.job_date})</span>
                      <div className="mt-1 text-base font-semibold text-blue-700">{j.route_name || j.customer_name}</div>
                      <div className="text-xs text-slate-500">
                        ลูกค้า: {j.customer_name} • ตู้: {j.container_no || '-'} ({j.container_size})
                      </div>
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                      j.status === 'ปิดงาน' ? 'bg-emerald-100 text-emerald-700' :
                      j.status === 'กำลังวิ่ง' ? 'bg-blue-100 text-blue-700' :
                      'bg-amber-100 text-amber-700'
                    }`}>
                      {j.status}
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2.5 text-xs">
                    <div>
                      <div className="text-slate-400">คนขับ</div>
                      <div className="font-semibold text-slate-800">{j.driver_name || 'ยังไม่จัด'}</div>
                    </div>
                    <div>
                      <div className="text-slate-400">รถหัวลาก</div>
                      <div className="font-semibold text-slate-800">{j.plate_head || 'ยังไม่จัด'}</div>
                    </div>
                    <div>
                      <div className="text-slate-400">ค่าเที่ยว / งบน้ำมัน</div>
                      <div className="font-semibold text-emerald-700">฿{fmtMoney(j.driver_trip_fee)} / {fmtNum(j.std_fuel_liters)} ล.</div>
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <button
                    onClick={() => copyLineMsg(j)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                      copiedId === j.id
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[#06C755] text-white hover:bg-[#05b34c]'
                    }`}
                  >
                    {copiedId === j.id ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    {copiedId === j.id ? 'ก็อปปี้ข้อความแล้ว! วางใน LINE ได้เลย' : 'ก็อปปี้คำสั่งงานส่ง LINE'}
                  </button>

                  <button
                    onClick={() => {
                      if (j.driver_id) setSelectedDriverId(String(j.driver_id));
                      setViewMode('driver');
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline"
                  >
                    <Smartphone className="h-3.5 w-3.5" /> ดูในมุมมองคนขับ →
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ================= DRIVER MOBILE PORTAL MODE ================= */}
      {viewMode === 'driver' && (
        <div className="mx-auto max-w-2xl space-y-4">
          {/* Driver Selector */}
          <div className="rounded-2xl border border-emerald-200 bg-emerald-600 p-4 text-white shadow-md">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Users className="h-5 w-5" />
                <div>
                  <div className="text-xs text-emerald-100">หน้าแจ้งงานสำหรับพนักงานขับรถ</div>
                  <div className="text-base font-bold">เลือกชื่อของคุณเพื่อดูคิวงาน</div>
                </div>
              </div>
              <select
                value={selectedDriverId}
                onChange={(e) => setSelectedDriverId(e.target.value)}
                className="rounded-xl bg-white px-3.5 py-2 text-sm font-bold text-slate-800 shadow-xs"
              >
                {drivers.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Driver's Job Cards */}
          {driverJobs.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-slate-400">
              ยังไม่มีรายการงานที่ได้รับมอบหมายในเดือนนี้
            </div>
          ) : (
            driverJobs.map((j) => {
              const fuelVal = fuelInputs[j.id] ?? (j.actual_fuel_liters || '');
              const noteVal = noteInputs[j.id] ?? (j.notes || '');
              const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(j.route_name || j.customer_name)}`;

              return (
                <div key={j.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                  {/* Top Strip */}
                  <div className="flex items-center justify-between bg-slate-900 px-4 py-3 text-white">
                    <div>
                      <span className="font-bold">{j.job_no}</span>
                      <span className="ml-2 text-xs text-slate-400">{j.job_date}</span>
                    </div>
                    <span className={`rounded-full px-3 py-0.5 text-xs font-bold ${
                      j.status === 'ปิดงาน' ? 'bg-emerald-500 text-white' :
                      j.status === 'กำลังวิ่ง' ? 'bg-blue-500 text-white' :
                      'bg-amber-400 text-slate-900'
                    }`}>
                      {j.status}
                    </span>
                  </div>

                  <div className="space-y-4 p-4">
                    <div>
                      <div className="text-lg font-bold text-slate-900">{j.route_name || '-'}</div>
                      <div className="text-sm text-slate-600">ลูกค้า: {j.customer_name} {j.site_contact ? `• 📞 ${j.site_contact}` : ''}</div>
                      <div className="mt-1 flex flex-wrap gap-3 text-xs text-slate-500">
                        <span>🚛 รถ: <b>{j.plate_head || '-'}</b></span>
                        <span>📦 ตู้: <b>{j.container_no || '-'} ({j.container_size})</b></span>
                        {j.booking_no && <span className="text-indigo-700">🔖 Book: <b>{j.booking_no}</b> {j.shipping_line ? `(${j.shipping_line})` : ''}</span>}
                        {j.seal_no && <span>🔒 ซีล: <b>{j.seal_no}</b></span>}
                        <span>🛣️ ระยะรวม: <b>{Number(j.empty_km || 0) + Number(j.loaded_km || 0)} กม.</b></span>
                      </div>
                      {(j.pickup_depot || j.return_depot || j.appointment_time || j.cutoff_time) && (
                        <div className="mt-2 space-y-1 rounded-xl border border-indigo-200 bg-indigo-50/60 p-2.5 text-xs text-indigo-950">
                          {j.pickup_depot && <div>1️⃣ <b>ลานรับตู้:</b> {j.pickup_depot}</div>}
                          {j.return_depot && <div>3️⃣ <b>ลานคืนตู้/ท่าเรือ:</b> {j.return_depot}</div>}
                          {(j.appointment_time || j.cutoff_time) && (
                            <div className="flex flex-wrap gap-3 pt-0.5">
                              {j.appointment_time && <span>🕒 นัดโหลด: <b>{j.appointment_time}</b></span>}
                              {j.cutoff_time && <span className="text-rose-700">⏰ ปิดตู้ Cut-off: <b>{j.cutoff_time}</b></span>}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Driver Pay & Fuel Budget */}
                    <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-sm">
                      <div>
                        <div className="text-xs text-slate-500">ค่าเที่ยวที่จะได้รับ</div>
                        <div className="text-lg font-bold text-emerald-700">฿{fmtMoney(j.driver_trip_fee)}</div>
                      </div>
                      <div>
                        <div className="text-xs text-slate-500">งบน้ำมันมาตรฐาน</div>
                        <div className="text-lg font-bold text-amber-600">{fmtNum(j.std_fuel_liters)} ลิตร</div>
                      </div>
                    </div>

                    {/* Quick Status Buttons */}
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        disabled={savingId === j.id}
                        onClick={() => driverUpdateJob(j.id, { status: 'กำลังวิ่ง' })}
                        className={`flex flex-col items-center justify-center gap-1 rounded-xl border py-2.5 text-xs font-bold transition ${
                          j.status === 'กำลังวิ่ง'
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-blue-50'
                        }`}
                      >
                        <PlayCircle className="h-5 w-5" />
                        เริ่มวิ่งงาน
                      </button>
                      <button
                        disabled={savingId === j.id}
                        onClick={() => driverUpdateJob(j.id, { status: 'ส่งถึงแล้ว' })}
                        className={`flex flex-col items-center justify-center gap-1 rounded-xl border py-2.5 text-xs font-bold transition ${
                          j.status === 'ส่งถึงแล้ว'
                            ? 'border-amber-500 bg-amber-500 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-amber-50'
                        }`}
                      >
                        <PackageCheck className="h-5 w-5" />
                        ส่งถึงแล้ว
                      </button>
                      <button
                        disabled={savingId === j.id}
                        onClick={() => driverUpdateJob(j.id, { status: 'ปิดงาน', pod_received: 1 })}
                        className={`flex flex-col items-center justify-center gap-1 rounded-xl border py-2.5 text-xs font-bold transition ${
                          j.pod_received
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-emerald-50'
                        }`}
                      >
                        <CheckCircle2 className="h-5 w-5" />
                        ส่ง POD ครบ
                      </button>
                    </div>

                    {/* Fuel & Note Reporting */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                      <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-700">
                        <Fuel className="h-4 w-4 text-amber-600" />
                        แจ้งยอดเติมน้ำมันจริง / หมายเหตุหน้างานส่งออฟฟิศ
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <input
                          type="number"
                          step="0.1"
                          placeholder="เติมจริง (ลิตร)"
                          value={fuelVal}
                          onChange={(e) => setFuelInputs({ ...fuelInputs, [j.id]: e.target.value })}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                        <input
                          placeholder="หมายเหตุ เช่น รอคิวโหลด 2 ชม."
                          value={noteVal}
                          onChange={(e) => setNoteInputs({ ...noteInputs, [j.id]: e.target.value })}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm sm:col-span-2"
                        />
                      </div>
                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <a
                          href={mapUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Navigation className="h-3.5 w-3.5 text-blue-600" /> เปิดนำทาง Google Maps
                        </a>
                        <button
                          disabled={savingId === j.id}
                          onClick={() => driverUpdateJob(j.id, { actual_fuel_liters: Number(fuelVal || 0), notes: noteVal })}
                          className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                        >
                          {savingId === j.id ? 'กำลังส่ง...' : 'ส่งข้อมูลเข้าออฟฟิศ'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
