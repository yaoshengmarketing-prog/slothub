import type { GameCatalogItem } from './game-catalog';
import type { LuckyGame } from './lucky-picker-pool';

const explorerFields = [
  'slug', 'name', 'originalName', 'displayNameZhHant', 'aliases', 'seriesNameZhHant',
  'provider', 'providerName', 'primaryType', 'subtypes', 'summary', 'image',
  'rtp', 'rtpSourceType', 'rtpVariants', 'volatilitySourceType', 'volatilityOriginal',
  'volatilityNormalized', 'maxWinMultiplier', 'winMechanism', 'mechanismLabel',
  'features', 'searchTerms', 'url',
] as const satisfies readonly (keyof GameCatalogItem)[];

export type ExplorerGame = Pick<GameCatalogItem, (typeof explorerFields)[number]>;

export function projectExplorerGame(game: GameCatalogItem): ExplorerGame {
  return Object.fromEntries(explorerFields.map((field) => [field, game[field]])) as ExplorerGame;
}

function lazyJson<T>(url: string) {
  let request: Promise<T> | undefined;
  return () => request ??= fetch(url).then((response) => {
    if (!response.ok) throw new Error(`Catalog unavailable (${response.status})`);
    return response.json() as Promise<T>;
  }).catch((error) => {
    request = undefined;
    throw error;
  });
}

export const loadExplorerGames = lazyJson<ExplorerGame[]>('/games-catalog.json');
export const loadLuckyGames = lazyJson<LuckyGame[]>('/lucky-picker.json');
