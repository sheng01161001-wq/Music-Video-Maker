// 出片（背景工作）：一格一格畫 → 壓成 MP4
import { loadFonts, setFonts } from './draw.mjs?v=3.4';
import { makeScene } from './styles.mjs?v=3.4';
import { KtvScene, loadKtvFonts } from './ktvdraw.mjs?v=3.4';
import { SR, FPS } from './audio.mjs?v=3.4';
import { Output, Mp4OutputFormat, BufferTarget, StreamTarget, CanvasSource, AudioSampleSource, AudioSample, canEncodeAudio, canEncodeVideo } from './lib/mediabunny.min.mjs?v=3.4';

self.onmessage = async ({ data: o }) => {
  try {
    await loadFonts(self.location.href); await loadKtvFonts(self.location.href, [o.titleFont, o.lyricFont]); if (!o.ktv) setFonts(o.titleFont, o.lyricFont);
    const { W, H, L, R, start, dur, fade } = o;
    const sc = o.ktv ? new KtvScene(o) : makeScene(o), z = o.scale || 1, cw = Math.round(W * z / 2) * 2, ch = Math.round(H * z / 2) * 2, cv = new OffscreenCanvas(cw, ch), x = cv.getContext('2d', { alpha: false }); x.setTransform(cw / W, 0, 0, ch / H, 0, 0);   // 畫面照 1080p 排版，小畫質等比縮
    if (!(await canEncodeVideo('avc', { width: cw, height: ch, bitrate: 5e6 }))) throw new Error('這個瀏覽器不能壓 H.264 影片，請改用電腦版 Chrome 或 Edge');
    const acodec = (await canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: SR, bitrate: 192000 })) ? 'aac' : 'opus';
    // 手機：邊做邊寫進瀏覽器的檔案區，不要整支影片放在記憶體
    let acc = null, target = null;
    if (o.disk) try { const d = await (await navigator.storage.getDirectory()).getDirectoryHandle('mv-out', { create: true }), fh = await d.getFileHandle(o.disk, { create: true }); acc = await fh.createSyncAccessHandle(); acc.truncate(0); target = new StreamTarget(new WritableStream({ write(c) { const n = acc.write(c.data, { at: c.position }); if (n !== c.data.byteLength) throw new Error('手機空間不夠，請先刪掉一些東西再試'); } }), { chunked: true, chunkSize: 2 ** 20 }); } catch (e) { try { acc?.close(); } catch { } acc = null; target = null; console.warn('不能寫檔案區', e); }
    const out = new Output({ format: new Mp4OutputFormat({ fastStart: target ? false : 'in-memory' }), target: target || new BufferTarget() });
    const vs = new CanvasSource(cv, { codec: 'avc', bitrate: o.bitrate || 5e6, keyFrameInterval: 4, latencyMode: 'quality' });
    const as = new AudioSampleSource({ codec: acodec, bitrate: 192000 });
    out.addVideoTrack(vs, { frameRate: FPS }); out.addAudioTrack(as); await out.start();
    const n = Math.max(1, Math.floor(dur * FPS)), s0 = Math.round(start * SR), sn = Math.round(n / FPS * SR); let ap = 0;
    const K = L instanceof Int16Array ? 1 / 32767 : 1;
    const vfade = t => fade ? Math.max(0, Math.min(1, (dur - t) / 1.5)) : 1;   // 畫面只在結尾淡出；開頭不能黑，第一格就是封面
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
      sc.draw(x, start + t, vfade(t)); await vs.add(t, 1 / FPS);
    }
    await pushAudio(sn); vs.close(); as.close(); await out.finalize();
    // 封面：第 2 秒
    sc.draw(x, start + Math.min(2, dur / 2)); const cover = await cv.convertToBlob({ type: 'image/jpeg', quality: 0.92 });
    if (acc) { acc.flush(); acc.close(); self.postMessage({ file: o.disk, cover, acodec }); return; }
    const buf = out.target.buffer; self.postMessage({ done: buf, cover, acodec }, [buf]);
  } catch (e) { self.postMessage({ error: e.message || String(e) }); }
};
