import { hasCoreData, recordedMechanism } from './wave3-game-data.mjs';

export const GAME_BATCH = 24;
export const GAME_REVEAL_THRESHOLD = 36;
export const FAMILY_BATCH = 12;

export const fillCopy = (template, values) => template.replace(/\{(\w+)\}/g, (token, key) => values[key] ?? token);

export const compareHot = (a, b) => a.hotRank - b.hotRank ||
  Number(hasCoreData(b)) - Number(hasCoreData(a)) ||
  a.name.localeCompare(b.name, 'zh-Hant-TW') || a.slug.localeCompare(b.slug, 'en');

/** @template {string} Key @param {Iterable<Key>} keys */
export function tally(keys) {
  const counts = new Map();
  for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
  return counts;
}

/** @template {{ slug: string, provider: string, seriesId?: string, relatedGames?: string[] }} Game
 * @param {Game[]} published
 * @param {(game: Game) => boolean} hasCover
 */
export function seriesComponents(published, hasCover) {
  const bySlug = new Map(published.map((game) => [game.slug, game]));
  const peers = new Map(published.map((game) => [game.slug, new Set()]));
  const series = new Map();
  function join(a, b) {
    peers.get(a).add(b);
    peers.get(b).add(a);
  }

  for (const game of published) {
    if (game.seriesId) {
      const first = series.get(game.seriesId);
      if (first) join(game.slug, first);
      else series.set(game.seriesId, game.slug);
    }
    for (const slug of game.relatedGames ?? []) {
      if (bySlug.get(slug)?.provider === game.provider) join(game.slug, slug);
    }
  }

  const seen = new Set();
  const families = [];
  for (const game of published) {
    if (seen.has(game.slug)) continue;
    const pending = [game.slug];
    const members = [];
    for (const slug of pending) {
      if (seen.has(slug)) continue;
      seen.add(slug);
      const member = bySlug.get(slug);
      if (member && hasCover(member)) members.push(member);
      pending.push(...peers.get(slug));
    }
    if (members.length >= 2) families.push(members.sort(compareHot));
  }

  return families.sort((a, b) => b.length - a.length || a[0].hotRank - b[0].hotRank || compareHot(a[0], b[0]));
}

/** @param {{ demo?: { status: string, url?: string, accessType?: string } }} game */
function hasVerifiedDirectDemo({ demo }) {
  return Boolean(demo?.status === 'available' && demo.accessType === 'direct-demo' && demo.url?.trim());
}

/** @template {{ slug: string, status: string, provider: string, seriesId?: string, relatedGames?: string[], demo?: { status: string, url?: string, accessType?: string }, bonusBuy?: boolean, winMechanism?: string, paylines?: string }} Game
 * @param {Game[]} games
 * @param {(game: Game) => boolean} hasCover
 */
export function collectionMemberships(games, hasCover) {
  const published = games.filter((game) => game.status === 'published');
  const covered = published.filter(hasCover).sort(compareHot);
  const families = seriesComponents(published, hasCover);
  return {
    'official-demo': covered.filter(hasVerifiedDirectDemo),
    'bonus-buy': covered.filter((game) => game.bonusBuy === true),
    'pay-anywhere': covered.filter((game) => ['pay-anywhere', 'cluster-pays', 'scatter'].includes(recordedMechanism(game))),
    'popular-series': families.flat().sort(compareHot),
    families,
  };
}

const familyOverrides = {
  '5-lions-reborn-pragmatic-play': '5金獅系列',
  'john-hunter-aztec-treasure-pragmatic-play': 'John Hunter系列',
  'fruit-smash-slotmill': '水果系列',
  'release-the-kraken-pragmatic-play': '解放海怪系列',
  'lobster-bobs-sea-food-and-win-it-pragmatic-play': '鮑伯龍蝦系列',
};

function shorten(name) {
  return name.trim().replace(/^直式\s*/u, '').replace(/(?:[\s\-－・（(]*(?:[\d０-９]+|Megaways|直式|聖誕)[）)]?)+$/iu, '').trim();
}

export function familyName(members) {
  const named = members.find((game) => game.seriesNameZhHant?.trim());
  if (named) return named.seriesNameZhHant.trim();
  for (const game of members) {
    if (Object.hasOwn(familyOverrides, game.slug)) return familyOverrides[game.slug];
  }
  const names = members.map((game) => game.name);
  const chinese = names.map((name) => shorten(name).match(/\p{Script=Han}{2,}/u)?.[0]).filter(Boolean);
  if (chinese.length) {
    const [first, ...rest] = chinese;
    let prefix = first;
    while (prefix.length >= 2 && !rest.every((name) => name.startsWith(prefix))) prefix = prefix.slice(0, -1);
    if (prefix.length >= 2) return prefix + '系列';
    return chinese.sort((a, b) => a.length - b.length || a.localeCompare(b, 'zh-Hant-TW'))[0] + '系列';
  }
  return names.sort((a, b) => a.length - b.length || a.localeCompare(b, 'en'))[0] + '系列';
}
