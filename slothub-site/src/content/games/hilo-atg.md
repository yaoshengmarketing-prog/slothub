---

name: "Hilo"
originalName: "Hilo"
displayNameZhHant: "猜高低"
aliases: []
relatedGames: []
provider: atg-games
primaryType: other
subtypes: []
summary: "ATG Games 官方《猜高低》使用撲克牌，玩家判斷下一張牌的牌面會比目前牌面更高或更低。"
image: { src: /assets/games/hilo-atg.webp, alt: "ATG Games 官方《Hilo》遊戲圖", sourceUrl: https://www.atg-games.com/_ipx/f_webp/hilo/en/logo.png, retrievedAt: 2026-11-29 }
editorialFeatured: false
status: published
source: { label: "ATG Games 官方繁中《猜高低》單款頁", url: https://www.atg-games.com/zh-tw/games/arcade/hilo, checkedAt: 2026-11-29 }
sources:
  - { label: "ATG Games 官方繁中《猜高低》玩法與數值回查", url: https://www.atg-games.com/zh-tw/games/arcade/hilo, checkedAt: 2027-01-01 }
  - { label: "ATG Games 官方英文《猜高低》玩法與數值回查", url: https://www.atg-games.com/en/games/arcade/hilo, checkedAt: 2027-01-01 }
  - { label: "ATG Games 官方繁中單款頁與玩法", url: https://www.atg-games.com/zh-tw/games/arcade/hilo, checkedAt: 2026-11-29 }
  - { label: "ATG Games 官方英文單款頁", url: https://www.atg-games.com/games/arcade/hilo, checkedAt: 2026-11-29 }
  - { label: "ATG Games 官方遊戲圖片", url: https://www.atg-games.com/_ipx/f_webp/hilo/en/logo.png, checkedAt: 2026-11-29 }
demo: { status: not-verified, checkedAt: 2026-11-29, iframeStatus: not-tested, note: "官方確切單款頁 HTTP 200；頁面未提供可核實的直接遊戲入口，Demo 不公開。" }
lastVerifiedAt: 2027-01-01
updatedAt: "2027-01-01"
pilotLayout: true
playSummary: "判斷下一張撲克牌高於或低於目前牌面；猜中可累積獎勵，可隨時領取，猜錯則累積獎勵歸零。"
rtp: 97
rtpSourceType: "official"
volatilitySourceType: "unpublished"
metricOrigin: { rtp: official }
gameId: hilo
releaseDate: 2026-07-14
---

## 牌面比較與連續預測

《猜高低》使用撲克牌進行比較，玩家判斷下一張牌的牌面較高或較低。官方說明將成功預測與倍數累積連結；若繼續預測，便繼續承擔本局累積獎勵歸零的可能。

## 何時結束本局

原廠列明可隨時領取累積獎勵，預測失敗則累積獎勵歸零。領取與繼續猜牌是兩個不同選擇，連勝次數本身也不能證明下一張牌的結果。單款介紹未公開完整牌序、同點數處理或最高累積倍數，這些欄位不由一般撲克牌規則推定。

<details>
<summary>與骰子比大小可以套用同一套規則嗎？</summary>
<p>不可以。猜高低比較撲克牌牌面，骰子比大小則使用數字與控制桿；應分別核對各款實際規則。</p>
</details>

## 官方資料核對

2027 年 1 月 1 日核對[ATG 官方繁中單款頁](https://www.atg-games.com/zh-tw/games/arcade/hilo)及同款英文頁，兩者均列回報率97%。這是長期統計指標，不能用來預測單局結果。未取得可確認的整款波動度業界共識，因此不填波動度數值。試玩狀態沿用既有未核實紀錄，產品頁可讀不代表已確認可啟動的遊戲入口。
