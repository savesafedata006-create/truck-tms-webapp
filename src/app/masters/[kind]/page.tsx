"use client";

import React, { useState } from "react";
import { useParams } from "next/navigation";
import { Plus, Save, Trash2, Edit3, X } from "lucide-react";
import { useTMS } from "@/components/TMSProvider";
import { DriversMasterView } from "@/components/DriversMasterView";
import { CustomersMasterView } from "@/components/CustomersMasterView";
import { VehiclesMasterView } from "@/components/VehiclesMasterView";
import { MasterCsvImportButton } from "@/components/MasterCsvImportButton";
import {
  MASTER_CATALOG,
  type MasterEntry,
  type MasterKind,
} from "@/types/tms";

export default function MasterDataPage() {
  const params = useParams<{ kind: string }>();
  const kind = params.kind as MasterKind;
  const catalog = MASTER_CATALOG[kind];

  const { state, ready, saveMaster, deleteMaster } = useTMS();
  const [editing, setEditing] = useState<MasterEntry | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState<Record<string, string>>({});

  if (kind === "drivers") {
    return <DriversMasterView />;
  }
  if (kind === "customers") {
    return <CustomersMasterView />;
  }
  if (kind === "vehicles") {
    return <VehiclesMasterView />;
  }

  if (!catalog) {
    return (
      <div className="py-16 text-center text-slate-600">
        ไม่พบหมวดหมู่ข้อมูลหลักนี้
      </div>
    );
  }

  if (!ready) {
    return <div className="py-16 text-center text-slate-500 text-sm">กำลังโหลด...</div>;
  }

  const entries = [...(state.masters[kind] || [])].sort((a, b) =>
    a.name.localeCompare(b.name, "th")
  );

  const openNew = () => {
    setEditing(null);
    const initial: Record<string, string> = {};
    for (const f of catalog.fields) {
      initial[f.key] = f.options?.[0] || "";
    }
    setFormData(initial);
    setShowForm(true);
  };

  const openEdit = (entry: MasterEntry) => {
    setEditing(entry);
    const initial: Record<string, string> = {};
    for (const f of catalog.fields) {
      initial[f.key] = String(entry[f.key] || "");
    }
    setFormData(initial);
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name?.trim()) return;
    saveMaster(
      kind,
      { ...formData, name: formData.name.trim() } as Omit<MasterEntry, "id">,
      editing?.id
    );
    setShowForm(false);
    setEditing(null);
  };

  const inputCls =
    "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#195c72] focus:outline-none focus:ring-2 focus:ring-cyan-500/20";

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{catalog.title}</h1>
          <p className="text-sm text-slate-500 mt-0.5">{catalog.subtitle}</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <MasterCsvImportButton kind={kind} />
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#195c72] hover:bg-[#134758] text-white text-sm font-semibold shadow-sm"
          >
            <Plus className="h-4 w-4" />
            เพิ่ม{catalog.title}
          </button>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border border-cyan-200 p-5 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900">
              {editing ? `แก้ไข${catalog.title}` : `เพิ่ม${catalog.title}ใหม่`}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="p-1 text-slate-400 hover:text-slate-700"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {catalog.fields.map((f) => (
              <div
                key={f.key}
                className={f.type === "textarea" ? "sm:col-span-2" : ""}
              >
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {f.label} {f.required ? "*" : ""}
                </label>
                {f.type === "textarea" ? (
                  <textarea
                    rows={2}
                    required={f.required}
                    className={inputCls}
                    value={formData[f.key] || ""}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, [f.key]: e.target.value }))
                    }
                  />
                ) : f.type === "select" ? (
                  <select
                    className={inputCls}
                    value={formData[f.key] || f.options?.[0] || ""}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, [f.key]: e.target.value }))
                    }
                  >
                    {(f.options || []).map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type={f.type || "text"}
                    required={f.required}
                    className={inputCls}
                    value={formData[f.key] || ""}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, [f.key]: e.target.value }))
                    }
                  />
                )}
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#195c72] hover:bg-[#134758] text-white text-sm font-semibold"
            >
              <Save className="h-4 w-4" />
              บันทึก
            </button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm divide-y divide-slate-100">
        {entries.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            ยังไม่มีข้อมูลในหมวดนี้
          </div>
        ) : (
          entries.map((m) => (
            <div
              key={m.id}
              className="p-4 flex items-center justify-between gap-3 flex-wrap hover:bg-slate-50/70"
            >
              <div>
                <div className="font-bold text-slate-900">{m.name}</div>
                <div className="text-xs text-slate-500 mt-0.5">
                  {catalog.fields
                    .slice(1)
                    .map((f) => m[f.key])
                    .filter(Boolean)
                    .join(" · ") || "—"}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openEdit(m)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-white"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  แก้ไข
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (confirm(`ต้องการลบ "${m.name}" ใช่ไหม?`)) {
                      deleteMaster(kind, m.id);
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  ลบ
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
