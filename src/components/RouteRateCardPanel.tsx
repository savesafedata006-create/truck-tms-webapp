"use client";

import React, { useMemo, useState } from "react";
import { MapPin, Plus, Trash2, Sparkles } from "lucide-react";
import { useTMS } from "./TMSProvider";
import { formatMoney } from "@/lib/calculations";
import type { RouteRateRule } from "@/types/tms";

const STARTER_ROUTES: Array<Omit<RouteRateRule, "id">> = [
  {
    origin: "ลานลาดกระบัง (ICD)",
    destination: "ท่าเรือแหลมฉบัง (LCB)",
    containerSize: "40'HC",
    sellingRate: 7500,
    ownTruckCost: 4350,
    subcontractCost: 6200,
    driverFee: 1200,
    distanceKm: 125,
    note: "เรทมาตรฐาน ICD → แหลมฉบัง",
  },
  {
    origin: "แหลมฉบัง",
    destination: "จันทบุรี / สอยดาว",
    containerSize: "40'RH",
    sellingRate: 16500,
    ownTruckCost: 10400,
    subcontractCost: 14000,
    driverFee: 2200,
    distanceKm: 230,
    note: "เส้นทางล้งผลไม้ภาคตะวันออก",
  },
  {
    origin: "แหลมฉบัง",
    destination: "ชุมพร / ภาคใต้",
    containerSize: "40'RH",
    sellingRate: 35000,
    ownTruckCost: 25200,
    subcontractCost: 30000,
    driverFee: 4500,
    distanceKm: 590,
    note: "เส้นทางผลไม้ภาคใต้",
  },
  {
    origin: "แหลมฉบัง",
    destination: "อมตะซิตี้ ชลบุรี",
    containerSize: "40'HC",
    sellingRate: 5200,
    ownTruckCost: 2900,
    subcontractCost: 4200,
    driverFee: 850,
    distanceKm: 55,
    note: "นิคมอุตสาหกรรมชลบุรี",
  },
];

