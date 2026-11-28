import React, { useState } from 'react';
import {
  BookOpen, Search, MapPin, FileText, Compass, CheckSquare, ExternalLink, Copy, Check, AlertTriangle, Scale
} from 'lucide-react';
import RealisticPortDocs from './RealisticPortDocs.jsx';

const TERMINALS = [
  { code: 'LCB B1', name: 'ท่าเรือแหลมฉบัง ท่า B1 (LCB1)', zone: 'แหลมฉบัง ชลบุรี', note: 'ตู้คอนเทนเนอร์ขาเข้า-ขาออก (บริษัท แหลมฉบัง คอนเทนเนอร์ เทอร์มินัล 1)', query: 'LCB1 Laem Chabang Port' },
  { code: 'LCB B2', name: 'ท่าเรือแหลมฉบัง ท่า B2 (Evergreen)', zone: 'แหลมฉบัง ชลบุรี', note: 'ท่าเรือสายเรือ Evergreen (ตู้สีเขียว)', query: 'Evergreen Container Terminal B2 Laem Chabang' },
  { code: 'LCB B3', name: 'ท่าเรือแหลมฉบัง ท่า B3 (ESCO)', zone: 'แหลมฉบัง ชลบุรี', note: 'บริษัท อีสเทิร์น ซี แหลมฉบัง เทอร์มินัล', query: 'ESCO Terminal B3 Laem Chabang' },
  { code: 'LCB B4', name: 'ท่าเรือแหลมฉบัง ท่า B4 (TIPS / ท่าทิพย์)', zone: 'แหลมฉบัง ชลบุรี', note: 'ท่าเรือทิพย์ (ยอดฮิต คิวเยอะช่วงก่อน Cut-off)', query: 'TIPS Terminal B4 Laem Chabang' },
  { code: 'LCB B5', name: 'ท่าเรือแหลมฉบัง ท่า B5 (LCIT)', zone: 'แหลมฉบัง ชลบุรี', note: 'แหลมฉบัง อินเตอร์เนชั่นแนล เทอร์มินัล', query: 'LCIT Terminal B5 Laem Chabang' },
  { code: 'LCB C1-C2', name: 'ท่าเรือแหลมฉบัง ท่า C1-C2 (Hutchison / HPT)', zone: 'แหลมฉบัง ชลบุรี', note: 'ท่าเรือฮัทชิสัน (รับ-ส่งตู้เรือใหญ่)', query: 'Hutchison Ports Thailand C1 C2 Laem Chabang' },
  { code: 'LCB C3', name: 'ท่าเรือแหลมฉบัง ท่า C3 (LCIT)', zone: 'แหลมฉบัง ชลบุรี', note: 'ท่า C3 เครือ LCIT', query: 'LCIT Terminal C3 Laem Chabang' },
  { code: 'LCB D1', name: 'ท่าเรือแหลมฉบัง ท่า D1 (Hutchison)', zone: 'แหลมฉบัง ชลบุรี', note: 'ท่าเรือน้ำลึกใหม่ฝั่ง D (ระบบอัตโนมัติ เช็กคิว/Gate Pass ให้พร้อม)', query: 'Hutchison Ports Terminal D1 Laem Chabang' },
  { code: 'LCB A0-A5', name: 'ท่าเรือแหลมฉบัง โซน A (A0–A5)', zone: 'แหลมฉบัง ชลบุรี', note: 'A0/A2/A3 ตู้สินค้าและเรือชายฝั่ง, A1/A5 รถยนต์ Ro-Ro และเรือโดยสาร', query: 'Laem Chabang Port Terminal A0' },
  { code: 'ICD ลาดกระบัง', name: 'สถานีบรรจุและแยกสินค้ากล่อง ลาดกระบัง (Module A–F)', zone: 'ลาดกระบัง กทม.', note: 'ลานตู้เชื่อมรถไฟไปแหลมฉบัง มี 6 โมดูล (A=ESCO, B=TIPS, C=Evergreen, D=TIFFA, E=SIAM SHORESIDE, F=NYK)', query: 'Lat Krabang ICD Bangkok' },
  { code: 'BKP / PAT', name: 'ท่าเรือกรุงเทพ (คลองเตย)', zone: 'คลองเตย กทม.', note: 'ระวังเวลาติดเวลาห้ามรถบรรทุกวิ่งใน กทม.! เช็กเขื่อนตะวันออก/ตะวันตก และประตูเข้าให้ดี', query: 'Bangkok Port Khlong Toei' },
  { code: 'ลานทิพย์ (TIPS)', name: 'ลานรับ–คืนตู้เปล่า ทิพย์ แหลมฉบัง', zone: 'แหลมฉบัง ชลบุรี', note: 'ลานตู้เปล่ายอดฮิตใกล้ท่าเรือแหลมฉบัง เช็กคิว/สภาพตู้ก่อนออกทุกครั้ง', query: 'TIPS Container Depot Laem Chabang' },
  { code: 'ลาน KRC', name: 'ลานตู้เปล่า KRC (เครือสหพัฒน์ / แหลมฉบัง)', zone: 'ศรีราชา ชลบุรี', note: 'ลานรับ–คืนตู้เปล่าสำหรับหลายสายเรือแถวแหลมฉบัง–ศรีราชา', query: 'KRC Container Depot Laem Chabang' },
  { code: 'ลานปิ่นทอง / บ่อวิน', name: 'โซนลานตู้เปล่า ปิ่นทอง–บ่อวิน', zone: 'ศรีราชา ชลบุรี', note: 'โซนลานรับ–คืนตู้สายเรือหลัก ใกล้นิคมฯ ปิ่นทอง และอีสเทิร์นซีบอร์ด', query: 'Pinthong Container Depot Chonburi' }
];

