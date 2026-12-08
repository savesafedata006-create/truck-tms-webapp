import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { TMSState } from "@/types/tms";
import { createSeedState } from "./seed";

const STORAGE_KEY = "truck-tms-pro-state-v1";
const WORKSPACE_ID = "default";

export type StorageMode = "supabase" | "local";

let cachedClient: SupabaseClient | null | undefined;

export function getSupabaseClient(): SupabaseClient | null {
  if (cachedClient !== undefined) return cachedClient;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && anonKey) {
    cachedClient = createClient(url, anonKey);
  } else {
    cachedClient = null;
  }
  return cachedClient;
}

export function getStorageMode(): StorageMode {
  return getSupabaseClient() ? "supabase" : "local";
}

function normalizeState(raw: TMSState): TMSState {
  return {
    ...raw,
    masters: {
      drivers: raw.masters?.drivers || [],
      vehicles: raw.masters?.vehicles || [],
      containers: raw.masters?.containers || [],
      customers: raw.masters?.customers || [],
      loading: raw.masters?.loading || [],
      pickup: raw.masters?.pickup || [],
      returns: raw.masters?.returns || [],
    },
  };
}

function readLocalState(): TMSState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TMSState;
    if (parsed && parsed.masters && Array.isArray(parsed.jobs)) {
      return normalizeState(parsed);
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

function writeLocalState(state: TMSState): boolean {
  if (typeof window === "undefined") return true;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export async function loadTMSState(): Promise<{
  state: TMSState;
  mode: StorageMode;
}> {
  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("tms_workspace_state")
        .select("payload")
        .eq("workspace_id", WORKSPACE_ID)
        .maybeSingle();

      if (!error && data?.payload) {
        const remoteState = normalizeState(data.payload as TMSState);
        writeLocalState(remoteState);
        return { state: remoteState, mode: "supabase" };
      }
    } catch {
      // Fall back to local cache if offline
    }
  }

  const local = readLocalState();
  if (local) {
    return { state: local, mode: supabase ? "supabase" : "local" };
  }

  const seeded = createSeedState();
  writeLocalState(seeded);
  return { state: seeded, mode: supabase ? "supabase" : "local" };
}

export async function saveTMSState(state: TMSState): Promise<{
  ok: boolean;
  mode: StorageMode;
  error?: string;
}> {
  const localOk = writeLocalState(state);

  const supabase = getSupabaseClient();
  if (!supabase) {
    if (!localOk) {
      return {
        ok: false,
        mode: "local",
        error:
          "พื้นที่จัดเก็บในเบราว์เซอร์ (LocalStorage) เต็ม! แนะนำสำรองข้อมูล .json หรือเชื่อม Supabase Cloud",
      };
    }
    return { ok: true, mode: "local" };
  }

  try {
    const { error } = await supabase.from("tms_workspace_state").upsert(
      {
        workspace_id: WORKSPACE_ID,
        payload: state,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "workspace_id" }
    );
    if (error) {
      return { ok: false, mode: "supabase", error: error.message };
    }
    return { ok: true, mode: "supabase" };
  } catch (err) {
    return {
      ok: false,
      mode: "supabase",
      error: err instanceof Error ? err.message : "Cloud sync failed",
    };
  }
}

export function resetLocalSeedState(): TMSState {
  const seeded = createSeedState();
  writeLocalState(seeded);
  return seeded;
}
