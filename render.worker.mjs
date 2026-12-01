// 出片（背景工作）：一格一格畫 → 壓成 MP4
import { loadFonts } from './draw.mjs?v=2.8';
import { makeScene } from './styles.mjs?v=2.8';
import { KtvScene, loadKtvFonts } from './ktvdraw.mjs?v=2.8';
import { SR, FPS } from './audio.mjs?v=2.8';
import { Output, Mp4OutputFormat, BufferTarget, CanvasSource, AudioSampleSource, AudioSample, canEncodeAudio, canEncodeVideo } from './lib/mediabunny.min.mjs?v=2.8';

self.onmessage = async ({ data: o }) => {
  try {
    await loadFonts(self.location.href); if (o.ktv) await loadKtvFonts(self.location.href, [o.titleFont, o.lyricFont]);
    const { W, H, L, R, start, dur, fade } = o;
    const sc = o.ktv ? new KtvScene(o) : makeScene(o), cv = new OffscreenCanvas(W, H), x = cv.getContext('2d', { alpha: false });
    if (!(await canEncodeVideo('avc', { width: W, height: H, bitrate: 5e6 }))) throw new Error('這個瀏覽器不能壓 H.264 影片，請改用電腦版 Chrome 或 Edge');
    const acodec = (await canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: SR, bitrate: 192000 })) ? 'aac' : 'opus';
    const out = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
    const vs = new CanvasSource(cv, { codec: 'avc', bitrate: o.bitrate || 5e6, keyFrameInterval: 4, latencyMode: 'quality' });
    const as = new AudioSampleSource({ codec: acodec, bitrate: 192000 });
    out.addVideoTrack(vs, { frameRate: FPS }); out.addAudioTrack(as); await out.start();
    const n = Math.max(1, Math.floor(dur * FPS)), s0 = Math.round(start * SR), sn = Math.round(n / FPS * SR); let ap = 0;
    const K = L instanceof Int16Array ? 1 / 32767 : 1;
    const env = t => fade ? Math.max(0, Math.min(1, t / 0.6, (dur - t) / 1.5)) : 1;
    const pushAudio = async until => {
      while (ap < sn && ap < until) {
        const len = Math.min(SR, sn - ap), d = new Float32Array(len * 2);
        for (let i = 0; i < len; i++) { const k = s0 + ap + i, g = env((ap + i) / SR) * K; d[i] = (L[k] || 0) * g; d[len + i] = (R[k] || 0) * g; }
        const smp = new AudioSample({ data: d, format: 'f32-planar', numberOfChannels: 2, sampleRate: SR, timestamp: ap / SR });
        await as.add(smp); smp.close(); ap += len;
      }
    };
    for (let f = 0; f < n; f++) {
      const t = f / FPS;
      if (f % FPS === 0) { await pushAudio((t + 1) * SR); self.postMessage({ p: f / n }); }
      sc.draw(x, start + t, env(t)); await vs.add(t, 1 / FPS);
    }
    await pushAudio(sn); vs.close(); as.close(); await out.finalize();
    // 封面：第 2 秒
    sc.draw(x, start + Math.min(2, dur / 2)); const cover = await cv.convertToBlob({ type: 'image/jpeg', quality: 0.92 });
    const buf = out.target.buffer; self.postMessage({ done: buf, cover, acodec }, [buf]);
  } catch (e) { self.postMessage({ error: e.message || String(e) }); }
};
