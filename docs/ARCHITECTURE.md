# Truck TMS Pro — System Architecture & Developer Handoff Guide

## 1. Overview
**Truck TMS Pro** is a container & tractor-trailer (รถหัวลาก) Transport Management System built with standard, widely adopted web technologies so any developer or AI coding agent can maintain and extend it without vendor lock-in.

- **Frontend:** Next.js (App Router) + React + TypeScript + Tailwind CSS
- **Database (Cloud):** PostgreSQL via Supabase (`docs/DATABASE_SCHEMA.sql`)
- **Local Fallback:** Browser `localStorage` via Repository Pattern (`src/lib/repository.ts`) so the app works immediately without credentials during evaluation/testing.
- **Deployment:** Vercel or Cloudflare Pages (connect GitHub repo -> auto-deploy).

---

## 2. Folder Structure
```text
truck-tms-pro/
├── docs/
│   ├── ARCHITECTURE.md       # System design & handoff guide (this file)
│   ├── DATABASE_SCHEMA.sql   # Production PostgreSQL / Supabase schema
│   └── ROADMAP.md            # Phased delivery plan (Phase 1 -> Phase 3)
├── src/
│   ├── app/                  # Next.js App Router pages
│   │   ├── layout.tsx        # Root layout + TMSProvider + AppShell
│   │   ├── page.tsx          # Job tracking board & KPI dashboard
│   │   ├── bookings/
│   │   │   ├── new/page.tsx              # Create new booking
│   │   │   └── [id]/
│   │   │       ├── page.tsx              # Booking details & container list
│   │   │       ├── edit/page.tsx         # Edit booking
│   │   │       └── trips/[tripId]/page.tsx  # Container dispatch, cost & expenses
│   │   ├── masters/[kind]/page.tsx       # Master data CRUD (6 catalogs)
│   │   ├── reports/page.tsx              # Summary reports & UTF-8 BOM CSV export
│   │   └── print/page.tsx                # Printable blank or pre-filled job sheet
│   ├── components/           # Reusable UI components
│   │   ├── AppShell.tsx      # Responsive sidebar, topbar, theme toggle, sync badge
│   │   ├── TMSProvider.tsx   # Client state + persistence orchestration
│   │   └── BookingForm.tsx   # Shared create/edit booking form with master auto-fill
│   ├── lib/
│   │   ├── calculations.ts   # Pure business logic (fuel, depreciation, profit, sorting, CSV)
│   │   ├── seed.ts           # Realistic Thai container transport sample data
│   │   └── repository.ts     # Data access abstraction (LocalStorage + Supabase sync)
│   └── types/
│       └── tms.ts            # Strict TypeScript domain models
├── .env.example              # Environment variable template
└── README.md                 # Quickstart & deployment guide
```

---

## 3. Core Domain Hierarchy
```text
Master Data (Customers, Drivers, Vehicles, Yards, Loading Places)
       │
       ▼
  Booking (BK-0147)  ─── 1 booking has N containers/trips
       │
       ├── Trip / Container (1..N)
       │     ├── Dispatch Info (container no., size, tractor/trailer, driver, seal, timestamps)
       │     ├── Trip Cost & Margin (heavy/light km, diesel price, driver fee, freight revenue)
       │     └── Customer Expenses (pickup/return/port fees, paid vs billed, receipt image)
```

## 4. Business Formulas (`src/lib/calculations.ts`)
- **Heavy container fuel rate:** `2.6 km/L` (configurable per trip or system default)
- **Light/empty container fuel rate:** `3.4 km/L`
- **Vehicle depreciation:** `5 THB/km` × `(heavyKm + lightKm)`
- **Total trip cost:** `fuelCost + depreciation + driverFee`
- **Estimated net profit:** `freightRevenue - totalTripCost`

## 5. Switching from Local Mode to Production Cloud (Supabase)
1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run `docs/DATABASE_SCHEMA.sql`.
3. Copy `Project URL` and `anon public key` into `.env.local` (or Vercel Environment Variables):
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
   ```
4. The repository layer automatically detects the credentials and syncs state to Supabase PostgreSQL.
