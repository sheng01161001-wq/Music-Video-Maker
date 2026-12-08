// 壓 MP3（320k），並加上 Info／LAME 標記：播放器才知道要略過開頭的編碼延遲，歌詞才對得準
import { Mp3Encoder } from './lib/lamejs.mjs?v=4.0';
const SR = 44100, DELAY = 576;

export function infoFrame(audioBytes, frames, samples) {
  const f = new Uint8Array(1044), v = new DataView(f.buffer);
  f.set([0xff, 0xfb, 0xe0, 0x04]);                         // MPEG1 Layer3、320k、44.1k、立體聲
  const put = (o, s) => { for (let i = 0; i < s.length; i++) f[o + i] = s.charCodeAt(i); };
  put(36, 'Info'); v.setUint32(40, 0x0f); v.setUint32(44, frames); v.setUint32(48, audioBytes + f.length);
  for (let i = 0; i < 100; i++) f[52 + i] = Math.floor(i * 256 / 100);
  v.setUint32(152, 100); put(156, 'LAME3.100'); f[165] = 0x01; f[176] = 255;
  const pad = Math.max(0, Math.min(4095, frames * 1152 - DELAY - samples));
  f[177] = DELAY >> 4; f[178] = ((DELAY & 15) << 4) | (pad >> 8); f[179] = pad & 255;
  v.setUint32(184, audioBytes + f.length);
  // 標記的檢查碼（CRC-16，前 190 個位元組）
  let c = 0; for (let i = 0; i < 190; i++) { c ^= f[i]; for (let k = 0; k < 8; k++) c = c & 1 ? (c >> 1) ^ 0xa001 : c >> 1; }
  v.setUint16(190, c);
  return f;
}

export function mp3(L, R, onP) {
  const n0 = L.length, n = n0 + 1152 * 2, e = new Mp3Encoder(2, SR, 320), B = 1152 * 64, out = [], a = new Int16Array(B), b = new Int16Array(B);   // 後面多補一點空白，尾巴才不會被切掉
  const q = x => Math.max(-32768, Math.min(32767, Math.round((x || 0) * 32767)));
  let bytes = 0; const add = d => { if (d.length) { out.push(new Uint8Array(d)); bytes += d.length; } };
  for (let s = 0; s < n; s += B) {
    const m = Math.min(B, n - s);
    for (let i = 0; i < m; i++) { a[i] = q(L[s + i]); b[i] = q(R[s + i]); }
    add(e.encodeBuffer(a.subarray(0, m), b.subarray(0, m))); onP?.(s / n);
  }
  add(e.flush());
  const frames = Math.round(bytes / (144 * 320000 / SR));
  return new Blob([infoFrame(bytes, frames, n0), ...out], { type: 'audio/mpeg' });
}
