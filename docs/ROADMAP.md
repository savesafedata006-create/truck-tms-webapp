# Truck TMS Pro — Product Roadmap

## Phase 1: Core Operations MVP (Completed)
- Booking management (`BK-XXXX`) with Reefer temperature, vessel/voyage, and freight rate
- Multi-container dispatch per booking with duplicate container check & status progression (`รอบรรจุ` -> `กำลังวิ่ง` -> `คืนตู้`)
- Real-time trip cost & net profit calculator (heavy/light fuel rates, depreciation, driver fee, freight revenue)
- Customer reimbursable expenses (advance payments) with receipt image attachment & billing status tracking
- 6 Master Data catalogs (Drivers, Vehicles, Customers, Loading Places, Pickup Yards, Return Yards) with auto-fill
- Operations summary report & Thai-safe Excel CSV export (UTF-8 BOM)
- Printable Job Sheet (blank & pre-filled per container)
- Cloud-ready PostgreSQL schema (`docs/DATABASE_SCHEMA.sql`) + automatic Local/Supabase Repository layer

## Phase 2: Multi-User Auth, Driver Mobile & Billing
- Supabase Auth + Role-Based Access Control (Admin, Dispatcher, Fuel Control, Accounting, Driver)
- Audit Trail logging (who edited/deleted what & when)
- Dedicated Driver Mobile Portal (check-in timestamps, POD & fuel receipt photo upload to Supabase Storage)
- Billing note / Invoice / 50 ทวิ PDF generation & accounting period lock

## Phase 3: Executive BI & Fleet Optimization
- 10 Tractors : 30 Trailers visual queue board & emergency tractor swap
- Per-trailer fuel anomaly alerts & Bangkok city-entry time-window warnings
- B2B Sales CRM (Customer A/B/C grading & backhaul empty-trip matching)
- GPS & Dashcam integration
