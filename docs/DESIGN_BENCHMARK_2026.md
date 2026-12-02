# 2025–2026 Award-Winning Web & Enterprise Dashboard Design Benchmark

> คู่มือวิเคราะห์แนวทางการออกแบบระดับโลก (ฝั่งหน้าบ้าน + ฝั่งหลังบ้าน) จากเว็บรางวัล **Awwwards / Webby / FWA / Red Dot Digital** และผู้นำด้าน SaaS/Logistics (**Stripe, Linear, Vercel, Raycast, Flexport, Samsara, Shopify Polaris, Twenty CRM**)  
> จัดทำเพื่อเป็นเข็มทิศออกแบบ UI/UX และ CSS ให้กับโปรเจกต์ **Truck TMS Pro** (`3c824208-4f3b-4a47-ad70-6850b5e4cd53`)

---

## 1. ฝั่งหน้าบ้าน (Frontend / Portal / Landing) — เทรนด์เว็บรางวัล 2025–2026

| หมวดหมู่ | ตัวอย่างเจ้าใหญ่ / เว็บรางวัล | จุดเด่นที่ทำให้ชนะและดูพรีเมียม |
| :--- | :--- | :--- |
| **Awwwards SOTY / SOTM** | *Lando Norris (OFF+BRAND)*, *Messenger (abeto)*, *Oryzo AI (Lusion)*, *Shopify Renaissance* | แนว **Swiss Editorial + Bento Grid** ตัวอักษรพาดหัวใหญ่คมชัด, เส้นตารางบาง `1px`, Motion ที่นำสายตาผู้ใช้จริง ไม่ใช่แค่ใส่ให้หวือหวา |
| **Webby & Red Dot Digital** | *Dropbox Brand*, *AIA Qi Design System* (18 ตลาดเอเชีย), *Samsung* | โครงสร้างลำดับชั้นข้อมูลสะอาดมาก, Accessibility ระดับสากล, ระบบ Design Token ที่สเกลได้หลายภาษา |
| **Tech / Fintech SaaS** | *Stripe*, *Linear*, *Vercel*, *Raycast* | **Product-First Hero:** เลิกใช้รูปการ์ตูน 3D สต็อก แล้วโชว์หน้าจอแอปจริง/Interactive UI ตั้งแต่หน้าแรก + ปุ่ม `Cmd+K` |
| **Logistics & Fleet SaaS** | *Flexport*, *Samsara* | โทน Trust-First Deep Navy/Slate ผสมพื้นขาวสะอาด แสดงแผนที่คู่การ์ดสถานะจริง อ่านง่ายทั้งในห้องจัดรถมืดและบนมือถือกลางแดด |

### กฎการจัดวางหน้าบ้านยุค 2025–2026
1. **Solid Swiss Minimalism เป็นแกนหลัก** (พื้นทึบสะอาด + เส้นขอบบาง `1px` แทนเงาดำหนาๆ)
2. **Glassmorphism 2.0 ("Liquid Glass") ใช้เฉพาะจุดลอยตัว** เช่น แถบ Navbar ลอย, Modal ค้นหา `Cmd+K`, และ HUD บนแผนที่
3. **Bento Grid แบบมีฟังก์ชันจริง** — แบ่งกล่องอสมมาตรตามความสำคัญของข้อมูล (ตัวเลขสำคัญอยู่กล่องใหญ่, ปุ่มลัด/สถานะอยู่กล่องรอง)

---

## 2. ฝั่งหลังบ้าน (Backend / Admin & Enterprise TMS Dashboard)

### A. โครงสร้าง Navigation & Workspace
- **Collapsible Sidebar (`240px ↔ 60px`):** พื้นหลังนิ่งๆ แยกด้วยเส้น `1px` ด้านขวา สถานะ Active ใช้แถบสีอ่อนหรือขีดซ้าย `2px` ไม่ทำปุ่มสีฉูดฉาดแข่งกัน
- **Slim Topbar (`48px–56px`):** รวม Breadcrumb, ปุ่มค้นหาด่วน `Cmd+K`, กระดิ่งแจ้งเตือน Exception และตัวสลับธีม/แผนกให้อยู่แถวเดียวสะอาดตา
- **Role-Based Omission:** ซ่อนเมนูที่แผนกนั้นไม่เกี่ยวไปเลย (แทนที่จะโชว์สีเทากดไม่ได้) เพื่อลดความรกตา

### B. เลย์เอาต์สำหรับงานคีย์ข้อมูลหนัก & จัดคิวรถ
- **KPI Action Strip (แถบ KPI ด้านบน 4–5 ใบ):** โชว์ "คิวงานที่ต้องจัดการทันที" (*งานด่วน/เลย Cut-off*, *ยังไม่จัดคนขับ*, *กำลังวิ่ง*, *รอปิดบิล/POD*) และ **กดที่การ์ดเพื่อกรองตารางด้านล่างได้ทันที**
- **High-Density Table + Sticky Columns:**
  - มีโหมดความแน่นให้เลือก (`Compact 32–36px` สำหรับฝ่ายจัดรถดู 25–30 แถวพร้อมกัน vs `Standard 44px`)
  - ตรึงหัวตาราง (`sticky top-0`) + ตรึงคอลัมน์รหัสงาน/เบอร์ตู้ซ้ายสุด (`left: 0`) และปุ่มจัดการขวาสุด (`right: 0`) — *ต้องใช้ `border-collapse: separate`*
  - **Hover-Only Row Actions:** ซ่อนปุ่มรอง (พิมพ์, ประวัติ, ยกเลิก) จนกว่าจะเอาเมาส์ชี้แถว
