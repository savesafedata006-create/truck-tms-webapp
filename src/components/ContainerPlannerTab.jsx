import React, { useState, useMemo } from 'react';
import {
  Box, Plus, Trash2, Printer, AlertTriangle, CheckCircle2, Layers, Scale
} from 'lucide-react';
import { fmtMoney, fmtNum, printOfficialA4 } from '../api.js';

// ISO Standard Internal Container Dimensions (in cm) & Weights (in kg)
const CONTAINERS = {
  '20GP': {
    id: '20GP',
    name: "20' GP (ตู้สั้นมาตรฐาน 6 ม.)",
    L: 589, W: 235, H: 239,
    doorH: 228,
    cbm: 33.2,
    tareKg: 2250,
    maxPayloadKg: 28200,
    note: 'เหมาะกับสินค้าหนัก (เหล็ก, ข้าวสาร, เม็ดพลาสติก) ระวังน้ำหนักเกินด่านชั่งก่อนเต็มปริมาตร',
    legalRules: [
      '⚖️ พิกัดด่านชั่งไทย: หัว+หาง+ตู้เปล่าหนัก ~14–15 ตัน น้ำหนักรวมทั้งหมดห้ามเกิน 47 ตัน (18 ล้อ) หรือ 50.5 ตัน (22 ล้อ)',
      '⚖️ ระวังน้ำหนักลงเพลา (Axle Load): หากวางตู้ 20\' หนักบนหางก้าง 40\' ต้องวางล็อกตำแหน่งกลาง/สมดุลเพลา ห้ามกองของหนักไว้ด้านใดด้านหนึ่งเกิน 60%',
      '🔒 กฎหมาย SOLAS (VGM): ต้องชั่งน้ำหนักรวม (ตู้+สินค้า) และส่ง VGM ก่อนกำหนด Cut-off มิฉะนั้นสายเรือปฏิเสธโหลดขึ้นเรือ',
      '✅ ข้อควรระวังหน้างาน: ตรวจสลักล็อกตู้ (Twist Lock) ทั้ง 4 มุมให้ลงล็อกสนิททุกครั้งก่อนออกรถ'
    ]
  },
  '40GP': {
    id: '40GP',
    name: "40' GP (ตู้ยาวมาตรฐาน 12 ม.)",
    L: 1203, W: 235, H: 239,
    doorH: 228,
    cbm: 67.7,
    tareKg: 3750,
    maxPayloadKg: 26700,
    note: 'เหมาะกับสินค้าทั่วไปปริมาตรปานกลาง ความสูงประตู 228 ซม.',
    legalRules: [
      '⚖️ พิกัดน้ำหนัก: ห้ามบรรทุกเกินป้าย CSC Plate หน้าประตูตู้ (สูงสุด ~26.7 ตัน) และน้ำหนักรวมรถห้ามเกิน 47 / 50.5 ตัน',
      '📏 ข้อระวังประตูตู้: ความสูงปากประตูคือ 228 ซม. (ต่ำกว่าเพดานในตู้ 239 ซม.) ต้องเผื่อระยะงาฟอร์คลิฟต์ยกเข้า',
      '🪢 ความปลอดภัยเปิดตู้: ต้องรัดสายรัด (Lashing) หรือกั้นไม้/ถุงลมกันกระแทกหน้าประตูตู้ เพื่อป้องกันสินค้าล้มทับคนงานตอนเปิดประตูปลายทาง',
      '🔒 การกระจายน้ำหนัก: ควรกระจายน้ำหนักหน้า–หลังให้ใกล้เคียง 50%/50% เพื่อลดความเสี่ยงเพลาเกินและรถส่าย'
    ]
  },
  '40HQ': {
    id: '40HQ',
    name: "40' HQ (ตู้ยาวสูงพิเศษ 12 ม.)",
    L: 1203, W: 235, H: 269,
    doorH: 258,
    cbm: 76.3,
    tareKg: 3900,
    maxPayloadKg: 26500,
    note: 'ยอดนิยมที่สุด! สูงกว่าปกติ 30 ซม. วางพาเลทซ้อน 2 ชั้นได้ง่าย (สูงประตู 258 ซม.)',
    legalRules: [
      '📏 กฎหมายความสูงรถบรรทุกไทย: ตู้ 40\' HQ บนหางก้างสูงรวม ~4.20–4.30 ม. (กฎหมายทั่วไปไม่เกิน 4.00–4.20 ม.) ต้องระวังสะพานลอยต่ำ, สายไฟ/สายสื่อสาร และหลังคาโรงงาน!',
      '⚠️ จุดศูนย์ถ่วงสูง (Center of Gravity): ห้ามวางของหนักไว้ชั้นบนเด็ดขาด! ต้องวาง "ของหนักไว้ล่าง – ของเบาไว้บน" และลดความเร็วเวลาเข้าโค้ง',
      '⚖️ พิกัดน้ำหนัก: ห้ามเกินป้าย CSC Plate (~26.5 ตัน) และต้องยื่น VGM ที่ผ่านการชั่งจริงก่อน Cut-off',
      '🚧 ข้อระวังเข้าพื้นที่ชุมชน/ซอยแคบ: ตรวจสอบความสูงคานกั้นทางเข้าโรงงานและโกดังก่อนปล่อยรถทุกครั้ง'
    ]
  },
  '40RF': {
    id: '40RF',
    name: "40' RF (ตู้ห้องเย็น High Cube)",
    L: 1158, W: 229, H: 240,
    doorH: 240,
    cbm: 63.8,
    tareKg: 4800,
    maxPayloadKg: 25600,
    note: '⚠️ ตู้เย็นห้ามวางของสูงเกินเส้นลมแดง (Red Load Line ~240 ซม.) เพื่อให้ลมเย็นไหลเวียนทั่วตู้',
    legalRules: [
      '❄️ กฎเหล็กเส้นลมแดง (Red Load Line): ห้ามวางสินค้าสูงเกินเส้นสีแดง (240 ซม.) และห้ามปิดร่องลมพื้น T-Floor เพื่อให้ลมเย็นไหลเวียนทั่วถึง (หากบังลมของเสีย สายเรือไม่รับเคลม!)',
      '🌡️ การตั้งอุณหภูมิ (Set Point & Vent): ตรวจเช็กตัวเลขอุณหภูมิ (°C) และช่องระบายอากาศให้ตรงใบ Booking และถ่ายรูปหน้าจอตู้ก่อนออกรถทุกครั้ง',
      '⚡ เครื่องปั่นไฟ (Genset): หากวิ่งระยะไกลหรือต้องรอคิวนาน ต้องใช้หางติด Genset และตรวจเช็กน้ำมันดีเซลของเครื่องปั่นไฟให้เต็มอยู่เสมอ',
      '⚖️ น้ำหนักตู้เปล่าสูง: ตู้เย็นเปล่าหนัก ~4.8 ตัน (หนักกว่าตู้แห้งเกือบ 1 ตัน) จึงต้องคุมน้ำหนักสินค้าไม่ให้เกิน 25.6 ตัน เพื่อไม่ให้เกินด่านชั่ง'
    ]
  }
};

