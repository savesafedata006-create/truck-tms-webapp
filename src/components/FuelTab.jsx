import React, { useState, useEffect, useCallback } from 'react';
import {
  Fuel, Calculator, Plus, Trash2, RefreshCw, TrendingUp, TrendingDown, Minus, History, Award, CheckCircle2, Calendar
} from 'lucide-react';
import { api, fmtMoney, fmtNum } from '../api.js';

const BRAND_OPTIONS = [
  'PTT (ปตท.)',
  'Bangchak (บางจาก)',
  'PT (พีที)',
  'Shell (เชลล์)',
  'Caltex (คาลเท็กซ์)',
  'Susco (ซัสโก้)',
  'ปั๊มคู่ค้า / ฟลีทการ์ด'
];

const BRAND_THEME = {
  'PTT (ปตท.)': 'from-sky-600 to-blue-700',
  'Bangchak (บางจาก)': 'from-emerald-600 to-green-700',
  'PT (พีที)': 'from-emerald-500 to-teal-700',
  'Shell (เชลล์)': 'from-amber-500 to-red-600',
  'Caltex (คาลเท็กซ์)': 'from-rose-600 to-red-700',
  'Susco (ซัสโก้)': 'from-indigo-600 to-blue-800',
  'ปั๊มคู่ค้า / ฟลีทการ์ด': 'from-slate-700 to-slate-900'
};

