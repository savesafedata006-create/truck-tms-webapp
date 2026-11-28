import React, { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard, ClipboardList, Send, Briefcase, FolderCheck, Box, MapPin, Fuel, ScanLine, Wallet, FileSignature, Receipt, Printer, Award, Database, BookOpen, Truck, Calendar, Bell, ShieldCheck, Lock, History, CalendarClock, TrendingUp, LogOut, Users, Server, Menu, X, Search, PanelLeftClose, PanelLeftOpen, Rows3, Wifi, WifiOff, ChevronRight
} from 'lucide-react';
import { api } from './api.js';
import CommandPalette from './components/CommandPalette.jsx';
import ToastContainer from './components/ToastContainer.jsx';
import DashboardTab from './components/DashboardTab.jsx';
import PlanningBoardTab from './components/PlanningBoardTab.jsx';
import MarketingGrowthTab from './components/MarketingGrowthTab.jsx';
import ItSystemTab from './components/ItSystemTab.jsx';
import JobsTab from './components/JobsTab.jsx';
import DriverDispatchTab from './components/DriverDispatchTab.jsx';
import SalesCrmTab from './components/SalesCrmTab.jsx';
import DocChecklistTab from './components/DocChecklistTab.jsx';
import ContainerPlannerTab from './components/ContainerPlannerTab.jsx';
import LocationQuoteTab from './components/LocationQuoteTab.jsx';
import FuelTab from './components/FuelTab.jsx';
import ReceiptScannerTab from './components/ReceiptScannerTab.jsx';
import PayrollTab from './components/PayrollTab.jsx';
import DriverAgreementsTab from './components/DriverAgreementsTab.jsx';
import BillingTaxTab from './components/BillingTaxTab.jsx';
import FormsTab from './components/FormsTab.jsx';
import DriverKpiTab from './components/DriverKpiTab.jsx';
import MasterDataTab from './components/MasterDataTab.jsx';
import KnowledgeTab from './components/KnowledgeTab.jsx';
import HistoryAuditTab from './components/HistoryAuditTab.jsx';
import DriverSelfRegisterPage from './components/DriverSelfRegisterPage.jsx';
import PublicJobBoardPage from './components/PublicJobBoardPage.jsx';
import AlertPopupModal from './components/AlertPopupModal.jsx';
import PortalLoginScreen, { StaffUsersModal } from './components/PortalLoginScreen.jsx';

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
    tabs: ['planning', 'jobs', 'dispatch', 'doccheck', 'planner', 'forms', 'fuel', 'scanner', 'kpi', 'master', 'history', 'knowledge']
  },
  fuel: {
    label: 'ทีมคุมน้ำมัน (Fuel)',
    pin: '4444',
    canSeeProfit: false,
    tabs: ['fuel', 'scanner', 'jobs', 'planning', 'kpi', 'history', 'master', 'knowledge']
  },
  accounting: {
    label: 'ฝ่ายบัญชี / การเงิน',
    pin: '2222',
    canSeeProfit: true,
    tabs: ['dashboard', 'billing', 'scanner', 'payroll', 'agreements', 'forms', 'master', 'history', 'knowledge']
  },
  sales: {
    label: 'ฝ่ายขาย / เซลล์',
    pin: '3333',
    canSeeProfit: false,
    tabs: ['sales', 'marketing', 'quote', 'doccheck', 'planner', 'jobs', 'knowledge']
  },
  it: {
    label: 'ฝ่ายไอที / ดูแลระบบ (IT)',
    pin: '9999',
    canSeeProfit: false,
    tabs: ['it', 'history', 'master', 'planning', 'knowledge']
  }
};

