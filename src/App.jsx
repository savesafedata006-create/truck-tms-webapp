import React, { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import {
  Gauge, ClipboardList, Navigation, Briefcase, Ship, Box, MapPin, Fuel, ScanLine, Banknote, FileSignature, Receipt, Printer, Trophy, Database, BookOpen, Truck, Calendar, Bell, ShieldCheck, Lock, History, CalendarClock, Sparkles, LogOut, Users, Cpu, Menu, X, Search, PanelLeftClose, PanelLeftOpen, Rows3, Wifi, WifiOff, ChevronRight, ChevronDown, Star, Plus, Smartphone, Tablet, Monitor, Sun, Sunset, Moon, ArrowLeftRight
} from 'lucide-react';
import { api } from './api.js';
import useDeviceMode from './hooks/useDeviceMode.js';
import PortalLoginScreen, { StaffUsersModal } from './components/PortalLoginScreen.jsx';
import ToastContainer from './components/ToastContainer.jsx';

// Lazy-load all heavy modules for instant startup (cuts initial JS payload by ~80%)
const CommandPalette = lazy(() => import('./components/CommandPalette.jsx'));
const AlertPopupModal = lazy(() => import('./components/AlertPopupModal.jsx'));
const DashboardTab = lazy(() => import('./components/DashboardTab.jsx'));
const PlanningBoardTab = lazy(() => import('./components/PlanningBoardTab.jsx'));
const MarketingGrowthTab = lazy(() => import('./components/MarketingGrowthTab.jsx'));
const ItSystemTab = lazy(() => import('./components/ItSystemTab.jsx'));
const JobsTab = lazy(() => import('./components/JobsTab.jsx'));
const DriverDispatchTab = lazy(() => import('./components/DriverDispatchTab.jsx'));
const DeptRequestsTab = lazy(() => import('./components/DeptRequestsTab.jsx'));
const SalesCrmTab = lazy(() => import('./components/SalesCrmTab.jsx'));
const DocChecklistTab = lazy(() => import('./components/DocChecklistTab.jsx'));
const ContainerPlannerTab = lazy(() => import('./components/ContainerPlannerTab.jsx'));
const LocationQuoteTab = lazy(() => import('./components/LocationQuoteTab.jsx'));
const FuelTab = lazy(() => import('./components/FuelTab.jsx'));
const ReceiptScannerTab = lazy(() => import('./components/ReceiptScannerTab.jsx'));
const PayrollTab = lazy(() => import('./components/PayrollTab.jsx'));
const DriverAgreementsTab = lazy(() => import('./components/DriverAgreementsTab.jsx'));
const BillingTaxTab = lazy(() => import('./components/BillingTaxTab.jsx'));
const FormsTab = lazy(() => import('./components/FormsTab.jsx'));
const DriverKpiTab = lazy(() => import('./components/DriverKpiTab.jsx'));
const MasterDataTab = lazy(() => import('./components/MasterDataTab.jsx'));
const KnowledgeTab = lazy(() => import('./components/KnowledgeTab.jsx'));
const HistoryAuditTab = lazy(() => import('./components/HistoryAuditTab.jsx'));
const DriverSelfRegisterPage = lazy(() => import('./components/DriverSelfRegisterPage.jsx'));
const PublicJobBoardPage = lazy(() => import('./components/PublicJobBoardPage.jsx'));

function TabLoader() {
  return (
    <div className="space-y-4 animate-pulse py-4">
      <div className="h-28 rounded-2xl bg-slate-200/75" />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="h-28 rounded-2xl bg-slate-200/65" />
        <div className="h-28 rounded-2xl bg-slate-200/65" />
        <div className="h-28 rounded-2xl bg-slate-200/65" />
      </div>
    </div>
  );
}

const DEFAULT_MONTH = new Date().toISOString().slice(0, 7);

const ROLES = {
  admin: {
    label: 'เจ้าของ / Admin',
    pin: '1234',
    canSeeProfit: true,
    tabs: null // all tabs
  },
  dispatcher: {
    label: 'คนจัดรถ (Dispatcher)',
    pin: '1111',
    canSeeProfit: false,
    tabs: ['planning', 'jobs', 'dispatch', 'requests', 'doccheck', 'planner', 'forms', 'fuel', 'scanner', 'kpi', 'master', 'history', 'knowledge']
  },
  fuel: {
    label: 'ทีมคุมน้ำมัน (Fuel)',
    pin: '4444',
    canSeeProfit: false,
    tabs: ['fuel', 'scanner', 'requests', 'jobs', 'planning', 'kpi', 'history', 'master', 'knowledge']
  },
  accounting: {
    label: 'ฝ่ายบัญชี / การเงิน',
    pin: '2222',
    canSeeProfit: true,
    tabs: ['dashboard', 'billing', 'requests', 'scanner', 'payroll', 'agreements', 'forms', 'master', 'history', 'knowledge']
  },
  sales: {
    label: 'ฝ่ายขาย / เซลล์',
    pin: '3333',
    canSeeProfit: false,
    tabs: ['sales', 'marketing', 'quote', 'requests', 'doccheck', 'planner', 'jobs', 'knowledge']
  },
  it: {
    label: 'ฝ่ายไอที / ดูแลระบบ (IT)',
    pin: '9999',
    canSeeProfit: false,
    tabs: ['it', 'requests', 'history', 'master', 'planning', 'knowledge']
  }
};

export default function App() {
  const qs = new URLSearchParams(window.location.search);
  if (qs.get('board') === 'jobs') {
    return <Suspense fallback={<TabLoader />}><PublicJobBoardPage /></Suspense>;
  }
  if (qs.get('register') === 'driver') {
    return <Suspense fallback={<TabLoader />}><DriverSelfRegisterPage /></Suspense>;
  }
  if (qs.get('scan') === 'bill') {
    return <Suspense fallback={<TabLoader />}><ReceiptScannerTab standalone={true} /></Suspense>;
  }
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = sessionStorage.getItem('tms_session_user');
      return saved ? JSON.parse(saved) : null;
    } catch { return null; }
  });
  const device = useDeviceMode();
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [sidebarOverride, setSidebarOverride] = useState(null); // null = auto-adapt by device (iPad Rail / Desktop Full)
  const sidebarCollapsed = sidebarOverride !== null ? sidebarOverride : device.mode === 'tablet';
  const [density, setDensity] = useState(() => localStorage.getItem('tms_density') || 'standard');
  const [theme, setTheme] = useState(() => localStorage.getItem('tms_theme') || 'light'); // 'light' | 'warm' | 'dark'
  const [fontScale, setFontScale] = useState(() => localStorage.getItem('tms_font_scale') || 'normal'); // 'normal' | 'large' | 'xlarge'
  const [workspaceMode, setWorkspaceMode] = useState(() => localStorage.getItem('tms_workspace_mode') || 'startup'); // 'startup' (10 essential) | 'enterprise' (all 21)

  useEffect(() => {
    const scaleVal = fontScale === 'xlarge' ? '1.14' : fontScale === 'large' ? '1.07' : '1';
    document.documentElement.style.setProperty('--tms-font-scale', scaleVal);
  }, [fontScale]);

  const cycleFontScale = useCallback(() => {
    setFontScale((prev) => {
      const order = ['normal', 'large', 'xlarge'];
      const next = order[(order.indexOf(prev) + 1) % order.length];
      localStorage.setItem('tms_font_scale', next);
      const lbl = next === 'normal' ? 'ขนาดตัวอักษร: ปกติ (100%)' : next === 'large' ? 'ขนาดตัวอักษร: ใหญ่สบายตา (107%)' : 'ขนาดตัวอักษร: ใหญ่พิเศษ (114%)';
      pushToast(lbl, 'info');
      return next;
    });
  }, [pushToast]);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [toasts, setToasts] = useState([]);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [pinnedTabs, setPinnedTabs] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('tms_pinned_tabs') || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch { return []; }
  });
  const [collapsedGroups, setCollapsedGroups] = useState({});
  const [menuFilter, setMenuFilter] = useState('');
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const togglePinTab = (id, e) => {
    e.stopPropagation();
    setPinnedTabs((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((x) => x !== id) : [...prev, id].slice(0, 6);
      localStorage.setItem('tms_pinned_tabs', JSON.stringify(next));
      pushToast(exists ? 'ยกเลิกปักหมุดเมนูแล้ว' : 'ปักหมุดเมนูไว้ด้านบนสุดแล้ว ★', 'info');
      return next;
    });
  };

  const toggleGroup = (title) => {
    setCollapsedGroups((prev) => ({ ...prev, [title]: !prev[title] }));
  };

  const pushToast = useCallback((message, type = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-2), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const cycleTheme = useCallback(() => {
    setTheme((prev) => {
      const order = ['light', 'warm', 'dark'];
      const next = order[(order.indexOf(prev) + 1) % order.length];
      localStorage.setItem('tms_theme', next);
      const label = next === 'light'
        ? '☀️ โหมดสว่างใส (Daylight Crisp)'
        : next === 'warm'
          ? '🌅 โหมดถนอมสายตา (Warm Paper — ลดแสงสีฟ้า)'
          : '🌙 โหมดกะดึก (Night Shift — สบายตาทั้งคืน)';
      pushToast(label, 'info');
      return next;
    });
  }, [pushToast]);

  const themeMeta = theme === 'warm'
    ? { label: 'ถนอมสายตา', Icon: Sunset, pill: 'border-amber-300 bg-amber-50 text-amber-800' }
    : theme === 'dark'
      ? { label: 'กะดึก', Icon: Moon, pill: 'border-indigo-500/50 bg-indigo-950 text-indigo-200' }
      : { label: 'สว่างใส', Icon: Sun, pill: 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50' };
  const ThemeIcon = themeMeta.Icon;

  const shiftGreeting = (() => {
    const h = new Date().getHours();
    if (h >= 5 && h < 12) return '☀️ กะเช้า • สดใสพร้อมลุย';
    if (h >= 12 && h < 17) return '🌤️ ช่วงบ่าย • คุมงานแม่นยำ';
    if (h >= 17 && h < 21) return '🌇 ช่วงเย็น • สรุปยอดปิดรอบ';
    return '🌙 กะดึก 24 ชม. • ถนอมสายตา';
  })();

  const toggleWorkspaceMode = useCallback(() => {
    setWorkspaceMode((prev) => {
      const next = prev === 'startup' ? 'enterprise' : 'startup';
      localStorage.setItem('tms_workspace_mode', next);
      pushToast(
        next === 'startup'
          ? '🚀 โหมดบริษัทเริ่มต้น — แสดงเฉพาะ 10 เมนูหลักที่จำเป็นต้องเก็บข้อมูล'
          : '🏢 โหมดองค์กรเต็มรูปแบบ — เปิดครบทั้ง 21 โมดูล',
        'info'
      );
      return next;
    });
  }, [pushToast]);

  const toggleDensity = useCallback(() => {
    setDensity((prev) => {
      const next = prev === 'compact' ? 'standard' : 'compact';
      localStorage.setItem('tms_density', next);
      pushToast(next === 'compact' ? 'โหมดตารางกะทัดรัด (Compact Density — ดูข้อมูลได้เยอะขึ้น)' : 'โหมดตารางปกติ (Standard Density)', 'info');
      return next;
    });
  }, [pushToast]);

  const toggleSidebar = useCallback(() => {
    setSidebarOverride((prev) => {
      const current = prev !== null ? prev : device.mode === 'tablet';
      return !current;
    });
  }, [device.mode]);

  // Reset manual sidebar override when device class changes (e.g., iPad rotation or window resize)
  useEffect(() => {
    setSidebarOverride(null);
  }, [device.mode]);

  const deviceMeta = device.mode === 'mobile'
    ? { label: 'โหมดมือถือ (Auto)', Icon: Smartphone }
    : device.mode === 'tablet'
      ? { label: 'โหมด iPad / แท็บเล็ต (Auto)', Icon: Tablet }
      : { label: 'โหมดคอมพิวเตอร์ (Auto)', Icon: Monitor };
  const DeviceIcon = deviceMeta.Icon;

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((o) => !o);
      } else if (e.key === '[' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const tag = document.activeElement?.tagName?.toLowerCase();
        if (tag !== 'input' && tag !== 'textarea' && tag !== 'select') {
          e.preventDefault();
          toggleSidebar();
        }
      }
    };
    const handleOnline = () => {
      setIsOnline(true);
      pushToast('กลับมาเชื่อมต่ออินเทอร์เน็ตแล้ว (Cloud Online)', 'success');
    };
    const handleOffline = () => {
      setIsOnline(false);
      pushToast('สัญญาณอินเทอร์เน็ตขาดหาย — กรุณาตรวจสอบ 4G/5G หรือ Wi-Fi', 'warn');
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [toggleSidebar, pushToast]);
  const [role, setRole] = useState(() => localStorage.getItem('tms_role') || 'admin');
  const [pinModalRole, setPinModalRole] = useState(null);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [month, setMonth] = useState(DEFAULT_MONTH);
  const [onlyPod, setOnlyPod] = useState(true);

  const handleLoginSuccess = (user) => {
    setCurrentUser(user);
    setRole(user.role);
    sessionStorage.setItem('tms_session_user', JSON.stringify(user));
    localStorage.setItem('tms_role', user.role);
    localStorage.setItem('tms_user_name', `${user.full_name} [${user.staff_code}]`);
    const allowed = ROLES[user.role]?.tabs;
    setActiveTab(allowed ? allowed[0] : 'dashboard');
  };

  const handleLogout = () => {
    sessionStorage.removeItem('tms_session_user');
    setCurrentUser(null);
  };

  const [dashboard, setDashboard] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [trucks, setTrucks] = useState([]);
  const [trailers, setTrailers] = useState([]);
  const [subcontractors, setSubcontractors] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [fuelRates, setFuelRates] = useState([]);
  const [payroll, setPayroll] = useState([]);
  const [maintenance, setMaintenance] = useState([]);
  const [alerts, setAlerts] = useState(null);
  const [pendingReqCount, setPendingReqCount] = useState(0);
  const [alertModalOpen, setAlertModalOpen] = useState(false);
  const [hasAutoOpened, setHasAutoOpened] = useState(false);

  const activeRoleCfg = ROLES[role] || ROLES.admin;

  const requestRoleChange = (targetRole) => {
    if (targetRole === role) return;
    if (role === 'admin') {
      // Admin can switch down to any role immediately to lock screen for staff
      setRole(targetRole);
      localStorage.setItem('tms_role', targetRole);
      const allowed = ROLES[targetRole].tabs;
      if (allowed && !allowed.includes(activeTab)) setActiveTab(allowed[0]);
      return;
    }
    setPinModalRole(targetRole);
    setPinInput('');
    setPinError('');
  };

  const verifyPinSwitch = (e) => {
    e.preventDefault();
    const targetCfg = ROLES[pinModalRole];
    if (!targetCfg) return;
    if (pinInput === targetCfg.pin || pinInput === ROLES.admin.pin) {
      setRole(pinModalRole);
      localStorage.setItem('tms_role', pinModalRole);
      const allowed = targetCfg.tabs;
      if (allowed && !allowed.includes(activeTab)) setActiveTab(allowed[0]);
      setPinModalRole(null);
    } else {
      setPinError('รหัส PIN ไม่ถูกต้อง (รหัสเริ่มต้น: Admin 1234 / จัดรถ 1111 / บัญชี 2222 / เซลล์ 3333)');
    }
  };

  const loadAll = useCallback(async () => {
    try {
      const [dashRes, jobsRes, trucksRes, trailersRes, subRes, driversRes, routesRes, ratesRes, payRes, maintRes, alertsRes, reqRes] = await Promise.all([
        api(`/api/dashboard?month=${encodeURIComponent(month)}`),
        api(`/api/jobs?month=${encodeURIComponent(month)}`),
        api('/api/trucks'),
        api('/api/trailers'),
        api('/api/subcontractors'),
        api('/api/drivers'),
        api('/api/routes'),
        api('/api/fuel-rates'),
        api(`/api/payroll?month=${encodeURIComponent(month)}&onlyPod=${onlyPod ? '1' : '0'}`),
        api('/api/maintenance'),
        api(`/api/alerts?role=${encodeURIComponent(role)}`),
        api(`/api/dept-requests?role=${encodeURIComponent(role)}`).catch(() => ({ pendingIncomingCount: 0 }))
      ]);
      setDashboard(dashRes);
      setJobs(jobsRes);
      setTrucks(trucksRes);
      setTrailers(trailersRes);
      setSubcontractors(subRes);
      setDrivers(driversRes);
      setRoutes(routesRes);
      setFuelRates(ratesRes);
      setPayroll(payRes);
      setMaintenance(maintRes);
      setAlerts(alertsRes);
      setPendingReqCount(reqRes?.pendingIncomingCount || 0);
      if (!hasAutoOpened && alertsRes?.totalCount > 0) {
        setAlertModalOpen(true);
        setHasAutoOpened(true);
      }
    } catch (err) {
      console.error('Failed to load TMS data:', err);
    }
  }, [month, onlyPod, hasAutoOpened, role]);

  useEffect(() => {
    if (currentUser) loadAll();
  }, [loadAll, currentUser]);

  if (!currentUser) {
    return <PortalLoginScreen onLoginSuccess={handleLoginSuccess} />;
  }

  const navGroups = [
    {
      title: 'งานประจำวัน (Operations)',
      accent: 'text-sky-400',
      items: [
        { id: 'dashboard', label: 'ภาพรวม & กำไร', short: 'ภาพรวม', icon: Gauge, tone: 'bg-sky-500/15 text-sky-400' },
        { id: 'planning', label: 'วางแผนงาน & เปลี่ยนกะ (24 ชม.)', short: 'วางแผน', icon: CalendarClock, tone: 'bg-blue-500/15 text-blue-400' },
        { id: 'jobs', label: 'รับงาน & จัดรถ', short: 'ใบงาน', icon: ClipboardList, tone: 'bg-indigo-500/15 text-indigo-400' },
        { id: 'dispatch', label: 'แจ้งงานคนขับ & คิวรถ', short: 'คิวรถ', icon: Navigation, tone: 'bg-cyan-500/15 text-cyan-400' },
        { id: 'requests', label: 'คำขอข้อมูลข้ามแผนก (Live)', short: 'ข้ามแผนก', icon: ArrowLeftRight, tone: 'bg-teal-500/15 text-teal-300' },
        { id: 'scanner', label: 'สแกนบิล & ค่าใช้จ่าย', short: 'สแกนบิล', icon: ScanLine, tone: 'bg-sky-500/15 text-sky-300' }
      ]
    },
    {
      title: 'การเงิน • บิล • เงินเดือน',
      accent: 'text-emerald-400',
      items: [
        { id: 'billing', label: 'วางบิล • ใบเสร็จ • ภาษี', short: 'วางบิล', icon: Receipt, tone: 'bg-emerald-500/15 text-emerald-400' },
        { id: 'payroll', label: 'ค่าเที่ยว & เงินเดือน', short: 'เงินเดือน', icon: Banknote, tone: 'bg-teal-500/15 text-teal-400' },
        { id: 'agreements', label: 'สัญญา & หักเงิน พขร.', short: 'สัญญา', icon: FileSignature, tone: 'bg-green-500/15 text-green-400' },
        { id: 'forms', label: 'ศูนย์พิมพ์เอกสาร (ฟอร์ม A4)', short: 'ฟอร์ม A4', icon: Printer, tone: 'bg-emerald-500/15 text-emerald-300' }
      ]
    },
    {
      title: 'คลังรถ • พขร. • น้ำมัน',
      accent: 'text-amber-400',
      items: [
        { id: 'master', label: 'ฐานข้อมูลรถ/หาง/คนขับ/QR', short: 'คลังรถ', icon: Database, tone: 'bg-amber-500/15 text-amber-400' },
        { id: 'fuel', label: 'เรทน้ำมัน & คำนวณ', short: 'น้ำมัน', icon: Fuel, tone: 'bg-orange-500/15 text-orange-400' },
        { id: 'kpi', label: 'สถิติ KPI & ใบเตือน A4', short: 'KPI/เตือน', icon: Trophy, tone: 'bg-yellow-500/15 text-yellow-400' },
        { id: 'doccheck', label: 'เช็กลิสต์เอกสาร & จองเรือ', short: 'ท่าเรือ', icon: Ship, tone: 'bg-amber-500/15 text-amber-300' },
        { id: 'planner', label: 'ออกแบบจัดวางของในตู้', short: 'จัดตู้', icon: Box, tone: 'bg-orange-500/15 text-orange-300' }
      ]
    },
    {
      title: 'ขาย • ประวัติ • ไอที',
      accent: 'text-violet-400',
      items: [
        { id: 'sales', label: 'เซลล์หางาน & ประสานลูกค้า', short: 'เซลล์', icon: Briefcase, tone: 'bg-violet-500/15 text-violet-400' },
        { id: 'marketing', label: 'การตลาด B2B & โอกาสทำกำไร', short: 'การตลาด', icon: Sparkles, tone: 'bg-fuchsia-500/15 text-fuchsia-400' },
        { id: 'quote', label: 'เช็กระยะทาง & เสนอราคา', short: 'เสนอราคา', icon: MapPin, tone: 'bg-purple-500/15 text-purple-400' },
        { id: 'history', label: 'ประวัติ & เช็กย้อนหลัง (IP)', short: 'ประวัติ', icon: History, tone: 'bg-rose-500/15 text-rose-400' },
        { id: 'it', label: 'ระบบไอที & เซิร์ฟเวอร์ (IT)', short: 'ไอที', icon: Cpu, tone: 'bg-indigo-500/15 text-indigo-300' },
        { id: 'knowledge', label: 'คลังความรู้ & อ่านใบงานท่า', short: 'คู่มือ', icon: BookOpen, tone: 'bg-violet-500/15 text-violet-300' }
      ]
    }
  ];

  // Essential 10 modules for a Startup Trucking Company (zero bloat!)
  const STARTUP_ESSENTIAL_TABS = new Set([
    'dashboard', 'jobs', 'dispatch', 'requests', 'scanner',
    'billing', 'payroll',
    'master', 'fuel', 'history'
  ]);

  const allowedTabs = activeRoleCfg.tabs;
  const visibleGroups = navGroups
    .map((g) => ({
      ...g,
      items: g.items.filter((it) => {
        const roleOk = !allowedTabs || allowedTabs.includes(it.id);
        const modeOk = workspaceMode === 'enterprise' || STARTUP_ESSENTIAL_TABS.has(it.id) || (role === 'sales' && it.id === 'sales') || (role === 'it' && it.id === 'it');
        return roleOk && modeOk;
      })
    }))
    .filter((g) => g.items.length > 0);
  const flatVisibleItems = visibleGroups.flatMap((g) => g.items.map((it) => ({ ...it, group: g.title })));
  const mobileQuickItems = flatVisibleItems.slice(0, 4);
  const activeItemObj = flatVisibleItems.find((i) => i.id === activeTab);
  const pinnedItemObjs = pinnedTabs
    .map((id) => flatVisibleItems.find((i) => i.id === id))
    .filter(Boolean);

  // Live count badges for key menus (Samsara / Stripe / Slack pattern)
  const menuBadges = {
    jobs: dashboard?.summary?.active_jobs > 0 ? { text: String(dashboard.summary.active_jobs), cls: 'bg-blue-500/25 text-blue-200' } : null,
    requests: pendingReqCount > 0 ? { text: `รอ ${pendingReqCount}`, cls: 'bg-rose-500/30 text-rose-200' } : null,
    billing: dashboard?.summary?.pending_pod > 0 ? { text: `POD ${dashboard.summary.pending_pod}`, cls: 'bg-amber-500/25 text-amber-200' } : null,
    master: trucks.length > 0 ? { text: String(trucks.length), cls: 'bg-slate-700 text-slate-300' } : null
  };

  const filteredSidebarGroups = menuFilter.trim()
    ? visibleGroups
        .map((g) => ({
          ...g,
          items: g.items.filter((it) =>
            `${it.label} ${it.short}`.toLowerCase().includes(menuFilter.trim().toLowerCase())
          )
        }))
        .filter((g) => g.items.length > 0)
    : visibleGroups;

  const canCreateJob = !allowedTabs || allowedTabs.includes('jobs');

  const selectTab = (id) => {
    setActiveTab(id);
    setMobileMenuOpen(false);
    setProfileMenuOpen(false);
  };

  return (
    <div data-density={density} data-device={device.mode} data-theme={theme} className="flex min-h-screen flex-col bg-slate-50 md:flex-row transition-colors duration-200">
      {/* Desktop Collapsible Sidebar (Notion Pinned + Accordion Groups + Quick Filter) */}
      <aside className={`hidden md:flex shrink-0 flex-col bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-slate-200 border-r border-slate-800/80 shadow-xl transition-all duration-200 ${sidebarCollapsed ? 'md:w-[74px]' : 'md:w-72'}`}>
        <div className={`flex items-center border-b border-slate-800/80 py-4 ${sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-4'}`}>
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-600/30 ring-1 ring-white/15">
              <Truck className="h-6 w-6" />
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <h1 className="text-base font-extrabold tracking-tight text-white truncate">Truck TMS</h1>
                <p className="text-[11px] font-medium text-emerald-400">● Cloud Enterprise</p>
              </div>
            )}
          </div>
          {!sidebarCollapsed && (
            <button
              onClick={toggleSidebar}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
              title="พับแถบเมนูด้านข้าง (กด [)"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Sidebar Quick Filter */}
        {!sidebarCollapsed && (
          <div className="px-3 pt-3 pb-1">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-500" />
              <input
                type="text"
                value={menuFilter}
                onChange={(e) => setMenuFilter(e.target.value)}
                placeholder="กรองชื่อเมนู..."
                className="w-full rounded-xl border border-slate-800 bg-slate-900/90 pl-8 pr-7 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:border-blue-500"
              />
              {menuFilter && (
                <button
                  onClick={() => setMenuFilter('')}
                  className="absolute right-2 top-2 text-slate-500 hover:text-slate-300"
                  aria-label="ล้างคำกรอง"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        <nav className="flex-1 overflow-y-auto p-2.5 space-y-3">
          {/* Pinned Favorites Section (Notion / Linear Pattern) */}
          {!sidebarCollapsed && !menuFilter && pinnedItemObjs.length > 0 && (
            <div className="space-y-1 pb-2 border-b border-slate-800/80">
              <div className="flex items-center justify-between px-3 text-[10px] font-bold uppercase tracking-wider text-amber-400/90">
                <span className="inline-flex items-center gap-1"><Star className="h-3 w-3 fill-amber-400 text-amber-400" /> ปักหมุดใช้บ่อย</span>
                <span>{pinnedItemObjs.length}</span>
              </div>
              {pinnedItemObjs.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <div key={`pin-${item.id}`} className="group relative flex items-center">
                    <button
                      onClick={() => selectTab(item.id)}
                      className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 pr-8 text-xs font-semibold ${
                        active
                          ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-600/25'
                          : 'text-slate-200 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                    <button
                      onClick={(e) => togglePinTab(item.id, e)}
                      className="absolute right-2 rounded p-1 text-amber-400 hover:bg-white/10"
                      title="เอาออกจากปักหมุด"
                    >
                      <Star className="h-3 w-3 fill-amber-400" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Accordion Groups */}
          {filteredSidebarGroups.map((group) => {
            const isCollapsed = !menuFilter && !!collapsedGroups[group.title];
            return (
              <div key={group.title} className="space-y-1">
                {!sidebarCollapsed && (
                  <button
                    onClick={() => toggleGroup(group.title)}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 hover:bg-white/5 hover:text-slate-200"
                  >
                    <span className="truncate">{group.title}</span>
                    <span className="inline-flex items-center gap-1 shrink-0">
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] text-slate-400">{group.items.length}</span>
                      {isCollapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    </span>
                  </button>
                )}
                {!isCollapsed && group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  const pinned = pinnedTabs.includes(item.id);
                  const badge = menuBadges[item.id];
                  return (
                    <div key={item.id} className="group relative flex items-center">
                      <button
                        onClick={() => selectTab(item.id)}
                        title={sidebarCollapsed ? item.label : undefined}
                        className={`flex w-full items-center rounded-xl py-1.5 text-xs font-semibold ${
                          sidebarCollapsed ? 'justify-center px-1.5' : 'gap-2.5 px-2.5 pr-7'
                        } ${
                          active
                            ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-600/25'
                            : 'text-slate-300 hover:bg-white/5 hover:text-white'
                        }`}
                      >
                        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition ${
                          active ? 'bg-white/20 text-white' : (item.tone || 'bg-slate-800 text-slate-300')
                        }`}>
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        {!sidebarCollapsed && (
                          <>
                            <span className="truncate flex-1 text-left">{item.label}</span>
                            {badge && (
                              <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold ${active ? 'bg-white/20 text-white' : badge.cls}`}>
                                {badge.text}
                              </span>
                            )}
                          </>
                        )}
                      </button>
                      {!sidebarCollapsed && (
                        <button
                          onClick={(e) => togglePinTab(item.id, e)}
                          className={`absolute right-1.5 rounded p-1 transition ${
                            pinned
                              ? 'text-amber-400 opacity-100'
                              : 'text-slate-500 opacity-0 group-hover:opacity-100 hover:text-amber-300'
                          }`}
                          title={pinned ? 'เอาออกจากปักหมุด' : 'ปักหมุดไว้ด้านบนสุด'}
                        >
                          <Star className={`h-3 w-3 ${pinned ? 'fill-amber-400' : ''}`} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-3 text-xs text-slate-400">
          {sidebarCollapsed ? (
            <button
              onClick={toggleSidebar}
              className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white"
              title="ขยายแถบเมนูด้านข้าง (กด [)"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <span>ฐานข้อมูล: <span className="text-emerald-400">SQLite</span></span>
                <span className={`inline-flex items-center gap-1 text-[10px] font-bold ${isOnline ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {isOnline ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                  {isOnline ? 'Online' : 'Offline'}
                </span>
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                คีย์ลัด: <kbd className="rounded bg-slate-800 px-1 text-slate-300">⌘K</kbd> ค้นหา • <kbd className="rounded bg-slate-800 px-1 text-slate-300">[</kbd> พับเมนู
              </div>
            </>
          )}
        </div>
      </aside>

      {/* Mobile Native Bottom-Sheet App Launcher (Grab / K PLUS / iOS Sheet Style) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex items-end md:hidden bg-slate-950/65 backdrop-blur-xs" onClick={() => setMobileMenuOpen(false)}>
          <div
            className="animate-fade-up w-full max-h-[86vh] rounded-t-3xl bg-slate-900 text-slate-100 flex flex-col shadow-2xl border-t border-slate-700/80 safe-bottom"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drag Handle */}
            <div className="flex justify-center pt-2.5 pb-1">
              <div className="h-1.5 w-12 rounded-full bg-slate-700" />
            </div>

            {/* Sheet Header + Quick Search */}
            <div className="flex items-center justify-between px-4 pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-md">
                  <Truck className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-extrabold text-white">เมนูทั้งหมด ({flatVisibleItems.length} โมดูล)</div>
                  <div className="text-[11px] text-emerald-400">{currentUser.full_name} • {activeRoleCfg.label}</div>
                </div>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl bg-slate-800 p-2 text-slate-300 hover:bg-slate-700"
                aria-label="ปิดเมนู"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Instant Search Trigger inside Mobile Sheet */}
            <div className="px-4 pt-3 pb-1">
              <button
                onClick={() => { setMobileMenuOpen(false); setCmdOpen(true); }}
                className="flex w-full items-center gap-2.5 rounded-2xl border border-slate-700 bg-slate-800/90 px-3.5 py-2.5 text-xs font-semibold text-slate-300"
              >
                <Search className="h-4 w-4 text-blue-400" />
                <span>ค้นหาด่วน: ทะเบียนรถ, ชื่อ พขร., ใบงาน, เมนู...</span>
              </button>
            </div>

            {/* 3-Column Thumb-Friendly App Icon Grid */}
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
              {visibleGroups.map((group) => (
                <div key={`mob-grp-${group.title}`} className="space-y-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1">
                    {group.title}
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = activeTab === item.id;
                      const badge = menuBadges[item.id];
                      return (
                        <button
                          key={`mob-card-${item.id}`}
                          onClick={() => selectTab(item.id)}
                          className={`relative flex flex-col items-center justify-center gap-1.5 rounded-2xl p-3 text-center min-h-[78px] border transition ${
                            active
                              ? 'bg-gradient-to-br from-blue-600 to-indigo-600 border-blue-400/50 text-white shadow-lg shadow-blue-600/30'
                              : 'bg-slate-800/80 border-slate-700/70 text-slate-200 hover:bg-slate-800'
                          }`}
                        >
                          {badge && (
                            <span className="absolute right-1.5 top-1.5 rounded-full bg-amber-500 px-1.5 py-0.5 text-[9px] font-extrabold text-slate-950">
                              {badge.text}
                            </span>
                          )}
                          <div className={`rounded-xl p-2 ${active ? 'bg-white/20 text-white' : (item.tone || 'bg-slate-900/70 text-blue-400')}`}>
                            <Icon className="h-5 w-5" />
                          </div>
                          <span className="text-[11px] font-bold leading-tight line-clamp-2">{item.short}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Bottom Actions */}
            <div className="grid grid-cols-3 gap-2 border-t border-slate-800 px-4 pt-3 pb-2">
              <button
                onClick={cycleTheme}
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-700 bg-slate-800 py-2.5 text-[11px] font-bold text-amber-300"
              >
                <ThemeIcon className="h-3.5 w-3.5" />
                {themeMeta.label}
              </button>
              <button
                onClick={() => { toggleDensity(); setMobileMenuOpen(false); }}
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-700 bg-slate-800 py-2.5 text-[11px] font-bold text-slate-200"
              >
                <Rows3 className="h-3.5 w-3.5 text-blue-400" />
                {density === 'compact' ? 'กะทัดรัด' : 'ปกติ'}
              </button>
              <button
                onClick={handleLogout}
                className="inline-flex items-center justify-center gap-1 rounded-xl bg-rose-600 py-2.5 text-[11px] font-bold text-white"
              >
                <LogOut className="h-3.5 w-3.5" /> ออกระบบ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0">
        {/* Top Bar (Linear ⌘K + Atlassian Breadcrumbs + Carbon Density + Samsara Network Health) */}
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/90 bg-white/95 px-4 sm:px-6 py-2.5 backdrop-blur-md">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-700 hover:bg-slate-100"
              aria-label="เปิดเมนู"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="hidden sm:flex items-center gap-1 text-[10px] font-semibold text-slate-400">
                <span>{activeItemObj?.group || 'Truck TMS'}</span>
                <ChevronRight className="h-3 w-3" />
                <span className="text-blue-600">{activeItemObj?.short || activeTab}</span>
              </div>
              <div className="text-sm font-extrabold text-slate-900 truncate">
                {activeItemObj?.label || 'Truck TMS'}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Primary Action CTA (Stripe / Shopify Polaris Pattern) */}
            {canCreateJob && activeTab !== 'jobs' && (
              <button
                onClick={() => selectTab('jobs')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 px-3 py-1.5 text-xs font-bold text-white shadow-sm shadow-blue-600/25"
                title="ไปหน้าเปิดใบงานขนส่งใหม่ทันที"
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">เปิดใบงาน</span>
              </button>
            )}

            {/* Global ⌘K Command Palette Trigger */}
            <button
              onClick={() => setCmdOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 hover:border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-600"
              title="ค้นหาด่วนทั้งระบบ (กด ⌘K หรือ Ctrl+K)"
            >
              <Search className="h-3.5 w-3.5 text-blue-600" />
              <span className="hidden md:inline">ค้นหาด่วน...</span>
              <kbd className="hidden lg:inline rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-500">⌘K</kbd>
            </button>

            {/* 3-Mode Eye-Comfort Theme Switcher (Daylight / Warm Paper / Night Shift) */}
            <button
              onClick={cycleTheme}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition ${themeMeta.pill}`}
              title="สลับโหมดถนอมสายตา: สว่างใส → ถนอมสายตา (Warm) → กะดึก (Dark)"
            >
              <ThemeIcon className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">{themeMeta.label}</span>
            </button>

            {/* Month Picker Pill */}
            <div className="hidden sm:flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              <input
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="border-none bg-transparent text-xs font-bold text-slate-800 focus:ring-0 focus:shadow-none p-0"
              />
            </div>

            {/* Notification Bell */}
            <button
              onClick={() => setAlertModalOpen(true)}
              className="relative inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200"
              title="เปิดหน้าต่างแจ้งเตือนด่วน"
              aria-label="แจ้งเตือนด่วน"
            >
              <Bell className={`h-4 w-4 ${alerts?.totalCount > 0 ? 'text-rose-600' : 'text-slate-500'}`} />
              {alerts?.totalCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-extrabold text-white ring-2 ring-white">
                  {alerts.totalCount}
                </span>
              )}
            </button>

            {/* User Profile & Settings Dropdown (Decluttered Stripe / Vercel Pattern) */}
            <div className="relative">
              <button
                onClick={() => setProfileMenuOpen((o) => !o)}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 pl-2 pr-2.5 py-1 text-xs"
              >
                <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 text-[10px] font-extrabold text-white">
                  {role === 'admin' ? <ShieldCheck className="h-3.5 w-3.5" /> : currentUser.staff_code?.slice(0, 2) || 'ST'}
                </div>
                <div className="hidden sm:block text-left leading-tight">
                  <div className="font-bold text-slate-800 max-w-[110px] truncate">{currentUser.full_name}</div>
                  <div className="text-[10px] text-slate-400">{currentUser.staff_code} • {activeRoleCfg.label.split(' ')[0]}</div>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {profileMenuOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setProfileMenuOpen(false)} />
                  <div className="animate-fade-up absolute right-0 mt-2 z-40 w-64 rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl ring-1 ring-slate-900/5">
                    <div className="rounded-xl bg-slate-50 px-3 py-2.5 mb-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-slate-900">{currentUser.full_name}</span>
                        <span className="rounded bg-blue-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-blue-700">{currentUser.staff_code}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{activeRoleCfg.label}</div>
                      <div className="text-[10px] font-semibold text-amber-600 mt-0.5">{shiftGreeting}</div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${isOnline ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                          {isOnline ? <Wifi className="h-2.5 w-2.5" /> : <WifiOff className="h-2.5 w-2.5" />}
                          {isOnline ? 'Cloud Online' : 'Offline'}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2 py-0.5 text-blue-700">
                          <DeviceIcon className="h-2.5 w-2.5" />
                          {deviceMeta.label}
                        </span>
                      </div>
                    </div>

                    {/* Mobile Month Picker inside menu */}
                    <div className="sm:hidden flex items-center justify-between px-3 py-2 text-xs border-b border-slate-100 mb-1">
                      <span className="font-semibold text-slate-600">งวดเดือน:</span>
                      <input
                        type="month"
                        value={month}
                        onChange={(e) => setMonth(e.target.value)}
                        className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-bold text-slate-800"
                      />
                    </div>

                    <button
                      onClick={() => { toggleWorkspaceMode(); setProfileMenuOpen(false); }}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <span className="inline-flex items-center gap-2"><Sparkles className="h-3.5 w-3.5 text-amber-500" /> โหมดเมนูระบบ</span>
                      <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${workspaceMode === 'startup' ? 'bg-emerald-100 text-emerald-700' : 'bg-indigo-100 text-indigo-700'}`}>
                        {workspaceMode === 'startup' ? 'เริ่มต้น (10)' : 'เต็มระบบ (21)'}
                      </span>
                    </button>

                    <button
                      onClick={() => { cycleFontScale(); }}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <span className="inline-flex items-center gap-2"><span className="font-extrabold text-blue-600 text-xs w-3.5 text-center">ก</span> ขนาดตัวอักษร</span>
                      <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                        {fontScale === 'xlarge' ? 'ใหญ่พิเศษ' : fontScale === 'large' ? 'ใหญ่ขึ้น' : 'ปกติ'}
                      </span>
                    </button>

                    <button
                      onClick={() => { toggleDensity(); setProfileMenuOpen(false); }}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <span className="inline-flex items-center gap-2"><Rows3 className="h-3.5 w-3.5 text-blue-600" /> โหมดตาราง</span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                        {density === 'compact' ? 'กะทัดรัด' : 'ปกติ'}
                      </span>
                    </button>

                    {(role === 'admin' || role === 'it') && (
                      <button
                        onClick={() => { setProfileMenuOpen(false); setStaffModalOpen(true); }}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
                      >
                        <Users className="h-3.5 w-3.5" /> จัดการรหัสพนักงานทุกฝ่าย
                      </button>
                    )}

                    <div className="my-1.5 border-t border-slate-100" />

                    <button
                      onClick={() => { setProfileMenuOpen(false); handleLogout(); }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50"
                    >
                      <LogOut className="h-3.5 w-3.5" /> เปลี่ยนฝ่าย / ออกจากระบบ
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main key={activeTab} className="animate-fade-up mx-auto w-full max-w-[1440px] p-3 pb-24 sm:p-4 md:p-5 md:pb-8 xl:p-6">
          <Suspense fallback={<TabLoader />}>
          {activeTab === 'dashboard' && (
            <DashboardTab data={dashboard} month={month} onNavigate={setActiveTab} />
          )}
          {activeTab === 'planning' && (
            <PlanningBoardTab onRefreshAll={loadAll} />
          )}
          {activeTab === 'jobs' && (
            <JobsTab
              jobs={jobs}
              trucks={trucks}
              trailers={trailers}
              subcontractors={subcontractors}
              drivers={drivers}
              routes={routes}
              fuelRates={fuelRates}
              canSeeProfit={activeRoleCfg.canSeeProfit}
              month={month}
              onRefresh={loadAll}
            />
          )}
          {activeTab === 'dispatch' && (
            <DriverDispatchTab
              jobs={jobs}
              trucks={trucks}
              drivers={drivers}
              onRefresh={loadAll}
            />
          )}
          {activeTab === 'requests' && (
            <DeptRequestsTab
              currentUser={currentUser}
              role={role}
              jobs={jobs}
              trucks={trucks}
              drivers={drivers}
              onBadgeChange={setPendingReqCount}
            />
          )}
          {activeTab === 'sales' && (
            <SalesCrmTab onRefreshAll={loadAll} />
          )}
          {activeTab === 'marketing' && <MarketingGrowthTab />}
          {activeTab === 'doccheck' && <DocChecklistTab />}
          {activeTab === 'planner' && <ContainerPlannerTab />}
          {activeTab === 'billing' && (
            <BillingTaxTab month={month} onRefreshAll={loadAll} />
          )}
          {activeTab === 'forms' && (
            <FormsTab
              jobs={jobs}
              trucks={trucks}
              drivers={drivers}
              routes={routes}
              fuelRates={fuelRates}
            />
          )}
          {activeTab === 'quote' && (
            <LocationQuoteTab trucks={trucks} onRefresh={loadAll} />
          )}
          {activeTab === 'fuel' && (
            <FuelTab fuelRates={fuelRates} onRefresh={loadAll} />
          )}
          {activeTab === 'scanner' && (
            <ReceiptScannerTab trucks={trucks} drivers={drivers} month={month} />
          )}
          {activeTab === 'payroll' && (
            <PayrollTab
              payroll={payroll}
              month={month}
              onlyPod={onlyPod}
              onToggleOnlyPod={setOnlyPod}
              onRefresh={loadAll}
            />
          )}
          {activeTab === 'agreements' && (
            <DriverAgreementsTab drivers={drivers} />
          )}
          {activeTab === 'kpi' && (
            <DriverKpiTab drivers={drivers} month={month} />
          )}
          {activeTab === 'master' && (
            <MasterDataTab
              trucks={trucks}
              trailers={trailers}
              subcontractors={subcontractors}
              drivers={drivers}
              routes={routes}
              maintenance={maintenance}
              onRefresh={loadAll}
            />
          )}
          {activeTab === 'history' && (
            <HistoryAuditTab
              trucks={trucks}
              trailers={trailers}
              drivers={drivers}
              canSeeProfit={activeRoleCfg.canSeeProfit}
            />
          )}
          {activeTab === 'it' && (
            <ItSystemTab
              onOpenStaffModal={() => setStaffModalOpen(true)}
              onNavigate={setActiveTab}
            />
          )}
          {activeTab === 'knowledge' && <KnowledgeTab />}
          </Suspense>
        </main>
      </div>

      {/* Native Mobile Bottom App Navigation Bar (Apple HIG / Material 3 Safe-Area) */}
      <nav className="no-print fixed bottom-0 inset-x-0 z-30 md:hidden border-t border-slate-200/90 bg-white/95 backdrop-blur-md px-2 pt-1.5 safe-bottom shadow-[0_-4px_20px_-6px_rgba(15,23,42,0.12)]">
        <div className="grid grid-cols-5 gap-1">
          {mobileQuickItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const badge = menuBadges[item.id];
            return (
              <button
                key={`mob-${item.id}`}
                onClick={() => selectTab(item.id)}
                className={`relative flex flex-col items-center justify-center rounded-2xl py-1.5 text-[10px] font-bold transition ${
                  active ? 'text-blue-600 bg-blue-50/90' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {active && <span className="absolute top-0 h-0.5 w-6 rounded-full bg-blue-600" />}
                <div className="relative">
                  <Icon className="h-5 w-5 mb-0.5" />
                  {badge && (
                    <span className="absolute -right-2 -top-1 h-2 w-2 rounded-full bg-amber-500 ring-2 ring-white" />
                  )}
                </div>
                <span className="truncate max-w-[64px]">{item.short}</span>
              </button>
            );
          })}
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="flex flex-col items-center justify-center rounded-2xl py-1.5 text-[10px] font-bold text-slate-700 bg-slate-100/80"
          >
            <Menu className="h-5 w-5 mb-0.5 text-blue-600" />
            <span>เมนูทั้งหมด</span>
          </button>
        </div>
      </nav>

      {/* Global ⌘K Command Palette (Lazy-loaded on open) */}
      {cmdOpen && (
        <Suspense fallback={null}>
          <CommandPalette
            open={cmdOpen}
            onClose={() => setCmdOpen(false)}
            navItems={flatVisibleItems}
            jobs={jobs}
            trucks={trucks}
            drivers={drivers}
            onSelectTab={(id) => {
              selectTab(id);
              const found = flatVisibleItems.find((x) => x.id === id);
              if (found) pushToast(`เปิดหน้า: ${found.label}`, 'info');
            }}
            onToggleDensity={toggleDensity}
            onToggleSidebar={toggleSidebar}
            density={density}
          />
        </Suspense>
      )}

      {/* Non-Blocking Toast Notifications (Sonner Standard) */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {/* Automatic Smart Alert Popup (Lazy-loaded on open) */}
      {alertModalOpen && (
        <Suspense fallback={null}>
          <AlertPopupModal
            alerts={alerts}
            open={alertModalOpen}
            onClose={() => setAlertModalOpen(false)}
            onJump={setActiveTab}
            roleLabel={activeRoleCfg.label}
          />
        </Suspense>
      )}

      {/* Registered Staff Users Manager (Admin Only) */}
      <StaffUsersModal
        open={staffModalOpen}
        onClose={() => setStaffModalOpen(false)}
      />

      {/* PIN Lock Modal for Switching Roles */}
      {pinModalRole && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <form onSubmit={verifyPinSwitch} className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-2 text-slate-800">
              <Lock className="h-5 w-5 text-blue-600" />
              <h3 className="font-bold text-base">ยืนยันรหัส PIN เพื่อเปลี่ยนสิทธิ์</h3>
            </div>
            <p className="text-xs text-slate-500">
              กำลังสลับไปยังสิทธิ์: <b className="text-slate-800">{ROLES[pinModalRole]?.label}</b>
            </p>
            <input
              type="password"
              autoFocus
              required
              placeholder="กรอกรหัส PIN 4 หลัก"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-center text-lg tracking-widest font-bold"
            />
            {pinError && <div className="text-xs text-rose-600">{pinError}</div>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPinModalRole(null)} className="rounded-lg border px-4 py-2 text-xs text-slate-600">ยกเลิก</button>
              <button type="submit" className="rounded-lg bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-700">ยืนยัน</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
