// 歌詞整理、簡繁轉換、把「聽到的字＋時間」對到正確歌詞
let Z = { st: {}, ts: {}, sp: {} }, PY = new Map(), maxSp = 1;
export function setTables(zh, pinyin) {
  Z = zh; maxSp = Math.max(1, ...Object.keys(zh.sp).map(k => k.length));
  PY = new Map(); cache.clear();
  for (const [p, chars] of Object.entries(pinyin)) for (const c of chars) { if (!PY.has(c)) PY.set(c, []); PY.get(c).push(p); }
}
export function toTrad(s) {
  let out = '', i = 0;
  outer: while (i < s.length) {
    for (let n = Math.min(maxSp, s.length - i); n > 1; n--) {
      const k = Z.sp[s.slice(i, i + n)];
      if (k) { out += k; i += n; continue outer; }
    }
    out += Z.st[s[i]] || s[i]; i++;
  }
  return out.replace(/裏/g, '裡').replace(/着/g, '著').replace(/纔/g, '才');
}
const PUNCT = /[\s,，。.!！?？、;；:：「」『』《》〈〉“”"'’‘()（）…~～\-—·♪]/g;
export const bare = s => s.replace(PUNCT, '');

/** 切成比對單位：中文一字一個、英文數字一個單字一個 */
export function tokens(s) {
  const t = s.toLowerCase().replace(/[妳祢]/g, '你').replace(/她/g, '他');
  return (t.match(/[㐀-鿿]|[a-z0-9']+|[^\s]/g) || []).filter(x => bare(x)).map(c => Z.ts[c] || c);
}

const SECTION = /^[\[【(（《].*[\]】)）》]$/;
/** 回傳 [{text, section, block}]；段落標記（[Chorus]、【副歌】）不當歌詞，但記下來猜副歌用 */
export function parseLyrics(txt) {
  const out = []; let section = '', block = 0;
  for (const raw of txt.replace(/^﻿/, '').replace(/\r/g, '').split('\n')) {
    let l = raw.trim().replace(/　/g, ' ');
    if (!l) { block++; continue; }
    if (SECTION.test(l)) { if (/^[\[【]/.test(l)) { section = l.slice(1, -1); block++; } continue; }
    if (l.startsWith('#') || /^\*.*\*$/.test(l)) continue;
    if (/^(歌名|曲名|歌手)\s*[:：]/.test(l)) continue;
    l = l.replace(/[\[【][^\]】]*[\]】]/g, '').trim();
    l = l.replace(/[，,]/g, ' ').replace(/\s+/g, ' ').trim().replace(/。$/, '');
    if (!bare(l) || !/[\p{L}\p{N}]/u.test(l)) continue;
    out.push({ text: l, section, block });
  }
  return out;
}

const INI = /^(zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])/;
const loose = p => {            // 近音：捲舌不分、n/l 不分、前後鼻音不分
  const m = p.match(INI), ini = m ? m[1] : '', fin = p.slice(ini.length);
  return [ini.replace('zh', 'z').replace('ch', 'c').replace('sh', 's').replace(/^n$/, 'l'), fin.replace(/ng$/, 'n')];
};
const cache = new Map();
function sim(a, b) {
  if (a === b) return 3;
  const key = a + '|' + b; let v = cache.get(key);
  if (v !== undefined) return v;
  v = -1.2;
  const A = PY.get(a), B = PY.get(b);
  if (A && B) {
    for (const x of A) for (const y of B) {
      if (x === y) { v = Math.max(v, 2.4); continue; }
      const [i1, f1] = loose(x), [i2, f2] = loose(y);
      if (i1 === i2 && f1 === f2) v = Math.max(v, 1.8);
      else if (f1 === f2) v = Math.max(v, 0.5);
      else if (i1 === i2 && i1) v = Math.max(v, -0.2);
    }
  }
  if (cache.size > 2e5) cache.clear();
  cache.set(key, v); return v;
}

/** heard: [{s,e,text}]  lines: [字串] → [{s,e,text,ratio}] */
export function align(heard, lines, total = Infinity) {
  const H = [];
  for (const h of heard) {
    const tk = tokens(h.text), n = tk.length, d = Math.max(0.05, h.e - h.s);
    tk.forEach((c, k) => H.push({ c, s: h.s + d * k / n, e: h.s + d * (k + 1) / n }));
  }
  const L = []; lines.forEach((l, i) => tokens(l).forEach(c => L.push({ c, i })));
  const n = H.length, m = L.length, W = m + 1, G = -0.45;
  const sc = new Float32Array((n + 1) * W), bt = new Uint8Array((n + 1) * W);
  for (let j = 1; j <= m; j++) { sc[j] = sc[j - 1] + G; bt[j] = 2; }
  for (let i = 1; i <= n; i++) {
    sc[i * W] = sc[(i - 1) * W] + G; bt[i * W] = 1;
    for (let j = 1; j <= m; j++) {
      const d = sc[(i - 1) * W + j - 1] + sim(H[i - 1].c, L[j - 1].c);
      const u = sc[(i - 1) * W + j] + G, l = sc[i * W + j - 1] + G;
      let best = d, b = 0;
      if (u > best) { best = u; b = 1; }
      if (l > best) { best = l; b = 2; }
      sc[i * W + j] = best; bt[i * W + j] = b;
    }
  }
  const hit = new Array(m).fill(-1), soft = new Array(m).fill(-1);
  for (let i = n, j = m; i > 0 || j > 0;) {
    const b = bt[i * W + j];
    if (b === 0) {
      if (sim(H[i - 1].c, L[j - 1].c) >= 1.5) hit[j - 1] = i - 1; else soft[j - 1] = i - 1;
      i--; j--;
    } else if (b === 1) i--; else j--;
  }
  const durs = H.map(h => h.e - h.s).sort((a, b) => a - b);
  const avg = Math.min(0.45, Math.max(0.15, durs.length ? durs[durs.length >> 1] : 0.25));
  const rows = lines.map(text => ({ text, s: null, e: null, ratio: 0, idx: [], tk: null }));
  L.forEach((x, j) => rows[x.i].idx.push(j));
  for (const r of rows) {
    let pts = r.idx.filter(j => hit[j] >= 0);
    r.ratio = pts.length / Math.max(1, r.idx.length);
    // 一句裡跟其他字差太遠的孤立點，多半是聽錯，丟掉
    if (pts.length > 1) {
      const est = pts.map(j => H[hit[j]].s - (j - r.idx[0]) * avg), med = [...est].sort((a, b) => a - b)[est.length >> 1];
      const keep = pts.filter((j, k) => Math.abs(est[k] - med) < Math.max(6, r.idx.length * 0.6));
      if (keep.length) pts = keep;
    }
    if (!pts.length) pts = r.idx.filter(j => soft[j] >= 0);
    if (!pts.length || (r.ratio === 0 && pts.length < 2)) { r.ratio = 0; continue; }
    const keepSet = new Set(pts); r.tk = r.idx.map(j => keepSet.has(j) ? [H[hit[j] >= 0 ? hit[j] : soft[j]].s, H[hit[j] >= 0 ? hit[j] : soft[j]].e] : null);
    const at = j => H[hit[j] >= 0 ? hit[j] : soft[j]], a = pts[0], z = pts[pts.length - 1];
    r.s = Math.max(0, at(a).s - (a - r.idx[0]) * avg);
    r.e = at(z).e + (r.idx[r.idx.length - 1] - z) * avg;
  }
  // 時間一定要往後走；沒對到的整段，依字數塞進前後兩句之間
  let last = 0;
  for (const r of rows) if (r.s !== null) {
    if (r.s < last - 1.5) { r.s = r.e = r.tk = null; r.ratio = 0; }
    else { r.s = Math.max(r.s, last); r.e = Math.max(r.e, r.s + 0.4); last = r.s + 0.2; }
  }
  for (let i = 0; i < rows.length;) {
    if (rows[i].s !== null) { i++; continue; }
    let k = i; while (k < rows.length && rows[k].s === null) k++;
    const cnt = rows.slice(i, k).map(r => Math.max(1, r.idx.length)), sum = cnt.reduce((a, b) => a + b, 0);
    const need = sum * avg * 1.2;
    let from = i ? rows[i - 1].e + 0.1 : 0.5, to = k < rows.length ? rows[k].s - 0.1 : Math.min(total, from + need * 1.3);
    if (to - from > need * 2.5) { if (k < rows.length) from = to - need * 1.6; else to = from + need * 1.6; }
    if (to - from < 0.3 * (k - i)) {
      if (i) { rows[i - 1].e = Math.max(rows[i - 1].s + 0.4, rows[i - 1].e - 0.3 * (k - i)); from = rows[i - 1].e; }
      to = Math.max(to, from + 0.3 * (k - i));
    }
    let t = from;
    for (let q = i; q < k; q++) { const d = (to - from) * cnt[q - i] / sum; rows[q].s = t; rows[q].e = t + d * 0.95; t += d; }
    i = k;
  }
  for (let i = 0; i < rows.length - 1; i++) if (rows[i].e > rows[i + 1].s) rows[i].e = Math.max(rows[i].s + 0.3, rows[i + 1].s - 0.02);
  return rows.map(r => ({ s: +r.s.toFixed(3), e: +Math.min(total, r.e).toFixed(3), text: r.text, ratio: r.ratio, tk: r.tk }));
}

/** 沒有歌詞時：把聽到的字切成一句一句 */
export function heardToLines(heard, lang = 'zh') {
  const spaced = lang === 'en' || lang === 'ko', mid = lang === 'en' ? 22 : 7, big = lang === 'en' ? 38 : 16, conv = lang === 'zh' ? toTrad : x => x;
  const out = []; let cur = null;
  for (const h of heard) {
    const t = h.text.trim(); if (!t) continue;
    const gap = cur ? h.s - cur.e : 9, len = cur ? bare(cur.text).length : 0;
    if (!cur || gap > 0.9 || len >= big || (len >= mid && gap > 0.35) || /[，。！？,.!?]$/.test(cur.text)) { cur = { s: h.s, e: h.e, text: t, tk: tokens(t).map((_, k, a) => [h.s + (h.e - h.s) * k / a.length, h.s + (h.e - h.s) * (k + 1) / a.length]) }; out.push(cur); }
    else { cur.text += (spaced ? (/^\s/.test(h.text) ? ' ' : '') : /[a-z0-9]$/i.test(cur.text) && /^[a-z0-9]/i.test(t) ? ' ' : '') + t; cur.e = h.e; tokens(t).forEach((_, k, a) => cur.tk.push([h.s + (h.e - h.s) * k / a.length, h.s + (h.e - h.s) * (k + 1) / a.length])); }
  }
  return out.map(c => ({ ...c, text: conv(c.text).replace(/[，。,.、]+/g, ' ').replace(/\s+/g, ' ').trim(), ratio: 1 }))
    .filter(c => bare(c.text) && !/字幕志[愿願]者|字幕[组組]|李宗盛|訂閱|明鏡/.test(c.text));
}

export function parseSrt(t) {
  const out = [];
  for (const b of t.replace(/^﻿/, '').replace(/\r/g, '').trim().split(/\n\s*\n/)) {
    const L = b.split('\n').filter(x => x.trim());
    for (let k = 0; k < L.length; k++) {
      const m = L[k].match(/(\d+):(\d+):(\d+)[,.](\d+)\s*-->\s*(\d+):(\d+):(\d+)[,.](\d+)/);
      if (m) {
        const g = m.slice(1).map(Number);
        out.push({ s: g[0] * 3600 + g[1] * 60 + g[2] + g[3] / 1000, e: g[4] * 3600 + g[5] * 60 + g[6] + g[7] / 1000, text: L.slice(k + 1).join(' ').trim() }); break;
      }
    }
  }
  const zh = out.filter(c => /[一-鿿]/.test(c.text));
  return (zh.length ? zh : out).sort((a, b) => a.s - b.s);
}
const p2 = (n, w = 2) => String(n).padStart(w, '0');
export function srtTime(t) { const ms = Math.max(0, Math.round(t * 1000)); return `${p2(Math.floor(ms / 3600000))}:${p2(Math.floor(ms / 60000) % 60)}:${p2(Math.floor(ms / 1000) % 60)},${p2(ms % 1000, 3)}`; }
export const makeSrt = (cues, key = 'text') => cues.filter(c => c[key]).map((c, i) => `${i + 1}\n${srtTime(c.s)} --> ${srtTime(c.e)}\n${c[key]}\n`).join('\n');

/** KTV 歌詞檔：間奏超過 5 秒就清掉上一句 */
export function makeLrc(cues, title, artist) {
  const ts = t => { const c = Math.max(0, Math.round(t * 100)); return `[${p2(Math.floor(c / 6000))}:${p2(Math.floor(c / 100) % 60)}.${p2(c % 100)}]`; };
  const out = [`[ti:${title}]`]; if (artist) out.push(`[ar:${artist}]`);
  cues.forEach((c, i) => { if (!c.text) return; out.push(ts(c.s) + c.text); if (!cues[i + 1] || cues[i + 1].s - c.e > 5) out.push(ts(c.e)); });
  return out.join('\r\n') + '\r\n';
}

/** 「中文 | English」一行一句，依序對上去 */
export function attachEnglish(cues, txt) {
  const pairs = txt.replace(/\r/g, '').split('\n').filter(l => /[|｜]/.test(l)).map(l => { const k = l.search(/[|｜]/); return [tokens(l.slice(0, k)).join(''), l.slice(k + 1).trim()]; });
  let j = 0, hit = 0;
  for (const c of cues) {
    const key = tokens(c.text).join('');
    for (let k = j; k < Math.min(pairs.length, j + 4); k++) if (pairs[k][0] === key) { c.en = pairs[k][1]; j = k + 1; hit++; break; }
  }
  return hit;
}

/** 猜副歌：先看段落標記，再找重複最多的一段 → [起, 訖] 行號 */
export function guessChorus(lines, cues) {
  if (!cues.length) return [0, 0];
  const limit = (a, z) => { while (z > a && cues[z].e - cues[a].s > 58) z--; return [a, z]; };
  const isC = s => /chorus|副歌/i.test(s) && !/pre|post|前|後/i.test(s);
  const i = lines.length === cues.length ? lines.findIndex(l => isC(l.section)) : -1;
  if (i >= 0) {
    let k = i; while (k + 1 < lines.length && lines[k + 1].section === lines[i].section && lines[k + 1].block === lines[i].block) k++;
    return limit(i, k);
  }
  const key = cues.map(c => tokens(c.text).join('')), cnt = {}; key.forEach(k => cnt[k] = (cnt[k] || 0) + 1);
  let best = limit(0, Math.min(cues.length - 1, 5)), bs = 0;
  for (let a = 0; a < cues.length; a++) for (let z = a; z < cues.length && cues[z].e - cues[a].s < 45; z++) {
    if (cues[z].e - cues[a].s < 12) continue;
    const s = key.slice(a, z + 1).reduce((x, k) => x + (cnt[k] > 1 ? 1 : -1), 0);
    if (s > bs) { bs = s; best = [a, z]; }
  }
  return best;
}
