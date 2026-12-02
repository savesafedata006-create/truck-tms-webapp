import { NextResponse } from "next/server";

export interface FuelStationPrice {
  brand: string;
  brandTh: string;
  dieselB7: number;
  dieselPremium: number;
  color: string;
}

const FALLBACK_STATIONS: FuelStationPrice[] = [
  { brand: "PTT", brandTh: "ปตท. (OR)", dieselB7: 32.94, dieselPremium: 44.94, color: "#0ea5e9" },
  { brand: "Bangchak", brandTh: "บางจาก", dieselB7: 32.94, dieselPremium: 46.14, color: "#10b981" },
  { brand: "PT", brandTh: "พีที (PT)", dieselB7: 32.94, dieselPremium: 44.94, color: "#16a34a" },
  { brand: "Shell", brandTh: "เชลล์", dieselB7: 33.44, dieselPremium: 49.84, color: "#eab308" },
  { brand: "Caltex", brandTh: "คาลเท็กซ์", dieselB7: 32.94, dieselPremium: 46.14, color: "#ef4444" },
  { brand: "Susco", brandTh: "ซัสโก้", dieselB7: 32.94, dieselPremium: 44.94, color: "#f97316" },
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
          },
          {
            brand: "Bangchak",
            brandTh: "บางจาก",
            dieselB7: pickDiesel(st.bcp, 32.94),
            dieselPremium: pickPrem(st.bcp, 46.14),
            color: "#10b981",
          },
          {
            brand: "PT",
            brandTh: "พีที (PT)",
            dieselB7: pickDiesel(st.pt, 32.94),
            dieselPremium: pickPrem(st.pt, 44.94),
            color: "#16a34a",
          },
          {
            brand: "Shell",
            brandTh: "เชลล์",
            dieselB7: pickDiesel(st.shell, 33.44),
            dieselPremium: pickPrem(st.shell, 49.84),
            color: "#eab308",
          },
          {
            brand: "Caltex",
            brandTh: "คาลเท็กซ์",
            dieselB7: pickDiesel(st.caltex, 32.94),
            dieselPremium: pickPrem(st.caltex, 46.14),
            color: "#ef4444",
          },
          {
            brand: "Susco",
            brandTh: "ซัสโก้",
            dieselB7: pickDiesel(st.susco, 32.94),
            dieselPremium: pickPrem(st.susco, 44.94),
            color: "#f97316",
          },
        ];
        if (json.response?.date) updatedAt = json.response.date;
        source = "live";
      }
    }
  } catch {
    // Graceful fallback if offline or API slow
  }

  const todayAvg = Number(
    (
      stations.reduce((s, x) => s + x.dieselB7, 0) / Math.max(stations.length, 1)
    ).toFixed(2)
  );
  const history = HISTORY_7D.map((h, i) =>
    i === HISTORY_7D.length - 1 ? { ...h, price: todayAvg } : h
  );

  return NextResponse.json({
    source,
    updatedAt,
    todayAvg,
    stations,
    history,
  });
}
