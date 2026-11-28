import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search, CornerDownLeft, Truck, Users, ClipboardList, Sparkles, X, Command
} from 'lucide-react';
import { fmtMoney } from '../api.js';

export default function CommandPalette({
  open,
  onClose,
  navItems = [],
  jobs = [],
  trucks = [],
  drivers = [],
  onSelectTab,
  onToggleDensity,
  onToggleSidebar,
  density
}) {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIdx(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = [];

    // 1. Navigation Modules
    navItems.forEach((item) => {
      const hay = `${item.label} ${item.short || ''} ${item.group || ''} ${item.id}`.toLowerCase();
      if (!q || hay.includes(q)) {
        list.push({
          key: `nav-${item.id}`,
          category: 'เมนูระบบ (Navigation)',
          title: item.label,
          sub: item.group || 'โมดูลหลัก',
          icon: item.icon,
          badge: 'ไปที่หน้า',
          action: () => onSelectTab(item.id)
        });
      }
    });

    // 2. Quick UI Commands (Linear / Carbon)
    const quickCmds = [
      {
        key: 'cmd-density',
        category: 'คำสั่งด่วน (Quick Commands)',
        title: density === 'compact' ? 'เปลี่ยนตารางเป็นโหมดปกติ (Standard Density)' : 'เปลี่ยนตารางเป็นโหมดกะทัดรัด (Compact Density)',
        sub: 'มาตรฐาน IBM Carbon — ปรับความหนาแน่นแถวตารางทั้งระบบ',
        icon: Sparkles,
        badge: 'UI',
        action: () => onToggleDensity()
      },
      {
        key: 'cmd-sidebar',
        category: 'คำสั่งด่วน (Quick Commands)',
        title: 'พับ / กางแถบเมนูด้านข้าง (Toggle Sidebar)',
        sub: 'คีย์ลัด [ — ขยายพื้นที่ตารางงานให้กว้างเต็มจอ',
        icon: Command,
        badge: '[',
        action: () => onToggleSidebar()
      }
    ];
    quickCmds.forEach((c) => {
      if (!q || `${c.title} ${c.sub}`.toLowerCase().includes(q)) list.push(c);
    });

    // 3. Live Search across Trucks, Drivers, Jobs when typing
    if (q.length >= 1) {
      trucks
        .filter((t) => `${t.plate_head} ${t.brand || ''} ${t.plate_tail || ''}`.toLowerCase().includes(q))
        .slice(0, 4)
        .forEach((t) => {
          list.push({
            key: `truck-${t.id}`,
            category: 'รถหัวลาก (Fleet)',
            title: `${t.plate_head}${t.brand ? ` • ${t.brand}` : ''}`,
            sub: `ไมล์สะสม ${(t.current_mileage || 0).toLocaleString()} กม. • สถานะ: ${t.status || 'พร้อมวิ่ง'}`,
            icon: Truck,
            badge: 'คลังรถ',
            action: () => onSelectTab('master')
          });
        });

      drivers
        .filter((d) => `${d.name} ${d.phone || ''} ${d.license_type || ''}`.toLowerCase().includes(q))
        .slice(0, 4)
        .forEach((d) => {
          list.push({
            key: `drv-${d.id}`,
            category: 'พนักงานขับรถ (Drivers)',
            title: d.name,
            sub: `โทร: ${d.phone || '-'} • ใบขับขี่: ${d.license_type || '-'}`,
            icon: Users,
            badge: 'พขร.',
            action: () => onSelectTab('master')
          });
        });

      jobs
        .filter((j) => `${j.job_no} ${j.customer_name || ''} ${j.route_name || ''} ${j.plate_head || ''}`.toLowerCase().includes(q))
        .slice(0, 5)
        .forEach((j) => {
          list.push({
            key: `job-${j.id}`,
            category: 'ใบงานขนส่ง (Jobs)',
            title: `${j.job_no} — ${j.customer_name || j.route_name || 'ไม่ระบุลูกค้า'}`,
            sub: `${j.job_date || ''} • รถ ${j.plate_head || '-'} • ค่ารับ ฿${fmtMoney(j.revenue || 0)}`,
            icon: ClipboardList,
            badge: j.status || 'ใบงาน',
            action: () => onSelectTab('jobs')
          });
        });
    }

    return list.slice(0, 14);
  }, [query, navItems, jobs, trucks, drivers, density, onSelectTab, onToggleDensity, onToggleSidebar]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((prev) => (results.length ? (prev + 1) % results.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((prev) => (results.length ? (prev - 1 + results.length) % results.length : 0));
      } else if (e.key === 'Enter' && results[activeIdx]) {
        e.preventDefault();
        results[activeIdx].action();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, results, activeIdx, onClose]);

  if (!open) return null;

  // Group items preserving order
  const grouped = [];
  const seen = new Map();
  results.forEach((item, idx) => {
    if (!seen.has(item.category)) {
      const grp = { category: item.category, items: [] };
      seen.set(item.category, grp);
      grouped.push(grp);
    }
    seen.get(item.category).items.push({ ...item, flatIdx: idx });
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 backdrop-blur-xs p-4 pt-[10vh] animate-fade-up"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl ring-1 ring-slate-900/5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input */}
        <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3.5">
          <Search className="h-5 w-5 text-blue-600 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="พิมพ์ค้นหาเมนู, ทะเบียนรถ, ชื่อ พขร., เลขใบงาน หรือคำสั่ง..."
            className="w-full border-none bg-transparent text-sm font-medium text-slate-800 placeholder:text-slate-400 focus:ring-0 focus:shadow-none"
          />
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="ปิดหน้าต่างค้นหา"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[58vh] overflow-y-auto p-2">
          {results.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400">
              ไม่พบรายการที่ตรงกับ &ldquo;{query}&rdquo;
            </div>
          ) : (
            grouped.map((grp) => (
              <div key={grp.category} className="mb-2 last:mb-0">
                <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {grp.category}
                </div>
                {grp.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = item.flatIdx === activeIdx;
                  return (
                    <button
                      key={item.key}
                      onMouseEnter={() => setActiveIdx(item.flatIdx)}
                      onClick={() => {
                        item.action();
                        onClose();
                      }}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                        isActive
                          ? 'bg-blue-50 text-blue-950 ring-1 ring-blue-200'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`rounded-lg p-1.5 shrink-0 ${isActive ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'}`}>
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold">{item.title}</div>
                          <div className="truncate text-[11px] text-slate-500">{item.sub}</div>
                        </div>
                      </div>
                      <span className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                        isActive ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'
                      }`}>
                        {item.badge}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {/* Footer Keyboard Hints */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/80 px-4 py-2 text-[11px] text-slate-500">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1"><kbd className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[10px]">↑↓</kbd> เลือก</span>
            <span className="inline-flex items-center gap-1"><kbd className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[10px]"><CornerDownLeft className="inline h-2.5 w-2.5" /></kbd> เปิดทันที</span>
            <span className="inline-flex items-center gap-1"><kbd className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[10px]">ESC</kbd> ปิด</span>
          </div>
          <span className="font-semibold text-blue-600">Command Palette • Linear Standard</span>
        </div>
      </div>
    </div>
  );
}
