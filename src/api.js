export async function api(path, options = {}) {
  const role = typeof window !== 'undefined' ? (window.localStorage.getItem('tms_role') || 'admin') : 'admin';
  const userName = typeof window !== 'undefined' ? (window.localStorage.getItem('tms_user_name') || '') : '';
  const headers = {
    'Content-Type': 'application/json',
    'X-TMS-Role': role,
    ...(userName ? { 'X-TMS-User': encodeURIComponent(userName) } : {}),
    ...(options.headers || {})
  };
  const res = await fetch(path, {
    headers,
    ...options
  });
  if (!res.ok) {
    let errMsg = `HTTP ${res.status}`;
    try {
      const text = await res.text();
      try {
        const parsed = JSON.parse(text);
        errMsg = parsed.error || text || errMsg;
      } catch {
        errMsg = text || errMsg;
      }
    } catch { /* ignore */ }
    throw new Error(errMsg);
  }
  return res.json();
}

export function fmtMoney(val) {
  return Number(val || 0).toLocaleString('th-TH', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  });
}

export function fmtNum(val, digits = 1) {
  return Number(val || 0).toLocaleString('th-TH', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  });
}

export function thaiBahtText(num) {
  const n = Number(num || 0);
  if (isNaN(n) || n === 0) return 'ศูนย์บาทถ้วน';
  const digits = ['ศูนย์', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า'];
  const units = ['', 'สิบ', 'ร้อย', 'พัน', 'หมื่น', 'แสน', 'ล้าน'];

  const convertInt = (str) => {
    let out = '';
    const len = str.length;
    for (let i = 0; i < len; i++) {
      const d = parseInt(str[i], 10);
      const pos = len - i - 1;
      const unitIdx = pos % 6;
      if (d === 0) {
        if (pos > 0 && unitIdx === 0) out += 'ล้าน';
        continue;
      }
      if (unitIdx === 1 && d === 1) out += 'สิบ';
      else if (unitIdx === 1 && d === 2) out += 'ยี่สิบ';
      else if (unitIdx === 0 && d === 1 && len > 1 && str[i - 1] !== '0') out += 'เอ็ด';
      else out += digits[d] + units[unitIdx];
      if (pos > 0 && unitIdx === 0) out += 'ล้าน';
    }
    return out;
  };

  const fixed = Math.abs(n).toFixed(2);
  const [intPart, decPart] = fixed.split('.');
  let text = (n < 0 ? 'ลบ' : '') + (parseInt(intPart, 10) > 0 ? convertInt(intPart) + 'บาท' : '');
  if (decPart === '00') text += 'ถ้วน';
  else text += convertInt(decPart) + 'สตางค์';
  return text;
}

export function buildOfficialA4Html(title = 'Truck TMS Official Form', elementId = 'printable-payslip') {
  const el = document.getElementById(elementId);
  if (!el) return '';
  let inlineCss = '';
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      const rules = Array.from(sheet.cssRules || []);
      inlineCss += rules.map((r) => r.cssText).join('\n') + '\n';
    } catch {
      // ignore cross-origin sheets
    }
  }
  return `<!doctype html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <title>${title}</title>
  <link href="https://fonts.googleapis.com/css2?family=Kanit:wght@300;400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    ${inlineCss}
    @page { size: A4 portrait; margin: 10mm 12mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { font-family: 'Kanit', 'Thonburi', 'Tahoma', sans-serif; background: #e2e8f0; margin: 0; padding: 20px; color: #0f172a; }
    .a4-sheet { width: 210mm; min-height: 297mm; margin: 0 auto; background: #ffffff; padding: 14mm 15mm; box-shadow: 0 10px 30px rgba(15, 23, 42, 0.15); }
    .print-bar { width: 210mm; margin: 0 auto 12px auto; display: flex; justify-content: flex-end; }
    .print-btn { background: #2563eb; color: #fff; border: none; padding: 8px 18px; border-radius: 8px; font-family: inherit; font-size: 13px; font-weight: 600; cursor: pointer; }
    @media print {
      body { background: #ffffff !important; padding: 0 !important; margin: 0 !important; }
      .print-bar { display: none !important; }
      .a4-sheet { width: 100% !important; min-height: auto !important; padding: 0 !important; margin: 0 !important; box-shadow: none !important; }
      table { page-break-inside: auto; }
      tr { page-break-inside: avoid; break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div class="print-bar"><button class="print-btn" onclick="window.print()">🖨️ สั่งพิมพ์ A4 / Save as PDF</button></div>
  <div class="a4-sheet">${el.innerHTML}</div>
</body>
</html>`;
}

export function printOfficialA4(title = 'Truck TMS Official Form') {
  const html = buildOfficialA4Html(title);
  if (!html) return window.print();
  const win = window.open('', '_blank', 'width=900,height=1100');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 400);
  } else {
    window.print();
  }
}


