// 背景動畫：音波柱、金粉、光束、光環（照 SONOVIA LOGO）。出片時自動停，不搶效能
export function startBg(cv, mode, isBusy, small) {
  if (mode === 'b') { cv.remove(); return; }
  const x = cv.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)').matches; let W = 0, H = 0, last = 0, t0 = 0;
  const fit = () => { const k = Math.min(devicePixelRatio || 1, small ? 1 : 1.5); W = cv.width = Math.round(innerWidth * k); H = cv.height = Math.round(innerHeight * k); };
  addEventListener('resize', () => { fit(); draw(t0); }); fit();
  let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const dust = Array.from({ length: (mode === 'c' ? 130 : 70) / (small ? 2 : 1) | 0 }, () => [r(), r(), 0.3 + r() * 0.7, r() * 6.28]), bars = Array.from({ length: 26 }, () => [r(), 0.6 + r() * 1.6, r() * 6.28]);
  const spot = (X, Y, R, a) => { const g = x.createRadialGradient(X, Y, 0, X, Y, R); g.addColorStop(0, `rgba(255,214,130,${a})`); g.addColorStop(0.4, `rgba(214,150,40,${a * 0.35})`); g.addColorStop(1, 'rgba(120,70,0,0)'); x.fillStyle = g; x.fillRect(X - R, Y - R, R * 2, R * 2); };
  function draw(t) {
    x.clearRect(0, 0, W, H); const u = Math.min(W, H) / 900;
    spot(W * 0.5, -H * 0.06, W * 0.5, 0.2); spot(W * 0.02, H * 0.95, W * 0.3, 0.12); spot(W, H * 0.55, W * 0.26, 0.1);
    if (mode === 'a') {   // 兩側音波柱＋斜光束
      x.lineCap = 'round';
      for (const side of [0, 1]) bars.forEach(([a, sp, ph], i) => {
        const e = Math.exp(-(((i - 9) / 6) ** 2)), h = (14 + 190 * e * (0.55 + 0.45 * Math.sin(t * sp + ph))) * u, X = side ? W - (14 + i * 17) * u : (14 + i * 17) * u, Y = H * 0.5;
        const g = x.createLinearGradient(0, Y - h, 0, Y + h); g.addColorStop(0, 'rgba(255,232,170,.0)'); g.addColorStop(0.5, `rgba(240,190,90,${0.3 - i * 0.009})`); g.addColorStop(1, 'rgba(255,232,170,0)'); x.strokeStyle = g; x.lineWidth = 6 * u; x.beginPath(); x.moveTo(X, Y - h); x.lineTo(X, Y + h); x.stroke();
      });
      for (const [a, b, sp] of [[0.12, 0.9, 0.05], [0.55, 1.15, 0.035]]) { const d = ((t * sp) % 1) * W * 1.4 - W * 0.2, g = x.createLinearGradient(d - W * 0.2, 0, d + W * 0.2, 0); g.addColorStop(0, 'rgba(255,220,140,0)'); g.addColorStop(0.5, 'rgba(255,224,150,.4)'); g.addColorStop(1, 'rgba(255,220,140,0)'); x.strokeStyle = g; x.lineWidth = 1.3 * u; x.beginPath(); x.moveTo(d - W * 0.2, H * a + H * 0.1); x.lineTo(d + W * 0.2, H * a - H * 0.1); x.stroke(); x.beginPath(); x.moveTo(d - W * 0.2, H * b); x.lineTo(d + W * 0.2, H * b - H * 0.2); x.stroke(); }
    }
    if (mode === 'c') {   // 大光環
      for (const [R, sp, a] of [[0.46, 0.12, 0.34], [0.5, -0.08, 0.22], [0.56, 0.05, 0.16]]) { const q = t * sp, rad = Math.max(W, H) * R * 0.75; x.save(); x.translate(W / 2, H * 0.46); x.rotate(q); const g = x.createConicGradient(0, 0, 0); g.addColorStop(0, 'rgba(255,220,140,0)'); g.addColorStop(0.18, `rgba(255,220,140,${a})`); g.addColorStop(0.22, `rgba(255,245,210,${a * 1.6})`); g.addColorStop(0.26, 'rgba(255,220,140,0)'); g.addColorStop(0.62, 'rgba(255,220,140,0)'); g.addColorStop(0.76, `rgba(255,200,100,${a})`); g.addColorStop(0.86, 'rgba(255,220,140,0)'); g.addColorStop(1, 'rgba(255,220,140,0)'); x.strokeStyle = g; x.lineWidth = 2.4 * u; x.beginPath(); x.arc(0, 0, rad, 0, 7); x.stroke(); x.restore(); }
    }
    for (const [a, b, z, ph] of dust) { const X = ((a + Math.sin(t * 0.1 + ph) * 0.015 + 1) % 1) * W, Y = ((((b - t * 0.008 * z) % 1) + 1) % 1) * H, R = (0.7 + 1.5 * z * z) * Math.max(1, u * 1.6), al = (0.2 + 0.6 * z) * (0.5 + 0.5 * Math.sin(t * 1.2 + ph * 3)); x.fillStyle = `rgba(255,215,130,${al})`; x.beginPath(); x.arc(X, Y, R, 0, 7); x.fill(); }
  }
  draw(1); if (still) return;
  const loop = n => { requestAnimationFrame(loop); if (document.hidden || isBusy() || n - last < (small ? 66 : 33)) return; last = n; t0 = n / 1000; draw(t0); };
  requestAnimationFrame(loop);
}
