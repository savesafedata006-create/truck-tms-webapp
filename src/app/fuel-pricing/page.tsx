"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Fuel,
  Calculator,
  TrendingUp,
  Briefcase,
  AlertTriangle,
  CheckCircle2,
  Snowflake,
  ArrowRightCircle,
  Pin,
  Eye,
  MapPin,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Copy,
  Check,
} from "lucide-react";
import { useTMS } from "@/components/TMSProvider";
import { RouteRateCardPanel } from "@/components/RouteRateCardPanel";
import { formatMoney } from "@/lib/calculations";
import { THAI_PROVINCES_FUEL } from "@/lib/thaiProvincesFuel";
import { JOB_TYPES, type JobType } from "@/types/tms";

export default function FuelAndPricingPage() {
  const router = useRouter();
  const { state, ready, saveSalesLead, activeRole, showToast } = useTMS();

  const [calcMode, setCalcMode] = useState<"sales" | "driver" | "accounting">("sales");
  const [showSurcharge, setShowSurcharge] = useState(false);
  const [copiedQuota, setCopiedQuota] = useState(false);

  useEffect(() => {
    if (activeRole === "fleet_fuel" || activeRole === "dispatch") {
      setCalcMode("driver");
    } else if (activeRole === "accounting") {
      setCalcMode("accounting");
    } else {
      setCalcMode("sales");
    }
  }, [activeRole]);

  const tractors = useMemo(
    () => state.masters.vehicles.filter((v) => v.vehicleType === "หัวลาก"),
    [state.masters.vehicles]
  );

  // Inputs
  const [selectedTractorId, setSelectedTractorId] = useState("");
  const [routeLabel, setRouteLabel] = useState("ลานลาดกระบัง → บางพลี → แหลมฉบัง");
  const [jobType, setJobType] = useState<JobType>("Export");
  const [heavyKm, setHeavyKm] = useState(110);
  const [lightKm, setLightKm] = useState(85);
  const [rateHeavy, setRateHeavy] = useState(2.6); // km/L
  const [rateLight, setRateLight] = useState(3.4); // km/L
  const [dieselPrice, setDieselPrice] = useState(33.5); // THB/L
  const [useReefer, setUseReefer] = useState(false);
  const [reeferHours, setReeferHours] = useState(6);
  const [reeferLitersPerHr, setReeferLitersPerHr] = useState(4.7);

  // Cost & Driver Fee inputs
  const [depreciationPerKm, setDepreciationPerKm] = useState(5); // THB/km
  const [shuttleFee, setShuttleFee] = useState(0); // ค่าทอยตู้ (ถ้ามี)
  const [linehaulFee, setLinehaulFee] = useState(1100); // ค่าเที่ยววิ่งยาว
  const [tollAndOther, setTollAndOther] = useState(250); // ค่าทางด่วน/จิปาถะ (ต้นทุนบริษัท)

  // Fuel Audit (Actual vs Standard)
  const [actualLiters, setActualLiters] = useState("");
  const [bonusRatePerLiter, setBonusRatePerLiter] = useState(10); // โบนัส/ลิตรที่ประหยัดได้

  // Sales Target Margin
  const [targetMarginPct, setTargetMarginPct] = useState(25);
  const [customSellPrice, setCustomSellPrice] = useState("");

  // Live Thai Fuel Price Board (All Grades + Pin / Hide Others)
  const [liveFuel, setLiveFuel] = useState<{
    source: "live" | "fallback";
    updatedAt: string;
    todayAvg: number;
    stations: Array<{
      brand: string;
      brandTh: string;
      dieselB7: number;
      dieselPremium: number;
      color: string;
      grades?: Array<{
        key: string;
        nameTh: string;
        price: number;
        category: "diesel" | "gasohol" | "benzine";
      }>;
    }>;
    history: Array<{ label: string; price: number }>;
  } | null>(null);
  const [fuelCatFilter, setFuelCatFilter] = useState<
    "ALL" | "diesel" | "gasohol_benzine"
  >("ALL");
  const [pinnedFuelKeys, setPinnedFuelKeys] = useState<string[]>([]);
  const [showOnlyPinned, setShowOnlyPinned] = useState(false);
  const [activeFuelLabel, setActiveFuelLabel] = useState<string>("");
  const [selectedRegion, setSelectedRegion] = useState<string>("ALL");
  const [selectedProvince, setSelectedProvince] = useState("กรุงเทพมหานคร");
  const [selectedGradeKey, setSelectedGradeKey] = useState<string>("diesel_b7");
  const [fleetCardDiscount, setFleetCardDiscount] = useState<number>(0);
  const [showFullBoard, setShowFullBoard] = useState<boolean>(false);

  const REGIONS = useMemo(
    () => [
      "ALL",
      "กรุงเทพฯ/ปริมณฑล",
      "ตะวันออก",
      "กลาง",
      "อีสาน",
      "เหนือ",
      "ตะวันตก",
      "ใต้",
    ],
    []
  );

  const filteredProvinces = useMemo(
    () =>
      selectedRegion === "ALL"
        ? THAI_PROVINCES_FUEL
        : THAI_PROVINCES_FUEL.filter((p) => p.region === selectedRegion),
    [selectedRegion]
  );

  const FUEL_GRADE_OPTIONS = [
    { key: "diesel_b7", label: "ดีเซล B7 (รถหัวลาก)" },
    { key: "diesel_premium", label: "ดีเซลพรีเมียม" },
    { key: "gasohol_95", label: "แก๊สโซฮอล์ 95" },
    { key: "gasohol_91", label: "แก๊สโซฮอล์ 91" },
    { key: "gasohol_e20", label: "แก๊สโซฮอล์ E20" },
  ] as const;

  // GPS Distance Calculator & ZX GPS Actual Reconciliation
  const GPS_HUBS: Array<{ id: string; name: string; lat: number; lng: number }> = [
    { id: "lcb", name: "ท่าเรือแหลมฉบัง (LCB)", lat: 13.0827, lng: 100.8832 },
    { id: "icd", name: "ลานลาดกระบัง (ICD)", lat: 13.7262, lng: 100.7851 },
    { id: "bkp", name: "ท่าเรือคลองเตย (PAT)", lat: 13.7042, lng: 100.5735 },
    { id: "amata", name: "นิคมอมตะซิตี้ ชลบุรี", lat: 13.4272, lng: 101.0056 },
    { id: "esie", name: "นิคมอีสเทิร์นซีบอร์ด ระยอง", lat: 13.0058, lng: 101.1636 },
    { id: "bangpoo", name: "นิคมบางปู สมุทรปราการ", lat: 13.5396, lng: 100.6487 },
    { id: "rojana", name: "นิคมโรจนะ อยุธยา", lat: 14.3168, lng: 100.6808 },
    { id: "maptaphut", name: "ท่าเรือมาบตาพุด ระยอง", lat: 12.6685, lng: 101.1635 },
  ];
  const [gpsOriginId, setGpsOriginId] = useState("lcb");
  const [gpsDestId, setGpsDestId] = useState("amata");
  const [zxActualKm, setZxActualKm] = useState<number>(0);

  const haversineRoadKm = (lat1: number, lng1: number, lat2: number, lng2: number) => {
    const toRad = (v: number) => (v * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    const straight = 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(straight * 1.28); // Road curvature factor ~1.28x for Thai highways
  };

  const provinceInfo = useMemo(
    () =>
      THAI_PROVINCES_FUEL.find((p) => p.name === selectedProvince) ||
      THAI_PROVINCES_FUEL[0],
    [selectedProvince]
  );

  const adjustPrice = (basePrice: number) =>
    Math.max(
      1,
      Number(
        (
          basePrice +
          provinceInfo.offsetThb -
          Math.max(0, Number(fleetCardDiscount || 0))
        ).toFixed(2)
      )
    );

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("tms-pinned-fuels-v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.pinned)) setPinnedFuelKeys(parsed.pinned);
        if (typeof parsed.onlyPinned === "boolean") {
          setShowOnlyPinned(parsed.onlyPinned);
        }
      }
    } catch {
      // ignore
    }
    fetch("/api/fuel-prices")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && Array.isArray(d.stations)) setLiveFuel(d);
      })
      .catch(() => {
        // ignore offline
      });
  }, []);

  const savePinPrefs = (nextPinned: string[], nextOnly: boolean) => {
    setPinnedFuelKeys(nextPinned);
    setShowOnlyPinned(nextOnly);
    try {
      window.localStorage.setItem(
        "tms-pinned-fuels-v1",
        JSON.stringify({ pinned: nextPinned, onlyPinned: nextOnly })
      );
    } catch {
      // ignore
    }
  };

  const togglePinFuel = (fuelId: string) => {
    const exists = pinnedFuelKeys.includes(fuelId);
    const next = exists
      ? pinnedFuelKeys.filter((k) => k !== fuelId)
      : [...pinnedFuelKeys, fuelId];
    savePinPrefs(next, next.length === 0 ? false : showOnlyPinned);
  };

  const handleTractorChange = (id: string) => {
    setSelectedTractorId(id);
    const found = tractors.find((t) => t.id === id);
    if (!found) return;
    setRateHeavy(Number(found.fuelRateHeavy ?? 2.6));
    setRateLight(Number(found.fuelRateLight ?? 3.4));
    if (found.hasGenset) setUseReefer(true);
  };

  const calc = useMemo(() => {
    const totalKm = Number(heavyKm || 0) + Number(lightKm || 0);
    const heavyLiters = rateHeavy > 0 ? Number(heavyKm || 0) / rateHeavy : 0;
    const lightLiters = rateLight > 0 ? Number(lightKm || 0) / rateLight : 0;
    const reeferLiters = useReefer
      ? Number(reeferHours || 0) * Number(reeferLitersPerHr || 0)
      : 0;
    const stdLiters = heavyLiters + lightLiters + reeferLiters;
    const stdFuelCost = stdLiters * Number(dieselPrice || 0);

    const depreciation = totalKm * Number(depreciationPerKm || 0);
    const totalDriverFee = Number(shuttleFee || 0) + Number(linehaulFee || 0);
    const totalCost =
      stdFuelCost + depreciation + totalDriverFee + Number(tollAndOther || 0);

    const marginRatio = Math.min(Math.max(Number(targetMarginPct || 0), 0), 80) / 100;
    const recommendedPrice =
      marginRatio < 1 ? Math.ceil(totalCost / (1 - marginRatio) / 50) * 50 : totalCost;
    const activeSellPrice =
      customSellPrice !== "" ? Number(customSellPrice) || 0 : recommendedPrice;

    const netProfit = activeSellPrice - totalCost;
    const actualMarginPct =
      activeSellPrice > 0 ? (netProfit / activeSellPrice) * 100 : 0;
    const wht1 = activeSellPrice * 0.01;
    const cashAfterWht = activeSellPrice - wht1;

    // Fuel Audit
    const hasActual = actualLiters !== "" && Number(actualLiters) > 0;
    const actualL = hasActual ? Number(actualLiters) : 0;
    const diffLiters = hasActual ? actualL - stdLiters : 0; // + means over, - means saved
    const fuelAuditThb = hasActual
      ? diffLiters > 0
        ? diffLiters * Number(dieselPrice || 0)
        : Math.abs(diffLiters) * Number(bonusRatePerLiter || 0)
      : 0;

    return {
      totalKm,
      heavyLiters,
      lightLiters,
      reeferLiters,
      stdLiters,
      stdFuelCost,
      depreciation,
      totalDriverFee,
      totalCost,
      recommendedPrice,
      activeSellPrice,
      netProfit,
      actualMarginPct,
      wht1,
      cashAfterWht,
      hasActual,
      actualL,
      diffLiters,
      fuelAuditThb,
    };
  }, [
    heavyKm,
    lightKm,
    rateHeavy,
    rateLight,
    dieselPrice,
    useReefer,
    reeferHours,
    reeferLitersPerHr,
    depreciationPerKm,
    shuttleFee,
    linehaulFee,
    tollAndOther,
    targetMarginPct,
    customSellPrice,
    actualLiters,
    bonusRatePerLiter,
  ]);

  // Fuel Surcharge sensitivity table (+0, +2, +4, +6 THB/L)
  const fuelScenarios = useMemo(() => {
    const base = Number(dieselPrice || 33.5);
    return [base - 2, base, base + 2, base + 4, base + 6]
      .filter((p) => p > 0)
      .map((price) => {
        const fuelCost = calc.stdLiters * price;
        const total =
          fuelCost + calc.depreciation + calc.totalDriverFee + Number(tollAndOther || 0);
        const profit = calc.activeSellPrice - total;
        const margin =
          calc.activeSellPrice > 0 ? (profit / calc.activeSellPrice) * 100 : 0;
        const suggested =
          Math.ceil(total / (1 - Math.min(targetMarginPct, 80) / 100) / 50) * 50;
        return { price, fuelCost, total, profit, margin, suggested };
      });
  }, [
    dieselPrice,
    calc.stdLiters,
    calc.depreciation,
    calc.totalDriverFee,
    calc.activeSellPrice,
    tollAndOther,
    targetMarginPct,
  ]);

  const handleSendToSales = () => {
    saveSalesLead({
      companyName: "ลูกค้าใหม่ (จากเครื่องคิดเลขราคา)",
      jobType,
      loadingPlace: routeLabel,
      containerSpec: useReefer ? "40' Reefer" : "40' HC",
      monthlyVolume: 10,
      quotedRate: calc.activeSellPrice,
      estimatedCost: Math.round(calc.totalCost),
      creditTermDays: 30,
      stage: "ขอราคา",
      ownerName: "ฝ่ายขาย",
      note: `ราคานี้อ้างอิงราคาน้ำมันดีเซล ${dieselPrice} บาท/ลิตร (ปรับตามอัตรา Fuel Surcharge)`,
      internalNote: `คำนวณจากระยะทาง ${calc.totalKm} กม. ต้นทุน ฿${formatMoney(calc.totalCost)} กำไร ${calc.actualMarginPct.toFixed(1)}%`,
    });
    router.push("/sales");
  };

  if (!ready) {
    return (
      <div className="py-16 text-center text-slate-500 text-sm">
        กำลังโหลดเครื่องคำนวณเรทน้ำมันและตั้งราคา...
      </div>
    );
  }

  const inputCls =
    "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#195c72] focus:outline-none focus:ring-2 focus:ring-cyan-500/20";
  const labelCls = "block text-xs font-semibold text-slate-700 mb-1";

  return (
    <div className="space-y-5">
      {/* Compact Live Thai Fuel Price Board (3-Row Ribbon + Recommended Prices + Collapsible Full Table) */}
      {liveFuel && (() => {
        const gradeMeta =
          FUEL_GRADE_OPTIONS.find((o) => o.key === selectedGradeKey) ||
          FUEL_GRADE_OPTIONS[0];
        const stationPrices = liveFuel.stations
          .map((st) => {
            const found = (st.grades || []).find((g) => g.key === selectedGradeKey);
            const rawPrice =
              found?.price ??
              (selectedGradeKey === "diesel_premium"
                ? st.dieselPremium
                : selectedGradeKey === "diesel_b7"
                ? st.dieselB7
                : undefined);
            if (!rawPrice) return null;
            return {
              brand: st.brand,
              brandTh: st.brandTh,
              color: st.color,
              gradeName: found?.nameTh || gradeMeta.label,
              netPrice: adjustPrice(rawPrice),
            };
          })
          .filter((x): x is NonNullable<typeof x> => x !== null);

        const avgNet =
          stationPrices.length > 0
            ? Number(
                (
                  stationPrices.reduce((s, x) => s + x.netPrice, 0) /
                  stationPrices.length
                ).toFixed(2)
              )
            : adjustPrice(liveFuel.todayAvg);
        const bestStation =
          stationPrices.length > 0
            ? [...stationPrices].sort((a, b) => a.netPrice - b.netPrice)[0]
            : null;
        const recommendedQuotePrice = Number((avgNet + 0.5).toFixed(2)); // +0.50 บ./ล. เผื่อผันผวน

        return (
          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm space-y-2.5">
            {/* Title Bar */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 flex-wrap">
                <Fuel className="h-4 w-4 text-amber-600 shrink-0" />
                <span className="text-sm font-bold text-slate-900">
                  กระดานราคาน้ำมันไทยวันนี้ (บาท/ลิตร)
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    liveFuel.source === "live"
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {liveFuel.source === "live" ? "● Live API" : "ราคากลางอ้างอิง"}
                </span>
                {activeFuelLabel && (
                  <span className="px-2 py-0.5 rounded-full bg-cyan-50 text-[#195c72] border border-cyan-200 text-[11px] font-bold">
                    ใช้อยู่: {activeFuelLabel}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowFullBoard((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold text-slate-700"
              >
                {showFullBoard ? (
                  <>
                    <ChevronUp className="h-3.5 w-3.5" />
                    ซ่อนตารางเต็ม 6 ปั๊ม
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3.5 w-3.5" />
                    ดูตารางเต็มทุกชนิด ({liveFuel.stations.length} ปั๊ม)
                  </>
                )}
              </button>
            </div>

            {/* Row 1: Compact Selector Ribbon (พื้นที่/ภาค -> จังหวัด -> ชนิดน้ำมัน -> ส่วนลด Fleet Card) */}
            <div className="grid grid-cols-2 lg:grid-cols-12 gap-2 rounded-xl bg-slate-50 border border-slate-200 p-2.5 items-center text-xs">
              <div className="lg:col-span-3 flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#195c72] shrink-0" />
                <select
                  aria-label="เลือกภาคหรือพื้นที่"
                  value={selectedRegion}
                  onChange={(e) => {
                    const reg = e.target.value;
                    setSelectedRegion(reg);
                    if (reg !== "ALL") {
                      const first = THAI_PROVINCES_FUEL.find((p) => p.region === reg);
                      if (first) setSelectedProvince(first.name);
                    }
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-800"
                >
                  <option value="ALL">ทุกภาค (77 จว.)</option>
                  {REGIONS.filter((r) => r !== "ALL").map((r) => (
                    <option key={r} value={r}>
                      ภาค{r}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-3">
                <select
                  aria-label="เลือกจังหวัด"
                  value={selectedProvince}
                  onChange={(e) => setSelectedProvince(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-800"
                >
                  {filteredProvinces.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.name} {p.offsetThb > 0 ? `(+${p.offsetThb.toFixed(2)})` : "(กทม.)"}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-3">
                <select
                  aria-label="เลือกชนิดน้ำมัน"
                  value={selectedGradeKey}
                  onChange={(e) => setSelectedGradeKey(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-bold text-[#195c72]"
                >
                  {FUEL_GRADE_OPTIONS.map((g) => (
                    <option key={g.key} value={g.key}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-3 flex items-center gap-1.5 justify-end">
                <span className="text-[11px] font-semibold text-slate-600 whitespace-nowrap">
                  ลด Fleet:
                </span>
                <input
                  type="number"
                  min={0}
                  max={5}
                  step={0.05}
                  value={fleetCardDiscount}
                  onChange={(e) =>
                    setFleetCardDiscount(Math.max(0, Number(e.target.value) || 0))
                  }
                  placeholder="0.00"
                  className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-bold text-emerald-700 text-right"
                />
                <span className="text-[11px] text-slate-500">บ./ล.</span>
              </div>
            </div>

            {/* Row 2: Smart Recommended Prices (3 Actionable 1-Click Cards) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setDieselPrice(recommendedQuotePrice);
                  setActiveFuelLabel(
                    `ราคาแนะนำตั้งขาย (${selectedProvince}) ฿${recommendedQuotePrice.toFixed(2)}`
                  );
                }}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-left transition-colors"
              >
                <div>
                  <div className="text-[11px] font-bold text-amber-900 flex items-center gap-1">
                    <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                    ราคาแนะนำตั้งราคาขาย (+0.50 เผื่อขึ้น)
                  </div>
                  <div className="text-[10px] text-amber-700">
                    กันเซลล์เสนอราคาขาดทุนหากน้ำมันปรับขึ้น
                  </div>
                </div>
                <span className="text-base font-extrabold text-amber-900 whitespace-nowrap">
                  ฿{recommendedQuotePrice.toFixed(2)}
                </span>
              </button>

              {bestStation && (
                <button
                  type="button"
                  onClick={() => {
                    setDieselPrice(bestStation.netPrice);
                    setActiveFuelLabel(
                      `ถูกสุด ${bestStation.brandTh} (${selectedProvince}) ฿${bestStation.netPrice.toFixed(2)}`
                    );
                  }}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-left transition-colors"
                >
                  <div>
                    <div className="text-[11px] font-bold text-emerald-900">
                      🟢 ถูกสุดในพื้นที่ ({bestStation.brandTh})
                    </div>
                    <div className="text-[10px] text-emerald-700">
                      {gradeMeta.label} • {selectedProvince}
                    </div>
                  </div>
                  <span className="text-base font-extrabold text-emerald-800 whitespace-nowrap">
                    ฿{bestStation.netPrice.toFixed(2)}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setDieselPrice(avgNet);
                  setActiveFuelLabel(
                    `เฉลี่ยพื้นที่ (${selectedProvince}) ฿${avgNet.toFixed(2)}`
                  );
                }}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-cyan-200 bg-cyan-50/70 hover:bg-cyan-100/70 text-left transition-colors"
              >
                <div>
                  <div className="text-[11px] font-bold text-[#195c72]">
                    📊 ราคากลางเฉลี่ยพื้นที่ (โควตา พขร.)
                  </div>
                  <div className="text-[10px] text-slate-600">
                    ปรับสุทธิ {provinceInfo.offsetThb - fleetCardDiscount >= 0 ? "+" : ""}
                    {(provinceInfo.offsetThb - fleetCardDiscount).toFixed(2)} บ./ลิตร
                  </div>
                </div>
                <span className="text-base font-extrabold text-[#195c72] whitespace-nowrap">
                  ฿{avgNet.toFixed(2)}
                </span>
              </button>
            </div>

            {/* Row 3: Compact 6-Station Horizontal Strip (Selected Grade Only) */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5">
              {stationPrices.map((st) => {
                const lbl = `${st.brandTh} • ${st.gradeName} (${selectedProvince}) ฿${st.netPrice.toFixed(2)}`;
                const isSel = activeFuelLabel === lbl;
                return (
                  <button
                    key={st.brand}
                    type="button"
                    onClick={() => {
                      setDieselPrice(st.netPrice);
                      setActiveFuelLabel(lbl);
                    }}
                    className={`flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs transition-colors ${
                      isSel
                        ? "bg-cyan-100 border-cyan-400 ring-1 ring-cyan-400"
                        : "bg-slate-50/80 border-slate-200 hover:border-cyan-300 hover:bg-white"
                    }`}
                    title="คลิกเพื่อใช้ราคานี้คำนวณทันที"
                  >
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: st.color }}
                      />
                      <span className="font-bold text-slate-700 truncate">
                        {st.brandTh}
                      </span>
                    </span>
                    <span className="font-extrabold text-[#195c72] whitespace-nowrap">
                      ฿{st.netPrice.toFixed(2)}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Collapsible Full 6-Station All-Grades Board (Hidden by Default) */}
            {showFullBoard && (
              <div className="pt-2.5 border-t border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {(
                      [
                        ["ALL", "ทุกชนิดน้ำมัน"],
                        ["diesel", "เฉพาะดีเซล (รถหัวลาก)"],
                        ["gasohol_benzine", "แก๊สโซฮอล์ / เบนซิน"],
                      ] as const
                    ).map(([k, label]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setFuelCatFilter(k)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                          fuelCatFilter === k
                            ? "bg-slate-900 text-white border-slate-900"
                            : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (pinnedFuelKeys.length === 0) return;
                      savePinPrefs(pinnedFuelKeys, !showOnlyPinned);
                    }}
                    disabled={pinnedFuelKeys.length === 0}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                      showOnlyPinned
                        ? "bg-[#195c72] text-white border-[#195c72]"
                        : pinnedFuelKeys.length > 0
                        ? "bg-cyan-50 text-[#195c72] border-cyan-200"
                        : "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed"
                    }`}
                  >
                    {showOnlyPinned ? <Eye className="h-3 w-3" /> : <Pin className="h-3 w-3" />}
                    {showOnlyPinned ? "แสดงทั้งหมด" : `เฉพาะที่ปักหมุด (${pinnedFuelKeys.length})`}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {liveFuel.stations
                    .map((st) => {
                      const rawGrades = st.grades || [
                        { key: "diesel_b7", nameTh: "ดีเซล B7", price: st.dieselB7, category: "diesel" as const },
                        { key: "diesel_premium", nameTh: "ดีเซลพรีเมียม", price: st.dieselPremium, category: "diesel" as const },
                      ];
                      const visibleGrades = rawGrades.filter((g) => {
                        const fid = `${st.brand}:${g.key}`;
                        if (showOnlyPinned && !pinnedFuelKeys.includes(fid)) return false;
                        if (fuelCatFilter === "diesel" && g.category !== "diesel") return false;
                        if (fuelCatFilter === "gasohol_benzine" && g.category === "diesel") return false;
                        return true;
                      });
                      return { st, visibleGrades };
                    })
                    .filter((x) => x.visibleGrades.length > 0)
                    .map(({ st, visibleGrades }) => (
                      <div key={st.brand} className="rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 space-y-1.5">
                        <div className="flex items-center justify-between border-b border-slate-200/70 pb-1">
                          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: st.color }} />
                            {st.brandTh}
                          </span>
                          <span className="text-[10px] text-slate-400">{visibleGrades.length} ชนิด</span>
                        </div>
                        <div className="space-y-1">
                          {visibleGrades.map((g) => {
                            const fid = `${st.brand}:${g.key}`;
                            const isPinned = pinnedFuelKeys.includes(fid);
                            const netPrice = adjustPrice(g.price);
                            const labelStr = `${st.brandTh} • ${g.nameTh} (${selectedProvince}) ฿${netPrice.toFixed(2)}`;
                            return (
                              <div key={fid} className="flex items-center justify-between gap-1.5 px-2 py-1 rounded-lg bg-white border border-slate-100 text-xs">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDieselPrice(netPrice);
                                    setActiveFuelLabel(labelStr);
                                  }}
                                  className="flex-1 flex items-center justify-between text-left"
                                >
                                  <span className="font-medium text-slate-700 truncate">{g.nameTh}</span>
                                  <span className="font-extrabold text-[#195c72]">฿{netPrice.toFixed(2)}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => togglePinFuel(fid)}
                                  className={`p-0.5 rounded ${isPinned ? "bg-amber-400 text-white" : "text-slate-300 hover:text-amber-600"}`}
                                >
                                  <Pin className="h-3 w-3" />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* Header + 3-Mode Smart Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            คำนวณเรทน้ำมันคนรถ • ต้นทุนบัญชี • ตั้งราคาขาย
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            สลับโหมดตามแผนก (ข้อมูลเชื่อมถึงกัน 100% ไม่ต้องกรอกซ้ำ)
          </p>
        </div>
        <button
          type="button"
          onClick={handleSendToSales}
          className="shrink-0 whitespace-nowrap inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm"
        >
          <ArrowRightCircle className="h-4 w-4 shrink-0" />
          ส่งราคาไปสร้างใบเสนอราคา
        </button>
      </div>

      {/* 3-Mode Tab Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {(
          [
            {
              key: "sales",
              title: "💼 1. ตั้งราคาขาย (Sales & CS)",
              desc: "ดึงระยะ GPS • เลือกเป้ากำไร % • ส่งออกใบเสนอราคา",
            },
            {
              key: "driver",
              title: "⛽ 2. โควตาน้ำมันคนรถ & ตรวจบิล",
              desc: "จ่ายโควตา พขร. • คัดลอกส่ง LINE • ตรวจบิลจริง & GPS ZX",
            },
            {
              key: "accounting",
              title: "📊 3. ต้นทุนบัญชี & Fuel Surcharge",
              desc: "วิเคราะห์ P&L เต็มรูปแบบ • ค่าเสื่อม • หัก 1% • ตารางน้ำมันขึ้น-ลง",
            },
          ] as const
        ).map((tab) => {
          const active = calcMode === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setCalcMode(tab.key)}
              className={`text-left px-3.5 py-2.5 rounded-xl border transition-all ${
                active
                  ? "bg-[#195c72] text-white border-[#195c72] shadow-sm"
                  : "bg-white text-slate-700 border-slate-200 hover:border-cyan-300 hover:bg-slate-50"
              }`}
            >
              <div className="text-xs font-extrabold">{tab.title}</div>
              <div
                className={`text-[11px] mt-0.5 ${
                  active ? "text-cyan-100" : "text-slate-500"
                }`}
              >
                {tab.desc}
              </div>
            </button>
          );
        })}
      </div>

      {/* Main 2-Column Calculator (Filtered Cleanly by calcMode) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT: Input Parameters */}
        <div className="lg:col-span-7 space-y-4">
          {/* Card 1: Route & Fuel Rate (Shown in Sales & Driver modes) */}
          {(calcMode === "sales" || calcMode === "driver") && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Fuel className="h-5 w-5 text-orange-500" />
              1. ระยะทาง & เรทน้ำมันรถหัวลาก (สำหรับให้โควตาคนขับ)
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>เลือกรถหัวลาก (ดึงเรทน้ำมันอัตโนมัติ)</label>
                <select
                  className={inputCls}
                  value={selectedTractorId}
                  onChange={(e) => handleTractorChange(e.target.value)}
                >
                  <option value="">-- ค่ามาตรฐานทั่วไป (2.6 / 3.4 กม./ล.) --</option>
                  {tractors.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fleetCode ? `[${t.fleetCode}] ` : ""}
                      {t.name} (หนัก {t.fuelRateHeavy ?? 2.6} / เบา{" "}
                      {t.fuelRateLight ?? 3.4})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>เส้นทาง / ชื่อจ๊อบ (ใช้อ้างอิง)</label>
                <input
                  className={inputCls}
                  value={routeLabel}
                  onChange={(e) => setRouteLabel(e.target.value)}
                />
              </div>

              <div>
                <label className={labelCls}>ระยะทางตู้หนัก (กม.)</label>
                <input
                  type="number"
                  min={0}
                  step="1"
                  className={inputCls}
                  value={heavyKm}
                  onChange={(e) => setHeavyKm(Number(e.target.value))}
                />
              </div>
              <div>
                <label className={labelCls}>ระยะทางตู้เบา / รถเปล่า (กม.)</label>
                <input
                  type="number"
                  min={0}
                  step="1"
                  className={inputCls}
                  value={lightKm}
                  onChange={(e) => setLightKm(Number(e.target.value))}
                />
              </div>

              <div>
                <label className={labelCls}>เรทกินน้ำมันตู้หนัก (กม./ลิตร)</label>
                <input
                  type="number"
                  min={0.5}
                  step="0.1"
                  className={inputCls}
                  value={rateHeavy}
                  onChange={(e) => setRateHeavy(Number(e.target.value))}
                />
              </div>
              <div>
                <label className={labelCls}>เรทกินน้ำมันตู้เบา (กม./ลิตร)</label>
                <input
                  type="number"
                  min={0.5}
                  step="0.1"
                  className={inputCls}
                  value={rateLight}
                  onChange={(e) => setRateLight(Number(e.target.value))}
                />
              </div>

              <div>
                <label className={labelCls}>ราคาน้ำมันดีเซลวันนี้ (บาท/ลิตร)</label>
                <input
                  type="number"
                  min={1}
                  step="0.1"
                  className={inputCls}
                  value={dieselPrice}
                  onChange={(e) => setDieselPrice(Number(e.target.value))}
                />
              </div>
              <div>
                <label className={labelCls}>ประเภทงาน</label>
                <select
                  className={inputCls}
                  value={jobType}
                  onChange={(e) => setJobType(e.target.value as JobType)}
                >
                  {JOB_TYPES.map((jt) => (
                    <option key={jt} value={jt}>
                      {jt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Reefer Genset Toggle */}
            <div className="rounded-xl bg-sky-50/70 border border-sky-200 p-3.5 space-y-3">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-sky-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useReefer}
                  onChange={(e) => setUseReefer(e.target.checked)}
                  className="h-4 w-4 rounded"
                />
                <Snowflake className="h-4 w-4 text-sky-600" />
                บวกน้ำมันปั่นไฟตู้เย็น (Reefer Genset)
              </label>
              {useReefer && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>จำนวนชั่วโมงปั่นไฟ (ชม.)</label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      className={inputCls}
                      value={reeferHours}
                      onChange={(e) => setReeferHours(Number(e.target.value))}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>อัตราปั่นไฟ (ลิตร/ชม.)</label>
                    <input
                      type="number"
                      min={0}
                      step="0.1"
                      className={inputCls}
                      value={reeferLitersPerHr}
                      onChange={(e) =>
                        setReeferLitersPerHr(Number(e.target.value))
                      }
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
          )}

          {/* Card 1.5: GPS Coordinate Distance Calculator & ZX GPS Actual Costing */}
          <div className="bg-white rounded-2xl border border-cyan-200 p-5 shadow-sm space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#195c72] flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#195c72]" />
                ดึงพิกัด GPS คำนวณระยะทาง &amp; เทียบต้นทุนจริงจากกล่อง GPS (ZX)
              </h2>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-cyan-50 text-[#195c72] border border-cyan-200">
                GPS → ต้นทุน ZX
              </span>
            </div>

            {(() => {
              const customerGpsPoints = state.masters.customers
                .filter((c) => c.latitude && c.longitude)
                .map((c) => ({
                  id: `cust:${c.id}`,
                  name: `ลูกค้า: ${c.name}`,
                  lat: Number(c.latitude),
                  lng: Number(c.longitude),
                }));
              const allPoints = [...GPS_HUBS, ...customerGpsPoints];
              const originPt = allPoints.find((p) => p.id === gpsOriginId) || allPoints[0];
              const destPt = allPoints.find((p) => p.id === gpsDestId) || allPoints[3];
              const oneWayKm = haversineRoadKm(originPt.lat, originPt.lng, destPt.lat, destPt.lng);
              const totalQuotaKm = Number(heavyKm || 0) + Number(lightKm || 0);
              const zxDiffKm = zxActualKm > 0 ? zxActualKm - totalQuotaKm : 0;
              const zxDiffLiters = zxDiffKm / Math.max(0.5, Number(rateHeavy || 2.6));
              const zxDiffBaht = zxDiffLiters * Number(dieselPrice || 32);

              return (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end text-xs">
                    <div className="sm:col-span-4">
                      <label className={labelCls}>พิกัดต้นทาง (ท่าเรือ / ลานรับตู้)</label>
                      <select
                        className={inputCls}
                        value={gpsOriginId}
                        onChange={(e) => setGpsOriginId(e.target.value)}
                      >
                        {allPoints.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-4">
                      <label className={labelCls}>พิกัดปลายทาง (โรงงาน / ลูกค้า)</label>
                      <select
                        className={inputCls}
                        value={gpsDestId}
                        onChange={(e) => setGpsDestId(e.target.value)}
                      >
                        {allPoints.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-4">
                      <button
                        type="button"
                        onClick={() => {
                          setHeavyKm(oneWayKm);
                          setLightKm(oneWayKm);
                          setRouteLabel(`${originPt.name} ⇄ ${destPt.name}`);
                        }}
                        className="w-full h-10 px-3 rounded-lg bg-[#195c72] hover:bg-[#134758] text-white font-bold text-xs shadow-sm whitespace-nowrap truncate"
                      >
                        ดึงระยะ {oneWayKm} กม. (ไป-กลับ {oneWayKm * 2})
                      </button>
                    </div>
                  </div>

                  {/* ZX Actual GPS Reconciliation (Shown in Driver & Accounting modes) */}
                  {(calcMode === "driver" || calcMode === "accounting") && (
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 grid grid-cols-1 sm:grid-cols-3 gap-3 items-center text-xs">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        ระยะวิ่งจริงจากกล่อง GPS / ZX (กม.)
                      </label>
                      <input
                        type="number"
                        min={0}
                        className={inputCls}
                        value={zxActualKm || ""}
                        onChange={(e) => setZxActualKm(Number(e.target.value))}
                        placeholder="กรอก กม. จริงจากระบบ GPS"
                      />
                    </div>
                    <div>
                      <div className="text-slate-500">เทียบโควตามาตรฐาน ({totalQuotaKm} กม.)</div>
                      <div
                        className={`font-extrabold text-sm mt-0.5 ${
                          zxActualKm <= 0
                            ? "text-slate-400"
                            : zxDiffKm > 15
                            ? "text-rose-600"
                            : "text-emerald-700"
                        }`}
                      >
                        {zxActualKm <= 0
                          ? "รอกรอกระยะ GPS จริง"
                          : zxDiffKm > 0
                          ? `วิ่งเกินโควตา +${zxDiffKm} กม.`
                          : `ประหยัดกว่าโควตา ${zxDiffKm} กม.`}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">ส่วนต่างต้นทุนน้ำมัน (ZX)</div>
                      <div
                        className={`font-extrabold text-sm mt-0.5 ${
                          zxActualKm <= 0
                            ? "text-slate-400"
                            : zxDiffBaht > 0
                            ? "text-rose-600"
                            : "text-emerald-700"
                        }`}
                      >
                        {zxActualKm <= 0
                          ? "—"
                          : `${zxDiffBaht > 0 ? "+" : ""}฿${formatMoney(zxDiffBaht)} (${zxDiffLiters.toFixed(1)} ล.)`}
                      </div>
                    </div>
                  </div>
                  )}
                </>
              );
            })()}
          </div>

          {/* Card 2: Accounting Costs & Driver Fees (Shown in Sales & Accounting modes) */}
          {(calcMode === "sales" || calcMode === "accounting") && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Calculator className="h-5 w-5 text-[#195c72]" />
              2. ต้นทุนค่าเที่ยว พขร. & ค่าเสื่อม (สำหรับบัญชีคำนวณกำไร)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>ค่าเที่ยววิ่งยาว พขร. (บาท)</label>
                <input
                  type="number"
                  min={0}
                  step="50"
                  className={inputCls}
                  value={linehaulFee}
                  onChange={(e) => setLinehaulFee(Number(e.target.value))}
                />
              </div>
              <div>
                <label className={labelCls}>ค่าทอยตู้ / แบ่งขาเพิ่ม (บาท — ถ้ามี)</label>
                <input
                  type="number"
                  min={0}
                  step="50"
                  className={inputCls}
                  value={shuttleFee}
                  onChange={(e) => setShuttleFee(Number(e.target.value))}
                />
              </div>
              <div>
                <label className={labelCls}>ค่าเสื่อมรถ + ยาง (บาท/กม.)</label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  className={inputCls}
                  value={depreciationPerKm}
                  onChange={(e) => setDepreciationPerKm(Number(e.target.value))}
                />
              </div>
              <div>
                <label className={labelCls}>ค่าทางด่วน / ค่าใช้จ่ายบริษัทอื่น (บาท)</label>
                <input
                  type="number"
                  min={0}
                  step="10"
                  className={inputCls}
                  value={tollAndOther}
                  onChange={(e) => setTollAndOther(Number(e.target.value))}
                />
              </div>
            </div>
          </div>
          )}

          {/* Card 3: Driver Fuel Audit (Shown in Driver & Accounting modes) */}
          {(calcMode === "driver" || calcMode === "accounting") && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              3. ตรวจเทียบน้ำมันเติมจริงของคนขับ (Fuel Audit — โบนัส / หักเกิน)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>
                  น้ำมันที่คนขับเติมจริงตามบิล (ลิตร — เว้นว่างถ้ายังไม่วิ่ง)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  className={inputCls}
                  value={actualLiters}
                  onChange={(e) => setActualLiters(e.target.value)}
                  placeholder={`โควตามาตรฐาน ${calc.stdLiters.toFixed(1)} ลิตร`}
                />
              </div>
              <div>
                <label className={labelCls}>โบนัสประหยัดน้ำมัน (บาท/ลิตร)</label>
                <input
                  type="number"
                  min={0}
                  step="1"
                  className={inputCls}
                  value={bonusRatePerLiter}
                  onChange={(e) => setBonusRatePerLiter(Number(e.target.value))}
                />
              </div>
            </div>

            {calc.hasActual && (
              <div
                className={`rounded-xl p-4 border text-sm flex items-start gap-3 ${
                  calc.diffLiters > 3
                    ? "bg-rose-50 border-rose-200 text-rose-800"
                    : calc.diffLiters > 0
                    ? "bg-amber-50 border-amber-200 text-amber-900"
                    : "bg-emerald-50 border-emerald-200 text-emerald-800"
                }`}
              >
                {calc.diffLiters > 0 ? (
                  <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
                )}
                <div>
                  {calc.diffLiters > 0 ? (
                    <>
                      <div className="font-bold">
                        เติมเกินเกณฑ์มาตรฐาน +{calc.diffLiters.toFixed(2)} ลิตร
                      </div>
                      <div className="text-xs mt-0.5">
                        มูลค่าส่วนเกิน: <strong>฿{formatMoney(calc.fuelAuditThb)}</strong>{" "}
                        {calc.diffLiters > 3
                          ? "(เกิน 3 ลิตร — ควรตรวจสอบบิลและพฤติกรรมขับขี่)"
                          : "(อยู่ในเกณฑ์อนุโลมเล็กน้อย)"}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="font-bold">
                        ประหยัดน้ำมันกว่าเกณฑ์ {Math.abs(calc.diffLiters).toFixed(2)} ลิตร!
                      </div>
                      <div className="text-xs mt-0.5">
                        โบนัสประหยัดน้ำมันที่ควรจ่าย พขร.:{" "}
                        <strong>฿{formatMoney(calc.fuelAuditThb)}</strong>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
          )}
        </div>

        {/* RIGHT: Live Results (Filtered Cleanly by calcMode) */}
        <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-20">
          {/* Box A: Driver Fuel Quota (Always shown in Driver mode, compact in others) */}
          {(calcMode === "driver" || calcMode === "accounting") && (
          <div className="bg-[#102336] text-white rounded-2xl p-5 shadow-md space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                โควตาน้ำมันมาตรฐานสำหรับคนขับ (Driver Quota)
              </div>
              <button
                type="button"
                onClick={async () => {
                  const text = [
                    `⛽ [โควตาน้ำมันคนรถ] ${routeLabel || "เส้นทางมาตรฐาน"}`,
                    `ระยะทาง: ตู้หนัก ${heavyKm} กม. (${rateHeavy} กม./ล.) + ตู้เบา ${lightKm} กม. (${rateLight} กม./ล.)`,
                    useReefer ? `❄️ ปั่นไฟตู้เย็น: ${reeferHours} ชม. (+${calc.reeferLiters.toFixed(1)} ล.)` : null,
                    `✅ โควตารวม: ${calc.stdLiters.toFixed(1)} ลิตร (฿${formatMoney(calc.stdFuelCost)} @ ฿${dieselPrice.toFixed(2)}/ล.)`,
                  ]
                    .filter(Boolean)
                    .join("\n");
                  try {
                    await navigator.clipboard.writeText(text);
                    setCopiedQuota(true);
                    showToast("คัดลอกโควตาน้ำมันส่ง LINE ให้ พขร. เรียบร้อย!");
                    setTimeout(() => setCopiedQuota(false), 2500);
                  } catch {
                    showToast("ไม่สามารถคัดลอกได้");
                  }
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-cyan-200 text-[11px] font-bold"
              >
                {copiedQuota ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                คัดลอกส่ง LINE
              </button>
            </div>
            <div className="flex items-baseline justify-between">
              <div className="text-3xl font-bold">
                {calc.stdLiters.toFixed(2)}{" "}
                <span className="text-base font-normal text-slate-300">ลิตร</span>
              </div>
              <div className="text-xl font-bold text-amber-300">
                ฿{formatMoney(calc.stdFuelCost)}
              </div>
            </div>
            <div className="text-xs text-slate-300 space-y-1 pt-2 border-t border-slate-700">
              <div className="flex justify-between">
                <span>ขาตู้หนัก ({heavyKm} กม. ÷ {rateHeavy})</span>
                <span>{calc.heavyLiters.toFixed(2)} ลิตร</span>
              </div>
              <div className="flex justify-between">
                <span>ขาตู้เบา ({lightKm} กม. ÷ {rateLight})</span>
                <span>{calc.lightLiters.toFixed(2)} ลิตร</span>
              </div>
              {useReefer && (
                <div className="flex justify-between text-sky-300">
                  <span>ปั่นไฟตู้เย็น ({reeferHours} ชม.)</span>
                  <span>+{calc.reeferLiters.toFixed(2)} ลิตร</span>
                </div>
              )}
            </div>
          </div>
          )}

          {/* Box B: Accounting Cost & Profit + Sales Target Pricing (Shown in Sales & Accounting modes) */}
          {(calcMode === "sales" || calcMode === "accounting") && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Briefcase className="h-5 w-5 text-emerald-700" />
                ตั้งราคาขาย & สรุปกำไรสุทธิ
              </h2>
            </div>

            <div>
              <label className={labelCls}>เลือกเป้ากำไรที่เซลล์ต้องการ (%)</label>
              <div className="grid grid-cols-5 gap-1.5">
                {[15, 20, 25, 30, 35].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => {
                      setTargetMarginPct(pct);
                      setCustomSellPrice("");
                    }}
                    className={`py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                      targetMarginPct === pct && customSellPrice === ""
                        ? "bg-[#195c72] text-white border-[#195c72]"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className={labelCls}>
                ราคาเสนอขายจริง (เว้นว่าง = ใช้ราคาแนะนำ ฿{formatMoney(calc.recommendedPrice)})
              </label>
              <input
                type="number"
                min={0}
                step="50"
                className={inputCls}
                value={customSellPrice}
                onChange={(e) => setCustomSellPrice(e.target.value)}
                placeholder={String(calc.recommendedPrice)}
              />
            </div>

            {/* P&L Breakdown */}
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-600">ค่าน้ำมันมาตรฐาน</span>
                <span className="font-semibold">฿{formatMoney(calc.stdFuelCost)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">
                  ค่าเสื่อมรถ/ยาง ({calc.totalKm} กม. × {depreciationPerKm})
                </span>
                <span className="font-semibold">฿{formatMoney(calc.depreciation)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">รวมค่าเที่ยว พขร. (วิ่งยาว+ทอย)</span>
                <span className="font-semibold">฿{formatMoney(calc.totalDriverFee)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">ค่าทางด่วน / อื่นๆ</span>
                <span className="font-semibold">฿{formatMoney(tollAndOther)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-300 font-bold text-rose-700 text-sm">
                <span>ต้นทุนรวม (จุดคุ้มทุน)</span>
                <span>฿{formatMoney(calc.totalCost)}</span>
              </div>
              <div className="flex justify-between font-bold text-[#195c72] text-base">
                <span>ราคาเสนอขายลูกค้า</span>
                <span>฿{formatMoney(calc.activeSellPrice)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-300 font-bold text-base">
                <span className="text-slate-800">กำไรสุทธิต่อเที่ยว</span>
                <span
                  className={
                    calc.netProfit >= 0 ? "text-emerald-700" : "text-rose-600"
                  }
                >
                  ฿{formatMoney(calc.netProfit)} ({calc.actualMarginPct.toFixed(1)}%)
                </span>
              </div>
              <div className="flex justify-between text-[11px] text-slate-500">
                <span>เงินสดรับโอนหลังหัก 50 ทวิ 1% (฿{formatMoney(calc.wht1)})</span>
                <span>฿{formatMoney(calc.cashAfterWht)}</span>
              </div>
            </div>
          </div>
          )}

          {/* Box C: Fuel Surcharge Sensitivity Table (Always open in Accounting, Collapsible in Sales) */}
          {(calcMode === "accounting" || calcMode === "sales") && (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
            <button
              type="button"
              onClick={() => setShowSurcharge((v) => !v)}
              className="w-full flex items-center justify-between text-sm font-bold text-slate-900"
            >
              <span className="inline-flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-amber-600" />
                ตาราง Fuel Surcharge (ถ้าน้ำมันขึ้น–ลง)
              </span>
              {calcMode === "sales" && (
                <span className="text-xs text-slate-500 inline-flex items-center gap-1">
                  {showSurcharge ? (
                    <>ซ่อน <ChevronUp className="h-4 w-4" /></>
                  ) : (
                    <>กางดู <ChevronDown className="h-4 w-4" /></>
                  )}
                </span>
              )}
            </button>
            {(calcMode === "accounting" || showSurcharge) && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-right">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="p-2 text-left">ดีเซล (บ./ล.)</th>
                    <th className="p-2">ต้นทุนรวม</th>
                    <th className="p-2">กำไรคงเหลือ</th>
                    <th className="p-2">ราคาแนะนำ ({targetMarginPct}%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {fuelScenarios.map((row) => (
                    <tr
                      key={row.price}
                      className={
                        row.price === dieselPrice
                          ? "bg-cyan-50/70 font-bold"
                          : ""
                      }
                    >
                      <td className="p-2 text-left">{row.price.toFixed(2)}</td>
                      <td className="p-2">฿{formatMoney(row.total)}</td>
                      <td
                        className={`p-2 ${
                          row.profit >= 0 ? "text-emerald-700" : "text-rose-600"
                        }`}
                      >
                        ฿{formatMoney(row.profit)}
                      </td>
                      <td className="p-2 text-[#195c72] font-semibold">
                        ฿{formatMoney(row.suggested)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            )}
          </div>
          )}
        </div>
      </div>

      {/* Standard Route Rate Card & Costing Matrix (FreightRule + StandardCost) */}
      <RouteRateCardPanel />
    </div>
  );
}
