// 字型（KTV 和歌詞影片共用）：只放授權可以公開轉放的；其他的由使用者自己加檔案（存在瀏覽器，不會上傳）
// w：字重；fat：字太細的，多描一圈讓它變粗；miss：常用 5401 字裡缺幾個（會用別的字型補）
export const BASE = '"MV Zen","MV Jason","Microsoft JhengHei","PingFang TC",sans-serif';
export const GROUPS = [['all', '全部'], ['std', '標準'], ['thin', '細筆手寫'], ['bold', '粗筆手寫'], ['brush', '毛筆書法'], ['fun', '特殊'], ['mine', '我的字型']];
const f = (id, name, g, file, w = 400, fat = 0, miss = 0) => ({ id, name, g, file, w, fat, miss });
export const FONTS = [
  f('round', '圓體（標準 KTV）', 'std', 'ChironGoRoundTC-KTV', 800), f('black', '黑體（粗）', 'std', 'NotoSansTC-KTV', 900), f('song', '明體（粗）', 'std', 'NotoSerifTC-KTV', 900, 0.012),
  f('kai', '楷體', 'std', 'LXGWWenKaiTC-KTV', 700, 0.03), f('fen', '粉圓體（可愛）', 'std', 'Huninn-KTV', 400, 0.045), f('narrow', '窄體（復古招牌）', 'std', 'WDXLLubrifontTC-KTV', 400, 0.008),
  f('mantou', '饅頭黑體（超粗）', 'std', 'x-mantou'), f('then', '宇文天穹', 'std', 'x-then', 400, 0.012),
  f('hand', '手寫字（原本的）', 'thin', null, 400, 0.045), f('yan', '芫荽體（硬筆字）', 'thin', 'Iansui-KTV', 400, 0.045),
  f('chenyu', '辰宇落雁體', 'thin', 'x-chenyu', 400, 0.035), f('z851', '851 手寫體', 'thin', 'x-z851', 400, 0.035), f('peak', '隨峰體', 'thin', 'x-peak', 400, 0.03), f('cef', '快去寫作業', 'thin', 'x-cef', 400, 0.035),
  f('yozai', '悠哉字體', 'thin', 'x-yozai', 400, 0.03), f('naikai', '內海字體', 'thin', 'x-naikai', 400, 0.02), f('kurewa', '苦累蛙圓體', 'thin', 'x-kurewa', 400, 0.02),
  f('jason1', '清松手寫體 1', 'thin', 'x-jason1', 400, 0.03), f('jason5', '清松手寫體 5', 'thin', 'x-jason5', 400, 0.03), f('jason6', '清松手寫體 6', 'thin', 'x-jason6', 400, 0.03), f('jason7', '清松手寫體 7', 'thin', 'x-jason7', 400, 0.035),
  f('nani', '何某手寫體', 'bold', 'x-nani', 400, 0.008), f('popg', '大波浪圓體', 'bold', 'x-popg', 400, 0.012), f('tanugo', 'Tanugo 黑體', 'bold', 'x-tanugo', 400, 0.015), f('tanugor', 'Tanugo 圓體', 'bold', 'x-tanugor', 400, 0.015),
  f('yusei', '油性麥克筆', 'bold', 'x-yusei', 400, 0.012), f('mkpop', '851 麥克 pop', 'bold', 'x-mkpop', 400, 0.02), f('marker', '霞鶩漫黑（麥克筆）', 'bold', 'LXGWMarkerGothic-KTV', 400, 0.03),
  f('jason3', '清松手寫體 3', 'bold', 'x-jason3', 400, 0.015), f('jason4', '清松手寫體 4', 'bold', 'x-jason4', 400, 0.015),
  f('chalk', '粉筆體', 'fun', 'x-chalk', 400, 0.012), f('chalks', '粉筆字 S', 'fun', 'x-chalks', 400, 0.012), f('glitchs', '故障風黑體', 'fun', 'x-glitchs'), f('glitchm', '故障風明體', 'fun', 'x-glitchm'), f('daoist', '道源符體（看不懂的符）', 'fun', 'x-daoist', 400, 0.01),
  // 2026-12-08 新增（Google Fonts／GitHub，都是 OFL）
  f('cactus', '仙人掌明體（古典印刷）', 'std', 'x-cactus'), f('choco', '巧克力古典黑', 'std', 'x-choco'), f('sungthin', '昭源宋體（細、優雅）', 'std', 'x-sungthin'), f('heithin', '昭源黑體（細、簡約）', 'std', 'x-heithin'), f('kiwi', '奇異果圓明體', 'std', 'x-kiwi'),
  f('klee', '教科書鋼筆字', 'thin', 'x-klee'), f('hachi', '八丸可愛圓字', 'thin', 'x-hachi', 400, 0.015),
  f('mochiy', '麻糬泡泡粗圓', 'bold', 'x-mochiy'), f('rock', '搖滾粗圓體', 'bold', 'x-rock'),
  f('yujimai', '佑字舞（毛筆行書）', 'brush', 'x-yujimai'), f('yujiboku', '佑字墨（粗毛筆）', 'brush', 'x-yujiboku'), f('yujisyuku', '佑字肅（毛筆楷書）', 'brush', 'x-yujisyuku'), f('potta', '毛筆 pop', 'brush', 'x-potta'),
  f('cubic', '俐方體 11 號（像素遊戲）', 'fun', 'x-cubic'), f('dotgo', '點陣字（老電腦）', 'fun', 'x-dotgo'), f('rampart', '立體積木字', 'fun', 'x-rampart'), f('dela', '超粗海報黑', 'fun', 'x-dela'),
  f('reggae', '雷鬼粗獷體', 'fun', 'x-reggae'), f('stick', '火柴棒字', 'fun', 'x-stick'), f('decol', '華麗裝飾明體', 'fun', 'x-decol'), f('antique', '古書木刻體', 'fun', 'x-antique'),
];
const MISS = { kiwi: 882, klee: 613, hachi: 932, mochiy: 122, rock: 905, potta: 989, yujimai: 882, yujiboku: 882, yujisyuku: 882, dotgo: 905, rampart: 905, dela: 644, reggae: 905, stick: 905, decol: 905, antique: 932, chenyu: 46, jason1: 172, jason3: 14, jason4: 468, jason5: 11, nani: 16, popg: 48, glitchs: 122, glitchm: 122, mantou: 87, mkpop: 150, tanugo: 929, tanugor: 929, yusei: 930, chalk: 614, chalks: 906 };   // 由轉檔時算好的缺字數填入
// 缺的字用最像的字型補（日文字型常沒有「你」「妳」）
const FB = { kiwi: 'fen', klee: 'yan', hachi: 'kurewa', mochiy: 'popg', rock: 'popg', yujimai: 'kai', yujiboku: 'kai', yujisyuku: 'kai', potta: 'marker', dotgo: 'cubic', rampart: 'black', dela: 'mantou', reggae: 'mantou', stick: 'narrow', decol: 'song', antique: 'cactus', tanugo: 'marker', tanugor: 'marker', yusei: 'marker', chalk: 'kai', chalks: 'marker', mkpop: 'yan', jason1: 'jason6', jason4: 'popg', chenyu: 'jason5', glitchs: 'black', glitchm: 'song', mantou: 'black' };
for (const x of FONTS) { x.miss = MISS[x.id] || 0; x.fb = FB[x.id] || (x.file ? 'fen' : ''); }

