// 第三批影片樣式（2026-12-08 參考 YouTube 常見的音樂影片／歌詞影片風格，圖案全部自己畫）
// 會動的東西都只看時間 t 算位置（不記上一格），預覽跳著看、出片從中間開始都一樣
import { NB } from './audio.mjs?v=4.5';
import { lf, tf, canvas, blurImg, rgb2hsv, hsv2rgb, darkEdge, edgeOf, LFAT } from './draw.mjs?v=4.5';
import { Base, rgba, coverFit, shade, deep, fitText } from './stylebase.mjs?v=4.5';

export const STYLES3 = [
  { id: 'synth', name: '夕陽合成波', on: true },
  { id: 'sakura', name: '櫻花飄落', on: true },
  { id: 'aurora', name: '極光雪夜', on: true },
  { id: 'scope', name: '示波器', on: true },
  { id: 'pixel', name: '像素遊戲', on: true },
  { id: 'glitch', name: '故障藝術', on: true },
  { id: 'chat', name: '聊天訊息', on: true },
  { id: 'stream', name: '串流歌詞卡', on: true },
  { id: 'glass', name: '毛玻璃歌詞', on: true },
  { id: 'fire', name: '煙火之夜', on: true },
  { id: 'firefly', name: '螢火蟲森林', on: true },
  { id: 'cd', name: '光碟旋轉', on: true },
  { id: 'comic', name: '漫畫格', on: true },
  { id: 'ocean', name: '海浪日落', on: true },
  { id: 'bokeh', name: '光斑夢境', on: true },
  { id: 'pulse', name: '脈衝音環', on: true },
];
const hs = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };   // 固定的亂數：同一個 n 永遠一樣
const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const hueOf = acc => rgb2hsv(...acc.map(c => c / 255))[0];
const hsv = (h, s, v) => hsv2rgb(((h % 1) + 1) % 1, s, v).map(c => c * 255);
const lin = (x, x0, y0, x1, y1, stops) => { const g = x.createLinearGradient(x0, y0, x1, y1); stops.forEach(([p, c]) => g.addColorStop(p, c)); return g; };
const rad = (x, X, Y, r, stops, r0 = 0) => { const g = x.createRadialGradient(X, Y, r0, X, Y, r); stops.forEach(([p, c]) => g.addColorStop(p, c)); return g; };
const vignette = (x, W, H, a = 0.6) => { x.fillStyle = rad(x, W / 2, H / 2, Math.hypot(W, H) * 0.55, [[0, 'rgba(0,0,0,0)'], [1, `rgba(0,0,0,${a})`]], Math.min(W, H) * 0.35); x.fillRect(0, 0, W, H); };
const ease = k => 1 - (1 - Math.max(0, Math.min(1, k))) ** 3;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mod = (a, n) => ((a % n) + n) % n;
const lines = (x, W, H, gap, a) => { const c = canvas(1, gap), q = c.getContext('2d'); q.fillStyle = `rgba(0,0,0,${a})`; q.fillRect(0, 0, 1, gap === 4 ? 1.6 : 1); x.fillStyle = x.createPattern(c, 'repeat'); x.fillRect(0, 0, W, H); };   // 掃描線：小圖案重複鋪，不用整張畫布

/** 固定不動的底（主程式畫一次） */
export function back3(id, x, W, H, o, accent) {
  const p = H > W, h = hueOf(accent);
  const blur = (b, br) => { const s = Math.max(W / o.cover.width, H / o.cover.height) * 1.12; blurImg(x, o.cover, (W - o.cover.width * s) / 2, (H - o.cover.height * s) / 2, o.cover.width * s, o.cover.height * s, b, br); };
  const fill = c => { x.fillStyle = c; x.fillRect(0, 0, W, H); };
  const stars = (n, y1, seed) => { const r = rnd(seed); for (let i = 0; i < n; i++) { x.fillStyle = `rgba(255,255,255,${0.15 + r() * 0.6})`; x.beginPath(); x.arc(r() * W, r() * y1, 0.6 + r() * 1.6, 0, 7); x.fill(); } };
  if (id === 'synth') { fill(lin(x, 0, 0, 0, p ? H * 0.56 : H * 0.6, [[0, '#0d0221'], [0.55, '#3b0b5c'], [1, '#a2266f']])); stars(140, H * 0.4, 7); }
  else if (['sakura', 'bokeh', 'cd'].includes(id)) { blur(id === 'cd' ? 40 : 28, id === 'cd' ? 0.36 : 0.5); shade(x, W, H, 0.25, 0.55); if (id === 'sakura') { x.fillStyle = 'rgba(255,170,200,.12)'; x.fillRect(0, 0, W, H); } }
  else if (id === 'aurora') { fill(lin(x, 0, 0, 0, H, [[0, '#01040e'], [0.6, '#06142c'], [1, '#0b2140']])); stars(220, H * 0.75, 12); }
  else if (id === 'scope') {
    fill('#020a06'); x.fillStyle = rad(x, W / 2, H / 2, Math.max(W, H) * 0.6, [[0, 'rgba(30,120,70,.28)'], [1, 'rgba(0,0,0,0)']]); x.fillRect(0, 0, W, H);
    const g = p ? W / 8 : W / 14, cx = W / 2, cy = p ? H * 0.48 : H * 0.46; x.strokeStyle = 'rgba(70,255,150,.1)'; x.lineWidth = 1.5;
    for (let X = mod(cx, g); X < W; X += g) { x.beginPath(); x.moveTo(X, 0); x.lineTo(X, H); x.stroke(); }
    for (let Y = mod(cy, g); Y < H; Y += g) { x.beginPath(); x.moveTo(0, Y); x.lineTo(W, Y); x.stroke(); }
    x.strokeStyle = 'rgba(70,255,150,.28)'; x.beginPath(); x.moveTo(0, cy); x.lineTo(W, cy); x.moveTo(cx, 0); x.lineTo(cx, H); x.stroke();
    for (let X = mod(cx, g / 5); X < W; X += g / 5) { x.beginPath(); x.moveTo(X, cy - 7); x.lineTo(X, cy + 7); x.stroke(); }
    vignette(x, W, H, 0.75);
  }
  else if (id === 'pixel') {
    const k = 8, w = Math.ceil(W / k), hh = Math.ceil(H / k), c = canvas(w, hh), q = c.getContext('2d'), r = rnd(3);
    for (let i = 0; i < 7; i++) { q.fillStyle = rgba(hsv(h + 0.55 - i * 0.015, 0.55, 0.22 + i * 0.09), 1); q.fillRect(0, Math.floor(hh * 0.92 * i / 7), w, Math.ceil(hh * 0.92 / 7) + 1); }
    for (let i = 0; i < 6; i++) { const cx = Math.floor(r() * w), cy = Math.floor(r() * hh * 0.5), n = 3 + Math.floor(r() * 3); q.fillStyle = 'rgba(255,255,255,.75)'; for (let j = 0; j < n; j++) q.fillRect(cx + j * 3, cy - (j % 2 ? 2 : 0), 5, 3); q.fillRect(cx - 1, cy + 2, n * 3 + 6, 2); }
    const gy = Math.floor(hh * 0.92); q.fillStyle = '#3ec43e'; q.fillRect(0, gy, w, 2); q.fillStyle = '#8b5a2b'; q.fillRect(0, gy + 2, w, hh - gy); q.fillStyle = '#6b4220';
    for (let y = gy + 4; y < hh; y += 4) for (let X = (y / 4) % 2 ? 0 : 3; X < w; X += 6) q.fillRect(X, y, 4, 1);
    x.imageSmoothingEnabled = false; x.drawImage(c, 0, 0, w * k, hh * k); x.imageSmoothingEnabled = true;
  }
  else if (id === 'glitch' || id === 'glass' || id === 'pulse') { blur(50, id === 'pulse' ? 0.22 : 0.35); if (id === 'pulse') vignette(x, W, H, 0.7); }
  else if (id === 'chat') fill(lin(x, 0, 0, W * 0.3, H, [[0, rgba(deep(accent, 0.2, 0.55), 1)], [1, rgba(deep(accent, 0.06, 0.6), 1)]]));
  else if (id === 'stream') fill(rgba(deep(accent, 0.42, 0.55), 1));
  else if (id === 'fire') {
    fill(lin(x, 0, 0, 0, H, [[0, '#010208'], [0.7, '#0a0f2a'], [1, '#1a1636']])); stars(160, H * 0.7, 21);
    const r = rnd(5), base = H; let X = -10; x.fillStyle = '#04050b';
    while (X < W) { const bw = (p ? 60 : 50) + r() * 110, bh = H * (0.06 + r() * (p ? 0.14 : 0.2)); x.fillRect(X, base - bh, bw, bh); for (let wy = base - bh + 12; wy < base - 10; wy += 22) for (let wx = X + 10; wx < X + bw - 14; wx += 18) if (r() > 0.55) { x.fillStyle = `rgba(255,${200 + r() * 40},${110 + r() * 60},${0.35 + r() * 0.5})`; x.fillRect(wx, wy, 8, 11); x.fillStyle = '#04050b'; } X += bw + r() * 8; }
  }
  else if (id === 'firefly') {
    fill(lin(x, 0, 0, 0, H, [[0, '#020a12'], [0.55, '#06202a'], [1, '#0a2a26']])); stars(90, H * 0.4, 31);
    x.fillStyle = rad(x, W * 0.78, H * 0.14, Math.min(W, H) * 0.3, [[0, 'rgba(220,240,255,.25)'], [1, 'rgba(220,240,255,0)']]); x.fillRect(0, 0, W, H);
    const r = rnd(9); [['#0b2a30', 0.58, 0.9], ['#071b20', 0.68, 1.1], ['#02090b', 0.8, 1.35]].forEach(([c, y0, sc]) => { x.fillStyle = c; x.fillRect(0, H * (y0 + 0.08), W, H); for (let X = -40; X < W + 40; X += (40 + r() * 70) * sc) { const th = H * (0.1 + r() * 0.12) * sc, tw = th * 0.42, by = H * (y0 + 0.08 + r() * 0.03); for (let k = 0; k < 4; k++) { const ky = by - th * k / 4, kw = tw * (1 - k / 5); x.beginPath(); x.moveTo(X, ky - th * 0.42); x.lineTo(X + kw, ky); x.lineTo(X - kw, ky); x.fill(); } } });
  }
  else if (id === 'comic') {
    fill('#fbf3df'); const d = deep(accent, 0.6, 0.7), g = 22;
    for (let y = 0; y < H + g; y += g) for (let X = (y / g) % 2 ? g / 2 : 0; X < W + g; X += g) { const f = clamp(1 - Math.hypot(X - W, y) / Math.hypot(W, H) * 1.2); if (f <= 0.02) continue; x.fillStyle = rgba(d, 0.32); x.beginPath(); x.arc(X, y, g * 0.42 * f, 0, 7); x.fill(); }
  }
  else if (id === 'ocean') {
    const hz = p ? H * 0.6 : H * 0.6, sx = p ? W / 2 : W * 0.68, sr = p ? W * 0.2 : H * 0.17;
    fill(lin(x, 0, 0, 0, hz, [[0, '#17123f'], [0.55, '#b33f76'], [1, '#ffb36b']]));
    x.fillStyle = rad(x, sx, hz, sr * 4, [[0, 'rgba(255,210,140,.55)'], [1, 'rgba(255,210,140,0)']]); x.fillRect(0, 0, W, hz);
    x.fillStyle = lin(x, 0, hz - sr * 1.4, 0, hz, [[0, '#fff4c8'], [1, '#ff9f5a']]); x.beginPath(); x.arc(sx, hz - sr * 0.3, sr, 0, 7); x.fill();
    x.fillStyle = lin(x, 0, hz, 0, H, [[0, '#4a2a5e'], [1, '#0b0920']]); x.fillRect(0, hz, W, H - hz);
  }
  else fill('#000');
}

