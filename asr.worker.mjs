// 聽歌（背景工作）：Whisper 語音辨識，全部在自己電腦跑，音檔不會上傳
import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';

// 模型存進瀏覽器自己的檔案區（大檔案放一般快取有時會失敗），下次不用再下載
const dir = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('mv-models', { create: true });
const nameOf = k => String(k?.url || k).replace(/[^a-z0-9._-]/gi, '_').slice(-180);
env.allowLocalModels = false; env.useBrowserCache = false;
// 不能寫成頂層 await：會漏掉主程式第一個訊息
const ready = (async () => {
 try {
  await dir(); env.useCustomCache = true;
  env.customCache = {
    async match(k) {
      try { const f = await (await (await dir()).getFileHandle(nameOf(k))).getFile(); if (!f.size) return; return new Response(f, { headers: { 'content-length': String(f.size) } }); } catch { }
    },
    async put(k, res) {
      try { await save(nameOf(k), res); } catch (e) { console.warn('模型沒存起來', e.message); }
    },
  };
 } catch { env.useBrowserCache = true; }
})();

async function save(n, res, onBytes) {
  const d = await dir(), h = await d.getFileHandle(n + '.part', { create: true }), acc = await h.createSyncAccessHandle();
  let at = 0;
  try { acc.truncate(0); const rd = res.body.getReader(); for (; ;) { const { done, value } = await rd.read(); if (done) break; at += acc.write(value, { at }); onBytes?.(at); } acc.flush(); } finally { acc.close(); }
  const len = +(res.headers.get('content-length') || 0);
  if (len && !res.headers.get('content-encoding') && len !== at) { await d.removeEntry(n + '.part'); throw new Error('下載不完整'); }
  await h.move(n);
}
// 大檔案自己邊下載邊存（一次塞整包給瀏覽器會存不進去）
async function prefetch(model, names) {
  if (!env.useCustomCache) return;
  for (const f of names) {
    const url = `https://huggingface.co/${model}/resolve/main/onnx/${f}`;
    try {
      if (await env.customCache.match(url)) continue;
      const r = await fetch(url); if (!r.ok) continue;
      const size = +(r.headers.get('content-length') || 0); let last = 0;
      await save(nameOf(url), r, n => { if (n - last > 3e6) { last = n; postMessage({ load: n, size, dl: true }); } });
    } catch (e) { console.warn('先下載失敗', e.message); }
  }
}

let pipe, calls = 0, total = 1, report = false;
let onGpu = false;
async function load(noGpu) {
  let gpu = null; try { gpu = noGpu ? null : await navigator.gpu?.requestAdapter(); if (gpu?.info?.isFallbackAdapter) gpu = null; } catch { }
  const files = {};
  const progress_callback = x => {
    if (x.status !== 'progress' || !x.total) return; files[x.file] = [x.loaded, x.total];
    const v = Object.values(files); postMessage({ load: v.reduce((a, b) => a + b[0], 0), size: v.reduce((a, b) => a + b[1], 0) });
  };
  const make = (m, device, dtype) => pipeline('automatic-speech-recognition', m, { device, dtype, progress_callback });
  if (gpu) {
    const d = gpu.features.has('shader-f16') ? 'q4f16' : 'q4';
    await prefetch('onnx-community/whisper-large-v3-turbo_timestamped', [`encoder_model_${d}.onnx`, `decoder_model_merged_${d}.onnx`]);
    try { pipe = await make('onnx-community/whisper-large-v3-turbo_timestamped', 'webgpu', { encoder_model: d, decoder_model_merged: d }); onGpu = true; } catch (e) { console.warn('顯示卡模式失敗', e.message); }
  }
  if (!pipe) { postMessage({ slow: true }); pipe = await make('onnx-community/whisper-small_timestamped', 'wasm', { encoder_model: 'q8', decoder_model_merged: 'q8' }); }
  const g = pipe.model.generate.bind(pipe.model);
  pipe.model.generate = async (...a) => { const r = await g(...a); calls++; if (report) postMessage({ asr: Math.min(1, calls / total) }); return r; };
}
const clean = (chunks, off = 0) => (chunks || []).filter(c => c.timestamp && c.timestamp[0] != null).map(c => ({ s: c.timestamp[0] + off, e: (c.timestamp[1] ?? c.timestamp[0] + 0.3) + off, text: c.text }));

onmessage = async ({ data: m }) => {
  try {
    await ready; if (!pipe) await load();
    const opt = { language: m.lang, task: 'transcribe', return_timestamps: 'word' }, sec = m.y.length / 16000;
    opt.max_new_tokens = Math.ceil(Math.min(30, sec) * 8) + 20;   // 聽不清楚時會一直鬼打牆，限制長度
    if (m.long && sec > 29.5) { calls = 0; total = Math.ceil(Math.max(0, sec - 30) / 20) + 1; report = true; Object.assign(opt, { chunk_length_s: 30, stride_length_s: 5 }); } else report = false;
    let r;
    try { r = await pipe(m.y, opt); } catch (e) {   // 顯示卡記憶體不夠之類：改用處理器再試一次
      if (!onGpu) throw e;
      onGpu = false; try { await pipe.dispose(); } catch { } pipe = null; await load(true); calls = 0; r = await pipe(m.y, opt);
    }
    report = false;
    postMessage({ id: m.id, heard: clean(r.chunks, m.off || 0) });
  } catch (e) { postMessage({ id: m.id, error: e.message || String(e) }); }
};
