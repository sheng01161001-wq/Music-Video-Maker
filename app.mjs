// SONOVIA 聲音與視界（音樂影片產生器）：主流程
import * as AU from './audio.mjs?v=4.5';
import * as AL from './align.mjs?v=4.5';
import { autoCover, loadFonts, setFonts } from './draw.mjs?v=4.5';
import { fillCt, retime } from './ktvtime.mjs?v=4.5';
import { STYLES, makeStyle, makeScene } from './styles.mjs?v=4.5';
import { KtvScene, makeKtvBg, loadKtvFonts, DEF_COLORS } from './ktvdraw.mjs?v=4.5';
import { fontUI } from './fontui.mjs?v=4.5';
import { startBg } from './bg.mjs?v=4.5';
import { writeCopy, translate, basicCopy, ytText, dyText, splitTags, hashLine, YT_HOT, DY_HOT } from './copy.mjs?v=4.5';

const VERSION = '4.5';
const $ = id => document.getElementById(id), LS = localStorage;
$('ver').textContent = 'v' + VERSION;
const S = { tg: 'yt', file: null, cover: null, logo: null, srt: null, audio: null, spec: null, cues: [], lines: [], chorus: [0, 0], busy: false, outs: [], copy: null, copyEd: {}, clips: null, pvTall: false, tap: -1, autoEn: '' };
window.S = S;

