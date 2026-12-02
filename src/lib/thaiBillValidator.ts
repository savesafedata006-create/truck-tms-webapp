/**
 * NK98 Thai Bill OCR Anti-Hallucination Validator (TypeScript / Next.js / Cloudflare Workers)
 * Zero Dependencies | Integer Satang Math Gate | Thai Baht-Text Cross-Check | Mod-11 Tax ID
 */

export interface OcrBillItem {
  description: string;
  quantity?: number | null;
  unit_price?: number | string | null;
  total_price?: number | string | null;
}

export interface OcrBillInput {
  vendor_tax_id?: string | null;
  document_date?: string | null;
  items?: OcrBillItem[];
  subtotal?: number | string | null;
  vat?: number | string | null;
  grand_total?: number | string | null;
  raw_text_baht?: string | null;
}

export interface ValidationIssue {
  field: string;
  code: string;
  detail: string;
}

export interface BillValidationResult {
  status: 'GREEN_AUTO_PASS' | 'YELLOW_NEEDS_REVIEW' | 'RED_BLOCKED';
  normalized_date: string | null;
  parsed_baht_text_thb: number | null;
  red_errors: ValidationIssue[];
  yellow_warnings: ValidationIssue[];
}

export function toSatang(value?: number | string | null): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = typeof value === 'string'
    ? parseFloat(value.replace(/[,\s฿บาท]/g, ''))
    : value;
  return Number.isFinite(num) ? Math.round(num * 100) : null;
}

/** Validate 13-digit Thai Tax ID / National ID using Modulo-11 checksum. */
export function validateThaiTaxId(taxId?: string | null): { valid: boolean; normalized: string | null; reason: string } {
  if (!taxId) return { valid: false, normalized: null, reason: 'MISSING_TAX_ID' };
  const digits = String(taxId).replace(/\D/g, '');
  if (digits.length !== 13) return { valid: false, normalized: digits, reason: `INVALID_LENGTH (${digits.length} != 13)` };
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += parseInt(digits[i], 10) * (13 - i);
  const checkDigit = (11 - (sum % 11)) % 10;
  if (checkDigit !== parseInt(digits[12], 10)) {
    return { valid: false, normalized: digits, reason: `CHECKSUM_MISMATCH (expected ${checkDigit}, got ${digits[12]})` };
  }
  return { valid: true, normalized: digits, reason: 'OK' };
}

const THAI_DIGITS: Record<string, number> = {
  'ศูนย์': 0, 'หนึ่ง': 1, 'เอ็ด': 1, 'สอง': 2, 'ยี่': 2,
  'สาม': 3, 'สี่': 4, 'ห้า': 5, 'หก': 6, 'เจ็ด': 7, 'แปด': 8, 'เก้า': 9,
};
const THAI_UNITS: Record<string, number> = {
  'สิบ': 10, 'ร้อย': 100, 'พัน': 1000, 'หมื่น': 10000, 'แสน': 100000,
};

function parseThaiIntSection(text: string): number | null {
  const s = text.trim();
  if (!s || s === 'ศูนย์') return 0;
  const tokens = s.match(/(ศูนย์|หนึ่ง|เอ็ด|สอง|ยี่|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|สิบ|ร้อย|พัน|หมื่น|แสน)/g);
  if (!tokens || tokens.join('') !== s) return null;
  let total = 0;
  let current = 0;
  for (const tok of tokens) {
    if (tok in THAI_DIGITS) {
      current = THAI_DIGITS[tok];
    } else if (tok in THAI_UNITS) {
      total += (current === 0 ? 1 : current) * THAI_UNITS[tok];
      current = 0;
    }
  }
  return total + current;
}

