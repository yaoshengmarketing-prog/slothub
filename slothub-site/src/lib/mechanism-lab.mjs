export const LAB_TITLES = ['賠付線與全盤消除', '連續消除與倍數疊加', '鎖定重轉（3 次機會重置）'];
export const SYMBOL_NAMES = { c: '圓形', d: '菱形', t: '三角形', s: '星形', q: '方形' };

export const PAYOUT_MODES = {
  line: {
    title: '賠付線',
    rule: '賠付線：只看事先畫好的幾條線。符號要沿著同一條線、從最左邊開始連續排好，才算得獎。',
    result: '依亮起的路線從左往右數，前 4 顆星形符合本例條件。',
  },
  anywhere: {
    title: '全盤消除',
    rule: '全盤消除：不看路線。整個盤面上同一種符號湊滿 8 顆就算得獎，散在哪個位置都可以。',
    result: '盤面上亮起的 8 顆星形，全都計入。',
  },
};
export const PAYOUT_NOTE = '示意用 8 顆；實際門檻依各款遊戲規則而定。';
export const PAYOUT_BOARD = [...[
  'cdtsqd',
  'tsdctq',
  'ssssdt',
  'dctsdc',
  'tqdcst',
].join('')];
export const PAYLINE = [12, 13, 14, 15, 16, 17];

/** @param {keyof typeof PAYOUT_MODES} mode */
export function payoutMarks(mode) {
  if (mode === 'anywhere') return PAYOUT_BOARD.flatMap((shape, cell) => shape === 's' ? [cell] : []);
  return PAYLINE.slice(0, PAYLINE.findIndex((cell) => PAYOUT_BOARD[cell] !== 's'));
}

export const CASCADE_STEPS = [
  '先有一組得獎符號亮起來，這一輪的倍數是 ×1。',
  '得獎符號消失，上面的符號掉下來補位，又湊成一組，倍數升到 ×2。',
  '再消除一次，菱形落到底列湊成一組，倍數升到 ×4。',
  '第四次消除的組合用 ×8 結算。補位後沒有新組合，這一輪就結束了。',
];
export const CASCADE_NOTE = '倍數怎麼加、怎麼乘、什麼時候歸零，每款遊戲都不一樣，×1、×2、×4、×8 只是示範。';
export const MULTIPLIERS = [1, 2, 4, 8];

/** @typedef {{id:number, shape:string, cell:number}} CascadeToken */
const initialCascade = [...['ssst', 'dddq', 'tttd', 'cccs'].join('')]
  .map((shape, cell) => ({ id: cell, shape, cell }));

/** @param {CascadeToken[]} tokens */
export function cascadeMatches(tokens) {
  const group = tokens.filter(({ cell }) => cell >= 12 && cell < 15);
  return group.length === 3 && group.every(({ shape }) => shape === group[0].shape)
    ? group.map(({ id }) => id) : [];
}

// This example checks the three leftmost cells on the bottom row after each drop.
/** @param {CascadeToken[]} tokens @param {string} incoming @param {number} index */
function drop(tokens, incoming, index) {
  const cleared = cascadeMatches(tokens);
  const survivors = tokens.filter(({ id }) => !cleared.includes(id));
  return [
    ...survivors.map((token) => token.cell % 4 < 3 ? { ...token, cell: token.cell + 4 } : token),
    ...[...incoming].map((shape, cell) => ({ id: 16 + index * 3 + cell, shape, cell })),
  ];
}

export const CASCADE_FRAMES = ['qdc', 'ctq', 'dsc', 'tqd'].reduce(
  (frames, incoming, index) => [...frames, drop(frames[index], incoming, index)],
  [initialCascade],
);

export const RESPIN_STEPS = [
  '第 1 轉：落下 3 枚金幣，馬上鎖定在原位，次數回到 3。',
  '第 2 轉：沒有新金幣，剩餘次數少 1。',
  '第 3 轉：又落下 1 枚新金幣，鎖定，次數重新回到 3。',
  '第 4 轉：沒有新金幣，剩餘次數少 1。',
  '第 5 轉：沒有新金幣，剩餘次數再少 1。',
  '次數用完，這一輪重轉結束，鎖定的金幣就是最後結果。',
];
export const RESPIN_NOTE = '每款遊戲的重轉次數、金幣數量與結算方式不同，這裡只教「出現新金幣就重置次數」這個核心概念。';
/** @type {{added:number[], locked:number[], remaining:number}[]} */
const initialRespin = [{ added: [], locked: [], remaining: 3 }];
export const RESPIN_FRAMES = [[1, 7, 13], [], [10], [], [], []].reduce((frames, added) => {
  const previous = frames[frames.length - 1];
  return [...frames, {
    added,
    locked: [...previous.locked, ...added],
    remaining: added.length ? 3 : previous.remaining - 1,
  }];
}, initialRespin);

/** @typedef {{mode: keyof typeof PAYOUT_MODES, payout:number, cascade:number, respin:number}} LabState */
/** @type {LabState} */
export const INITIAL_LAB = { mode: 'line', payout: 0, cascade: 0, respin: 0 };

/** @param {LabState} state @param {'line'|'anywhere'|'show'|'cascade'|'respin'|'reset-payout'|'reset-cascade'|'reset-respin'} action @returns {LabState} */
export function advanceLab(state, action) {
  switch (action) {
    case 'line':
    case 'anywhere': return state.mode === action ? state : { ...state, mode: action, payout: 0 };
    case 'show': return { ...state, payout: state.payout + 1 };
    case 'cascade': return { ...state, cascade: Math.min(state.cascade + 1, CASCADE_STEPS.length) };
    case 'respin': return { ...state, respin: Math.min(state.respin + 1, RESPIN_STEPS.length) };
    case 'reset-payout': return { ...state, mode: INITIAL_LAB.mode, payout: INITIAL_LAB.payout };
    case 'reset-cascade': return { ...state, cascade: INITIAL_LAB.cascade };
    case 'reset-respin': return { ...state, respin: INITIAL_LAB.respin };
  }
}