// ---------- 小工具 ----------
const bmp = f => createImageBitmap(f);
const log = (t, bad) => { const li = document.createElement('li'); li.textContent = (bad ? '⚠ ' : '✓ ') + t; if (bad) li.className = 'e'; $('log').append(li); };
const prog = (msg, p) => {
  const t = msg + (p != null ? `　${Math.round(p * 100)}%` : ''), bar = document.querySelector('#prog i');
  $('clipProg').textContent = S.busy ? t : ''; $('prog').hidden = false; $('msg').textContent = t; bar.style.width = (p == null ? 100 : p * 100) + '%';
  bar.parentElement.classList.toggle('ind', S.busy && (p == null || p >= 1));   // 算不出百分比的步驟：跑馬燈，不要看起來像做完
  if (S.busy) liveProg(msg, p);
};
// ---------- 狀態列：看得出來是還在跑、比較久、還是可能卡住 ----------
const LV = { on: false };
const clock = ms => mmss(Math.max(0, ms) / 1000);
function alive() { if (!/^(下載|載入)/.test(LV.msg || '')) LV.beat = Date.now(); }   // 背景程式每秒報平安（下載時網路斷了它也會報，不能算）
function liveProg(msg, p) {
  LV.beat = LV.last = Date.now(); const key = msg.replace(/[\d.／]+/g, '');
  if (key !== LV.key || (p ?? 0) < LV.p0) Object.assign(LV, { key, t0: Date.now(), p0: p ?? 0 });
  LV.msg = msg; LV.p = p; liveDraw();
}
function liveDraw() {
  if (!LV.on) return;
  const now = Date.now(), quiet = now - LV.beat, idle = now - LV.last, d = LV.p != null && LV.p < 1 ? LV.p - LV.p0 : 0, el = now - LV.t0, st = quiet > 180000 ? 'bad' : quiet > 15000 || idle > 60000 ? 'slow' : 'ok';
  const eta = d > 0.04 && el > 8000 ? `，這一步約剩 ${clock(el * (1 - LV.p) / d)}` : '';
  $('live').className = st; $('liveMsg').textContent = LV.msg + (LV.p != null && LV.p < 1 ? `　${Math.round(LV.p * 100)}%` : '');
  $('liveSub').textContent = (st === 'ok' ? '🟢 正在跑' : st === 'slow' ? `🟡 ${quiet < 15000 ? '程式有回應，' : ''}這一步比較久（${clock(idle)} 沒有新進度），請再等等` : `🔴 ${clock(quiet)} 沒有動靜，可能卡住了，可以按停止再試一次`) + `　已經 ${clock(now - LV.start)}` + (st === 'ok' ? eta : '') + (LV.away ? `　⚠ 剛才離開畫面 ${clock(LV.away)}，手機那段時間可能沒在做` : '');
  $('liveBar').style.width = (LV.p == null || LV.p >= 1 ? 100 : LV.p * 100) + '%'; $('liveBar').parentElement.classList.toggle('ind', LV.p == null || LV.p >= 1);
  document.title = (st === 'bad' ? '🔴' : '▶') + (LV.p != null && LV.p < 1 ? Math.round(LV.p * 100) + '% ' : ' ') + 'SONOVIA';
}
function liveTick() {
  if (document.hidden) return;
  try { LS.setItem('mv.run', JSON.stringify({ t: Date.now(), msg: LV.msg })); } catch { }
  liveDraw();
}
async function keepAwake() { try { LV.lock = await navigator.wakeLock?.request('screen'); if (!LV.on) keepAwakeEnd(); } catch { } }
function keepAwakeEnd() { LV.lock?.release?.().catch(() => { }); LV.lock = null; }
function liveStart() {
  $('liveGo').hidden = true;
  navigator.locks?.request('mv.run', () => LV.on ? new Promise(r => LV.free = r) : null);
  Object.assign(LV, { on: true, start: Date.now(), t0: Date.now(), beat: Date.now(), last: Date.now(), msg: '準備中', key: '', p: null, p0: 0, away: 0, hid: 0 });
  clearInterval(LV.timer); clearTimeout(LV.hideT); LV.timer = setInterval(liveTick, 1000); $('live').hidden = false; $('liveStop').hidden = false; $('liveX').hidden = true; document.body.classList.add('live'); keepAwake(); liveTick();
}
function liveEnd(kind) {
  LV.on = false; LV.free?.(); LV.free = null; clearInterval(LV.timer); keepAwakeEnd(); try { LS.removeItem('mv.run'); } catch { }
  for (const b of [$('liveBar').parentElement, document.querySelector('#prog .bar')]) b.classList.remove('ind');
  document.title = (kind === 'done' ? '✅ ' : kind === 'fail' ? '⚠ ' : '') + 'SONOVIA 聲音與視界';
  if (kind === 'stop') return liveHide();
  liveNote(kind, $('msg').textContent.replace(/　\d+%$/, ''), `${kind === 'done' ? '✅ 已經做完，不用再等了' : '⚠ 已經停下來了，原因在第 2 區的紅字'}　共花 ${clock(Date.now() - LV.start)}`);
  if (kind === 'done') { navigator.vibrate?.(200); if (!PHONE) LV.hideT = setTimeout(liveHide, 12000); }
}
function liveNote(cls, a, b) { $('live').hidden = false; $('live').className = cls; $('liveMsg').textContent = a; $('liveSub').textContent = b; $('liveBar').style.width = '100%'; $('liveStop').hidden = true; $('liveX').hidden = false; document.body.classList.add('live'); }
function liveHide() { clearTimeout(LV.hideT); $('live').hidden = true; document.body.classList.remove('live'); }
$('liveX').onclick = () => { liveHide(); $('liveGo').hidden = true; }; $('liveStop').onclick = () => { if (confirm('要停止嗎？')) $('btnStop').onclick(); };
document.addEventListener('visibilitychange', () => {
  if (!LV.on) return;
  if (document.hidden) { LV.hid = Date.now(); return; }
  if (LV.hid) { const g = Date.now() - LV.hid; LV.hid = 0; if (PHONE && g > 3000) LV.away += g; LV.beat = LV.last = Date.now(); }   // 離開的時間不算「沒動靜」
  keepAwake(); liveDraw();
});
// 網頁被手機關掉（記憶體不夠）會自己重新整理：回來時說清楚
addEventListener('pagehide', e => { if (!e.persisted) try { LS.removeItem('mv.run'); } catch { } });
const songName = () => $('title').value.trim() || '我的歌';
const safe = s => s.replace(/[\\/:*?"<>|]/g, '_');
const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
// 瀏覽器丟出來的英文錯誤換成看得懂的話
const zh = e => { const m = e?.message || String(e); return /[一-鿿]/.test(m) ? m : /memory|buffer|device|gpu|lost|alloc/i.test(m) ? '顯示卡或記憶體不夠，請關掉其他程式再試一次' : /quota|space/i.test(m) ? '硬碟空間不夠' : /fetch|network|load/i.test(m) ? '網路不穩，請再試一次' : '程式出了狀況，請重新整理網頁再試一次'; };
// 自動看是手機還是電腦；也可以自己指定
const IS_PHONE = navigator.userAgentData?.mobile === true || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const DEV = LS.getItem('mv.device') || 'auto', PHONE = DEV === 'auto' ? IS_PHONE : DEV === 'phone';
const LITE = PHONE || (navigator.deviceMemory || 8) <= 4 || /[?&]lite=1/.test(location.search);   // 手機、記憶體少：全部用小模型
class Stop extends Error { }
const check = () => { if (S.stop) throw new Stop('已停止'); };

// LOGO 記在瀏覽器（IndexedDB）
const idb = () => new Promise((ok, no) => { const r = indexedDB.open('mv', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const kv = async (mode, fn) => { const d = await idb(); return new Promise((ok, no) => { const r = fn(d.transaction('kv', mode).objectStore('kv')); r.onsuccess = () => { ok(r.result); d.close(); }; r.onerror = () => { no(r.error); d.close(); }; }); };
async function setLogo(blob) {
  S.logo = blob ? await bmp(blob) : null; S.logoBlob = blob; S.logoN = blob?.size; $('logoImg').hidden = $('btnLogoX').hidden = !blob;
  if (blob) $('logoImg').src = URL.createObjectURL(blob); else $('logoImg').removeAttribute('src');
  pvDirty(); oldLogo();
}
$('btnLogo').onclick = () => $('logoFile').click();
$('logoFile').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { await setLogo(f); } catch { return log('這張 LOGO 圖讀不到', true); }
  try { await kv('readwrite', s => s.put(f, 'logo')); } catch { log('LOGO 沒辦法記住，下次要再選一次', true); }
};
$('btnLogoX').onclick = () => setLogo(null);   // 沒放就沒有；上次的留著，按「用上次的」才會放
$('btnLogoOld').onclick = async () => { try { const b = await kv('readonly', s => s.get('logo')); if (b) await setLogo(b); } catch { } };
const oldLogo = async () => { let b = null; try { b = await kv('readonly', s => s.get('logo')); } catch { } $('btnLogoOld').hidden = !b || !!S.logo; };
for (const k of ['artist', 'suffix', 'gkey', 'lang', 'ktvMode', 'clipMode', 'lyricist', 'composer', 'vq']) { const v = LS.getItem('mv.' + k); if (v != null) $(k).value = v; $(k).addEventListener('change', () => { LS.setItem('mv.' + k, $(k).value); pvDirty(); }); }
for (const k of ['oYT', 'oDY', 'oCH', 'oKTV', 'oKTVV', 'oHG', 'oLoud', 'oAI', 'oCopy']) { const v = LS.getItem('mv.' + k); if (v != null) $(k).checked = v === '1'; $(k).addEventListener('change', () => LS.setItem('mv.' + k, $(k).checked ? '1' : '0')); }
$('english').addEventListener('change', () => { if (S.cues.length && !S.busy) { english(); showEditor(); edited(); } });
$('ktvMode').addEventListener('change', () => { S.ktv = null; });
$('title').addEventListener('input', () => pvDirty());
// 使用者自己選別的程式的設定檔（例如照片分類的 設定.json），從裡面讀出金鑰
$('btnKey').onclick = () => $('keyFile').click();
$('keyFile').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  let k = ''; const t = f.size < 1e6 ? await readText(f) : '';
  try { const j = JSON.parse(t), n = Object.keys(j).find(n => /gemini.*key|api.?key/i.test(n) && typeof j[n] === 'string' && j[n].trim()); if (n) k = j[n].trim(); } catch { k = /^[\w.\-]{20,200}$/.test(t.trim()) ? t.trim() : ''; }
  if (k) { $('gkey').value = k; LS.setItem('mv.gkey', k); }
  $('keyMsg').textContent = k ? '帶入好了，會記住' : '這個檔案裡沒有找到金鑰';
};
// 裝置：自動判斷＋可自己改；手機第一次用，預設只做比較輕的幾樣
S.pvTall = PHONE; $('device').value = DEV; $('devNow').textContent = PHONE ? '📱 手機模式' : '💻 電腦模式';
$('device').onchange = () => { if (S.busy || (S.cues.length && !confirm('換模式要重新整理網頁，目前丟進來的檔案要再丟一次，確定嗎？'))) { $('device').value = DEV; return; } LS.setItem('mv.device', $('device').value); location.reload(); };
if (LITE && LS.getItem('mv.vq') == null) $('vq').value = '720';
$('vidTip').hidden = !PHONE;
if (PHONE) for (const k of ['oYT', 'oKTVV']) if (LS.getItem('mv.' + k) == null) $(k).checked = false;
// 文字顏色（KTV 和歌詞影片分開），記在瀏覽器
let COL = { ...DEF_COLORS };
try { COL = { ...COL, ...JSON.parse(LS.getItem('mv.colors') || '{}') }; } catch { }
{ const o = LS.getItem('mv.ktvColor'); if (o && !LS.getItem('mv.colors')) { if (o === 'pink') COL.ks = '#e6148c'; if (o === 'cover') COL.kAuto = true; } }   // 舊版的設定
// YouTube 整首、抖音整首、剪輯片段（副歌）各自選樣式和文字顏色（2026-12-08 使用者要求）
const TG = [['yt', 'YouTube 整首', 'oYT'], ['dy', '抖音整首', 'oDY'], ['ch', '剪輯片段（副歌）', 'oCH']], TGN = Object.fromEntries(TG.map(([k, n]) => [k, n]));
const LK = ['lt', 'lu', 'ls', 'lAuto', 'lr', 'lrAuto'], lDef = () => Object.fromEntries(LK.map(k => [k, DEF_COLORS[k]]));
const lFix = () => { COL.L ||= {}; for (const [t] of TG) COL.L[t] = { ...lDef(), ...Object.fromEntries(LK.filter(k => COL[k] !== undefined).map(k => [k, COL[k]])), ...(COL.L[t] || {}) }; };   // 舊版只有一組：三個都先用舊的
lFix();
/** 出片／預覽用的顏色：KTV 的＋這個成品的歌詞影片顏色 */
const colorsNow = (tg = S.tg) => { const l = COL.L[tg] || lDef(); return { ...COL, ...l, ls: l.lAuto ? null : l.ls }; };
function colorUI() {
  for (const k of ['kt', 'kc', 'ku', 'ks']) $('c_' + k).value = COL[k];
  $('c_kAuto').checked = COL.kAuto; $('c_ks').disabled = COL.kAuto;
  for (const [t] of TG) { const l = COL.L[t]; for (const k of ['lt', 'lu', 'ls', 'lr']) $(`c_${t}_${k}`).value = l[k]; for (const k of ['lAuto', 'lrAuto']) $(`c_${t}_${k}`).checked = l[k]; $(`c_${t}_ls`).disabled = l.lAuto; $(`c_${t}_lr`).disabled = l.lrAuto; }
}
const colorSave = () => { LS.setItem('mv.colors', JSON.stringify(COL)); colorUI(); pvDirty(); };
for (const [t, name] of TG) {
  const d = document.createElement('div'); d.className = 'cols'; d.dataset.tg = t;
  d.innerHTML = `<b>${name}</b><label>歌名 <input type="color" id="c_${t}_lt"></label><label>歌詞（還沒唱） <input type="color" id="c_${t}_lu"></label><label>歌詞（唱過） <input type="color" id="c_${t}_ls"></label><label><input type="checkbox" id="c_${t}_lAuto"> 唱過的跟封面配色</label><label>光圈／裝飾 <input type="color" id="c_${t}_lr"></label><label><input type="checkbox" id="c_${t}_lrAuto"> 光圈跟封面配色</label>` + (t === 'yt' ? '' : `<button type="button" class="ghost" data-same="${t}">跟上一個一樣</button>`);
  $('colL').append(d);
  for (const k of ['lt', 'lu', 'ls', 'lr']) $(`c_${t}_${k}`).addEventListener('input', e => { COL.L[t][k] = e.target.value; colorSave(); });
  for (const k of ['lAuto', 'lrAuto']) $(`c_${t}_${k}`).addEventListener('change', e => { COL.L[t][k] = e.target.checked; colorSave(); });
}
for (const b of document.querySelectorAll('[data-same]')) b.onclick = () => { const t = b.dataset.same, vis = TG.filter(([k, , o]) => k !== t && !$(o).closest('label').hidden && $(o).checked).map(([k]) => k), i = TG.findIndex(([k]) => k === t), from = vis.filter(k => TG.findIndex(([q]) => q === k) < i).pop() || vis[0]; if (from) { COL.L[t] = { ...COL.L[from] }; colorSave(); } };
for (const k of ['kt', 'kc', 'ku', 'ks']) $('c_' + k).addEventListener('input', () => { COL[k] = $('c_' + k).value; colorSave(); });
$('c_kAuto').addEventListener('change', () => { COL.kAuto = $('c_kAuto').checked; colorSave(); });
for (const b of document.querySelectorAll('[data-ktvset]')) b.onclick = () => { const [kt, kc, ku, ks] = b.dataset.ktvset.split(','); Object.assign(COL, { kt, kc, ku, ks, kAuto: false }); colorSave(); };
$('btnColReset').onclick = () => { COL = { ...DEF_COLORS }; lFix(); colorSave(); };
colorUI();
// 字型：歌詞影片、KTV 的歌名和歌詞分開選
const fline = () => (S.cues.find(c => c.text)?.text || AL.parseLyrics($('lyrics').value)[0]?.text || '聽見你的聲音 溫柔了歲月');
const SLOTS = [{ id: 'vTF', name: '影片歌名', def: 'hand', sample: () => songName() }, { id: 'vLF', name: '影片歌詞', def: 'hand', sample: fline }, { id: 'ktvTF', name: 'KTV 歌名（含演唱作詞作曲）', def: 'round', sample: () => songName() }, { id: 'ktvLF', name: 'KTV 歌詞', def: 'round', sample: fline }];
for (const s of SLOTS) { $(s.id).dataset.want = LS.getItem('mv.' + s.id) || s.def; $(s.id).addEventListener('change', () => LS.setItem('mv.' + s.id, $(s.id).value)); }
const FU = fontUI(SLOTS, () => useFonts().then(pvDirty, e => log(e.message, true)));
const ktvFonts = async () => { await FU.ready; return loadKtvFonts(import.meta.url, [$('ktvTF').value, $('ktvLF').value]); };
/** 歌詞影片的字型：先下載再套用（預覽和出片前都要叫） */
async function useFonts() { await FU.ready; const a = $('vTF').value, b = $('vLF').value; await loadKtvFonts(import.meta.url, [a, b]); setFonts(a, b); if (S.pvK) await ktvFonts(); }
useFonts().then(pvDirty, () => { });
startBg($('bg'), () => S.busy || S.nogpu, PHONE);   // 背景動畫
// 影片樣式
const STY = {};   // 各成品選的樣式
{ const all = /[?&]styles=all/.test(location.search), list = STYLES.filter(s => s.on || all), ok = v => list.some(s => s.id === v) ? v : null; for (const s of list) $('style').add(new Option(s.name, s.id)); $('styleBox').hidden = true; const old = ok(LS.getItem('mv.style')) || 'ring'; for (const [t] of TG) STY[t] = ok(LS.getItem('mv.style.' + t)) || old; }
// #style 下拉是「現在在選的那個成品」的樣式
$('style').addEventListener('change', () => { STY[S.tg] = $('style').value; LS.setItem('mv.style.' + S.tg, STY[S.tg]); tabsUI(); pvDirty(); });
const vidOn = () => TG.filter(([, , o]) => $(o).checked).map(([t]) => t);
/** 沒勾的成品，它的設定就不顯示 */
function showOpts() {
  const v = vidOn(), any = v.length > 0, kv = $('oKTVV').checked, lab = id => $(id).closest('label');
  if (!v.includes(S.tg)) S.tg = v[0] || 'yt';
  $('style').value = STY[S.tg];
  for (const id of ['vTF', 'vLF', 'vq']) lab(id).hidden = !any;
  lab('clipMode').hidden = !$('oCH').checked;
  for (const id of ['ktvTF', 'ktvLF']) lab(id).hidden = !kv;
  for (const id of ['lyricist', 'composer']) lab(id).hidden = !kv && !$('oCopy').checked;   // 文案的製作團隊也會用到
  lab('ktvMode').hidden = !wantKtv();
  $('stBox').hidden = !any;
  for (const d of $('colL').children) d.hidden = !v.includes(d.dataset.tg);
  for (const b of document.querySelectorAll('[data-same]')) b.hidden = v.filter(t => t !== b.dataset.same).length === 0;
  $('colK1').hidden = $('colK2').hidden = !kv; $('colBox').hidden = !any && !kv;
  $('pvYT').hidden = !$('oYT').checked && !$('oCH').checked; $('pvDY').hidden = !$('oDY').checked && !$('oCH').checked; $('pvK').hidden = !kv;
  if (S.pvK && !kv) { S.pvK = false; dirty = true; }
  if (!S.pvK && S.pvTall && $('pvDY').hidden && !$('pvYT').hidden) { S.pvTall = false; dirty = true; }   // 看的方向沒有要做，就換到有要做的
  if (!S.pvK && !S.pvTall && $('pvYT').hidden && !$('pvDY').hidden) { S.pvTall = true; dirty = true; }
  tabsUI();
}
function tabsUI() {
  const v = vidOn(), box = $('stTabs'); box.replaceChildren(); box.hidden = v.length < 2;
  for (const t of v) { const b = document.createElement('button'); b.type = 'button'; b.className = 'ghost' + (t === S.tg ? ' on' : ''); b.innerHTML = `${TGN[t]}<small>：${$('style').querySelector(`option[value="${STY[t]}"]`)?.text || ''}</small>`; b.onclick = () => pickTg(t); box.append(b); }
  $('stFor').textContent = TGN[S.tg];
}
/** 換到另一個成品來選樣式；橫直跟著那個成品 */
function pickTg(t) { S.tg = t; $('style').value = STY[t]; GAL.tall = t === 'yt' ? false : t === 'dy' ? true : (S.clips?.[0]?.fmt || 'dy') !== 'yt'; galTab(); tabsUI(); galPick(); galDirty(); }
/** 字幕預覽區要用哪個成品的樣式：橫的看 YouTube、直的看抖音，沒勾就看片段 */
const pvTg = () => S.pvTall ? ($('oDY').checked ? 'dy' : 'ch') : ($('oYT').checked ? 'yt' : 'ch');
$('btnHelp').onclick = () => $('help').showModal();

// ---------- 收檔案 ----------
const AUDIO = /\.(wav|mp3|m4a|flac|ogg|aac|opus|mp4|m4v|mov|webm|mkv)$/i, isAudio = f => AUDIO.test(f.name) || /^(audio|video)\//.test(f.type);
const readText = async f => { const b = await f.arrayBuffer(); try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('big5').decode(b); } };
async function take(list) {
  if (S.busy) return alert('正在做影片，等做完再換檔案');
  $('btnGo').disabled = $('btnSub').disabled = $('btnRender').disabled = true;
  const fs = [...list], a = fs.find(f => isAudio(f) && !/\.(mp4|m4v|mov|webm|mkv)$/i.test(f.name)) || fs.find(isAudio);
  if (a) newSong(a);
  for (const f of fs) {
    if (f === a) continue;
    if (isAudio(f)) { log('一次做一首，這個先略過：' + f.name, true); continue; }
    if (/\.srt$/i.test(f.name)) { S.srt = await readText(f); S.srtName = f.name; }
    else if (/\.txt$/i.test(f.name)) { const t = await readText(f); if (/英文/.test(f.name) || t.split('\n').filter(l => /[|｜]/.test(l)).length > 3) { $('english').value = t; S.enName = f.name; } else { $('lyrics').value = t; S.lyName = f.name; } }
    else if (f.type.startsWith('image/') && /logo|標誌|商標/i.test(f.name)) { try { await setLogo(f); } catch { log('這張 LOGO 圖讀不到', true); } }
    else if (f.type.startsWith('image/')) { try { await setCover(f); } catch { log('這張圖讀不到：' + f.name, true); } }
    else log('這種檔案用不到：' + f.name, true);
  }
  if (a && !S.cover) await embedded(a);
  showGot(); pvDirty();
}
/** 換新歌（a＝null 就是把歌拿掉）：上一首的東西全部清掉（LOGO 也是，沒放就沒有） */
function newSong(a) {
  if (S.logo && S.file) setLogo(null); if (LITE) { JOB.song = false; jobSave(); }
  if (S.coverUrl) URL.revokeObjectURL(S.coverUrl);
  Object.assign(S, { file: a, audio: null, spec: null, cues: [], lines: [], cover: null, coverBlob: null, coverUrl: null, resumeId: null, jobFile: null, srt: null, srtName: '', lyName: '', enName: '', copy: null, clips: null, clipsMine: false, ktv: null, ktvBad: '', autoEn: '', heard: null, usedLy: '', copyEd: {} });
  $('title').value = a ? a.name.replace(/\.[^.]+$/, '') : ''; $('lyrics').value = $('english').value = ''; $('s3').hidden = $('sClip').hidden = $('sCopy').hidden = true; relistenState(); clipPlace(false); $('log').replaceChildren(); clearOuts(); stopTap(); $('au').pause(); $('au').removeAttribute('src');
}
async function setCover(b) { const u = URL.createObjectURL(b); try { S.cover = await bmp(b); } catch (e) { URL.revokeObjectURL(u); throw e; } if (S.coverUrl) URL.revokeObjectURL(S.coverUrl); S.coverBlob = b; S.coverN = b.size; S.coverUrl = u; }
// mp3 裡面如果本來就有封面圖，直接拿來用
async function embedded(f) {
  try {
    const { Input, ALL_FORMATS, BlobSource } = await import('./lib/mediabunny.min.mjs?v=4.5');
    const inp = new Input({ formats: ALL_FORMATS, source: new BlobSource(f) }), t = await inp.getMetadataTags(), im = t.images?.[0];
    if (im && S.file === f && !S.cover) await setCover(new Blob([im.data], { type: im.mimeType }));
    inp.dispose?.();
  } catch { }
}
function showGot() {
  const g = $('got'); g.replaceChildren();
  // 每個丟進來的檔案旁邊都有 ✕，丟錯可以拿掉
  const add = (t, img, del) => {
    const s = document.createElement('span'); if (img) { const i = new Image(); i.src = img; s.append(i); } s.append(t);
    if (del) { const x = document.createElement('button'); x.type = 'button'; x.className = 'gx'; x.textContent = '✕'; x.title = '丟錯了，拿掉這個'; x.onclick = () => { if (S.busy) return alert('正在做影片，等做完再拿掉檔案'); del(); showGot(); pvDirty(); }; s.append(x); }
    g.append(s);
  };
  if (S.file) add('🎵 ' + S.file.name, null, () => { if (!S.cues.length || confirm('拿掉這首歌，聽好的字幕和做好的東西都會清掉，確定嗎？')) newSong(null); });
  if (S.cover) add('封面', S.coverUrl, () => { URL.revokeObjectURL(S.coverUrl); Object.assign(S, { cover: null, coverBlob: null, coverN: 0, coverUrl: null }); });
  else if (S.file) add('🖼 沒有封面（會自動畫一張底圖）');
  if (S.srt) add('💬 ' + S.srtName, null, () => { S.srt = null; S.srtName = ''; });
  if (S.lyName && $('lyrics').value.trim()) add('📝 ' + S.lyName, null, () => { $('lyrics').value = ''; S.lyName = ''; });
  if (S.enName && $('english').value.trim()) add('🔤 ' + S.enName, null, () => { $('english').value = ''; S.enName = ''; if (S.cues.length) { S.cues.forEach(c => c.en = ''); showEditor(); edited(); } });
  $('btnGo').disabled = $('btnSub').disabled = $('btnRender').disabled = !S.file;
}
$('lyrics').addEventListener('input', () => { if (S.lyName) { S.lyName = ''; showGot(); } });
$('english').addEventListener('input', () => { if (S.enName) { S.enName = ''; showGot(); } });
$('files').onchange = e => { const l = [...e.target.files]; e.target.value = ''; take(l); };
for (const ev of ['dragover', 'drop', 'dragleave']) document.addEventListener(ev, e => { if (!e.dataTransfer?.types.includes('Files')) return; e.preventDefault(); $('drop').classList.toggle('on', ev === 'dragover'); if (ev === 'drop' && e.dataTransfer.files.length) take(e.dataTransfer.files); });

// ---------- 聽歌 ----------
let asr = null, seq = 0;
function asrAsk(y, opt) {
  check();
  if (!asr) {
    asr = new Worker(new URL('./asr.worker.mjs?v=' + VERSION, import.meta.url), { type: 'module' });
    asr.jobs = new Map();
    asr.onmessage = ({ data: d }) => {
      if (d.load != null) prog(`${d.dl ? '下載語音辨識檔（只有第一次）' : d.load >= d.size ? '啟動語音辨識，約一分鐘 ' : '載入語音辨識檔 '}${(d.load / 1e6).toFixed(0)}／${(d.size / 1e6).toFixed(0)} MB`, d.size ? d.load / d.size : 0);
      else if (d.slow) log('這台電腦沒有可用的顯示卡加速，聽歌會比較慢', true);
      else if (d.alive) alive();
      else if (d.asr != null) prog('正在聽歌、對字幕時間', d.asr);
      else if (d.again) {   // 手機第一次下載完：換一個乾淨的背景程式再載入，比較不會被關掉
        const j = asr.jobs.get(d.id); asr.jobs.delete(d.id); const left = [...asr.jobs.values()]; asr.terminate(); asr = null; left.forEach(k => { try { asrAsk(k.y, { ...k.opt, again: 1 }).then(k.ok, k.no); } catch (e) { k.no(e); } }); prog('語音辨識檔下載好了，重新啟動', 0);
        if (j) setTimeout(() => { try { asrAsk(j.y, { ...j.opt, again: 1 }).then(j.ok, j.no); } catch (e) { j.no(e); } }, 1500);
      }
      else if (d.id) { const j = asr.jobs.get(d.id); asr.jobs.delete(d.id); d.error ? j?.no(new Error(d.error)) : j?.ok(d.heard); }
    };
    asr.onerror = e => { const m = new Error('語音辨識開不起來，請確認網路正常再試一次' + (e.message ? `（${e.message}）` : '')); asr?.jobs.forEach(j => j.no(m)); killAsr(); };
  }
  return new Promise((ok, no) => { const id = ++seq; asr.jobs.set(id, { ok, no, y, opt }); const c = y.slice(); asr.postMessage({ id, y: c, lang: $('lang').value, lite: LITE, lv: LITE ? +LS.getItem('mv.lv') || 0 : 0, nogpu: S.nogpu, ...opt }, [c.buffer]); });
}
function killAsr() { if (asr) { asr.terminate(); asr.jobs.forEach(j => j.no(new Stop('已停止'))); asr = null; } }

/** 手機：切成一段一段聽（在安靜的地方切），每段聽完就存起來；網頁被關掉也能從那段接著聽 */
async function listenParts(y) {
  const n = y.length, key = [songName(), Math.round(n / 16000), $('lang').value, S.ktv ? 'k' : ''].join('|'); let at = 0, all = [];
  try { const o = JSON.parse(LS.getItem('mv.asr') || 'null'); if (o?.key === key) { at = o.at; all = o.all; log(`從上次聽到的地方（${mmss(at / 16000)}）接著聽`); } } catch { }
  while (at < n - 1600) {
    check(); let end = Math.min(n, at + 28 * 16000);
    if (end < n) { let best = Infinity, bi = end; for (let p = at + 20 * 16000; p + 3200 <= end; p += 1600) { let s = 0; for (let i = p; i < p + 3200; i += 4) s += y[i] * y[i]; if (s < best) { best = s; bi = p + 1600; } } end = bi; }
    prog('正在聽歌、對字幕時間', at / n); all.push(...await asrAsk(y.subarray(at, end), { off: at / 16000 })); at = end;
    try { LS.setItem('mv.asr', JSON.stringify({ key, at, all })); } catch { }
  }
  LS.removeItem('mv.asr'); LS.removeItem('mv.lvN'); return all;
}
async function listen(lines, base) {
  const y = S.ktv?.y16 || S.audio.y16, dur = y.length / 16000;
  prog('準備語音辨識', 0);
  let heard = base || await (LITE ? listenParts(y) : asrAsk(y, { long: true })); check(); S.heard = heard; S.heardLang = $('lang').value;
  const y2 = S.ktv ? S.audio.y16 : y;   // 合唱、喊口號常被當和聲拿掉，補聽第二輪改聽原曲
  const cut = (a, b, r) => asrAsk((r === 1 ? y2 : y).subarray(Math.floor(a * 16000), Math.floor(b * 16000)), { off: a });
  if (lines.length) {
    // 沒對到的段落，換幾種切法再聽一次，有比較好才採用
    const tk = lines.map(l => AL.tokens(l).length), score = r => r.reduce((s, x, i) => s + x.ratio * tk[i], 0);
    let rows = AL.align(heard, lines, dur), best = score(rows); const tried = new Set();
    for (let round = 0; round < 3; round++) {
      const spans = [];
      for (let i = 0; i < rows.length; i++) {
        if (rows[i].ratio >= 0.5) continue;
        let k = i; while (k + 1 < rows.length && (rows[k + 1].ratio < 0.5 || (rows[k + 2] && rows[k + 2].ratio < 0.5))) k++;
        spans.push([i ? rows[i - 1].e - 0.5 : 0, k + 1 < rows.length ? rows[k + 1].s + 2 : dur]); i = k;
      }
      const wins = [];
      for (const [a, b] of spans) for (let t = Math.max(0, a); t < b - 1; t += 22) wins.push([[t, t + 28], [Math.max(0, t - 5), t + 24], [t + 6, t + 30]][round]);
            for (let w = 0; w < wins.length; w++) {
        check(); let [a, b] = wins[w]; b = Math.min(dur, b); if (b - a < 2) continue;
        const key = `${S.ktv && round === 1 ? 'm' : ''}${a.toFixed(0)}-${b.toFixed(0)}`; if (tried.has(key)) continue; tried.add(key);
        prog(`補聽沒聽清楚的地方（第 ${round + 1} 輪）`, w / wins.length);
        const add = await cut(a, b, round); if (!add.length) continue;
        // 三種換法都試：整窗換、只換這窗聽到內容的範圍、只補空白處
        const f = add[0].s, l = add[add.length - 1].e;
        const cands = [[a, b], [f, l]].map(([p, q]) => [...heard.filter(h => (h.s + h.e) / 2 < p), ...add, ...heard.filter(h => (h.s + h.e) / 2 > q)]);
        const free = add.filter(x => !heard.some(h => Math.min(h.e, x.e) - Math.max(h.s, x.s) > 0.1)); if (free.length) cands.push([...heard, ...free]);
        for (const c of cands) { c.sort((p, q) => p.s - q.s); const r = AL.align(c, lines, dur), s = score(r); if (s > best + 1) { best = s; heard = c; rows = r; } }
      }
      const left = rows.filter(r => r.ratio < 0.5).length; if (!left || (left < 3 && round === 1)) break;   // 剩一兩句就不再花時間
    }
  }
  S.heard = heard;
  return heard;
}

// ---------- 主流程 ----------
const subKey = () => `mv.sub.${songName()}.${Math.round(S.audio.dur)}`;
function saveCues() {
  if (!S.audio || !S.cues.length) return;
  try { LS.setItem(subKey(), JSON.stringify({ t: Date.now(), ly: S.usedLy, lang: $('lang').value, cues: S.cues, chorus: S.chorus, clips: S.clipsMine ? S.clips : null })); } catch {
    Object.keys(LS).filter(k => k.startsWith('mv.sub.')).sort((a, b) => (JSON.parse(LS[a]).t || 0) - (JSON.parse(LS[b]).t || 0)).slice(0, 10).forEach(k => LS.removeItem(k));
    try { LS.setItem(subKey(), JSON.stringify({ t: Date.now(), ly: S.usedLy, lang: $('lang').value, cues: S.cues, chorus: S.chorus, clips: S.clipsMine ? S.clips : null })); } catch { }
  }
}
/** 手機：聽歌、去人聲時先把原始聲音（約 80 MB）放到磁碟，要用再拿回來 */
function park() { const a = S.audio; if (!LITE || !a?.L) return; a.disk ||= new Blob([AU.toI16(a.L), AU.toI16(a.R)]); a.L = a.R = null; }
async function pcm() {
  const a = S.audio; if (a.L) return a;
  const d = new Int16Array(await a.disk.arrayBuffer()), n = d.length / 2, f = s => { const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = d[s + i] / 32767; return o; };
  a.L = f(0); a.R = f(n); return a;
}
async function prepare() {
  if (!S.audio) {
    const vid = /\.(mp4|m4v|mov|webm|mkv)$/i.test(S.file.name); prog(vid ? '拆出影片裡的聲音' : '讀取音檔', vid ? 0 : null);
    let a; try { a = await AU.decode(S.file, q => prog('拆出影片裡的聲音', q)); } catch (e) { throw new Error(/[\u4e00-\u9fff]/.test(e?.message) ? e.message : '這個檔案讀不到，請換成 mp3、wav 或 mp4'); }
    if (a.dur < 3) throw new Error('音檔太短了');
    check(); const y = AU.toMono(a.L, a.R);
    a.pw = []; for (let k = 0; k < a.dur; k++) { let s = 0; for (let i = k * AU.SR; i < Math.min(y.length, (k + 1) * AU.SR); i += 8) s += y[i] * y[i]; a.pw.push(s); }
    a.pk = peaksOf(y); S.spec = await AU.spectrum(y, q => prog('分析音樂', q)); check(); a.y16 = await AU.to16k(y); if (PHONE && a.dur < 900 && !/\.wav$/i.test(S.file.name)) a.pv = AU.monoWav(y); S.audio = a;   // 手機預覽用 WAV，秒數才準（太長的不做，免得佔記憶體）
  }
  await saveJob();
  if (!S.au || S.auFile !== S.file) { if (S.au) URL.revokeObjectURL(S.au); S.au = URL.createObjectURL(S.audio.pv || S.audio.src); S.auFile = S.file; $('au').src = S.au; }
  check(); await loadFonts(import.meta.url); await useFonts(); check();
}
async function subtitles(force) {
  S.lines = AL.parseLyrics($('lyrics').value);
  if ($('oNoSub').checked) { S.cues = []; S.heard = null; return; }
  const texts = S.lines.map(l => l.text);
  let old = null; try { old = JSON.parse(LS.getItem(subKey())); } catch { }
  if (!force && !S.srt && old?.cues?.length && old.ly === $('lyrics').value && (old.lang || 'zh') === $('lang').value) { S.usedLy = old.ly; S.cues = old.cues; S.chorus = old.chorus; S.clips = old.clips || null; S.clipsMine = !!old.clips; log(`用上次做好的字幕（${S.cues.length} 句）。覺得不準就按→`); $('log').lastChild.append(relistenBtn()); relistenState(); if (wantKtv() && !old.cues.some(c => c.ct)) log('這是舊版做的字幕，KTV 逐字只能平均分；按「🔁 重新聽一次」會準很多', true); english(); return; }
  let cues;
  if (S.srt && !force) {
    const h = AL.parseSrt(S.srt); if (!h.length) throw new Error('這個 srt 字幕檔裡沒有內容');
    cues = texts.length ? AL.align(h, texts, S.audio.dur) : h.map(c => ({ ...c, text: $('lang').value === 'zh' ? AL.toTrad(c.text) : c.text, ratio: 1 }));
  } else {
    if (wantKtv()) await ktvTry(); park();   // 先去人聲，拿乾淨的主唱來聽，又準、又能抓每個字的時間
    const t0 = performance.now(), base = !force && S.heard && S.heardLang === $('lang').value ? S.heard : null, h = await listen(texts, base);
    cues = texts.length ? AL.align(h, texts, S.audio.dur) : AL.heardToLines(h, $('lang').value);
    cues.forEach(c => { c.s = Math.max(0, c.s - 0.15); if (c.tk) c.tk = c.tk.map(v => v && [Math.max(0, v[0] - 0.15), v[1]]); });   // 辨識出來的時間普遍晚 0.15 秒左右
    log(`聽完了，花 ${mmss((performance.now() - t0) / 1000)}`);
  }
  S.cues = cues.map(c => ({ s: c.s, e: c.e, text: c.text, ratio: c.ratio, en: '', tk: c.tk }));
  fillCt(S.cues, S.ktv?.rms); S.cues.forEach(c => delete c.tk);
  if (!S.cues.length) throw new Error('沒有聽到歌詞。如果是純音樂，請勾「純音樂，不要字幕」');
  S.chorus = AL.guessChorus(S.lines, S.cues); if (!S.clipsMine) { S.clips = old?.clips || null; S.clipsMine = !!old?.clips; }   // 自己選過的段落留著
  const weak = S.cues.filter(c => c.ratio < 0.5).length;
  log(`字幕 ${S.cues.length} 句` + (weak ? `，其中 ${weak} 句沒把握（紅底），請聽一下` : texts.length ? '，全部有對到' : S.srt && !force ? '，照你給的字幕檔' : '，是程式自己聽的，會有錯字，貼上歌詞會準很多'));
  S.usedLy = $('lyrics').value; english(); saveCues();
}
function english() { if ($('english').value.trim()) { S.cues.forEach(c => c.en = ''); log(`英文翻譯對到 ${AL.attachEnglish(S.cues, $('english').value)}／${S.cues.length} 句`); } }
const who = () => songName() + '|' + $('artist').value.trim() + '|' + S.usedLy;
async function ai() {
  const key = $('gkey').value.trim(), info = copyInfo();
  if (key && S.cues.length) {
    try {
      if ($('lang').value !== 'en' && !S.cues.some(c => c.en)) { prog('翻成英文'); const en = await translate(key, info, S.cues.map(c => c.text)); check(); S.cues.forEach((c, i) => c.en = en[i] || ''); $('english').value = S.cues.map(c => `${c.text} | ${c.en}`).join('\n'); log('英文翻好了'); saveCues(); }
    } catch (e) { if (e instanceof Stop) throw e; log('翻英文失敗，這次不放英文：' + zh(e), true); }
    check(); if (!$('oCopy').checked) return noCopy();
    try { prog('寫文案'); const c = await writeCopy(key, info, S.cues, S.lines); check(); setCopy(c); log('文案寫好了'); return; } catch (e) { if (e instanceof Stop) throw e; log('寫文案失敗，改用基本版：' + zh(e), true); }
  }
  if (!$('oCopy').checked) return noCopy();
  setCopy(basicCopy(info, S.cues, S.lines));
}
function noCopy() { S.copy = null; S.copyEd = {}; S.copyN = null; $('sCopy').hidden = true; for (const o of S.outs.filter(o => /_(YT|抖音)文案\.txt$/.test(o.name))) { URL.revokeObjectURL(o.url); o.el.remove(); S.outs.splice(S.outs.indexOf(o), 1); } }
// ---------- 文案與標籤 ----------
const copyInfo = () => ({ title: songName(), artist: $('artist').value.trim(), lyricist: $('lyricist').value.trim(), composer: $('composer').value.trim(), lang: $('lang').value, ai: $('oAI').checked });
const FIELDS = ['title', 'desc', 'hash', 'tags', 'dy', 'dyTags'];
function setCopy(c, keep) {   // 自己改過的欄位留著（同一首歌、同一份歌詞）
  if (S.copy && (keep || S.copy.who === who())) { for (const k of FIELDS) if (S.copyEd[k]) c.f[k] = S.copy.f[k]; } else S.copyEd = {};
  S.copy = { ...c, who: who() };
  for (const k of FIELDS) $('f_' + k).value = c.f[k];
  copyCount(); copyFiles(); $('sCopy').hidden = false;
  $('copyMsg').textContent = c.ai ? 'Gemini 依歌詞寫的' : '基本版（程式依歌詞猜主題）' + ($('gkey').value.trim() ? '' : '；填 Gemini 免費金鑰會寫得更貼');
}
const refreshCopy = () => { if (!$('oCopy').checked) return noCopy(); if (!S.copy?.ai) setCopy(basicCopy(copyInfo(), S.cues, S.lines), true); else if (S.copy.who === who()) setCopy(S.copy.rebuild(S.cues, copyInfo())); };
function copyCount() {
  const f = S.copy.f, set = (k, n, max, u) => { $('n_' + k).textContent = `${n}／${max} ${u}`; $('n_' + k).classList.toggle('over', n > max); };
  set('title', f.title.length, 100, '字'); set('desc', f.desc.length + f.hash.length + 2, 5000, '字（含 # 標籤）'); set('tags', f.tags.length, 500, '字');
  set('hash', splitTags(f.hash).length, 15, '個'); set('dyTags', splitTags(f.dyTags).length, 5, '個'); $('n_dy').textContent = f.dy.split('\n').filter(l => l.trim()).length + ' 行';
  for (const [box, k] of [['chipYT', 'hash'], ['chipDY', 'dyTags']]) { const has = new Set(splitTags(f[k]).map(t => t.toLowerCase())); for (const b of $(box).children) b.classList.toggle('on', has.has(b.dataset.t.toLowerCase())); }
}
function edCopy(k, v) { S.copy.f[k] = v; S.copyEd[k] = true; copyCount(); copyFiles(); }
for (const k of FIELDS) $('f_' + k).addEventListener('input', () => { if (S.copy) edCopy(k, $('f_' + k).value); });
for (const [box, k, list, max] of [['chipYT', 'hash', YT_HOT, 15], ['chipDY', 'dyTags', DY_HOT.map(t => [t]), 5]]) for (const [t, n] of list) {
  const b = document.createElement('button'); b.type = 'button'; b.dataset.t = t; b.textContent = '#' + t; if (n) { const x = document.createElement('small'); x.textContent = n; b.append(x); }
  b.onclick = () => {
    if (!S.copy) return; let a = splitTags(S.copy.f[k]); const same = x => x.toLowerCase() === t.toLowerCase(), has = a.some(same);
    if (!has && a.length >= max) { alert(k === 'dyTags' ? '抖音最多放 5 個標籤，先點掉一個再加' : `放 ${max} 個就夠了，先點掉一個再加`); return; }
    a = has ? a.filter(x => !same(x)) : [...a, t]; const v = hashLine(a, 99); $('f_' + k).value = v; edCopy(k, v);
  };
  $(box).append(b);
}
for (const b of document.querySelectorAll('[data-copy]')) b.onclick = async () => {
  if (!S.copy) return; const f = S.copy.f, k = b.dataset.copy, old = b.dataset.txt ||= b.textContent;
  try { await navigator.clipboard.writeText(k === 'desc' ? f.desc + '\n\n' + f.hash : k === 'dy' ? f.dy + '\n\n' + f.dyTags : f[k]); b.textContent = '已複製 ✓'; } catch { b.textContent = '複製失敗，請自己選起來複製'; }
  setTimeout(() => b.textContent = old, 1500);
};
// 下載用的文案檔跟著一起更新
function copyFiles() {
  if (!S.copyN) return;
  for (const [n, t] of [['YT文案', ytText(S.copy.f)], ['抖音文案', dyText(S.copy.f)]]) {
    const o = S.outs.find(o => o.name === `${S.copyN}_${n}.txt`); if (!o) continue;
    o.blob = new Blob([t], { type: 'text/plain' }); URL.revokeObjectURL(o.url); o.url = URL.createObjectURL(o.blob); o.el.querySelector('a').href = o.url; o.el.querySelector('textarea').value = t;
  }
}
$('btnCopy').onclick = () => { if (Object.keys(S.copyEd).length && !confirm('會蓋掉你自己改過的文案，確定嗎？')) return; run(async () => { S.copyEd = {}; await ai(); showEditor(); S.partial ||= 'copy'; }); };
$('oCopy').addEventListener('change', () => { if (S.busy) return; if (!$('oCopy').checked) noCopy(); else if (S.cues.length || !$('s3').hidden) setCopy(basicCopy(copyInfo(), S.cues, S.lines)); });
for (const k of ['title', 'artist', 'lyricist', 'composer', 'lang', 'oAI']) $(k).addEventListener('change', () => { if (S.copy && !S.busy) refreshCopy(); });

function renderOne(job) {
  return new Promise((ok, no) => {
    const w = new Worker(new URL('./render.worker.mjs?v=' + VERSION, import.meta.url), { type: 'module' }); S.worker = w; S.workerNo = no;
    w.onmessage = ({ data: d }) => {
      if (d.p != null) { prog('製作 ' + job.label, d.p); return; }
      w.terminate(); S.worker = null;
      d.error ? no(new Error(d.error)) : ok(d);
    };
    w.onerror = e => { w.terminate(); S.worker = null; no(new Error('出片程式開不起來 ' + (e.message || ''))); };
    const { W, H } = job, tg = job.tg || 'yt', st = STY[tg], { bg, accent, top, art, hasLogo } = job.ktv ? makeKtvBg(W, H, bgOpt(tg)) : makeStyle(st, W, H, bgOpt(tg)), m = job.audio || S.mast, o = bgOpt(tg);
    const img = bg.transferToImageBitmap(), tr = [img], ti = top && top.transferToImageBitmap(), ai = art && art.transferToImageBitmap(); if (ti) tr.push(ti, ai);
    w.postMessage({ W, H, bg: img, top: ti, art: ai, hasLogo, style: st, accent, cues: S.cues.map(c => ({ ...c })), spec: S.spec, total: S.audio.dur, L: m.L, R: m.R, start: job.start, dur: job.dur, fade: job.fade, ktv: !!job.ktv, title: o.title, artist: o.artist, lyricist: $('lyricist').value.trim(), composer: $('composer').value.trim(), titleFont: $(job.ktv ? 'ktvTF' : 'vTF').value, lyricFont: $(job.ktv ? 'ktvLF' : 'vLF').value, colors: colorsNow(tg), scale: $('vq').value === '720' ? 2 / 3 : 1, disk: job.disk, bitrate: $('vq').value === '720' ? 2.8e6 : 5e6 }, tr);
  });
}
let autoC = null;
const autoCv = t => { if (autoC?.t !== t) autoC = { t, c: autoCover(t) }; return autoC.c; };   // 同一首只畫一次
const bgOpt = (tg = S.tg) => ({ cover: S.cover || autoCv(songName()), title: songName(), artist: $('artist').value.trim(), logo: S.logo, suffix: $('suffix').value.trim(), titleColor: (COL.L[tg] || COL).lt });
function chorusSpan() {
  const c = S.cues; if (!c.length) { const n = Math.min(40, S.audio.dur), st = loudest(n); return [st, n]; }
  const [a, b] = S.chorus, st = Math.max(0, c[a].s - 1.2), en = Math.min(S.audio.dur, Math.max(c[b].e + 2, st + 4)); return [st, en - st];
}
function loudest(n) { // 純音樂：找最大聲的一段
  const p = S.audio.pw;
  let best = 0, bs = -1; for (let i = 0; i + n <= p.length; i++) { const s = p.slice(i, i + Math.floor(n)).reduce((a, b) => a + b, 0); if (s > bs) { bs = s; best = i; } } return best;
}
const wantKtv = () => $('oKTV').checked || $('oKTVV').checked || $('oHG').checked;
const hgTip = () => { $('hgTip').hidden = !$('oHG').checked; }; $('oHG').addEventListener('change', hgTip); hgTip();
// 去人聲失敗不影響其他東西；同一輪不重試
async function ktvTry() {
  if (S.ktv || S.ktvBad) return S.ktv;
  killAsr();   // 先把聽歌佔用的顯示卡記憶體放掉
  try { return await ktvOnce(); } catch (e) { if (e instanceof Stop) throw e; console.error(e); S.ktvBad = zh(e); S.partial = true; log('KTV 伴奏沒做成，其他照做：' + S.ktvBad, true); return null; }
}
// KTV 伴奏：同一首歌只算一次
async function ktvOnce(force) {
  if (S.ktv) return S.ktv;
  park(); const { L, R } = await pcm(); check();
  return new Promise((ok, no) => {
    const w = new Worker(new URL('./ktv.worker.mjs?v=' + VERSION, import.meta.url), { type: 'module' }), t0 = performance.now(); S.worker = w; S.workerNo = no;
    const end = () => { w.terminate(); if (S.worker === w) S.worker = null; };
    prog('準備去人聲', 0);
    w.onmessage = ({ data: d }) => {
      if (d.alive) return alive();
      if (d.load != null) prog(`下載去人聲模型（只有第一次）${(d.load / 1e6).toFixed(0)}／${(d.size / 1e6).toFixed(0)} MB`, d.size ? d.load / d.size : 0);
      else if (d.error) { end(); no(new Error(d.error)); }
      else if (d.fell) { end(); log('高品質去人聲這台跑不動，改用快速版', true); ktvOnce('lite').then(ok, no); }
      else if (d.slow) log('這台沒有顯示晶片加速，去人聲會很久，請耐心等', true);
      else if (d.done) { end(); const k = d.done; AU.to16k(k.mono).then(async y => { k.y16 = y; delete k.mono; S.ktv = k; if (LITE && JOB.id) try { await kv('readwrite', s => s.put({ id: JOB.id, d: k }, 'job.ktv')); } catch { } log(`KTV 伴奏好了（${d.done.q === 'high' ? '高品質' : '快速'}），花 ${mmss((performance.now() - t0) / 1000)}（音量 ${k.lufs.toFixed(1)} LUFS）`); ok(S.ktv); }).catch(no); }
      else prog(d.msg || '去主唱、留和聲', d.p ?? 0);
    };
    w.onerror = e => { end(); no(new Error('去人聲程式開不起來，請確認網路 ' + (e.message || ''))); };
    w.postMessage({ L, R, mode: force || (LITE && $('ktvMode').value === 'auto' ? 'lite' : $('ktvMode').value), nogpu: S.nogpu }, LITE ? [L.buffer, R.buffer] : []); if (LITE) S.audio.L = S.audio.R = null;
  });
}
/** 段落 → 出片工作；keep：不要蓋掉已經做好、但時間不同的段落（改同一張卡再剪一次時） */
function clipJobs(list, keep) {
  const jobs = [], T = S.audio.dur, n = safe(songName());
  for (const c of list) {
    const s = Math.max(0, Math.min(T - 1, c.s)), d = Math.min(T, c.e) - s; if (!(d >= 1)) { log(`剪輯「${c.name}」的時間不對，先略過`, true); S.partial = true; continue; }
    const nm = safe(c.name || '片段'), sig = `${s.toFixed(1)}-${d.toFixed(1)}`, uniq = k => { let z = k, i = 2; while (jobs.some(j => j.name === z + '.mp4') || (keep && S.outs.some(o => o.name === z + '.mp4' && o.sig !== sig))) z = k + '_' + i++; return z; };
    if (c.fmt !== 'yt') { const f = uniq(`${n}_抖音_${nm}`); jobs.push({ label: `抖音「${c.name}」`, W: 1080, H: 1920, start: s, dur: d, fade: true, name: f + '.mp4', sig, tg: 'ch' }); }
    if (c.fmt !== 'dy') { const f = uniq(`${n}_YT_${nm}`); jobs.push({ label: `橫式「${c.name}」`, W: 1920, H: 1080, start: s, dur: d, fade: true, name: f + '.mp4', sig, tg: 'ch' }); }
  }
  return jobs;
}
async function loudness() {
  killAsr();   // 聽歌模型佔好幾百 MB，出片前一定要放掉（手機做到一半被關掉的主因）
  const a = S.audio;
  if ($('oLoud').checked) {
    if (!a.mast) { prog('調整音量'); await new Promise(r => setTimeout(r, 30)); const { L, R } = await pcm(), m = AU.master(L, R); a.mast = { before: m.before, after: m.after, L: AU.toI16(m.L), R: AU.toI16(m.R) }; log(`音量 ${a.mast.before.toFixed(1)} → ${a.mast.after.toFixed(1)} LUFS`); }
    S.mast = a.mast;
  } else if (LITE) { if (!a.raw) { const { L, R } = await pcm(); a.raw = { L: AU.toI16(L), R: AU.toI16(R) }; } S.mast = a.raw; }
  else S.mast = { L: a.L, R: a.R };
  park();
}
async function renderJobs(jobs) {
  if (LITE) {   // 手機：先把預覽佔的記憶體放掉；上次做一半沒用的檔案刪掉
    galFree(scene); scene = null; dirty = true;
    try { const keep = new Set([...JOB.done.map(d => d.file), ...S.outs.map(o => o.blob.name)]), all = []; for await (const n of (await outDir()).keys()) all.push(n); for (const n of all) if (!keep.has(n)) await outDel(n); } catch { }
  }
  for (const j of jobs) {
    check(); const t0 = performance.now(), key = LITE ? jobSig(j) : '', old = key && JOB.done?.find(d => d.name === j.name && d.key === key);
    if (old) { try { addOut(j.name, await outFile(old.file)); S.outs[S.outs.length - 1].sig = j.sig; log(`${j.label}上次已經做好，直接拿來用`); continue; } catch { } }
    if (LITE) j.disk = `${Date.now()}_${Math.floor(Math.random() * 1e6)}.mp4`;
    const r = await renderOne(j), blob = r.file ? await outFile(r.file) : new Blob([r.done], { type: 'video/mp4' });
    addOut(j.name, blob); S.outs[S.outs.length - 1].sig = j.sig;
    if (r.file) { const was = JOB.done.filter(d => d.name === j.name); JOB.done = [...JOB.done.filter(d => d.name !== j.name), { name: j.name, key, file: r.file }]; jobSave(); for (const d of was) await outDel(d.file); }
    log(`${j.label}完成（${mmss(j.dur)}，花 ${mmss((performance.now() - t0) / 1000)}）`);
    if (r.acodec !== 'aac') log('這個瀏覽器沒有 AAC 音訊，影片用 Opus；若上傳平台不收，請改用 Chrome 或 Edge', true);
  }
}
// ---------- 手機：把這首歌和做好的影片記在瀏覽器裡，網頁被關掉可以接著做 ----------
let JOB = { done: [] }; try { JOB = { done: [], ...JSON.parse(LS.getItem('mv.job') || '{}') }; } catch { }
const jobSave = () => { try { LS.setItem('mv.job', JSON.stringify(JOB)); } catch { } };
const outDir = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('mv-out', { create: true });
const outFile = async n => { const f = await (await (await outDir()).getFileHandle(n)).getFile(); if (!f.size) throw new Error('空的'); return f; };
const outDel = async n => { try { await (await outDir()).removeEntry(n); } catch { } try { await kv('readwrite', s => s.delete('job.c.' + n)); } catch { } };
const jobSig = j => { const s = JSON.stringify([j.ktv ? '' : STY[j.tg || 'yt'], j.ktv ? COL : colorsNow(j.tg || 'yt'), $('vTF').value, $('vLF').value, $('ktvTF').value, $('ktvLF').value, $('vq').value, $('oLoud').checked, songName(), $('artist').value, $('suffix').value, $('lyricist').value, $('composer').value, !!S.logo, S.cover?.width, S.cover?.height, S.coverN, S.logoN, j.start, j.dur, j.W, !!j.ktv, S.ktv?.q, S.cues.map(c => [c.s, c.e, c.text, c.en, c.ct])]); let h = 5381, g = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h = (h * 33 ^ c) | 0; g = (g * 31 + c) | 0; } return `${h}.${g}.${s.length}`; };
async function saveJob() {
  if (!LITE) return;
  const F = ['title', 'artist', 'lyricist', 'composer', 'lyrics', 'english'], id = S.resumeId || `${S.file.name}|${S.file.size}|${Math.round(S.audio?.dur || 0)}`;
  if (JOB.id !== id) { JOB = { id, done: [] }; try { const all = []; for await (const n of (await outDir()).keys()) all.push(n); for (const n of all) await outDel(n); } catch { } try { await kv('readwrite', s => s.delete('job.ktv')); } catch { } }
  Object.assign(JOB, { f: Object.fromEntries(F.map(k => [k, $(k).value])), srt: S.srt, srtName: S.srtName, name: S.file.name });
  try {
    if (S.jobFile !== S.file) { const b = S.audio.src; if (b.size < 250e6) { await kv('readwrite', s => s.put(new Blob([b], { type: b.type }), 'job.song')); JOB.song = true; } else JOB.song = false; S.jobFile = S.file; }
    for (const [k, b] of [['cover', S.coverBlob], ['logo', S.logo ? S.logoBlob : null]]) { if (b) await kv('readwrite', s => s.put(new Blob([b], { type: b.type }), 'job.' + k)); else await kv('readwrite', s => s.delete('job.' + k)); }
  } catch (e) { console.warn('記不住這首歌', e); JOB.song = false; }
  jobSave();
}
/** 網頁被關掉後，把上次的歌、封面、歌詞放回來接著做 */
async function resumeJob() {
  const get = k => kv('readonly', s => s.get('job.' + k)).catch(() => null), song = await get('song'); if (!song) return alert('找不到上次的歌，請再丟一次檔案');
  const J = JOB, f = new File([song], J.name || '歌.m4a', { type: song.type });
  await take([f]); S.srt = J.srt || null; S.srtName = J.srtName;
  for (const [k, v] of Object.entries(J.f || {})) $(k).value = v;
  const c = await get('cover'), l = await get('logo'); if (c) await setCover(c); if (l) await setLogo(l);
  const k = await get('ktv'); if (k?.id === J.id) S.ktv = k.d;
  S.jobFile = f; S.resumeId = J.id; JOB.song = true; jobSave(); showGot(); liveHide(); $('btnGo').onclick();
}
/** 只剪段落：不清掉已經做好的檔案，也不重做整首和 KTV */
async function makeClips(list) {
  await prepare(); await loadFonts(import.meta.url);
  const jobs = clipJobs(list, true); if (!jobs.length) throw new Error('沒有可以剪的段落，請看時間對不對');
  await loudness(); fillCt(S.cues, S.ktv?.rms, true); $('s4').hidden = false; await renderJobs(jobs);
}
async function makeVideos() {
  const jobs = [], T = S.audio.dur, n = safe(songName());
  if ($('oYT').checked) jobs.push({ label: 'YouTube 影片', W: 1920, H: 1080, start: 0, dur: T, name: `${n}_YT_16x9.mp4`, tg: 'yt' });
  if ($('oDY').checked) jobs.push({ label: '抖音整首', W: 1080, H: 1920, start: 0, dur: T, name: `${n}_抖音_9x16.mp4`, tg: 'dy' });
  if ($('oCH').checked) jobs.push(...clipJobs(getClips()));
  const wantK = $('oKTV').checked, wantV = $('oKTVV').checked, wantH = $('oHG').checked;
  if (!jobs.length && !wantK && !wantV && !wantH) throw new Error('請至少勾一種要做的東西');
  await loudness();
  if (wantKtv()) await ktvTry();
  fillCt(S.cues, S.ktv?.rms, true);
  clearOuts(); $('s4').hidden = false;
  if (S.cues.length) { addOut(`${n}_字幕.srt`, new Blob([AL.makeSrt(S.cues)], { type: 'text/plain' })); if (S.cues.some(c => c.en)) addOut(`${n}_英文字幕.srt`, new Blob([AL.makeSrt(S.cues, 'en')], { type: 'text/plain' })); }
  if (S.copy) { S.copyN = n; for (const [k, t] of [['YT文案', ytText(S.copy.f)], ['抖音文案', dyText(S.copy.f)]]) addOut(`${n}_${k}.txt`, new Blob([t], { type: 'text/plain' }), t); }
  if (wantK || wantV || wantH) {
    check(); const k = await ktvTry();
    if (k) {
      if (wantK) { addOut(`${n}_KTV伴奏_${k.q === 'high' ? '和聲多' : '快速'}.mp3`, k.back); addOut(`${n}_主唱人聲.mp3`, k.lead); if (S.cues.length) addOut(`${n}.lrc`, new Blob([AL.makeLrc(S.cues, songName(), $('artist').value.trim())], { type: 'text/plain' })); }
      if (wantH) {   // 歡歌 LIVE：伴奏和歌詞檔名一樣
        const b = `${n}_歡歌伴奏`; addOut(`${b}.mp3`, k.back);
        if (S.cues.length) addOut(`${b}.lrc`, new Blob([AL.makeLrc(S.cues, songName(), $('artist').value.trim())], { type: 'text/plain' }));
        else log('沒有歌詞，歡歌只做了伴奏 MP3', true);
      }
      if (wantV) jobs.push({ label: 'KTV 影片', W: 1920, H: 1080, start: 0, dur: T, name: `${n}_KTV_16x9.mp4`, audio: k, ktv: true });
    }
  }
  await renderJobs(jobs);
}

async function run(fn) {
  if (S.busy) return; S.busy = true; S.stop = false; let kind = 'done'; stopTap(); liveStart();
  const btns = [...['btnGo', 'btnSub', 'btnRender', 'btnCopy', 'btnClipRun'].map($), ...document.querySelectorAll('.cut')]; btns.forEach(b => b.disabled = true); $('btnStop').hidden = false;
  try { await S.tables; await S.gpuP; S.partial = false; S.ktvBad = ''; await fn(); prog(S.partial === 'pick' ? '字幕好了。請選要剪的段落，再按下面的「產生影片」' : S.partial === 'sub' ? '字幕好了，檢查完按「產生影片」' : S.partial === 're' ? '重新聽好了，檢查完按「產生影片」' : S.partial === 'copy' ? '文案寫好了' : S.partial ? '做完了，但有一項沒做成，看下面紅字' : '全部完成 🎉', 1); }
  catch (e) { if (e instanceof Stop) { kind = 'stop'; prog('已停止', 0); } else { kind = 'fail';  console.error(e); log(zh(e), true); prog('沒有做完，原因看下面紅字', 0); } }
  finally { killAsr(); S.busy = false; [...btns, ...document.querySelectorAll('.cut')].forEach(b => b.disabled = !S.file); $('btnStop').hidden = true; liveEnd(kind); galDirty(); }
}
$('btnStop').onclick = () => { S.stop = true; killAsr(); if (S.worker) { S.worker.terminate(); S.worker = null; S.workerNo?.(new Stop('已停止')); } };
$('btnGo').onclick = () => run(async () => { $('log').replaceChildren(); await prepare(); await subtitles(); await ai(); showEditor();
  if ($('oCH').checked && $('clipMode').value === 'manual') { S.partial = 'pick'; clipPlace(false); $('sClip').scrollIntoView({ behavior: 'smooth' }); return; }
  await makeVideos(); clipPlace(true); $('s4').scrollIntoView({ behavior: 'smooth' }); });
$('btnSub').onclick = () => run(async () => { $('log').replaceChildren(); await prepare(); await subtitles(); showEditor(); S.partial ||= 'sub'; $('s3').scrollIntoView({ behavior: 'smooth' }); });
$('btnRender').onclick = () => run(async () => { $('prog').scrollIntoView({ behavior: 'smooth', block: 'center' }); await prepare();
  if ($('oNoSub').checked) S.cues = [];
  else if (!S.cues.length) await subtitles();
  else if ($('lyrics').value !== S.usedLy && confirm('歌詞改過了，要照新歌詞重新對字幕嗎？（你手動改過的字幕會蓋掉）')) await subtitles();
  else { S.usedLy = $('lyrics').value; S.cues.sort((a, b) => a.s - b.s); clampCh(); }
  if (!S.copy?.ai || S.copy.who !== who()) await ai(); else refreshCopy(); showEditor(); await makeVideos(); clipPlace(true); $('s4').scrollIntoView({ behavior: 'smooth' }); });
// 重新聽一次：做影片做到一半也能按（先停下來再重聽）
function relistenState() { for (const k of ['btnRelisten', 'btnRelisten2']) { $(k).disabled = !S.file || !S.cues.length; $(k).title = S.cues.length ? '不用上次的字幕，從頭再聽一次' : '字幕做好後才能按'; } }
function relistenBtn() { const b = document.createElement('button'); b.type = 'button'; b.textContent = '🔁 重新聽一次'; b.onclick = relisten; return b; }
let relistening = false;
async function relisten() {
  if (relistening || !S.file) return;
  if ($('oNoSub').checked) return alert('現在勾的是「純音樂，不要字幕」，要聽歌請先取消勾選');
  if (!confirm((S.busy ? '會先停止現在正在做的東西。\n' : '') + '重新聽一次會蓋掉現在的字幕（包含你改過的），確定嗎？')) return;
  relistening = true; const f = S.file;
  try {
    if (S.busy) { $('btnStop').onclick(); prog('正在停止，停好就開始重聽…'); while (S.busy) await new Promise(r => setTimeout(r, 200)); }
    if (S.file !== f) return;
    $('prog').scrollIntoView({ behavior: 'smooth', block: 'center' });
    LS.removeItem('mv.asr'); await run(async () => { $('log').replaceChildren(); await prepare(); await subtitles(true); showEditor(); refreshCopy(); S.partial ||= 're'; $('s3').scrollIntoView({ behavior: 'smooth' }); });
  } finally { relistening = false; }
}
$('btnRelisten').onclick = $('btnRelisten2').onclick = relisten;
addEventListener('beforeunload', e => { if (S.busy) e.preventDefault(); });

// 有些檔案瀏覽器拆得出聲音、但播不出來：改播轉好的 WAV
$('au').onerror = async () => { if (!S.audio || !$('au').getAttribute('src') || S.auWav === S.file) return; const f = S.auWav = S.file; while (S.busy) await new Promise(r => setTimeout(r, 500)); if (S.file !== f || !S.audio) return; const a = await pcm(); URL.revokeObjectURL(S.au); S.au = URL.createObjectURL(AU.wavBlob(a.L, a.R)); park(); $('au').src = S.au; };

// ---------- 字幕編輯 ----------
let scene = null, dirty = true, rowsEl = [];
function pvDirty() { dirty = true; galDirty(); }
// ---------- 影片樣式預覽：用自己的封面、歌名、歌詞畫給你看，點圖就選 ----------
const GAL = { tall: PHONE, seen: false, key: '', run: 0, scene: null, timer: 0, covers: new WeakMap(), n: 0 };
const galId = o => { if (!o) return 0; if (!GAL.covers.has(o)) GAL.covers.set(o, ++GAL.n); return GAL.covers.get(o); };
const GAL_SPEC = (() => { const N = 64, F = 300, v = new Float32Array(N * F); for (let f = 0; f < F; f++) for (let b = 0; b < N; b++) v[f * N + b] = Math.max(0, Math.min(1, (0.75 - b / N * 0.45) * (0.45 + 0.55 * Math.abs(Math.sin(f / 15 * Math.PI))) * (0.6 + 0.4 * Math.sin(b * 1.7 + f * 0.21)))); return v; })();
function galLines() {
  if ($('oNoSub').checked) return [];
  let l = S.cues.length ? S.cues.map(c => c.text) : AL.parseLyrics($('lyrics').value).map(x => x.text); l = l.filter(Boolean);
  const k = Math.max(0, Math.min(l.length - 4, Math.floor(l.length * 0.35))); l = l.slice(k, k + 4);
  return l.length ? l : ['這裡會放你的歌詞', '唱到哪裡 亮到哪裡', '換一張封面 顏色也會跟著換', '喜歡哪一種 就點哪一種'];
}
const galKey = () => [galId(S.cover), galId(S.logo), songName(), $('artist').value.trim(), $('suffix').value.trim(), JSON.stringify(colorsNow()), S.tg, $('vTF').value, $('vLF').value, GAL.tall, galLines().join('|')].join('¦');
function galScene(id) {
  const [W, H] = GAL.tall ? [1080, 1920] : [1920, 1080], cues = galLines().map((t, i) => ({ s: i * 2 + 0.2, e: i * 2 + 1.9, text: t, en: '' }));
  return makeScene({ colors: colorsNow(), W, H, ...makeStyle(id, W, H, bgOpt()), style: id, title: songName(), artist: $('artist').value.trim(), cues, spec: GAL_SPEC, total: 60 });
}
const galFree = sc => { if (sc) for (const c of [sc.bg, sc.top, sc.art, sc.ring, ...(sc.own || [])]) if (c?.width) c.width = c.height = 1; };   // 手機：馬上把記憶體還回去
function galPaint(cv, sc, t, w) { const k = w / sc.W; if (cv.width !== w) { cv.width = w; cv.height = Math.round(sc.H * k); } const x = cv.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); sc.draw(x, t); }
function galPick() { for (const b of $('stList').children) b.classList.toggle('on', b.dataset.id === $('style').value); $('stName').textContent = $('style').selectedOptions[0]?.text || ''; }
let galT = 0;
function galDirty() { clearTimeout(galT); galT = setTimeout(galRun, 400); }
async function galRun() {
  if (!GAL.seen || S.busy) return;
  const key = galKey(), id = $('style').value, me = ++GAL.run; galPick();
  try { await loadFonts(import.meta.url); await useFonts(); } catch { }
  if (me !== GAL.run || S.busy) return;
  try {
    if (!GAL.scene || GAL.sceneKey !== key + id) { galFree(GAL.scene); GAL.scene = null; GAL.scene = galScene(id); GAL.sceneKey = key + id; }
    galPaint($('stBig'), GAL.scene, 2.9, GAL.tall ? 360 : 720);
  } catch (e) { console.error(e); }
  if (key === GAL.key) return;
  $('stBig').parentElement.classList.toggle('tall', GAL.tall); $('stList').classList.toggle('tall', GAL.tall);
  for (const b of $('stList').children) {
    await new Promise(r => setTimeout(r, 40)); if (me !== GAL.run || S.busy) return;
    let sc = null; try { sc = galScene(b.dataset.id); galPaint(b.querySelector('canvas'), sc, 2.9, GAL.tall ? 216 : 320); } catch (e) { console.error(e); } galFree(sc);
  }
  GAL.key = key;
}
for (const o of $('style').options) {
  const b = document.createElement('button'), c = document.createElement('canvas'), n = document.createElement('span'); b.type = 'button'; b.dataset.id = o.value; c.width = 16; c.height = 9; n.textContent = o.text; b.append(c, n);
  b.onclick = () => { $('style').value = o.value; $('style').dispatchEvent(new Event('change')); galPick(); };
  $('stList').append(b);
}
for (const [k, tall] of [['stH', false], ['stV', true]]) $(k).onclick = () => { GAL.tall = tall; galTab(); clearTimeout(galT); galRun(); };
const galTab = () => { $('stH').classList.toggle('on', !GAL.tall); $('stV').classList.toggle('on', GAL.tall); };
galTab(); for (const k of ['oYT', 'oDY', 'oCH', 'oKTV', 'oKTVV', 'oHG', 'oCopy']) $(k).addEventListener('change', showOpts); showOpts(); pickTg(S.tg);
$('lyrics').addEventListener('change', galDirty); $('oNoSub').addEventListener('change', galDirty);
new IntersectionObserver(es => { GAL.seen = es[es.length - 1].isIntersecting; if (GAL.seen) galDirty(); }).observe($('stBox'));
new IntersectionObserver(es => { GAL.big = es[es.length - 1].isIntersecting; }).observe($('stBig'));
setInterval(() => {   // 選到的那一種會動
  if (S.busy) { if (GAL.scene) { galFree(GAL.scene); GAL.scene = null; GAL.run++; } return; }
  if (!GAL.big || document.hidden || !GAL.scene) return;
  try { galPaint($('stBig'), GAL.scene, performance.now() / 1000 % 8, GAL.tall ? 360 : 720); } catch { }
}, PHONE ? 120 : 66);
function showEditor() {
  $('s3').hidden = $('sClip').hidden = false; relistenState(); if (!S.copy && $('oCopy').checked) setCopy(basicCopy(copyInfo(), S.cues, S.lines)); dirty = true; const tb = $('tbl').tBodies[0]; tb.replaceChildren(); rowsEl = []; onRow = -1;
  S.cues.forEach((c, i) => {
    const tr = tb.insertRow(); rowsEl.push(tr); if (c.ratio < 0.5) tr.className = 'weak';
    const cell = () => tr.insertCell(), btn = (t, tip, f) => { const b = document.createElement('button'); b.textContent = t; b.title = tip; b.onclick = f; return b; };
    const inp = (cls, val, set) => { const n = document.createElement('input'); n.className = cls; n.value = val; n.onchange = () => { set(n); edited(); }; return n; };
    cell().textContent = i + 1;
    cell().append(btn('▶', '從這句播', () => { $('au').currentTime = Math.max(0, c.s - 0.3); $('au').play(); }), ' ', btn('🕘', '開始時間＝現在播放位置', () => { setStart(i, $('au').currentTime); showEditor(); edited(); }));
    const num = k => n => { const v = parseFloat(n.value); if (isFinite(v) && v >= 0) { const s = k === 's' ? v : c.s, e = k === 'e' ? v : c.e; retime(c, s, e > s ? e : s + 0.5); c.ratio = 1; tr.classList.remove('weak'); } n.value = c[k].toFixed(2); rows2(tr, c); };
    cell().append(inp('t a', c.s.toFixed(2), num('s'))); cell().append(inp('t b', c.e.toFixed(2), num('e')));
    const x = cell(); x.append(inp('x', c.text, n => { c.text = n.value.trim(); delete c.ct; })); const en = inp('x en', c.en || '', n => c.en = n.value.trim()); en.placeholder = '英文（可空）'; x.append(en);
    cell().append(btn('＋', '下面加一句', () => { const e = S.cues[i + 1]?.s ?? S.audio.dur; S.cues.splice(i + 1, 0, { s: Math.min(c.e + 0.05, e), e: Math.max(c.e + 0.6, Math.min(c.e + 2, e)), text: '新的一句', en: '', ratio: 1 }); shiftCh(i + 1, 1); showEditor(); edited(); }), ' ', btn('✕', '刪掉這句', () => { S.cues.splice(i, 1); shiftCh(i, -1); showEditor(); edited(); }));
  });
  showClips(); requestAnimationFrame(tick);
}
const rows2 = (tr, c) => { tr.querySelector('.a').value = c.s.toFixed(2); tr.querySelector('.b').value = c.e.toFixed(2); };
function shiftCh(at, d) { S.chorus = S.chorus.map((v, k) => (d > 0 ? v >= at : v > at || (v === at && k === 1)) ? v + d : v); clampCh(); }
function clampCh() { const n = Math.max(0, S.cues.length - 1); S.chorus[0] = Math.min(n, Math.max(0, S.chorus[0])); S.chorus[1] = Math.min(n, Math.max(S.chorus[0], S.chorus[1])); }
function setStart(i, t) { const c = S.cues[i], len = Math.max(0.5, c.e - c.s); retime(c, t, t + len); c.ratio = 1; const p = S.cues[i - 1]; if (p && p.e > t - 0.02) retime(p, p.s, Math.max(p.s + 0.3, t - 0.02)); }
function edited() { clampCh(); saveCues(); dirty = true; if (!S.clipsMine) { S.clips = null; showClips(); } }
// ---------- 剪輯段落 ----------
function getClips() {
  if (!S.clips || !S.clips.length) { const [s, d] = chorusSpan(); S.clips = [{ name: S.cues.length ? '副歌' : '精華', s: +s.toFixed(1), e: +(s + d).toFixed(1), fmt: 'dy' }]; }
  return S.clips;
}
const tcode = v => { const t = Math.round(v * 10) / 10; return `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`; };
const parseT = v => { const m = String(v).trim().replace('：', ':').match(/^(?:(\d+):)?(\d+(?:\.\d+)?)$/); return m ? (+m[1] || 0) * 60 + +m[2] : NaN; };
function clipsSave() { S.clipsMine = true; saveCues(); }
let clipStop = null;
function showClips() {
  if (!S.audio) return; const box = $('clips'); box.replaceChildren();
  getClips().forEach((c, i) => {
    const d = document.createElement('div'); d.className = 'clip'; box.append(d);
    const row = () => { const r = document.createElement('div'); r.className = 'row'; d.append(r); return r; };
    const btn = (t, tip, f) => { const b = document.createElement('button'); b.textContent = t; b.title = tip; b.onclick = f; return b; };
    const inp = (cls, v, f) => { const n = document.createElement('input'); n.className = cls; n.value = v; n.onchange = () => { f(n); clipsSave(); }; return n; };
    const len = document.createElement('span'), upd = () => { const ok = c.e - c.s >= 1; len.className = ok ? 'hint' : 'bad'; len.textContent = ok ? `共 ${(c.e - c.s).toFixed(0)} 秒` : '結束要比開始晚至少 1 秒'; a.value = tcode(c.s); z.value = tcode(c.e); wave.draw(); };
    const set = (k, v) => { c[k] = +Math.max(0, Math.min(S.audio.dur, v)).toFixed(1); upd(); };
    const cut = btn('✂ 剪這段', '只做這一段的影片', () => cutRun([c])); cut.className = 'main cut'; cut.disabled = S.busy;
    const tin = k => inp('tm', tcode(c[k]), n => { const v = parseT(n.value); if (isFinite(v)) set(k, v); else upd(); });
    const r1 = row(), fmt = document.createElement('select'); for (const [v, t] of [['dy', '直式（抖音）'], ['yt', '橫式'], ['both', '兩種都做']]) fmt.add(new Option(t, v)); fmt.value = c.fmt; fmt.onchange = () => { c.fmt = fmt.value; clipsSave(); };
    r1.append('名稱', inp('nm', c.name, n => { c.name = n.value.trim() || '片段'; n.value = c.name; }), fmt, cut, btn('✕ 刪掉', '刪掉這段', () => { S.clips.splice(i, 1); if (!S.clips.length) { S.clips = null; S.clipsMine = false; saveCues(); } else clipsSave(); showClips(); }));
    const wave = waveBox(c, () => upd(), clipsSave); d.append(wave);
    if (S.cues.length) {
      const r2 = row(), pick = k => { const s = document.createElement('select'); s.add(new Option(k === 's' ? '從哪一句…' : '到哪一句…', '')); S.cues.forEach((q, n) => s.add(new Option(`${n + 1}. ${q.text}`, n))); s.onchange = () => { if (s.value === '') return; const q = S.cues[+s.value]; set(k, k === 's' ? q.s - 1.2 : q.e + 2); clipsSave(); }; return s; };
      r2.append(pick('s'), pick('e'));
    }
    const r3 = row(), a = tin('s'), z = tin('e'); r3.append('從', a, btn('⏱', '開始＝現在播放的位置', () => { set('s', $('au').currentTime); clipsSave(); }), '到', z, btn('⏱', '結束＝現在播放的位置', () => { set('e', $('au').currentTime); clipsSave(); }), btn('▶ 試聽／停', '只播這一段', () => { const p = $('au'); if (!p.paused) { p.pause(); return; } p.currentTime = c.s; clipStop = c.e; p.play(); }), len); upd();
  });
}
$('au').addEventListener('timeupdate', () => { if (clipStop != null && $('au').currentTime >= clipStop) { clipStop = null; $('au').pause(); } });
$('au').addEventListener('pause', () => { clipStop = null; });
// 波形：拖空白處＝重新選一段；拖左右邊線＝調整；拖中間＝整段移動
function peaksOf(y) {
  const n = 800, v = new Float32Array(n), st = y.length / n; let mx = 1e-6;
  for (let i = 0; i < n; i++) { let m = 0; for (let k = Math.floor(i * st); k < (i + 1) * st; k += 16) m = Math.max(m, Math.abs(y[k] || 0)); v[i] = m; mx = Math.max(mx, m); }
  for (let i = 0; i < n; i++) v[i] /= mx;
  return v;
}
const peaks = () => S.audio.pk;
function waveBox(c, onChange, onDone) {
  const cv = document.createElement('canvas'), W = cv.width = 1200, H = cv.height = 168, x = cv.getContext('2d'), T = S.audio.dur, p = peaks(); cv.className = 'wave';
  cv.draw = () => {
    x.clearRect(0, 0, W, H); const a = c.s / T * W, b = c.e / T * W; x.fillStyle = 'rgba(255,217,138,.2)'; x.fillRect(a, 0, Math.max(2, b - a), H - 26);
    for (let i = 0; i < p.length; i++) { const X = i / p.length * W, h = Math.max(2, p[i] * (H - 40)); x.fillStyle = X >= a && X <= b ? '#ffd98a' : '#6f6040'; x.fillRect(X, (H - 26 - h) / 2, W / p.length * 0.7, h); }
    x.fillStyle = '#ffd98a'; for (const q of [a, b]) { x.fillRect(q - 3, 0, 6, H - 26); x.beginPath(); x.arc(q, (H - 26) / 2, 13, 0, 7); x.fill(); }
    const t = $('au').currentTime / T * W; x.fillStyle = '#fff'; x.fillRect(t - 1, 0, 2, H - 26);
    x.fillStyle = '#9aa3bd'; x.font = '20px sans-serif'; const step = T > 240 ? 60 : T > 90 ? 30 : 10; for (let s = 0; s < T; s += step) x.fillText(mmss(s), Math.min(W - 44, s / T * W), H - 5);
  };
  let drag = null; const at = e => { const r = cv.getBoundingClientRect(); return Math.max(0, Math.min(T, (e.clientX - r.left) / r.width * T)); };
  cv.onpointerdown = e => {
    if (S.busy) return; const t = at(e), near = T * 18 / cv.getBoundingClientRect().width; cv.setPointerCapture(e.pointerId);
    drag = Math.abs(t - c.s) < near ? { k: 's' } : Math.abs(t - c.e) < near ? { k: 'e' } : t > c.s && t < c.e ? { k: 'm', o: t - c.s, len: c.e - c.s } : { k: 'n', t }; drag.s0 = c.s; drag.e0 = c.e; drag.x0 = e.clientX;
  };
  cv.onpointermove = e => {
    if (!drag || Math.abs(e.clientX - drag.x0) < 3 && !drag.moved) return; drag.moved = true; const t = at(e), f = v => +v.toFixed(1);
    if (drag.k === 's') c.s = f(Math.min(t, c.e - 1)); else if (drag.k === 'e') c.e = f(Math.max(t, c.s + 1));
    else if (drag.k === 'm') { c.s = f(Math.max(0, Math.min(T - drag.len, t - drag.o))); c.e = f(c.s + drag.len); } else { c.s = f(Math.min(drag.t, t)); c.e = f(Math.max(drag.t, t)); }
    onChange();
  };
  cv.onpointerup = cv.onpointercancel = e => {
    if (!drag) return; const d = drag; drag = null;
    if (!d.moved) { $('au').currentTime = at(e); cv.draw(); return; }   // 只是點一下＝跳到那裡
    if (c.e - c.s < 1) { c.s = d.s0; c.e = d.e0; onChange(); return; }
    onDone();
  };
  return cv;
}
$('au').addEventListener('timeupdate', () => document.querySelectorAll('.wave').forEach(w => w.draw()));
/** 做完之後卡片移到成品下面，當成「再剪其他段落」 */
function clipPlace(after) { $(after ? 's4' : 's3').after($('sClip')); $('clipTitle').textContent = after ? '再剪其他段落' : '剪輯段落'; }
function cutRun(list) {
  run(async () => { await makeClips(list); clipPlace(true); if (PHONE) $('outs').lastElementChild?.scrollIntoView({ behavior: 'smooth' }); });
}
$('btnClipRun').onclick = () => { if (S.audio) cutRun(getClips()); };
$('btnClip').onclick = () => {
  if (!S.audio) return; const l = getClips(), T = S.audio.dur, last = l[l.length - 1]; let t = $('au').currentTime; if (t < 1) t = Math.min(last.e, Math.max(0, T - 20));
  let k = l.length + 1; while (l.some(c => c.name === '片段' + k)) k++;
  l.push({ name: '片段' + k, s: +t.toFixed(1), e: +Math.min(T, t + 30).toFixed(1), fmt: last?.fmt || 'dy' }); clipsSave(); showClips();
};
$('btnClipAuto').onclick = () => { S.clips = null; S.clipsMine = false; showClips(); saveCues(); };
$('btnShift').onclick = () => { const v = parseFloat(prompt('整首字幕要移動幾秒？（提前打負的，例如 -0.3；延後打 0.3）', '0')); if (v) { S.cues.forEach(c => { const s = Math.max(0, c.s + v); retime(c, s, Math.max(s + 0.3, c.e + v)); }); showEditor(); edited(); } };
$('pvYT').onclick = () => { S.pvTall = S.pvK = false; dirty = true; }; $('pvDY').onclick = () => { S.pvTall = true; S.pvK = false; dirty = true; }; $('pvK').onclick = async () => { try { await ktvFonts(); } catch (e) { return log(e.message, true); } S.pvK = true; S.pvTall = false; dirty = true; };

