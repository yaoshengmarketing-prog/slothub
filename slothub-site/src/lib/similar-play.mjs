export const SIMILAR_PLAY_DISTINCTIVE_FEATURES = Object.freeze([
  'cascading',
  'bonus-buy',
  'hold-and-spin',
  'respins',
  'cash-collection',
  'giant-symbols',
  'sticky-symbols',
  'symbol-splitting',
  'jackpot',
]);

export const SIMILAR_PLAY_EXCLUDED_FEATURES = Object.freeze(['wild', 'scatter', 'other']);

const distinctiveFeatureSet = new Set(SIMILAR_PLAY_DISTINCTIVE_FEATURES);
const excludedFeatureSet = new Set(SIMILAR_PLAY_EXCLUDED_FEATURES);

export function similarWinCountLabel(mechanism) {
  if (mechanism === 'paylines') return '賠付線';
  if (mechanism === 'ways-to-win' || mechanism === 'megaways') return '賠付組合數';
  return '賠付數量';
}

/** @param {string} label @param {string | undefined} current @param {string | undefined} candidate */
export function formatSimilarDifference(label, current, candidate) {
  return `不同：${label} 這款 ${current}／它 ${candidate}`;
}

const displayName = (game) => game.name?.trim() || game.slug;
const usableFeatures = (game) => [...new Set((game.features ?? []).filter((feature) => feature?.trim() && !excludedFeatureSet.has(feature)))];
const sharedFeatures = (current, candidate) => {
  const candidateFeatures = new Set(usableFeatures(candidate));
  return usableFeatures(current).filter((feature) => candidateFeatures.has(feature));
};

const compareNames = (left, right) =>
  displayName(left).localeCompare(displayName(right), 'zh-Hant-TW') || left.slug.localeCompare(right.slug);

const buildReasons = (current, candidate, shared) => {
  const distinctive = shared.filter((feature) => distinctiveFeatureSet.has(feature));
  const general = shared.filter((feature) => !distinctiveFeatureSet.has(feature));
  const reasons = distinctive.map((value) => ({ type: 'feature', value }));

  if (
    reasons.length < 2
    && Number.isFinite(current.winCount)
    && current.winCount === candidate.winCount
  ) {
    reasons.push({ type: 'win-count', value: current.winCount });
  }

  for (const value of general) {
    if (reasons.length >= 2) break;
    reasons.push({ type: 'feature', value });
  }

  return reasons.slice(0, 2);
};

export function buildSimilarPlayPresentation(currentSlug, games, limit = 4) {
  const current = games.find((game) => game.slug === currentSlug && game.status === 'published');
  if (!current) return { mechanism: undefined, items: [] };
  const mechanism = current.winMechanism && current.winMechanism !== 'other' ? current.winMechanism : undefined;

  const uniqueCandidates = new Map();
  for (const candidate of games) {
    if (
      candidate.status !== 'published'
      || candidate.slug === current.slug
      || !candidate.image?.src
      || uniqueCandidates.has(candidate.slug)
    ) continue;

    const sameMechanism = Boolean(mechanism && candidate.winMechanism === mechanism);
    const sameSeries = Boolean(current.seriesId && candidate.seriesId === current.seriesId);
    const sameProvider = Boolean(current.provider && candidate.provider === current.provider);
    if (!sameMechanism && !sameSeries && !sameProvider) continue;

    const shared = sameMechanism ? sharedFeatures(current, candidate) : [];
    const distinctiveCount = shared.filter((feature) => distinctiveFeatureSet.has(feature)).length;
    const differentProvider = Boolean(current.provider && candidate.provider && !sameProvider);
    const difference = describeDifference(current, candidate, differentProvider);
    if (!difference) continue;

    uniqueCandidates.set(candidate.slug, {
      game: candidate,
      priority: distinctiveCount ? 0 : sameSeries ? 1 : sameProvider ? 2 : 3,
      differentProvider,
      distinctiveCount,
      sharedCount: shared.length,
      sameWinCount: sameMechanism && Number.isFinite(current.winCount) && current.winCount === candidate.winCount,
      match: sameMechanism ? 'mechanism' : sameSeries ? 'series' : 'provider',
      reasons: sameMechanism ? buildReasons(current, candidate, shared) : [],
      difference,
    });
  }

  const items = [...uniqueCandidates.values()]
    .sort((left, right) =>
      left.priority - right.priority
      || Number(right.differentProvider) - Number(left.differentProvider)
      || right.distinctiveCount - left.distinctiveCount
      || right.sharedCount - left.sharedCount
      || Number(right.sameWinCount) - Number(left.sameWinCount)
      || compareNames(left.game, right.game))
    .slice(0, Math.max(0, limit))
    .map(({ game, reasons, match, difference }) => ({ game, reasons, match, difference }));

  return { mechanism, items };
}

function describeDifference(current, candidate, differentProvider) {
  for (const type of ['maxWinMultiplier', 'rtp', 'volatility', 'winMechanism', 'winCount']) {
    const left = current[type];
    const right = candidate[type];
    if (type === 'winCount' && current.winMechanism !== candidate.winMechanism) continue;
    if (left === undefined || right === undefined || left === right) continue;
    if (typeof left === 'number' && Number.isFinite(left) && Number.isFinite(right)) return { type, left, right };
    if (typeof left === 'string' && typeof right === 'string' && left && right && left !== 'other' && right !== 'other') {
      return { type, left, right };
    }
  }
  if (differentProvider && current.providerName && candidate.providerName && current.providerName !== candidate.providerName) {
    return { type: 'provider', left: current.providerName, right: candidate.providerName };
  }
}
