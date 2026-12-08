// 音檔解碼、響度母帶（-10 LUFS）、頻譜
export const SR = 44100, FPS = 30;

// 瀏覽器不能直接讀的（部分 MP4、MOV、MKV），把裡面的聲音一段一段拆出來
async function demux(file) {
  const { Input, ALL_FORMATS, BlobSource, AudioBufferSink } = await import('./lib/mediabunny.min.mjs?v=4.5');
  const inp = new Input({ formats: ALL_FORMATS, source: new BlobSource(file) });
  try {
    const tr = await inp.getPrimaryAudioTrack(); if (!tr) throw new Error('這個檔案裡沒有聲音');
    if (!(await tr.canDecode())) throw new Error('這個檔案的聲音格式讀不到，請換成 mp3、wav 或 mp4');
    const parts = []; let sr = 0, end = 0, ch = 1;
    for await (const { buffer: b, timestamp: t } of new AudioBufferSink(tr).buffers()) { sr ||= b.sampleRate; ch = Math.max(ch, b.numberOfChannels); parts.push([b, t]); end = Math.max(end, t + b.duration); }
    if (!parts.length) throw new Error('這個檔案裡沒有聲音');
    const all = new AudioBuffer({ numberOfChannels: ch, length: Math.max(1, Math.ceil(end * sr) + 1), sampleRate: sr });
    for (const [b, t] of parts) {
      const at = Math.round(t * sr);
      for (let c = 0; c < ch; c++) { const d = b.getChannelData(Math.min(c, b.numberOfChannels - 1)); all.copyToChannel(at < 0 ? d.subarray(Math.min(d.length, -at)) : d, c, Math.max(0, at)); }
    }
    return all;
  } finally { inp.dispose?.(); }
}
// 轉成 44.1k 雙聲道；5.1 聲道要混音，不能只拿前兩軌（人聲在中間那軌）
async function stereo(a) {
  if (a.sampleRate === SR && a.numberOfChannels <= 2) return a;
  const r = new OfflineAudioContext(2, Math.max(1, Math.ceil(a.duration * SR)), SR), s = r.createBufferSource();
  s.buffer = a; s.connect(r.destination); s.start();
  return r.startRendering();
}
const VIDEO = /\.(mp4|m4v|mov|webm|mkv)$/i;
/** 影片：不整個讀進記憶體，只把聲音那一軌原封不動拆成小檔（不用重新壓，很快） */
async function pullAudio(file, onP) {
  const { Input, ALL_FORMATS, BlobSource, Output, Mp4OutputFormat, BufferTarget, Conversion } = await import('./lib/mediabunny.min.mjs?v=4.5');
  const inp = new Input({ formats: ALL_FORMATS, source: new BlobSource(file) });
  try {
    const tr = await inp.getPrimaryAudioTrack(); if (!tr) throw new Error('這個檔案裡沒有聲音');
    if (tr.codec !== 'aac') return null;
    const out = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
    const cv = await Conversion.init({ input: inp, output: out, video: { discard: true }, showWarnings: false });
    if (!cv.isValid || cv.utilizedTracks.length !== 1) return null;
    let last = -1; cv.onProgress = p => { if (p - last >= 0.01) { last = p; onP?.(p); } }; await cv.execute();
    return new Blob([out.target.buffer], { type: 'audio/mp4' });
  } finally { inp.dispose?.(); }
}
/** 回傳 src：之後播放、接著做都用它（影片的話就是拆出來的小聲音檔） */
export async function decode(file, onP) {
  let a, src = file; const dec = async b => new OfflineAudioContext(2, SR, SR).decodeAudioData(await b.arrayBuffer());
  if (VIDEO.test(file.name) || /^video\//.test(file.type) || file.size > 120e6) {
    let m = null; try { m = await pullAudio(file, onP); } catch (e) { if (/沒有聲音/.test(e.message)) throw e; console.warn('拆聲音失敗', e); }
    if (m) try { a = await dec(m); src = m; } catch { }
    if (!a) try { a = await demux(file); } catch (e) { if (/沒有聲音/.test(e.message) || file.size > 300e6) throw e; }
  }
  if (!a) try { a = await dec(file); } catch { a = await demux(file); }
  a = await stereo(a);
  const L = a.getChannelData(0), R = a.numberOfChannels > 1 ? a.getChannelData(1) : L;   // 直接用，不多複製一份
  return { L, R, dur: L.length / SR, src };
}

/** 瀏覽器播不出原檔時，給預覽播放用 */
export function wavBlob(L, R) {
  const n = L.length, h = new DataView(new ArrayBuffer(44)), d = new Int16Array(n * 2), put = (o, s) => { for (let i = 0; i < s.length; i++) h.setUint8(o + i, s.charCodeAt(i)); };
  put(0, 'RIFF'); h.setUint32(4, 36 + n * 4, true); put(8, 'WAVEfmt '); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 2, true); h.setUint32(24, SR, true); h.setUint32(28, SR * 4, true); h.setUint16(32, 4, true); h.setUint16(34, 16, true); put(36, 'data'); h.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) { d[2 * i] = Math.max(-1, Math.min(1, L[i])) * 32767; d[2 * i + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; }
  return new Blob([h.buffer, d], { type: 'audio/wav' });
}

