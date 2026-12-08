"use client";

import React from "react";
import type { CompanyProfile } from "@/types/tms";

export interface CorporateMetaRow {
  label: string;
  value: string;
  mono?: boolean;
  highlight?: boolean;
}

export interface CorporateSignatureSlot {
  titleEn: string;
  titleTh: string;
  signerName?: string;
  position?: string;
  dateText?: string;
  companyStampLabel?: string;
}

interface CorporateDocHeaderProps {
  companyProfile?: CompanyProfile;
  docTitleEn: string;
  docTitleTh: string;
  badgeText?: string;
  accentColor?: "teal" | "slate" | "emerald";
  metaRows: CorporateMetaRow[];
}

export function CorporateDocHeader({
  companyProfile,
  docTitleEn,
  docTitleTh,
  badgeText,
  accentColor = "teal",
  metaRows,
}: CorporateDocHeaderProps) {
  const companyName =
    companyProfile?.name || "บริษัท ทรัค ทีเอ็มเอส ทรานสปอร์ต จำกัด";
  const initials = companyName
    .replace(/^(บริษัท|หจก\.|ห้างหุ้นส่วนจำกัด)\s*/g, "")
    .trim()
    .slice(0, 2)
    .toUpperCase();

  const accentBarClass =
    accentColor === "emerald"
      ? "bg-emerald-800"
      : accentColor === "slate"
      ? "bg-slate-900"
      : "bg-[#0f3d4c]";

  const titleColorClass =
    accentColor === "emerald"
      ? "text-emerald-900"
      : accentColor === "slate"
      ? "text-slate-900"
      : "text-[#0f3d4c]";

  return (
    <div className="space-y-4">
      {/* Top Corporate Accent Rule */}
      <div className={`h-1.5 w-full rounded-full ${accentBarClass}`} />

      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-5 pb-4 border-b border-slate-200">
        {/* Left: Corporate Identity */}
        <div className="flex items-start gap-3.5 max-w-[58%]">
          <div
            className={`w-11 h-11 rounded-lg ${accentBarClass} text-white flex items-center justify-center font-black text-sm tracking-wider shrink-0 mt-0.5`}
          >
            {initials || "TM"}
          </div>
          <div className="space-y-0.5">
            <div className="text-[15px] font-extrabold text-slate-900 leading-snug tracking-tight">
              {companyName}
            </div>
            {companyProfile?.address && (
              <div className="text-[11px] text-slate-600 leading-relaxed">
                {companyProfile.address}
              </div>
            )}
            <div className="text-[11px] text-slate-500 flex flex-wrap gap-x-3 gap-y-0.5 pt-0.5">
              {companyProfile?.taxId && (
                <span>
                  เลขประจำตัวผู้เสียภาษี:{" "}
                  <strong className="font-mono text-slate-700">
                    {companyProfile.taxId}
                  </strong>
                </span>
              )}
              {companyProfile?.phone && (
                <span>
                  โทร:{" "}
                  <strong className="text-slate-700">
                    {companyProfile.phone}
                  </strong>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right: Document Title & Metadata Table */}
        <div className="sm:text-right shrink-0 min-w-[235px]">
          <div className="flex sm:justify-end items-center gap-2">
            {badgeText && (
              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold uppercase tracking-wider border border-slate-200">
                {badgeText}
              </span>
            )}
            <h2
              className={`text-[19px] font-black tracking-tight leading-none ${titleColorClass}`}
            >
              {docTitleEn}
            </h2>
          </div>
          <div className="text-xs font-bold text-slate-600 mt-1">
            {docTitleTh}
          </div>

          <div className="mt-2.5 border-t border-slate-200 pt-2 space-y-1 text-[11px]">
            {metaRows.map((row, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-4"
              >
                <span className="text-slate-500 font-medium">{row.label}</span>
                <span
                  className={`${row.mono ? "font-mono" : ""} ${
                    row.highlight
                      ? "font-extrabold text-slate-900"
                      : "font-semibold text-slate-800"
                  } tabular-nums`}
                >
                  {row.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function CorporateSignatureBlock({
  slots,
}: {
  slots: CorporateSignatureSlot[];
}) {
  return (
    <div
      className={`grid gap-4 pt-3 break-inside-avoid ${
        slots.length === 4
          ? "grid-cols-2 sm:grid-cols-4"
          : slots.length === 2
          ? "grid-cols-2"
          : "grid-cols-3"
      }`}
    >
      {slots.map((slot, idx) => (
        <div
          key={idx}
          className="border border-slate-200 rounded-lg px-3.5 py-3 flex flex-col justify-between min-h-[126px] bg-white"
        >
          <div className="text-center border-b border-slate-100 pb-1.5">
            <div className="text-[11px] font-bold text-slate-900">
              {slot.titleTh}
            </div>
            <div className="text-[9.5px] font-medium text-slate-400 uppercase tracking-wider">
              {slot.titleEn}
            </div>
          </div>

          <div className="pt-7 pb-1 text-center space-y-1">
            <div className="border-b border-dotted border-slate-400 mx-2" />
            <div className="text-[10.5px] font-semibold text-slate-800 pt-0.5">
              {slot.signerName ? `( ${slot.signerName} )` : "( ................................... )"}
            </div>
            {slot.position && (
              <div className="text-[10px] text-slate-500">{slot.position}</div>
            )}
            <div className="text-[10px] text-slate-500 tabular-nums whitespace-nowrap">
              วันที่: {slot.dateText || "____ / ____ / ______"}
            </div>
            {slot.companyStampLabel && (
              <div className="text-[9px] text-slate-400 pt-0.5 leading-tight">
                {slot.companyStampLabel}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
