# Drug Interaction Intelligence

繁體中文藥物交互作用知識平台，為可部署至 GitHub Pages 的教育研究原型。

## 功能

- 藥物資料庫：中英名稱、別名、有效成分、適應症與分類搜尋。
- 多藥檢查：逐對比對已收錄關係，清楚列出尚未收錄的組合。
- Knowledge Graph：可用滑鼠與鍵盤操作的 SVG 圖譜，支援聚焦藥物、節點與關係詳細資訊。
- NLP：中英藥名與別名實體辨識，英文使用詞界避免子字串誤判。
- 證據助手：本機檢索與附來源摘要，預設不呼叫生成模型。
- RAG：另附 Node.js 後端，從伺服器端知識庫檢索證據，再透過 OpenAI Responses API 生成解釋。
- JSON 檢查報告匯出、手機版排版、資料來源索引。

## 本機啟動

需要 Node.js 20 以上，無執行期套件依賴。

```sh
npm start
```

開啟 http://localhost:4173 。執行 `npm test` 進行檢索、配對、來源完整性與 HTTP/API 驗證；`npm run check` 檢查語法。

## GitHub Pages

1. 在 GitHub 建立公開儲存庫 `drug-interaction-intelligence`。
2. 上傳此專案完整內容至 `main` 分支（包含 `.github/workflows/pages.yml`）。
3. 在 **Settings → Pages → Build and deployment → Source** 選擇 **GitHub Actions**。
4. 在 **Actions → Deploy GitHub Pages → Run workflow** 執行部署，或推送新 commit。
5. Actions 成功後，網站位於 `https://yurains.github.io/drug-interaction-intelligence/`；此為預期網址，實際是否上線以部署結果為準。

工作流程先執行測試，再發布 `public/`。所有資源使用相對路徑，支援 Pages 的儲存庫子路徑，不需要打包。

若從 ZIP 上傳，注意隱藏的 `.github/`、`.gitignore` 與 `public/.nojekyll` 也需要上傳。可直接使用 Git：

```sh
git remote add origin https://github.com/Yurains/drug-interaction-intelligence.git
git push -u origin main
```

如遠端已存在 README，先 `git fetch origin`、檢視內容並合併遠端主分支，不要強制推送。

參考：[GitHub Pages 發布來源設定](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)。

## 啟用生成式 AI

GitHub Pages 只能發布靜態內容，無法執行 `server.mjs`。未另部署後端時，證據助手仍提供本機摘要，畫面會明確標示未使用生成模型。

後端環境設定：

```sh
export OPENAI_API_KEY='你的金鑰'
export OPENAI_MODEL='你帳號可用的 Responses 模型 ID'
export ALLOWED_ORIGIN='https://yurains.github.io'
export HOST='0.0.0.0'
npm start
```

將此 Node 服務部署到支援 Node.js 的主機，使用 HTTPS；在網站「智慧解釋助手 → 生成式 AI 連線設定」填入 `https://你的後端/api/explain`。

本機測試則用預設 `HOST=127.0.0.1`、`ALLOWED_ORIGIN=http://localhost:4173`，填入 `http://localhost:4173/api/explain`。

- API 金鑰僅放在後端環境，不能提交到 Git 或放入 `public/`。
- 模型由 `OPENAI_MODEL` 選擇，不固定可能過時或不可用的模型。
- 後端自行檢索證據，不採信瀏覽器傳入的證據。
- 請求設定 `store: false`；問題會傳送給後端及模型供應商，請勿輸入可識別病人的資訊。
- 包含來源允許清單、每 IP 每分鐘 10 次的記憶體限流、輸入限制與逾時。此為單機原型；公開生成服務前應加上主機層級身分驗證、持久限流與費用控制。CORS 不等於身分驗證，多副本部署的記憶體限流不會共享。
- 不設定後端時，不需要 API 金鑰，也不會產生模型費用。此次未提供金鑰，因此尚未執行真實付費模型呼叫。

參考：[OpenAI 官方 quickstart](https://developers.openai.com/api/docs/quickstart)。

## 資料與醫療範圍

資料查閱日期：2026-12-17。首版收錄 **7 筆藥物、6 組交互作用**，引用美國 NLM DailyMed 藥品標籤。每筆藥物與關係均附來源網址，見 `public/data.js` 或網站「資料來源與使用說明」。

中文內容為教育用整理摘要，不是台灣完整藥證資料，也不是全量、即時更新或經臨床驗證的決策系統。網站分類是對標籤的摘要，不能當成標準化完整嚴重度評分。無資料不代表無交互作用；劑量、疾病、腎肝功能等均會影響風險。不可依此自行停藥、換藥或調整劑量。

擴充藥物：在 `drugs` 新增節點、在 `sources` 加入已核對的標籤；在 `interactions` 加入無重複的關係。新增圖譜節點也需在 `app.js` 的 `positions` 指定座標。資料會同步用於前端與後端檢索。

## 目錄

```text
public/                 GitHub Pages 靜態網站
  index.html            介面
  styles.css            響應式樣式
  app.js                互動與 SVG 圖譜
  data.js               藥物、關係與來源
  engine.js             搜尋、實體辨識、圖譜與文件檢索
server.mjs              本機網站與可選的生成式 AI API
.github/workflows/      Pages 測試與部署
 tests/                 Node.js 自動化測試
```

前端以原生 ES Modules 實作，無框架或執行期套件依賴。Google Fonts 需網路，失敗時使用系統字體。
