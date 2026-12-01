// 逐字時間：把「每個字什麼時候唱」算出來，有主唱人聲時再照人聲起落修正
import { bare } from './align.mjs?v=3.2';

/** 歌詞切成單位（中文一字、英文一個單字），記住在原句的位置；順序跟 align 的 tokens 一致 */
export function units(text) {
  const out = []; for (const m of text.matchAll(/[㐀-鿿]|[a-z0-9']+|[^\s]/gi)) if (bare(m[0])) out.push({ at: m.index, len: m[0].length });
  return out;
}

/** rms：主唱人聲每 10 毫秒的大小；沒有就傳 null */
export function voice(rms) {
  if (!rms?.length) return null;
  const s = Float32Array.from(rms).sort(), thr = Math.max(1e-4, s[Math.floor(s.length * 0.95)] * 0.06);
  const on = Uint8Array.from(rms, v => v > thr ? 1 : 0);
  // 太短的空隙補起來、太短的雜音拿掉
  const run = (val, max) => { for (let i = 0; i < on.length;) { if (on[i] !== val) { i++; continue; } let k = i; while (k < on.length && on[k] === val) k++; if (k - i <= max && i > 0 && k < on.length) on.fill(1 - val, i, k); i = k; } };
  run(0, 8); run(1, 5);
  return on;
}
const F = t => Math.max(0, Math.round(t * 100));
/** 附近有沒有「從安靜到出聲」的點 */
function onset(on, t, w) {
  const c = F(t); let best = -1;
  for (let i = Math.max(12, c - w); i <= Math.min(on.length - 1, c + w); i++) {
    if (!on[i] || on[i - 1]) continue;
    let quiet = true; for (let k = i - 12; k < i; k++) if (on[k]) { quiet = false; break; }
    if (quiet && (best < 0 || Math.abs(i - c) < Math.abs(best - c))) best = i;
  }
  return best < 0 ? null : best / 100;
}
/** 在 [a,b] 裡照「有出聲的時間」平均分成 n 份，回傳 n 個起點 */
function spread(on, a, b, n) {
  const out = [], i0 = F(a), i1 = Math.max(i0 + 1, F(b)); let tot = 0;
  if (on) for (let i = i0; i < i1 && i < on.length; i++) tot += on[i];
  if (!on || tot < (i1 - i0) * 0.25 || tot < n * 4) { for (let k = 0; k < n; k++) out.push(a + (b - a) * k / n); return out; }
  let acc = 0, k = 0;
  for (let i = i0; i < i1 && k < n; i++) { const v = on[i] || 0; if (v) { while (k < n && acc >= tot * k / n) { out.push(i / 100); k++; } acc++; } }
  while (out.length < n) out.push(b - 0.05);
  return out;
}

/** cue.tk：align 給的每個單位 [起,訖] 或 null → cue.ct：每個單位 [起,訖] */
export function charTimes(cue, next, on) {
  const n = units(cue.text).length; if (!n) return null;
  let st = null;
  const tk = cue.tk?.length === n ? cue.tk : null;
  if (tk && tk.filter(Boolean).length >= Math.max(1, n * 0.4)) {
    st = tk.map(v => v ? v[0] : null);
    // 時間倒退的點不可信
    let last = -1; for (let i = 0; i < n; i++) if (st[i] !== null) { if (st[i] < last + 0.03) st[i] = null; else last = st[i]; }
    if (st[0] === null) { const j = st.findIndex(v => v !== null); st[0] = Math.max(0, Math.min(st[j] - 0.12 * j, Math.max(cue.s, st[j] - 0.4 * j))); }
    for (let i = 0; i < n;) {
      if (st[i] !== null) { i++; continue; }
      let k = i; while (k < n && st[k] === null) k++;
      const a = st[i - 1], b = k < n ? st[k] : Math.max(cue.e, a + 0.2 * (k - i + 1));
      const p = spread(on, a, b, k - i + 1); for (let q = i; q < k; q++) st[q] = p[q - i + 1];
      i = k;
    }
  } else st = spread(on, cue.s, Math.max(cue.e, cue.s + 0.3), n);
  if (on) {
    // 句子開頭、或中間換氣之後的字，對齊到真正出聲的地方
    for (let i = 0; i < n; i++) {
      if (i && st[i] - st[i - 1] < 0.3) continue;
      const o = onset(on, st[i], i ? 30 : 50);
      if (o !== null && (i === 0 || o > st[i - 1] + 0.08) && (i === n - 1 || o < st[i + 1] - 0.03)) st[i] = o;
    }
  }
  for (let i = 1; i < n; i++) if (st[i] < st[i - 1] + 0.04) st[i] = st[i - 1] + 0.04;
  const cap = next ? Math.max(st[n - 1] + 0.12, next.s - 0.04) : st[n - 1] + 8, ct = [];
  for (let i = 0; i < n; i++) {
    let e = i < n - 1 ? st[i + 1] : Math.min(cap, Math.max(tk?.[n - 1]?.[1] || 0, cue.e, st[i] + 0.25));
    if (on) {
      let f = F(st[i]) + 12; const lim = i < n - 1 ? F(e) : Math.min(F(cap), F(st[i]) + 800, on.length);
      while (f < lim && on[f]) f++;
      // 唱到沒聲音為止（長音就走慢慢的）；中間換氣的空檔不走
      if (i === n - 1) e = Math.min(cap, Math.max(st[i] + 0.15, f / 100)); else if (f < lim && F(e) - f > 20) e = f / 100;
    }
    ct.push([+st[i].toFixed(2), +Math.max(st[i] + 0.04, e).toFixed(2)]);
  }
  return ct;
}

/** 整首算一次；only=true 只補沒有逐字時間的句子 */
export function fillCt(cues, rms, only) {
  const on = voice(rms);
  cues.forEach((c, i) => {
    if (only && c.ct?.length === units(c.text).length) return;
    c.ct = charTimes(c, cues[i + 1], on); if (!c.ct) return;
    if (c.tk && c.ratio >= 0.5) { c.s = c.ct[0][0]; c.e = Math.max(c.s + 0.3, c.ct[c.ct.length - 1][1]); }
  });
  for (let i = 0; i < cues.length - 1; i++) if (cues[i].e > cues[i + 1].s) cues[i].e = Math.max(cues[i].s + 0.3, cues[i + 1].s - 0.02);
}
/** 改句子時間時，逐字時間跟著伸縮 */
export function retime(c, s, e) {
  if (c.ct) { const k = (e - s) / Math.max(0.05, c.e - c.s); c.ct = c.ct.map(([a, b]) => [+(s + (a - c.s) * k).toFixed(2), +(s + (b - c.s) * k).toFixed(2)]); }
  c.s = s; c.e = e;
}
/** 唱到第幾個單位（含小數） */
export function unitAt(ct, t) {
  let i = 0; while (i < ct.length && t >= ct[i][1]) i++;
  if (i >= ct.length) return ct.length;
  return i + Math.max(0, Math.min(1, (t - ct[i][0]) / Math.max(0.02, ct[i][1] - ct[i][0])));
}

/** 逐字動態歌詞（增強型 LRC）：[行時間]<字時間>字<字時間>字…<句尾時間> */
export function makeLrcWords(cues, title, artist) {
  const p2 = n => String(n).padStart(2, '0'), ts = t => { const c = Math.max(0, Math.round(t * 100)); return `${p2(Math.floor(c / 6000))}:${p2(Math.floor(c / 100) % 60)}.${p2(c % 100)}`; };
  const out = [`[ti:${title}]`]; if (artist) out.push(`[ar:${artist}]`);
  cues.forEach((c, i) => {
    if (!c.text) return;
    const us = units(c.text), ct = c.ct || []; let t = 0; const up = v => (t = Math.max(t, v));   // 時間只能往後走
    if (us.length && us.length === ct.length) out.push(`[${ts(ct[0][0])}]` + us.map((u, k) => `<${ts(up(ct[k][0]))}>` + c.text.slice(k ? u.at : 0, us[k + 1] ? us[k + 1].at : undefined).replace(/[<>]/g, '')).join('') + `<${ts(up(ct[ct.length - 1][1]))}>`);
    else out.push(`[${ts(c.s)}]${c.text}`);
    const e = Math.max(t, c.e); if (!cues[i + 1] || cues[i + 1].s - e > 5) out.push(`[${ts(e)}]`);
  });
  return out.join('\r\n') + '\r\n';
}
