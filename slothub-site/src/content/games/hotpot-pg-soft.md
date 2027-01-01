---
name: "Hotpot"
originalName: "Hotpot"
displayNameZhHant: "麻辣火鍋"
aliases: ["麻辣火锅"]
provider: pg-soft
primaryType: slots
subtypes: [video-slots, jackpot-slots]
playSummary: "9 個單軸以至少 3 個相同圖案得獎；辣椒按當次旋轉收集數量對應三層獎池。"
rtpSourceType: "official"
volatilitySourceType: "official"
metricOrigin: { rtp: official, volatility: official, maxWin: official }
volatility: medium
summary: "PG SOFT 官方單款頁確認《麻辣火鍋》是電子遊戲，列回報率95.83%、Medium 波動度及最高可贏 15,000 倍。官方說明稱為 9 個單軸與 3 層 Jackpot：火鍋中出現至少 3 種食材可得獎，收集辣椒圖示可獲 Jackpot。未明列賠線或 Ways 數。"
rtp: 95.83
volatilityOriginal: Medium
volatilityNormalized: medium
maxWinMultiplier: 15000
maxWinLabelOriginal: "Maximum Win: x15000"
reels: "9 single reels"
features: [jackpot]
gameId: "28"
image: { src: /assets/games/hotpot-pg-soft.png, alt: "PG SOFT Hotpot 官方遊戲圖示", sourceUrl: "https://www.pgsoft.com/uploads/Games/Images/69eae4d8-24a3-44f3-9895-5ff9cc9f4c51.png", retrievedAt: 2026-11-01 }
editorialFeatured: false
status: published
source: { label: "PG SOFT 官方 Hotpot 單款頁", url: "https://www.pgsoft.com/en/games/20/", checkedAt: 2027-01-01 }
sources:
  - { label: "PG SOFT 官方遊戲說明（盤面與功能規則）", url: "https://www.pgsoft.com/uploads/Games/Pdf/Hotpot_Gameinformation_EN.pdf", checkedAt: 2027-01-01 }
  - { label: "PG SOFT 官方繁中單款資料", url: "https://api.pgsoft.com/Game/GetGameDetails/game/20/language/4/live/true", checkedAt: 2026-12-14 }
  - { label: "PG SOFT 官方簡中單款資料", url: "https://api.pgsoft.com/Game/GetGameDetails/game/20/language/2/live/true", checkedAt: 2026-12-14 }
  - { label: "PG SOFT 官方發行公告（日期為公告發布日）", url: "https://www.pgsoft.com/news/35/", checkedAt: 2026-12-14 }
  - { label: "PG SOFT 官方 Hotpot 單款頁（身份、類型、回報率、波動度、最高倍數與遊戲 ID）", url: "https://www.pgsoft.com/en/games/20/", checkedAt: 2027-01-01 }
  - { label: "PG SOFT 官方 Hotpot 遊戲圖示", url: "https://www.pgsoft.com/uploads/Games/Images/69eae4d8-24a3-44f3-9895-5ff9cc9f4c51.png", checkedAt: 2026-11-01 }
demo: { status: not-verified, checkedAt: 2026-11-01, iframeStatus: not-tested }
releaseDate: 2018-08-07
lastVerifiedAt: 2027-01-01
updatedAt: "2027-01-01"
---

## 玩法重點與判讀

官方文件第 7 頁明列，任意位置至少 3 個相同符號即可得獎，同次旋轉可以結算多組配對；這補充既有摘要的食材描述，不應理解為需要 3 種不同食材。辣椒收集 4 至 5 個、6 至 8 個與 9 個，分別對應三層獎池。文件第 4 頁介紹段落與表格的回報率不同，最高倍數欄也與第 2 頁不同；本頁保留既有單款頁回報率與最高倍數，不混入不一致的文件數值。

<details>
<summary>辣椒會跨多次旋轉累積嗎？</summary>
<p>不會。官方文件規定每次旋轉開始時收集條歸零，獎池依當次旋轉結束時的辣椒數量判定；未確認免費旋轉功能。</p>
</details>
