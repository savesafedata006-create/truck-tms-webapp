"use client";

import React, { useMemo, useState } from "react";
import {
  Box,
  Plus,
  ArrowDownCircle,
  ArrowUpCircle,
  AlertTriangle,
  Copy,
  Check,
  Search,
  Trash2,
  X,
  Download,
} from "lucide-react";
import { useTMS } from "./TMSProvider";
import { formatMoney, formatThaiDate, todayISO } from "@/lib/calculations";
import type { SparePartCategory, SparePartItem } from "@/types/tms";

const CATEGORIES: SparePartCategory[] = [
  "ยางรถ (Tires)",
  "น้ำมันเครื่อง & กรอง",
  "เบรก ช่วงล่าง & สายลม",
  "ไฟฟ้า แบต & แอร์",
  "เครื่องเย็น / Genset",
  "อะไหล่อื่นๆ",
];

const STARTER_PARTS: Array<Omit<SparePartItem, "id">> = [
  {
    sku: "TIRE-11R225",
    name: "ยางเรเดียล 11R22.5 (ล้อขับ/หาง)",
    category: "ยางรถ (Tires)",
    unit: "เส้น",
    quantity: 4,
    minStock: 6,
    unitPrice: 9200,
    location: "ชั้นยาง A1",
  },
  {
    sku: "OIL-15W40-18L",
    name: "น้ำมันเครื่องดีเซล 15W-40 (ถัง 18 ลิตร)",
    category: "น้ำมันเครื่อง & กรอง",
    unit: "ถัง",
    quantity: 8,
    minStock: 4,
    unitPrice: 2450,
    location: "ชั้นน้ำมัน B1",
  },
  {
    sku: "FLT-FUEL-01",
    name: "กรองโซล่าดักน้ำ (หัวลาก 360/380)",
    category: "น้ำมันเครื่อง & กรอง",
    unit: "ลูก",
    quantity: 5,
    minStock: 6,
    unitPrice: 480,
    location: "ชั้นอะไหล่ C2",
  },
  {
    sku: "BRK-PAD-RR",
    name: "ผ้าเบรกหลังหางพ่วง 3 เพลา (ชุด)",
    category: "เบรก ช่วงล่าง & สายลม",
    unit: "ชุด",
    quantity: 6,
    minStock: 3,
    unitPrice: 1850,
    location: "ชั้นเบรก D1",
  },
];

