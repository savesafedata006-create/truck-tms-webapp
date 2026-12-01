# คู่มือ Deploy Truck TMS Pro ขึ้น Cloud (Supabase + GitHub + Vercel)

ทำตาม 3 ขั้นตอนนี้ (ฟรี 100% ตอนเริ่มต้น) เพื่อให้ทีมงานและคนขับเปิดใช้งานจากมือถือและคอมได้ทุกที่ทั่วโลก:

---

## ขั้นที่ 1: สร้างฐานข้อมูล Cloud ฟรีที่ Supabase (2 นาที)
1. ไปที่ [supabase.com](https://supabase.com) ➔ สมัคร/เข้าสู่ระบบ ➔ กด **New Project**
   - ตั้งชื่อโปรเจกต์: `truck-tms-pro`
   - เลือก Region: **Southeast Asia (Singapore)** *(เร็วที่สุดในไทย)*
2. เมื่อโปรเจกต์พร้อม ให้กดเมนู **SQL Editor** (ซ้ายมือ) ➔ กด **New query**
3. เปิดไฟล์ `docs/DATABASE_SCHEMA.sql` ก๊อปโค้ดทั้งหมดไปวางแล้วกด **Run**
4. ไปที่ **Project Settings (รูปฟันเฟือง) ➔ API** แล้วคัดลอก 2 ค่านี้เก็บไว้:
   - `Project URL` ➔ ใช้เป็น `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public key` ➔ ใช้เป็น `NEXT_PUBLIC_SUPABASE_ANON_KEY`

*(ทดสอบต่อบนเครื่องก่อนได้โดยสร้างไฟล์ `.env.local` จาก `.env.example` แล้วใส่ 2 ค่านี้ จากนั้นรัน `npm run dev`)*

---

## ขั้นที่ 2: นำโค้ดขึ้น GitHub (1 นาที)
1. ไปที่ [github.com/new](https://github.com/new) ➔ สร้าง Repository ใหม่ชื่อ `truck-tms-pro` (เลือก **Private** เพื่อความปลอดภัยของบริษัท)
2. รันคำสั่งนี้ในโฟลเดอร์โปรเจกต์ (`C:\Users\PC\.gemini\antigravity\scratch\truck-tms-pro`):
   ```bash
   git remote add origin https://github.com/<ชื่อบัญชีของคุณ>/truck-tms-pro.git
   git branch -M main
   git push -u origin main
   ```

---

## ขั้นที่ 3: เอาเว็บขึ้นออนไลน์ด้วย Vercel (2 นาที)
1. ไปที่ [vercel.com](https://vercel.com) ➔ เข้าสู่ระบบด้วยบัญชี GitHub
2. กด **Add New... ➔ Project** ➔ เลือก Repository `truck-tms-pro` ➔ กด **Import**
3. เปิดหัวข้อ **Environment Variables** แล้วเพิ่ม 2 ตัวแปรจากขั้นที่ 1:
   - `NEXT_PUBLIC_SUPABASE_URL` = *(ค่า Project URL)*
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = *(ค่า anon public key)*
4. กด **Deploy** รอ ~1 นาที ➔ จะได้ลิงก์ `https://truck-tms-pro-xxxx.vercel.app` ใช้งานได้ทุกที่ทันที!

---

## การส่งต่อให้โปรแกรมเมอร์คนอื่นดูแลต่อ
- เชิญโปรแกรมเมอร์เข้าเป็น Collaborator ใน **GitHub Repo**, **Supabase Project**, และ **Vercel Team**
- เอกสารทั้งหมดอยู่ในโฟลเดอร์ `docs/`:
  - `docs/ARCHITECTURE.md` (สถาปัตยกรรมระบบ)
  - `docs/DATABASE_SCHEMA.sql` (สคริปต์ฐานข้อมูล PostgreSQL)
  - `docs/ROADMAP.md` (แผนพัฒนาเฟส 2–3)
