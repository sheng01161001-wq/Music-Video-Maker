// 畫面：背景、標題、LOGO、頻譜圈、歌詞（預覽和出片共用，主程式與背景工作都能跑）
import { NB, FPS } from './audio.mjs?v=4.3';
import { units, unitAt } from './ktvtime.mjs?v=4.3';
import { BASE, fontOf, family } from './fonts.mjs?v=4.3';
const EM = 0.69, F = BASE;   // EM：換算成跟原本影片一樣的字級
// 歌詞影片的字型：TFONT 歌名、FONT 歌詞（含字重的完整寫法用 tf()／lf()）
export let FONT = BASE, TFONT = BASE, LW = 400, TW = 400, LFAT = 0, TFAT = 0, CUSTOM = false;
export function setFonts(t, l) { const a = fontOf(t || 'hand'), b = fontOf(l || 'hand'), own = x => x.file || x.mine; TFONT = family(a); FONT = family(b); TW = a.w; LW = b.w; TFAT = own(a) ? a.fat : 0; LFAT = own(b) ? b.fat : 0; CUSTOM = !!own(a); }
export const tf = size => `${TW} ${size}px ${TFONT}`, lf = size => `${LW} ${size}px ${FONT}`;

let fontsReady;
export function loadFonts(base) {
  return fontsReady ||= (async () => {
    const set = self.fonts || document.fonts;
    for (const [n, f] of [['MV Zen', 'ZenKurenaido-Regular'], ['MV Jason', 'JasonHandwriting2'], ['MV Logo', 'KaushanScript-Regular']]) {
      const ff = new FontFace(n, `url(${new URL(`fonts/${f}.woff2`, base)})`);
      await ff.load(); set.add(ff);
    }
  })().catch(() => { fontsReady = null; throw new Error('字型下載失敗，請確認網路再試一次'); });
}
export const canvas = (w, h) => new OffscreenCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));

