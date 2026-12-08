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

// ---------- 標籤 ----------
// 數字＝YouTube 標籤頁上的影片數（2026-12-01 查的），越大越多人用
export const YT_HOT = [['AI音樂', '4.4萬'], ['aimusic', '271萬'], ['SunoAI', '129萬'], ['AI歌曲', '1.1萬'], ['原創音樂', '6.3萬'], ['原創歌曲', '5.6萬'], ['動態歌詞', '8.7萬'], ['lyricvideo', '239萬'], ['lyrics', '1575萬'],
  ['中文歌曲', '8.1萬'], ['華語音樂', '2.6萬'], ['chinesesong', '10萬'], ['chinesemusic', '16萬'], ['cpop', '11萬'], ['mandopop', '6.1萬'], ['音樂', '43萬'], ['newsong', '3414萬'], ['ktv', '21萬'], ['純音樂', '3.9萬'], ['instrumental', '432萬'],
  ['情歌', '6.7萬'], ['傷感情歌', '2.1萬'], ['療癒音樂', '9.3萬'], ['愛情', '57萬'], ['感動', '50萬'], ['親子', '26萬'], ['家庭', '53萬'], ['人生', '58萬'], ['正能量', '95萬'], ['青春', '22萬'], ['成長', '19萬'], ['勵志', '6.8萬'], ['深夜', '5.1萬'], ['親情', '5.6萬'], ['建築', '18萬'], ['工地', '1.7萬']];
