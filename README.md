# 67Hour

兩個模式：**平時**（一章一章讀扎實）與**衝刺**（考前只看考點）。純靜態網頁，不需要編譯，直接由 GitHub Pages 提供，離線也能用。

## 平時模式

每章依序：讀重點 → 必背卡 → 認圖 → 做題（整組批改），另有心智圖。首頁會告訴你今天該複習什麼、下一步是什麼。

## 衝刺模式

只顯示標了【】的重點與比較表，題目只出考古題。流程：

1. **摸底**：各主題輪流抽題，考古優先，先找出不會的。
2. **必背**：先列出「考古出現次數 × 答錯比例」最高的主題，再做遮字卡。
3. **弱點**：逐題立刻看答案，答錯的隔幾題再出現，補對兩次才過關。
4. **模擬**：優先抽沒做過的題，跟摸底分數比較。

## 內容放哪裡

| 內容 | 位置 |
|---|---|
| 學期、科目、章節 | `data/index.json`（章節完成後加上 `"ready": true`） |
| 重點 | `data/<科目>/<章節>.notes.txt`（Markdown 語法） |
| 選擇題 | `data/<科目>/<章節>.questions.json` |
| 圖像標籤 | `data/<科目>/<圖>.figure.json` 加圖檔 |

- 一行裡有 `【必背】`（或其他【】標籤）又有 `==要遮住的字==`，就會自動變成必背卡。
- 心智圖由標題自動產生。
- `answer` 從 0 起算，複選題用陣列。來源（`source`）含「考古」或「記題」的題目會列入考古題數。
- 英文題可加 `zh`（題幹中文）和 `ozh`（選項中文，順序同 `options`，留空字串代表不顯示）。
- `index.json` 科目的 `sets` 是考前題組：`slide`（`slide:1` 的題目）、`rep`（有 `rep`）、`f114`（來源含「114 期末」）。
- 題目的 `id` 用過就不要改，實力表靠它累積紀錄。

## 搜尋

任何頁面按 `Ctrl K` 或 `/` 打開。程式在 `assets/search.js`，沒有用外部套件。

- 結果分成章節、重點、圖解、考古題、練習題、國考題，目前學期和這次考試範圍排前面。
- 右側直接看內容，題目按 Enter 才顯示答案；手機改成點一下展開。
- 英文從字首比對，全大寫縮寫要整個字相同；拼錯時會提示最接近的字。
- `#/find/考古題/關鍵字` 可以把搜到的題目整組拿來練。

## 公開與私人教材

這個 repo 是公開的，放進來的內容任何人都看得到。站長選擇公開自己班上的共筆整理與考古題；共筆作者的姓名、信箱、學號，以及教科書圖片和老師投影片原檔都不收。
有人要求下架時，刪掉 `data/` 裡對應的檔案並在 `index.json` 移除那一章即可。

只想自己看的內容請做成教材包，從網站的「教材」頁匯入，資料只會存在自己的瀏覽器：

```json
{"name": "心臟解剖",
 "subjects": [{"id": "new-course", "title": "新科目", "term": "3-1"}],
 "sources": [{"subject": "cardiopulmonary", "title": "檔名", "url": "https://drive.google.com/…", "note": "111 冊"}],
 "chapters": [{"subject": "cardiopulmonary", "id": "heart-anat", "title": "心臟解剖", "notes": "…",
   "questions": [{"id": "h1", "source": "", "stem": "題目", "options": ["甲", "乙"], "answer": 0, "explain": "詳解", "tags": ["主題"]}],
   "figures": [{"title": "圖名", "image": "data:image/png;base64,…", "labels": [{"id": "a", "x": 50, "y": 50, "text": "名稱"}]}]}]}
```

`subjects` 和 `sources` 可以省略。同名教材包再匯入一次會取代舊的。

## 國考題

`data/nat-1/` 是 110–115 年醫師一階國考，共 24 卷 2,400 題。國家考試試題依著作權法第 9 條不受著作權保護。

