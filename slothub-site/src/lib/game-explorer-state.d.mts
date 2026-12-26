import type { ExplorerGame } from './explorer-catalog';

export type ExplorerSort = 'relevance' | 'name-asc' | 'rtp-desc' | 'rtp-asc' | 'max-win-desc' | 'max-win-asc';
export type ExplorerState = {
  q: string;
  provider: string;
  primaryType: string;
  subtype: string;
  mechanism: string;
  features: string[];
  rtpMin?: number;
  volatility: string;
  maxWinMin?: number;
  sort: ExplorerSort;
  page: number;
};

export const RTP_THRESHOLDS: number[];
export const MAX_WIN_THRESHOLDS: number[];
export const SORT_VALUES: ExplorerSort[];
export const EXPLORER_PAGE_SIZE: number;
export function emptyExplorerState(): ExplorerState;
export function explorerOptions(games: ExplorerGame[]): {
  providers: Set<string>; primaryTypes: Set<string>; subtypes: Set<string>;
  mechanisms: Set<string>; features: Set<string>; volatilities: Set<string>;
};
export function parseExplorerState(input: string | URLSearchParams, games: ExplorerGame[]): ExplorerState;
export function serializeExplorerState(state: ExplorerState): string;
export function filterAndSortGames<Game extends ExplorerGame>(games: Game[], state: ExplorerState): Game[];
export function paginateExplorerResults<Game>(results: Game[], requestedPage: number, pageSize?: number): { page: number; totalPages: number; start: number; shown: Game[] };
export function visibleExplorerPages(page: number, totalPages: number): Array<number | null>;
export function hasExplorerFilters(state: ExplorerState): boolean;
export function featureResultCount(games: ExplorerGame[], state: ExplorerState, feature: string): number;
export type ZeroResultRecoveryOption = {
  field: 'q' | 'provider' | 'primaryType' | 'subtype' | 'mechanism' | 'feature' | 'rtpMin' | 'volatility' | 'maxWinMin';
  value: string | number;
  count: number;
  state: ExplorerState;
};
export function zeroResultRecoveryOptions(games: ExplorerGame[], state: ExplorerState, limit?: number): ZeroResultRecoveryOption[];
