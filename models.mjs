// 大模型檔存在瀏覽器自己的檔案區，下次不用再下載（聽歌、去人聲共用）
export const dir = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('mv-models', { create: true });
export const nameOf = k => String(k?.url || k).replace(/[^a-z0-9._-]/gi, '_').slice(-180);
export async function getFile(url) {
  try { const f = await (await (await dir()).getFileHandle(nameOf(url))).getFile(); return f.size ? f : null; } catch { return null; }
}
export async function save(n, res, onBytes) {
  const d = await dir(), h = await d.getFileHandle(n + '.part', { create: true }), acc = await h.createSyncAccessHandle();
  let at = 0;
  try { acc.truncate(0); const rd = res.body.getReader(); for (; ;) { const { done, value } = await rd.read(); if (done) break; at += acc.write(value, { at }); onBytes?.(at); } acc.flush(); } finally { acc.close(); }
  const len = +(res.headers.get('content-length') || 0);
  if (len && !res.headers.get('content-encoding') && len !== at) { await d.removeEntry(n + '.part'); throw new Error('下載不完整'); }
  await h.move(n);
}
export async function download(url) {
  const r = await fetch(url); if (!r.ok) throw new Error('下載失敗 ' + r.status);
  const size = +(r.headers.get('content-length') || 0); let last = 0;
  await save(nameOf(url), r, n => { if (n - last > 3e6) { last = n; postMessage({ load: n, size, dl: true }); } });
}
