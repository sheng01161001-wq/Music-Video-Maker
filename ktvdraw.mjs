// KTV 畫面：封面在上、兩行大歌詞（左上右下輪流），逐字變色、前奏倒數
import { FONT, canvas, drawLogo, accentOf } from './draw.mjs?v=1.3';
import { units, unitAt } from './ktvtime.mjs?v=1.3';

export const KTV_COLORS = { blue: ['#1f6bff', '#ffffff'], pink: ['#ff2f92', '#ffffff'], cover: null };

export function makeKtvBg(W, H, { cover, title, artist, logo, suffix }) {
  const c = canvas(W, H), x = c.getContext('2d'), s = Math.max(W / cover.width, H / cover.height) * 1.1;
  x.filter = 'blur(22px) brightness(.5)'; x.drawImage(cover, (W - cover.width * s) / 2, (H - cover.height * s) / 2, cover.width * s, cover.height * s); x.filter = 'none';
  const k = Math.min(W * 0.8 / cover.width, H * 0.54 / cover.height), w = cover.width * k, h = cover.height * k, X = (W - w) / 2, Y = H * 0.06 + (H * 0.54 - h) / 2;
  x.save(); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 40; x.fillStyle = '#000'; x.beginPath(); x.roundRect(X, Y, w, h, 22); x.fill(); x.restore();
  x.save(); x.beginPath(); x.roundRect(X, Y, w, h, 22); x.clip(); x.imageSmoothingQuality = 'high'; x.drawImage(cover, X, Y, w, h); x.restore();
  const g = x.createLinearGradient(0, H * 0.55, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.62)'); x.fillStyle = g; x.fillRect(0, H * 0.55, W, H * 0.45);
  const accent = accentOf(cover); if (logo) drawLogo(x, W, H, logo, suffix, accent);
  return { bg: c, accent, title, artist };
}

