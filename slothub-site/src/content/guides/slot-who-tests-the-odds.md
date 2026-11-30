---
title: 老虎機的機率是誰驗的？後台能不能調？看懂 RNG 檢測、RTP 與 BMM、GLI 標章
description: 以英國規範為例：遊戲進行中不准依輸贏改機率，獨立實驗室負責測 RNG 和整款遊戲。教你分清標章、RTP 版本和實際 RTP 各能證明什麼。
category: data
level: beginner
tags: [RNG, RTP, 遊戲測試, 認證, 出獎頻率]
status: published
publishedAt: 2026-11-30
updatedAt: 2026-11-30
---

**以英國的規範為例：遊戲進行中，不准依你先前的輸贏，自動或人工去改結果的機率；原廠事先做好幾個 RTP 版本，是另一回事。** 在英國，Gambling Commission（UKGC）訂技術規範，經它核准的獨立實驗室實際測試亂數產生器（RNG）和整款遊戲；UKGC 審閱報告和年度稽核，但不會自己把測試重做一遍。看到檢測標章時，要再分清它代表的是合作關係、RNG，還是有寫名字的遊戲產品。

這篇談的是英國這套制度怎麼運作，用來幫你知道該查什麼；它不代表全球每款遊戲都適用同樣的規定。

## 「後台能不能調」，要分成兩件事

**第一件：玩到一半，依你的輸贏改機率。** 英國 RTS 7 不允許「補償式」遊戲，也就是「你輸多了就讓你贏一點、贏多了就收緊」這種依先前結果去調整的做法；遊戲進行中用自動或人工方式改變結果機率，也不允許。所以一段時間常得分、另一段很少，光憑這段紀錄，無法說後台針對你改了機率。

**第二件：原廠事先做好的多個 RTP 版本。** 例如 Hacksaw Gaming《亡命狂野》（Wanted Dead or a Wild）的原廠頁面，同時列出 **96.38%、94.55%、92.33%、88.42%** 四個 RTP，但沒有寫網頁上的 Demo 用哪一個。你能確認的是原廠公布了四個值；眼前這版是哪一個，要看這一版自己的資訊頁。

<figure class="guide-source-figure">
  <img src="/assets/guides/slot-who-tests-the-odds/164-D.webp" alt="Hacksaw 官方頁列出 Wanted Dead or a Wild 的四個 RTP 版本" width="1220" height="400" loading="lazy" />
  <figcaption>圖：Hacksaw 官方遊戲頁</figcaption>
</figure>

如果業者真的要改賠付表或得獎機率，英國 RTS 7 的指引一般要求先把遊戲下線或暫停再改，並在畫面上告知玩家遊戲已經變更，例如「規則已變更」「新賠率」。另外，遊戲照事先寫好的規則進入免費遊戲等獎勵回合，可以用那個回合另外設計的一套玩法，這不算補償式調整。

## 自己查這款的 RTP，3 步驟

1. **原廠遊戲頁**：看原廠公布了哪些 RTP，是一個還是好幾個。
2. **遊戲裡的 i 或說明頁**：找這一版寫的 RTP。例如 Pragmatic Play《轟炸富礦》（Bomb Bonanza）原廠說明裡的規則頁，就直接寫出「這一版的理論 RTP 是 96.46%」。說明頁怎麼找，可以看[遊戲說明頁與斷線怎麼查](/guide/slot-info-page-and-disconnect/)。
3. **查不到就不要猜**：原廠列了好幾個值、說明頁又沒寫，就只能說「有這幾種可能」，不要用排列順序、封面或昨天的手感挑一個。

[RTP 與版本怎麼讀](/guide/rtp-explained/)有更完整的說明。

## 實驗室測的是 RNG，還是整款遊戲？

在英國 UKGC 的測試程序裡，這是兩種測試：

- **RNG 測試**：實驗室看技術文件、檢查程式有沒有照文件寫，再對亂數的原始輸出做統計測試。
- **整款遊戲測試**：比對數學設計、玩家看到的畫面和規則、理論 RTP，以及程式怎麼把亂數換成符號和獎金，並用模擬和實際操作核對。

