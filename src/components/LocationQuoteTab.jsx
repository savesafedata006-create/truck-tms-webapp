import React, { useState, useMemo } from 'react';
import {
  MapPin, Navigation, Calculator, ExternalLink, Save, Loader2, ArrowRight, CheckCircle2, AlertCircle
} from 'lucide-react';
import { api, fmtMoney, fmtNum } from '../api.js';

const PRESETS = [
  { name: 'ท่าเรือแหลมฉบัง', value: '13.0827, 100.8834' },
  { name: 'ICD ลาดกระบัง', value: '13.7336, 100.7885' },
  { name: 'นิคมฯ อมตะซิตี้ ชลบุรี', value: '13.4184, 101.0067' },
  { name: 'นิคมฯ โรจนะ อยุธยา', value: '14.3264, 100.6695' },
  { name: 'อีสเทิร์นซีบอร์ด ระยอง', value: '13.0273, 101.1489' }
];

export default function LocationQuoteTab({ trucks, onRefresh }) {
  const [origin, setOrigin] = useState('13.0827, 100.8834');
  const [destination, setDestination] = useState('13.7336, 100.7885');
  const [pickup, setPickup] = useState('');
  const [returnPoint, setReturnPoint] = useState('');
  const [roundTripEmpty, setRoundTripEmpty] = useState(true);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [routeResult, setRouteResult] = useState(null);
  const [savedMsg, setSavedMsg] = useState('');

  // Cost & Pricing parameters
  const [params, setParams] = useState({
    truckId: trucks[0]?.id || '',
    emptyKm: 112,
    loadedKm: 112,
    emptyRate: 3.5,
    loadedRate: 2.4,
    idleLiters: 5,
    dieselPrice: 32.94,
    driverTripFee: 1100,
    tollAndPortFee: 480,
    wearCostPerKm: 3.0, // ค่ายาง + ซ่อมบำรุงเฉลี่ย บาท/กม.
    fixedCostPerDay: 2500, // งวดรถ + เงินเดือนฐาน + ประกัน เฉลี่ยต่อวัน
    tripDays: 1,
    targetMarginPct: 20,
    customerName: ''
  });

  const handleTruckChange = (id) => {
    const t = trucks.find((x) => String(x.id) === String(id));
    setParams((p) => ({
      ...p,
      truckId: id,
      emptyRate: t ? Number(t.empty_km_per_liter) : p.emptyRate,
      loadedRate: t ? Number(t.loaded_km_per_liter) : p.loadedRate
    }));
  };

  const calculateDistance = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSavedMsg('');
    try {
      const res = await api('/api/location/route', {
        method: 'POST',
        body: JSON.stringify({ pickup, origin, destination, returnPoint })
      });
      setRouteResult(res);

      const loadedKm = res.loadedLeg.km;
      let emptyKm = res.emptyPickupLeg.km;
      if (res.returnLoc) {
        emptyKm += res.returnLeg.km;
      } else if (roundTripEmpty) {
        emptyKm += loadedKm;
      }
      emptyKm = Math.round(emptyKm * 10) / 10;

      // Auto-suggest trip days if total km > 450
      const totalKm = loadedKm + emptyKm;
      const estDays = totalKm > 550 ? 2 : 1;

      setParams((p) => ({
        ...p,
        loadedKm,
        emptyKm,
        tripDays: estDays
      }));
    } catch (err) {
      try {
        const parsed = JSON.parse(err.message);
        setError(parsed.error || err.message);
      } catch {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const cost = useMemo(() => {
    const emptyKm = Number(params.emptyKm || 0);
    const loadedKm = Number(params.loadedKm || 0);
    const totalKm = emptyKm + loadedKm;
    const emptyRate = Number(params.emptyRate || 3.5);
    const loadedRate = Number(params.loadedRate || 2.4);
    const idle = Number(params.idleLiters || 0);
    const diesel = Number(params.dieselPrice || 0);

    const stdLiters = (emptyKm / emptyRate) + (loadedKm / loadedRate) + idle;
    const fuelCost = stdLiters * diesel;
    const driverTripFee = Number(params.driverTripFee || 0);
    const tollAndPortFee = Number(params.tollAndPortFee || 0);
    const wearCost = totalKm * Number(params.wearCostPerKm || 0);
    const variableCost = fuelCost + driverTripFee + tollAndPortFee + wearCost;

    const fixedCost = Number(params.fixedCostPerDay || 0) * Number(params.tripDays || 1);
    const breakEven = variableCost + fixedCost;

    const marginRatio = Math.min(Number(params.targetMarginPct || 0), 80) / 100;
    const recommendedPrice = marginRatio < 1 ? Math.ceil((breakEven / (1 - marginRatio)) / 50) * 50 : breakEven;
    const price15 = Math.ceil((breakEven / 0.85) / 50) * 50;
    const price25 = Math.ceil((breakEven / 0.75) / 50) * 50;
    const expectedProfit = recommendedPrice - breakEven;
    const pricePerKm = totalKm > 0 ? recommendedPrice / totalKm : 0;

    return {
      totalKm,
      stdLiters,
      fuelCost,
      driverTripFee,
      tollAndPortFee,
      wearCost,
      variableCost,
      fixedCost,
      breakEven,
      recommendedPrice,
      price15,
      price25,
      expectedProfit,
      pricePerKm
    };
  }, [params]);

  const googleMapsUrl = routeResult
    ? `https://www.google.com/maps/dir/?api=1&origin=${routeResult.origLoc.lat},${routeResult.origLoc.lng}&destination=${routeResult.destLoc.lat},${routeResult.destLoc.lng}&travelmode=driving`
    : `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}&travelmode=driving`;

  const saveAsRoute = async () => {
    const cust = params.customerName.trim() || 'ลูกค้าใหม่ (จากหน้าคำนวณ)';
    const origLabel = routeResult?.origLoc?.label || origin;
    const destLabel = routeResult?.destLoc?.label || destination;
    await api('/api/routes', {
      method: 'POST',
      body: JSON.stringify({
        customer_name: cust,
        route_name: `${origLabel.slice(0, 25)} – ${destLabel.slice(0, 25)}`,
        origin: origLabel,
        destination: destLabel,
        empty_km: params.emptyKm,
        loaded_km: params.loadedKm,
        base_freight_price: cost.recommendedPrice,
        standard_trip_fee: params.driverTripFee,
        credit_days: 30
      })
    });
    setSavedMsg('บันทึกเป็นเส้นทางมาตรฐานเรียบร้อยแล้ว! สามารถเลือกใช้ในหน้า "รับงาน & จัดรถ" ได้ทันที');
    onRefresh();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-800">คำนวณระยะทางจากโลเคชั่น & เสนอราคารับงาน</h2>
        <p className="text-sm text-slate-500">
          วางลิงก์ Google Maps, พิกัด (Lat, Lng) หรือชื่อสถานที่ เพื่อวัดระยะทางวิ่งจริง คำนวณจุดคุ้มทุน และหาราคาที่ควรรับงาน
        </p>
      </div>

      {/* Location Input Card */}
      <form onSubmit={calculateDistance} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 font-bold text-slate-800">
            <MapPin className="h-5 w-5 text-rose-500" />
            1. ใส่โลเคชั่นต้นทาง – ปลายทาง (วางลิงก์ Google Maps / พิกัด / ชื่อสถานที่)
          </h3>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-slate-400">พิกัดด่วน (ใส่ต้นทาง):</span>
            {PRESETS.map((p) => (
              <button
                key={p.name}
                type="button"
                onClick={() => setOrigin(p.value)}
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-slate-600 hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700"
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">ต้นทาง (จุดรับสินค้า / โหลดตู้) *</label>
            <input
              required
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              placeholder="วางลิงก์ https://maps.app.goo.gl/... หรือ 13.0827, 100.8834 หรือ ท่าเรือแหลมฉบัง"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">ปลายทาง (จุดส่งสินค้า) *</label>
            <input
              required
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="วางลิงก์ Google Maps หรือ พิกัด หรือ ชื่อนิคม/อำเภอ/จังหวัด"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-500">จุดจอดรถ/ลานรับตู้เปล่าก่อนไปต้นทาง (ไม่บังคับ — คิดเป็นวิ่งเปล่า)</label>
            <input
              value={pickup}
              onChange={(e) => setPickup(e.target.value)}
              placeholder="เว้นว่างได้ถ้าเริ่มจากต้นทางเลย"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-500">จุดคืนตู้เปล่า/กลับอู่ (ไม่บังคับ — ถ้าเว้นว่างจะใช้ตัวเลือกตีเปล่ากลับ)</label>
            <input
              value={returnPoint}
              onChange={(e) => setReturnPoint(e.target.value)}
              placeholder="เว้นว่างได้เพื่อคิดตีเปล่ากลับเท่าขาไป"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={roundTripEmpty}
              onChange={(e) => setRoundTripEmpty(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600"
            />
            คิดระยะทางตีเปล่าขากลับด้วย (ไป-กลับ = วิ่งหนัก + ตีเปล่ากลับ)
          </label>

          <div className="flex items-center gap-2">
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <ExternalLink className="h-4 w-4" />
              ดูเส้นทางบน Google Maps
            </a>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Navigation className="h-4 w-4" />}
              {loading ? 'กำลังวัดระยะทาง...' : 'คำนวณระยะทางจริง (กม.)'}
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        {routeResult && (
          <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-blue-200 bg-blue-50/60 p-4 text-sm sm:grid-cols-4">
            <div>
              <div className="text-xs text-slate-500">ขาไป (วิ่งหนัก)</div>
              <div className="text-lg font-bold text-blue-700">{fmtNum(routeResult.loadedLeg.km)} กม.</div>
              <div className="text-xs text-slate-500">~{Math.floor(routeResult.loadedLeg.minutes / 60)} ชม. {routeResult.loadedLeg.minutes % 60} นาที</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">ระยะวิ่งเปล่าทั้งหมด</div>
              <div className="text-lg font-bold text-slate-800">{fmtNum(params.emptyKm)} กม.</div>
              <div className="text-xs text-slate-500">{routeResult.returnLoc ? 'ไปรับตู้ + คืนตู้' : roundTripEmpty ? 'รวมตีเปล่ากลับ' : 'ไม่รวมขากลับ'}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">รวมระยะทางทั้งเที่ยว</div>
              <div className="text-lg font-bold text-emerald-700">{fmtNum(cost.totalKm)} กม.</div>
              <div className="text-xs text-slate-500">{routeResult.loadedLeg.source}</div>
            </div>
            <div className="flex flex-col justify-center text-xs text-slate-600">
              <div className="truncate"><b>จาก:</b> {routeResult.origLoc.label}</div>
              <div className="truncate"><b>ถึง:</b> {routeResult.destLoc.label}</div>
            </div>
          </div>
        )}
      </form>

      {/* Cost & Pricing Section */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Cost Parameters */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
          <h3 className="flex items-center gap-2 font-bold text-slate-800">
            <Calculator className="h-5 w-5 text-blue-600" />
            2. ตั้งค่าต้นทุนรถและปัจจัยเที่ยววิ่ง
          </h3>

          <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
            <div className="col-span-2 sm:col-span-3">
              <label className="mb-1 block text-xs text-slate-600">เลือกรถหัวลาก (ดึงเกณฑ์กินน้ำมันอัตโนมัติ)</label>
              <select
                value={params.truckId}
                onChange={(e) => handleTruckChange(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">-- กำหนดอัตราสิ้นเปลืองเอง --</option>
                {trucks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.plate_head} ({t.brand}) — เปล่า {t.empty_km_per_liter} / หนัก {t.loaded_km_per_liter} กม./ล.
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-blue-700">ระยะวิ่งหนัก (กม.)</label>
              <input type="number" step="0.1" value={params.loadedKm} onChange={(e) => setParams({ ...params, loadedKm: e.target.value })}
                className="w-full rounded-lg border border-blue-300 bg-blue-50/30 px-3 py-2 font-semibold" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">ระยะวิ่งเปล่า (กม.)</label>
              <input type="number" step="0.1" value={params.emptyKm} onChange={(e) => setParams({ ...params, emptyKm: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-semibold" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-amber-700">ราคาน้ำมันดีเซล (บ./ล.)</label>
              <input type="number" step="0.01" value={params.dieselPrice} onChange={(e) => setParams({ ...params, dieselPrice: e.target.value })}
                className="w-full rounded-lg border border-amber-400 bg-amber-50/40 px-3 py-2 font-semibold" />
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-600">เรทวิ่งหนัก (กม./ล.)</label>
              <input type="number" step="0.1" value={params.loadedRate} onChange={(e) => setParams({ ...params, loadedRate: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-600">เรทวิ่งเปล่า (กม./ล.)</label>
              <input type="number" step="0.1" value={params.emptyRate} onChange={(e) => setParams({ ...params, emptyRate: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-600">เผื่อติดเครื่อง/รอคิว (ล.)</label>
              <input type="number" step="0.5" value={params.idleLiters} onChange={(e) => setParams({ ...params, idleLiters: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-600">ค่าเที่ยวคนขับ (บาท)</label>
              <input type="number" value={params.driverTripFee} onChange={(e) => setParams({ ...params, driverTripFee: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-600">ค่าทางด่วน/ผ่านท่า (บาท)</label>
              <input type="number" value={params.tollAndPortFee} onChange={(e) => setParams({ ...params, tollAndPortFee: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-600">ค่ายาง/ซ่อมบำรุง (บ./กม.)</label>
              <input type="number" step="0.25" value={params.wearCostPerKm} onChange={(e) => setParams({ ...params, wearCostPerKm: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-600">ต้นทุนคงที่ต่อวัน (บาท)</label>
              <input type="number" value={params.fixedCostPerDay} onChange={(e) => setParams({ ...params, fixedCostPerDay: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2" title="งวดรถ + เงินเดือนฐาน + ประกัน ÷ 25 วัน" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-600">จำนวนวันที่ใช้วิ่ง (วัน)</label>
              <input type="number" step="0.5" min="0.5" value={params.tripDays} onChange={(e) => setParams({ ...params, tripDays: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-emerald-700">กำไรสุทธิที่ต้องการ (%)</label>
              <input type="number" min="0" max="75" value={params.targetMarginPct} onChange={(e) => setParams({ ...params, targetMarginPct: e.target.value })}
                className="w-full rounded-lg border border-emerald-400 bg-emerald-50/40 px-3 py-2 font-bold text-emerald-700" />
            </div>
          </div>
        </div>

        {/* Right: Break-Even & Suggested Price Panel */}
        <div className="flex flex-col justify-between rounded-xl bg-slate-900 p-6 text-white shadow-lg lg:col-span-5">
          <div>
            <h3 className="text-base font-bold text-sky-400">3. สรุปจุดคุ้มทุน & ราคาที่ควรเสนอรับงาน</h3>
            <p className="mt-0.5 text-xs text-slate-400">
              ระยะทางรวม {fmtNum(cost.totalKm)} กม. • น้ำมันมาตรฐาน {fmtNum(cost.stdLiters, 1)} ลิตร
            </p>

            <div className="mt-4 space-y-2 border-b border-slate-700 pb-4 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-400">ค่าน้ำมัน ({fmtNum(cost.stdLiters, 1)} ล. × {params.dieselPrice} บ.)</span>
                <span>฿{fmtMoney(cost.fuelCost)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">ค่าเที่ยวคนขับ + ค่าทางด่วน/ผ่านท่า</span>
                <span>฿{fmtMoney(cost.driverTripFee + cost.tollAndPortFee)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">ค่าเสื่อมยาง & ซ่อมบำรุง ({params.wearCostPerKm} บ./กม.)</span>
                <span>฿{fmtMoney(cost.wearCost)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">ต้นทุนคงที่ ({params.tripDays} วัน × ฿{fmtMoney(params.fixedCostPerDay)})</span>
                <span>฿{fmtMoney(cost.fixedCost)}</span>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between rounded-lg bg-rose-950/60 px-3.5 py-2.5 ring-1 ring-rose-500/40">
                <div>
                  <div className="text-xs font-medium text-rose-300">จุดคุ้มทุน (ห้ามรับต่ำกว่านี้)</div>
                  <div className="text-[11px] text-rose-200/70">ต้นทุนผันแปร + ต้นทุนคงที่</div>
                </div>
                <div className="text-xl font-bold text-rose-300">฿{fmtMoney(Math.round(cost.breakEven))}</div>
              </div>

              <div className="rounded-xl bg-emerald-600/20 p-4 ring-1 ring-emerald-400/50">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-medium text-emerald-300">ราคาแนะนำที่ควรรับงาน (กำไร {params.targetMarginPct}%)</div>
                    <div className="text-xs text-slate-300">
                      เฉลี่ย ฿{fmtNum(cost.pricePerKm, 1)} / กม. • กำไรสุทธิ ~฿{fmtMoney(Math.round(cost.expectedProfit))}
                    </div>
                  </div>
                  <div className="text-2xl font-extrabold text-emerald-400">
                    ฿{fmtMoney(cost.recommendedPrice)}
                  </div>
                </div>
                <div className="mt-3 flex justify-between border-t border-emerald-500/30 pt-2 text-xs text-slate-300">
                  <span>เรทกำไร 15%: <b className="text-white">฿{fmtMoney(cost.price15)}</b></span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-500" />
                  <span>เรทกำไร 25%: <b className="text-white">฿{fmtMoney(cost.price25)}</b></span>
                </div>
              </div>
            </div>
          </div>

          {/* Save as Route */}
          <div className="mt-5 space-y-2 border-t border-slate-700 pt-4">
            <div className="flex gap-2">
              <input
                value={params.customerName}
                onChange={(e) => setParams({ ...params, customerName: e.target.value })}
                placeholder="ชื่อลูกค้า (เพื่อบันทึกเป็นเส้นทางมาตรฐาน)"
                className="flex-1 rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-xs text-white placeholder-slate-400"
              />
              <button
                type="button"
                onClick={saveAsRoute}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-500"
              >
                <Save className="h-3.5 w-3.5" />
                บันทึกเส้นทาง
              </button>
            </div>
            {savedMsg && (
              <div className="flex items-center gap-1.5 text-xs text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {savedMsg}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
