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

## 5. ข้อเสนอแนะต่อยอด UX สำหรับแชทหลัก (จากผล UI/UX Audit ครบทุกหน้า)

สิ่งที่ **แก้ไขแล้วในระดับ Global CSS + Layout**:
- ✅ ผูก `@custom-variant dark` ของ Tailwind v4 กับ `data-theme="dark"` (ใช้ `dark:*` ได้ทันทีในฟีเจอร์ใหม่)
- ✅ แก้ Dark Mode Contrast (`text-[#195c72]` → `#38bdf8`, `text-amber/cyan/sky/indigo-900`, `bg-slate-900` buttons, และพื้นหลัง `/30`–`/70` ทุกสี)
- ✅ ยกเว้น `.bg-transparent`, `.tms-input-bare`, `.tms-status-select` จากกรอบ input พื้นทึบในโหมด Warm/Dark
- ✅ เพิ่ม `.tms-a4-paper` สำหรับล็อกหน้าพรีวิวเอกสาร A4 ให้เป็นกระดาษขาวเสมอแม้เปิด Dark Mode
- ✅ กันอาการหน้ากระพริบสว่างก่อนโหลดธีม (Zero Theme FOUC) ด้วย inline script ใน `layout.tsx`

สิ่งที่ **แนะนำให้แชทหลักเติมเพิ่มตอนแตะไฟล์ TSX ของแต่ละหน้า** (ไม่เปลี่ยน Logic):
1. **Header & Popover บนมือถือ (`AppShell.tsx`):** เปลี่ยน `h-15` เป็น `min-h-[60px]`, ใส่ `truncate min-w-0 hidden md:inline` ที่ชื่อหัวข้อบนแถบ header, และเพิ่ม `max-w-[calc(100vw-1.5rem)]` ที่กล่อง Notification Dropdown/Popup
2. **แอนิเมชัน Modal & Popup:** ใส่ `tms-popup-in` ที่ Popup แจ้งเตือนมุมขวาบน, ใส่ `tms-modal-in` ที่ `PortalLoginModal.tsx` & `CommandPalette.tsx` (และใส่ `portal-mesh` ที่แถบหัว Login)
3. **พรีวิวเอกสาร A4 (`accounting`, `sales`, `payroll`):** ใส่คลาส `tms-a4-paper` ที่กล่องกระดาษพรีวิว A4 เพื่อไม่ให้กลายเป็นพื้นมืดตอนเปิด Night Shift
4. **ตารางข้อมูลหนาแน่น (`dispatch`, `payroll`):** ใส่ `whitespace-nowrap` ที่คอลัมน์ตัวเลข/ปุ่ม, ปรับขนาดช่องกรอกโบนัส/หักเงินใน `payroll` จาก `w-24` เป็น `w-28 min-w-[6.5rem]` (กันตัวเลขโดนตัดบน iOS 16px), และปรับฟอนต์ตารางทั้ง 3 แท็บใน `payroll` ให้เท่ากัน
5. **Split-Pane Sticky (`accounting`, `fuel-pricing`):** ใส่ `lg:sticky lg:top-20` ที่คอลัมน์สรุปกำไรสด (`fuel-pricing`) และรายการงานด้านซ้าย (`accounting`)
6. **หลัก Enterprise TMS (Flexport / Samsara / Linear):** เน้นป้ายสีสดเฉพาะ **Exception / งานด่วน / งานเลย Cut-off** ส่วนสถานะปกติให้ใช้โทนเบา (จุดสี + ข้อความ) เพื่อลดอาการ "สายรุ้งลายตา" และใส่ `tms-kpi-value` บนตัวเลข KPI ทุกใบเพื่อให้เลขตรงแนวคอลัมน์

---

## 6. กฎความลื่นสำหรับคอมออฟฟิศสเปกไม่แรง (Low-Spec PC Guardrails)

- **งด `backdrop-filter: blur()` บนแถบเลื่อนหรือการ์ดจำนวนมาก** — ใช้พื้นทึบหรือกึ่งทึบ (`rgba(15,23,42,0.94)`) แทน เพื่อไม่ให้ Intel HD / การ์ดจอออนบอร์ดกระตุกเวลาเลื่อนตาราง
- **งด Animate `box-shadow`, `width`, `height`** — ใช้เฉพาะ `opacity`, `transform`, `background-color`, `border-color` ที่เวลาสั้น `100–180ms`
- **ใช้เงาชั้นเดียวบางๆ (`--tms-shadow-sm`) และขอบบาง `1px`** — หน้าจอสะอาด สบายตาแบบงานฝีมือมนุษย์ และกินแรม/GPU ต่ำที่สุด