export default function FuelTab({ fuelRates, onRefresh }) {
  const [newTier, setNewTier] = useState({ min_price: '', max_price: '', surcharge_percent: '', surcharge_flat: 0, note: '' });

  // Daily Multi-Brand Fuel Prices & History State
  const [latestByBrand, setLatestByBrand] = useState([]);
  const [history, setHistory] = useState([]);
  const [availableDates, setAvailableDates] = useState([]);
  const [filterBrand, setFilterBrand] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState(null); // { type: 'ok'|'err', text }
  const [showAddPrice, setShowAddPrice] = useState(false);
  const [priceForm, setPriceForm] = useState({
    price_date: new Date().toISOString().slice(0, 10),
    brand: 'PTT (ปตท.)',
    diesel_b7: '32.94',
    diesel_premium: '44.94',
    note: ''
  });

  // Quick Trip Calculator State
  const [calc, setCalc] = useState({
    emptyKm: 110,
    loadedKm: 115,
    emptyRate: 3.5,
    loadedRate: 2.4,
    idleLiters: 5,
    dieselPrice: 32.94,
    baseFreight: 7800,
    tripFee: 1100,
    tollFee: 480
  });

  const loadFuelPrices = useCallback(async () => {
    try {
      const q = new URLSearchParams();
      if (filterBrand) q.set('brand', filterBrand);
      if (filterDate) q.set('date', filterDate);
      const res = await api(`/api/fuel-prices?${q.toString()}`);
      setLatestByBrand(res.latestByBrand || []);
      setHistory(res.history || []);
      setAvailableDates(res.availableDates || []);
    } catch (err) {
      console.error('Failed to load fuel prices:', err);
    }
  }, [filterBrand, filterDate]);

  useEffect(() => {
    loadFuelPrices();
  }, [loadFuelPrices]);

  const handleSyncLive = async () => {
    setSyncing(true);
    setSyncMsg(null);
    try {
      const res = await api('/api/fuel-prices/sync-live', {
        method: 'POST',
        body: JSON.stringify({ updated_by: localStorage.getItem('tms_user_name') || 'ผู้ใช้งาน' })
      });
      setSyncMsg({ type: 'ok', text: `อัปเดตราคาน้ำมันสดสำเร็จ ${res.synced} เจ้า (วันที่ ${res.api_date || res.date}) และบันทึกลงประวัติเรียบร้อย` });
      await loadFuelPrices();
    } catch (err) {
      setSyncMsg({ type: 'err', text: err.message });
    } finally {
      setSyncing(false);
    }
  };

  const handleSaveManualPrice = async (e) => {
    e.preventDefault();
    try {
      await api('/api/fuel-prices', {
        method: 'POST',
        body: JSON.stringify({
          ...priceForm,
          updated_by: localStorage.getItem('tms_user_name') || 'ผู้ใช้งาน'
        })
      });
      setSyncMsg({ type: 'ok', text: `บันทึกราคา ${priceForm.brand} วันที่ ${priceForm.price_date} เรียบร้อยแล้ว` });
      setShowAddPrice(false);
      await loadFuelPrices();
    } catch (err) {
      alert('บันทึกราคาไม่สำเร็จ: ' + err.message);
    }
  };

  const handleDeletePrice = async (id) => {
    if (!confirm('ลบประวัติราคาน้ำมันรายการนี้?')) return;
    await api(`/api/fuel-prices/${id}`, { method: 'DELETE' });
    await loadFuelPrices();
  };

  const cheapestPrice = latestByBrand.length
    ? Math.min(...latestByBrand.map((b) => Number(b.diesel_b7 || 999)))
    : null;

  const stdLiters = (Number(calc.emptyKm) / Number(calc.emptyRate || 1)) + (Number(calc.loadedKm) / Number(calc.loadedRate || 1)) + Number(calc.idleLiters);
  const fuelCost = stdLiters * Number(calc.dieselPrice);
  const matchedTier = fuelRates.find((r) => Number(calc.dieselPrice) >= Number(r.min_price) && Number(calc.dieselPrice) <= Number(r.max_price));
  const surcharge = matchedTier ? (Number(calc.baseFreight) * Number(matchedTier.surcharge_percent) / 100) + Number(matchedTier.surcharge_flat) : 0;
  const totalRev = Number(calc.baseFreight) + surcharge;
  const estProfit = totalRev - fuelCost - Number(calc.tripFee) - Number(calc.tollFee);
  const estMargin = totalRev > 0 ? ((estProfit / totalRev) * 100).toFixed(1) : '0.0';

  const addTier = async (e) => {
    e.preventDefault();
    await api('/api/fuel-rates', { method: 'POST', body: JSON.stringify(newTier) });
    setNewTier({ min_price: '', max_price: '', surcharge_percent: '', surcharge_flat: 0, note: '' });
    onRefresh();
  };

  const delTier = async (id) => {
    await api(`/api/fuel-rates/${id}`, { method: 'DELETE' });
    onRefresh();
  };

  // Build simple daily average trend (last 10 distinct dates) for visual bar strip
  const trendMap = new Map();
  history.forEach((h) => {
    const cur = trendMap.get(h.price_date) || { sum: 0, count: 0 };
    cur.sum += Number(h.diesel_b7 || 0);
    cur.count += 1;
    trendMap.set(h.price_date, cur);
  });
  const trendPoints = Array.from(trendMap.entries())
    .map(([date, v]) => ({ date, avg: Number((v.sum / v.count).toFixed(2)) }))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-10);
  const minTrend = trendPoints.length ? Math.min(...trendPoints.map((p) => p.avg)) - 0.5 : 30;
  const maxTrend = trendPoints.length ? Math.max(...trendPoints.map((p) => p.avg)) + 0.5 : 35;

  return (
    <div className="space-y-6">
      {/* Header + Live Sync Controls */}
      <div className="rounded-3xl bg-gradient-to-r from-slate-900 via-amber-950/90 to-slate-900 p-5 sm:p-6 text-white shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 border border-amber-400/30 px-3 py-0.5 text-[11px] font-bold text-amber-300">
              <Fuel className="h-3 w-3" />
              กระดานราคาน้ำมันดีเซลรายเจ้า & ประวัติย้อนหลัง (Daily Oil Board)
            </div>
            <h2 className="mt-2 text-xl sm:text-2xl font-extrabold tracking-tight">เช็กราคาน้ำมันรายวัน • ดูย้อนหลัง • คำนวณกำไรต่อเที่ยว</h2>
            <p className="text-xs sm:text-sm text-slate-300">อัปเดตราคาดีเซล ปตท., บางจาก, พีที, เชลล์, คาลเท็กซ์, ซัสโก้ และปั๊มฟลีทการ์ด เก็บประวัติย้อนหลังทุกวัน</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleSyncLive}
              disabled={syncing}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-400 hover:bg-amber-300 px-4 py-2.5 text-xs sm:text-sm font-extrabold text-slate-950 shadow-md"
            >
              <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'กำลังดึงราคาสด...' : 'ดึงราคาวันนี้ (Live ไทย)'}
            </button>
            <button
              onClick={() => setShowAddPrice((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 px-4 py-2.5 text-xs sm:text-sm font-bold text-white"
            >
              <Plus className="h-4 w-4" />
              บันทึก/อัปเดตราคาเอง
            </button>
          </div>
        </div>

        {syncMsg && (
          <div className={`mt-4 flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold ${
            syncMsg.type === 'ok' ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30' : 'bg-rose-500/20 text-rose-200 border border-rose-400/30'
          }`}>
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{syncMsg.text}</span>
          </div>
        )}
      </div>

      {/* Manual Price Update Form */}
      {showAddPrice && (
        <form onSubmit={handleSaveManualPrice} className="bento-card p-5 space-y-3 border-amber-300 animate-fade-up">
          <div className="text-sm font-extrabold text-slate-800">บันทึก / แก้ไขราคาน้ำมันรายเจ้า (ใส่วันนี้หรือย้อนหลังได้)</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">วันที่</label>
              <input
                type="date"
                required
                value={priceForm.price_date}
                onChange={(e) => setPriceForm({ ...priceForm, price_date: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">ยี่ห้อปั๊ม / เจ้าของราคา</label>
              <select
                value={priceForm.brand}
                onChange={(e) => setPriceForm({ ...priceForm, brand: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
              >
                {BRAND_OPTIONS.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-amber-700 mb-1">ดีเซล B7 (บาท/ลิตร) *</label>
              <input
                type="number"
                step="0.01"
                required
                value={priceForm.diesel_b7}
                onChange={(e) => setPriceForm({ ...priceForm, diesel_b7: e.target.value })}
                className="w-full rounded-xl border border-amber-400 px-3 py-2 text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">ดีเซลพรีเมียม (บาท/ล.)</label>
              <input
                type="number"
                step="0.01"
                value={priceForm.diesel_premium}
                onChange={(e) => setPriceForm({ ...priceForm, diesel_premium: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">หมายเหตุ (เช่น ส่วนลดฟลีท)</label>
              <input
                type="text"
                value={priceForm.note}
                onChange={(e) => setPriceForm({ ...priceForm, note: e.target.value })}
                placeholder="เช่น ลด 0.40 บ./ลิตร"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowAddPrice(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-600">ยกเลิก</button>
            <button type="submit" className="rounded-xl bg-amber-500 hover:bg-amber-600 px-5 py-2 text-xs font-extrabold text-slate-950">บันทึกราคาลงระบบ</button>
          </div>
        </form>
      )}

      {/* Brand Comparison Bento Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
        {latestByBrand.map((b) => {
          const isCheapest = cheapestPrice !== null && Number(b.diesel_b7) === cheapestPrice;
          const grad = BRAND_THEME[b.brand] || 'from-slate-700 to-slate-900';
          return (
            <div key={b.brand} className={`bento-card overflow-hidden flex flex-col justify-between ${isCheapest ? 'ring-2 ring-emerald-500' : ''}`}>
              <div className={`bg-gradient-to-r ${grad} px-3.5 py-2.5 text-white`}>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-extrabold truncate">{b.brand}</span>
                  {isCheapest && (
                    <span className="shrink-0 inline-flex items-center gap-0.5 rounded-full bg-emerald-400 px-1.5 py-0.5 text-[9px] font-extrabold text-slate-950">
                      <Award className="h-2.5 w-2.5" /> ถูกสุด
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-white/80 mt-0.5">อัปเดต: {b.price_date}</div>
              </div>
              <div className="p-3.5 space-y-2">
                <div>
                  <div className="text-[10px] font-semibold text-slate-400">ดีเซล B7 (บาท/ลิตร)</div>
                  <div className="flex items-baseline justify-between gap-1">
                    <span className="text-xl font-extrabold text-slate-900 tabular-nums">{Number(b.diesel_b7).toFixed(2)}</span>
                    <span className={`inline-flex items-center gap-0.5 text-[10px] font-bold ${
                      b.diff > 0 ? 'text-rose-600' : b.diff < 0 ? 'text-emerald-600' : 'text-slate-400'
                    }`}>
                      {b.diff > 0 ? <TrendingUp className="h-3 w-3" /> : b.diff < 0 ? <TrendingDown className="h-3 w-3" /> : <Minus className="h-3 w-3" />}
                      {b.diff > 0 ? `+${b.diff.toFixed(2)}` : b.diff < 0 ? b.diff.toFixed(2) : 'คงที่'}
                    </span>
                  </div>
                  {b.diesel_premium > 0 && (
                    <div className="text-[10px] text-slate-500 tabular-nums">พรีเมียม: {Number(b.diesel_premium).toFixed(2)} บ.</div>
                  )}
                </div>
                <button
                  onClick={() => setCalc((c) => ({ ...c, dieselPrice: Number(b.diesel_b7) }))}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-200 hover:text-blue-700 py-1.5 text-[11px] font-bold text-slate-700"
                >
                  ใช้ราคานี้คำนวณ ↓
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Historical Fuel Price Lookup & Trend */}
      <div className="bento-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-800">
              <History className="h-4 w-4 text-blue-600" />
              ประวัติราคาน้ำมันย้อนหลัง (เปรียบเทียบรายวัน / รายเจ้า)
            </h3>
            <p className="text-[11px] text-slate-500">เลือกดูย้อนหลังตามวันที่หรือยี่ห้อปั๊ม เพื่อใช้อ้างอิงปรับเรท Fuel Surcharge กับลูกค้าได้</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterBrand}
              onChange={(e) => setFilterBrand(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
            >
              <option value="">ทุกยี่ห้อปั๊ม</option>
              {BRAND_OPTIONS.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-2.5 py-1">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              <input
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="border-none bg-transparent text-xs font-semibold p-0 focus:ring-0 focus:shadow-none"
              />
            </div>
            {(filterBrand || filterDate) && (
              <button
                onClick={() => { setFilterBrand(''); setFilterDate(''); }}
                className="rounded-xl bg-slate-100 hover:bg-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700"
              >
                ล้างตัวกรอง
              </button>
            )}
          </div>
        </div>

        {/* Mini Trend Visual Strip */}
        {trendPoints.length > 1 && (
          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5">
            <div className="text-[11px] font-bold text-slate-600 mb-2">แนวโน้มราคาเฉลี่ยดีเซล B7 ย้อนหลัง ({trendPoints.length} วันล่าสุด)</div>
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-2 items-end h-24">
              {trendPoints.map((pt) => {
                const pct = Math.max(18, Math.min(100, Math.round(((pt.avg - minTrend) / Math.max(0.1, maxTrend - minTrend)) * 100)));
                return (
                  <button
                    key={pt.date}
                    onClick={() => setFilterDate(pt.date)}
                    className="group flex flex-col items-center justify-end h-full gap-1"
                    title={`คลิกดูราคาทุกเจ้าวันที่ ${pt.date}: เฉลี่ย ${pt.avg} บ./ล.`}
                  >
                    <span className="text-[10px] font-bold text-slate-700 tabular-nums">{pt.avg.toFixed(2)}</span>
                    <div
                      className={`w-full max-w-[34px] rounded-t-lg transition-all ${
                        filterDate === pt.date ? 'bg-blue-600' : 'bg-amber-400 group-hover:bg-amber-500'
                      }`}
                      style={{ height: `${pct}%` }}
                    />
                    <span className="text-[9px] text-slate-400 truncate">{pt.date.slice(5)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* History Table */}
        <div className="overflow-x-auto max-h-72">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="px-3 py-2">วันที่</th>
                <th className="px-3 py-2">ยี่ห้อปั๊ม</th>
                <th className="px-3 py-2 text-right">ดีเซล B7 (บ./ล.)</th>
                <th className="px-3 py-2 text-right">พรีเมียม (บ./ล.)</th>
                <th className="px-3 py-2">แหล่งข้อมูล</th>
                <th className="px-3 py-2">หมายเหตุ</th>
                <th className="px-2 py-2"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {history.map((h) => (
                <tr key={h.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2 font-mono font-semibold text-slate-700">{h.price_date}</td>
                  <td className="px-3 py-2 font-bold text-slate-800">{h.brand}</td>
                  <td className="px-3 py-2 text-right font-extrabold text-amber-700 tabular-nums">{Number(h.diesel_b7).toFixed(2)}</td>
                  <td className="px-3 py-2 text-right text-slate-600 tabular-nums">{h.diesel_premium > 0 ? Number(h.diesel_premium).toFixed(2) : '-'}</td>
                  <td className="px-3 py-2">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      h.source === 'live_api' ? 'bg-emerald-100 text-emerald-700' : h.source === 'manual' ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-500'
                    }`}>
                      {h.source === 'live_api' ? 'Live API' : h.source === 'manual' ? 'บันทึกเอง' : 'ค่าเริ่มต้น'}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-xs text-slate-500 max-w-[200px] truncate">{h.note || '-'}</td>
                  <td className="px-2 py-2 text-right">
                    <button onClick={() => handleDeletePrice(h.id)} className="text-slate-400 hover:text-rose-600" title="ลบรายการ">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
              {history.length === 0 && (
                <tr><td colSpan={7} className="py-6 text-center text-slate-400">ไม่พบประวัติราคาน้ำมันตามเงื่อนไขที่เลือก</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Existing Calculator + Fuel Surcharge Table */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Quick Trip Fuel & Profit Calculator */}
        <div className="bento-card p-5">
          <h3 className="mb-4 flex items-center gap-2 font-bold text-slate-800">
            <Calculator className="h-5 w-5 text-blue-600" />
            เครื่องคิดเลขคำนวณน้ำมัน & ประเมินกำไรต่อเที่ยว
          </h3>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <label className="mb-1 block text-xs text-slate-600">ระยะทางวิ่งเปล่า (กม.)</label>
              <input type="number" value={calc.emptyKm} onChange={(e) => setCalc({ ...calc, emptyKm: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-600">ระยะทางวิ่งหนัก (กม.)</label>
              <input type="number" value={calc.loadedKm} onChange={(e) => setCalc({ ...calc, loadedKm: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-600">เรทกินน้ำมันวิ่งเปล่า (กม./ลิตร)</label>
              <input type="number" step="0.1" value={calc.emptyRate} onChange={(e) => setCalc({ ...calc, emptyRate: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-600">เรทกินน้ำมันวิ่งหนัก (กม./ลิตร)</label>
              <input type="number" step="0.1" value={calc.loadedRate} onChange={(e) => setCalc({ ...calc, loadedRate: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-600">เผื่อติดเครื่อง/รอคิว (ลิตร)</label>
              <input type="number" step="0.5" value={calc.idleLiters} onChange={(e) => setCalc({ ...calc, idleLiters: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-amber-700">ราคาน้ำมันดีเซล (บาท/ลิตร)</label>
              <input type="number" step="0.01" value={calc.dieselPrice} onChange={(e) => setCalc({ ...calc, dieselPrice: e.target.value })}
                className="w-full rounded-lg border border-amber-400 bg-amber-50/40 px-3 py-2 font-semibold" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-600">ค่าขนส่งฐาน (บาท)</label>
              <input type="number" value={calc.baseFreight} onChange={(e) => setCalc({ ...calc, baseFreight: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-600">ค่าเที่ยวคนขับ + ทางด่วน (บาท)</label>
              <div className="grid grid-cols-2 gap-1.5">
                <input type="number" value={calc.tripFee} onChange={(e) => setCalc({ ...calc, tripFee: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-2 py-2" placeholder="ค่าเที่ยว" />
                <input type="number" value={calc.tollFee} onChange={(e) => setCalc({ ...calc, tollFee: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-2 py-2" placeholder="ทางด่วน" />
              </div>
            </div>
          </div>

          {/* Result Box */}
          <div className="mt-5 space-y-2 rounded-xl bg-slate-900 p-4 text-sm text-white">
            <div className="flex justify-between">
              <span className="text-slate-400">ปริมาณน้ำมันที่ควรใช้ (มาตรฐาน):</span>
              <span className="font-bold text-amber-400">{fmtNum(stdLiters, 2)} ลิตร</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">ประมาณการค่าน้ำมัน:</span>
              <span className="font-semibold text-rose-300">฿{fmtMoney(fuelCost)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">ปรับเรทน้ำมันลูกค้า ({matchedTier ? matchedTier.note : 'ไม่มีช่วงเรท'}):</span>
              <span className="font-semibold text-sky-400">+฿{fmtMoney(surcharge)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-700 pt-2">
              <span className="text-slate-300">รายรับรวม:</span>
              <span className="font-bold">฿{fmtMoney(totalRev)}</span>
            </div>
            <div className="flex justify-between text-base">
              <span className="font-semibold">กำไรขั้นต้นประมาณการ:</span>
              <span className={`font-bold ${estProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                ฿{fmtMoney(estProfit)} ({estMargin}%)
              </span>
            </div>
          </div>
        </div>

        {/* Fuel Surcharge Table */}
        <div className="bento-card p-5">
          <h3 className="mb-4 flex items-center gap-2 font-bold text-slate-800">
            <Fuel className="h-5 w-5 text-amber-500" />
            ตารางเรทปรับค่าน้ำมันลูกค้า (Fuel Surcharge Table)
          </h3>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                <tr>
                  <th className="px-3 py-2">ช่วงราคาน้ำมัน (บาท/ล.)</th>
                  <th className="px-3 py-2 text-right">บวกเพิ่ม (%)</th>
                  <th className="px-3 py-2 text-right">บวกเหมา (บาท)</th>
                  <th className="px-3 py-2">หมายเหตุ</th>
                  <th className="px-2 py-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {fuelRates.map((r) => (
                  <tr key={r.id}>
                    <td className="px-3 py-2 font-medium">{r.min_price.toFixed(2)} – {r.max_price.toFixed(2)}</td>
                    <td className="px-3 py-2 text-right font-semibold text-blue-600">+{r.surcharge_percent}%</td>
                    <td className="px-3 py-2 text-right">฿{fmtMoney(r.surcharge_flat)}</td>
                    <td className="px-3 py-2 text-xs text-slate-500">{r.note}</td>
                    <td className="px-2 py-2 text-right">
                      <button onClick={() => delTier(r.id)} className="text-slate-400 hover:text-rose-600">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form onSubmit={addTier} className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-200 pt-4 text-xs sm:grid-cols-5">
            <input type="number" step="0.01" required placeholder="ต่ำสุด (บ.)" value={newTier.min_price}
              onChange={(e) => setNewTier({ ...newTier, min_price: e.target.value })}
              className="rounded-lg border border-slate-300 px-2.5 py-2" />
            <input type="number" step="0.01" required placeholder="สูงสุด (บ.)" value={newTier.max_price}
              onChange={(e) => setNewTier({ ...newTier, max_price: e.target.value })}
              className="rounded-lg border border-slate-300 px-2.5 py-2" />
            <input type="number" step="0.1" required placeholder="บวก %" value={newTier.surcharge_percent}
              onChange={(e) => setNewTier({ ...newTier, surcharge_percent: e.target.value })}
              className="rounded-lg border border-slate-300 px-2.5 py-2" />
            <input type="text" placeholder="หมายเหตุ" value={newTier.note}
              onChange={(e) => setNewTier({ ...newTier, note: e.target.value })}
              className="rounded-lg border border-slate-300 px-2.5 py-2" />
            <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-lg bg-blue-600 px-3 py-2 font-semibold text-white hover:bg-blue-700">
              <Plus className="h-4 w-4" /> เพิ่มช่วง
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
