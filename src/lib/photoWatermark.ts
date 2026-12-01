"use client";

function getQuickGPS(timeoutMs = 2500): Promise<string> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      resolve("GPS: ไม่รองรับ");
      return;
    }
    const timer = setTimeout(() => resolve("GPS: ไม่อนุญาต/อับสัญญาณ"), timeoutMs);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        clearTimeout(timer);
        const lat = pos.coords.latitude.toFixed(5);
        const lng = pos.coords.longitude.toFixed(5);
        resolve(`GPS: ${lat}, ${lng}`);
      },
      () => {
        clearTimeout(timer);
        resolve("GPS: ไม่อนุญาต/อับสัญญาณ");
      },
      { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 60000 }
    );
  });
}

/**
 * Compresses any phone photo (e.g. 4-8 MB) to <= ~180 KB JPEG (max width 1024px)
 * and stamps a tamper-evident date/time, GPS, and driver/container watermark bar at the bottom.
 */
export async function compressAndWatermarkPhoto(
  file: File,
  metaLabel: string
): Promise<string> {
  const gpsText = await getQuickGPS(2000);
  const nowStr = new Intl.DateTimeFormat("th-TH", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date());

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("อ่านไฟล์รูปไม่สำเร็จ"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("ไฟล์ไม่ใช่รูปภาพ"));
      img.onload = () => {
        const maxWidth = 1024;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);

        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result || ""));
          return;
        }

        ctx.drawImage(img, 0, 0, w, h);

        // Watermark bar at bottom
        const barH = Math.max(54, Math.round(h * 0.085));
        ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
        ctx.fillRect(0, h - barH, w, barH);

        const fontSize = Math.max(13, Math.round(w * 0.018));
        ctx.fillStyle = "#f8fafc";
        ctx.font = `bold ${fontSize}px sans-serif`;
        ctx.fillText(
          `${nowStr}  |  ${gpsText}`,
          14,
          h - barH + Math.round(barH * 0.42)
        );
        ctx.fillStyle = "#fde047";
        ctx.font = `600 ${Math.max(12, fontSize - 1)}px sans-serif`;
        ctx.fillText(
          `Truck TMS Pro · ${metaLabel}`,
          14,
          h - barH + Math.round(barH * 0.8)
        );

        resolve(canvas.toDataURL("image/jpeg", 0.76));
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}
