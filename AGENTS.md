# Project agent routing

## 「請繼續」與每日排程＝台灣娛樂城佇列

- 唯一工作順序由 `slothub-site/data/tw-casino-queue/queue.csv` 決定，作業規則見同目錄的 `README.md`，原廠目錄與比對資料存於 `provider-data/`。
- 「請繼續」或每日排程開始時，先處理既有 `tw-queue/` PR 的審查意見，再依 README 一家一家做。先收集官方目錄並存入 `provider-data/`，再分批建頁或補頁。每個 PR 最多約 10 款且只含一家遊戲商，每次執行所有 PR 合計以至少 10 款為目標，最多開 3 個 PR。
- 單款做不到就標 `blocked`，以 `<類別>: <具體細節>` 記錄原因並接著做下一款。同一家在建頁階段連續 3 款 `blocked` 就換下一家。只有環境故障才中止整次執行。
- 發布須通過原廠身分、官方圖片、中文名與不重複檢查，並至少有原廠遊戲介紹或功能說明。完整門檻見 README D。
- `external-intake/horizontal-provider-intake-batch-*` 與 `nextCursor` 已暫停，不得再往下延伸。不得為新批次新增驗證腳本或進度 JSON，`provider-data/*.json` 除外。
- Codex 只開 PR，不合併、不 push main。佇列 PR 由站主授權的審核助理（Grok Bot）審過後合併，合併即 draft→published 核准。刪頁、轉址、noindex 仍須站主核准。
- 數字以原廠官方為準；原廠未公布時，採用外部其他地方公布的數字照常顯示並加小灰字「原廠未公布，參考業界資料」，外面也找不到才寫「原廠未公開」，絕不自行編造；不提及、不連結平台或娛樂城（站主 2026-12-14）。禁用的競品網站仍不得提及、連結或抄襲（禁字檢查見佇列 README 的驗證段）。

- Slot Hub Guide 的選題、Brief、內容草稿、來源核對、結構化關聯、模擬發布、人工審查或 Preview 發布工作，使用 `$slot-hub-guide-content`。
- Slot Hub 的 Game／Provider 收錄、既有遊戲回查或 Demo 補查，必須先讀取 `slothub-site/docs/game-intake-workflow-v1.md` 與 `slothub-site/docs/game-demo-coverage-and-presentation-v1.md`。固定責任是：每款 published Game 必須有站內 Provider 頁。Provider 的 `officialUrl` 使用可核實的工作室自有官網或官方社群帳號，找不到時保留空值。娛樂城或聯盟行銷網址不得公開，娛樂城提供的數值保留，來源記錄存放在內部資料（2026-12-11，由 `npm run verify:provider-official-urls` 與 `npm run verify:build` 檢查）。Demo／單款遊戲入口是獨立的可選資料，有精確入口才加入，不得以 Provider 首頁冒充。
- 開工讀完上述兩份文件後，接著讀 `slothub-site/docs/geo-restricted-source-access.md`。官方產品目錄、單款頁或圖片出現 403／地區限制時，不得因此判定來源品質差或候選不存在；先保存 HTTP 與畫面證據，按美國付費瀏覽器自動切換、日本桌面 IP 手動切換、韓國 IP 的順序重試。只有實際切換成功才記錄該地區，詳細步驟與回退規則見該文件。