/** 第三批共用：封面＋歌名的版面、會自己換行的歌詞、捲動歌詞 */
class B3 extends Base {
  setup() { this.st = this.cues.map(c => c.s); this.init(); }
  init() { }
  card(sY) {   // 直式：封面在中間上方、歌名在下；橫式：封面在左、歌名在右
    const { W, H, p } = this; if (p) { const s = W * 0.6, Y = sY ?? H * 0.2; return { X: (W - s) / 2, Y, s, tx: W / 2, ty: Y + s + 92, tw: W * 0.86, ta: 'center' }; }
    const s = H * 0.5, X = W * 0.1, Y = sY ?? H * 0.16; return { X, Y, s, tx: X + s + 70, ty: Y + s * 0.45, tw: W * 0.9 - (X + s + 70), ta: 'left' };
  }
  drawCard(x, c, dy = 0) { this.roundArt(x, c.X, c.Y + dy, c.s, 24); this.title2(x, c.tx, c.ty + dy, this.p ? 84 : 76, c.tw, c.ta); }
  cur(t) { let i = -1; while (i + 1 < this.st.length && this.st[i + 1] - 0.15 <= t) i++; return i; }
  wrap(m, text, maxW) {
    const out = []; let cur = '';
    for (const ch of text) {
      if (!cur || m.measureText(cur + ch).width <= maxW) { cur += ch; continue; }
      const k = cur.lastIndexOf(' ');
      if (/[A-Za-z0-9'’]/.test(ch) && k > 0) { out.push(cur.slice(0, k)); cur = cur.slice(k + 1) + ch; } else { out.push(cur.trimEnd()); cur = ch === ' ' ? '' : ch; }
    }
    if (cur.trim()) out.push(cur); return out.length ? out : [''];
  }
  /** 一句歌詞畫成圖（自己換行），存起來重複用 */
  block(i, fs, maxW, color, o = {}) {
    const key = [i, fs, maxW, color, o.align, o.edge].join('|'); this.bc ||= new Map(); let g = this.bc.get(key); if (g) return g;
    const c = this.cues[i], m = canvas(4, 4).getContext('2d'); m.font = lf(fs); const lh = fs * 1.32;
    const rows = this.wrap(m, c.text, maxW).map(t => ({ t, fs, w: m.measureText(t).width, n: [...t].filter(q => q.trim()).length }));
    if (o.en !== false && c.en) { const f = fs * 0.56; m.font = `${f}px ${lf(f).split('px ')[1]}`; this.wrap(m, c.en, maxW).forEach(t => rows.push({ t, fs: f, w: m.measureText(t).width, n: 0, en: 1 })); }
    let y = 8; rows.forEach(r => { r.h = r.en ? r.fs * 1.35 : lh; r.y0 = y; y += r.h; });
    const w = Math.max(...rows.map(r => r.w)) + 16, h = y + 8, k = canvas(w, h), x = k.getContext('2d'); x.textBaseline = 'middle'; x.lineJoin = 'round';
    rows.forEach(r => {
      x.font = r.en ? `${r.fs}px ${lf(r.fs).split('px ')[1]}` : lf(r.fs); r.X = o.align === 'center' ? (w - r.w) / 2 : o.align === 'right' ? w - 8 - r.w : 8; const Y = r.y0 + r.h / 2, col = r.en ? (this.cE || 'rgba(255,255,255,.85)') : color;
      if (o.edge) { x.save(); x.shadowColor = edgeOf(col, 0.6); x.shadowOffsetX = x.shadowOffsetY = 3; x.shadowBlur = 5; x.strokeStyle = edgeOf(col, 0.55); x.lineWidth = 5 + r.fs * LFAT * 0.6; x.strokeText(r.t, r.X, Y); x.restore(); }
      x.fillStyle = x.strokeStyle = col; if (!r.en) { x.lineWidth = 1.2 + r.fs * LFAT * 0.6; x.strokeText(r.t, r.X, Y); } x.fillText(r.t, r.X, Y);
    });
    g = { k, rows, w, h }; if (this.bc.size > 48) this.bc.delete(this.bc.keys().next().value); this.bc.set(key, g); return g;
  }
  /** 畫一句：還沒唱的顏色打底，唱到哪就用唱過的顏色蓋到哪 */
  kara(x, i, t, X, Y, fs, maxW, cu, cs, o = {}) {
    const a = this.block(i, fs, maxW, cu, o); x.drawImage(a.k, X, Y); if (cu === cs) return a;
    const b = this.block(i, fs, maxW, cs, o), tot = b.rows.reduce((s, r) => s + r.n, 0) || 1; let done = o.full ? tot : this.ratio(i, t) * tot; if (done <= 0) return a;
    const last = b.rows.filter(r => !r.en).pop();
    for (const r of b.rows) {
      if (r.en) continue; const k = Math.min(1, done / Math.max(1, r.n)); done -= r.n; if (k <= 0) break;
      const top = r === b.rows[0] ? 0 : r.y0, bot = r === last ? r.y0 + r.h + 8 : r.y0 + r.h;
      x.save(); x.beginPath(); x.rect(X + r.X - 8, Y + top, r.w * k + (k >= 1 ? 16 : 8), bot - top); x.clip(); x.drawImage(b.k, X, Y); x.restore();
    }
    return a;
  }
  /** 一句一句往上捲的歌詞清單（現在這句固定在 Yc） */
  list(x, t, o) {
    const n = this.cues.length; if (!n) return; const c = this.cur(t), a = Math.max(0, c), gap = o.gap ?? o.fs * 0.55;
    const hh = i => this.block(i, o.fs, o.maxW, o.cu, o).h, k = c < 0 ? 1 : ease((t - (this.st[c] - 0.15)) / 0.45), shift = c > 0 ? (1 - k) * (hh(c - 1) + gap) : 0;
    const ys = new Map(); let y = o.Yc + shift; for (let i = a; i < n && y < o.bot + 60; i++) { ys.set(i, y); y += hh(i) + gap; }
    y = o.Yc + shift; for (let i = a - 1; i >= 0 && y > o.top - 60; i--) { y -= hh(i) + gap; ys.set(i, y); }
    for (const [i, Y] of ys) {
      const h = hh(i), edge = clamp(Math.min((Y + h - o.top) / 140, (o.bot - Y) / 140)); if (edge <= 0) continue;
      const on = i === c, X = o.align === 'center' ? o.X - this.block(i, o.fs, o.maxW, o.cu, o).w / 2 : o.X;
      x.globalAlpha = edge * (on ? 1 : i < c ? o.pastA ?? 0.6 : Math.max(0.25, (o.nextA ?? 0.75) - (i - Math.max(c, 0)) * 0.08));
      if (on) this.kara(x, i, t, X, Y, o.fs, o.maxW, o.cu, o.cs, o); else this.kara(x, i, t, X, Y, o.fs, o.maxW, i < c ? o.cp : o.cu, i < c ? o.cp : o.cu, o);
    }
    x.globalAlpha = 1;
  }
}

// 夕陽合成波：條紋太陽、山的剪影、往前跑的霓虹格線地面、鉻色斜體歌名
class Synth extends B3 {
  init() {
    const { W, H, p } = this; this.hz = p ? H * 0.56 : H * 0.6; this.sr = p ? W * 0.34 : H * 0.29; this.lyY = p ? H * 0.82 : H * 0.88;
    const r = this.sr, s = this.mk(r * 2, r * 2), x = s.getContext('2d'); x.fillStyle = lin(x, 0, 0, 0, r * 2, [[0, '#fff36b'], [0.5, '#ff8a3d'], [1, '#ff2a8a']]); x.beginPath(); x.arc(r, r, r, 0, 7); x.fill();
    x.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 7; k++) x.fillRect(0, r * 1.02 + k * r * 0.14, r * 2, 3 + k * 3.4); this.sun = s;
    const mh = H * 0.13, m = this.mk(W, mh), q = m.getContext('2d'), rr = rnd(33); q.beginPath(); q.moveTo(0, mh); let X = 0; while (X < W) { q.lineTo(X, mh * (0.15 + rr() * 0.85)); X += 40 + rr() * 90; } q.lineTo(W, mh * 0.6); q.lineTo(W, mh); q.closePath(); q.fillStyle = '#1b0533'; q.fill(); q.strokeStyle = 'rgba(255,61,200,.7)'; q.lineWidth = 2.5; q.stroke(); this.mt = m;
  }
  scene(x, t) {
    const { W, H, p, hz } = this, b = this.bass(t), r = this.sr, cx = W / 2, cy = hz - r * 0.55;
    x.globalCompositeOperation = 'lighter'; x.fillStyle = rad(x, cx, cy, r * 2.2, [[0, `rgba(255,80,160,${0.3 + b * 0.35})`], [1, 'rgba(255,80,160,0)']], r * 0.5); x.fillRect(cx - r * 2.2, cy - r * 2.2, r * 4.4, r * 4.4); x.globalCompositeOperation = 'source-over';
    x.drawImage(this.sun, cx - r, cy - r); x.drawImage(this.mt, 0, hz - this.mt.height);
    x.fillStyle = lin(x, 0, hz, 0, H, [[0, '#2a0845'], [1, '#06010d']]); x.fillRect(0, hz, W, H - hz);
    const f = (t * 0.8) % 1, N = 16;
    for (const [lw, al] of [[8, 0.18], [2.4, 1]]) {
      x.strokeStyle = `rgba(255,61,200,${al})`;
      for (let i = 0; i < N; i++) { const u = (i + f) / N, y = hz + (H - hz) * u * u * u; x.globalAlpha = 0.25 + 0.75 * u; x.lineWidth = lw * (0.4 + u); x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); }
      x.globalAlpha = 1; x.lineWidth = lw * 0.7; x.beginPath(); for (let j = -18; j <= 18; j++) { x.moveTo(cx + j * W * 0.014, hz); x.lineTo(cx + j * W * (p ? 0.2 : 0.12), H); } x.stroke();
    }
    x.fillStyle = `rgba(255,120,220,${0.6 + b * 0.4})`; x.fillRect(0, hz - 2, W, 4);
    // 歌名：鉻色、斜一點
    const ty = p ? H * 0.17 : H * 0.15; x.save(); x.textAlign = 'center'; x.textBaseline = 'middle'; const s = fitText(x, this.title, p ? 120 : 112, W * 0.82); x.translate(cx, ty); x.transform(1, 0, -0.18, 1, 0, 0);
    x.lineJoin = 'round'; x.strokeStyle = '#2b0a3d'; x.lineWidth = s * 0.16; x.strokeText(this.title, 0, 0);
    x.fillStyle = this.cT !== '#ffffff' ? this.cT : lin(x, 0, -s * 0.5, 0, s * 0.5, [[0, '#f4fdff'], [0.48, '#6fd3ff'], [0.52, '#24346b'], [0.75, '#ff9ee8'], [1, '#ffffff']]); this.fatText(x, this.title, 0, 0, s);
    if (this.artist) { x.font = tf(Math.max(30, s * 0.4)); x.fillStyle = '#ff6fd8'; x.shadowColor = '#ff3dc8'; x.shadowBlur = 18; x.fillText(this.artist, 0, s * 0.95); }
    x.restore();
  }
}

