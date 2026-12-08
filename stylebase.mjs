// 影片樣式共用的底子
import { NB, FPS } from './audio.mjs?v=4.0';
import { Scene, tf, lf, TFAT, canvas, rgb2hsv, hsv2rgb, darkEdge } from './draw.mjs?v=4.0';

export const rgba = (c, a) => `rgba(${c.map(Math.round)},${a})`;
export const coverFit = (x, img, X, Y, w, h) => { const s = Math.max(w / img.width, h / img.height), a = w / s, b = h / s; x.drawImage(img, (img.width - a) / 2, (img.height - b) / 2, a, b, X, Y, w, h); };
export const shade = (x, W, H, top, bot) => { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, `rgba(0,0,0,${top})`); g.addColorStop(0.45, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${bot})`); x.fillStyle = g; x.fillRect(0, 0, W, H); };
export const deep = (acc, v, s = 0.6) => { const [h] = rgb2hsv(...acc.map(c => c / 255)); return hsv2rgb(h, s, v).map(c => c * 255); };
export function fitText(x, text, size, max, ly) { const fn = ly ? lf : tf; x.font = fn(size); const w = x.measureText(text).width; if (w > max) { size *= max / w; x.font = fn(size); } return size; }

export class Base extends Scene {
  constructor(o) { super(o); this.p = o.H > o.W; this.setup(); }
  setup() { }
  mk(w, h) { const c = canvas(w, h); (this.own ||= []).push(c); return c; }   // 記下來，預覽完可以馬上還記憶體
  light(text, sung) { if (this.cU === '#ffffff') this.cU = text; if (this.cT === '#ffffff') this.cT = text; if (!this.colors?.ls) this.cS = sung; this.cE = text; }   // 淺色底：沒自己選顏色就改深色字
  bands(t) { if (this.spec.length < NB) return this.zero ||= new Float32Array(NB); const f = Math.min(this.spec.length / NB - 1, Math.max(0, Math.floor(t * FPS))) * NB; return this.spec.subarray(f, f + NB); }
  bass(t) { const v = this.bands(t); let m = 0; for (let i = 0; i < 6; i++) m += v[i] / 6; return m || 0; }
  fatText(x, s, X, Y, f) { if (TFAT) { x.lineJoin = 'round'; x.strokeStyle = x.fillStyle; x.lineWidth = f * TFAT * 0.7; x.strokeText(s, X, Y); } x.fillText(s, X, Y); }
  title2(x, X, Y, size, max, align = 'center') {
    x.textAlign = align; x.textBaseline = 'middle'; x.fillStyle = this.cT; const s = fitText(x, this.title, size, max); darkEdge(x, this.title, X, Y, s); this.fatText(x, this.title, X, Y, s);
    if (this.artist) { x.globalAlpha *= 0.75; const f2 = fitText(x, this.artist, Math.min(size * 0.5, Math.max(26, s * 0.75)), max), y2 = Y + Math.max(s, s * 0.6 + f2 * 0.8); darkEdge(x, this.artist, X, y2, f2); this.fatText(x, this.artist, X, y2, f2); x.globalAlpha /= 0.75; }
  }
  draw(x, t, fade = 1) {
    x.drawImage(this.bg, 0, 0, this.W, this.H); x.save(); this.scene(x, t); x.restore();
    if (this.lyrics !== false) this.drawLyrics(x, t);
    this.over?.(x, t); if (this.top) x.drawImage(this.top, 0, 0);
    if (fade < 1) { x.fillStyle = `rgba(0,0,0,${1 - fade})`; x.fillRect(0, 0, this.W, this.H); }
  }
  roundArt(x, X, Y, s, r) { x.save(); x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 40; x.shadowOffsetY = 14; x.fillStyle = '#111'; x.beginPath(); x.roundRect(X, Y, s, s, r); x.fill(); x.restore(); x.save(); x.beginPath(); x.roundRect(X, Y, s, s, r); x.clip(); coverFit(x, this.art, X, Y, s, s); x.restore(); }
}
