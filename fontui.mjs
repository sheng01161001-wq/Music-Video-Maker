// 選字型的視窗：每一款都直接用那個字體顯示，點了就選
import { GROUPS, allFonts, fontOf, family, loadKtvFonts, loadMine, addMine, delMine } from './fonts.mjs?v=4.1';
import { loadFonts } from './draw.mjs?v=4.1';
const $ = id => document.getElementById(id), BASEURL = import.meta.url, SAMPLE = '聽見你的聲音';
const pv = new Map();
/** 小預覽檔（一款約十幾 KB，只有範例那幾個字） */
function loadPv(x) {
  if (x.mine) return loadKtvFonts(BASEURL, [x.id]).then(() => `"KTV ${x.id}"`);
  if (!pv.has(x.id)) pv.set(x.id, (async () => { const n = 'PV ' + x.id, ff = new FontFace(n, `url(${new URL(`fonts/pv/${x.id}.woff2`, BASEURL)})`); await ff.load(); document.fonts.add(ff); if (x.miss > 60 && x.fb !== x.id) return `"${n}",${await loadPv(fontOf(x.fb)) || 'sans-serif'}`; return `"${n}"`; })().catch(() => { pv.delete(x.id); return null; }));
  return pv.get(x.id);
}
/** slots：[{ id: 下拉選單 id, name, sample() }]；onPick：選好了 */
export function fontUI(slots, onPick, label) {
  let cur = slots[0], grp = 'all', seq = 0;
  const value = s => $(s.id).value, btns = new Map();
  const ro = async b => { const s = btns.get(b), x = fontOf(value(s)); const t = document.createElement('i'); t.textContent = '聽見你'; b.replaceChildren(t, x.name.replace(/（.*/, '')); const n = await loadPv(x).catch(() => null); t.style.fontFamily = n ? `${n},sans-serif` : ''; };
  for (const b of document.querySelectorAll('[data-font]')) { const s = slots.find(q => q.id === b.dataset.font); btns.set(b, s); b.onclick = () => open(s); }
  const refresh = () => { for (const b of btns.keys()) ro(b); };
  async function big() {
    const me = ++seq, x = fontOf(value(cur)), el = $('fBig'); $('fName').textContent = x.name; el.textContent = cur.sample(); $('fState').textContent = '字型下載中…';
    try { if (!x.file && !x.mine) await loadFonts(BASEURL); else await loadKtvFonts(BASEURL, [x.id]); } catch (e) { if (me === seq) $('fState').textContent = '⚠ ' + e.message; return; }
    if (me !== seq) return; el.style.font = `${x.w} 34px ${family(x)}`; el.style.webkitTextStroke = x.fat ? `${(34 * x.fat).toFixed(2)}px currentColor` : '';
    $('fState').textContent = x.mine ? '你自己加的字型，只存在這台裝置的瀏覽器' : x.miss > 60 ? `常用字少 ${x.miss} 個，缺的字會用「${fontOf(x.fb).name.replace(/（.*/, '')}」補` : '';
  }
  function list() {
    const box = $('fList'); box.replaceChildren();
    for (const x of allFonts().filter(x => grp === 'all' || x.g === grp)) {
      const c = document.createElement('div'), b = document.createElement('button'), t = document.createElement('b'), n = document.createElement('span'); c.className = 'fcard'; b.type = 'button'; b.dataset.id = x.id; t.textContent = SAMPLE; n.textContent = x.name; b.append(t, n); c.append(b);
      b.classList.toggle('on', value(cur) === x.id); t.style.webkitTextStroke = x.fat ? `${(24 * x.fat * 0.7).toFixed(2)}px currentColor` : '';
      loadPv(x).then(f => { t.style.fontFamily = f ? `${f},sans-serif` : ''; }, () => { n.textContent = x.name + '（讀不到）'; });
      b.onclick = () => { const sel = $(cur.id); sel.value = x.id; sel.dispatchEvent(new Event('change')); for (const q of box.querySelectorAll('button[data-id]')) q.classList.toggle('on', q.dataset.id === x.id); big(); refresh(); };
      if (x.mine) { const d = document.createElement('button'); d.type = 'button'; d.className = 'ghost fdel'; d.textContent = '刪掉'; d.onclick = async () => { if (!confirm(`要把「${x.name}」從這個瀏覽器刪掉嗎？`)) return; await delMine(x.id); fill(); for (const s of slots) $(s.id).dispatchEvent(new Event('change')); draw(); }; c.append(d); }
      box.append(c);
    }
    if (!box.children.length) { const p = document.createElement('p'); p.className = 'hint'; p.textContent = '還沒有。按上面的「＋ 加自己的字型檔」選 .ttf、.otf 就會出現在這裡。'; box.append(p); }
  }
  function tabs() {
    const a = $('fTabs'), g = $('fGrp'); a.replaceChildren(); g.replaceChildren();
    for (const s of slots) { const b = document.createElement('button'); b.type = 'button'; b.className = 'ghost'; b.textContent = s.name; b.classList.toggle('on', s === cur); b.onclick = () => { cur = s; draw(); }; a.append(b); }
    for (const [k, n] of GROUPS) { const b = document.createElement('button'); b.type = 'button'; b.className = 'ghost'; b.textContent = n; b.classList.toggle('on', k === grp); b.onclick = () => { grp = k; tabs(); list(); }; g.append(b); }
  }
  const draw = () => { tabs(); list(); big(); refresh(); };
  const open = s => { cur = s; draw(); $('fdlg').showModal(); $('fdlg').scrollTop = 0; };
  /** 選單內容照現有字型重建；選到的字型不見了就換回預設 */
  function fill() {
    for (const s of slots) { const sel = $(s.id), v = sel.dataset.want || sel.value; sel.replaceChildren(...allFonts().map(x => new Option(x.name, x.id))); sel.value = allFonts().some(x => x.id === v) ? v : s.def; delete sel.dataset.want; }
  }
  $('fAdd').onclick = () => $('fFile').click();
  $('fFile').onchange = async e => {
    const fs = [...e.target.files]; e.target.value = ''; let last = null, bad = [];
    for (const f of fs) try { last = await addMine(f); } catch (err) { bad.push(f.name); }
    fill(); if (last) { grp = 'mine'; const sel = $(cur.id); sel.value = last; sel.dispatchEvent(new Event('change')); }
    draw(); if (bad.length) alert('這個字型讀不到：' + bad.join('、') + '\n要 .ttf、.otf、.woff、.woff2；壓縮檔請先解開。檔案太大或空間不夠也會這樣。');
  };
  $('fClose').onclick = () => $('fdlg').close(); $('fdlg').addEventListener('close', onPick);
  const ready = loadMine().then(() => { fill(); refresh(); });
  return { ready, refresh };
}
