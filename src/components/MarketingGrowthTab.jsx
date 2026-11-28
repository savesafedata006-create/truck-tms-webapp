import React, { useState, useEffect } from 'react';
import {
  TrendingUp, Award, Sparkles, Copy, Check, ArrowRightLeft, Building2, RefreshCw
} from 'lucide-react';
import { api, fmtMoney } from '../api.js';

export default function MarketingGrowthTab() {
  const [data, setData] = useState(null);
  const [copied, setCopied] = useState(false);

  const load = async () => {
    setData(await api('/api/marketing/insights'));
  };

  useEffect(() => {
    load();
  }, []);

  if (!data) {
    return <div className="p-8 text-center text-sm text-slate-400">กำลังวิเคราะห์ข้อมูลการตลาดและกำไรลูกค้า...</div>;
  }

  const { customerGrades, backhaulOpportunities, pitchStats } = data;

  const pitchText = `🚛 ข้อเสนอบริการขนส่งตู้คอนเทนเนอร์ระดับองค์กร — ${pitchStats.company_name}
✅ กองรถพร้อมให้บริการ: หัวลาก ${pitchStats.trucks_count} คัน + หางพ่วง Drop & Hook ${pitchStats.trailers_count} หาง (สลับหางไว ไม่เสียเวลารอโหลด)
✅ ประวัติส่งคืนเอกสาร e-POD ครบถ้วนตรงเวลา: ${pitchStats.pod_rate}% (จาก ${pitchStats.total_trips} เที่ยววิ่งจริง)
✅ ระบบ TMS ตรวจสอบย้อนหลังได้ทุกใบงาน แนบรูป e-POD เรียลไทม์ ออกใบวางบิล/ใบเสร็จ/50 ทวิ ชัดเจนถูกต้องตามสรรพากร
✅ มีแผนสำรองหัวลากและเครือข่ายรถร่วม (3PL) การันตีไม่ตกเรือ Cut-off
📞 สนใจขอใบเสนอราคาหรือทดลองวิ่งงาน ติดต่อ: ${pitchStats.phone}`;

  const copyPitch = async () => {
    try {
      await navigator.clipboard.writeText(pitchText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      alert(pitchText);
    }
  };

  const totalExtraOpp = backhaulOpportunities.reduce((s, r) => s + Number(r.est_extra_revenue || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <TrendingUp className="h-6 w-6 text-emerald-600" />
            การตลาด B2B • เกรดลูกค้า A/B/C & โอกาสทำกำไรเที่ยวขากลับ (Growth Intelligence)
          </h2>
          <p className="text-sm text-slate-500">
            เปลี่ยนข้อมูลการวิ่งงานจริงในระบบให้เป็นอาวุธปิดดีลโรงงานใหญ่ คัดกรองลูกค้ากำไรสูง และขายเที่ยวเปล่าขากลับ
          </p>
        </div>
        <button onClick={load} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800">
          <RefreshCw className="h-3.5 w-3.5" /> อัปเดตการวิเคราะห์
        </button>
      </div>

      {/* 1. Ready-to-Send B2B Data Pitch Card */}
      <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 p-5 text-white shadow-md">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-0.5 text-xs font-bold text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" /> ข้อความ Data Pitch ปิดดีลฝ่ายจัดซื้อโรงงาน / ชิปปิ้ง (ดึงสถิติจริงอัตโนมัติ)
            </div>
            <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-200 bg-white/5 rounded-xl p-3.5 border border-white/10 mt-2">
              {pitchText}
            </pre>
          </div>
          <div className="flex flex-col gap-2 shrink-0">
            <button
              onClick={copyPitch}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 px-5 py-3 text-sm font-bold text-slate-950 transition"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? 'คัดลอกแล้ว! ส่ง LINE/Email ได้เลย' : 'คัดลอกข้อความเสนอขาย'}
            </button>
            <div className="rounded-xl bg-white/10 p-3 text-center text-xs">
              <div className="text-slate-300">โอกาสทำรายได้เพิ่มจากเที่ยวเปล่าขากลับ</div>
              <div className="text-xl font-extrabold text-amber-300 mt-0.5">+฿{fmtMoney(totalExtraOpp)}</div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Customer Grade A / B / C Profitability */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
        <h3 className="font-bold text-base text-slate-800 flex items-center gap-2">
          <Building2 className="h-5 w-5 text-blue-600" /> วิเคราะห์เกรดลูกค้า A / B / C (วัดจากอัตรากำไรสุทธิ + ยอดค้างชำระ)
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b text-slate-600">
              <tr>
                <th className="px-3 py-2.5 text-center">เกรด</th>
                <th className="px-3 py-2.5">ชื่อลูกค้า</th>
                <th className="px-3 py-2.5 text-right">จำนวนเที่ยว</th>
                <th className="px-3 py-2.5 text-right">รายรับรวม</th>
                <th className="px-3 py-2.5 text-right">กำไรสุทธิ</th>
                <th className="px-3 py-2.5 text-right">Margin %</th>
                <th className="px-3 py-2.5 text-right">ค้างชำระ</th>
                <th className="px-3 py-2.5">กลยุทธ์ที่แนะนำสำหรับทีมขาย</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {customerGrades.map((c) => (
                <tr key={c.customer_name} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5 text-center">
                    <span className={`inline-flex h-7 w-7 items-center justify-center rounded-full font-extrabold text-white ${
                      c.grade === 'A' ? 'bg-emerald-600' : c.grade === 'B' ? 'bg-blue-600' : 'bg-rose-600'
                    }`}>
                      {c.grade}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 font-bold text-slate-800">{c.customer_name}</td>
                  <td className="px-3 py-2.5 text-right">{c.trips} เที่ยว</td>
                  <td className="px-3 py-2.5 text-right">฿{fmtMoney(c.revenue)}</td>
                  <td className={`px-3 py-2.5 text-right font-bold ${c.profit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>฿{fmtMoney(c.profit)}</td>
                  <td className="px-3 py-2.5 text-right font-bold">{c.margin}%</td>
                  <td className="px-3 py-2.5 text-right text-amber-700">{c.outstanding > 0 ? `฿${fmtMoney(c.outstanding)}` : '-'}</td>
                  <td className="px-3 py-2.5 text-slate-600">{c.advice}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. Backhaul / Empty-Leg Marketing Opportunities */}
      <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-5 shadow-sm space-y-3">
        <h3 className="font-bold text-base text-amber-950 flex items-center gap-2">
          <ArrowRightLeft className="h-5 w-5 text-amber-600" /> แผนการตลาดขาย "เที่ยวเปล่าขากลับ" (Empty-Leg / Backhaul Opportunity)
        </h3>
        <p className="text-xs text-amber-800">
          เส้นทางด้านล่างมีระยะทางวิ่งตัวเปล่า (Empty KM) สูง — ให้ทีมเซลล์ยิงโปรโมชั่นลด 30% หาโรงงานโซนทางผ่านขากลับ จะได้เงินเพิ่มเกือบเป็นกำไรสุทธิ!
        </p>
        <div className="overflow-x-auto bg-white rounded-xl border border-amber-200">
          <table className="w-full text-left text-xs">
            <thead className="bg-amber-50 border-b text-amber-900">
              <tr>
                <th className="px-3 py-2.5">เส้นทางที่มีเที่ยวเปล่าสูง</th>
                <th className="px-3 py-2.5 text-right">จำนวนเที่ยว</th>
                <th className="px-3 py-2.5 text-right">ระยะทางวิ่งเปล่าสะสม</th>
                <th className="px-3 py-2.5 text-right">สัดส่วนขาเปล่า</th>
                <th className="px-3 py-2.5 text-right">ราคาโปรฯ ขากลับที่แนะนำ</th>
                <th className="px-3 py-2.5 text-right">โอกาสทำรายได้เพิ่ม (ถ้าขายได้ 50%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {backhaulOpportunities.length === 0 ? (
                <tr><td colSpan={6} className="py-6 text-center text-slate-400">ยังไม่มีข้อมูลระยะทางขาเปล่าที่เด่นชัด</td></tr>
              ) : backhaulOpportunities.map((r) => (
                <tr key={r.route_name} className="hover:bg-amber-50/30">
                  <td className="px-3 py-2.5 font-bold text-slate-800">{r.route_name}</td>
                  <td className="px-3 py-2.5 text-right">{r.trips} เที่ยว</td>
                  <td className="px-3 py-2.5 text-right font-semibold text-rose-600">{fmtMoney(r.total_empty_km)} กม.</td>
                  <td className="px-3 py-2.5 text-right">{r.empty_ratio_pct}%</td>
                  <td className="px-3 py-2.5 text-right font-bold text-blue-700">฿{fmtMoney(r.suggested_backhaul_price)} / เที่ยว</td>
                  <td className="px-3 py-2.5 text-right font-extrabold text-emerald-700">+฿{fmtMoney(r.est_extra_revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
