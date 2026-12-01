// KTV 伴奏（背景工作）：去主唱、留和聲 → MP3。模型同 karaoke 資料夾的「和聲多」（Mel-Band RoFormer Karaoke，aufr33/viperx）
import * as ort from 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/ort.webgpu.bundle.min.mjs';
import { mp3 } from './mp3.mjs?v=3.3';
import { getFile, download } from './models.mjs?v=3.3';
import { MDX, SHAPE, splitLite } from './mdx.mjs?v=3.3';
import { lufs, limit, toI16 } from './audio.mjs?v=3.3';

const REPOS = ['Acapellas', 'Project42'], SIZE = 460432035;
const urlOf = r => `https://huggingface.co/${r}/mel-band-roformer-karaoke-webgpu/resolve/main/model_fp16.onnx`;
const N = 2048, HOP = 441, BINS = 1025, CHUNK = 352800, FRAMES = CHUNK / HOP + 1;

async function model() {
  let err;
  for (const r of REPOS) { const f = await getFile(urlOf(r)); if (f?.size === SIZE) return f; }
  for (const r of REPOS) {
    try { await download(urlOf(r)); const f = await getFile(urlOf(r)); if (f?.size === SIZE) return f; err = new Error('檔案大小不對'); } catch (e) { err = e; }
  }
  throw new Error('去人聲模型下載失敗，請確認網路和硬碟空間：' + err.message);
}

