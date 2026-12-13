import { hasCoreData, mechanismText, numberText, UNKNOWN, VOLATILITY_LABELS } from './wave3-game-data.mjs';

export const VS_MATCHUPS = [
  { slug: 'storm-of-seth-vs-storm-of-seth-2-awakening', a: 'storm-of-seth', b: 'storm-of-seth-2-awakening', teaser: '同系列兩代的玩家回報率相同，最高倍數與賠付方式各有差異。' },
  { slug: 'storm-of-seth-vs-thor-cq9', a: 'storm-of-seth', b: 'thor-cq9', teaser: '兩款都是高波動，分別採散佈賠付與多路賠付。' },
  { slug: 'mahjong-ways-vs-mahjong-ways-2', a: 'mahjong-ways', b: 'mahjong-ways-2', teaser: '兩代皆採多路賠付，並排看原廠公布的賠付路數與最高倍數。' },
  { slug: 'gates-of-olympus-vs-storm-of-seth', a: 'gates-of-olympus', b: 'storm-of-seth', teaser: '兩款皆可買免費遊戲，並排看最高倍數與盤面規格。' },
  { slug: 'gates-of-olympus-vs-sweet-bonanza', a: 'gates-of-olympus', b: 'sweet-bonanza', teaser: '同廠的兩款任意位置賠付遊戲，最高倍數各異。' },
  { slug: 'fortune-tiger-vs-fortune-rabbit', a: 'fortune-tiger', b: 'fortune-rabbit', teaser: '同屬中波動的賠付線遊戲，並排看線數與最高倍數。' },
];

export const vsPath = (slug) => `/vs/${slug}/`;

/**
 * @template {{ slug: string }} Game
 * @param {Game[]} games
 * @param {(game: Game) => boolean} coverExists
 */
export function resolveMatchups(games, coverExists) {
  const bySlug = new Map(games.map((game) => [game.slug, game]));
  return VS_MATCHUPS.map(({ slug, a, b, teaser }) => {
    const left = bySlug.get(a);
    const right = bySlug.get(b);
    if (!left || !right || !hasCoreData(left) || !hasCoreData(right) || !coverExists(left) || !coverExists(right)) {
      throw new Error(`Incomplete matchup ${slug}: ${a}, ${b}`);
    }
    return { slug, a: left, b: right, teaser };
  });
}

export function barRatios(a, b) {
  const max = Math.max(a, b);
  return [a / max, b / max];
}

export function decisionNotes(a, b) {
  const notes = [];
  if (a.maxWinMultiplier !== b.maxWinMultiplier) {
    const higher = a.maxWinMultiplier > b.maxWinMultiplier ? a : b;
    notes.push(`《${higher.name}》公布的最高倍數較高，為 ${numberText(higher.maxWinMultiplier)} 倍。`);
  }
  if (a.bonusBuy === true && b.bonusBuy === false || b.bonusBuy === true && a.bonusBuy === false) {
    const withPurchase = a.bonusBuy ? a : b;
    notes.push(`這組遊戲中，《${withPurchase.name}》提供買免費遊戲功能。`);
  }
  if (a.volatilityNormalized !== b.volatilityNormalized) {
    notes.push(`《${a.name}》是${VOLATILITY_LABELS[a.volatilityNormalized]}波動，《${b.name}》是${VOLATILITY_LABELS[b.volatilityNormalized]}波動。`);
  }
  const [left, right] = [mechanismText(a), mechanismText(b)];
  if (left !== right && left !== UNKNOWN && right !== UNKNOWN) {
    notes.push(`《${a.name}》採${left}，《${b.name}》採${right}。`);
  }
  if (a.seriesId && a.seriesId === b.seriesId && a.installment && b.installment && a.installment !== b.installment) {
    const newer = a.installment > b.installment ? a : b;
    notes.push(`《${newer.name}》是同系列的第 ${newer.installment} 代。`);
  } else if (a.releaseDate && b.releaseDate && new Date(a.releaseDate).getTime() !== new Date(b.releaseDate).getTime()) {
    const newer = new Date(a.releaseDate) > new Date(b.releaseDate) ? a : b;
    notes.push(`《${newer.name}》是這組中較晚推出的作品。`);
  }
  return notes.slice(0, 2);
}
