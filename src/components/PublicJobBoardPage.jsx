import React, { useState, useEffect } from 'react';
import {
  Truck, Megaphone, Briefcase, Phone, MapPin, CheckCircle2, ArrowRight, Plus, Trash2, Printer, QrCode, ExternalLink, X
} from 'lucide-react';
import { api, printOfficialA4 } from '../api.js';

export default function PublicJobBoardPage() {
  const [data, setData] = useState(null);

  useEffect(() => {
    api('/api/job-postings').then(setData).catch(() => {});
  }, []);

  if (!data) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 text-slate-500 text-sm">
        กำลังโหลดบอร์ดประกาศรับสมัครงาน...
      </div>
    );
  }

  const company = data.company || {};
  const announcements = (data.postings || []).filter((p) => p.is_announcement && p.status === 'เปิดรับสมัคร');
  const openJobs = (data.postings || []).filter((p) => !p.is_announcement && p.status === 'เปิดรับสมัคร');

  return (
    <div className="min-h-screen bg-slate-100 pb-12">
      {/* Top Hero */}
      <div className="bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 text-white px-5 py-8 shadow-lg">
        <div className="mx-auto max-w-3xl space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/20 border border-emerald-400/30 px-3 py-1 text-xs font-bold text-emerald-300">
            <Truck className="h-4 w-4" /> บอร์ดประกาศรับสมัครงาน & ข่าวสารบริษัท
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {company.company_name || 'บริษัท ทรัค ทีเอ็มเอส โลจิสติกส์ จำกัด'}
          </h1>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-300">
            {company.address && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-sky-400" /> {company.address}</span>}
            {company.phone && <span className="inline-flex items-center gap-1"><Phone className="h-3.5 w-3.5 text-emerald-400" /> {company.phone}</span>}
          </div>
          <div className="pt-2">
            <a
              href="/?register=driver"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 px-5 py-3 text-sm font-extrabold text-slate-950 shadow-md transition"
            >
              กรอกใบสมัครงานออนไลน์ทันที (พขร. / พนักงาน) <ArrowRight className="h-4 w-4" />
            </a>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-3xl px-4 mt-6 space-y-6">
        {/* Announcements */}
        {announcements.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-slate-700 flex items-center gap-1.5">
              <Megaphone className="h-4 w-4 text-amber-600" /> ประกาศจากบริษัท / เอกสารที่ต้องเตรียม
            </h2>
            {announcements.map((a) => (
              <div key={a.id} className="rounded-2xl border border-amber-300 bg-amber-50 p-4 shadow-2xs space-y-1.5">
                <div className="font-bold text-amber-950 text-sm">{a.title}</div>
                {a.requirements && <p className="text-xs text-amber-900 leading-relaxed">{a.requirements}</p>}
                {a.benefits && <p className="text-xs text-amber-800">{a.benefits}</p>}
              </div>
            ))}
          </div>
        )}

        {/* Open Positions */}
        <div className="space-y-3">
          <h2 className="text-sm font-bold text-slate-700 flex items-center gap-1.5">
            <Briefcase className="h-4 w-4 text-blue-600" /> ตำแหน่งงานที่เปิดรับสมัคร ({openJobs.length} ตำแหน่ง)
          </h2>

          {openJobs.length === 0 ? (
            <div className="rounded-2xl bg-white border p-8 text-center text-sm text-slate-400">
              ขณะนี้ยังไม่มีตำแหน่งงานเปิดรับสมัครเพิ่มเติม สามารถฝากประวัติไว้ได้ครับ
            </div>
          ) : openJobs.map((job) => (
            <div key={job.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="inline-block rounded-full bg-blue-100 text-blue-800 px-2.5 py-0.5 text-[11px] font-bold mb-1">
                    {job.department}
                  </span>
                  <h3 className="text-base sm:text-lg font-extrabold text-slate-900">{job.title}</h3>
                </div>
                <span className="rounded-xl bg-emerald-100 text-emerald-800 px-3 py-1 text-xs font-extrabold shrink-0">
                  รับ {job.vacancies} อัตรา
                </span>
              </div>

              {job.salary_range && (
                <div className="rounded-xl bg-blue-50 border border-blue-200 px-3.5 py-2 text-xs font-bold text-blue-900">
                  💰 รายได้ / ค่าตอบแทน: {job.salary_range}
                </div>
              )}

              {job.requirements && (
                <div className="text-xs text-slate-700">
                  <div className="font-bold text-slate-800 mb-0.5">คุณสมบัติผู้สมัคร:</div>
                  <p className="leading-relaxed">{job.requirements}</p>
                </div>
              )}

              {job.benefits && (
                <div className="text-xs text-emerald-800 bg-emerald-50/70 rounded-xl p-3">
                  <div className="font-bold mb-0.5 flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" /> สวัสดิการ & โบนัส:</div>
                  <p className="leading-relaxed">{job.benefits}</p>
                </div>
              )}

              <div className="pt-1">
                <a
                  href={`/?register=driver&position=${encodeURIComponent(job.title)}`}
                  className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 px-5 py-2.5 text-xs font-bold text-white shadow-xs transition"
                >
                  สมัครตำแหน่งนี้ทันที <ArrowRight className="h-4 w-4" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function JobBoardAdminPanel() {
  const [data, setData] = useState({ postings: [], company: {}, lan_urls: [] });
  const [selectedBaseUrl, setSelectedBaseUrl] = useState('');
  const [posterOpen, setPosterOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    department: 'ฝ่ายปฏิบัติการขนส่ง',
    vacancies: 1,
    salary_range: '',
    requirements: '',
    benefits: '',
    status: 'เปิดรับสมัคร',
    is_announcement: 0
  });

  const load = async () => {
    const res = await api('/api/job-postings');
    setData(res);
    if (!selectedBaseUrl && res.lan_urls?.length) {
      setSelectedBaseUrl(res.lan_urls[0]);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    await api('/api/job-postings', { method: 'POST', body: JSON.stringify(form) });
    setForm({ title: '', department: 'ฝ่ายปฏิบัติการขนส่ง', vacancies: 1, salary_range: '', requirements: '', benefits: '', status: 'เปิดรับสมัคร', is_announcement: 0 });
    load();
  };

  const toggleStatus = async (p) => {
    const next = p.status === 'เปิดรับสมัคร' ? 'ปิดรับแล้ว' : 'เปิดรับสมัคร';
    await api(`/api/job-postings/${p.id}`, { method: 'PUT', body: JSON.stringify({ ...p, status: next }) });
    load();
  };

  const handleDelete = async (id) => {
    if (!confirm('ยืนยันลบประกาศนี้?')) return;
    await api(`/api/job-postings/${id}`, { method: 'DELETE' });
    load();
  };

  const baseUrl = selectedBaseUrl || window.location.origin;
  const boardUrl = `${baseUrl}/?board=jobs`;
  const registerUrl = `${baseUrl}/?register=driver`;

  return (
    <div className="space-y-5">
      {/* QR Code Quick Control Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-slate-900 to-blue-950 p-5 text-white flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="font-extrabold text-base flex items-center gap-2">
            <QrCode className="h-5 w-5 text-emerald-400" /> บอร์ดสมัครงาน & โปสเตอร์ QR Code ติดหน้าออฟฟิศ
          </div>
          <p className="text-xs text-slate-300">
            ให้ผู้สมัครงานที่เดินเข้ามาในออฟฟิศต่อ Wi-Fi แล้วสแกน QR Code ดูตำแหน่งว่าง ประกาศบริษัท และกรอกใบสมัครจากมือถือได้ทันที
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
            <span className="text-slate-400">IP วงแลนที่ใช้สร้าง QR:</span>
            <select
              value={baseUrl}
              onChange={(e) => setSelectedBaseUrl(e.target.value)}
              className="rounded-lg bg-slate-800 border border-slate-700 px-2.5 py-1 text-xs font-mono text-emerald-300"
            >
              {(data.lan_urls || []).map((u) => <option key={u} value={u}>{u}</option>)}
            </select>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href="/?board=jobs"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 hover:bg-white/20 px-4 py-2.5 text-xs font-bold text-white"
          >
            <ExternalLink className="h-4 w-4" /> ดูหน้าบอร์ดจริง
          </a>
          <button
            onClick={() => setPosterOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-md"
          >
            <Printer className="h-4 w-4" /> พิมพ์โปสเตอร์ QR ติดหน้าออฟฟิศ (A4)
          </button>
        </div>
      </div>

      {/* Add Position / Announcement Form */}
      <form onSubmit={handleAdd} className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 text-xs">
        <div className="font-bold text-sm text-slate-800">เพิ่มตำแหน่งงานที่เปิดรับ หรือ ประกาศข่าวสารบริษัท</div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
          <div className="md:col-span-2">
            <label className="text-slate-500 block mb-1">ชื่อตำแหน่งงาน / หัวข้อประกาศ *</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="เช่น พนักงานขับรถหัวลาก ท.3 / ประกาศวันหยุด" className="w-full rounded-lg border px-3 py-2" />
          </div>
          <div>
            <label className="text-slate-500 block mb-1">ฝ่ายงาน</label>
            <input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className="w-full rounded-lg border px-3 py-2" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-slate-500 block mb-1">ประเภท</label>
              <select value={form.is_announcement} onChange={(e) => setForm({ ...form, is_announcement: Number(e.target.value) })} className="w-full rounded-lg border px-2 py-2">
                <option value={0}>ตำแหน่งว่าง</option>
                <option value={1}>ประกาศบริษัท</option>
              </select>
            </div>
            <div>
              <label className="text-slate-500 block mb-1">จำนวน (อัตรา)</label>
              <input type="number" min="0" value={form.vacancies} onChange={(e) => setForm({ ...form, vacancies: Number(e.target.value) })} className="w-full rounded-lg border px-2 py-2" />
            </div>
          </div>
          <div className="md:col-span-2">
            <label className="text-slate-500 block mb-1">รายได้ / ค่าตอบแทน</label>
            <input value={form.salary_range} onChange={(e) => setForm({ ...form, salary_range: e.target.value })} placeholder="เช่น ฐาน 13,000 + ค่าเที่ยว (รวม 28,000+)" className="w-full rounded-lg border px-3 py-2" />
          </div>
          <div className="md:col-span-2">
            <label className="text-slate-500 block mb-1">สวัสดิการ / รายละเอียดเพิ่มเติม</label>
            <input value={form.benefits} onChange={(e) => setForm({ ...form, benefits: e.target.value })} placeholder="ประกันสังคม, โบนัสประหยัดน้ำมัน, เบี้ยขยัน" className="w-full rounded-lg border px-3 py-2" />
          </div>
          <div className="md:col-span-3">
            <label className="text-slate-500 block mb-1">คุณสมบัติ / เนื้อหาประกาศ</label>
            <input value={form.requirements} onChange={(e) => setForm({ ...form, requirements: e.target.value })} placeholder="ใบขับขี่ ท.3/ท.4, ไม่ยุ่งเกี่ยวสารเสพติด..." className="w-full rounded-lg border px-3 py-2" />
          </div>
          <div className="flex items-end">
            <button type="submit" className="w-full rounded-lg bg-blue-600 hover:bg-blue-700 py-2 font-bold text-white flex items-center justify-center gap-1">
              <Plus className="h-4 w-4" /> ลงประกาศขึ้นบอร์ด
            </button>
          </div>
        </div>
      </form>

      {/* Existing Postings List */}
      <div className="space-y-2.5">
        {(data.postings || []).map((p) => (
          <div key={p.id} className="rounded-xl border border-slate-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="space-y-0.5 max-w-2xl">
              <div className="flex items-center gap-2">
                <span className={`rounded px-2 py-0.5 font-bold text-[10px] ${p.is_announcement ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'}`}>
                  {p.is_announcement ? 'ประกาศบริษัท' : `ตำแหน่งว่าง (${p.vacancies} อัตรา)`}
                </span>
                <span className="font-bold text-slate-800 text-sm">{p.title}</span>
              </div>
              {p.salary_range && <div className="text-blue-700 font-semibold">{p.salary_range}</div>}
              {p.requirements && <div className="text-slate-500">{p.requirements}</div>}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => toggleStatus(p)}
                className={`rounded-full px-3 py-1 font-bold ${p.status === 'เปิดรับสมัคร' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}
              >
                {p.status}
              </button>
              <button onClick={() => handleDelete(p.id)} className="text-rose-500 hover:bg-rose-50 p-1.5 rounded">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Printable A4 Walk-In QR Poster Modal */}
      {posterOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4">
          <div className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b bg-slate-50 px-6 py-3">
              <div className="font-bold text-sm text-slate-800">โปสเตอร์ QR Code รับสมัครงาน (ติดหน้าออฟฟิศ / เคาน์เตอร์)</div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => printOfficialA4('QR_Poster_รับสมัครงาน')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
                >
                  <Printer className="h-4 w-4" /> พิมพ์โปสเตอร์ A4 / บันทึก PDF
                </button>
                <button onClick={() => setPosterOpen(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-200"><X className="h-5 w-5" /></button>
              </div>
            </div>

            <div id="printable-payslip" className="flex-1 overflow-y-auto bg-white p-10 text-center text-slate-900 space-y-6">
              <div className="border-b-4 border-slate-900 pb-4">
                <div className="text-xs font-bold uppercase tracking-widest text-blue-700">WE ARE HIRING • เปิดรับสมัครงาน</div>
                <h1 className="text-3xl font-extrabold text-slate-900 mt-1">{data.company?.company_name || 'บริษัท ทรัค ทีเอ็มเอส โลจิสติกส์ จำกัด'}</h1>
                <p className="text-sm text-slate-600 mt-1">สแกน QR Code ด้านล่างด้วยมือถือ เพื่อดูตำแหน่งว่าง ประกาศบริษัท และกรอกใบสมัครงานได้ทันที!</p>
              </div>

              <div className="grid grid-cols-2 gap-8 pt-2">
                <div className="rounded-2xl border-2 border-blue-600 p-6 space-y-3">
                  <div className="rounded-xl bg-blue-600 text-white py-2 px-3 font-extrabold text-base">
                    1. สแกนดูบอร์ดตำแหน่งว่าง & ประกาศ
                  </div>
                  <img
                    src={`/api/qr?url=${encodeURIComponent(boardUrl)}`}
                    alt="QR Job Board"
                    className="mx-auto h-56 w-56 object-contain"
                  />
                  <div className="font-mono text-xs text-slate-600 break-all">{boardUrl}</div>
                  <div className="text-xs text-slate-500">ดูอัตราที่เปิดรับ รายได้ สวัสดิการ และเอกสารที่ต้องเตรียม</div>
                </div>

                <div className="rounded-2xl border-2 border-emerald-600 p-6 space-y-3">
                  <div className="rounded-xl bg-emerald-600 text-white py-2 px-3 font-extrabold text-base">
                    2. สแกนกรอกใบสมัคร พขร. ทันที
                  </div>
                  <img
                    src={`/api/qr?url=${encodeURIComponent(registerUrl)}`}
                    alt="QR Driver Register"
                    className="mx-auto h-56 w-56 object-contain"
                  />
                  <div className="font-mono text-xs text-slate-600 break-all">{registerUrl}</div>
                  <div className="text-xs text-slate-500">กรอกประวัติส่งเข้าฝ่ายบุคคลอัตโนมัติ ไม่ต้องรอเขียนกระดาษ</div>
                </div>
              </div>

              <div className="rounded-xl bg-slate-100 p-4 text-xs text-slate-700 space-y-1">
                <div className="font-bold text-slate-900">วิธีใช้งานในออฟฟิศ:</div>
                <div>1. เชื่อมต่อ Wi-Fi ของออฟฟิศ &nbsp;→&nbsp; 2. เปิดกล้องมือถือสแกน QR Code &nbsp;→&nbsp; 3. กรอกใบสมัครเสร็จแล้วแจ้งชื่อที่เคาน์เตอร์ได้เลยครับ</div>
                {data.company?.phone && <div className="font-bold text-blue-800 pt-1">สอบถามฝ่ายบุคคล โทร: {data.company.phone}</div>}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
