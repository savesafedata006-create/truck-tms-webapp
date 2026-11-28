import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const dataDir = process.env.DATA_DIR || path.join(__dirname, '..', 'data');

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'tms.db');
const db = new DatabaseSync(dbPath);
db.exec('PRAGMA foreign_keys = ON;');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS trucks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      plate_head TEXT NOT NULL,
      plate_tail TEXT DEFAULT '',
      trailer_type TEXT DEFAULT 'หางก้าง 40 ฟุต',
      brand TEXT DEFAULT '',
      empty_km_per_liter REAL DEFAULT 3.5,
      loaded_km_per_liter REAL DEFAULT 2.4,
      tax_expiry TEXT DEFAULT '',
      insurance_expiry TEXT DEFAULT '',
      current_mileage INTEGER DEFAULT 0,
      status TEXT DEFAULT 'พร้อมใช้งาน'
    );

    CREATE TABLE IF NOT EXISTS drivers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT DEFAULT '',
      license_type TEXT DEFAULT 'ท.3',
      license_expiry TEXT DEFAULT '',
      base_salary REAL DEFAULT 12000,
      bank_account TEXT DEFAULT '',
      status TEXT DEFAULT 'พร้อมใช้งาน'
    );

    CREATE TABLE IF NOT EXISTS routes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_name TEXT NOT NULL,
      route_name TEXT NOT NULL,
      origin TEXT NOT NULL,
      destination TEXT NOT NULL,
      empty_km REAL DEFAULT 0,
      loaded_km REAL DEFAULT 0,
      base_freight_price REAL DEFAULT 0,
      standard_trip_fee REAL DEFAULT 0,
      credit_days INTEGER DEFAULT 30
    );

    CREATE TABLE IF NOT EXISTS fuel_rates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      min_price REAL NOT NULL,
      max_price REAL NOT NULL,
      surcharge_percent REAL DEFAULT 0,
      surcharge_flat REAL DEFAULT 0,
      note TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job_no TEXT UNIQUE NOT NULL,
      job_date TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      route_id INTEGER,
      route_name TEXT DEFAULT '',
      container_no TEXT DEFAULT '',
      container_size TEXT DEFAULT '40'' HQ',
      truck_id INTEGER,
      driver_id INTEGER,
      empty_km REAL DEFAULT 0,
      loaded_km REAL DEFAULT 0,
      idle_fuel_allowance REAL DEFAULT 5,
      diesel_price REAL DEFAULT 32.94,
      base_freight REAL DEFAULT 0,
      fuel_surcharge REAL DEFAULT 0,
      extra_charge REAL DEFAULT 0,
      total_revenue REAL DEFAULT 0,
      std_fuel_liters REAL DEFAULT 0,
      actual_fuel_liters REAL DEFAULT 0,
      actual_fuel_cost REAL DEFAULT 0,
      fuel_diff_liters REAL DEFAULT 0,
      fuel_bonus_rate REAL DEFAULT 5,
      fuel_bonus_amount REAL DEFAULT 0,
      driver_trip_fee REAL DEFAULT 0,
      driver_allowance REAL DEFAULT 0,
      toll_and_port_fee REAL DEFAULT 0,
      net_profit REAL DEFAULT 0,
      status TEXT DEFAULT 'กำลังวิ่ง',
      pod_received INTEGER DEFAULT 0,
      notes TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS payroll_adjustments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      month TEXT NOT NULL,
      driver_id INTEGER NOT NULL,
      diligence_bonus REAL DEFAULT 0,
      advance_deduction REAL DEFAULT 0,
      social_security REAL DEFAULT 750,
      other_deduction REAL DEFAULT 0,
      note TEXT DEFAULT '',
      UNIQUE(month, driver_id)
    );

    CREATE TABLE IF NOT EXISTS maintenance_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      truck_id INTEGER NOT NULL,
      service_date TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT DEFAULT '',
      cost REAL DEFAULT 0,
      mileage INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS company_profile (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      company_name TEXT DEFAULT 'บริษัท ไทยทรานสปอร์ต หัวลาก จำกัด',
      branch TEXT DEFAULT 'สำนักงานใหญ่',
      tax_id TEXT DEFAULT '0105565000001',
      address TEXT DEFAULT '99/9 หมู่ 5 ต.ทุ่งสุขลา อ.ศรีราชา จ.ชลบุรี 20230',
      phone TEXT DEFAULT '038-123-456',
      email TEXT DEFAULT 'accounting@thaitransport.co.th',
      bank_info TEXT DEFAULT 'ธ.กสิกรไทย สาขาแหลมฉบัง เลขที่บัญชี 012-3-45678-9 (บจก. ไทยทรานสปอร์ต หัวลาก)'
    );

    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      tax_id TEXT DEFAULT '',
      branch TEXT DEFAULT 'สำนักงานใหญ่',
      address TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      credit_days INTEGER DEFAULT 30
    );

    CREATE TABLE IF NOT EXISTS documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      doc_type TEXT NOT NULL,
      doc_no TEXT UNIQUE NOT NULL,
      issue_date TEXT NOT NULL,
      due_date TEXT DEFAULT '',
      customer_name TEXT NOT NULL,
      customer_tax_id TEXT DEFAULT '',
      customer_branch TEXT DEFAULT 'สำนักงานใหญ่',
      customer_address TEXT DEFAULT '',
      company_snapshot TEXT DEFAULT '{}',
      items_json TEXT DEFAULT '[]',
      subtotal REAL DEFAULT 0,
      vat_rate REAL DEFAULT 0,
      vat_amount REAL DEFAULT 0,
      grand_total REAL DEFAULT 0,
      wht_rate REAL DEFAULT 1,
      wht_amount REAL DEFAULT 0,
      net_receivable REAL DEFAULT 0,
      status TEXT DEFAULT 'รอชำระ',
      paid_date TEXT DEFAULT '',
      payment_method TEXT DEFAULT 'โอนเข้าบัญชีธนาคาร',
      wht_cert_received INTEGER DEFAULT 0,
      wht_cert_no TEXT DEFAULT '',
      ref_doc_no TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS truck_handovers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      truck_id INTEGER NOT NULL,
      driver_id INTEGER,
      driver_name TEXT DEFAULT '',
      action_type TEXT NOT NULL,
      handover_date TEXT NOT NULL,
      mileage INTEGER DEFAULT 0,
      fuel_level TEXT DEFAULT '1/2 ถัง',
      equipment_check_json TEXT DEFAULT '[]',
      damage_notes TEXT DEFAULT '',
      deduct_amount REAL DEFAULT 0,
      recorded_by TEXT DEFAULT 'เจ้าหน้าที่จัดรถ',
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS driver_incidents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      driver_id INTEGER NOT NULL,
      incident_date TEXT NOT NULL,
      category TEXT NOT NULL,
      score_delta INTEGER DEFAULT -5,
      description TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS sales_leads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_name TEXT NOT NULL,
      customer_type TEXT DEFAULT 'โรงงานในนิคมฯ',
      contact_name TEXT DEFAULT '',
      contact_phone TEXT DEFAULT '',
      contact_line TEXT DEFAULT '',
      sales_owner TEXT DEFAULT 'เซลล์หลัก',
      route_interest TEXT DEFAULT '',
      container_type TEXT DEFAULT '40'' HQ',
      est_trips_per_month INTEGER DEFAULT 10,
      quoted_price REAL DEFAULT 0,
      commission_pct REAL DEFAULT 2,
      stage TEXT DEFAULT 'ลูกค้าใหม่ (Lead)',
      next_followup_date TEXT DEFAULT '',
      special_requirements TEXT DEFAULT '',
      last_note TEXT DEFAULT '',
      converted_route_id INTEGER DEFAULT NULL,
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS doc_checklists (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ref_no TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      freight_mode TEXT NOT NULL,
      shipping_line TEXT DEFAULT '',
      booking_or_bl TEXT DEFAULT '',
      vessel_or_flight TEXT DEFAULT '',
      etd_eta TEXT DEFAULT '',
      cutoff_or_freetime TEXT DEFAULT '',
      docs_json TEXT DEFAULT '[]',
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      expense_date TEXT NOT NULL,
      category TEXT NOT NULL,
      vendor_name TEXT DEFAULT '',
      vendor_tax_id TEXT DEFAULT '',
      amount REAL DEFAULT 0,
      liters REAL DEFAULT 0,
      truck_id INTEGER DEFAULT NULL,
      driver_id INTEGER DEFAULT NULL,
      is_tax_invoice INTEGER DEFAULT 1,
      receipt_image TEXT DEFAULT '',
      ocr_raw_text TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS driver_agreements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      doc_no TEXT UNIQUE NOT NULL,
      agreement_type TEXT NOT NULL,
      agreement_date TEXT NOT NULL,
      driver_id INTEGER NOT NULL,
      driver_name TEXT NOT NULL,
      driver_id_card TEXT DEFAULT '',
      total_amount REAL DEFAULT 0,
      installment_amount REAL DEFAULT 0,
      installment_count INTEGER DEFAULT 1,
      incident_detail TEXT DEFAULT '',
      ref_job_no TEXT DEFAULT '',
      signed_status TEXT DEFAULT 'รอลงนาม',
      signed_date TEXT DEFAULT '',
      witness_1 TEXT DEFAULT '',
      witness_2 TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS trailers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      plate_tail TEXT UNIQUE NOT NULL,
      trailer_type TEXT DEFAULT 'หางก้าง 40 ฟุต',
      status TEXT DEFAULT 'ว่างที่ลาน',
      current_location TEXT DEFAULT 'ลานจอดบริษัท',
      current_truck_id INTEGER DEFAULT NULL,
      tax_expiry TEXT DEFAULT '',
      notes TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS subcontractors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_name TEXT NOT NULL,
      tax_id TEXT DEFAULT '',
      contact_phone TEXT DEFAULT '',
      truck_plate TEXT DEFAULT '',
      bank_account TEXT DEFAULT '',
      wht_rate REAL DEFAULT 1,
      notes TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS tires (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      truck_id INTEGER NOT NULL,
      position TEXT NOT NULL,
      serial_no TEXT NOT NULL,
      brand TEXT DEFAULT '',
      install_date TEXT DEFAULT '',
      install_mileage INTEGER DEFAULT 0,
      status TEXT DEFAULT 'ใช้งานปกติ'
    );
  `);

  // Safe migration: add driver assignment & equipment list to trucks
  const truckCols = db.prepare('PRAGMA table_info(trucks)').all().map((c) => c.name);
  const extraTruckCols = [
    ['assigned_driver_id', 'INTEGER DEFAULT NULL'],
    ['assignment_type', "TEXT DEFAULT 'ว่าง / ไม่มีคนขับ'"],
    ['base_equipment_json', "TEXT DEFAULT ''"],
    ['next_pm_mileage', 'INTEGER DEFAULT 260000']
  ];
  for (const [col, def] of extraTruckCols) {
    if (!truckCols.includes(col)) {
      db.exec(`ALTER TABLE trucks ADD COLUMN ${col} ${def}`);
    }
  }

  // Safe migration: add billing_doc_id, container/port, Drop&Hook trailer, Subcontract & e-POD fields to jobs
  const jobCols = db.prepare('PRAGMA table_info(jobs)').all().map((c) => c.name);
  const extraJobCols = [
    ['billing_doc_id', 'INTEGER DEFAULT NULL'],
    ['job_type', "TEXT DEFAULT 'ขาออก (Export)'"],
    ['booking_no', "TEXT DEFAULT ''"],
    ['shipping_line', "TEXT DEFAULT ''"],
    ['seal_no', "TEXT DEFAULT ''"],
    ['pickup_depot', "TEXT DEFAULT ''"],
    ['return_depot', "TEXT DEFAULT ''"],
    ['appointment_time', "TEXT DEFAULT ''"],
    ['cutoff_time', "TEXT DEFAULT ''"],
    ['site_contact', "TEXT DEFAULT ''"],
    ['trailer_id', 'INTEGER DEFAULT NULL'],
    ['is_subcontract', 'INTEGER DEFAULT 0'],
    ['subcontractor_id', 'INTEGER DEFAULT NULL'],
    ['subcontract_cost', 'REAL DEFAULT 0'],
    ['pod_image', "TEXT DEFAULT ''"],
    ['gate_in_time', "TEXT DEFAULT ''"],
    ['gate_out_time', "TEXT DEFAULT ''"],
    ['waiting_hours', 'REAL DEFAULT 0']
  ];
  for (const [col, def] of extraJobCols) {
    if (!jobCols.includes(col)) {
      db.exec(`ALTER TABLE jobs ADD COLUMN ${col} ${def}`);
    }
  }

  // Safe migration: add drop_since_date to trailers for Drop Aging alerts
  const trCols = db.prepare('PRAGMA table_info(trailers)').all().map((c) => c.name);
  if (!trCols.includes('drop_since_date')) {
    db.exec("ALTER TABLE trailers ADD COLUMN drop_since_date TEXT DEFAULT ''");
  }

  // Safe migration: add reimbursable advance fields to documents
  const docCols = db.prepare('PRAGMA table_info(documents)').all().map((c) => c.name);
  if (!docCols.includes('reimbursable_amount')) {
    db.exec('ALTER TABLE documents ADD COLUMN reimbursable_amount REAL DEFAULT 0');
  }
  if (!docCols.includes('reimbursable_note')) {
    db.exec("ALTER TABLE documents ADD COLUMN reimbursable_note TEXT DEFAULT ''");
  }

  // Safe migration: add official legal warning letter fields to driver_incidents
  const incCols = db.prepare('PRAGMA table_info(driver_incidents)').all().map((c) => c.name);
  const extraIncCols = [
    ['warning_level', "TEXT DEFAULT 'บันทึกพฤติกรรม / ตักเตือนด้วยวาจา'"],
    ['warning_doc_no', "TEXT DEFAULT ''"],
    ['location', "TEXT DEFAULT ''"],
    ['rule_violated', "TEXT DEFAULT ''"],
    ['signed_status', "TEXT DEFAULT 'รอลงนามรับทราบ'"]
  ];
  for (const [col, def] of extraIncCols) {
    if (!incCols.includes(col)) {
      db.exec(`ALTER TABLE driver_incidents ADD COLUMN ${col} ${def}`);
    }
  }

  // Enterprise Audit Trail & Activity History Table
  db.exec(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      created_at TEXT NOT NULL,
      actor_role TEXT DEFAULT 'admin',
      action TEXT NOT NULL,
      module TEXT NOT NULL,
      ref_no TEXT DEFAULT '',
      summary TEXT NOT NULL,
      before_json TEXT DEFAULT '',
      after_json TEXT DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_audit_module ON audit_logs(module);

    CREATE TABLE IF NOT EXISTS shift_handovers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shift_date TEXT NOT NULL,
      shift_name TEXT NOT NULL,
      from_staff TEXT NOT NULL,
      to_staff TEXT DEFAULT '',
      active_jobs_count INTEGER DEFAULT 0,
      dropped_trailers_count INTEGER DEFAULT 0,
      urgent_notes TEXT DEFAULT '',
      breakdown_notes TEXT DEFAULT '',
      fuel_notes TEXT DEFAULT '',
      acknowledged_by TEXT DEFAULT '',
      acknowledged_at TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS locked_periods (
      month TEXT PRIMARY KEY,
      locked_by TEXT DEFAULT 'เจ้าของ / Admin',
      locked_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS dept_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      req_no TEXT UNIQUE NOT NULL,
      from_role TEXT NOT NULL,
      from_user TEXT NOT NULL,
      to_role TEXT NOT NULL,
      data_type TEXT NOT NULL DEFAULT 'general',
      target_ref TEXT DEFAULT '',
      target_label TEXT DEFAULT '',
      subject TEXT NOT NULL,
      detail TEXT DEFAULT '',
      priority TEXT DEFAULT 'normal',
      status TEXT DEFAULT 'pending',
      allow_live_view INTEGER DEFAULT 1,
      expires_at TEXT DEFAULT '',
      approved_by TEXT DEFAULT '',
      approved_at TEXT DEFAULT '',
      response_note TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now', 'localtime')),
      updated_at TEXT DEFAULT (datetime('now', 'localtime'))
    );
    CREATE INDEX IF NOT EXISTS idx_dept_req_to ON dept_requests(to_role, status);
    CREATE INDEX IF NOT EXISTS idx_dept_req_from ON dept_requests(from_role, status);

    CREATE TABLE IF NOT EXISTS daily_fuel_prices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      price_date TEXT NOT NULL,
      brand TEXT NOT NULL,
      diesel_b7 REAL NOT NULL,
      diesel_premium REAL DEFAULT 0,
      source TEXT DEFAULT 'manual',
      note TEXT DEFAULT '',
      updated_by TEXT DEFAULT '',
      updated_at TEXT DEFAULT (datetime('now', 'localtime')),
      UNIQUE(price_date, brand)
    );
    CREATE INDEX IF NOT EXISTS idx_fuel_prices_date ON daily_fuel_prices(price_date DESC);
    CREATE INDEX IF NOT EXISTS idx_fuel_prices_brand ON daily_fuel_prices(brand);

    CREATE TABLE IF NOT EXISTS driver_blacklist (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      id_card TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      offense_type TEXT NOT NULL DEFAULT 'ทิ้งรถ / ทิ้งงาน',
      source_org TEXT DEFAULT 'ภายในบริษัท',
      incident_date TEXT DEFAULT '',
      detail TEXT DEFAULT '',
      status TEXT DEFAULT 'active',
      recorded_by TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );
    CREATE INDEX IF NOT EXISTS idx_blacklist_status ON driver_blacklist(status);
  `);

  // Safe migration: Soft-Cancel & Dry Run Fee fields on jobs
  const jobCancelCols = db.prepare('PRAGMA table_info(jobs)').all().map((c) => c.name);
  const extraCancelCols = [
    ['cancel_reason', "TEXT DEFAULT ''"],
    ['cancelled_by', "TEXT DEFAULT ''"],
    ['cancelled_at', "TEXT DEFAULT ''"],
    ['dry_run_fee', 'REAL DEFAULT 0']
  ];
  for (const [col, def] of extraCancelCols) {
    if (!jobCancelCols.includes(col)) {
      db.exec(`ALTER TABLE jobs ADD COLUMN ${col} ${def}`);
    }
  }

  db.exec(`

    CREATE TABLE IF NOT EXISTS staff_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      staff_code TEXT UNIQUE NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL,
      password_pin TEXT NOT NULL,
      active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS job_postings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      department TEXT DEFAULT 'ฝ่ายปฏิบัติการขนส่ง',
      vacancies INTEGER DEFAULT 1,
      salary_range TEXT DEFAULT '',
      requirements TEXT DEFAULT '',
      benefits TEXT DEFAULT '',
      status TEXT DEFAULT 'เปิดรับสมัคร',
      is_announcement INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS access_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      visited_at TEXT NOT NULL,
      ip_address TEXT NOT NULL,
      device_type TEXT DEFAULT 'อื่นๆ',
      user_agent TEXT DEFAULT '',
      page_label TEXT NOT NULL,
      actor_name TEXT DEFAULT 'ผู้เยี่ยมชมทั่วไป',
      path TEXT DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS idx_access_visited ON access_logs(visited_at DESC);
    CREATE INDEX IF NOT EXISTS idx_access_ip ON access_logs(ip_address);

    CREATE TABLE IF NOT EXISTS it_assets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      asset_code TEXT NOT NULL,
      category TEXT DEFAULT 'GPS ติดรถ',
      name TEXT NOT NULL,
      serial_or_sim TEXT DEFAULT '',
      assigned_to TEXT DEFAULT '',
      expiry_date TEXT DEFAULT '',
      status TEXT DEFAULT 'ใช้งานปกติ',
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS it_tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_no TEXT NOT NULL,
      report_date TEXT NOT NULL,
      reporter_name TEXT DEFAULT '',
      department TEXT DEFAULT '',
      category TEXT DEFAULT 'ระบบ TMS / วงแลน',
      priority TEXT DEFAULT 'ปกติ',
      detail TEXT DEFAULT '',
      status TEXT DEFAULT 'รอรับเรื่อง',
      resolution_note TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );
  `);

  db.prepare("INSERT OR IGNORE INTO staff_users (staff_code, full_name, role, password_pin) VALUES ('IT01', 'ฝ่ายไอที / ผู้ดูแลระบบ (IT)', 'it', '9999')").run();

  if (db.prepare('SELECT COUNT(*) as c FROM it_assets').get().c === 0) {
    const insIt = db.prepare('INSERT INTO it_assets (asset_code, category, name, serial_or_sim, assigned_to, expiry_date, status, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    insIt.run('GPS-001', 'GPS ติดรถ', 'กล่อง GPS กรมการขนส่ง (เครื่องรูดใบขับขี่)', 'SIM 092-111-2233 / IMEI 864201', 'หัวลาก 70-4821 ชบ', '2027-01-31', 'ใช้งานปกติ', 'ต่อรายปีเรียบร้อย');
    insIt.run('CAM-001', 'กล้องหน้ารถ (Dashcam)', 'กล้องบันทึกหน้า-ในห้องโดยสาร 4G', 'SD 128GB / SN-DC8821', 'หัวลาก 70-4821 ชบ', '2027-06-30', 'ใช้งานปกติ', 'ดูออนไลน์ได้');
    insIt.run('PC-001', 'คอมพิวเตอร์ / โน้ตบุ๊ก', 'เครื่องแม่เซิร์ฟเวอร์ Truck TMS ออฟฟิศ', 'LAN 192.168.10.69:3456', 'โต๊ะแอดมินกลาง', '', 'ใช้งานปกติ', 'รันฐานข้อมูล SQLite หลัก');
  }

  const auditCols = db.prepare('PRAGMA table_info(audit_logs)').all().map((c) => c.name);
  if (!auditCols.includes('ip_address')) {
    db.exec("ALTER TABLE audit_logs ADD COLUMN ip_address TEXT DEFAULT ''");
  }

  db.prepare("INSERT OR IGNORE INTO app_settings (key, value) VALUES ('demo_mode', '1')").run();

  if (db.prepare('SELECT COUNT(*) as c FROM job_postings').get().c === 0) {
    const insPost = db.prepare(`
      INSERT INTO job_postings (title, department, vacancies, salary_range, requirements, benefits, status, is_announcement)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insPost.run(
      'พนักงานขับรถหัวลาก 18 ล้อ (วิ่งตู้คอนเทนเนอร์ แหลมฉบัง–ลาดกระบัง)',
      'ฝ่ายปฏิบัติการขนส่ง',
      3,
      'ฐาน 13,000 บ. + ค่าเที่ยว + โบนัสประหยัดน้ำมัน (รายได้รวม 26,000–38,000 บ./เดือน)',
      'มีใบขับขี่ประเภท ท.3 หรือ ท.4 • มีประสบการณ์ลากตู้คอนเทนเนอร์อย่างน้อย 1 ปี • ไม่ดื่มสุรา/ไม่ยุ่งเกี่ยวสารเสพติด',
      'ประกันสังคม • โบนัสประหยัดน้ำมันลิตรละ 5 บ. • เบี้ยขยันประจำเดือน • ค่าค้างคืน/ค่ารอคิว',
      'เปิดรับสมัคร',
      0
    );
    insPost.run(
      'เจ้าหน้าที่จัดรถ / ประสานงานท่าเรือ (Dispatcher กะเช้า–กะดึก)',
      'ฝ่ายจัดรถ & วางแผนงาน',
      1,
      '16,000–22,000 บาท/เดือน (ตามประสบการณ์)',
      'สื่อสารประสานงานกับ พขร. และลูกค้าได้ดี • ใช้คอมพิวเตอร์พื้นฐานได้ • รู้จักเส้นทางท่าเรือแหลมฉบัง/ลาดกระบังจะพิจารณาเป็นพิเศษ',
      'ประกันสังคม • ค่ากะดึก • โบนัสประจำปี',
      'เปิดรับสมัคร',
      0
    );
    insPost.run(
      'ประกาศบริษัท: ขั้นตอนการสมัครงานและเอกสารที่ต้องเตรียมมาสัมภาษณ์',
      'ประกาศฝ่ายบุคคล (HR)',
      0,
      '',
      '1. บัตรประชาชนตัวจริง  2. ใบขับขี่ ท.3/ท.4 ตัวจริง (สำหรับตำแหน่ง พขร.)  3. สำเนาทะเบียนบ้าน  4. หน้าสมุดบัญชีธนาคาร',
      'สแกนกรอกใบสมัครออนไลน์ได้ทันทีผ่านหน้านี้ จากนั้นแจ้งชื่อที่เคาน์เตอร์ออฟฟิศเพื่อรอสัมภาษณ์ครับ',
      'เปิดรับสมัคร',
      1
    );
  }

  // Ensure all 6 default department logins ALWAYS exist (even on fresh Cloud deploy after IT01 seed)
  const insUser = db.prepare('INSERT OR IGNORE INTO staff_users (staff_code, full_name, role, password_pin) VALUES (?, ?, ?, ?)');
  insUser.run('ADM01', 'เจ้าของกิจการ (Admin)', 'admin', '1234');
  insUser.run('DSP01', 'เจ้าหน้าที่จัดรถ (กะเช้า)', 'dispatcher', '1111');
  insUser.run('FUEL01', 'เจ้าหน้าที่คุมน้ำมัน', 'fuel', '4444');
  insUser.run('ACC01', 'ฝ่ายบัญชีและการเงิน', 'accounting', '2222');
  insUser.run('SLS01', 'ฝ่ายขายและการตลาด', 'sales', '3333');
  insUser.run('IT01', 'ฝ่ายไอที / ผู้ดูแลระบบ (IT)', 'it', '9999');

  if (db.prepare('SELECT COUNT(*) as c FROM audit_logs').get().c === 0) {
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
    db.prepare(`
      INSERT INTO audit_logs (created_at, actor_role, action, module, ref_no, summary, before_json, after_json)
      VALUES (?, 'admin', 'SYSTEM', 'ระบบฐานข้อมูล', 'INIT', 'เปิดใช้งานระบบบันทึกประวัติอัตโนมัติ (Audit Trail) และเช็กย้อนหลังแบบ 360°', '', '')
    `).run(nowStr);
  }

  // Seed sample trailers (Drop & Hook pool) if empty
  if (db.prepare('SELECT COUNT(*) as c FROM trailers').get().c === 0) {
    const insTr = db.prepare('INSERT INTO trailers (plate_tail, trailer_type, status, current_location, tax_expiry, notes) VALUES (?, ?, ?, ?, ?, ?)');
    insTr.run('70-9102 ชบ', 'หางก้าง 40 ฟุต (3 เพลา)', 'พ่วงกับหัวลาก', 'วิ่งงานแหลมฉบัง–ลาดกระบัง', '2027-02-20', 'สภาพปกติ Twist Lock ครบ');
    insTr.run('70-9244 ชบ', 'หางก้าง 40 ฟุต (3 เพลา)', 'วางจอดที่โรงงานลูกค้า (Drop)', 'บจก. สยามออโต้พาร์ท นิคมฯ ลาดกระบัง', '2027-03-15', 'จอดรอโหลดตู้ส่งออก');
    insTr.run('70-9301 ชบ', 'หางก้าง 40 ฟุต (2 เพลา)', 'ว่างที่ลาน', 'ลานจอดบริษัท แหลมฉบัง', '2027-05-10', 'พร้อมสลับหางทันที');
    insTr.run('70-9415 ชบ', 'หางก้าง 20 ฟุต (ตู้สั้น)', 'ว่างที่ลาน', 'ลานจอดบริษัท แหลมฉบัง', '2027-04-01', 'สำหรับตู้ 20 ฟุตหนัก');
    insTr.run('71-4090 กทม', 'หางพื้นเรียบ 12 ม.', 'วางจอดที่โรงงานลูกค้า (Drop)', 'นิคมฯ อมตะซิตี้ ชลบุรี', '2027-06-30', 'มีเสาคอก+สายรัด 6 เส้น');
  }

  // Seed sample subcontractors if empty
  if (db.prepare('SELECT COUNT(*) as c FROM subcontractors').get().c === 0) {
    const insSub = db.prepare('INSERT INTO subcontractors (company_name, tax_id, contact_phone, truck_plate, bank_account, wht_rate, notes) VALUES (?, ?, ?, ?, ?, ?, ?)');
    insSub.run('หจก. อีสเทิร์น ทรัค (รถร่วม)', '0203561001122', '081-999-8877', '70-8812 ชบ', 'กสิกรไทย 098-1-22334-4', 1, 'รถร่วมประจำโซนแหลมฉบัง–ระยอง');
    insSub.run('นายสมปอง หัวลากร่วม', '1200100445566', '089-777-6655', '71-5509 รย', 'กรุงไทย 445-0-99887-1', 1, 'เรียกช่วยงานด่วน/สลับหัวเมื่อรถเสีย');
  }

  // Safe migration: add detailed HR & port fields to drivers
  const driverCols = db.prepare('PRAGMA table_info(drivers)').all().map((c) => c.name);
  const extraDriverCols = [
    ['nickname', "TEXT DEFAULT ''"],
    ['id_card_no', "TEXT DEFAULT ''"],
    ['license_no', "TEXT DEFAULT ''"],
    ['line_id', "TEXT DEFAULT ''"],
    ['address', "TEXT DEFAULT ''"],
    ['port_pass_no', "TEXT DEFAULT ''"],
    ['port_pass_expiry', "TEXT DEFAULT ''"],
    ['health_check_date', "TEXT DEFAULT ''"],
    ['start_date', "TEXT DEFAULT ''"],
    ['emergency_contact', "TEXT DEFAULT ''"],
    ['guarantor_name', "TEXT DEFAULT ''"],
    ['deposit_amount', 'REAL DEFAULT 0'],
    ['notes', "TEXT DEFAULT ''"],
    ['id_card_expiry', "TEXT DEFAULT ''"],
    ['birth_date', "TEXT DEFAULT ''"],
    ['blood_type', "TEXT DEFAULT ''"],
    ['medical_info', "TEXT DEFAULT ''"],
    ['registered_address', "TEXT DEFAULT ''"],
    ['deposit_target', 'REAL DEFAULT 10000'],
    ['deposit_monthly', 'REAL DEFAULT 1000'],
    ['emergency_name_1', "TEXT DEFAULT ''"],
    ['emergency_relation_1', "TEXT DEFAULT ''"],
    ['emergency_phone_1', "TEXT DEFAULT ''"],
    ['emergency_name_2', "TEXT DEFAULT ''"],
    ['emergency_relation_2', "TEXT DEFAULT ''"],
    ['emergency_phone_2', "TEXT DEFAULT ''"],
    ['guarantor_id_card', "TEXT DEFAULT ''"],
    ['guarantor_phone', "TEXT DEFAULT ''"],
    ['guarantor_address', "TEXT DEFAULT ''"],
    ['driver_doc_no', "TEXT DEFAULT ''"],
    ['assigned_set', "TEXT DEFAULT ''"]
  ];
  for (const [col, def] of extraDriverCols) {
    if (!driverCols.includes(col)) {
      db.exec(`ALTER TABLE drivers ADD COLUMN ${col} ${def}`);
    }
  }

  // Backfill driver_doc_no for existing drivers that don't have one yet
  const emptyDocDrivers = db.prepare("SELECT id FROM drivers WHERE driver_doc_no = '' OR driver_doc_no IS NULL ORDER BY id ASC").all();
  if (emptyDocDrivers.length > 0) {
    const ym = new Date().toISOString().slice(0, 7).replace('-', '');
    emptyDocDrivers.forEach((row, idx) => {
      const docNo = `DRV-${ym}-${String(idx + 1).padStart(3, '0')}`;
      db.prepare('UPDATE drivers SET driver_doc_no = ? WHERE id = ?').run(docNo, row.id);
    });
  }

  // Ensure default company profile exists
  const compCnt = db.prepare('SELECT COUNT(*) as cnt FROM company_profile').get().cnt;
  if (compCnt === 0) {
    db.prepare('INSERT INTO company_profile (id) VALUES (1)').run();
  }

  // Seed sample sales leads if empty
  const leadCnt = db.prepare('SELECT COUNT(*) as cnt FROM sales_leads').get().cnt;
  if (leadCnt === 0) {
    const today = new Date().toISOString().slice(0, 10);
    const ins = db.prepare(`
      INSERT INTO sales_leads (
        company_name, customer_type, contact_name, contact_phone, contact_line, sales_owner,
        route_interest, container_type, est_trips_per_month, quoted_price, commission_pct,
        stage, next_followup_date, special_requirements, last_note
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    ins.run(
      'บจก. เอเชีย โลจิสติกส์ ชิปปิ้ง', 'ชิปปิ้ง (Customs Broker)', 'คุณนัท (ฝ่ายปฏิบัติการ)', '089-111-2233', '@nut_asia', 'เซลล์เอก',
      'แหลมฉบัง – นิคมฯ ปิ่นทอง 1-3', "40' HQ", 25, 4500, 2,
      'กำลังต่อรอง', today, 'เครดิต 30 วัน, ต้องมีชุด PPE ครบ', 'ส่งใบเสนอราคาแล้ว ลูกค้าขอเทียบราคาเจ้าเดิม นัดโทรเช็กวันนี้บ่าย'
    );
    ins.run(
      'บจก. สยามพลาสติก อินดัสทรี', 'โรงงานในนิคมฯ', 'คุณแพรว (จัดซื้อ)', '081-444-5566', 'praew_sp', 'เซลล์เอก',
      'แหลมฉบัง – นิคมฯ บางพลี สมุทรปราการ', "40' HQ", 15, 7600, 2,
      'ส่งใบเสนอราคาแล้ว', today, 'โหลดสินค้า 08:30–16:00 น. ห้ามนำผู้ติดตามเข้า', 'ส่งใบเสนอราคาพร้อมตารางปรับเรทน้ำมัน ปตท. ไปทางอีเมลแล้ว'
    );
    ins.run(
      'บจก. ไทยโกลบอล เฟรท', 'Freight Forwarder', 'คุณบอย (CS)', '086-777-8899', 'boy_tgf', 'เซลล์เมย์',
      'แหลมฉบัง – ICD ลาดกระบัง', "20' GP", 30, 6800, 2.5,
      'ขอราคา (RFQ)', today, 'ต้องการรถวิ่งด่วนก่อน Cut-off เย็น', 'ทัก LINE ขอราคาตู้ 20 ฟุต 30 เที่ยว/เดือน กำลังคำนวณจุดคุ้มทุน'
    );
  }

  seedSampleData();
  seedDefaultCustomers();
}

function seedDefaultCustomers() {
  const custCnt = db.prepare('SELECT COUNT(*) as cnt FROM customers').get().cnt;
  if (custCnt > 0) return;

  const insertCust = db.prepare(`
    INSERT OR IGNORE INTO customers (name, tax_id, branch, address, phone, credit_days)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertCust.run('บจก. สยามออโต้พาร์ท', '0105548011223', 'สำนักงานใหญ่', '188 นิคมอุตสาหกรรมลาดกระบัง แขวงลำปลาทิว เขตลาดกระบัง กทม. 10520', '02-326-1100', 30);
  insertCust.run('บจก. อีสเทิร์นอิเล็กทรอนิกส์', '0205551099887', 'สำนักงานใหญ่', '700/125 นิคมฯ อมตะซิตี้ ชลบุรี ต.ดอนหัวฬ่อ อ.เมือง จ.ชลบุรี 20000', '038-454-200', 30);
  insertCust.run('บจก. ไทยฟู้ด เอ็กซ์พอร์ต', '0145553044556', 'สำนักงานใหญ่', '55/8 นิคมฯ โรจนะ ต.คานหาม อ.อุทัย จ.พระนครศรีอยุธยา 13210', '035-330-500', 45);
  insertCust.run('บจก. ปิ่นทองโลจิสติกส์', '0205559077665', 'สาขาที่ 00001', '88/19 นิคมฯ อีสเทิร์นซีบอร์ด ต.ปลวกแดง อ.ปลวกแดง จ.ระยอง 21140', '038-955-111', 30);
}

function seedSampleData() {
  const truckCount = db.prepare('SELECT COUNT(*) as cnt FROM trucks').get().cnt;
  if (truckCount > 0) return;

  const insertTruck = db.prepare(`
    INSERT INTO trucks (plate_head, plate_tail, trailer_type, brand, empty_km_per_liter, loaded_km_per_liter, tax_expiry, insurance_expiry, current_mileage, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertTruck.run('70-4821 ชบ', '70-9102 ชบ', 'หางก้าง 40 ฟุต', 'Hino 700 (380HP)', 3.5, 2.4, '2026-12-15', '2027-03-20', 245800, 'พร้อมใช้งาน');
  insertTruck.run('70-5519 ชบ', '70-9244 ชบ', 'หางก้าง 40 ฟุต', 'Isuzu GXZ 360', 3.6, 2.5, '2027-02-28', '2026-12-05', 189200, 'กำลังวิ่ง');
  insertTruck.run('71-1180 กทม', '71-4090 กทม', 'หางพื้นเรียบ 12 ม.', 'Scania R410', 3.4, 2.3, '2027-05-10', '2027-05-10', 312400, 'พร้อมใช้งาน');

  const insertDriver = db.prepare(`
    INSERT INTO drivers (name, phone, license_type, license_expiry, base_salary, bank_account, status)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertDriver.run('สมชาย ใจดี', '081-234-5678', 'ท.3', '2027-08-15', 13000, 'กสิกรไทย 012-3-45678-9', 'พร้อมใช้งาน');
  insertDriver.run('วิชัย สายลุย', '089-876-5432', 'ท.4', '2026-12-10', 14000, 'ไทยพาณิชย์ 405-1-22334-5', 'กำลังวิ่ง');
  insertDriver.run('ประเสริฐ มั่นคง', '086-555-9012', 'ท.3', '2028-01-20', 12500, 'กรุงไทย 980-4-11223-4', 'พร้อมใช้งาน');

  const insertRoute = db.prepare(`
    INSERT INTO routes (customer_name, route_name, origin, destination, empty_km, loaded_km, base_freight_price, standard_trip_fee, credit_days)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertRoute.run('บจก. สยามออโต้พาร์ท', 'แหลมฉบัง – ลาดกระบัง (ICD)', 'ท่าเรือแหลมฉบัง', 'ICD ลาดกระบัง', 110, 115, 7800, 1100, 30);
  insertRoute.run('บจก. อีสเทิร์นอิเล็กทรอนิกส์', 'แหลมฉบัง – อมตะซิตี้ ชลบุรี', 'ท่าเรือแหลมฉบัง', 'นิคมฯ อมตะซิตี้ ชลบุรี', 55, 58, 5200, 750, 30);
  insertRoute.run('บจก. ไทยฟู้ด เอ็กซ์พอร์ต', 'แหลมฉบัง – นิคมฯ โรจนะ อยุธยา', 'ท่าเรือแหลมฉบัง', 'นิคมฯ โรจนะ อยุธยา', 185, 190, 12500, 1800, 45);
  insertRoute.run('บจก. ปิ่นทองโลจิสติกส์', 'แหลมฉบัง – นิคมฯ อีสเทิร์นซีบอร์ด ระยอง', 'ท่าเรือแหลมฉบัง', 'อีสเทิร์นซีบอร์ด ระยอง', 42, 45, 4600, 650, 30);

  const insertFuelRate = db.prepare(`
    INSERT INTO fuel_rates (min_price, max_price, surcharge_percent, surcharge_flat, note)
    VALUES (?, ?, ?, ?, ?)
  `);
  insertFuelRate.run(0, 30.00, 0, 0, 'เรทฐาน (น้ำมันไม่เกิน 30 บาท)');
  insertFuelRate.run(30.01, 32.00, 3, 0, 'ปรับเพิ่ม 3%');
  insertFuelRate.run(32.01, 34.00, 6, 0, 'ปรับเพิ่ม 6%');
  insertFuelRate.run(34.01, 36.00, 9, 0, 'ปรับเพิ่ม 9%');
  insertFuelRate.run(36.01, 40.00, 12, 0, 'ปรับเพิ่ม 12%');
  insertFuelRate.run(40.01, 99.00, 15, 0, 'ปรับเพิ่ม 15% (วิกฤตน้ำมัน)');

  // Current month string e.g. 2026-11
  const now = new Date();
  const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const sampleJobs = [
    {
      job_no: `JOB-${ym.replace('-', '')}-001`,
      job_date: `${ym}-03`,
      customer_name: 'บจก. สยามออโต้พาร์ท',
      route_id: 1,
      route_name: 'แหลมฉบัง – ลาดกระบัง (ICD)',
      container_no: 'MSKU9048215',
      container_size: "40' HQ",
      truck_id: 1,
      driver_id: 1,
      empty_km: 110,
      loaded_km: 115,
      idle_fuel_allowance: 5,
      diesel_price: 32.94,
      base_freight: 7800,
      extra_charge: 0,
      actual_fuel_liters: 80,
      fuel_bonus_rate: 5,
      driver_trip_fee: 1100,
      driver_allowance: 0,
      toll_and_port_fee: 480,
      status: 'ปิดงาน',
      pod_received: 1,
      notes: 'ส่งตรงเวลา ใบ EIR ครบ'
    },
    {
      job_no: `JOB-${ym.replace('-', '')}-002`,
      job_date: `${ym}-05`,
      customer_name: 'บจก. ไทยฟู้ด เอ็กซ์พอร์ต',
      route_id: 3,
      route_name: 'แหลมฉบัง – นิคมฯ โรจนะ อยุธยา',
      container_no: 'CMAU4412098',
      container_size: "40' HQ",
      truck_id: 2,
      driver_id: 2,
      empty_km: 185,
      loaded_km: 190,
      idle_fuel_allowance: 8,
      diesel_price: 32.94,
      base_freight: 12500,
      extra_charge: 500,
      actual_fuel_liters: 145,
      fuel_bonus_rate: 5,
      driver_trip_fee: 1800,
      driver_allowance: 300,
      toll_and_port_fee: 720,
      status: 'ปิดงาน',
      pod_received: 1,
      notes: 'มีค่ารอโหลด 2 ชม.'
    },
    {
      job_no: `JOB-${ym.replace('-', '')}-003`,
      job_date: `${ym}-08`,
      customer_name: 'บจก. อีสเทิร์นอิเล็กทรอนิกส์',
      route_id: 2,
      route_name: 'แหลมฉบัง – อมตะซิตี้ ชลบุรี',
      container_no: 'OOLU7823114',
      container_size: "20' GP",
      truck_id: 3,
      driver_id: 3,
      empty_km: 55,
      loaded_km: 58,
      idle_fuel_allowance: 4,
      diesel_price: 33.44,
      base_freight: 5200,
      extra_charge: 0,
      actual_fuel_liters: 52,
      fuel_bonus_rate: 5,
      driver_trip_fee: 750,
      driver_allowance: 0,
      toll_and_port_fee: 220,
      status: 'ปิดงาน',
      pod_received: 1,
      notes: 'รถติดหน้าท่าเรือ น้ำมันเกินเกณฑ์เล็กน้อย'
    },
    {
      job_no: `JOB-${ym.replace('-', '')}-004`,
      job_date: `${ym}-12`,
      customer_name: 'บจก. สยามออโต้พาร์ท',
      route_id: 1,
      route_name: 'แหลมฉบัง – ลาดกระบัง (ICD)',
      container_no: 'HLXU3301928',
      container_size: "40' HQ",
      truck_id: 1,
      driver_id: 1,
      empty_km: 110,
      loaded_km: 115,
      idle_fuel_allowance: 5,
      diesel_price: 32.94,
      base_freight: 7800,
      extra_charge: 0,
      actual_fuel_liters: 82,
      fuel_bonus_rate: 5,
      driver_trip_fee: 1100,
      driver_allowance: 0,
      toll_and_port_fee: 480,
      status: 'ส่งถึงแล้ว',
      pod_received: 0,
      notes: 'รอคนขับส่งใบ POD ตัวจริง'
    },
    {
      job_no: `JOB-${ym.replace('-', '')}-005`,
      job_date: `${ym}-15`,
      customer_name: 'บจก. ปิ่นทองโลจิสติกส์',
      route_id: 4,
      route_name: 'แหลมฉบัง – นิคมฯ อีสเทิร์นซีบอร์ด ระยอง',
      container_no: 'TRHU5567812',
      container_size: "40' HQ",
      truck_id: 2,
      driver_id: 2,
      empty_km: 42,
      loaded_km: 45,
      idle_fuel_allowance: 4,
      diesel_price: 32.94,
      base_freight: 4600,
      extra_charge: 0,
      actual_fuel_liters: 32,
      fuel_bonus_rate: 5,
      driver_trip_fee: 650,
      driver_allowance: 0,
      toll_and_port_fee: 150,
      status: 'กำลังวิ่ง',
      pod_received: 0,
      notes: 'กำลังเข้าลานคืนตู้'
    }
  ];

  for (const job of sampleJobs) {
    const calc = calculateJobMetrics(job);
    db.prepare(`
      INSERT INTO jobs (
        job_no, job_date, customer_name, route_id, route_name, container_no, container_size,
        truck_id, driver_id, empty_km, loaded_km, idle_fuel_allowance, diesel_price,
        base_freight, fuel_surcharge, extra_charge, total_revenue,
        std_fuel_liters, actual_fuel_liters, actual_fuel_cost, fuel_diff_liters,
        fuel_bonus_rate, fuel_bonus_amount, driver_trip_fee, driver_allowance,
        toll_and_port_fee, net_profit, status, pod_received, notes
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?, ?
      )
    `).run(
      job.job_no, job.job_date, job.customer_name, job.route_id, job.route_name, job.container_no, job.container_size,
      job.truck_id, job.driver_id, job.empty_km, job.loaded_km, job.idle_fuel_allowance, job.diesel_price,
      job.base_freight, calc.fuel_surcharge, job.extra_charge, calc.total_revenue,
      calc.std_fuel_liters, job.actual_fuel_liters, calc.actual_fuel_cost, calc.fuel_diff_liters,
      job.fuel_bonus_rate, calc.fuel_bonus_amount, job.driver_trip_fee, job.driver_allowance,
      job.toll_and_port_fee, calc.net_profit, job.status, job.pod_received, job.notes
    );
  }

  db.prepare(`
    INSERT INTO maintenance_logs (truck_id, service_date, category, description, cost, mileage)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(1, `${ym}-01`, 'ถ่ายน้ำมันเครื่อง', 'เปลี่ยนน้ำมันเครื่องสังเคราะห์ + กรองน้ำมัน + กรองโซล่า', 6800, 245000);

  db.prepare(`
    INSERT INTO payroll_adjustments (month, driver_id, diligence_bonus, advance_deduction, social_security, other_deduction, note)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(ym, 1, 1000, 2000, 750, 0, 'เบิกล่วงหน้ากลางเดือน 2,000 บาท');
}

export function calculateJobMetrics(input) {
  const truck = input.truck_id
    ? db.prepare('SELECT empty_km_per_liter, loaded_km_per_liter FROM trucks WHERE id = ?').get(input.truck_id)
    : null;

  const emptyRate = Number(truck?.empty_km_per_liter || 3.5);
  const loadedRate = Number(truck?.loaded_km_per_liter || 2.4);

  const emptyKm = Number(input.empty_km || 0);
  const loadedKm = Number(input.loaded_km || 0);
  const idleAllowance = Number(input.idle_fuel_allowance || 0);
  const dieselPrice = Number(input.diesel_price || 0);
  const baseFreight = Number(input.base_freight || 0);
  const extraCharge = Number(input.extra_charge || 0);
  const actualFuelLiters = Number(input.actual_fuel_liters || 0);
  const fuelBonusRate = Number(input.fuel_bonus_rate ?? 5);
  const driverTripFee = Number(input.driver_trip_fee || 0);
  const driverAllowance = Number(input.driver_allowance || 0);
  const tollAndPortFee = Number(input.toll_and_port_fee || 0);

  // Lookup fuel surcharge from fuel_rates table
  const fuelTier = db
    .prepare('SELECT surcharge_percent, surcharge_flat FROM fuel_rates WHERE ? >= min_price AND ? <= max_price LIMIT 1')
    .get(dieselPrice, dieselPrice);

  let fuelSurcharge = 0;
  if (input.fuel_surcharge !== undefined && input.fuel_surcharge !== null && input.manual_surcharge) {
    fuelSurcharge = Number(input.fuel_surcharge);
  } else if (fuelTier) {
    fuelSurcharge = Math.round((baseFreight * (Number(fuelTier.surcharge_percent || 0) / 100) + Number(fuelTier.surcharge_flat || 0)) * 100) / 100;
  }

  const totalRevenue = Math.round((baseFreight + fuelSurcharge + extraCharge) * 100) / 100;
  const stdFuelLiters = Math.round(((emptyKm / emptyRate) + (loadedKm / loadedRate) + idleAllowance) * 100) / 100;
  const actualFuelCost = Math.round((actualFuelLiters * dieselPrice) * 100) / 100;
  const fuelDiffLiters = actualFuelLiters > 0 ? Math.round((stdFuelLiters - actualFuelLiters) * 100) / 100 : 0;
  const fuelBonusAmount = fuelDiffLiters > 0 ? Math.round((fuelDiffLiters * fuelBonusRate) * 100) / 100 : 0;

  const isSubcontract = !!input.is_subcontract;
  const subcontractCost = Number(input.subcontract_cost || 0);
  const totalCost = isSubcontract
    ? subcontractCost + tollAndPortFee
    : (actualFuelCost + driverTripFee + driverAllowance + tollAndPortFee + fuelBonusAmount);
  const netProfit = Math.round((totalRevenue - totalCost) * 100) / 100;

  return {
    fuel_surcharge: fuelSurcharge,
    total_revenue: totalRevenue,
    std_fuel_liters: stdFuelLiters,
    actual_fuel_cost: actualFuelCost,
    fuel_diff_liters: fuelDiffLiters,
    fuel_bonus_amount: fuelBonusAmount,
    net_profit: netProfit
  };
}

export default db;
