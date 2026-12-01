"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Save,
  Trash2,
  Edit3,
  X,
  Search,
  Truck,
  Printer,
  AlertTriangle,
  MapPin,
  Wrench,
  FileText,
  Zap,
  ShieldCheck,
} from "lucide-react";
import { useTMS } from "./TMSProvider";
import {
  COMMON_TIRE_SIZES,
  generateTirePositions,
  TRAILER_TYPES,
  VEHICLE_STATUSES,
  type MasterEntry,
  type TireRecord,
  type VehicleStatus,
} from "@/types/tms";
import { formatMoney, formatThaiDate, todayISO } from "@/lib/calculations";

function expiryStatus(
  dateStr?: string,
  now?: string
): { level: "expired" | "soon" | "ok"; daysLeft: number } | null {
  if (!dateStr || !now) return null;
  const target = new Date(dateStr.slice(0, 10) + "T12:00:00Z").getTime();
  const current = new Date(now.slice(0, 10) + "T12:00:00Z").getTime();
  if (Number.isNaN(target) || Number.isNaN(current)) return null;
  const daysLeft = Math.round((target - current) / (24 * 60 * 60 * 1000));
  if (daysLeft < 0) return { level: "expired", daysLeft };
  if (daysLeft <= 45) return { level: "soon", daysLeft };
  return { level: "ok", daysLeft };
}

const EMPTY_FORM = {
  fleetCode: "",
  name: "",
  vehicleType: "หัวลาก" as "หัวลาก" | "หางพ่วง",
  brandModel: "",
  chassisNo: "",
  engineNo: "",
  vehicleStatus: "พร้อมใช้งาน" as VehicleStatus,
  taxExpiry: "",
  inspection6mExpiry: "",
  insuranceExpiry: "",
  insuranceInfo: "",
  tireSpec: "10 ล้อ · 11R22.5",
  wheelCount: 10,
  tireSize: "11R22.5",
  tires: [] as TireRecord[],
  odometerKm: 0,
  nextServiceKm: 0,
  gpsId: "",
  fuelRateHeavy: 2.6,
  fuelRateLight: 3.4,
  hasGenset: false,
  trailerType: TRAILER_TYPES[0],
  supportedContainerSizes: "20' / 40' / 40' HC",
  twistLockCount: 12,
  tareWeightKg: 6200,
  currentLocation: "ลานจอดบริษัท",
  equipmentList: "",
  note: "",
};

type PrintPreviewTarget =
  | { mode: "filled"; vehicle: MasterEntry }
  | { mode: "blank"; vehicleType: "หัวลาก" | "หางพ่วง" };

