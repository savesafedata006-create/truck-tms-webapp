/**
 * ============================================================================
 * 🚛 TRUCK TMS — GOOGLE SHEETS FULL ENTERPRISE EDITION (FREE 0 BAHT / 24x7)
 * Live URL: https://script.google.com/macros/s/AKfycbyRhhYTktG339H01RTj-V1i-wsGfRmyCdnPAzXKXQCnNr6gTpAW_yJVbYrl8sNpWlUjKw/exec
 * ============================================================================
 */

function doGet(e) {
  initSheetsIfNeeded();
  const mode = (e && e.parameter && e.parameter.mode) ? e.parameter.mode : 'app';
  const tpl = HtmlService.createTemplateFromFile('Index');
  tpl.initialMode = mode;
  tpl.webAppUrl = ScriptApp.getService().getUrl() || '';
  return tpl.evaluate()
    .setTitle('Truck TMS — ระบบบริหารงานขนส่งรถหัวลาก (Google Sheets Cloud)')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

const SCHEMA = {
  CompanyProfile: ['id', 'company_name', 'tax_id', 'branch', 'address', 'phone', 'bank_info'],
  StaffUsers: ['staff_code', 'full_name', 'role', 'password_pin', 'active'],
  Trucks: ['id', 'plate_head', 'plate_tail', 'brand', 'empty_km_l', 'loaded_km_l', 'tax_expiry', 'insurance_expiry', 'current_mileage', 'next_pm_mileage', 'status'],
  Trailers: ['id', 'plate_tail', 'trailer_type', 'status', 'current_location', 'drop_since_date', 'notes'],
  Drivers: ['id', 'doc_no', 'name', 'nickname', 'phone', 'line_id', 'id_card_no', 'id_card_expiry', 'license_type', 'license_no', 'license_expiry', 'port_pass_no', 'port_pass_expiry', 'address', 'emergency_contact', 'guarantor_name', 'guarantor_phone', 'base_salary', 'bank_account', 'deposit_amount', 'status', 'notes'],
  Tires: ['id', 'truck_plate', 'position', 'serial_no', 'brand', 'install_date', 'install_mileage', 'price', 'status'],
  Maintenance: ['id', 'req_no', 'req_date', 'truck_plate', 'requester_name', 'category', 'mileage', 'detail', 'garage_name', 'cost', 'status'],
  Subcontractors: ['id', 'company_name', 'phone', 'tax_id', 'bank_account', 'wht_rate'],
  Routes: ['id', 'customer_name', 'route_name', 'empty_km', 'loaded_km', 'base_freight', 'trip_fee'],
  FuelRates: ['id', 'min_price', 'max_price', 'surcharge_pct', 'surcharge_flat', 'note'],
  Jobs: [
    'id', 'job_no', 'job_date', 'customer_name', 'route_name', 'container_no', 'booking_no',
    'truck_plate', 'trailer_plate', 'driver_name', 'is_subcontract', 'subcontractor_name', 'subcontract_cost',
    'empty_km', 'loaded_km', 'diesel_price', 'base_freight', 'fuel_surcharge', 'extra_charge', 'total_revenue',
    'std_fuel', 'actual_fuel', 'fuel_diff', 'actual_fuel_cost', 'fuel_bonus',
    'trip_fee', 'allowance', 'toll_fee', 'net_profit', 'status', 'pod_received', 'billing_doc_no', 'notes'
  ],
  Documents: [
    'id', 'doc_type', 'doc_no', 'issue_date', 'due_date', 'customer_name', 'customer_tax_id',
    'subtotal', 'vat_rate', 'vat_amount', 'wht_rate', 'wht_amount', 'reimbursable_amount', 'reimbursable_note',
    'net_receivable', 'status', 'paid_date', 'wht_cert_no', 'items_json', 'notes'
  ],
  Expenses: ['id', 'expense_date', 'category', 'vendor_name', 'amount', 'liters', 'truck_plate', 'driver_name', 'is_tax_invoice', 'notes'],
  Incidents: ['id', 'warning_doc_no', 'incident_date', 'driver_name', 'warning_level', 'category', 'score_delta', 'location', 'rule_violated', 'description', 'signed_status'],
  ShiftHandovers: ['id', 'shift_date', 'shift_name', 'from_staff', 'to_staff', 'urgent_notes', 'breakdown_notes', 'fuel_notes', 'ack_by', 'ack_at'],
  JobPostings: ['id', 'title', 'department', 'vacancies', 'salary_range', 'requirements', 'benefits', 'status', 'is_announcement'],
  AuditLogs: ['created_at', 'actor', 'action', 'module', 'ref_no', 'summary']
};

function getSS() { return SpreadsheetApp.getActiveSpreadsheet(); }
function todayStr() { return Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd'); }
function nowStr() { return Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm:ss'); }

function initSheetsIfNeeded() {
  const ss = getSS();
  Object.keys(SCHEMA).forEach((name) => {
    let sh = ss.getSheetByName(name);
    if (!sh) {
      sh = ss.insertSheet(name);
      sh.appendRow(SCHEMA[name]);
      sh.getRange(1, 1, 1, SCHEMA[name].length).setFontWeight('bold').setBackground('#0f172a').setFontColor('#ffffff');
      sh.setFrozenRows(1);
    } else {
      // Ensure any newly added columns exist in row 1
      const lastCol = Math.max(1, sh.getLastColumn());
      const existingHeaders = sh.getRange(1, 1, 1, lastCol).getValues()[0];
      SCHEMA[name].forEach((colName) => {
        if (existingHeaders.indexOf(colName) === -1) {
          const nextCol = sh.getLastColumn() + 1;
          sh.getRange(1, nextCol).setValue(colName).setFontWeight('bold').setBackground('#0f172a').setFontColor('#ffffff');
        }
      });
    }
  });

  if (getSheetRows('CompanyProfile').length === 0) {
    appendRowObj('CompanyProfile', {
      id: 1,
      company_name: 'บริษัท ทรัค ทีเอ็มเอส โลจิสติกส์ จำกัด',
      tax_id: '0105566001234',
      branch: 'สำนักงานใหญ่',
      address: '88/8 ถ.สุขุมวิท ต.ทุ่งสุขลา อ.ศรีราชา จ.ชลบุรี 20230',
      phone: '038-123-456',
      bank_info: 'ธ.กสิกรไทย เลขบัญชี 123-4-56789-0 ชื่อบัญชี บจก. ทรัค ทีเอ็มเอส โลจิสติกส์'
    });
  }
  if (getSheetRows('StaffUsers').length === 0) {
    appendRowObj('StaffUsers', { staff_code: 'ADM01', full_name: 'เจ้าของกิจการ (Admin)', role: 'admin', password_pin: '1234', active: 1 });
    appendRowObj('StaffUsers', { staff_code: 'DSP01', full_name: 'ฝ่ายจัดรถ (กะเช้า)', role: 'dispatcher', password_pin: '1111', active: 1 });
    appendRowObj('StaffUsers', { staff_code: 'FUEL01', full_name: 'ฝ่ายคุมน้ำมัน', role: 'fuel', password_pin: '4444', active: 1 });
    appendRowObj('StaffUsers', { staff_code: 'ACC01', full_name: 'ฝ่ายบัญชี/การเงิน', role: 'accounting', password_pin: '2222', active: 1 });
    appendRowObj('StaffUsers', { staff_code: 'SLS01', full_name: 'ฝ่ายขาย/เซลล์', role: 'sales', password_pin: '3333', active: 1 });
    appendRowObj('StaffUsers', { staff_code: 'IT01', full_name: 'ฝ่ายไอที/ดูแลระบบ', role: 'it', password_pin: '9999', active: 1 });
  }
  if (getSheetRows('Trucks').length === 0) {
    appendRowObj('Trucks', { id: 1, plate_head: '70-4821 ชบ', plate_tail: '70-9102 ชบ', brand: 'Hino 700 (380HP)', empty_km_l: 3.5, loaded_km_l: 2.4, tax_expiry: '2026-12-31', insurance_expiry: '2026-12-31', current_mileage: 245000, next_pm_mileage: 250000, status: 'พร้อมใช้งาน' });
    appendRowObj('Trucks', { id: 2, plate_head: '70-5190 ชบ', plate_tail: '70-9244 ชบ', brand: 'Isuzu GXZ 360', empty_km_l: 3.6, loaded_km_l: 2.5, tax_expiry: '2027-03-15', insurance_expiry: '2027-03-15', current_mileage: 182000, next_pm_mileage: 190000, status: 'พร้อมใช้งาน' });
  }
  if (getSheetRows('Trailers').length === 0) {
    appendRowObj('Trailers', { id: 1, plate_tail: '70-9102 ชบ', trailer_type: 'หางก้าง 40 ฟุต (3 เพลา)', status: 'พ่วงกับหัวลาก', current_location: 'ลานจอดบริษัท', drop_since_date: '', notes: 'Twist Lock ครบ' });
    appendRowObj('Trailers', { id: 2, plate_tail: '70-9244 ชบ', trailer_type: 'หางก้าง 40 ฟุต (3 เพลา)', status: 'วางจอดที่โรงงานลูกค้า (Drop)', current_location: 'นิคมฯ ลาดกระบัง', drop_since_date: todayStr(), notes: 'จอดรอโหลด' });
    appendRowObj('Trailers', { id: 3, plate_tail: '70-9301 ชบ', trailer_type: 'หางก้าง 20 ฟุต', status: 'ว่างที่ลาน', current_location: 'ลานจอดแหลมฉบัง', drop_since_date: '', notes: 'พร้อมพ่วง' });
  }
  if (getSheetRows('Drivers').length === 0) {
    appendRowObj('Drivers', { id: 1, doc_no: 'DRV-001', name: 'สมชาย ใจดี', phone: '081-234-5678', id_card_no: '1-2001-00456-12-3', license_type: 'ท.3', license_expiry: '2027-08-15', base_salary: 13000, bank_account: 'กสิกรไทย 012-3-45678-9', status: 'พร้อมใช้งาน', notes: '' });
    appendRowObj('Drivers', { id: 2, doc_no: 'DRV-002', name: 'ประเสริฐ มั่นคง', phone: '089-876-5432', id_card_no: '1-2002-00789-45-6', license_type: 'ท.4', license_expiry: '2027-11-20', base_salary: 14000, bank_account: 'ไทยพาณิชย์ 405-1-23456-7', status: 'พร้อมใช้งาน', notes: '' });
  }
  if (getSheetRows('Subcontractors').length === 0) {
    appendRowObj('Subcontractors', { id: 1, company_name: 'หจก. อีสเทิร์น ทรัค (รถร่วม)', phone: '081-999-8877', tax_id: '0203561001122', bank_account: 'กสิกร 098-1-22334-4', wht_rate: 1 });
  }
  if (getSheetRows('FuelRates').length === 0) {
    appendRowObj('FuelRates', { id: 1, min_price: 0, max_price: 30.99, surcharge_pct: 0, surcharge_flat: 0, note: 'ราคาน้ำมันปกติ' });
    appendRowObj('FuelRates', { id: 2, min_price: 31.00, max_price: 33.99, surcharge_pct: 3, surcharge_flat: 0, note: 'ปรับขึ้น +3%' });
    appendRowObj('FuelRates', { id: 3, min_price: 34.00, max_price: 99.99, surcharge_pct: 6, surcharge_flat: 0, note: 'ปรับขึ้น +6%' });
  }
  if (getSheetRows('JobPostings').length === 0) {
    appendRowObj('JobPostings', { id: 1, title: 'พนักงานขับรถหัวลาก 18 ล้อ (ท.3 / ท.4)', department: 'ฝ่ายปฏิบัติการขนส่ง', vacancies: 3, salary_range: 'ฐาน 13,000 + ค่าเที่ยว + โบนัสน้ำมัน (รวม 26,000–38,000 บ.)', requirements: 'มีใบขับขี่ ท.3 หรือ ท.4 • มีประสบการณ์ลากตู้คอนเทนเนอร์', benefits: 'ประกันสังคม • โบนัสประหยัดน้ำมัน • เบี้ยขยัน', status: 'เปิดรับสมัคร', is_announcement: 0 });
  }
}

function getSheetRows(sheetName) {
  const sh = getSS().getSheetByName(sheetName);
  if (!sh) return [];
  const data = sh.getDataRange().getValues();
  if (data.length <= 1) return [];
  const headers = data[0];
  return data.slice(1).map((row, idx) => {
    const obj = { _row: idx + 2 };
    headers.forEach((h, i) => {
      let val = row[i];
      if (val instanceof Date) val = Utilities.formatDate(val, 'Asia/Bangkok', 'yyyy-MM-dd');
      obj[h] = val;
    });
    return obj;
  });
}

function nextId(sheetName) {
  const rows = getSheetRows(sheetName);
  if (rows.length === 0) return 1;
  return Math.max.apply(null, rows.map((r) => Number(r.id || 0))) + 1;
}

function appendRowObj(sheetName, obj) {
  const sh = getSS().getSheetByName(sheetName);
  const headers = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0];
  const row = headers.map((h) => (obj[h] !== undefined && obj[h] !== null ? obj[h] : ''));
  sh.appendRow(row);
  return obj;
}

function updateRowById(sheetName, id, patch) {
  const sh = getSS().getSheetByName(sheetName);
  const rows = getSheetRows(sheetName);
  const found = rows.find((r) => String(r.id) === String(id));
  if (!found) return false;
  const headers = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0];
  const updated = headers.map((h) => (patch[h] !== undefined ? patch[h] : found[h]));
  sh.getRange(found._row, 1, 1, headers.length).setValues([updated]);
  return true;
}

function logAudit(actor, action, moduleName, refNo, summary) {
  appendRowObj('AuditLogs', {
    created_at: nowStr(), actor: actor || 'System', action: action,
    module: moduleName, ref_no: String(refNo || ''), summary: summary
  });
}

// ============================================================================
// PUBLIC APIS
// ============================================================================
function apiLogin(role, staffCode, password) {
  initSheetsIfNeeded();
  const users = getSheetRows('StaffUsers').filter((u) => Number(u.active) === 1);
  const code = String(staffCode || '').trim().toUpperCase();
  const pass = String(password || '').trim();
  let matched = null;
  if (code) {
    matched = users.find((u) => String(u.staff_code).toUpperCase() === code && String(u.password_pin) === pass);
    if (matched && matched.role !== role && matched.role !== 'admin') {
      return { ok: false, error: 'รหัสพนักงานนี้ไม่ได้อยู่ในฝ่ายที่เลือก' };
    }
  } else {
    matched = users.find((u) => u.role === role && String(u.password_pin) === pass);
  }
  if (!matched) return { ok: false, error: 'รหัสพนักงาน หรือ รหัสผ่านไม่ถูกต้อง' };
  logAudit(`${matched.full_name} [${matched.staff_code}]`, 'LOGIN', 'เข้าสู่ระบบ', matched.staff_code, `เข้าใช้งานฝ่าย ${role}`);
  return { ok: true, user: { staff_code: matched.staff_code, full_name: matched.full_name, role: role } };
}

function apiGetPublicBoard() {
  initSheetsIfNeeded();
  return {
    company: getSheetRows('CompanyProfile')[0] || {},
    postings: getSheetRows('JobPostings').reverse()
  };
}

function apiLoadAll(month) {
  initSheetsIfNeeded();
  const m = month || todayStr().slice(0, 7);
  const allJobs = getSheetRows('Jobs').reverse();
  const jobs = m === 'all' ? allJobs : allJobs.filter((j) => String(j.job_date).startsWith(m));
  return {
    month: m,
    sheetUrl: getSS().getUrl(),
    company: getSheetRows('CompanyProfile')[0] || {},
    trucks: getSheetRows('Trucks'),
    trailers: getSheetRows('Trailers'),
    drivers: getSheetRows('Drivers'),
    tires: getSheetRows('Tires').reverse(),
    maintenance: getSheetRows('Maintenance').reverse(),
    subcontractors: getSheetRows('Subcontractors'),
    routes: getSheetRows('Routes'),
    fuelRates: getSheetRows('FuelRates'),
    jobs: jobs,
    allJobs: allJobs,
    documents: getSheetRows('Documents').reverse(),
    expenses: getSheetRows('Expenses').reverse(),
    incidents: getSheetRows('Incidents').reverse(),
    shiftHandovers: getSheetRows('ShiftHandovers').reverse().slice(0, 30),
    jobPostings: getSheetRows('JobPostings').reverse(),
    auditLogs: getSheetRows('AuditLogs').reverse().slice(0, 150),
    staffUsers: getSheetRows('StaffUsers')
  };
}

function apiSaveJob(b, actor) {
  const trucks = getSheetRows('Trucks');
  const rates = getSheetRows('FuelRates');
  const truck = trucks.find((t) => t.plate_head === b.truck_plate) || { empty_km_l: 3.5, loaded_km_l: 2.4 };
  const diesel = Number(b.diesel_price || 32.94);
  const baseFreight = Number(b.base_freight || 0);
  const extra = Number(b.extra_charge || 0);
  const tier = rates.find((r) => diesel >= Number(r.min_price) && diesel <= Number(r.max_price));
  const fuelSurcharge = tier ? Math.round((baseFreight * (Number(tier.surcharge_pct) / 100) + Number(tier.surcharge_flat)) * 100) / 100 : 0;
  const totalRevenue = Math.round((baseFreight + fuelSurcharge + extra) * 100) / 100;

  const emptyKm = Number(b.empty_km || 0);
  const loadedKm = Number(b.loaded_km || 0);
  const stdFuel = Math.round(((emptyKm / Number(truck.empty_km_l || 3.5)) + (loadedKm / Number(truck.loaded_km_l || 2.4)) + 5) * 10) / 10;
  const actualFuel = Number(b.actual_fuel || 0);
  const fuelDiff = actualFuel > 0 ? Math.round((stdFuel - actualFuel) * 10) / 10 : 0;
  const actualFuelCost = Math.round(actualFuel * diesel * 100) / 100;
  const fuelBonus = fuelDiff > 0 ? Math.round(fuelDiff * 5) : 0;
  const tripFee = Number(b.trip_fee || 0);
  const allowance = Number(b.allowance || 0);
  const tollFee = Number(b.toll_fee || 0);
  const isSub = b.is_subcontract ? 1 : 0;
  const subCost = Number(b.subcontract_cost || 0);

  const totalCost = isSub ? (subCost + tollFee) : (actualFuelCost + tripFee + allowance + tollFee + fuelBonus);
  const netProfit = Math.round((totalRevenue - totalCost) * 100) / 100;

  const jobDate = b.job_date || todayStr();
  const ym = jobDate.slice(0, 7).replace('-', '');
  const id = nextId('Jobs');
  const jobNo = `JOB-${ym}-${String(id).padStart(3, '0')}`;

  const rec = {
    id: id, job_no: jobNo, job_date: jobDate,
    customer_name: b.customer_name || '', route_name: b.route_name || '',
    container_no: b.container_no || '', booking_no: b.booking_no || '',
    truck_plate: isSub ? '' : (b.truck_plate || ''),
    trailer_plate: isSub ? '' : (b.trailer_plate || ''),
    driver_name: isSub ? '' : (b.driver_name || ''),
    is_subcontract: isSub, subcontractor_name: isSub ? (b.subcontractor_name || '') : '', subcontract_cost: subCost,
    empty_km: emptyKm, loaded_km: loadedKm, diesel_price: diesel,
    base_freight: baseFreight, fuel_surcharge: fuelSurcharge, extra_charge: extra, total_revenue: totalRevenue,
    std_fuel: stdFuel, actual_fuel: actualFuel, fuel_diff: fuelDiff, actual_fuel_cost: actualFuelCost, fuel_bonus: fuelBonus,
    trip_fee: tripFee, allowance: allowance, toll_fee: tollFee, net_profit: netProfit,
    status: b.status || 'กำลังวิ่ง', pod_received: b.pod_received ? 1 : 0, billing_doc_no: '', notes: b.notes || ''
  };
  appendRowObj('Jobs', rec);
  logAudit(actor, 'CREATE', 'ใบงาน', jobNo, `เปิดใบงาน ${jobNo} ลูกค้า ${rec.customer_name} ยอด ฿${totalRevenue}`);
  return { ok: true, job: rec };
}

function apiTogglePod(jobId, actor) {
  const j = getSheetRows('Jobs').find((r) => String(r.id) === String(jobId));
  if (!j) return { ok: false };
  const nextPod = Number(j.pod_received) === 1 ? 0 : 1;
  updateRowById('Jobs', jobId, { pod_received: nextPod, status: nextPod ? 'ปิดงาน' : j.status });
  logAudit(actor, 'UPDATE', 'ใบงาน', j.job_no, nextPod ? 'รับเอกสาร POD ครบแล้ว (ปิดงาน)' : 'ยกเลิกสถานะ POD');
  return { ok: true };
}

function apiAddTruck(b, actor) {
  const id = nextId('Trucks');
  appendRowObj('Trucks', {
    id: id, plate_head: b.plate_head, plate_tail: b.plate_tail || '', brand: b.brand || '',
    empty_km_l: Number(b.empty_km_l || 3.5), loaded_km_l: Number(b.loaded_km_l || 2.4),
    tax_expiry: b.tax_expiry || '', insurance_expiry: b.insurance_expiry || '',
    current_mileage: Number(b.current_mileage || 0), next_pm_mileage: Number(b.next_pm_mileage || 0),
    status: 'พร้อมใช้งาน'
  });
  logAudit(actor, 'CREATE', 'รถหัวลาก', b.plate_head, `เพิ่มรถหัวลาก ${b.plate_head}`);
  return { ok: true };
}

function apiUpdateTruckStats(id, patch, actor) {
  const tr = getSheetRows('Trucks').find((r) => String(r.id) === String(id));
  if (!tr) return { ok: false };
  updateRowById('Trucks', id, patch);
  logAudit(actor, 'UPDATE', 'รถหัวลาก', tr.plate_head, `อัปเดตเลขไมล์/วันหมดอายุ ${tr.plate_head}`);
  return { ok: true };
}

function apiAddDriverFull(b, actor) {
  const id = nextId('Drivers');
  const docNo = `DRV-${todayStr().slice(0, 7).replace('-', '')}-${String(id).padStart(3, '0')}`;
  appendRowObj('Drivers', {
    id: id, doc_no: docNo, name: b.name || '', nickname: b.nickname || '',
    phone: b.phone || '', line_id: b.line_id || '',
    id_card_no: b.id_card_no || '', id_card_expiry: b.id_card_expiry || '',
    license_type: b.license_type || 'ท.3', license_no: b.license_no || '', license_expiry: b.license_expiry || '',
    port_pass_no: b.port_pass_no || '', port_pass_expiry: b.port_pass_expiry || '',
    address: b.address || '', emergency_contact: b.emergency_contact || '',
    guarantor_name: b.guarantor_name || '', guarantor_phone: b.guarantor_phone || '',
    base_salary: Number(b.base_salary || 13000), bank_account: b.bank_account || '',
    deposit_amount: Number(b.deposit_amount || 0), status: b.status || 'พร้อมใช้งาน', notes: b.notes || ''
  });
  logAudit(actor, 'CREATE', 'ทะเบียน พขร.', docNo, `บันทึกประวัติ พขร. ${b.name}`);
  return { ok: true, doc_no: docNo };
}

function apiAddTire(b, actor) {
  const id = nextId('Tires');
  appendRowObj('Tires', {
    id: id, truck_plate: b.truck_plate || '', position: b.position || 'ล้อหน้าซ้าย (1L)',
    serial_no: b.serial_no || '', brand: b.brand || '',
    install_date: b.install_date || todayStr(), install_mileage: Number(b.install_mileage || 0),
    price: Number(b.price || 0), status: 'ใช้งานอยู่'
  });
  logAudit(actor, 'CREATE', 'ทะเบียนยาง', b.serial_no, `เปลี่ยนยาง ${b.truck_plate} ตำแหน่ง ${b.position} (SN: ${b.serial_no})`);
  return { ok: true };
}

function apiToggleTireStatus(id, status, actor) {
  updateRowById('Tires', id, { status: status });
  logAudit(actor, 'UPDATE', 'ทะเบียนยาง', `TIRE-${id}`, `เปลี่ยนสถานะยางเป็น ${status}`);
  return { ok: true };
}

function apiAddMaintenance(b, actor) {
  const id = nextId('Maintenance');
  const reqNo = `REP-${todayStr().slice(0, 7).replace('-', '')}-${String(id).padStart(3, '0')}`;
  appendRowObj('Maintenance', {
    id: id, req_no: reqNo, req_date: b.req_date || todayStr(),
    truck_plate: b.truck_plate || '', requester_name: b.requester_name || actor,
    category: b.category || 'ซ่อมทั่วไป', mileage: Number(b.mileage || 0),
    detail: b.detail || '', garage_name: b.garage_name || '',
    cost: Number(b.cost || 0), status: b.status || 'รออนุมัติซ่อม'
  });
  logAudit(actor, 'CREATE', 'ใบยื่นซ่อมรถ', reqNo, `ยื่นซ่อม ${b.truck_plate} (${b.category}) ยอด ฿${b.cost || 0}`);
  return { ok: true, req_no: reqNo };
}

function apiUpdateMaintenanceStatus(id, status, cost, actor) {
  const patch = { status: status };
  if (cost !== undefined && cost !== '') patch.cost = Number(cost);
  updateRowById('Maintenance', id, patch);
  logAudit(actor, 'UPDATE', 'ใบยื่นซ่อมรถ', `REP-${id}`, `อัปเดตสถานะซ่อมเป็น ${status}`);
  return { ok: true };
}

function apiAddSubcontractor(b, actor) {
  const id = nextId('Subcontractors');
  appendRowObj('Subcontractors', {
    id: id, company_name: b.company_name, phone: b.phone || '', tax_id: b.tax_id || '',
    bank_account: b.bank_account || '', wht_rate: Number(b.wht_rate || 1)
  });
  logAudit(actor, 'CREATE', 'รถร่วม 3PL', b.company_name, `เพิ่มบริษัทรถร่วม ${b.company_name}`);
  return { ok: true };
}

function apiSaveCompany(b, actor) {
  updateRowById('CompanyProfile', 1, b);
  logAudit(actor, 'UPDATE', 'ข้อมูลบริษัท', 'COMPANY', `อัปเดตข้อมูลนิติบุคคล ${b.company_name}`);
  return { ok: true };
}

function apiUpdateTrailer(id, status, location, actor) {
  const tr = getSheetRows('Trailers').find((r) => String(r.id) === String(id));
  if (!tr) return { ok: false };
  const dropDate = String(status).indexOf('Drop') >= 0 ? (tr.drop_since_date || todayStr()) : '';
  updateRowById('Trailers', id, { status: status, current_location: location, drop_since_date: dropDate });
  logAudit(actor, 'UPDATE', 'หางพ่วง Drop&Hook', tr.plate_tail, `เปลี่ยนสถานะเป็น ${status} @ ${location}`);
  return { ok: true };
}

function apiAddTrailer(b, actor) {
  const id = nextId('Trailers');
  appendRowObj('Trailers', {
    id: id, plate_tail: b.plate_tail, trailer_type: b.trailer_type || 'หางก้าง 40 ฟุต',
    status: b.status || 'ว่างที่ลาน', current_location: b.current_location || 'ลานจอดบริษัท',
    drop_since_date: String(b.status || '').indexOf('Drop') >= 0 ? todayStr() : '', notes: b.notes || ''
  });
  logAudit(actor, 'CREATE', 'หางพ่วง Drop&Hook', b.plate_tail, `เพิ่มหางพ่วง ${b.plate_tail}`);
  return { ok: true };
}

function apiCreateDocument(b, actor) {
  const docType = b.doc_type === 'RC' ? 'RC' : 'BN';
  const issueDate = b.issue_date || todayStr();
  const ym = issueDate.slice(0, 7).replace('-', '');
  const id = nextId('Documents');
  const docNo = `${docType}-${ym}-${String(id).padStart(3, '0')}`;
  const subtotal = Number(b.subtotal || 0);
  const vatRate = Number(b.vat_rate || 0);
  const vatAmount = Math.round(subtotal * (vatRate / 100) * 100) / 100;
  const whtRate = Number(b.wht_rate !== undefined ? b.wht_rate : 1);
  const whtAmount = subtotal >= 1000 ? Math.round(subtotal * (whtRate / 100) * 100) / 100 : 0;
  const reimb = Number(b.reimbursable_amount || 0);
  const netReceivable = Math.round((subtotal + vatAmount - whtAmount + reimb) * 100) / 100;

  appendRowObj('Documents', {
    id: id, doc_type: docType, doc_no: docNo, issue_date: issueDate, due_date: b.due_date || '',
    customer_name: b.customer_name || '', customer_tax_id: b.customer_tax_id || '',
    subtotal: subtotal, vat_rate: vatRate, vat_amount: vatAmount, wht_rate: whtRate, wht_amount: whtAmount,
    reimbursable_amount: reimb, reimbursable_note: b.reimbursable_note || '',
    net_receivable: netReceivable, status: docType === 'RC' ? 'รับเงินแล้ว' : 'รอชำระ',
    paid_date: docType === 'RC' ? issueDate : '', wht_cert_no: b.wht_cert_no || '',
    items_json: JSON.stringify(b.items || []), notes: b.notes || 'ค่าขนส่งสินค้าในประเทศ (ยกเว้น VAT ม.81(1)(ณ))'
  });
  logAudit(actor, 'CREATE', 'วางบิล/ใบเสร็จ', docNo, `ออกเอกสาร ${docNo} ลูกค้า ${b.customer_name} ยอดรับสุทธิ ฿${netReceivable}`);
  return { ok: true, doc_no: docNo };
}

function apiMarkDocPaid(docId, actor) {
  const doc = getSheetRows('Documents').find((r) => String(r.id) === String(docId));
  if (!doc) return { ok: false };
  updateRowById('Documents', docId, { status: 'รับเงินแล้ว', paid_date: todayStr() });
  logAudit(actor, 'PAYMENT', 'วางบิล/ใบเสร็จ', doc.doc_no, `บันทึกการรับเงินเอกสาร ${doc.doc_no} เรียบร้อยแล้ว`);
  return { ok: true };
}

function apiAddIncident(b, actor) {
  const id = nextId('Incidents');
  const incDate = b.incident_date || todayStr();
  const ym = incDate.slice(0, 7).replace('-', '');
  const level = b.warning_level || 'บันทึกพฤติกรรม / ตักเตือนด้วยวาจา';
  const docNo = (level.indexOf('หนังสือตักเตือน') >= 0 || level.indexOf('เลิกจ้าง') >= 0) ? `WRN-${ym}-${String(id).padStart(3, '0')}` : '';
  appendRowObj('Incidents', {
    id: id, warning_doc_no: docNo, incident_date: incDate, driver_name: b.driver_name || '',
    warning_level: level, category: b.category || '', score_delta: Number(b.score_delta || -5),
    location: b.location || '', rule_violated: b.rule_violated || 'ข้อบังคับความปลอดภัยและวินัยของบริษัท',
    description: b.description || '', signed_status: Number(b.score_delta || 0) >= 0 ? 'บันทึกชมเชย' : 'รอลงนามรับทราบ'
  });
  logAudit(actor, 'CREATE', 'พฤติกรรม/ใบเตือน', docNo || `INC-${id}`, `${level}: ${b.driver_name} (${b.category})`);
  return { ok: true, warning_doc_no: docNo };
}

function apiAddExpense(b, actor) {
  const id = nextId('Expenses');
  appendRowObj('Expenses', {
    id: id, expense_date: b.expense_date || todayStr(), category: b.category || 'ค่าน้ำมัน',
    vendor_name: b.vendor_name || '', amount: Number(b.amount || 0), liters: Number(b.liters || 0),
    truck_plate: b.truck_plate || '', driver_name: b.driver_name || '',
    is_tax_invoice: b.is_tax_invoice ? 1 : 0, notes: b.notes || ''
  });
  logAudit(actor, 'CREATE', 'ค่าใช้จ่าย', `EXP-${id}`, `บันทึก${b.category} ฿${b.amount} (${b.vendor_name})`);
  return { ok: true };
}

function apiAddShiftHandover(b, actor) {
  const id = nextId('ShiftHandovers');
  appendRowObj('ShiftHandovers', {
    id: id, shift_date: todayStr(), shift_name: b.shift_name || 'กะเช้า → กะดึก',
    from_staff: b.from_staff || actor, to_staff: b.to_staff || '',
    urgent_notes: b.urgent_notes || '', breakdown_notes: b.breakdown_notes || '',
    fuel_notes: b.fuel_notes || '', ack_by: '', ack_at: ''
  });
  logAudit(actor, 'CREATE', 'ส่งมอบกะ', `SHF-${id}`, `ส่งมอบกะ ${b.shift_name}`);
  return { ok: true };
}

function apiAckShift(id, ackBy) {
  updateRowById('ShiftHandovers', id, { ack_by: ackBy, ack_at: nowStr() });
  return { ok: true };
}

function apiAddJobPosting(b, actor) {
  const id = nextId('JobPostings');
  appendRowObj('JobPostings', {
    id: id, title: b.title || '', department: b.department || 'ฝ่ายปฏิบัติการขนส่ง',
    vacancies: Number(b.vacancies || 1), salary_range: b.salary_range || '',
    requirements: b.requirements || '', benefits: b.benefits || '',
    status: 'เปิดรับสมัคร', is_announcement: b.is_announcement ? 1 : 0
  });
  logAudit(actor, 'CREATE', 'บอร์ดสมัครงาน', `POST-${id}`, `ลงประกาศ ${b.title}`);
  return { ok: true };
}

function apiDriverSelfRegister(b) {
  initSheetsIfNeeded();
  const id = nextId('Drivers');
  const docNo = `DRV-${todayStr().slice(0, 7).replace('-', '')}-${String(id).padStart(3, '0')}`;
  appendRowObj('Drivers', {
    id: id, doc_no: docNo, name: b.name || '', phone: b.phone || '', id_card_no: b.id_card_no || '',
    license_type: b.license_type || 'ท.3', license_expiry: b.license_expiry || '',
    base_salary: 13000, bank_account: b.bank_account || '',
    status: 'รอสัมภาษณ์ / สมัครใหม่', notes: `สมัครตำแหน่ง: ${b.position || 'พขร.'} | ${b.notes || ''}`
  });
  logAudit(b.name || 'ผู้สมัครใหม่', 'CREATE', 'สมัครงาน พขร.', docNo, `ส่งใบสมัครออนไลน์ ${b.name} (${b.phone})`);
  return { ok: true, doc_no: docNo };
}

function apiAddStaffUser(b, actor) {
  appendRowObj('StaffUsers', {
    staff_code: String(b.staff_code || '').trim().toUpperCase(),
    full_name: b.full_name || '',
    role: b.role || 'dispatcher',
    password_pin: String(b.password_pin || '').trim(),
    active: 1
  });
  logAudit(actor, 'CREATE', 'รหัสพนักงาน', b.staff_code, `ลงทะเบียนรหัส ${b.staff_code} (${b.full_name})`);
  return { ok: true };
}
