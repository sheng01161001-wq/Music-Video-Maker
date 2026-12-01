// 輕量去人聲（手機、沒有獨立顯示卡用）：UVR MDX-Net Karaoke 2，53 MB，去主唱、留和聲
export const MDX = {
  size: 52786726, sha: 'bf32e15105a09c0f7dddd2b67346146334d6f3ecb399ed7638eba2ab07cbf5f4',
  urls: ['Politrees/UVR_resources/resolve/main/models/MDXNet/UVR_MDXNET_KARA_2.onnx', 'Blane187/all_public_uvr_models/resolve/main/UVR_MDXNET_KARA_2.onnx'].map(u => 'https://huggingface.co/' + u),
};
const N = 5120, M = 1024, HOP = 1024, T = 256, F = 2048, CHUNK = HOP * (T - 1), COMP = 1;
const C = new Float64Array(N), S = new Float64Array(N), WIN = new Float64Array(N), REV = new Uint32Array(M);
for (let i = 0; i < N; i++) { C[i] = Math.cos(2 * Math.PI * i / N); S[i] = -Math.sin(2 * Math.PI * i / N); WIN[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N); }
for (let i = 0; i < M; i++) { let r = 0; for (let b = 0; b < 10; b++) r |= ((i >> b) & 1) << (9 - b); REV[i] = r; }
const pr = new Float64Array(M), pi = new Float64Array(M), tr = new Float64Array(N), ti = new Float64Array(N);
/** 5120 點：先做 5 個 1024 點，再合起來 */
function fft(re, im) {
  for (let r = 0; r < 5; r++) {
    for (let i = 0; i < M; i++) { const j = REV[i]; pr[j] = re[i * 5 + r]; pi[j] = im[i * 5 + r]; }
    for (let len = 2; len <= M; len <<= 1) {
      const h = len >> 1, st = N / len;
      for (let i = 0; i < M; i += len) for (let k = 0; k < h; k++) {
        const c = C[k * st], s = S[k * st], u = i + k, v = u + h, xr = pr[v] * c - pi[v] * s, xi = pr[v] * s + pi[v] * c;
        pr[v] = pr[u] - xr; pi[v] = pi[u] - xi; pr[u] += xr; pi[u] += xi;
      }
    }
    tr.set(pr, r * M); ti.set(pi, r * M);
  }
  for (let k = 0; k < N; k++) {
    let a = 0, b = 0; const q = k & (M - 1);
    for (let r = 0; r < 5; r++) { const w = (r * k) % N, x = tr[r * M + q], y = ti[r * M + q]; a += x * C[w] - y * S[w]; b += x * S[w] + y * C[w]; }
    re[k] = a; im[k] = b;
  }
}
const re = new Float64Array(N), im = new Float64Array(N), refl = i => i < 0 ? -i : i >= CHUNK ? 2 * (CHUNK - 1) - i : i;
const PL = F * T;   // 一層的大小；四層＝左實、左虛、右實、右虛
function stft(l, r, X) {
  for (let t = 0; t < T; t++) {
    const p = t * HOP - N / 2;
    for (let i = 0; i < N; i++) { const k = refl(p + i), w = WIN[i]; re[i] = l[k] * w; im[i] = r[k] * w; }
    fft(re, im);
    for (let k = 0; k < F; k++) {
      const n = (N - k) % N, o = k * T + t, a = re[k], b = im[k], c = re[n], d = im[n], z = k < 3 ? 0 : 0.5;
      X[o] = (a + c) * z; X[PL + o] = (b - d) * z; X[2 * PL + o] = (b + d) * z; X[3 * PL + o] = (c - a) * z;
    }
  }
}
const norm = new Float64Array(CHUNK + N);
for (let t = 0; t < T; t++) for (let i = 0; i < N; i++) norm[t * HOP + i] += WIN[i] * WIN[i];
function istft(Y, ol, or) {
  const L = new Float64Array(CHUNK + N), R = new Float64Array(CHUNK + N);
  for (let t = 0; t < T; t++) {
    re.fill(0); im.fill(0);
    for (let k = 1; k < F; k++) {
      const o = k * T + t, lr = Y[o], li = Y[PL + o], rr = Y[2 * PL + o], ri = Y[3 * PL + o];
      re[k] = lr - ri; im[k] = -(li + rr); re[N - k] = lr + ri; im[N - k] = -(rr - li);
    }
    fft(re, im);
    for (let i = 0, p = t * HOP; i < N; i++, p++) { const w = WIN[i] / N; L[p] += re[i] * w; R[p] -= im[i] * w; }
  }
  for (let i = 0; i < CHUNK; i++) { const n = norm[i + N / 2] || 1; ol[i] = L[i + N / 2] / n; or[i] = R[i + N / 2] / n; }
}

/** run(X) 回傳模型輸出（伴奏的頻譜）；回傳主唱 [左, 右] */
export async function splitLite(run, L, R, onP, overlap = 0.25, comp = COMP) {
  const n = L.length, step = Math.floor(CHUNK * (1 - overlap)), vl = new Float32Array(n), vr = new Float32Array(n), wt = new Float32Array(n), w = new Float32Array(CHUNK);
  const ramp = Math.max(4096, CHUNK - step);   // 頭尾重疊的地方漸入漸出
  for (let i = 0; i < CHUNK; i++) w[i] = Math.min(1, (i + 1) / ramp, (CHUNK - i) / ramp);
  const cl = new Float32Array(CHUNK), cr = new Float32Array(CHUNK), ol = new Float32Array(CHUNK), or = new Float32Array(CHUNK), X = new Float32Array(PL * 4);
  const total = Math.max(1, Math.ceil((n - CHUNK) / step) + 1);
  for (let c = 0; c < total; c++) {
    const s = Math.max(0, Math.min(c * step, n - CHUNK));
    cl.fill(0); cr.fill(0); cl.set(L.subarray(s, s + CHUNK)); cr.set(R.subarray(s, s + CHUNK));
    stft(cl, cr, X); const Y = await run(X), D = new Float32Array(PL * 4);
    for (let i = 0; i < D.length; i++) { const y = Y[i]; D[i] = isFinite(y) ? X[i] - y * comp : 0; }
    istft(D, ol, or);
    for (let i = 0, e = Math.min(CHUNK, n - s); i < e; i++) { vl[s + i] += ol[i] * w[i]; vr[s + i] += or[i] * w[i]; wt[s + i] += w[i]; }
    onP?.((c + 1) / total);
  }
  for (let i = 0; i < n; i++) if (wt[i] > 0) { vl[i] /= wt[i]; vr[i] /= wt[i]; }
  return [vl, vr];
}
export const SHAPE = [1, 4, F, T];
