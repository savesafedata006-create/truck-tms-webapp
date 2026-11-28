import React, { useState } from 'react';
import { Fuel, Calculator, Plus, Trash2 } from 'lucide-react';
import { api, fmtMoney, fmtNum } from '../api.js';

export default function FuelTab({ fuelRates, onRefresh }) {
  const [newTier, setNewTier] = useState({ min_price: '', max_price: '', surcharge_percent: '', surcharge_flat: 0, note: '' });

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

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-800">เรทปรับค่าน้ำมัน & เครื่องคิดเลขคำนวณน้ำมัน</h2>
        <p className="text-sm text-slate-500">กำหนดตารางปรับราคาค่าขนส่งตามราคาน้ำมันดีเซล (Fuel Surcharge) และประเมินกำไรก่อนรับงาน</p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Quick Trip Fuel & Profit Calculator */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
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
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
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
            <input type="number" step="0.01" required placeholder="ราคาต่ำสุด" value={newTier.min_price}
              onChange={(e) => setNewTier({ ...newTier, min_price: e.target.value })} className="rounded-lg border border-slate-300 px-2.5 py-2" />
            <input type="number" step="0.01" required placeholder="ราคาสูงสุด" value={newTier.max_price}
              onChange={(e) => setNewTier({ ...newTier, max_price: e.target.value })} className="rounded-lg border border-slate-300 px-2.5 py-2" />
            <input type="number" step="0.5" placeholder="เพิ่ม %" value={newTier.surcharge_percent}
              onChange={(e) => setNewTier({ ...newTier, surcharge_percent: e.target.value })} className="rounded-lg border border-slate-300 px-2.5 py-2" />
            <input placeholder="หมายเหตุ" value={newTier.note}
              onChange={(e) => setNewTier({ ...newTier, note: e.target.value })} className="rounded-lg border border-slate-300 px-2.5 py-2" />
            <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-lg bg-blue-600 px-3 py-2 font-medium text-white hover:bg-blue-700">
              <Plus className="h-3.5 w-3.5" /> เพิ่มช่วง
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