/** 手機預覽用：單聲道 16 位元 WAV（手機播 MP3 時「播到第幾秒」常常不準，越後面差越多；WAV 一定準） */
export function monoWav(y, sr = SR) {
  const n = y.length, h = new DataView(new ArrayBuffer(44)), d = new Int16Array(n), put = (o, s) => { for (let i = 0; i < s.length; i++) h.setUint8(o + i, s.charCodeAt(i)); };
  put(0, 'RIFF'); h.setUint32(4, 36 + n * 2, true); put(8, 'WAVEfmt '); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 1, true); h.setUint32(24, sr, true); h.setUint32(28, sr * 2, true); h.setUint16(32, 2, true); h.setUint16(34, 16, true); put(36, 'data'); h.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) d[i] = Math.max(-1, Math.min(1, y[i])) * 32767;
  return new Blob([h.buffer, d], { type: 'audio/wav' });
}
/** 省記憶體：出片用的聲音存成 16 位元 */
export function toI16(a) { const o = new Int16Array(a.length); for (let i = 0; i < a.length; i++) o[i] = Math.max(-32768, Math.min(32767, Math.round(a[i] * 32767))); return o; }
export function toMono(L, R) {
  const y = new Float32Array(L.length);
  for (let i = 0; i < y.length; i++) y[i] = (L[i] + R[i]) / 2;
  return y;
}

export async function to16k(y) {
  const n = Math.ceil(y.length / SR * 16000), o = new OfflineAudioContext(1, Math.max(1, n), 16000);
  const b = o.createBuffer(1, y.length, SR); b.copyToChannel(y, 0);
  const s = o.createBufferSource(); s.buffer = b; s.connect(o.destination); s.start();
  return (await o.startRendering()).getChannelData(0).slice();
}

// K 加權（ITU-R BS.1770，用解析式換算到 44.1k）
function kWeights(fs) {
  let K = Math.tan(Math.PI * 1681.974450955533 / fs), Q = 0.7071752369554196;
  const Vh = 10 ** (3.999843853973347 / 20), Vb = Vh ** 0.4996667741545416;
  let a0 = 1 + K / Q + K * K;
  const A = [(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0];
  K = Math.tan(Math.PI * 38.13547087602444 / fs); Q = 0.5003270373238773; a0 = 1 + K / Q + K * K;
  return [A, [1, -2, 1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]];
}
export function lufs(L, R) {
  const hop = Math.round(SR * 0.1), nb = Math.floor(L.length / hop), pw = new Float64Array(Math.max(0, nb));
  for (const ch of [L, R]) {
    const [f, g] = kWeights(SR);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0;
    for (let b = 0, i = 0; b < nb; b++) {
      let s = 0;
      for (let k = 0; k < hop; k++, i++) {
        const x = ch[i], y = f[0] * x + f[1] * x1 + f[2] * x2 - f[3] * y1 - f[4] * y2;
        const z = g[0] * y + g[1] * y1 + g[2] * y2 - g[3] * z1 - g[4] * z2;
        x2 = x1; x1 = x; y2 = y1; y1 = y; z2 = z1; z1 = z; s += z * z;
      }
      pw[b] += s / hop;
    }
  }
  const bl = []; for (let i = 0; i + 4 <= nb; i++) bl.push((pw[i] + pw[i + 1] + pw[i + 2] + pw[i + 3]) / 4);
  const db = p => -0.691 + 10 * Math.log10(p), mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  let g = bl.filter(p => p > 0 && db(p) > -70); if (!g.length) return -Infinity;
  const th = db(mean(g)) - 10; g = g.filter(p => db(p) > th);
  return db(mean(g));
}

/** 放大＋預看 5ms 限幅器（峰值不超過 lim） */
export function limit(L, R, gain, lim = 0.84) {
  const n = L.length, look = Math.round(SR * 0.005), rel = Math.exp(-1 / (SR * 0.08));
  const oL = new Float32Array(n), oR = new Float32Array(n);
  const need = i => { const p = Math.max(Math.abs(L[i]), Math.abs(R[i])) * gain; return p > lim ? lim / p : 1; };
  // 滑動最小值（單調佇列）→ 移動平均平滑 → 慢慢放開
  const dq = new Int32Array(look + 2), val = new Float32Array(look + 2); let h = 0, t = 0; const M = look + 2;
  const box = new Float32Array(look).fill(1); let sum = look, bi = 0, env = 1, nx = 0;
  const push = i => { const v = need(i); while (t !== h && val[(t - 1 + M) % M] >= v) t = (t - 1 + M) % M; dq[t] = i; val[t] = v; t = (t + 1) % M; };
  // 輸出比平均晚一點，等於往前看 look 個樣本
  for (let i = 0; i < n; i++) {
    while (nx < n && nx <= i + look - 1) push(nx++);
    while (h !== t && dq[h] < i) h = (h + 1) % M;
    const m = h !== t ? val[h] : 1;
    env = m < env ? m : 1 - (1 - env) * rel; if (env > m) env = m;
    sum += env - box[bi]; box[bi] = env; bi = (bi + 1) % look;
    let g = Math.min(sum / look, 1);
    const p = Math.max(Math.abs(L[i]), Math.abs(R[i])) * gain * g; if (p > lim) g *= lim / p;
    oL[i] = L[i] * gain * g; oR[i] = R[i] * gain * g;
  }
  return [oL, oR];
}
export function master(L, R, target = -10) {
  const before = lufs(L, R);
  if (!isFinite(before)) return { L, R, before, after: before };
  let db = target - before + 0.6, best = null;
  for (let k = 0; k < 3; k++) {
    const [a, b] = limit(L, R, 10 ** (db / 20)), after = lufs(a, b);
    if (!best || Math.abs(after - target) < Math.abs(best.after - target)) best = { L: a, R: b, before, after };
    if (Math.abs(after - target) < 0.25) break;
    db += target - after;
  }
  return best;
}

// ---------- 頻譜：先把整首每一格都算好 ----------
const NB = 64, N = 4096;
function fftMag(re, im) {
  for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { const t = re[i]; re[i] = re[j]; re[j] = t; } }
  for (let len = 2; len <= N; len <<= 1) {
    const h = len >> 1, st = N / len;
    for (let i = 0; i < N; i += len) for (let k = 0; k < h; k++) {
      const c = COS[k * st], s = -SIN[k * st], u = i + k, v = u + h;
      const xr = re[v] * c - im[v] * s, xi = re[v] * s + im[v] * c;
      re[v] = re[u] - xr; im[v] = im[u] - xi; re[u] += xr; im[u] += xi;
    }
  }
}
const COS = new Float64Array(N / 2), SIN = new Float64Array(N / 2), WIN = new Float64Array(N);
for (let i = 0; i < N / 2; i++) { COS[i] = Math.cos(2 * Math.PI * i / N); SIN[i] = Math.sin(2 * Math.PI * i / N); }
for (let i = 0; i < N; i++) WIN[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1));