let lastT = -1, ticking = false, onRow = -1;
function tick() { if (!ticking) { ticking = true; requestAnimationFrame(loop); } }
function loop() {
  if ($('s3').hidden || !S.audio || !S.spec) { ticking = false; return; }
  const t = $('au').currentTime || 0, cv = $('pv');
  if (dirty && !(LITE && S.busy)) {
    const [W, H] = S.pvTall ? [1080, 1920] : [1920, 1080]; cv.width = W / 2; cv.height = H / 2;
    try { if (S.pvK) fillCt(S.cues, S.ktv?.rms, true); scene = S.pvK ? new KtvScene({ W, H, ...makeKtvBg(W, H, bgOpt()), title: songName(), artist: $('artist').value.trim(), lyricist: $('lyricist').value.trim(), composer: $('composer').value.trim(), titleFont: $('ktvTF').value, lyricFont: $('ktvLF').value, cues: S.cues, total: S.audio.dur, colors: colorsNow() }) : makeScene({ colors: colorsNow(pvTg()), W, H, ...makeStyle(STY[pvTg()], W, H, bgOpt(pvTg())), style: STY[pvTg()], title: songName(), artist: $('artist').value.trim(), cues: S.cues, spec: S.spec, total: S.audio.dur }); dirty = false; lastT = -1; } catch (e) { console.error(e); }
  }
  if (scene && t !== lastT && !S.busy) {
    const x = cv.getContext('2d'); x.setTransform(0.5, 0, 0, 0.5, 0, 0); scene.draw(x, t); lastT = t;
    const k = S.cues.findLastIndex(c => c.s <= t + 0.05);
    if (k !== onRow) { rowsEl[onRow]?.classList.remove('on'); rowsEl[k]?.classList.add('on'); onRow = k; if (!$('au').paused) { const tb = $('tbl'), r = rowsEl[k]; if (r) tb.scrollTop = r.offsetTop - tb.clientHeight / 2; } }
  }
  requestAnimationFrame(loop);
}