- 官方來源：[考選部考畢試題查詢平臺](https://wwwq.moex.gov.tw/exam/wFrmExamQandASearch.aspx)。
- 電子文字取自 [Study Hub](https://github.com/yienlyu/study-hub) 公開的整理，已和官方 PDF 逐題比對。答案（含更正答案）與官方 2,400 題一致，掉字的題目照官方修正。
- 一律給分的題目標 `void`、多個答案都給分的標 `any`、需要看原卷附圖的標 `fig`。`void` 和 `fig` 不會出現在練習裡，只出現在真卷。
- `b`（屬於哪個 Block）和 `tags`（主題）由關鍵字自動分類，會有少數放錯。
- 目前沒有詳解。

## 模擬考配分

教材包或 `data/index.json` 可以加 `mocks`：

```json
{"mocks": [{"subject": "cardiopulmonary", "title": "期中模擬考", "minutes": 80, "sections": [
  {"title": "心臟動力學", "points": 10, "n": 8, "chapters": ["cardiac-cycle"]},
  {"title": "國考題", "points": 20, "n": 10, "chapters": ["nat"], "tags": ["血壓與循環"]}]}]}
```

看圖打答案的題目用 `accept` 取代 `options`：`{"id": "p1", "stem": "這是什麼？", "image": "data:image/…", "accept": ["Paneth cell", "潘氏細胞"]}`。

## 使用的開源專案

授權全文在 `licenses/`。

| 專案 | 用途 | 授權 |
|---|---|---|
| [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) | 複習排程 | MIT |
| [markmap](https://github.com/markmap/markmap) | 心智圖 | MIT |
| [D3](https://github.com/d3/d3) | markmap 的繪圖基礎 | ISC |
| [marked](https://github.com/markedjs/marked) | Markdown | MIT |
| [DOMPurify](https://github.com/cure53/DOMPurify) | 過濾匯入內容 | Apache-2.0／MPL-2.0 |

單元名稱暫依 [Study Hub](https://github.com/yienlyu/study-hub) 列出的單元，每學期依課表更正。其餘程式為自行撰寫。

更新檔案後，把 `sw.js` 的 `C` 改成新編號，離線版才會整批更新。`python3 tools/check.py` 檢查資料格式。

## 期中、期末

章節加 `"exam": "期中"` 或 `"期末"`，科目加 `"now": "期末"` 設定預設顯示哪一段；章節的 `points` 是配分。國考題章節用 `tags`／`not` 依主題分到期中或期末。

## 微免期末的題目與重點

- 題目：系學會考古 W9–W15 與 108 期末，共 291 題去重後逐題校對，詳解重新撰寫。`rep` 記錄重複考過的地方；`any` 是有爭議、兩個答案都算對的題目；`note` 是校對備註。108 期末第 13–18 題屬期中範圍，考古 W12-1 第 2 題沒有正確選項，沒有收錄。
- 重點：依系學會共筆改寫。每一章開頭寫了依據哪一份。

## 圖解

`data/<科目>/<章節>.flow.json`：`nodes` 放格子（`x`、`y` 是第幾欄第幾列，`k` 是 a 起點、b 傷害、d 藥物、g 好結果、n 一般），`edges` 放箭頭。章節加 `"flow": true` 就會出現「圖解」分頁。

## 雲端同步（選用）

不設定也能用，紀錄留在瀏覽器。要讓手機和電腦同步：

本站已接好一個東京的免費專案（`67hour`），下面是重建時的步驟。

1. 到 [supabase.com](https://supabase.com) 用自己的帳號開一個免費專案，地區選離台灣近的。
2. 左邊 **SQL Editor** → 貼上 `backend/setup.sql` 全部內容 → Run。
3. **Authentication → Sign In / Providers → Email**：關掉「Confirm email」。內建寄信每小時只能寄 2 封，開著會讓同學註冊失敗。
4. **Project Settings → API Keys**：複製 Project URL 和 **publishable key**（`sb_publishable_` 開頭）。這把鑰匙本來就是給網頁公開用的。**secret key 絕對不要貼到網站或 GitHub。**
5. 在 GitHub 打開 `data/cloud.json` 編輯，填成 `{"url":"https://xxxx.supabase.co","key":"sb_publishable_…"}`。

每個人只能讀寫自己的那一列（資料表已開 Row Level Security）。免費專案一週沒人用會暫停，到後台按 Restore 就會恢復。

## 小紅血球

句子在 `data/cell.json`，依時機分組（`ok5` 連對 5 題、`bad3` 連錯 3 題、`yes`／`no` 每題作答後、`night` 半夜……），每組分成 `g` 鼓勵、`q` 情勒、`r` 嗆、`x` 衝刺模式用的兇版。改句子只動這個檔。出現頻率在 `assets/cell.js` 的 `gap`。使用者可在頁尾選「混著來、只鼓勵、只情勒、只嗆、安靜」。
