import { NextResponse } from "next/server";

export interface FuelGradeItem {
  key: string;
  nameTh: string;
  price: number;
  category: "diesel" | "gasohol" | "benzine";
}

export interface FuelStationPrice {
  brand: string;
  brandTh: string;
  dieselB7: number;
  dieselPremium: number;
  color: string;
  grades: FuelGradeItem[];
}

const DEFAULT_GRADES = (
  b7: number,
  prem: number,
  g95 = 35.85,
  g91 = 35.48,
  e20 = 33.74
): FuelGradeItem[] => [
  { key: "diesel_b7", nameTh: "ดีเซล B7", price: b7, category: "diesel" },
  { key: "diesel_premium", nameTh: "ดีเซลพรีเมียม", price: prem, category: "diesel" },
  { key: "gasohol_95", nameTh: "แก๊สโซฮอล์ 95", price: g95, category: "gasohol" },
  { key: "gasohol_91", nameTh: "แก๊สโซฮอล์ 91", price: g91, category: "gasohol" },
  { key: "gasohol_e20", nameTh: "แก๊สโซฮอล์ E20", price: e20, category: "gasohol" },
];

const FALLBACK_STATIONS: FuelStationPrice[] = [
  {
    brand: "PTT",
    brandTh: "ปตท. (OR)",
    dieselB7: 32.94,
    dieselPremium: 44.94,
    color: "#0ea5e9",
    grades: DEFAULT_GRADES(32.94, 44.94),
  },
  {
    brand: "Bangchak",
    brandTh: "บางจาก",
    dieselB7: 32.94,
    dieselPremium: 46.14,
    color: "#10b981",
    grades: DEFAULT_GRADES(32.94, 46.14),
  },
  {
    brand: "PT",
    brandTh: "พีที (PT)",
    dieselB7: 32.94,
    dieselPremium: 44.94,
    color: "#16a34a",
    grades: DEFAULT_GRADES(32.94, 44.94),
  },
  {
    brand: "Shell",
    brandTh: "เชลล์",
    dieselB7: 33.44,
    dieselPremium: 49.84,
    color: "#eab308",
    grades: DEFAULT_GRADES(33.44, 49.84, 36.35, 35.98, 34.24),
  },
  {
    brand: "Caltex",
    brandTh: "คาลเท็กซ์",
    dieselB7: 32.94,
    dieselPremium: 46.14,
    color: "#ef4444",
    grades: DEFAULT_GRADES(32.94, 46.14),
  },
  {
    brand: "Susco",
    brandTh: "ซัสโก้",
    dieselB7: 32.94,
    dieselPremium: 44.94,
    color: "#f97316",
    grades: DEFAULT_GRADES(32.94, 44.94),
  },
];

const HISTORY_7D = [
  { label: "6 วันก่อน", price: 32.94 },
  { label: "5 วันก่อน", price: 32.94 },
  { label: "4 วันก่อน", price: 33.14 },
  { label: "3 วันก่อน", price: 33.14 },
  { label: "2 วันก่อน", price: 32.94 },
  { label: "เมื่อวาน", price: 32.94 },
  { label: "วันนี้", price: 32.94 },
];

function classifyGrade(key: string, name: string): "diesel" | "gasohol" | "benzine" {
  const k = `${key} ${name}`.toLowerCase();
  if (k.includes("diesel") || k.includes("ดีเซล")) return "diesel";
  if (k.includes("gasohol") || k.includes("e20") || k.includes("e85") || k.includes("แก๊สโซฮอล์")) {
    return "gasohol";
  }
  return "benzine";
}

function buildGrades(
  obj: Record<string, { name?: string; price?: string }> | undefined,
  fallbackGrades: FuelGradeItem[]
): FuelGradeItem[] {
  if (!obj) return fallbackGrades;
  const list: FuelGradeItem[] = [];
  for (const [key, item] of Object.entries(obj)) {
    const n = Number(item?.price);
    if (!Number.isFinite(n) || n <= 10) continue;
    const rawName = (item?.name || key).trim();
    list.push({
      key,
      nameTh: rawName,
      price: Number(n.toFixed(2)),
      category: classifyGrade(key, rawName),
    });
  }
  if (list.length === 0) return fallbackGrades;
  // Sort: diesel first, then gasohol, then benzine
  const order = { diesel: 0, gasohol: 1, benzine: 2 };
  return list.sort((a, b) => order[a.category] - order[b.category] || a.price - b.price);
}