// ---------- 使用者自己的字型 ----------
export const MINE = [];
const db = () => new Promise((ok, no) => { const r = indexedDB.open('mv', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function store(mode, fn) { const d = await db(); try { return await new Promise((ok, no) => { const r = fn(d.transaction('kv', mode).objectStore('kv')); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); } finally { d.close(); } }
let mineP;
export const loadMine = () => mineP ||= (async () => { try { const l = await store('readonly', s => s.get('fonts')) || []; MINE.length = 0; for (const m of l) MINE.push({ ...f(m.id, m.name, 'mine', null, 400, 0), mine: true, fb: 'fen' }); } catch { } })();
export async function addMine(file) {
  const buf = await file.arrayBuffer(), name = file.name.replace(/\.[^.]+$/, '').slice(0, 30), id = 'u' + Date.now().toString(36) + Math.floor(Math.random() * 1e4);
  await new FontFace('probe', buf.slice(0)).load();   // 讀不到會直接丟錯
  const l = await store('readonly', s => s.get('fonts')) || []; l.push({ id, name }); await store('readwrite', s => s.put(new Blob([buf]), 'font.' + id)); await store('readwrite', s => s.put(l, 'fonts'));
  MINE.push({ ...f(id, name, 'mine', null), mine: true, fb: 'fen' }); return id;
}
export async function delMine(id) {
  const l = (await store('readonly', s => s.get('fonts')) || []).filter(m => m.id !== id); await store('readwrite', s => s.put(l, 'fonts')); await store('readwrite', s => s.delete('font.' + id));
  const i = MINE.findIndex(m => m.id === id); if (i >= 0) MINE.splice(i, 1); loaded.delete(id);
}
export const allFonts = () => [...FONTS, ...MINE];
export const fontOf = id => allFonts().find(x => x.id === id) || FONTS[0];
export const family = x => x.file || x.mine ? `"KTV ${x.id}",${x.fb && x.fb !== x.id ? `"KTV ${x.fb}",` : ''}"Microsoft JhengHei","PingFang TC",sans-serif` : BASE;
export const css = (x, size) => `${x.w} ${size}px ${family(x)}`;
const loaded = new Map();
/** 只載入用到的字型（一套約 1～3 MB） */
export async function loadKtvFonts(base, ids) {
  await loadMine();
  return Promise.all([...new Set(ids.map(fontOf).flatMap(x => x.miss > 0 || x.mine ? [x, fontOf(x.fb)] : [x]))].filter(x => x.file || x.mine).map(x => {
    if (!loaded.has(x.id)) loaded.set(x.id, (async () => {
      const src = x.mine ? await (await store('readonly', s => s.get('font.' + x.id))).arrayBuffer() : `url(${new URL(`fonts/${x.file}.woff2`, base)})`;
      const ff = new FontFace('KTV ' + x.id, src, x.mine ? {} : { weight: String(x.w) }); await ff.load(); (self.fonts || document.fonts).add(ff);
    })().catch(() => { loaded.delete(x.id); throw new Error(x.mine ? `自己加的字型「${x.name}」讀不到，請刪掉再加一次` : `字型「${x.name}」下載失敗，請確認網路再試一次`); }));
    return loaded.get(x.id);
  }));
}
