-- ============================================================================
-- Truck TMS Pro — Production PostgreSQL / Supabase Schema
-- Run this script in Supabase SQL Editor to provision all tables & indexes.
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Snapshot sync table (enables instant cloud sync with the Phase 1 Repository)
create table if not exists tms_workspace_state (
  workspace_id text primary key default 'default',
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

-- 2. Normalized Relational Tables (for Phase 2+ multi-user RBAC & SQL reporting)
create table if not exists customers (
  id uuid primary key default gen_random_uuid(),
  customer_code text unique,
  name text not null,
  contact_person text,
  phone text,
  email text,
  line_id text,
  branch text default 'สำนักงานใหญ่',
  credit_term_days integer default 30,
  grade text check (grade in ('A', 'B', 'C')) default 'B',
  address text,
  district text,
  province text,
  latitude numeric(10,7),
  longitude numeric(10,7),
  google_maps_url text,
  tax_id text,
  receipt_name text,
  receipt_address text,
  receipt_phone text,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists audit_logs (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null,
  entity_id text not null,
  entity_name text not null,
  action text not null check (action in ('CREATE', 'UPDATE', 'DELETE')),
  summary text,
  changes jsonb,
  created_by text,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_entity on audit_logs(entity_type, created_at desc);

create table if not exists drivers (
  id uuid primary key default gen_random_uuid(),
  employee_code text unique,
  name text not null,
  nickname text,
  id_card_no text,
  phone text,
  line_id text,
  status text check (status in ('พร้อมวิ่งงาน', 'ลาหยุด', 'พักงาน', 'ลาออก')) default 'พร้อมวิ่งงาน',
  hire_date date,
  assigned_tractor text,
  license_type text,
  license_no text,
  license_expiry date,
  port_pass_no text,
  port_pass_expiry date,
  base_salary numeric(12,2) default 0,
  bank_name text,
  bank_account_no text,
  emergency_contact text,
  emergency_phone text,
  guarantor_name text,
  guarantor_phone text,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists vehicles (
  id uuid primary key default gen_random_uuid(),
  fleet_code text unique,
  plate_no text not null unique,
  vehicle_type text not null check (vehicle_type in ('tractor', 'trailer')),
  brand_model text,
  chassis_no text,
  engine_no text,
  status text default 'พร้อมใช้งาน',
  tax_expiry date,
  insurance_expiry date,
  insurance_info text,
  tire_spec text,
  wheel_count integer default 10,
  tire_size text default '11R22.5',
  tires jsonb default '[]'::jsonb,
  odometer_km integer default 0,
  next_service_km integer default 0,
  gps_id text,
  fuel_rate_heavy numeric(6,2) default 2.6,
  fuel_rate_light numeric(6,2) default 3.4,
  has_genset boolean default false,
  trailer_type text,
  supported_container_sizes text,
  twist_lock_count integer default 8,
  tare_weight_kg integer default 0,
  current_location text,
  equipment_list text,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists yards (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  yard_type text not null check (yard_type in ('pickup', 'return', 'both')) default 'both',
  address text,
  created_at timestamptz not null default now()
);

create table if not exists loading_places (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  province text,
  district text,
  address text,
  created_at timestamptz not null default now()
);

create table if not exists bookings (
  id text primary key, -- e.g. BK-0147
  job_type text check (job_type in ('Export', 'Import', 'ย้ายตู้เปล่า')) default 'Export',
  ref_doc_no text, -- เลข Booking สายเรือ หรือเลข D/O
  customer_id uuid references customers(id) on delete set null,
  customer_name text not null,
  quantity integer not null default 1 check (quantity > 0),
  planned_pickup date,
  cutoff_date date, -- วันครบกำหนด Cut-off (Export) หรือ Free Time (Import)
  pickup_yard text,
  return_yard text,
  temperature numeric(5,1),
  cargo text,
  shipper text,
  receipt_name text,
  receipt_address text,
  ship_name text,
  voyage text,
  freight_rate numeric(12,2) default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists trips (
  id uuid primary key default gen_random_uuid(),
  booking_id text not null references bookings(id) on delete cascade,
  container_no text,
  container_size text default '40 ฟุต',
  stage text not null check (stage in ('รอบรรจุ', 'รับตู้แล้ว', 'ถึงหน้างาน', 'กำลังวิ่ง', 'คืนตู้')) default 'รอบรรจุ',
  status_history jsonb default '[]'::jsonb,
  pod_image_url text,
  tractor_plate text,
  trailer_plate text,
  driver_id uuid references drivers(id) on delete set null,
  driver_name text,
  driver_phone text,
  dispatch_customer text,
  loading_place text,
  province text,
  district text,
  address text,
  pickup_at timestamptz,
  delivery_at timestamptz,
  return_date date,
  seal_no text,
  extra_notes text,
  -- Cost & Margin
  heavy_km numeric(10,2) default 0,
  light_km numeric(10,2) default 0,
  diesel_price numeric(8,2) default 0,
  driver_fee numeric(12,2) default 0,
  freight_revenue numeric(12,2) default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists trip_expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips(id) on delete cascade,
  expense_type text not null,
  expense_date date,
  paid_amount numeric(12,2) not null default 0,
  billed_amount numeric(12,2) not null default 0,
  status text not null check (status in ('รอวางบิล', 'วางบิลแล้ว', 'รับเงินแล้ว')) default 'รอวางบิล',
  receipt_url text,
  created_at timestamptz not null default now()
);

create table if not exists job_documents (
  id uuid primary key default gen_random_uuid(),
  booking_id text not null references bookings(id) on delete cascade,
  trip_id uuid references trips(id) on delete set null,
  category text not null,
  title text not null,
  doc_no text,
  doc_date date,
  amount numeric(12,2) default 0,
  expense_scope text check (expense_scope in ('ต้นทุนบริษัท', 'เบิกคืนลูกค้า', 'เอกสารทั่วไป')) default 'เอกสารทั่วไป',
  file_name text,
  file_url text,
  note text,
  uploaded_at timestamptz not null default now()
);

create table if not exists job_accounting_notes (
  id uuid primary key default gen_random_uuid(),
  booking_id text not null references bookings(id) on delete cascade,
  author text not null,
  tag text not null,
  content text not null,
  created_at timestamptz not null default now()
);

create table if not exists sales_leads (
  id uuid primary key default gen_random_uuid(),
  quote_no text unique not null,
  company_name text not null,
  contact_person text,
  phone text,
  job_type text default 'Export',
  pickup_yard text,
  loading_place text,
  return_yard text,
  container_spec text,
  monthly_volume integer default 1,
  quoted_rate numeric(12,2) default 0,
  estimated_cost numeric(12,2) default 0,
  next_follow_up_date date,
  lost_reason text,
  credit_term_days integer default 30,
  stage text default 'ลูกค้าใหม่',
  owner_name text,
  note text,
  converted_booking_id text references bookings(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists trip_legs (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips(id) on delete cascade,
  role text not null, -- วิ่งเต็มเที่ยว, คนขับรอง (มือ 2), ทอยตู้เปล่า, วิ่งยาว, สลับหัวฉุกเฉิน
  driver_id uuid references drivers(id) on delete set null,
  driver_name text not null,
  driver_phone text,
  tractor_plate text,
  route_segment text,
  start_at timestamptz,
  end_at timestamptz,
  driver_fee numeric(12,2) not null default 0,
  allowance numeric(12,2) not null default 0,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists system_users (
  id uuid primary key default gen_random_uuid(),
  employee_code text unique not null,
  name text not null,
  role text not null check (role in ('admin', 'sales', 'dispatch', 'fleet_fuel', 'accounting', 'hr', 'it', 'driver')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_trip_legs_trip_id on trip_legs(trip_id);
create index if not exists idx_trips_booking_id on trips(booking_id);
create index if not exists idx_trips_stage on trips(stage);
create index if not exists idx_trip_expenses_trip_id on trip_expenses(trip_id);
create index if not exists idx_trip_expenses_status on trip_expenses(status);
