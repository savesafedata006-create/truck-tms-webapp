import React, { useState } from 'react';

const DOC_GUIDES = {
  booking: {
    title: 'ใบยืนยันการจองเรือ (Booking Confirmation — งานขาออก Export)',
    subtitle: 'คลิกที่หมายเลข ① – ⑥ บนเอกสารจำลอง เพื่อดูคำอธิบายว่าคืออะไรและต้องดูตรงไหน',
    points: [
      { id: 1, title: '① Booking No. (เลขบุ๊คกิ้ง)', detail: 'เลขสำคัญที่สุดของงานขาออก! คนขับต้องเอาเลขนี้ไปแจ้งที่ป้อม รปภ. และเคาน์เตอร์ลานรับตู้เปล่าเพื่อขอเบิกตู้คอนเทนเนอร์ รวมถึงใช้ตอนยื่นส่งตู้หนักเข้าท่าเรือ' },
      { id: 2, title: '② Vessel / Voyage & ETD (ชื่อเรือ / วันเรือออก)', detail: 'บอกว่าตู้ใบนี้จะขึ้นเรือลำไหน เที่ยวเรืออะไร และเรือจะออกเดินทางจากท่าเรือแหลมฉบังวันไหน (ETD = Estimated Time of Departure)' },
      { id: 3, title: '③ Equipment / Size (ขนาดและประเภทตู้)', detail: '40\' HQ = ตู้ยาว 12 เมตร สูงพิเศษ 2.9 ม. (ต้องจัดหางก้าง 40 ฟุต และเตือนคนขับระวังสะพานลอย/สายไฟต่ำ!)' },
      { id: 4, title: '④ Empty Pick-up Depot (ลานรับตู้เปล่า)', detail: 'จุดที่ 1 ที่รถต้องวิ่งไปรับตู้เปล่า! มักเป็นลานเอกชนนอกท่าเรือ (เช่น ลานทิพย์, ลาน KRC) — คนขับต้องตรวจสภาพตู้ไม่ให้รั่ว/เหม็นก่อนรับออกมา' },
      { id: 5, title: '⑤ Full Return Terminal (ท่าเรือส่งตู้หนัก)', detail: 'จุดที่ 3 หลังโหลดสินค้าที่โรงงานเสร็จแล้ว ให้วิ่งเอาตู้หนักมาส่งเข้าท่าเรือนี้ (เช่น LCB B4 = ท่าเรือแหลมฉบัง ท่า B4 ทิพย์)' },
      { id: 6, title: '⑥ SI / VGM / CY Cut-off (เส้นตายปิดตู้!)', detail: 'ห้ามเข้าท่าช้ากว่าเวลา CY Cut-off เด็ดขาด! ถ้าไปถึงหน้าท่าหลัง 17:00 น. ประตูท่าจะปิดรับตู้ ทำให้ "ตกเรือ" ทันที (โดนปรับค่าเสียหายหนักมาก)' }
    ]
  },
  do: {
    title: 'ใบสั่งปล่อยสินค้า (Delivery Order / e-DO — งานขาเข้า Import)',
    subtitle: 'คลิกที่หมายเลข ① – ⑤ บนเอกสารจำลอง เพื่อดูคำอธิบายสำหรับงานนำเข้า',
    points: [
      { id: 1, title: '① B/L No. & D/O No. (เลขใบตราส่ง & เลขใบปล่อยตู้)', detail: 'เลขอ้างอิงที่สายเรือออกให้เพื่อยืนยันว่าเคลียร์ค่าระวางแล้ว และอนุญาตให้รถหัวลากเข้าไปรับตู้หนักออกจากท่าเรือได้' },
      { id: 2, title: '② Container No. & Seal No. (เลขตู้ & เลขซีล)', detail: 'คนขับต้องตรวจตัวอักษร 4 ตัว + ตัวเลข 7 หลักข้างตู้ (เช่น MSKU 904821-5) และเลขซีลที่ประตูตู้ให้ตรงกับใบนี้เป๊ะๆ ห้ามลากผิดตู้เด็ดขาด!' },
      { id: 3, title: '③ Pick-up Terminal (ท่าเรือรับตู้หนัก)', detail: 'จุดที่ 1 ที่รถต้องวิ่งเข้าไปลากตู้หนักออกมา (เช่น LCB C1-C2 = ท่าเรือแหลมฉบัง ท่า C1-C2 ฮัทชิสัน) ต้องมีคิว e-Gate ด้วย' },
      { id: 4, title: '④ Empty Return Depot (ลานคืนตู้เปล่า)', detail: 'จุดที่ 3 หลังส่งสินค้าที่โรงงานลูกค้าเสร็จแล้ว ต้องลากตู้เปล่ามาคืนที่ลานนี้ตามที่สายเรือระบุ (ห้ามคืนผิดลาน และต้องกวาดตู้ให้สะอาด)' },
      { id: 5, title: '⑤ Valid Until / Free Time (วันหมดอายุ D/O & วันฟรีคืนตู้)', detail: 'ต้องรับตู้หนักออกก่อนวันหมดอายุ D/O และคืนตู้เปล่าก่อนวันหมด Free Time — ถ้าเกินกำหนดจะโดนค่าปรับรายวัน (Demurrage / Detention) วันละหลายพันบาท!' }
    ]
  },
  eir: {
    title: 'ใบรับ–ส่งมอบตู้คอนเทนเนอร์ (EIR — Equipment Interchange Receipt)',
    subtitle: 'ใบสำคัญที่คนขับต้องได้ทุกครั้งตอนรับตู้และคืนตู้ — คลิก ① – ⑤ เพื่อดูจุดห้ามเซ็นมั่ว!',
    points: [
      { id: 1, title: '① GATE IN / OUT & EMPTY / FULL', detail: 'เช็กให้ถูกช่อง! ตอนไปรับตู้เปล่าต้องติ๊ก GATE OUT + EMPTY / ตอนส่งตู้หนักเข้าท่าต้องติ๊ก GATE IN + FULL / ตอนคืนตู้เปล่าต้องติ๊ก GATE IN + EMPTY' },
      { id: 2, title: '② Container No. / Seal / Truck Plate', detail: 'ตรวจสอบเลขตู้คอนเทนเนอร์, ขนาดตู้, เลขซีล และทะเบียนรถหัวลากให้ตรงกับรถของเราทุกตัวอักษร' },
      { id: 3, title: '③ แผนภาพตรวจตำหนิตู้ 6 ด้าน (D / H / S / B)', detail: 'จุดอันตรายที่คนขับต้องดูให้ดี! รหัสตำหนิคือ D=บุบ (Dent), H=รูรั่ว (Hole), S=ขีดข่วน (Scratch), B=แตก/หัก (Broken) — ถ้าตู้มีรอยบุบอยู่แล้วตั้งแต่ตอนรับ ต้องให้เจ้าหน้าที่ลานมาร์กไว้ในใบนี้ตอนรับออก ไม่งั้นตอนคืนตู้เราจะโดนเรียกเก็บค่าซ่อมตู้!' },
      { id: 4, title: '④ Date & Time Stamp (วัน–เวลาเข้าออกประตู)', detail: 'ใช้เป็นหลักฐานยืนยันว่าเข้าท่าก่อนเวลา Cut-off หรือคืนตู้ก่อนหมด Free Time และใช้อ้างอิงคิดค่ารอคิวได้' },
      { id: 5, title: '⑤ ลายเซ็นเจ้าหน้าที่ลาน & คนขับ (ห้ามทำหาย!)', detail: 'ใบ EIR ตัวจริงคือหลักฐานปิดงานที่สำคัญที่สุด! คนขับต้องเก็บตัวจริงส่งคืนออฟฟิศทุกครั้งเพื่อใช้คิดค่าเที่ยวและวางบิลลูกค้า' }
    ]
  }
};

