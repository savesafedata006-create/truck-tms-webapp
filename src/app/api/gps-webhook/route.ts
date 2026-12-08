import { NextResponse } from "next/server";

export interface GpsTelemetryEvent {
  receivedAt: string;
  source: string;
  deviceId: string;
  plateNo?: string;
  lat: number;
  lng: number;
  speedKmh: number;
  odometerKm?: number;
  geofenceEvent?: "ENTER" | "EXIT" | "NONE";
  geofenceName?: string;
}

// In-memory ring buffer for live diagnostics (stateless serverless preview; ready for Supabase insert)
const recentEvents: GpsTelemetryEvent[] = [];

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "Truck TMS Pro — Traccar / GPS Box Webhook Receiver",
    endpoint: "/api/gps-webhook",
    supportedSources: ["traccar", "zx-gps", "custom-json"],
    recentCount: recentEvents.length,
    recentEvents: recentEvents.slice(0, 20),
    samplePayload: {
      source: "traccar",
      deviceId: "TR-001",
      plateNo: "70-1234 ชบ.",
      lat: 13.0827,
      lng: 100.8833,
      speedKmh: 62,
      odometerKm: 185420,
      geofenceEvent: "ENTER",
      geofenceName: "ท่าเรือแหลมฉบัง ท่า B4",
    },
  });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const device = (body.device || {}) as Record<string, unknown>;
    const position = (body.position || body) as Record<string, unknown>;
    const geofence = (body.geofence || {}) as Record<string, unknown>;
    const eventObj = (body.event || {}) as Record<string, unknown>;

    const lat = Number(position.latitude ?? position.lat ?? 0);
    const lng = Number(position.longitude ?? position.lng ?? 0);
    const speedRaw = Number(position.speed ?? position.speedKmh ?? 0);
    const deviceId = String(
      device.uniqueId ?? body.deviceId ?? device.id ?? "UNKNOWN"
    );
    const plateNo = String(
      device.name ?? body.plateNo ?? ""
    ).trim() || undefined;
    const odometerKm =
      position.odometerKm !== undefined
        ? Number(position.odometerKm)
        : undefined;

    const rawType = String(eventObj.type ?? body.geofenceEvent ?? "").toLowerCase();
    const geofenceEvent: "ENTER" | "EXIT" | "NONE" = rawType.includes("enter")
      ? "ENTER"
      : rawType.includes("exit")
      ? "EXIT"
      : "NONE";

    const record: GpsTelemetryEvent = {
      receivedAt: new Date().toISOString(),
      source: String(body.source || (body.position ? "traccar" : "custom-json")),
      deviceId,
      plateNo,
      lat,
      lng,
      speedKmh: Math.round(speedRaw * 10) / 10,
      odometerKm,
      geofenceEvent,
      geofenceName: String(geofence.name ?? body.geofenceName ?? "").trim() || undefined,
    };

    recentEvents.unshift(record);
    if (recentEvents.length > 50) recentEvents.pop();

    return NextResponse.json({
      ok: true,
      accepted: true,
      event: record,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid GPS JSON payload" },
      { status: 400 }
    );
  }
}