// 櫻花飄落：封面卡片輕輕浮動、花瓣前後兩層飄下來
class Sakura extends B3 {
  init() {
    const { p } = this; this.lyY = p ? this.H * 0.8 : this.H * 0.86; this.c = this.card(); this.N = p ? 70 : 80;
    this.pet = ['#ffd1de', '#ffb3c8'].map(col => { const s = 64, c = this.mk(s, s), x = c.getContext('2d'), r = s * 0.42; x.translate(s / 2, s / 2); x.beginPath(); x.moveTo(0, r); x.bezierCurveTo(-r, r * 0.2, -r * 0.6, -r, -r * 0.15, -r); x.lineTo(0, -r * 0.78); x.lineTo(r * 0.15, -r); x.bezierCurveTo(r * 0.6, -r, r, r * 0.2, 0, r); x.fillStyle = rad(x, 0, r * 0.4, r * 1.3, [[0, '#fff6f8'], [1, col]]); x.fill(); return c; });
  }
  petals(x, t, front) {
    const { W, H, N } = this, b = this.bass(t);
    for (let i = front ? 0 : N / 2 | 0; i < (front ? N / 2 | 0 : N); i++) {
      const sp = 60 + hs(i + 0.1) * 80, Y = mod(hs(i + 0.3) * H * 1.3 + t * sp, H * 1.3) - H * 0.15, X = mod(hs(i + 0.7) * W * 1.3 + t * (20 + hs(i + 0.9) * 30) + Math.sin(t * 0.9 + i) * 50, W * 1.3) - W * 0.15;
      const s = (front ? 46 : 26) + hs(i + 0.5) * (front ? 40 : 20); x.save(); x.globalAlpha = front ? 0.95 : 0.55; x.translate(X, Y); x.rotate(t * (0.6 + hs(i + 0.2) * 1.2) + i); x.scale(1 + b * 0.1, Math.cos(t * (1.5 + hs(i + 0.4) * 2) + i)); x.drawImage(this.pet[i % 2], -s / 2, -s / 2, s, s); x.restore();
    }
  }
  scene(x, t) { this.petals(x, t, false); this.drawCard(x, this.c, Math.sin(t * 0.8) * 8); this.petals(x, t, true); }
}