/** Parse Thai Baht text (e.g. 'สามพันห้าร้อยบาทห้าสิบสตางค์') to integer satang. */
export function parseThaiBahtText(text?: string | null): number | null {
  if (!text) return null;
  const s = String(text).replace(/[\s()\-_=]+/g, '').replace(/ถ้วน/g, '');
  if (!s.includes('บาท') && !s.includes('สตางค์')) return null;

  let bahtPart = '';
  let satangPart = '';
  if (s.includes('บาท')) {
    const [b, rest] = s.split('บาท');
    bahtPart = b;
    if (rest && rest.includes('สตางค์')) satangPart = rest.split('สตางค์')[0];
  } else if (s.includes('สตางค์')) {
    satangPart = s.split('สตางค์')[0];
  }

  let bahtVal = 0;
  if (bahtPart) {
    for (const chunk of bahtPart.split('ล้าน')) {
      const parsed = parseThaiIntSection(chunk);
      if (parsed === null) return null;
      bahtVal = bahtVal * 1_000_000 + parsed;
    }
  }

  let satangVal = 0;
  if (satangPart) {
    const parsedS = parseThaiIntSection(satangPart);
    if (parsedS === null || parsedS >= 100) return null;
    satangVal = parsedS;
  }

  return bahtVal * 100 + satangVal;
}

const THAI_MONTHS: Record<string, number> = {
  'ม.ค.': 1, 'มกราคม': 1, 'ก.พ.': 2, 'กุมภาพันธ์': 2, 'มี.ค.': 3, 'มีนาคม': 3,
  'เม.ย.': 4, 'เมษายน': 4, 'พ.ค.': 5, 'พฤษภาคม': 5, 'มิ.ย.': 6, 'มิถุนายน': 6,
  'ก.ค.': 7, 'กรกฎาคม': 7, 'ส.ค.': 8, 'สิงหาคม': 8, 'ก.ย.': 9, 'กันยายน': 9,
  'ต.ค.': 10, 'ตุลาคม': 10, 'พ.ย.': 11, 'พฤศจิกายน': 11, 'ธ.ค.': 12, 'ธันวาคม': 12,
};

export function normalizeThaiDate(rawDate?: string | null): { valid: boolean; iso_date: string | null; reason: string } {
  if (!rawDate) return { valid: false, iso_date: null, reason: 'MISSING_DATE' };
  const thaiNumMap: Record<string, string> = { '๐':'0','๑':'1','๒':'2','๓':'3','๔':'4','๕':'5','๖':'6','๗':'7','๘':'8','๙':'9' };
  const s = String(rawDate).trim().replace(/[๐-๙]/g, ch => thaiNumMap[ch] || ch);
  const toCE = (y: number) => (y < 100 ? (y >= 40 ? 2500 + y - 543 : 2000 + y) : (y >= 2400 ? y - 543 : y));
  const pad = (n: number, len = 2) => String(n).padStart(len, '0');

  let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (m) {
    const [y, mo, d] = [toCE(+m[1]), +m[2], +m[3]];
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && y >= 2000 && y <= 2100) {
      return { valid: true, iso_date: `${pad(y, 4)}-${pad(mo)}-${pad(d)}`, reason: 'OK' };
    }
  }
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (m) {
    const [d, mo, y] = [+m[1], +m[2], toCE(+m[3])];
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && y >= 2000 && y <= 2100) {
      return { valid: true, iso_date: `${pad(y, 4)}-${pad(mo)}-${pad(d)}`, reason: 'OK' };
    }
  }
  for (const [name, mo] of Object.entries(THAI_MONTHS)) {
    if (s.includes(name)) {
      const nums = s.match(/\d+/g);
      if (nums && nums.length >= 2) {
        const d = +nums[0];
        const y = toCE(+nums[nums.length - 1]);
        if (d >= 1 && d <= 31 && y >= 2000 && y <= 2100) {
          return { valid: true, iso_date: `${pad(y, 4)}-${pad(mo)}-${pad(d)}`, reason: 'OK' };
        }
      }
    }
  }
  return { valid: false, iso_date: null, reason: `UNPARSEABLE_DATE (${rawDate})` };
}