const PALLET_PRESETS = [
  { name: 'พาเลทไทย/ISO (100×120)', L: 120, W: 100, H: 120, weight: 800, qty: 10, stackable: true, color: '#2563eb' },
  { name: 'พาเลทอุตสาหกรรม (110×110)', L: 110, W: 110, H: 120, weight: 750, qty: 10, stackable: true, color: '#059669' },
  { name: 'พาเลท Euro (120×80)', L: 120, W: 80, H: 115, weight: 650, qty: 12, stackable: true, color: '#d97706' },
  { name: 'กล่องส่งออก (60×40×40)', L: 60, W: 40, H: 40, weight: 25, qty: 120, stackable: true, color: '#7c3aed' }
];

const COLORS = ['#2563eb', '#059669', '#d97706', '#7c3aed', '#e11d48', '#0891b2'];

// Deterministic 3D-aware Column/Floor Packing Algorithm
// Packs items into vertical stacks (columns) along the container floor (X = length, Y = width)
function packContainer(container, items) {
  const stacks = []; // { x, y, l, w, h, totalH, layers, weight, itemName, color, itemId }
  const unpacked = [];

  // Sort heavier/larger footprint items first for stability & better front-to-back distribution
  const sortedItems = [...items].sort((a, b) => (b.L * b.W) - (a.L * a.W));

  // Simple 2D shelf/row packer on the container floor (X along length 0..L, Y along width 0..W)
  let curX = 0;
  let curY = 0;
  let rowMaxL = 0;

  for (const item of sortedItems) {
    const qty = Math.max(0, parseInt(item.qty || 0, 10));
    if (qty === 0) continue;

    const itemL = Number(item.L || 0);
    const itemW = Number(item.W || 0);
    const itemH = Number(item.H || 0);
    const itemWt = Number(item.weight || 0);

    if (itemL <= 0 || itemW <= 0 || itemH <= 0) continue;

    // Check height against container usable height
    if (itemH > container.H) {
      unpacked.push({ name: item.name, count: qty, reason: `สูงเกินตู้ (${itemH} > ${container.H} ซม.)` });
      continue;
    }

    // Choose best orientation along container width (try normal vs rotated 90 deg if rotatable)
    let useL = itemL;
    let useW = itemW;
    if (item.rotatable) {
      const fitNormalAcross = Math.floor(container.W / itemW);
      const fitRotAcross = Math.floor(container.W / itemL);
      const effNormal = fitNormalAcross * itemW;
      const effRot = fitRotAcross * itemL;
      if (fitRotAcross > 0 && effRot > effNormal) {
        useL = itemW;
        useW = itemL;
      }
    }

    if (useW > container.W || useL > container.L) {
      // Try rotated fallback
      if (item.rotatable && itemL <= container.W && itemW <= container.L) {
        useL = itemW;
        useW = itemL;
      } else {
        unpacked.push({ name: item.name, count: qty, reason: 'ขนาดกว้าง/ยาวเกินตู้' });
        continue;
      }
    }

    const maxLayers = item.stackable ? Math.max(1, Math.floor(container.H / itemH)) : 1;
    let remaining = qty;

    while (remaining > 0) {
      // Check if fits in current row (along Y width)
      if (curY + useW > container.W) {
        curX += rowMaxL;
        curY = 0;
        rowMaxL = 0;
      }
      // Check if fits along X length
      if (curX + useL > container.L) {
        unpacked.push({ name: item.name, count: remaining, reason: 'พื้นที่ตู้เต็มแล้ว' });
        break;
      }

      const layersHere = Math.min(maxLayers, remaining);
      stacks.push({
        x: curX,
        y: curY,
        l: useL,
        w: useW,
        h: itemH,
        totalH: layersHere * itemH,
        layers: layersHere,
        weight: layersHere * itemWt,
        itemName: item.name,
        color: item.color,
        itemId: item.id
      });

      curY += useW;
      if (useL > rowMaxL) rowMaxL = useL;
      remaining -= layersHere;
    }
  }

  const totalLoadedPieces = stacks.reduce((s, st) => s + st.layers, 0);
  const totalRequestedPieces = items.reduce((s, it) => s + Math.max(0, parseInt(it.qty || 0, 10)), 0);
  const totalCargoWeight = stacks.reduce((s, st) => s + st.weight, 0);
  const totalCargoCbm = stacks.reduce((s, st) => s + (st.l * st.w * st.totalH) / 1000000, 0);
  const cbmPct = Math.min(100, (totalCargoCbm / container.cbm) * 100);
  const vgmKg = container.tareKg + totalCargoWeight;
  const maxUsedLength = stacks.reduce((m, st) => Math.max(m, st.x + st.l), 0);

  // Front vs Rear weight balance (split at container.L / 2)
  const midX = container.L / 2;
  let frontWeight = 0;
  let rearWeight = 0;
  for (const st of stacks) {
    const centerX = st.x + st.l / 2;
    if (centerX <= midX) frontWeight += st.weight;
    else rearWeight += st.weight;
  }
  const frontPct = totalCargoWeight > 0 ? Math.round((frontWeight / totalCargoWeight) * 100) : 50;
  const rearPct = totalCargoWeight > 0 ? 100 - frontPct : 50;

  return {
    stacks,
    unpacked,
    totalLoadedPieces,
    totalRequestedPieces,
    totalCargoWeight,
    totalCargoCbm,
    cbmPct,
    vgmKg,
    maxUsedLength,
    frontPct,
    rearPct
  };
}