// 極光雪夜：一片片會飄動的極光、山的剪影、下雪
class Aurora extends B3 {
  init() {
    const { W, H, p } = this; this.lyY = p ? H * 0.8 : H * 0.86; this.c = this.card(p ? H * 0.3 : H * 0.2);
    this.strip = [[90, 255, 170], [70, 220, 255], [190, 120, 255]].map(c => { const k = this.mk(1, 256), x = k.getContext('2d'); x.fillStyle = lin(x, 0, 0, 0, 256, [[0, rgba(c, 0)], [0.75, rgba(c, 0.55)], [0.97, rgba(c.map(q => q * 0.5 + 128), 1)], [1, rgba(c, 0)]]); x.fillRect(0, 0, 1, 256); return k; });
    const mh = H * 0.3, m = this.mk(W, mh), q = m.getContext('2d'), r = rnd(44);
    [['#0b1630', 0.1], ['#040912', 0.45]].forEach(([c, y0]) => { q.fillStyle = c; q.beginPath(); q.moveTo(0, mh); let X = 0; while (X <= W + 100) { q.lineTo(X, mh * (y0 + r() * 0.4)); X += 60 + r() * 140; } q.lineTo(W, mh); q.closePath(); q.fill(); });
    this.mt = m;
  }
  scene(x, t) {
    const { W, H, p } = this, v = this.bands(t), st = 10;
    x.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 3; k++) for (let X = 0; X < W; X += st) {
      const y = H * (0.3 + k * 0.06) + Math.sin(X * 0.0035 + t * 0.3 + k * 2) * H * 0.06 + Math.sin(X * 0.011 - t * 0.5 + k) * H * 0.02, len = H * (0.16 + 0.1 * Math.sin(X * 0.003 + t * 0.4 + k * 2));
      x.globalAlpha = clamp(0.22 * (0.45 + 0.55 * Math.sin(X * 0.006 - t * 0.6 + k * 1.7)) * (0.7 + v[(Math.floor(X / W * 40) + k * 5) % NB] * 0.9)); if (x.globalAlpha < 0.01) continue; x.drawImage(this.strip[k], X, y - len, st + 1, len);
    }
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.drawImage(this.mt, 0, H - this.mt.height);
    this.drawCard(x, this.c);
    x.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 130; i++) { const sp = 40 + hs(i) * 60, Y = mod(hs(i + 0.2) * H + t * sp, H), X = mod(hs(i + 0.6) * W + Math.sin(t * 0.7 + i) * 30, W), s = 1 + hs(i + 0.4) * 2.6; x.globalAlpha = 0.4 + hs(i + 0.8) * 0.5; x.beginPath(); x.arc(X, Y, s, 0, 7); x.fill(); }
    x.globalAlpha = 1;
  }
}

// 示波器：綠色映像管格線、隨音樂跳的波形、掃描線
class Scope extends B3 {
  init() {
    const { W, H, p } = this; this.lyY = p ? H * 0.8 : H * 0.87; this.cy = p ? H * 0.48 : H * 0.46; this.col = this.colors?.lrAuto === false ? this.tint : [70, 255, 150];
  }
  wave(x, t, a) {
    const { W, H, p } = this, v = this.bands(t), A = p ? H * 0.13 : H * 0.2, X0 = W * 0.04, w = W * 0.92, N = 320; x.beginPath();
    for (let i = 0; i <= N; i++) { const u = i / N; let y = 0; for (let k = 0; k < 8; k++) y += (v[k * 6] || 0) * Math.sin(u * Math.PI * 2 * (k + 1) * 1.3 + t * (2 + k * 0.7) + k); y = this.cy + y * A / 2.2 * Math.sqrt(Math.sin(u * Math.PI)); i ? x.lineTo(X0 + u * w, y) : x.moveTo(X0 + u * w, y); }
    x.globalAlpha = a; x.stroke();
  }
  scene(x, t) {
    const { W, H, p } = this, c = this.col; x.lineJoin = 'round'; x.globalCompositeOperation = 'lighter';
    x.strokeStyle = rgba(c, 1); x.lineWidth = 2; this.wave(x, t - 0.07, 0.22);
    for (const [lw, a] of [[18, 0.08], [7, 0.25], [2.6, 1]]) { x.lineWidth = lw; x.strokeStyle = lw < 3 ? rgba(c.map(q => q * 0.45 + 140), 1) : rgba(c, 1); this.wave(x, t, a); }
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; lines(x, W, H, 4, 0.18);
    const s = p ? 250 : 170, X = p ? W * 0.07 : W * 0.04, Y = p ? H * 0.09 : H * 0.06; this.roundArt(x, X, Y, s, 14);
    x.save(); x.shadowColor = rgba(c, 0.9); x.shadowBlur = 14; this.title2(x, X + s + 40, Y + s * 0.38, p ? 64 : 62, p ? W - X * 2 - s - 40 : W * 0.5, 'left'); x.restore();
  }
}

// 像素遊戲：像素封面、方塊等化器、閃爍星星
class Pixel extends B3 {
  init() {
    const { W, H, p } = this; this.lyY = p ? H * 0.8 : H * 0.85; this.c = this.card(p ? H * 0.17 : H * 0.14);
    const sm = this.sm = this.mk(36, 36); coverFit(sm.getContext('2d'), this.art, 0, 0, 36, 36);
  }
  scene(x, t) {
    const { W, H, p } = this, c = this.c, v = this.bands(t), bob = Math.round(Math.sin(t * 2.4) * 1.5) * 8, B = 10;
    for (let i = 0; i < 22; i++) { if (hs(i + Math.floor(t * 2) * 0.37) < 0.45) continue; const X = Math.round(hs(i + 0.3) * W / 8) * 8, Y = Math.round(hs(i + 0.6) * H * 0.5 / 8) * 8; x.fillStyle = '#fff7b0'; x.fillRect(X, Y - 8, 8, 24); x.fillRect(X - 8, Y, 24, 8); }
    const X = c.X, Y = c.Y + bob, s = c.s; x.fillStyle = '#000'; x.fillRect(X - B * 2, Y - B * 2, s + B * 4, s + B * 4); x.fillStyle = '#fff'; x.fillRect(X - B, Y - B, s + B * 2, s + B * 2); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(X + s + B * 2, Y, B * 2, s + B * 2); x.fillRect(X, Y + s + B * 2, s + B * 4, B * 2);
    x.imageSmoothingEnabled = false; x.drawImage(this.sm, X, Y, s, s); x.imageSmoothingEnabled = true;
    // 歌名：硬陰影
    x.textAlign = c.ta; x.textBaseline = 'middle'; const ty = p ? c.ty : c.ty - s * 0.18, fs = fitText(x, this.title, p ? 84 : 76, c.tw);
    x.fillStyle = '#000'; x.fillText(this.title, c.tx + 6, ty + 6); x.fillStyle = this.cT; this.fatText(x, this.title, c.tx, ty, fs);
    if (this.artist) { const f2 = fitText(x, this.artist, Math.max(30, fs * 0.5), c.tw); x.fillStyle = '#000'; x.fillText(this.artist, c.tx + 4, ty + fs * 0.95 + 4); x.fillStyle = '#ffe14d'; x.fillText(this.artist, c.tx, ty + fs * 0.95); }
    if (Math.floor(t * 1.6) % 2 === 0) { x.font = tf(p ? 40 : 34); x.fillStyle = '#ff5577'; x.fillText('▶ ♪ ♪ ♪', c.tx, ty - fs * 0.95); }
    // 方塊等化器
    const n = 16, bs = p ? 26 : 22, ex = p ? (W - n * bs * 1.25) / 2 : c.tx - (c.ta === 'center' ? n * bs * 0.62 : 0), ey = p ? H * 0.71 : c.Y + s;
    for (let i = 0; i < n; i++) { const L = Math.round(clamp(v[Math.floor(i * NB / n)] * 1.15) * 8); for (let k = 0; k < 8; k++) { x.fillStyle = k < L ? (k > 5 ? '#ff4d4d' : k > 3 ? '#ffd23f' : '#3ee66b') : 'rgba(0,0,0,.25)'; x.fillRect(ex + i * bs * 1.25, ey - (k + 1) * bs * 0.9, bs, bs * 0.7); } }
  }
}

