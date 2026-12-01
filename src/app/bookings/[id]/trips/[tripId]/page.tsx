"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Save,
  Trash2,
  Plus,
  Download,
  Calculator,
  Truck,
  Wallet,
  Printer,
  Copy,
  Check,
  Users,
} from "lucide-react";
import { useTMS } from "@/components/TMSProvider";
import {
  CONTAINER_SIZES,
  EXPENSE_STATES,
  EXPENSE_TYPES,
  TRIP_LEG_ROLES,
  TRIP_STAGES,
  type ExpenseStatus,
  type ExpenseType,
  type TripLegRole,
  type TripStage,
} from "@/types/tms";
import {
  buildDriverLineMessage,
  calcPendingReimbursable,
  calculateTripCost,
  DEPRECIATION_PER_KM,
  formatMoney,
  formatRoute,
  formatThaiDate,
  FUEL_RATE_HEAVY,
  FUEL_RATE_LIGHT,
  todayISO,
} from "@/lib/calculations";

type TabId = "trip" | "legs" | "cost" | "expense";

export default function TripWorkspacePage() {
  const params = useParams<{ id: string; tripId: string }>();
  const { state, ready } = useTMS();

  const bookingId = decodeURIComponent(params.id || "");
  const tripParam = decodeURIComponent(params.tripId || "");
  const isNew = tripParam === "new";

  if (!ready) {
    return (
      <div className="py-16 text-center text-slate-500 text-sm">
        กำลังโหลด...
      </div>
    );
  }

  const booking = state.jobs.find((j) => j.id === bookingId);
  if (!booking) {
    return (
      <div className="py-16 text-center text-slate-600">
        ไม่พบบุ๊กกิ้ง {bookingId}
      </div>
    );
  }

  const existing = isNew
    ? undefined
    : booking.containers.find((c) => c.id === tripParam);
  if (!isNew && !existing) {
    return (
      <div className="py-16 text-center text-slate-600">
        ไม่พบข้อมูลตู้ในบุ๊กกิ้งนี้
      </div>
    );
  }

  return (
    <TripWorkspaceInner
      key={`${booking.id}::${existing?.id || "new"}`}
      bookingId={booking.id}
      tripParam={tripParam}
      isNew={isNew}
    />
  );
}