export function VehiclesMasterView() {
  const {
    state,
    ready,
    saveMaster,
    deleteMaster,
    addVehicleMaintenance,
    deleteVehicleMaintenance,
  } = useTMS();
  const [now, setNow] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | "หัวลาก" | "หางพ่วง">("ALL");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<MasterEntry | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [preview, setPreview] = useState<PrintPreviewTarget | null>(null);
  const [maintVehicleId, setMaintVehicleId] = useState<string | null>(null);
  const [maintForm, setMaintForm] = useState({
    date: "",
    garage: "",
    description: "",
    cost: 0,
    odometerKm: 0,
  });

  useEffect(() => {
    setNow(todayISO());
  }, []);

  const vehicles = useMemo(
    () =>
      [...(state.masters.vehicles || [])].sort((a, b) =>
        (a.fleetCode || a.name).localeCompare(b.fleetCode || b.name, "th")
      ),
    [state.masters.vehicles]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return vehicles.filter((v) => {
      if (typeFilter !== "ALL" && v.vehicleType !== typeFilter) return false;
      if (!q) return true;
      const hay = [
        v.fleetCode,
        v.name,
        v.brandModel,
        v.chassisNo,
        v.engineNo,
        v.trailerType,
        v.currentLocation,
        v.gpsId,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [vehicles, typeFilter, query]);

  const kpis = useMemo(() => {
    const tractors = vehicles.filter((v) => v.vehicleType === "หัวลาก").length;
    const trailers = vehicles.filter((v) => v.vehicleType === "หางพ่วง").length;
    const dropped = vehicles.filter(
      (v) => v.vehicleStatus === "วาง Drop หน้างาน"
    ).length;
    let expiryAlerts = 0;
    for (const v of vehicles) {
      const t = expiryStatus(v.taxExpiry, now);
      const ins = expiryStatus(v.insuranceExpiry, now);
      const insp6m = expiryStatus(v.inspection6mExpiry, now);
      if (
        (t && t.level !== "ok") ||
        (ins && ins.level !== "ok") ||
        (insp6m && insp6m.level !== "ok")
      ) {
        expiryAlerts++;
      }
    }
    return { tractors, trailers, dropped, expiryAlerts };
  }, [vehicles, now]);

  const openNew = (defaultType: "หัวลาก" | "หางพ่วง" = "หัวลาก") => {
    setEditing(null);
    const countOfType = vehicles.filter((v) => v.vehicleType === defaultType).length;
    const prefix = defaultType === "หัวลาก" ? "TR" : "TL";
    const defaultWheels = defaultType === "หัวลาก" ? 10 : 12;
    setForm({
      ...EMPTY_FORM,
      vehicleType: defaultType,
      fleetCode: `${prefix}-${String(countOfType + 1).padStart(2, "0")}`,
      wheelCount: defaultWheels,
      tireSize: "11R22.5",
      tireSpec: `${defaultWheels} ล้อ · 11R22.5`,
      tires: generateTirePositions(defaultType, defaultWheels, "11R22.5"),
    });
    setShowForm(true);
  };

  const openEdit = (v: MasterEntry) => {
    setEditing(v);
    const defaultWheels =
      v.wheelCount || (v.vehicleType === "หางพ่วง" ? 12 : 10);
    const defaultSize = v.tireSize || "11R22.5";
    setForm({
      fleetCode: v.fleetCode || "",
      name: v.name || "",
      vehicleType: v.vehicleType || "หัวลาก",
      brandModel: v.brandModel || "",
      chassisNo: v.chassisNo || "",
      engineNo: v.engineNo || "",
      vehicleStatus: v.vehicleStatus || "พร้อมใช้งาน",
      taxExpiry: v.taxExpiry || "",
      inspection6mExpiry: v.inspection6mExpiry || "",
      insuranceExpiry: v.insuranceExpiry || "",
      insuranceInfo: v.insuranceInfo || "",
      tireSpec: v.tireSpec || `${defaultWheels} ล้อ · ${defaultSize}`,
      wheelCount: defaultWheels,
      tireSize: defaultSize,
      tires:
        v.tires && v.tires.length > 0
          ? v.tires
          : generateTirePositions(
              v.vehicleType || "หัวลาก",
              defaultWheels,
              defaultSize
            ),
      odometerKm: Number(v.odometerKm || 0),
      nextServiceKm: Number(v.nextServiceKm || 0),
      gpsId: v.gpsId || "",
      fuelRateHeavy: Number(v.fuelRateHeavy ?? 2.6),
      fuelRateLight: Number(v.fuelRateLight ?? 3.4),
      hasGenset: Boolean(v.hasGenset),
      trailerType: v.trailerType || TRAILER_TYPES[0],
      supportedContainerSizes: v.supportedContainerSizes || "20' / 40' / 40' HC",
      twistLockCount: Number(v.twistLockCount ?? 12),
      tareWeightKg: Number(v.tareWeightKg ?? 6200),
      currentLocation: v.currentLocation || "",
      equipmentList: v.equipmentList || "",
      note: v.note || "",
    });
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const wc = Number(form.wheelCount) || (form.vehicleType === "หางพ่วง" ? 12 : 10);
    const ts = form.tireSize.trim() || "11R22.5";
    saveMaster(
      "vehicles",
      {
        ...form,
        name: form.name.trim(),
        wheelCount: wc,
        tireSize: ts,
        tireSpec: `${wc} ล้อ · ${ts}`,
        tires: form.tires,
        odometerKm: Number(form.odometerKm) || 0,
        nextServiceKm: Number(form.nextServiceKm) || 0,
        fuelRateHeavy: Number(form.fuelRateHeavy) || 2.6,
        fuelRateLight: Number(form.fuelRateLight) || 3.4,
        twistLockCount: Number(form.twistLockCount) || 8,
        tareWeightKg: Number(form.tareWeightKg) || 0,
      },
      editing?.id
    );
    setShowForm(false);
    setEditing(null);
  };

  const updateTireCell = (
    idx: number,
    key: keyof TireRecord,
    value: string
  ) => {
    setForm((prev) => ({
      ...prev,
      tires: prev.tires.map((t, i) => (i === idx ? { ...t, [key]: value } : t)),
    }));
  };

  if (!ready) {
    return (
      <div className="py-16 text-center text-slate-500 text-sm">
        กำลังโหลดฐานข้อมูลรถหัวลากและหางพ่วง...
      </div>
    );
  }

  const inputCls =
    "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#195c72] focus:outline-none focus:ring-2 focus:ring-cyan-500/20";
  const labelCls = "block text-xs font-semibold text-slate-700 mb-1";

  // Build Printable A4 rows
  const buildPrintRows = (target: PrintPreviewTarget): Array<[string, string]> => {
    const isTractor =
      target.mode === "blank"
        ? target.vehicleType === "หัวลาก"
        : target.vehicle.vehicleType === "หัวลาก";
    const v = target.mode === "filled" ? target.vehicle : undefined;

    const common: Array<[string, string]> = [
      ["ประเภท / รหัสรถ", v ? `${v.vehicleType} (${v.fleetCode || "—"})` : isTractor ? "รถหัวลาก (รหัส: ................)" : "หางพ่วง (รหัส: ................)"],
      ["ทะเบียนรถ", v?.name || ""],
      ["ยี่ห้อ / รุ่น", v?.brandModel || ""],
      ["เลขตัวถัง (Chassis No.)", v?.chassisNo || ""],
      ["สถานะปัจจุบัน / ตำแหน่งจอด", v ? `${v.vehicleStatus || "พร้อมใช้งาน"} · ${v.currentLocation || "—"}` : ""],
      ["จำนวนล้อ / ขนาดยาง", v?.tireSpec || ""],
      ["วันหมดอายุภาษี / พ.ร.บ.", v?.taxExpiry ? formatThaiDate(v.taxExpiry) : ""],
      ["รอบตรวจสภาพ 6 เดือน (ตรอ./ขนส่ง)", v?.inspection6mExpiry ? formatThaiDate(v.inspection6mExpiry) : ""],
      ["ประกันภัย / วันหมดอายุ", v ? `${v.insuranceInfo || "—"} ${v.insuranceExpiry ? `(หมด ${formatThaiDate(v.insuranceExpiry)})` : ""}` : ""],
    ];

    const specific: Array<[string, string]> = isTractor
      ? [
          ["เลขเครื่องยนต์ (Engine No.)", v?.engineNo || ""],
          ["รหัส GPS กรมขนส่ง", v?.gpsId || ""],
          ["เลขไมล์ล่าสุด / รอบเช็กระยะถัดไป", v ? `${(v.odometerKm || 0).toLocaleString()} กม. / รอบถัดไป ${(v.nextServiceKm || 0).toLocaleString()} กม.` : ""],
          ["เรทน้ำมันมาตรฐาน (หนัก / เบา)", v ? `ตู้หนัก ${v.fuelRateHeavy ?? 2.6} กม./ลิตร · ตู้เบา ${v.fuelRateLight ?? 3.4} กม./ลิตร` : ""],
          ["ชุดปั่นไฟ / ปลั๊กตู้เย็น (Genset)", v ? (v.hasGenset ? "มี (รองรับตู้เย็น Reefer)" : "ไม่มี") : "[ ] มี   [ ] ไม่มี"],
        ]
      : [
          ["ประเภทหางพ่วง", v?.trailerType || ""],
          ["ขนาดตู้ที่รองรับ", v?.supportedContainerSizes || ""],
          ["จำนวนตัวล็อกตู้ (Twist Lock)", v?.twistLockCount ? `${v.twistLockCount} ตัว` : ""],
          ["น้ำหนักตัวหาง (Tare Weight)", v?.tareWeightKg ? `${v.tareWeightKg.toLocaleString()} กก.` : ""],
        ];

    return [
      ...common,
      ...specific,
      ["อุปกรณ์ประจำรถ / หาง", v?.equipmentList || ""],
      ["หมายเหตุเพิ่มเติม", v?.note || ""],
    ];
  };

  const inspectionChecklist = (isTractor: boolean) =>
    isTractor
      ? [
          "สภาพยางทั้ง 10 ล้อ + ยางอะไหล่ & น็อตล้อ",
          "ระบบเบรก ลมเบรก & สายลมต่อหางพ่วง",
          "ไฟหน้า ไฟท้าย ไฟเลี้ยว ไฟราวข้าง & แผ่นสะท้อนแสง",
          "ระดับน้ำมันเครื่อง น้ำหล่อเย็น & แบตเตอรี่",
          "จานลาก (Fifth Wheel) & สลักล็อกปลอดภัย",
          "เครื่องรูดใบขับขี่ GPS กรมขนส่ง & กล้องหน้ารถ",
          "ถังดับเพลิง, แม่แรง, บล็อกถอดล้อ & กรวยยาง",
        ]
      : [
          "สภาพยางทั้ง 12 ล้อ + ยางอะไหล่ & น็อตล้อ",
          "ตัวล็อกตู้ Twist Lock ครบทุกจุด ไม่คดงอ/ไม่แตก",
          "ขาค้ำยัน (Landing Gear) หมุนขึ้น-ลงปกติ",
          "ระบบเบรกหาง, หม้อลม & สายลมเชื่อมต่อหัวลาก",
          "ไฟท้าย, ไฟเบรก, ไฟเลี้ยว & แถบสะท้อนแสงท้ายหาง",
          "โครงสร้างแชสซี/ก้างปลา/พื้นหาง ไม่มีรอยร้าว",
          "สลักคิงพิน (Kingpin) & แผ่นป้ายทะเบียนชัดเจน",
        ];

  return (
    <div className="space-y-5">
      {/* Main Interactive UI (Hidden when printing the A4 Preview Modal) */}
      <div className={preview ? "no-print space-y-5" : "space-y-5"}>
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              ฐานข้อมูลรถหัวลาก & หางพ่วง (Fleet Master)
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              ทะเบียนรถ สเปกหางพ่วง ภาษี/ประกัน ไมล์เช็กระยะ ตำแหน่ง Drop พร้อมพรีวิวพิมพ์ A4 & ฟอร์มเปล่าตรวจรถหน้าลาน
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setPreview({ mode: "blank", vehicleType: "หัวลาก" })}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold"
            >
              <FileText className="h-4 w-4 text-cyan-700" />
              ฟอร์มเปล่าเช็กหัวลาก (A4)
            </button>
            <button
              type="button"
              onClick={() => setPreview({ mode: "blank", vehicleType: "หางพ่วง" })}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold"
            >
              <FileText className="h-4 w-4 text-indigo-700" />
              ฟอร์มเปล่าเช็กหางพ่วง (A4)
            </button>
            <button
              type="button"
              onClick={() => openNew(typeFilter === "หางพ่วง" ? "หางพ่วง" : "หัวลาก")}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#195c72] hover:bg-[#134758] text-white text-sm font-semibold shadow-sm"
            >
              <Plus className="h-4 w-4" />
              เพิ่มรถ / หางพ่วง
            </button>
          </div>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>รถหัวลากทั้งหมด</span>
              <Truck className="h-4 w-4 text-cyan-700" />
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1">
              {kpis.tractors}{" "}
              <span className="text-xs font-normal text-slate-500">คัน</span>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>หางพ่วงทั้งหมด</span>
              <Wrench className="h-4 w-4 text-indigo-600" />
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1">
              {kpis.trailers}{" "}
              <span className="text-xs font-normal text-slate-500">หาง</span>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>หางวาง Drop หน้างาน</span>
              <MapPin className="h-4 w-4 text-amber-600" />
            </div>
            <div className="text-2xl font-bold text-amber-700 mt-1">
              {kpis.dropped}{" "}
              <span className="text-xs font-normal text-slate-500">หาง</span>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>ภาษี / ประกันใกล้หมด (45 วัน)</span>
              <AlertTriangle className="h-4 w-4 text-rose-600" />
            </div>
            <div
              className={`text-2xl font-bold mt-1 ${
                kpis.expiryAlerts > 0 ? "text-rose-700" : "text-slate-900"
              }`}
            >
              {kpis.expiryAlerts}{" "}
              <span className="text-xs font-normal text-slate-500">คัน</span>
            </div>
          </div>
        </div>

        {/* Add / Edit Form */}
        {showForm && (
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-2xl border border-cyan-200 p-5 md:p-6 shadow-sm space-y-5"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-slate-900">
                {editing
                  ? `แก้ไขข้อมูล${editing.vehicleType} — ${editing.name}`
                  : `เพิ่ม${form.vehicleType}ใหม่`}
              </h2>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className={labelCls}>ประเภท *</label>
                <select
                  className={inputCls}
                  value={form.vehicleType}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      vehicleType: e.target.value as "หัวลาก" | "หางพ่วง",
                    }))
                  }
                >
                  <option value="หัวลาก">รถหัวลาก (Tractor)</option>
                  <option value="หางพ่วง">หางพ่วง (Trailer)</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>รหัสรถ / เบอร์ข้างรถ</label>
                <input
                  className={inputCls}
                  value={form.fleetCode}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, fleetCode: e.target.value }))
                  }
                  placeholder={form.vehicleType === "หัวลาก" ? "TR-01" : "TL-01"}
                />
              </div>
              <div>
                <label className={labelCls}>ทะเบียนรถ *</label>
                <input
                  required
                  className={inputCls}
                  value={form.name}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, name: e.target.value }))
                  }
                  placeholder="เช่น 70-1234 ชลบุรี"
                />
              </div>
              <div>
                <label className={labelCls}>ยี่ห้อ / รุ่น</label>
                <input
                  className={inputCls}
                  value={form.brandModel}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, brandModel: e.target.value }))
                  }
                  placeholder={
                    form.vehicleType === "หัวลาก"
                      ? "HINO 700 344HP"
                      : "พนัส แอสเซมบลีย์ 3 เพลา"
                  }
                />
              </div>
              <div>
                <label className={labelCls}>เลขตัวถัง (Chassis No.)</label>
                <input
                  className={inputCls}
                  value={form.chassisNo}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, chassisNo: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>สถานะรถ / หาง</label>
                <select
                  className={inputCls}
                  value={form.vehicleStatus}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      vehicleStatus: e.target.value as VehicleStatus,
                    }))
                  }
                >
                  {VEHICLE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelCls}>จำนวนล้อ</label>
                <select
                  className={inputCls}
                  value={form.wheelCount}
                  onChange={(e) => {
                    const wc = Number(e.target.value);
                    setForm((p) => ({
                      ...p,
                      wheelCount: wc,
                      tireSpec: `${wc} ล้อ · ${p.tireSize}`,
                    }));
                  }}
                >
                  <option value={6}>6 ล้อ (+ ยางอะไหล่ 1)</option>
                  <option value={8}>8 ล้อ / หาง 2 เพลา (+ อะไหล่ 1)</option>
                  <option value={10}>10 ล้อ / หัวลาก (+ ยางอะไหล่ 1)</option>
                  <option value={12}>12 ล้อ / หาง 3 เพลา (+ อะไหล่ 1)</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>ขนาดยางมาตรฐาน</label>
                <input
                  list="common-tire-sizes"
                  className={inputCls}
                  value={form.tireSize}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      tireSize: e.target.value,
                      tireSpec: `${p.wheelCount} ล้อ · ${e.target.value}`,
                    }))
                  }
                  placeholder="เช่น 11R22.5, 295/80R22.5"
                />
                <datalist id="common-tire-sizes">
                  {COMMON_TIRE_SIZES.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className={labelCls}>วันหมดอายุภาษี / พ.ร.บ.</label>
                <input
                  type="date"
                  className={inputCls}
                  value={form.taxExpiry}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, taxExpiry: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>ครบกำหนดตรวจสภาพ 6 เดือน (กรมขนส่ง)</label>
                <input
                  type="date"
                  className={inputCls}
                  value={form.inspection6mExpiry}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      inspection6mExpiry: e.target.value,
                    }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>วันหมดอายุประกันภัย</label>
                <input
                  type="date"
                  className={inputCls}
                  value={form.insuranceExpiry}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, insuranceExpiry: e.target.value }))
                  }
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className={labelCls}>บริษัทประกันภัย & ชั้นประกัน</label>
                <input
                  className={inputCls}
                  value={form.insuranceInfo}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, insuranceInfo: e.target.value }))
                  }
                  placeholder="เช่น วิริยะประกันภัย ชั้น 1"
                />
              </div>
            </div>

            {/* Type-specific section */}
            {form.vehicleType === "หัวลาก" ? (
              <div className="pt-3 border-t border-slate-100 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#195c72]">
                  ข้อมูลเฉพาะรถหัวลาก (เครื่องยนต์ • GPS • เรทน้ำมัน)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className={labelCls}>เลขเครื่องยนต์</label>
                    <input
                      className={inputCls}
                      value={form.engineNo}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, engineNo: e.target.value }))
                      }
                    />
                  </div>
                  <div>
                    <label className={labelCls}>รหัส GPS กรมขนส่ง</label>
                    <input
                      className={inputCls}
                      value={form.gpsId}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, gpsId: e.target.value }))
                      }
                    />
                  </div>
                  <div className="flex items-end pb-2">
                    <label className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.hasGenset}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, hasGenset: e.target.checked }))
                        }
                        className="h-4 w-4 rounded border-slate-300"
                      />
                      มีชุดปั่นไฟ/ปลั๊กตู้เย็น (Reefer Genset)
                    </label>
                  </div>
                  <div>
                    <label className={labelCls}>เลขไมล์ล่าสุด (กม.)</label>
                    <input
                      type="number"
                      min={0}
                      className={inputCls}
                      value={form.odometerKm}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          odometerKm: Number(e.target.value),
                        }))
                      }
                    />
                  </div>
                  <div>
                    <label className={labelCls}>รอบเช็กระยะถัดไป (กม.)</label>
                    <input
                      type="number"
                      min={0}
                      className={inputCls}
                      value={form.nextServiceKm}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          nextServiceKm: Number(e.target.value),
                        }))
                      }
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className={labelCls}>เรทตู้หนัก (กม./ล.)</label>
                      <input
                        type="number"
                        step="0.1"
                        className={inputCls}
                        value={form.fuelRateHeavy}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            fuelRateHeavy: Number(e.target.value),
                          }))
                        }
                      />
                    </div>
                    <div>
                      <label className={labelCls}>เรทตู้เบา (กม./ล.)</label>
                      <input
                        type="number"
                        step="0.1"
                        className={inputCls}
                        value={form.fuelRateLight}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            fuelRateLight: Number(e.target.value),
                          }))
                        }
                      />
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="pt-3 border-t border-slate-100 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                  ข้อมูลเฉพาะหางพ่วง (สเปกหาง • Twist Lock • น้ำหนักตัวหาง)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="sm:col-span-2">
                    <label className={labelCls}>ประเภทหางพ่วง</label>
                    <select
                      className={inputCls}
                      value={form.trailerType}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, trailerType: e.target.value }))
                      }
                    >
                      {TRAILER_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>จำนวน Twist Lock (ตัว)</label>
                    <input
                      type="number"
                      min={0}
                      className={inputCls}
                      value={form.twistLockCount}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          twistLockCount: Number(e.target.value),
                        }))
                      }
                    />
                  </div>
                  <div>
                    <label className={labelCls}>น้ำหนักตัวหาง (กก.)</label>
                    <input
                      type="number"
                      min={0}
                      className={inputCls}
                      value={form.tareWeightKg}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          tareWeightKg: Number(e.target.value),
                        }))
                      }
                    />
                  </div>
                  <div className="sm:col-span-2 lg:col-span-4">
                    <label className={labelCls}>ขนาดตู้ที่รองรับ</label>
                    <input
                      className={inputCls}
                      value={form.supportedContainerSizes}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          supportedContainerSizes: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Per-Wheel Tire Registry Table */}
            <div className="pt-3 border-t border-slate-100 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#195c72]">
                  ทะเบียนยางรายตำแหน่งล้อ ({form.tires.length} เส้น รวมยางอะไหล่)
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      tires: generateTirePositions(
                        p.vehicleType,
                        p.wheelCount,
                        p.tireSize || "11R22.5"
                      ),
                    }))
                  }
                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700"
                >
                  รีเซ็ต / สร้างตำแหน่งล้อตามจำนวนล้อ ({form.wheelCount} ล้อ)
                </button>
              </div>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-2.5 py-2 w-48">ตำแหน่งล้อ</th>
                      <th className="px-2.5 py-2">เบอร์ยาง / Serial</th>
                      <th className="px-2.5 py-2">ยี่ห้อยาง</th>
                      <th className="px-2.5 py-2 w-28">ขนาดยาง</th>
                      <th className="px-2.5 py-2 w-32">วันที่ใส่ยาง</th>
                      <th className="px-2.5 py-2 w-36">สภาพดอกยาง</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {form.tires.map((t, idx) => (
                      <tr key={idx}>
                        <td className="px-2.5 py-1.5 font-semibold text-slate-700">
                          {t.position}
                        </td>
                        <td className="px-2 py-1">
                          <input
                            className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                            value={t.serialNo}
                            onChange={(e) =>
                              updateTireCell(idx, "serialNo", e.target.value)
                            }
                            placeholder="เช่น BS-2601-01"
                          />
                        </td>
                        <td className="px-2 py-1">
                          <input
                            className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                            value={t.brand}
                            onChange={(e) =>
                              updateTireCell(idx, "brand", e.target.value)
                            }
                            placeholder="Bridgestone / Otani"
                          />
                        </td>
                        <td className="px-2 py-1">
                          <input
                            className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                            value={t.size}
                            onChange={(e) =>
                              updateTireCell(idx, "size", e.target.value)
                            }
                          />
                        </td>
                        <td className="px-2 py-1">
                          <input
                            type="date"
                            className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                            value={t.installedDate || ""}
                            onChange={(e) =>
                              updateTireCell(
                                idx,
                                "installedDate",
                                e.target.value
                              )
                            }
                          />
                        </td>
                        <td className="px-2 py-1">
                          <select
                            className="w-full rounded border border-slate-300 px-2 py-1 text-xs bg-white"
                            value={t.condition || "ดี"}
                            onChange={(e) =>
                              updateTireCell(idx, "condition", e.target.value)
                            }
                          >
                            <option value="ดี">ดี</option>
                            <option value="พอใช้">พอใช้</option>
                            <option value="ใกล้หมด/ควรเปลี่ยน">
                              ใกล้หมด/ควรเปลี่ยน
                            </option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Location & Equipment */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
              <div>
                <label className={labelCls}>ตำแหน่งจอด / จุดวาง Drop ปัจจุบัน</label>
                <input
                  className={inputCls}
                  value={form.currentLocation}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, currentLocation: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>หมายเหตุ</label>
                <input
                  className={inputCls}
                  value={form.note}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, note: e.target.value }))
                  }
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>อุปกรณ์ประจำรถ / หาง (แม่แรง, สายรัด, ถังดับเพลิง, ผ้าใบ)</label>
                <textarea
                  rows={2}
                  className={inputCls}
                  value={form.equipmentList}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, equipmentList: e.target.value }))
                  }
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#195c72] hover:bg-[#134758] text-white text-sm font-semibold"
              >
                <Save className="h-4 w-4" />
                บันทึกข้อมูลรถ / หาง
              </button>
            </div>
          </form>
        )}

        {/* Filter & Search */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ค้นหาทะเบียนรถ, รหัสรถ, ยี่ห้อ/รุ่น, เลขตัวถัง, ตำแหน่งจอด..."
              className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 focus:border-[#195c72] focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
            />
          </div>
          <div className="flex items-center gap-1.5">
            {(
              [
                ["ALL", "ทั้งหมด"],
                ["หัวลาก", "รถหัวลาก"],
                ["หางพ่วง", "หางพ่วง"],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setTypeFilter(val)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                  typeFilter === val
                    ? "bg-[#195c72] text-white border-[#195c72]"
                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Vehicle / Trailer Cards */}
        <div className="space-y-3">
          {filtered.map((v) => {
            const isTractor = v.vehicleType === "หัวลาก";
            const taxExp = expiryStatus(v.taxExpiry, now);
            const insp6mExp = expiryStatus(v.inspection6mExpiry, now);
            const insExp = expiryStatus(v.insuranceExpiry, now);
            const st = v.vehicleStatus || "พร้อมใช้งาน";

            return (
              <div
                key={v.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:border-slate-300 transition-all space-y-3"
              >
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-bold border ${
                        isTractor
                          ? "bg-cyan-50 text-cyan-800 border-cyan-200"
                          : "bg-indigo-50 text-indigo-800 border-indigo-200"
                      }`}
                    >
                      {v.vehicleType} {v.fleetCode ? `· ${v.fleetCode}` : ""}
                    </span>
                    <h3 className="text-base font-bold text-slate-900">
                      {v.name}
                    </h3>
                    {v.brandModel && (
                      <span className="text-xs text-slate-500">
                        ({v.brandModel})
                      </span>
                    )}
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                        st === "พร้อมใช้งาน"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : st === "วาง Drop หน้างาน"
                          ? "bg-amber-50 text-amber-800 border-amber-200"
                          : st === "กำลังวิ่ง"
                          ? "bg-sky-50 text-sky-700 border-sky-200"
                          : "bg-rose-50 text-rose-700 border-rose-200"
                      }`}
                    >
                      {st}
                    </span>
                    {v.hasGenset && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-200">
                        <Zap className="h-3 w-3" />
                        Genset ตู้เย็น
                      </span>
                    )}
                    {taxExp && taxExp.level !== "ok" && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
                        <AlertTriangle className="h-3 w-3" />
                        {taxExp.level === "expired"
                          ? "ภาษี/พ.ร.บ. หมดอายุ!"
                          : `ภาษีหมดใน ${taxExp.daysLeft} วัน`}
                      </span>
                    )}
                    {insp6mExp && insp6mExp.level !== "ok" && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-orange-100 text-orange-800 border border-orange-300">
                        <AlertTriangle className="h-3 w-3" />
                        {insp6mExp.level === "expired"
                          ? "เลยรอบตรวจสภาพ 6 เดือน!"
                          : `ตรวจสภาพ 6 ด. ใน ${insp6mExp.daysLeft} วัน`}
                      </span>
                    )}
                    {insExp && insExp.level !== "ok" && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-300">
                        <AlertTriangle className="h-3 w-3" />
                        {insExp.level === "expired"
                          ? "ประกันหมดอายุ!"
                          : `ประกันหมดใน ${insExp.daysLeft} วัน`}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        if (maintVehicleId === v.id) {
                          setMaintVehicleId(null);
                        } else {
                          setMaintVehicleId(v.id);
                          setMaintForm({
                            date: now || todayISO(),
                            garage: "",
                            description: "",
                            cost: 0,
                            odometerKm: v.odometerKm || 0,
                          });
                        }
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold ${
                        maintVehicleId === v.id
                          ? "bg-amber-600 text-white border-amber-600"
                          : "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
                      }`}
                    >
                      <Wrench className="h-3.5 w-3.5" />
                      ประวัติซ่อม ({(v.maintenanceLogs || []).length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreview({ mode: "filled", vehicle: v })}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      พรีวิว / พิมพ์ A4
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(v)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      แก้ไข
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`ต้องการลบ "${v.name}" ใช่ไหม?`)) {
                          deleteMaster("vehicles", v.id);
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      ลบ
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-slate-600 pt-2 border-t border-slate-100">
                  <div className="space-y-1">
                    <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                      <Truck className="h-3.5 w-3.5 text-cyan-700" />
                      สเปก & ตำแหน่งปัจจุบัน
                    </div>
                    <div>
                      ยาง/ล้อ: <strong>{v.tireSpec || "—"}</strong>
                      {v.tires && v.tires.length > 0 && (
                        <span className="ml-1.5 text-[11px] text-cyan-700">
                          (บันทึกเบอร์ยาง{" "}
                          {v.tires.filter((t) => t.serialNo).length}/
                          {v.tires.length} เส้น)
                        </span>
                      )}
                    </div>
                    {v.tires &&
                      v.tires.some(
                        (t) => t.condition === "ใกล้หมด/ควรเปลี่ยน"
                      ) && (
                        <div className="text-[11px] font-semibold text-rose-600">
                          ⚠ มียางใกล้หมด{" "}
                          {
                            v.tires.filter(
                              (t) => t.condition === "ใกล้หมด/ควรเปลี่ยน"
                            ).length
                          }{" "}
                          เส้น
                        </div>
                      )}
                    {isTractor ? (
                      <div>
                        เรทน้ำมัน: หนัก {v.fuelRateHeavy ?? 2.6} / เบา{" "}
                        {v.fuelRateLight ?? 3.4} กม./ล.
                      </div>
                    ) : (
                      <div>
                        {v.trailerType || "—"} · Twist Lock{" "}
                        {v.twistLockCount || "—"} ตัว
                      </div>
                    )}
                    <div>ตำแหน่ง: <strong>{v.currentLocation || "—"}</strong></div>
                  </div>

                  <div className="space-y-1">
                    <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                      <ShieldCheck className="h-3.5 w-3.5 text-cyan-700" />
                      ทะเบียน • ภาษี • ประกันภัย
                    </div>
                    <div>ตัวถัง: {v.chassisNo || "—"}</div>
                    <div>ภาษี/พ.ร.บ.: {formatThaiDate(v.taxExpiry)}</div>
                    <div>ตรวจสภาพ 6 ด.: {formatThaiDate(v.inspection6mExpiry)}</div>
                    <div>
                      ประกัน: {v.insuranceInfo || "—"}{" "}
                      {v.insuranceExpiry && `(${formatThaiDate(v.insuranceExpiry)})`}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                      <Wrench className="h-3.5 w-3.5 text-cyan-700" />
                      {isTractor ? "ไมล์เช็กระยะ & GPS" : "รองรับตู้ & น้ำหนักหาง"}
                    </div>
                    {isTractor ? (
                      <>
                        <div>
                          ไมล์: {(v.odometerKm || 0).toLocaleString()} กม. (เช็กรอบ{" "}
                          {(v.nextServiceKm || 0).toLocaleString()} กม.)
                        </div>
                        <div>GPS: {v.gpsId || "—"}</div>
                      </>
                    ) : (
                      <>
                        <div>รองรับตู้: {v.supportedContainerSizes || "—"}</div>
                        <div>
                          น้ำหนักตัวหาง:{" "}
                          {v.tareWeightKg
                            ? `${v.tareWeightKg.toLocaleString()} กก.`
                            : "—"}
                        </div>
                      </>
                    )}
                    {v.equipmentList && (
                      <div className="truncate">อุปกรณ์: {v.equipmentList}</div>
                    )}
                    {(v.maintenanceLogs || []).length > 0 && (
                      <div className="text-amber-700 font-semibold">
                        ค่าซ่อมสะสม:{" "}
                        {formatMoney(
                          (v.maintenanceLogs || []).reduce(
                            (s, m) => s + Number(m.cost || 0),
                            0
                          )
                        )}{" "}
                        ({(v.maintenanceLogs || []).length} ครั้ง)
                      </div>
                    )}
                  </div>
                </div>

                {/* Expandable Maintenance History Panel */}
                {maintVehicleId === v.id && (
                  <div className="pt-3 border-t border-amber-200 bg-amber-50/40 -mx-5 -mb-5 px-5 py-4 rounded-b-2xl space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <h4 className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                        <Wrench className="h-4 w-4 text-amber-700" />
                        ประวัติการซ่อมบำรุง & เปลี่ยนอะไหล่ — {v.name}
                      </h4>
                      <span className="text-xs font-bold text-amber-800">
                        รวมค่าซ่อมสะสม:{" "}
                        {formatMoney(
                          (v.maintenanceLogs || []).reduce(
                            (s, m) => s + Number(m.cost || 0),
                            0
                          )
                        )}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2 bg-white p-3 rounded-xl border border-amber-200">
                      <input
                        type="date"
                        value={maintForm.date}
                        onChange={(e) =>
                          setMaintForm((p) => ({ ...p, date: e.target.value }))
                        }
                        className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        value={maintForm.garage}
                        onChange={(e) =>
                          setMaintForm((p) => ({ ...p, garage: e.target.value }))
                        }
                        placeholder="ชื่ออู่ / ศูนย์บริการ"
                        className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        value={maintForm.description}
                        onChange={(e) =>
                          setMaintForm((p) => ({
                            ...p,
                            description: e.target.value,
                          }))
                        }
                        placeholder="รายการซ่อม เช่น ถ่ายน้ำมันเครื่อง, เปลี่ยนผ้าเบรก..."
                        className="sm:col-span-2 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="number"
                        min={0}
                        value={maintForm.cost || ""}
                        onChange={(e) =>
                          setMaintForm((p) => ({
                            ...p,
                            cost: Number(e.target.value),
                          }))
                        }
                        placeholder="ค่าซ่อม (บาท)"
                        className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!maintForm.description.trim()) return;
                          addVehicleMaintenance(v.id, {
                            date: maintForm.date || now || todayISO(),
                            garage: maintForm.garage.trim() || "อู่นอก / ซ่อมเอง",
                            description: maintForm.description.trim(),
                            cost: Number(maintForm.cost) || 0,
                            odometerKm: Number(maintForm.odometerKm) || undefined,
                          });
                          setMaintForm((p) => ({
                            ...p,
                            garage: "",
                            description: "",
                            cost: 0,
                          }));
                        }}
                        className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        บันทึกซ่อม
                      </button>
                    </div>

                    {(v.maintenanceLogs || []).length === 0 ? (
                      <div className="text-xs text-slate-500 text-center py-3">
                        ยังไม่มีประวัติการซ่อมบำรุงของคันนี้
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {(v.maintenanceLogs || []).map((log) => (
                          <div
                            key={log.id}
                            className="flex items-center justify-between gap-2 bg-white rounded-lg border border-amber-100 px-3 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <span className="font-mono text-[11px] text-slate-500 mr-2">
                                {formatThaiDate(log.date)}
                              </span>
                              <span className="font-bold text-slate-900">
                                {log.description}
                              </span>
                              <span className="text-slate-500 ml-2">
                                • {log.garage}
                                {log.odometerKm
                                  ? ` (ไมล์ ${log.odometerKm.toLocaleString()} กม.)`
                                  : ""}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="font-bold text-amber-800">
                                {formatMoney(log.cost)}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  deleteVehicleMaintenance(v.id, log.id)
                                }
                                className="p-1 text-slate-400 hover:text-rose-600"
                                title="ลบรายการ"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* A4 Print Preview Modal (Visible on Screen & Cleanly Formatted on Print) */}
      {preview && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 print:static print:bg-white print:p-0 print:block">
          <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden print:max-w-none print:max-h-none print:shadow-none print:rounded-none">
            <div className="no-print px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50">
              <div className="font-bold text-slate-900 text-sm">
                {preview.mode === "blank"
                  ? `พรีวิวแบบฟอร์มเปล่าเก็บข้อมูล${preview.vehicleType} (A4)`
                  : `พรีวิวใบประวัติและตรวจเช็ก${preview.vehicle.vehicleType} — ${preview.vehicle.name}`}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#195c72] hover:bg-[#134758] text-white text-xs font-semibold"
                >
                  <Printer className="h-4 w-4" />
                  สั่งพิมพ์ A4 / PDF
                </button>
                <button
                  type="button"
                  onClick={() => setPreview(null)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="p-6 md:p-8 overflow-y-auto print:p-0 print:overflow-visible">
              <div className="border-b-2 border-slate-900 pb-3 mb-5 flex items-end justify-between">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    {preview.mode === "blank"
                      ? `แบบฟอร์มเก็บข้อมูล & ตรวจเช็กสภาพ${preview.vehicleType} (หน้าลาน)`
                      : `ทะเบียนประวัติ & ใบตรวจเช็กสภาพ${preview.vehicle.vehicleType}`}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Truck TMS Pro · ใช้สำหรับตรวจเช็กหน้าลานและกรอกบันทึกเข้าสู่ระบบ
                  </p>
                </div>
                <div className="text-xs text-slate-600 text-right">
                  <div>วันที่ตรวจ: {preview.mode === "filled" ? formatThaiDate(now) : "....../....../.........."}</div>
                  {preview.mode === "filled" && preview.vehicle.fleetCode && (
                    <div className="font-mono font-bold">{preview.vehicle.fleetCode}</div>
                  )}
                </div>
              </div>

              {/* Spec Table */}
              <div className="space-y-2 mb-6">
                {buildPrintRows(preview).map(([label, val]) => (
                  <div
                    key={label}
                    className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-4 py-1.5 border-b border-slate-300 text-sm"
                  >
                    <span className="w-56 shrink-0 font-semibold text-slate-700">
                      {label}
                    </span>
                    <span className="flex-1 text-slate-900">
                      {val || "........................................................................"}
                    </span>
                  </div>
                ))}
              </div>

              {/* Tire Registry Table on A4 Print */}
              <div className="mb-6">
                <h3 className="text-sm font-bold text-slate-900 mb-2">
                  ทะเบียนเบอร์ยางรายล้อ (ครบทุกตำแหน่ง + ยางอะไหล่)
                </h3>
                <table className="w-full border-collapse border border-slate-800 text-[11px]">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-800">
                      <th className="p-1.5 text-left border-r border-slate-400">ตำแหน่งล้อ</th>
                      <th className="p-1.5 text-left border-r border-slate-400">เบอร์ยาง / Serial</th>
                      <th className="p-1.5 text-left border-r border-slate-400">ยี่ห้อ</th>
                      <th className="p-1.5 text-left border-r border-slate-400">ขนาดยาง</th>
                      <th className="p-1.5 text-center">สภาพดอกยาง</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-300">
                    {(preview.mode === "filled" &&
                    preview.vehicle.tires &&
                    preview.vehicle.tires.length > 0
                      ? preview.vehicle.tires
                      : generateTirePositions(
                          preview.mode === "blank"
                            ? preview.vehicleType
                            : preview.vehicle.vehicleType || "หัวลาก",
                          preview.mode === "blank"
                            ? preview.vehicleType === "หัวลาก"
                              ? 10
                              : 12
                            : preview.vehicle.wheelCount ||
                              (preview.vehicle.vehicleType === "หางพ่วง"
                                ? 12
                                : 10),
                          preview.mode === "filled"
                            ? preview.vehicle.tireSize || ""
                            : ""
                        )
                    ).map((t, i) => (
                      <tr key={i}>
                        <td className="p-1 border-r border-slate-300 font-semibold">
                          {t.position}
                        </td>
                        <td className="p-1 border-r border-slate-300">
                          {preview.mode === "filled" ? t.serialNo || "...................." : "...................."}
                        </td>
                        <td className="p-1 border-r border-slate-300">
                          {preview.mode === "filled" ? t.brand || "................" : "................"}
                        </td>
                        <td className="p-1 border-r border-slate-300">
                          {preview.mode === "filled" ? t.size || "............" : "............"}
                        </td>
                        <td className="p-1 text-center">
                          {preview.mode === "filled" && t.serialNo
                            ? t.condition || "ดี"
                            : "☐ ดี  ☐ พอใช้  ☐ เปลี่ยน"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Field Inspection Checklist */}
              <div className="mb-8">
                <h3 className="text-sm font-bold text-slate-900 mb-2.5">
                  รายการตรวจเช็กสภาพจริงหน้าลาน (ติ๊ก ✓ ปกติ / ✗ ต้องซ่อม)
                </h3>
                <div className="grid grid-cols-1 gap-1.5 text-xs">
                  {inspectionChecklist(
                    preview.mode === "blank"
                      ? preview.vehicleType === "หัวลาก"
                      : preview.vehicle.vehicleType === "หัวลาก"
                  ).map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between border-b border-slate-200 py-1.5"
                    >
                      <span>
                        {idx + 1}. {item}
                      </span>
                      <span className="shrink-0 font-mono text-slate-700 ml-3">
                        [ &nbsp; ] ปกติ &nbsp;&nbsp; [ &nbsp; ] ซ่อม/แก้ไข
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Signatures */}
              <div className="grid grid-cols-3 gap-6 pt-6 text-center text-xs text-slate-700">
                <div>
                  <div className="border-b border-slate-400 h-10 mb-1.5" />
                  ผู้ตรวจเช็กหน้าลาน / ช่าง
                </div>
                <div>
                  <div className="border-b border-slate-400 h-10 mb-1.5" />
                  พนักงานขับรถ / ผู้รับมอบ
                </div>
                <div>
                  <div className="border-b border-slate-400 h-10 mb-1.5" />
                  เจ้าหน้าที่บันทึกข้อมูลเข้าระบบ
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