export async function GET() {
  let source: "live" | "fallback" = "fallback";
  let stations = FALLBACK_STATIONS;
  let updatedAt = new Date().toISOString();

  try {
    const res = await fetch("https://api.chnwt.dev/thai-oil-api/latest", {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(3500),
    });
    if (res.ok) {
      const json = (await res.json()) as {
        response?: {
          date?: string;
          stations?: Record<
            string,
            Record<string, { name?: string; price?: string }>
          >;
        };
      };
      const st = json?.response?.stations;
      if (st) {
        const parseNum = (v?: string, fb = 32.94) => {
          const n = Number(v);
          return Number.isFinite(n) && n > 10 ? n : fb;
        };
        const pickDiesel = (
          obj?: Record<string, { price?: string }>,
          fb = 32.94
        ) =>
          parseNum(
            obj?.diesel?.price ||
              obj?.diesel_b7?.price ||
              obj?.hi_diesel_s?.price,
            fb
          );
        const pickPrem = (
          obj?: Record<string, { price?: string }>,
          fb = 45.94
        ) =>
          parseNum(
            obj?.premium_diesel?.price ||
              obj?.hi_premium_diesel_s?.price ||
              obj?.vpower_diesel?.price,
            fb
          );

        stations = [
          {
            brand: "PTT",
            brandTh: "ปตท. (OR)",
            dieselB7: pickDiesel(st.ptt, 32.94),
            dieselPremium: pickPrem(st.ptt, 44.94),
            color: "#0ea5e9",
            grades: buildGrades(st.ptt, FALLBACK_STATIONS[0].grades),
          },
          {
            brand: "Bangchak",
            brandTh: "บางจาก",
            dieselB7: pickDiesel(st.bcp, 32.94),
            dieselPremium: pickPrem(st.bcp, 46.14),
            color: "#10b981",
            grades: buildGrades(st.bcp, FALLBACK_STATIONS[1].grades),
          },
          {
            brand: "PT",
            brandTh: "พีที (PT)",
            dieselB7: pickDiesel(st.pt, 32.94),
            dieselPremium: pickPrem(st.pt, 44.94),
            color: "#16a34a",
            grades: buildGrades(st.pt, FALLBACK_STATIONS[2].grades),
          },
          {
            brand: "Shell",
            brandTh: "เชลล์",
            dieselB7: pickDiesel(st.shell, 33.44),
            dieselPremium: pickPrem(st.shell, 49.84),
            color: "#eab308",
            grades: buildGrades(st.shell, FALLBACK_STATIONS[3].grades),
          },
          {
            brand: "Caltex",
            brandTh: "คาลเท็กซ์",
            dieselB7: pickDiesel(st.caltex, 32.94),
            dieselPremium: pickPrem(st.caltex, 46.14),
            color: "#ef4444",
            grades: buildGrades(st.caltex, FALLBACK_STATIONS[4].grades),
          },
          {
            brand: "Susco",
            brandTh: "ซัสโก้",
            dieselB7: pickDiesel(st.susco, 32.94),
            dieselPremium: pickPrem(st.susco, 44.94),
            color: "#f97316",
            grades: buildGrades(st.susco, FALLBACK_STATIONS[5].grades),
          },
        ];
        source = "live";
        if (json?.response?.date) updatedAt = json.response.date;
      }
    }
  } catch {
    // Graceful fallback when offline or upstream API unreachable
  }

  const todayAvg =
    stations.reduce((s, x) => s + x.dieselB7, 0) / stations.length;
  const history = HISTORY_7D.map((h, i) =>
    i === HISTORY_7D.length - 1
      ? { ...h, price: Number(todayAvg.toFixed(2)) }
      : h
  );

  return NextResponse.json({
    source,
    updatedAt,
    todayAvg: Number(todayAvg.toFixed(2)),
    stations,
    history,
  });
}