/** 文字顏色亮的配黑邊、暗的配白邊 */
export function edgeOf(col, a = 1) {
  const m = /^#?([0-9a-f]{6})$/i.exec(col), n = m ? parseInt(m[1], 16) : null, q = n !== null ? [n >> 16, (n >> 8) & 255, n & 255] : (String(col).match(/\d+/g) || [255, 255, 255]).map(Number);
  return (0.299 * q[0] + 0.587 * q[1] + 0.114 * q[2]) > 110 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`;
}
/** 選了深色字：先描一圈白邊，才不會跟背景糊在一起 */
export function darkEdge(x, s, X, Y, size) {
  const f = x.fillStyle, o = x.strokeStyle, e = edgeOf(f, 0.9); if (e.startsWith('rgba(0')) return;
  x.lineJoin = 'round'; x.strokeStyle = e; x.lineWidth = size * 0.1; x.strokeText(s, X, Y); x.strokeStyle = o;
}
/** 模糊＋壓暗畫圖；瀏覽器沒有濾鏡（蘋果）就用縮小再放大代替 */
export function blurImg(x, img, X, Y, w, h, blur, bright) {
  if ('filter' in x) { x.filter = `blur(${blur}px) brightness(${bright})`; x.drawImage(img, X, Y, w, h); x.filter = 'none'; return; }
  let s = canvas(w / 2, h / 2), g = s.getContext('2d'); g.drawImage(img, 0, 0, s.width, s.height);
  for (let k = 2; k < blur; k *= 2) { const t = canvas(s.width / 2, s.height / 2), q = t.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(s, 0, 0, t.width, t.height); s = t; }
  x.imageSmoothingQuality = 'high'; x.drawImage(s, X, Y, w, h); x.fillStyle = `rgba(0,0,0,${1 - bright})`; x.fillRect(X, Y, w, h);
}
export function rgb2hsv(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0;
  if (d) { h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; }
  return [h, mx ? d / mx : 0, mx];
}
export function hsv2rgb(h, s, v) {
  const i = Math.floor(h * 6) % 6, f = h * 6 - Math.floor(h * 6), p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s);
  return [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]][i];
}
export function accentOf(img) {
  const c = canvas(96, 96), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 96, 96);
  const d = x.getImageData(0, 0, 96, 96).data, px = [], hist = new Float64Array(36); let tot = 0;
  for (let i = 0; i < d.length; i += 4) {
    const [h, s, v] = rgb2hsv(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255), w = v > 0.15 ? s * v : 0;
    px.push([h, s, w]); tot += w; hist[Math.min(35, Math.floor(h * 36))] += w;
  }
  if (tot / px.length < 0.06) return [255, 224, 138];
  let k = 0, best = -1;
  for (let i = 0; i < 36; i++) { const v = hist[i] + 0.5 * hist[(i + 35) % 36] + 0.5 * hist[(i + 1) % 36]; if (v > best) { best = v; k = i; } }
  let hue = (k + 0.5) / 36, sw = 0; const ss = [];
  for (const [h, s, w] of px) if (Math.abs(((h - hue + 1.5) % 1) - 0.5) < 0.05) { ss.push(s); sw += w; }
  ss.sort((a, b) => a - b); const med = ss.length ? ss[ss.length >> 1] : 0.3; let sat;
  if (med > 0.4 && sw / tot > 0.35) { hue = (hue + 0.5) % 1; sat = 0.4; } else sat = Math.min(0.55, Math.max(0.3, med * 1.1));
  return hsv2rgb(hue, sat, 1).map(v => Math.round(v * 255));
}

/** 沒有封面時，用歌名算出一張漸層底圖 */
export function autoCover(title) {
  let h = 7; for (const c of title) h = (h * 31 + c.codePointAt(0)) % 3600;
  const c = canvas(1200, 1200), x = c.getContext('2d'), hue = h / 10;
  const g = x.createLinearGradient(0, 0, 1200, 1200);
  g.addColorStop(0, `hsl(${hue} 55% 22%)`); g.addColorStop(0.55, `hsl(${(hue + 35) % 360} 50% 38%)`); g.addColorStop(1, `hsl(${(hue + 80) % 360} 60% 55%)`);
  x.fillStyle = g; x.fillRect(0, 0, 1200, 1200);
  for (let i = 0; i < 26; i++) {
    const a = (h * (i + 3) * 37) % 1200, b = (h * (i + 5) * 53 + i * 91) % 1200, r = 40 + (h * (i + 1)) % 180, q = x.createRadialGradient(a, b, 0, a, b, r);
    q.addColorStop(0, 'rgba(255,255,255,.16)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(a - r, b - r, r * 2, r * 2);
  }
  return c;
}

export function layout(W, H) {
  return H > W ? { W, H, cx: W / 2, cy: Math.round(H * 0.40), R: 300, bar: 150, fs: 84, ly: H * 0.76, lyEn: H * 0.70, blur: 18, en: 44 }
    : { W, H, cx: W / 2, cy: Math.round(H * 0.42), R: 215, bar: 120, fs: 68, ly: H * 0.86, lyEn: H * 0.83, blur: 6, en: 40 };
}

/** LOGO 去底、裁邊，後面接同風格的字 */
function composeLogo(img, suffix) {
  const max = 900, k = Math.min(1, max / Math.max(img.width, img.height));
  const c = canvas(img.width * k, img.height * k), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, c.width, c.height);
  const im = x.getImageData(0, 0, c.width, c.height), d = im.data, w = c.width, h = c.height;
  let minA = 255; for (let i = 3; i < d.length; i += 4) if (d[i] < minA) minA = d[i];
  if (minA > 250) {
    const med = ch => { const s = []; for (let y = 0; y < 8; y++) for (let q = 0; q < 8; q++) { s.push(d[(Math.min(y, h - 1) * w + Math.min(q, w - 1)) * 4 + ch], d[(Math.max(0, h - 1 - y) * w + Math.max(0, w - 1 - q)) * 4 + ch]); } s.sort((a, b) => a - b); return s[s.length >> 1]; };
    const b = [med(0), med(1), med(2)];
    for (let i = 0; i < d.length; i += 4) d[i + 3] = Math.min(255, Math.max(0, (Math.hypot(d[i] - b[0], d[i + 1] - b[1], d[i + 2] - b[2]) - 30) * 4));
    x.putImageData(im, 0, 0);
  }
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++) for (let q = 0; q < w; q++) if (d[(y * w + q) * 4 + 3] > 10) { if (q < x0) x0 = q; if (q > x1) x1 = q; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < x0) return null;
  const lw = x1 - x0 + 1, lh = y1 - y0 + 1;
  let tw = 0; const fs = lh * 0.5;
  if (suffix) { x.font = `${fs}px "MV Logo",${F}`; tw = x.measureText(suffix).width + lh * 0.25; }
  const o = canvas(lw + tw, lh), g = o.getContext('2d', { willReadFrequently: true });
  g.drawImage(c, x0, y0, lw, lh, 0, 0, lw, lh);
  if (suffix) {
    const t = [0, 0, 0, 0], bt = [0, 0, 0, 0];
    for (let y = y0; y <= y1; y++) for (let q = x0; q <= x1; q++) {
      const i = (y * w + q) * 4, mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
      if (d[i + 3] > 200 && mx - mn > 120 && mx > 180) { const a = y < (y0 + y1) / 2 ? t : bt; a[0] += d[i]; a[1] += d[i + 1]; a[2] += d[i + 2]; a[3]++; }
    }
    const col = a => a[3] ? `rgb(${a.slice(0, 3).map(v => v / a[3] | 0)})` : '#ffd75e';
    const gr = g.createLinearGradient(0, lh * 0.45, 0, lh * 0.95); gr.addColorStop(0, col(t)); gr.addColorStop(1, col(bt));
    g.font = `${fs}px "MV Logo",${F}`; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
    const px = lw + lh * 0.1, py = lh * 0.84;
    g.lineWidth = lh * 0.15; g.strokeStyle = '#fff'; g.strokeText(suffix, px, py);
    g.lineWidth = lh * 0.09; g.strokeStyle = '#000'; g.strokeText(suffix, px, py);
    g.fillStyle = gr; g.fillText(suffix, px, py);
  }
  return o;
}

function tintLogo(o, accent) {
  const x = o.getContext('2d', { willReadFrequently: true }), im = x.getImageData(0, 0, o.width, o.height), d = im.data;
  const [ah, as] = rgb2hsv(...accent.map(v => v / 255));
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const [, s, v] = rgb2hsv(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255);
    if (s > 0.25) { const c = hsv2rgb(ah, Math.min(0.75, s * (0.35 + as * 0.7)), 0.45 + 0.55 * v); d[i] = c[0] * 255; d[i + 1] = c[1] * 255; d[i + 2] = c[2] * 255; }
    d[i] *= 0.95; d[i + 1] *= 0.95; d[i + 2] *= 0.95; d[i + 3] *= 0.85;
  }
  x.putImageData(im, 0, 0);
}

export function drawLogo(x, W, H, logo, suffix, accent) {
  const lg = composeLogo(logo, suffix); if (!lg) return;
  tintLogo(lg, accent);
  const p = H > W, sc = Math.min(Math.min(W, H) * (p ? 0.36 : 0.22) / lg.width, H * (p ? 0.06 : 0.085) / lg.height), m = W * (p ? 0.05 : 0.03);
  x.save(); x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 12; x.shadowOffsetX = 3; x.shadowOffsetY = 4; x.imageSmoothingQuality = 'high';
  x.drawImage(lg, W - m - lg.width * sc, p ? H * 0.075 : m, lg.width * sc, lg.height * sc); x.restore();
}

export function makeBg(W, H, { cover, title, artist, logo, suffix, titleColor }) {
  const L = layout(W, H), { cx, cy, R } = L, c = canvas(W, H), x = c.getContext('2d');
  const s = Math.max(W / cover.width, H / cover.height) * 1.08, bw = cover.width * s, bh = cover.height * s;
  blurImg(x, cover, (W - bw) / 2, (H - bh) / 2, bw, bh, L.blur, 0.5);
  // 四周暗角＋下方壓暗
  x.save(); x.translate(W / 2, H / 2); x.scale(W / 2, H / 2);
  const v = x.createRadialGradient(0, 0, 0, 0, 0, 1.42);
  for (let i = 0; i <= 8; i++) { const d = i / 8 * 1.42; v.addColorStop(i / 8, `rgba(0,0,0,${Math.min(0.6, 0.35 * d * d)})`); }
  x.fillStyle = v; x.fillRect(-1, -1, 2, 2); x.restore();
  const b = x.createLinearGradient(0, H * 0.62, 0, H); b.addColorStop(0, 'rgba(0,0,0,0)'); b.addColorStop(1, 'rgba(0,0,0,.45)'); x.fillStyle = b; x.fillRect(0, H * 0.62, W, H * 0.38);
  x.fillStyle = 'rgba(10,12,20,.47)'; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fill();
  // 歌名
  let lines = title.replace(/[，,]/g, ' ').split(/\s+/).filter(Boolean); if (lines.length > 2 || !lines.length) lines = [title];
  if (lines.length === 1 && lines[0].length > 7 && /[㐀-鿿]/.test(title) && !/\s/.test(title)) { const t = lines[0], m = Math.ceil(t.length / 2); lines = [t.slice(0, m), t.slice(m)]; }
  const k = R / 215; let ts = 100 * k; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = tf(ts); const ww = Math.max(...lines.map(l => x.measureText(l).width)); ts = Math.min(ts, ts * R * 1.55 / ww);
  x.fillStyle = x.strokeStyle = titleColor || '#fff'; x.lineWidth = 2; x.lineJoin = 'round';
  if (!logo && artist) { x.font = tf(36 * k); x.globalAlpha = 0.92; darkEdge(x, `-${artist}-`, cx, cy - R * (lines.length === 2 ? 0.52 : 0.38), 36 * k); x.fillText(`-${artist}-`, cx, cy - R * (lines.length === 2 ? 0.52 : 0.38)); x.globalAlpha = 1; }
  x.font = tf(ts);
  lines.forEach((l, n) => { const y = cy + R * (logo ? 0 : 0.06) + (n - (lines.length - 1) / 2) * ts * 1.12; darkEdge(x, l, cx, y, ts); x.lineWidth = 2 + ts * TFAT; x.strokeText(l, cx, y); x.fillText(l, cx, y); });
  const accent = accentOf(cover);
  if (logo) drawLogo(x, W, H, logo, suffix, accent);
  return { bg: c, accent };
}

function wrapEn(x, t, maxw) {
  const w = x.measureText(t).width; if (w <= maxw) return [t];
  const k = Math.ceil(w / maxw), target = w / k, out = []; let cur = '';
  for (const q of t.split(' ')) {
    const nx = cur ? cur + ' ' + q : q;
    if (cur && out.length < k - 1 && x.measureText(cur).width + x.measureText(q).width / 2 > target) { out.push(cur); cur = q; } else cur = nx;
  }
  if (cur) out.push(cur); return out;
}

/** 照逐字時間算「唱到第幾個字元」（不含空格） */
function sungChars(q, t) {
  const us = units(q.text), u = unitAt(q.ct, t + 0.05), k = Math.min(us.length, Math.floor(u)), cnt = s => [...s].filter(c => c.trim()).length;
  if (us.length !== q.ct.length) return 0;
  if (k >= us.length) return 1e4;
  if (u <= 0) return 0;
  return cnt(q.text.slice(0, us[k].at)) + cnt(q.text.substr(us[k].at, us[k].len)) * (u - k);
}

export class Scene {
  /** o: {W,H,bg,accent,cues,spec,total} */
  constructor(o) {
    Object.assign(this, o); this.L = layout(o.W, o.H); this.setCues(o.cues);
    this.cU = o.colors?.lu || '#ffffff'; this.cS = o.colors?.ls || `rgb(${o.accent})`; this.cT = o.colors?.lt || '#ffffff';
    const m = o.colors && o.colors.lrAuto === false && /^#([0-9a-f]{6})$/i.exec(o.colors.lr || ''), n = m && parseInt(m[1], 16);
    this.tint = m ? [n >> 16, (n >> 8) & 255, n & 255] : o.accent.map(c => Math.round(255 * 0.7 + c * 0.3));   // 光圈／裝飾顏色：自己選的，或跟封面配
    this.box = (this.L.R + this.L.bar + 30) * 2; this.ring = canvas(this.box, this.box); this.rx = this.ring.getContext('2d');
  }
  setCues(cues) { this.cues = cues.filter(c => c.text).sort((a, b) => a.s - b.s); this.cache = new Map(); this.hasEn = this.cues.some(c => c.en); }
  end(i) { const c = this.cues[i], n = this.cues[i + 1] ? this.cues[i + 1].s : this.total; return Math.max(c.s + 0.1, Math.min(n - 0.17, c.e + 2)); }
  cueImg(i) {
    let g = this.cache.get(i); if (g) return g;
    const { W, H } = this, L = this.L, c = this.cues[i], p = H > W, chars = [...c.text]; let parts = [c.text];
    if (p && chars.length > 11) {
      const sp = chars.map((q, k) => q === ' ' ? k : -1).filter(k => k > 0);
      if (sp.length) { const b = sp.reduce((a, k) => Math.abs(k - chars.length / 2) < Math.abs(a - chars.length / 2) ? k : a); parts = [chars.slice(0, b).join(''), chars.slice(b + 1).join('')]; }
      else if (chars.length > 15 && /[㐀-鿿]/.test(c.text)) { const b = Math.ceil(chars.length / 2); parts = [chars.slice(0, b).join(''), chars.slice(b).join('')]; }   // 沒空格的長句也斷行，字才不會太小
    }
    let fs = L.fs * EM * 1.06 * (this.big || 1); const mk = canvas(4, 4).getContext('2d');
    const setF = (x, f) => { x.font = lf(f); x.letterSpacing = '3px'; };
    setF(mk, fs); const ww = Math.max(...parts.map(t => mk.measureText(t).width)); if (ww > W * 0.9) { fs *= W * 0.9 / ww; setF(mk, fs); }
    const lh = fs * 1.4, hh = Math.ceil(parts.length * lh + 40), rows = parts.map(t => ({ t, w: mk.measureText(t).width, n: [...t].filter(q => q.trim()).length }));
    const paint = fill => {
      const k = canvas(W, hh), x = k.getContext('2d'); setF(x, fs); x.textBaseline = 'middle'; x.lineJoin = 'round';
      rows.forEach((r, n) => {
        const X = (W - r.w) / 2 + 1.5, Y = 20 + lh * (n + 0.5);
        x.save(); x.shadowColor = edgeOf(fill, 0.65); x.shadowOffsetX = 3; x.shadowOffsetY = 3; x.shadowBlur = 5; x.strokeStyle = edgeOf(fill, 0.6); x.lineWidth = 5 + fs * LFAT * 0.6; x.strokeText(r.t, X, Y); x.restore();
        x.fillStyle = x.strokeStyle = fill; x.lineWidth = 1.6 + fs * LFAT * 0.6; x.strokeText(r.t, X, Y); x.fillText(r.t, X, Y);
      });
      return k;
    };
    let en = null;
    if (c.en) {
      const f = L.en * EM * 1.06; mk.font = `${f}px ${F}`; mk.letterSpacing = '1px'; const ls = wrapEn(mk, c.en, W * (p ? 0.88 : 0.7));
      en = canvas(W, ls.length * f * 1.35 + 12); const x = en.getContext('2d'); x.font = mk.font; x.letterSpacing = '1px'; x.textAlign = 'center'; x.textBaseline = 'top'; x.lineJoin = 'round';
      ls.forEach((t, n) => { const y = 4 + n * f * 1.35; x.save(); x.shadowColor = this.cE ? edgeOf(this.cE, 0.6) : 'rgba(0,0,0,.6)'; x.shadowOffsetX = x.shadowOffsetY = 2; x.shadowBlur = 3; x.strokeStyle = this.cE ? edgeOf(this.cE, 0.7) : 'rgba(0,0,0,.55)'; x.lineWidth = 3; x.strokeText(t, W / 2, y); x.restore(); x.fillStyle = this.cE || 'rgba(255,255,255,.9)'; x.fillText(t, W / 2, y); });
    }
    g = { white: paint(this.cU), col: paint(this.cS), rows, hh, lh, en, tot: rows.reduce((a, r) => a + r.n, 0) || 1 };
    if (this.cache.size > 12) this.cache.delete(this.cache.keys().next().value);
    this.cache.set(i, g); return g;
  }
  /** 這句唱到幾成 */
  ratio(i, t) {
    const q = this.cues[i], n = [...q.text].filter(c => c.trim()).length || 1;
    return Math.max(0, Math.min(1, q.ct?.length ? sungChars(q, t) / n : (t - q.s + 0.15) / Math.max(0.5, (q.e - q.s) * 0.92)));
  }
  draw(x, t, fade = 1) {
    const { W, H, L, bg } = this;
    x.drawImage(bg, 0, 0, W, H);
    // 頻譜圈
    const r = this.rx, b = this.box, c = b / 2, f = Math.min(this.spec.length / NB - 1, Math.max(0, Math.floor(t * FPS))) * NB, v = this.spec.subarray(f, f + NB);
    let m = 0; for (let i = 0; i < 6; i++) m += v[i] / 6; const rr = L.R + 4 + m * 8, tint = this.tint.join(',');
    r.clearRect(0, 0, b, b); r.strokeStyle = `rgba(${tint},.9)`; r.lineWidth = 4; r.beginPath(); r.arc(c, c, rr, 0, 7); r.stroke(); r.lineWidth = 3.6 * L.R / 215;
    for (let i = 0; i < NB * 2; i++) {
      const q = v[i < NB ? i : NB * 2 - 1 - i], a = -Math.PI / 2 + (i + 0.5) / NB * Math.PI, r0 = rr + 10, r1 = r0 + 4 + q * L.bar, co = Math.cos(a), si = Math.sin(a);
      r.strokeStyle = `rgba(${tint},${(140 + 115 * q) / 255})`; r.beginPath(); r.moveTo(c + r0 * co, c + r0 * si); r.lineTo(c + r1 * co, c + r1 * si); r.stroke();
    }
    if ('filter' in x) { x.filter = 'blur(6px)'; x.drawImage(this.ring, L.cx - c, L.cy - c); x.filter = 'none'; }
    x.drawImage(this.ring, L.cx - c, L.cy - c);
    this.drawLyrics(x, t);
    if (fade < 1) { x.fillStyle = `rgba(0,0,0,${1 - fade})`; x.fillRect(0, 0, W, H); }
  }
  drawLyrics(x, t) {
    const { W, H, L } = this;
    for (let i = 0; i < this.cues.length; i++) {
      const q = this.cues[i], s = q.s - 0.15; if (s > t) break; const e = this.end(i); if (t >= e) continue;
      const g = this.cueImg(i), al = Math.max(0, Math.min(1, (t - s) / 0.2, (e - t) / 0.2)), ly = this.lyY || (this.hasEn ? L.lyEn : L.ly), y = ly - g.hh / 2;
      x.globalAlpha = al; x.drawImage(g.white, 0, y);
      let done = q.ct?.length ? sungChars(q, t) : Math.max(0, t - s) / (Math.max(0.5, (q.e - q.s) * 0.92)) * g.tot;
      g.rows.forEach((w, n) => {
        const k = Math.min(1, Math.max(0, done / Math.max(1, w.n))); done -= w.n; if (k <= 0) return;
        const X = (W - w.w) / 2, y0 = n ? 20 + g.lh * n : 0, y1 = n === g.rows.length - 1 ? g.hh : 20 + g.lh * (n + 1);
        x.save(); x.beginPath(); x.rect(X - 8, y + y0, w.w * k + (k === 1 ? 16 : 8), y1 - y0); x.clip(); x.drawImage(g.col, 0, y); x.restore();
      });
      if (g.en) x.drawImage(g.en, 0, ly + g.rows.length * g.lh / 2 + (H > W ? 16 : 8));
      x.globalAlpha = 1;
    }
  }
}