export function SparePartsInventoryPanel() {
  const {
    state,
    saveSparePart,
    deleteSparePart,
    recordStockMovement,
    showToast,
  } = useTMS();

  const parts = useMemo(() => state.spareParts || [], [state.spareParts]);
  const movements = useMemo(
    () => state.stockMovements || [],
    [state.stockMovements]
  );

  const [query, setQuery] = useState("");
  const [catFilter, setCatFilter] = useState<"ALL" | SparePartCategory>("ALL");
  const [copiedPO, setCopiedPO] = useState(false);

  // Add Part Modal
  const [showAddPart, setShowAddPart] = useState(false);
  const [partForm, setPartForm] = useState({
    sku: "",
    name: "",
    category: "ยางรถ (Tires)" as SparePartCategory,
    unit: "เส้น",
    quantity: 0,
    minStock: 4,
    unitPrice: 0,
    location: "",
    note: "",
  });

  // IN / OUT Movement Modal
  const [moveTarget, setMoveTarget] = useState<{
    part: SparePartItem;
    type: "IN" | "OUT";
  } | null>(null);
  const [moveForm, setMoveForm] = useState({
    date: todayISO(),
    qty: 1,
    unitPrice: 0,
    vehicleId: "",
    byPerson: "",
    vendorOrRef: "",
    note: "",
    alsoLogMaintenance: true,
  });

  const lowStockItems = useMemo(
    () => parts.filter((p) => Number(p.quantity) <= Number(p.minStock)),
    [parts]
  );

  const totalValue = useMemo(
    () =>
      parts.reduce(
        (sum, p) => sum + Number(p.quantity || 0) * Number(p.unitPrice || 0),
        0
      ),
    [parts]
  );

  const filteredParts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return parts.filter((p) => {
      if (catFilter !== "ALL" && p.category !== catFilter) return false;
      if (!q) return true;
      return `${p.sku} ${p.name} ${p.location || ""}`.toLowerCase().includes(q);
    });
  }, [parts, query, catFilter]);

  const handleLoadStarter = () => {
    for (const item of STARTER_PARTS) {
      saveSparePart(item);
    }
    showToast("เพิ่มรายการยาง & อะไหล่ตั้งต้น 4 รายการแล้ว ✓");
  };

  const handleCopyLowStockLine = () => {
    const lines = [
      `⚠️ แจ้งเตือนสต็อกยาง/อะไหล่ใกล้หมด (${formatThaiDate(todayISO())})`,
      ...lowStockItems.map(
        (p, i) =>
          `${i + 1}. ${p.name} (${p.sku}) — เหลือ ${p.quantity} ${p.unit} (ขั้นต่ำ ${p.minStock} ${p.unit})`
      ),
      "รบกวนฝ่ายจัดซื้อช่วยสั่งเติมสต็อกด้วยครับ",
    ];
    navigator.clipboard?.writeText(lines.join("\n")).catch(() => {});
    setCopiedPO(true);
    setTimeout(() => setCopiedPO(false), 2000);
  };

  const handleCreatePart = (e: React.FormEvent) => {
    e.preventDefault();
    if (!partForm.name.trim()) return;
    saveSparePart({
      sku: partForm.sku.trim() || `PT-${Date.now().toString().slice(-4)}`,
      name: partForm.name.trim(),
      category: partForm.category,
      unit: partForm.unit.trim() || "ชิ้น",
      quantity: Number(partForm.quantity) || 0,
      minStock: Number(partForm.minStock) || 0,
      unitPrice: Number(partForm.unitPrice) || 0,
      location: partForm.location.trim() || undefined,
      note: partForm.note.trim() || undefined,
    });
    setPartForm({
      sku: "",
      name: "",
      category: "ยางรถ (Tires)",
      unit: "เส้น",
      quantity: 0,
      minStock: 4,
      unitPrice: 0,
      location: "",
      note: "",
    });
    setShowAddPart(false);
  };

  const openMovement = (part: SparePartItem, type: "IN" | "OUT") => {
    setMoveTarget({ part, type });
    setMoveForm({
      date: todayISO(),
      qty: 1,
      unitPrice: part.unitPrice || 0,
      vehicleId: state.masters.vehicles[0]?.id || "",
      byPerson: "",
      vendorOrRef: "",
      note: "",
      alsoLogMaintenance: true,
    });
  };

  const handleRecordMovement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!moveTarget) return;
    const veh = state.masters.vehicles.find((v) => v.id === moveForm.vehicleId);
    recordStockMovement(
      {
        date: moveForm.date || todayISO(),
        partId: moveTarget.part.id,
        partName: moveTarget.part.name,
        type: moveTarget.type,
        qty: Math.max(1, Number(moveForm.qty) || 1),
        unitPrice: Number(moveForm.unitPrice) || 0,
        vehicleId: moveTarget.type === "OUT" ? moveForm.vehicleId : undefined,
        vehiclePlate:
          moveTarget.type === "OUT"
            ? veh?.plateNo || veh?.name || undefined
            : undefined,
        byPerson: moveForm.byPerson.trim() || undefined,
        vendorOrRef: moveForm.vendorOrRef.trim() || undefined,
        note: moveForm.note.trim() || undefined,
      },
      moveTarget.type === "OUT" && moveForm.alsoLogMaintenance
    );
    setMoveTarget(null);
  };

  const handleExportLogCsv = () => {
    const header = [
      "วันที่",
      "ประเภท",
      "รายการยาง/อะไหล่",
      "จำนวน",
      "ราคา/หน่วย",
      "มูลค่ารวม",
      "ทะเบียนรถที่เบิกใส่",
      "ผู้เบิก/ช่าง",
      "ร้านค้า/อ้างอิง",
    ];
    const lines = [
      header.join(","),
      ...movements.map((m) =>
        [
          m.date,
          m.type === "IN" ? "รับเข้า" : "เบิกออก",
          `"${m.partName}"`,
          m.qty,
          m.unitPrice,
          m.totalAmount,
          `"${m.vehiclePlate || ""}"`,
          `"${m.byPerson || ""}"`,
          `"${m.vendorOrRef || ""}"`,
        ].join(",")
      ),
    ];
    const blob = new Blob(["\uFEFF" + lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tire-parts-stock-log-${todayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">รายการยาง &amp; อะไหล่</div>
          <div className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
            {parts.length} <span className="text-xs text-slate-400 font-normal">รายการ</span>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">มูลค่าคงคลังรวม</div>
          <div className="text-xl font-bold text-[#195c72] mt-1 tabular-nums">
            ฿{formatMoney(totalValue)}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">ใกล้หมด (≤ จุดสั่งซื้อ)</div>
          <div className="text-xl font-bold text-rose-600 mt-1 tabular-nums">
            {lowStockItems.length} <span className="text-xs text-slate-400 font-normal">รายการ</span>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">ประวัติรับ–เบิกล่าสุด</div>
          <div className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
            {movements.length} <span className="text-xs text-slate-400 font-normal">ครั้ง</span>
          </div>
        </div>
      </div>

      {/* Low Stock Alert Banner */}
      {lowStockItems.length > 0 && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-xs sm:text-sm font-bold text-rose-900 flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 text-rose-600" />
              แจ้งเตือนยาง / อะไหล่ใกล้หมด ({lowStockItems.length} รายการ)
            </div>
            <div className="text-xs text-rose-800 flex flex-wrap gap-2">
              {lowStockItems.map((p) => (
                <span
                  key={p.id}
                  className="px-2 py-0.5 rounded-full bg-white border border-rose-200 font-semibold"
                >
                  {p.name}: เหลือ {p.quantity}/{p.minStock} {p.unit}
                </span>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={handleCopyLowStockLine}
            className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold"
          >
            {copiedPO ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedPO ? "คัดลอกใบขอซื้อแล้ว!" : "ก๊อปใบขอสั่งซื้อส่ง LINE"}
          </button>
        </div>
      )}

      {/* Main Inventory Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2.5 bg-slate-50/60">
          <div className="flex items-center gap-2 flex-wrap flex-1">
            <div className="relative min-w-[200px] flex-1 max-w-xs">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ค้นหารหัส, ชื่อยาง/อะไหล่, ชั้นวาง..."
                className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm"
              />
            </div>
            <select
              value={catFilter}
              onChange={(e) =>
                setCatFilter(e.target.value as "ALL" | SparePartCategory)
              }
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
            >
              <option value="ALL">ทุกหมวดยาง &amp; อะไหล่</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            {parts.length === 0 && (
              <button
                type="button"
                onClick={handleLoadStarter}
                className="px-3 py-1.5 rounded-lg border border-cyan-300 bg-cyan-50 text-[#195c72] text-xs font-bold hover:bg-cyan-100"
              >
                + โหลดชุดยาง/อะไหล่ตัวอย่าง
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowAddPart(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#195c72] hover:bg-[#134758] text-white text-xs font-bold"
            >
              <Plus className="h-4 w-4" />
              เพิ่มรายการเข้าคลัง
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-xs sm:text-sm text-left border-collapse">
            <thead className="bg-[#bfe3fb] text-slate-900 font-bold border-b border-sky-300">
              <tr className="divide-x divide-sky-200">
                <th className="px-3 py-2.5 whitespace-nowrap">รหัส (SKU)</th>
                <th className="px-3 py-2.5">ชื่อยาง / อะไหล่</th>
                <th className="px-3 py-2.5 whitespace-nowrap">หมวดหมู่</th>
                <th className="px-3 py-2.5 text-right whitespace-nowrap">คงเหลือ</th>
                <th className="px-3 py-2.5 text-right whitespace-nowrap">ขั้นต่ำ</th>
                <th className="px-3 py-2.5 text-right whitespace-nowrap">ราคา/หน่วย</th>
                <th className="px-3 py-2.5 text-right whitespace-nowrap">มูลค่ารวม</th>
                <th className="px-3 py-2.5 text-right whitespace-nowrap">รับเข้า / เบิกใส่รถ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredParts.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-10 text-center text-slate-400 text-sm"
                  >
                    ยังไม่มีรายการยางหรืออะไหล่ในคลัง — กด &ldquo;เพิ่มรายการเข้าคลัง&rdquo; หรือ &ldquo;โหลดชุดตัวอย่าง&rdquo; ด้านบนได้เลย
                  </td>
                </tr>
              ) : (
                filteredParts.map((p) => {
                  const isLow = Number(p.quantity) <= Number(p.minStock);
                  return (
                    <tr
                      key={p.id}
                      className={`hover:bg-slate-50/70 ${isLow ? "bg-rose-50/30" : ""}`}
                    >
                      <td className="px-3 py-2.5 font-mono font-bold text-[#195c72] whitespace-nowrap">
                        {p.sku}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-slate-900">{p.name}</div>
                        {p.location && (
                          <div className="text-[11px] text-slate-400">
                            ชั้นวาง: {p.location}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold">
                          {p.category}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap tabular-nums">
                        <span
                          className={`font-extrabold ${
                            isLow ? "text-rose-600" : "text-emerald-700"
                          }`}
                        >
                          {p.quantity} {p.unit}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap tabular-nums text-slate-500">
                        {p.minStock} {p.unit}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap tabular-nums text-slate-700">
                        ฿{formatMoney(p.unitPrice)}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap tabular-nums font-bold text-slate-900">
                        ฿{formatMoney(p.quantity * p.unitPrice)}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openMovement(p, "IN")}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                          >
                            <ArrowDownCircle className="h-3.5 w-3.5" />
                            รับเข้า
                          </button>
                          <button
                            type="button"
                            onClick={() => openMovement(p, "OUT")}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
                          >
                            <ArrowUpCircle className="h-3.5 w-3.5" />
                            เบิกใส่รถ
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteSparePart(p.id)}
                            className="p-1 text-slate-400 hover:text-rose-600"
                            title="ลบรายการ"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Movement Log Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <div className="text-sm font-bold text-slate-900">
            ประวัติเคลื่อนไหวคลังยาง &amp; อะไหล่ (Stock Movement Log)
          </div>
          {movements.length > 0 && (
            <button
              type="button"
              onClick={handleExportLogCsv}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#1976d2] hover:underline"
            >
              <Download className="h-3.5 w-3.5" /> EXPORT (.CSV)
            </button>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
              <tr>
                <th className="px-4 py-2.5 whitespace-nowrap">วันที่</th>
                <th className="px-4 py-2.5 whitespace-nowrap">ประเภท</th>
                <th className="px-4 py-2.5">รายการ</th>
                <th className="px-4 py-2.5 text-right whitespace-nowrap">จำนวน</th>
                <th className="px-4 py-2.5 text-right whitespace-nowrap">มูลค่า</th>
                <th className="px-4 py-2.5 whitespace-nowrap">เบิกใส่ทะเบียนรถ</th>
                <th className="px-4 py-2.5 whitespace-nowrap">ช่าง/ผู้ทำรายการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {movements.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    ยังไม่มีประวัติการรับเข้าหรือเบิกออก
                  </td>
                </tr>
              ) : (
                movements.slice(0, 30).map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 whitespace-nowrap text-slate-600">
                      {formatThaiDate(m.date)}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold ${
                          m.type === "IN"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {m.type === "IN" ? "รับเข้า (IN)" : "เบิกออก (OUT)"}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">
                      {m.partName}
                    </td>
                    <td className="px-4 py-2.5 text-right font-bold tabular-nums whitespace-nowrap">
                      {m.type === "IN" ? `+${m.qty}` : `-${m.qty}`}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">
                      ฿{formatMoney(m.totalAmount)}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap font-semibold text-[#195c72]">
                      {m.vehiclePlate || "—"}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap text-slate-600">
                      {m.byPerson || "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Part Modal */}
      {showAddPart && (
        <div
          className="fixed inset-0 z-[100] bg-slate-900/50 flex items-center justify-center p-4"
          onClick={() => setShowAddPart(false)}
        >
          <form
            onSubmit={handleCreatePart}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="font-bold text-slate-900 flex items-center gap-2">
                <Box className="h-4 w-4 text-[#195c72]" />
                เพิ่มยาง / อะไหล่เข้าคลัง
              </div>
              <button
                type="button"
                onClick={() => setShowAddPart(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    รหัสสินค้า (SKU)
                  </label>
                  <input
                    value={partForm.sku}
                    onChange={(e) =>
                      setPartForm((p) => ({ ...p, sku: e.target.value }))
                    }
                    placeholder="เช่น TIRE-11R225"
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    หมวดหมู่
                  </label>
                  <select
                    value={partForm.category}
                    onChange={(e) =>
                      setPartForm((p) => ({
                        ...p,
                        category: e.target.value as SparePartCategory,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ชื่อยาง / อะไหล่ *
                </label>
                <input
                  required
                  value={partForm.name}
                  onChange={(e) =>
                    setPartForm((p) => ({ ...p, name: e.target.value }))
                  }
                  placeholder="เช่น ยางเรเดียล 11R22.5 Bridgestone / กรองโซล่า"
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    จำนวนตั้งต้น
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={partForm.quantity}
                    onChange={(e) =>
                      setPartForm((p) => ({ ...p, quantity: Number(e.target.value) }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    จุดสั่งซื้อ (ขั้นต่ำ)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={partForm.minStock}
                    onChange={(e) =>
                      setPartForm((p) => ({ ...p, minStock: Number(e.target.value) }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    หน่วยนับ
                  </label>
                  <input
                    value={partForm.unit}
                    onChange={(e) =>
                      setPartForm((p) => ({ ...p, unit: e.target.value }))
                    }
                    placeholder="เส้น / ลูก / ชิ้น"
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ราคาต่อหน่วย (บาท)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={partForm.unitPrice || ""}
                    onChange={(e) =>
                      setPartForm((p) => ({ ...p, unitPrice: Number(e.target.value) }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ตำแหน่งชั้นวาง
                  </label>
                  <input
                    value={partForm.location}
                    onChange={(e) =>
                      setPartForm((p) => ({ ...p, location: e.target.value }))
                    }
                    placeholder="เช่น ชั้นยาง A1"
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
              </div>
            </div>
            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddPart(false)}
                className="px-4 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-[#195c72] text-white text-xs font-bold"
              >
                บันทึกรายการ
              </button>
            </div>
          </form>
        </div>
      )}

      {/* IN / OUT Movement Modal */}
      {moveTarget && (
        <div
          className="fixed inset-0 z-[100] bg-slate-900/50 flex items-center justify-center p-4"
          onClick={() => setMoveTarget(null)}
        >
          <form
            onSubmit={handleRecordMovement}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="font-bold text-slate-900 text-sm">
                {moveTarget.type === "IN"
                  ? `รับเข้าคลัง: ${moveTarget.part.name}`
                  : `เบิกใส่รถ: ${moveTarget.part.name}`}
              </div>
              <button
                type="button"
                onClick={() => setMoveTarget(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    วันที่
                  </label>
                  <input
                    type="date"
                    value={moveForm.date}
                    onChange={(e) =>
                      setMoveForm((p) => ({ ...p, date: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    จำนวน ({moveTarget.part.unit}) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={moveForm.qty}
                    onChange={(e) =>
                      setMoveForm((p) => ({ ...p, qty: Number(e.target.value) }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
              </div>

              {moveTarget.type === "OUT" && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    เบิกไปใส่ทะเบียนรถ *
                  </label>
                  <select
                    required
                    value={moveForm.vehicleId}
                    onChange={(e) =>
                      setMoveForm((p) => ({ ...p, vehicleId: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  >
                    <option value="">— เลือกรถ —</option>
                    {state.masters.vehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.plateNo || v.name} ({v.vehicleType || "หัวลาก"})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ราคาต่อหน่วย (บาท)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={moveForm.unitPrice}
                    onChange={(e) =>
                      setMoveForm((p) => ({
                        ...p,
                        unitPrice: Number(e.target.value),
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ช่างผู้เบิก / ผู้รับเข้า
                  </label>
                  <input
                    value={moveForm.byPerson}
                    onChange={(e) =>
                      setMoveForm((p) => ({ ...p, byPerson: e.target.value }))
                    }
                    placeholder="เช่น ช่างเอก"
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
              </div>

              {moveTarget.type === "OUT" && (
                <label className="flex items-center gap-2 text-xs font-semibold text-[#195c72] bg-cyan-50 border border-cyan-200 rounded-lg p-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={moveForm.alsoLogMaintenance}
                    onChange={(e) =>
                      setMoveForm((p) => ({
                        ...p,
                        alsoLogMaintenance: e.target.checked,
                      }))
                    }
                  />
                  ลงประวัติซ่อม + หักต้นทุนในรายงานกำไรรายคันอัตโนมัติ (฿
                  {formatMoney(moveForm.qty * moveForm.unitPrice)})
                </label>
              )}
            </div>
            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMoveTarget(null)}
                className="px-4 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className={`px-4 py-1.5 rounded-lg text-white text-xs font-bold ${
                  moveTarget.type === "IN"
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : "bg-amber-600 hover:bg-amber-700"
                }`}
              >
                ยืนยัน{moveTarget.type === "IN" ? "รับเข้าคลัง" : "เบิกใส่รถ"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
