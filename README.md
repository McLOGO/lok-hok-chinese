# 樂學中文

給澳門、香港及其他繁體中文地區小學生和家長使用的靜態學習網站。提供生字描紅、粵語讀音與淺釋，以及按年級自動抽出的閱讀理解練習。

線上使用：<https://mclogo.github.io/lok-hok-chinese/>

倉庫：<https://github.com/McLOGO/lok-hok-chinese>

## 如何在本機開啟

在本目錄啟動本機網頁伺服器（勿直接用檔案協議打開，否則資料檔可能無法載入）：

```bash
./start.sh
```

預設會在 `http://127.0.0.1:8765/` 提供網站。若埠號已被佔用，可指定另一個：

```bash
./start.sh 8877
```

然後用瀏覽器開啟顯示的網址。建議使用電腦或平板電腦，以便描紅時書寫較穩。

## 功能

- **生字描紅**：按小一至小六瀏覽常用字，觀看筆順後在田字格描紅，寫錯會即時提示。可搜尋任意漢字練習。
- **粵語讀音**：點擊生字或喇叭，優先以瀏覽器的粵語／香港語音朗讀，並同時顯示粵拼（Jyutping）。
- **淺釋與例句**：常用字附有適合該年級的中文淺釋、詞語和例句。
- **閱讀理解**：揀年級後由網站自動抽出一篇原創短文，文章內每個字可點擊聽音和看解釋；題目提交後即時評改並顯示說明。可「再搵一篇」。

## 資料來源與授權

- **年級分類**：主要依據 Unicode Unihan `kGradeLevel`（與香港《小學學習字詞表》相關，約 2,632 字）。教育局正式字表只分兩個學習階段（小一至小三、小四至小六），各校教材順序或有不同，本站分級只供溫習參考。少數極常用而該欄位未收的字（如「書」「戲」）以補充字收入。
- **淺釋、例句、全部閱讀篇章**：本站原創，並非照錄官方辭典或教科書。
- **粵拼**：主要使用開源工具 [to-jyutping](https://www.npmjs.com/package/to-jyutping)，並參考 Unihan `kCantonese`。
- **筆順動畫**： [Hanzi Writer](https://chanind.github.io/hanzi-writer/)（MIT License，見 `vendor/HANZI_WRITER_LICENSE`）。字形數據來自 Make Me a Hanzi／文鼎公開字型，授權為 Arphic Public License（見 `vendor/ARPHICPL.TXT`）。

## 粵語語音的限制

本站使用瀏覽器內建的 Web Speech API，並優先選用 `zh-HK`／粵語語音。

- 若系統已安裝「中文（香港）」或粵語語音（部分 Windows、macOS、Android 的 Chrome 會有），朗讀即為粵語。
- 若沒有粵語語音，網站會改用其他中文語音，並在頁面提示「未找到粵語語音」，請以粵拼為準。
- 部分 Linux 或精簡版 Chromium 可能完全沒有中文語音；此時描紅、淺釋和閱讀題仍可使用。
- 家長可在系統設定新增「中文（香港）」語音後重新整理本頁。

本站沒有內建離線粵語語音模型，以免套件過大、也不依賴不穩定的第三方線上朗讀接口。

## 目錄說明

- `index.html`、`practice.html`、`reading.html`、`about.html`：頁面
- `css/style.css`、`js/`：樣式與程式
- `data/characters.json`：有淺釋的生字庫
- `data/char-index.json`：各年級字表與粵拼索引
- `data/passages.json`：閱讀篇章與題目
- `data/strokes/`：本地筆順數據（按年級分檔）
- `vendor/hanzi-writer.min.js`：描紅函式庫
