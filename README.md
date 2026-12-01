# SONOVIA 聲音與視界（音樂影片產生器，網頁版）

丟音檔（加封面、歌詞）就做出 YouTube 橫式、抖音直式、抖音副歌影片，不用靠 AI 助理。全部在自己電腦的瀏覽器裡跑，音檔不會上傳。

網址：https://sheng01161001-wq.github.io/Music-Video-Maker/ （用電腦的 Chrome 或 Edge 開，手機也可以但比較慢）

## 怎麼用
1. 把音檔拖進網頁（MP3、WAV、M4A、FLAC，或影片 MP4、MOV，只取聲音）；封面照片、歌詞 .txt、字幕 .srt 可以一起拖，歌詞也可以直接貼。
2. 按「開始，做到好」。第一次會下載語音辨識檔（約 560 MB），之後不用再下載。
3. 做好後在最下面下載，或按「全部存到資料夾」。
4. 做完後在「再剪其他段落」的波形上拖拉，想剪哪一段就剪哪一段，不用整套重跑。
5. 字幕紅底的句子請聽一下，改好按「產生影片」重做。

## 說明
- KTV：勾「KTV 伴奏」會多做伴奏 MP3（去主唱、留和聲）、單獨的主唱 MP3、.lrc 歌詞檔；KTV 影片是標準 KTV 樣式：最下面兩行圓體大字、照主唱逐字變深藍、三點倒數、片頭歌名與詞曲。有獨立顯示卡用高品質（一首約 4～6 分鐘，第一次多下載 460 MB），手機和一般電腦用快速版（多下載 53 MB）。
- 音量會拉到約 -10 LUFS（一般流行歌的響度）。
- 有獨立顯示卡：聽一首歌約 2～5 分鐘，每支整首影片約 1～2 分鐘。沒有顯示卡會慢很多，可以改丟 .srt 字幕檔。
- 「文案與標籤」區：YouTube 標題、說明、# 標籤、標籤欄和抖音文案可以直接改、直接複製，標籤點一下就加入或拿掉。
- 字幕不準按「🔁 重新聽一次」（在「開始，做到好」旁邊，做到一半也能按）。
- 填 Gemini 免費金鑰，會自動翻英文字幕、寫 YouTube 和抖音文案；金鑰只存在你的瀏覽器。
- 字幕會自動記住，關掉網頁再丟同一首歌會沿用。

## 授權
字型 Zen Kurenaido、清松手寫體2（JasonHandwriting2）、Kaushan Script、Chiron GoRound TC、Noto Sans TC、Noto Serif TC、LXGW WenKai TC、LXGW Marker Gothic、Huninn、Iansui、WDXL Lubrifont TC 為 SIL OFL 1.1；Mediabunny 為 MPL-2.0；語音辨識使用 transformers.js 與 Whisper；拼音表由 pinyin-pro（MIT）產生；去人聲模型 Mel-Band RoFormer Karaoke（aufr33／viperx，MIT 標示的網頁版）、ONNX Runtime Web（MIT）；快速版 UVR MDX-Net Karaoke 2；MP3 使用 lamejs（LGPL-3.0）；簡繁詞庫來自 OpenCC（Apache-2.0）。