所以一份報告封面只寫「RNG」，你能回答的是「測了哪個亂數產生器」；想知道這款遊戲的免費遊戲和賠付表有沒有一起測，要找整款遊戲的測試資料。英國規定整款遊戲的測試報告應寫明遊戲名稱、RTP、軟體編號和數位簽章、測試範圍與方法。[RNG 基礎](/guide/slot-rng-explained/)可以先讀。

<img src="/assets/guides/slot-who-tests-the-odds/uk-testing-roles.svg" alt="以英國為例的老虎機測試分工：UKGC 訂規範並審閱報告，核准的實驗室分別測試 RNG 和整款遊戲" width="1600" height="740" loading="lazy" />

| 你想確認的事 | 要找的資料 |
| --- | --- |
| 誰能做英國規範要求的第三方測試？ | UKGC 的核准測試機構名單。這張名單列的是實驗室，不是遊戲，拿遊戲名稱去搜會找不到。 |
| 抽出來的亂數有沒有測過？ | 測試對象寫明是 RNG 的報告，對照 RNG 的名稱、版本、測試日期和結果。 |
| 這款遊戲怎麼把亂數換成符號和獎金？ | 整款遊戲的測試資料，對照遊戲名稱、理論 RTP、軟體編號和測試範圍。 |
| 畫面上有標章，從哪開始查？ | 先看標章全名，再看發標章的機構怎麼解釋，見下一節。 |

## 看到 BMM、GLI 或「GLI-19」，各代表什麼？

| 看到的標章或字樣 | 它代表什麼 | 下一步 |
| --- | --- | --- |
| **BMM Official Testing Partner** | BMM 自己說明，這個標誌代表公司和 BMM 有合作關係，**不表示特定產品已經通過 BMM 認證**。 | 另外找寫出這款遊戲名稱的認證資料。 |
| **GLI「Gaming Labs Certified」** | 網頁上的數位標章，點下去應該打開 GLI 維護的 Certificate of Integrity（COI，完整性證書），列出使用標章的公司、網站和認證產品資料。 | 對公司名稱和認證產品。「產品認證日期」和「標章使用期限」要分開看。 |
| **「符合 GLI-19」** | GLI-19 是互動遊戲系統（Interactive Gaming Systems）的技術標準名稱，不是單款遊戲的證書編號。 | 查是哪個產品、哪一版標準、誰出的文件、涵蓋哪個系統或遊戲。 |

GLI 的說明也寫到，COI 上的「valid until」日期是標章使用授權的期限，每年要更新，不是遊戲測試結果的到期日；測試報告只要產品照測試時的樣子使用，就持續有效。

手上只有別人傳的截圖的話，回到看到標章的原頁面，找能點開的證書。證書有產品名稱、但看不到 RTP，也不用猜最高值或預設值。

### 查到的是「實驗室」，還是「這款遊戲」？

朋友傳來 UKGC 名單說「你看，真的有這家」，先看頁面標題和表頭：那是實驗室名單。英國的遊戲和 RNG 測試報告，是由持有英國執照的業者另外提交給 UKGC。把查到的東西講精確，例如「這間實驗室在英國名單上」「GLI 證書有這個產品名，但沒有軟體編號」，下次有人拿別的封面或數字來比，你就知道還缺哪一塊。

## 理論 RTP 和「這個月算出來的 RTP」差在哪？

- **理論 RTP**：依遊戲的數學設計算出的長期回報比例。
- **實際 RTP**：拿一段已經發生的紀錄，用「這段時間的總派獎 ÷ 總投注」算出來。

UKGC 自己舉的例子：一款理論 RTP **91.68%** 的遊戲，一個月總投注 **1,200,000 英鎊**、總派獎 **1,085,000 英鎊**，兩者相除，當月實際 RTP 是 **90.42%**。

看這個數字時，別漏掉「一個月」「總投注」「總派獎」，它不是說每個玩家那個月都拿回 90.42%。UKGC 判讀落差時，還會看遊戲的波動度和累積的局數；它也寫明，一次量測超出範圍不代表遊戲或 RNG 壞了，連續或頻繁出現才需要進一步調查。

