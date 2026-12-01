"use client";

import React, { useMemo, useState } from "react";
import {
  Plus,
  Save,
  Trash2,
  Edit3,
  X,
  Search,
  MapPin,
  ExternalLink,
  Phone,
  Receipt,
  History,
  Building2,
  Copy,
} from "lucide-react";
import { useTMS } from "./TMSProvider";
import type { AuditAction, MasterEntry } from "@/types/tms";

const EMPTY_FORM = {
  customerCode: "",
  name: "",
  contactPerson: "",
  phone: "",
  email: "",
  lineId: "",
  branch: "สำนักงานใหญ่",
  creditTermDays: 30,
  customerGrade: "A" as "A" | "B" | "C",
  address: "",
  district: "",
  province: "",
  latitude: "",
  longitude: "",
  googleMapsUrl: "",
  taxId: "",
  receiptName: "",
  receiptPhone: "",
  receiptAddress: "",
  note: "",
};

const thaiDateTime = new Intl.DateTimeFormat("th-TH", {
  timeZone: "Asia/Bangkok",
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return thaiDateTime.format(d);
}

export function CustomersMasterView() {
  const { state, ready, saveMaster, deleteMaster } = useTMS();
  const [tab, setTab] = useState<"list" | "history">("list");
  const [query, setQuery] = useState("");
  const [actionFilter, setActionFilter] = useState<"ALL" | AuditAction>("ALL");
  const [editing, setEditing] = useState<MasterEntry | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const customers = useMemo(
    () =>
      [...(state.masters.customers || [])].sort((a, b) =>
        (a.customerCode || a.name).localeCompare(
          b.customerCode || b.name,
          "th"
        )
      ),
    [state.masters.customers]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) => {
      const hay = [
        c.customerCode,
        c.name,
        c.contactPerson,
        c.phone,
        c.taxId,
        c.receiptName,
        c.receiptPhone,
        c.address,
        c.province,
        c.district,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [customers, query]);

  const customerLogs = useMemo(() => {
    const logs = (state.auditLogs || []).filter(
      (l) => l.entityType === "customers"
    );
    if (actionFilter === "ALL") return logs;
    return logs.filter((l) => l.action === actionFilter);
  }, [state.auditLogs, actionFilter]);

  const gpsCount = useMemo(
    () =>
      customers.filter(
        (c) => (c.latitude && c.longitude) || c.googleMapsUrl
      ).length,
    [customers]
  );

  const openNew = () => {
    setEditing(null);
    const nextCode = `CUS-${String(customers.length + 1).padStart(3, "0")}`;
    setForm({ ...EMPTY_FORM, customerCode: nextCode });
    setShowForm(true);
    setTab("list");
  };

  const openEdit = (c: MasterEntry) => {
    setEditing(c);
    setForm({
      customerCode: c.customerCode || "",
      name: c.name || "",
      contactPerson: c.contactPerson || "",
      phone: c.phone || "",
      email: c.email || "",
      lineId: c.lineId || "",
      branch: c.branch || "สำนักงานใหญ่",
      creditTermDays: Number(c.creditTermDays ?? 30),
      customerGrade: c.customerGrade || "B",
      address: c.address || "",
      district: c.district || "",
      province: c.province || "",
      latitude: c.latitude || "",
      longitude: c.longitude || "",
      googleMapsUrl: c.googleMapsUrl || "",
      taxId: c.taxId || "",
      receiptName: c.receiptName || "",
      receiptPhone: c.receiptPhone || "",
      receiptAddress: c.receiptAddress || "",
      note: c.note || "",
    });
    setShowForm(true);
    setTab("list");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const autoMapUrl =
      form.googleMapsUrl.trim() ||
      (form.latitude.trim() && form.longitude.trim()
        ? `https://maps.google.com/?q=${form.latitude.trim()},${form.longitude.trim()}`
        : "");

    saveMaster(
      "customers",
      {
        ...form,
        name: form.name.trim(),
        creditTermDays: Number(form.creditTermDays) || 0,
        googleMapsUrl: autoMapUrl,
      },
      editing?.id
    );
    setShowForm(false);
    setEditing(null);
  };

  const copyAddressToReceipt = () => {
    const fullAddr = [form.address, form.district, form.province]
      .filter(Boolean)
      .join(" ");
    setForm((p) => ({
      ...p,
      receiptName: p.receiptName || p.name,
      receiptAddress: fullAddr || p.receiptAddress,
      receiptPhone: p.receiptPhone || p.phone,
    }));
  };

  if (!ready) {
    return (
      <div className="py-16 text-center text-slate-500 text-sm">
        กำลังโหลดฐานข้อมูลลูกค้า...
      </div>
    );
  }

  const inputCls =
    "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#195c72] focus:outline-none focus:ring-2 focus:ring-cyan-500/20";
  const labelCls = "block text-xs font-semibold text-slate-700 mb-1";

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            ฐานข้อมูลลูกค้า (Customer Master)
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            ที่อยู่ พิกัด GPS / Google Maps ข้อมูลออกใบเสร็จ และประวัติการเพิ่ม–แก้ไข–ลบทั้งหมด
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#195c72] hover:bg-[#134758] text-white text-sm font-semibold shadow-sm"
        >
          <Plus className="h-4 w-4" />
          เพิ่มลูกค้าใหม่
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>ลูกค้าทั้งหมด</span>
            <Building2 className="h-4 w-4 text-cyan-700" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            {customers.length}{" "}
            <span className="text-xs font-normal text-slate-500">ราย</span>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>บันทึกพิกัด GPS / Maps แล้ว</span>
            <MapPin className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">
            {gpsCount}{" "}
            <span className="text-xs font-normal text-slate-500">
              / {customers.length} ราย
            </span>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>ประวัติเพิ่ม / แก้ไข / ลบ</span>
            <History className="h-4 w-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            {(state.auditLogs || []).filter((l) => l.entityType === "customers").length}{" "}
            <span className="text-xs font-normal text-slate-500">รายการ</span>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setTab("list")}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
            tab === "list"
              ? "bg-[#195c72] text-white"
              : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
          }`}
        >
          <Building2 className="h-4 w-4" />
          รายชื่อลูกค้า ({customers.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("history")}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
            tab === "history"
              ? "bg-[#195c72] text-white"
              : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
          }`}
        >
          <History className="h-4 w-4" />
          ประวัติเพิ่ม / แก้ไข / ลบ (
          {(state.auditLogs || []).filter((l) => l.entityType === "customers").length})
        </button>
      </div>

      {/* Add / Edit Form */}
      {showForm && tab === "list" && (
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border border-cyan-200 p-5 md:p-6 shadow-sm space-y-6"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-lg font-bold text-slate-900">
              {editing ? `แก้ไขข้อมูลลูกค้า — ${editing.name}` : "เพิ่มลูกค้าใหม่"}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="p-1 text-slate-400 hover:text-slate-700"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Section 1: Customer & Contact */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#195c72]">
              1. ข้อมูลลูกค้า & ผู้ติดต่อ
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className={labelCls}>รหัสลูกค้า</label>
                <input
                  className={inputCls}
                  value={form.customerCode}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, customerCode: e.target.value }))
                  }
                  placeholder="เช่น CUS-001"
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>ชื่อลูกค้า / ชื่อบริษัท *</label>
                <input
                  required
                  className={inputCls}
                  value={form.name}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, name: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>ชื่อผู้ติดต่อ</label>
                <input
                  className={inputCls}
                  value={form.contactPerson}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, contactPerson: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>เบอร์โทรศัพท์</label>
                <input
                  type="tel"
                  className={inputCls}
                  value={form.phone}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, phone: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>อีเมล / LINE ID</label>
                <input
                  className={inputCls}
                  value={form.email}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, email: e.target.value }))
                  }
                  placeholder="ops@company.co.th"
                />
              </div>
              <div>
                <label className={labelCls}>สาขา</label>
                <input
                  className={inputCls}
                  value={form.branch}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, branch: e.target.value }))
                  }
                  placeholder="สำนักงานใหญ่ หรือ สาขา 00001"
                />
              </div>
              <div>
                <label className={labelCls}>เครดิตเทอม (วัน)</label>
                <input
                  type="number"
                  min={0}
                  className={inputCls}
                  value={form.creditTermDays}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      creditTermDays: Number(e.target.value),
                    }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>เกรดลูกค้า</label>
                <select
                  className={inputCls}
                  value={form.customerGrade}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      customerGrade: e.target.value as "A" | "B" | "C",
                    }))
                  }
                >
                  <option value="A">เกรด A (ลูกค้ารายใหญ่ / จ่ายตรงเวลา)</option>
                  <option value="B">เกรด B (ลูกค้าประจำ)</option>
                  <option value="C">เกรด C (ขาจร / เฝ้าระวัง)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Section 2: Address & GPS */}
          <div className="space-y-3 pt-3 border-t border-slate-100">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#195c72]">
              2. ที่อยู่หน้างาน & พิกัด GPS (Google Maps)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="sm:col-span-2 lg:col-span-3">
                <label className={labelCls}>ที่อยู่สำนักงาน / โรงงาน / คลังสินค้า</label>
                <textarea
                  rows={2}
                  className={inputCls}
                  value={form.address}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, address: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>อำเภอ / เขต</label>
                <input
                  className={inputCls}
                  value={form.district}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, district: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>จังหวัด</label>
                <input
                  className={inputCls}
                  value={form.province}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, province: e.target.value }))
                  }
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className={labelCls}>ละติจูด (Lat)</label>
                  <input
                    className={inputCls}
                    value={form.latitude}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, latitude: e.target.value }))
                    }
                    placeholder="13.5885"
                  />
                </div>
                <div>
                  <label className={labelCls}>ลองจิจูด (Lng)</label>
                  <input
                    className={inputCls}
                    value={form.longitude}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, longitude: e.target.value }))
                    }
                    placeholder="100.7852"
                  />
                </div>
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className={labelCls}>
                  ลิงก์ Google Maps (ถ้าใส่ Lat/Lng แล้วเว้นว่าง ระบบสร้างลิงก์ให้อัตโนมัติ)
                </label>
                <input
                  type="url"
                  className={inputCls}
                  value={form.googleMapsUrl}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, googleMapsUrl: e.target.value }))
                  }
                  placeholder="https://maps.google.com/?q=13.5885,100.7852"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Receipt / Billing Info */}
          <div className="space-y-3 pt-3 border-t border-slate-100">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#195c72]">
                3. ข้อมูลออกใบเสร็จ / ใบวางบิล (ชื่อ • ที่อยู่ • เบอร์โทร • เลขภาษี)
              </h3>
              <button
                type="button"
                onClick={copyAddressToReceipt}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700"
              >
                <Copy className="h-3.5 w-3.5" />
                คัดลอกจากที่อยู่ลูกค้า
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>ชื่อออกใบเสร็จ / นิติบุคคล</label>
                <input
                  className={inputCls}
                  value={form.receiptName}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, receiptName: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>เลขประจำตัวผู้เสียภาษี (13 หลัก)</label>
                <input
                  className={inputCls}
                  value={form.taxId}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, taxId: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>เบอร์โทรออกใบเสร็จ / ฝ่ายบัญชีลูกค้า</label>
                <input
                  type="tel"
                  className={inputCls}
                  value={form.receiptPhone}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, receiptPhone: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>หมายเหตุเงื่อนไขวางบิล / รับเช็ค</label>
                <input
                  className={inputCls}
                  value={form.note}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, note: e.target.value }))
                  }
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>ที่อยู่ออกใบเสร็จ</label>
                <textarea
                  rows={2}
                  className={inputCls}
                  value={form.receiptAddress}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, receiptAddress: e.target.value }))
                  }
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#195c72] hover:bg-[#134758] text-white text-sm font-semibold"
            >
              <Save className="h-4 w-4" />
              บันทึกข้อมูลลูกค้า
            </button>
          </div>
        </form>
      )}

      {/* TAB 1: Customer List */}
      {tab === "list" && (
        <>
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ค้นหารหัสลูกค้า, ชื่อบริษัท, ผู้ติดต่อ, เบอร์โทร, เลขผู้เสียภาษี หรือจังหวัด..."
              className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 focus:border-[#195c72] focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
            />
          </div>

          <div className="space-y-3">
            {filtered.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                ไม่พบข้อมูลลูกค้าตามเงื่อนไขที่ค้นหา
              </div>
            ) : (
              filtered.map((c) => {
                const mapsHref =
                  c.googleMapsUrl ||
                  (c.latitude && c.longitude
                    ? `https://maps.google.com/?q=${c.latitude},${c.longitude}`
                    : "");

                return (
                  <div
                    key={c.id}
                    className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:border-slate-300 transition-all space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        {c.customerCode && (
                          <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                            {c.customerCode}
                          </span>
                        )}
                        <h3 className="text-base font-bold text-slate-900">
                          {c.name}
                        </h3>
                        {c.customerGrade && (
                          <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-cyan-50 text-cyan-800 border border-cyan-200">
                            เกรด {c.customerGrade}
                          </span>
                        )}
                        {c.creditTermDays !== undefined && (
                          <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                            เครดิต {c.creditTermDays} วัน
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {mapsHref && (
                          <a
                            href={mapsHref}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                          >
                            <MapPin className="h-3.5 w-3.5" />
                            เปิดพิกัด Maps
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(c)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          แก้ไข
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (
                              confirm(`ต้องการลบลูกค้า "${c.name}" ออกจากระบบใช่ไหม? (ระบบจะเก็บประวัติการลบไว้ใน Audit Log)`)
                            ) {
                              deleteMaster("customers", c.id);
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          ลบ
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-slate-600 pt-2 border-t border-slate-100">
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                          <Phone className="h-3.5 w-3.5 text-cyan-700" />
                          ผู้ติดต่อ & ช่องทางติดต่อ
                        </div>
                        <div>ผู้ติดต่อ: {c.contactPerson || "—"}</div>
                        <div>เบอร์โทร: {c.phone || "—"}</div>
                        {c.email && <div>อีเมล: {c.email}</div>}
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                          <MapPin className="h-3.5 w-3.5 text-cyan-700" />
                          ที่อยู่ & พิกัด GPS
                        </div>
                        <div>
                          {[c.address, c.district, c.province]
                            .filter(Boolean)
                            .join(" ") || "—"}
                        </div>
                        {c.latitude && c.longitude && (
                          <div className="font-mono text-[11px] text-emerald-700">
                            GPS: {c.latitude}, {c.longitude}
                          </div>
                        )}
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                          <Receipt className="h-3.5 w-3.5 text-cyan-700" />
                          ข้อมูลออกใบเสร็จ & ภาษี
                        </div>
                        <div>
                          <strong>{c.receiptName || c.name}</strong>{" "}
                          {c.branch ? `(${c.branch})` : ""}
                        </div>
                        <div>เลขภาษี: {c.taxId || "—"}</div>
                        <div>ที่อยู่ใบเสร็จ: {c.receiptAddress || "—"}</div>
                        <div>เบอร์โทรใบเสร็จ: {c.receiptPhone || c.phone || "—"}</div>
                      </div>
                    </div>

                    {c.note && (
                      <div className="text-xs text-slate-500 bg-slate-50 rounded-lg px-3 py-2">
                        หมายเหตุ: {c.note}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </>
      )}

      {/* TAB 2: Audit Log (Create / Update / Delete History) */}
      {tab === "history" && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 flex-wrap">
            {(
              [
                ["ALL", "ทั้งหมด"],
                ["CREATE", "เพิ่มใหม่"],
                ["UPDATE", "แก้ไข"],
                ["DELETE", "ลบออก"],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setActionFilter(val)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  actionFilter === val
                    ? "bg-[#195c72] text-white border-[#195c72]"
                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm divide-y divide-slate-100">
            {customerLogs.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                ยังไม่มีประวัติการเพิ่ม แก้ไข หรือลบข้อมูลลูกค้า
              </div>
            ) : (
              customerLogs.map((log) => (
                <div key={log.id} className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-bold border ${
                          log.action === "CREATE"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : log.action === "UPDATE"
                            ? "bg-amber-50 text-amber-800 border-amber-200"
                            : "bg-rose-50 text-rose-700 border-rose-200"
                        }`}
                      >
                        {log.action === "CREATE"
                          ? "เพิ่มใหม่"
                          : log.action === "UPDATE"
                          ? "แก้ไข"
                          : "ลบออก"}
                      </span>
                      <span className="font-bold text-slate-900 text-sm">
                        {log.entityName}
                      </span>
                      <span className="text-xs text-slate-500">
                        {log.summary}
                      </span>
                    </div>
                    <span className="text-xs text-slate-400">
                      {formatDateTime(log.timestamp)}
                    </span>
                  </div>

                  {log.changes && log.changes.length > 0 && (
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5 text-xs">
                      {log.changes.map((ch, idx) => (
                        <div
                          key={idx}
                          className="flex items-baseline gap-2 flex-wrap"
                        >
                          <span className="font-semibold text-slate-700">
                            {ch.field}:
                          </span>
                          <span className="line-through text-rose-600">
                            {ch.before}
                          </span>
                          <span className="text-slate-400">→</span>
                          <span className="font-semibold text-emerald-700">
                            {ch.after}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
