# Truck TMS Pro — ระบบบริหารงานขนส่งรถหัวลากและตู้คอนเทนเนอร์

Web App สำหรับบริษัทขนส่งรถบรรทุก/หัวลาก สร้างด้วยมาตรฐาน **Next.js (App Router) + TypeScript + Tailwind CSS** ออกแบบให้ใช้งานได้ทุกที่ (รองรับมือถือและคอมพิวเตอร์) และส่งต่อให้โปรแกรมเมอร์คนอื่นพัฒนาต่อได้ง่าย

## Quick Start (รันใช้งานทันทีใน 3 ขั้นตอน)

```bash
npm install
npm run dev
```

เปิดเบราว์เซอร์ไปที่ `http://localhost:3000` (ทำงานในโหมด Local พร้อมข้อมูลตัวอย่างได้ทันทีโดยไม่ต้องตั้งค่าเพิ่มเติม)

## เชื่อมต่อฐานข้อมูล Cloud (Supabase) เพื่อใช้งานพร้อมกันหลายเครื่องทุกที่

1. สร้างโปรเจกต์ฟรีที่ [supabase.com](https://supabase.com)
2. นำไฟล์ `docs/DATABASE_SCHEMA.sql` ไปรันใน **SQL Editor** ของ Supabase
3. คัดลอก `.env.example` เป็น `.env.local` แล้วกรอก `NEXT_PUBLIC_SUPABASE_URL` และ `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Push โค้ดขึ้น GitHub แล้วเชื่อมกับ [vercel.com](https://vercel.com) เพื่อรับลิงก์ `https://...` ใช้งานได้ทุกที่

## เอกสารสำหรับส่งต่องาน (Handoff Docs)
- [Architecture & Handoff Guide](docs/ARCHITECTURE.md)
- [PostgreSQL Database Schema](docs/DATABASE_SCHEMA.sql)
- [Product Roadmap](docs/ROADMAP.md)
