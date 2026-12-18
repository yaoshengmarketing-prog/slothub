import { getCollection, type CollectionEntry } from 'astro:content';
import { gameUrl } from './urls';
import { dataTopicSearchTerms, featureLabels, featureSearchTerms, winMechanismLabels, winMechanismSearchTerms } from './taxonomy';
import type { SearchItem } from './search.js';
import { publicImageDimensions } from './public-image-dimensions';
import { sharedGameReleaseDate } from './shared-game-release-date.mjs';

export type CatalogProvider = CollectionEntry<'providers'>;

export type GameCatalogItem = {
  slug: string;
  name: string;
  originalName: string;
  displayNameZhHant?: string;
  aliases: string[];
  seriesId?: string;
  seriesNameZhHant?: string;
  installment?: number;
  relatedGames: string[];
  provider: string;
  providerName: string;
  primaryType: string;
  subtypes: string[];
  summary: string;
  image?: { src: string; alt: string; width?: number; height?: number };
  rtp?: number;
  rtpSourceType?: CollectionEntry<'games'>['data']['rtpSourceType'];
  volatilitySourceType?: CollectionEntry<'games'>['data']['volatilitySourceType'];
  rtpVariants: number[];
  volatilityOriginal?: string;
  volatilityNormalized?: string;
  maxWinMultiplier?: number;
  maxWinLabelOriginal?: string;
  reels?: string;
  rows?: number;
  winMechanism?: string;
  mechanismLabel?: string;
  winCount?: number;
  paylines?: string;
  features: string[];
  bonusFeatures: string[];
  bonusBuy?: boolean;
  releaseDate?: string;
  releasePeriod?: string;
  lastVerifiedAt?: string;
  editorialFeatured: boolean;
  searchTerms: string[];
  url: string;
};

function mechanismLabel(game: CollectionEntry<'games'>['data']) {
  if (game.winMechanism && game.winMechanism !== 'other') {
    return winMechanismLabels[game.winMechanism] ?? game.winMechanism;
  }
  const detail = game.paylines?.toLowerCase() ?? '';
  if (detail.includes('pay anywhere')) return winMechanismLabels['pay-anywhere'];
  if (detail.includes('scatter')) return '散佈賠付';
  if (detail.includes('ways')) return winMechanismLabels['ways-to-win'];
  return game.winMechanism ? winMechanismLabels[game.winMechanism] ?? game.winMechanism : undefined;
}

function uniqueTerms(values: Array<string | undefined>) {
  return [...new Set(values.map((value) => value?.trim()).filter(Boolean) as string[])];
}

export function projectPublishedGames(
  gameEntries: CollectionEntry<'games'>[],
  providerEntries: CatalogProvider[],
): GameCatalogItem[] {
  const publishedProviders = providerEntries.filter((provider) => provider.data.status === 'published');
  const providerNames = new Map(publishedProviders.map((provider) => [provider.id, provider.data.name]));

  return gameEntries
    .filter((game) => game.data.status === 'published')
    .map((game) => {
      const name = game.data.displayNameZhHant ?? (/\p{Script=Han}/u.test(game.data.name) ? game.data.name : game.data.originalName ?? game.data.name);
      const originalName = game.data.originalName ?? game.data.name;
      const normalizedVolatility = game.data.volatilityNormalized ?? game.data.volatility;
      const normalizedMechanismLabel = mechanismLabel(game.data);
      const featureTerms = game.data.features.flatMap((feature) => [
        featureLabels[feature] ?? feature,
        feature,
        ...(featureSearchTerms[feature] ?? []),
      ]);
      const mechanismTerms = game.data.winMechanism ? [
        normalizedMechanismLabel,
        game.data.winMechanism,
        ...(winMechanismSearchTerms[game.data.winMechanism] ?? []),
      ] : [];

      return {
        slug: game.id,
        name,
        originalName,
        displayNameZhHant: game.data.displayNameZhHant,
        aliases: game.data.aliases,
        seriesId: game.data.seriesId,
        seriesNameZhHant: game.data.seriesNameZhHant,
        installment: game.data.installment,
        relatedGames: game.data.relatedGames,
        provider: game.data.provider,
        providerName: providerNames.get(game.data.provider) ?? game.data.provider,
        primaryType: game.data.primaryType,
        subtypes: game.data.subtypes,
        summary: game.data.summary,
        image: game.data.image ? { src: game.data.image.src, alt: game.data.image.alt } : undefined,
        rtp: game.data.rtp,
        rtpSourceType: game.data.rtpSourceType,
        volatilitySourceType: game.data.volatilitySourceType,
        rtpVariants: game.data.rtpVariants,
        volatilityOriginal: game.data.volatilityOriginal,
        volatilityNormalized: normalizedVolatility,
        maxWinMultiplier: game.data.maxWinMultiplier,
        maxWinLabelOriginal: game.data.maxWinLabelOriginal,
        reels: game.data.reels,
        rows: game.data.rows,
        winMechanism: game.data.winMechanism,
        mechanismLabel: normalizedMechanismLabel,
        winCount: game.data.winCount,
        paylines: game.data.paylines,
        features: game.data.features,
        bonusFeatures: game.data.bonusFeatures,
        bonusBuy: game.data.bonusBuy,
        releaseDate: sharedGameReleaseDate(game.id, game.data)?.toISOString().slice(0, 10),
        releasePeriod: game.data.releasePeriod,
        lastVerifiedAt: game.data.lastVerifiedAt?.toISOString().slice(0, 10),
        editorialFeatured: game.data.editorialFeatured,
        searchTerms: uniqueTerms([
          game.data.name,
          game.data.displayNameZhHant,
          game.data.originalName,
          ...game.data.aliases,
          providerNames.get(game.data.provider) ?? game.data.provider,
          game.data.summary,
          ...mechanismTerms,
          ...featureTerms,
          ...(game.data.rtp !== undefined ? dataTopicSearchTerms.rtp : []),
          ...(game.data.rtpVariants.length ? dataTopicSearchTerms['rtp-variants'] : []),
          ...(game.data.volatilityOriginal || normalizedVolatility ? dataTopicSearchTerms.volatility : []),
          ...(game.data.maxWinMultiplier !== undefined ? dataTopicSearchTerms['max-win'] : []),
        ]),
        url: gameUrl(game.id),
      } satisfies GameCatalogItem;
    });
}

export async function loadPublishedGameCatalog({ includeImageDimensions = false } = {}) {
  const [gameEntries, providerEntries] = await Promise.all([
    getCollection('games'),
    getCollection('providers'),
  ]);
  const providers = providerEntries.filter((provider) => provider.data.status === 'published');
  const games = projectPublishedGames(gameEntries, providers);
  if (includeImageDimensions) {
    await Promise.all(games.map(async (game: GameCatalogItem) => {
      if (game.image) Object.assign(game.image, await publicImageDimensions(game.image.src));
    }));
  }
  return { games, providers };
}

export function toGameSearchItem(game: GameCatalogItem): SearchItem {
  return {
    slug: game.slug,
    title: game.name,
    secondaryTitle: game.name !== game.originalName ? game.originalName : undefined,
    description: game.summary,
    kind: '遊戲',
    url: game.url,
    aliases: game.aliases,
    providerName: game.providerName,
    seriesName: game.seriesNameZhHant,
    installment: game.installment,
    searchText: game.searchTerms,
  };
}