// 故障藝術：封面滿版、重拍時畫面錯位、紅藍分離、雜訊條
class Glitch extends B3 {
  init() {
    const { W, H, p } = this; this.lyY = p ? H * 0.8 : H * 0.86;
    const full = this.full = this.mk(W, H), q = full.getContext('2d'); coverFit(q, this.art, 0, 0, W, H); q.fillStyle = 'rgba(0,0,0,.35)'; q.fillRect(0, 0, W, H);
    const tc = col => { const c = this.mk(W, H), k = c.getContext('2d'); k.drawImage(full, 0, 0); k.globalCompositeOperation = 'multiply'; k.fillStyle = col; k.fillRect(0, 0, W, H); return c; };
    this.red = tc('#ff0000'); this.cyan = tc('#00ffff');
  }
  scene(x, t) {
    const { W, H, p } = this, b = this.bass(t), seed = Math.floor(t * 20), g = Math.max(clamp((b - 0.5) * 2.5), hs(Math.floor(t * 6)) > 0.8 ? 0.8 : 0), z = 1 + b * 0.025;
    x.drawImage(this.full, W * (1 - z) / 2, H * (1 - z) / 2, W * z, H * z);
    if (g > 0.05) {
      const dx = 6 + g * 20; x.globalCompositeOperation = 'screen'; x.globalAlpha = g; x.drawImage(this.red, -dx, 0); x.drawImage(this.cyan, dx, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
      for (let k = 0; k < 3 + Math.floor(g * 6); k++) { const sy = hs(seed * 7 + k) * H, sh = 10 + hs(seed * 3 + k) * H * 0.08, off = (hs(seed * 5 + k) - 0.5) * W * 0.14 * g; x.drawImage(this.full, 0, sy, W, sh, off, sy, W, sh); }
      for (let k = 0; k < 6; k++) { x.fillStyle = ['rgba(255,255,255,.5)', 'rgba(255,40,110,.5)', 'rgba(0,230,255,.5)'][k % 3]; x.fillRect(hs(seed + k * 1.3) * W, hs(seed * 2 + k) * H, 40 + hs(seed + k) * W * 0.3, 2 + hs(seed * 4 + k) * 6); }
    }
    lines(x, W, H, 3, 0.16); vignette(x, W, H, 0.55);
    const ty = p ? H * 0.42 : H * 0.42, j = g * 10, sx = (hs(seed + 0.5) - 0.5) * 50 * g; x.textAlign = 'center'; x.textBaseline = 'middle'; const s = fitText(x, this.title, p ? 120 : 116, W * 0.84);
    x.globalCompositeOperation = 'lighter'; x.fillStyle = '#ff2a6d'; x.fillText(this.title, W / 2 - 4 - j + sx, ty); x.fillStyle = '#05d9e8'; x.fillText(this.title, W / 2 + 4 + j + sx, ty); x.globalCompositeOperation = 'source-over';
    x.fillStyle = this.cT; darkEdge(x, this.title, W / 2 + sx, ty, s); this.fatText(x, this.title, W / 2 + sx, ty, s);
    if (this.artist) { const f2 = fitText(x, this.artist, Math.max(32, s * 0.42), W * 0.8); x.fillStyle = 'rgba(255,255,255,.85)'; x.fillText('[ ' + this.artist + ' ]', W / 2, ty + s * 0.75 + f2 * 0.6); }
  }
}

// 聊天訊息：歌詞一句一句像傳訊息一樣冒出來，下一句前會出現「打字中…」
class Chat extends B3 {
  init() {
    const { W, H, p } = this; this.lyrics = false; this.fs = p ? 54 : 48; this.mw = p ? W * 0.6 : W * 0.36; this.pad = this.fs * 0.55;
    this.ct = p ? H * 0.2 : H * 0.07; this.cb = p ? H - 210 : H - 150; this.cl = p ? W * 0.05 : W * 0.43; this.cr = p ? W * 0.95 : W * 0.96;
    this.cuC = this.cU === '#ffffff' ? 'rgba(255,255,255,.55)' : this.cU; this.csC = this.colors?.ls ? this.cS : '#ffffff'; this.me = rgba(deep(this.accent, 0.62, 0.75), 1);
  }
  typing(i) { return i > 0 && this.st[i] - this.st[i - 1] > 1.6 || i === 0 && this.st[0] > 1.2; }   // 跟上一句隔夠久，才先出現「打字中」
  bub(i) { const g = this.block(i, this.fs, this.mw, this.cuC); return { g, w: g.w + this.pad * 2 - 16, h: g.h + this.pad * 2 - 16 }; }
  scene(x, t) {
    const { W, H, p, fs, pad } = this, n = this.cues.length, c = this.cur(t), av = fs * 1.5, gap = fs * 0.45, th = fs * 1.6;
    // 上面：橫式是大封面＋歌名，直式是聊天室標題
    if (p) { const X = W * 0.05, Y = H * 0.075, s = 120; x.fillStyle = 'rgba(0,0,0,.25)'; x.beginPath(); x.roundRect(X - 20, Y - 20, W * 0.55, s + 40, 30); x.fill(); x.save(); x.beginPath(); x.arc(X + s / 2, Y + s / 2, s / 2, 0, 7); x.clip(); coverFit(x, this.art, X, Y, s, s); x.restore(); x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = this.cT; fitText(x, this.title, 46, W * 0.55 - s - 50); x.fillText(this.title, X + s + 24, Y + s * 0.36); x.font = tf(30); x.fillStyle = '#5be37d'; x.fillText('● ' + (this.artist || '正在播放'), X + s + 24, Y + s * 0.76); }
    else { const cd = { X: W * 0.06, Y: H * 0.16, s: H * 0.5 }; this.roundArt(x, cd.X, cd.Y, cd.s, 26); this.title2(x, cd.X + cd.s / 2, cd.Y + cd.s + 80, 66, cd.s * 1.1); x.fillStyle = 'rgba(0,0,0,.22)'; x.beginPath(); x.roundRect(this.cl - 30, H * 0.04, this.cr - this.cl + 50, H * 0.92, 40); x.fill(); }
    // 下面的輸入框
    const iy = p ? H - 170 : H - 120, ih = p ? 100 : 76, il = this.cl, ir = this.cr; x.fillStyle = 'rgba(255,255,255,.12)'; x.beginPath(); x.roundRect(il, iy, ir - il - ih - 16, ih, ih / 2); x.fill(); x.fillStyle = 'rgba(255,255,255,.4)'; x.font = tf(ih * 0.36); x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText('♪ 輸入訊息…', il + ih * 0.45, iy + ih / 2);
    x.fillStyle = this.me; x.beginPath(); x.arc(ir - ih / 2, iy + ih / 2, ih / 2, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(ir - ih * 0.66, iy + ih * 0.3); x.lineTo(ir - ih * 0.28, iy + ih / 2); x.lineTo(ir - ih * 0.66, iy + ih * 0.7); x.closePath(); x.fill();
    // 訊息：最新的在最下面，往上疊
    let y = this.cb; const nx = c + 1;
    if (nx < n && this.typing(nx) && t > this.st[nx] - 1.1 && t < this.st[nx] - 0.15) {
      const e = ease((t - (this.st[nx] - 1.1)) / 0.25), left = nx % 2 === 0, bw = fs * 2.6, X = left ? this.cl + av + 16 : this.cr - bw; y -= (th + gap) * e;
      x.globalAlpha = e; x.fillStyle = left ? 'rgba(255,255,255,.14)' : this.me; x.beginPath(); x.roundRect(X, y, bw, th, th / 2); x.fill(); x.fillStyle = '#fff';
      for (let k = 0; k < 3; k++) { x.globalAlpha = e * (0.35 + 0.65 * Math.max(0, Math.sin(t * 7 - k * 0.9))); x.beginPath(); x.arc(X + bw * (0.3 + k * 0.2), y + th / 2 - Math.max(0, Math.sin(t * 7 - k * 0.9)) * 5, fs * 0.13, 0, 7); x.fill(); }
      x.globalAlpha = 1;
    }
    for (let i = c; i >= 0 && y > this.ct - 200; i--) {
      const B = this.bub(i), left = i % 2 === 0; let e = 1, hh = B.h + gap;
      if (i === c) { e = ease((t - (this.st[i] - 0.15)) / 0.35); const from = this.typing(i) ? th + gap : 0; hh = from + (hh - from) * e; }
      y -= hh; const al = clamp((y + B.h - this.ct) / 120) * (i === c ? clamp(e * 1.5) : 1); if (al <= 0) break;
      const X = left ? this.cl + av + 16 : this.cr - B.w; x.globalAlpha = al; x.fillStyle = left ? 'rgba(255,255,255,.14)' : this.me; x.beginPath(); x.roundRect(X, y, B.w, B.h, [fs * 0.6, fs * 0.6, left ? fs * 0.6 : 6, left ? 6 : fs * 0.6]); x.fill();
      this.kara(x, i, t, X + pad - 8, y + pad - 8, fs, this.mw, this.cuC, this.csC, { full: i < c });
      if (left) { x.save(); x.beginPath(); x.arc(this.cl + av / 2, y + B.h - av / 2, av / 2, 0, 7); x.clip(); coverFit(x, this.art, this.cl, y + B.h - av, av, av); x.restore(); }
    }
    x.globalAlpha = 1;
  }
}

// 串流歌詞卡：整片封面主色、大粗字一句一句往上捲，唱過的變白
class Stream extends B3 {
  init() {
    const { W, H, p } = this; this.lyrics = false; const def = this.cU === '#ffffff';
    this.o = { X: W * (p ? 0.08 : 0.06), Yc: p ? H * 0.36 : H * 0.36, top: p ? H * 0.2 : H * 0.17, bot: H * 0.96, fs: p ? 76 : 66, maxW: p ? W * 0.84 : W * 0.56, cu: def ? 'rgba(0,0,0,.62)' : this.cU, cs: this.colors?.ls ? this.cS : '#ffffff', cp: 'rgba(255,255,255,.78)', pastA: 1, nextA: 1, gap: p ? 46 : 40 };
  }
  scene(x, t) {
    const { W, H, p } = this, s = p ? 140 : 110, X = this.o.X, Y = p ? H * 0.075 : H * 0.045; this.roundArt(x, X, Y, s, 12);
    x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = this.cT; fitText(x, this.title, p ? 52 : 46, p ? W * 0.5 : W * 0.45); x.fillText(this.title, X + s + 30, Y + s * (this.artist ? 0.34 : 0.5));
    if (this.artist) { x.globalAlpha = 0.75; fitText(x, this.artist, p ? 36 : 32, W * 0.45); x.fillText(this.artist, X + s + 30, Y + s * 0.74); x.globalAlpha = 1; }
    if (!p) { const S = H * 0.56, b = this.bass(t) * 0.02; this.roundArt(x, W * 0.66 - S * b / 2, H * 0.22 - S * b / 2, S * (1 + b), 28); }
    this.list(x, t, this.o);
  }
}

// 毛玻璃歌詞：封面顏色糊開慢慢轉的背景、現在這句最亮、其他淡淡的
class Glass extends B3 {
  init() {
    const { W, H, p } = this; this.lyrics = false; const g = this.soft = this.mk(256, 256); blurImg(g.getContext('2d'), this.art, -40, -40, 336, 336, 26, 0.9);
    const def = this.cU === '#ffffff', dim = def ? 'rgba(255,255,255,.4)' : this.cU;
    this.o = p ? { X: W * 0.07, Yc: H * 0.34, top: H * 0.2, bot: H * 0.96, fs: 72, maxW: W * 0.86, cu: dim, cs: this.colors?.ls ? this.cS : '#ffffff', cp: dim, pastA: 0.7, nextA: 0.85, gap: 44, edge: false }
      : { X: W * 0.47, Yc: H * 0.4, top: H * 0.06, bot: H * 0.96, fs: 62, maxW: W * 0.47, cu: dim, cs: this.colors?.ls ? this.cS : '#ffffff', cp: dim, pastA: 0.7, nextA: 0.85, gap: 40, edge: false };
  }
  scene(x, t) {
    const { W, H, p } = this, D = Math.hypot(W, H) * 1.25, b = this.bass(t);
    x.save(); x.translate(W / 2, H / 2); x.rotate(t * 0.05); x.drawImage(this.soft, -D / 2, -D / 2, D, D); x.rotate(-t * 0.12); x.globalAlpha = 0.55; x.drawImage(this.soft, -D * 0.4, -D * 0.45, D * 0.8, D * 0.8); x.restore();
    x.fillStyle = `rgba(0,0,0,${0.3 - b * 0.08})`; x.fillRect(0, 0, W, H);
    if (p) { const s = 160, X = this.o.X, Y = H * 0.075; this.roundArt(x, X, Y, s, 16); this.title2(x, X + s + 34, Y + s * 0.38, 56, W * 0.5, 'left'); }
    else { const s = H * 0.5, X = W * 0.08, Y = H * 0.17; this.roundArt(x, X, Y, s, 26); this.title2(x, X, Y + s + 70, 58, s, 'left'); }
    this.list(x, t, this.o);
  }
}

// 煙火之夜：煙火照時間表一發發衝上去炸開（跟著重拍更亮）、城市剪影
class Fire extends B3 {
  init() { this.lyY = this.p ? this.H * 0.8 : this.H * 0.86; this.c = this.card(); this.h0 = hueOf(this.accent); }
  scene(x, t) {
    const { W, H, p } = this, b = this.bass(t), P = 0.75; x.globalCompositeOperation = 'lighter'; x.lineCap = 'round';
    for (let j = Math.floor((t - 3.2) / P); j <= Math.floor(t / P); j++) {
      const t0 = j * P + hs(j) * 0.3, u0 = t - t0; if (u0 < 0 || u0 > 3.2) continue;
      const lx = W * (0.08 + hs(j + 11) * 0.84), by = H * (0.07 + hs(j + 23) * (p ? 0.3 : 0.33)), col = hsv(this.h0 + hs(j + 3) * 0.6, 0.6, 1);
      if (u0 < 0.7) { const y = H - (H - by) * ease(u0 / 0.7); x.strokeStyle = 'rgba(255,220,180,.8)'; x.lineWidth = 3; x.beginPath(); x.moveTo(lx, y); x.lineTo(lx, y + 40); x.stroke(); continue; }
      const u = u0 - 0.7, N = 72, R0 = Math.min(W, H) * (0.2 + hs(j + 5) * 0.14), al = clamp(1.15 - u / 2.2) * (0.9 + b * 0.6), d = R0 * (1 - Math.exp(-2.6 * u)), d2 = R0 * (1 - Math.exp(-2.6 * Math.max(0, u - 0.16)));
      if (u < 0.25) { x.fillStyle = rad(x, lx, by, R0 * 0.9, [[0, rgba(col, 0.5 * (1 - u / 0.25))], [1, rgba(col, 0)]]); x.fillRect(lx - R0, by - R0, R0 * 2, R0 * 2); }
      x.strokeStyle = rgba(col, Math.min(1, al)); x.lineWidth = 5.5; x.beginPath();
      for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2 + hs(j) * 3, g = 55 * u * u, g2 = 55 * Math.max(0, u - 0.16) ** 2; x.moveTo(lx + Math.cos(a) * d2, by + Math.sin(a) * d2 + g2); x.lineTo(lx + Math.cos(a) * d, by + Math.sin(a) * d + g); }
      x.stroke(); if (u > 1.2) { x.fillStyle = `rgba(255,255,230,${al * 0.8})`; for (let i = 0; i < N; i += 3) if (hs(i + j + Math.floor(t * 12)) > 0.6) { const a = i / N * Math.PI * 2 + hs(j) * 3; x.fillRect(lx + Math.cos(a) * d - 2, by + Math.sin(a) * d + 55 * u * u - 2, 4, 4); } }
    }
    x.globalCompositeOperation = 'source-over'; this.drawCard(x, this.c);
  }
}

// 螢火蟲森林：一層層的樹影、會一閃一閃慢慢飄的螢火蟲
class Firefly extends B3 {
  init() { this.lyY = this.p ? this.H * 0.8 : this.H * 0.86; this.c = this.card(); const g = this.glow = this.mk(64, 64), x = g.getContext('2d'); x.fillStyle = rad(x, 32, 32, 32, [[0, 'rgba(255,255,210,1)'], [0.18, 'rgba(225,255,120,.85)'], [1, 'rgba(160,255,80,0)']]); x.fillRect(0, 0, 64, 64); }
  flies(x, t, a, b) {
    const { W, H } = this, v = this.bands(t); x.globalCompositeOperation = 'lighter';
    for (let i = a; i < b; i++) { const sp = 0.5 + hs(i + 0.1), X = hs(i) * W + Math.sin(t * 0.3 * sp + i) * W * 0.06, Y = H * (0.3 + hs(i + 0.2) * 0.66) + Math.cos(t * 0.4 * sp + i * 2) * H * 0.04, k = Math.max(0, Math.sin(t * 1.5 * sp + i * 3)) ** 2, s = (18 + hs(i + 0.3) * 30) * (0.6 + k * 0.6 + v[i % NB] * 0.4); x.globalAlpha = 0.2 + 0.8 * k; x.drawImage(this.glow, X - s, Y - s, s * 2, s * 2); }
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  }
  scene(x, t) { const c = this.c, b = this.bass(t); this.flies(x, t, 0, 34); x.fillStyle = rad(x, c.X + c.s / 2, c.Y + c.s / 2, c.s * 0.95, [[0, `rgba(255,230,150,${0.22 + b * 0.2})`], [1, 'rgba(255,230,150,0)']]); x.fillRect(c.X - c.s, c.Y - c.s, c.s * 3, c.s * 3); this.drawCard(x, c); this.flies(x, t, 34, 60); }
}

// 光碟旋轉：封面印在光碟上一直轉、彩虹反光、透明中心
class Cd extends B3 {
  init() { const { W, H, p } = this; this.lyY = p ? H * 0.8 : H * 0.87; this.cx = p ? W / 2 : W * 0.3; this.cy = p ? H * 0.36 : H * 0.44; this.R = p ? W * 0.37 : H * 0.32; }
  scene(x, t) {
    const { W, H, p, cx, cy, R } = this, b = this.bass(t);
    x.save(); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 50; x.shadowOffsetY = 20; x.fillStyle = '#16171c'; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fill(); x.restore();
    x.save(); x.beginPath(); x.arc(cx, cy, R, 0, 7); x.arc(cx, cy, R * 0.2, 0, 7, true); x.clip(); x.translate(cx, cy); x.rotate(t * 1.6); coverFit(x, this.art, -R, -R, R * 2, R * 2); x.rotate(-t * 1.6);
    if (x.createConicGradient) { const g = x.createConicGradient(0.6 + Math.sin(t * 0.5) * 0.15, 0, 0); [[0, 'rgba(255,0,80,0)'], [0.06, 'rgba(255,60,120,.3)'], [0.12, 'rgba(255,230,80,.35)'], [0.18, 'rgba(80,255,180,.3)'], [0.24, 'rgba(80,160,255,.3)'], [0.3, 'rgba(190,90,255,0)'], [0.5, 'rgba(255,0,80,0)'], [0.56, 'rgba(255,60,120,.3)'], [0.62, 'rgba(255,230,80,.35)'], [0.68, 'rgba(80,255,180,.3)'], [0.74, 'rgba(80,160,255,.3)'], [0.8, 'rgba(190,90,255,0)'], [1, 'rgba(255,0,80,0)']].forEach(([q, c]) => g.addColorStop(q, c)); x.globalCompositeOperation = 'screen'; x.fillStyle = g; x.fillRect(-R, -R, R * 2, R * 2); }
    x.globalCompositeOperation = 'source-over'; x.strokeStyle = 'rgba(255,255,255,.06)'; x.lineWidth = 2; for (let k = 0; k < 7; k++) { x.beginPath(); x.arc(0, 0, R * (0.3 + k * 0.1), 0, 7); x.stroke(); }
    x.restore();
    x.strokeStyle = 'rgba(255,255,255,.4)'; x.lineWidth = 3; x.beginPath(); x.arc(cx, cy, R - 1.5, 0, 7); x.stroke();
    x.fillStyle = 'rgba(225,232,240,.42)'; x.beginPath(); x.arc(cx, cy, R * 0.2, 0, 7); x.arc(cx, cy, R * 0.075, 0, 7, true); x.fill('evenodd'); x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 2; x.beginPath(); x.arc(cx, cy, R * 0.2, 0, 7); x.stroke(); x.beginPath(); x.arc(cx, cy, R * 0.13, 0, 7); x.stroke(); x.beginPath(); x.arc(cx, cy, R * 0.075, 0, 7); x.stroke();
    x.fillStyle = rad(x, cx - R * 0.35, cy - R * 0.4, R * 0.7, [[0, `rgba(255,255,255,${0.12 + b * 0.1})`], [1, 'rgba(255,255,255,0)']]); x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fill();
    if (p) this.title2(x, W / 2, cy + R + 100, 84, W * 0.86); else this.title2(x, W * 0.56, H * 0.4, 80, W * 0.38, 'left');
  }
}

// 漫畫格：網點紙、粗黑框的封面格、對話框裡寫歌名、重拍時速度線和爆炸星
class Comic extends B3 {
  init() {
    const { W, H, p } = this; this.light('#151515', '#e3262e'); this.lyY = p ? H * 0.85 : H * 0.88;
    this.pn = p ? { X: W * 0.08, Y: H * 0.2, w: W * 0.84, h: W * 0.8 } : { X: W * 0.05, Y: H * 0.08, w: W * 0.5, h: H * 0.68 };
    this.bb = p ? { X: W * 0.5, Y: H * 0.73, rx: W * 0.4, ry: H * 0.055, tx: W * 0.36, ty: H * 0.66 } : { X: W * 0.765, Y: H * 0.36, rx: W * 0.19, ry: H * 0.15, tx: W * 0.56, ty: H * 0.42 };
    this.st2 = p ? [W * 0.86, H * 0.21] : [W * 0.54, H * 0.1];
  }
  scene(x, t) {
    const { W, H, p } = this, b = this.bass(t), P = this.pn, cx = P.X + P.w / 2, cy = P.Y + P.h / 2, seed = Math.floor(t * 8);
    x.strokeStyle = `rgba(20,20,20,${0.12 + b * 0.5})`; x.lineWidth = 3; x.beginPath(); for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2 + hs(seed + i) * 0.05, r0 = Math.max(P.w, P.h) * (0.62 + hs(seed * 3 + i) * 0.15), r1 = Math.hypot(W, H); x.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); x.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); } x.stroke();
    x.save(); x.translate(cx, cy); x.rotate(-0.025); x.fillStyle = '#151515'; x.fillRect(-P.w / 2 + 16, -P.h / 2 + 16, P.w, P.h); x.fillStyle = '#fff'; x.fillRect(-P.w / 2, -P.h / 2, P.w, P.h);
    x.save(); x.beginPath(); x.rect(-P.w / 2 + 14, -P.h / 2 + 14, P.w - 28, P.h - 28); x.clip(); const z = 1 + b * 0.04; coverFit(x, this.art, (-P.w / 2 + 14) * z, (-P.h / 2 + 14) * z, (P.w - 28) * z, (P.h - 28) * z); x.restore();
    x.strokeStyle = '#151515'; x.lineWidth = 10; x.strokeRect(-P.w / 2 + 14, -P.h / 2 + 14, P.w - 28, P.h - 28); x.restore();
    // 對話框
    const B = this.bb; x.fillStyle = '#fff'; x.strokeStyle = '#151515'; x.lineWidth = 7; x.beginPath(); x.ellipse(B.X, B.Y, B.rx, B.ry, 0, 0, 7); x.moveTo(B.tx + (p ? -30 : 0), B.ty + (p ? 0 : -30)); x.lineTo(B.X - B.rx * (p ? 0.3 : 0.6), B.Y - B.ry * (p ? 0.5 : 0.2)); x.lineTo(B.X - B.rx * (p ? 0.05 : 0.5), B.Y - B.ry * (p ? 0.6 : -0.35)); x.closePath(); x.fill(); x.stroke();
    x.beginPath(); x.ellipse(B.X, B.Y, B.rx - 4, B.ry - 4, 0, 0, 7); x.fill();
    if (p) { x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = this.cT; const s = fitText(x, this.title + (this.artist ? ' ／ ' + this.artist : ''), 62, B.rx * 1.55); this.fatText(x, this.title + (this.artist ? ' ／ ' + this.artist : ''), B.X, B.Y, s); }
    else this.title2(x, B.X, B.Y - (this.artist ? 30 : 0), 76, B.rx * 1.45);
    // 爆炸星
    const [sx, sy] = this.st2, r = (p ? 110 : 90) * (1 + b * 0.35); x.save(); x.translate(sx, sy); x.rotate(Math.sin(t * 2) * 0.12); x.beginPath(); for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, rr = i % 2 ? r * 0.6 : r * (0.95 + hs(i) * 0.15); x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } x.closePath(); x.fillStyle = '#ffd400'; x.fill(); x.strokeStyle = '#151515'; x.lineWidth = 6; x.stroke();
    x.fillStyle = '#e3262e'; x.font = tf(r * 0.75); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('♪', 0, 4); x.restore();
  }
}

