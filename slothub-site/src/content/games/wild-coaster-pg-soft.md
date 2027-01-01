---
name: "Wild Coaster"
originalName: "Wild Coaster"
displayNameZhHant: "瘋賺過山車"
provider: pg-soft
primaryType: slots
subtypes: [video-slots]
summary: "Wild Coaster 是 6 軸 4 列電子遊戲，第 2 至 5 軸上下另有附加軸，Wild 可能在軸上擴展。4 個 Scatter 可觸發免費旋轉與倍數，每多一個 Scatter 再加 2 次免費旋轉。現行原廠單款頁列回報率 96.71%、Medium（中波動度）及最高 50,000 倍。原廠英文技術規格 PDF 第 4 頁另列 High（高波動度），兩份資料的波動度標示不一致；本站分類暫沿用現行單款頁，差異原因尚未確認。單款頁未明列賠線或 Ways 數。"
freeGameTrigger: "出現 4 個 Scatter 符號，觸發免費旋轉及獎金倍率；每多 1 個 Scatter 符號可再獲 2 次免費旋轉。"
rtp: 96.71
volatilityOriginal: Medium
volatilityNormalized: medium
maxWinMultiplier: 50000
maxWinLabelOriginal: "Maximum Win: x50000"
reels: "6 reels × 4 rows"
playSummary: "上下附加軸的堆疊百搭可把同一欄轉為百搭，消除連鎖推進倍數，免費旋轉保留尚未使用的百搭。"
rtpSourceType: official
volatilitySourceType: official
metricOrigin: { rtp: official, volatility: official, maxWin: official }
features: [free-spins, wild, scatter, multiplier, cascading, sticky-symbols]
winMechanism: ways-to-win
paylines: "4,096–20,736 種得獎方式"
gameId: "132"
image: { src: /assets/games/wild-coaster-pg-soft.png, alt: "PG SOFT Wild Coaster 官方遊戲圖示", sourceUrl: "https://www.pgsoft.com/uploads/Games/Images/6c619884-2a62-421e-95bf-a8fff8ebffb9.png", retrievedAt: 2026-11-01 }
editorialFeatured: false
status: published
source: { label: "PG SOFT 官方 Wild Coaster 單款頁", url: "https://www.pgsoft.com/en/games/121/", checkedAt: 2026-11-01 }
sources:
  - { label: "PG SOFT 官方繁中單款資料（中文名、盤面、功能與核心規格）", url: "https://api.pgsoft.com/Game/GetGameDetails/game/121/language/4/live/true", checkedAt: 2027-01-01 }
  - { label: "PG SOFT 官方英文規則（得獎方式、百搭及免費旋轉細則；差異另註）", url: "https://www.pgsoft.com/uploads/Games/Pdf/Wild_Coaster_Gameinformation_EN.pdf", checkedAt: 2027-01-01 }
  - { label: "PG SOFT 官方 Wild Coaster 單款頁（身份、類型、回報率、波動度 Medium、最高倍數與遊戲 ID）", url: "https://www.pgsoft.com/en/games/121/", checkedAt: 2026-12-30 }
  - { label: "PG SOFT 官方單款 API（gid 121／pgid 132；sv 原始代碼 2，與現行單款頁 Medium 相符）", url: "https://api.pgsoft.com/Game/GetGameDetails/game/121/language/1/live/true", checkedAt: 2026-12-30 }
  - { label: "PG SOFT 官方英文 Game Information PDF 第 4 頁（波動度 High；文件標示更新日 08/07/2025，與現行單款頁不一致）", url: "https://www.pgsoft.com/uploads/Games/Pdf/Wild_Coaster_Gameinformation_EN.pdf#page=4", checkedAt: 2026-12-30 }
  - { label: "PG SOFT 官方 Wild Coaster 遊戲圖示", url: "https://www.pgsoft.com/uploads/Games/Images/6c619884-2a62-421e-95bf-a8fff8ebffb9.png", checkedAt: 2026-11-01 }
demo: { status: not-verified, checkedAt: 2026-11-01, iframeStatus: not-tested }
lastVerifiedAt: 2027-01-01
updatedAt: "2027-01-01"
---

## 附加軸與擴展百搭

官方英文規則第 4、10 頁列出 4,096 至 20,736 種得獎方式，補充了現行單款頁未列出的規格。部分符號會佔 2 至 3 格，但計算得獎時仍視為單一符號，因此不能只把可見格數相乘當成固定得獎方式數。

第 2 至 5 軸的上、下附加軸可出現三層堆疊百搭。百搭參與贏獎後，堆疊頂層會在下一輪消耗；當同一欄的上、下附加軸都有百搭時，該欄除了奪寶符號以外的符號會轉成百搭，直到上方或下方的百搭用完。

## 免費旋轉與倍數累積

官方規則第 8 頁列明，4 個奪寶符號觸發 10 次免費旋轉，每多 1 個增加 2 次，且可再次觸發。功能開始時倍數為 1 倍，贏獎結算並完成掉落後加 1；尚未參與贏獎的百搭會保留，直到參與贏獎或免費旋轉結束。

## 官方波動度標示差異

本次重查，官方單款資料仍對應中波動度；英文規則第 4 頁則寫高波動度。本站保留既有的中波動度分類及兩份來源，差異原因尚未確認，不能把它解讀為已確認的不同版本。

<details>
<summary>為什麼沒有填一個固定得獎方式數？</summary>
<p>官方規則列的是 4,096 至 20,736 的範圍，且大符號計數有特殊規則，因此保留範圍，不以單一數字代替。</p>
</details>

<details>
<summary>免費旋轉中的百搭會一直留著嗎？</summary>
<p>尚未使用的百搭可保留；參與贏獎後會依堆疊消耗規則處理，也不會跨越整個免費旋轉功能結束繼續保留。</p>
</details>