// 邊聽邊按空白鍵
function stopTap() { if (S.tap < 0) return; S.tap = -1; $('tapHint').hidden = true; $('btnTap').textContent = '⌨ 邊聽邊按空白鍵對時間'; }
$('btnTap').onclick = () => {
  if (S.busy) return; if (S.tap >= 0) { stopTap(); $('au').pause(); return; } if (!S.cues.length) return;
  const t = $('au').currentTime, k = S.cues.findIndex(c => c.s >= t - 0.1); S.tap = k < 0 || t < 1 ? 0 : k;
  $('btnTap').textContent = '⏹ 結束對時間'; $('btnTap').blur(); tapMsg(); $('au').play();
};
function tapMsg() { $('tapHint').hidden = false; $('tapHint').textContent = S.tap < S.cues.length ? `唱到這句時按空白鍵：「${S.cues[S.tap].text}」（從目前播放位置開始，按錯就倒帶後重按這個鈕）` : '全部按完了'; }
addEventListener('keydown', e => {
  if (S.tap < 0 || e.code !== 'Space' || e.repeat || /INPUT|TEXTAREA/.test(document.activeElement?.tagName)) return;
  e.preventDefault(); if (S.tap >= S.cues.length) return stopTap();
  const i = S.tap, t = Math.max(0, $('au').currentTime - 0.12), c = S.cues[i], len = Math.max(0.8, Math.min(8, c.e - c.s)); setStart(i, t); retime(c, t, t + len);
  if (S.cues[i + 1] && S.cues[i + 1].s < t) retime(S.cues[i + 1], t + 0.5, Math.max(S.cues[i + 1].e, t + 1.2));
  S.tap++; const r = rowsEl[i]; if (r) { rows2(r, c); r.classList.remove('weak'); if (rowsEl[i - 1]) rows2(rowsEl[i - 1], S.cues[i - 1]); }
  edited(); tapMsg(); if (S.tap >= S.cues.length) { stopTap(); showEditor(); }
}, true);

