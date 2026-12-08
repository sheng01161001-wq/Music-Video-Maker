// 第二批影片樣式（2026-12-01 看 YouTube 常見的音樂影片樣式做的，圖案全部自己畫）
import { NB, FPS } from './audio.mjs?v=4.4';
import { FONT, TFONT, TW, CUSTOM, canvas, blurImg, rgb2hsv, hsv2rgb, darkEdge } from './draw.mjs?v=4.4';
import { Base, rgba, coverFit, shade, deep, fitText } from './stylebase.mjs?v=4.4';

export const STYLES2 = [
  { id: 'neon', name: '霓虹隧道', on: true },
  { id: 'kalei', name: '萬花筒', on: true },
  { id: 'led', name: 'LED 等化器', on: true },
  { id: 'tape', name: '復古卡帶', on: true },
  { id: 'rain', name: '雨天窗景', on: true },
  { id: 'ink', name: '水墨古風', on: true },
  { id: 'pola', name: '拍立得', on: true },
  { id: 'white', name: '簡約留白', on: true },
  { id: 'city', name: '夜景城市', on: true },
  { id: 'paint', name: '流動色彩', on: true },
  { id: 'sign', name: '霓虹招牌', on: true },
  { id: 'stage', name: '演唱會舞台', on: true },
  { id: 'halo', name: '光圈手寫', on: true },
];
const hand = size => CUSTOM ? `${TW} ${size}px ${TFONT}` : `${size}px "MV Jason",${FONT}`;   // 手寫感的樣式：沒選字型就用清松手寫
const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const hueOf = acc => rgb2hsv(...acc.map(c => c / 255))[0];
const hsv = (h, s, v) => hsv2rgb(((h % 1) + 1) % 1, s, v).map(c => c * 255);
const lin = (x, x0, y0, x1, y1, stops) => { const g = x.createLinearGradient(x0, y0, x1, y1); stops.forEach(([p, c]) => g.addColorStop(p, c)); return g; };
const rad = (x, X, Y, r, stops, r0 = 0) => { const g = x.createRadialGradient(X, Y, r0, X, Y, r); stops.forEach(([p, c]) => g.addColorStop(p, c)); return g; };
const vignette = (x, W, H, a = 0.6) => { x.fillStyle = rad(x, W / 2, H / 2, Math.hypot(W, H) * 0.55, [[0, 'rgba(0,0,0,0)'], [1, `rgba(0,0,0,${a})`]], Math.min(W, H) * 0.35); x.fillRect(0, 0, W, H); };
const noise = (n, a, seed = 5) => { const r = rnd(seed), g = canvas(n, n), x = g.getContext('2d'), d = x.createImageData(n, n); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = r() * 255; d.data[i + 3] = a; } x.putImageData(d, 0, 0); return g; };

