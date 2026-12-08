"use client";

import React, { useEffect, useState } from "react";
import {
  X,
  Clock,
  Truck,
  Building2,
  Trash2,
  CheckCircle2,
  Scale,
  AlertTriangle,
} from "lucide-react";
import {
  DISPATCH_FIVE_LEGS,
  type Booking,
  type ContainerTrip,
  type DispatchLegKey,
  type MasterEntry,
  type TripActualTimestamps,
  type TripLeg,
} from "@/types/tms";

export function getLegByKey(
  trip: ContainerTrip,
  legKey: DispatchLegKey
): TripLeg | undefined {
  return (trip.legs || []).find((l) => l.legKey === legKey);
}

export function countRecordedTimestamps(ts?: TripActualTimestamps): number {
  if (!ts) return 0;
  const keys: (keyof TripActualTimestamps)[] = [
    "pickupIn",
    "pickupOut",
    "factoryIn",
    "factoryOut",
    "returnIn",
    "returnOut",
    "completedAt",
  ];
  return keys.filter((k) => Boolean(ts[k])).length;
}

export function diffMinutes(start?: string, end?: string): number | null {
  if (!start || !end) return null;
  const a = new Date(start).getTime();
  const b = new Date(end).getTime();
  if (Number.isNaN(a) || Number.isNaN(b) || b < a) return null;
  return Math.round((b - a) / 60000);
}