export const DY_HOT = ['推薦', 'AI音樂', 'fyp', '音樂', '歌詞', '情感', '愛情', '親情', '思念', '失戀', '療癒', '感動', '勵志', '正能量', '人生', '深夜', '青春', '新歌', 'ktv', 'aimusic'];
// 看歌詞猜主題：re 出現越多次越像
const THEMES = [
  { re: /工地|灌漿|鋼筋|鷹架|塔吊|模板|樓板|外牆|筏基|連續壁|基樁|地下室|圖面|施工|工程|工班|工人|師傅|泥作|水電|安全帽|主任|總幹事|監造|交屋|移交|驗收|住戶|完工|開挖|打樁|支撐|梁柱/g, yt: ['工地', '建築', '人生'], dy: ['工地', '人生'], h: ['大家看到的是蓋好的房子，', '看不到的是那些流過的汗。'], d: '獻給每一個在工地默默打拼的人。', q: '你身邊也有在工地打拼的人嗎？', z: '一棟樓的背後，是很多人的清晨、烈日和深夜。' },
  { re: /爸爸|媽媽|父親|母親|爸媽|孩子|兒子|女兒|家人/g, yt: ['親子', '家庭', '感動'], dy: ['親情', '感動'], h: ['有些話，對最親的人反而最說不出口。', '想抱一抱，卻只能把想念放進歌裡。'], d: '獻給每一個把家人放在心上的你。', q: '你現在最想對哪位家人說一句話？', z: '最深的愛，常常藏在最平常的日子裡。' },
  { re: /想你|想念|思念|等你|等待|還在等|回憶|曾經|從前|那年/g, yt: ['思念', '回憶', '感動'], dy: ['思念', '情感'], h: ['有些人離開很久了，', '一首歌的時間，又回到眼前。'], d: '獻給心裡還住著一個人的你。', q: '聽到這首歌，你想起了誰？', z: '有些想念不吵不鬧，只在某個瞬間忽然湧上來。' },
  { re: /分手|離開我|眼淚|心碎|心痛|放手|錯過|遺憾|傷口|傷心|失去/g, yt: ['分手', '遺憾', '傷感情歌'], dy: ['失戀', '情感'], h: ['以為早就放下了，', '旋律一響，才發現還會痛。'], d: '獻給正在學著放下的你。', q: '你有沒有一個還沒真正放下的人？', z: '不是每段感情都有結局，但每一次心痛都值得被好好安放。' },
  { re: /愛你|愛上|喜歡你|愛情|擁抱|心動|吻|牽手|牽你的手|陪你|我愛|不愛|愛妳|想妳|在乎/g, yt: ['愛情', '情歌'], dy: ['愛情', '情感'], h: ['喜歡一個人，', '就是連平凡的日子都想跟對方一起過。'], d: '獻給正在愛、或正想去愛的你。', q: '你會把這首歌傳給誰？', z: '關於喜歡、關於陪伴，也關於想一起走下去的勇氣。' },
  { re: /夢想|勇敢|放棄|堅持|奔跑|向前|飛翔|站起來|重新|從零|希望|力量|不怕|努力/g, yt: ['勵志', '正能量', '人生'], dy: ['勵志', '正能量'], h: ['跌倒過的人才知道，', '再站起來的那一步有多重。'], d: '獻給還在撐、還沒放棄的你。', q: '現在的你，正在為什麼而努力？', z: '路再難走，也總有一個理由讓人願意再往前一步。' },
  { re: /地球|森林|海洋|土地|大地|污染|冰川|河流|垃圾|冰山/g, yt: ['地球', '環保'], dy: ['環保', '地球'], h: ['我們習慣了它一直都在，', '卻忘了它也會累。'], d: '獻給每一個願意多做一點點的你。', q: '你覺得我們現在最該改變的是什麼？', z: '寫給我們共同生活的這片天空與土地。' },
  { re: /孤單|孤獨|寂寞|一個人|深夜|失眠|黑夜|凌晨|路燈|夜裡/g, yt: ['深夜', '療癒'], dy: ['深夜', '情感'], h: ['夜深了，', '有些話只適合說給自己聽。'], d: '獻給今晚還沒睡的你。', q: '你也是深夜才敢想心事的人嗎？', z: '白天的堅強，到了夜裡都可以先放下。' },
  { re: /青春|校園|教室|朋友|兄弟|少年|畢業|年少/g, yt: ['青春', '友情', '回憶'], dy: ['青春', '友情'], h: ['那時候的我們什麼都沒有，', '卻什麼都不怕。'], d: '獻給一起瘋過、笑過的那些人。', q: '想把這首歌分享給哪位老朋友？', z: '有些日子回不去了，但一起走過的人一直在心裡。' },
  { re: /上班|加班|汗水|打拼|房租|薪水|疲憊|好累/g, yt: ['人生', '心情'], dy: ['人生', '情感'], h: ['生活沒有暫停鍵，', '但累了可以先聽一首歌。'], d: '獻給每一個認真過日子的你。', q: '今天辛苦了嗎？', z: '寫給每天默默撐著、認真生活的人。' },
];
const PLAIN = { yt: ['療癒', '心情'], dy: ['情感', '療癒'], h: ['有些心情說不出口，', '就交給一首歌。'], d: '獻給正在聽這首歌的你。', q: '哪一句最打中你？', z: '希望這首歌，能陪你走過一小段路。' };
const INST = { yt: ['純音樂', 'instrumental', '療癒音樂'], dy: ['純音樂', '療癒'], h: ['閉上眼睛，', '把今天的聲音調小一點。'], d: '獻給需要安靜一下的你。', q: '聽這段旋律，你想到什麼畫面？', z: '沒有歌詞，留給你自己的想像。' };
function theme(cues, title) {
  if (!cues.length) return INST;
  const txt = title + '\n' + [...new Set(cues.map(c => c.text))].join('\n');
  const r = THEMES.map(t => ({ t, n: (txt.match(t.re) || []).length })).filter(x => x.n > 1).sort((a, b) => b.n - a.n);
  if (!r.length) return PLAIN;
  const a = r[0].t, b = r[1] && r[1].n >= 3 && r[1].n >= r[0].n / 2 ? r[1].t : null, out = { ...a, yt: [...a.yt, ...(b ? b.yt.slice(0, 1) : [])], dy: [a.dy[0], b ? b.dy[0] : a.dy[1]] };
  // 歌詞裡有爸爸或媽媽：補上親情類標籤
  const dad = /爸|父親/.test(txt), mom = /媽|母親/.test(txt), fam = a.dy[0] === '親情';
  if (a.dy[0] !== '工地' && (dad || mom || fam)) { const w = dad === mom ? '親情' : dad ? '父愛' : '母愛'; out.yt = fam ? [...out.yt.slice(0, 3), w] : [...a.yt.slice(0, 2), '親子', w]; out.dy = fam ? [w, w === '親情' ? a.dy[1] : '親情'] : [a.dy[0], w]; }
  return out;
}
// 副歌金句：重複最多次的那句＋接在它後面的那句
function chorusLines(cues, title) {
  const key = t => t.replace(/[^\p{L}\p{N}]/gu, ''), n = new Map();
  cues.forEach(c => n.set(key(c.text), (n.get(key(c.text)) || 0) + 1));
  let best = -1, bs = -1;
  cues.forEach((c, i) => { const k = key(c.text); if (k.length < 4 || k === key(title)) return; const s = Math.min(n.get(k), 4) * 10 + Math.min(k.length, 14) + (k.includes(key(title)) ? 15 : 0); if (s > bs) { bs = s; best = i; } });
  if (best < 0) return cues.slice(0, 2).map(c => c.text);
  return [...new Set([cues[best].text, cues[best + 1]?.text].filter(Boolean))];
}
const LANG = { zh: { h: ['中文歌曲', 'chinesesong'], t: ['中文歌曲', '中文歌', '華語歌曲', '華語音樂', '華語流行', 'cpop', 'mandopop', 'chinese song'] }, en: { h: ['英文歌', 'englishsong'], t: ['英文歌', 'english song'] }, ja: { h: ['日文歌', 'jpop'], t: ['日文歌', 'jpop', 'japanese song'] }, ko: { h: ['韓文歌', 'kpop'], t: ['韓文歌', 'kpop', 'korean song'] } };
const cleanTag = s => String(s ?? '').replace(/[^\p{L}\p{N}\p{M}_]/gu, '');
export const splitTags = s => String(s ?? '').split(/[\s#＃,，、]+/).map(cleanTag).filter(Boolean);
const uniq = a => { const seen = new Set(); return a.filter(x => x && !seen.has(x.toLowerCase()) && seen.add(x.toLowerCase())); };
export const hashLine = (a, max) => uniq(a.map(cleanTag)).slice(0, max).map(t => '#' + t).join(' ');
// YouTube「標籤」欄：逗號分隔，總長 500 字內（抓 450 比較保險）
function tagField(a) { const out = []; let n = 0; for (const t of uniq(a.map(x => String(x || '').replace(/[,，<>"]/g, ' ').trim()))) { const l = t.length + 1 + (/\s/.test(t) ? 2 : 0); if (t.length <= 30 && n + l <= 450) { out.push(t); n += l; } } return out.join(','); }
const noAngle = s => s.replace(/</g, '＜').replace(/>/g, '＞');   // YouTube 不收 < >

function build(info, m, cues, lines) {
  const a = info.artist, t = `《${info.title}》`, inst = !cues.length, ai = info.ai !== false, th = theme(cues, info.title), lang = LANG[info.lang] || LANG.zh, kind = inst ? '純音樂' : '動態歌詞';
  const cl = chorusLines(cues, info.title), hook = m.hook || (cl.length ? `「${cl[0]}」` : ''), mt = (m.yt_tags || []).map(cleanTag);
  const ytTheme = uniq([...mt.slice(0, 3), ...th.yt]).slice(0, 4);
  const hash = hashLine([a, info.title, ...ytTheme, ...(ai ? ['AI音樂', 'SunoAI'] : ['原創音樂']), ...(inst ? [] : ['動態歌詞', 'lyricvideo', ...lang.h])], 12);
  const tags = tagField([a, info.title, a ? a + info.title : '', a ? `${a} ${info.title}` : '', m.en, inst ? '' : info.title + ' 歌詞', ...mt, ...th.yt, ...(inst ? ['純音樂', '輕音樂', 'instrumental', 'bgm'] : ['動態歌詞', '歌詞', 'lyrics', 'lyric video', ...lang.t]), '原創音樂', '原創歌曲', '新歌推薦', ...(ai ? ['AI音樂', 'AI歌曲', 'AI music', 'Suno AI'] : [])]);
  // 製作團隊：2026-12-08 使用者指定的寫法（詞、曲有自己填就用填的）
  const own = '頻道主故事撰寫';
  const cr = [!inst && `• 故事 Story：${own}`, !inst && `• 詞 Lyricist：${info.lyricist || own}`, (info.composer || ai) && `• 曲 Composer：${info.composer || 'SUNO AI'}`, ai && '• 編曲 Music Arranger：SUNO AI', '• 視覺/影片製作 Video Production：SONOVIA(聲音與視界) 自動化編成(自寫的影音程式)'].filter(Boolean);
  const desc = noAngle([
    [a, t, m.en, `【${kind}】`].filter(Boolean).join(' ') + (hook ? '\n' + hook : ''),
    `📝 歌曲介紹 / Song Description\n${m.zh || `${th.h.join('')}\n${th.z}\n${th.d}`}`,
    cr.length ? `🎬 製作團隊 / Credits\n${cr.join('\n')}` : '',
    inst ? '' : `🎵 歌詞 / Lyrics\n${t}\n\n${stanzas(cues, lines)}`,
    `💬 ${m.q || th.q}歡迎留言告訴我\n🔔 喜歡這首歌，歡迎訂閱、按讚、分享，開啟小鈴鐺`,
  ].filter(Boolean).join('\n\n'));
  const title = noAngle(m.yt_title || `${a}${t}${m.en || ''}【${kind}】${hook ? '｜' + hook.replace(/[「」]/g, '') : ''}｜${ai ? 'AI原創歌曲' : '原創歌曲'}`).slice(0, 100);
  const dy = m.dy || [...th.h, '', ...(cl.length ? [`「${cl.join('\n')}」`, ''] : []), th.d, `${th.q}留言告訴我 💬`, `🎵 ${a ? a + ' ' : ''}原創${t}完整版在 YouTube`].join('\n');
  const skip = ['推薦', 'AI音樂', '音樂', '原創歌曲', cleanTag(a)];
  const dyTags = hashLine([...uniq([...(m.tags2 || []), ...th.dy].map(cleanTag)).filter(x => !skip.includes(x)).slice(0, 2), '推薦', ai ? 'AI音樂' : '音樂', a], 5);
  return { title, desc, hash, tags, dy, dyTags };
}
export const ytText = f => `【YouTube 標題】（${f.title.length} 字，上限 100）\n${f.title}\n\n【YouTube 說明】（整段貼上）\n${f.desc}\n\n${f.hash}\n\n【YouTube 標籤欄】（顯示更多 → 標籤，整行貼上）\n${f.tags}\n`;
export const dyText = f => `【抖音 作品描述】（搭配副歌片段，整段複製貼上）\n\n${f.dy}\n\n${f.dyTags}\n`;
// f＝各欄位文字；rebuild＝字幕或歌手改了，用同一份文案重組
const pack = (m, ai, info, cues, lines) => { const rebuild = (c, i) => ({ f: build(i, m, c, lines), ai, rebuild }); return rebuild(cues, info); };
export const basicCopy = (info, cues, lines) => pack({}, false, info, cues, lines);

export async function writeCopy(key, info, cues, lines) {
  const ai = info.ai !== false, ar = info.artist, kinds = YT_HOT.slice(20).map(x => x[0]).join('、');
  const m = await ask(key, `你是台灣的音樂頻道小編，請用繁體中文（台灣用語）為${ai ? ' AI 原創' : '原創'}歌曲《${info.title}》${ar ? `（歌手：${ar}）` : ''}寫上傳文案。內容只能根據歌詞，不要編造真人真事或數據；語氣自然像真人在說話，不要官腔、不要堆形容詞、不要「在這個快節奏的時代」這類套話。
欄位：
en：英文歌名
yt_title：YouTube 標題，80 字內，最重要的字放前 40 字，格式「${ar}《${info.title}》英文歌名【動態歌詞】｜一句讓人想點的話（具體情境，不要誇大）｜${ai ? 'AI原創歌曲' : '原創歌曲'}」
hook：從歌詞挑一句最打動人的，前後加「」
zh：歌曲介紹，兩小段、共 5～7 行；第一行就說出這首歌是唱給誰、唱什麼心情
q：一個請觀眾留言的問題，20 字內，問號結尾
dy：抖音文案共 8～10 行、150～200 字，短句、有換行：第 1 行是 15 字內讓人停下來的勾子，再 1～2 行情境，空一行，放 2 句副歌歌詞（加「」），空一行，1 行「獻給…的你」，1 行請大家留言的問題（結尾加 💬），最後一行「🎵 ${ar ? ar + ' ' : ''}原創《${info.title}》完整版在 YouTube」。不要放標籤。
tags2：2 個抖音主題情感標籤，選常見、很多人會搜的兩三個字的詞（例：親情、思念、失戀、療癒、勵志），不含 #，要真的符合歌詞
yt_tags：5 個 YouTube 標籤，不含 #、不要有空格，符合歌詞；能用就優先從這些流量大的挑：${kinds}

歌詞：
${stanzas(cues, lines)}`, { type: 'OBJECT', properties: { en: STR, yt_title: STR, hook: STR, zh: STR, q: STR, dy: STR, tags2: { type: 'ARRAY', items: STR }, yt_tags: { type: 'ARRAY', items: STR } }, required: ['en', 'yt_title', 'hook', 'zh', 'q', 'dy', 'tags2', 'yt_tags'] });
  for (const k of ['en', 'yt_title', 'hook', 'zh', 'q', 'dy']) m[k] = String(m[k] || '').trim();
  return pack(m, true, info, cues, lines);
}
