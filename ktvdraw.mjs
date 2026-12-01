// KTV 畫面（標準台灣 KTV 樣式）：滿版背景、最下面兩行圓體大字（上行靠左、下行靠右）、
// 白字粗黑邊 → 唱過變深藍字白邊、開口前三個藍點倒數、片頭紅色歌名＋演唱／作詞／作曲
import { canvas, drawLogo, accentOf, edgeOf } from './draw.mjs?v=2.5';
import { units, unitAt } from './ktvtime.mjs?v=2.5';

// KTV 字型（都是 SIL OFL 授權，可公開使用）。fat：字太細的，多描一圈讓它變粗
export const KTV_FONTS = [
  { id: 'round', name: '圓體（標準 KTV）', file: 'ChironGoRoundTC-KTV', w: 800, fat: 0 },
  { id: 'black', name: '黑體（粗）', file: 'NotoSansTC-KTV', w: 900, fat: 0 },
  { id: 'song', name: '明體（粗）', file: 'NotoSerifTC-KTV', w: 900, fat: 0.012 },
  { id: 'kai', name: '楷體', file: 'LXGWWenKaiTC-KTV', w: 700, fat: 0.03 },
  { id: 'fen', name: '粉圓體（可愛）', file: 'Huninn-KTV', w: 400, fat: 0.045 },
  { id: 'yan', name: '芫荽體（硬筆字）', file: 'Iansui-KTV', w: 400, fat: 0.045 },
  { id: 'marker', name: '麥克筆體', file: 'LXGWMarkerGothic-KTV', w: 400, fat: 0.03 },
  { id: 'narrow', name: '窄體（復古招牌）', file: 'WDXLLubrifontTC-KTV', w: 400, fat: 0.008 },
  { id: 'hand', name: '手寫字（歌詞影片那種）', file: null, w: 400, fat: 0.045 },
];
/** 文字顏色預設：kt 歌名、kc 演唱作詞作曲、ku 還沒唱、ks 唱過；lt lu ls 是歌詞影片的 */
export const DEF_COLORS = { kt: '#e3241b', kc: '#f7f7f2', ku: '#f7f7f2', ks: '#1b22e6', kAuto: false, lt: '#ffffff', lu: '#ffffff', ls: '#ffe080', lAuto: true };
const fontOf = id => KTV_FONTS.find(f => f.id === id) || KTV_FONTS[0];
const css = (f, size) => f.file ? `${f.w} ${size}px "KTV ${f.id}","Microsoft JhengHei",sans-serif` : `${size}px "MV Zen","MV Jason","Microsoft JhengHei",sans-serif`;
const loaded = new Map();
/** 只載入用到的字型（一套約 1～3 MB） */
export function loadKtvFonts(base, ids) {
  return Promise.all([...new Set(ids.map(i => fontOf(i)))].filter(f => f.file).map(f => {
    if (!loaded.has(f.id)) loaded.set(f.id, (async () => { const ff = new FontFace('KTV ' + f.id, `url(${new URL(`fonts/${f.file}.woff2`, base)})`, { weight: String(f.w) }); await ff.load(); (self.fonts || document.fonts).add(ff); })().catch(() => { loaded.delete(f.id); throw new Error(`字型「${f.name}」下載失敗，請確認網路再試一次`); }));
    return loaded.get(f.id);
  }));
}

export function makeKtvBg(W, H, { cover, logo, suffix }) {
  const c = canvas(4, 4); c.getContext('2d');
  const accent = accentOf(cover), top = canvas(W, H), tx = top.getContext('2d'); if (logo) drawLogo(tx, W, H, logo, suffix, accent);
  const k = Math.min(1, 1920 / Math.max(cover.width, cover.height)), art = canvas(cover.width * k, cover.height * k), x = art.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cover, 0, 0, art.width, art.height);
  return { bg: c, accent, top, art };
}

/** 太長的句子在空格處拆成兩行（跟真的 KTV 一樣一行約 5～11 字） */
function splitCue(c) {
  const us = units(c.text), n = us.length; if (n !== c.ct.length) return [];
  const one = [{ text: c.text.trim(), ct: c.ct }]; if (n <= 12) return one;
  let best = -1, bd = 1e9;
  for (let i = 2; i <= n - 2; i++) if (/\s/.test(c.text.slice(us[i - 1].at + us[i - 1].len, us[i].at)) && Math.abs(i - n / 2) < bd) { bd = Math.abs(i - n / 2); best = i; }
  if (best < 0) {
    if (n <= 15 || !/[㐀-鿿]/.test(c.text)) return one;
    best = Math.ceil(n / 2);
  }
  const cut = us[best].at;
  return [...splitCue({ text: c.text.slice(0, cut).trimEnd(), ct: c.ct.slice(0, best) }), ...splitCue({ text: c.text.slice(cut), ct: c.ct.slice(best) })];
}