/** 固定不動的底（主程式畫一次） */
export function back2(id, x, W, H, o, accent) {
  const p = H > W, h = hueOf(accent);
  const blur = (b, br) => { const s = Math.max(W / o.cover.width, H / o.cover.height) * 1.12; blurImg(x, o.cover, (W - o.cover.width * s) / 2, (H - o.cover.height * s) / 2, o.cover.width * s, o.cover.height * s, b, br); };
  const fill = c => { x.fillStyle = c; x.fillRect(0, 0, W, H); };
  const grain = (a, seed) => { x.fillStyle = x.createPattern(noise(256, a, seed), 'repeat'); x.fillRect(0, 0, W, H); };
  if (id === 'neon') fill(rad(x, W / 2, H * 0.42, Math.max(W, H) * 0.7, [[0, rgba(hsv(h + 0.5, 0.75, 0.3), 1)], [1, rgba(hsv(h + 0.55, 0.9, 0.03), 1)]]));
  else if (id === 'led') { blur(40, 0.22); shade(x, W, H, 0.5, 0.75); }
  else if (id === 'tape') { const a = hsv(h, 0.42, 0.8), b = hsv(h + 0.04, 0.55, 0.42); fill(rad(x, W / 2, H * 0.42, Math.max(W, H) * 0.7, [[0, rgba(a, 1)], [1, rgba(b, 1)]])); grain(14, 3); }
  else if (id === 'rain') { blur(16, 0.5); shade(x, W, H, 0.4, 0.6); x.fillStyle = 'rgba(30,50,80,.25)'; x.fillRect(0, 0, W, H); }
  else if (id === 'ink') { fill(lin(x, 0, 0, 0, H, [[0, '#f1ead9'], [1, '#e2d6bd']])); grain(13, 9); }
  else if (id === 'pola') {
    fill(lin(x, 0, 0, W, H, [[0, '#c9a277'], [1, '#9c7248']])); const r = rnd(21);
    for (let i = 0; i < 260; i++) { const y = r() * H; x.strokeStyle = `rgba(60,30,8,${0.03 + r() * 0.07})`; x.lineWidth = 1 + r() * 2; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(W * 0.3, y + (r() - 0.5) * 26, W * 0.7, y + (r() - 0.5) * 26, W, y + (r() - 0.5) * 12); x.stroke(); }
    const n = p ? 7 : 4; for (let i = 1; i < n; i++) { x.fillStyle = 'rgba(50,25,8,.4)'; x.fillRect(0, H * i / n, W, 4); x.fillStyle = 'rgba(255,230,190,.15)'; x.fillRect(0, H * i / n + 4, W, 2); } vignette(x, W, H, 0.5);
  }
  else if (id === 'white') { fill('#f6f5f2'); x.fillStyle = rgba(hsv(h, 0.16, 0.96), 1); if (p) x.fillRect(0, 0, W, H * 0.36); else x.fillRect(0, 0, W * 0.3, H); }
  else if (id === 'city') {
    fill(lin(x, 0, 0, 0, H * 0.75, [[0, rgba(hsv(h + 0.55, 0.75, 0.12), 1)], [0.6, rgba(hsv(h + 0.6, 0.6, 0.34), 1)], [1, rgba(hsv(h, 0.5, 0.65), 1)]])); const r = rnd(4);
    for (let i = 0; i < 160; i++) { x.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.6})`; x.beginPath(); x.arc(r() * W, r() * H * 0.45, 0.6 + r() * 1.8, 0, 7); x.fill(); }
  }
  else if (id === 'paint') fill('#07070b');
  else if (id === 'sign') {
    const bw = 96, bh = 40; fill('#15100f'); const r = rnd(8);
    for (let y = 0, k = 0; y < H; y += bh, k++) for (let X = k % 2 ? -bw / 2 : 0; X < W; X += bw) { const v = 34 + r() * 18; x.fillStyle = `rgb(${v + 10},${v * 0.75},${v * 0.72})`; x.beginPath(); x.roundRect(X + 2, y + 2, bw - 5, bh - 5, 4); x.fill(); x.fillStyle = 'rgba(255,255,255,.03)'; x.fillRect(X + 4, y + 3, bw - 9, 3); }
    vignette(x, W, H, 0.85);
  }
  else if (id === 'halo') { coverFit(x, o.cover, 0, 0, W, H); }   // 照片滿版（會慢慢推近，scene 會再畫一次）
  else if (id === 'stage') fill(lin(x, 0, 0, 0, H, [[0, rgba(hsv(h + 0.55, 0.8, 0.1), 1)], [0.7, rgba(hsv(h + 0.6, 0.7, 0.2), 1)], [1, '#000']]));
  else fill('#000');   // 萬花筒整張都會動
}

class Neon extends Base {
  setup() { this.lyY = this.p ? this.H * 0.8 : this.H * 0.86; const h = hueOf(this.accent); this.cs3 = [hsv(h, 0.75, 1), hsv(h + 0.5, 0.8, 1), hsv(h + 0.83, 0.75, 1)].map(c => c.map(Math.round)); this.sm = this.mk(this.W / 2, this.H / 2); this.sx = this.sm.getContext('2d'); }
  scene(x, t) {
    const { W, H, p } = this, b = this.bass(t), cx = W / 2, cy = p ? H * 0.45 : H * 0.46, N = 11, mv = t * 0.7, f = mv % 1, base = Math.floor(mv), v = this.bands(t);
    const x0 = x; x = this.sx; x.setTransform(0.5, 0, 0, 0.5, 0, 0); x.clearRect(0, 0, W, H);
    x.save(); x.globalCompositeOperation = 'lighter'; x.translate(cx, cy);
    for (let k = N; k >= 0; k--) {
      const d = k + 1 - f, s = 1 / d, w = W * 1.15 * s * (p ? 1.5 : 1), hh = H * 1.15 * s, al = Math.min(1, (N + 1 - d) / 5) * Math.min(1, d * 1.2 - 0.1), c = this.cs3[(((base + k) % 3) + 3) % 3]; if (al <= 0) continue;
      x.save(); x.rotate(Math.sin(t * 0.25 + d * 0.22) * 0.16);
      x.beginPath(); x.moveTo(0, -hh * 0.62); x.lineTo(w * 0.62, hh * 0.46); x.lineTo(-w * 0.62, hh * 0.46); x.closePath(); x.lineJoin = 'round';
      for (const [lw, a] of [[34, 0.1], [12, 0.4], [3, 1]]) { x.strokeStyle = lw === 3 ? rgba(c.map(q => q * 0.4 + 153), al) : rgba(c, a * al * (0.7 + 0.5 * b)); x.lineWidth = Math.max(1, lw * s * 1.7 * (1 + b * 0.4)); x.stroke(); }
      x.restore();
    }
    // 地面光點往前跑
    for (let i = 0; i < 40; i++) { const z = 1 - ((t * 0.35 + i * 0.137) % 1), s = 1 / (z * 7 + 0.3), X = Math.sin(i * 12.9) * W * 0.3 * s, Y = Math.cos(i * 7.7) * H * 0.25 * s; x.fillStyle = rgba(this.cs3[i % 3], (1 - z) * 0.8); x.beginPath(); x.arc(X, Y, 1.5 + 3 * s * 0.5, 0, 7); x.fill(); }
    x.restore(); x = x0; x.globalCompositeOperation = 'lighter'; x.imageSmoothingQuality = 'high'; x.drawImage(this.sm, 0, 0, W, H); x.globalCompositeOperation = 'source-over';
    const s = (p ? 400 : 330) * (1 + b * 0.03); x.fillStyle = rad(x, cx, cy, s, [[0, rgba(this.cs3[0], 0.35 + b * 0.3)], [1, rgba(this.cs3[0], 0)]]); x.fillRect(cx - s, cy - s, s * 2, s * 2);
    this.roundArt(x, cx - s / 2, cy - s / 2, s, 22);
    const n = 40, bw = s / n; x.fillStyle = rgba(this.cs3[1], 0.95); for (let i = 0; i < n; i++) { const hh = 2 + v[Math.floor(i * NB / n)] * 44; x.fillRect(cx - s / 2 + i * bw, cy + s / 2 + 14, bw * 0.6, hh); }
    shade(x, W, H, 0.45, 0.55); this.title2(x, cx, p ? H * 0.2 : H * 0.13, p ? 92 : 84, W * (p ? 0.84 : 0.6));
  }
}
class Kalei extends Base {
  setup() {
    this.lyY = this.p ? this.H * 0.8 : this.H * 0.87; const n = 420, c = this.mk(n * 2, n * 2), x = c.getContext('2d'); if ('filter' in x) x.filter = 'saturate(1.9) brightness(1.25) contrast(1.1)'; x.imageSmoothingQuality = 'high';
    for (const [a, d] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { x.save(); x.translate(a ? n * 2 : 0, d ? n * 2 : 0); x.scale(a ? -1 : 1, d ? -1 : 1); coverFit(x, this.art, 0, 0, n, n); x.restore(); }
    if ('filter' in x) x.filter = 'none'; x.globalCompositeOperation = 'overlay'; const h = hueOf(this.accent); x.fillStyle = lin(x, 0, 0, n * 2, n * 2, [[0, rgba(hsv(h, 0.8, 1), 0.55)], [0.35, rgba(hsv(h + 0.3, 0.8, 0.9), 0.5)], [0.7, rgba(hsv(h + 0.6, 0.8, 1), 0.55)], [1, rgba(hsv(h, 0.8, 1), 0.55)]]); x.fillRect(0, 0, n * 2, n * 2); this.tile = c;
  }
  scene(x, t) {
    const { W, H, p } = this, b = this.bass(t), cx = W / 2, cy = p ? H * 0.45 : H * 0.44, R = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)) + 4, n = 12, a = Math.PI * 2 / n;
    const pat = this.pat ||= x.createPattern(this.tile, 'repeat'); x.save(); x.translate(cx, cy); x.rotate(t * 0.05);
    for (let i = 0; i < n; i++) {
      x.save(); if (i % 2) { x.rotate((i + 1) * a); x.scale(1, -1); } else x.rotate(i * a);
      x.beginPath(); x.moveTo(-3, -1); x.lineTo(R * 1.05, -2); x.lineTo(R * 1.05, Math.tan(a) * R * 1.05 + 4); x.closePath(); x.clip();
      x.translate(Math.sin(t * 0.13) * 260, Math.cos(t * 0.11) * 200); x.rotate(t * 0.07); const z = 1 + 0.04 * b; x.scale(z, z); x.translate(t * 14 % 840, 0); x.fillStyle = pat; x.fillRect(-R * 2 - 1400, -R * 2 - 1400, R * 4 + 2800, R * 4 + 2800); x.restore();
    }
    x.restore(); vignette(x, W, H, 0.5); shade(x, W, H, 0.15, 0.85);
    const r = (p ? 330 : 265) + b * 14, v = this.bands(t); x.fillStyle = 'rgba(8,8,14,.84)'; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
    x.lineWidth = 4; x.strokeStyle = rgba(this.tint, 0.9); x.stroke(); x.lineWidth = 3;
    for (let i = 0; i < 96; i++) { const q = v[Math.floor((i < 48 ? i : 95 - i) * NB / 48)], g = -Math.PI / 2 + i / 96 * Math.PI * 2, r1 = r + 10 + q * 60; x.strokeStyle = rgba(this.tint, 0.4 + q * 0.6); x.beginPath(); x.moveTo(cx + Math.cos(g) * (r + 8), cy + Math.sin(g) * (r + 8)); x.lineTo(cx + Math.cos(g) * r1, cy + Math.sin(g) * r1); x.stroke(); }
    this.title2(x, cx, cy - (this.artist ? 24 : 0), p ? 96 : 82, r * 1.6);
  }
}
class Led extends Base {
  setup() { this.lyY = this.p ? this.H * 0.78 : this.H * 0.87; }
  scene(x, t) {
    const { W, H, p } = this, n = p ? 20 : 36, rows = p ? 24 : 18, X0 = W * 0.06, w = W * 0.88 / n, y0 = p ? H * 0.66 : H * 0.7, rh = (p ? H * 0.38 : H * 0.46) / rows;
    for (let i = 0; i < n; i++) {
      const bi = Math.floor(i * NB / n), val = u => Math.min(1, this.bands(u)[bi] * 1.2), v = Math.round(val(t) * rows); let pk = v;
      for (let k = 1; k <= 14; k++) if (t - k / FPS >= 0) pk = Math.max(pk, Math.round(val(t - k / FPS) * rows - Math.max(0, k - 6) * 0.5));
      for (let r = 0; r < rows; r++) {
        const f = r / rows, on = r < v || (r === pk - 1 && pk > 0), c = f > 0.82 ? [255, 60, 60] : f > 0.6 ? [255, 205, 60] : [60, 240, 120];
        x.fillStyle = on ? rgba(c, 1) : rgba(c, 0.08); x.fillRect(X0 + i * w, y0 - (r + 1) * rh, w * 0.78, rh * 0.7);
        if (on && r < 5) { x.fillStyle = rgba(c, 0.16 - r * 0.03); x.fillRect(X0 + i * w, y0 + 8 + r * rh, w * 0.78, rh * 0.7); }
      }
    }
    const s = p ? 210 : 150, X = W * 0.06, Y = p ? H * 0.145 : H * 0.055; this.roundArt(x, X, Y, s, 16); this.title2(x, X + s + 34, Y + s * 0.36, p ? 76 : 72, W * (p ? 0.64 : 0.56), 'left');
  }
}
class Tape extends Base {
  setup() {
    const { W, H, p } = this; this.lyY = p ? H * 0.78 : H * 0.865; const w = this.w = p ? 900 : 960, h = this.h = w * 0.63; this.X = (W - w) / 2; this.Y = p ? H * 0.23 : H * 0.12;
    const c = this.body = this.mk(w + 80, h + 80), x = c.getContext('2d'); x.translate(40, 40); this.rx0 = w * 0.3; this.ry = h * 0.47;
    x.save(); x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 36; x.shadowOffsetY = 16; x.fillStyle = lin(x, 0, 0, 0, h, [[0, '#3b3b42'], [1, '#202026']]); x.beginPath(); x.roundRect(0, 0, w, h, 34); x.fill(); x.restore();
    x.strokeStyle = 'rgba(255,255,255,.14)'; x.lineWidth = 3; x.beginPath(); x.roundRect(8, 8, w - 16, h - 16, 28); x.stroke();
    x.save(); x.beginPath(); x.roundRect(w * 0.06, h * 0.07, w * 0.88, h * 0.68, 22); x.clip(); x.fillStyle = '#f2ead8'; x.fillRect(0, 0, w, h); coverFit(x, this.art, w * 0.06, h * 0.25, w * 0.88, h * 0.5); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, h * 0.25, w, h); x.restore();
    const a = deep(this.accent, 0.9, 0.7); x.fillStyle = rgba(a, 1); x.fillRect(w * 0.06, h * 0.235, w * 0.88, h * 0.022);
    x.fillStyle = '#2a2420'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.font = `${h * 0.1}px sans-serif`; x.fillText('A', w * 0.09, h * 0.155); const s = fitText(x, this.title, h * 0.105, w * (this.artist ? 0.5 : 0.7)); x.fillText(this.title, w * 0.17, h * 0.155); if (this.artist) { x.textAlign = 'right'; fitText(x, this.artist, s * 0.66, w * 0.22); x.fillText(this.artist, w * 0.91, h * 0.16); }
    x.fillStyle = 'rgba(20,18,22,.93)'; x.beginPath(); x.roundRect(w * 0.18, this.ry - h * 0.155, w * 0.64, h * 0.31, h * 0.155); x.fill();
    x.fillStyle = '#2b2b31'; x.beginPath(); x.moveTo(w * 0.2, h); x.lineTo(w * 0.24, h * 0.82); x.lineTo(w * 0.76, h * 0.82); x.lineTo(w * 0.8, h); x.fill();
    x.fillStyle = '#0c0c0f'; for (const q of [0.3, 0.42, 0.58, 0.7]) { x.beginPath(); x.arc(w * q, h * 0.92, h * 0.026, 0, 7); x.fill(); }
    for (const [a1, b1] of [[0.035, 0.05], [0.965, 0.05], [0.035, 0.95], [0.965, 0.95]]) { x.fillStyle = '#77777e'; x.beginPath(); x.arc(w * a1, h * b1, h * 0.018, 0, 7); x.fill(); }
  }
  scene(x, t) {
    const { W, H, X, Y, w, h, ry } = this, f = Math.max(0, Math.min(1, t / Math.max(1, this.total))), b = this.bass(t), v = this.bands(t);
    x.save(); x.translate(0, Math.sin(t * 1.2) * 4 - b * 6); x.drawImage(this.body, X - 40, Y - 40);
    x.save(); x.beginPath(); x.roundRect(X + w * 0.18, Y + ry - h * 0.155, w * 0.64, h * 0.31, h * 0.155); x.clip();
    for (const [q, fill] of [[0.3, 1 - f], [0.7, f]]) { x.fillStyle = '#4b2f22'; x.beginPath(); x.arc(X + w * q, Y + ry, h * (0.13 + 0.17 * Math.sqrt(fill)), 0, 7); x.fill(); } x.restore();
    for (const q of [0.3, 0.7]) { x.save(); x.translate(X + w * q, Y + ry); x.rotate(-t * 2.2); x.fillStyle = '#eee8dc'; x.beginPath(); x.arc(0, 0, h * 0.1, 0, 7); x.fill(); x.fillStyle = '#17171b'; x.beginPath(); x.arc(0, 0, h * 0.072, 0, 7); x.fill(); x.fillStyle = '#eee8dc'; for (let i = 0; i < 6; i++) { x.rotate(Math.PI / 3); x.fillRect(-h * 0.012, -h * 0.078, h * 0.024, h * 0.03); } x.restore(); }
    x.restore();
    const n = 48, W2 = this.p ? W * 0.8 : W * 0.5, bw = W2 / n, y0 = Y + h + (this.p ? 130 : 92); x.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < n; i++) { const hh = 4 + v[Math.floor(i * NB / n)] * (this.p ? 90 : 50); x.beginPath(); x.roundRect((W - W2) / 2 + i * bw, y0 - hh / 2, bw * 0.5, hh, 4); x.fill(); }
    x.fillStyle = lin(x, 0, H * 0.68, 0, H, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.45)']]); x.fillRect(0, H * 0.68, W, H * 0.32);
  }
}
class Rain extends Base {
  setup() {
    const { W, H, p } = this; this.lyY = p ? H * 0.79 : H * 0.83; const r = rnd(33), art = this.mk(W, H), ax = art.getContext('2d'); coverFit(ax, this.art, 0, 0, W, H);
    const drop = (x, X, Y, s, sy) => { x.save(); x.beginPath(); x.ellipse(X, Y, s, s * sy, 0, 0, 7); x.clip(); x.translate(X, Y); x.rotate(Math.PI); const q = s * 7; x.drawImage(art, Math.max(0, Math.min(W - q, X - q / 2)), Math.max(0, Math.min(H - q, Y - q / 2)), Math.min(q, W), Math.min(q, H), -s * 1.3, -s * sy * 1.3, s * 2.6, s * sy * 2.6); x.rotate(Math.PI); x.fillStyle = lin(x, 0, -s * sy, 0, s * sy, [[0, 'rgba(0,0,0,.5)'], [0.5, 'rgba(0,0,0,0)'], [1, 'rgba(255,255,255,.35)']]); x.fillRect(-s * 2, -s * 2, s * 4, s * 4); x.restore(); x.fillStyle = 'rgba(255,255,255,.7)'; x.beginPath(); x.arc(X - s * 0.35, Y - s * sy * 0.4, Math.max(0.8, s * 0.16), 0, 7); x.fill(); };
    const g = this.glass = this.mk(W, H), x = g.getContext('2d'); for (let i = 0; i < 420; i++) drop(x, r() * W, r() * H, 2 + r() ** 3 * 17, 0.95 + r() * 0.3);
    this.sp = Array.from({ length: 5 }, (_, i) => { const c = this.mk(60, 76), q = c.getContext('2d'); q.translate(30, 38); const s = 11 + i * 2.6; q.save(); q.beginPath(); q.ellipse(0, 0, s, s * 1.35, 0, 0, 7); q.clip(); q.rotate(Math.PI); const X = r() * (W - 160), Y = r() * (H - 200); q.drawImage(art, X, Y, 160, 200, -s * 1.4, -s * 1.6, s * 2.8, s * 3.2); q.rotate(Math.PI); q.fillStyle = lin(q, 0, -s, 0, s, [[0, 'rgba(0,0,0,.45)'], [1, 'rgba(255,255,255,.3)']]); q.fillRect(-40, -40, 80, 80); q.restore(); q.fillStyle = 'rgba(255,255,255,.8)'; q.beginPath(); q.arc(-s * 0.35, -s * 0.6, s * 0.18, 0, 7); q.fill(); return c; });
    this.run2 = Array.from({ length: p ? 18 : 26 }, () => [r(), 0.05 + r() * 0.11, r(), Math.floor(r() * 5), r() * 6]);
    art.width = art.height = 1;
  }
  scene(x, t) {
    const { W, H, p } = this, b = this.bass(t);
    x.strokeStyle = 'rgba(220,235,255,.2)'; x.lineWidth = 2; x.beginPath(); for (let i = 0; i < 90; i++) { const X = ((i * 0.6180339) % 1) * W * 1.1, Y = ((t * (1.1 + (i % 7) * 0.12) + i * 0.317) % 1.2 - 0.1) * H; x.moveTo(X, Y); x.lineTo(X - 8, Y + 60); } x.stroke();
    x.drawImage(this.glass, 0, 0);
    for (const [a, sp, ph, k, w] of this.run2) {
      const u = (t * sp + ph) % 1.15, y = (u - 0.08 + Math.sin(u * 40 + w) * 0.008) * H, X = a * W + Math.sin(u * 9 + w) * 12;
      x.fillStyle = lin(x, 0, y - 190, 0, y, [[0, 'rgba(255,255,255,0)'], [1, 'rgba(225,238,255,.22)']]); x.fillRect(X - 6, y - 190, 12, 190); x.drawImage(this.sp[k], X - 30, y - 38);
    }
    x.fillStyle = rad(x, W * 0.12, H, Math.max(W, H) * 0.5, [[0, `rgba(255,180,90,${0.28 + b * 0.18})`], [1, 'rgba(255,170,80,0)']]); x.fillRect(0, 0, W, H);
    const s = p ? 520 : 400, X = p ? (W - s) / 2 : W * 0.12, Y = p ? H * 0.2 : H * 0.18; this.roundArt(x, X, Y, s, 18);
    const tx = p ? W / 2 : X + s + 80; this.title2(x, tx, p ? Y + s + 110 : Y + s * 0.4, p ? 92 : 92, W * (p ? 0.84 : 0.5), p ? 'center' : 'left');
    const v = this.bands(t), n = 44, bw = (p ? W * 0.7 : W * 0.42) / n, bx = p ? W * 0.15 : tx, by = p ? Y + s + 290 : Y + s * 0.84; x.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < n; i++) { const h = 3 + v[Math.floor(i * NB / n)] * 70; x.beginPath(); x.roundRect(bx + i * bw, by - h / 2, bw * 0.4, h, 3); x.fill(); }
  }
}
class Ink extends Base {
  setup() {
    this.light('#2c2a26', '#b23a22'); const { W, H, p } = this; this.lyY = p ? H * 0.82 : H * (this.hasEn ? 0.84 : 0.875);
    this.mt = [0, 1, 2].map(k => { const r = rnd(40 + k * 17), w = W * 1.3, h = H * (p ? 0.24 : 0.36), c = this.mk(w, h), x = c.getContext('2d'); let pts = [], n = 60; const o = Array.from({ length: 6 }, (_, i) => [1.2 + i * 1.6 + r(), r() * 6.28, 1 / (i + 1)]);
      for (let i = 0; i <= n; i++) { let y = 0; for (const [f, ph, a] of o) y += Math.sin(i / n * f * 6.28 + ph) * a; pts.push([w * i / n, h * (0.42 - y * 0.12)]); }
      x.fillStyle = lin(x, 0, 0, 0, h, [[0, `rgba(40,46,50,${0.34 + k * 0.14})`], [0.55, `rgba(60,66,70,${0.2 + k * 0.08})`], [1, 'rgba(70,76,80,0)']]); x.beginPath(); x.moveTo(0, h); pts.forEach(q => x.lineTo(...q)); x.lineTo(w, h); x.fill(); x.strokeStyle = `rgba(30,34,38,${0.25 + k * 0.12})`; x.lineWidth = 3; x.beginPath(); pts.forEach((q, i) => i ? x.lineTo(...q) : x.moveTo(...q)); x.stroke(); return c; });
    const R = this.R = p ? 330 : 270, c = this.pic = this.mk(R * 2 + 80, R * 2 + 80), x = c.getContext('2d'); x.translate(R + 40, R + 40); x.save(); x.beginPath(); x.arc(0, 0, R, 0, 7); x.clip(); coverFit(x, this.art, -R, -R, R * 2, R * 2); x.restore();
    const r = rnd(77); for (let i = 0; i < 90; i++) { x.strokeStyle = `rgba(25,22,20,${0.08 + r() * 0.35})`; x.lineWidth = 2 + r() * 10; x.beginPath(); const a = r() * 6.28; x.arc(0, 0, R + (r() - 0.35) * 16, a, a + 0.4 + r() * 1.2); x.stroke(); }
  }
  scene(x, t) {
    const { W, H, p, R } = this, b = this.bass(t), v = this.bands(t), cx = p ? W / 2 : W * 0.6, cy = p ? H * 0.37 : H * 0.4;
    for (let k = 0; k < 3; k++) x.drawImage(this.mt[k], -W * 0.15 + Math.sin(t * 0.04 * (k + 1) + k) * W * 0.07 * (k + 1) / 2, H * (p ? 0.5 + k * 0.045 : 0.42 + k * 0.07));
    // 水波紋跟著低音
    for (let k = 0; k < 4; k++) { const u = (t * 0.22 + k / 4) % 1; x.strokeStyle = `rgba(40,40,40,${(1 - u) * (0.16 + b * 0.25)})`; x.lineWidth = 3; x.beginPath(); x.ellipse(cx, cy, R * (1.02 + u * 0.35), R * (1.02 + u * 0.35), 0, 0, 7); x.stroke(); }
    const z = 1 + b * 0.015; x.save(); x.translate(cx, cy); x.scale(z, z); x.drawImage(this.pic, -R - 40, -R - 40); x.restore();
    x.strokeStyle = 'rgba(30,28,26,.75)'; x.lineWidth = 3; x.lineCap = 'round'; for (let i = 0; i < 5; i++) { const X = ((t * 0.018 + i * 0.045 + 0.1) % 1.2 - 0.1) * W, Y = H * (p ? 0.14 : 0.14) + i * 18 + Math.sin(t + i) * 8, w = 13 + i % 3 * 4, f = Math.sin(t * 5 + i * 1.3) * 8; x.beginPath(); x.moveTo(X - w, Y - f); x.quadraticCurveTo(X - w * 0.4, Y - 6, X, Y); x.quadraticCurveTo(X + w * 0.4, Y - 6, X + w, Y - f); x.stroke(); }
    // 歌名：中文直排、英文橫排
    const ch = [...this.title.replace(/\s+/g, '')], vert = /[㐀-鿿]/.test(this.title) && ch.length <= 12 && !/[a-z]{2}/i.test(this.title); x.fillStyle = this.cT; x.textAlign = 'center'; x.textBaseline = 'middle';
    if (vert) { const max = p ? H * 0.34 : H * 0.6, s = Math.min(p ? 92 : 104, max / ch.length / 1.12), X = p ? W * 0.1 : W * 0.27, Y = p ? H * 0.2 : H * 0.13; x.font = hand(s); ch.forEach((q, i) => { darkEdge(x, q, X, Y + s * 1.12 * (i + 0.5), s); x.fillText(q, X, Y + s * 1.12 * (i + 0.5)); }); this.seal(x, X, Y + s * 1.12 * ch.length + 24, p ? 30 : 32); }
    else { const s = fitText(x, this.title, 84, W * (p ? 0.84 : 0.3)); const X = p ? W / 2 : W * 0.22, Y = p ? H * 0.16 : H * 0.36; darkEdge(x, this.title, X, Y, s); x.fillText(this.title, X, Y); this.seal(x, X, Y + s * 0.8, 32, true); }
    const n = 60; x.fillStyle = 'rgba(40,38,34,.5)'; for (let i = 0; i < n; i++) { const h = 2 + v[Math.floor(i * NB / n)] * 40, w = W * 0.9 / n; x.fillRect(W * 0.05 + i * w, H * (p ? 0.925 : 0.972) - h / 2, w * 0.3, h); }
  }
  seal(x, X, Y, s, hor) {
    if (!this.artist) return; const ch = [...this.artist.trim()].slice(0, 12), cn = !hor && !/[a-z]/i.test(this.artist); if (cn) s = Math.min(s, Math.max(12, this.H * (this.p ? 0.76 : 0.82) - Y) / (1.15 * ch.length + 0.6)); x.font = `${s}px ${FONT}`;
    const w = cn ? s * 1.6 : x.measureText(this.artist).width + s, h = cn ? s * 1.15 * ch.length + s * 0.6 : s * 1.7; x.fillStyle = '#b02c1c'; x.beginPath(); x.roundRect(X - w / 2, Y, w, h, 8); x.fill(); x.fillStyle = '#fff4e2';
    if (cn) ch.forEach((q, i) => x.fillText(q, X, Y + s * 0.3 + s * 1.15 * (i + 0.5))); else x.fillText(this.artist, X, Y + h / 2);
  }
}
class Pola extends Base {
  setup() {
    const { W, H, p } = this; this.lyY = p ? H * 0.81 : H * 0.875; const r = rnd(12), aw = this.art.width, ah = this.art.height;
    const mk = (w, sx, sy, q, title) => { const h = w * 1.2, c = this.mk(w + 80, h + 80), x = c.getContext('2d'); x.translate(40, 40); x.save(); x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 26; x.shadowOffsetY = 12; x.fillStyle = '#fbf8f1'; x.fillRect(0, 0, w, h); x.restore(); const m = w * 0.065, s = w - m * 2, k = Math.min(aw, ah) * q; x.drawImage(this.art, (aw - k) * sx, (ah - k) * sy, k, k, m, m, s, s); x.strokeStyle = 'rgba(0,0,0,.2)'; x.lineWidth = 2; x.strokeRect(m, m, s, s);
      if (title) { x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = this.cT === '#ffffff' ? '#3a322b' : this.cT; x.font = hand(w * 0.105); const tw = x.measureText(this.title).width, f = Math.min(w * 0.105, w * 0.105 * (w * 0.86) / tw), y0 = m + s + (h - m - s) * (this.artist ? 0.37 : 0.5); x.font = hand(f); darkEdge(x, this.title, w / 2, y0, f); x.fillText(this.title, w / 2, y0); if (this.artist) { x.globalAlpha = 0.7; x.font = hand(w * 0.052); x.fillText(this.artist, w / 2, m + s + (h - m - s) * 0.76, w * 0.85); } } return c; };
    this.ph = p ? [[mk(430, 0.1, 0.1, 0.62), 0.25, 0.28, -0.17], [mk(430, 0.9, 0.9, 0.62), 0.76, 0.55, 0.15], [mk(640, 0.5, 0.5, 1, true), 0.5, 0.42, -0.03]] : [[mk(390, 0.05, 0.1, 0.6), 0.2, 0.4, -0.16], [mk(390, 0.95, 0.9, 0.6), 0.8, 0.46, 0.14], [mk(560, 0.5, 0.5, 1, true), 0.5, 0.42, 0.03]];
    this.bulb = Array.from({ length: p ? 12 : 20 }, () => r());
  }
  scene(x, t) {
    const { W, H, p } = this, b = this.bass(t), v = this.bands(t), n = this.bulb.length;
    this.ph.forEach(([c, a, d, rot], i) => { x.save(); x.translate(W * a, H * d + (i === 2 ? -b * 6 : 0)); x.rotate(rot + Math.sin(t * 0.7 + i * 2) * 0.014); x.drawImage(c, -c.width / 2, -c.height / 2); x.fillStyle = 'rgba(255,244,200,.6)'; x.rotate(-0.04); x.fillRect(-62, -c.height / 2 + 22, 124, 38); x.restore(); });
    const ly = q => H * (p ? 0.045 : 0.03) + Math.abs(Math.sin(q * Math.PI * (p ? 2 : 4))) * H * (p ? 0.022 : 0.05); x.strokeStyle = 'rgba(30,20,12,.8)'; x.lineWidth = 3; x.beginPath(); for (let i = 0; i <= 80; i++) i ? x.lineTo(W * i / 80, ly(i / 80)) : x.moveTo(0, ly(0)); x.stroke();
    this.bulb.forEach((q, i) => { const f = (i + 0.5) / n, X = W * f, Y = ly(f) + 14, a = 0.35 + 0.65 * Math.min(1, v[Math.floor(q * 40)] * 1.3); x.fillStyle = rad(x, X, Y, 60, [[0, `rgba(255,214,120,${a * 0.75})`], [1, 'rgba(255,200,90,0)']]); x.fillRect(X - 60, Y - 60, 120, 120); x.fillStyle = `rgba(255,240,200,${0.5 + a * 0.5})`; x.beginPath(); x.arc(X, Y, 8, 0, 7); x.fill(); });
    x.fillStyle = lin(x, 0, H * 0.68, 0, H, [[0, 'rgba(20,10,0,0)'], [1, 'rgba(20,10,0,.6)']]); x.fillRect(0, H * 0.68, W, H * 0.32);
  }
}
class White extends Base {
  setup() { this.light('#222222', rgba(deep(this.accent, 0.45, 0.85), 1)); this.lyY = this.p ? this.H * 0.8 : this.H * 0.86; }
  scene(x, t) {
    const { W, H, p } = this, v = this.bands(t), s = p ? 620 : 520, X = p ? (W - s) / 2 : W * 0.3 - s / 2, Y = p ? H * 0.175 : H * 0.17, k = 1 + this.bass(t) * 0.012;
    x.save(); x.shadowColor = 'rgba(0,0,0,.22)'; x.shadowBlur = 44; x.shadowOffsetY = 20; x.fillStyle = '#ddd'; x.fillRect(X, Y, s, s); x.restore(); x.save(); x.beginPath(); x.rect(X, Y, s, s); x.clip(); coverFit(x, this.art, X - s * (k - 1) / 2, Y - s * (k - 1) / 2, s * k, s * k); x.restore();
    const tx = p ? W / 2 : W * 0.52, ty = p ? Y + s + 110 : H * 0.32; this.title2(x, tx, ty, p ? 88 : 96, W * (p ? 0.84 : 0.42), p ? 'center' : 'left');
    const w = p ? W * 0.63 : W * 0.4, bx = p ? (W - w) / 2 : tx, by = p ? ty + 180 : H * 0.56; x.strokeStyle = this.cU; x.globalAlpha = 0.85; x.lineWidth = 3; x.lineJoin = 'round'; x.beginPath(); const n = 90; for (let i = 0; i <= n; i++) { const e = Math.sin(Math.PI * i / n), y = by + Math.sin(i * 1.9 + t * 3) * v[Math.min(NB - 1, Math.floor(Math.abs(i - n / 2) * 1.1))] * 64 * e; i ? x.lineTo(bx + w * i / n, y) : x.moveTo(bx, y); } x.stroke();
    const f = Math.max(0, Math.min(1, t / this.total)), py = by + (p ? 90 : 110); x.globalAlpha = 0.2; x.fillStyle = this.cU; x.fillRect(bx, py, w, 4); x.globalAlpha = 1; x.fillRect(bx, py, w * f, 4); x.beginPath(); x.arc(bx + w * f, py + 2, 9, 0, 7); x.fill();
  }
}
class City extends Base {
  setup() {
    const { W, H, p } = this; this.lyY = p ? H * 0.84 : H * 0.89; this.gy = H * (p ? 0.7 : 0.74); const r = rnd(61); this.bd = [];
    const back = this.back = this.mk(W, this.gy), bx = back.getContext('2d'); bx.fillStyle = rgba(deep(this.accent, 0.2, 0.5), 0.85); for (let X = -10; X < W;) { const w = 50 + r() * 90, h = H * (0.1 + r() * 0.16); bx.fillRect(X, this.gy - h, w, h); X += w; }
    for (let X = -20; X < W;) { const w = Math.round((p ? 96 : 104) + r() * 70), h = Math.round(H * (p ? 0.1 + r() * 0.17 : 0.12 + r() * 0.26)); this.bd.push({ X, w, h, cols: Math.max(3, Math.floor(w / 26)), seed: r() * 99, a: r() > 0.6 }); X += w + 6; }
    const c = this.front = this.mk(W, this.gy), x = c.getContext('2d'); for (const d of this.bd) { x.fillStyle = lin(x, 0, this.gy - d.h, 0, this.gy, [[0, '#10131f'], [1, '#080a12']]); x.fillRect(d.X, this.gy - d.h, d.w, d.h); if (d.a) x.fillRect(d.X + d.w / 2 - 3, this.gy - d.h - 46, 6, 46); }
    const R = this.R = p ? 250 : 190, m = this.moon = this.mk(R * 2, R * 2), q = m.getContext('2d'); q.beginPath(); q.arc(R, R, R, 0, 7); q.clip(); coverFit(q, this.art, 0, 0, R * 2, R * 2); q.fillStyle = rad(q, R, R, R, [[0.7, 'rgba(255,245,220,0)'], [1, 'rgba(255,245,220,.55)']]); q.fillRect(0, 0, R * 2, R * 2);
  }
  scene(x, t) {
    const { W, H, p, gy, R } = this, b = this.bass(t), v = this.bands(t), mx = p ? W / 2 : W * 0.7, my = p ? H * 0.4 : H * 0.34;
    const g = R * (1.7 + b * 0.25); x.fillStyle = rad(x, mx, my, g, [[0, 'rgba(255,240,205,.55)'], [1, 'rgba(255,240,205,0)']], R * 0.8); x.fillRect(mx - g, my - g, g * 2, g * 2); x.drawImage(this.moon, mx - R, my - R);
    x.save(); x.globalAlpha = 0.8; x.drawImage(this.back, Math.sin(t * 0.05) * 6, 0); x.restore(); x.drawImage(this.front, 0, 0);
    this.bd.forEach((d, i) => {   // 窗戶的燈＝頻譜
      const cw = d.w / d.cols, rh = 30, rows = Math.max(1, Math.floor((d.h - 20) / rh)); for (let c = 0; c < d.cols; c++) { const q = Math.min(1, v[Math.floor(((i * 3 + c) * 7) % NB)] * 1.15), lit = Math.round(q * rows); for (let r = 0; r < rows; r++) { const s = Math.abs(Math.sin(d.seed + c * 12.7 + r * 4.3)), on = r < lit; if (!on && s < 0.72) continue; x.fillStyle = on ? (s > 0.5 ? rgba(this.tint, 0.92) : 'rgba(255,214,130,.92)') : 'rgba(255,205,120,.22)'; x.fillRect(d.X + c * cw + cw * 0.24, gy - (r + 1) * rh, cw * 0.5, 17); } }
      if (d.a && Math.floor(t * 1.5 + i) % 2 === 0) { x.fillStyle = '#ff4a4a'; x.beginPath(); x.arc(d.X + d.w / 2, gy - d.h - 46, 5, 0, 7); x.fill(); }
    });
    x.fillStyle = lin(x, 0, gy, 0, H, [[0, '#0b1222'], [1, '#03050b']]); x.fillRect(0, gy, W, H - gy);
    this.bd.forEach((d, i) => { const q = v[(i * 21) % NB]; x.fillStyle = lin(x, 0, gy, 0, gy + d.h * 0.7, [[0, rgba(i % 2 ? this.tint : [255, 205, 120], 0.12 + q * 0.4)], [1, 'rgba(255,205,120,0)']]); x.fillRect(d.X + Math.sin(t * 2 + i) * 4 + d.w * 0.15, gy, d.w * 0.7, d.h * 0.7); });
    x.fillStyle = 'rgba(0,0,0,.22)'; for (let y = gy + 6; y < H; y += 13) x.fillRect(Math.sin(t * 1.4 + y) * 20 - 20, y, W + 40, 4);
    this.title2(x, p ? W / 2 : W * 0.07, p ? H * 0.19 : H * 0.2, p ? 96 : 100, W * (p ? 0.84 : 0.46), p ? 'center' : 'left');
  }
}
class Paint extends Base {
  setup() {
    this.lyY = this.p ? this.H * 0.56 : this.H * 0.6; this.big = 1.25; const c = canvas(4, 4), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(this.art, 0, 0, 4, 4); const d = x.getImageData(0, 0, 4, 4).data, h = hueOf(this.accent);
    this.cl = [0, 3, 12, 15, 5, 10, 6, 9].map((k, i) => { const [a, s] = rgb2hsv(d[k * 4] / 255, d[k * 4 + 1] / 255, d[k * 4 + 2] / 255); return hsv(s < 0.12 ? h + i * 0.09 : a + (i % 3 - 1) * 0.06, Math.max(0.65, s), 1); }); this.sm = this.mk(this.W / 6, this.H / 6); this.sx = this.sm.getContext('2d'); this.ln = this.mk(this.W / 2, this.H / 2); this.lx2 = this.ln.getContext('2d');
  }
  scene(x, t) {
    const { W, H, p } = this, b = this.bass(t), v = this.bands(t), M = Math.max(W, H), q0 = this.sx; q0.setTransform(1 / 6, 0, 0, 1 / 6, 0, 0); q0.globalCompositeOperation = 'source-over'; q0.fillStyle = '#07070b'; q0.fillRect(0, 0, W, H); q0.globalCompositeOperation = 'lighter';
    this.cl.forEach((c, i) => { const X = W * (0.5 + 0.48 * Math.sin(t * (0.11 + i * 0.013) + i * 1.9)), Y = H * (0.5 + 0.46 * Math.cos(t * (0.13 + i * 0.011) + i * 2.7)), R = M * (0.3 + 0.05 * Math.sin(t * 0.3 + i) + b * 0.04); q0.fillStyle = rad(q0, X, Y, R, [[0, rgba(c, 0.6)], [0.5, rgba(c, 0.27)], [1, rgba(c, 0)]]); q0.fillRect(X - R, Y - R, R * 2, R * 2); });
    x.imageSmoothingQuality = 'high'; x.drawImage(this.sm, 0, 0, W, H);
    const x0 = x; x = this.lx2; x.setTransform(0.5, 0, 0, 0.5, 0, 0); x.clearRect(0, 0, W, H); x.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 22; k++) { const c = this.cl[k % 8], q = v[(k * 3) % NB]; x.strokeStyle = rgba(c.map(z => z * 0.5 + 127), 0.12 + q * 0.35); x.lineWidth = 2.4; x.beginPath(); for (let i = 0; i <= 48; i++) { const f = i / 48, y = H * (0.5 + 0.16 * Math.sin(f * 4 + t * 0.5 + k * 0.1) + 0.1 * Math.sin(f * 9 - t * 0.7 + k * 0.16)) + (k - 11) * (p ? 22 : 14) + q * 60 * Math.sin(f * 14 + k); i ? x.lineTo(W * f, y) : x.moveTo(0, y); } x.stroke(); }
    x = x0; x.globalCompositeOperation = 'lighter'; x.drawImage(this.ln, 0, 0, W, H); x.globalCompositeOperation = 'source-over'; x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(0, 0, W, H); vignette(x, W, H, 0.4); this.title2(x, W / 2, p ? H * 0.2 : H * 0.17, p ? 100 : 94, W * (p ? 0.84 : 0.6));
  }
}
class Sign extends Base {
  setup() {
    const { W, H, p } = this; this.lyY = p ? H * 0.8 : H * 0.87; const h = hueOf(this.accent); this.n1 = hsv(h + 0.92, 0.7, 1); this.n2 = hsv(h + 0.45, 0.65, 1); const sw = this.sw = p ? W * 0.86 : W * 0.5, sh = this.sh = p ? 330 : 280, c = this.sg = this.mk(sw + 120, sh + 120), x = c.getContext('2d'); x.translate(60, 60); x.lineJoin = 'round';
    const glow = (col, fn) => { for (const [b, a] of [[50, 0.9], [22, 1], [8, 1]]) { x.shadowColor = rgba(col, a); x.shadowBlur = b; fn(); } x.shadowBlur = 0; };
    x.strokeStyle = rgba(this.n2.map(q => q * 0.5 + 127), 1); x.lineWidth = 8; glow(this.n2, () => { x.beginPath(); x.roundRect(10, 10, sw - 20, sh - 20, 46); x.stroke(); });
    x.textAlign = 'center'; x.textBaseline = 'middle'; const own = this.cT !== '#ffffff', y = this.artist ? sh * 0.42 : sh * 0.5, s = fitText(x, this.title, p ? 130 : 120, sw * 0.84); darkEdge(x, this.title, sw / 2, y, s); x.fillStyle = x.strokeStyle = own ? this.cT : rgba(this.n1.map(q => q * 0.35 + 166), 1); x.lineWidth = 3; glow(this.n1, () => { x.strokeText(this.title, sw / 2, y); x.fillText(this.title, sw / 2, y); });
    if (this.artist) { x.fillStyle = '#fff6d8'; fitText(x, this.artist, 48, sw * 0.7); glow([255, 190, 80], () => x.fillText(this.artist, sw / 2, sh * 0.76)); }
  }
  scene(x, t) {
    const { W, H, p, sw, sh } = this, b = this.bass(t), v = this.bands(t), cx = W / 2, Y = p ? H * 0.165 : H * 0.12, fl = t < 1.4 && Math.sin(t * 47) * Math.sin(t * 23) > 0.1 ? 0.35 : t % 9 < 0.12 ? 0.6 : 1;
    const R = Math.max(W, H) * 0.5; x.globalCompositeOperation = 'lighter'; x.fillStyle = rad(x, cx, Y + sh / 2, R, [[0, rgba(this.n1, (0.28 + b * 0.16) * fl)], [1, rgba(this.n1, 0)]]); x.fillRect(0, 0, W, H);
    const s = p ? 520 : 350, ax = cx - s / 2, ay = p ? H * 0.4 : H * 0.42; x.fillStyle = rad(x, cx, ay + s / 2, s * 1.2, [[0, rgba(this.n2, 0.3 + b * 0.2)], [1, rgba(this.n2, 0)]]); x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over';
    x.globalAlpha = fl; x.drawImage(this.sg, cx - sw / 2 - 60, Y - 60); x.globalAlpha = 1; this.roundArt(x, ax, ay, s, 18);
    x.globalCompositeOperation = 'lighter'; for (const [lw, a] of [[26, 0.12], [13, 0.28], [5, 1]]) { x.lineWidth = lw; x.strokeStyle = lw === 5 ? rgba(this.n2.map(q => q * 0.4 + 153), 1) : rgba(this.n2, a * (0.8 + b)); x.beginPath(); x.roundRect(ax - 14, ay - 14, s + 28, s + 28, 28); x.stroke(); }
    // 兩邊的霓虹燈管
    const n = p ? 9 : 16, gap = p ? 26 : 34; x.lineCap = 'round'; for (const d of [-1, 1]) for (let i = 0; i < n; i++) { const X = cx + d * (s / 2 + 60 + i * gap), hh = 10 + v[Math.floor(i * 44 / n)] * s * 0.42; if (X < 24 || X > W - 24) continue; const c = i % 2 ? this.n1 : this.n2; for (const [lw, a] of [[20, 0.16], [6, 0.95]]) { x.strokeStyle = rgba(c, a); x.lineWidth = lw; x.beginPath(); x.moveTo(X, ay + s / 2 - hh); x.lineTo(X, ay + s / 2 + hh); x.stroke(); } }
    x.globalCompositeOperation = 'source-over';
  }
}
class Stage extends Base {
  setup() { const { W, H, p } = this; this.lyY = p ? H * 0.8 : H * 0.83; const r = rnd(91), h = hueOf(this.accent); this.lc = [0, 0.12, 0.45, 0.6].map(d => hsv(h + d, 0.65, 1)); this.cr = [0, 1].map(k => Array.from({ length: p ? 13 : 24 }, (_, i) => ({ X: (i + r() * 0.6) / (p ? 13 : 24), s: (p ? 40 : 34) * (0.9 + r() * 0.3) * (1 + k * 0.35), ph: r() * 6.28, arm: r() > 0.45 }))); }
  scene(x, t) {
    const { W, H, p } = this, b = this.bass(t), v = this.bands(t), sw = p ? W * 0.86 : W * 0.44, sh = p ? sw * 0.86 : H * 0.5, X = (W - sw) / 2, Y = p ? H * 0.25 : H * 0.17;
    x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 8; i++) { const ox = W * (i + 0.5) / 8, a = Math.sin(t * (0.5 + i % 3 * 0.17) + i * 1.3) * 0.45, L = H * 0.95, w = W * 0.07, c = this.lc[i % 4], k = 0.1 + 0.5 * v[(i * 7) % 48]; x.save(); x.translate(ox, -10); x.rotate(a); x.fillStyle = lin(x, 0, 0, 0, L, [[0, rgba(c, k)], [1, rgba(c, 0)]]); x.beginPath(); x.moveTo(-10, 0); x.lineTo(10, 0); x.lineTo(w, L); x.lineTo(-w, L); x.fill(); x.restore(); x.fillStyle = rad(x, ox, 8, 46, [[0, `rgba(255,255,255,${0.4 + k})`], [1, 'rgba(255,255,255,0)']]); x.fillRect(ox - 46, 0, 92, 60); }
    x.globalCompositeOperation = 'source-over';
    x.fillStyle = '#05060a'; x.beginPath(); x.roundRect(X - 16, Y - 16, sw + 32, sh + 32, 10); x.fill(); x.save(); x.beginPath(); x.rect(X, Y, sw, sh); x.clip(); const z = 1.05 + b * 0.03; coverFit(x, this.art, X - sw * (z - 1) / 2, Y - sh * (z - 1) / 2, sw * z, sh * z); x.fillStyle = lin(x, 0, Y + sh * 0.5, 0, Y + sh, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.8)']]); x.fillRect(X, Y, sw, sh); x.fillStyle = 'rgba(0,0,0,.13)'; for (let y = Y; y < Y + sh; y += 5) x.fillRect(X, y, sw, 1.5); x.restore();
    this.title2(x, W / 2, Y + sh - (this.artist ? 110 : 70), p ? 92 : 76, sw * 0.9);
    const n = p ? 5 : 14, bw = (p ? W * 0.05 : W * 0.24) / n; for (const d of [-1, 1]) for (let i = 0; i < n; i++) { const hh = 8 + v[Math.floor(i * 40 / n)] * sh * 0.8, bx = W / 2 + d * (sw / 2 + (p ? 22 : 34) + i * bw); x.fillStyle = lin(x, 0, Y + sh - hh, 0, Y + sh, [[0, '#fff'], [1, rgba(this.lc[i % 4], 0.95)]]); x.fillRect(bx - bw * 0.3, Y + sh - hh, bw * 0.6, hh); }
    const fy = p ? H * 0.69 : H * 0.72; x.fillStyle = lin(x, 0, fy, 0, H, [[0, rgba(this.lc[0], 0.35 + b * 0.4)], [0.45, 'rgba(0,0,0,.6)'], [0.75, rgba(this.lc[3].map(q => q * 0.35), 1)], [1, '#000']]); x.fillRect(0, fy, W, H - fy);
    this.cr.forEach((row, k) => { const y0 = H * (p ? 0.9 + k * 0.05 : 0.93 + k * 0.05); x.fillStyle = x.strokeStyle = k ? '#000' : '#0a0812'; x.lineCap = 'round'; for (const c of row) { const px = c.X * W * 1.02, y = y0 + Math.sin(t * 4 + c.ph) * 5 - b * 22 * (0.5 + 0.5 * Math.sin(c.ph)), s = c.s; x.beginPath(); x.arc(px, y, s * 0.5, 0, 7); x.fill(); x.beginPath(); x.roundRect(px - s, y + s * 0.4, s * 2, H, s * 0.6); x.fill(); if (c.arm) { const w = Math.sin(t * 3 + c.ph) * 14; x.lineWidth = s * 0.3; x.beginPath(); x.moveTo(px + s * 0.8, y + s); x.lineTo(px + s * 0.95 + w * 0.4, y - s * 0.4); x.lineTo(px + s * 0.7 + w, y - s * 1.3); x.stroke(); } } });
    shade(x, W, H, 0.2, 0.2);
  }
}
// 光圈手寫：照片滿版慢慢推近、中間一圈隨音樂抖動的細光圈、圈裡手寫歌名、旁邊漂著幾何光線
class Halo extends Base {
  setup() {
    const { W, H, p } = this; this.cx = W / 2; this.cy = p ? H * 0.4 : H * 0.42; this.R = p ? W * 0.36 : H * 0.3; this.lyY = p ? H * 0.78 : H * 0.85;
    const o = this.ov = this.mk(W, H), x = o.getContext('2d'); x.fillStyle = 'rgba(255,255,255,.05)'; x.fillRect(0, 0, W, H); vignette(x, W, H, 0.42);
    x.fillStyle = lin(x, 0, H * 0.55, 0, H, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.42)']]); x.fillRect(0, H * 0.55, W, H * 0.45);
    const r = rnd(17); this.pts = Array.from({ length: 16 }, () => [r() * Math.PI * 2, 0.75 + r() * 0.75, r() * 6, 0.05 + r() * 0.08]);
    let ls = this.title.replace(/[，,、]/g, ' ').split(/\s+/).filter(Boolean); if (ls.length > 3 || !ls.length) ls = [this.title];
    if (ls.length === 1 && [...ls[0]].length > 4 && /[㐀-鿿]/.test(ls[0])) { const c = [...ls[0]], m = Math.ceil(c.length / 2); ls = [c.slice(0, m).join(''), c.slice(m).join('')]; }
    this.tl = ls;
  }
  scene(x, t) {
    const { W, H, cx, cy, R } = this, v = this.bands(t), b = this.bass(t), c = rgba(this.tint, 1), k = 1.04 + 0.04 * Math.sin(t / 18);
    coverFit(x, this.art, W * (1 - k) / 2, H * (1 - k) / 2, W * k, H * k); x.drawImage(this.ov, 0, 0);
    // 幾何光線：繞著光圈慢慢飄，近的點連線
    const P = this.pts.map(([a, d, ph, s]) => { const g = a + t * s * 0.3; return [cx + Math.cos(g) * R * d * 1.25 + Math.sin(t * 0.4 + ph) * 18, cy + Math.sin(g) * R * d * 0.95 + Math.cos(t * 0.33 + ph) * 18]; });
    x.lineWidth = 1.4; for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const d = Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]), m = R * 0.8; if (d < m) { x.strokeStyle = rgba(this.tint, (1 - d / m) * (0.3 + b * 0.3)); x.beginPath(); x.moveTo(...P[i]); x.lineTo(...P[j]); x.stroke(); } }
    x.fillStyle = rgba(this.tint, 0.55); for (const [X, Y] of P) { x.beginPath(); x.arc(X, Y, 2.5, 0, 7); x.fill(); }
    // 細光圈：跟著頻譜抖，兩條線疊出光暈
    const N = 200, amp = R * 0.08;   // 抖動幅度小一點，像細細的光圈在呼吸
    for (const [lw, al, ph, sc] of [[3.2, 0.95, 0, 1], [1.6, 0.5, 1.7, 0.7]]) {
      x.save(); x.shadowColor = c; x.shadowBlur = 16 + b * 20; x.strokeStyle = rgba(this.tint, al); x.lineWidth = lw * (R / 300 + 0.4); x.lineJoin = 'round'; x.beginPath();
      for (let i = 0; i <= N; i++) { const a = -Math.PI / 2 + i / N * Math.PI * 2, f = i <= N / 2 ? i / (N / 2) : (N - i) / (N / 2), j = Math.floor(f * NB * 0.7), q = (v[Math.max(0, j - 2)] + v[Math.max(0, j - 1)] * 2 + v[Math.min(NB - 1, j)] * 3 + v[Math.min(NB - 1, j + 1)] * 2 + v[Math.min(NB - 1, j + 2)]) / 9, rr = R + 4 + b * 8 + q * amp * sc + Math.sin(a * 7 + t * 2 + ph) * 3; i ? x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr) : x.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
      x.stroke(); x.restore();
    }
    // 歌名（手寫、一行一行往下，歌手小字在左上）
    if (!this.tc) { this.tc = this.mk(W, H); this.titleLayer(this.tc.getContext('2d')); }   // 歌名不會動，畫一次就好
    x.drawImage(this.tc, 0, 0);
  }
  titleLayer(x) {
    const { cx, cy, R } = this, n = this.tl.length; x.textBaseline = 'middle'; x.fillStyle = this.cT; let fs = R * (n > 2 ? 0.38 : 0.48); x.font = hand(fs); const mw = Math.max(...this.tl.map(l => x.measureText(l).width)); if (mw > R * 1.45) { fs *= R * 1.45 / mw; x.font = hand(fs); }
    const lh = fs * 1.18, y0 = cy - (n - 1) * lh / 2 + (this.artist ? fs * 0.22 : 0);
    x.save(); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 10; x.shadowOffsetY = 3; x.textAlign = 'center';
    this.tl.forEach((l, i) => { darkEdge(x, l, cx, y0 + i * lh, fs); this.fatText(x, l, cx, y0 + i * lh, fs); });
    if (this.artist) { const f2 = Math.max(24, fs * 0.42); x.font = hand(f2); x.textAlign = 'left'; const lx = cx - Math.min(R * 0.72, mw / 2 + fs * 0.1), ly = y0 - lh * 0.62; darkEdge(x, this.artist, lx, ly, f2); x.fillText(this.artist, lx, ly); }
    x.restore();
  }
}
export const CLS2 = { halo: Halo, neon: Neon, kalei: Kalei, led: Led, tape: Tape, rain: Rain, ink: Ink, pola: Pola, white: White, city: City, paint: Paint, sign: Sign, stage: Stage };
