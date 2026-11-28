import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import XLSX from 'xlsx';
import QRCode from 'qrcode';
import db, { initDatabase, calculateJobMetrics, dataDir } from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

initDatabase();

const app = express();
const PORT = process.env.PORT || 3456;

app.use(cors());
app.use(express.json({ limit: '15mb' }));

// Built-in lightweight Gzip compression for JSON & text assets (cuts mobile payload ~75%)
app.use((req, res, next) => {
  const ae = String(req.headers['accept-encoding'] || '');
  if (!ae.includes('gzip')) return next();
  const origJson = res.json.bind(res);
  res.json = (body) => {
    const str = JSON.stringify(body);
    if (str.length < 1024) return origJson(body);
    const gz = zlib.gzipSync(str);
    res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Vary', 'Accept-Encoding');
    return res.send(gz);
  };
  next();
});

const receiptsDir = path.join(dataDir, 'receipts');
if (!fs.existsSync(receiptsDir)) fs.mkdirSync(receiptsDir, { recursive: true });
app.use('/receipts', express.static(receiptsDir));

// ---------------- AUTOMATIC GLOBAL AUDIT TRAIL MIDDLEWARE ----------------
const AUDIT_ROUTE_MAP = [
  { prefix: '/api/jobs', table: 'jobs', module: 'ใบงาน / จัดรถ', refField: 'job_no' },
  { prefix: '/api/documents', table: 'documents', module: 'วางบิล / ใบเสร็จ / ภาษี', refField: 'doc_no' },
  { prefix: '/api/trucks', table: 'trucks', module: 'รถหัวลาก', refField: 'plate_head' },
  { prefix: '/api/trailers', table: 'trailers', module: 'หางพ่วง Drop&Hook', refField: 'plate_tail' },
  { prefix: '/api/subcontractors', table: 'subcontractors', module: 'รถร่วม / 3PL', refField: 'company_name' },
  { prefix: '/api/tires', table: 'tires', module: 'ทะเบียนยาง', refField: 'serial_no' },
  { prefix: '/api/drivers', table: 'drivers', module: 'คนขับ พขร.', refField: 'name' },
  { prefix: '/api/handovers', table: 'truck_handovers', module: 'รับ–ส่งมอบรถ', refField: 'driver_name' },
  { prefix: '/api/routes', table: 'routes', module: 'เส้นทางลูกค้า', refField: 'route_name' },
  { prefix: '/api/expenses', table: 'expenses', module: 'บิลค่าใช้จ่าย', refField: 'vendor_name' },
  { prefix: '/api/agreements', table: 'driver_agreements', module: 'สัญญา & หักเงิน พขร.', refField: 'doc_no' },
  { prefix: '/api/maintenance', table: 'maintenance_logs', module: 'ซ่อมบำรุง', refField: 'category' },
  { prefix: '/api/payroll', table: 'payroll_adjustments', module: 'เงินเดือน & ค่าเที่ยว', refField: 'month' },
  { prefix: '/api/sales-leads', table: 'sales_leads', module: 'เซลล์ CRM', refField: 'company_name' },
  { prefix: '/api/doc-checklists', table: 'doc_checklists', module: 'เช็กลิสต์เอกสารท่าเรือ', refField: 'ref_no' },
  { prefix: '/api/incidents', table: 'driver_incidents', module: 'ประวัติ KPI / วินัย พขร.', refField: 'category' },
  { prefix: '/api/customers', table: 'customers', module: 'ข้อมูลภาษีลูกค้า', refField: 'name' },
  { prefix: '/api/company', table: 'company_profile', module: 'ข้อมูลบริษัท', refField: 'company_name' },
  { prefix: '/api/fuel-rates', table: 'fuel_rates', module: 'เรทปรับราคาน้ำมัน', refField: 'note' },
  { prefix: '/api/shift-handovers', table: 'shift_handovers', module: 'สมุดส่งมอบกะ', refField: 'shift_name' },
  { prefix: '/api/it/assets', table: 'it_assets', module: 'ทะเบียนอุปกรณ์ IT / GPS', refField: 'asset_code' },
  { prefix: '/api/it/tickets', table: 'it_tickets', module: 'แจ้งซ่อม IT / Helpdesk', refField: 'ticket_no' }
];

const ROLE_LABELS = {
  admin: 'เจ้าของ / Admin',
  dispatcher: 'คนจัดรถ (Dispatcher)',
  fuel: 'ทีมคุมน้ำมัน (Fuel)',
  accounting: 'ฝ่ายบัญชี / การเงิน',
  sales: 'ฝ่ายขาย / เซลล์',
  it: 'ฝ่ายไอที / ดูแลระบบ (IT)'
};

function sanitizeAuditPayload(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  const copy = { ...obj };
  for (const k of Object.keys(copy)) {
    if (typeof copy[k] === 'string' && copy[k].length > 800 && copy[k].startsWith('data:image/')) {
      copy[k] = `[Image Base64 ${Math.round(copy[k].length / 1024)} KB]`;
    }
  }
  return copy;
}

function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  let ip = (typeof fwd === 'string' ? fwd.split(',')[0].trim() : '') || req.socket?.remoteAddress || req.ip || '';
  if (ip.startsWith('::ffff:')) ip = ip.slice(7);
  if (ip === '::1') ip = '127.0.0.1';
  return ip || 'unknown';
}

function detectDevice(ua = '') {
  const s = String(ua);
  if (/iPhone/i.test(s)) return 'iPhone';
  if (/iPad/i.test(s)) return 'iPad';
  if (/Android/i.test(s)) return 'Android';
  if (/Macintosh|Mac OS/i.test(s)) return 'Mac';
  if (/Windows/i.test(s)) return 'Windows';
  if (/curl/i.test(s)) return 'CLI / System';
  return 'เบราว์เซอร์อื่นๆ';
}

