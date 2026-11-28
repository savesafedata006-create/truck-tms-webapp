import { useState, useEffect } from 'react';

/**
 * Material Design 3 Adaptive Window Size Classes:
 * - mobile  : < 768px   (Phone — Bottom Nav + 3-Col Bottom Sheet)
 * - tablet  : 768-1279px (iPad / Tablet — Auto Compact Navigation Rail + 2-Col Canvas)
 * - desktop : >= 1280px (PC / Mac — Full Expanded Sidebar + Multi-Col Bento Canvas)
 */
function detectDevice() {
  if (typeof window === 'undefined') {
    return { mode: 'desktop', width: 1440, isTouch: false, orientation: 'landscape' };
  }
  const w = window.innerWidth;
  const h = window.innerHeight;
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  let mode = 'desktop';
  if (w < 768) mode = 'mobile';
  else if (w < 1280) mode = 'tablet';
  return {
    mode,
    width: w,
    isTouch,
    orientation: w >= h ? 'landscape' : 'portrait'
  };
}

export default function useDeviceMode() {
  const [device, setDevice] = useState(detectDevice);

  useEffect(() => {
    let rafId = null;
    const onResize = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => setDevice(detectDevice()));
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  return device;
}