export default function App() {
  const qs = new URLSearchParams(window.location.search);
  if (qs.get('board') === 'jobs') {
    return <PublicJobBoardPage />;
  }
  if (qs.get('register') === 'driver') {
    return <DriverSelfRegisterPage />;
  }
  if (qs.get('scan') === 'bill') {
    return <ReceiptScannerTab standalone={true} />;
  }
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = sessionStorage.getItem('tms_session_user');
      return saved ? JSON.parse(saved) : null;
    } catch { return null; }
  });
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => localStorage.getItem('tms_sidebar_collapsed') === '1');
  const [density, setDensity] = useState(() => localStorage.getItem('tms_density') || 'standard');
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [toasts, setToasts] = useState([]);
  const [activeTab, setActiveTab] = useState('dashboard');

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

  const toggleDensity = useCallback(() => {
    setDensity((prev) => {
      const next = prev === 'compact' ? 'standard' : 'compact';
      localStorage.setItem('tms_density', next);
      pushToast(next === 'compact' ? 'โหมดตารางกะทัดรัด (Compact Density — ดูข้อมูลได้เยอะขึ้น)' : 'โหมดตารางปกติ (Standard Density)', 'info');
      return next;
    });
  }, [pushToast]);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('tms_sidebar_collapsed', next ? '1' : '0');
      return next;
    });
  }, []);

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
      const [dashRes, jobsRes, trucksRes, trailersRes, subRes, driversRes, routesRes, ratesRes, payRes, maintRes, alertsRes] = await Promise.all([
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
        api('/api/alerts')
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
      if (!hasAutoOpened && alertsRes?.totalCount > 0) {
        setAlertModalOpen(true);
        setHasAutoOpened(true);
      }
    } catch (err) {
      console.error('Failed to load TMS data:', err);
    }
  }, [month, onlyPod, hasAutoOpened]);

  useEffect(() => {
    if (currentUser) loadAll();
  }, [loadAll, currentUser]);

  if (!currentUser) {
    return <PortalLoginScreen onLoginSuccess={handleLoginSuccess} />;
  }

  const navGroups = [
    {
      title: 'งานประจำวัน (Operations)',
      items: [
        { id: 'dashboard', label: 'ภาพรวม & กำไร', short: 'ภาพรวม', icon: LayoutDashboard },
        { id: 'planning', label: 'วางแผนงาน & เปลี่ยนกะ (24 ชม.)', short: 'วางแผน', icon: CalendarClock },
        { id: 'jobs', label: 'รับงาน & จัดรถ', short: 'ใบงาน', icon: ClipboardList },
        { id: 'dispatch', label: 'แจ้งงานคนขับ & คิวรถ', short: 'คิวรถ', icon: Send },
        { id: 'scanner', label: 'สแกนบิล & ค่าใช้จ่าย', short: 'สแกนบิล', icon: ScanLine }
      ]
    },
    {
      title: 'การเงิน • บิล • เงินเดือน',
      items: [
        { id: 'billing', label: 'วางบิล • ใบเสร็จ • ภาษี', short: 'วางบิล', icon: Receipt },
        { id: 'payroll', label: 'ค่าเที่ยว & เงินเดือน', short: 'เงินเดือน', icon: Wallet },
        { id: 'agreements', label: 'สัญญา & หักเงิน พขร.', short: 'สัญญา', icon: FileSignature },
        { id: 'forms', label: 'ศูนย์พิมพ์เอกสาร (ฟอร์ม A4)', short: 'ฟอร์ม A4', icon: Printer }
      ]
    },
    {
      title: 'คลังรถ • พขร. • น้ำมัน',
      items: [
        { id: 'master', label: 'ฐานข้อมูลรถ/หาง/คนขับ/QR', short: 'คลังรถ', icon: Database },
        { id: 'fuel', label: 'เรทน้ำมัน & คำนวณ', short: 'น้ำมัน', icon: Fuel },
        { id: 'kpi', label: 'สถิติ KPI & ใบเตือน A4', short: 'KPI/เตือน', icon: Award },
        { id: 'doccheck', label: 'เช็กลิสต์เอกสาร & จองเรือ', short: 'ท่าเรือ', icon: FolderCheck },
        { id: 'planner', label: 'ออกแบบจัดวางของในตู้', short: 'จัดตู้', icon: Box }
      ]
    },
    {
      title: 'ขาย • ประวัติ • ไอที',
      items: [
        { id: 'sales', label: 'เซลล์หางาน & ประสานลูกค้า', short: 'เซลล์', icon: Briefcase },
        { id: 'marketing', label: 'การตลาด B2B & โอกาสทำกำไร', short: 'การตลาด', icon: TrendingUp },
        { id: 'quote', label: 'เช็กระยะทาง & เสนอราคา', short: 'เสนอราคา', icon: MapPin },
        { id: 'history', label: 'ประวัติ & เช็กย้อนหลัง (IP)', short: 'ประวัติ', icon: History },
        { id: 'it', label: 'ระบบไอที & เซิร์ฟเวอร์ (IT)', short: 'ไอที', icon: Server },
        { id: 'knowledge', label: 'คลังความรู้ & อ่านใบงานท่า', short: 'คู่มือ', icon: BookOpen }
      ]
    }
  ];

  const allowedTabs = activeRoleCfg.tabs;
  const visibleGroups = navGroups
    .map((g) => ({
      ...g,
      items: g.items.filter((it) => !allowedTabs || allowedTabs.includes(it.id))
    }))
    .filter((g) => g.items.length > 0);
  const flatVisibleItems = visibleGroups.flatMap((g) => g.items.map((it) => ({ ...it, group: g.title })));
  const mobileQuickItems = flatVisibleItems.slice(0, 4);
  const activeItemObj = flatVisibleItems.find((i) => i.id === activeTab);

  const selectTab = (id) => {
    setActiveTab(id);
    setMobileMenuOpen(false);
  };

  return (
    <div data-density={density} className="flex min-h-screen flex-col bg-slate-50 md:flex-row">
      {/* Desktop Collapsible Sidebar (Atlassian / Linear Standard) */}
      <aside className={`hidden md:flex shrink-0 flex-col bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-slate-200 border-r border-slate-800/80 shadow-xl transition-all duration-200 ${sidebarCollapsed ? 'md:w-[74px]' : 'md:w-68'}`}>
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
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition"
              title="พับแถบเมนูด้านข้าง (กด [)"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto p-2.5 space-y-4">
          {visibleGroups.map((group) => (
            <div key={group.title} className="space-y-1">
              {!sidebarCollapsed && (
                <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {group.title}
                </div>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => selectTab(item.id)}
                    title={sidebarCollapsed ? item.label : undefined}
                    className={`flex w-full items-center rounded-xl py-2 text-xs font-semibold transition-all duration-150 ${
                      sidebarCollapsed ? 'justify-center px-2' : 'gap-3 px-3.5'
                    } ${
                      active
                        ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-600/25'
                        : 'text-slate-300 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </button>
                );
              })}
            </div>
          ))}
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
              <div>ฐานข้อมูล: <span className="text-emerald-400">SQLite (ปลอดภัย 100%)</span></div>
              <div className="mt-0.5 text-[11px] text-slate-500">คีย์ลัด: <kbd className="rounded bg-slate-800 px-1 text-slate-300">⌘K</kbd> ค้นหา • <kbd className="rounded bg-slate-800 px-1 text-slate-300">[</kbd> พับเมนู</div>
            </>
          )}
        </div>
      </aside>

      {/* Mobile Slide-out Menu Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden bg-slate-950/70 backdrop-blur-xs" onClick={() => setMobileMenuOpen(false)}>
          <div className="w-72 max-w-[85vw] bg-slate-900 text-slate-200 h-full flex flex-col shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white">
                  <Truck className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-white">Truck TMS</div>
                  <div className="text-[11px] text-emerald-400">{activeRoleCfg.label}</div>
                </div>
              </div>
              <button onClick={() => setMobileMenuOpen(false)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-4">
              {visibleGroups.map((group) => (
                <div key={group.title} className="space-y-1">
                  <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">{group.title}</div>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => selectTab(item.id)}
                        className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold ${
                          active ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>
            <div className="border-t border-slate-800 p-3">
              <button onClick={handleLogout} className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 py-2.5 text-xs font-bold text-white">
                <LogOut className="h-4 w-4" /> เปลี่ยนฝ่าย / ออกจากระบบ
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
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {/* Global ⌘K Command Palette Trigger */}
            <button
              onClick={() => setCmdOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 hover:border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition"
              title="ค้นหาด่วนทั้งระบบ (กด ⌘K หรือ Ctrl+K)"
            >
              <Search className="h-3.5 w-3.5 text-blue-600" />
              <span className="hidden sm:inline">ค้นหาด่วน...</span>
              <kbd className="hidden lg:inline rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-500">⌘K</kbd>
            </button>

            {/* IBM Carbon Density Toggle */}
            <button
              onClick={toggleDensity}
              className={`hidden sm:inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                density === 'compact'
                  ? 'border-blue-300 bg-blue-50 text-blue-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
              title="สลับความหนาแน่นแถวตาราง (มาตรฐาน IBM Carbon)"
            >
              <Rows3 className="h-3.5 w-3.5" />
              <span>{density === 'compact' ? 'กะทัดรัด' : 'ปกติ'}</span>
            </button>

            {/* Network Resilience Indicator */}
            <span
              className={`hidden xl:inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                isOnline ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70' : 'bg-rose-50 text-rose-700 border border-rose-200 animate-pulse'
              }`}
              title={isOnline ? 'เชื่อมต่อ Cloud Online ปกติ' : 'อินเทอร์เน็ตขาดการเชื่อมต่อ'}
            >
              {isOnline ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
              {isOnline ? 'Online' : 'Offline'}
            </span>

            <div className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-2.5 py-1 text-xs">
              {role === 'admin' ? <ShieldCheck className="h-4 w-4 text-emerald-600" /> : <Lock className="h-3.5 w-3.5 text-blue-600" />}
              <span className="font-bold text-slate-800">{currentUser.full_name}</span>
              <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-blue-700 border border-blue-200">
                {currentUser.staff_code}
              </span>
              <span className="hidden lg:inline text-[11px] text-slate-500">({activeRoleCfg.label})</span>
            </div>
            {(role === 'admin' || role === 'it') && (
              <button
                onClick={() => setStaffModalOpen(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-bold text-indigo-800 hover:bg-indigo-100"
                title="ลงทะเบียน/จัดการรหัสพนักงานแต่ละฝ่าย"
              >
                <Users className="h-3.5 w-3.5" /> รหัสพนักงาน
              </button>
            )}
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              title="ออกจากระบบเพื่อกลับหน้าแรกเลือกฝ่าย"
            >
              <LogOut className="h-3.5 w-3.5" /> เปลี่ยนฝ่าย / ออก
            </button>
            <button
              onClick={() => setAlertModalOpen(true)}
              className="relative inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-rose-50 hover:text-rose-700"
              title="เปิดหน้าต่างแจ้งเตือนด่วน"
            >
              <Bell className={`h-4 w-4 ${alerts?.totalCount > 0 ? 'text-rose-600' : 'text-slate-400'}`} />
              <span>แจ้งเตือน</span>
              {alerts?.totalCount > 0 && (
                <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                  {alerts.totalCount}
                </span>
              )}
            </button>
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-slate-400" />
              <span className="text-xs font-medium text-slate-600">งวดเดือน:</span>
              <input
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-sm font-medium text-slate-800"
              />
            </div>
          </div>
        </header>

        <main key={activeTab} className="animate-fade-up mx-auto max-w-7xl p-4 pb-24 md:p-6 md:pb-8">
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
        </main>
      </div>

      {/* Mobile Bottom App Navigation Bar */}
      <nav className="fixed bottom-0 inset-x-0 z-30 md:hidden border-t border-slate-200 bg-white/95 backdrop-blur-xs px-1 py-1.5 shadow-lg">
        <div className="grid grid-cols-5 gap-1">
          {mobileQuickItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={`mob-${item.id}`}
                onClick={() => selectTab(item.id)}
                className={`flex flex-col items-center justify-center rounded-xl py-1 text-[10px] font-bold transition ${
                  active ? 'text-blue-600 bg-blue-50' : 'text-slate-500'
                }`}
              >
                <Icon className="h-4 w-4 mb-0.5" />
                <span className="truncate max-w-[60px]">{item.short}</span>
              </button>
            );
          })}
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="flex flex-col items-center justify-center rounded-xl py-1 text-[10px] font-bold text-slate-600"
          >
            <Menu className="h-4 w-4 mb-0.5" />
            <span>เมนูทั้งหมด</span>
          </button>
        </div>
      </nav>

      {/* Global ⌘K Command Palette (Linear / Vercel / Stripe Standard) */}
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

      {/* Non-Blocking Toast Notifications (Sonner Standard) */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {/* Automatic Smart Alert Popup */}
      <AlertPopupModal
        alerts={alerts}
        open={alertModalOpen}
        onClose={() => setAlertModalOpen(false)}
        onJump={setActiveTab}
      />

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