const recentAccessCache = new Map();
function recordAccess(req, pageLabel) {
  try {
    const ip = getClientIp(req);
    const ua = String(req.headers['user-agent'] || '');
    if (/curl/i.test(ua)) return; // skip internal health checks
    const key = `${ip}|${pageLabel}`;
    const now = Date.now();
    if (recentAccessCache.has(key) && now - recentAccessCache.get(key) < 45000) return;
    recentAccessCache.set(key, now);

    const nowStr = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Bangkok' });
    let actor = 'ผู้เยี่ยมชมทั่วไป';
    if (req.headers['x-tms-user']) {
      try { actor = decodeURIComponent(String(req.headers['x-tms-user'])); } catch { actor = String(req.headers['x-tms-user']); }
    }
    db.prepare(`
      INSERT INTO access_logs (visited_at, ip_address, device_type, user_agent, page_label, actor_name, path)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(nowStr, ip, detectDevice(ua), ua.slice(0, 220), pageLabel, actor, req.originalUrl || req.path);
  } catch { /* ignore */ }
}

app.use((req, res, next) => {
  if (req.method === 'GET') {
    if (req.path === '/' && req.query.board === 'jobs') recordAccess(req, 'สแกน QR / ดูบอร์ดรับสมัครงาน');
    else if (req.path === '/' && req.query.register === 'driver') recordAccess(req, 'สแกน QR / หน้าสมัครงาน พขร.');
    else if (req.path === '/' && req.query.scan === 'bill') recordAccess(req, 'เปิดหน้าสแกนบิลจากมือถือ');
    else if (req.path === '/' || req.path === '/api/app-settings') recordAccess(req, 'เข้าหน้าแรก / ทดสอบระบบ TMS');
    else if (req.path === '/api/job-postings') recordAccess(req, 'ดูข้อมูลบอร์ดรับสมัครงาน');
    else if (req.path === '/api/dashboard') recordAccess(req, 'เปิดดูหน้า Dashboard TMS');
  }
  next();
});

app.use((req, res, next) => {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) || !req.path.startsWith('/api/')) {
    return next();
  }
  const routeCfg = AUDIT_ROUTE_MAP.find((r) => req.path.startsWith(r.prefix));
  if (!routeCfg) return next();

  const idMatch = req.path.match(/\/(\d+)(?:\/|$)/);
  const recordId = idMatch ? Number(idMatch[1]) : null;
  let beforeRow = null;
  if (recordId) {
    try {
      beforeRow = db.prepare(`SELECT * FROM ${routeCfg.table} WHERE id = ?`).get(recordId) || null;
    } catch { /* ignore */ }
  }

  const origJson = res.json.bind(res);
  res.json = (body) => {
    try {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        const nowStr = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Bangkok' });
        const roleKey = String(req.headers['x-tms-role'] || 'admin');
        let userName = '';
        if (req.headers['x-tms-user']) {
          try { userName = decodeURIComponent(String(req.headers['x-tms-user'])); } catch { userName = String(req.headers['x-tms-user']); }
        }
        const actorRole = userName ? `${userName} (${ROLE_LABELS[roleKey] || roleKey})` : (ROLE_LABELS[roleKey] || roleKey);

        let action = req.method === 'POST' ? 'CREATE' : req.method === 'DELETE' ? 'DELETE' : 'UPDATE';
        if (req.path.endsWith('/void')) action = 'VOID';
        else if (req.path.endsWith('/issue-receipt')) action = 'PAYMENT';
        else if (req.path.endsWith('/pod-photo')) action = 'UPLOAD';
        else if (req.path.endsWith('/pod')) action = 'UPDATE';

        let afterRow = null;
        const targetId = recordId || (body && body.id ? Number(body.id) : null);
        if (action !== 'DELETE' && targetId) {
          try {
            afterRow = db.prepare(`SELECT * FROM ${routeCfg.table} WHERE id = ?`).get(targetId) || null;
          } catch { /* ignore */ }
        }

        const refVal =
          (body && (body.doc_no || body.job_no || body.ref_no || body.driver_doc_no)) ||
          (afterRow && afterRow[routeCfg.refField]) ||
          (beforeRow && beforeRow[routeCfg.refField]) ||
          (req.body && req.body[routeCfg.refField]) ||
          (targetId ? `#${targetId}` : '');

        const actionThai = {
          CREATE: 'เพิ่มรายการใหม่',
          UPDATE: 'แก้ไขข้อมูล',
          DELETE: 'ลบข้อมูล',
          VOID: 'ยกเลิกเอกสาร (Void)',
          PAYMENT: 'บันทึกการรับเงิน / ออกใบเสร็จ',
          UPLOAD: 'อัปโหลดหลักฐานรูปภาพ e-POD'
        }[action] || action;

        const summary = `${actionThai} [${routeCfg.module}]${refVal ? ` — ${refVal}` : ''}`;

        db.prepare(`
          INSERT INTO audit_logs (created_at, actor_role, action, module, ref_no, summary, before_json, after_json, ip_address)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          nowStr,
          actorRole,
          action,
          routeCfg.module,
          String(refVal || ''),
          summary,
          beforeRow ? JSON.stringify(sanitizeAuditPayload(beforeRow)) : '',
          afterRow ? JSON.stringify(sanitizeAuditPayload(afterRow)) : (req.body && Object.keys(req.body).length ? JSON.stringify(sanitizeAuditPayload(req.body)) : ''),
          getClientIp(req)
        );
      }
    } catch (e) {
      console.error('Audit log error:', e.message);
    }
    return origJson(body);
  };
  next();
});

// ---------------- DASHBOARD ----------------
app.get('/api/dashboard', (req, res) => {
  const month = req.query.month || '';
  const whereClause = month ? "WHERE status != 'ยกเลิก' AND substr(j.job_date, 1, 7) = ?" : "WHERE status != 'ยกเลิก'";
  const cancelWhere = month ? "WHERE status = 'ยกเลิก' AND substr(j.job_date, 1, 7) = ?" : "WHERE status = 'ยกเลิก'";
  const params = month ? [month] : [];

  const summary = db.prepare(`
    SELECT
      COUNT(*) as total_jobs,
      COALESCE(SUM(total_revenue), 0) as total_revenue,
      COALESCE(SUM(actual_fuel_cost), 0) as total_fuel_cost,
      COALESCE(SUM(driver_trip_fee + driver_allowance + fuel_bonus_amount), 0) as total_driver_cost,
      COALESCE(SUM(toll_and_port_fee), 0) as total_toll_cost,
      COALESCE(SUM(net_profit), 0) as total_profit,
      COALESCE(SUM(std_fuel_liters), 0) as total_std_fuel,
      COALESCE(SUM(actual_fuel_liters), 0) as total_actual_fuel,
      SUM(CASE WHEN status = 'กำลังวิ่ง' THEN 1 ELSE 0 END) as active_jobs,
      SUM(CASE WHEN pod_received = 0 THEN 1 ELSE 0 END) as pending_pod
    FROM jobs j ${whereClause}
  `).get(...params);

  const cancelStats = db.prepare(`
    SELECT COUNT(*) as cancelled_jobs, COALESCE(SUM(dry_run_fee), 0) as total_dry_run_fee
    FROM jobs j ${cancelWhere}
  `).get(...params);
  summary.cancelled_jobs = cancelStats.cancelled_jobs || 0;
  summary.total_dry_run_fee = cancelStats.total_dry_run_fee || 0;

  const maintCost = db.prepare(
    month
      ? "SELECT COALESCE(SUM(cost), 0) as total FROM maintenance_logs WHERE substr(service_date, 1, 7) = ?"
      : "SELECT COALESCE(SUM(cost), 0) as total FROM maintenance_logs"
  ).get(...params).total;

  // Alerts: expiring within 45 days
  const today = new Date();
  const limitDate = new Date();
  limitDate.setDate(today.getDate() + 45);
  const limitStr = limitDate.toISOString().slice(0, 10);

  const truckAlerts = db.prepare(`
    SELECT id, plate_head, tax_expiry, insurance_expiry
    FROM trucks
    WHERE (tax_expiry != '' AND tax_expiry <= ?) OR (insurance_expiry != '' AND insurance_expiry <= ?)
  `).all(limitStr, limitStr);

  const driverAlerts = db.prepare(`
    SELECT id, name, license_type, license_expiry
    FROM drivers
    WHERE license_expiry != '' AND license_expiry <= ?
  `).all(limitStr);

  const fuelOverJobs = db.prepare(`
    SELECT j.id, j.job_no, j.job_date, j.route_name, j.std_fuel_liters, j.actual_fuel_liters, j.fuel_diff_liters,
           t.plate_head, d.name as driver_name
    FROM jobs j
    LEFT JOIN trucks t ON j.truck_id = t.id
    LEFT JOIN drivers d ON j.driver_id = d.id
    WHERE j.fuel_diff_liters < -3 ${month ? "AND substr(j.job_date, 1, 7) = ?" : ""}
    ORDER BY j.fuel_diff_liters ASC
    LIMIT 10
  `).all(...params);

  const truckPerformance = db.prepare(`
    SELECT t.id, t.plate_head, t.brand,
           COUNT(j.id) as trips,
           COALESCE(SUM(j.total_revenue), 0) as revenue,
           COALESCE(SUM(j.actual_fuel_cost), 0) as fuel_cost,
           COALESCE(SUM(j.net_profit), 0) as profit
    FROM trucks t
    LEFT JOIN jobs j ON t.id = j.truck_id ${month ? "AND substr(j.job_date, 1, 7) = ?" : ""}
    GROUP BY t.id
    ORDER BY profit DESC
  `).all(...params);

  res.json({
    summary: { ...summary, maintenance_cost: maintCost },
    truckAlerts,
    driverAlerts,
    fuelOverJobs,
    truckPerformance
  });
});

// ---------------- TRUCKS ----------------
app.get('/api/trucks', (req, res) => {
  const rows = db.prepare(`
    SELECT t.*, d.name as assigned_driver_name
    FROM trucks t
    LEFT JOIN drivers d ON t.assigned_driver_id = d.id
    ORDER BY t.id DESC
  `).all();
  res.json(rows);
});

// ---------------- TRUCK HANDOVER & EQUIPMENT ----------------
app.get('/api/handovers', (req, res) => {
  const truckId = req.query.truck_id || '';
  const sql = `
    SELECT h.*, t.plate_head, t.plate_tail, t.brand
    FROM truck_handovers h
    LEFT JOIN trucks t ON h.truck_id = t.id
    ${truckId ? 'WHERE h.truck_id = ?' : ''}
    ORDER BY h.handover_date DESC, h.id DESC
  `;
  const rows = truckId ? db.prepare(sql).all(truckId) : db.prepare(sql).all();
  res.json(rows.map((r) => ({
    ...r,
    equipment_check: JSON.parse(r.equipment_check_json || '[]')
  })));
});

app.post('/api/handovers', (req, res) => {
  const b = req.body;
  const driver = b.driver_id ? db.prepare('SELECT name FROM drivers WHERE id = ?').get(b.driver_id) : null;
  const driverName = driver?.name || b.driver_name || '';

  const info = db.prepare(`
    INSERT INTO truck_handovers (
      truck_id, driver_id, driver_name, action_type, handover_date,
      mileage, fuel_level, equipment_check_json, damage_notes, deduct_amount, recorded_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    b.truck_id, b.driver_id || null, driverName, b.action_type, b.handover_date || new Date().toISOString().slice(0, 10),
    Number(b.mileage || 0), b.fuel_level || '1/2 ถัง', JSON.stringify(b.equipment_check || []),
    b.damage_notes || '', Number(b.deduct_amount || 0), b.recorded_by || 'เจ้าหน้าที่จัดรถ'
  );

  // Sync truck's current assignment & status automatically
  let nextDriverId = b.driver_id || null;
  let nextAssignType = 'ว่าง / ไม่มีคนขับ';
  let nextTruckStatus = 'พร้อมใช้งาน';

  if (b.action_type === 'รับรถ (ประจำ/ถาวร)') {
    nextAssignType = 'ประจำ (ถาวร)';
    nextTruckStatus = 'พร้อมใช้งาน';
  } else if (b.action_type === 'รับรถ (ชั่วคราว/ขับแทน)') {
    nextAssignType = 'ชั่วคราว (ขับแทน)';
    nextTruckStatus = 'พร้อมใช้งาน';
  } else if (b.action_type === 'ส่งเข้าซ่อม') {
    nextDriverId = null;
    nextAssignType = 'จอดซ่อม (ไม่มีคนขับ)';
    nextTruckStatus = 'ซ่อมบำรุง';
  } else {
    // คืนรถ (ลงจากรถ)
    nextDriverId = null;
    nextAssignType = 'ว่าง / ไม่มีคนขับ';
    nextTruckStatus = 'พร้อมใช้งาน';
  }

  db.prepare(`
    UPDATE trucks
    SET assigned_driver_id = ?, assignment_type = ?, status = ?,
        current_mileage = CASE WHEN ? > current_mileage THEN ? ELSE current_mileage END
    WHERE id = ?
  `).run(nextDriverId, nextAssignType, nextTruckStatus, Number(b.mileage || 0), Number(b.mileage || 0), b.truck_id);

  res.json({ id: info.lastInsertRowid });
});

app.delete('/api/handovers/:id', (req, res) => {
  db.prepare('DELETE FROM truck_handovers WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

app.get('/api/export/handovers', (req, res) => {
  const rows = db.prepare(`
    SELECT h.*, t.plate_head, t.plate_tail
    FROM truck_handovers h
    LEFT JOIN trucks t ON h.truck_id = t.id
    ORDER BY h.handover_date DESC, h.id DESC
  `).all();

  const sheetData = rows.map((h) => {
    const eq = JSON.parse(h.equipment_check_json || '[]');
    const missing = eq.filter((x) => x.status === 'สูญหาย').map((x) => x.name).join(', ');
    const damaged = eq.filter((x) => x.status === 'ชำรุด').map((x) => x.name).join(', ');
    return {
      'วันที่': h.handover_date,
      'รายการ': h.action_type,
      'ทะเบียนหัว': h.plate_head || '-',
      'ทะเบียนหาง': h.plate_tail || '-',
      'พนักงานขับรถ': h.driver_name || '-',
      'เลขไมล์ (กม.)': h.mileage,
      'ระดับน้ำมัน': h.fuel_level,
      'อุปกรณ์สูญหาย': missing || 'ไม่มี',
      'อุปกรณ์ชำรุด': damaged || 'ไม่มี',
      'หมายเหตุสภาพรถ': h.damage_notes || '-',
      'ยอดหักค่าเสียหาย (บาท)': h.deduct_amount,
      'ผู้บันทึก': h.recorded_by
    };
  });

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sheetData.length ? sheetData : [{ 'หมายเหตุ': 'ยังไม่มีประวัติการรับ-ส่งมอบรถ' }]);
  XLSX.utils.book_append_sheet(wb, ws, 'ประวัติรับส่งมอบรถ');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

  res.setHeader('Content-Disposition', 'attachment; filename="TMS_Truck_Handover_History.xlsx"');
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buf);
});

app.post('/api/trucks', (req, res) => {
  const b = req.body;
  const info = db.prepare(`
    INSERT INTO trucks (plate_head, plate_tail, trailer_type, brand, empty_km_per_liter, loaded_km_per_liter, tax_expiry, insurance_expiry, current_mileage, next_pm_mileage, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    b.plate_head, b.plate_tail || '', b.trailer_type || 'หางก้าง 40 ฟุต', b.brand || '',
    Number(b.empty_km_per_liter || 3.5), Number(b.loaded_km_per_liter || 2.4),
    b.tax_expiry || '', b.insurance_expiry || '', Number(b.current_mileage || 0), Number(b.next_pm_mileage || 0), b.status || 'พร้อมใช้งาน'
  );
  res.json({ id: info.lastInsertRowid });
});

app.put('/api/trucks/:id', (req, res) => {
  const b = req.body;
  db.prepare(`
    UPDATE trucks SET plate_head=?, plate_tail=?, trailer_type=?, brand=?, empty_km_per_liter=?, loaded_km_per_liter=?,
      tax_expiry=?, insurance_expiry=?, current_mileage=?, next_pm_mileage=?, status=?
    WHERE id=?
  `).run(
    b.plate_head, b.plate_tail || '', b.trailer_type || '', b.brand || '',
    Number(b.empty_km_per_liter || 3.5), Number(b.loaded_km_per_liter || 2.4),
    b.tax_expiry || '', b.insurance_expiry || '', Number(b.current_mileage || 0), Number(b.next_pm_mileage || 0), b.status || 'พร้อมใช้งาน',
    req.params.id
  );
  res.json({ ok: true });
});

app.delete('/api/trucks/:id', (req, res) => {
  db.prepare('DELETE FROM trucks WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ---------------- DRIVERS ----------------
app.get('/api/drivers', (req, res) => {
  res.json(db.prepare('SELECT * FROM drivers ORDER BY id DESC').all());
});

function generateDriverDocNo() {
  const ym = new Date().toISOString().slice(0, 7).replace('-', '');
  const prefix = `DRV-${ym}-`;
  const row = db.prepare('SELECT COUNT(*) as c FROM drivers WHERE driver_doc_no LIKE ?').get(`${prefix}%`);
  return `${prefix}${String((row?.c || 0) + 1).padStart(3, '0')}`;
}

function insertDriverRecord(b, defaultStatus = 'พร้อมใช้งาน') {
  const docNo = b.driver_doc_no || generateDriverDocNo();
  const info = db.prepare(`
    INSERT INTO drivers (
      driver_doc_no, assigned_set,
      name, nickname, id_card_no, id_card_expiry, birth_date, blood_type, medical_info,
      phone, line_id, address, registered_address,
      license_type, license_no, license_expiry,
      port_pass_no, port_pass_expiry, health_check_date,
      start_date, base_salary, bank_account, deposit_amount, deposit_target, deposit_monthly,
      emergency_contact, emergency_name_1, emergency_relation_1, emergency_phone_1,
      emergency_name_2, emergency_relation_2, emergency_phone_2,
      guarantor_name, guarantor_id_card, guarantor_phone, guarantor_address, status, notes
    ) VALUES (
      ?, ?,
      ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?,
      ?, ?, ?,
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?,
      ?, ?, ?, ?, ?, ?
    )
  `).run(
    docNo, b.assigned_set || '',
    b.name, b.nickname || '', b.id_card_no || '', b.id_card_expiry || '', b.birth_date || '', b.blood_type || '', b.medical_info || '',
    b.phone || '', b.line_id || '', b.address || '', b.registered_address || '',
    b.license_type || 'ท.3', b.license_no || '', b.license_expiry || '',
    b.port_pass_no || '', b.port_pass_expiry || '', b.health_check_date || '',
    b.start_date || '', Number(b.base_salary || 12000), b.bank_account || '', Number(b.deposit_amount || 0), Number(b.deposit_target || 10000), Number(b.deposit_monthly || 1000),
    b.emergency_contact || '', b.emergency_name_1 || '', b.emergency_relation_1 || '', b.emergency_phone_1 || '',
    b.emergency_name_2 || '', b.emergency_relation_2 || '', b.emergency_phone_2 || '',
    b.guarantor_name || '', b.guarantor_id_card || '', b.guarantor_phone || '', b.guarantor_address || '', b.status || defaultStatus, b.notes || ''
  );
  return { id: info.lastInsertRowid, driver_doc_no: docNo };
}

app.post('/api/drivers', (req, res) => {
  res.json(insertDriverRecord(req.body, 'พร้อมใช้งาน'));
});

app.post('/api/drivers/register', (req, res) => {
  if (!req.body?.name?.trim()) return res.status(400).json({ error: 'กรุณากรอกชื่อ-นามสกุล' });
  const created = insertDriverRecord({ ...req.body, status: 'รอตรวจสอบ / รอจัดชุดรถ' }, 'รอตรวจสอบ / รอจัดชุดรถ');
  res.json(created);
});

app.put('/api/drivers/:id', (req, res) => {
  const b = req.body;
  db.prepare(`
    UPDATE drivers SET
      assigned_set=?,
      name=?, nickname=?, id_card_no=?, id_card_expiry=?, birth_date=?, blood_type=?, medical_info=?,
      phone=?, line_id=?, address=?, registered_address=?,
      license_type=?, license_no=?, license_expiry=?,
      port_pass_no=?, port_pass_expiry=?, health_check_date=?,
      start_date=?, base_salary=?, bank_account=?, deposit_amount=?, deposit_target=?, deposit_monthly=?,
      emergency_contact=?, emergency_name_1=?, emergency_relation_1=?, emergency_phone_1=?,
      emergency_name_2=?, emergency_relation_2=?, emergency_phone_2=?,
      guarantor_name=?, guarantor_id_card=?, guarantor_phone=?, guarantor_address=?, status=?, notes=?
    WHERE id=?
  `).run(
    b.assigned_set || '',
    b.name, b.nickname || '', b.id_card_no || '', b.id_card_expiry || '', b.birth_date || '', b.blood_type || '', b.medical_info || '',
    b.phone || '', b.line_id || '', b.address || '', b.registered_address || '',
    b.license_type || 'ท.3', b.license_no || '', b.license_expiry || '',
    b.port_pass_no || '', b.port_pass_expiry || '', b.health_check_date || '',
    b.start_date || '', Number(b.base_salary || 12000), b.bank_account || '', Number(b.deposit_amount || 0), Number(b.deposit_target || 10000), Number(b.deposit_monthly || 1000),
    b.emergency_contact || '', b.emergency_name_1 || '', b.emergency_relation_1 || '', b.emergency_phone_1 || '',
    b.emergency_name_2 || '', b.emergency_relation_2 || '', b.emergency_phone_2 || '',
    b.guarantor_name || '', b.guarantor_id_card || '', b.guarantor_phone || '', b.guarantor_address || '', b.status || 'พร้อมใช้งาน', b.notes || '',
    req.params.id
  );
  res.json({ ok: true });
});

app.delete('/api/drivers/:id', (req, res) => {
  db.prepare('DELETE FROM drivers WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ---------------- ROUTES ----------------
app.get('/api/routes', (req, res) => {
  res.json(db.prepare('SELECT * FROM routes ORDER BY id DESC').all());
});

app.post('/api/routes', (req, res) => {
  const b = req.body;
  const info = db.prepare(`
    INSERT INTO routes (customer_name, route_name, origin, destination, empty_km, loaded_km, base_freight_price, standard_trip_fee, credit_days)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    b.customer_name, b.route_name, b.origin || '', b.destination || '',
    Number(b.empty_km || 0), Number(b.loaded_km || 0),
    Number(b.base_freight_price || 0), Number(b.standard_trip_fee || 0), Number(b.credit_days || 30)
  );
  res.json({ id: info.lastInsertRowid });
});

app.put('/api/routes/:id', (req, res) => {
  const b = req.body;
  db.prepare(`
    UPDATE routes SET customer_name=?, route_name=?, origin=?, destination=?, empty_km=?, loaded_km=?,
      base_freight_price=?, standard_trip_fee=?, credit_days=?
    WHERE id=?
  `).run(
    b.customer_name, b.route_name, b.origin || '', b.destination || '',
    Number(b.empty_km || 0), Number(b.loaded_km || 0),
    Number(b.base_freight_price || 0), Number(b.standard_trip_fee || 0), Number(b.credit_days || 30),
    req.params.id
  );
  res.json({ ok: true });
});

app.delete('/api/routes/:id', (req, res) => {
  db.prepare('DELETE FROM routes WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ---------------- DRIVER TRIP HISTORY ----------------
function getDriverHistory(driverId, month) {
  const driver = db.prepare('SELECT * FROM drivers WHERE id = ?').get(driverId);
  if (!driver) return null;

  const hasMonth = month && month !== 'all';
  const sql = `
    SELECT j.*, t.plate_head, t.plate_tail,
           (j.driver_trip_fee + j.driver_allowance + j.fuel_bonus_amount) as driver_total_earning
    FROM jobs j
    LEFT JOIN trucks t ON j.truck_id = t.id
    WHERE j.driver_id = ? ${hasMonth ? "AND substr(j.job_date, 1, 7) = ?" : ""}
    ORDER BY j.job_date DESC, j.id DESC
  `;
  const jobs = hasMonth ? db.prepare(sql).all(driverId, month) : db.prepare(sql).all(driverId);

  const totals = jobs.reduce(
    (acc, j) => {
      acc.trip_count += 1;
      if (j.pod_received) acc.pod_done_count += 1;
      else acc.pod_pending_count += 1;
      acc.total_trip_fee += Number(j.driver_trip_fee || 0);
      acc.total_allowance += Number(j.driver_allowance || 0);
      acc.total_fuel_bonus += Number(j.fuel_bonus_amount || 0);
      acc.total_earning += Number(j.driver_total_earning || 0);
      acc.total_km += Number(j.empty_km || 0) + Number(j.loaded_km || 0);
      return acc;
    },
    { trip_count: 0, pod_done_count: 0, pod_pending_count: 0, total_trip_fee: 0, total_allowance: 0, total_fuel_bonus: 0, total_earning: 0, total_km: 0 }
  );

  return { driver, month: hasMonth ? month : 'all', totals, jobs };
}

app.get('/api/drivers/:id/history', (req, res) => {
  const data = getDriverHistory(req.params.id, req.query.month);
  if (!data) return res.status(404).json({ error: 'ไม่พบข้อมูลคนขับ' });
  res.json(data);
});

app.get('/api/export/driver-history/:id', (req, res) => {
  const data = getDriverHistory(req.params.id, req.query.month);
  if (!data) return res.status(404).send('Not found');

  const sheetData = data.jobs.map((j) => ({
    'วันที่': j.job_date,
    'เลขใบงาน': j.job_no,
    'ทะเบียนรถ': j.plate_head || '-',
    'ลูกค้า': j.customer_name,
    'เส้นทาง': j.route_name,
    'เบอร์ตู้': j.container_no || '-',
    'ระยะทางรวม (กม.)': Number(j.empty_km || 0) + Number(j.loaded_km || 0),
    'น้ำมันจริง (ลิตร)': j.actual_fuel_liters,
    'น้ำมันมาตรฐาน (ลิตร)': j.std_fuel_liters,
    'ส่วนต่างน้ำมัน (ลิตร)': j.fuel_diff_liters,
    'ค่าเที่ยว (บาท)': j.driver_trip_fee,
    'ค่าค้างคืน/ค่ารอ (บาท)': j.driver_allowance,
    'โบนัสประหยัดน้ำมัน (บาท)': j.fuel_bonus_amount,
    'รวมรายได้เที่ยวนี้ (บาท)': j.driver_total_earning,
    'เอกสาร POD': j.pod_received ? 'ส่งครบแล้ว' : 'ค้างส่ง POD',
    'หมายเหตุ': j.notes || ''
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sheetData);
  XLSX.utils.book_append_sheet(wb, ws, 'ประวัติเที่ยววิ่ง');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

  const safeMonth = data.month === 'all' ? 'AllTime' : data.month;
  res.setHeader('Content-Disposition', `attachment; filename="Driver_${data.driver.id}_Trips_${safeMonth}.xlsx"`);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buf);
});

// ---------------- FUEL RATES ----------------
app.get('/api/fuel-rates', (req, res) => {
  res.json(db.prepare('SELECT * FROM fuel_rates ORDER BY min_price ASC').all());
});

app.post('/api/fuel-rates', (req, res) => {
  const b = req.body;
  const info = db.prepare(`
    INSERT INTO fuel_rates (min_price, max_price, surcharge_percent, surcharge_flat, note)
    VALUES (?, ?, ?, ?, ?)
  `).run(Number(b.min_price), Number(b.max_price), Number(b.surcharge_percent || 0), Number(b.surcharge_flat || 0), b.note || '');
  res.json({ id: info.lastInsertRowid });
});

app.delete('/api/fuel-rates/:id', (req, res) => {
  db.prepare('DELETE FROM fuel_rates WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ---------------- JOBS / DISPATCH ----------------
app.get('/api/jobs', (req, res) => {
  const month = req.query.month || '';
  const sql = `
    SELECT j.*, t.plate_head, COALESCE(tr.plate_tail, t.plate_tail) as plate_tail,
           d.name as driver_name, s.company_name as subcontractor_name
    FROM jobs j
    LEFT JOIN trucks t ON j.truck_id = t.id
    LEFT JOIN trailers tr ON j.trailer_id = tr.id
    LEFT JOIN drivers d ON j.driver_id = d.id
    LEFT JOIN subcontractors s ON j.subcontractor_id = s.id
    ${month ? "WHERE substr(j.job_date, 1, 7) = ?" : ""}
    ORDER BY j.job_date DESC, j.id DESC
  `;
  const rows = month ? db.prepare(sql).all(month) : db.prepare(sql).all();
  res.json(rows);
});

function isPeriodLocked(dateStr) {
  if (!dateStr || String(dateStr).length < 7) return false;
  const ym = String(dateStr).slice(0, 7);
  return Boolean(db.prepare('SELECT month FROM locked_periods WHERE month = ?').get(ym));
}

function calcWaitingHours(inStr, outStr) {
  if (!inStr || !outStr) return 0;
  const m1 = String(inStr).match(/(\d{1,2}):(\d{2})/);
  const m2 = String(outStr).match(/(\d{1,2}):(\d{2})/);
  if (!m1 || !m2) return 0;
  let diff = (Number(m2[1]) * 60 + Number(m2[2])) - (Number(m1[1]) * 60 + Number(m1[2]));
  if (diff < 0) diff += 1440; // overnight
  return Math.round((diff / 60) * 10) / 10;
}

app.post('/api/jobs', (req, res) => {
  const b = req.body;
  const jobDate = b.job_date || new Date().toISOString().slice(0, 10);
  if (isPeriodLocked(jobDate)) {
    return res.status(403).json({ error: `งวดเดือน ${jobDate.slice(0, 7)} ถูกปิดงบและล็อกไว้แล้ว กรุณาให้เจ้าของ/บัญชีปลดล็อกก่อน` });
  }
  const calc = calculateJobMetrics(b);
  const waitHrs = b.waiting_hours !== undefined && b.waiting_hours !== '' ? Number(b.waiting_hours) : calcWaitingHours(b.gate_in_time, b.gate_out_time);
  const ym = jobDate.slice(0, 7).replace('-', '');
  const count = db.prepare("SELECT COUNT(*) as c FROM jobs WHERE job_no LIKE ?").get(`JOB-${ym}-%`).c;
  const jobNo = b.job_no || `JOB-${ym}-${String(count + 1).padStart(3, '0')}`;

  const info = db.prepare(`
    INSERT INTO jobs (
      job_no, job_date, customer_name, route_id, route_name, container_no, container_size,
      job_type, booking_no, shipping_line, seal_no, pickup_depot, return_depot, appointment_time, cutoff_time, site_contact,
      gate_in_time, gate_out_time, waiting_hours,
      truck_id, trailer_id, driver_id, is_subcontract, subcontractor_id, subcontract_cost,
      empty_km, loaded_km, idle_fuel_allowance, diesel_price,
      base_freight, fuel_surcharge, extra_charge, total_revenue,
      std_fuel_liters, actual_fuel_liters, actual_fuel_cost, fuel_diff_liters,
      fuel_bonus_rate, fuel_bonus_amount, driver_trip_fee, driver_allowance,
      toll_and_port_fee, net_profit, status, pod_received, notes
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?,
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?, ?
    )
  `).run(
    jobNo, jobDate, b.customer_name || '', b.route_id || null, b.route_name || '', b.container_no || '', b.container_size || "40' HQ",
    b.job_type || 'ขาออก (Export)', b.booking_no || '', b.shipping_line || '', b.seal_no || '', b.pickup_depot || '', b.return_depot || '', b.appointment_time || '', b.cutoff_time || '', b.site_contact || '',
    b.gate_in_time || '', b.gate_out_time || '', waitHrs,
    b.truck_id || null, b.trailer_id || null, b.driver_id || null, b.is_subcontract ? 1 : 0, b.subcontractor_id || null, Number(b.subcontract_cost || 0),
    Number(b.empty_km || 0), Number(b.loaded_km || 0), Number(b.idle_fuel_allowance || 0), Number(b.diesel_price || 32.94),
    Number(b.base_freight || 0), calc.fuel_surcharge, Number(b.extra_charge || 0), calc.total_revenue,
    calc.std_fuel_liters, Number(b.actual_fuel_liters || 0), calc.actual_fuel_cost, calc.fuel_diff_liters,
    Number(b.fuel_bonus_rate ?? 5), calc.fuel_bonus_amount, Number(b.driver_trip_fee || 0), Number(b.driver_allowance || 0),
    Number(b.toll_and_port_fee || 0), calc.net_profit, b.status || 'กำลังวิ่ง', b.pod_received ? 1 : 0, b.notes || ''
  );
  res.json({ id: info.lastInsertRowid, job_no: jobNo, ...calc });
});

app.put('/api/jobs/:id', (req, res) => {
  const b = req.body;
  if (isPeriodLocked(b.job_date)) {
    return res.status(403).json({ error: `งวดเดือน ${String(b.job_date).slice(0, 7)} ถูกปิดงบและล็อกไว้แล้ว กรุณาให้เจ้าของ/บัญชีปลดล็อกก่อน` });
  }
  const calc = calculateJobMetrics(b);
  const waitHrs = b.waiting_hours !== undefined && b.waiting_hours !== '' ? Number(b.waiting_hours) : calcWaitingHours(b.gate_in_time, b.gate_out_time);
  db.prepare(`
    UPDATE jobs SET
      job_date=?, customer_name=?, route_id=?, route_name=?, container_no=?, container_size=?,
      job_type=?, booking_no=?, shipping_line=?, seal_no=?, pickup_depot=?, return_depot=?, appointment_time=?, cutoff_time=?, site_contact=?,
      gate_in_time=?, gate_out_time=?, waiting_hours=?,
      truck_id=?, trailer_id=?, driver_id=?, is_subcontract=?, subcontractor_id=?, subcontract_cost=?,
      empty_km=?, loaded_km=?, idle_fuel_allowance=?, diesel_price=?,
      base_freight=?, fuel_surcharge=?, extra_charge=?, total_revenue=?,
      std_fuel_liters=?, actual_fuel_liters=?, actual_fuel_cost=?, fuel_diff_liters=?,
      fuel_bonus_rate=?, fuel_bonus_amount=?, driver_trip_fee=?, driver_allowance=?,
      toll_and_port_fee=?, net_profit=?, status=?, pod_received=?, notes=?
    WHERE id=?
  `).run(
    b.job_date, b.customer_name || '', b.route_id || null, b.route_name || '', b.container_no || '', b.container_size || "40' HQ",
    b.job_type || 'ขาออก (Export)', b.booking_no || '', b.shipping_line || '', b.seal_no || '', b.pickup_depot || '', b.return_depot || '', b.appointment_time || '', b.cutoff_time || '', b.site_contact || '',
    b.gate_in_time || '', b.gate_out_time || '', waitHrs,
    b.truck_id || null, b.trailer_id || null, b.driver_id || null, b.is_subcontract ? 1 : 0, b.subcontractor_id || null, Number(b.subcontract_cost || 0),
    Number(b.empty_km || 0), Number(b.loaded_km || 0), Number(b.idle_fuel_allowance || 0), Number(b.diesel_price || 32.94),
    Number(b.base_freight || 0), calc.fuel_surcharge, Number(b.extra_charge || 0), calc.total_revenue,
    calc.std_fuel_liters, Number(b.actual_fuel_liters || 0), calc.actual_fuel_cost, calc.fuel_diff_liters,
    Number(b.fuel_bonus_rate ?? 5), calc.fuel_bonus_amount, Number(b.driver_trip_fee || 0), Number(b.driver_allowance || 0),
    Number(b.toll_and_port_fee || 0), calc.net_profit, b.status || 'กำลังวิ่ง', b.pod_received ? 1 : 0, b.notes || '',
    req.params.id
  );
  res.json({ ok: true, ...calc });
});

// e-POD / EIR Photo Upload attached directly to Job
app.post('/api/jobs/:id/pod-photo', (req, res) => {
  const { image_base64 } = req.body || {};
  if (!image_base64 || !image_base64.startsWith('data:image/')) {
    return res.status(400).json({ error: 'Invalid image' });
  }
  const match = image_base64.match(/^data:image\/(\w+);base64,(.+)$/);
  if (!match) return res.status(400).json({ error: 'Invalid base64' });
  const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
  const fileName = `pod_${req.params.id}_${Date.now()}.${ext}`;
  fs.writeFileSync(path.join(receiptsDir, fileName), Buffer.from(match[2], 'base64'));
  const url = `/receipts/${fileName}`;
  db.prepare("UPDATE jobs SET pod_image = ?, pod_received = 1, status = 'ปิดงาน' WHERE id = ?").run(url, req.params.id);
  res.json({ ok: true, pod_image: url });
});

app.patch('/api/jobs/:id/pod', (req, res) => {
  const current = db.prepare('SELECT pod_received, status FROM jobs WHERE id = ?').get(req.params.id);
  if (!current) return res.status(404).json({ error: 'Not found' });
  const nextPod = current.pod_received ? 0 : 1;
  const nextStatus = nextPod === 1 ? 'ปิดงาน' : current.status;
  db.prepare('UPDATE jobs SET pod_received = ?, status = ? WHERE id = ?').run(nextPod, nextStatus, req.params.id);
  res.json({ pod_received: nextPod, status: nextStatus });
});

app.patch('/api/jobs/:id/driver-update', (req, res) => {
  const current = db.prepare('SELECT * FROM jobs WHERE id = ?').get(req.params.id);
  if (!current) return res.status(404).json({ error: 'Not found' });

  const updated = {
    ...current,
    status: req.body.status !== undefined ? req.body.status : current.status,
    actual_fuel_liters: req.body.actual_fuel_liters !== undefined ? Number(req.body.actual_fuel_liters) : current.actual_fuel_liters,
    pod_received: req.body.pod_received !== undefined ? (req.body.pod_received ? 1 : 0) : current.pod_received,
    notes: req.body.notes !== undefined ? req.body.notes : current.notes
  };
  const calc = calculateJobMetrics(updated);

  db.prepare(`
    UPDATE jobs SET
      status=?, actual_fuel_liters=?, actual_fuel_cost=?, fuel_diff_liters=?,
      fuel_bonus_amount=?, net_profit=?, pod_received=?, notes=?
    WHERE id=?
  `).run(
    updated.status, updated.actual_fuel_liters, calc.actual_fuel_cost, calc.fuel_diff_liters,
    calc.fuel_bonus_amount, calc.net_profit, updated.pod_received, updated.notes,
    req.params.id
  );
  res.json({ ok: true, status: updated.status, ...calc });
});

app.patch('/api/jobs/:id/cancel', (req, res) => {
  const b = req.body || {};
  const existing = db.prepare('SELECT * FROM jobs WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'ไม่พบใบงานนี้' });
  const reason = String(b.cancel_reason || 'ลูกค้ายกเลิกงาน').trim();
  const dryRunFee = Number(b.dry_run_fee || 0);
  const cancelledBy = String(b.cancelled_by || 'ผู้ใช้งาน');
  const cancelledAt = new Date().toISOString();
  db.prepare(`
    UPDATE jobs
    SET status = 'ยกเลิก',
        cancel_reason = ?,
        cancelled_by = ?,
        cancelled_at = ?,
        dry_run_fee = ?
    WHERE id = ?
  `).run(reason, cancelledBy, cancelledAt, dryRunFee, req.params.id);
  res.json({ ok: true, status: 'ยกเลิก', cancel_reason: reason, dry_run_fee: dryRunFee });
});

app.patch('/api/jobs/:id/restore', (req, res) => {
  const existing = db.prepare('SELECT * FROM jobs WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'ไม่พบใบงานนี้' });
  db.prepare(`
    UPDATE jobs
    SET status = 'กำลังวิ่ง',
        cancel_reason = '',
        cancelled_by = '',
        cancelled_at = ''
    WHERE id = ?
  `).run(req.params.id);
  res.json({ ok: true, status: 'กำลังวิ่ง' });
});

app.delete('/api/jobs/:id', (req, res) => {
  db.prepare('DELETE FROM jobs WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ---------------- PAYROLL ----------------
function computePayroll(month, onlyPod) {
  const drivers = db.prepare('SELECT * FROM drivers ORDER BY id ASC').all();
  return drivers.map((driver) => {
    const podFilter = onlyPod ? 'AND pod_received = 1' : '';
    const stats = db.prepare(`
      SELECT
        COUNT(*) as trip_count,
        COALESCE(SUM(driver_trip_fee), 0) as total_trip_fee,
        COALESCE(SUM(driver_allowance), 0) as total_allowance,
        COALESCE(SUM(fuel_bonus_amount), 0) as total_fuel_bonus,
        COALESCE(SUM(fuel_diff_liters), 0) as net_fuel_diff
      FROM jobs
      WHERE driver_id = ? AND status != 'ยกเลิก' AND substr(job_date, 1, 7) = ? ${podFilter}
    `).get(driver.id, month);

    const pendingPodCount = db.prepare(`
      SELECT COUNT(*) as c FROM jobs
      WHERE driver_id = ? AND substr(job_date, 1, 7) = ? AND pod_received = 0
    `).get(driver.id, month).c;

    const adj = db.prepare(`
      SELECT * FROM payroll_adjustments WHERE month = ? AND driver_id = ?
    `).get(month, driver.id) || {
      diligence_bonus: 0,
      advance_deduction: 0,
      social_security: 750,
      other_deduction: 0,
      note: ''
    };

    const grossIncome =
      Number(driver.base_salary || 0) +
      Number(stats.total_trip_fee || 0) +
      Number(stats.total_allowance || 0) +
      Number(stats.total_fuel_bonus || 0) +
      Number(adj.diligence_bonus || 0);

    const totalDeduction =
      Number(adj.social_security || 0) +
      Number(adj.advance_deduction || 0) +
      Number(adj.other_deduction || 0);

    const netPay = Math.round((grossIncome - totalDeduction) * 100) / 100;

    return {
      driver_id: driver.id,
      driver_name: driver.name,
      bank_account: driver.bank_account,
      base_salary: Number(driver.base_salary || 0),
      trip_count: stats.trip_count,
      pending_pod_count: pendingPodCount,
      total_trip_fee: Number(stats.total_trip_fee || 0),
      total_allowance: Number(stats.total_allowance || 0),
      total_fuel_bonus: Number(stats.total_fuel_bonus || 0),
      net_fuel_diff: Math.round(Number(stats.net_fuel_diff || 0) * 100) / 100,
      diligence_bonus: Number(adj.diligence_bonus || 0),
      advance_deduction: Number(adj.advance_deduction || 0),
      social_security: Number(adj.social_security || 0),
      other_deduction: Number(adj.other_deduction || 0),
      note: adj.note || '',
      gross_income: grossIncome,
      total_deduction: totalDeduction,
      net_pay: netPay
    };
  });
}

app.get('/api/payroll', (req, res) => {
  const month = req.query.month || new Date().toISOString().slice(0, 7);
  const onlyPod = req.query.onlyPod !== '0';
  res.json(computePayroll(month, onlyPod));
});

app.post('/api/payroll/adjustment', (req, res) => {
  const b = req.body;
  db.prepare(`
    INSERT INTO payroll_adjustments (month, driver_id, diligence_bonus, advance_deduction, social_security, other_deduction, note)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(month, driver_id) DO UPDATE SET
      diligence_bonus=excluded.diligence_bonus,
      advance_deduction=excluded.advance_deduction,
      social_security=excluded.social_security,
      other_deduction=excluded.other_deduction,
      note=excluded.note
  `).run(
    b.month, b.driver_id,
    Number(b.diligence_bonus || 0), Number(b.advance_deduction || 0),
    Number(b.social_security || 0), Number(b.other_deduction || 0), b.note || ''
  );
  res.json({ ok: true });
});

// ---------------- MAINTENANCE ----------------
app.get('/api/maintenance', (req, res) => {
  const rows = db.prepare(`
    SELECT m.*, t.plate_head
    FROM maintenance_logs m
    LEFT JOIN trucks t ON m.truck_id = t.id
    ORDER BY m.service_date DESC, m.id DESC
  `).all();
  res.json(rows);
});

app.post('/api/maintenance', (req, res) => {
  const b = req.body;
  const info = db.prepare(`
    INSERT INTO maintenance_logs (truck_id, service_date, category, description, cost, mileage)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(b.truck_id, b.service_date, b.category, b.description || '', Number(b.cost || 0), Number(b.mileage || 0));
  res.json({ id: info.lastInsertRowid });
});

app.delete('/api/maintenance/:id', (req, res) => {
  db.prepare('DELETE FROM maintenance_logs WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ---------------- EXCEL EXPORTS ----------------
app.get('/api/export/jobs', (req, res) => {
  const month = req.query.month || '';
  const sql = `
    SELECT j.*, t.plate_head, d.name as driver_name
    FROM jobs j
    LEFT JOIN trucks t ON j.truck_id = t.id
    LEFT JOIN drivers d ON j.driver_id = d.id
    ${month ? "WHERE substr(j.job_date, 1, 7) = ?" : ""}
    ORDER BY j.job_date ASC
  `;
  const rows = month ? db.prepare(sql).all(month) : db.prepare(sql).all();
  const sheetData = rows.map((r) => ({
    'เลขที่งาน': r.job_no,
    'วันที่': r.job_date,
    'ลูกค้า': r.customer_name,
    'เส้นทาง': r.route_name,
    'เบอร์ตู้': r.container_no,
    'ขนาดตู้': r.container_size,
    'ทะเบียนหัวลาก': r.plate_head || '-',
    'คนขับ': r.driver_name || '-',
    'ระยะทางเปล่า (กม.)': r.empty_km,
    'ระยะทางหนัก (กม.)': r.loaded_km,
    'ราคาน้ำมัน (บาท/ลิตร)': r.diesel_price,
    'ค่าขนส่งฐาน': r.base_freight,
    'ปรับเรทน้ำมัน': r.fuel_surcharge,
    'ค่าใช้จ่ายเพิ่ม (เก็บลูกค้า)': r.extra_charge,
    'รายรับรวม': r.total_revenue,
    'น้ำมันมาตรฐาน (ลิตร)': r.std_fuel_liters,
    'น้ำมันเติมจริง (ลิตร)': r.actual_fuel_liters,
    'ส่วนต่างน้ำมัน (ลิตร)': r.fuel_diff_liters,
    'ค่าน้ำมันจริง (บาท)': r.actual_fuel_cost,
    'โบนัสประหยัดน้ำมัน': r.fuel_bonus_amount,
    'ค่าเที่ยวคนขับ': r.driver_trip_fee,
    'ค่าค้างคืน/รอคิว': r.driver_allowance,
    'ค่าทางด่วน/ผ่านท่า': r.toll_and_port_fee,
    'กำไรสุทธิต่อเที่ยว': r.net_profit,
    'สถานะ': r.status,
    'ส่งเอกสาร POD': r.pod_received ? 'ครบแล้ว' : 'ยังไม่ส่ง'
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sheetData);
  XLSX.utils.book_append_sheet(wb, ws, 'เที่ยววิ่งและกำไร');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

  res.setHeader('Content-Disposition', `attachment; filename="TMS_Jobs_${month || 'All'}.xlsx"`);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buf);
});

app.get('/api/export/payroll', (req, res) => {
  const month = req.query.month || new Date().toISOString().slice(0, 7);
  const onlyPod = req.query.onlyPod !== '0';
  const rows = computePayroll(month, onlyPod);

  const sheetData = rows.map((r) => ({
    'งวดเดือน': month,
    'ชื่อคนขับ': r.driver_name,
    'เลขบัญชี': r.bank_account,
    'จำนวนเที่ยวที่คิดเงิน': r.trip_count,
    'เที่ยวค้างส่ง POD': r.pending_pod_count,
    'เงินเดือนฐาน': r.base_salary,
    'ค่าเที่ยวรวม': r.total_trip_fee,
    'ค่าค้างคืน/ค่ารอ': r.total_allowance,
    'โบนัสประหยัดน้ำมัน': r.total_fuel_bonus,
    'เบี้ยขยัน': r.diligence_bonus,
    'รวมรายรับ': r.gross_income,
    'หักประกันสังคม': r.social_security,
    'หักเบิกล่วงหน้า': r.advance_deduction,
    'หักอื่นๆ/ค่าน้ำมันเกิน': r.other_deduction,
    'รวมรายการหัก': r.total_deduction,
    'ยอดโอนสุทธิ (บาท)': r.net_pay,
    'หมายเหตุ': r.note
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sheetData);
  XLSX.utils.book_append_sheet(wb, ws, 'สรุปเงินเดือนคนขับ');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

  res.setHeader('Content-Disposition', `attachment; filename="TMS_Payroll_${month}.xlsx"`);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buf);
});

// ---------------- LOCATION & DRIVING DISTANCE ----------------
function extractCoordsFromText(text) {
  if (!text) return null;
  const s = decodeURIComponent(String(text).trim());

  // 1. Direct "lat, lng" (e.g. 13.0827, 100.8834)
  const direct = s.match(/^\s*(-?\d{1,2}\.\d+)\s*[, ]\s*(-?\d{1,3}\.\d+)\s*$/);
  if (direct) return { lat: parseFloat(direct[1]), lng: parseFloat(direct[2]) };

  // 2. Google Maps !3dLAT!4dLNG (most accurate pin location)
  const pin3d = s.match(/!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/);
  if (pin3d) return { lat: parseFloat(pin3d[1]), lng: parseFloat(pin3d[2]) };

  // 3. Google Maps ?q=lat,lng or ll=lat,lng or /search/lat,lng
  const qParam = s.match(/(?:[?&](?:q|ll|query)=|\/search\/)(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/);
  if (qParam) return { lat: parseFloat(qParam[1]), lng: parseFloat(qParam[2]) };

  // 4. Google Maps @lat,lng,zoom
  const atParam = s.match(/@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/);
  if (atParam) return { lat: parseFloat(atParam[1]), lng: parseFloat(atParam[2]) };

  return null;
}

async function resolveLocation(input) {
  const raw = String(input || '').trim();
  if (!raw) throw new Error('กรุณากรอกตำแหน่งหรือลิงก์โลเคชั่น');

  // Check if direct coords or already contains coords in URL
  let coords = extractCoordsFromText(raw);
  if (coords) {
    return { ...coords, label: raw.startsWith('http') ? `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}` : raw };
  }

  // If it's a shortened Google Maps link (e.g. maps.app.goo.gl / goo.gl), follow redirect
  if (/^https?:\/\//i.test(raw)) {
    const resp = await fetch(raw, {
      redirect: 'follow',
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; TruckTMS/1.0)' }
    });
    coords = extractCoordsFromText(resp.url);
    if (coords) {
      return { ...coords, label: `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}` };
    }
    const html = await resp.text();
    coords = extractCoordsFromText(html);
    if (coords) {
      return { ...coords, label: `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}` };
    }
    throw new Error(`ไม่พบพิกัดจากลิงก์: ${raw} (ลองก็อปปี้พิกัด Lat, Lng จาก Google Maps มาวางแทน)`);
  }

  // Otherwise geocode place name using OpenStreetMap Nominatim (Thailand)
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=th&q=${encodeURIComponent(raw)}`;
  const geoRes = await fetch(url, {
    headers: { 'User-Agent': 'TruckTMS/1.0 (local-app)', 'Accept-Language': 'th,en' }
  });
  const list = await geoRes.json();
  if (!list || list.length === 0) {
    throw new Error(`หาสถานที่ "${raw}" ไม่พบ ลองระบุชื่อจังหวัดเพิ่ม หรือวางลิงก์/พิกัด Google Maps`);
  }
  return {
    lat: parseFloat(list[0].lat),
    lng: parseFloat(list[0].lon),
    label: list[0].display_name.split(',').slice(0, 3).join(', ')
  };
}

function haversineKm(a, b) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

async function getDrivingSegment(from, to) {
  try {
    const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=false`;
    const r = await fetch(osrmUrl, { signal: AbortSignal.timeout(8000) });
    const data = await r.json();
    if (data.code === 'Ok' && data.routes?.[0]) {
      return {
        km: Math.round((data.routes[0].distance / 1000) * 10) / 10,
        minutes: Math.round(data.routes[0].duration / 60),
        source: 'OSRM (ระยะทางถนนจริง)'
      };
    }
  } catch {
    // Fallback below
  }
  const estKm = Math.round(haversineKm(from, to) * 1.25 * 10) / 10;
  return {
    km: estKm,
    minutes: Math.round((estKm / 55) * 60),
    source: 'ประมาณการจากพิกัด (x1.25)'
  };
}

app.post('/api/location/route', async (req, res) => {
  try {
    const { pickup, origin, destination, returnPoint } = req.body;
    const origLoc = await resolveLocation(origin);
    const destLoc = await resolveLocation(destination);

    // Loaded leg: origin -> destination
    const loadedLeg = await getDrivingSegment(origLoc, destLoc);

    // Optional empty pickup leg: yard/depot -> origin
    let emptyPickupLeg = { km: 0, minutes: 0, source: '' };
    let pickupLoc = null;
    if (pickup && String(pickup).trim()) {
      pickupLoc = await resolveLocation(pickup);
      emptyPickupLeg = await getDrivingSegment(pickupLoc, origLoc);
    }

    // Optional return leg: destination -> returnPoint
    let returnLeg = { km: 0, minutes: 0, source: '' };
    let returnLoc = null;
    if (returnPoint && String(returnPoint).trim()) {
      returnLoc = await resolveLocation(returnPoint);
      returnLeg = await getDrivingSegment(destLoc, returnLoc);
    }

    res.json({
      pickupLoc,
      origLoc,
      destLoc,
      returnLoc,
      loadedLeg,
      emptyPickupLeg,
      returnLeg
    });
  } catch (err) {
    res.status(400).json({ error: err.message || 'ไม่สามารถคำนวณระยะทางได้' });
  }
});

// ---------------- COMPANY PROFILE & CUSTOMERS ----------------
app.get('/api/company', (req, res) => {
  const row = db.prepare('SELECT * FROM company_profile WHERE id = 1').get();
  res.json(row || {});
});

app.put('/api/company', (req, res) => {
  const b = req.body;
  db.prepare(`
    UPDATE company_profile SET company_name=?, branch=?, tax_id=?, address=?, phone=?, email=?, bank_info=?
    WHERE id = 1
  `).run(b.company_name || '', b.branch || 'สำนักงานใหญ่', b.tax_id || '', b.address || '', b.phone || '', b.email || '', b.bank_info || '');
  res.json({ ok: true });
});

app.get('/api/customers', (req, res) => {
  res.json(db.prepare('SELECT * FROM customers ORDER BY name ASC').all());
});

app.post('/api/customers', (req, res) => {
  const b = req.body;
  const info = db.prepare(`
    INSERT INTO customers (name, tax_id, branch, address, phone, credit_days)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(name) DO UPDATE SET
      tax_id=excluded.tax_id, branch=excluded.branch, address=excluded.address, phone=excluded.phone, credit_days=excluded.credit_days
  `).run(b.name, b.tax_id || '', b.branch || 'สำนักงานใหญ่', b.address || '', b.phone || '', Number(b.credit_days || 30));
  res.json({ id: info.lastInsertRowid });
});

app.delete('/api/customers/:id', (req, res) => {
  db.prepare('DELETE FROM customers WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ---------------- BILLING, RECEIPT & TAX ARCHIVE ----------------
function generateDocNo(docType, issueDate) {
  const ym = (issueDate || new Date().toISOString().slice(0, 10)).slice(0, 7).replace('-', '');
  const prefix = `${docType}-${ym}-`;
  const row = db.prepare('SELECT COUNT(*) as c FROM documents WHERE doc_no LIKE ?').get(`${prefix}%`);
  return `${prefix}${String((row?.c || 0) + 1).padStart(3, '0')}`;
}

app.get('/api/jobs/unbilled', (req, res) => {
  const rows = db.prepare(`
    SELECT j.*, t.plate_head, d.name as driver_name
    FROM jobs j
    LEFT JOIN trucks t ON j.truck_id = t.id
    LEFT JOIN drivers d ON j.driver_id = d.id
    WHERE j.billing_doc_id IS NULL
    ORDER BY j.customer_name ASC, j.job_date DESC
  `).all();
  res.json(rows);
});

app.get('/api/documents', (req, res) => {
  const { month, doc_type } = req.query;
  const conds = [];
  const params = [];
  if (month && month !== 'all') {
    conds.push('substr(issue_date, 1, 7) = ?');
    params.push(month);
  }
  if (doc_type && doc_type !== 'all') {
    conds.push('doc_type = ?');
    params.push(doc_type);
  }
  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
  const rows = db.prepare(`SELECT * FROM documents ${where} ORDER BY issue_date DESC, id DESC`).all(...params);
  res.json(rows.map((r) => ({
    ...r,
    company_snapshot: JSON.parse(r.company_snapshot || '{}'),
    items: JSON.parse(r.items_json || '[]')
  })));
});

app.post('/api/documents', (req, res) => {
  const b = req.body;
  const docType = b.doc_type === 'RC' ? 'RC' : 'BN';
  const issueDate = b.issue_date || new Date().toISOString().slice(0, 10);
  const dueDate = b.due_date || issueDate;
  const docNo = generateDocNo(docType, issueDate);

  const company = db.prepare('SELECT * FROM company_profile WHERE id = 1').get() || {};
  const cust = db.prepare('SELECT * FROM customers WHERE name = ?').get(b.customer_name) || {};

  const items = Array.isArray(b.items) ? b.items : [];
  const subtotal = Math.round(items.reduce((s, it) => s + Number(it.amount || 0), 0) * 100) / 100;
  const vatRate = Number(b.vat_rate ?? 0);
  const vatAmount = Math.round((subtotal * (vatRate / 100)) * 100) / 100;
  const grandTotal = Math.round((subtotal + vatAmount) * 100) / 100;
  const whtRate = Number(b.wht_rate ?? 1);
  const whtAmount = subtotal >= 1000 ? Math.round((subtotal * (whtRate / 100)) * 100) / 100 : 0;
  const reimbursableAmt = Math.round(Number(b.reimbursable_amount || 0) * 100) / 100;
  const reimbursableNote = b.reimbursable_note || '';
  const netReceivable = Math.round((grandTotal - whtAmount + reimbursableAmt) * 100) / 100;

  const status = docType === 'RC' ? 'รับเงินแล้ว' : 'รอชำระ';
  const paidDate = docType === 'RC' ? issueDate : '';

  const info = db.prepare(`
    INSERT INTO documents (
      doc_type, doc_no, issue_date, due_date,
      customer_name, customer_tax_id, customer_branch, customer_address,
      company_snapshot, items_json,
      subtotal, vat_rate, vat_amount, grand_total,
      wht_rate, wht_amount, reimbursable_amount, reimbursable_note, net_receivable,
      status, paid_date, payment_method, wht_cert_received, wht_cert_no, ref_doc_no, notes
    ) VALUES (
      ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?
    )
  `).run(
    docType, docNo, issueDate, dueDate,
    b.customer_name, b.customer_tax_id || cust.tax_id || '', b.customer_branch || cust.branch || 'สำนักงานใหญ่', b.customer_address || cust.address || '',
    JSON.stringify(company), JSON.stringify(items),
    subtotal, vatRate, vatAmount, grandTotal,
    whtRate, whtAmount, reimbursableAmt, reimbursableNote, netReceivable,
    status, paidDate, b.payment_method || 'โอนเข้าบัญชีธนาคาร',
    b.wht_cert_received ? 1 : 0, b.wht_cert_no || '', b.ref_doc_no || '', b.notes || ''
  );

  const newDocId = info.lastInsertRowid;
  // Lock selected jobs so they cannot be double-billed
  if (Array.isArray(b.job_ids) && b.job_ids.length > 0) {
    const stmt = db.prepare('UPDATE jobs SET billing_doc_id = ? WHERE id = ?');
    for (const jid of b.job_ids) {
      stmt.run(newDocId, jid);
    }
  }

  res.json({ id: newDocId, doc_no: docNo, net_receivable: netReceivable });
});

// Convert Billing Note (BN) -> Paid + Auto-issue Official Receipt (RC)
app.post('/api/documents/:id/issue-receipt', (req, res) => {
  const bn = db.prepare('SELECT * FROM documents WHERE id = ?').get(req.params.id);
  if (!bn) return res.status(404).json({ error: 'ไม่พบเอกสาร' });
  if (bn.status === 'ยกเลิก') return res.status(400).json({ error: 'เอกสารถูกยกเลิกแล้ว' });

  const paidDate = req.body.paid_date || new Date().toISOString().slice(0, 10);
  const paymentMethod = req.body.payment_method || 'โอนเข้าบัญชีธนาคาร';
  const whtCertReceived = req.body.wht_cert_received ? 1 : 0;
  const whtCertNo = req.body.wht_cert_no || '';

  // Mark BN as paid
  db.prepare(`
    UPDATE documents SET status = 'รับเงินแล้ว', paid_date = ?, payment_method = ?, wht_cert_received = ?, wht_cert_no = ?
    WHERE id = ?
  `).run(paidDate, paymentMethod, whtCertReceived, whtCertNo, bn.id);

  // Issue linked Receipt (RC)
  const rcNo = generateDocNo('RC', paidDate);
  const info = db.prepare(`
    INSERT INTO documents (
      doc_type, doc_no, issue_date, due_date,
      customer_name, customer_tax_id, customer_branch, customer_address,
      company_snapshot, items_json,
      subtotal, vat_rate, vat_amount, grand_total,
      wht_rate, wht_amount, reimbursable_amount, reimbursable_note, net_receivable,
      status, paid_date, payment_method, wht_cert_received, wht_cert_no, ref_doc_no, notes
    ) VALUES (
      'RC', ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      'รับเงินแล้ว', ?, ?, ?, ?, ?, ?
    )
  `).run(
    rcNo, paidDate, paidDate,
    bn.customer_name, bn.customer_tax_id, bn.customer_branch, bn.customer_address,
    bn.company_snapshot, bn.items_json,
    bn.subtotal, bn.vat_rate, bn.vat_amount, bn.grand_total,
    bn.wht_rate, bn.wht_amount, bn.reimbursable_amount || 0, bn.reimbursable_note || '', bn.net_receivable,
    paidDate, paymentMethod, whtCertReceived, whtCertNo, bn.doc_no, bn.notes
  );

  res.json({ id: info.lastInsertRowid, doc_no: rcNo });
});

app.patch('/api/documents/:id/tax-cert', (req, res) => {
  const b = req.body;
  db.prepare(`
    UPDATE documents SET wht_cert_received = ?, wht_cert_no = ?
    WHERE id = ?
  `).run(b.wht_cert_received ? 1 : 0, b.wht_cert_no || '', req.params.id);
  res.json({ ok: true });
});

// Accounting-compliant VOID (never delete document number!)
app.patch('/api/documents/:id/void', (req, res) => {
  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(req.params.id);
  if (!doc) return res.status(404).json({ error: 'Not found' });
  db.prepare("UPDATE documents SET status = 'ยกเลิก' WHERE id = ?").run(req.params.id);
  // Release jobs so they can be re-billed if needed
  db.prepare('UPDATE jobs SET billing_doc_id = NULL WHERE billing_doc_id = ?').run(req.params.id);
  res.json({ ok: true });
});

// Export Tax & Accounting Report for Thai Revenue Department (กรมสรรพากร)
app.get('/api/export/tax-report', (req, res) => {
  const year = req.query.year || new Date().toISOString().slice(0, 4);
  const docs = db.prepare(`
    SELECT * FROM documents
    WHERE substr(issue_date, 1, 4) = ?
    ORDER BY issue_date ASC, id ASC
  `).all(year);

  const revenueSheet = docs.map((d) => ({
    'ประเภทเอกสาร': d.doc_type === 'RC' ? 'ใบเสร็จรับเงิน' : 'ใบวางบิล/ใบแจ้งหนี้',
    'เลขที่เอกสาร': d.doc_no,
    'อ้างอิงเอกสาร': d.ref_doc_no || '-',
    'วันที่ออก': d.issue_date,
    'ครบกำหนด': d.due_date,
    'ชื่อลูกค้า': d.customer_name,
    'เลขผู้เสียภาษีลูกค้า': d.customer_tax_id || '-',
    'ยอดก่อนภาษี': d.subtotal,
    'VAT (%)': d.vat_rate === 0 ? 'ยกเว้น VAT' : `${d.vat_rate}%`,
    'ภาษีมูลค่าเพิ่ม': d.vat_amount,
    'ยอดรวมทั้งสิ้น': d.grand_total,
    'หัก ณ ที่จ่าย (%)': `${d.wht_rate}%`,
    'ยอดถูกหัก ณ ที่จ่าย (บาท)': d.wht_amount,
    'ยอดรับเงินสุทธิ (บาท)': d.net_receivable,
    'สถานะ': d.status,
    'วันที่รับเงิน': d.paid_date || '-',
    'รับใบ 50 ทวิแล้ว': d.wht_cert_received ? 'ได้รับแล้ว' : 'ยังไม่ได้รับ',
    'เลขที่ใบ 50 ทวิ': d.wht_cert_no || '-'
  }));

  const whtSheet = docs
    .filter((d) => d.doc_type === 'RC' && d.status !== 'ยกเลิก' && Number(d.wht_amount) > 0)
    .map((d) => ({
      'วันที่รับเงิน': d.paid_date || d.issue_date,
      'เลขที่ใบเสร็จ': d.doc_no,
      'ผู้หักภาษี (ลูกค้า)': d.customer_name,
      'เลขผู้เสียภาษี 13 หลัก': d.customer_tax_id || '-',
      'ประเภทเงินได้': 'ค่าขนส่งสินค้าในประเทศ (ม.40(8))',
      'ยอดเงินได้ก่อนภาษี': d.subtotal,
      'อัตราหัก (%)': `${d.wht_rate}%`,
      'ภาษีถูกหัก ณ ที่จ่าย (เครดิตภาษี)': d.wht_amount,
      'สถานะใบ 50 ทวิ': d.wht_cert_received ? 'มีตัวจริงครบ' : 'ต้องตามใบ 50 ทวิ',
      'เลขที่ 50 ทวิ': d.wht_cert_no || '-'
    }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(revenueSheet), 'ทะเบียนเอกสารและรายรับ');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(whtSheet.length ? whtSheet : [{ 'หมายเหตุ': 'ยังไม่มีใบเสร็จรับเงินที่ถูกหัก ณ ที่จ่ายในปีนี้' }]), 'สรุป50ทวิ_ยื่นสรรพากร');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

  res.setHeader('Content-Disposition', `attachment; filename="TMS_Tax_Report_${year}.xlsx"`);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buf);
});

// 1-Click Database Backup Download
app.get('/api/backup/db', (req, res) => {
  const dbFile = path.join(__dirname, '..', 'data', 'tms.db');
  const dateTag = new Date().toISOString().slice(0, 10);
  const buf = fs.readFileSync(dbFile);
  res.setHeader('Content-Disposition', `attachment; filename="TruckTMS_Backup_${dateTag}.db"`);
  res.setHeader('Content-Type', 'application/octet-stream');
  res.send(buf);
});

// ---------------- DRIVER KPI & INCIDENT LOGS ----------------
function computeDriverKPI(month) {
  const hasMonth = month && month !== 'all';
  const drivers = db.prepare('SELECT * FROM drivers ORDER BY id ASC').all();

  return drivers.map((d) => {
    const jobStats = db.prepare(`
      SELECT
        COUNT(*) as trips,
        COALESCE(SUM(empty_km + loaded_km), 0) as total_km,
        COALESCE(SUM(total_revenue), 0) as revenue_generated,
        COALESCE(SUM(net_profit), 0) as profit_generated,
        COALESCE(SUM(fuel_diff_liters), 0) as net_fuel_diff,
        COALESCE(SUM(CASE WHEN fuel_diff_liters < -1 THEN ABS(fuel_diff_liters) ELSE 0 END), 0) as over_fuel_liters,
        COALESCE(SUM(CASE WHEN pod_received = 1 THEN 1 ELSE 0 END), 0) as pod_done
      FROM jobs
      WHERE driver_id = ? ${hasMonth ? "AND substr(job_date, 1, 7) = ?" : ""}
    `).get(...(hasMonth ? [d.id, month] : [d.id]));

    const handoverRows = db.prepare(`
      SELECT equipment_check_json, deduct_amount
      FROM truck_handovers
      WHERE driver_id = ? ${hasMonth ? "AND substr(handover_date, 1, 7) = ?" : ""}
    `).all(...(hasMonth ? [d.id, month] : [d.id]));

    let equipIssues = 0;
    for (const h of handoverRows) {
      const list = JSON.parse(h.equipment_check_json || '[]');
      equipIssues += list.filter((e) => e.status === 'ชำรุด' || e.status === 'สูญหาย').length;
    }

    const incidentRows = db.prepare(`
      SELECT * FROM driver_incidents
      WHERE driver_id = ? ${hasMonth ? "AND substr(incident_date, 1, 7) = ?" : ""}
      ORDER BY incident_date DESC, id DESC
    `).all(...(hasMonth ? [d.id, month] : [d.id]));

    const incidentDelta = incidentRows.reduce((s, r) => s + Number(r.score_delta || 0), 0);

    // 1. Fuel Score (max 30)
    const fuelScore = Math.max(0, Math.min(30, Math.round(30 - Number(jobStats.over_fuel_liters || 0) * 1.0)));

    // 2. POD & Delivery Discipline Score (max 25)
    const podRate = jobStats.trips > 0 ? Math.round((jobStats.pod_done / jobStats.trips) * 100) : 100;
    const podScore = Math.round((podRate / 100) * 25);

    // 3. Equipment & Truck Care Score (max 20)
    const equipScore = Math.max(0, 20 - equipIssues * 5);

    // 4. Safety & GPS Discipline Score (base 25, adjusted by incidents/praise, capped 0..25)
    const safetyScore = Math.max(0, Math.min(25, 25 + incidentDelta));

    const totalScore = Math.max(0, Math.min(100, fuelScore + podScore + equipScore + safetyScore));
    const grade = totalScore >= 85 ? 'A' : totalScore >= 70 ? 'B' : totalScore >= 55 ? 'C' : 'D';
    const recommendation =
      grade === 'A' ? 'ดีเยี่ยม (แนะนำจ่ายเบี้ยขยัน/โบนัสเต็ม)' :
      grade === 'B' ? 'ดี (ผ่านเกณฑ์มาตรฐาน)' :
      grade === 'C' ? 'พอใช้ (ควรตักเตือนเรื่องน้ำมัน/เอกสาร)' : 'ต้องปรับปรุงด่วน (เรียกพบหัวหน้างาน)';

    return {
      driver_id: d.id,
      driver_name: d.name,
      nickname: d.nickname || '',
      trips: jobStats.trips,
      total_km: Math.round(jobStats.total_km),
      revenue_generated: jobStats.revenue_generated,
      profit_generated: jobStats.profit_generated,
      net_fuel_diff: Math.round(jobStats.net_fuel_diff * 10) / 10,
      pod_rate: podRate,
      equip_issues: equipIssues,
      incident_count: incidentRows.length,
      fuel_score: fuelScore,
      pod_score: podScore,
      equip_score: equipScore,
      safety_score: safetyScore,
      total_score: totalScore,
      grade,
      recommendation
    };
  }).sort((a, b) => b.total_score - a.total_score || b.trips - a.trips);
}

app.get('/api/kpi/drivers', (req, res) => {
  const month = req.query.month || 'all';
  res.json(computeDriverKPI(month));
});

app.get('/api/incidents', (req, res) => {
  const rows = db.prepare(`
    SELECT i.*, d.name as driver_name, d.id_card_no as driver_id_card, d.license_no as driver_license_no, d.phone as driver_phone
    FROM driver_incidents i
    LEFT JOIN drivers d ON i.driver_id = d.id
    ORDER BY i.incident_date DESC, i.id DESC
    LIMIT 200
  `).all();
  res.json(rows);
});

app.post('/api/incidents', (req, res) => {
  const b = req.body;
  const incDate = b.incident_date || new Date().toISOString().slice(0, 10);
  const level = b.warning_level || 'บันทึกพฤติกรรม / ตักเตือนด้วยวาจา';
  let docNo = '';
  if (level.includes('หนังสือตักเตือน') || level.includes('พักงาน') || level.includes('เลิกจ้าง')) {
    const ym = incDate.slice(0, 7).replace('-', '');
    const cnt = db.prepare("SELECT COUNT(*) as c FROM driver_incidents WHERE warning_doc_no LIKE ?").get(`WRN-${ym}-%`).c;
    docNo = `WRN-${ym}-${String(cnt + 1).padStart(3, '0')}`;
  }
  const info = db.prepare(`
    INSERT INTO driver_incidents (driver_id, incident_date, category, score_delta, description, warning_level, warning_doc_no, location, rule_violated, signed_status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    b.driver_id, incDate, b.category, Number(b.score_delta || 0), b.description || '',
    level, docNo, b.location || '', b.rule_violated || '',
    Number(b.score_delta || 0) >= 0 ? 'บันทึกชมเชย' : 'รอลงนามรับทราบ'
  );
  res.json({ id: info.lastInsertRowid, warning_doc_no: docNo });
});

app.patch('/api/incidents/:id/sign', (req, res) => {
  db.prepare('UPDATE driver_incidents SET signed_status = ? WHERE id = ?')
    .run(req.body.signed_status || 'ลงนามรับทราบแล้ว', req.params.id);
  res.json({ ok: true });
});

app.delete('/api/incidents/:id', (req, res) => {
  db.prepare('DELETE FROM driver_incidents WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

app.get('/api/export/kpi', (req, res) => {
  const month = req.query.month || 'all';
  const rows = computeDriverKPI(month);
  const sheetData = rows.map((r, i) => ({
    'อันดับ': i + 1,
    'ชื่อพนักงานขับรถ': r.driver_name,
    'จำนวนเที่ยว': r.trips,
    'ระยะทางรวม (กม.)': r.total_km,
    'รายรับที่ทำได้ (บาท)': r.revenue_generated,
    'ส่วนต่างน้ำมันสะสม (ลิตร)': r.net_fuel_diff,
    'อัตรา POD ครบ (%)': `${r.pod_rate}%`,
    'คะแนนคุมน้ำมัน (30)': r.fuel_score,
    'คะแนน POD/ตรงเวลา (25)': r.pod_score,
    'คะแนนดูแลอุปกรณ์ (20)': r.equip_score,
    'คะแนนความปลอดภัย/GPS (25)': r.safety_score,
    'คะแนนรวม (100)': r.total_score,
    'เกรด': r.grade,
    'ข้อเสนอแนะ': r.recommendation
  }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sheetData), 'KPIคนขับ');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

  res.setHeader('Content-Disposition', `attachment; filename="TMS_Driver_KPI_${month}.xlsx"`);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buf);
});

// ---------------- SALES CRM & CUSTOMER PIPELINE ----------------
app.get('/api/sales-leads', (req, res) => {
  res.json(db.prepare('SELECT * FROM sales_leads ORDER BY id DESC').all());
});

app.post('/api/sales-leads', (req, res) => {
  const b = req.body;
  const info = db.prepare(`
    INSERT INTO sales_leads (
      company_name, customer_type, contact_name, contact_phone, contact_line, sales_owner,
      route_interest, container_type, est_trips_per_month, quoted_price, commission_pct,
      stage, next_followup_date, special_requirements, last_note
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    b.company_name, b.customer_type || 'โรงงานในนิคมฯ', b.contact_name || '', b.contact_phone || '', b.contact_line || '', b.sales_owner || 'เซลล์หลัก',
    b.route_interest || '', b.container_type || "40' HQ", Number(b.est_trips_per_month || 10), Number(b.quoted_price || 0), Number(b.commission_pct ?? 2),
    b.stage || 'ลูกค้าใหม่ (Lead)', b.next_followup_date || '', b.special_requirements || '', b.last_note || ''
  );
  res.json({ id: info.lastInsertRowid });
});

app.put('/api/sales-leads/:id', (req, res) => {
  const b = req.body;
  db.prepare(`
    UPDATE sales_leads SET
      company_name=?, customer_type=?, contact_name=?, contact_phone=?, contact_line=?, sales_owner=?,
      route_interest=?, container_type=?, est_trips_per_month=?, quoted_price=?, commission_pct=?,
      stage=?, next_followup_date=?, special_requirements=?, last_note=?
    WHERE id=?
  `).run(
    b.company_name, b.customer_type || 'โรงงานในนิคมฯ', b.contact_name || '', b.contact_phone || '', b.contact_line || '', b.sales_owner || 'เซลล์หลัก',
    b.route_interest || '', b.container_type || "40' HQ", Number(b.est_trips_per_month || 10), Number(b.quoted_price || 0), Number(b.commission_pct ?? 2),
    b.stage || 'ลูกค้าใหม่ (Lead)', b.next_followup_date || '', b.special_requirements || '', b.last_note || '',
    req.params.id
  );
  res.json({ ok: true });
});

// 1-Click: Won Deal -> Auto-create Customer & Standard Route for Dispatcher!
app.post('/api/sales-leads/:id/convert', (req, res) => {
  const lead = db.prepare('SELECT * FROM sales_leads WHERE id = ?').get(req.params.id);
  if (!lead) return res.status(404).json({ error: 'Not found' });

  db.prepare(`
    INSERT OR IGNORE INTO customers (name, phone, credit_days)
    VALUES (?, ?, 30)
  `).run(lead.company_name, lead.contact_phone || '');

  const routeInfo = db.prepare(`
    INSERT INTO routes (customer_name, route_name, origin, destination, empty_km, loaded_km, base_freight_price, standard_trip_fee, credit_days)
    VALUES (?, ?, ?, ?, 80, 80, ?, 1000, 30)
  `).run(lead.company_name, lead.route_interest || 'เส้นทางใหม่', 'ต้นทาง', 'ปลายทาง', Number(lead.quoted_price || 0));

  db.prepare("UPDATE sales_leads SET stage = 'ปิดดีลได้งาน (Won)', converted_route_id = ? WHERE id = ?")
    .run(routeInfo.lastInsertRowid, lead.id);

  res.json({ ok: true, route_id: routeInfo.lastInsertRowid });
});

app.delete('/api/sales-leads/:id', (req, res) => {
  db.prepare('DELETE FROM sales_leads WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ---------------- DOCUMENT CHECKLIST & BOOKING TRACKER ----------------
app.get('/api/doc-checklists', (req, res) => {
  const rows = db.prepare('SELECT * FROM doc_checklists ORDER BY id DESC').all();
  res.json(rows.map((r) => ({ ...r, docs: JSON.parse(r.docs_json || '[]') })));
});

app.post('/api/doc-checklists', (req, res) => {
  const b = req.body;
  const ym = new Date().toISOString().slice(0, 7).replace('-', '');
  const cnt = db.prepare('SELECT COUNT(*) as c FROM doc_checklists WHERE ref_no LIKE ?').get(`DOC-${ym}-%`).c;
  const refNo = b.ref_no || `DOC-${ym}-${String(cnt + 1).padStart(3, '0')}`;

  const info = db.prepare(`
    INSERT INTO doc_checklists (
      ref_no, customer_name, freight_mode, shipping_line, booking_or_bl,
      vessel_or_flight, etd_eta, cutoff_or_freetime, docs_json, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    refNo, b.customer_name, b.freight_mode || 'ส่งออกทางเรือ (Sea Export)', b.shipping_line || '', b.booking_or_bl || '',
    b.vessel_or_flight || '', b.etd_eta || '', b.cutoff_or_freetime || '', JSON.stringify(b.docs || []), b.notes || ''
  );
  res.json({ id: info.lastInsertRowid, ref_no: refNo });
});

app.put('/api/doc-checklists/:id', (req, res) => {
  const b = req.body;
  db.prepare(`
    UPDATE doc_checklists SET
      customer_name=?, freight_mode=?, shipping_line=?, booking_or_bl=?,
      vessel_or_flight=?, etd_eta=?, cutoff_or_freetime=?, docs_json=?, notes=?
    WHERE id=?
  `).run(
    b.customer_name, b.freight_mode || 'ส่งออกทางเรือ (Sea Export)', b.shipping_line || '', b.booking_or_bl || '',
    b.vessel_or_flight || '', b.etd_eta || '', b.cutoff_or_freetime || '', JSON.stringify(b.docs || []), b.notes || '',
    req.params.id
  );
  res.json({ ok: true });
});

app.delete('/api/doc-checklists/:id', (req, res) => {
  db.prepare('DELETE FROM doc_checklists WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ---------------- SMART ALERTS POPUP API ----------------
function diffDaysFromToday(dateStr) {
  if (!dateStr) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dateStr + 'T00:00:00');
  if (isNaN(target.getTime())) return null;
  return Math.round((target - today) / 86400000);
}

app.get('/api/alerts', (req, res) => {
  const role = String(req.query.role || 'admin');

  const overdueBills = [];
  if (role === 'admin' || role === 'accounting') {
    const bnRows = db.prepare("SELECT * FROM documents WHERE doc_type = 'BN' AND status = 'รอชำระ' AND due_date != ''").all();
    for (const b of bnRows) {
      const daysLeft = diffDaysFromToday(b.due_date);
      if (daysLeft !== null && daysLeft <= 7) {
        overdueBills.push({
          id: b.id,
          doc_no: b.doc_no,
          customer_name: b.customer_name,
          due_date: b.due_date,
          net_receivable: b.net_receivable,
          days_left: daysLeft,
          is_overdue: daysLeft < 0
        });
      }
    }
    overdueBills.sort((a, b) => a.days_left - b.days_left);
  }

  const truckDocs = [];
  if (role === 'admin' || role === 'dispatcher') {
    const trucks = db.prepare('SELECT id, plate_head, tax_expiry, insurance_expiry, current_mileage, next_pm_mileage FROM trucks').all();
    for (const t of trucks) {
      const taxDays = diffDaysFromToday(t.tax_expiry);
      if (taxDays !== null && taxDays <= 45) {
        truckDocs.push({ id: `tax-${t.id}`, plate_head: t.plate_head, doc_label: 'ภาษีรถ / พรบ.', expiry_date: t.tax_expiry, days_left: taxDays });
      }
      const insDays = diffDaysFromToday(t.insurance_expiry);
      if (insDays !== null && insDays <= 45) {
        truckDocs.push({ id: `ins-${t.id}`, plate_head: t.plate_head, doc_label: 'ประกันภัยรถ', expiry_date: t.insurance_expiry, days_left: insDays });
      }
      const curKm = Number(t.current_mileage || 0);
      const nextPm = Number(t.next_pm_mileage || 0);
      if (nextPm > 0 && curKm >= nextPm - 1000) {
        const kmLeft = nextPm - curKm;
        truckDocs.push({
          id: `pm-${t.id}`,
          plate_head: t.plate_head,
          doc_label: kmLeft <= 0 ? `ครบกำหนดเช็กระยะ/ถ่ายน้ำมันเครื่อง (เกิน ${Math.abs(kmLeft).toLocaleString()} กม.)` : `ใกล้เช็กระยะ PM (เหลือ ${kmLeft.toLocaleString()} กม.)`,
          expiry_date: `เป้าหมาย ${nextPm.toLocaleString()} กม.`,
          days_left: kmLeft <= 0 ? -1 : 3
        });
      }
    }
    const dropTrailers = db.prepare("SELECT * FROM trailers WHERE status LIKE '%Drop%'").all();
    for (const tr of dropTrailers) {
      if (tr.drop_since_date) {
        const diff = diffDaysFromToday(tr.drop_since_date);
        if (diff !== null && diff <= -2) {
          truckDocs.push({
            id: `drop-${tr.id}`,
            plate_head: `หาง ${tr.plate_tail}`,
            doc_label: `วางจอด Drop ค้างที่ลูกค้า ${Math.abs(diff)} วันแล้ว (${tr.current_location || '-'})`,
            expiry_date: `วางตั้งแต่ ${tr.drop_since_date}`,
            days_left: diff
          });
        }
      }
    }
    truckDocs.sort((a, b) => a.days_left - b.days_left);
  }

  const driverDocs = [];
  if (role === 'admin' || role === 'dispatcher') {
    const drivers = db.prepare("SELECT id, name, license_type, license_expiry, id_card_expiry, port_pass_expiry FROM drivers WHERE status != 'บัญชีดำ'").all();
    for (const d of drivers) {
      const licDays = diffDaysFromToday(d.license_expiry);
      if (licDays !== null && licDays <= 45) {
        driverDocs.push({ id: `lic-${d.id}`, name: d.name, doc_label: `ใบขับขี่ (${d.license_type})`, expiry_date: d.license_expiry, days_left: licDays });
      }
      const idDays = diffDaysFromToday(d.id_card_expiry);
      if (idDays !== null && idDays <= 45) {
        driverDocs.push({ id: `id-${d.id}`, name: d.name, doc_label: 'บัตรประชาชน', expiry_date: d.id_card_expiry, days_left: idDays });
      }
      const portDays = diffDaysFromToday(d.port_pass_expiry);
      if (portDays !== null && portDays <= 45) {
        driverDocs.push({ id: `port-${d.id}`, name: d.name, doc_label: 'บัตรผ่านท่า (Port Pass)', expiry_date: d.port_pass_expiry, days_left: portDays });
      }
    }
    driverDocs.sort((a, b) => a.days_left - b.days_left);
  }

  const salesFollowups = [];
  if (role === 'admin' || role === 'sales') {
    const leads = db.prepare("SELECT id, company_name, contact_name, next_followup_date, stage FROM sales_leads WHERE stage NOT IN ('ปิดดีลได้งาน (Won)', 'ไม่ผ่าน (Lost)') AND next_followup_date != ''").all();
    for (const l of leads) {
      const daysLeft = diffDaysFromToday(l.next_followup_date);
      if (daysLeft !== null && daysLeft <= 0) {
        salesFollowups.push({ id: l.id, company_name: l.company_name, contact_name: l.contact_name, due_date: l.next_followup_date, days_left: daysLeft });
      }
    }
  }

  const fuelOverAlerts = [];
  if (role === 'admin' || role === 'fuel') {
    const rows = db.prepare(`
      SELECT j.id, j.job_no, j.job_date, j.route_name, j.std_fuel_liters, j.actual_fuel_liters, j.fuel_diff_liters,
             t.plate_head, d.name as driver_name
      FROM jobs j
      LEFT JOIN trucks t ON j.truck_id = t.id
      LEFT JOIN drivers d ON j.driver_id = d.id
      WHERE j.status != 'ยกเลิก' AND j.fuel_diff_liters < -3
      ORDER BY j.job_date DESC LIMIT 10
    `).all();
    fuelOverAlerts.push(...rows);
  }

  const pendingPodAlerts = [];
  if (role === 'admin' || role === 'accounting') {
    const rows = db.prepare(`
      SELECT id, job_no, job_date, customer_name, route_name, total_revenue
      FROM jobs
      WHERE status != 'ยกเลิก' AND pod_received = 0
      ORDER BY job_date ASC LIMIT 10
    `).all();
    pendingPodAlerts.push(...rows);
  }

  const itTicketAlerts = [];
  if (role === 'admin' || role === 'it') {
    try {
      const rows = db.prepare(`
        SELECT id, ticket_no, title, requester, priority, status
        FROM it_tickets
        WHERE status NOT IN ('แก้ไขแล้ว', 'ปิดงาน')
        ORDER BY id DESC LIMIT 10
      `).all();
      itTicketAlerts.push(...rows);
    } catch {}
  }

  let deptRequests = [];
  try {
    deptRequests = role === 'admin'
      ? db.prepare("SELECT id, req_no, from_role, to_role, subject, priority FROM dept_requests WHERE status = 'pending' ORDER BY id DESC LIMIT 10").all()
      : db.prepare("SELECT id, req_no, from_role, to_role, subject, priority FROM dept_requests WHERE status = 'pending' AND to_role = ? ORDER BY id DESC LIMIT 10").all(role);
  } catch {}

  const totalCount =
    overdueBills.length +
    truckDocs.length +
    driverDocs.length +
    salesFollowups.length +
    fuelOverAlerts.length +
    pendingPodAlerts.length +
    itTicketAlerts.length +
    deptRequests.length;

  res.json({
    role,
    totalCount,
    overdueBills,
    truckDocs,
    driverDocs,
    salesFollowups,
    fuelOverAlerts,
    pendingPodAlerts,
    itTicketAlerts,
    deptRequests
  });
});

// ---------------- RECEIPT SCANNER & EXPENSES ----------------
app.get('/api/expenses', (req, res) => {
  const month = req.query.month || '';
  const hasMonth = month && month !== 'all';
  const sql = `
    SELECT e.*, t.plate_head, d.name as driver_name
    FROM expenses e
    LEFT JOIN trucks t ON e.truck_id = t.id
    LEFT JOIN drivers d ON e.driver_id = d.id
    ${hasMonth ? "WHERE substr(e.expense_date, 1, 7) = ?" : ""}
    ORDER BY e.expense_date DESC, e.id DESC
  `;
  const rows = hasMonth ? db.prepare(sql).all(month) : db.prepare(sql).all();
  res.json(rows);
});

app.post('/api/expenses', (req, res) => {
  const b = req.body;
  let savedImageUrl = '';
  if (b.image_base64 && typeof b.image_base64 === 'string' && b.image_base64.startsWith('data:image/')) {
    const match = b.image_base64.match(/^data:image\/(\w+);base64,(.+)$/);
    if (match) {
      const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
      const fileName = `rcpt_${Date.now()}.${ext}`;
      fs.writeFileSync(path.join(receiptsDir, fileName), Buffer.from(match[2], 'base64'));
      savedImageUrl = `/receipts/${fileName}`;
    }
  }

  const info = db.prepare(`
    INSERT INTO expenses (
      expense_date, category, vendor_name, vendor_tax_id, amount, liters,
      truck_id, driver_id, is_tax_invoice, receipt_image, ocr_raw_text, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    b.expense_date || new Date().toISOString().slice(0, 10),
    b.category || 'ค่าน้ำมัน',
    b.vendor_name || '',
    b.vendor_tax_id || '',
    Number(b.amount || 0),
    Number(b.liters || 0),
    b.truck_id || null,
    b.driver_id || null,
    b.is_tax_invoice ? 1 : 0,
    savedImageUrl,
    b.ocr_raw_text || '',
    b.notes || ''
  );
  res.json({ id: info.lastInsertRowid, receipt_image: savedImageUrl });
});

app.delete('/api/expenses/:id', (req, res) => {
  db.prepare('DELETE FROM expenses WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

app.get('/api/export/expenses', (req, res) => {
  const month = req.query.month || '';
  const hasMonth = month && month !== 'all';
  const sql = `
    SELECT e.*, t.plate_head, d.name as driver_name
    FROM expenses e
    LEFT JOIN trucks t ON e.truck_id = t.id
    LEFT JOIN drivers d ON e.driver_id = d.id
    ${hasMonth ? "WHERE substr(e.expense_date, 1, 7) = ?" : ""}
    ORDER BY e.expense_date ASC
  `;
  const rows = hasMonth ? db.prepare(sql).all(month) : db.prepare(sql).all();
  const sheetData = rows.map((r) => ({
    'วันที่บิล': r.expense_date,
    'หมวดหมู่ค่าใช้จ่าย': r.category,
    'ร้านค้า / ปั๊ม / อู่': r.vendor_name || '-',
    'เลขผู้เสียภาษีร้านค้า': r.vendor_tax_id || '-',
    'ยอดเงิน (บาท)': r.amount,
    'จำนวนลิตร (น้ำมัน)': r.liters || 0,
    'ทะเบียนรถ': r.plate_head || '-',
    'คนขับ': r.driver_name || '-',
    'ใบกำกับภาษีชื่อบริษัท': r.is_tax_invoice ? 'มี (ลงรายจ่ายได้)' : 'บิลเงินสดธรรมดา',
    'หมายเหตุ': r.notes || ''
  }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sheetData.length ? sheetData : [{ 'หมายเหตุ': 'ยังไม่มีรายการบิลค่าใช้จ่าย' }]), 'บิลค่าใช้จ่าย');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

  res.setHeader('Content-Disposition', `attachment; filename="TMS_Expenses_${month || 'All'}.xlsx"`);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buf);
});

// ---------------- LEGAL DRIVER AGREEMENTS & DEDUCTION LOG ----------------
app.get('/api/agreements', (req, res) => {
  const driverId = req.query.driver_id || '';
  const sql = `
    SELECT * FROM driver_agreements
    ${driverId ? 'WHERE driver_id = ?' : ''}
    ORDER BY agreement_date DESC, id DESC
  `;
  res.json(driverId ? db.prepare(sql).all(driverId) : db.prepare(sql).all());
});

app.post('/api/agreements', (req, res) => {
  const b = req.body;
  const agDate = b.agreement_date || new Date().toISOString().slice(0, 10);
  const ym = agDate.slice(0, 7).replace('-', '');
  const cnt = db.prepare('SELECT COUNT(*) as c FROM driver_agreements WHERE doc_no LIKE ?').get(`AGR-${ym}-%`).c;
  const docNo = `AGR-${ym}-${String(cnt + 1).padStart(3, '0')}`;

  const driver = db.prepare('SELECT name, id_card_no FROM drivers WHERE id = ?').get(b.driver_id);
  const driverName = driver?.name || b.driver_name || '';
  const driverIdCard = driver?.id_card_no || b.driver_id_card || '';

  const totalAmt = Number(b.total_amount || 0);
  const instCount = Math.max(1, parseInt(b.installment_count || 1, 10));
  const instAmt = b.installment_amount ? Number(b.installment_amount) : Math.ceil(totalAmt / instCount);

  const info = db.prepare(`
    INSERT INTO driver_agreements (
      doc_no, agreement_type, agreement_date, driver_id, driver_name, driver_id_card,
      total_amount, installment_amount, installment_count, incident_detail, ref_job_no,
      signed_status, signed_date, witness_1, witness_2
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    docNo, b.agreement_type, agDate, b.driver_id, driverName, driverIdCard,
    totalAmt, instAmt, instCount, b.incident_detail || '', b.ref_job_no || '',
    b.signed_status || 'รอลงนาม', b.signed_date || '', b.witness_1 || '', b.witness_2 || ''
  );
  res.json({ id: info.lastInsertRowid, doc_no: docNo });
});

app.patch('/api/agreements/:id/sign', (req, res) => {
  const row = db.prepare('SELECT signed_status FROM driver_agreements WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Not found' });
  const nextStatus = row.signed_status === 'ลงนามแล้ว' ? 'รอลงนาม' : 'ลงนามแล้ว';
  const nextDate = nextStatus === 'ลงนามแล้ว' ? new Date().toISOString().slice(0, 10) : '';
  db.prepare('UPDATE driver_agreements SET signed_status = ?, signed_date = ? WHERE id = ?').run(nextStatus, nextDate, req.params.id);
  res.json({ signed_status: nextStatus, signed_date: nextDate });
});

app.delete('/api/agreements/:id', (req, res) => {
  db.prepare('DELETE FROM driver_agreements WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ---------------- TRAILERS (DROP & HOOK POOL) ----------------
app.get('/api/trailers', (req, res) => {
  res.json(db.prepare('SELECT * FROM trailers ORDER BY id DESC').all());
});

app.post('/api/trailers', (req, res) => {
  const b = req.body;
  const info = db.prepare(`
    INSERT INTO trailers (plate_tail, trailer_type, status, current_location, tax_expiry, notes)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(b.plate_tail, b.trailer_type || 'หางก้าง 40 ฟุต', b.status || 'ว่างที่ลาน', b.current_location || 'ลานจอดบริษัท', b.tax_expiry || '', b.notes || '');
  res.json({ id: info.lastInsertRowid });
});

app.put('/api/trailers/:id', (req, res) => {
  const b = req.body;
  const cur = db.prepare('SELECT status, drop_since_date FROM trailers WHERE id = ?').get(req.params.id);
  const nextStatus = b.status || 'ว่างที่ลาน';
  let dropSince = cur?.drop_since_date || '';
  if (nextStatus.includes('Drop')) {
    if (!cur?.status?.includes('Drop') || !dropSince) dropSince = new Date().toISOString().slice(0, 10);
  } else {
    dropSince = '';
  }
  db.prepare(`
    UPDATE trailers SET plate_tail=?, trailer_type=?, status=?, current_location=?, tax_expiry=?, notes=?, drop_since_date=?
    WHERE id=?
  `).run(b.plate_tail, b.trailer_type || 'หางก้าง 40 ฟุต', nextStatus, b.current_location || '', b.tax_expiry || '', b.notes || '', dropSince, req.params.id);
  res.json({ ok: true, drop_since_date: dropSince });
});

app.delete('/api/trailers/:id', (req, res) => {
  db.prepare('DELETE FROM trailers WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ---------------- SUBCONTRACTORS (3PL / รถร่วม) ----------------
app.get('/api/subcontractors', (req, res) => {
  const rows = db.prepare(`
    SELECT s.*,
           COUNT(j.id) as total_trips,
           COALESCE(SUM(j.subcontract_cost), 0) as total_payable
    FROM subcontractors s
    LEFT JOIN jobs j ON j.subcontractor_id = s.id AND j.is_subcontract = 1
    GROUP BY s.id
    ORDER BY s.id DESC
  `).all();
  res.json(rows.map((r) => ({
    ...r,
    wht_amount: Math.round(Number(r.total_payable || 0) * (Number(r.wht_rate || 1) / 100) * 100) / 100,
    net_payable: Math.round(Number(r.total_payable || 0) * (1 - Number(r.wht_rate || 1) / 100) * 100) / 100
  })));
});

app.post('/api/subcontractors', (req, res) => {
  const b = req.body;
  const info = db.prepare(`
    INSERT INTO subcontractors (company_name, tax_id, contact_phone, truck_plate, bank_account, wht_rate, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(b.company_name, b.tax_id || '', b.contact_phone || '', b.truck_plate || '', b.bank_account || '', Number(b.wht_rate ?? 1), b.notes || '');
  res.json({ id: info.lastInsertRowid });
});

app.delete('/api/subcontractors/:id', (req, res) => {
  db.prepare('DELETE FROM subcontractors WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ---------------- TIRES REGISTRY (ซีเรียลยาง) ----------------
app.get('/api/tires', (req, res) => {
  const rows = db.prepare(`
    SELECT ti.*, t.plate_head, t.current_mileage
    FROM tires ti
    LEFT JOIN trucks t ON ti.truck_id = t.id
    ORDER BY ti.id DESC
  `).all();
  res.json(rows);
});

app.post('/api/tires', (req, res) => {
  const b = req.body;
  const info = db.prepare(`
    INSERT INTO tires (truck_id, position, serial_no, brand, install_date, install_mileage, status)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(b.truck_id, b.position, b.serial_no, b.brand || '', b.install_date || new Date().toISOString().slice(0, 10), Number(b.install_mileage || 0), b.status || 'ใช้งานปกติ');
  res.json({ id: info.lastInsertRowid });
});

app.delete('/api/tires/:id', (req, res) => {
  db.prepare('DELETE FROM tires WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ---------------- AUDIT TRAIL & 360° HISTORICAL LOOKUP ----------------
app.get('/api/audit-logs', (req, res) => {
  const { from = '', to = '', module: mod = '', action = '', role = '', q = '', limit = 300 } = req.query;
  const where = [];
  const params = [];
  if (from) { where.push('substr(created_at, 1, 10) >= ?'); params.push(from); }
  if (to) { where.push('substr(created_at, 1, 10) <= ?'); params.push(to); }
  if (mod && mod !== 'all') { where.push('module = ?'); params.push(mod); }
  if (action && action !== 'all') { where.push('action = ?'); params.push(action); }
  if (role && role !== 'all') { where.push('actor_role = ?'); params.push(role); }
  if (q) {
    where.push('(summary LIKE ? OR ref_no LIKE ? OR before_json LIKE ? OR after_json LIKE ?)');
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }
  const sql = `SELECT * FROM audit_logs ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY id DESC LIMIT ?`;
  params.push(Math.min(1000, Number(limit) || 300));
  res.json(db.prepare(sql).all(...params));
});

app.get('/api/export/audit-logs', (req, res) => {
  const { from = '', to = '', module: mod = '' } = req.query;
  const where = [];
  const params = [];
  if (from) { where.push('substr(created_at, 1, 10) >= ?'); params.push(from); }
  if (to) { where.push('substr(created_at, 1, 10) <= ?'); params.push(to); }
  if (mod && mod !== 'all') { where.push('module = ?'); params.push(mod); }
  const rows = db.prepare(`SELECT * FROM audit_logs ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY id DESC LIMIT 2000`).all(...params);

  const sheetData = rows.map((r) => ({
    'วัน-เวลา': r.created_at,
    'ผู้ดำเนินการ (สิทธิ์)': r.actor_role,
    'การกระทำ': r.action,
    'หมวดงาน': r.module,
    'เลขอ้างอิง': r.ref_no || '-',
    'รายละเอียด': r.summary
  }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sheetData.length ? sheetData : [{ 'หมายเหตุ': 'ไม่มีประวัติในช่วงเวลานี้' }]), 'AuditLog');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  res.setHeader('Content-Disposition', `attachment; filename="TMS_Audit_History_${from || 'All'}.xlsx"`);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buf);
});

app.get('/api/history/truck/:id', (req, res) => {
  const id = Number(req.params.id);
  const { from = '', to = '' } = req.query;
  const truck = db.prepare('SELECT * FROM trucks WHERE id = ?').get(id);
  if (!truck) return res.status(404).json({ error: 'ไม่พบข้อมูลรถ' });

  const dateCond = (col) => {
    const parts = [];
    const p = [id];
    if (from) { parts.push(`${col} >= ?`); p.push(from); }
    if (to) { parts.push(`${col} <= ?`); p.push(to); }
    return { sql: parts.length ? ' AND ' + parts.join(' AND ') : '', params: p };
  };

  const jF = dateCond('j.job_date');
  const jobs = db.prepare(`
    SELECT j.*, d.name as driver_name, tr.plate_tail as trailer_plate
    FROM jobs j
    LEFT JOIN drivers d ON j.driver_id = d.id
    LEFT JOIN trailers tr ON j.trailer_id = tr.id
    WHERE j.truck_id = ? ${jF.sql}
    ORDER BY j.job_date DESC, j.id DESC
  `).all(...jF.params);

  const mF = dateCond('service_date');
  const maintenance = db.prepare(`SELECT * FROM maintenance_logs WHERE truck_id = ? ${mF.sql} ORDER BY service_date DESC, id DESC`).all(...mF.params);

  const hF = dateCond('handover_date');
  const handovers = db.prepare(`SELECT * FROM truck_handovers WHERE truck_id = ? ${hF.sql} ORDER BY handover_date DESC, id DESC`).all(...hF.params);

  const eF = dateCond('expense_date');
  const expenses = db.prepare(`SELECT * FROM expenses WHERE truck_id = ? ${eF.sql} ORDER BY expense_date DESC, id DESC`).all(...eF.params);

  const tires = db.prepare('SELECT * FROM tires WHERE truck_id = ? ORDER BY id DESC').all(id);

  const summary = {
    total_trips: jobs.length,
    total_km: jobs.reduce((s, j) => s + Number(j.empty_km || 0) + Number(j.loaded_km || 0), 0),
    total_revenue: jobs.reduce((s, j) => s + Number(j.total_revenue || 0), 0),
    total_profit: jobs.reduce((s, j) => s + Number(j.net_profit || 0), 0),
    total_fuel_cost: jobs.reduce((s, j) => s + Number(j.actual_fuel_cost || 0), 0),
    total_maint_cost: maintenance.reduce((s, m) => s + Number(m.cost || 0), 0),
    total_expense_cost: expenses.reduce((s, e) => s + Number(e.amount || 0), 0)
  };

  res.json({ truck, summary, jobs, maintenance, handovers, expenses, tires });
});

app.get('/api/history/trailer/:id', (req, res) => {
  const id = Number(req.params.id);
  const { from = '', to = '', driver_id = '', truck_id = '' } = req.query;
  const trailer = db.prepare('SELECT * FROM trailers WHERE id = ?').get(id);
  if (!trailer) return res.status(404).json({ error: 'ไม่พบข้อมูลหางพ่วง' });

  const where = ['(j.trailer_id = ? OR (j.trailer_id IS NULL AND t.plate_tail = ?))'];
  const params = [id, trailer.plate_tail];
  if (from) { where.push('j.job_date >= ?'); params.push(from); }
  if (to) { where.push('j.job_date <= ?'); params.push(to); }
  if (driver_id) { where.push('j.driver_id = ?'); params.push(Number(driver_id)); }
  if (truck_id) { where.push('j.truck_id = ?'); params.push(Number(truck_id)); }

  const jobs = db.prepare(`
    SELECT j.*, t.plate_head, t.plate_tail as truck_default_tail, d.name as driver_name, tr.plate_tail as trailer_plate
    FROM jobs j
    LEFT JOIN trucks t ON j.truck_id = t.id
    LEFT JOIN drivers d ON j.driver_id = d.id
    LEFT JOIN trailers tr ON j.trailer_id = tr.id
    WHERE ${where.join(' AND ')}
    ORDER BY j.job_date DESC, j.id DESC
  `).all(...params);

  // Breakdown by driver (who used this trailer & fuel performance)
  const driverMap = {};
  const truckMap = {};
  for (const j of jobs) {
    const dKey = j.driver_name || 'ไม่ระบุคนขับ';
    if (!driverMap[dKey]) {
      driverMap[dKey] = { driver_name: dKey, trips: 0, empty_km: 0, loaded_km: 0, std_fuel: 0, actual_fuel: 0, fuel_diff: 0, last_route: j.route_name || '-', last_date: j.job_date };
    }
    driverMap[dKey].trips += 1;
    driverMap[dKey].empty_km += Number(j.empty_km || 0);
    driverMap[dKey].loaded_km += Number(j.loaded_km || 0);
    driverMap[dKey].std_fuel += Number(j.std_fuel_liters || 0);
    driverMap[dKey].actual_fuel += Number(j.actual_fuel_liters || 0);
    driverMap[dKey].fuel_diff += Number(j.fuel_diff_liters || 0);

    const tKey = j.plate_head || 'ไม่ระบุหัวลาก';
    if (!truckMap[tKey]) {
      truckMap[tKey] = { plate_head: tKey, trips: 0, total_km: 0, std_fuel: 0, actual_fuel: 0, fuel_diff: 0 };
    }
    truckMap[tKey].trips += 1;
    truckMap[tKey].total_km += Number(j.empty_km || 0) + Number(j.loaded_km || 0);
    truckMap[tKey].std_fuel += Number(j.std_fuel_liters || 0);
    truckMap[tKey].actual_fuel += Number(j.actual_fuel_liters || 0);
    truckMap[tKey].fuel_diff += Number(j.fuel_diff_liters || 0);
  }

  const locationLogs = db.prepare(`
    SELECT * FROM audit_logs
    WHERE module = 'หางพ่วง Drop&Hook' AND ref_no = ?
    ORDER BY id DESC LIMIT 50
  `).all(trailer.plate_tail);

  const summary = {
    total_trips: jobs.length,
    total_empty_km: Math.round(jobs.reduce((s, j) => s + Number(j.empty_km || 0), 0)),
    total_loaded_km: Math.round(jobs.reduce((s, j) => s + Number(j.loaded_km || 0), 0)),
    total_std_fuel: Math.round(jobs.reduce((s, j) => s + Number(j.std_fuel_liters || 0), 0) * 10) / 10,
    total_actual_fuel: Math.round(jobs.reduce((s, j) => s + Number(j.actual_fuel_liters || 0), 0) * 10) / 10,
    net_fuel_diff: Math.round(jobs.reduce((s, j) => s + Number(j.fuel_diff_liters || 0), 0) * 10) / 10,
    total_fuel_cost: Math.round(jobs.reduce((s, j) => s + Number(j.actual_fuel_cost || 0), 0)),
    unique_drivers: Object.keys(driverMap).length
  };

  res.json({
    trailer,
    summary,
    by_driver: Object.values(driverMap).sort((a, b) => b.trips - a.trips),
    by_truck: Object.values(truckMap).sort((a, b) => b.trips - a.trips),
    jobs,
    locationLogs
  });
});

app.get('/api/export/trailer-history/:id', (req, res) => {
  const id = Number(req.params.id);
  const { from = '', to = '' } = req.query;
  const trailer = db.prepare('SELECT * FROM trailers WHERE id = ?').get(id);
  if (!trailer) return res.status(404).json({ error: 'Not found' });

  const where = ['(j.trailer_id = ? OR (j.trailer_id IS NULL AND t.plate_tail = ?))'];
  const params = [id, trailer.plate_tail];
  if (from) { where.push('j.job_date >= ?'); params.push(from); }
  if (to) { where.push('j.job_date <= ?'); params.push(to); }

  const jobs = db.prepare(`
    SELECT j.*, t.plate_head, d.name as driver_name
    FROM jobs j
    LEFT JOIN trucks t ON j.truck_id = t.id
    LEFT JOIN drivers d ON j.driver_id = d.id
    WHERE ${where.join(' AND ')}
    ORDER BY j.job_date DESC
  `).all(...params);

  const sheetData = jobs.map((j) => ({
    'ทะเบียนหาง': trailer.plate_tail,
    'วันที่วิ่ง': j.job_date,
    'เลขที่ใบงาน': j.job_no,
    'หัวลากที่ลาก': j.plate_head || '-',
    'คนขับ พขร.': j.driver_name || '-',
    'ลูกค้า': j.customer_name,
    'เส้นทาง / สถานที่': j.route_name,
    'ลานรับตู้': j.pickup_depot || '-',
    'ลานส่ง/คืนตู้': j.return_depot || '-',
    'กม.วิ่งเปล่า': j.empty_km,
    'กม.วิ่งหนัก': j.loaded_km,
    'น้ำมันมาตรฐาน (ลิตร)': j.std_fuel_liters,
    'น้ำมันเติมจริง (ลิตร)': j.actual_fuel_liters,
    'ส่วนต่างน้ำมัน (ลิตร)': j.fuel_diff_liters,
    'ค่าน้ำมันจริง (บาท)': j.actual_fuel_cost,
    'สถานะ': j.status
  }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sheetData.length ? sheetData : [{ 'หมายเหตุ': 'ยังไม่มีประวัติการใช้งานหางนี้' }]), 'ประวัติหางพ่วง');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  res.setHeader('Content-Disposition', `attachment; filename="TMS_Trailer_${encodeURIComponent(trailer.plate_tail)}.xlsx"`);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buf);
});

app.get('/api/history/driver/:id', (req, res) => {
  const id = Number(req.params.id);
  const { from = '', to = '' } = req.query;
  const driver = db.prepare('SELECT * FROM drivers WHERE id = ?').get(id);
  if (!driver) return res.status(404).json({ error: 'ไม่พบข้อมูลคนขับ' });

  const dateCond = (col) => {
    const parts = [];
    const p = [id];
    if (from) { parts.push(`${col} >= ?`); p.push(from); }
    if (to) { parts.push(`${col} <= ?`); p.push(to); }
    return { sql: parts.length ? ' AND ' + parts.join(' AND ') : '', params: p };
  };

  const jF = dateCond('j.job_date');
  const jobs = db.prepare(`
    SELECT j.*, t.plate_head
    FROM jobs j
    LEFT JOIN trucks t ON j.truck_id = t.id
    WHERE j.driver_id = ? ${jF.sql}
    ORDER BY j.job_date DESC, j.id DESC
  `).all(...jF.params);

  const aF = dateCond('agreement_date');
  const agreements = db.prepare(`SELECT * FROM driver_agreements WHERE driver_id = ? ${aF.sql} ORDER BY agreement_date DESC, id DESC`).all(...aF.params);

  const iF = dateCond('incident_date');
  const incidents = db.prepare(`SELECT * FROM driver_incidents WHERE driver_id = ? ${iF.sql} ORDER BY incident_date DESC, id DESC`).all(...iF.params);

  const hF = dateCond('handover_date');
  const handovers = db.prepare(`
    SELECT h.*, t.plate_head FROM truck_handovers h
    LEFT JOIN trucks t ON h.truck_id = t.id
    WHERE h.driver_id = ? ${hF.sql}
    ORDER BY h.handover_date DESC, h.id DESC
  `).all(...hF.params);

  const podDone = jobs.filter((j) => j.pod_received).length;
  const summary = {
    total_trips: jobs.length,
    pod_rate: jobs.length ? Math.round((podDone / jobs.length) * 100) : 100,
    total_trip_fee: jobs.reduce((s, j) => s + Number(j.driver_trip_fee || 0) + Number(j.driver_allowance || 0) + Number(j.fuel_bonus_amount || 0), 0),
    net_fuel_diff: Math.round(jobs.reduce((s, j) => s + Number(j.fuel_diff_liters || 0), 0) * 10) / 10,
    total_agreements: agreements.length,
    active_debt: agreements.filter((a) => a.signed_status !== 'ชำระครบแล้ว' && a.signed_status !== 'ยกเลิก').reduce((s, a) => s + Number(a.total_amount || 0), 0),
    incident_count: incidents.length
  };

  res.json({ driver, summary, jobs, agreements, incidents, handovers });
});

app.get('/api/history/customer', (req, res) => {
  const { name = '', from = '', to = '' } = req.query;
  if (!name) {
    const names = db.prepare(`
      SELECT DISTINCT customer_name as name FROM jobs WHERE customer_name != ''
      UNION
      SELECT DISTINCT name FROM customers WHERE name != ''
      ORDER BY name ASC
    `).all().map((r) => r.name);
    return res.json({ customers: names });
  }

  const jWhere = ['j.customer_name = ?'];
  const jParams = [name];
  if (from) { jWhere.push('j.job_date >= ?'); jParams.push(from); }
  if (to) { jWhere.push('j.job_date <= ?'); jParams.push(to); }

  const jobs = db.prepare(`
    SELECT j.*, t.plate_head, d.name as driver_name
    FROM jobs j
    LEFT JOIN trucks t ON j.truck_id = t.id
    LEFT JOIN drivers d ON j.driver_id = d.id
    WHERE ${jWhere.join(' AND ')}
    ORDER BY j.job_date DESC, j.id DESC
  `).all(...jParams);

  const dWhere = ['customer_name = ?'];
  const dParams = [name];
  if (from) { dWhere.push('issue_date >= ?'); dParams.push(from); }
  if (to) { dWhere.push('issue_date <= ?'); dParams.push(to); }

  const documents = db.prepare(`
    SELECT * FROM documents
    WHERE ${dWhere.join(' AND ')}
    ORDER BY issue_date DESC, id DESC
  `).all(...dParams);

  const customerInfo = db.prepare('SELECT * FROM customers WHERE name = ?').get(name) || null;
  const activeDocs = documents.filter((d) => d.status !== 'ยกเลิก');
  const summary = {
    total_trips: jobs.length,
    total_revenue: jobs.reduce((s, j) => s + Number(j.total_revenue || 0), 0),
    total_profit: jobs.reduce((s, j) => s + Number(j.net_profit || 0), 0),
    unbilled_trips: jobs.filter((j) => !j.billing_doc_id).length,
    outstanding_amount: activeDocs.filter((d) => d.doc_type === 'BN' && d.status === 'รอชำระ').reduce((s, d) => s + Number(d.net_receivable || 0), 0),
    paid_amount: activeDocs.filter((d) => d.doc_type === 'RC').reduce((s, d) => s + Number(d.net_receivable || 0), 0),
    missing_wht_certs: activeDocs.filter((d) => Number(d.wht_amount || 0) > 0 && !d.wht_cert_received).length
  };

  res.json({ customer: customerInfo, summary, jobs, documents });
});

app.get('/api/history/search', (req, res) => {
  const { q = '', from = '', to = '' } = req.query;
  const like = `%${q.trim()}%`;

  const jWhere = [];
  const jP = [];
  if (from) { jWhere.push('j.job_date >= ?'); jP.push(from); }
  if (to) { jWhere.push('j.job_date <= ?'); jP.push(to); }
  if (q.trim()) {
    jWhere.push('(j.job_no LIKE ? OR j.customer_name LIKE ? OR j.route_name LIKE ? OR j.container_no LIKE ? OR j.booking_no LIKE ? OR t.plate_head LIKE ? OR d.name LIKE ?)');
    jP.push(like, like, like, like, like, like, like);
  }
  const jobs = db.prepare(`
    SELECT j.*, t.plate_head, d.name as driver_name
    FROM jobs j
    LEFT JOIN trucks t ON j.truck_id = t.id
    LEFT JOIN drivers d ON j.driver_id = d.id
    ${jWhere.length ? 'WHERE ' + jWhere.join(' AND ') : ''}
    ORDER BY j.job_date DESC, j.id DESC LIMIT 150
  `).all(...jP);

  const dWhere = [];
  const dP = [];
  if (from) { dWhere.push('issue_date >= ?'); dP.push(from); }
  if (to) { dWhere.push('issue_date <= ?'); dP.push(to); }
  if (q.trim()) {
    dWhere.push('(doc_no LIKE ? OR customer_name LIKE ? OR ref_doc_no LIKE ? OR wht_cert_no LIKE ? OR notes LIKE ?)');
    dP.push(like, like, like, like, like);
  }
  const documents = db.prepare(`
    SELECT * FROM documents
    ${dWhere.length ? 'WHERE ' + dWhere.join(' AND ') : ''}
    ORDER BY issue_date DESC, id DESC LIMIT 100
  `).all(...dP);

  const eWhere = [];
  const eP = [];
  if (from) { eWhere.push('e.expense_date >= ?'); eP.push(from); }
  if (to) { eWhere.push('e.expense_date <= ?'); eP.push(to); }
  if (q.trim()) {
    eWhere.push('(e.vendor_name LIKE ? OR e.category LIKE ? OR e.notes LIKE ? OR t.plate_head LIKE ?)');
    eP.push(like, like, like, like);
  }
  const expenses = db.prepare(`
    SELECT e.*, t.plate_head, d.name as driver_name
    FROM expenses e
    LEFT JOIN trucks t ON e.truck_id = t.id
    LEFT JOIN drivers d ON e.driver_id = d.id
    ${eWhere.length ? 'WHERE ' + eWhere.join(' AND ') : ''}
    ORDER BY e.expense_date DESC, e.id DESC LIMIT 100
  `).all(...eP);

  res.json({ jobs, documents, expenses });
});

// ---------------- DISPATCH PLANNING BOARD, EMERGENCY SWAP & SHIFT HANDOVER ----------------
function isInsideCityBanWindow(timeStr) {
  if (!timeStr) return false;
  const m = String(timeStr).match(/(\d{1,2}):(\d{2})/);
  if (!m) return false;
  const mins = Number(m[1]) * 60 + Number(m[2]);
  // Bangkok 10-wheel / 18-wheel restricted hours: 06:00-09:00 and 16:00-20:00
  return (mins >= 360 && mins <= 540) || (mins >= 960 && mins <= 1200);
}

app.get('/api/planning/board', (req, res) => {
  const date = req.query.date || new Date().toISOString().slice(0, 10);
  const showAllActive = req.query.mode === 'all_active';

  const trucks = db.prepare('SELECT * FROM trucks ORDER BY id ASC').all();
  const trailers = db.prepare('SELECT * FROM trailers ORDER BY id ASC').all();
  const drivers = db.prepare('SELECT * FROM drivers ORDER BY id ASC').all();
  const subcontractors = db.prepare('SELECT * FROM subcontractors ORDER BY id ASC').all();

  const jobsSql = showAllActive
    ? `
      SELECT j.*, t.plate_head, tr.plate_tail as trailer_plate, d.name as driver_name, s.company_name as subcontractor_name
      FROM jobs j
      LEFT JOIN trucks t ON j.truck_id = t.id
      LEFT JOIN trailers tr ON j.trailer_id = tr.id
      LEFT JOIN drivers d ON j.driver_id = d.id
      LEFT JOIN subcontractors s ON j.subcontractor_id = s.id
      WHERE j.status != 'ปิดงาน' OR j.job_date = ?
      ORDER BY j.job_date DESC, j.id DESC
    `
    : `
      SELECT j.*, t.plate_head, tr.plate_tail as trailer_plate, d.name as driver_name, s.company_name as subcontractor_name
      FROM jobs j
      LEFT JOIN trucks t ON j.truck_id = t.id
      LEFT JOIN trailers tr ON j.trailer_id = tr.id
      LEFT JOIN drivers d ON j.driver_id = d.id
      LEFT JOIN subcontractors s ON j.subcontractor_id = s.id
      WHERE j.job_date = ?
      ORDER BY j.id DESC
    `;

  const jobs = db.prepare(jobsSql).all(date).map((j) => ({
    ...j,
    city_ban_warning: isInsideCityBanWindow(j.appointment_time) || isInsideCityBanWindow(j.cutoff_time)
  }));

  const handovers = db.prepare('SELECT * FROM shift_handovers ORDER BY id DESC LIMIT 20').all();

  res.json({ date, trucks, trailers, drivers, subcontractors, jobs, handovers });
});

// 1-Click Emergency Breakdown Swap (สลับหัวลาก/ส่งรถร่วมฉุกเฉินเมื่อรถเสียกลางทาง)
app.post('/api/jobs/:id/emergency-swap', (req, res) => {
  const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(req.params.id);
  if (!job) return res.status(404).json({ error: 'ไม่พบใบงาน' });

  const b = req.body;
  const oldTruck = job.truck_id ? db.prepare('SELECT plate_head FROM trucks WHERE id = ?').get(job.truck_id) : null;
  const stamp = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Bangkok' }).slice(0, 16);

  if (b.mark_old_truck_broken && job.truck_id) {
    db.prepare("UPDATE trucks SET status = 'ซ่อมบำรุง' WHERE id = ?").run(job.truck_id);
  }

  let swapNote = '';
  let nextTruckId = job.truck_id;
  let nextDriverId = job.driver_id;
  let isSub = job.is_subcontract;
  let subId = job.subcontractor_id;
  let subCost = job.subcontract_cost;

  if (b.is_subcontract) {
    const sub = b.subcontractor_id ? db.prepare('SELECT company_name FROM subcontractors WHERE id = ?').get(b.subcontractor_id) : null;
    isSub = 1;
    subId = b.subcontractor_id || null;
    subCost = Number(b.subcontract_cost || 0);
    swapNote = `[สลับรถฉุกเฉิน ${stamp}] เดิม ${oldTruck?.plate_head || '-'} เสีย (${b.breakdown_reason || 'รถเสีย'} @ ${b.breakdown_location || '-'}) → ส่งต่อรถร่วม: ${sub?.company_name || '-'} (ค่าจ้าง ฿${subCost})`;
  } else {
    const newTruck = b.new_truck_id ? db.prepare('SELECT plate_head FROM trucks WHERE id = ?').get(b.new_truck_id) : null;
    const newDriver = b.new_driver_id ? db.prepare('SELECT name FROM drivers WHERE id = ?').get(b.new_driver_id) : null;
    nextTruckId = b.new_truck_id || job.truck_id;
    nextDriverId = b.new_driver_id || job.driver_id;
    isSub = 0;
    swapNote = `[สลับหัวลากฉุกเฉิน ${stamp}] เดิม ${oldTruck?.plate_head || '-'} เสีย (${b.breakdown_reason || 'รถเสีย'} @ ${b.breakdown_location || '-'}) → เปลี่ยนเป็นหัว ${newTruck?.plate_head || '-'} / พขร. ${newDriver?.name || '-'}`;
  }

  const combinedNotes = [job.notes, swapNote].filter(Boolean).join(' | ');
  const updated = {
    ...job,
    truck_id: nextTruckId,
    driver_id: nextDriverId,
    is_subcontract: isSub,
    subcontractor_id: subId,
    subcontract_cost: subCost,
    notes: combinedNotes
  };
  const calc = calculateJobMetrics(updated);

  db.prepare(`
    UPDATE jobs SET
      truck_id=?, driver_id=?, is_subcontract=?, subcontractor_id=?, subcontract_cost=?,
      std_fuel_liters=?, fuel_diff_liters=?, fuel_bonus_amount=?, net_profit=?, notes=?
    WHERE id=?
  `).run(
    nextTruckId, nextDriverId, isSub, subId, subCost,
    calc.std_fuel_liters, calc.fuel_diff_liters, calc.fuel_bonus_amount, calc.net_profit, combinedNotes,
    job.id
  );

  res.json({ ok: true, id: job.id, job_no: job.job_no, swapNote });
});

app.get('/api/shift-handovers', (req, res) => {
  res.json(db.prepare('SELECT * FROM shift_handovers ORDER BY id DESC LIMIT 30').all());
});

app.post('/api/shift-handovers', (req, res) => {
  const b = req.body;
  const activeCount = db.prepare("SELECT COUNT(*) as c FROM jobs WHERE status != 'ปิดงาน'").get().c;
  const dropCount = db.prepare("SELECT COUNT(*) as c FROM trailers WHERE status LIKE '%Drop%'").get().c;
  const info = db.prepare(`
    INSERT INTO shift_handovers (shift_date, shift_name, from_staff, to_staff, active_jobs_count, dropped_trailers_count, urgent_notes, breakdown_notes, fuel_notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    b.shift_date || new Date().toISOString().slice(0, 10),
    b.shift_name || 'กะเช้า (08:00–17:00)',
    b.from_staff || 'คนจัดรถ',
    b.to_staff || '',
    activeCount,
    dropCount,
    b.urgent_notes || '',
    b.breakdown_notes || '',
    b.fuel_notes || ''
  );
  res.json({ id: info.lastInsertRowid });
});

app.patch('/api/shift-handovers/:id/ack', (req, res) => {
  const nowStr = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Bangkok' }).slice(0, 16);
  db.prepare('UPDATE shift_handovers SET acknowledged_by = ?, acknowledged_at = ? WHERE id = ?')
    .run(req.body.acknowledged_by || 'ผู้รับกะ', nowStr, req.params.id);
  res.json({ ok: true, acknowledged_at: nowStr });
});

// ---------------- ACCOUNTING PERIOD LOCKS ----------------
app.get('/api/period-locks', (req, res) => {
  res.json(db.prepare('SELECT * FROM locked_periods ORDER BY month DESC').all());
});

app.post('/api/period-locks/toggle', (req, res) => {
  const { month } = req.body || {};
  if (!month) return res.status(400).json({ error: 'ระบุงวดเดือนก่อน' });
  const existing = db.prepare('SELECT * FROM locked_periods WHERE month = ?').get(month);
  if (existing) {
    db.prepare('DELETE FROM locked_periods WHERE month = ?').run(month);
    return res.json({ month, locked: false });
  }
  const nowStr = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Bangkok' }).slice(0, 16);
  const roleKey = String(req.headers['x-tms-role'] || 'admin');
  db.prepare('INSERT INTO locked_periods (month, locked_by, locked_at) VALUES (?, ?, ?)')
    .run(month, ROLE_LABELS[roleKey] || roleKey, nowStr);
  res.json({ month, locked: true, locked_at: nowStr });
});

// ---------------- B2B MARKETING & GROWTH INTELLIGENCE ----------------
app.get('/api/marketing/insights', (req, res) => {
  const jobs = db.prepare('SELECT * FROM jobs').all();
  const docs = db.prepare("SELECT * FROM documents WHERE status != 'ยกเลิก'").all();
  const trucksCount = db.prepare('SELECT COUNT(*) as c FROM trucks').get().c;
  const trailersCount = db.prepare('SELECT COUNT(*) as c FROM trailers').get().c;
  const company = db.prepare('SELECT * FROM company_profile WHERE id = 1').get() || {};

  // 1. Customer Profitability & Grade A/B/C
  const custMap = {};
  for (const j of jobs) {
    const name = j.customer_name || 'ไม่ระบุลูกค้า';
    if (!custMap[name]) {
      custMap[name] = { customer_name: name, trips: 0, revenue: 0, profit: 0, empty_km: 0, loaded_km: 0, waiting_hours: 0, outstanding: 0 };
    }
    custMap[name].trips += 1;
    custMap[name].revenue += Number(j.total_revenue || 0);
    custMap[name].profit += Number(j.net_profit || 0);
    custMap[name].empty_km += Number(j.empty_km || 0);
    custMap[name].loaded_km += Number(j.loaded_km || 0);
    custMap[name].waiting_hours += Number(j.waiting_hours || 0);
  }
  for (const d of docs) {
    if (d.doc_type === 'BN' && d.status === 'รอชำระ' && custMap[d.customer_name]) {
      custMap[d.customer_name].outstanding += Number(d.net_receivable || 0);
    }
  }
  const customerGrades = Object.values(custMap).map((c) => {
    const margin = c.revenue > 0 ? Math.round((c.profit / c.revenue) * 1000) / 10 : 0;
    const grade = margin >= 25 && c.outstanding === 0 ? 'A' : margin >= 15 ? 'B' : 'C';
    const advice =
      grade === 'A' ? 'ลูกค้าเกรด A กำไรดีมาก — แนะนำขอโควต้างานเพิ่ม/สัญญาประจำปี' :
      grade === 'B' ? 'ลูกค้าเกรด B มาตรฐาน — คุมค่าน้ำมันและติดตามรอบเครดิต' :
      'ลูกค้าเกรด C กำไรต่ำ/ค้างชำระ — ควรทบทวนปรับเรทค่าขนส่งหรือเก็บค่า Detention';
    return { ...c, margin, grade, advice };
  }).sort((a, b) => b.profit - a.profit);

  // 2. Empty-Leg / Backhaul Opportunities
  const routeMap = {};
  for (const j of jobs) {
    const r = j.route_name || 'ไม่ระบุเส้นทาง';
    if (!routeMap[r]) {
      routeMap[r] = { route_name: r, trips: 0, total_empty_km: 0, total_loaded_km: 0, avg_freight: 0, sum_freight: 0 };
    }
    routeMap[r].trips += 1;
    routeMap[r].total_empty_km += Number(j.empty_km || 0);
    routeMap[r].total_loaded_km += Number(j.loaded_km || 0);
    routeMap[r].sum_freight += Number(j.base_freight || 0);
  }
  const backhaulOpportunities = Object.values(routeMap)
    .filter((r) => r.total_empty_km >= 30)
    .map((r) => {
      const avgFreight = r.trips ? Math.round(r.sum_freight / r.trips) : 0;
      const promoPrice = Math.round(avgFreight * 0.7); // 30% discount promo for backhaul leg
      const estExtraRevenue = Math.round(r.trips * 0.5 * promoPrice);
      return {
        route_name: r.route_name,
        trips: r.trips,
        total_empty_km: Math.round(r.total_empty_km),
        empty_ratio_pct: Math.round((r.total_empty_km / Math.max(1, r.total_empty_km + r.total_loaded_km)) * 100),
        suggested_backhaul_price: promoPrice,
        est_extra_revenue: estExtraRevenue
      };
    })
    .sort((a, b) => b.total_empty_km - a.total_empty_km);

  // 3. Company Performance Pitch Metrics
  const podDone = jobs.filter((j) => j.pod_received).length;
  const pitchStats = {
    company_name: company.company_name || 'บริษัท ทรัค ทีเอ็มเอส โลจิสติกส์ จำกัด',
    phone: company.phone || '-',
    total_trips: jobs.length,
    pod_rate: jobs.length ? Math.round((podDone / jobs.length) * 1000) / 10 : 100,
    trucks_count: trucksCount,
    trailers_count: trailersCount,
    total_empty_km: Math.round(jobs.reduce((s, j) => s + Number(j.empty_km || 0), 0))
  };

  res.json({ customerGrades, backhaulOpportunities, pitchStats });
});

// ---------------- DEPARTMENT PORTAL AUTH & REGISTERED STAFF ----------------
app.post('/api/auth/login', (req, res) => {
  const { role = '', staff_code = '', password = '' } = req.body || {};
  if (!role || !password) {
    return res.status(400).json({ error: 'กรุณาเลือกฝ่ายและกรอกรหัสผ่าน' });
  }
  const codeTrim = String(staff_code || '').trim().toUpperCase();
  let user = null;

  if (codeTrim) {
    user = db.prepare(`
      SELECT id, staff_code, full_name, role FROM staff_users
      WHERE UPPER(staff_code) = ? AND password_pin = ? AND active = 1
    `).get(codeTrim, String(password));
    if (user && user.role !== role && user.role !== 'admin') {
      return res.status(403).json({ error: `รหัสพนักงาน ${user.staff_code} ไม่ได้อยู่ในฝ่ายที่เลือก` });
    }
  } else {
    user = db.prepare(`
      SELECT id, staff_code, full_name, role FROM staff_users
      WHERE role = ? AND password_pin = ? AND active = 1
      ORDER BY id ASC LIMIT 1
    `).get(role, String(password));
  }

  if (!user) {
    return res.status(401).json({ error: 'รหัสพนักงาน หรือ รหัสผ่านไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง' });
  }

  const nowStr = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Bangkok' });
  db.prepare(`
    INSERT INTO audit_logs (created_at, actor_role, action, module, ref_no, summary, before_json, after_json)
    VALUES (?, ?, 'SYSTEM', 'เข้าสู่ระบบ', ?, ?, '', '')
  `).run(
    nowStr,
    `${user.full_name} (${ROLE_LABELS[role] || role})`,
    user.staff_code,
    `เข้าสู่ระบบฝ่าย [${ROLE_LABELS[role] || role}] ด้วยรหัส ${user.staff_code}`
  );

  res.json({
    ok: true,
    user: {
      id: user.id,
      staff_code: user.staff_code,
      full_name: user.full_name,
      role: role // enter the selected department (admin can enter any dept)
    }
  });
});

app.get('/api/staff-users', (req, res) => {
  res.json(db.prepare('SELECT id, staff_code, full_name, role, password_pin, active, created_at FROM staff_users ORDER BY role ASC, id ASC').all());
});

app.post('/api/staff-users', (req, res) => {
  const { staff_code = '', full_name = '', role = 'dispatcher', password_pin = '' } = req.body || {};
  if (!staff_code.trim() || !full_name.trim() || !password_pin.trim()) {
    return res.status(400).json({ error: 'กรุณากรอกรหัสพนักงาน ชื่อ-นามสกุล และรหัสผ่านให้ครบ' });
  }
  try {
    const info = db.prepare('INSERT INTO staff_users (staff_code, full_name, role, password_pin) VALUES (?, ?, ?, ?)')
      .run(staff_code.trim().toUpperCase(), full_name.trim(), role, password_pin.trim());
    res.json({ id: info.lastInsertRowid });
  } catch (err) {
    res.status(400).json({ error: 'รหัสพนักงานนี้มีอยู่ในระบบแล้ว' });
  }
});

app.delete('/api/staff-users/:id', (req, res) => {
  const target = db.prepare('SELECT * FROM staff_users WHERE id = ?').get(req.params.id);
  if (target?.role === 'admin') {
    const adminCount = db.prepare("SELECT COUNT(*) as c FROM staff_users WHERE role = 'admin'").get().c;
    if (adminCount <= 1) return res.status(400).json({ error: 'ไม่สามารถลบผู้ดูแลระบบ (Admin) คนสุดท้ายได้' });
  }
  db.prepare('DELETE FROM staff_users WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ---------------- PUBLIC JOB BOARD, ANNOUNCEMENTS & OFFLINE QR CODE ----------------
function getLanUrls() {
  const nets = os.networkInterfaces();
  const privateIps = [];
  const otherIps = [];
  for (const list of Object.values(nets)) {
    for (const net of list || []) {
      if (net.family === 'IPv4' && !net.internal) {
        if (/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(net.address)) {
          privateIps.push(`http://${net.address}:${PORT}`);
        } else {
          otherIps.push(`http://${net.address}:${PORT}`);
        }
      }
    }
  }
  const urls = [...privateIps, ...otherIps];
  if (urls.length === 0) urls.push(`http://localhost:${PORT}`);
  return urls;
}

app.get('/api/job-postings', (req, res) => {
  const postings = db.prepare('SELECT * FROM job_postings ORDER BY is_announcement DESC, id DESC').all();
  const company = db.prepare('SELECT * FROM company_profile WHERE id = 1').get() || {};
  res.json({ postings, company, lan_urls: getLanUrls() });
});

app.post('/api/job-postings', (req, res) => {
  const b = req.body || {};
  if (!b.title?.trim()) return res.status(400).json({ error: 'กรุณาระบุชื่อตำแหน่งหรือหัวข้อประกาศ' });
  const info = db.prepare(`
    INSERT INTO job_postings (title, department, vacancies, salary_range, requirements, benefits, status, is_announcement)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    b.title.trim(),
    b.department || 'ฝ่ายปฏิบัติการขนส่ง',
    Number(b.vacancies || 1),
    b.salary_range || '',
    b.requirements || '',
    b.benefits || '',
    b.status || 'เปิดรับสมัคร',
    b.is_announcement ? 1 : 0
  );
  res.json({ id: info.lastInsertRowid });
});

app.put('/api/job-postings/:id', (req, res) => {
  const b = req.body || {};
  db.prepare(`
    UPDATE job_postings SET title=?, department=?, vacancies=?, salary_range=?, requirements=?, benefits=?, status=?, is_announcement=?
    WHERE id=?
  `).run(
    b.title || '', b.department || '', Number(b.vacancies || 0), b.salary_range || '',
    b.requirements || '', b.benefits || '', b.status || 'เปิดรับสมัคร', b.is_announcement ? 1 : 0,
    req.params.id
  );
  res.json({ ok: true });
});

app.delete('/api/job-postings/:id', (req, res) => {
  db.prepare('DELETE FROM job_postings WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

app.get('/api/qr', async (req, res) => {
  const text = String(req.query.url || '').trim();
  if (!text) return res.status(400).send('Missing url');
  try {
    const svg = await QRCode.toString(text, { type: 'svg', margin: 2, width: 320 });
    res.setHeader('Content-Type', 'image/svg+xml');
    res.send(svg);
  } catch (err) {
    res.status(500).send(err.message);
  }
});

// ---------------- APP SETTINGS (DEMO MODE vs PRODUCTION MODE) ----------------
app.get('/api/app-settings', (req, res) => {
  const row = db.prepare("SELECT value FROM app_settings WHERE key = 'demo_mode'").get();
  res.json({ demo_mode: row ? row.value === '1' : true });
});

app.post('/api/app-settings', (req, res) => {
  const val = req.body?.demo_mode ? '1' : '0';
  db.prepare("INSERT INTO app_settings (key, value) VALUES ('demo_mode', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(val);
  res.json({ demo_mode: val === '1' });
});

// ---------------- VISITOR & ACCESS IP LOGS ----------------
app.get('/api/access-logs', (req, res) => {
  const { from = '', to = '', ip = '', q = '' } = req.query;
  const where = [];
  const params = [];
  if (from) { where.push('substr(visited_at, 1, 10) >= ?'); params.push(from); }
  if (to) { where.push('substr(visited_at, 1, 10) <= ?'); params.push(to); }
  if (ip) { where.push('ip_address LIKE ?'); params.push(`%${ip}%`); }
  if (q) {
    where.push('(ip_address LIKE ? OR device_type LIKE ? OR page_label LIKE ? OR actor_name LIKE ?)');
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }
  const logs = db.prepare(`
    SELECT * FROM access_logs
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY id DESC LIMIT 400
  `).all(...params);

  const byIp = db.prepare(`
    SELECT ip_address, device_type,
           COUNT(*) as visit_count,
           MAX(visited_at) as last_seen,
           GROUP_CONCAT(DISTINCT page_label) as pages
    FROM access_logs
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    GROUP BY ip_address
    ORDER BY last_seen DESC
    LIMIT 100
  `).all(...params);

  const qrCount = logs.filter((l) => l.page_label.includes('QR') || l.page_label.includes('สมัครงาน')).length;
  res.json({
    summary: {
      total_visits: logs.length,
      unique_ips: byIp.length,
      qr_job_visits: qrCount
    },
    byIp,
    logs
  });
});

app.get('/api/export/access-logs', (req, res) => {
  const rows = db.prepare('SELECT * FROM access_logs ORDER BY id DESC LIMIT 2000').all();
  const sheetData = rows.map((r) => ({
    'วัน-เวลา': r.visited_at,
    'IP Address': r.ip_address,
    'อุปกรณ์': r.device_type,
    'หน้าที่เปิดดู': r.page_label,
    'ผู้ใช้งาน': r.actor_name,
    'เส้นทาง URL': r.path
  }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sheetData.length ? sheetData : [{ 'หมายเหตุ': 'ยังไม่มีประวัติการเข้าดู' }]), 'VisitorIPLog');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  res.setHeader('Content-Disposition', 'attachment; filename="TMS_Visitor_IP_Logs.xlsx"');
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buf);
});

// ---------------- IT SYSTEM HEALTH, BACKUPS, ASSETS & HELPDESK ----------------
const backupsDir = path.join(__dirname, '..', 'data', 'backups');
if (!fs.existsSync(backupsDir)) fs.mkdirSync(backupsDir, { recursive: true });

app.get('/api/it/system-health', (req, res) => {
  const dbPath = path.join(__dirname, '..', 'data', 'tms.db');
  const dbSizeKb = fs.existsSync(dbPath) ? Math.round((fs.statSync(dbPath).size / 1024) * 10) / 10 : 0;

  let receiptsCount = 0;
  let receiptsSizeKb = 0;
  if (fs.existsSync(receiptsDir)) {
    const files = fs.readdirSync(receiptsDir);
    receiptsCount = files.length;
    for (const f of files) {
      try { receiptsSizeKb += fs.statSync(path.join(receiptsDir, f)).size / 1024; } catch { /* ignore */ }
    }
  }

  const backups = fs.existsSync(backupsDir)
    ? fs.readdirSync(backupsDir)
        .filter((f) => f.endsWith('.db'))
        .map((f) => {
          const st = fs.statSync(path.join(backupsDir, f));
          return { name: f, size_kb: Math.round((st.size / 1024) * 10) / 10, created_at: st.mtime.toLocaleString('sv-SE', { timeZone: 'Asia/Bangkok' }) };
        })
        .sort((a, b) => b.name.localeCompare(a.name))
    : [];

  const counts = {
    jobs: db.prepare('SELECT COUNT(*) as c FROM jobs').get().c,
    trucks: db.prepare('SELECT COUNT(*) as c FROM trucks').get().c,
    trailers: db.prepare('SELECT COUNT(*) as c FROM trailers').get().c,
    drivers: db.prepare('SELECT COUNT(*) as c FROM drivers').get().c,
    documents: db.prepare('SELECT COUNT(*) as c FROM documents').get().c,
    audit_logs: db.prepare('SELECT COUNT(*) as c FROM audit_logs').get().c,
    access_logs: db.prepare('SELECT COUNT(*) as c FROM access_logs').get().c,
    staff_users: db.prepare('SELECT COUNT(*) as c FROM staff_users').get().c
  };

  const demoRow = db.prepare("SELECT value FROM app_settings WHERE key = 'demo_mode'").get();
  const mem = process.memoryUsage();

  res.json({
    node_version: process.version,
    platform: `${os.platform()} (${os.arch()})`,
    hostname: os.hostname(),
    uptime_seconds: Math.round(process.uptime()),
    ram_used_mb: Math.round(mem.rss / 1024 / 1024),
    os_free_mem_mb: Math.round(os.freemem() / 1024 / 1024),
    os_total_mem_mb: Math.round(os.totalmem() / 1024 / 1024),
    db_size_kb: dbSizeKb,
    receipts_count: receiptsCount,
    receipts_size_kb: Math.round(receiptsSizeKb * 10) / 10,
    lan_urls: getLanUrls(),
    demo_mode: demoRow ? demoRow.value === '1' : true,
    counts,
    backups
  });
});

app.post('/api/it/backup-now', (req, res) => {
  const dbPath = path.join(__dirname, '..', 'data', 'tms.db');
  const stamp = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Bangkok' }).replace(/[: ]/g, '-');
  const fileName = `tms_backup_${stamp}.db`;
  fs.copyFileSync(dbPath, path.join(backupsDir, fileName));
  res.json({ ok: true, fileName });
});

app.get('/api/it/assets', (req, res) => {
  res.json(db.prepare('SELECT * FROM it_assets ORDER BY id DESC').all());
});

app.post('/api/it/assets', (req, res) => {
  const b = req.body || {};
  const cnt = db.prepare('SELECT COUNT(*) as c FROM it_assets').get().c;
  const code = b.asset_code?.trim() || `IT-${String(cnt + 1).padStart(3, '0')}`;
  const info = db.prepare(`
    INSERT INTO it_assets (asset_code, category, name, serial_or_sim, assigned_to, expiry_date, status, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(code, b.category || 'GPS ติดรถ', b.name || '', b.serial_or_sim || '', b.assigned_to || '', b.expiry_date || '', b.status || 'ใช้งานปกติ', b.notes || '');
  res.json({ id: info.lastInsertRowid, asset_code: code });
});

app.put('/api/it/assets/:id', (req, res) => {
  const b = req.body || {};
  db.prepare(`
    UPDATE it_assets SET asset_code=?, category=?, name=?, serial_or_sim=?, assigned_to=?, expiry_date=?, status=?, notes=?
    WHERE id=?
  `).run(b.asset_code, b.category, b.name, b.serial_or_sim || '', b.assigned_to || '', b.expiry_date || '', b.status || 'ใช้งานปกติ', b.notes || '', req.params.id);
  res.json({ ok: true });
});

app.delete('/api/it/assets/:id', (req, res) => {
  db.prepare('DELETE FROM it_assets WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

app.get('/api/it/tickets', (req, res) => {
  res.json(db.prepare('SELECT * FROM it_tickets ORDER BY id DESC').all());
});

app.post('/api/it/tickets', (req, res) => {
  const b = req.body || {};
  const ym = new Date().toISOString().slice(0, 7).replace('-', '');
  const cnt = db.prepare('SELECT COUNT(*) as c FROM it_tickets WHERE ticket_no LIKE ?').get(`ITK-${ym}-%`).c;
  const ticketNo = `ITK-${ym}-${String(cnt + 1).padStart(3, '0')}`;
  const info = db.prepare(`
    INSERT INTO it_tickets (ticket_no, report_date, reporter_name, department, category, priority, detail, status, resolution_note)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    ticketNo,
    b.report_date || new Date().toISOString().slice(0, 10),
    b.reporter_name || '',
    b.department || '',
    b.category || 'ระบบ TMS / วงแลน',
    b.priority || 'ปกติ',
    b.detail || '',
    b.status || 'รอรับเรื่อง',
    b.resolution_note || ''
  );
  res.json({ id: info.lastInsertRowid, ticket_no: ticketNo });
});

app.put('/api/it/tickets/:id', (req, res) => {
  const b = req.body || {};
  db.prepare(`
    UPDATE it_tickets SET status=?, resolution_note=?, priority=?
    WHERE id=?
  `).run(b.status || 'รอรับเรื่อง', b.resolution_note || '', b.priority || 'ปกติ', req.params.id);
  res.json({ ok: true });
});

app.delete('/api/it/tickets/:id', (req, res) => {
  db.prepare('DELETE FROM it_tickets WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ---------------- CROSS-DEPARTMENT LIVE DATA REQUEST HUB ----------------
app.get('/api/dept-requests', (req, res) => {
  const role = String(req.query.role || 'admin');
  let rows;
  if (role === 'admin' || role === 'it') {
    rows = db.prepare('SELECT * FROM dept_requests ORDER BY id DESC LIMIT 120').all();
  } else {
    rows = db.prepare(
      'SELECT * FROM dept_requests WHERE from_role = ? OR to_role = ? ORDER BY id DESC LIMIT 120'
    ).all(role, role);
  }
  const nowMs = Date.now();
  const enriched = rows.map((r) => {
    const expired = Boolean(r.expires_at && new Date(r.expires_at).getTime() < nowMs);
    return { ...r, is_expired: expired };
  });
  const pendingIncomingCount = enriched.filter(
    (r) => r.status === 'pending' && (r.to_role === role || role === 'admin')
  ).length;
  res.json({ requests: enriched, pendingIncomingCount });
});

app.post('/api/dept-requests', (req, res) => {
  const b = req.body || {};
  const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const cnt = db.prepare("SELECT COUNT(*) AS c FROM dept_requests WHERE req_no LIKE ?").get(`REQ-${today}-%`).c + 1;
  const reqNo = `REQ-${today}-${String(cnt).padStart(3, '0')}`;
  const info = db.prepare(`
    INSERT INTO dept_requests (
      req_no, from_role, from_user, to_role, data_type, target_ref, target_label,
      subject, detail, priority, status, allow_live_view
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)
  `).run(
    reqNo,
    b.from_role || 'admin',
    b.from_user || 'ผู้ใช้งาน',
    b.to_role || 'dispatcher',
    b.data_type || 'general',
    String(b.target_ref || ''),
    String(b.target_label || ''),
    b.subject || 'ขอข้อมูลข้ามแผนก',
    b.detail || '',
    b.priority || 'normal',
    b.allow_live_view === 0 ? 0 : 1
  );
  res.json({ id: info.lastInsertRowid, req_no: reqNo });
});

app.patch('/api/dept-requests/:id', (req, res) => {
  const b = req.body || {};
  const existing = db.prepare('SELECT * FROM dept_requests WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'ไม่พบคำขอนี้' });

  let expiresAt = existing.expires_at || '';
  if (b.status === 'approved' && b.duration_hours !== undefined) {
    const hrs = Number(b.duration_hours);
    expiresAt = hrs > 0 ? new Date(Date.now() + hrs * 3600000).toISOString() : '';
  }

  const nowIso = new Date().toISOString();
  db.prepare(`
    UPDATE dept_requests
    SET status = ?,
        response_note = ?,
        approved_by = ?,
        approved_at = ?,
        expires_at = ?,
        updated_at = datetime('now', 'localtime')
    WHERE id = ?
  `).run(
    b.status || existing.status,
    b.response_note !== undefined ? b.response_note : existing.response_note,
    b.approved_by || existing.approved_by || '',
    b.status === 'approved' || b.status === 'rejected' ? nowIso : existing.approved_at,
    expiresAt,
    req.params.id
  );
  res.json({ ok: true, expires_at: expiresAt });
});

app.get('/api/dept-requests/:id/live-data', (req, res) => {
  const viewerRole = String(req.query.role || 'dispatcher');
  const r = db.prepare('SELECT * FROM dept_requests WHERE id = ?').get(req.params.id);
  if (!r) return res.status(404).json({ error: 'ไม่พบคำขอข้อมูลนี้' });

  if (r.status !== 'approved' && r.status !== 'completed' && viewerRole !== 'admin') {
    return res.status(403).json({ error: 'คำขอนี้ยังไม่ได้รับการอนุมัติจากฝ่ายเจ้าของข้อมูล' });
  }
  if (r.expires_at && new Date(r.expires_at).getTime() < Date.now() && viewerRole !== 'admin') {
    return res.status(403).json({ error: 'สิทธิ์ดูข้อมูลสดชั่วคราวหมดอายุแล้ว กรุณาส่งคำขอใหม่', expired: true });
  }

  const canSeeSensitive = viewerRole === 'admin' || viewerRole === 'accounting';
  const ref = String(r.target_ref || '').trim();
  let liveRecord = null;
  let maskedFields = [];

  if (r.data_type === 'job' && ref) {
    const row = db.prepare(`
      SELECT j.*, t.plate_head, t.brand, d.name AS driver_name, d.phone AS driver_phone
      FROM jobs j
      LEFT JOIN trucks t ON j.truck_id = t.id
      LEFT JOIN drivers d ON j.driver_id = d.id
      WHERE j.id = ? OR j.job_no = ?
      LIMIT 1
    `).get(ref, ref);
    if (row) {
      liveRecord = {
        เลขใบงาน: row.job_no,
        วันที่วิ่ง: row.job_date,
        ลูกค้า: row.customer_name || '-',
        เส้นทาง: row.route_name || '-',
        ทะเบียนหัวลาก: row.plate_head || '-',
        พนักงานขับรถ: row.driver_name ? `${row.driver_name} (${row.driver_phone || '-'})` : '-',
        สถานะงาน: row.status || '-',
        สถานะ_POD: row.pod_returned ? 'ส่งคืนเอกสาร POD แล้ว ✓' : 'ยังค้างส่ง POD',
        เวลาเข้า_Gate_In: row.gate_in_time || '-',
        เวลาออก_Gate_Out: row.gate_out_time || '-',
        ชั่วโมงรอตู้: row.waiting_hours ? `${row.waiting_hours} ชม.` : '-',
        น้ำมันเติมจริง: `${row.actual_fuel_liters || 0} ลิตร (เกณฑ์ ${row.std_fuel_liters || 0} ล.)`,
        รูปหลักฐาน_POD: row.pod_image || ''
      };
      if (canSeeSensitive) {
        liveRecord['ค่าขนส่ง (รายรับ)'] = `฿${Number(row.revenue || 0).toLocaleString()}`;
        liveRecord['ค่าน้ำมันจริง'] = `฿${Number(row.fuel_cost || 0).toLocaleString()}`;
        liveRecord['กำไรขั้นต้น'] = `฿${Number(row.profit || 0).toLocaleString()}`;
      } else {
        maskedFields = ['ค่าขนส่ง (รายรับ)', 'กำไรขั้นต้น', 'ค่าเที่ยว พขร.'];
      }
    }
  } else if (r.data_type === 'truck' && ref) {
    const row = db.prepare('SELECT * FROM trucks WHERE id = ? OR plate_head = ? LIMIT 1').get(ref, ref);
    if (row) {
      liveRecord = {
        ทะเบียนหัวลาก: row.plate_head,
        ทะเบียนหางประจำ: row.plate_tail || '-',
        ยี่ห้อ_รุ่น: row.brand || '-',
        สถานะรถ: row.status || 'พร้อมวิ่ง',
        เลขไมล์ล่าสุด: `${Number(row.current_mileage || 0).toLocaleString()} กม.`,
        รอบเช็กระยะ_PM_ถัดไป: row.next_pm_mileage ? `${Number(row.next_pm_mileage).toLocaleString()} กม.` : '-',
        วันหมดอายุภาษี: row.tax_expiry || '-',
        วันหมดอายุประกันภัย: row.insurance_expiry || '-',
        หมายเหตุ: row.notes || '-'
      };
    }
  } else if (r.data_type === 'driver' && ref) {
    const row = db.prepare('SELECT * FROM drivers WHERE id = ? OR name = ? LIMIT 1').get(ref, ref);
    if (row) {
      liveRecord = {
        ชื่อ_พขร: row.name,
        เบอร์โทร: row.phone || '-',
        ประเภทใบขับขี่: row.license_type || '-',
        วันหมดอายุใบขับขี่: row.license_expiry || '-',
        สถานะการทำงาน: row.status || 'ปกติ'
      };
      if (canSeeSensitive) {
        liveRecord['เงินเดือนพื้นฐาน'] = `฿${Number(row.base_salary || 0).toLocaleString()}`;
      } else {
        maskedFields = ['เงินเดือนพื้นฐาน', 'ข้อมูลหักเงิน/บัญชี'];
      }
    }
  }

  res.json({
    fetched_at: new Date().toLocaleTimeString('th-TH', { hour12: false }),
    fetched_date: new Date().toLocaleDateString('th-TH'),
    data_type: r.data_type,
    live_record: liveRecord,
    masked_fields: maskedFields,
    expires_at: r.expires_at || ''
  });
});

app.delete('/api/dept-requests/:id', (req, res) => {
  db.prepare('DELETE FROM dept_requests WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ---------------- DAILY MULTI-BRAND FUEL PRICES & HISTORY ----------------
function ensureSeedFuelPrices() {
  const cnt = db.prepare('SELECT COUNT(*) AS c FROM daily_fuel_prices').get().c;
  if (cnt > 0) return;
  const brands = [
    { brand: 'PTT (ปตท.)', base: 32.94, prem: 44.94 },
    { brand: 'Bangchak (บางจาก)', base: 32.94, prem: 46.14 },
    { brand: 'PT (พีที)', base: 32.94, prem: 0 },
    { brand: 'Shell (เชลล์)', base: 33.44, prem: 49.84 },
    { brand: 'Caltex (คาลเท็กซ์)', base: 32.94, prem: 46.14 },
    { brand: 'Susco (ซัสโก้)', base: 32.94, prem: 0 }
  ];
  const stmt = db.prepare(`
    INSERT OR IGNORE INTO daily_fuel_prices (price_date, brand, diesel_b7, diesel_premium, source, note, updated_by)
    VALUES (?, ?, ?, ?, 'seed', 'ราคามาตรฐานเริ่มต้น (กดอัปเดตสดได้)', 'ระบบอัตโนมัติ')
  `);
  const offsets = [-0.5, -0.5, 0, 0, 0];
  for (let i = 4; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
    const delta = offsets[4 - i];
    for (const b of brands) {
      stmt.run(d, b.brand, Number((b.base + delta).toFixed(2)), b.prem ? Number((b.prem + delta).toFixed(2)) : 0);
    }
  }
}

app.get('/api/fuel-prices', (req, res) => {
  ensureSeedFuelPrices();
  const dateFilter = String(req.query.date || '').trim();
  const brandFilter = String(req.query.brand || '').trim();
  const limit = Math.min(365, Math.max(10, Number(req.query.limit || 180)));

  const where = [];
  const params = [];
  if (dateFilter) { where.push('price_date = ?'); params.push(dateFilter); }
  if (brandFilter) { where.push('brand = ?'); params.push(brandFilter); }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const history = db.prepare(`
    SELECT * FROM daily_fuel_prices
    ${whereSql}
    ORDER BY price_date DESC, brand ASC
    LIMIT ?
  `).all(...params, limit);

  // Latest per brand + diff vs previous recorded date for that brand
  const allBrands = db.prepare('SELECT DISTINCT brand FROM daily_fuel_prices ORDER BY brand ASC').all().map((x) => x.brand);
  const latestByBrand = allBrands.map((brand) => {
    const recent = db.prepare(`
      SELECT * FROM daily_fuel_prices WHERE brand = ? ORDER BY price_date DESC LIMIT 2
    `).all(brand);
    const cur = recent[0];
    const prev = recent[1];
    const diff = prev ? Number((cur.diesel_b7 - prev.diesel_b7).toFixed(2)) : 0;
    return { ...cur, diff };
  });

  const availableDates = db.prepare(`
    SELECT DISTINCT price_date FROM daily_fuel_prices ORDER BY price_date DESC LIMIT 90
  `).all().map((x) => x.price_date);

  res.json({ latestByBrand, history, availableDates });
});

app.post('/api/fuel-prices', (req, res) => {
  const b = req.body || {};
  const priceDate = String(b.price_date || new Date().toISOString().slice(0, 10));
  const brand = String(b.brand || 'PTT (ปตท.)').trim();
  const dieselB7 = Number(b.diesel_b7 || 0);
  const dieselPrem = Number(b.diesel_premium || 0);
  if (!brand || dieselB7 <= 0) {
    return res.status(400).json({ error: 'กรุณาระบุยี่ห้อปั๊มและราคาน้ำมันดีเซลให้ถูกต้อง' });
  }
  db.prepare(`
    INSERT INTO daily_fuel_prices (price_date, brand, diesel_b7, diesel_premium, source, note, updated_by, updated_at)
    VALUES (?, ?, ?, ?, 'manual', ?, ?, datetime('now', 'localtime'))
    ON CONFLICT(price_date, brand) DO UPDATE SET
      diesel_b7 = excluded.diesel_b7,
      diesel_premium = excluded.diesel_premium,
      source = 'manual',
      note = excluded.note,
      updated_by = excluded.updated_by,
      updated_at = datetime('now', 'localtime')
  `).run(priceDate, brand, dieselB7, dieselPrem, b.note || '', b.updated_by || 'ผู้ใช้งาน');
  res.json({ ok: true });
});

app.post('/api/fuel-prices/sync-live', async (req, res) => {
  const updatedBy = String(req.body?.updated_by || 'ดึงราคาสดอัตโนมัติ');
  const today = new Date().toISOString().slice(0, 10);
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const resp = await fetch('https://api.chnwt.dev/thai-oil-api/latest', { signal: controller.signal });
    clearTimeout(timer);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const json = await resp.json();
    const stations = json?.response?.stations || {};
    const apiDate = today;

    const brandMap = [
      ['ptt', 'PTT (ปตท.)'],
      ['bcp', 'Bangchak (บางจาก)'],
      ['ptg', 'PT (พีที)'],
      ['shell', 'Shell (เชลล์)'],
      ['caltex', 'Caltex (คาลเท็กซ์)'],
      ['susco', 'Susco (ซัสโก้)']
    ];

    const upsert = db.prepare(`
      INSERT INTO daily_fuel_prices (price_date, brand, diesel_b7, diesel_premium, source, note, updated_by, updated_at)
      VALUES (?, ?, ?, ?, 'live_api', ?, ?, datetime('now', 'localtime'))
      ON CONFLICT(price_date, brand) DO UPDATE SET
        diesel_b7 = excluded.diesel_b7,
        diesel_premium = excluded.diesel_premium,
        source = 'live_api',
        note = excluded.note,
        updated_by = excluded.updated_by,
        updated_at = datetime('now', 'localtime')
    `);

    let synced = 0;
    for (const [key, label] of brandMap) {
      const st = stations[key];
      if (!st) continue;
      const b7Raw = st.diesel_b7?.price || st.diesel?.price || st.diesel_b20?.price;
      const premRaw = st.premium_diesel?.price || st.hi_premium_diesel_s?.price || st.vpower_diesel?.price || 0;
      const b7 = parseFloat(b7Raw);
      const prem = parseFloat(premRaw) || 0;
      if (b7 > 0) {
        upsert.run(apiDate, label, b7, prem, `อัปเดตสดจากประกาศราคาประเทศไทย (${json?.response?.date || apiDate})`, updatedBy);
        synced++;
      }
    }
    if (synced === 0) throw new Error('ไม่พบข้อมูลราคาน้ำมันดีเซลจากแหล่งข้อมูลภายนอก');
    res.json({ ok: true, synced, date: apiDate, api_date: json?.response?.date || apiDate });
  } catch (err) {
    res.status(502).json({
      error: `ไม่สามารถเชื่อมต่อแหล่งราคาน้ำมันสดได้ชั่วคราว (${err.message}) — สามารถกด "บันทึก/อัปเดตราคาเอง" ได้ทันที`
    });
  }
});

app.delete('/api/fuel-prices/:id', (req, res) => {
  db.prepare('DELETE FROM daily_fuel_prices WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ---------------- DRIVER BLACKLIST & AUTO-SCREENING (INTERNAL PDPA) ----------------
app.get('/api/driver-blacklist', (req, res) => {
  const rows = db.prepare('SELECT * FROM driver_blacklist ORDER BY status ASC, id DESC').all();
  res.json(rows);
});

app.get('/api/driver-blacklist/check', (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) return res.json({ matched: false, records: [] });
  const like = `%${q}%`;
  const records = db.prepare(`
    SELECT * FROM driver_blacklist
    WHERE status = 'active'
      AND (full_name LIKE ? OR (id_card != '' AND id_card LIKE ?) OR (phone != '' AND phone LIKE ?))
    ORDER BY id DESC
  `).all(like, like, like);
  res.json({ matched: records.length > 0, records });
});

app.post('/api/driver-blacklist', (req, res) => {
  const b = req.body || {};
  if (!b.full_name || !String(b.full_name).trim()) {
    return res.status(400).json({ error: 'กรุณาระบุชื่อ-นามสกุลพนักงานขับรถ' });
  }
  const info = db.prepare(`
    INSERT INTO driver_blacklist (
      full_name, id_card, phone, offense_type, source_org, incident_date, detail, status, recorded_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?)
  `).run(
    String(b.full_name).trim(),
    String(b.id_card || '').trim(),
    String(b.phone || '').trim(),
    String(b.offense_type || 'ทิ้งรถ / ทิ้งงาน'),
    String(b.source_org || 'ภายในบริษัท'),
    String(b.incident_date || new Date().toISOString().slice(0, 10)),
    String(b.detail || ''),
    String(b.recorded_by || 'ผู้ดูแลระบบ')
  );
  // Also auto-flag matching internal driver record if exists
  if (b.driver_id) {
    db.prepare("UPDATE drivers SET status = 'บัญชีดำ' WHERE id = ?").run(b.driver_id);
  }
  res.json({ id: info.lastInsertRowid, ok: true });
});

app.patch('/api/driver-blacklist/:id', (req, res) => {
  const b = req.body || {};
  const status = b.status === 'cleared' ? 'cleared' : 'active';
  db.prepare('UPDATE driver_blacklist SET status = ?, detail = COALESCE(?, detail) WHERE id = ?')
    .run(status, b.detail !== undefined ? b.detail : null, req.params.id);
  res.json({ ok: true, status });
});

app.delete('/api/driver-blacklist/:id', (req, res) => {
  db.prepare('DELETE FROM driver_blacklist WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// Fast Healthcheck & Single-Roundtrip Bootstrap API (cuts 12 mobile requests -> 1)
app.get('/api/health', (req, res) => {
  res.json({ ok: true, ts: Date.now() });
});

app.get('/api/bootstrap', (req, res) => {
  const month = String(req.query.month || '');
  const role = String(req.query.role || 'admin');
  const jobs = db.prepare(`
    SELECT j.*, t.plate_head, t.plate_tail, d.name as driver_name,
           tr.plate_tail as trailer_plate, s.company_name as subcontractor_name
    FROM jobs j
    LEFT JOIN trucks t ON j.truck_id = t.id
    LEFT JOIN drivers d ON j.driver_id = d.id
    LEFT JOIN trailers tr ON j.trailer_id = tr.id
    LEFT JOIN subcontractors s ON j.subcontractor_id = s.id
    ${month ? "WHERE substr(j.job_date, 1, 7) = ?" : ""}
    ORDER BY j.job_date DESC, j.id DESC
  `).all(...(month ? [month] : []));
  const trucks = db.prepare('SELECT * FROM trucks ORDER BY id ASC').all();
  const trailers = db.prepare('SELECT * FROM trailers ORDER BY id ASC').all();
  const subcontractors = db.prepare('SELECT * FROM subcontractors ORDER BY id ASC').all();
  const drivers = db.prepare('SELECT * FROM drivers ORDER BY id ASC').all();
  const routes = db.prepare('SELECT * FROM routes ORDER BY id ASC').all();
  const fuelRates = db.prepare('SELECT * FROM fuel_rates ORDER BY min_price ASC').all();
  const maintenance = db.prepare(`
    SELECT m.*, t.plate_head FROM maintenance_logs m
    LEFT JOIN trucks t ON m.truck_id = t.id
    ORDER BY m.service_date DESC, m.id DESC
  `).all();
  let pendingIncomingCount = 0;
  try {
    pendingIncomingCount = role === 'admin'
      ? db.prepare("SELECT COUNT(*) AS c FROM dept_requests WHERE status = 'pending'").get().c
      : db.prepare("SELECT COUNT(*) AS c FROM dept_requests WHERE status = 'pending' AND to_role = ?").get(role).c;
  } catch {}
  res.json({
    jobs, trucks, trailers, subcontractors, drivers, routes, fuelRates, maintenance, pendingIncomingCount
  });
});

// Serve built frontend with gzip + immutable 30d caching for hashed /assets/*
const distPath = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distPath)) {
  const gzCache = new Map();
  app.use('/assets', (req, res, next) => {
    const ae = String(req.headers['accept-encoding'] || '');
    if (!ae.includes('gzip') || !/\.(js|css|svg)$/.test(req.path)) return next();
    const filePath = path.join(distPath, 'assets', path.basename(req.path));
    if (!fs.existsSync(filePath)) return next();
    let gz = gzCache.get(filePath);
    if (!gz) {
      gz = zlib.gzipSync(fs.readFileSync(filePath));
      gzCache.set(filePath, gz);
    }
    res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Cache-Control', 'public, max-age=2592000, immutable');
    res.setHeader('Vary', 'Accept-Encoding');
    res.type(path.extname(filePath));
    return res.send(gz);
  });
  app.use('/assets', express.static(path.join(distPath, 'assets'), { maxAge: '30d', immutable: true }));
  app.use(express.static(distPath, { maxAge: 0 }));
  app.get('/{*splat}', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  const nets = os.networkInterfaces();
  const lanIps = [];
  for (const list of Object.values(nets)) {
    for (const net of list || []) {
      if (net.family === 'IPv4' && !net.internal) lanIps.push(net.address);
    }
  }
  console.log(`\n🚛 ระบบบริหารรถหัวลาก (Truck TMS) พร้อมใช้งานแล้ว!`);
  console.log(`👉 เครื่องนี้เปิดที่: http://localhost:${PORT}`);
  for (const ip of lanIps) {
    console.log(`🌐 เครื่องอื่น / มือถือในวง Wi-Fi / LAN เดียวกันเปิดที่: http://${ip}:${PORT}`);
  }
  console.log('');
});
