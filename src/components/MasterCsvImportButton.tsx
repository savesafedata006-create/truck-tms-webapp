"use client";

import React, { useRef } from "react";
import { Upload, Download } from "lucide-react";
import { useTMS } from "./TMSProvider";
import { MASTER_CATALOG, type MasterEntry, type MasterKind } from "@/types/tms";

interface MasterCsvImportButtonProps {
  kind: MasterKind;
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export function MasterCsvImportButton({ kind }: MasterCsvImportButtonProps) {
  const { saveMaster, showToast } = useTMS();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const catalog = MASTER_CATALOG[kind];

  const handleDownloadTemplate = () => {
    const headers = catalog.fields.map((f) => String(f.key));
    const labels = catalog.fields.map((f) => `"${f.label}"`);
    const csv = "\uFEFF" + headers.join(",") + "\n" + labels.join(",") + "\n";
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `template-${kind}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const rawLines = text
        .replace(/^\uFEFF/, "")
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (rawLines.length < 2) {
        showToast("ไฟล์ CSV ต้องมีอย่างน้อย 1 แถวหัวตารางและ 1 แถวข้อมูล");
        return;
      }
      const headerCols = parseCsvLine(rawLines[0]);
      const validKeys = new Set(catalog.fields.map((f) => String(f.key)));
      let imported = 0;

      for (let r = 1; r < rawLines.length; r++) {
        const cols = parseCsvLine(rawLines[r]);
        const entry: Record<string, string> = {};
        headerCols.forEach((h, idx) => {
          if (validKeys.has(h) && cols[idx]) {
            entry[h] = cols[idx];
          }
        });
        // Skip Thai label helper row if user kept row 2 from template
        if (
          !entry.name ||
          entry.name === catalog.fields[0]?.label ||
          entry.name.startsWith("ชื่อ")
        ) {
          continue;
        }
        saveMaster(kind, { ...entry, name: entry.name } as unknown as Omit<MasterEntry, "id">);
        imported++;
      }
      showToast(`นำเข้าข้อมูลจาก CSV สำเร็จ ${imported} รายการ ✓`);
    } catch {
      showToast("อ่านไฟล์ CSV ไม่สำเร็จ กรุณาบันทึกเป็น CSV UTF-8");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div className="inline-flex items-center gap-1.5">
      <button
        type="button"
        onClick={handleDownloadTemplate}
        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
        title="ดาวน์โหลดไฟล์ต้นแบบ CSV สำหรับกรอกใน Excel/Google Sheets"
      >
        <Download className="h-3.5 w-3.5" />
        ต้นแบบ CSV
      </button>
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-xs font-bold text-emerald-800"
        title="อัปโหลดไฟล์ CSV จาก Excel / Google Sheets เข้าระบบทีเดียว"
      >
        <Upload className="h-3.5 w-3.5" />
        นำเข้า Excel/CSV
      </button>
      <input
        ref={fileRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={handleFile}
      />
    </div>
  );
}