// 海浪日落：夕陽倒影閃閃、好幾層海浪跟著低音起伏
class Ocean extends B3 {
  init() {
    const { W, H, p } = this; this.hz = H * 0.6; this.sx = p ? W / 2 : W * 0.68; this.sr = p ? W * 0.2 : H * 0.17; this.lyY = p ? H * 0.83 : H * 0.87;
    this.c = p ? { X: W * 0.24, Y: H * 0.14, s: W * 0.52, tx: W / 2, ty: H * 0.14 + W * 0.52 + 80, tw: W * 0.86, ta: 'center' } : { X: W * 0.07, Y: H * 0.1, s: H * 0.4, tx: W * 0.07 + H * 0.4 + 50, ty: H * 0.1 + H * 0.17, tw: W * 0.4, ta: 'left' };
  }
  scene(x, t) {
    const { W, H, hz, sx, sr } = this, b = this.bass(t);
    x.fillStyle = 'rgba(255,214,150,.5)'; for (let k = 0; k < 16; k++) { const y = hz + 8 + k * k * 2.2, w = sr * (1.5 - k * 0.07) * (0.6 + 0.4 * Math.sin(t * 2 + k * 1.3)), X = sx + Math.sin(t * 1.3 + k * 0.7) * 12; x.globalAlpha = 0.75 - k * 0.04; x.fillRect(X - w / 2, y, w, 3 + k * 0.4); }
    x.globalAlpha = 1;
    for (let i = 0; i < 5; i++) {
      const y0 = hz + (H - hz) * (0.12 + i * 0.2), amp = (8 + i * 7) * (1 + b * 0.9), c = [[74, 47, 110], [56, 36, 92], [38, 26, 72], [24, 18, 52], [12, 10, 32]][i];
      x.beginPath(); x.moveTo(0, H); for (let X = 0; X <= W + 24; X += 24) x.lineTo(X, y0 + Math.sin(X * 0.004 * (1 + i * 0.3) + t * (0.6 + i * 0.25) + i) * amp + Math.sin(X * 0.011 - t * 0.8 + i * 2) * amp * 0.4); x.lineTo(W, H); x.closePath();
      x.fillStyle = rgba(c, 0.88); x.fill(); x.strokeStyle = 'rgba(255,200,160,.22)'; x.lineWidth = 2; x.stroke();
    }
    this.drawCard(x, this.c, Math.sin(t * 0.7) * 6);
  }
}