export function formatDurationThai(mins: number | null): string {
  if (mins === null) return "—";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m} นาที`;
  return m > 0 ? `${h} ชม. ${m} น.` : `${h} ชม.`;
}

function nowLocalInputValue(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

interface FiveLegAssignModalProps {
  booking: Booking;
  trip: ContainerTrip;
  initialLegKey: DispatchLegKey;
  drivers: MasterEntry[];
  tractors: MasterEntry[];
  onClose: () => void;
  onSaveLeg: (
    bookingId: string,
    tripId: string,
    leg: Omit<TripLeg, "id">,
    existingLegId?: string,
    syncPrimaryDriver?: boolean
  ) => void;
  onDeleteLeg: (bookingId: string, tripId: string, legId: string) => void;
}

export function FiveLegAssignModal({
  booking,
  trip,
  initialLegKey,
  drivers,
  tractors,
  onClose,
  onSaveLeg,
  onDeleteLeg,
}: FiveLegAssignModalProps) {
  const [activeKey, setActiveKey] = useState<DispatchLegKey>(initialLegKey);
  const currentMeta =
    DISPATCH_FIVE_LEGS.find((x) => x.key === activeKey) ||
    DISPATCH_FIVE_LEGS[0];
  const existingLeg = getLegByKey(trip, activeKey);

  const [isSubcontract, setIsSubcontract] = useState(false);
  const [driverRef, setDriverRef] = useState("");
  const [driverName, setDriverName] = useState("");
  const [driverPhone, setDriverPhone] = useState("");
  const [subcontractName, setSubcontractName] = useState("");
  const [tractor, setTractor] = useState("");
  const [routeSegment, setRouteSegment] = useState("");
  const [driverFee, setDriverFee] = useState(500);
  const [allowance, setAllowance] = useState(0);
  const [note, setNote] = useState("");

  useEffect(() => {
    const leg = getLegByKey(trip, activeKey);
    const defaultSeg =
      activeKey === "pickup"
        ? `รับตู้ที่ ${booking.pickupYard || "ลานรับตู้"}`
        : activeKey === "parkPickup"
        ? "ลากพักลานรอเข้าโรงงาน"
        : activeKey === "deliver"
        ? `ส่ง/บรรจุที่ ${trip.loading || booking.customer}`
        : activeKey === "parkReturn"
        ? "ลากพักลานรอคืนท่า"
        : `คืนตู้ที่ ${booking.returnYard || "ลานคืนตู้"}`;

    if (leg) {
      setIsSubcontract(Boolean(leg.isSubcontract));
      setDriverRef(leg.driverRef || "");
      setDriverName(leg.driver || "");
      setDriverPhone(leg.driverPhone || "");
      setSubcontractName(leg.subcontractName || "");
      setTractor(leg.tractor || "");
      setRouteSegment(leg.routeSegment || defaultSeg);
      setDriverFee(Number(leg.driverFee) || 0);
      setAllowance(Number(leg.allowance) || 0);
      setNote(leg.note || "");
    } else {
      setIsSubcontract(false);
      setDriverRef("");
      setDriverName("");
      setDriverPhone("");
      setSubcontractName("");
      setTractor("");
      setRouteSegment(defaultSeg);
      setDriverFee(activeKey === "deliver" ? 800 : 400);
      setAllowance(0);
      setNote("");
    }
  }, [activeKey, trip, booking]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalDriver = isSubcontract
      ? subcontractName.trim() || driverName.trim()
      : driverName.trim();
    if (!finalDriver) return;

    const shouldSyncPrimary =
      !trip.driver && (activeKey === "pickup" || activeKey === "deliver");

    onSaveLeg(
      booking.id,
      trip.id,
      {
        legKey: activeKey,
        role: currentMeta.defaultRole,
        driverRef: isSubcontract ? undefined : driverRef || undefined,
        driver: finalDriver,
        driverPhone: driverPhone.trim() || undefined,
        tractor: tractor.trim() || undefined,
        isSubcontract,
        subcontractName: isSubcontract
          ? subcontractName.trim() || finalDriver
          : undefined,
        routeSegment: routeSegment.trim() || undefined,
        driverFee: Number(driverFee) || 0,
        allowance: Number(allowance) || 0,
        note: note.trim() || undefined,
      },
      existingLeg?.id,
      shouldSyncPrimary
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-xl w-full overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-2 bg-slate-50/70">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Truck className="h-4 w-4 text-[#195c72]" />
              จ่ายงานแยก 5 ขา · {booking.id} ({trip.number || "รอระบุเบอร์ตู้"})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              ลูกค้า: <strong className="text-slate-700">{booking.customer}</strong> · แยกผูกคนขับ/รถร่วมและค่าเที่ยวได้อิสระทุกขา
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 5-Leg Selector Strip */}
        <div className="px-5 pt-3 pb-2 border-b border-slate-100 bg-white">
          <div className="grid grid-cols-5 gap-1.5">
            {DISPATCH_FIVE_LEGS.map((legMeta) => {
              const assigned = getLegByKey(trip, legMeta.key);
              const isActive = activeKey === legMeta.key;
              return (
                <button
                  key={legMeta.key}
                  type="button"
                  onClick={() => setActiveKey(legMeta.key)}
                  className={`rounded-xl px-2 py-2 text-center border transition-all ${
                    isActive
                      ? "bg-[#195c72] text-white border-[#195c72] shadow-sm"
                      : assigned
                      ? "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
                      : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <div className="text-xs font-extrabold">{legMeta.label}</div>
                  <div
                    className={`text-[10px] truncate mt-0.5 ${
                      isActive
                        ? "text-cyan-100"
                        : assigned
                        ? "text-emerald-700 font-semibold"
                        : "text-slate-400"
                    }`}
                  >
                    {assigned ? assigned.driver : "ว่าง"}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="font-bold text-slate-900 text-sm">
              {currentMeta.fullLabel}
            </div>
            <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50">
              <button
                type="button"
                onClick={() => setIsSubcontract(false)}
                className={`px-2.5 py-1 rounded-md font-bold transition-colors ${
                  !isSubcontract
                    ? "bg-white text-[#195c72] shadow-sm"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                พขร. บริษัท
              </button>
              <button
                type="button"
                onClick={() => setIsSubcontract(true)}
                className={`px-2.5 py-1 rounded-md font-bold transition-colors inline-flex items-center gap-1 ${
                  isSubcontract
                    ? "bg-amber-600 text-white shadow-sm"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                <Building2 className="h-3 w-3" />
                รถร่วม
              </button>
            </div>
          </div>

          {!isSubcontract ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  เลือกพนักงานขับรถ *
                </label>
                <select
                  required
                  value={driverRef}
                  onChange={(e) => {
                    const id = e.target.value;
                    setDriverRef(id);
                    const found = drivers.find((d) => d.id === id);
                    if (found) {
                      setDriverName(found.name);
                      setDriverPhone(found.phone || "");
                      if (found.assignedTractor) setTractor(found.assignedTractor);
                    }
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2"
                >
                  <option value="">-- เลือก พขร. --</option>
                  {drivers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                      {d.assignedTractor ? ` (${d.assignedTractor})` : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  ทะเบียนหัวลาก
                </label>
                <input
                  list="dispatch-tractors-list"
                  value={tractor}
                  onChange={(e) => setTractor(e.target.value)}
                  placeholder="เช่น 70-1234 ชบ."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
                <datalist id="dispatch-tractors-list">
                  {tractors.map((v) => (
                    <option key={v.id} value={v.plateNo || v.name} />
                  ))}
                </datalist>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-amber-50/70 border border-amber-200 p-3">
              <div>
                <label className="block font-semibold text-amber-900 mb-1">
                  ชื่อบริษัทรถร่วม / เจ้าของรถร่วม *
                </label>
                <input
                  required
                  value={subcontractName}
                  onChange={(e) => setSubcontractName(e.target.value)}
                  placeholder="เช่น หจก. รถร่วมแหลมฉบัง"
                  className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-amber-900 mb-1">
                  ทะเบียนรถร่วม / เบอร์โทรคนขับ
                </label>
                <input
                  value={tractor}
                  onChange={(e) => setTractor(e.target.value)}
                  placeholder="เช่น 71-8899 / 089-xxx-xxxx"
                  className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              ช่วงเส้นทางของขานี้
            </label>
            <input
              value={routeSegment}
              onChange={(e) => setRouteSegment(e.target.value)}
              placeholder="เช่น ลานรับตู้ → ลานพักรถ"
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                {isSubcontract ? "ค่าจ้างรถร่วมขานี้ (บาท)" : "ค่าเที่ยว พขร. ขานี้ (บาท)"}
              </label>
              <input
                type="number"
                min={0}
                step={50}
                value={driverFee}
                onChange={(e) => setDriverFee(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                เบี้ยเลี้ยง / ค่าค้างคืน (บาท)
              </label>
              <input
                type="number"
                min={0}
                step={50}
                value={allowance}
                onChange={(e) => setAllowance(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              หมายเหตุเฉพาะขา
            </label>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="เช่น ฝากจอดลาน A ช่อง 12, หางเบอร์ TL-04"
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
            {existingLeg ? (
              <button
                type="button"
                onClick={() => onDeleteLeg(booking.id, trip.id, existingLeg.id)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-rose-600 hover:bg-rose-50 font-semibold"
              >
                <Trash2 className="h-3.5 w-3.5" />
                ล้างขานี้
              </button>
            ) : (
              <span className="text-[11px] text-slate-400">
                รวมค่าเที่ยวทุกขาจะอัปเดตเข้าต้นทุนอัตโนมัติ
              </span>
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-lg border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50"
              >
                ปิด
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#195c72] hover:bg-[#134758] text-white font-bold"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                บันทึกขา &ldquo;{currentMeta.label}&rdquo;
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ActualTimestampsModalProps {
  booking: Booking;
  trip: ContainerTrip;
  onClose: () => void;
  onSave: (
    bookingId: string,
    trip: ContainerTrip,
    patch: Partial<ContainerTrip>
  ) => void;
}

const TIMESTAMP_FIELDS: {
  key: keyof TripActualTimestamps;
  step: number;
  label: string;
  group: string;
}[] = [
  { key: "pickupIn", step: 1, label: "เวลาเข้ารับตู้", group: "จุดรับตู้" },
  { key: "pickupOut", step: 2, label: "เวลาออกรับตู้", group: "จุดรับตู้" },
  { key: "factoryIn", step: 3, label: "เวลาถึงโรงงาน", group: "โรงงาน/จุดส่ง" },
  { key: "factoryOut", step: 4, label: "เวลาออกโรงงาน", group: "โรงงาน/จุดส่ง" },
  { key: "returnIn", step: 5, label: "เวลาเข้าคืนตู้", group: "จุดคืนตู้" },
  { key: "returnOut", step: 6, label: "เวลาออกคืนตู้", group: "จุดคืนตู้" },
  { key: "completedAt", step: 7, label: "เวลาลงข้อมูลจบงาน", group: "ปิดงาน" },
];

const ISO_PRESETS = ["22G1", "42G1", "45G1", "45R1", "22R1"];

export function ActualTimestampsModal({
  booking,
  trip,
  onClose,
  onSave,
}: ActualTimestampsModalProps) {
  const [ts, setTs] = useState<TripActualTimestamps>(
    trip.actualTimestamps || {}
  );
  const [seal, setSeal] = useState(trip.seal || "");
  const [isoCode, setIsoCode] = useState(trip.isoCode || "");
  const [fullWeightKg, setFullWeightKg] = useState(
    trip.fullWeightKg ? String(trip.fullWeightKg) : ""
  );
  const [tareWeightKg, setTareWeightKg] = useState(
    trip.tareWeightKg ? String(trip.tareWeightKg) : ""
  );
  const [dispatchNote, setDispatchNote] = useState(trip.dispatchNote || "");

  const pickupWait = diffMinutes(ts.pickupIn, ts.pickupOut);
  const factoryWait = diffMinutes(ts.factoryIn, ts.factoryOut);
  const returnWait = diffMinutes(ts.returnIn, ts.returnOut);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(booking.id, trip, {
      actualTimestamps: ts,
      seal: seal.trim() || undefined,
      isoCode: isoCode.trim().toUpperCase() || undefined,
      fullWeightKg: fullWeightKg ? Number(fullWeightKg) : undefined,
      tareWeightKg: tareWeightKg ? Number(tareWeightKg) : undefined,
      dispatchNote: dispatchNote.trim() || undefined,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-2 bg-slate-50/70 sticky top-0 z-10">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#195c72]" />
              บันทึกเวลาจริง 7 จุด & น้ำหนักตู้ · {booking.id} (
              {trip.number || "ตู้"})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              ใช้วัด KPI ตรงต่อเวลาและคำนวณค่ารอลงของ (Detention) อัตโนมัติ
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          {/* Auto-Calculated Wait Summary */}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
              <div className="text-[11px] text-slate-500 font-semibold">
                เวลารอลานรับตู้
              </div>
              <div className="text-sm font-extrabold text-slate-800 mt-0.5">
                {formatDurationThai(pickupWait)}
              </div>
            </div>
            <div
              className={`rounded-xl border p-2.5 ${
                factoryWait !== null && factoryWait > 180
                  ? "border-rose-300 bg-rose-50"
                  : "border-cyan-200 bg-cyan-50/60"
              }`}
            >
              <div className="text-[11px] font-semibold flex items-center justify-between text-slate-600">
                <span>เวลารอหน้าโรงงาน</span>
                {factoryWait !== null && factoryWait > 180 && (
                  <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-rose-700">
                    <AlertTriangle className="h-3 w-3" /> เกิน 3 ชม.
                  </span>
                )}
              </div>
              <div
                className={`text-sm font-extrabold mt-0.5 ${
                  factoryWait !== null && factoryWait > 180
                    ? "text-rose-700"
                    : "text-cyan-900"
                }`}
              >
                {formatDurationThai(factoryWait)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
              <div className="text-[11px] text-slate-500 font-semibold">
                เวลารอลานคืนตู้
              </div>
              <div className="text-sm font-extrabold text-slate-800 mt-0.5">
                {formatDurationThai(returnWait)}
              </div>
            </div>
          </div>

          {/* 7-Point Timestamp Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {TIMESTAMP_FIELDS.map((f) => (
              <div
                key={f.key}
                className={`rounded-xl border p-2.5 ${
                  ts[f.key]
                    ? "border-emerald-200 bg-emerald-50/40"
                    : "border-slate-200 bg-white"
                } ${f.key === "completedAt" ? "sm:col-span-2" : ""}`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="font-bold text-slate-800">
                    {f.step}. {f.label}
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setTs((prev) => ({
                        ...prev,
                        [f.key]: nowLocalInputValue(),
                      }))
                    }
                    className="px-2 py-0.5 rounded bg-cyan-50 hover:bg-cyan-100 text-[#195c72] font-bold text-[11px] border border-cyan-200"
                  >
                    ปั๊มเวลาตอนนี้
                  </button>
                </div>
                <input
                  type="datetime-local"
                  value={ts[f.key] || ""}
                  onChange={(e) =>
                    setTs((prev) => ({
                      ...prev,
                      [f.key]: e.target.value || undefined,
                    }))
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
            ))}
          </div>

          {/* Container Spec, Weight & Dispatch Note */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
            <div className="font-bold text-slate-800 flex items-center gap-1.5">
              <Scale className="h-3.5 w-3.5 text-[#195c72]" />
              ข้อมูลตู้ / ซีล / น้ำหนัก & หมายเหตุจัดรถ
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  เลขซีล (Seal)
                </label>
                <input
                  value={seal}
                  onChange={(e) => setSeal(e.target.value)}
                  placeholder="เช่น SL-88412"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  ISO Code
                </label>
                <input
                  value={isoCode}
                  onChange={(e) => setIsoCode(e.target.value)}
                  placeholder="เช่น 45G1"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 uppercase"
                />
                <div className="flex flex-wrap gap-1 mt-1">
                  {ISO_PRESETS.map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setIsoCode(code)}
                      className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-mono text-slate-600 hover:border-[#195c72]"
                    >
                      {code}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  Full Weight (กก.)
                </label>
                <input
                  type="number"
                  min={0}
                  value={fullWeightKg}
                  onChange={(e) => setFullWeightKg(e.target.value)}
                  placeholder="เช่น 26500"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  Tare Weight (กก.)
                </label>
                <input
                  type="number"
                  min={0}
                  value={tareWeightKg}
                  onChange={(e) => setTareWeightKg(e.target.value)}
                  placeholder="เช่น 3850"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">
                หมายเหตุจัดรถด่วน (แสดงบนการ์ด/ตาราง)
              </label>
              <input
                value={dispatchNote}
                onChange={(e) => setDispatchNote(e.target.value)}
                placeholder="เช่น โรงงานปิดพักเที่ยง 12:00-13:00, ต้องใช้บัตรผ่านท่า"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#195c72] hover:bg-[#134758] text-white font-bold"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              บันทึกเวลาจริง & ข้อมูลตู้
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