## 同樣 96% RTP，為什麼一款常開小獎，一款久久才開？

因為 RTP（長期回報比例）和出獎頻率（Hit Frequency，多常有派獎）是兩個不同的數字。

**以下是本站自製的百格算術示範，不對應任何真實遊戲。** 甲、乙各有 100 個機會相同的格子，每抽一次花 1 點。甲有 48 格各回 2 點，乙有 12 格各回 8 點，其他格都回 0 點。每次抽完放回，下一次重新從 100 格裡抽，每次互不影響。

| 格位 | 甲（● 回 2 點） | 乙（● 回 8 點） |
| --- | --- | --- |
| 01–10 | ●●●●●●●●●● | ●●●●●●●●●● |
| 11–20 | ●●●●●●●●●● | ●●○○○○○○○○ |
| 21–30 | ●●●●●●●●●● | ○○○○○○○○○○ |
| 31–40 | ●●●●●●●●●● | ○○○○○○○○○○ |
| 41–50 | ●●●●●●●●○○ | ○○○○○○○○○○ |
| 51–60 | ○○○○○○○○○○ | ○○○○○○○○○○ |
| 61–70 | ○○○○○○○○○○ | ○○○○○○○○○○ |
| 71–80 | ○○○○○○○○○○ | ○○○○○○○○○○ |
| 81–90 | ○○○○○○○○○○ | ○○○○○○○○○○ |
| 91–100 | ○○○○○○○○○○ | ○○○○○○○○○○ |

● 是有派獎的格子，○ 是回 0 點。「回 2 點」是總共拿回 2 點，算自己的淨輸贏還要扣掉這次花的 1 點。

| 本站算術示範 | 每抽平均拿回 | 理論 RTP | 每抽有派獎的機率 |
| --- | --- | --- | --- |
| 甲（常開小獎） | （48 × 2 ＋ 52 × 0）÷ 100 ＝ 0.96 點 | 0.96 ÷ 1 ＝ 96% | 48 ÷ 100 ＝ 48% |
| 乙（少開大獎） | （12 × 8 ＋ 88 × 0）÷ 100 ＝ 0.96 點 | 0.96 ÷ 1 ＝ 96% | 12 ÷ 100 ＝ 12% |

<img src="/assets/guides/slot-who-tests-the-odds/rtp-hit-models.svg" alt="本站自製示範：兩組都是 96% RTP，甲有 48 格各回 2 點、出獎頻率 48%，乙有 12 格各回 8 點、出獎頻率 12%" width="1600" height="900" loading="lazy" />

問「抽一次有沒有派獎」，數黑點有幾格；問「花 1 點平均拿回多少」，還要把每格的獎算進去。甲把獎分在很多格，乙把獎集中在少數格，平均還是一樣。

那抽滿 100 次，甲一定剛好中 48 次嗎？不會。每次都從完整的 100 格重抽，同一格可能抽到好幾次，也可能一直沒抽到。48% 說的是每一次的機率，不是替接下來 100 次排好中獎順序。

### 原廠真的有「RTP 一樣、出獎頻率不同」的遊戲嗎？

有。NetEnt 的原廠遊戲頁把 RTP 和 Hit Frequency 分開列：

| NetEnt 遊戲 | 原廠 RTP | 原廠 Hit Frequency |
| --- | --- | --- |
| Flock Me | 96.00% | 23.00% |
| Willy's Hot Chillies | 96.00% | 21.00% |

<figure class="guide-source-figure">
  <img src="/assets/guides/slot-who-tests-the-odds/164-C.webp" alt="NetEnt 官方頁：Flock Me 與 Willy's Hot Chillies 的 RTP 都是 96.00%，出獎頻率分別是 23.00% 和 21.00%" width="1200" height="1284" loading="lazy" />
  <figcaption>圖：NetEnt 官方遊戲頁</figcaption>
</figure>

想看長期回報讀 RTP，想看多常有派獎讀 Hit Frequency。但想知道「這一轉有沒有淨賺」，要把押注從實際派獎裡扣掉，出獎次數回答不了。