export class KtvScene {
  /** o: {W,H,bg,accent,cues,total,title,artist,color} */
  constructor(o) {
    Object.assign(this, o); this.cache = new Map();
    this.cues = o.cues.filter(c => c.text && c.ct?.length).sort((a, b) => a.s - b.s);
    this.sung = KTV_COLORS[o.color] || [`rgb(${o.accent})`, '#15151d'];
    // 排版：每一段（中間空超過 6 秒算新的一段）從上面那行開始，兩行輪流
    const q = this.cues, st = q.map(c => c.ct[0][0]), en = q.map(c => c.ct[c.ct.length - 1][1]); let g0 = 0;
    this.rows = q.map((c, i) => {
      const head = i === 0 || st[i] - en[i - 1] > 6; if (head) g0 = i;
      return { i, g: g0, slot: (i - g0) % 2, s: st[i], e: en[i], head: i === g0 };
    });
    const R = this.rows;
    R.forEach((r, i) => {
      const a = R[r.g], prevEnd = r.g ? R[r.g - 1].e : -9;
      r.show = i - r.g < 2 ? Math.max(prevEnd + 1.2, a.s - 5) : Math.min(R[i - 2].e + 0.25, r.s - 0.25);
      const start = i - r.g < 2 ? a.s : r.s; r.show = Math.max(0, Math.min(r.show, start - 0.3));
    });
    R.forEach((r, i) => {
      const n = R[i + 2] && R[i + 2].g === r.g ? R[i + 2].show : Infinity, k = R.findIndex(z => z.g > r.g);
      r.hide = Math.min(n, r.e + 1.2, k >= 0 ? R[k].show : Infinity);
      if (n === Infinity) r.hide = Math.max(r.hide, Math.min(r.e + 0.2, k >= 0 ? R[k].show : Infinity));
    });
    // 一段裡的最後兩行，前一行等後一行唱完一起消失比較好看
    R.forEach((r, i) => { const z = R[i + 1]; if (z && z.g === r.g && !(R[i + 2] && R[i + 2].g === r.g)) r.hide = Math.max(r.hide, Math.min(z.e + 0.4, z.hide)); });
  }
  img(r) {
    let g = this.cache.get(r.i); if (g) return g;
    const { W } = this, text = this.cues[r.i].text; let fs = 92; const m = canvas(4, 4).getContext('2d'), setF = (x, f) => { x.font = `${f}px ${FONT}`; x.letterSpacing = '4px'; };
    setF(m, fs); let w = m.measureText(text).width; const max = W - 200; if (w > max) { fs *= max / w; setF(m, fs); w = m.measureText(text).width; }
    const pad = 24, hh = Math.ceil(fs * 1.5 + pad * 2);
    const paint = (fill, edge, lw) => {
      const k = canvas(w + pad * 2, hh), x = k.getContext('2d'); setF(x, fs); x.textBaseline = 'middle'; x.lineJoin = 'round';
      x.save(); x.shadowColor = 'rgba(0,0,0,.7)'; x.shadowBlur = 8; x.shadowOffsetX = x.shadowOffsetY = 3; x.strokeStyle = edge; x.lineWidth = lw; x.strokeText(text, pad, hh / 2); x.restore();
      x.strokeStyle = x.fillStyle = fill; x.lineWidth = 3; x.strokeText(text, pad, hh / 2); x.fillText(text, pad, hh / 2); return k;
    };
    // 每個字的左右邊界
    const px = units(text).map(u => [m.measureText(text.slice(0, u.at)).width, m.measureText(text.slice(0, u.at + u.len)).width]);
    g = { w: w + pad * 2, hh, pad, px, a: paint('#fff', 'rgba(0,0,0,.85)', 12), b: paint(this.sung[0], this.sung[1], 12) };
    if (this.cache.size > 10) this.cache.delete(this.cache.keys().next().value);
    this.cache.set(r.i, g); return g;
  }
  titleW(x) { x.font = `64px ${FONT}`; return x.measureText(this.title).width; }
  draw(x, t, fade = 1) {
    const { W, H } = this; x.drawImage(this.bg, 0, 0, W, H);
    const first = this.rows[0]?.show ?? 6, early = first < 2.8, tEnd = early ? 7 : first - 0.3, ta = Math.max(0, Math.min(1, t / 0.5, (tEnd - t) / 0.5));
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    const txt = (s, X, Y, f, al) => { x.globalAlpha = al; x.font = `${f}px ${FONT}`; x.strokeStyle = 'rgba(0,0,0,.8)'; x.lineWidth = f * 0.12; x.strokeText(s, X, Y); x.fillStyle = '#fff'; x.fillText(s, X, Y); x.globalAlpha = 1; };
    // 前奏很短：歌名改放左上角，才不會跟歌詞疊在一起
    if (ta > 0 && early) { txt(this.title, W * 0.02 + this.titleW(x) / 2, H * 0.09, 64, ta); if (this.artist) { x.font = `40px ${FONT}`; txt('演唱：' + this.artist, W * 0.02 + x.measureText('演唱：' + this.artist).width / 2, H * 0.165, 40, ta); } }
    else if (ta > 0) { txt(this.title, W / 2, H * 0.72, 110, ta); if (this.artist) txt('演唱：' + this.artist, W / 2, H * 0.85, 56, ta); }
    for (const r of this.rows) {
      if (t < r.show || t >= r.hide) { if (r.show > t) break; continue; }
      const g = this.img(r), X = r.slot ? W - 90 - g.w : 90, Y = H * (r.slot ? 0.87 : 0.71) - g.hh / 2, al = Math.max(0, Math.min(1, (t - r.show) / 0.2, (r.hide - t) / 0.15));
      const ct = this.cues[r.i].ct, u = unitAt(ct, t), k = Math.floor(u); let p = 0;
      if (u >= ct.length) p = g.w; else if (u > 0) { const b = g.px[k]; p = g.pad + (b ? b[0] + (b[1] - b[0]) * (u - k) : 0); if (u === k && k > 0) p = g.pad + g.px[k - 1][1]; }
      x.globalAlpha = al; x.drawImage(g.a, X, Y);
      if (p > 0) { x.save(); x.beginPath(); x.rect(X, Y, p, g.hh); x.clip(); x.drawImage(g.b, X, Y); x.restore(); }
      // 倒數圓點：一段開頭前 3 秒
      if (r.head && t < r.s && r.s - r.show > 1.2) {
        const left = Math.ceil(r.s - t);
        for (let d = 0; d < Math.min(3, left); d++) { x.beginPath(); x.arc(X + 50 + d * 52, Y - 6, 16, 0, 7); x.fillStyle = this.sung[0]; x.strokeStyle = '#fff'; x.lineWidth = 5; x.fill(); x.stroke(); }
      }
      x.globalAlpha = 1;
    }
    if (fade < 1) { x.fillStyle = `rgba(0,0,0,${1 - fade})`; x.fillRect(0, 0, W, H); }
  }
}
