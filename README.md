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
- 題目的 `id` 用過就不要改，實力表靠它累積紀錄。

## 公開與私人教材

這個 repo 是公開的。**未取得授權的講義、共筆、考古題與教科書圖片不要 commit。**
請做成教材包，從網站的「教材」頁匯入，資料只會存在自己的瀏覽器：

```json
{"name": "心臟解剖",
 "subjects": [{"id": "new-course", "title": "新科目", "term": "3-1"}],
 "sources": [{"subject": "cardiopulmonary", "title": "檔名", "url": "https://drive.google.com/…", "note": "111 冊"}],
 "chapters": [{"subject": "cardiopulmonary", "id": "heart-anat", "title": "心臟解剖", "notes": "…",
   "questions": [{"id": "h1", "source": "", "stem": "題目", "options": ["甲", "乙"], "answer": 0, "explain": "詳解", "tags": ["主題"]}],
   "figures": [{"title": "圖名", "image": "data:image/png;base64,…", "labels": [{"id": "a", "x": 50, "y": 50, "text": "名稱"}]}]}]}
```

`subjects` 和 `sources` 可以省略。同名教材包再匯入一次會取代舊的。

## 使用的開源專案

授權全文在 `licenses/`。

| 專案 | 用途 | 授權 |
|---|---|---|
| [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) | 複習排程 | MIT |
| [markmap](https://github.com/markmap/markmap) | 心智圖 | MIT |
| [D3](https://github.com/d3/d3) | markmap 的繪圖基礎 | ISC |
| [MiniSearch](https://github.com/lucaong/minisearch) | 全文搜尋 | MIT |
| [marked](https://github.com/markedjs/marked) | Markdown | MIT |
| [DOMPurify](https://github.com/cure53/DOMPurify) | 過濾匯入內容 | Apache-2.0／MPL-2.0 |

單元名稱暫依 [Study Hub](https://github.com/yienlyu/study-hub) 列出的單元，每學期依課表更正。其餘程式為自行撰寫。

更新檔案後，把 `sw.js` 的 `C` 改成新編號，離線版才會整批更新。`python3 tools/check.py` 檢查資料格式。
