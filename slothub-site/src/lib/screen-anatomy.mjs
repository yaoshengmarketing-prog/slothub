export const SCREEN_WIDTH = 600;
export const SCREEN_HEIGHT = 400;

export const SCREEN_ZONES = [
  {
    id: 'board', number: 1, title: '盤面與符號區',
    explanation: '轉輪停下後，五欄三列的盤面會顯示這一轉的所有符號。遊戲依規則檢查這些符號的位置或數量，判定是否得獎。',
    region: { x: 32, y: 103, width: 536, height: 193 }, pin: { x: 59, y: 111 },
  },
  {
    id: 'substitute', number: 2, title: '百搭符號（可替代一般符號）',
    explanation: '百搭符號可依規則替代一般符號，幫忙湊出得獎組合。通常不能替代免費遊戲觸發符號，細節以各款遊戲的規則為準。',
    region: { x: 252, y: 111, width: 96, height: 52 }, pin: { x: 335, y: 111 },
  },
  {
    id: 'trigger', number: 3, title: '免費遊戲觸發符號（集滿進免費遊戲）',
    explanation: '觸發符號的數量達到遊戲規定的門檻，就會進入免費遊戲。需要幾個符號、會獲得幾次免費遊戲，依款式而定。',
    region: { x: 360, y: 235, width: 96, height: 52 }, pin: { x: 442, y: 240 },
  },
  {
    id: 'multiplier', number: 4, title: '倍數加成區',
    explanation: '這裡顯示目前的倍數。倍數套用在哪筆得獎、何時歸零，都由各款遊戲的規則決定。',
    region: { x: 174, y: 29, width: 252, height: 54 }, pin: { x: 420, y: 53 },
  },
  {
    id: 'settings', number: 5, title: '單次下注額與餘額顯示',
    explanation: '這裡顯示每轉的設定額度和剩餘額度。賠付表常用「總下注」為計算基準，閱讀時要和「單線下注」分清楚。',
    region: { x: 33, y: 318, width: 259, height: 58 }, pin: { x: 75, y: 352 },
  },
  {
    id: 'rules', number: 6, title: '規則與賠付表按鈕（看規則跟玩家回報率的地方）',
    explanation: '規則入口通常是資訊、問號或選單圖示。賠付表、功能規則、玩家回報率和版本資訊多半在這裡，找不到可先開選單。同一款可能有不同的玩家回報率版本，請在遊戲內確認目前的設定。',
    region: { x: 315, y: 318, width: 80, height: 58 }, pin: { x: 377, y: 352 },
  },
  {
    id: 'speed', number: 7, title: '自動旋轉／加速鍵',
    explanation: '自動旋轉依你設定的條件重複轉動，加速鍵縮短動畫時間。兩者都不會改變遊戲規則。使用自動旋轉前，先確認停止條件。',
    region: { x: 415, y: 318, width: 153, height: 58 }, pin: { x: 545, y: 352 },
  },
];