export class KtvScene {
  /** o: {W,H,art,top,accent,cues,total,title,artist,lyricist,composer,colors,titleFont,lyricFont} */
  constructor(o) {
    Object.assign(this, o); this.cache = new Map(); this.tf = fontOf(o.titleFont); this.lf = fontOf(o.lyricFont);
    this.q = o.cues.filter(c => c.text && c.ct?.length).sort((a, b) => a.s - b.s).flatMap(splitCue);
    const C = this.C = { ...DEF_COLORS, ...(o.colors || {}) }, ks = C.kAuto ? `rgb(${o.accent})` : C.ks; this.sung = [ks, edgeOf(ks)];
    // 排版：一段（中間空超過 6 秒算新的一段）從上面那行開始，兩行輪流
    const q = this.q, st = q.map(c => c.ct[0][0]), en = q.map(c => c.ct[c.ct.length - 1][1]); let g0 = 0;
    const R = this.rows = q.map((c, i) => { const head = i === 0 || st[i] - en[i - 1] > 6; if (head) g0 = i; return { i, g: g0, slot: (i - g0) % 2, s: st[i], e: en[i], head: i === g0 }; });
    const nextG = R.map(r => R.findIndex(z => z.g > r.g));
    R.forEach((r, i) => {
      const a = R[r.g], prevEnd = r.g ? R[r.g - 1].e : -9, first = i - r.g < 2;
      r.show = first ? Math.max(prevEnd + 1.5, a.s - 4.5) : Math.min(R[i - 2].e + 0.3, r.s - 0.3);   // 唱完一行，那一行就換成下一句
      r.show = Math.max(0, Math.min(r.show, (first ? a.s : r.s) - 0.3));
    });
    R.forEach((r, i) => {
      const z = R[i + 2], lim = nextG[i] >= 0 ? R[nextG[i]].show : Infinity;
      if (z && z.g === r.g) { r.hide = z.show; return; }
      const last = R[i + 1] && R[i + 1].g === r.g ? R[i + 1].e : r.e;   // 一段最後兩行，唱完一起消失
      r.hide = Math.min(lim, last + 1.2);
    });
  }
  img(r) {
    let g = this.cache.get(r.i); if (g) return g;
    const { W, H } = this, text = this.q[r.i].text, m = canvas(4, 4).getContext('2d'); let fs = H * 0.1;
    const setF = (x, f) => { x.font = css(this.lf, f); x.letterSpacing = `${(f * 0.05).toFixed(1)}px`; };
    setF(m, fs); let w = m.measureText(text).width; const max = W * 0.88; if (w > max) { fs *= max / w; setF(m, fs); w = m.measureText(text).width; }
    const pad = Math.ceil(fs * 0.2), hh = Math.ceil(fs * 1.34 + pad * 2);
    const paint = (fill, edge, lw) => {
      const k = canvas(w + pad * 2, hh), x = k.getContext('2d'); setF(x, fs); x.textBaseline = 'middle'; x.lineJoin = 'round';
      x.save(); x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = fs * 0.04; x.shadowOffsetX = x.shadowOffsetY = fs * 0.025; x.strokeStyle = edge; x.lineWidth = lw; x.strokeText(text, pad, hh / 2); x.restore();
      if (this.lf.fat) { x.strokeStyle = fill; x.lineWidth = fs * this.lf.fat; x.strokeText(text, pad, hh / 2); }
      x.fillStyle = fill; x.fillText(text, pad, hh / 2); return k;
    };
    const px = units(text).map(u => [m.measureText(text.slice(0, u.at)).width, m.measureText(text.slice(0, u.at + u.len)).width]);   // 每個字的左右邊界
    g = { w: w + pad * 2, hh, pad, px, fs, a: paint(this.C.ku, edgeOf(this.C.ku), fs * 0.17), b: paint(this.sung[0], this.sung[1], fs * 0.17) };
    if (this.cache.size > 10) this.cache.delete(this.cache.keys().next().value);
    this.cache.set(r.i, g); return g;
  }
  back(x, t) {   // 滿版背景慢慢移動，像 MV
    const { W, H, art } = this, z = 1.1 + 0.05 * Math.sin(t * 0.07), s = Math.max(W / art.width, H / art.height) * z, w = art.width * s, h = art.height * s;
    x.imageSmoothingQuality = 'high'; x.drawImage(art, (W - w) * (0.5 + 0.4 * Math.sin(t * 0.045)), (H - h) * (0.42 + 0.3 * Math.sin(t * 0.06 + 1)), w, h);
  }
  card(x, t, first) {
    const { W, H } = this, end = Math.min(10, first - 0.3);
    if (end < 2.2) {   // 前奏很短：歌名放左上角
      if (t < 7) { x.globalAlpha = Math.max(0, Math.min(1, t / 0.5, (7 - t) / 0.5)); this.word(x, this.title, W * 0.06, H * 0.1, H * 0.085, this.C.kt, edgeOf(this.C.kt), 'left', W * 0.6); x.globalAlpha = 1; }
      return;
    }
    const a = Math.max(0, Math.min(1, (t - 0.4) / 0.6, (end - t) / 0.6)); if (a <= 0) return;
    x.globalAlpha = a; const rows = [['演唱', this.artist], ['作詞', this.lyricist], ['作曲', this.composer]].filter(r => r[1]);
    this.word(x, this.title, W / 2, H * (rows.length ? 0.4 : 0.48), H * 0.15, this.C.kt, edgeOf(this.C.kt), 'center', W * 0.86);
    const f = H * 0.082; x.font = css(this.tf, f); x.letterSpacing = '0px'; const ww = Math.max(0, ...rows.map(r => x.measureText(`${r[0]}：${r[1]}`).width)), L = Math.max(W * 0.06, (W - ww) / 2);
    rows.forEach((r, i) => this.word(x, `${r[0]}：${r[1]}`, L, H * (0.915 - (rows.length - 1 - i) * 0.105), f, this.C.kc, edgeOf(this.C.kc), 'left', W * 0.88)); x.globalAlpha = 1;
  }
  word(x, s, X, Y, f, fill, edge, al, max) {
    x.textAlign = al; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.letterSpacing = '0px'; x.font = css(this.tf, f); const w = x.measureText(s).width; if (w > max) { f *= max / w; x.font = css(this.tf, f); }
    x.strokeStyle = edge; x.lineWidth = f * 0.17; x.strokeText(s, X, Y); if (this.tf.fat) { x.strokeStyle = fill; x.lineWidth = f * this.tf.fat; x.strokeText(s, X, Y); } x.fillStyle = fill; x.fillText(s, X, Y);
  }
  draw(x, t, fade = 1) {
    const { W, H } = this; this.back(x, t);
    this.card(x, t, this.rows[0]?.show ?? Math.min(12, this.total));
    for (const r of this.rows) {
      if (t < r.show || t >= r.hide) { if (r.show > t) break; continue; }
      const g = this.img(r), side = Math.max(W * 0.06 - g.pad, Math.min(W * 0.135 - g.pad, W - W * 0.06 + g.pad - g.w)), X = r.slot ? W - side - g.w : side, Y = H * (r.slot ? 0.925 : 0.795) - g.hh / 2;
      const ct = this.q[r.i].ct, u = unitAt(ct, t), k = Math.floor(u); let p = 0;
      if (u >= ct.length) p = g.w; else if (u > 0) { const b = g.px[k]; p = g.pad + (b ? b[0] + (b[1] - b[0]) * (u - k) : 0); if (u === k && k > 0) p = g.pad + g.px[k - 1][1]; }
      x.drawImage(g.a, X, Y);
      if (p > 0) { x.save(); x.beginPath(); x.rect(X, Y, p, g.hh); x.clip(); x.drawImage(g.b, X, Y); x.restore(); }
      if (r.head && t < r.s && r.s - r.show > 1.2) {   // 倒數：還剩 3、2、1 秒
        const left = Math.min(3, Math.ceil(r.s - t)), rad = H * 0.021;
        for (let d = 0; d < left; d++) { const cx = X + g.pad + rad * 1.4 + d * rad * 2.9, cy = Y - rad * 0.2; for (const [k2, col] of [[1.22, '#000'], [1.12, '#fff'], [0.82, this.sung[0]]]) { x.beginPath(); x.arc(cx, cy, rad * k2, 0, 7); x.fillStyle = col; x.fill(); } }
      }
    }
    if (this.top) x.drawImage(this.top, 0, 0);
    if (fade < 1) { x.fillStyle = `rgba(0,0,0,${1 - fade})`; x.fillRect(0, 0, W, H); }
  }
}
