"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type {
  AuditFieldChange,
  AuditLogEntry,
  Booking,
  CompanyProfile,
  ContainerTrip,
  DailyExpenseEntry,
  DepartmentRole,
  DeptRequest,
  DriverBlacklistEntry,
  JobBillingStatus,
  JobDocument,
  JobNoteEntry,
  MaintenanceLog,
  MasterEntry,
  MasterKind,
  ModuleVisibility,
  RealtimeAlert,
  RouteRateRule,
  SalesActivityLog,
  SalesExpense,
  SalesLead,
  ShorePayment,
  SparePartItem,
  StockMovement,
  SystemUser,
  TMSState,
  TripCost,
  TripExpense,
  TripIncident,
  TripLeg,
  TripPhotoSlot,
  TripPreCheck,
  TripStage,
  Wht50TawiStatus,
} from "@/types/tms";
import { DEFAULT_MODULE_VISIBILITY } from "@/types/tms";
import { generateId, todayISO } from "@/lib/calculations";
import {
  loadTMSState,
  resetLocalSeedState,
  saveTMSState,
  type StorageMode,
} from "@/lib/repository";

const EMPTY_STATE: TMSState = {
  masters: {
    drivers: [],
    vehicles: [],
    containers: [],
    customers: [],
    loading: [],
    pickup: [],
    returns: [],
  },
  jobs: [],
  salesLeads: [],
  auditLogs: [],
  users: [],
};

const FIELD_LABELS: Record<string, string> = {
  customerCode: "รหัสลูกค้า",
  name: "ชื่อ",
  contactPerson: "ผู้ติดต่อ",
  phone: "เบอร์โทร",
  email: "อีเมล",
  lineId: "LINE ID",
  taxId: "เลขผู้เสียภาษี",
  branch: "สาขา",
  creditTermDays: "เครดิตเทอม (วัน)",
  customerGrade: "เกรดลูกค้า",
  address: "ที่อยู่",
  province: "จังหวัด",
  district: "อำเภอ/เขต",
  latitude: "ละติจูด (Lat)",
  longitude: "ลองจิจูด (Lng)",
  googleMapsUrl: "ลิงก์ Google Maps",
  receiptName: "ชื่อออกใบเสร็จ",
  receiptAddress: "ที่อยู่ออกใบเสร็จ",
  receiptPhone: "เบอร์โทรออกใบเสร็จ",
  note: "หมายเหตุ",
};

function diffMasterEntry(
  prev: MasterEntry,
  next: Omit<MasterEntry, "id">
): AuditFieldChange[] {
  const changes: AuditFieldChange[] = [];
  const keys = new Set([...Object.keys(prev), ...Object.keys(next)]);
  for (const key of keys) {
    if (key === "id") continue;
    const before = String((prev as unknown as Record<string, unknown>)[key] ?? "").trim();
    const after = String((next as unknown as Record<string, unknown>)[key] ?? "").trim();
    if (before !== after) {
      changes.push({
        field: FIELD_LABELS[key] || key,
        before: before || "—",
        after: after || "—",
      });
    }
  }
  return changes;
}

interface TMSContextValue {
  state: TMSState;
  ready: boolean;
  mode: StorageMode;
  syncing: boolean;
  toast: string | null;
  activeRole: DepartmentRole;
  setActiveRole: (role: DepartmentRole) => void;
  showToast: (msg: string) => void;
  alerts: RealtimeAlert[];
  activePopups: RealtimeAlert[];
  dismissPopup: (id: string) => void;
  markAllAlertsRead: () => void;
  pushAlert: (alert: Omit<RealtimeAlert, "id" | "timestamp" | "read">) => void;
  saveBooking: (
    data: Omit<Booking, "id" | "containers">,
    existingId?: string
  ) => string;
  deleteBooking: (bookingId: string) => void;
  cancelBooking: (bookingId: string, reason: string, dryRunFee?: number) => void;
  restoreBooking: (bookingId: string) => void;
  addBlacklistEntry: (entry: Omit<DriverBlacklistEntry, "id" | "createdAt">) => void;
  deleteBlacklistEntry: (id: string) => void;
  createDeptRequest: (req: Omit<DeptRequest, "id" | "status" | "createdAt">) => void;
  respondDeptRequest: (
    id: string,
    status: "อนุมัติแล้ว" | "ปฏิเสธ",
    responseData: string,
    respondedBy: string
  ) => void;
  toggleLockedPeriod: (yearMonth: string) => void;
  saveTrip: (
    bookingId: string,
    data: Omit<ContainerTrip, "id" | "expenses" | "cost">,
    existingTripId?: string
  ) => string | null;
  deleteTrip: (bookingId: string, tripId: string) => void;
  updateTripStage: (
    bookingId: string,
    tripId: string,
    stage: TripStage,
    by?: string,
    podImage?: string
  ) => void;
  saveTripPreCheck: (
    bookingId: string,
    tripId: string,
    check: TripPreCheck
  ) => void;
  saveTripPhoto: (
    bookingId: string,
    tripId: string,
    slot: TripPhotoSlot,
    dataUrl: string
  ) => void;
  toggleTripWaitingTimer: (
    bookingId: string,
    tripId: string,
    location?: string
  ) => void;
  reportTripIncident: (
    bookingId: string,
    tripId: string,
    incident: Omit<TripIncident, "id" | "timestamp" | "resolved">
  ) => void;
  resolveTripIncident: (
    bookingId: string,
    tripId: string,
    incidentId: string
  ) => void;
  saveTripLeg: (
    bookingId: string,
    tripId: string,
    leg: Omit<TripLeg, "id">,
    existingLegId?: string
  ) => void;
  deleteTripLeg: (bookingId: string, tripId: string, legId: string) => void;
  emergencySwapTractor: (
    bookingId: string,
    tripId: string,
    params: {
      incidentId?: string;
      handoverLocation: string;
      driverAFee: number;
      markTractorAMaintenance: boolean;
      driverBRef?: string;
      driverBName: string;
      driverBPhone?: string;
      tractorB: string;
      driverBFee: number;
    }
  ) => void;
  saveTripCost: (bookingId: string, tripId: string, cost: TripCost) => void;
  saveExpense: (
    bookingId: string,
    tripId: string,
    expense: Omit<TripExpense, "id">,
    existingExpenseId?: string
  ) => void;
  deleteExpense: (
    bookingId: string,
    tripId: string,
    expenseId: string
  ) => void;
  saveMaster: (
    kind: MasterKind,
    entry: Omit<MasterEntry, "id">,
    existingId?: string
  ) => void;
  deleteMaster: (kind: MasterKind, id: string) => void;
  updateBookingAccounting: (
    bookingId: string,
    patch: {
      billingStatus?: JobBillingStatus;
      billingNoteNo?: string;
      wht50TawiStatus?: Wht50TawiStatus;
      invoiceDueDate?: string;
      paidAmount?: number;
      paidDate?: string;
      paidBank?: string;
      paidWhtAmount?: number;
    }
  ) => void;
  addJobDocument: (
    bookingId: string,
    doc: Omit<JobDocument, "id" | "uploadedAt">
  ) => void;
  deleteJobDocument: (bookingId: string, docId: string) => void;
  addJobNote: (
    bookingId: string,
    note: Omit<JobNoteEntry, "id" | "timestamp">
  ) => void;
  deleteJobNote: (bookingId: string, noteId: string) => void;
  saveSalesLead: (
    lead: Omit<SalesLead, "id" | "quoteNo" | "createdAt">,
    existingId?: string
  ) => void;
  deleteSalesLead: (id: string) => void;
  convertLeadToBooking: (leadId: string) => string | null;
  addSalesActivity: (
    leadId: string,
    activity: Omit<SalesActivityLog, "id" | "timestamp">
  ) => void;
  addSalesExpense: (expense: Omit<SalesExpense, "id" | "status">) => void;
  approveSalesExpense: (id: string) => void;
  saveSystemUser: (
    user: Omit<SystemUser, "id">,
    existingId?: string
  ) => void;
  deleteSystemUser: (id: string) => void;
  updateCompanyProfile: (profile: CompanyProfile) => void;
  addVehicleMaintenance: (
    vehicleId: string,
    log: Omit<MaintenanceLog, "id">
  ) => void;
  updateVehicleMaintenance: (
    vehicleId: string,
    logId: string,
    patch: Partial<MaintenanceLog>
  ) => void;
  deleteVehicleMaintenance: (vehicleId: string, logId: string) => void;
  saveShorePayment: (entry: Omit<ShorePayment, "id">, id?: string) => void;
  confirmShorePayments: (ids: string[]) => void;
  deleteShorePayment: (id: string) => void;
  saveSparePart: (item: Omit<SparePartItem, "id">, id?: string) => void;
  deleteSparePart: (id: string) => void;
  recordStockMovement: (
    mv: Omit<StockMovement, "id" | "totalAmount">,
    alsoLogMaintenance?: boolean
  ) => void;
  addDailyExpense: (entry: Omit<DailyExpenseEntry, "id">) => void;
  deleteDailyExpense: (id: string) => void;
  setPettyCashOpening: (amount: number) => void;
  toggleDriverLeaveDate: (driverName: string, isoDate: string) => void;
  saveRouteRate: (rule: Omit<RouteRateRule, "id">, id?: string) => void;
  deleteRouteRate: (id: string) => void;
  importFullState: (incoming: TMSState) => void;
  resetDemoData: () => void;
  moduleVisibility: ModuleVisibility;
  setModuleVisibility: (next: Partial<ModuleVisibility>) => void;
}

