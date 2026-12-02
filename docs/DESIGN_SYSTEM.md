# Truck TMS Pro — CSS & UI/UX Design System

> เอกสารคู่มือ CSS และมาตรฐานการออกแบบ UI/UX สำหรับโปรเจกต์ `truck-tms-pro` (`home-v2`)  
> จัดทำเพื่อซัพพอร์ตการพัฒนาเฟส 1–4 ในแชทหลัก (`3c824208-4f3b-4a47-ad70-6850b5e4cd53`) และนักพัฒนาที่รับช่วงต่อ

---

## 1. Brand Identity & Design Tokens (`src/app/globals.css`)

ระบบยึดโทน **Maritime Logistics Enterprise** (สะอาด คมชัด อ่านตัวเลขการเงินง่าย ระดับ Flexport / Stripe / Linear)

| Token | Light (Daylight Crisp) | Warm Paper (`data-theme="warm"`) | Night Shift (`data-theme="dark"`) | การใช้งาน |
| :--- | :--- | :--- | :--- | :--- |
| `--tms-bg-canvas` | `#f1f5f9` | `#f3ede0` | `#0b1120` | พื้นหลังหลักของหน้า |
| `--tms-bg-surface` | `#ffffff` | `#fcfaf4` | `#111827` | พื้นหลังการ์ด / ตาราง / Modal |
| `--tms-bg-subtle` | `#f8fafc` | `#f6f1e6` | `#1e293b` | แถบหัวตาราง / ช่องสรุปย่อย |
| `--tms-border` | `#e2e8f0` | `#e2d9c5` | `#283548` | เส้นขอบการ์ดและตาราง 1px |
| `--tms-text-primary` | `#0f172a` | `#292524` | `#f1f5f9` | หัวข้อหลัก / ตัวเลข KPI |
| `--tms-brand-navy` | `#102336` | `#102336` | `#102336` | Sidebar และ Header พิเศษ |
| `--tms-brand-teal` | `#195c72` | `#195c72` | `#195c72` | ปุ่มหลัก (Primary CTA) / Focus Ring |
| `--tms-brand-cyan` | `#06b6d4` | `#06b6d4` | `#06b6d4` | Active indicator / Accent |

---

## 2. Typography Pairing (`src/app/layout.tsx`)

- **Thai & UI Sans:** `Noto Sans Thai` (`--font-noto-thai`) พร้อม `line-height: 1.6` และ `-webkit-font-smoothing: antialiased` เพื่อให้สระ-วรรณยุกต์ภาษาไทยไม่ซ้อนทับและอ่านสบายตาตลอดกะงาน
- **Data, IDs & Financial Mono:** `JetBrains Mono` (`--font-jetbrains-mono`) ผูกเข้ากับคลาส `font-mono` ของ Tailwind อัตโนมัติ พร้อม `font-variant-numeric: tabular-nums` ในทุก `<table>`, `<th>`, `<td>` และ `.font-mono` เพื่อให้เลขบุ๊กกิ้ง (`BK-0148`), เบอร์ตู้ (`MSCU1234567`), ทะเบียนรถ และยอดเงินบาทเรียงตรงแนวคอลัมน์ 100%

---

## 3. Reusable CSS Utility Classes (พร้อมใช้ในเฟส 2–4)

สามารถเรียกใช้คลาสเหล่านี้ร่วมกับ Tailwind ได้ทันทีจาก `src/app/globals.css`:

| Class | การใช้งานแนะนำ |
| :--- | :--- |
| `.tms-card` | การ์ดมาตรฐานพร้อม border, radius 16px, shadow และเปลี่ยนสีตาม 3 ธีมอัตโนมัติ |
| `.tms-card-interactive` | เพิ่มคู่กับ `.tms-card` สำหรับการ์ดที่กดได้ (ยกตัวเบาๆ `-1px` + shadow ลุ่มลึกตอน hover) |
| `.tms-btn-primary` | ปุ่ม Primary สี Maritime Teal พร้อม inner highlight และ hover glow |
| `.tms-btn-secondary` | ปุ่ม Secondary ที่ปรับสีพื้น/ขอบอัตโนมัติในทั้ง 3 ธีม |
| `.tms-glass` | Dark glassmorphism (`backdrop-filter: blur(16px)`) สำหรับ Modal/HUD พิเศษ |
| `.portal-mesh` | พื้นหลัง Gradient ระดับ Enterprise สำหรับหน้า Portal Login 8 แผนก |
| `.tms-animate-in` | แอนิเมชัน Fade-Up นุ่มนวล (`0.24s`) สำหรับเนื้อหาหน้าหรือการ์ดใหม่ |
| `.tms-popup-in` | แอนิเมชัน Slide-In จากขวาสำหรับ Real-Time Alert Popup ใน `AppShell.tsx` |
| `.tms-modal-in` | แอนิเมชัน Scale-In สำหรับ `PortalLoginModal` และ `CommandPalette` |
| `.tms-skeleton` | Shimmer loading placeholder ที่ปรับสีตามธีม |
| `.tms-ocr-green` / `.tms-ocr-yellow` / `.tms-ocr-red` | ป้ายสถานะไฟจราจร 🟢/🟡/🔴 สำหรับ **Phase 3 Thai Bill OCR Validator (`thaiBillValidator.ts`)** รองรับทั้ง Light & Dark Mode |
| `[data-density="compact"]` | โหมดตารางแน่นพิเศษ (ใส่ attribute ที่ `<html>` หรือ wrapper ตาราง) สำหรับหน้าจัดรถ/บัญชีที่มีข้อมูลเยอะ |
| `.safe-bottom` | กันขอบล่างจอมือถือ iOS/Android PWA (เหมาะกับหน้า Driver App `/driver`) |

---

## 4. กฎการเขียน Tailwind ให้รองรับทั้ง 3 ธีม (Theme-Safe Rules)

1. **ใช้สี Neutral มาตรฐาน (`bg-white`, `bg-slate-50`, `bg-slate-100`, `border-slate-200`, `text-slate-900/700/500`)** — `globals.css` มีกฎ override ครบทั้ง Warm Paper และ Night Shift Dark รวมถึง `select option`, `placeholder`, และ `tbody tr:hover`
2. **ใช้ Semantic Status Tints มาตรฐาน (`bg-emerald-50`, `bg-rose-50`, `bg-amber-50`, `bg-cyan-50`, `bg-indigo-50`, `bg-teal-50`)** — ในโหมดกะดึก (`data-theme="dark"`) ระบบแปลงเป็นพื้นโปร่งแสง 14% + ตัวอักษรพาสเทลคมชัดอัตโนมัติ ไม่แสบตา
3. **หลีกเลี่ยง Hardcoded Inline Hex ในเนื้อหาหลัก** — ยกเว้นส่วนหัวแบรนด์สีเข้ม (`#102336`) หรือเอกสารพิมพ์ A4
4. **งานพิมพ์ A4 (`/print`, วางบิล, ใบเสร็จ, 50 ทวิ):** ใส่คลาส `.no-print` ให้ปุ่มควบคุมและแถบเมนูทั้งหมด ระบบจะบังคับพื้นหลังขาว + ตัวหนังสือดำให้อัตโนมัติแม้ผู้ใช้เปิด Dark Mode อยู่

---

## 5. ข้อเสนอแนะต่อยอด UX เล็กๆ สำหรับแชทหลัก (Optional Micro-Polish)

- เพิ่มคลาส `tms-popup-in` ที่การ์ด Popup แจ้งเตือนมุมขวาบนใน `AppShell.tsx`
- เพิ่มคลาส `tms-modal-in` ที่กล่อง Modal ใน `PortalLoginModal.tsx` และ `CommandPalette.tsx` (และใส่ `portal-mesh` ที่แถบหัวของ `PortalLoginModal.tsx`)
- เพิ่มคลาส `tms-card-interactive` ที่การ์ด Booking ใน `src/app/page.tsx` และการ์ดงานใน `/dispatch`
- ใน **เฟส 3 (Thai Bill OCR Validator)** ใช้ `.tms-ocr-green`, `.tms-ocr-yellow`, `.tms-ocr-red` คู่กับ `font-mono` เพื่อแยกสถานะตรวจบิลให้ชัดเจนในทุกโหมดแสง