function TripWorkspaceInner({
  bookingId,
  tripParam,
  isNew,
}: {
  bookingId: string;
  tripParam: string;
  isNew: boolean;
}) {
  const router = useRouter();
  const {
    state,
    activeRole,
    saveTrip,
    deleteTrip,
    saveTripLeg,
    deleteTripLeg,
    saveTripCost,
    saveExpense,
    deleteExpense,
    showToast,
  } = useTMS();

  const booking = state.jobs.find((j) => j.id === bookingId)!;
  const existing = isNew
    ? undefined
    : booking.containers.find((c) => c.id === tripParam);
  const canViewCostProfit = activeRole !== "dispatch";

  const [tab, setTab] = useState<TabId>("trip");
  const [errorMsg, setErrorMsg] = useState("");
  const [copiedLine, setCopiedLine] = useState(false);

  // Tab 4: Legs / Co-drivers form
  const [showLegForm, setShowLegForm] = useState(false);
  const [legForm, setLegForm] = useState({
    role: "ทอยตู้เปล่า (ลาน→โรงงาน)" as TripLegRole,
    driverRef: "",
    driver: "",
    driverPhone: "",
    tractor: "",
    routeSegment: "",
    driverFee: 350,
    allowance: 0,
    note: "",
  });

  // Tab 1: Dispatch Form
  const [tripForm, setTripForm] = useState({
    stage: (existing?.stage || "รอบรรจุ") as TripStage,
    number: existing?.number || "",
    size: existing?.size || "40 ฟุต",
    tractor: existing?.tractor || "",
    trailer: existing?.trailer || "",
    driverRef: existing?.driverRef || "",
    driver: existing?.driver || "",
    driverPhone: existing?.driverPhone || "",
    dispatchCustomerRef: existing?.dispatchCustomerRef || booking?.customerRef || "",
    dispatchCustomer: existing?.dispatchCustomer || booking?.customer || "",
    loadingRef: existing?.loadingRef || "",
    loading: existing?.loading || "",
    province: existing?.province || "",
    district: existing?.district || "",
    address: existing?.address || "",
    pickup: existing?.pickup || "",
    delivery: existing?.delivery || "",
    returnDate: existing?.returnDate || "",
    seal: existing?.seal || "",
    vgmKg: existing?.vgmKg ?? 0,
    portTimeSlot: existing?.portTimeSlot || "",
    driverAdvance: existing?.driverAdvance ?? 0,
    isSubcontract: Boolean(existing?.isSubcontract),
    subcontractName: existing?.subcontractName || "",
    subcontractCost: existing?.subcontractCost ?? 0,
    extra: existing?.extra || "",
  });

  // Tab 2: Cost Form
  const [costForm, setCostForm] = useState({
    heavy: existing?.cost?.heavy ?? 0,
    light: existing?.cost?.light ?? 0,
    diesel: existing?.cost?.diesel ?? 33.5,
    driverFee: existing?.cost?.driverFee ?? 0,
    freightRevenue:
      existing?.cost?.freightRevenue ?? booking?.freightRate ?? 0,
    waitingFee: existing?.cost?.waitingFee ?? 0,
    waitingFeeHasVat: existing?.cost?.waitingFeeHasVat ?? true,
  });

  // Tab 3: Expense Form
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [expenseForm, setExpenseForm] = useState({
    type: "ค่าผ่านท่า" as ExpenseType,
    date: "",
    paid: 0,
    billed: "",
    status: "รอวางบิล" as ExpenseStatus,
    receipt: "",
    note: "",
  });

  const tractors = useMemo(
    () => state.masters.vehicles.filter((v) => v.vehicleType === "หัวลาก"),
    [state.masters.vehicles]
  );
  const trailers = useMemo(
    () => state.masters.vehicles.filter((v) => v.vehicleType === "หางพ่วง"),
    [state.masters.vehicles]
  );

  const calc = calculateTripCost(costForm, booking.freightRate, {
    isSubcontract: tripForm.isSubcontract,
    subcontractCost: Number(tripForm.subcontractCost) || 0,
  });

  const handleSaveTrip = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    const normalizedNo = tripForm.number.trim().toUpperCase();
    if (
      normalizedNo &&
      booking.containers.some(
        (c) => c.id !== existing?.id && c.number === normalizedNo
      )
    ) {
      setErrorMsg("เบอร์ตู้นี้มีอยู่ในบุ๊กกิ้งนี้แล้ว");
      return;
    }
    if (tripForm.stage === "คืนตู้" && !tripForm.returnDate) {
      setErrorMsg("กรุณาระบุวันคืนตู้เมื่อเปลี่ยนสถานะเป็น 'คืนตู้'");
      return;
    }
    if (tripForm.returnDate && tripForm.returnDate > todayISO()) {
      setErrorMsg("วันคืนตู้จริงต้องเป็นวันนี้หรือวันที่ผ่านมา");
      return;
    }

    const savedId = saveTrip(
      booking.id,
      {
        ...tripForm,
        number: normalizedNo,
        vgmKg: Number(tripForm.vgmKg) || undefined,
        portTimeSlot: tripForm.portTimeSlot.trim() || undefined,
        driverAdvance: Number(tripForm.driverAdvance) || 0,
        isSubcontract: Boolean(tripForm.isSubcontract),
        subcontractName: tripForm.isSubcontract
          ? tripForm.subcontractName.trim()
          : undefined,
        subcontractCost: tripForm.isSubcontract
          ? Number(tripForm.subcontractCost) || 0
          : 0,
      },
      existing?.id
    );
    if (isNew && savedId) {
      router.replace(
        `/bookings/${encodeURIComponent(booking.id)}/trips/${encodeURIComponent(savedId)}`
      );
    }
  };

  const handleSaveCost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!existing) return;
    saveTripCost(booking.id, existing.id, {
      heavy: Number(costForm.heavy) || 0,
      light: Number(costForm.light) || 0,
      diesel: Number(costForm.diesel) || 0,
      driverFee: Number(costForm.driverFee) || 0,
      freightRevenue: Number(costForm.freightRevenue) || 0,
      waitingFee: Number(costForm.waitingFee) || 0,
      waitingFeeHasVat: Boolean(costForm.waitingFeeHasVat),
    });
  };

  const handleReceiptFile = (file?: File) => {
    if (!file) return;
    if (file.size > 700 * 1024) {
      setErrorMsg("ขนาดรูปใบเสร็จต้องไม่เกิน 700 KB (สำหรับโหมด Local)");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setExpenseForm((prev) => ({
        ...prev,
        receipt: String(reader.result || ""),
      }));
      setErrorMsg("");
    };
    reader.readAsDataURL(file);
  };

  const handleSaveExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!existing) return;
    const paid = Number(expenseForm.paid) || 0;
    const billed =
      expenseForm.billed === "" ? paid : Number(expenseForm.billed) || 0;
    saveExpense(
      booking.id,
      existing.id,
      {
        type: expenseForm.type,
        date: expenseForm.date,
        paid,
        billed,
        status: expenseForm.status,
        receipt: expenseForm.receipt || undefined,
        note: expenseForm.note || undefined,
      },
      editingExpenseId || undefined
    );
    setShowExpenseForm(false);
    setEditingExpenseId(null);
  };

  const inputCls =
    "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#195c72] focus:outline-none focus:ring-2 focus:ring-cyan-500/20";
  const labelCls = "block text-xs font-semibold text-slate-700 mb-1";

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <Link
          href={`/bookings/${encodeURIComponent(booking.id)}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          กลับบุ๊กกิ้ง {booking.id}
        </Link>
        {existing && (
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={async () => {
                const msg = buildDriverLineMessage(booking, existing);
                try {
                  await navigator.clipboard.writeText(msg);
                  setCopiedLine(true);
                  showToast("คัดลอกข้อความส่ง LINE คนขับแล้ว");
                  setTimeout(() => setCopiedLine(false), 2500);
                } catch {
                  showToast("ไม่สามารถคัดลอกได้อัตโนมัติ");
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#06C755] hover:bg-[#05b04b] text-white text-xs font-semibold shadow-sm"
            >
              {copiedLine ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copiedLine ? "คัดลอกแล้ว!" : "ก๊อปส่ง LINE คนขับ"}
            </button>
            <Link
              href={`/print?booking=${encodeURIComponent(booking.id)}&trip=${encodeURIComponent(existing.id)}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Printer className="h-3.5 w-3.5" />
              พิมพ์ใบงานตู้นี้
            </Link>
            <button
              type="button"
              onClick={() => {
                if (confirm("ต้องการลบรายการตู้นี้ใช่ไหม?")) {
                  deleteTrip(booking.id, existing.id);
                  router.push(`/bookings/${encodeURIComponent(booking.id)}`);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-700 hover:bg-rose-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
              ลบตู้
            </button>
          </div>
        )}
      </div>

      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {existing ? existing.number || "รายละเอียดตู้" : "ลงข้อมูลตู้ใหม่"}
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              {booking.id} · {booking.customer} · {formatRoute(booking)}
            </p>
          </div>
          {existing && (
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-cyan-50 text-cyan-800 border border-cyan-200">
              {existing.stage}
            </span>
          )}
        </div>

        {/* Tabs */}
        {existing && (
          <div className="flex items-center gap-2 mt-4 pt-4 border-t border-slate-100 flex-wrap">
            <button
              type="button"
              onClick={() => setTab("trip")}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
                tab === "trip"
                  ? "bg-[#195c72] text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <Truck className="h-4 w-4" />
              ข้อมูลปล่อยงาน
            </button>
            <button
              type="button"
              onClick={() => setTab("legs")}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
                tab === "legs"
                  ? "bg-[#195c72] text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <Users className="h-4 w-4" />
              แบ่งขา / คนขับ 2 คน ({existing.legs?.length || 0})
            </button>
            {canViewCostProfit && (
              <button
                type="button"
                onClick={() => setTab("cost")}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
                  tab === "cost"
                    ? "bg-[#195c72] text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                <Calculator className="h-4 w-4" />
                ต้นทุน & กำไร
              </button>
            )}
            <button
              type="button"
              onClick={() => setTab("expense")}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
                tab === "expense"
                  ? "bg-[#195c72] text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <Wallet className="h-4 w-4" />
              ค่าเบิกคืน ({existing.expenses?.length || 0})
            </button>
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700 font-medium">
          {errorMsg}
        </div>
      )}

      {/* TAB 1: Dispatch */}
      {tab === "trip" && (
        <form
          onSubmit={handleSaveTrip}
          className="bg-white rounded-2xl border border-slate-200 p-5 md:p-6 shadow-sm space-y-5"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>สถานะตู้</label>
              <select
                className={inputCls}
                value={tripForm.stage}
                onChange={(e) => {
                  const stage = e.target.value as TripStage;
                  setTripForm((p) => ({
                    ...p,
                    stage,
                    returnDate: stage === "รอบรรจุ" ? "" : p.returnDate,
                  }));
                }}
              >
                {TRIP_STAGES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>เบอร์ตู้ (Container No.)</label>
              <input
                className={inputCls}
                value={tripForm.number}
                onChange={(e) =>
                  setTripForm((p) => ({ ...p, number: e.target.value }))
                }
                placeholder="เช่น EGHU 9123456"
              />
            </div>

            <div>
              <label className={labelCls}>ขนาดตู้</label>
              <select
                className={inputCls}
                value={tripForm.size}
                onChange={(e) =>
                  setTripForm((p) => ({ ...p, size: e.target.value }))
                }
              >
                {CONTAINER_SIZES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>เลขซีลตู้ (Seal No.)</label>
              <input
                className={inputCls}
                value={tripForm.seal}
                onChange={(e) =>
                  setTripForm((p) => ({ ...p, seal: e.target.value }))
                }
              />
            </div>

            <div>
              <label className={labelCls}>ทะเบียนหัวลาก</label>
              <input
                list="tractors-list"
                className={inputCls}
                value={tripForm.tractor}
                onChange={(e) =>
                  setTripForm((p) => ({ ...p, tractor: e.target.value }))
                }
                placeholder="พิมพ์หรือเลือกจากรายการ"
              />
              <datalist id="tractors-list">
                {tractors.map((v) => (
                  <option key={v.id} value={v.name} />
                ))}
              </datalist>
            </div>
            <div>
              <label className={labelCls}>ทะเบียนหางพ่วง</label>
              <input
                list="trailers-list"
                className={inputCls}
                value={tripForm.trailer}
                onChange={(e) =>
                  setTripForm((p) => ({ ...p, trailer: e.target.value }))
                }
                placeholder="พิมพ์หรือเลือกจากรายการ"
              />
              <datalist id="trailers-list">
                {trailers.map((v) => (
                  <option key={v.id} value={v.name} />
                ))}
              </datalist>
            </div>

            <div>
              <label className={labelCls}>เลือกคนขับจากข้อมูลหลัก</label>
              <select
                className={inputCls}
                value={tripForm.driverRef}
                onChange={(e) => {
                  const found = state.masters.drivers.find(
                    (d) => d.id === e.target.value
                  );
                  setTripForm((p) => ({
                    ...p,
                    driverRef: e.target.value,
                    driver: found ? found.name : p.driver,
                    driverPhone: found?.phone || p.driverPhone,
                  }));
                }}
              >
                <option value="">-- เลือกคนขับ --</option>
                {state.masters.drivers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>ชื่อคนขับ</label>
                <input
                  className={inputCls}
                  value={tripForm.driver}
                  onChange={(e) =>
                    setTripForm((p) => ({ ...p, driver: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>เบอร์โทรคนขับ</label>
                <input
                  type="tel"
                  className={inputCls}
                  value={tripForm.driverPhone}
                  onChange={(e) =>
                    setTripForm((p) => ({ ...p, driverPhone: e.target.value }))
                  }
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>เลือกสถานที่บรรจุจากข้อมูลหลัก</label>
              <select
                className={inputCls}
                value={tripForm.loadingRef}
                onChange={(e) => {
                  const found = state.masters.loading.find(
                    (l) => l.id === e.target.value
                  );
                  setTripForm((p) => ({
                    ...p,
                    loadingRef: e.target.value,
                    loading: found ? found.name : p.loading,
                    province: found?.province || p.province,
                    district: found?.district || p.district,
                    address: found?.address || p.address,
                  }));
                }}
              >
                <option value="">-- เลือกสถานที่บรรจุ --</option>
                {state.masters.loading.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>สถานที่บรรจุสินค้า</label>
              <input
                className={inputCls}
                value={tripForm.loading}
                onChange={(e) =>
                  setTripForm((p) => ({ ...p, loading: e.target.value }))
                }
              />
            </div>

            <div>
              <label className={labelCls}>จังหวัด</label>
              <input
                className={inputCls}
                value={tripForm.province}
                onChange={(e) =>
                  setTripForm((p) => ({ ...p, province: e.target.value }))
                }
              />
            </div>
            <div>
              <label className={labelCls}>อำเภอ / เขต</label>
              <input
                className={inputCls}
                value={tripForm.district}
                onChange={(e) =>
                  setTripForm((p) => ({ ...p, district: e.target.value }))
                }
              />
            </div>

            <div>
              <label className={labelCls}>วันและเวลารับตู้</label>
              <input
                type="datetime-local"
                className={inputCls}
                value={tripForm.pickup}
                onChange={(e) =>
                  setTripForm((p) => ({ ...p, pickup: e.target.value }))
                }
              />
            </div>
            <div>
              <label className={labelCls}>วันและเวลาส่งตู้</label>
              <input
                type="datetime-local"
                className={inputCls}
                value={tripForm.delivery}
                onChange={(e) =>
                  setTripForm((p) => ({ ...p, delivery: e.target.value }))
                }
              />
            </div>

            <div>
              <label className={labelCls}>
                วันคืนตู้จริง {tripForm.stage === "คืนตู้" ? "*" : ""}
              </label>
              <input
                type="date"
                className={inputCls}
                value={tripForm.returnDate}
                onChange={(e) => {
                  const val = e.target.value;
                  setTripForm((p) => ({
                    ...p,
                    returnDate: val,
                    stage: val ? "คืนตู้" : p.stage,
                  }));
                }}
              />
            </div>
            <div>
              <label className={labelCls}>ชื่อลูกค้าในใบปล่อยงาน</label>
              <input
                className={inputCls}
                value={tripForm.dispatchCustomer}
                onChange={(e) =>
                  setTripForm((p) => ({
                    ...p,
                    dispatchCustomer: e.target.value,
                  }))
                }
              />
            </div>

            {/* Port VGM, Time Slot & Driver Petty Cash Advance */}
            <div className="md:col-span-2 rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
              <div className="text-xs font-bold text-[#195c72]">
                ข้อมูลหน้าท่าเรือ (VGM / Time Slot) & เงินทดรองจ่ายให้ พขร. ก่อนออกรถ
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className={labelCls}>น้ำหนักรวมตู้ VGM (กก.)</label>
                  <input
                    type="number"
                    min={0}
                    className={inputCls}
                    value={tripForm.vgmKg || ""}
                    onChange={(e) =>
                      setTripForm((p) => ({
                        ...p,
                        vgmKg: Number(e.target.value),
                      }))
                    }
                    placeholder="เช่น 24800"
                  />
                </div>
                <div>
                  <label className={labelCls}>รหัสคิวเข้าท่า (Time Slot)</label>
                  <input
                    className={inputCls}
                    value={tripForm.portTimeSlot}
                    onChange={(e) =>
                      setTripForm((p) => ({
                        ...p,
                        portTimeSlot: e.target.value,
                      }))
                    }
                    placeholder="เช่น LCB-B4-14:00"
                  />
                </div>
                <div>
                  <label className={labelCls}>
                    เงินทดรองจ่ายให้ พขร. ล่วงหน้า (บาท)
                  </label>
                  <input
                    type="number"
                    min={0}
                    className={inputCls}
                    value={tripForm.driverAdvance || ""}
                    onChange={(e) =>
                      setTripForm((p) => ({
                        ...p,
                        driverAdvance: Number(e.target.value),
                      }))
                    }
                    placeholder="เช่น 3000"
                  />
                </div>
              </div>
            </div>

            {/* Subcontract / Outsource Truck Mode */}
            <div className="md:col-span-2 rounded-xl bg-amber-50/60 border border-amber-200 p-4 space-y-3">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-amber-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={tripForm.isSubcontract}
                  onChange={(e) =>
                    setTripForm((p) => ({
                      ...p,
                      isSubcontract: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-amber-400"
                />
                จ้างรถร่วม / Subcontract วิ่งแทน (ไม่คิดค่าน้ำมัน-ค่าเสื่อมบริษัท & ไม่โผล่ในเงินเดือน พขร. ประจำ)
              </label>
              {tripForm.isSubcontract && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className={labelCls}>ชื่อบริษัทรถร่วม / เจ้าของรถร่วม *</label>
                    <input
                      className={inputCls}
                      value={tripForm.subcontractName}
                      onChange={(e) =>
                        setTripForm((p) => ({
                          ...p,
                          subcontractName: e.target.value,
                        }))
                      }
                      placeholder="เช่น หจก. บูรพาขนส่งรถร่วม"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>
                      ค่าจ้างรถร่วม (บาท) — หัก ณ ที่จ่าย 1%: ฿
                      {formatMoney((Number(tripForm.subcontractCost) || 0) * 0.01)}
                    </label>
                    <input
                      type="number"
                      min={0}
                      className={inputCls}
                      value={tripForm.subcontractCost || ""}
                      onChange={(e) =>
                        setTripForm((p) => ({
                          ...p,
                          subcontractCost: Number(e.target.value),
                        }))
                      }
                      placeholder="เช่น 5500"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="md:col-span-2">
              <label className={labelCls}>งานเพิ่ม / หมายเหตุ</label>
              <textarea
                rows={2}
                className={inputCls}
                value={tripForm.extra}
                onChange={(e) =>
                  setTripForm((p) => ({ ...p, extra: e.target.value }))
                }
              />
            </div>
          </div>

          <div className="flex justify-end pt-3 border-t border-slate-100">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#195c72] hover:bg-[#134758] text-white text-sm font-semibold"
            >
              <Save className="h-4 w-4" />
              บันทึกข้อมูลตู้
            </button>
          </div>
        </form>
      )}

      {/* TAB 1.5: Trip Legs (Shuttle / Linehaul / Co-Driver / Emergency Swap) */}
      {tab === "legs" && existing && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  แบ่งขาวิ่ง / คนขับ 2 คน (มือ 1 + มือ 2) / สลับหัวฉุกเฉิน
                </h2>
                <p className="text-xs text-slate-500">
                  รวมค่าเที่ยวทุกขา:{" "}
                  <strong className="text-[#195c72]">
                    ฿
                    {formatMoney(
                      (existing.legs || []).reduce(
                        (s, l) =>
                          s + Number(l.driverFee || 0) + Number(l.allowance || 0),
                        0
                      )
                    )}
                  </strong>{" "}
                  (ซิงก์เข้าแท็บต้นทุน & ประวัติรถ 360° อัตโนมัติ)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowLegForm((p) => !p)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#195c72] hover:bg-[#134758] text-white text-xs font-semibold"
              >
                <Plus className="h-4 w-4" />
                เพิ่มขาวิ่ง / คนขับร่วม
              </button>
            </div>

            {(existing.legs || []).length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                ตอนนี้ใช้คนขับหลักคนเดียว ({existing.driver || "ยังไม่ระบุ"}) —
                กด &ldquo;เพิ่มขาวิ่ง / คนขับร่วม&rdquo; เมื่อมีทอยตู้, วิ่งคู่ 2 คน (มือ 1+มือ 2) หรือสลับหัวลาก
              </div>
            ) : (
              <div className="space-y-2.5">
                {(existing.legs || []).map((leg, i) => (
                  <div
                    key={leg.id}
                    className="rounded-xl border border-slate-200 p-4 flex items-start justify-between gap-3 flex-wrap"
                  >
                    <div className="space-y-1 text-xs">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                          ขาที่ {i + 1}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-cyan-50 text-cyan-800 border border-cyan-200 font-bold">
                          {leg.role}
                        </span>
                        <span className="font-bold text-sm text-slate-900">
                          {leg.driver}
                        </span>
                        {leg.tractor && (
                          <span className="text-slate-600">
                            · หัวลาก <strong>{leg.tractor}</strong>
                          </span>
                        )}
                      </div>
                      {leg.routeSegment && (
                        <div className="text-slate-600">
                          ช่วงเส้นทาง: {leg.routeSegment}
                        </div>
                      )}
                      <div className="text-slate-700">
                        ค่าเที่ยว:{" "}
                        <strong>฿{formatMoney(leg.driverFee)}</strong>
                        {leg.allowance ? (
                          <>
                            {" "}
                            + เบี้ยเลี้ยง/ค้างคืน:{" "}
                            <strong>฿{formatMoney(leg.allowance)}</strong>
                          </>
                        ) : null}
                      </div>
                      {leg.note && (
                        <div className="text-slate-500">หมายเหตุ: {leg.note}</div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteTripLeg(booking.id, existing.id, leg.id)}
                      className="px-2.5 py-1.5 rounded-lg border border-rose-200 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                    >
                      ลบขา
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {showLegForm && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!legForm.driver.trim()) return;
                saveTripLeg(booking.id, existing.id, {
                  role: legForm.role,
                  driverRef: legForm.driverRef || undefined,
                  driver: legForm.driver.trim(),
                  driverPhone: legForm.driverPhone || undefined,
                  tractor: legForm.tractor || undefined,
                  routeSegment: legForm.routeSegment || undefined,
                  driverFee: Number(legForm.driverFee) || 0,
                  allowance: Number(legForm.allowance) || 0,
                  note: legForm.note || undefined,
                });
                setShowLegForm(false);
              }}
              className="bg-white rounded-2xl border border-cyan-200 p-5 shadow-sm space-y-4"
            >
              <h3 className="font-bold text-slate-900 text-sm">
                เพิ่มขาวิ่ง / คนขับร่วม (มือ 2)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>ประเภทขาวิ่ง / บทบาท *</label>
                  <select
                    className={inputCls}
                    value={legForm.role}
                    onChange={(e) =>
                      setLegForm((p) => ({
                        ...p,
                        role: e.target.value as TripLegRole,
                      }))
                    }
                  >
                    {TRIP_LEG_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>เลือกพนักงานขับรถ *</label>
                  <select
                    required
                    className={inputCls}
                    value={legForm.driverRef}
                    onChange={(e) => {
                      const d = state.masters.drivers.find(
                        (x) => x.id === e.target.value
                      );
                      setLegForm((p) => ({
                        ...p,
                        driverRef: e.target.value,
                        driver: d?.name || "",
                        driverPhone: d?.phone || "",
                        tractor: d?.assignedTractor || p.tractor,
                      }));
                    }}
                  >
                    <option value="">-- เลือก พขร. --</option>
                    {state.masters.drivers.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} {d.assignedTractor ? `(${d.assignedTractor})` : ""}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>ทะเบียนหัวลากที่ใช้</label>
                  <input
                    list="tractors-list"
                    className={inputCls}
                    value={legForm.tractor}
                    onChange={(e) =>
                      setLegForm((p) => ({ ...p, tractor: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label className={labelCls}>ช่วงเส้นทาง (จาก → ไป)</label>
                  <input
                    className={inputCls}
                    value={legForm.routeSegment}
                    onChange={(e) =>
                      setLegForm((p) => ({ ...p, routeSegment: e.target.value }))
                    }
                    placeholder="เช่น ลานลาดกระบัง → โรงงานบางพลี"
                  />
                </div>
                <div>
                  <label className={labelCls}>ค่าเที่ยวขานี้ (บาท) *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    step="50"
                    className={inputCls}
                    value={legForm.driverFee}
                    onChange={(e) =>
                      setLegForm((p) => ({
                        ...p,
                        driverFee: Number(e.target.value),
                      }))
                    }
                  />
                </div>
                <div>
                  <label className={labelCls}>เบี้ยเลี้ยง / ค่าค้างคืน (บาท)</label>
                  <input
                    type="number"
                    min={0}
                    step="50"
                    className={inputCls}
                    value={legForm.allowance}
                    onChange={(e) =>
                      setLegForm((p) => ({
                        ...p,
                        allowance: Number(e.target.value),
                      }))
                    }
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelCls}>หมายเหตุ</label>
                  <input
                    className={inputCls}
                    value={legForm.note}
                    onChange={(e) =>
                      setLegForm((p) => ({ ...p, note: e.target.value }))
                    }
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowLegForm(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#195c72] text-white text-xs font-semibold"
                >
                  บันทึกขาวิ่ง
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* TAB 2: Cost & Margin (Hidden from Dispatch) */}
      {tab === "cost" && existing && canViewCostProfit && (
        <form
          onSubmit={handleSaveCost}
          className="bg-white rounded-2xl border border-slate-200 p-5 md:p-6 shadow-sm space-y-5"
        >
          <div className="rounded-xl bg-cyan-50 border border-cyan-200 px-4 py-3 text-xs text-cyan-900">
            สูตรมาตรฐาน: ตู้หนัก <strong>{FUEL_RATE_HEAVY} กม./ลิตร</strong> ·
            ตู้เบา <strong>{FUEL_RATE_LIGHT} กม./ลิตร</strong> · ค่าเสื่อม{" "}
            <strong>{DEPRECIATION_PER_KM} บาท/กม.</strong>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>ระยะทางตู้หนัก (กม.)</label>
              <input
                type="number"
                min={0}
                step="0.01"
                className={inputCls}
                value={costForm.heavy}
                onChange={(e) =>
                  setCostForm((p) => ({ ...p, heavy: Number(e.target.value) }))
                }
              />
            </div>
            <div>
              <label className={labelCls}>ระยะทางตู้เบา (กม.)</label>
              <input
                type="number"
                min={0}
                step="0.01"
                className={inputCls}
                value={costForm.light}
                onChange={(e) =>
                  setCostForm((p) => ({ ...p, light: Number(e.target.value) }))
                }
              />
            </div>
            <div>
              <label className={labelCls}>ราคาดีเซลวันวิ่ง (บาท/ลิตร)</label>
              <input
                type="number"
                min={0}
                step="0.01"
                className={inputCls}
                value={costForm.diesel}
                onChange={(e) =>
                  setCostForm((p) => ({ ...p, diesel: Number(e.target.value) }))
                }
              />
            </div>
            <div>
              <label className={labelCls}>ค่าเที่ยวคนขับ (บาท)</label>
              <input
                type="number"
                min={0}
                step="0.01"
                className={inputCls}
                value={costForm.driverFee}
                onChange={(e) =>
                  setCostForm((p) => ({
                    ...p,
                    driverFee: Number(e.target.value),
                  }))
                }
              />
            </div>
            <div>
              <label className={labelCls}>
                ค่าขนส่งเรียกเก็บลูกค้า (ยกเว้น VAT 0% — บาท)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                className={inputCls}
                value={costForm.freightRevenue}
                onChange={(e) =>
                  setCostForm((p) => ({
                    ...p,
                    freightRevenue: Number(e.target.value),
                  }))
                }
              />
            </div>
            <div>
              <label className={labelCls}>
                ค่ารอคอย / ค่าค้างคืน / บริการเสริม (บาท)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                className={inputCls}
                value={costForm.waitingFee}
                onChange={(e) =>
                  setCostForm((p) => ({
                    ...p,
                    waitingFee: Number(e.target.value),
                  }))
                }
                placeholder="เช่น 1500"
              />
              <label className="inline-flex items-center gap-1.5 mt-1.5 text-[11px] font-medium text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={costForm.waitingFeeHasVat}
                  onChange={(e) =>
                    setCostForm((p) => ({
                      ...p,
                      waitingFeeHasVat: e.target.checked,
                    }))
                  }
                  className="h-3.5 w-3.5 rounded border-slate-300"
                />
                แยกหมวดค่าบริการเสริม (VAT 7% • หัก ณ ที่จ่าย 3% ตามหลักกรมสรรพากร)
              </label>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 rounded-xl bg-slate-50 border border-slate-200 p-4">
            <div>
              <div className="text-xs text-slate-500">น้ำมันที่ใช้</div>
              <div className="text-base font-bold text-slate-900">
                {formatMoney(calc.liters)} ลิตร
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">ค่าน้ำมัน</div>
              <div className="text-base font-bold text-slate-900">
                ฿{formatMoney(calc.fuelCost)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">ค่าเสื่อม</div>
              <div className="text-base font-bold text-slate-900">
                ฿{formatMoney(calc.depreciation)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">รวมต้นทุน</div>
              <div className="text-base font-bold text-rose-700">
                ฿{formatMoney(calc.totalCost)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">กำไรสุทธิเที่ยวนี้</div>
              <div
                className={`text-base font-bold ${
                  calc.netProfit >= 0 ? "text-emerald-700" : "text-rose-600"
                }`}
              >
                ฿{formatMoney(calc.netProfit)}
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#195c72] hover:bg-[#134758] text-white text-sm font-semibold"
            >
              <Save className="h-4 w-4" />
              บันทึกต้นทุนเที่ยวรถ
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: Reimbursable Expenses */}
      {tab === "expense" && existing && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  ค่าเบิกคืนลูกค้า (เงินสำรองจ่าย)
                </h2>
                <p className="text-xs text-slate-500">
                  ยอดรอรับคืน:{" "}
                  <strong className="text-amber-700">
                    ฿{formatMoney(calcPendingReimbursable(existing.expenses || []))}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingExpenseId(null);
                  setExpenseForm({
                    type: "ค่าผ่านท่า",
                    date: todayISO(),
                    paid: 0,
                    billed: "",
                    status: "รอวางบิล",
                    receipt: "",
                    note: "",
                  });
                  setShowExpenseForm(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#195c72] hover:bg-[#134758] text-white text-xs font-semibold"
              >
                <Plus className="h-4 w-4" />
                เพิ่มรายการเบิกคืน
              </button>
            </div>

            {/* Driver Petty Cash Advance Clearing Box */}
            {(() => {
              const advance = Number(existing.driverAdvance || 0);
              const spent = (existing.expenses || []).reduce(
                (s, e) => s + Number(e.paid || 0),
                0
              );
              const diff = advance - spent;
              if (advance <= 0 && spent <= 0) return null;
              return (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <div className="text-slate-500">เงินทดรองโอนให้ พขร. ล่วงหน้า</div>
                    <div className="font-bold text-slate-900 text-sm mt-0.5">
                      ฿{formatMoney(advance)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">ยอดบิลจ่ายจริงที่ พขร. ส่งมา</div>
                    <div className="font-bold text-cyan-800 text-sm mt-0.5">
                      ฿{formatMoney(spent)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">สรุปเคลียร์เงินทดรอง (Petty Cash)</div>
                    <div
                      className={`font-bold text-sm mt-0.5 ${
                        diff > 0
                          ? "text-amber-700"
                          : diff < 0
                          ? "text-rose-700"
                          : "text-emerald-700"
                      }`}
                    >
                      {diff > 0
                        ? `พขร. คืนเงินทอน ฿${formatMoney(diff)}`
                        : diff < 0
                        ? `บริษัทโอนคืน พขร. เพิ่ม ฿${formatMoney(Math.abs(diff))}`
                        : "เคลียร์ลงตัวพอดี (฿0.00)"}
                    </div>
                  </div>
                </div>
              );
            })()}

            {(existing.expenses || []).length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-6">
                ยังไม่มีรายการค่าเบิกคืนสำหรับตู้นี้
              </p>
            ) : (
              <div className="space-y-2.5">
                {existing.expenses.map((exp) => (
                  <div
                    key={exp.id}
                    className="rounded-xl border border-slate-200 p-4 flex items-start justify-between gap-3 flex-wrap"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">
                          {exp.type}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                            exp.status === "รับเงินแล้ว"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-amber-50 text-amber-800"
                          }`}
                        >
                          {exp.status}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600">
                        {formatThaiDate(exp.date)} · จ่ายจริง ฿
                        {formatMoney(exp.paid)} · เรียกเก็บ ฿
                        {formatMoney(exp.billed)}
                      </div>
                      {exp.receipt && (
                        <a
                          href={exp.receipt}
                          download={`receipt-${exp.id}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#195c72] hover:underline"
                        >
                          <Download className="h-3.5 w-3.5" />
                          ดาวน์โหลดรูปใบเสร็จ
                        </a>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingExpenseId(exp.id);
                          setExpenseForm({
                            type: exp.type,
                            date: exp.date,
                            paid: exp.paid,
                            billed: String(exp.billed),
                            status: exp.status,
                            receipt: exp.receipt || "",
                            note: exp.note || "",
                          });
                          setShowExpenseForm(true);
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        แก้ไข
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm("ลบรายการค่าเบิกคืนนี้ใช่ไหม?")) {
                            deleteExpense(booking.id, existing.id, exp.id);
                          }
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-rose-200 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        ลบ
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {showExpenseForm && (
            <form
              onSubmit={handleSaveExpense}
              className="bg-white rounded-2xl border border-cyan-200 p-5 shadow-sm space-y-4"
            >
              <h3 className="font-bold text-slate-900">
                {editingExpenseId ? "แก้ไขรายการค่าเบิกคืน" : "เพิ่มรายการค่าเบิกคืน"}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>ประเภทค่าใช้จ่าย</label>
                  <select
                    className={inputCls}
                    value={expenseForm.type}
                    onChange={(e) =>
                      setExpenseForm((p) => ({
                        ...p,
                        type: e.target.value as ExpenseType,
                      }))
                    }
                  >
                    {EXPENSE_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>วันที่จ่าย</label>
                  <input
                    type="date"
                    className={inputCls}
                    value={expenseForm.date}
                    onChange={(e) =>
                      setExpenseForm((p) => ({ ...p, date: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label className={labelCls}>ยอดจ่ายจริง (บาท) *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    step="0.01"
                    className={inputCls}
                    value={expenseForm.paid}
                    onChange={(e) =>
                      setExpenseForm((p) => ({
                        ...p,
                        paid: Number(e.target.value),
                      }))
                    }
                  />
                </div>
                <div>
                  <label className={labelCls}>
                    ยอดเรียกเก็บลูกค้า (เว้นว่าง = ใช้ยอดจ่ายจริง)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    className={inputCls}
                    value={expenseForm.billed}
                    onChange={(e) =>
                      setExpenseForm((p) => ({ ...p, billed: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label className={labelCls}>สถานะเบิกคืน</label>
                  <select
                    className={inputCls}
                    value={expenseForm.status}
                    onChange={(e) =>
                      setExpenseForm((p) => ({
                        ...p,
                        status: e.target.value as ExpenseStatus,
                      }))
                    }
                  >
                    {EXPENSE_STATES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>แนบรูปใบเสร็จ (ไม่เกิน 700 KB)</label>
                  <input
                    type="file"
                    accept="image/*"
                    className={inputCls}
                    onChange={(e) => handleReceiptFile(e.target.files?.[0])}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowExpenseForm(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#195c72] hover:bg-[#134758] text-white text-sm font-semibold"
                >
                  <Save className="h-4 w-4" />
                  บันทึกค่าเบิก
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
