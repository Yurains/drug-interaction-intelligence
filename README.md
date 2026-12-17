# Expression Lab — 表情辨識 Dashboard

使用攝影機即時辨識臉部表情的繁體中文互動網站。此版本已取代原本的 Drug Interaction Intelligence 藥物平台；為保留原網址，GitHub 儲存庫名稱保持不變。

**網站：https://yurains.github.io/drug-interaction-intelligence/**

## 怎麼玩

1. 以新版 Chrome、Edge、Firefox 或 Safari 開啟網站。
2. 按「啟動我的鏡頭」，允許瀏覽器使用攝影機。
3. 單人正面入鏡，試著微笑、皺眉或做驚訝的表情。
4. 查看即時分數、最近 60 秒趨勢、表情比例；或抽一個目標表情，挑戰維持兩秒。
5. 按「停止辨識」關閉鏡頭。切到其他分頁也會自動停止。

也可以先按「試玩示範」：數據與表情均為程式模擬，畫面會清楚標示。切換至真實鏡頭時會清除模擬紀錄，避免混合統計。

## Dashboard

- 七種模型分類：微笑、生氣、難過、驚訝、平靜、害怕、厭惡。
- 目前表情、最高模型分數、有效樣本數、本次體驗時間。
- 即時表情光譜；最高分低於可調整門檻時顯示「未確定」。
- 最近 60 秒的五種主要表情趨勢；人臉消失時不補造樣本，圖線會中斷。
- 全部七類與「未確定」的比例圖及文字百分比。
- 隨機表情挑戰，連續符合目標與門檻兩秒即完成。
- 鏡像開關、全螢幕（依瀏覽器支援）、清除數據、CSV 匯出。
- 多人入鏡時暫停計分，不進行人物追蹤或身分辨識。

## 模型與隱私

採用 [face-api.js 0.22.2](https://github.com/justadudewhohacks/face-api.js) 內附的 TensorFlow.js、Tiny Face Detector 與 Face Expression 模型，直接在瀏覽器運算。程式與模型隨網站發布，無 CDN 執行期依賴、無後端辨識 API、無需金鑰。

模型辨識的是**表情外觀分類，不是真實情緒**。微笑不能證明開心、皺眉不能證明生氣；分數也不是正確率。光線、角度、遮擋、裝置效能與模型偏差都會影響結果。此專案用於個人互動體驗，不適用於心理診斷、人事、教育或其他重要決策。

- 不使用麥克風、不錄影、不上傳影像，不使用追蹤或瀏覽器儲存空間。
- 只在分頁記憶體保留分數；重新整理即清除。
- 每秒最多記錄一筆有效樣本，最多保留 3,600 筆，滿額淘汰最舊樣本。
- CSV 由使用者自行下載，只包含時間、模式、分類、門檻與分數，沒有影像。
- 停止、離開分頁或關閉網頁時釋放相機；瀏覽器權限對話框尚未回覆時，若已停止，之後取得的串流也會立即釋放。
- 請僅在當事人知情同意下使用。本站不會自動要求相機權限。

相機需要 HTTPS 或 localhost，以及使用者授權：[MDN getUserMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia)。GitHub Pages 提供的 HTTPS 網址可直接使用。

## 本機啟動與驗證

需要 Node.js 20 以上，無需 npm install：

```sh
npm start
```

開啟 http://localhost:4173 。

```sh
npm test
npm run check
```

自動化測試涵蓋分數正規化、未確定分類、CSV 模式、挑戰持續時間、模型權重完整性、兩個模型的實際 CPU 推論，以及 HTTP 資源與舊程式移除驗證。模型測試使用空白張量，檢查模型可執行與輸出格式；不代表真人辨識準確度已驗證。

此次另以模擬相機與模型回應做 DOM 整合檢查，涵蓋切換模式、停止鏡頭、權限拒絕、鏡像與清除紀錄。開發環境沒有可用瀏覽器／攝影機，因此尚未完成真實瀏覽器與真人鏡頭的端到端測試。

## 部署

`.github/workflows/pages.yml` 在 `main` 更新後執行測試，再將 `public/` 部署到 GitHub Pages。所有路徑都是相對路徑，可在儲存庫子路徑正常載入模型。

第一次設定：GitHub → Settings → Pages → Source 選擇 GitHub Actions。既有網站已設定完成，不需要重新設定。

## 檔案

```text
public/index.html          Dashboard 與相機介面
public/styles.css          深色響應式樣式
public/app.js              相機生命週期、推論、圖表、挑戰
public/metrics.js          分數、分類、統計、CSV 與挑戰邏輯
public/vendor/             固定版本辨識程式與授權
public/models/             兩個模型的 manifest 與權重
server.mjs                 僅供本機預覽的靜態伺服器
 tests/                    指標、模型與伺服器測試
```

模型為較舊的 face-api.js 發布版本，需持續評估新瀏覽器相容性。資產來源與雜湊請見 [THIRD_PARTY.md](THIRD_PARTY.md)。
