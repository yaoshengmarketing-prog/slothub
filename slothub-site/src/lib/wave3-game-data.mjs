export const VOLATILITY_LABELS = {
  low: '低', 'medium-low': '中低', medium: '中', 'medium-high': '中高', high: '高', 'very-high': '極高',
};

export const MECHANISM_LABELS = {
  paylines: '賠付線',
  'ways-to-win': '多路賠付',
  megaways: '變動多路賠付',
  'cluster-pays': '群集賠付',
  'pay-anywhere': '任意位置賠付',
  scatter: '散佈賠付',
  'hold-and-spin': '鎖定重轉',
};

export const UNKNOWN = '資料未公布';

export function hasLocalCover(game) {
  return /^\/assets\/games\/[^/?#]+$/.test(game.image?.src ?? '');
}

export function hasCoreData(game) {
  return game.status === 'published' && hasLocalCover(game) &&
    game.rtp > 0 && Boolean(VOLATILITY_LABELS[game.volatilityNormalized]) && game.maxWinMultiplier > 0;
}

/** @param {{ demo?: { status: string, url?: string, accessType?: string } }} game */
export function hasOfficialDemo({ demo }) {
  return Boolean(demo?.status === 'available' && demo.url &&
    ['direct-demo', 'official-game-page'].includes(demo.accessType));
}

export function hasLockedRespins({ features = [] }) {
  return features.includes('hold-and-spin') || (features.includes('respins') &&
    (features.includes('sticky-symbols') || features.includes('cash-collection')));
}

export function recordedMechanism({ winMechanism, paylines = '' }) {
  if (MECHANISM_LABELS[winMechanism]) return winMechanism;
  if (/pay anywhere|任意位置賠付/i.test(paylines)) return 'pay-anywhere';
  if (/cluster pays|群集賠付/i.test(paylines)) return 'cluster-pays';
  if (/scatter pays?|散佈賠付/i.test(paylines)) return 'scatter';
  if (/\bways\b|多路/i.test(paylines)) return 'ways-to-win';
  if (/\bpay\s?lines?\b|\bfixed lines\b|\d+\s+lines?\b|賠付線|賠線/i.test(paylines)) return 'paylines';
}

export function mechanismText(game) {
  const mechanism = recordedMechanism(game);
  if (mechanism === 'paylines' && game.winCount) return `${game.winCount} 條賠付線`;
  if (mechanism === 'ways-to-win' && game.winCount) return `${numberText(game.winCount)} 路賠付`;
  return MECHANISM_LABELS[mechanism] ?? (hasLockedRespins(game) ? MECHANISM_LABELS['hold-and-spin'] : UNKNOWN);
}

export const numberText = (value) => value.toLocaleString('zh-TW', { maximumFractionDigits: 20 });