const GLOSSARY = [
  { term: 'Booking No.', th: 'เลขจองระวางเรือ (งานขาออก)', desc: 'เลขสำคัญที่สุดสำหรับงานขาออก ใช้ยื่นที่ลานรับตู้เปล่าเพื่อขอเบิกตู้คอนเทนเนอร์ และใช้ยื่นส่งตู้หนักเข้าท่าเรือ' },
  { term: 'D/O (Delivery Order)', th: 'ใบสั่งปล่อยสินค้า / ใบรับตู้ (งานขาเข้า)', desc: 'เอกสารที่สายเรือออกให้เพื่ออนุญาตให้รถหัวลากเข้าไปรับตู้หนักออกจากท่าเรือ/ICD และในใบนี้จะระบุ "ลานคืนตู้เปล่า" ไว้ด้วย' },
  { term: 'EIR (Equipment Interchange Receipt)', th: 'ใบรับ-ส่งมอบตู้คอนเทนเนอร์', desc: 'ใบเสร็จสภาพตู้ที่ลาน/ท่าเรือออกให้ทุกครั้งตอน "รับตู้" และ "คืนตู้" — คนขับต้องเก็บตัวจริงกลับมาส่งออฟฟิศทุกครั้ง ห้ามทำหายเด็ดขาด!' },
  { term: 'Cut-off / Closing Time', th: 'เวลาปิดรับตู้เข้าท่าเรือ', desc: 'เส้นตายที่ตู้หนักต้องผ่านประตูเข้าท่าเรือให้ทัน ถ้าไปช้ากว่าเวลานี้แม้แต่นาทีเดียว "ตกเรือ" ทันที (ลูกค้าอาจปรับค่าเสียหาย)' },
  { term: 'POD (Proof of Delivery)', th: 'ใบส่งของที่ลูกค้าเซ็นรับแล้ว', desc: 'หลักฐานว่าส่งสินค้าถึงปลายทางเรียบร้อยแล้ว ใช้ประกอบการวางบิลเก็บเงินลูกค้า และใช้เป็นเกณฑ์จ่ายค่าเที่ยวคนขับ' },
  { term: '20\' GP / 40\' GP / 40\' HQ', th: 'ขนาดตู้คอนเทนเนอร์', desc: '20\' GP = ตู้สั้น 6 ม. | 40\' GP = ตู้ยาว 12 ม. สูงปกติ (2.6 ม.) | 40\' HQ (High Cube) = ตู้ยาว 12 ม. สูงพิเศษ (2.9 ม. ระวังสะพานลอย/สายไฟต่ำ!)' },
  { term: '40\' RF (Reefer)', th: 'ตู้ห้องเย็นควบคุมอุณหภูมิ', desc: 'ตู้แช่เย็น/แช่แข็ง ต้องเช็กอุณหภูมิหน้าตู้ก่อนออก และหางพ่วงต้องมีเครื่องปั่นไฟ (Genset) หากต้องวิ่งระยะไกล' },
  { term: 'Seal No.', th: 'เลขซีลล็อกประตูตู้', desc: 'ตัวล็อกประตูตู้กันเปิดขโมยของ คนขับต้องตรวจเช็กว่าเลขซีลที่คล้องจริงตรงกับในเอกสาร และถ่ายรูปเก็บไว้ก่อนออกรถ' },
  { term: 'VGM (Verified Gross Mass)', th: 'น้ำหนักตู้รวมสินค้าที่ชั่งจริง', desc: 'กฎหมายเดินเรือบังคับต้องแจ้งน้ำหนักตู้+สินค้าจริงก่อนขึ้นเรือ บางงานคนขับต้องเอารถไปขึ้นตาชั่ง (Weighbridge) ก่อนเข้าท่า' },
  { term: 'Pick-up Depot / Empty Yard', th: 'ลานรับตู้เปล่า', desc: 'สถานที่ที่รถหัวลากต้องวิ่งไปรับตู้เปล่าก่อนไปโหลดสินค้าที่โรงงาน (มักอยู่นอกท่าเรือ เช่น ลานทิพย์, ลาน KRC, ลานปิ่นทอง)' },
  { term: 'Detention / Demurrage', th: 'ค่าปรับคืนตู้ช้า / ค่าฝากตู้เกินกำหนด', desc: 'สายเรือจะมีวันฟรี (Free Time) เช่น 7 วัน หากคนขับ/ลูกค้าค้างตู้ไว้เกินกำหนด จะโดนค่าปรับรายวันแพงมาก (วันละหลายพันบาท)' },
  { term: 'CY / CFS', th: 'รูปแบบการรับ-ส่งตู้', desc: 'CY = ลากไปทั้งตู้ (เต็มตู้ FCL) | CFS = เอาของไปเปิด/บรรจุรวมกับเจ้าอื่นที่โกดัง (ไม่เต็มตู้ LCL)' },
  { term: 'B/L (Bill of Lading)', th: 'ใบตราส่งสินค้าทางทะเล', desc: 'เอกสารแสดงความเป็นเจ้าของสินค้าทางเรือ มีระบุเลขตู้, สายเรือ, ชื่อเรือ (Vessel), เที่ยวเรือ (Voyage) และท่าปลายทาง' },
  { term: 'Gate Pass / e-Gate', th: 'ใบผ่านประตูท่าเรือ / คิวออนไลน์', desc: 'หลายท่าเรือในแหลมฉบังต้องลงทะเบียนคิวรถ (Truck Queue / QR Code) ล่วงหน้าก่อนเข้าท่า ไม่งั้นเข้าประตูไม่ได้' }
];

