// 影片樣式。on：有沒有放進選單（先給使用者看預覽，挑了才打開）
import { NB, FPS } from './audio.mjs?v=2.5';
import { Scene, FONT, canvas, makeBg, drawLogo, accentOf, blurImg, rgb2hsv, hsv2rgb, edgeOf, darkEdge } from './draw.mjs?v=2.5';

export const STYLES = [
  { id: 'ring', name: '頻譜圈（原本的）', on: true },
  { id: 'vinyl', name: '黑膠唱片', on: true },
  { id: 'player', name: '播放器', on: true },
  { id: 'scroll', name: '滾動歌詞', on: true },
  { id: 'bars', name: '大封面＋頻譜柱', on: true },
  { id: 'stars', name: '粒子星空', on: true },
  { id: 'type', name: '大字跳動', on: true },
  { id: 'film', name: '電影感', on: true },
  { id: 'vhs', name: '復古錄影帶', on: true },
];
const rgba = (c, a) => `rgba(${c.map(Math.round)},${a})`;
const coverFit = (x, img, X, Y, w, h) => { const s = Math.max(w / img.width, h / img.height), a = w / s, b = h / s; x.drawImage(img, (img.width - a) / 2, (img.height - b) / 2, a, b, X, Y, w, h); };
const shade = (x, W, H, top, bot) => { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, `rgba(0,0,0,${top})`); g.addColorStop(0.45, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${bot})`); x.fillStyle = g; x.fillRect(0, 0, W, H); };
const deep = (acc, v, s = 0.6) => { const [h] = rgb2hsv(...acc.map(c => c / 255)); return hsv2rgb(h, s, v).map(c => c * 255); };
function fitText(x, text, size, max) { x.font = `${size}px ${FONT}`; const w = x.measureText(text).width; if (w > max) { size *= max / w; x.font = `${size}px ${FONT}`; } return size; }

/** 主程式先畫好固定的底圖，背景工作只畫會動的 */
export function makeStyle(id, W, H, o) {
  if (!STYLES.some(s => s.id === id) || id === 'ring') return makeBg(W, H, o);
  const c = canvas(W, H), x = c.getContext('2d'), accent = accentOf(o.cover), p = H > W;
  const back = (b, br) => { const s = Math.max(W / o.cover.width, H / o.cover.height) * 1.12; blurImg(x, o.cover, (W - o.cover.width * s) / 2, (H - o.cover.height * s) / 2, o.cover.width * s, o.cover.height * s, b, br); };
  if (id === 'vinyl') { back(30, 0.42); shade(x, W, H, 0.3, 0.55); }
  else if (id === 'player') { back(40, 0.55); shade(x, W, H, 0.2, 0.5); }
  else if (id === 'scroll') { const a = deep(accent, 0.34), b = deep(accent, 0.1), g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, rgba(a, 1)); g.addColorStop(1, rgba(b, 1)); x.fillStyle = g; x.fillRect(0, 0, W, H); }
  else if (id === 'stars') { const a = deep(accent, 0.26, 0.75), b = deep(accent, 0.04, 0.8), g = x.createRadialGradient(W / 2, H * 0.4, 0, W / 2, H * 0.4, Math.max(W, H) * 0.75); g.addColorStop(0, rgba(a, 1)); g.addColorStop(1, rgba(b, 1)); x.fillStyle = g; x.fillRect(0, 0, W, H); }
  else if (id === 'type') { x.fillStyle = rgba(deep(accent, 0.12, 0.5), 1); x.fillRect(0, 0, W, H); }
  else { x.fillStyle = '#000'; x.fillRect(0, 0, W, H); }
  // 上層固定的東西（LOGO）另外放一張，會動的底圖才不會蓋掉
  const top = canvas(W, H), tx = top.getContext('2d'); if (o.logo) drawLogo(tx, W, H, o.logo, o.suffix, accent);
  const k = Math.min(1, 1400 / Math.max(o.cover.width, o.cover.height)), art = canvas(o.cover.width * k, o.cover.height * k), ax = art.getContext('2d'); ax.imageSmoothingQuality = 'high'; ax.drawImage(o.cover, 0, 0, art.width, art.height);
  return { bg: c, accent, top, art, hasLogo: !!o.logo };
}

class Base extends Scene {
  constructor(o) { super(o); this.p = o.H > o.W; this.setup(); }
  setup() { }
  bands(t) { const f = Math.min(this.spec.length / NB - 1, Math.max(0, Math.floor(t * FPS))) * NB; return this.spec.subarray(f, f + NB); }
  bass(t) { const v = this.bands(t); let m = 0; for (let i = 0; i < 6; i++) m += v[i] / 6; return m || 0; }
  title2(x, X, Y, size, max, align = 'center') {
    x.textAlign = align; x.textBaseline = 'middle'; x.fillStyle = this.cT; const s = fitText(x, this.title, size, max); darkEdge(x, this.title, X, Y, s); x.fillText(this.title, X, Y);
    if (this.artist) { x.globalAlpha *= 0.75; const f2 = fitText(x, this.artist, size * 0.5, max); darkEdge(x, this.artist, X, Y + s, f2); x.fillText(this.artist, X, Y + s); x.globalAlpha /= 0.75; }
  }
  draw(x, t, fade = 1) {
    x.drawImage(this.bg, 0, 0, this.W, this.H); x.save(); this.scene(x, t); x.restore();
    if (this.lyrics !== false) this.drawLyrics(x, t);
    this.over?.(x, t); if (this.top) x.drawImage(this.top, 0, 0);
    if (fade < 1) { x.fillStyle = `rgba(0,0,0,${1 - fade})`; x.fillRect(0, 0, this.W, this.H); }
  }
  roundArt(x, X, Y, s, r) { x.save(); x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 40; x.shadowOffsetY = 14; x.fillStyle = '#111'; x.beginPath(); x.roundRect(X, Y, s, s, r); x.fill(); x.restore(); x.save(); x.beginPath(); x.roundRect(X, Y, s, s, r); x.clip(); coverFit(x, this.art, X, Y, s, s); x.restore(); }
}

class Vinyl extends Base {
  setup() {
    const { W, H, p } = this; this.R = p ? 400 : 330; this.cx = W / 2 - (p ? 0 : 60); this.cy = p ? H * 0.45 : H * 0.4; this.lyY = p ? H * 0.79 : H * 0.86;
    const R = this.R, d = canvas(R * 2, R * 2), x = d.getContext('2d'); x.translate(R, R);
    const g = x.createRadialGradient(0, 0, R * 0.2, 0, 0, R); g.addColorStop(0, '#1b1b1f'); g.addColorStop(0.7, '#0c0c0f'); g.addColorStop(1, '#1d1d22'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, R, 0, 7); x.fill();
    for (let r = R * 0.5; r < R * 0.97; r += 5) { x.strokeStyle = `rgba(255,255,255,${0.025 + 0.03 * Math.abs(Math.sin(r))})`; x.lineWidth = 1.4; x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); }
    x.save(); x.beginPath(); x.arc(0, 0, R * 0.46, 0, 7); x.clip(); coverFit(x, this.art, -R * 0.46, -R * 0.46, R * 0.92, R * 0.92); x.restore();
    x.strokeStyle = 'rgba(255,255,255,.25)'; x.lineWidth = 3; x.beginPath(); x.arc(0, 0, R * 0.46, 0, 7); x.stroke(); x.fillStyle = '#eee'; x.beginPath(); x.arc(0, 0, 11, 0, 7); x.fill(); this.disc = d;
  }
  scene(x, t) {
    const { cx, cy, R, p, W } = this, b = this.bass(t);
    x.save(); x.translate(cx, cy); x.strokeStyle = rgba(this.tint, 0.25 + 0.5 * b); x.lineWidth = 3; for (let k = 0; k < 3; k++) { x.globalAlpha = 1 - k * 0.3; x.beginPath(); x.arc(0, 0, R + 14 + k * 22 + b * 20, 0, 7); x.stroke(); } x.globalAlpha = 1;
    x.save(); x.rotate(t * 1.15); x.drawImage(this.disc, -R, -R); x.restore();
    // 固定不轉的反光
    for (const a of [-0.9, 2.24]) { const g = x.createConicGradient(a, 0, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.05, 'rgba(255,255,255,.13)'); g.addColorStop(0.1, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, R * 0.97, 0, 7); x.arc(0, 0, R * 0.47, 7, 0, true); x.fill(); }
    // 唱臂
    x.translate(R * 1.12, -R * 0.92); x.fillStyle = '#c9c9cf'; x.beginPath(); x.arc(0, 0, 30, 0, 7); x.fill(); x.rotate(0.52 + 0.1 * Math.min(1, t / Math.max(1, this.total)) + 0.004 * Math.sin(t * 7)); x.strokeStyle = '#d9d9de'; x.lineWidth = 11; x.lineCap = 'round'; x.beginPath(); x.moveTo(0, -50); x.lineTo(0, R * 0.98); x.stroke(); x.fillStyle = '#333'; x.fillRect(-16, R * 0.95, 32, 58); x.restore();
    if (p) this.title2(x, W / 2, this.H * 0.17, 80, W * 0.84); else this.title2(x, 90, 120, 72, W * 0.26, 'left');
  }
}
class Player extends Base {
  setup() { this.lyY = this.p ? this.H * 0.855 : this.H * 0.885; }
  scene(x, t) {
    const { W, H, p } = this, s = p ? 640 : 470, X = p ? (W - s) / 2 : W * 0.15, Y = p ? H * 0.155 : H * 0.14, k = 1 + this.bass(t) * 0.02;
    this.roundArt(x, X - s * (k - 1) / 2, Y - s * (k - 1) / 2, s * k, 34);
    const bx = p ? W * 0.14 : W * 0.46, bw = p ? W * 0.72 : W * 0.4, by = p ? H * 0.635 : H * 0.42;
    this.title2(x, bx, p ? H * 0.55 : H * 0.22, 74, bw, 'left');
    const f = Math.max(0, Math.min(1, t / this.total)), mm = v => `${Math.floor(v / 60)}:${String(Math.floor(v % 60)).padStart(2, '0')}`;
    x.fillStyle = 'rgba(255,255,255,.28)'; x.beginPath(); x.roundRect(bx, by, bw, 10, 5); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.roundRect(bx, by, Math.max(10, bw * f), 10, 5); x.fill(); x.beginPath(); x.arc(bx + bw * f, by + 5, 15, 0, 7); x.fill();
    x.font = `30px ${FONT}`; x.fillStyle = 'rgba(255,255,255,.75)'; x.textBaseline = 'top'; x.textAlign = 'left'; x.fillText(mm(t), bx, by + 26); x.textAlign = 'right'; x.fillText('-' + mm(Math.max(0, this.total - t)), bx + bw, by + 26);
    const cy = p ? H * 0.735 : H * 0.6, cx = bx + bw / 2; x.fillStyle = '#fff';
    x.beginPath(); x.arc(cx, cy, 58, 0, 7); x.fill(); x.fillStyle = '#111'; x.fillRect(cx - 20, cy - 24, 14, 48); x.fillRect(cx + 6, cy - 24, 14, 48); x.fillStyle = '#fff';
    for (const d of [-1, 1]) { const q = cx + d * 165; x.beginPath(); for (const o of [0, 1]) { const z = q + d * (o * 28 - 28); x.moveTo(z, cy - 26); x.lineTo(z + d * 28, cy); x.lineTo(z, cy + 26); x.closePath(); } x.fill(); x.fillRect(q + d * 28 - (d > 0 ? 0 : 8), cy - 26, 8, 52); }
    const v = this.bands(t), n = 48, w = bw / n; x.fillStyle = rgba(this.tint, 0.55); if (!p) for (let i = 0; i < n; i++) { const h = 4 + v[i] * 46; x.fillRect(bx + i * w, cy + 118 - h, w * 0.6, h); }
  }
}
class Scroll extends Base {
  setup() {
    this.lyrics = false; const { W, H, p } = this; this.lw2 = p ? W * 0.78 : W * 0.48; this.lx = p ? W * 0.07 : W * 0.43; this.fs = p ? 66 : 58; this.ycen = p ? H * 0.6 : H * 0.5; this.lineH = this.fs * 2;
    this.imgs = new Map(); this.cs2 = this.colors?.ls || this.cU; this.st = this.cues.map(c => c.s);
  }
  lineImg(i, sung) {
    const key = i * 2 + (sung ? 1 : 0); let g = this.imgs.get(key); if (g) return g; const c = this.cues[i], m = canvas(4, 4).getContext('2d'); let fs = fitText(m, c.text, this.fs, this.lw2);
    const w = m.measureText(c.text).width + 16, k = canvas(w, fs * 1.7), x = k.getContext('2d'); x.font = `${fs}px ${FONT}`; x.textBaseline = 'middle'; x.fillStyle = x.strokeStyle = sung ? this.cs2 : this.cU; darkEdge(x, c.text, 8, k.height / 2, fs); x.lineWidth = 1.6; x.strokeText(c.text, 8, k.height / 2); x.fillText(c.text, 8, k.height / 2);
    g = { k, w, h: k.height }; if (this.imgs.size > 30) this.imgs.delete(this.imgs.keys().next().value); this.imgs.set(key, g); return g;
  }
  scene(x, t) {
    const { W, H, p } = this, s = p ? 430 : 520, X = p ? W * 0.07 : W * 0.08, Y = p ? H * 0.075 : H * 0.17; this.roundArt(x, X, Y, s, 26);
    if (p) this.title2(x, X + s + 46, Y + s * 0.4, 62, W - X * 2 - s - 46, 'left'); else this.title2(x, X + s / 2, Y + s + 80, 62, s * 1.1);
    const n = this.cues.length; if (!n) return;
    let cur = -1; while (cur + 1 < n && this.st[cur + 1] - 0.15 <= t) cur++;
    const k = cur < 0 ? 0 : Math.min(1, (t - (this.st[cur] - 0.15)) / 0.45), ease = 1 - (1 - k) ** 3, pos = Math.max(0, cur - 1 + ease), top = p ? H * 0.36 : H * 0.06, bot = p ? H * 0.95 : H * 0.94;
    for (let i = Math.max(0, Math.floor(pos) - 6); i < Math.min(n, pos + 8); i++) {
      const y = this.ycen + (i - pos) * this.lineH; if (y < top - 60 || y > bot + 60) continue;
      const g = this.lineImg(i), on = i === cur, sc = on ? 1 + 0.1 * ease : i === cur - 1 ? 1.1 - 0.1 * ease : 1, edge = Math.max(0, Math.min(1, (y - top) / 120, (bot - y) / 120));
      x.globalAlpha = edge * (on ? 0.4 + 0.1 * ease : Math.max(0.14, 0.4 - Math.abs(i - pos) * 0.06)); x.drawImage(g.k, this.lx, y - g.h * sc / 2, g.w * sc, g.h * sc);
      if (on) { const f = this.ratio(i, t); if (f > 0) { x.save(); x.globalAlpha = edge; x.beginPath(); x.rect(this.lx, y - g.h, (g.w - 8) * sc * f + 8, g.h * 2); x.clip(); x.drawImage(this.lineImg(i, true).k, this.lx, y - g.h * sc / 2, g.w * sc, g.h * sc); x.restore(); } }
    }
    x.globalAlpha = 1;
  }
}
class Bars extends Base {
  setup() { this.lyY = this.p ? this.H * 0.66 : this.H * 0.68; }
  scene(x, t) {
    const { W, H, p } = this, z = 1.04 + 0.1 * (t / Math.max(1, this.total)) + this.bass(t) * 0.012; coverFit(x, this.art, -W * (z - 1) / 2, -H * (z - 1) / 2, W * z, H * z); x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(0, 0, W, H); shade(x, W, H, 0.55, 0.9);
    const v = this.bands(t), n = p ? 40 : 64, w = W * 0.9 / n, y0 = H * 0.955; for (let i = 0; i < n; i++) { const h = 6 + v[Math.floor(i * NB / n)] * H * (p ? 0.13 : 0.18), X = W * 0.05 + i * w; const g = x.createLinearGradient(0, y0 - h, 0, y0); g.addColorStop(0, '#fff'); g.addColorStop(1, rgba(this.accent, 0.95)); x.fillStyle = g; x.beginPath(); x.roundRect(X, y0 - h, w * 0.62, h, 5); x.fill(); x.fillStyle = rgba(this.accent, 0.16); x.fillRect(X, y0 + 4, w * 0.62, h * 0.18); }
    this.title2(x, p ? W / 2 : 80, p ? H * 0.19 : H * 0.11, p ? 92 : 78, W * (p ? 0.86 : 0.6), p ? 'center' : 'left');
  }
}
class Stars extends Base {
  setup() {
    this.lyY = this.p ? this.H * 0.52 : this.H * 0.58; this.big = 1.28; let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; this.pt = Array.from({ length: 190 }, () => [r(), r(), 0.25 + r() * 0.75, r() * 6.28, r()]);
  }
  scene(x, t) {
    const { W, H, p } = this, b = this.bass(t);
    for (const [a, c, z, ph, q] of this.pt) { const X = ((a + Math.sin(t * 0.12 + ph) * 0.02 + 1) % 1) * W, Y = (((c - t * 0.018 * z) % 1) + 1) % 1 * H, R = (1 + 4.5 * z * z) * (1 + b * 0.9), al = (0.25 + 0.75 * z) * (0.55 + 0.45 * Math.sin(t * (1 + q * 2) + ph)); const g = x.createRadialGradient(X, Y, 0, X, Y, R * 3); g.addColorStop(0, rgba(q > 0.5 ? this.tint : [255, 255, 255], al)); g.addColorStop(1, rgba(this.tint, 0)); x.fillStyle = g; x.fillRect(X - R * 3, Y - R * 3, R * 6, R * 6); }
    // 底部光波
    const v = this.bands(t); x.globalCompositeOperation = 'lighter'; for (let k = 0; k < 3; k++) { x.strokeStyle = rgba(k ? this.accent : [255, 255, 255], 0.5 - k * 0.13); x.lineWidth = 4 - k; x.beginPath(); for (let i = 0; i <= 80; i++) { const X = W * i / 80, e = Math.sin(Math.PI * i / 80), y = H * (p ? 0.86 : 0.84) + Math.sin(i * 0.32 + t * (1.6 + k * 0.5) + k) * e * (20 + v[Math.min(NB - 1, i % NB)] * 90); i ? x.lineTo(X, y) : x.moveTo(X, y); } x.stroke(); } x.globalCompositeOperation = 'source-over';
    this.title2(x, W / 2, p ? H * 0.2 : H * 0.17, p ? 96 : 90, W * (p ? 0.84 : 0.6));
  }
}
class Type extends Base {
  setup() { this.lyrics = false; this.rows = new Map(); }
  scene(x, t) {
    const { W, H, p } = this, b = this.bass(t); let i = -1; while (i + 1 < this.cues.length && this.cues[i + 1].s - 0.1 <= t) i++;
    const hue = deep(this.accent, 0.95, 0.55); x.fillStyle = rgba(hue, 0.9);
    const k = (i + 2) % 3; x.save(); x.translate(W / 2, H / 2); x.rotate([-0.16, 0.12, -0.05][k]); x.fillRect(-W, [H * 0.1, -H * 0.3, -H * 0.16][k] - b * 14, W * 2, (p ? 0.2 : 0.3) * H + b * 28); x.restore();
    if (i < 0 || t > this.end(i) + 0.2) { this.title2(x, W / 2, H / 2 - 30, p ? 130 : 150, W * 0.86); return; }
    const c = this.cues[i], text = c.text.trim(), words = text.split(/\s+/); let lines = words.length > 1 && words.length <= 4 ? words : [text];
    const per = p ? 6 : 11; lines = lines.flatMap(l => { const a = [...l]; if (a.length <= per + 2 || /[a-z]/i.test(l)) return [l]; const n = Math.ceil(a.length / per), q = Math.ceil(a.length / n); return Array.from({ length: n }, (_, z) => a.slice(z * q, z * q + q).join('')); });
    const max = Math.max(...lines.map(l => [...l].length), 1), size = Math.min(W * 0.88 / (max * 1.06), H * 0.62 / (lines.length * 1.2), p ? 190 : 220), tot = lines.reduce((a, l) => a + [...l].length, 0); let done = this.ratio(i, t) * tot, idx = 0;
    x.font = `${size}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    lines.forEach((l, n) => {
      const a = [...l], ws = a.map(q => x.measureText(q).width), tw = ws.reduce((u, v) => u + v, 0); let X = (W - tw) / 2, Y = H / 2 + (n - (lines.length - 1) / 2) * size * 1.2;
      a.forEach((q, z) => { const age = (done - idx) * 0.9, on = age > 0, pop = on ? 1 + 0.32 * Math.exp(-age * 2.4) : 0.94; x.save(); x.translate(X + ws[z] / 2, Y); x.scale(pop, pop); x.strokeStyle = edgeOf(on ? (this.colors?.ls || this.cU) : this.cU, 0.75); x.lineWidth = size * 0.09; x.strokeText(q, 0, 0); x.globalAlpha = on ? 1 : 0.3; x.fillStyle = x.strokeStyle = on ? (this.colors?.ls || this.cU) : this.cU; x.lineWidth = size * 0.03; x.strokeText(q, 0, 0); x.fillText(q, 0, 0); x.restore(); X += ws[z]; idx++; });
    });
    if (c.en) { x.fillStyle = 'rgba(255,255,255,.85)'; fitText(x, c.en, 40, W * 0.86); x.fillText(c.en, W / 2, H * 0.9); }
  }
}
class Film extends Base {
  setup() { this.top0 = !!this.hasLogo; this.lyY = this.p ? this.H * 0.8 : this.H * (this.hasLogo ? 0.765 : 0.8); let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, g = canvas(256, 256), x = g.getContext('2d'), d = x.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { const v = r() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 16; } x.putImageData(d, 0, 0); this.grain = g; }
  scene(x, t) {
    const { W, H } = this, z = 1.1 + 0.05 * Math.sin(t * 0.05), dx = Math.sin(t * 0.06) * W * 0.025, dy = Math.cos(t * 0.045) * H * 0.02; coverFit(x, this.art, -W * (z - 1) / 2 + dx, -H * (z - 1) / 2 + dy, W * z, H * z);
    x.fillStyle = rgba(deep(this.accent, 0.25, 0.5), 0.22); x.fillRect(0, 0, W, H); shade(x, W, H, 0.35, 0.8);
    x.fillStyle = x.createPattern(this.grain, 'repeat'); x.save(); const o = Math.floor(t * 12); x.translate(-(o * 73) % 256, -(o * 37) % 256); x.fillRect(0, 0, W + 256, H + 256); x.restore();
    const bar = H * (this.p ? 0.07 : this.top0 ? 0.148 : 0.105); x.fillStyle = '#000'; x.fillRect(0, 0, W, bar); x.fillRect(0, H - bar, W, bar);
    const a = Math.max(0, Math.min(1, t / 1, (6 - t) / 1)); x.globalAlpha = a; this.title2(x, W / 2, H * 0.4, this.p ? 120 : 130, W * 0.84); x.globalAlpha = 1;
  }
}
class Vhs extends Base {
  setup() { this.lyY = this.p ? this.H * 0.74 : this.H * 0.8; const { W, H } = this, c = canvas(W, H), x = c.getContext('2d'); x.fillStyle = 'rgba(0,0,0,.22)'; for (let y = 0; y < H; y += 4) x.fillRect(0, y, W, 1.6); const g = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.55); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.7)'); x.fillStyle = g; x.fillRect(0, 0, W, H); this.lines2 = c; }
  scene(x, t) {
    const { W, H, p } = this, j = Math.sin(t * 31) * 2 + this.bass(t) * 8; x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
    x.globalAlpha = 0.92; coverFit(x, this.art, -10, 0, W + 20, H); x.globalCompositeOperation = 'screen'; x.globalAlpha = 0.28; x.save(); x.beginPath(); x.rect(0, 0, W, H); x.clip(); coverFit(x, this.art, -10 + j + 7, 0, W + 20, H); x.restore(); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    x.fillStyle = 'rgba(90,20,120,.2)'; x.fillRect(0, 0, W, H); shade(x, W, H, 0.4, 0.75);
    const y = ((t * 0.13) % 1.2 - 0.1) * H; x.fillStyle = 'rgba(255,255,255,.07)'; x.fillRect(0, y, W, H * 0.06); for (let i = 0; i < 14; i++) { x.fillStyle = `rgba(255,255,255,${0.12 * Math.abs(Math.sin(i * 7 + t * 40))})`; x.fillRect(0, y + i * 5, W, 1.5); }
    const m = p ? 60 : 80, mm = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`, f = p ? 46 : 44; x.textBaseline = 'top'; x.font = `bold ${f}px Consolas,monospace`; x.fillStyle = '#fff'; x.textAlign = 'left'; x.fillText('PLAY ▶', m, p ? 170 : m); x.fillText('SP ' + mm, m, (p ? 170 : m) + f * 1.3);
    if (Math.floor(t * 1.4) % 2 === 0) { x.fillStyle = '#ff3b3b'; x.beginPath(); x.arc(m + 14, H - (p ? 250 : 120), 14, 0, 7); x.fill(); } x.fillStyle = '#fff'; x.fillText('REC', m + 44, H - (p ? 272 : 142));
    const s = fitText(x, this.title, p ? 110 : 110, W * 0.8); x.textAlign = 'center'; x.textBaseline = 'middle'; const ty = p ? H * 0.42 : H * 0.44; x.globalCompositeOperation = 'lighter'; x.fillStyle = '#ff2a6d'; x.fillText(this.title, W / 2 - 5 - j * 0.4, ty); x.fillStyle = '#05d9e8'; x.fillText(this.title, W / 2 + 5 + j * 0.4, ty); x.globalCompositeOperation = 'source-over'; x.fillStyle = this.cT; x.globalAlpha = 0.9; x.fillText(this.title, W / 2, ty); x.globalAlpha = 1; if (this.artist) { x.font = `${s * 0.45}px ${FONT}`; x.fillText(this.artist, W / 2, ty + s); }
  }
  over(x) { x.drawImage(this.lines2, 0, 0); }
}
const CLS = { vinyl: Vinyl, player: Player, scroll: Scroll, bars: Bars, stars: Stars, type: Type, film: Film, vhs: Vhs };
export const makeScene = o => new (CLS[o.style] || Scene)(o);