export default function ContainerPlannerTab() {
  const [containerKey, setContainerKey] = useState('40HQ');
  const [items, setItems] = useState([
    { id: 1, name: 'พาเลทสินค้า A (100×120)', L: 120, W: 100, H: 120, weight: 800, qty: 20, stackable: true, rotatable: true, color: '#2563eb' },
    { id: 2, name: 'กล่องอะไหล่ B (60×40×40)', L: 60, W: 40, H: 40, weight: 22, qty: 60, stackable: true, rotatable: true, color: '#059669' }
  ]);
  const [newItem, setNewItem] = useState({
    name: '', L: 120, W: 100, H: 120, weight: 500, qty: 10, stackable: true, rotatable: true
  });

  const container = CONTAINERS[containerKey];
  const result = useMemo(() => packContainer(container, items), [container, items]);

  const addItem = (e) => {
    e.preventDefault();
    if (!newItem.name.trim()) return;
    setItems((prev) => [
      ...prev,
      { ...newItem, id: Date.now(), color: COLORS[prev.length % COLORS.length] }
    ]);
    setNewItem({ name: '', L: 120, W: 100, H: 120, weight: 500, qty: 10, stackable: true, rotatable: true });
  };

  const addPreset = (preset) => {
    setItems((prev) => [
      ...prev,
      { ...preset, id: Date.now(), rotatable: true, color: COLORS[prev.length % COLORS.length] }
    ]);
  };

  const updateItem = (id, patch) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const removeItem = (id) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const isOverweight = result.totalCargoWeight > container.maxPayloadKg;
  const isUnbalanced = result.totalCargoWeight > 0 && (result.frontPct > 65 || result.rearPct > 65);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-800">ออกแบบการจัดวางของในตู้คอนเทนเนอร์ (Container Load Planner)</h2>
          <p className="text-sm text-slate-500">
            คำนวณจำนวนบรรจุ ปริมาตร CBM น้ำหนัก VGM สมดุลหน้า–หลัง และวาดแผนผังจัดวางจริงในตู้ 20' / 40' / HQ / ตู้เย็น
          </p>
        </div>
        <button
          onClick={() => printOfficialA4(`LoadingPlan_${container.id}`)}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
        >
          <Printer className="h-4 w-4" /> พิมพ์แผนผังโหลดตู้ (A4 / PDF)
        </button>
      </div>

      {/* Container Selector */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Object.values(CONTAINERS).map((c) => {
          const active = containerKey === c.id;
          return (
            <button
              key={c.id}
              onClick={() => setContainerKey(c.id)}
              className={`rounded-xl border p-3.5 text-left transition ${
                active
                  ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-500/30'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-900">{c.name}</span>
                <span className="rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold text-white">{c.cbm} CBM</span>
              </div>
              <div className="mt-1 text-xs text-slate-600">
                ภายใน: {c.L} × {c.W} × {c.H} ซม.
              </div>
              <div className="text-[11px] text-slate-500">
                รับน้ำหนักสูงสุด: <b>{fmtMoney(c.maxPayloadKg)} กก.</b> (ตู้เปล่า {fmtMoney(c.tareKg)})
              </div>
            </button>
          );
        })}
      </div>

      {/* Cargo Items Manager */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 font-bold text-slate-800">
            <Layers className="h-5 w-5 text-blue-600" />
            1. กำหนดขนาดและจำนวนสินค้าที่จะจัดวาง (หน่วย: เซนติเมตร / กิโลกรัม)
          </h3>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-slate-400">เพิ่มขนาดด่วน:</span>
            {PALLET_PRESETS.map((p) => (
              <button
                key={p.name}
                type="button"
                onClick={() => addPreset(p)}
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700"
              >
                + {p.name}
              </button>
            ))}
          </div>
        </div>

        {/* Add Custom Item Form */}
        <form onSubmit={addItem} className="mb-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs sm:grid-cols-8">
          <input required placeholder="ชื่อสินค้า / กล่อง *" value={newItem.name} onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
            className="col-span-2 rounded-lg border border-slate-300 bg-white px-2.5 py-2" />
          <input type="number" required placeholder="ยาว (ซม.)" value={newItem.L} onChange={(e) => setNewItem({ ...newItem, L: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-2 py-2" title="ยาว (ซม.)" />
          <input type="number" required placeholder="กว้าง (ซม.)" value={newItem.W} onChange={(e) => setNewItem({ ...newItem, W: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-2 py-2" title="กว้าง (ซม.)" />
          <input type="number" required placeholder="สูง (ซม.)" value={newItem.H} onChange={(e) => setNewItem({ ...newItem, H: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-2 py-2" title="สูง (ซม.)" />
          <input type="number" required placeholder="หนัก (กก.)" value={newItem.weight} onChange={(e) => setNewItem({ ...newItem, weight: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-2 py-2" title="น้ำหนักต่อชิ้น (กก.)" />
          <input type="number" required placeholder="จำนวน (ชิ้น)" value={newItem.qty} onChange={(e) => setNewItem({ ...newItem, qty: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-2 py-2 font-bold" title="จำนวนชิ้น" />
          <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-lg bg-blue-600 px-3 py-2 font-bold text-white hover:bg-blue-700">
            <Plus className="h-4 w-4" /> เพิ่มสินค้า
          </button>
        </form>

        {/* Active Items List */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2">สี / ชื่อสินค้า</th>
                <th className="px-2 py-2 text-center">ยาว×กว้าง×สูง (ซม.)</th>
                <th className="px-2 py-2 text-center">น้ำหนัก/ชิ้น (กก.)</th>
                <th className="px-2 py-2 text-center">จำนวน (ชิ้น)</th>
                <th className="px-2 py-2 text-center">วางซ้อนได้</th>
                <th className="px-2 py-2 text-center">หมุน 90° ได้</th>
                <th className="px-2 py-2 text-center">ลบ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((it) => (
                <tr key={it.id}>
                  <td className="px-3 py-2 font-semibold text-slate-800">
                    <span className="mr-2 inline-block h-3 w-3 rounded-sm align-middle" style={{ backgroundColor: it.color }} />
                    {it.name}
                  </td>
                  <td className="px-2 py-2 text-center">
                    <div className="inline-flex items-center gap-1">
                      <input type="number" value={it.L} onChange={(e) => updateItem(it.id, { L: Number(e.target.value) })} className="w-14 rounded border border-slate-200 px-1 py-0.5 text-center" />×
                      <input type="number" value={it.W} onChange={(e) => updateItem(it.id, { W: Number(e.target.value) })} className="w-14 rounded border border-slate-200 px-1 py-0.5 text-center" />×
                      <input type="number" value={it.H} onChange={(e) => updateItem(it.id, { H: Number(e.target.value) })} className="w-14 rounded border border-slate-200 px-1 py-0.5 text-center" />
                    </div>
                  </td>
                  <td className="px-2 py-2 text-center">
                    <input type="number" value={it.weight} onChange={(e) => updateItem(it.id, { weight: Number(e.target.value) })} className="w-16 rounded border border-slate-200 px-1.5 py-0.5 text-center" />
                  </td>
                  <td className="px-2 py-2 text-center">
                    <input type="number" value={it.qty} onChange={(e) => updateItem(it.id, { qty: Number(e.target.value) })} className="w-16 rounded border border-blue-300 bg-blue-50/40 px-1.5 py-0.5 text-center font-bold" />
                  </td>
                  <td className="px-2 py-2 text-center">
                    <input type="checkbox" checked={it.stackable} onChange={(e) => updateItem(it.id, { stackable: e.target.checked })} className="h-4 w-4 rounded text-blue-600" />
                  </td>
                  <td className="px-2 py-2 text-center">
                    <input type="checkbox" checked={it.rotatable} onChange={(e) => updateItem(it.id, { rotatable: e.target.checked })} className="h-4 w-4 rounded text-blue-600" />
                  </td>
                  <td className="px-2 py-2 text-center">
                    <button onClick={() => removeItem(it.id)} className="text-slate-400 hover:text-rose-600"><Trash2 className="h-4 w-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ==================== PRINTABLE LOADING PLAN & VISUALIZER ==================== */}
      <div id="printable-payslip" className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              แผนผังการจัดวางสินค้าเข้าตู้คอนเทนเนอร์: {container.name}
            </h3>
            <p className="text-xs text-slate-500">
              ขนาดภายใน {container.L} × {container.W} × {container.H} ซม. ({container.cbm} CBM) • {container.note}
            </p>
          </div>
          <div className="text-right text-xs text-slate-500">วันที่ออกแบบ: {new Date().toLocaleDateString('th-TH')}</div>
        </div>

        {/* Metrics Summary */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="rounded-xl bg-slate-50 p-3">
            <div className="text-[11px] text-slate-500">จัดลงตู้ได้ / ที่ต้องการ</div>
            <div className={`text-lg font-extrabold ${result.unpacked.length === 0 ? 'text-emerald-700' : 'text-amber-600'}`}>
              {result.totalLoadedPieces} / {result.totalRequestedPieces} ชิ้น
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <div className="text-[11px] text-slate-500">ใช้พื้นที่ปริมาตร (CBM)</div>
            <div className="text-lg font-extrabold text-blue-700">
              {fmtNum(result.totalCargoCbm, 1)} <span className="text-xs font-normal">({fmtNum(result.cbmPct, 0)}%)</span>
            </div>
          </div>
          <div className={`rounded-xl p-3 ${isOverweight ? 'bg-rose-50 ring-1 ring-rose-300' : 'bg-slate-50'}`}>
            <div className="text-[11px] text-slate-500">น้ำหนักสินค้ารวม</div>
            <div className={`text-lg font-extrabold ${isOverweight ? 'text-rose-700' : 'text-slate-900'}`}>
              {fmtMoney(result.totalCargoWeight)} กก.
            </div>
            <div className="text-[10px] text-slate-400">สูงสุด {fmtMoney(container.maxPayloadKg)} กก.</div>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <div className="text-[11px] text-slate-500">น้ำหนัก VGM (ตู้+สินค้า)</div>
            <div className="text-lg font-extrabold text-indigo-700">{fmtMoney(result.vgmKg)} กก.</div>
            <div className="text-[10px] text-slate-400">รวมตู้เปล่า {fmtMoney(container.tareKg)} กก.</div>
          </div>
          <div className={`rounded-xl p-3 ${isUnbalanced ? 'bg-amber-50 ring-1 ring-amber-300' : 'bg-slate-50'}`}>
            <div className="text-[11px] text-slate-500">สมดุลน้ำหนัก (หน้า / ท้าย)</div>
            <div className="text-lg font-extrabold text-slate-900">{result.frontPct}% / {result.rearPct}%</div>
            <div className="text-[10px] text-slate-400">{isUnbalanced ? '⚠️ ควรกระจายน้ำหนักเพิ่ม' : '✅ สมดุลดี'}</div>
          </div>
        </div>

        {/* Warnings */}
        {(isOverweight || result.unpacked.length > 0) && (
          <div className="space-y-1.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
            {isOverweight && (
              <div className="flex items-center gap-1.5 font-bold">
                <AlertTriangle className="h-4 w-4" /> น้ำหนักสินค้าเกินพิกัดตู้ ({fmtMoney(result.totalCargoWeight)} &gt; {fmtMoney(container.maxPayloadKg)} กก.)! ควรลดจำนวนหรือแยกเป็น 2 ตู้
              </div>
            )}
            {result.unpacked.map((u, i) => (
              <div key={i} className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="h-4 w-4" /> สินค้า "{u.name}" จัดลงไม่พออีก {u.count} ชิ้น ({u.reason})
              </div>
            ))}
          </div>
        )}

        {/* VISUAL 1: TOP-DOWN FLOOR PLAN (SVG) */}
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-slate-700">
            <span>📐 มุมมองด้านบน (Top View — ผังพื้นตู้: หัวตู้ซ้าย → ประตูตู้ขวา)</span>
            <span className="font-normal text-slate-500">ใช้ความยาวตู้ไป {result.maxUsedLength} / {container.L} ซม.</span>
          </div>
          <div className="overflow-x-auto rounded-xl border-2 border-slate-800 bg-slate-100 p-3">
            <svg viewBox={`0 0 ${container.L} ${container.W}`} className="h-auto w-full max-h-56">
              {/* Container Floor Background */}
              <rect x="0" y="0" width={container.L} height={container.W} fill="#f8fafc" stroke="#334155" strokeWidth="4" />
              {/* Center Balance Line */}
              <line x1={container.L / 2} y1="0" x2={container.L / 2} y2={container.W} stroke="#94a3b8" strokeDasharray="12 8" strokeWidth="3" />
              {/* Packed Stacks */}
              {result.stacks.map((st, idx) => (
                <g key={idx}>
                  <rect
                    x={st.x + 2}
                    y={st.y + 2}
                    width={Math.max(1, st.l - 4)}
                    height={Math.max(1, st.w - 4)}
                    fill={st.color}
                    fillOpacity="0.82"
                    stroke="#ffffff"
                    strokeWidth="3"
                    rx="4"
                  />
                  {st.l >= 45 && st.w >= 35 && (
                    <text
                      x={st.x + st.l / 2}
                      y={st.y + st.w / 2 + 8}
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize={Math.min(24, st.w * 0.35)}
                      fontWeight="bold"
                    >
                      x{st.layers}
                    </text>
                  )}
                </g>
              ))}
            </svg>
            <div className="mt-1 flex justify-between text-[11px] font-semibold text-slate-500">
              <span>⬅️ ด้านในสุด (หัวตู้ / ด้านติดหัวลาก)</span>
              <span>กึ่งกลางตู้ (50%)</span>
              <span>ประตูตู้คอนเทนเนอร์ (ท้ายตู้) ➡️</span>
            </div>
          </div>
        </div>

        {/* VISUAL 2: SIDE ELEVATION VIEW (SVG) */}
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-slate-700">
            <span>📏 มุมมองด้านข้าง (Side View — ความสูงการวางซ้อน สูงสุด {container.H} ซม.)</span>
            <span className="font-normal text-slate-500">ความสูงประตูตู้: {container.doorH} ซม.</span>
          </div>
          <div className="overflow-x-auto rounded-xl border-2 border-slate-800 bg-slate-100 p-3">
            <svg viewBox={`0 0 ${container.L} ${container.H}`} className="h-auto w-full max-h-52">
              <rect x="0" y="0" width={container.L} height={container.H} fill="#f8fafc" stroke="#334155" strokeWidth="4" />
              {/* Door height reference line */}
              <line x1="0" y1={container.H - container.doorH} x2={container.L} y2={container.H - container.doorH} stroke="#ef4444" strokeDasharray="10 6" strokeWidth="2.5" />
              {/* Draw stacks from side perspective (front row stacks) */}
              {result.stacks.filter((st) => st.y < 120).map((st, idx) => (
                <g key={idx}>
                  {Array.from({ length: st.layers }).map((_, layerIdx) => (
                    <rect
                      key={layerIdx}
                      x={st.x + 2}
                      y={container.H - (layerIdx + 1) * st.h + 2}
                      width={Math.max(1, st.l - 4)}
                      height={Math.max(1, st.h - 3)}
                      fill={st.color}
                      fillOpacity="0.82"
                      stroke="#ffffff"
                      strokeWidth="2.5"
                      rx="3"
                    />
                  ))}
                </g>
              ))}
            </svg>
            <div className="mt-1 flex justify-between text-[11px] text-slate-500">
              <span>พื้นตู้ (0 ซม.)</span>
              <span className="text-rose-600">--- เส้นประสีแดง = ความสูงประตูตู้ ({container.doorH} ซม.)</span>
            </div>
          </div>
        </div>

        {/* Legal Rules & Container-Specific Safety Warnings */}
        <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-4 text-xs text-amber-950">
          <h4 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-amber-900">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            ข้อกำหนดกฎหมาย คำเตือน และข้อควรระวังเฉพาะตู้ {container.name}
          </h4>
          <ul className="space-y-1.5 leading-relaxed">
            {(container.legalRules || []).map((rule, idx) => (
              <li key={idx} className="rounded-lg bg-white/80 px-3 py-2 text-slate-800 shadow-2xs">
                {rule}
              </li>
            ))}
          </ul>
          <div className="mt-2.5 border-t border-amber-200 pt-2 text-[11px] text-amber-900">
            <b>📌 กฎสากลการโหลดตู้ทุกขนาด:</b> วางของหนักไว้ด้านล่างเสมอ • ห้ามปล่อยช่องว่างใหญ่โดยไม่รัด/กั้น (กันสินค้าไหลกระแทกผนัง) • ถ่ายรูปหลังโหลดเสร็จก่อนปิดประตูและหลังคล้องซีลส่งเข้าออฟฟิศทุกครั้ง
          </div>
        </div>
      </div>
    </div>
  );
}
