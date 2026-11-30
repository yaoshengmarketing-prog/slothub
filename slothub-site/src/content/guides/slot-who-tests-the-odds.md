---
title: 老虎機的機率是誰驗的？看懂 RNG 檢測、RTP 與遊戲認證
description: 以英國遊戲技術規範為例，分清 RNG、整款遊戲、RTP 與測試標章各自能證明什麼。
category: data
level: beginner
tags: [RNG, RTP, 遊戲測試, 認證]
status: published
publishedAt: 2026-11-30
updatedAt: 2026-11-30
---

**先說答案：**以英國 Gambling Commission（UKGC）的遠端遊戲規範為例，監管機關訂技術與測試規則、核准測試機構；獲核准的獨立測試機構依範圍檢查 RNG 與整款遊戲。看到檢測標章時，還要核對報告或證書所列的**遊戲、版本、測試範圍與日期**。單靠一個 logo，無法確認眼前這款、這個 RTP 版本已受測。

本文談遊戲本身的技術規則。英國的要求只適用於該規範涵蓋的情境，不能套到全球每款遊戲。

## 「後台能不能調」要分兩件事

英國 UKGC RTS 7 要求隨機結果達到可接受的隨機性，並禁止「補償式」遊戲：在遊玩過程中，不能因先前輸贏而自動或手動改變結果機率。隨機事件觸發後依不同規則運作的獎勵功能，則另有規則，不等於補償式調整。

另一件事是**事先設計的多個 RTP 版本**。同款遊戲可能有不同的既定版本；要看眼前遊戲的說明頁與版本資料。原廠列出多個 RTP，不代表有人能在你某一轉輸贏後臨時改那一轉的機率。[RTP 與版本怎麼讀](/guide/rtp-explained/)另有說明。

## RNG 測試與整款遊戲測試差在哪？

以 UKGC 測試程序為例，RNG 測試看演算法文件、程式實作、原始輸出及統計分布；**遊戲測試**則看數學設計、畫面與規則、理論 RTP，以及程式如何把隨機數映射成遊戲結果，並用模擬、仿真與實際操作核對。只說「RNG 通過」不足以代替整款遊戲的規則與 RTP 核對。[RNG 基礎](/guide/slot-rng-explained/)可先讀。

在這套英國制度中，UKGC 訂標準、核准測試機構並審閱測試報告；它表示自己**不自行進行獨立的遊戲軟體技術測試，也不重做測試機構的結果**。因此「UKGC 核准測試機構」不能改寫成「UKGC 親自認證每款遊戲」。

## 看到檢測標章，接著看什麼？

| 看到什麼 | 能確認什麼 | 下一步 |
| --- | --- | --- |
| BMM Official Testing Partner logo | BMM 說明這代表與其測試服務的合作關係，**不表示特定產品已獲認證**。 | 查這款遊戲的具體測試紀錄。 |
| GLI「Gaming Labs Certified」標章 | 依 GLI 的使用規則，標章應連到 Certificate of Integrity（COI），列出對應的認證產品。 | 點開 COI，對照產品、品牌、日期與版本；別只看截圖。 |
| 「符合 GLI-19」字樣 | GLI-19 是互動遊戲系統的技術標準名稱，不是單款遊戲的證書編號。 | 查是哪個產品、哪版標準、哪個測試範圍及證書。 |

GLI 的 COI 所示標章使用期限，也不等同遊戲本身的測試有效期；兩者需分開看。

## 上線前的理論 RTP，與上線後的實際 RTP

UKGC 的官方算例：設計 RTP 為 **91.68%** 的遊戲，某月投注總額為 **1,200,000**、派出 **1,085,000**，實際 RTP 是 **1,085,000 ÷ 1,200,000 = 90.42%**。理論值來自遊戲數學設計；實際值是某段資料的計算結果。UKGC 同時指出，判讀差距還要看波動度與樣本量，單次偏差不能直接判定 RNG 有問題。

具體例子：[Wanted Dead or a Wild](/games/wanted-dead-or-a-wild/) 的原廠遊戲頁同時列 **96.38%、94.55%、92.33%、88.42%** 四個 RTP。這證明原廠有列多個值，不能憑遊戲名稱或封面判斷目前看到哪一版。該款 Demo 使用哪個 RTP、由哪家實驗室測試，**未查證**。

## Demo 特別容易進獎勵，代表機率不同嗎？

只看幾次試玩不能推論。以英國 UKGC RTS 6 為例，同一網站提供相對應的免費與付費版本時，免費版須用同一套遊戲規則，並盡合理努力準確呈現得獎機率與獎金分布。若供應商在另一個展示網站刻意用較高回報來展示獎勵功能，指引要求清楚標示它是展示版。兩種情境不可混成全球所有 Demo 都一樣；詳見 [Demo 與真錢版本差異](/guide/slot-demo-vs-real-money/)。

## 同樣 96% RTP，得獎頻率可以很不同

下方是本站自製的純算術模型。每一格代表一種等可能結果，每次成本 1；它說明 RTP 與「有派獎的結果比例」是兩個不同指標。

## 常見問題

### 有測試標章，就能確認我看到的遊戲版本嗎？

不能只靠標章。要對照證書或報告的產品、版本、測試範圍及日期；若查不到，維持未查證。

### RTP 96% 是每 100 轉必回 96 嗎？

不是。RTP 是指定規則下的大量結果理論比例，不是連續 100 轉的固定回收表。

### 短期實際 RTP 比理論值低，就是遊戲壞了嗎？

不能這樣判定。先確認樣本量、波動度、統計期間與遊戲版本；英國 UKGC 也明示單次量測偏離不直接證明故障。

## 資料來源

本文英國規範的適用範圍與原文，見 [UKGC RTS 7](https://www.gamblingcommission.gov.uk/strategy/remote-gambling-and-software-technical-standards/rts-7-generation-of-random-outcomes)、[測試程序](https://www.gamblingcommission.gov.uk/strategy/testing-strategy-for-compliance-with-remote-gambling-and-software-technical/3-procedure-for-testing)、[核准測試機構](https://www.gamblingcommission.gov.uk/authorities/codes-of-practice/guide/page/approved-test-houses)、[測試職責說明](https://www.gamblingcommission.gov.uk/about-us/freedomofinformation/print/test-houses)、[RTP 算例](https://www.gamblingcommission.gov.uk/authorities/codes-of-practice/guide/page/how-to-calculate-return-to-player-rtp) 與 [RTS 6](https://www.gamblingcommission.gov.uk/manual/remote-gambling-and-software-technical-standards/rts-6-result-determination-for-play-for-free-games)。標章與產品資料見 [BMM 標章說明](https://bmm.com/bmm-official-testing-partner-logo/)、[GLI 標章 FAQ](https://gaminglabs.com/gli-certified-mark/faqs/)、[GLI-19](https://gaminglabs.com/gli-standards/) 與 [Hacksaw 官方遊戲頁](https://www.hacksawgaming.com/games/wanted-dead-or-a-wild)。
