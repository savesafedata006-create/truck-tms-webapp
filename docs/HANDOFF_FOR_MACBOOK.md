# Truck TMS Pro — Cross-Machine Handoff (Windows PC → MacBook Pro)

> **Synced At:** 2026-12-02 15:52 (+07:00)  
> **Source Chat (Windows PC):** `3c824208-4f3b-4a47-ad70-6850b5e4cd53`  
> **Target Chat (MacBook Pro):** `eaf0dbc9-8804-483f-9558-1f58fbf5acc3`  
> **GitHub Repo & Branch:** `https://github.com/savesafedata006-create/truck-tms-webapp` (Branch: **`home-v2`**)  
> **Live Vercel Production URL (24/7):** `https://truck-tms-webapp.vercel.app` (Auto-deploys on every `git push origin home-v2`)

---

## 1. Tailscale Network (Direct Connection Verified — 2ms)
- **Home Windows PC (`desktop-pb8o9kd`):** `100.115.145.96` (Local dev/prod server: `http://100.115.145.96:3000`)
- **MacBook Pro (`macbook-pro`):** `100.106.252.104`

---

## 2. Standing User Mandates (MUST FOLLOW ON MACBOOK TOO)
1. **Always `git commit` AND `git push origin home-v2`** after every verified `npm run build` so Home Windows PC, MacBook Pro, and Vercel (`https://truck-tms-webapp.vercel.app`) stay 100% in sync.
2. **Never expose internal driver costs, profit margins, or `internalNote`** on Sales/Customer-facing Quotations (`QT`), Invoices (`IV`), LINE copies, or Sales Dashboard.
3. **Keep Driver PWA (`/driver`) hidden** from office Sidebar menus until the user is ready for Phase 2 (drivers use LINE for now).
4. **Always run `npm run build` (0 TypeScript errors)** before pushing to `home-v2` so Vercel never fails a build.

---

## 3. Completed Features Already Live on `home-v2` & Vercel
- **Sales & CRM (`/sales`) — 4 Clean Isolated Tabs:**
  - `แดชบอร์ดภาพรวม & สถานะงาน` (`?tab=dashboard`): Win Rate %, Sales Funnel, **Visual 5-Step Job Progress Stepper** (`รอบรรจุ → รับตู้ → ถึงหน้างาน → กำลังวิ่ง → คืนตู้` 20–100%), clickable stage filter, customer-facing safe view.
  - `งานขาย & ใบเสนอราคา` (default): Bilingual `QT` (`Rev.1/Rev.2`) & `Proforma IV` A4 with 5-point legal signatures + `CANCELLED` watermark, Rate Card presets, Multi-line items, Copy to LINE, Employee ID owner dropdown (`normalizeOwner` deduplicated), Auto-create new customer into `masters.customers`, Instant Search + Multi-Filter Bar + Historical Date Range + Company History Modal, Commission Summary, Sales Expenses.
  - `ค้นหาอินวอย & ประวัติเอกสาร` (`?tab=documents`): Unified read-only search across `QT / IV / BN / Booking / POD / EIR / 50 ทวิ`.
  - `หัวหน้าเซลล์ & โอนงานทีม` (`?tab=team`): Per-rep workload cards, dormant >14d alert, Customer Handover Modal (permanent/leave + commission rule + auto Activity Log + popup alert), and **Account Conflict Lock** warning when quoting an existing rep's customer.
- **Live Thai Fuel Board & 3-in-1 Calculator (`/fuel-pricing`, `/api/fuel-prices`):**
  - Live API for 6 Thai brands (`ปตท. / บางจาก / PT / เชลล์ / คาลเท็กซ์ / ซัสโก้`) with **all fuel grades** labeled clearly.
  - **77 Thai Provinces** selector (`src/lib/thaiProvincesFuel.ts`) + **Fleet Card Discount (บาท/ลิตร)**.
  - **Pin (`📌`) + Show Only Pinned** toggle (persisted in `localStorage`).
  - Synced to all 7 standard `JOB_TYPES`.
- **Employee Self-Service (`/my-portal`) — 6 Tabs:**
  - `ปฏิทินงาน / วันหยุด / OT` (Thai holidays, daily work plan, OT evidence with x1.5/x2 multiplier + HR/Admin approval)
  - `ออกพบลูกค้า & ค่าใช้จ่าย` (Location + Google Maps + parking/gate note + mileage + expense breakdown + **Next-Visit Auto Estimator** + auto-send to Accounting)
  - `แจ้งลางาน & วันลาคงเหลือ`, `คาดการณ์รายได้ & E-Payslip`, `ยื่นขอเอกสาร & ขอแก้ไขข้อมูลลูกค้า`, `โปรไฟล์ส่วนตัว (PDPA)`.
- **Accounting Pro (FlowAccount Style) & Module Visibility Toggle (`/accounting`, `/accounting/ocr`, `/payroll`, `/reports`):**
  - **Module Visibility Toggle** (`TMSProvider.tsx` + `AccountingModuleSettingsModal` in `src/components/AccountingProModules.tsx`): 3 Presets (`SME เริ่มต้น` / `ขนส่งมาตรฐาน` / `บัญชีครบวงจร`) + 6 ON/OFF switches hiding/showing tabs & Sidebar items live.
  - **Consolidated Billing Note (`BL / INV / CN / DN`)** with **Line-Item VAT/WHT** (Transport VAT 0% / WHT 1% + Service VAT 7% / WHT 3% + Port Advance 0%) + A4 Print.
  - **Thai Tax Center** (`ภ.พ.30` summary + **Export `.txt` for RD Prep `ภ.ง.ด.53`**).
  - **Fixed Assets & Depreciation (20%/yr) + Bank Reconciliation** (toggled OFF by default).
  - **AR Aging (0–30 / 31–60 / 61–90 / >90 days) + Per-Truck P&L** in `/reports`.
- **Security, Sharing & UAT Tools (`AppShell.tsx`):**
  - Collapsible Sidebar menus (`Master Data` collapsed by default).
  - **Strict Role-Locked Expiring Share Links (`?role=sales&lock=1&exp=<unix_ms>`)** + 1-click **1–7 Day Link Generator** for Admin.
  - **Floating Tester Feedback Widget (`จดฟีดแบ็ก / สิ่งที่ขาด`)** on every page with auto page/role capture + 1-click Copy to LINE.

---

## 4. Ready-to-Share Sales Proposal & Audit PDFs (Live on Vercel)
1. **12-Slide Executive Proposal Deck:** `https://truck-tms-webapp.vercel.app/Truck_TMS_Pro_Proposal_Deck.pdf`
2. **A4 Detailed Document & Data Fields Spec:** `https://truck-tms-webapp.vercel.app/Truck_TMS_Pro_Document_Spec.pdf`
3. **19-Page Real-Screens Visual Catalog (All 17 Live Menus):** `https://truck-tms-webapp.vercel.app/Truck_TMS_Pro_Real_Screens.pdf`

---

## 5. Next Suggested Work (When Continuing on MacBook)
- Wait for Sales team feedback (via the locked 2-day Vercel link & Floating Feedback button) and refine any requested fields.
- Optional Accounting Phase 2: Save Consolidated `BL` records + Batch/Partial Payment clearing, General AP Bills (repair/tires/fuel card), and Petty Cash Clearing Ledger.
- Optional Dispatch Polish: Daily Dispatch Board refinements or LINE Driver Dispatch template.
- Production Go-Live: Connect real **Supabase** env vars (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`) in Vercel Project Settings for multi-device real-time sync.
