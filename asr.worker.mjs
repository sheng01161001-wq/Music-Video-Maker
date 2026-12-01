// 聽歌（背景工作）：Whisper 語音辨識，全部在自己電腦跑，音檔不會上傳
import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';

import { dir, nameOf, getFile, save, download } from './models.mjs?v=3.1';
if (self.crossOriginIsolated && env.backends?.onnx?.wasm) env.backends.onnx.wasm.numThreads = Math.max(1, Math.min(8, Math.floor((navigator.hardwareConcurrency || 4) / 2)));
env.allowLocalModels = false; env.useBrowserCache = false;
// 不能寫成頂層 await：會漏掉主程式第一個訊息
const ready = (async () => {
 try {
  await dir(); env.useCustomCache = true;
  env.customCache = {
    async match(k) {
      const f = await getFile(k); if (f) return new Response(f, { headers: { 'content-length': String(f.size) } });
    },
    async put(k, res) {
      try { await save(nameOf(k), res); } catch (e) { console.warn('模型沒存起來', e.message); }
    },
  };
 } catch { env.useBrowserCache = true; }
})();

// 大檔案自己邊下載邊存（一次塞整包給瀏覽器會存不進去）
async function prefetch(model, names) {
  if (!env.useCustomCache) return;
  for (const f of names) {
    const url = `https://huggingface.co/${model}/resolve/main/onnx/${f}`;
    try {
      if (await env.customCache.match(url)) continue;
      await download(url);
    } catch (e) { console.warn('先下載失敗', e.message); }
  }
}

let pipe, calls = 0, total = 1, report = false;
let onGpu = false, perChar = true, lv = 0;
const SMALLER = 'onnx-community/whisper-base_timestamped';   // 手機記憶體不夠時用的更小模型（約 80～130 MB）
async function load(noGpu, lite) {
  let gpu = null; try { gpu = noGpu ? null : await navigator.gpu?.requestAdapter(); if (gpu?.info?.isFallbackAdapter) gpu = null; } catch { }
  const files = {};
  const progress_callback = x => {
    if (x.status !== 'progress' || !x.total) return; files[x.file] = [x.loaded, x.total];
    const v = Object.values(files); postMessage({ load: v.reduce((a, b) => a + b[0], 0), size: v.reduce((a, b) => a + b[1], 0) });
  };
  const make = (m, device, dtype) => pipeline('automatic-speech-recognition', m, { device, dtype, progress_callback });
  if (gpu && lite && lv > 1) gpu = null;   // 之前當掉兩次：改用處理器（慢，但最省）
  if (gpu && lite) {   // 手機：小模型（約 220～300 MB）
    const f16 = gpu.features.has('shader-f16'), m = lv ? SMALLER : 'onnx-community/whisper-small_timestamped', e = 'q4', d = f16 ? 'q4f16' : 'q4';
    await prefetch(m, [`encoder_model_${e}.onnx`, `decoder_model_merged_${d}.onnx`]);
    try { pipe = await make(m, 'webgpu', { encoder_model: e, decoder_model_merged: d }); onGpu = true; } catch (e) { console.warn('顯示晶片模式失敗', e.message); }
  } else if (gpu) {
    const d = gpu.features.has('shader-f16') ? 'q4f16' : 'q4';
    await prefetch('onnx-community/whisper-large-v3-turbo_timestamped', [`encoder_model_${d}.onnx`, `decoder_model_merged_${d}.onnx`]);
    try { pipe = await make('onnx-community/whisper-large-v3-turbo_timestamped', 'webgpu', { encoder_model: d, decoder_model_merged: d }); onGpu = true; } catch (e) { console.warn('顯示卡模式失敗', e.message); }
  }
  if (!pipe) { postMessage({ slow: true }); pipe = await make(lite && lv ? SMALLER : 'onnx-community/whisper-small_timestamped', 'wasm', { encoder_model: 'q8', decoder_model_merged: 'q8' }); }
  const tok = pipe.tokenizer, cw = tok.combineTokensIntoWords.bind(tok);   // 預設會把整句中文黏成一塊，改成逐字
  tok.combineTokensIntoWords = (t, l, ...r) => cw(t, perChar ? 'chinese' : l, ...r);
  const g = pipe.model.generate.bind(pipe.model);
  pipe.model.generate = async (...a) => { const r = await g(...a); calls++; if (report) postMessage({ asr: Math.min(1, calls / total) }); return r; };
}
// 逐字拆的時候英文單字會被拆成幾塊，黏回一個單字
const glue = list => { const out = []; for (const c of list) { const p = out[out.length - 1]; if (p && /[a-z0-9']$/i.test(p.text) && /^[a-z0-9']/i.test(c.text) && c.s - p.e < 0.5) { p.text += c.text; p.e = c.e; } else out.push(c); } return out; };
const clean = (chunks, off = 0) => glue((chunks || []).filter(c => c.timestamp && c.timestamp[0] != null).map(c => ({ s: c.timestamp[0] + off, e: (c.timestamp[1] ?? c.timestamp[0] + 0.3) + off, text: c.text })));

onmessage = async ({ data: m }) => {
  const hb = setInterval(() => postMessage({ alive: 1 }), 1000);   // 每秒報平安，畫面才知道沒當掉
  try {
    await ready; lv = m.lv || 0; if (!pipe) await load(!!m.nogpu, m.lite);
    perChar = m.lang === 'zh' || m.lang === 'ja';
    const opt = { language: m.lang, task: 'transcribe', return_timestamps: 'word' }, sec = m.y.length / 16000;
    opt.max_new_tokens = Math.ceil(Math.min(30, sec) * 8) + 20;   // 聽不清楚時會一直鬼打牆，限制長度
    if (m.long && sec > 29.5) { calls = 0; total = Math.ceil(Math.max(0, sec - 30) / 20) + 1; report = true; Object.assign(opt, { chunk_length_s: 30, stride_length_s: 5 }); } else report = false;
    let r;
    try { r = await pipe(m.y, opt); } catch (e) {   // 顯示卡記憶體不夠之類：改用處理器再試一次
      if (!onGpu) throw e;
      onGpu = false; try { await pipe.dispose(); } catch { } pipe = null; await load(true, m.lite); calls = 0; r = await pipe(m.y, opt);
    }
    report = false;
    postMessage({ id: m.id, heard: clean(r.chunks, m.off || 0) });
  } catch (e) { postMessage({ id: m.id, error: e.message || String(e) }); }
  finally { clearInterval(hb); }
};
