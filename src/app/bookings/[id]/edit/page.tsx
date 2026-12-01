"use client";

import React from "react";
import { useParams } from "next/navigation";
import { useTMS } from "@/components/TMSProvider";
import { BookingForm } from "@/components/BookingForm";

export default function EditBookingPage() {
  const params = useParams<{ id: string }>();
  const { state, ready } = useTMS();
  const bookingId = decodeURIComponent(params.id || "");
  const booking = state.jobs.find((j) => j.id === bookingId);

  if (!ready) {
    return <div className="py-16 text-center text-slate-500 text-sm">กำลังโหลด...</div>;
  }
  if (!booking) {
    return (
      <div className="py-16 text-center text-slate-600">
        ไม่พบบุ๊กกิ้ง {bookingId}
      </div>
    );
  }
  return <BookingForm existing={booking} />;
}