## 試玩版特別好進免費遊戲，能拿來對照正式版嗎？

先看你開的試玩在哪裡。以英國 RTS 6 為例：

- **同一個網站同時有免費版和付費版**：兩者要用同一套遊戲規則，業者也要盡合理努力，讓免費版準確呈現得獎機率和獎金分布。
- **供應商在自己的展示網站放的試玩**：如果為了展示獎勵功能而用比平常高的回報，英國要求清楚標示這是展示用的遊戲。

所以只是覺得「剛才試玩很好進」，把它當成熟悉功能的經驗就好。一次進免費遊戲，看不出當時用的是哪個 RTP 版本，也看不出是哪家實驗室測的。更多差異見 [Demo 與真錢版本差異](/guide/slot-demo-vs-real-money/)。

## 常見問題

### 朋友傳來一張認證標章截圖，能確認我玩的版本有驗過嗎？

光靠截圖不夠。請他給原頁面，從數位標章點開證書，看產品名稱對不對得上，再找文件能不能對到軟體版本。只有產品名、沒有版本，你能確認的是「這個產品有認證紀錄」，還對不到眼前這一版。

### 網路上找不到整款遊戲的公開報告，就代表沒測過嗎？

不能這樣倒推。在英國，測試報告是業者提交給 UKGC 的資料；玩家在網路上查得到哪些頁面，不能拿來判斷有沒有測過。公開的實驗室名單、頁尾標章和完整測試報告，回答的是不同問題。

### RTP 96% 是每 100 轉一定拿回 96 嗎？

不是。RTP 是大量結果下的理論比例，不是連續 100 轉的固定回收表。上面的百格示範也說明了，短期內拿回多少可以差很多。

### 我今天中獎很多次，代表拿回的點數比較多嗎？

只看次數還不知道。百格示範裡，甲中獎次數比乙多很多，但乙每次中的比較大，兩組平均拿回的比例一樣。要算今天實際拿回多少，把每一筆派獎加起來，跟總押注比。[淨輸贏計算器](/tools/net-result-calculator/)可以幫你算。

### 這個月實際 RTP 比原廠的低，可以判定遊戲壞了嗎？

先對遊戲和版本，再看統計期間、總投注、總派獎、局數和波動度。UKGC 寫明，一次量測超出預期範圍，不足以確認遊戲或 RNG 故障；連續多次出現才需要進一步調查。

## 資料來源

本文英國規範的原文，見 [UKGC RTS 7](https://www.gamblingcommission.gov.uk/standards/remote-gambling-and-software-technical-standards/rts-7-generation-of-random-outcomes)、[測試程序](https://www.gamblingcommission.gov.uk/strategy/testing-strategy-for-compliance-with-remote-gambling-and-software-technical/3-procedure-for-testing)、[核准測試機構](https://www.gamblingcommission.gov.uk/authorities/codes-of-practice/guide/page/approved-test-houses)、[測試職責說明](https://www.gamblingcommission.gov.uk/about-us/freedomofinformation/print/test-houses)、[RTP 算例](https://www.gamblingcommission.gov.uk/authorities/codes-of-practice/guide/page/how-to-calculate-return-to-player-rtp) 與 [RTS 6](https://www.gamblingcommission.gov.uk/standards/remote-gambling-and-software-technical-standards/rts-6-result-determination-for-play-for-free-games)。標章與遊戲資料見 [BMM 標章說明](https://bmm.com/bmm-official-testing-partner-logo/)、[GLI 標章 FAQ](https://gaminglabs.com/gli-certified-mark/faqs/)、[GLI 標準](https://gaminglabs.com/gli-standards/)、[Hacksaw《亡命狂野》（Wanted Dead or a Wild）](https://www.hacksawgaming.com/games/wanted-dead-or-a-wild)、[NetEnt《Flock Me》](https://games.netent.com/games/flock-me)、[NetEnt《Willy's Hot Chillies》](https://games.netent.com/games/willys-hot-chillies)、[Pragmatic Play《轟炸富礦》遊戲概覽](https://client.pragmaticplay.com/wp-content/uploads/2022/05/Game-overview-Bomb-Bonanza.pdf)。
