// 英文翻譯與上傳文案（Gemini 可選；沒有金鑰就用基本版）
const API = 'https://generativelanguage.googleapis.com/v1beta/';
let model = 'gemini-2.5-flash';

async function ask(key, prompt, schema) {
  let last = '', picked = false;
  for (let k = 0; k < 5; k++) {
    let r;
    try {
      r = await fetch(`${API}models/${model}:generateContent`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, signal: AbortSignal.timeout(120000),
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature: 0.7 } }),
      });
    } catch (e) { last = '連不到 Google'; await wait(3000); continue; }
    if (r.ok) {
      const j = await r.json(), t = (j.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
      try { return JSON.parse(t); } catch { last = 'Gemini 回覆的內容不完整'; continue; }
    }
    const e = (await r.json().catch(() => ({}))).error?.message || '';
    if (r.status === 404 && !picked) { picked = true; model = await pickModel(key); continue; }
    if (r.status === 429) { last = '免費額度暫時用完，晚點再試'; await wait(15000); continue; }
    if (r.status >= 500) { last = 'Gemini 忙線中'; await wait(6000); continue; }
    throw new Error(/api key|API_KEY/i.test(e) ? 'Gemini 金鑰不對' : `Gemini 錯誤 ${r.status}`);
  }
  throw new Error(last || 'Gemini 沒有回應');
}
const wait = ms => new Promise(r => setTimeout(r, ms));
async function pickModel(key) {
  const j = await (await fetch(API + 'models?pageSize=200', { headers: { 'x-goog-api-key': key } })).json();
  const m = (j.models || []).filter(m => /\/gemini-[\d.]+-flash$/.test(m.name) && m.supportedGenerationMethods?.includes('generateContent')).map(m => m.name.slice(7)).sort((a, b) => parseFloat(b.slice(7)) - parseFloat(a.slice(7)));
  if (!m.length) throw new Error('找不到可用的 Gemini 型號');
  return m[0];
}
const STR = { type: 'STRING' };

export async function translate(key, info, lines) {
  const uniq = [...new Set(lines)];
  const j = await ask(key, `這是歌曲《${info.title}》的歌詞。請把每一句翻成自然、有詩意、可放在影片字幕的英文（每句盡量短，不要加標點以外的說明）。每個編號都要有。\n\n${uniq.map((l, i) => `${i + 1}. ${l}`).join('\n')}`,
    { type: 'ARRAY', items: { type: 'OBJECT', properties: { n: { type: 'INTEGER' }, en: STR }, required: ['n', 'en'] } });
  const m = new Map(j.map(x => [uniq[x.n - 1], String(x.en || '').trim()]));
  if (m.size < uniq.length * 0.7) throw new Error('翻譯少了太多句');
  return lines.map(l => m.get(l) || '');
}

const credits = a => `🎬 製作團隊 / Credits\n• 故事 Story：${a}\n• 詞 Lyricist：${a}\n• 曲 Composer：SUNO AI\n• 編曲 Music Arranger：SUNO AI`;
function stanzas(cues, lines) {
  const out = []; let cur = [], lastB = null, lastE = null; const byLine = lines.length === cues.length;
  cues.forEach((c, i) => {
    const brk = byLine ? lastB !== null && lines[i].block !== lastB : lastE !== null && c.s - lastE > 2.5;
    if (brk && cur.length) { out.push(cur); cur = []; }
    cur.push(c.text); lastB = byLine ? lines[i].block : null; lastE = c.e;
  });
  if (cur.length) out.push(cur);
  return out.map(s => s.join('\n')).join('\n\n');
}
const tag = s => '#' + String(s).replace(/[#\s]/g, '');
function build(info, m, cues, lines) {
  const a = info.artist || '我', t = `《${info.title}》`;
  const tags = m.yt_tags?.length ? m.yt_tags : [];
  const ytTags = [...new Set([info.artist, info.title, 'AI音樂', '動態歌詞', ...tags].filter(Boolean).map(tag))].slice(0, 12).join(' ');
  const desc = `${t} ${m.en || ''}`.trim() + '\n' + (m.hook ? m.hook + '\n' : '') + '\n' + (m.zh ? `📝 歌曲介紹 / Song Description\n${m.zh}\n\n` : '') + credits(a)
    + (cues.length ? `\n\n🎵 歌詞 / Lyrics\n${t}\n\n${stanzas(cues, lines)}` : '') + `\n\n🔔 喜歡這首歌，歡迎訂閱、按讚、分享，開啟小鈴鐺 🔔\n\n🏷️ 標籤 / Hashtags\n${ytTags}`;
  const title = (m.yt_title || `${info.artist}${t}【動態歌詞】`).slice(0, 100);
  const dyTags = [...(m.tags2 || []).slice(0, 2), '推薦', 'AI音樂', info.artist].filter(Boolean).map(tag).join(' ');
  return {
    yt: `【YouTube 標題】（${title.length} 字，上限 100）\n${title}\n\n【YouTube 說明】（${desc.length} 字，上限 5000）\n${desc}\n`,
    dy: `【抖音 作品描述】（搭配副歌片段，整段複製貼上）\n\n${m.dy || cues.slice(0, 4).map(c => c.text).join('\n') + `\n\n🎵 ${info.artist}${t}完整版在 YouTube`}\n\n${dyTags}\n`,
  };
}
export const basicCopy = (info, cues, lines) => build(info, {}, cues, lines);

export async function writeCopy(key, info, cues, lines) {
  const m = await ask(key, `你是台灣的音樂頻道小編，請用繁體中文（台灣用語）為 AI 原創歌曲《${info.title}》${info.artist ? `（歌手：${info.artist}）` : ''}寫上傳文案，內容只能根據歌詞，不要編造真人真事或數據。
欄位：
en：英文歌名
yt_title：YouTube 標題，80 字內，格式「${info.artist}《${info.title}》英文歌名【動態歌詞】｜一句吸引人的話｜AI原創歌曲」
hook：從歌詞挑一句最打動人的，前後加「」
zh：歌曲介紹，兩小段、共 5～7 行
dy：抖音文案 8～10 行，短句、有換行，中間放一句歌詞（加「」），接著用一個問題請大家留言（結尾加 💬），最後一行「🎵 ${info.artist} 原創《${info.title}》完整版在 YouTube」。不要放標籤。
tags2：2 個依內容的主題情感標籤（不含 #）
yt_tags：5 個 YouTube 標籤（不含 #）

歌詞：
${stanzas(cues, lines)}`, { type: 'OBJECT', properties: { en: STR, yt_title: STR, hook: STR, zh: STR, dy: STR, tags2: { type: 'ARRAY', items: STR }, yt_tags: { type: 'ARRAY', items: STR } }, required: ['en', 'yt_title', 'hook', 'zh', 'dy', 'tags2', 'yt_tags'] });
  const rebuild = c => ({ ...build(info, m, c, lines), ai: true, rebuild });
  return rebuild(cues);
}