// 光斑夢境：糊掉的封面上飄著一顆顆光斑、封面下面有倒影
class Bokeh extends B3 {
  init() {
    const { W, H, p } = this; this.lyY = p ? H * 0.82 : H * 0.88; this.c = this.card(p ? H * 0.16 : H * 0.12); if (p) this.c.ty += this.c.s * 0.26;
    const h = hueOf(this.accent); this.sp = [0, 0.08, 0.5].map(d => { const c = hsv(h + d, 0.45, 1), k = this.mk(128, 128), x = k.getContext('2d'); x.fillStyle = rad(x, 64, 64, 64, [[0, rgba(c, 0.22)], [0.82, rgba(c, 0.4)], [0.95, rgba(c, 0.7)], [1, rgba(c, 0)]]); x.fillRect(0, 0, 128, 128); return k; });
    const s = this.c.s, rh = s * 0.3, r = this.rf = this.mk(s, rh), q = r.getContext('2d'); q.save(); q.translate(0, s); q.scale(1, -1); q.beginPath(); q.roundRect(0, 0, s, s, 24); q.clip(); coverFit(q, this.art, 0, 0, s, s); q.restore(); q.globalCompositeOperation = 'destination-in'; q.fillStyle = lin(q, 0, 0, 0, rh, [[0, 'rgba(0,0,0,.35)'], [1, 'rgba(0,0,0,0)']]); q.fillRect(0, 0, s, rh);
  }
  scene(x, t) {
    const { W, H } = this, b = this.bass(t), c = this.c; x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 36; i++) { const s = (30 + hs(i + 0.7) * 130) * (1 + (i % 3 === 0 ? b * 0.25 : 0)), X = hs(i) * W + Math.sin(t * 0.2 + i) * 40, Y = mod(hs(i + 0.5) * H * 1.2 - t * (12 + hs(i + 0.3) * 20), H * 1.2) - H * 0.1; x.globalAlpha = 0.3 + 0.5 * hs(i + 0.9); x.drawImage(this.sp[i % 3], X - s, Y - s, s * 2, s * 2); }
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    const dy = Math.sin(t * 0.8) * 6; x.drawImage(this.rf, c.X, c.Y + c.s + 10 + dy); this.drawCard(x, c, dy);
  }
}