const TMSContext = createContext<TMSContextValue | null>(null);

export function TMSProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<TMSState>(EMPTY_STATE);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<StorageMode>("local");
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [activeRole, setActiveRoleState] = useState<DepartmentRole>("admin");
  const [alerts, setAlerts] = useState<RealtimeAlert[]>([]);
  const [activePopups, setActivePopups] = useState<RealtimeAlert[]>([]);
  const [moduleVisibility, setModuleVisibilityState] = useState<ModuleVisibility>(
    DEFAULT_MODULE_VISIBILITY
  );

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("truck-tms-module-visibility-v2");
      if (raw) {
        const parsed = JSON.parse(raw);
        setModuleVisibilityState({ ...DEFAULT_MODULE_VISIBILITY, ...parsed });
      }
    } catch {
      // ignore
    }
  }, []);

  const setModuleVisibility = useCallback((patch: Partial<ModuleVisibility>) => {
    setModuleVisibilityState((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(
          "truck-tms-module-visibility-v2",
          JSON.stringify(next)
        );
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const playAlertTone = useCallback((urgent: boolean) => {
    if (typeof window === "undefined") return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = urgent ? "triangle" : "sine";
      osc.frequency.setValueAtTime(urgent ? 880 : 660, ctx.currentTime);
      if (urgent) {
        osc.frequency.setValueAtTime(1046, ctx.currentTime + 0.14);
      }
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.34);
    } catch {
      // Browser autoplay policy may block audio until user interacts
    }
  }, []);

  const dismissPopup = useCallback((id: string) => {
    setActivePopups((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const markAllAlertsRead = useCallback(() => {
    setAlerts((prev) => {
      const next = prev.map((a) => ({ ...a, read: true }));
      try {
        window.localStorage.setItem("truck-tms-alerts-v1", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const receiveAlert = useCallback(
    (item: RealtimeAlert) => {
      setAlerts((prev) => {
        if (prev.some((a) => a.id === item.id)) return prev;
        const next = [item, ...prev].slice(0, 30);
        try {
          window.localStorage.setItem("truck-tms-alerts-v1", JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      setActivePopups((prev) => {
        if (prev.some((p) => p.id === item.id)) return prev;
        return [item, ...prev].slice(0, 4);
      });
      playAlertTone(item.level === "urgent");
      const ttl = item.level === "urgent" ? 18000 : 8000;
      setTimeout(() => {
        setActivePopups((prev) => prev.filter((p) => p.id !== item.id));
      }, ttl);
    },
    [playAlertTone]
  );

  const pushAlert = useCallback(
    (alert: Omit<RealtimeAlert, "id" | "timestamp" | "read">) => {
      const item: RealtimeAlert = {
        ...alert,
        id: `AL-${generateId().slice(0, 8)}`,
        timestamp: new Date().toISOString(),
        read: false,
      };
      receiveAlert(item);
      if (typeof window !== "undefined" && "BroadcastChannel" in window) {
        try {
          const ch = new BroadcastChannel("truck-tms-realtime");
          ch.postMessage({ type: "ALERT", payload: item });
          ch.close();
        } catch {
          // ignore
        }
      }
    },
    [receiveAlert]
  );

  // Cross-tab live sync (State + Real-Time Popup Alerts)
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const savedAlerts = window.localStorage.getItem("truck-tms-alerts-v1");
      if (savedAlerts) {
        const parsed = JSON.parse(savedAlerts) as RealtimeAlert[];
        if (Array.isArray(parsed)) setAlerts(parsed.slice(0, 30));
      }
    } catch {
      // ignore
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === "truck-tms-pro-state-v1" && e.newValue) {
        try {
          const incoming = JSON.parse(e.newValue) as TMSState;
          if (incoming && incoming.masters && Array.isArray(incoming.jobs)) {
            setState(incoming);
          }
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener("storage", onStorage);

    let ch: BroadcastChannel | null = null;
    if ("BroadcastChannel" in window) {
      try {
        ch = new BroadcastChannel("truck-tms-realtime");
        ch.onmessage = (ev) => {
          if (ev.data?.type === "ALERT" && ev.data?.payload) {
            receiveAlert(ev.data.payload as RealtimeAlert);
          }
        };
      } catch {
        // ignore
      }
    }

    return () => {
      window.removeEventListener("storage", onStorage);
      ch?.close();
    };
  }, [receiveAlert]);

  const setActiveRole = useCallback((role: DepartmentRole) => {
    setActiveRoleState(role);
    try {
      window.localStorage.setItem("truck-tms-active-role", role);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(
        "truck-tms-active-role"
      ) as DepartmentRole | null;
      if (saved) setActiveRoleState(saved);
    } catch {
      // ignore
    }
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    let active = true;
    loadTMSState().then((res) => {
      if (!active) return;
      setState(res.state);
      setMode(res.mode);
      setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const commit = useCallback(
    (updater: (prev: TMSState) => TMSState) => {
      setState((prev) => {
        const next = updater(prev);
        setSyncing(true);
        saveTMSState(next)
          .then((res) => {
            if (!res.ok && res.error) {
              setToast(`⚠️ ${res.error}`);
            }
          })
          .finally(() => setSyncing(false));
        return next;
      });
    },
    []
  );

  const saveBooking = useCallback(
    (data: Omit<Booking, "id" | "containers">, existingId?: string) => {
      let targetId = existingId || "";
      commit((prev) => {
        if (existingId) {
          return {
            ...prev,
            jobs: prev.jobs.map((j) =>
              j.id === existingId ? { ...j, ...data } : j
            ),
          };
        }
        const maxNum = prev.jobs.reduce((max, j) => {
          const parsed = Number(j.id.replace(/\D/g, ""));
          return Number.isFinite(parsed) && parsed > max ? parsed : max;
        }, 148);
        targetId = `BK-${String(maxNum + 1).padStart(4, "0")}`;
        const qty = Math.max(1, Number(data.quantity) || 1);
        const autoContainers: ContainerTrip[] = Array.from(
          { length: qty },
          () => ({
            id: generateId(),
            number: "",
            size: data.temperature ? "40' Reefer" : "40 ฟุต",
            stage: "รอบรรจุ" as const,
            dispatchCustomer: data.customer,
            dispatchCustomerRef: data.customerRef,
            expenses: [],
          })
        );
        const created: Booking = {
          ...data,
          id: targetId,
          containers: autoContainers,
        };
        return { ...prev, jobs: [created, ...prev.jobs] };
      });
      if (!targetId) {
        // Compute synchronously if updater hasn't run yet (React 18 batching safety)
        const maxNum = state.jobs.reduce((max, j) => {
          const parsed = Number(j.id.replace(/\D/g, ""));
          return Number.isFinite(parsed) && parsed > max ? parsed : max;
        }, 148);
        targetId = `BK-${String(maxNum + 1).padStart(4, "0")}`;
      }
      showToast(existingId ? "อัปเดตบุ๊กกิ้งแล้ว" : `สร้างบุ๊กกิ้ง ${targetId} แล้ว`);
      return targetId;
    },
    [commit, showToast, state.jobs]
  );

  const deleteBooking = useCallback(
    (bookingId: string) => {
      commit((prev) => ({
        ...prev,
        jobs: prev.jobs.filter((j) => j.id !== bookingId),
      }));
      showToast(`ลบบุ๊กกิ้ง ${bookingId} แล้ว`);
    },
    [commit, showToast]
  );

  const saveTrip = useCallback(
    (
      bookingId: string,
      data: Omit<ContainerTrip, "id" | "expenses" | "cost">,
      existingTripId?: string
    ) => {
      const targetId = existingTripId || generateId();
      commit((prev) => ({
        ...prev,
        jobs: prev.jobs.map((j) => {
          if (j.id !== bookingId) return j;
          if (existingTripId) {
            return {
              ...j,
              containers: j.containers.map((c) =>
                c.id === existingTripId ? { ...c, ...data } : c
              ),
            };
          }
          const created: ContainerTrip = {
            ...data,
            id: targetId,
            expenses: [],
          };
          return { ...j, containers: [...j.containers, created] };
        }),
      }));
      showToast(existingTripId ? "บันทึกข้อมูลตู้แล้ว" : "เพิ่มตู้เข้าบุ๊กกิ้งแล้ว");
      return targetId;
    },
    [commit, showToast]
  );

  const deleteTrip = useCallback(
    (bookingId: string, tripId: string) => {
      commit((prev) => ({
        ...prev,
        jobs: prev.jobs.map((j) =>
          j.id === bookingId
            ? { ...j, containers: j.containers.filter((c) => c.id !== tripId) }
            : j
        ),
      }));
      showToast("ลบรายการตู้แล้ว");
    },
    [commit, showToast]
  );

  const updateTripStage = useCallback(
    (
      bookingId: string,
      tripId: string,
      stage: TripStage,
      by = "ฝ่ายจัดรถ",
      podImage?: string
    ) => {
      const nowIso = new Date().toISOString();
      const today = todayISO();
      commit((prev) => ({
        ...prev,
        jobs: prev.jobs.map((j) => {
          if (j.id !== bookingId) return j;
          return {
            ...j,
            containers: j.containers.map((c) => {
              if (c.id !== tripId) return c;
              const history = [
                ...(c.statusHistory || []),
                { stage, timestamp: nowIso, by },
              ];
              return {
                ...c,
                stage,
                returnDate:
                  stage === "คืนตู้" ? c.returnDate || today : c.returnDate,
                podImage: podImage !== undefined ? podImage : c.podImage,
                statusHistory: history,
              };
            }),
          };
        }),
      }));
      showToast(`อัปเดตสถานะเป็น "${stage}" แล้ว`);
      pushAlert({
        level: stage === "คืนตู้" ? "success" : "info",
        title: `🚛 อัปเดตสถานะงาน: ${stage}`,
        message: `${bookingId}${by ? ` โดย ${by}` : ""}`,
        href: stage === "คืนตู้" ? "/accounting" : "/dispatch",
        targetRoles:
          stage === "คืนตู้"
            ? ["admin", "dispatch", "accounting"]
            : ["admin", "dispatch"],
      });
    },
    [commit, showToast, pushAlert]
  );

  const reportTripIncident = useCallback(
    (
      bookingId: string,
      tripId: string,
      incident: Omit<TripIncident, "id" | "timestamp" | "resolved">
    ) => {
      const created: TripIncident = {
        ...incident,
        id: generateId(),
        timestamp: new Date().toISOString(),
        resolved: false,
      };
      commit((prev) => ({
        ...prev,
        jobs: prev.jobs.map((j) =>
          j.id === bookingId
            ? {
                ...j,
                containers: j.containers.map((c) =>
                  c.id === tripId
                    ? { ...c, incidents: [created, ...(c.incidents || [])] }
                    : c
                ),
              }
            : j
        ),
      }));
      showToast(`ส่งแจ้งปัญหา "${incident.issueType}" ไปยังออฟฟิศแล้ว`);
      pushAlert({
        level: "urgent",
        title: `🚨 แจ้งปัญหาหน้างาน: ${incident.issueType}`,
        message: `${bookingId} · พขร. ${incident.reportedBy}: ${incident.detail}`,
        href: "/dispatch",
        targetRoles: ["admin", "dispatch", "fleet_fuel"],
      });
    },
    [commit, showToast, pushAlert]
  );

  const resolveTripIncident = useCallback(
    (bookingId: string, tripId: string, incidentId: string) => {
      commit((prev) => ({
        ...prev,
        jobs: prev.jobs.map((j) =>
          j.id === bookingId
            ? {
                ...j,
                containers: j.containers.map((c) =>
                  c.id === tripId
                    ? {
                        ...c,
                        incidents: (c.incidents || []).map((inc) =>
                          inc.id === incidentId
                            ? { ...inc, resolved: true }
                            : inc
                        ),
                      }
                    : c
                ),
              }
            : j
        ),
      }));
      showToast("ปิดเคสปัญหาเรียบร้อยแล้ว");
    },
    [commit, showToast]
  );

  const saveTripLeg = useCallback(
    (
      bookingId: string,
      tripId: string,
      leg: Omit<TripLeg, "id">,
      existingLegId?: string
    ) => {
      const id = existingLegId || generateId();
      commit((prev) => ({
        ...prev,
        jobs: prev.jobs.map((j) => {
          if (j.id !== bookingId) return j;
          return {
            ...j,
            containers: j.containers.map((c) => {
              if (c.id !== tripId) return c;
              const currentLegs = c.legs || [];
              const nextLegs = existingLegId
                ? currentLegs.map((l) =>
                    l.id === existingLegId ? { ...leg, id } : l
                  )
                : [...currentLegs, { ...leg, id }];
              const totalFee = nextLegs.reduce(
                (sum, l) => sum + Number(l.driverFee || 0) + Number(l.allowance || 0),
                0
              );
              const nextCost: TripCost = {
                heavy: c.cost?.heavy ?? 0,
                light: c.cost?.light ?? 0,
                diesel: c.cost?.diesel ?? 33.5,
                driverFee: totalFee,
                freightRevenue: c.cost?.freightRevenue ?? j.freightRate ?? 0,
              };
              return { ...c, legs: nextLegs, cost: nextCost };
            }),
          };
        }),
      }));
      showToast("บันทึกขาวิ่ง & ค่าเที่ยวคนขับแล้ว (อัปเดตต้นทุนอัตโนมัติ)");
    },
    [commit, showToast]
  );

  const deleteTripLeg = useCallback(
    (bookingId: string, tripId: string, legId: string) => {
      commit((prev) => ({
        ...prev,
        jobs: prev.jobs.map((j) => {
          if (j.id !== bookingId) return j;
          return {
            ...j,
            containers: j.containers.map((c) => {
              if (c.id !== tripId) return c;
              const nextLegs = (c.legs || []).filter((l) => l.id !== legId);
              const totalFee = nextLegs.reduce(
                (sum, l) => sum + Number(l.driverFee || 0) + Number(l.allowance || 0),
                0
              );
              return {
                ...c,
                legs: nextLegs,
                cost: c.cost
                  ? { ...c.cost, driverFee: nextLegs.length > 0 ? totalFee : c.cost.driverFee }
                  : c.cost,
              };
            }),
          };
        }),
      }));
      showToast("ลบขาวิ่งแล้ว");
    },
    [commit, showToast]
  );

  const emergencySwapTractor = useCallback(
    (
      bookingId: string,
      tripId: string,
      params: {
        incidentId?: string;
        handoverLocation: string;
        driverAFee: number;
        markTractorAMaintenance: boolean;
        driverBRef?: string;
        driverBName: string;
        driverBPhone?: string;
        tractorB: string;
        driverBFee: number;
      }
    ) => {
      const nowIso = new Date().toISOString();
      commit((prev) => {
        let brokenTractorName = "";
        const nextJobs = prev.jobs.map((j) => {
          if (j.id !== bookingId) return j;
          return {
            ...j,
            containers: j.containers.map((c) => {
              if (c.id !== tripId) return c;
              brokenTractorName = c.tractor || "";
              const existingLegs = c.legs && c.legs.length > 0 ? [...c.legs] : [];
              if (existingLegs.length === 0 && c.driver) {
                existingLegs.push({
                  id: generateId(),
                  role: "วิ่งเต็มเที่ยว (มือ 1)",
                  driverRef: c.driverRef,
                  driver: c.driver,
                  driverPhone: c.driverPhone,
                  tractor: c.tractor,
                  routeSegment: `${j.pickupYard || "ต้นทาง"} → ${params.handoverLocation} (รถเสีย)`,
                  startAt: c.pickup,
                  endAt: nowIso.slice(0, 16),
                  driverFee: Number(params.driverAFee) || 0,
                  note: `สลับหัวฉุกเฉินที่ ${params.handoverLocation}`,
                });
              } else if (existingLegs.length > 0) {
                const lastIdx = existingLegs.length - 1;
                existingLegs[lastIdx] = {
                  ...existingLegs[lastIdx],
                  driverFee: Number(params.driverAFee) || existingLegs[lastIdx].driverFee,
                  endAt: nowIso.slice(0, 16),
                  note: `สลับหัวฉุกเฉินที่ ${params.handoverLocation}`,
                };
              }

              existingLegs.push({
                id: generateId(),
                role: "สลับหัวฉุกเฉิน (รับช่วงต่อ)",
                driverRef: params.driverBRef,
                driver: params.driverBName,
                driverPhone: params.driverBPhone,
                tractor: params.tractorB,
                routeSegment: `${params.handoverLocation} → ${j.returnYard || "ปลายทาง"}`,
                startAt: nowIso.slice(0, 16),
                driverFee: Number(params.driverBFee) || 0,
                note: `รับช่วงต่อจาก ${c.driver || "พขร. เดิม"} (${brokenTractorName || "-"})`,
              });

              const totalFee = existingLegs.reduce(
                (sum, l) => sum + Number(l.driverFee || 0) + Number(l.allowance || 0),
                0
              );

              return {
                ...c,
                driverRef: params.driverBRef,
                driver: params.driverBName,
                driverPhone: params.driverBPhone || "",
                tractor: params.tractorB,
                legs: existingLegs,
                cost: {
                  heavy: c.cost?.heavy ?? 0,
                  light: c.cost?.light ?? 0,
                  diesel: c.cost?.diesel ?? 33.5,
                  driverFee: totalFee,
                  freightRevenue: c.cost?.freightRevenue ?? j.freightRate ?? 0,
                },
                incidents: (c.incidents || []).map((inc) =>
                  params.incidentId && inc.id === params.incidentId
                    ? { ...inc, resolved: true }
                    : inc
                ),
                statusHistory: [
                  ...(c.statusHistory || []),
                  {
                    stage: c.stage,
                    timestamp: nowIso,
                    by: `สลับหัวฉุกเฉิน → ${params.driverBName} (${params.tractorB})`,
                  },
                ],
              };
            }),
          };
        });

        const nextVehicles = prev.masters.vehicles.map((v) => {
          if (
            params.markTractorAMaintenance &&
            brokenTractorName &&
            v.name === brokenTractorName
          ) {
            return {
              ...v,
              vehicleStatus: "ซ่อมบำรุง" as const,
              currentLocation: `รถเสียที่ ${params.handoverLocation}`,
            };
          }
          if (params.tractorB && v.name === params.tractorB) {
            return { ...v, vehicleStatus: "กำลังวิ่ง" as const };
          }
          return v;
        });

        return {
          ...prev,
          jobs: nextJobs,
          masters: { ...prev.masters, vehicles: nextVehicles },
        };
      });
      showToast(
        `สลับหัวฉุกเฉินส่งต่อให้ ${params.driverBName} (${params.tractorB}) เรียบร้อย!`
      );
    },
    [commit, showToast]
  );

  const saveTripCost = useCallback(
    (bookingId: string, tripId: string, cost: TripCost) => {
      commit((prev) => ({
        ...prev,
        jobs: prev.jobs.map((j) =>
          j.id === bookingId
            ? {
                ...j,
                containers: j.containers.map((c) =>
                  c.id === tripId ? { ...c, cost } : c
                ),
              }
            : j
        ),
      }));
      showToast("บันทึกต้นทุนและกำไรเที่ยวรถแล้ว");
    },
    [commit, showToast]
  );

  const saveExpense = useCallback(
    (
      bookingId: string,
      tripId: string,
      expense: Omit<TripExpense, "id">,
      existingExpenseId?: string
    ) => {
      const id = existingExpenseId || generateId();
      commit((prev) => ({
        ...prev,
        jobs: prev.jobs.map((j) =>
          j.id === bookingId
            ? {
                ...j,
                containers: j.containers.map((c) => {
                  if (c.id !== tripId) return c;
                  const list = c.expenses || [];
                  const nextList = existingExpenseId
                    ? list.map((e) =>
                        e.id === existingExpenseId ? { ...expense, id } : e
                      )
                    : [...list, { ...expense, id }];
                  return { ...c, expenses: nextList };
                }),
              }
            : j
        ),
      }));
      showToast("บันทึกค่าเบิกคืนแล้ว");
    },
    [commit, showToast]
  );

  const deleteExpense = useCallback(
    (bookingId: string, tripId: string, expenseId: string) => {
      commit((prev) => ({
        ...prev,
        jobs: prev.jobs.map((j) =>
          j.id === bookingId
            ? {
                ...j,
                containers: j.containers.map((c) =>
                  c.id === tripId
                    ? {
                        ...c,
                        expenses: (c.expenses || []).filter(
                          (e) => e.id !== expenseId
                        ),
                      }
                    : c
                ),
              }
            : j
        ),
      }));
      showToast("ลบรายการค่าเบิกคืนแล้ว");
    },
    [commit, showToast]
  );

  const saveMaster = useCallback(
    (
      kind: MasterKind,
      entry: Omit<MasterEntry, "id">,
      existingId?: string
    ) => {
      const id = existingId || generateId();
      commit((prev) => {
        const list = prev.masters[kind] || [];
        const oldEntry = existingId
          ? list.find((m) => m.id === existingId)
          : undefined;
        const nextList = existingId
          ? list.map((m) => (m.id === existingId ? { ...entry, id } : m))
          : [...list, { ...entry, id }];

        const changes = oldEntry ? diffMasterEntry(oldEntry, entry) : undefined;
        const log: AuditLogEntry = {
          id: generateId(),
          timestamp: new Date().toISOString(),
          entityType: kind,
          entityId: id,
          entityName: entry.name,
          action: existingId ? "UPDATE" : "CREATE",
          summary: existingId
            ? `แก้ไขข้อมูล (${changes?.length || 0} รายการ)`
            : "เพิ่มข้อมูลใหม่เข้าสู่ระบบ",
          changes,
        };

        return {
          ...prev,
          masters: { ...prev.masters, [kind]: nextList },
          auditLogs: [log, ...(prev.auditLogs || [])].slice(0, 300),
        };
      });
      showToast(existingId ? "อัปเดตข้อมูลหลักแล้ว" : "เพิ่มข้อมูลหลักแล้ว");
    },
    [commit, showToast]
  );

  const deleteMaster = useCallback(
    (kind: MasterKind, id: string) => {
      commit((prev) => {
        const list = prev.masters[kind] || [];
        const target = list.find((m) => m.id === id);
        const log: AuditLogEntry = {
          id: generateId(),
          timestamp: new Date().toISOString(),
          entityType: kind,
          entityId: id,
          entityName: target?.name || id,
          action: "DELETE",
          summary: "ลบรายการออกจากระบบ",
        };
        return {
          ...prev,
          masters: {
            ...prev.masters,
            [kind]: list.filter((m) => m.id !== id),
          },
          auditLogs: [log, ...(prev.auditLogs || [])].slice(0, 300),
        };
      });
      showToast("ลบข้อมูลหลักแล้ว");
    },
    [commit, showToast]
  );

  const updateBookingAccounting = useCallback(
    (
      bookingId: string,
      patch: {
        billingStatus?: JobBillingStatus;
        billingNoteNo?: string;
        wht50TawiStatus?: Wht50TawiStatus;
        invoiceDueDate?: string;
        paidAmount?: number;
        paidDate?: string;
        paidBank?: string;
        paidWhtAmount?: number;
      }
    ) => {
      commit((prev) => ({
        ...prev,
        jobs: prev.jobs.map((j) =>
          j.id === bookingId ? { ...j, ...patch } : j
        ),
      }));
      showToast("อัปเดตสถานะบัญชีเรียบร้อย");
    },
    [commit, showToast]
  );

  const addJobDocument = useCallback(
    (bookingId: string, doc: Omit<JobDocument, "id" | "uploadedAt">) => {
      const created: JobDocument = {
        ...doc,
        id: generateId(),
        uploadedAt: new Date().toISOString(),
      };
      commit((prev) => ({
        ...prev,
        jobs: prev.jobs.map((j) =>
          j.id === bookingId
            ? { ...j, documents: [created, ...(j.documents || [])] }
            : j
        ),
      }));
      showToast(`เพิ่มเอกสาร "${doc.title}" แล้ว`);
    },
    [commit, showToast]
  );

  const deleteJobDocument = useCallback(
    (bookingId: string, docId: string) => {
      commit((prev) => ({
        ...prev,
        jobs: prev.jobs.map((j) =>
          j.id === bookingId
            ? {
                ...j,
                documents: (j.documents || []).filter((d) => d.id !== docId),
              }
            : j
        ),
      }));
      showToast("ลบเอกสารออกจากแฟ้มงานแล้ว");
    },
    [commit, showToast]
  );

  const addJobNote = useCallback(
    (bookingId: string, note: Omit<JobNoteEntry, "id" | "timestamp">) => {
      const created: JobNoteEntry = {
        ...note,
        id: generateId(),
        timestamp: new Date().toISOString(),
      };
      commit((prev) => ({
        ...prev,
        jobs: prev.jobs.map((j) =>
          j.id === bookingId
            ? {
                ...j,
                accountingNotes: [created, ...(j.accountingNotes || [])],
              }
            : j
        ),
      }));
      showToast("บันทึกโน้ตเพิ่มเติมแล้ว");
    },
    [commit, showToast]
  );

  const deleteJobNote = useCallback(
    (bookingId: string, noteId: string) => {
      commit((prev) => ({
        ...prev,
        jobs: prev.jobs.map((j) =>
          j.id === bookingId
            ? {
                ...j,
                accountingNotes: (j.accountingNotes || []).filter(
                  (n) => n.id !== noteId
                ),
              }
            : j
        ),
      }));
      showToast("ลบโน้ตแล้ว");
    },
    [commit, showToast]
  );

  const saveSalesLead = useCallback(
    (
      lead: Omit<SalesLead, "id" | "quoteNo" | "createdAt">,
      existingId?: string
    ) => {
      let autoCreatedCustomer = false;
      commit((prev) => {
        const list = prev.salesLeads || [];
        const customers = prev.masters.customers || [];
        const cleanCompany = lead.companyName.trim();
        const customerExists =
          !cleanCompany ||
          customers.some(
            (c) => c.name.trim().toLowerCase() === cleanCompany.toLowerCase()
          );

        let nextCustomers = customers;
        let nextAuditLogs = prev.auditLogs || [];
        let assignedCustomerCode = lead.customerCode;

        if (!customerExists) {
          autoCreatedCustomer = true;
          const maxCusNum = customers.reduce((max, c) => {
            const m = (c.customerCode || "").match(/(\d+)$/);
            const n = m ? Number(m[1]) : 0;
            return n > max ? n : max;
          }, customers.length);
          assignedCustomerCode = `CUS-${String(maxCusNum + 1).padStart(3, "0")}`;
          const newCustomer: MasterEntry = {
            id: `C-${generateId().slice(0, 6)}`,
            customerCode: assignedCustomerCode,
            name: cleanCompany,
            contactPerson: lead.contactPerson || undefined,
            phone: lead.phone || undefined,
            taxId: lead.customerTaxId || undefined,
            creditTermDays: lead.creditTermDays ?? 30,
            customerGrade: "B",
            receiptName: cleanCompany,
            note: `สร้างอัตโนมัติจากฝ่ายขาย (${lead.ownerName || "Sales"})`,
          };
          nextCustomers = [newCustomer, ...customers];
          nextAuditLogs = [
            {
              id: `LOG-${generateId().slice(0, 6)}`,
              timestamp: new Date().toISOString(),
              entityType: "customers" as const,
              entityId: newCustomer.id,
              entityName: cleanCompany,
              action: "CREATE" as const,
              summary: `เพิ่มลูกค้าใหม่อัตโนมัติจากหน้าฝ่ายขาย (${assignedCustomerCode})`,
            },
            ...nextAuditLogs,
          ].slice(0, 120);
        }

        if (existingId) {
          return {
            ...prev,
            masters: { ...prev.masters, customers: nextCustomers },
            auditLogs: nextAuditLogs,
            salesLeads: list.map((item) =>
              item.id === existingId
                ? {
                    ...item,
                    ...lead,
                    customerCode: assignedCustomerCode || item.customerCode,
                    revision: (item.revision || 0) + 1,
                  }
                : item
            ),
          };
        }
        const nextNum = list.length + 1;
        const ym = todayISO().slice(0, 7).replace("-", "");
        const created: SalesLead = {
          ...lead,
          customerCode: assignedCustomerCode,
          id: generateId(),
          quoteNo: `QT-${ym}-${String(nextNum).padStart(3, "0")}`,
          createdAt: new Date().toISOString(),
        };
        return {
          ...prev,
          masters: { ...prev.masters, customers: nextCustomers },
          auditLogs: nextAuditLogs,
          salesLeads: [created, ...list],
        };
      });
      showToast(
        existingId
          ? "อัปเดตใบเสนอราคาแล้ว (เพิ่มรอบแก้ไข Rev.)"
          : autoCreatedCustomer
          ? "สร้างใบเสนอราคา & เพิ่มลูกค้าใหม่เข้าทะเบียนกลางอัตโนมัติแล้ว ✓"
          : "สร้างใบเสนอราคาใหม่แล้ว"
      );
    },
    [commit, showToast]
  );

  const deleteSalesLead = useCallback(
    (id: string) => {
      commit((prev) => ({
        ...prev,
        salesLeads: (prev.salesLeads || []).filter((l) => l.id !== id),
      }));
      showToast("ลบรายการงานขายแล้ว");
    },
    [commit, showToast]
  );

  const convertLeadToBooking = useCallback(
    (leadId: string) => {
      const lead = (state.salesLeads || []).find((l) => l.id === leadId);
      if (!lead) return null;

      const maxNum = state.jobs.reduce((max, j) => {
        const parsed = Number(j.id.replace(/\D/g, ""));
        return Number.isFinite(parsed) && parsed > max ? parsed : max;
      }, 148);
      const nextBookingId = `BK-${String(maxNum + 1).padStart(4, "0")}`;

      commit((prev) => {
        const existingCustomer = prev.masters.customers.find(
          (c) => c.name.trim() === lead.companyName.trim()
        );
        const customerId = existingCustomer?.id || generateId();
        const nextCustomers = existingCustomer
          ? prev.masters.customers
          : [
              ...prev.masters.customers,
              {
                id: customerId,
                customerCode: `CUS-${String(prev.masters.customers.length + 1).padStart(3, "0")}`,
                name: lead.companyName.trim(),
                contactPerson: lead.contactPerson,
                phone: lead.phone,
                creditTermDays: lead.creditTermDays ?? 30,
                customerGrade: "B" as const,
                receiptName: lead.companyName.trim(),
              },
            ];

        const newBooking: Booking = {
          id: nextBookingId,
          jobType: lead.jobType,
          refDocNo: lead.quoteNo,
          customer: lead.companyName.trim(),
          customerRef: customerId,
          quantity: 1,
          plannedPickup: todayISO(),
          pickupYard: lead.pickupYard || "",
          returnYard: lead.returnYard || "",
          cargo: lead.containerSpec || "",
          freightRate: lead.quotedRate || 0,
          billingStatus: "ยังไม่วางบิล",
          wht50TawiStatus: "ยังไม่ได้รับ",
          containers: [],
          accountingNotes: lead.note
            ? [
                {
                  id: generateId(),
                  timestamp: new Date().toISOString(),
                  author: lead.ownerName || "ฝ่ายขาย",
                  tag: "บัญชี/วางบิล",
                  content: `ส่งต่อจากใบเสนอราคา ${lead.quoteNo}: ${lead.note}`,
                },
              ]
            : [],
        };

        return {
          ...prev,
          masters: { ...prev.masters, customers: nextCustomers },
          jobs: [newBooking, ...prev.jobs],
          salesLeads: (prev.salesLeads || []).map((l) =>
            l.id === leadId
              ? { ...l, stage: "ปิดดีลได้งาน", convertedBookingId: nextBookingId }
              : l
          ),
        };
      });

      showToast(`ส่งต่อเปิดบุ๊กกิ้ง ${nextBookingId} ให้ฝ่ายจัดรถเรียบร้อย!`);
      return nextBookingId;
    },
    [commit, showToast, state.jobs, state.salesLeads]
  );

  const saveSystemUser = useCallback(
    (user: Omit<SystemUser, "id">, existingId?: string) => {
      const id = existingId || generateId();
      commit((prev) => {
        const list = prev.users || [];
        const nextList = existingId
          ? list.map((u) => (u.id === existingId ? { ...user, id } : u))
          : [...list, { ...user, id }];
        return { ...prev, users: nextList };
      });
      showToast(existingId ? "อัปเดตบัญชีผู้ใช้แล้ว" : "เพิ่มบัญชีผู้ใช้ใหม่แล้ว");
    },
    [commit, showToast]
  );

  const deleteSystemUser = useCallback(
    (id: string) => {
      commit((prev) => ({
        ...prev,
        users: (prev.users || []).filter((u) => u.id !== id),
      }));
      showToast("ลบบัญชีผู้ใช้แล้ว");
    },
    [commit, showToast]
  );

  const updateCompanyProfile = useCallback(
    (profile: CompanyProfile) => {
      commit((prev) => ({ ...prev, companyProfile: profile }));
      showToast("บันทึกข้อมูลหัวบริษัทเรียบร้อยแล้ว");
    },
    [commit, showToast]
  );

  const addVehicleMaintenance = useCallback(
    (vehicleId: string, log: Omit<MaintenanceLog, "id">) => {
      const created: MaintenanceLog = { ...log, id: generateId() };
      const inShop =
        log.status === "กำลังซ่อม" || log.status === "รออะไหล่";
      commit((prev) => ({
        ...prev,
        masters: {
          ...prev.masters,
          vehicles: prev.masters.vehicles.map((v) =>
            v.id === vehicleId
              ? {
                  ...v,
                  maintenanceLogs: [created, ...(v.maintenanceLogs || [])],
                  odometerKm: log.odometerKm || v.odometerKm,
                  vehicleStatus: inShop
                    ? "ซ่อมบำรุง"
                    : log.status === "ซ่อมเสร็จพร้อมวิ่ง"
                    ? "พร้อมใช้งาน"
                    : v.vehicleStatus,
                }
              : v
          ),
        },
      }));
      showToast(
        inShop
          ? "เปิดใบแจ้งซ่อม + ปรับสถานะรถเป็น 'ซ่อมบำรุง' อัตโนมัติแล้ว"
          : "บันทึกประวัติซ่อมบำรุงแล้ว"
      );
    },
    [commit, showToast]
  );

  const updateVehicleMaintenance = useCallback(
    (vehicleId: string, logId: string, patch: Partial<MaintenanceLog>) => {
      const inShop =
        patch.status === "กำลังซ่อม" || patch.status === "รออะไหล่";
      const isDone = patch.status === "ซ่อมเสร็จพร้อมวิ่ง";
      commit((prev) => ({
        ...prev,
        masters: {
          ...prev.masters,
          vehicles: prev.masters.vehicles.map((v) =>
            v.id === vehicleId
              ? {
                  ...v,
                  maintenanceLogs: (v.maintenanceLogs || []).map((l) =>
                    l.id === logId
                      ? {
                          ...l,
                          ...patch,
                          completedDate: isDone
                            ? patch.completedDate || todayISO()
                            : l.completedDate,
                        }
                      : l
                  ),
                  vehicleStatus: inShop
                    ? "ซ่อมบำรุง"
                    : isDone
                    ? "พร้อมใช้งาน"
                    : v.vehicleStatus,
                }
              : v
          ),
        },
      }));
      showToast(
        isDone
          ? "ปิดใบซ่อมเรียบร้อย — ปรับสถานะรถกลับมา 'พร้อมใช้งาน' แล้ว ✓"
          : inShop
          ? "อัปเดตสถานะห้องซ่อม — ล็อกสถานะรถเป็น 'ซ่อมบำรุง' แล้ว"
          : "อัปเดตใบแจ้งซ่อมแล้ว"
      );
    },
    [commit, showToast]
  );

  const deleteVehicleMaintenance = useCallback(
    (vehicleId: string, logId: string) => {
      commit((prev) => ({
        ...prev,
        masters: {
          ...prev.masters,
          vehicles: prev.masters.vehicles.map((v) =>
            v.id === vehicleId
              ? {
                  ...v,
                  maintenanceLogs: (v.maintenanceLogs || []).filter(
                    (l) => l.id !== logId
                  ),
                }
              : v
          ),
        },
      }));
      showToast("ลบประวัติซ่อมบำรุงแล้ว");
    },
    [commit, showToast]
  );

  const saveTripPreCheck = useCallback(
    (bookingId: string, tripId: string, check: TripPreCheck) => {
      commit((prev) => ({
        ...prev,
        jobs: prev.jobs.map((job) =>
          job.id === bookingId
            ? {
                ...job,
                containers: job.containers.map((c) =>
                  c.id === tripId ? { ...c, preTripCheck: check } : c
                ),
              }
            : job
        ),
      }));
      showToast("บันทึกเช็กลิสต์ก่อนออกรถ 5 จุดเรียบร้อย ✓");
    },
    [commit, showToast]
  );

  const saveTripPhoto = useCallback(
    (bookingId: string, tripId: string, slot: TripPhotoSlot, dataUrl: string) => {
      commit((prev) => ({
        ...prev,
        jobs: prev.jobs.map((job) =>
          job.id === bookingId
            ? {
                ...job,
                containers: job.containers.map((c) =>
                  c.id === tripId
                    ? {
                        ...c,
                        photos: { ...(c.photos || {}), [slot]: dataUrl },
                        podImage:
                          slot === "pod" || slot === "eir"
                            ? dataUrl
                            : c.podImage,
                      }
                    : c
                ),
              }
            : job
        ),
      }));
      const labels: Record<TripPhotoSlot, string> = {
        container: "สภาพตู้ & เบอร์ตู้",
        seal: "ซีลล็อกประตู",
        eir: "ใบ EIR",
        pod: "ใบเซ็นรับสินค้า POD",
      };
      showToast(`บันทึกรูป${labels[slot]} (ปั๊มเวลา/GPS) เรียบร้อย ✓`);
      pushAlert({
        level: "success",
        title: `📷 พขร. ส่งรูปหลักฐาน: ${labels[slot]}`,
        message: `บุ๊กกิ้ง ${bookingId} แนบภาพปั๊มเวลา/GPS เข้าแฟ้มงานเรียบร้อยแล้ว`,
        href: "/accounting",
        targetRoles: ["admin", "accounting", "dispatch"],
      });
    },
    [commit, showToast, pushAlert]
  );

  const toggleTripWaitingTimer = useCallback(
    (bookingId: string, tripId: string, location?: string) => {
      const nowIso = new Date().toISOString();
      let startedNew = false;
      commit((prev) => ({
        ...prev,
        jobs: prev.jobs.map((job) => {
          if (job.id !== bookingId) return job;
          return {
            ...job,
            containers: job.containers.map((c) => {
              if (c.id !== tripId) return c;
              const logs = c.waitingLogs || [];
              const activeIdx = logs.findIndex((w) => !w.endedAt);
              if (activeIdx >= 0) {
                const active = logs[activeIdx];
                const mins = Math.max(
                  1,
                  Math.round(
                    (new Date(nowIso).getTime() -
                      new Date(active.startedAt).getTime()) /
                      60000
                  )
                );
                const updated = [...logs];
                updated[activeIdx] = {
                  ...active,
                  endedAt: nowIso,
                  minutes: mins,
                };
                return { ...c, waitingLogs: updated };
              } else {
                startedNew = true;
                return {
                  ...c,
                  waitingLogs: [
                    ...logs,
                    {
                      id: `WT-${generateId().slice(0, 6)}`,
                      startedAt: nowIso,
                      location: location || c.loading || "หน้าท่าเรือ/โรงงาน",
                    },
                  ],
                };
              }
            }),
          };
        }),
      }));
      showToast(
        startedNew
          ? "เริ่มจับเวลารอคิวหน้างานแล้ว ⏱"
          : "หยุดจับเวลารอคิวและบันทึกหลักฐานแล้ว ✓"
      );
    },
    [commit, showToast]
  );

  const cancelBooking = useCallback(
    (bookingId: string, reason: string, dryRunFee = 0) => {
      const nowIso = new Date().toISOString();
      commit((prev) => ({
        ...prev,
        jobs: prev.jobs.map((j) =>
          j.id === bookingId
            ? {
                ...j,
                cancelled: true,
                cancelledAt: nowIso,
                cancelReason: reason.trim() || "ลูกค้ายกเลิกงาน",
                dryRunFee: Number(dryRunFee) || 0,
              }
            : j
        ),
        auditLogs: [
          {
            id: `LOG-${generateId().slice(0, 6)}`,
            timestamp: nowIso,
            entityType: "customers" as const,
            entityId: bookingId,
            entityName: `บุ๊กกิ้ง ${bookingId}`,
            action: "UPDATE" as const,
            summary: `ยกเลิกงานแบบเก็บประวัติ (เหตุผล: ${reason.trim()}${
              dryRunFee > 0 ? ` · ค่าเสียเที่ยว ฿${dryRunFee.toLocaleString()}` : ""
            })`,
          },
          ...(prev.auditLogs || []),
        ].slice(0, 120),
      }));
      showToast(`ยกเลิกบุ๊กกิ้ง ${bookingId} แบบเก็บประวัติเรียบร้อยแล้ว`);
      pushAlert({
        level: "urgent",
        title: `🚫 ยกเลิกใบงาน ${bookingId} (เก็บประวัติ)`,
        message: `เหตุผล: ${reason.trim()}${
          dryRunFee > 0 ? ` · ค่าเสียเที่ยว ฿${dryRunFee.toLocaleString()}` : ""
        }`,
        href: `/bookings/${encodeURIComponent(bookingId)}`,
        targetRoles: ["admin", "dispatch", "accounting"],
      });
    },
    [commit, showToast, pushAlert]
  );

  const restoreBooking = useCallback(
    (bookingId: string) => {
      commit((prev) => ({
        ...prev,
        jobs: prev.jobs.map((j) =>
          j.id === bookingId
            ? {
                ...j,
                cancelled: false,
                cancelledAt: undefined,
                cancelReason: undefined,
              }
            : j
        ),
      }));
      showToast(`กู้คืนบุ๊กกิ้ง ${bookingId} กลับเข้าคิวงานเรียบร้อยแล้ว ✓`);
    },
    [commit, showToast]
  );

  const addBlacklistEntry = useCallback(
    (entry: Omit<DriverBlacklistEntry, "id" | "createdAt">) => {
      const digits = entry.idCardMasked.replace(/\D/g, "");
      const masked =
        digits.length === 13
          ? `${digits[0]}-xxxx-xxxxx-${digits.slice(10, 12)}-${digits[12]}`
          : entry.idCardMasked.trim() || "—";
      const created: DriverBlacklistEntry = {
        ...entry,
        id: `BL-${generateId().slice(0, 6)}`,
        idCardMasked: masked,
        createdAt: new Date().toISOString(),
      };
      commit((prev) => ({
        ...prev,
        driverBlacklist: [created, ...(prev.driverBlacklist || [])],
      }));
      showToast(`เพิ่ม "${created.fullName}" เข้าบัญชีดำ (PDPA) แล้ว`);
    },
    [commit, showToast]
  );

  const deleteBlacklistEntry = useCallback(
    (id: string) => {
      commit((prev) => ({
        ...prev,
        driverBlacklist: (prev.driverBlacklist || []).filter((b) => b.id !== id),
      }));
      showToast("ลบรายชื่อออกจากบัญชีดำแล้ว");
    },
    [commit, showToast]
  );

  const createDeptRequest = useCallback(
    (req: Omit<DeptRequest, "id" | "status" | "createdAt">) => {
      const created: DeptRequest = {
        ...req,
        id: `REQ-${generateId().slice(0, 6).toUpperCase()}`,
        status: "รออนุมัติ",
        createdAt: new Date().toISOString(),
      };
      commit((prev) => ({
        ...prev,
        deptRequests: [created, ...(prev.deptRequests || [])],
      }));
      showToast(`ส่งคำขอข้อมูลข้ามแผนก (${created.id}) เรียบร้อยแล้ว`);
      pushAlert({
        level: "info",
        title: `📩 คำขอข้อมูลข้ามแผนกใหม่: ${created.title}`,
        message: `${created.detail}`,
        href: "/requests",
        targetRoles: ["admin", created.toRole],
      });
    },
    [commit, showToast, pushAlert]
  );

  const respondDeptRequest = useCallback(
    (
      id: string,
      status: "อนุมัติแล้ว" | "ปฏิเสธ",
      responseData: string,
      respondedBy: string
    ) => {
      let targetFromRole: DepartmentRole = "admin";
      let reqTitle = "";
      commit((prev) => ({
        ...prev,
        deptRequests: (prev.deptRequests || []).map((r) => {
          if (r.id !== id) return r;
          targetFromRole = r.fromRole;
          reqTitle = r.title;
          return { ...r, status, responseData, respondedBy };
        }),
      }));
      showToast(`อัปเดตสถานะคำขอเป็น "${status}" แล้ว`);
      pushAlert({
        level: status === "อนุมัติแล้ว" ? "success" : "urgent",
        title: `📬 ผลคำขอข้ามแผนก: ${status}`,
        message: `${reqTitle || id} — ${responseData || respondedBy}`,
        href: "/requests",
        targetRoles: ["admin", targetFromRole],
      });
    },
    [commit, showToast, pushAlert]
  );

  const toggleLockedPeriod = useCallback(
    (yearMonth: string) => {
      if (!yearMonth) return;
      let lockedNow = false;
      commit((prev) => {
        const curr = prev.lockedPeriods || [];
        const exists = curr.includes(yearMonth);
        lockedNow = !exists;
        return {
          ...prev,
          lockedPeriods: exists
            ? curr.filter((m) => m !== yearMonth)
            : [...curr, yearMonth].sort(),
        };
      });
      showToast(
        lockedNow
          ? `🔒 ล็อกงวดบัญชี ${yearMonth} แล้ว (ห้ามแก้บิลย้อนหลัง)`
          : `🔓 ปลดล็อกงวดบัญชี ${yearMonth} แล้ว`
      );
    },
    [commit, showToast]
  );

  const addSalesActivity = useCallback(
    (leadId: string, activity: Omit<SalesActivityLog, "id" | "timestamp">) => {
      const created: SalesActivityLog = {
        ...activity,
        id: `ACT-${generateId().slice(0, 6)}`,
        timestamp: new Date().toISOString(),
      };
      commit((prev) => ({
        ...prev,
        salesLeads: (prev.salesLeads || []).map((l) =>
          l.id === leadId
            ? { ...l, activities: [created, ...(l.activities || [])] }
            : l
        ),
      }));
      showToast("บันทึกประวัติการติดตามลูกค้าเรียบร้อย ✓");
    },
    [commit, showToast]
  );

  const addSalesExpense = useCallback(
    (expense: Omit<SalesExpense, "id" | "status">) => {
      const created: SalesExpense = {
        ...expense,
        id: `SEXP-${generateId().slice(0, 6)}`,
        status: "รอตรวจบัญชี",
      };
      commit((prev) => ({
        ...prev,
        salesExpenses: [created, ...(prev.salesExpenses || [])],
      }));
      showToast("ส่งบิลเบิกค่าใช้จ่ายงานขายเข้าบัญชีแล้ว ✓");
      pushAlert({
        level: "info",
        title: `🧾 บิลเบิกงานขายใหม่: ${created.category}`,
        message: `${created.salesOwner} เบิก ฿${created.amount.toLocaleString()}${
          created.customerName ? ` (ลูกค้า: ${created.customerName})` : ""
        }`,
        href: "/sales",
        targetRoles: ["admin", "accounting"],
      });
    },
    [commit, showToast, pushAlert]
  );

  const approveSalesExpense = useCallback(
    (id: string) => {
      commit((prev) => ({
        ...prev,
        salesExpenses: (prev.salesExpenses || []).map((e) =>
          e.id === id ? { ...e, status: "อนุมัติจ่ายแล้ว" } : e
        ),
      }));
      showToast("อนุมัติจ่ายบิลค่าใช้จ่ายงานขายแล้ว ✓");
      pushAlert({
        level: "success",
        title: "✅ บัญชีอนุมัติจ่ายบิลเบิกงานขายแล้ว",
        message: `รายการ ${id} ได้รับอนุมัติจ่ายคืนแล้ว`,
        href: "/sales",
        targetRoles: ["admin", "sales"],
      });
    },
    [commit, showToast, pushAlert]
  );

  const saveShorePayment = useCallback(
    (entry: Omit<ShorePayment, "id">, id?: string) => {
      const targetId = id || generateId();
      commit((prev) => {
        const list = prev.shorePayments || [];
        const exists = list.some((s) => s.id === targetId);
        const nextList = exists
          ? list.map((s) => (s.id === targetId ? { ...entry, id: targetId } : s))
          : [{ ...entry, id: targetId }, ...list];
        return { ...prev, shorePayments: nextList };
      });
      showToast(id ? "อัปเดตข้อมูลค่าชอแล้ว ✓" : "บันทึกค่าชอเรียบร้อยแล้ว ✓");
    },
    [commit, showToast]
  );

  const confirmShorePayments = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      const nowStr = new Date().toISOString();
      const set = new Set(ids);
      commit((prev) => ({
        ...prev,
        shorePayments: (prev.shorePayments || []).map((s) =>
          set.has(s.id) ? { ...s, confirmed: true, confirmedAt: nowStr } : s
        ),
      }));
      showToast(`ยืนยันยอดค่าชอแล้ว ${ids.length} รายการ ✓`);
    },
    [commit, showToast]
  );

  const deleteShorePayment = useCallback(
    (id: string) => {
      commit((prev) => ({
        ...prev,
        shorePayments: (prev.shorePayments || []).filter((s) => s.id !== id),
      }));
      showToast("ลบรายการค่าชอแล้ว");
    },
    [commit, showToast]
  );

  const saveSparePart = useCallback(
    (item: Omit<SparePartItem, "id">, id?: string) => {
      const targetId = id || generateId();
      commit((prev) => {
        const list = prev.spareParts || [];
        const exists = list.some((p) => p.id === targetId);
        const next = exists
          ? list.map((p) => (p.id === targetId ? { ...item, id: targetId } : p))
          : [{ ...item, id: targetId }, ...list];
        return { ...prev, spareParts: next };
      });
      showToast(id ? "อัปเดตรายการคลังอะไหล่แล้ว ✓" : "เพิ่มรายการเข้าคลังยาง/อะไหล่แล้ว ✓");
    },
    [commit, showToast]
  );

  const deleteSparePart = useCallback(
    (id: string) => {
      commit((prev) => ({
        ...prev,
        spareParts: (prev.spareParts || []).filter((p) => p.id !== id),
      }));
      showToast("ลบรายการออกจากคลังแล้ว");
    },
    [commit, showToast]
  );

  const recordStockMovement = useCallback(
    (
      mv: Omit<StockMovement, "id" | "totalAmount">,
      alsoLogMaintenance = false
    ) => {
      const totalAmount = (Number(mv.qty) || 0) * (Number(mv.unitPrice) || 0);
      const created: StockMovement = {
        ...mv,
        id: generateId(),
        totalAmount,
      };
      commit((prev) => {
        const nextParts = (prev.spareParts || []).map((p) => {
          if (p.id !== mv.partId) return p;
          const delta =
            mv.type === "IN"
              ? Math.abs(mv.qty)
              : mv.type === "OUT"
              ? -Math.abs(mv.qty)
              : mv.qty;
          return {
            ...p,
            quantity: Math.max(0, Number(p.quantity || 0) + delta),
            unitPrice: mv.type === "IN" && mv.unitPrice > 0 ? mv.unitPrice : p.unitPrice,
          };
        });

        let nextVehicles = prev.masters.vehicles;
        if (alsoLogMaintenance && mv.type === "OUT" && mv.vehicleId) {
          const maintLog: MaintenanceLog = {
            id: generateId(),
            workOrderNo: `STK-${todayISO().replace(/-/g, "").slice(2, 8)}`,
            date: mv.date || todayISO(),
            category: "ยาง & ช่วงล่าง",
            status: "ซ่อมเสร็จพร้อมวิ่ง",
            garage: "คลังยาง & อะไหล่บริษัท",
            mechanic: mv.byPerson,
            description: `เบิกคลัง: ${mv.partName} × ${mv.qty}`,
            partsCost: totalAmount,
            laborCost: 0,
            cost: totalAmount,
          };
          nextVehicles = prev.masters.vehicles.map((v) =>
            v.id === mv.vehicleId
              ? {
                  ...v,
                  maintenanceLogs: [maintLog, ...(v.maintenanceLogs || [])],
                }
              : v
          );
        }

        return {
          ...prev,
          masters: { ...prev.masters, vehicles: nextVehicles },
          spareParts: nextParts,
          stockMovements: [created, ...(prev.stockMovements || [])],
        };
      });
      showToast(
        mv.type === "IN"
          ? `รับเข้าคลัง: ${mv.partName} +${mv.qty} ✓`
          : `เบิกออกคลัง: ${mv.partName} -${mv.qty}${
              mv.vehiclePlate ? ` (${mv.vehiclePlate})` : ""
            } ✓`
      );
    },
    [commit, showToast]
  );

  const addDailyExpense = useCallback(
    (entry: Omit<DailyExpenseEntry, "id">) => {
      const created: DailyExpenseEntry = { ...entry, id: generateId() };
      commit((prev) => ({
        ...prev,
        dailyExpenses: [created, ...(prev.dailyExpenses || [])],
      }));
      showToast("บันทึกรายการค่าใช้จ่ายประจำวันแล้ว ✓");
    },
    [commit, showToast]
  );

  const deleteDailyExpense = useCallback(
    (id: string) => {
      commit((prev) => ({
        ...prev,
        dailyExpenses: (prev.dailyExpenses || []).filter((e) => e.id !== id),
      }));
      showToast("ลบรายการแล้ว");
    },
    [commit, showToast]
  );

  const setPettyCashOpening = useCallback(
    (amount: number) => {
      commit((prev) => ({
        ...prev,
        pettyCashOpening: Number(amount) || 0,
      }));
      showToast("อัปเดตยอดเงินสดย่อยยกมาตั้งต้นแล้ว ✓");
    },
    [commit, showToast]
  );

  const toggleDriverLeaveDate = useCallback(
    (driverName: string, isoDate: string) => {
      commit((prev) => {
        const map = { ...(prev.driverLeaveDates || {}) };
        const cur = new Set(map[driverName] || []);
        if (cur.has(isoDate)) cur.delete(isoDate);
        else cur.add(isoDate);
        map[driverName] = Array.from(cur).sort();
        return { ...prev, driverLeaveDates: map };
      });
    },
    [commit]
  );

  const saveRouteRate = useCallback(
    (rule: Omit<RouteRateRule, "id">, id?: string) => {
      const targetId = id || generateId();
      commit((prev) => {
        const list = prev.routeRates || [];
        const exists = list.some((r) => r.id === targetId);
        const next = exists
          ? list.map((r) => (r.id === targetId ? { ...rule, id: targetId } : r))
          : [{ ...rule, id: targetId }, ...list];
        return { ...prev, routeRates: next };
      });
      showToast(id ? "อัปเดตเรทราคาเส้นทางแล้ว ✓" : "เพิ่มเรทราคาเส้นทางมาตรฐานแล้ว ✓");
    },
    [commit, showToast]
  );

  const deleteRouteRate = useCallback(
    (id: string) => {
      commit((prev) => ({
        ...prev,
        routeRates: (prev.routeRates || []).filter((r) => r.id !== id),
      }));
      showToast("ลบเรทราคาเส้นทางแล้ว");
    },
    [commit, showToast]
  );

  const importFullState = useCallback(
    (incoming: TMSState) => {
      setState(incoming);
      saveTMSState(incoming);
      showToast("กู้คืนข้อมูลสำรองทั้งระบบเรียบร้อยแล้ว!");
    },
    [showToast]
  );

  const resetDemoData = useCallback(() => {
    const seeded = resetLocalSeedState();
    setState(seeded);
    saveTMSState(seeded);
    showToast("รีเซ็ตข้อมูลตัวอย่างเรียบร้อย");
  }, [showToast]);

  return (
    <TMSContext.Provider
      value={{
        state,
        ready,
        mode,
        syncing,
        toast,
        activeRole,
        setActiveRole,
        showToast,
        alerts,
        activePopups,
        dismissPopup,
        markAllAlertsRead,
        pushAlert,
        saveBooking,
        deleteBooking,
        cancelBooking,
        restoreBooking,
        addBlacklistEntry,
        deleteBlacklistEntry,
        createDeptRequest,
        respondDeptRequest,
        toggleLockedPeriod,
        saveTrip,
        deleteTrip,
        updateTripStage,
        saveTripPreCheck,
        saveTripPhoto,
        toggleTripWaitingTimer,
        reportTripIncident,
        resolveTripIncident,
        saveTripLeg,
        deleteTripLeg,
        emergencySwapTractor,
        saveTripCost,
        saveExpense,
        deleteExpense,
        saveMaster,
        deleteMaster,
        updateBookingAccounting,
        addJobDocument,
        deleteJobDocument,
        addJobNote,
        deleteJobNote,
        saveSalesLead,
        deleteSalesLead,
        convertLeadToBooking,
        addSalesActivity,
        addSalesExpense,
        approveSalesExpense,
        saveSystemUser,
        deleteSystemUser,
        updateCompanyProfile,
        addVehicleMaintenance,
        updateVehicleMaintenance,
        deleteVehicleMaintenance,
        saveShorePayment,
        confirmShorePayments,
        deleteShorePayment,
        saveSparePart,
        deleteSparePart,
        recordStockMovement,
        addDailyExpense,
        deleteDailyExpense,
        setPettyCashOpening,
        toggleDriverLeaveDate,
        saveRouteRate,
        deleteRouteRate,
        importFullState,
        resetDemoData,
        moduleVisibility,
        setModuleVisibility,
      }}
    >
      {children}
    </TMSContext.Provider>
  );
}

export function useTMS() {
  const ctx = useContext(TMSContext);
  if (!ctx) throw new Error("useTMS must be used within TMSProvider");
  return ctx;
}