export default function KnowledgeTab() {
  const [subTab, setSubTab] = useState('read'); // 'read' | 'terminals' | 'glossary' | 'steps'
  const [search, setSearch] = useState('');
  const [copiedKey, setCopiedKey] = useState('');

  const copyText = async (key, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 1800);
    } catch {
      // ignore
    }
  };

  const filteredTerminals = TERMINALS.filter((t) =>
    `${t.code} ${t.name} ${t.zone} ${t.note}`.toLowerCase().includes(search.toLowerCase())
  );

  const filteredGlossary = GLOSSARY.filter((g) =>
    `${g.term} ${g.th} ${g.desc}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-800">คลังความรู้ & คู่มืออ่านใบงานท่าเรือ (Port Guide)</h2>
        <p className="text-sm text-slate-500">
          คู่มือสำหรับคนจัดรถและคนขับ: อ่านใบ Booking/DO ตรงไหน, รหัสท่าเรือต้องวิ่งไปที่ไหน, แปลศัพท์ภาษาอังกฤษหน้างาน
        </p>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'read', label: 'วิธีอ่านใบ Booking / D/O / EIR (จำลองเหมือนจริง)', icon: FileText },
          { id: 'terminals', label: 'รหัสท่าเรือ & ลานตู้ (ไปที่ไหน?)', icon: MapPin },
          { id: 'glossary', label: 'แปลศัพท์งานท่าเรือ', icon: BookOpen },
          { id: 'steps', label: 'ขั้นตอนวิ่งงาน ขาเข้า/ขาออก', icon: CheckSquare },
          { id: 'laws', label: 'กฎหมายรถหัวลาก (น้ำหนัก/ติดเวลา/GPS/ภาษี)', icon: Scale }
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => { setSubTab(t.id); setSearch(''); }}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
                subTab === t.id ? 'bg-blue-600 text-white shadow-xs' : 'bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* ================= 1. HOW TO READ BOOKING / DO / EIR ================= */}
      {subTab === 'read' && <RealisticPortDocs />}

      {/* ================= 2. TERMINALS & DEPOTS ================= */}
      {subTab === 'terminals' && (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหารหัสท่า เช่น B4, C1, D1, ICD, คลองเตย..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredTerminals.map((t) => {
              const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(t.query)}`;
              return (
                <div key={t.code} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-bold text-white">{t.code}</span>
                      <span className="text-xs text-slate-400">{t.zone}</span>
                    </div>
                    <h4 className="mt-2 font-bold text-slate-800">{t.name}</h4>
                    <p className="mt-1 text-xs text-slate-600">{t.note}</p>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
                    <a
                      href={mapUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> เปิดพิกัด Google Maps
                    </a>
                    <button
                      onClick={() => copyText(t.code, `📍 ${t.name}\nหมายเหตุ: ${t.note}\nพิกัด: ${mapUrl}`)}
                      className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-200"
                    >
                      {copiedKey === t.code ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                      {copiedKey === t.code ? 'ก็อปปี้แล้ว' : 'ส่งให้คนขับ'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================= 3. GLOSSARY ================= */}
      {subTab === 'glossary' && (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาคำศัพท์ เช่น EIR, DO, Cut-off, VGM, HQ..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {filteredGlossary.map((g) => (
              <div key={g.term} className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-base font-bold text-blue-700">{g.term}</span>
                    <div className="text-xs font-semibold text-slate-700">{g.th}</div>
                  </div>
                  <button
                    onClick={() => copyText(g.term, `📘 ${g.term} (${g.th})\n${g.desc}`)}
                    className="shrink-0 rounded bg-slate-100 px-2 py-1 text-[11px] text-slate-600 hover:bg-slate-200"
                  >
                    {copiedKey === g.term ? 'ก็อปปี้แล้ว!' : 'ก็อปปี้'}
                  </button>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{g.desc}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ================= 4. STEP-BY-STEP WORKFLOW & CHECKLIST ================= */}
      {subTab === 'steps' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-blue-200 bg-white p-5 shadow-sm">
              <h3 className="mb-3 flex items-center gap-2 font-bold text-blue-800">
                <Compass className="h-5 w-5" /> ขั้นตอนวิ่งงานขาออก (Export — ส่งออก)
              </h3>
              <ol className="space-y-2.5 text-sm text-slate-700">
                <li className="rounded-lg bg-blue-50/50 p-2.5"><b>1. รับใบ Booking:</b> เช็กขนาดตู้ (`20'`/`40'`), ลานรับตู้เปล่า, ท่าเรือส่งตู้ และเวลา Cut-off</li>
                <li className="rounded-lg bg-blue-50/50 p-2.5"><b>2. เข้ารับตู้เปล่าที่ลาน:</b> ตรวจสภาพตู้ (ห้ามรั่ว/พื้นผุ/เหม็น) ถ่ายรูปเลขตู้ + เก็บ <b>ใบ EIR รับตู้</b></li>
                <li className="rounded-lg bg-blue-50/50 p-2.5"><b>3. เข้าโรงงานลูกค้าโหลดสินค้า:</b> ใส่ชุดเซฟตี้ครบ โหลดเสร็จคล้องซีล <b>ถ่ายรูปเลขตู้คู่เลขซีล</b></li>
                <li className="rounded-lg bg-blue-50/50 p-2.5"><b>4. วิ่งส่งตู้หนักเข้าท่าเรือ:</b> ชั่งน้ำหนัก VGM (ถ้าต้องชั่ง) เข้าท่าให้ทันก่อนเวลา <b>Cut-off</b></li>
                <li className="rounded-lg bg-emerald-50 p-2.5"><b>5. ปิดงาน:</b> รับ <b>ใบ EIR ส่งตู้เข้าท่า</b> + เก็บบิลน้ำมัน/ทางด่วน ส่งคืนออฟฟิศเพื่อคิดค่าเที่ยว</li>
              </ol>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-white p-5 shadow-sm">
              <h3 className="mb-3 flex items-center gap-2 font-bold text-emerald-800">
                <Compass className="h-5 w-5" /> ขั้นตอนวิ่งงานขาเข้า (Import — นำเข้า)
              </h3>
              <ol className="space-y-2.5 text-sm text-slate-700">
                <li className="rounded-lg bg-emerald-50/50 p-2.5"><b>1. รับใบ D/O + Gate Pass:</b> เช็กเลขตู้, ท่าเรือที่รับตู้, ลานคืนตู้เปล่า และวันหมด Free Time</li>
                <li className="rounded-lg bg-emerald-50/50 p-2.5"><b>2. เข้าท่าเรือ/ICD ลากตู้หนัก:</b> ตรวจเลขตู้และเลขซีลให้ตรงเอกสาร รับ <b>ใบ EIR ออกท่า</b></li>
                <li className="rounded-lg bg-emerald-50/50 p-2.5"><b>3. วิ่งส่งสินค้าโรงงานลูกค้า:</b> ให้ลูกค้าตัดซีลลงของ เซ็นรับใน <b>ใบส่งของ (POD)</b> พร้อมประทับตรา</li>
                <li className="rounded-lg bg-emerald-50/50 p-2.5"><b>4. ลากตู้เปล่าไปคืนลาน:</b> คืนให้ตรงลานที่ระบุใน D/O (เช็กให้กวาดตู้สะอาดก่อนคืน ไม่งั้นโดนค่าล้างตู้)</li>
                <li className="rounded-lg bg-blue-50 p-2.5"><b>5. ปิดงาน:</b> เก็บ <b>ใบ EIR คืนตู้ + ใบ POD เซ็นรับ</b> + บิลน้ำมัน ส่งคืนออฟฟิศ</li>
              </ol>
            </div>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
            <h4 className="mb-1.5 flex items-center gap-1.5 font-bold">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              เช็กลิสต์ตรวจสภาพตู้เปล่าก่อนรับออกจากลาน (สอนคนขับให้ทำทุกครั้ง!)
            </h4>
            <p className="text-xs leading-relaxed">
              1) ปิดประตูตู้แล้วมองหา <b>รูแสงลอด</b> (ถ้ามีแสงลอด = น้ำเข้าสินค้าเสียหาย ห้ามรับ!) ·
              2) ดู <b>พื้นไม้</b> ว่าผุหรือมีคราบน้ำมัน/กลิ่นเหม็นไหม ·
              3) เช็ก <b>ยางขอบประตูและกลอนล็อก</b> ว่าปิดสนิทไหม ·
              4) ถ่ายรูป <b>4 มุม + เลขตู้ + ภายในตู้</b> ส่งเข้ากลุ่ม LINE ออฟฟิศไว้เป็นหลักฐานทุกครั้ง
            </p>
          </div>
        </div>
      )}

      {/* ================= 5. THAI TRUCKING LAWS & REGULATIONS ================= */}
      {subTab === 'laws' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Weight Limits */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="mb-3 font-bold text-blue-900">⚖️ 1. พิกัดน้ำหนักรถหัวลากตามกฎหมาย (ด่านชั่งกรมทางหลวง)</h3>
            <div className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between rounded-lg bg-blue-50 p-3">
                <div>
                  <div className="font-bold text-slate-800">รถหัวลาก 18 ล้อ (5 เพลา)</div>
                  <div className="text-xs text-slate-500">รวมน้ำหนักหัว + หาง + ตู้เปล่า + สินค้า</div>
                </div>
                <span className="text-lg font-extrabold text-blue-700">ไม่เกิน 47 ตัน</span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-emerald-50 p-3">
                <div>
                  <div className="font-bold text-slate-800">รถหัวลาก 22 ล้อ (6 เพลา)</div>
                  <div className="text-xs text-slate-500">รวมน้ำหนักหัว + หาง + ตู้เปล่า + สินค้า (ตามระยะห่างเพลา)</div>
                </div>
                <span className="text-lg font-extrabold text-emerald-700">ไม่เกิน 50.5 ตัน</span>
              </div>
              <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
                <b>⚠️ ทิปคนจัดรถ:</b> หัวลาก + หางก้าง + ตู้เปล่า 40' หนักรวมกันราว <b>15–17 ตัน</b> ดังนั้นรถ 18 ล้อจะรับน้ำหนักสินค้าได้จริงประมาณ <b>28–30 ตัน</b> (22 ล้อรับได้ ~30–33 ตัน) ห้ามรับงานเกินพิกัดเด็ดขาดเพราะโทษด่านชั่งหนัก (ปรับ/จำคุกและถูกยึดรถ)
              </p>
            </div>
          </div>

          {/* Bangkok & Expressway Restricted Hours */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="mb-3 font-bold text-rose-800">🚫 2. เวลาห้ามรถบรรทุก 10 ล้อขึ้นไป/หัวลากวิ่ง (ติดเวลา กทม.)</h3>
            <div className="space-y-2 text-xs text-slate-700">
              <div className="rounded-lg border border-rose-200 bg-rose-50/60 p-3">
                <div className="font-bold text-rose-900">ถนนพื้นราบในเขตกรุงเทพมหานคร</div>
                <div className="mt-1">ห้ามวิ่ง: <b>06:00 – 10:00 น.</b> และ <b>15:00 – 21:00 น.</b> (เว้นวันหยุดราชการ)</div>
              </div>
              <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3">
                <div className="font-bold text-amber-900">เขตวงแหวนรัชดาภิเษก (กทม. ชั้นใน 113 ตร.กม.)</div>
                <div className="mt-1">ห้ามเข้า–ออก: <b>06:00 – 21:00 น.</b> (เว้นวันหยุดราชการ)</div>
              </div>
              <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-3">
                <div className="font-bold text-blue-900">บนทางด่วน (การทางพิเศษแห่งประเทศไทย)</div>
                <div className="mt-1">ห้ามวิ่ง: <b>06:00 – 09:00 น.</b> และ <b>15:00 – 21:00 น.</b> (เว้นวันหยุดราชการ)</div>
              </div>
              <div className="rounded-lg bg-slate-100 p-2.5 text-[11px] text-slate-600">
                * รถบรรทุกสารเคมี/วัตถุอันตราย: พื้นราบห้าม 06:00–22:00 น. (เว้นวันอาทิตย์) | ทางด่วนห้าม 06:00–10:00 และ 15:00–22:00 น. ทุกวัน
              </div>
            </div>
          </div>

          {/* DLT 4-Hour Rule & GPS */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="mb-3 font-bold text-indigo-900">⏱️ 3. กฎหมายชั่วโมงการขับขี่ & GPS กรมการขนส่งทางบก (DLT)</h3>
            <ul className="space-y-2 text-xs text-slate-700">
              <li className="rounded-lg bg-indigo-50/50 p-2.5"><b>กฎขับไม่เกิน 4 ชั่วโมง:</b> ขับต่อเนื่องได้สูงสุด <b>4 ชม.</b> แล้วต้องจอดพักอย่างน้อย <b>30 นาที</b> ก่อนขับต่อ</li>
              <li className="rounded-lg bg-indigo-50/50 p-2.5"><b>จำกัดชั่วโมงต่อวัน:</b> ในรอบ 24 ชม. ขับรถรวมได้ <b>ไม่เกิน 10 ชั่วโมง</b> (ป้องกันหลับใน)</li>
              <li className="rounded-lg bg-indigo-50/50 p-2.5"><b>การรูดใบขับขี่ (GPS):</b> คนขับต้องรูดใบขับขี่ <b>ท.3 / ท.4</b> ที่เครื่อง GPS ทุกครั้งก่อนออกรถ หากไม่รูดระบบกรมขนส่งจะแจ้งเตือนปรับเจ้าของรถ</li>
              <li className="rounded-lg bg-indigo-50/50 p-2.5"><b>ความเร็วสูงสุดตามกฎหมาย:</b> รถหัวลาก/รถพ่วง ควบคุมความเร็วไม่เกิน <b>60–80 กม./ชม.</b> ตามประเภทถนน</li>
            </ul>
          </div>

          {/* Revenue Department Tax Rules */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="mb-3 font-bold text-emerald-900">🧾 4. กฎภาษีกรมสรรพากรสำหรับบริษัทรถขนส่งในประเทศ</h3>
            <ul className="space-y-2 text-xs text-slate-700">
              <li className="rounded-lg bg-emerald-50/60 p-2.5"><b>ได้รับยกเว้น VAT 7% (ม.81(1)(ณ)):</b> ค่าขนส่งสินค้าในประเทศไม่บวก VAT 7% ออกเป็นใบวางบิล/ใบเสร็จรับเงินธรรมดา (ยกเว้นบริการเสริม เช่น คลังสินค้า/ชิปปิ้ง ต้องแยกคิด VAT 7%)</li>
              <li className="rounded-lg bg-emerald-50/60 p-2.5"><b>ภาษีหัก ณ ที่จ่าย 1%:</b> ลูกค้านิติบุคคลจ่ายยอดตั้งแต่ 1,000 บาทขึ้นไป จะหัก <b>1%</b> และออกใบ <b>50 ทวิ</b> คืนให้เราเก็บไว้เป็นเครดิตภาษีปลายปี</li>
              <li className="rounded-lg bg-emerald-50/60 p-2.5"><b>ห้ามลบเลขที่เอกสาร:</b> ใบวางบิล (BN) และใบเสร็จรับเงิน (RC) ต้องรันเลขต่อเนื่อง หากออกผิดให้กด <b>ยกเลิก (Void)</b> และเก็บเอกสารย้อนหลังอย่างน้อย 5 ปี</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