// ---------- 成品 ----------
function clearOuts() { S.outs.forEach(o => URL.revokeObjectURL(o.url)); S.outs = []; $('outs').replaceChildren(); $('s4').hidden = true; }
function addOut(name, blob, text) {
  const url = URL.createObjectURL(blob), d = document.createElement('div'); d.className = 'out';
  const old = S.outs.findIndex(o => o.name === name); if (old >= 0) { URL.revokeObjectURL(S.outs[old].url); S.outs[old].el.remove(); S.outs.splice(old, 1); }
  S.outs.push({ name, blob, url, el: d });
  if (/mp3$/.test(name)) { const v = document.createElement('audio'); v.src = url; v.controls = true; v.preload = 'metadata'; d.append(v); }
  else if (/mp4$/.test(name)) { const v = document.createElement('video'); v.src = url; v.controls = true; v.preload = PHONE ? 'none' : 'metadata'; d.append(v); }
  else if (/jpg$/.test(name)) { const i = new Image(); i.src = url; d.append(i); }
  else if (text) { const t = document.createElement('textarea'); t.value = text; t.readOnly = true; d.append(t); const b = document.createElement('button'); b.textContent = '複製'; b.className = 'ghost'; b.onclick = async () => { await navigator.clipboard.writeText(t.value); b.textContent = '已複製'; setTimeout(() => b.textContent = '複製', 1500); }; d.append(b, ' '); }
  const a = document.createElement('a'); a.href = url; a.download = name; a.textContent = `⬇ ${name}（${blob.size > 1e6 ? (blob.size / 1e6).toFixed(1) + ' MB' : Math.ceil(blob.size / 1000) + ' KB'}）`; d.append(a); if (PHONE && navigator.canShare) {   // 手機：直接分享或存到相簿
    const f = new File([blob], name, { type: blob.type || 'application/octet-stream' });
    if (navigator.canShare({ files: [f] })) { const b = document.createElement('button'); b.textContent = '分享／存到手機'; b.className = 'ghost'; b.onclick = () => navigator.share({ files: [f] }).catch(() => { }); d.append(document.createElement('br'), b); }
  }
  $('outs').append(d);
}
$('btnSaveAll').onclick = async () => {
  const outs = [...S.outs]; if (!outs.length) return;
  if (!window.showDirectoryPicker) { for (const o of outs) { const a = document.createElement('a'); a.href = o.url; a.download = o.name; a.click(); await new Promise(r => setTimeout(r, 600)); } return; }
  let d; try { d = await showDirectoryPicker({ mode: 'readwrite', id: 'mvout' }); } catch { return; }
  try {
    const sub = await d.getDirectoryHandle(safe(songName()), { create: true });
    const ex = []; for (const o of outs) { try { await sub.getFileHandle(o.name); ex.push(o.name); } catch { } }
    if (ex.length && !confirm('資料夾裡已經有這些檔案，要蓋掉嗎？\n' + ex.join('\n'))) return;
    for (const o of outs) { const h = await sub.getFileHandle(o.name, { create: true }), w = await h.createWritable(); await w.write(o.blob); await w.close(); }
    alert(`已存到「${d.name}\\${safe(songName())}」，共 ${outs.length} 個檔案`);
  } catch (e) { alert('存檔失敗：' + e.message); }
};