export async function spectrum(y, onProgress) {
  const frames = Math.max(1, Math.ceil(y.length / SR * FPS)), band = [];
  for (let i = 0; i < NB; i++) {
    const a = 45 * (200 ** (i / NB)), b = 45 * (200 ** ((i + 1) / NB));
    let lo = Math.ceil(a * N / SR), hi = Math.ceil(b * N / SR) - 1;
    if (hi < lo) lo = hi = Math.round(a * N / SR);
    band.push([lo, hi]);
  }
  const db = new Float32Array(frames * NB), re = new Float64Array(N), im = new Float64Array(N);
  for (let f = 0; f < frames; f++) {
    const c = Math.round(f / FPS * SR) - N / 2; im.fill(0);
    for (let i = 0; i < N; i++) re[i] = (y[c + i] || 0) * WIN[i];
    fftMag(re, im);
    for (let b = 0; b < NB; b++) {
      let s = 0; for (let k = band[b][0]; k <= band[b][1]; k++) s += Math.hypot(re[k], im[k]);
      db[f * NB + b] = 20 * Math.log10(s / (band[b][1] - band[b][0] + 1) + 1e-6);
    }
    if (f % 300 === 0) { onProgress?.(f / frames); await new Promise(r => setTimeout(r)); }
  }
  const out = new Float32Array(frames * NB), prev = new Float32Array(NB), tmp = new Float32Array(NB);
  const lo = [], hi = [];
  for (let b = 0; b < NB; b++) {
    const s = []; for (let f = Math.floor(frames * 0.03); f < frames * 0.97; f += Math.max(1, Math.floor(frames / 400))) s.push(db[f * NB + b]);
    s.sort((x, z) => x - z); lo.push(s[Math.floor(s.length * 0.2)] ?? 0); hi.push(s[Math.floor(s.length * 0.99)] ?? 1);
  }
  for (let f = 0; f < frames; f++) {
    for (let b = 0; b < NB; b++) {
      const v = Math.min(1, Math.max(0, (db[f * NB + b] - lo[b]) / (hi[b] - lo[b] + 1e-6))) ** 1.6, p = prev[b];
      prev[b] = v > p ? p * 0.35 + v * 0.65 : p * 0.85 + v * 0.15;
    }
    for (let b = 0; b < NB; b++) tmp[b] = 0.25 * (prev[b - 1] || 0) + 0.5 * prev[b] + 0.25 * (prev[b + 1] || 0);
    out.set(tmp, f * NB);
  }
  return out;
}
export { NB };