// 脈衝音環：圓形封面外面好幾層跟著音樂鼓起來的彩色波、粒子往外噴、重低音時畫面震
class Pulse extends B3 {
  init() { const { W, H, p } = this; this.lyY = p ? H * 0.82 : H * 0.88; this.cx = W / 2; this.cy = p ? H * 0.42 : H * 0.44; this.R = p ? W * 0.26 : H * 0.21; const h = hueOf(this.accent); this.cs4 = [hsv(h + 0.5, 0.7, 1), hsv(h + 0.15, 0.7, 1), hsv(h, 0.75, 1), [255, 255, 255]]; }
  scene(x, t) {
    const { W, H, p, cx, cy, R } = this, v = this.bands(t), b = this.bass(t), f = Math.floor(t * 30), k2 = b * b * 26;
    x.save(); x.translate((hs(f) - 0.5) * k2, (hs(f + 0.5) - 0.5) * k2);
    x.fillStyle = '#fff'; for (let i = 0; i < 110; i++) { const a = hs(i) * Math.PI * 2, d = mod(t * (0.08 + hs(i + 0.2) * 0.18) + hs(i + 0.4), 1), r = R * 1.1 + d * Math.hypot(W, H) * 0.55, s = (1 + hs(i + 0.6) * 2.5) * (0.6 + d) * (1 + b); x.globalAlpha = (1 - d) * 0.8; x.beginPath(); x.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, s, 0, 7); x.fill(); }
    x.globalAlpha = 1; const N = 128, rr = R * (1 + b * 0.06);
    for (let k = 3; k >= 0; k--) {
      x.beginPath(); for (let i = 0; i <= N; i++) { const a = -Math.PI / 2 + i / N * Math.PI * 2, u = i <= N / 2 ? i / (N / 2) : (N - i) / (N / 2), j = Math.floor(u * NB * 0.75), q = ((v[Math.max(0, j - 1)] || 0) + (v[j] || 0) * 2 + (v[Math.min(NB - 1, j + 1)] || 0)) / 4, r = rr + 4 + q * R * (0.25 + 0.17 * k) * (1 + b * 0.4); i ? x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : x.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
      x.closePath(); x.fillStyle = rgba(this.cs4[3 - k], k === 0 ? 1 : 0.85); x.fill();
    }
    x.save(); x.beginPath(); x.arc(cx, cy, rr, 0, 7); x.clip(); coverFit(x, this.art, cx - rr, cy - rr, rr * 2, rr * 2); x.restore(); x.strokeStyle = '#fff'; x.lineWidth = 6; x.beginPath(); x.arc(cx, cy, rr, 0, 7); x.stroke();
    x.restore();
    if (p) this.title2(x, W / 2, cy + R * 1.95, 80, W * 0.86); else this.title2(x, W * 0.04, H * 0.08, 56, W * 0.42, 'left');
  }
}

export const CLS3 = { synth: Synth, sakura: Sakura, aurora: Aurora, scope: Scope, pixel: Pixel, glitch: Glitch, chat: Chat, stream: Stream, glass: Glass, fire: Fire, firefly: Firefly, cd: Cd, comic: Comic, ocean: Ocean, bokeh: Bokeh, pulse: Pulse };