export default function RealisticPortDocs() {
  const [docTab, setDocTab] = useState('booking'); // 'booking' | 'do' | 'eir'
  const [activeId, setActiveId] = useState(1);

  const guide = DOC_GUIDES[docTab];
  const activePoint = guide.points.find((p) => p.id === activeId) || guide.points[0];

  const badge = (num) => (
    <button
      type="button"
      onClick={() => setActiveId(num)}
      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold transition ${
        activeId === num
          ? 'scale-110 bg-rose-600 text-white ring-4 ring-rose-300'
          : 'bg-blue-600 text-white hover:bg-rose-500'
      }`}
    >
      {num}
    </button>
  );

  const boxClass = (num) =>
    `cursor-pointer rounded border p-2 transition ${
      activeId === num
        ? 'border-rose-500 bg-rose-50/90 ring-2 ring-rose-300'
        : 'border-slate-300 bg-white hover:border-blue-400'
    }`;

  return (
    <div className="space-y-4">
      {/* Document Selector Pills */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'booking', label: '📄 1. ใบ Booking Confirmation (ขาออก)' },
          { id: 'do', label: '📄 2. ใบ Delivery Order / e-DO (ขาเข้า)' },
          { id: 'eir', label: '📄 3. ใบ EIR รับ–คืนตู้ (แผนภาพตำหนิตู้)' }
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => { setDocTab(t.id); setActiveId(1); }}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              docTab === t.id
                ? 'bg-slate-900 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* LEFT: REALISTIC MOCKUP DOCUMENT */}
        <div className="rounded-2xl border-2 border-slate-300 bg-slate-100 p-4 shadow-inner lg:col-span-7">
          <div className="mb-2 flex items-center justify-between text-[11px] text-slate-500">
            <span className="font-semibold">ตัวอย่างหน้าตาเอกสารจริง (คลิกที่ตัวเลขวงกลมเพื่ออ่านคำอธิบาย)</span>
            <span className="rounded bg-slate-200 px-2 py-0.5 font-mono">SAMPLE DOCUMENT</span>
          </div>

          {/* ===== MOCKUP 1: BOOKING CONFIRMATION ===== */}
          {docTab === 'booking' && (
            <div className="space-y-3 rounded-lg border border-slate-400 bg-white p-5 font-mono text-[11px] text-slate-800 shadow-md">
              <div className="flex items-start justify-between border-b-2 border-pink-600 pb-2.5">
                <div>
                  <div className="font-sans text-base font-black tracking-tight text-pink-600">ONE (OCEAN NETWORK EXPRESS)</div>
                  <div className="text-[10px] text-slate-500">BOOKING CONFIRMATION — EXPORT SHIPMENT</div>
                </div>
                <div onClick={() => setActiveId(1)} className={boxClass(1)}>
                  <div className="flex items-center gap-1.5">
                    {badge(1)}
                    <div>
                      <div className="text-[9px] text-slate-500">BOOKING NO.</div>
                      <div className="text-xs font-extrabold text-slate-900">BKK994821000</div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="rounded border border-slate-200 bg-slate-50 p-2">
                  <div className="text-[9px] text-slate-400">SHIPPER</div>
                  <div className="font-bold">SIAM AUTO PARTS CO., LTD.</div>
                </div>
                <div onClick={() => setActiveId(2)} className={boxClass(2)}>
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="text-[9px] text-slate-500">VESSEL / VOYAGE & ETD</div>
                      <div className="font-bold">ONE APUS / 012E</div>
                      <div className="text-[10px] text-blue-700">ETD: 26 NOV 2026</div>
                    </div>
                    {badge(2)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div onClick={() => setActiveId(3)} className={boxClass(3)}>
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="text-[9px] text-slate-500">EQUIPMENT TYPE / QTY</div>
                      <div className="text-xs font-extrabold text-indigo-800">1 x 40' HIGH CUBE (40'HQ)</div>
                      <div className="text-[10px] text-slate-500">COMMODITY: AUTO PARTS</div>
                    </div>
                    {badge(3)}
                  </div>
                </div>
                <div onClick={() => setActiveId(4)} className={boxClass(4)}>
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="text-[9px] text-amber-700">EMPTY PICK-UP DEPOT (ลานรับตู้เปล่า)</div>
                      <div className="font-extrabold text-amber-900">TIPS DEPOT LAEM CHABANG</div>
                      <div className="text-[10px] text-slate-500">(ลานทิพย์ แหลมฉบัง)</div>
                    </div>
                    {badge(4)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div onClick={() => setActiveId(5)} className={boxClass(5)}>
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="text-[9px] text-emerald-700">FULL RETURN TERMINAL (ท่าส่งตู้หนัก)</div>
                      <div className="font-extrabold text-emerald-900">LCB TERMINAL B4 (TIPS)</div>
                      <div className="text-[10px] text-slate-500">PORT OF LOADING: LAEM CHABANG</div>
                    </div>
                    {badge(5)}
                  </div>
                </div>
                <div onClick={() => setActiveId(6)} className={boxClass(6)}>
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="text-[9px] font-bold text-rose-700">CUT-OFF SCHEDULE (เส้นตาย!)</div>
                      <div>SI CUT-OFF: 23 NOV 12:00</div>
                      <div>VGM CUT-OFF: 24 NOV 12:00</div>
                      <div className="font-extrabold text-rose-700">CY CLOSING: 24 NOV 17:00</div>
                    </div>
                    {badge(6)}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ===== MOCKUP 2: DELIVERY ORDER (e-DO) ===== */}
          {docTab === 'do' && (
            <div className="space-y-3 rounded-lg border border-slate-400 bg-white p-5 font-mono text-[11px] text-slate-800 shadow-md">
              <div className="flex items-start justify-between border-b-2 border-sky-700 pb-2.5">
                <div>
                  <div className="font-sans text-base font-black text-sky-700">MAERSK LINE (THAILAND)</div>
                  <div className="text-[10px] font-bold text-slate-600">ELECTRONIC DELIVERY ORDER (e-DO) — IMPORT</div>
                </div>
                <div onClick={() => setActiveId(1)} className={boxClass(1)}>
                  <div className="flex items-center gap-1.5">
                    {badge(1)}
                    <div>
                      <div className="text-[9px] text-slate-500">B/L NO. / DO PIN</div>
                      <div className="text-xs font-extrabold">MAEU88120491</div>
                      <div className="text-[9px] text-sky-700">PIN: 849201</div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded border border-slate-200 bg-slate-50 p-2">
                <div className="text-[9px] text-slate-400">CONSIGNEE (ผู้นำเข้า)</div>
                <div className="font-bold">EASTERN ELECTRONICS (THAILAND) CO., LTD.</div>
              </div>

              <div onClick={() => setActiveId(2)} className={boxClass(2)}>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[9px] text-slate-500">CONTAINER NO. / SIZE / SEAL NO.</div>
                    <div className="text-xs font-extrabold text-indigo-900">MSKU 904821-5 &nbsp;|&nbsp; 40' HQ &nbsp;|&nbsp; SEAL: ML-TH991204</div>
                  </div>
                  {badge(2)}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div onClick={() => setActiveId(3)} className={boxClass(3)}>
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="text-[9px] text-emerald-700">PICK-UP TERMINAL (ท่ารับตู้หนัก)</div>
                      <div className="font-extrabold text-emerald-900">LCB TERMINAL C1-C2 (HPT)</div>
                    </div>
                    {badge(3)}
                  </div>
                </div>
                <div onClick={() => setActiveId(4)} className={boxClass(4)}>
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="text-[9px] text-amber-700">EMPTY RETURN DEPOT (ลานคืนตู้เปล่า)</div>
                      <div className="font-extrabold text-amber-900">KRC DEPOT SRIRACHA</div>
                    </div>
                    {badge(4)}
                  </div>
                </div>
              </div>

              <div onClick={() => setActiveId(5)} className={boxClass(5)}>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[9px] font-bold text-rose-700">DO VALID UNTIL / FREE TIME EXPIRY</div>
                    <div className="text-xs font-extrabold text-rose-700">VALID UNTIL: 28 NOV 2026 (ห้ามคืนตู้เกินวันนี้ ไม่งั้นเสีย Detention!)</div>
                  </div>
                  {badge(5)}
                </div>
              </div>
            </div>
          )}

          {/* ===== MOCKUP 3: EIR (EQUIPMENT INTERCHANGE RECEIPT) ===== */}
          {docTab === 'eir' && (
            <div className="space-y-3 rounded-lg border border-slate-400 bg-[#fffef7] p-5 font-mono text-[11px] text-slate-800 shadow-md">
              <div className="flex items-center justify-between border-b-2 border-slate-800 pb-2">
                <div>
                  <div className="font-sans text-sm font-black text-slate-900">LAEM CHABANG PORT — TERMINAL B4 (TIPS)</div>
                  <div className="text-[10px] font-bold">EQUIPMENT INTERCHANGE RECEIPT (EIR)</div>
                </div>
                <div className="text-right text-[10px]">
                  <div>EIR NO: <b>EIR-2611-88412</b></div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div onClick={() => setActiveId(1)} className={boxClass(1)}>
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[9px] text-slate-500">MOVEMENT / STATUS</div>
                      <div className="font-extrabold">[✓] GATE OUT &nbsp; [ ] GATE IN</div>
                      <div className="font-bold text-blue-800">[✓] EMPTY &nbsp;&nbsp;&nbsp;&nbsp; [ ] FULL</div>
                    </div>
                    {badge(1)}
                  </div>
                </div>
                <div onClick={() => setActiveId(4)} className={boxClass(4)}>
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[9px] text-slate-500">DATE / TIME STAMP</div>
                      <div className="font-extrabold">23/11/2026 &nbsp; 08:42:15</div>
                      <div className="text-[9px] text-slate-500">LANE: GATE-04</div>
                    </div>
                    {badge(4)}
                  </div>
                </div>
              </div>

              <div onClick={() => setActiveId(2)} className={boxClass(2)}>
                <div className="flex items-center justify-between">
                  <div className="grid flex-1 grid-cols-3 gap-1">
                    <div><span className="text-[9px] text-slate-400">CNTR NO:</span><br /><b>ONEU 441209-8</b></div>
                    <div><span className="text-[9px] text-slate-400">SIZE / SEAL:</span><br /><b>40'HQ / -</b></div>
                    <div><span className="text-[9px] text-slate-400">TRUCK PLATE:</span><br /><b>70-4821 ชบ</b></div>
                  </div>
                  {badge(2)}
                </div>
              </div>

              {/* 6-Side Container Inspection SVG Diagram */}
              <div onClick={() => setActiveId(3)} className={boxClass(3)}>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="font-sans text-[10px] font-bold text-rose-700">
                    CONTAINER DAMAGE DIAGRAM (D=บุบ, H=รูรั่ว, S=ขีดข่วน, B=แตก)
                  </span>
                  {badge(3)}
                </div>
                <svg viewBox="0 0 420 95" className="h-auto w-full rounded bg-slate-50 p-1">
                  {/* Left Side */}
                  <rect x="8" y="18" width="110" height="45" fill="#fff" stroke="#334155" strokeWidth="1.5" />
                  <text x="63" y="13" textAnchor="middle" fontSize="9" fill="#475569">LEFT (ด้านซ้าย)</text>
                  <circle cx="42" cy="42" r="9" fill="#fee2e2" stroke="#dc2626" strokeWidth="1.5" />
                  <text x="42" y="45" textAnchor="middle" fontSize="9" fontWeight="bold" fill="#dc2626">D</text>

                  {/* Right Side */}
                  <rect x="130" y="18" width="110" height="45" fill="#fff" stroke="#334155" strokeWidth="1.5" />
                  <text x="185" y="13" textAnchor="middle" fontSize="9" fill="#475569">RIGHT (ด้านขวา)</text>
                  <text x="185" y="44" textAnchor="middle" fontSize="9" fill="#16a34a">OK</text>

                  {/* Front */}
                  <rect x="252" y="18" width="46" height="45" fill="#fff" stroke="#334155" strokeWidth="1.5" />
                  <text x="275" y="13" textAnchor="middle" fontSize="9" fill="#475569">FRONT</text>

                  {/* Rear Doors */}
                  <rect x="308" y="18" width="46" height="45" fill="#fff" stroke="#334155" strokeWidth="1.5" />
                  <line x1="331" y1="18" x2="331" y2="63" stroke="#334155" strokeWidth="1.2" />
                  <text x="331" y="13" textAnchor="middle" fontSize="9" fill="#475569">DOORS</text>

                  {/* Roof / Floor */}
                  <rect x="364" y="18" width="48" height="45" fill="#fff" stroke="#334155" strokeWidth="1.5" />
                  <text x="388" y="13" textAnchor="middle" fontSize="9" fill="#475569">FLOOR</text>

                  <text x="8" y="82" fontSize="9" fill="#dc2626" fontWeight="bold">REMARK: LEFT PANEL DENT (D) — ผนังซ้ายมีรอยบุบเดิมก่อนรับออก</text>
                </svg>
              </div>

              <div onClick={() => setActiveId(5)} className={boxClass(5)}>
                <div className="flex items-center justify-between pt-2 text-center text-[10px]">
                  <div className="flex-1">______________________<br />INSPECTOR (เจ้าหน้าที่ลาน)</div>
                  <div className="flex-1">______________________<br />DRIVER (คนขับเซ็นรับทราบ)</div>
                  {badge(5)}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT: INTERACTIVE CALLOUT EXPLANATION PANEL */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
          <div>
            <h3 className="text-base font-bold text-slate-900">{guide.title}</h3>
            <p className="mt-0.5 text-xs text-slate-500">{guide.subtitle}</p>

            {/* Active Highlighted Explanation */}
            <div className="mt-4 rounded-xl border-2 border-rose-200 bg-rose-50/70 p-4">
              <div className="text-sm font-extrabold text-rose-800">{activePoint.title}</div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-800">{activePoint.detail}</p>
            </div>

            {/* All Callout Points List */}
            <div className="mt-4 space-y-1.5">
              {guide.points.map((pt) => (
                <button
                  key={pt.id}
                  onClick={() => setActiveId(pt.id)}
                  className={`flex w-full items-start gap-2 rounded-lg px-3 py-2 text-left text-xs transition ${
                    activeId === pt.id
                      ? 'bg-slate-900 font-semibold text-white'
                      : 'bg-slate-50 text-slate-700 hover:bg-blue-50'
                  }`}
                >
                  <span className="shrink-0">{pt.title}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 rounded-lg bg-amber-50 p-3 text-[11px] text-amber-900">
            <b>💡 ทิปสอนคนขับ:</b> กดสลับดูทั้ง 3 ใบแล้วแคปหน้าจอส่งเข้ากลุ่ม LINE สอนคนขับหน้าใหม่ได้เลย จะช่วยลดความผิดพลาดหน้าท่าเรือได้เกิน 80% ครับ!
          </div>
        </div>
      </div>
    </div>
  );
}