- **Slide-Over Drawer vs Modal (กฎเหล็กของ Stripe / Twenty CRM):**
  - **Slide-Over Drawer (ลิ้นชักเลื่อนจากขวา `480px`):** ใช้ดูรายละเอียดใบงาน, จับคู่หัวลาก-หาง-พขร., ดูรูปหลักฐาน/EIR/POD *โดยไม่เสียตำแหน่ง Scroll ในตาราง*
  - **Modal Dialog (กล่องกลางจอ):** เก็บไว้เฉพาะ **คำสั่งอันตราย** (ยกเลิกงาน, ล็อกงวดบัญชี) หรือฟอร์มสร้างงานสั้นๆ เท่านั้น

---

## 3. ระบบสี โทน และมูด (Color, Mood & 8-Hour Shift Ergonomics)

### กฎ 60-30-10 สำหรับเว็บองค์กรที่จ้องทั้งวัน 8 ชม.
- **60% พื้นหลังกลางถนอมสายตา (ห้ามขาวจ้า `#FFFFFF` ทั้งจอ และห้ามดำสนิท `#000000`):**
  - *Day Shift (Light):* พื้นหลัง `#F1F5F9`–`#F8FAFC` + การ์ดขาว `#FFFFFF` คั่นด้วยเส้น `1px` `#E2E8F0`
  - *Warm Paper:* พื้นหลังกระดาษอุ่น `#F3EDE0` + การ์ด `#FCFAF4` (ตัดแสงสีฟ้า)
  - *Night Shift (Dark):* พื้นหลัง `#0B1120` + การ์ด `#111827` + ตัวอักษร `#E2E8F0` (ลดแสงสะท้อนในกะดึก)
- **30% พื้นผิวยกระดับ & ลำดับชั้นตัวอักษร:** แยกความลึกด้วยการไล่ความสว่างพื้นผิว (`Canvas → Surface → Subtle`) มากกว่าการใส่เงาหนักๆ
- **10% สีแบรนด์และสีสัญญาณ (Brand + Semantic):**
  - สีแบรนด์หลัก (Maritime Teal `#195C72` / Cyan `#06B6D4`) ใช้เฉพาะปุ่ม CTA หลัก, Active Tab และ Focus Ring

### กฎเหล็ก "เลิกทำป้ายสีสายรุ้ง" (Exception-First Color Hierarchy)
ปัญหาอันดับ 1 ของเว็บหลังบ้านทั่วไปคือ **Rainbow Badge Syndrome** (ใส่ป้ายสีสดทุกแถว จนตาแยกไม่ออกว่างานไหนมีปัญหา):
- **สถานะปกติ (`กำลังวิ่ง`, `ส่งแล้ว`, `จ่ายแล้ว`):** ใช้ข้อความสีกลาง + **จุดสีเล็ก `6px`** (Quiet Dot) เพื่อให้สายตาพัก
- **สีเหลือง/ส้ม (`Warning`):** ใช้เฉพาะงานที่ใกล้หมดเวลา (ใกล้ Cut-off / Free Time < 24 ชม. / รอคิวนาน)
- **สีแดง (`Critical`):** ใช้เฉพาะเคสต้องแก้เดี๋ยวนี้ (เลย Cut-off, รถเสีย, บิล OCR ผิดพลาด) → สายตาฝ่ายจัดรถจะจับจุดแดงเจอใน **0.5 วินาที**

---

## 4. แผนประยุกต์เข้ากับ Truck TMS Pro (พร้อมทำต่อได้ทันที)

1. **ระบบสี + ฟอนต์ + 3 ธีม (ทำแล้วใน `globals.css` + `layout.tsx`):** Maritime Navy/Teal/Cyan, `Noto Sans Thai` + `JetBrains Mono` (`tabular-nums`), Zero FOUC, Dark Mode contrast ผ่าน WCAG AA
2. **ขั้นถัดไปฝั่งหน้าบ้าน (`PortalLoginModal` / Public Pages):** ใช้พื้นหลัง `portal-mesh` + การ์ด `tms-glass` แบบ Linear/Flexport ให้หน้าล็อกอิน 8 แผนกดูแพงและน่าเชื่อถือระดับองค์กร
3. **ขั้นถัดไปฝั่งหลังบ้าน (`dispatch`, `accounting`, `payroll`):**
   - เปลี่ยนป้ายสถานะปกติเป็น **Quiet Status Dot** และสงวนป้ายสีแดง/ส้มไว้เฉพาะงานด่วน/Exception
   - เพิ่มปุ่มสลับความแน่นตาราง (`data-density="compact"`) ในหน้าจัดรถและบัญชี
   - ใช้ **Right Slide-Over Drawer** เวลาคลิกดูรายละเอียดเที่ยวรถหรือจับคู่ พขร. เพื่อไม่ให้หลุดจากตารางหลัก
