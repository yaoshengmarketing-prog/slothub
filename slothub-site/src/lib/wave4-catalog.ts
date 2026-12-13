import { coverExists, loadWaveGames, waveCover, type WaveGame } from './wave3-catalog';
import { collectionMemberships, familyName, fillCopy, tally } from './wave4-collections.mjs';
import { collectionPath, collectionSlugs, type CollectionSlug } from './wave4-paths';
import { collections } from './wave4-copy.json';
import { hasCoreData, VOLATILITY_LABELS } from './wave3-game-data.mjs';

export type Volatility = keyof typeof VOLATILITY_LABELS;

export type CollectionGame = {
  s: string;
  n: string;
  p: string;
  i: string;
  w: number;
  h: number;
  r?: number;
  v?: Volatility;
  m?: number;
  o: number;
  c: boolean;
};

export type CollectionPayload = {
  p: Record<string, string>;
  g: CollectionGame[];
  f?: { n: string; g: string[] }[];
};

export async function loadCollectionCatalog(published: WaveGame[] | Promise<WaveGame[]> = loadWaveGames()) {
  return collectionMemberships(await published, coverExists);
}

export function collectionDetails(slug: CollectionSlug, catalog: Awaited<ReturnType<typeof loadCollectionCatalog>>) {
  const count = catalog[slug].length;
  const families = slug === 'popular-series' ? catalog.families.length : 0;
  const copy = collections[slug];
  const format = (template: string) => fillCopy(template, { count, families });
  return { slug, count, families, copy, format, path: collectionPath(slug), games: catalog[slug] };
}

export function collectionPreviews(catalog: Awaited<ReturnType<typeof loadCollectionCatalog>>) {
  return collectionSlugs.map((slug) => collectionDetails(slug, catalog));
}

export async function packCollection(
  games: WaveGame[], families?: WaveGame[][],
): Promise<CollectionPayload> {
  const providers = Object.fromEntries(games.map(({ provider, providerName }) => [provider, providerName]));
  const cards = await Promise.all(games.map(async (game) => {
    const { src, width, height } = await waveCover(game);
    return {
      s: game.slug, n: game.name, p: game.provider, i: src, w: width, h: height,
      r: recordedNumber(game.rtp), v: game.volatilityNormalized, m: recordedNumber(game.maxWinMultiplier),
      o: game.hotRank, c: hasCoreData(game),
    };
  }));
  return { p: providers, g: cards, f: families?.map((members) => ({ n: familyName(members), g: members.map(({ slug }) => slug) })) };
}

function recordedNumber(value?: number) {
  return value && value > 0 ? value : undefined;
}

export function providerOptions(games: CollectionGame[], providers: Record<string, string>) {
  return [...tally(games.map(({ p }) => p))]
    .sort(([a, aCount], [b, bCount]) => bCount - aCount || providers[a].localeCompare(providers[b], 'zh-Hant-TW'));
}
