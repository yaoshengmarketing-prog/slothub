import type { CollectionGame } from './wave4-catalog';
import { numberText, VOLATILITY_LABELS } from './wave3-game-data.mjs';
import { card, filters } from './wave4-copy.json';

export function formatCollectionSpecs(game: CollectionGame) {
  return {
    maxWin: game.m === undefined ? filters.unknown : `${numberText(game.m)} ${card.multiplierUnit}`,
    returnRate: game.r === undefined ? filters.unknown : `${numberText(game.r)}%`,
    volatility: (game.v && VOLATILITY_LABELS[game.v]) ?? game.vl ?? filters.unknown,
  };
}