export function validateOcrBill(bill: OcrBillInput, toleranceSatang = 2): BillValidationResult {
  const red_errors: ValidationIssue[] = [];
  const yellow_warnings: ValidationIssue[] = [];

  if (bill.vendor_tax_id) {
    const tx = validateThaiTaxId(bill.vendor_tax_id);
    if (!tx.valid) red_errors.push({ field: 'vendor_tax_id', code: 'INVALID_TAX_ID', detail: tx.reason });
  } else {
    yellow_warnings.push({ field: 'vendor_tax_id', code: 'MISSING_TAX_ID', detail: 'ไม่พบเลขผู้เสียภาษี 13 หลัก' });
  }

  const dt = normalizeThaiDate(bill.document_date);
  if (!dt.valid) yellow_warnings.push({ field: 'document_date', code: 'INVALID_DATE', detail: dt.reason });

  const items = bill.items ?? [];
  let sumLinesSat = 0;
  items.forEach((it, idx) => {
    const unitSat = toSatang(it.unit_price);
    const lineSat = toSatang(it.total_price);
    if (lineSat === null) {
      yellow_warnings.push({ field: `items[${idx}].total_price`, code: 'NULL_LINE_TOTAL', detail: 'อ่านยอดบรรทัดไม่ออก' });
      return;
    }
    sumLinesSat += lineSat;
    if (it.quantity !== null && it.quantity !== undefined && unitSat !== null) {
      const expected = Math.round(it.quantity * unitSat);
      if (Math.abs(expected - lineSat) > toleranceSatang) {
        red_errors.push({
          field: `items[${idx}].total_price`,
          code: 'LINE_MATH_MISMATCH',
          detail: `qty(${it.quantity}) * unit(${(unitSat / 100).toFixed(2)}) = ${(expected / 100).toFixed(2)} != ${(lineSat / 100).toFixed(2)}`,
        });
      }
    }
  });

  const subtotalSat = toSatang(bill.subtotal);
  const vatSat = toSatang(bill.vat) ?? 0;
  const grandSat = toSatang(bill.grand_total);

  if (grandSat === null) {
    red_errors.push({ field: 'grand_total', code: 'MISSING_GRAND_TOTAL', detail: 'ไม่พบยอดรวมสุทธิ' });
  }
  if (items.length > 0 && subtotalSat !== null && Math.abs(sumLinesSat - subtotalSat) > toleranceSatang) {
    red_errors.push({
      field: 'subtotal',
      code: 'SUBTOTAL_MISMATCH',
      detail: `ผลรวมรายการ (${(sumLinesSat / 100).toFixed(2)}) != Subtotal (${(subtotalSat / 100).toFixed(2)})`,
    });
  }
  if (subtotalSat !== null && grandSat !== null && Math.abs((subtotalSat + vatSat) - grandSat) > toleranceSatang) {
    red_errors.push({
      field: 'grand_total',
      code: 'GRAND_TOTAL_MISMATCH',
      detail: `Subtotal(${(subtotalSat / 100).toFixed(2)}) + VAT(${(vatSat / 100).toFixed(2)}) != GrandTotal(${(grandSat / 100).toFixed(2)})`,
    });
  }

  const parsedBahtSat = bill.raw_text_baht ? parseThaiBahtText(bill.raw_text_baht) : null;
  if (bill.raw_text_baht) {
    if (parsedBahtSat === null) {
      yellow_warnings.push({ field: 'raw_text_baht', code: 'UNPARSEABLE_BAHT_TEXT', detail: `แปลงตัวอักษรไทยไม่ได้: ${bill.raw_text_baht}` });
    } else if (grandSat !== null && Math.abs(parsedBahtSat - grandSat) > toleranceSatang) {
      red_errors.push({
        field: 'grand_total',
        code: 'BAHT_TEXT_CONTRADICTION',
        detail: `ตัวอักษรไทย '${bill.raw_text_baht}' (${(parsedBahtSat / 100).toFixed(2)}) ขัดแย้งกับตัวเลข (${(grandSat / 100).toFixed(2)})`,
      });
    }
  }

  const status = red_errors.length > 0
    ? 'RED_BLOCKED'
    : yellow_warnings.length > 0
      ? 'YELLOW_NEEDS_REVIEW'
      : 'GREEN_AUTO_PASS';

  return {
    status,
    normalized_date: dt.iso_date,
    parsed_baht_text_thb: parsedBahtSat !== null ? parsedBahtSat / 100 : null,
    red_errors,
    yellow_warnings,
  };
}