export function RouteRateCardPanel() {
  const { state, activeRole, saveRouteRate, deleteRouteRate, showToast } =
    useTMS();
  const rates = useMemo(() => state.routeRates || [], [state.routeRates]);
  const canSeeInternalCost =
    activeRole === "admin" || activeRole === "accounting";

  const [form, setForm] = useState({
    origin: "",
    destination: "",
    containerSize: "40'HC",
    sellingRate: 0,
    ownTruckCost: 0,
    subcontractCost: 0,
    driverFee: 0,
    distanceKm: 0,
    note: "",
  });

  const handleLoadStarter = () => {
    for (const r of STARTER_ROUTES) {
      saveRouteRate(r);
    }
    showToast("โหลดตารางเรทราคาเส้นทางมาตรฐาน 4 เส้นทางแล้ว ✓");
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.origin.trim() || !form.destination.trim()) return;
    saveRouteRate({
      origin: form.origin.trim(),
      destination: form.destination.trim(),
      containerSize: form.containerSize,
      sellingRate: Number(form.sellingRate) || 0,
      ownTruckCost: Number(form.ownTruckCost) || 0,
      subcontractCost: Number(form.subcontractCost) || 0,
      driverFee: Number(form.driverFee) || 0,
      distanceKm: Number(form.distanceKm) || undefined,
      note: form.note.trim() || undefined,
    });
    setForm({
      origin: "",
      destination: "",
      containerSize: "40'HC",
      sellingRate: 0,
      ownTruckCost: 0,
      subcontractCost: 0,
      driverFee: 0,
      distanceKm: 0,
      note: "",
    });
  };

  const inputCls =
    "w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#195c72] focus:outline-none";

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-[#195c72]" />
            ตารางเรทราคา &amp; ต้นทุนมาตรฐานต่อเส้นทาง (FreightRule + StandardCost)
          </h2>
          <p className="text-xs text-slate-500">
            บันทึกเรทประจำไว้ครั้งเดียว — เวลาเปิดบุ๊กกิ้งใน `/bookings/new` ระบบจะแนะนำราคาขายให้อัตโนมัติใน 1 คลิก
          </p>
        </div>
        {rates.length === 0 && (
          <button
            type="button"
            onClick={handleLoadStarter}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-cyan-50 border border-cyan-300 text-[#195c72] text-xs font-bold hover:bg-cyan-100"
          >
            <Sparkles className="h-3.5 w-3.5" />
            โหลดเรทเส้นทางตัวอย่าง 4 เส้น
          </button>
        )}
      </div>

      {/* Add Form */}
      <form
        onSubmit={handleAdd}
        className="p-4 border-b border-slate-100 bg-slate-50/40 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 items-end"
      >
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
            ต้นทาง *
          </label>
          <input
            required
            value={form.origin}
            onChange={(e) => setForm((p) => ({ ...p, origin: e.target.value }))}
            placeholder="เช่น ICD ลาดกระบัง"
            className={inputCls}
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
            ปลายทาง *
          </label>
          <input
            required
            value={form.destination}
            onChange={(e) =>
              setForm((p) => ({ ...p, destination: e.target.value }))
            }
            placeholder="เช่น แหลมฉบัง"
            className={inputCls}
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
            ขนาดตู้
          </label>
          <select
            value={form.containerSize}
            onChange={(e) =>
              setForm((p) => ({ ...p, containerSize: e.target.value }))
            }
            className={inputCls}
          >
            <option value="20'GP">20&apos;GP</option>
            <option value="40'HC">40&apos;HC</option>
            <option value="40'RH">40&apos;RH (ตู้เย็น)</option>
            <option value="45'HC">45&apos;HC</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-emerald-700 mb-0.5">
            ราคาขาย (฿) *
          </label>
          <input
            type="number"
            required
            min={0}
            value={form.sellingRate || ""}
            onChange={(e) =>
              setForm((p) => ({ ...p, sellingRate: Number(e.target.value) }))
            }
            className={inputCls}
          />
        </div>
        {canSeeInternalCost && (
          <>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                ต้นทุนรถบริษัท
              </label>
              <input
                type="number"
                min={0}
                value={form.ownTruckCost || ""}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    ownTruckCost: Number(e.target.value),
                  }))
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                เรทรถร่วม
              </label>
              <input
                type="number"
                min={0}
                value={form.subcontractCost || ""}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    subcontractCost: Number(e.target.value),
                  }))
                }
                className={inputCls}
              />
            </div>
          </>
        )}
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
            ระยะทาง (กม.)
          </label>
          <input
            type="number"
            min={0}
            value={form.distanceKm || ""}
            onChange={(e) =>
              setForm((p) => ({ ...p, distanceKm: Number(e.target.value) }))
            }
            className={inputCls}
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1 py-1.5 px-3 rounded-lg bg-[#195c72] hover:bg-[#134758] text-white text-xs font-bold"
        >
          <Plus className="h-3.5 w-3.5" />
          เพิ่มเรท
        </button>
      </form>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[780px] text-xs text-left border-collapse">
          <thead className="bg-[#bfe3fb] text-slate-900 font-bold border-b border-sky-300">
            <tr className="divide-x divide-sky-200">
              <th className="px-3 py-2.5">เส้นทาง (ต้นทาง → ปลายทาง)</th>
              <th className="px-3 py-2.5 text-center whitespace-nowrap">ขนาดตู้</th>
              <th className="px-3 py-2.5 text-right whitespace-nowrap">ระยะทาง</th>
              <th className="px-3 py-2.5 text-right whitespace-nowrap">ราคาขายมาตรฐาน</th>
              {canSeeInternalCost && (
                <>
                  <th className="px-3 py-2.5 text-right whitespace-nowrap">ต้นทุนรถบริษัท</th>
                  <th className="px-3 py-2.5 text-right whitespace-nowrap">เรทรถร่วม</th>
                  <th className="px-3 py-2.5 text-right whitespace-nowrap">กำไร (รถบริษัท)</th>
                </>
              )}
              <th className="px-2.5 py-2.5 text-center">ลบ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rates.length === 0 ? (
              <tr>
                <td
                  colSpan={canSeeInternalCost ? 8 : 5}
                  className="px-4 py-8 text-center text-slate-400"
                >
                  ยังไม่มีเรทราคาเส้นทาง — กด &ldquo;โหลดเรทเส้นทางตัวอย่าง&rdquo; หรือเพิ่มด้านบนได้เลย
                </td>
              </tr>
            ) : (
              rates.map((r) => {
                const margin = r.sellingRate - r.ownTruckCost;
                return (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2.5 font-semibold text-slate-900">
                      {r.origin} → {r.destination}
                      {r.note && (
                        <div className="text-[10px] text-slate-400 font-normal">
                          {r.note}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-center font-mono font-bold text-[#195c72] whitespace-nowrap">
                      {r.containerSize}
                    </td>
                    <td className="px-3 py-2.5 text-right text-slate-600 tabular-nums whitespace-nowrap">
                      {r.distanceKm ? `${r.distanceKm} กม.` : "—"}
                    </td>
                    <td className="px-3 py-2.5 text-right font-bold text-slate-900 tabular-nums whitespace-nowrap">
                      ฿{formatMoney(r.sellingRate)}
                    </td>
                    {canSeeInternalCost && (
                      <>
                        <td className="px-3 py-2.5 text-right text-slate-600 tabular-nums whitespace-nowrap">
                          ฿{formatMoney(r.ownTruckCost)}
                        </td>
                        <td className="px-3 py-2.5 text-right text-amber-700 tabular-nums whitespace-nowrap">
                          ฿{formatMoney(r.subcontractCost)}
                        </td>
                        <td
                          className={`px-3 py-2.5 text-right font-bold tabular-nums whitespace-nowrap ${
                            margin >= 0 ? "text-emerald-700" : "text-rose-600"
                          }`}
                        >
                          ฿{formatMoney(margin)}
                        </td>
                      </>
                    )}
                    <td className="px-2.5 py-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => deleteRouteRate(r.id)}
                        className="p-1 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
