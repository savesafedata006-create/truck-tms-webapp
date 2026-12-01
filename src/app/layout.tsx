import type { Metadata } from "next";
import { Suspense } from "react";
import { Noto_Sans_Thai } from "next/font/google";
import "./globals.css";
import { TMSProvider } from "@/components/TMSProvider";
import { AppShell } from "@/components/AppShell";

const notoThai = Noto_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-thai",
});

export const metadata: Metadata = {
  title: "Truck TMS Pro — ระบบบริหารงานขนส่งรถหัวลาก",
  description:
    "Web App ติดตามงานขนส่งตู้คอนเทนเนอร์ คำนวณต้นทุนเที่ยวรถ และค่าเบิกคืนลูกค้า",
  manifest: "/manifest.json",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" className={notoThai.variable}>
      <body className="antialiased">
        <TMSProvider>
          <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">กำลังโหลด...</div>}>
            <AppShell>{children}</AppShell>
          </Suspense>
        </TMSProvider>
      </body>
    </html>
  );
}