// ---------- FFT ----------
const COS = new Float64Array(N / 2), SIN = new Float64Array(N / 2), WIN = new Float64Array(N), REV = new Uint32Array(N);
for (let i = 0; i < N / 2; i++) { COS[i] = Math.cos(2 * Math.PI * i / N); SIN[i] = Math.sin(2 * Math.PI * i / N); }
for (let i = 0; i < N; i++) { WIN[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N); let r = 0; for (let b = 0; b < 11; b++) r |= ((i >> b) & 1) << (10 - b); REV[i] = r; }
function fft(re, im) {
  for (let i = 0; i < N; i++) { const j = REV[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= N; len <<= 1) {
    const h = len >> 1, st = N / len;
    for (let i = 0; i < N; i += len) for (let k = 0; k < h; k++) {
      const c = COS[k * st], s = -SIN[k * st], u = i + k, v = u + h, xr = re[v] * c - im[v] * s, xi = re[v] * s + im[v] * c;
      re[v] = re[u] - xr; im[v] = im[u] - xi; re[u] += xr; im[u] += xi;
    }
  }
}
const re = new Float64Array(N), im = new Float64Array(N);
const refl = i => i < 0 ? -i : i >= CHUNK ? 2 * (CHUNK - 1) - i : i;
/** 左右聲道合成一個複數 FFT；輸出排法照模型說明 t*4100 + (2*freq+ch)*2 + 實/虛 */
function stft(l, r, out) {
  for (let t = 0; t < FRAMES; t++) {
    const p = t * HOP - N / 2;
    for (let i = 0; i < N; i++) { const k = refl(p + i), w = WIN[i]; re[i] = l[k] * w; im[i] = r[k] * w; }
    fft(re, im);
    for (let k = 0, o = t * BINS * 4; k < BINS; k++, o += 4) {
      const n = (N - k) % N, a = re[k], b = im[k], c = re[n], d = im[n];
      out[o] = (a + c) / 2; out[o + 1] = (b - d) / 2; out[o + 2] = (b + d) / 2; out[o + 3] = (c - a) / 2;
    }
  }
}
const norm = new Float64Array(CHUNK + N);
for (let t = 0; t < FRAMES; t++) for (let i = 0; i < N; i++) norm[t * HOP + i] += WIN[i] * WIN[i];
/** 頻譜乘上遮罩再轉回聲音 → 主唱 */
function istft(X, M, ol, or) {
  const L = new Float64Array(CHUNK + N), R = new Float64Array(CHUNK + N);
  for (let t = 0; t < FRAMES; t++) {
    for (let k = 0; k < BINS; k++) {
      const o = t * BINS * 4 + k * 4, ml = (2 * k * FRAMES + t) * 2, mr = ((2 * k + 1) * FRAMES + t) * 2;
      const lr = X[o] * M[ml] - X[o + 1] * M[ml + 1], li = X[o] * M[ml + 1] + X[o + 1] * M[ml];
      const rr = X[o + 2] * M[mr] - X[o + 3] * M[mr + 1], ri = X[o + 2] * M[mr + 1] + X[o + 3] * M[mr];
      const edge = k === 0 || k === N / 2;
      // Z = L + iR；反轉換用「取共軛再做一次正轉換」
      re[k] = lr - (edge ? 0 : ri); im[k] = -((edge ? 0 : li) + rr);
      if (!edge) { re[N - k] = lr + ri; im[N - k] = -(rr - li); }
    }
    fft(re, im);
    for (let i = 0, p = t * HOP; i < N; i++, p++) { const w = WIN[i] / N; L[p] += re[i] * w; R[p] -= im[i] * w; }
  }
  for (let i = 0; i < CHUNK; i++) { const n = norm[i + N / 2] || 1; ol[i] = L[i + N / 2] / n; or[i] = R[i + N / 2] / n; }
}

async function split(sess, L, R) {
  const n = L.length, step = CHUNK / 2, vl = new Float32Array(n), vr = new Float32Array(n), wt = new Float32Array(n), w = new Float32Array(CHUNK);
  for (let i = 0; i < CHUNK; i++) w[i] = 0.001 + 0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / CHUNK);
  const cl = new Float32Array(CHUNK), cr = new Float32Array(CHUNK), ol = new Float32Array(CHUNK), or = new Float32Array(CHUNK), X = new Float32Array(FRAMES * BINS * 4);
  const total = Math.max(1, Math.ceil((n - CHUNK) / step) + 1);
  let bad = 0;
  for (let c = 0; c < total; c++) {
    const s = Math.max(0, Math.min(c * step, n - CHUNK));   // 最後一段往前靠，不補空白
    let ok = false;
    // 完全無聲的片段會讓半精度模型算壞（0 除以 0），加一點聽不到的底噪；還是壞就加大再試一次
    for (const noise of [1e-4, 1e-3]) {
      cl.fill(0); cr.fill(0); cl.set(L.subarray(s, s + CHUNK)); cr.set(R.subarray(s, s + CHUNK));
      for (let i = 0; i < CHUNK; i++) { cl[i] += (Math.random() - 0.5) * noise; cr[i] += (Math.random() - 0.5) * noise; }
      stft(cl, cr, X);
      const inp = new ort.Tensor('float32', X, [1, FRAMES, BINS * 4]), res = await sess.run({ [sess.inputNames[0]]: inp }), out = res[sess.outputNames[0]], M = out.data;
      ok = true; for (let i = 0; i < M.length; i += 31) if (!isFinite(M[i])) { ok = false; break; }
      if (ok) { istft(X, M, ol, or); for (let i = 0; i < CHUNK; i++) if (!isFinite(ol[i]) || !isFinite(or[i])) { ok = false; break; } }
      out.dispose?.(); if (ok) break;
    }
    if (ok) for (let i = 0, e = Math.min(CHUNK, n - s); i < e; i++) { vl[s + i] += ol[i] * w[i]; vr[s + i] += or[i] * w[i]; wt[s + i] += w[i]; }
    else if (++bad > Math.max(1, total * 0.1)) throw new Error('顯示卡算出來的結果不對');
    postMessage({ p: (c + 1) / total });
  }
  for (let i = 0; i < n; i++) if (wt[i] > 0) { vl[i] /= wt[i]; vr[i] /= wt[i]; }
  return [vl, vr];
}