// ---------- 開場 ----------
const LV_NEW = LS.getItem('mv.lvv') !== '3.6'; if (LV_NEW) { LS.removeItem('mv.lv'); LS.removeItem('mv.lvN'); LS.setItem('mv.lvv', '3.6'); }   // v3.6 起手機第一次下載完會重開再載入，以前的降級紀錄作廢（舊版當掉也不算）
// 上次做到一半被關掉（手機記憶體不夠、滑掉）：說清楚停在哪，手機可以接著做
(async () => {
  let r = null; try { r = JSON.parse(LS.getItem('mv.run') || 'null'); } catch { } if (!r) return;
  try { if ((await navigator.locks.query()).held.some(l => l.name === 'mv.run')) return; } catch { }   // 另一個分頁正在做
  LS.removeItem('mv.run'); if (Date.now() - r.t > 7 * 864e5) return;
  let tip = '';
  if (LITE && !LV_NEW && /聽歌|語音辨識|補聽/.test(r.msg)) { const n = (+LS.getItem('mv.lvN') || 0) + (LS.getItem('mv.asr') ? 1 : 2), lv = Math.min(2, (+LS.getItem('mv.lv') || 0) + (n > 1 ? 1 : 0)); LS.setItem('mv.lvN', n > 1 ? 0 : n); LS.setItem('mv.lv', lv); tip = n < 2 ? '' : lv === 1 ? '這次會改用更省記憶體的方式聽歌（比較慢）' : '這次會改用最小的語音模型'; }
  const can = LITE && JOB.song && await kv('readonly', s => s.count('job.song')).catch(() => 0);
  liveNote('fail', '剛才做到一半，網頁被關掉了', `⚠ 停在「${r.msg}」，多半是手機記憶體不夠。${tip}${can ? (tip ? '。' : '') + '按「接著做」會從做完的地方繼續' : '請把檔案再丟一次'}；先關掉其他 App 會更穩`);
  $('liveGo').hidden = !can;
})();
$('liveGo').onclick = () => { if (S.busy) return; $('liveGo').hidden = true; resumeJob().catch(e => log(zh(e), true)); };
// 有沒有圖形加速？沒有的話：教怎麼開，並改用多核心處理器
S.gpuP = (async () => {
  let a = null; if (!/[?&]nogpu=1/.test(location.search)) try { a = await navigator.gpu?.requestAdapter(); } catch { }
  S.nogpu = !a || !!a.info?.isFallbackAdapter || /swiftshader|warp|basic render/i.test([a.info?.vendor, a.info?.architecture, a.info?.description].join(' '));
  if (!S.nogpu) { try { for (const r of await navigator.serviceWorker?.getRegistrations() || []) if (r.active?.scriptURL === new URL('sw.js', import.meta.url).href) await r.unregister(); } catch { } return; }
  if (!PHONE) {
    const edge = /Edg\//.test(navigator.userAgent), d = document.createElement('section'); d.className = 'card bad';
    d.innerHTML = `<b>這個瀏覽器的「圖形加速」沒開，做得出來但會慢很多。</b><br>打開方法：網址列輸入 <b>${edge ? 'edge' : 'chrome'}://settings/system</b> → 打開「在可用時使用圖形加速」→ 按「重新啟動」，再回到這裡。${edge ? '' : '<br>或是直接改用 Edge 打開這個網頁。'}`;
    $('warn').after(d);
  }
  if (!crossOriginIsolated && 'serviceWorker' in navigator && isSecureContext) (async () => {   // 不擋主流程
    try {
      await navigator.serviceWorker.register(new URL('sw.js', import.meta.url)); await navigator.serviceWorker.ready;
      if (!sessionStorage.getItem('mv.coi') && !S.file && !S.busy && !$('lyrics').value) { sessionStorage.setItem('mv.coi', '1'); location.reload(); }
    } catch { }
  })();
})();
(async () => {
  const bad = []; if (!('VideoEncoder' in window) || !('OffscreenCanvas' in window)) bad.push('這個瀏覽器不能做影片，請用電腦版 Chrome 或 Edge 打開。');
  if (PHONE) bad.push('手機可以做，但比電腦慢、去人聲用快速版；做的時候螢幕要開著，不要切到別的 App。一次少勾幾種比較不會當掉。');
  if (bad.length) { $('warn').hidden = false; $('warn').textContent = bad.join(' '); }
  const base = new URL('.', import.meta.url);
  S.tables = Promise.all(['lib/zhconv.json', 'lib/pinyin.json'].map(p => fetch(new URL(p, base)).then(r => { if (!r.ok) throw new Error(p); return r.json(); }))).then(([zh, py]) => { AL.setTables(zh, py); S.ready = true; });
  oldLogo();
  await S.tables;
})().catch(e => { $('warn').hidden = false; $('warn').textContent = '網頁沒有載入完整，請重新整理。' + e.message; });
navigator.storage?.persist?.().catch(() => { });