async function high(L, R, ad) {
  if (!ad?.features.has('shader-f16')) throw new Error('顯示卡不支援高品質');
  const f = await model();
  postMessage({ msg: '啟動去人聲，約一分鐘' });
  const sess = await ort.InferenceSession.create(new Uint8Array(await f.arrayBuffer()), { executionProviders: ['webgpu'], graphOptimizationLevel: 'all' });
  try { return await split(sess, L, R); } finally { await sess.release().catch(() => { }); }
}
async function liteModel() {
  for (const u of MDX.urls) { const f = await getFile(u); if (f?.size === MDX.size) return new Uint8Array(await f.arrayBuffer()); }
  let err;
  for (const u of MDX.urls) {
    try {
      let b; try { await download(u); b = await (await getFile(u)).arrayBuffer(); } catch { postMessage({ msg: '下載去人聲模型（只有第一次）' }); const r = await fetch(u); if (!r.ok) throw new Error('下載失敗 ' + r.status); b = await r.arrayBuffer(); }
      const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join('');
      if (h === MDX.sha) return new Uint8Array(b); err = new Error('檔案不對');
    } catch (e) { err = e; }
  }
  throw new Error('去人聲模型下載失敗，請確認網路：' + err.message);
}
async function lite(L, R, ad) {
  const b = await liteModel(), P = p => postMessage({ p, msg: '去主唱、留和聲（快速）' });
  for (const ep of ad ? ['webgpu', 'wasm'] : ['wasm']) {
    try {
      if (ep === 'wasm') postMessage({ slow: true });
      const sess = await ort.InferenceSession.create(b.slice(), { executionProviders: [ep] });
      const run = async x => { const r = await sess.run({ [sess.inputNames[0]]: new ort.Tensor('float32', x, SHAPE) }), o = r[sess.outputNames[0]], d = o.data; o.dispose?.(); return d; };
      let first = true;
      const safe = async x => { const d = await run(x); if (first) { first = false; let s = 0; for (let i = 0; i < d.length; i += 101) s += d[i]; if (!isFinite(s)) throw new Error('顯示卡算出來的結果不對'); } return d; };
      try { return await splitLite(safe, L, R, P, ep === 'wasm' ? 0.05 : 0.25); } finally { await sess.release().catch(() => { }); }
    } catch (e) { if (ep === 'wasm') throw e; console.warn('改用處理器', e.message); }
  }
}

if (self.crossOriginIsolated) ort.env.wasm.numThreads = Math.max(1, Math.min(8, Math.floor((navigator.hardwareConcurrency || 4) / 2)));
onmessage = async ({ data: { L, R, mode, nogpu } }) => {
  const hb = setInterval(() => postMessage({ alive: 1 }), 1000);   // 每秒報平安
  try {
    let ad = nogpu ? null : await navigator.gpu?.requestAdapter().catch(() => null); if (ad?.info?.isFallbackAdapter) ad = null;
    // 自動：有獨立顯示卡（或蘋果電腦）用高品質，其他用快速；高品質跑不動就改快速
    const strong = ad?.features.has('shader-f16') && /nvidia|amd|apple/i.test(ad.info?.vendor || '');
    let q = mode === 'high' || (mode === 'auto' && strong) ? 'high' : 'lite', out;
    if (q === 'high') try { out = await high(L, R, ad); } catch (e) { console.warn(e); postMessage({ fell: true }); return; }   // 顯示卡可能已經當掉，換一個乾淨的背景工作做快速版
    if (!out) out = await lite(L, R, ad);
    const [vl, vr] = out;
    // 伴奏 = 原曲 − 主唱；兩個用同樣的音量（伴奏約 -14，留空間給人唱）
    const bl = new Float32Array(L.length), br = new Float32Array(L.length);
    for (let i = 0; i < L.length; i++) { bl[i] = L[i] - vl[i]; br[i] = R[i] - vr[i]; }
    const l0 = lufs(bl, br), gain = 10 ** (Math.max(-20, Math.min(20, isFinite(l0) ? -14 - l0 : 0)) / 20);
    const [BL, BR] = limit(bl, br, gain), [VL, VR] = limit(vl, vr, gain);
    const back = mp3(BL, BR, p => postMessage({ p: p / 2, msg: '存成 MP3' })), lead = mp3(VL, VR, p => postMessage({ p: 0.5 + p / 2, msg: '存成 MP3' }));
    const after = lufs(BL, BR), mono = new Float32Array(L.length), rms = new Float32Array(Math.ceil(L.length / 441));
    for (let i = 0; i < mono.length; i++) mono[i] = (vl[i] + vr[i]) / 2;
    for (let f = 0; f < rms.length; f++) { let s = 0, n = 0; for (let i = f * 441 - 220; i < f * 441 + 661; i++) if (i >= 0 && i < mono.length) { s += mono[i] * mono[i]; n++; } rms[f] = Math.sqrt(s / Math.max(1, n)); }
    const iL = toI16(BL), iR = toI16(BR);
    postMessage({ done: { L: iL, R: iR, back, lead, lufs: after, mono, rms, q } }, [iL.buffer, iR.buffer, mono.buffer, rms.buffer]);
  } catch (e) { console.error(e); postMessage({ error: e.message || String(e) }); }
  finally { clearInterval(hb); }
};
