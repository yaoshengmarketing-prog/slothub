import { hasLockedRespins, recordedMechanism } from './wave3-game-data.mjs';

// Rhythm groups use the normalized volatility only. A missing value matches no named group.
// Board groups use explicit mechanisms (or unambiguous payline text). Locked respins use
// hold-and-spin alone, or respins plus sticky symbols or cash collection.
// Buy and demo are hard requirements. The demo flag uses the same official-entry rules as Lucky Picker.
// Any answer leaves its dimension unrestricted.
export const FINDER_MAPPING = {
  rhythm: { steady: ['low', 'medium-low'], balanced: ['medium', 'medium-high'], high: ['high', 'very-high'], any: null },
  board: { 'pay-anywhere': ['pay-anywhere', 'cluster-pays'], paylines: ['paylines'], 'hold-and-spin': ['hold-and-spin'], any: null },
  buy: { required: true, any: null },
  demo: { required: true, any: null },
};

export const FINDER_OPTIONS = Object.values(FINDER_MAPPING).map(Object.keys);

export function boardOptions(game) {
  const mechanism = recordedMechanism(game);
  return [
    ...(FINDER_MAPPING.board['pay-anywhere'].includes(mechanism) ? ['pay-anywhere'] : []),
    ...(FINDER_MAPPING.board.paylines.includes(mechanism) ? ['paylines'] : []),
    ...(hasLockedRespins(game) ? ['hold-and-spin'] : []),
  ];
}

export function finderAnswersFromQuery(search) {
  const parts = new URLSearchParams(search).get('q')?.split('.');
  return parts?.length === FINDER_OPTIONS.length &&
    parts.every((answer, index) => FINDER_OPTIONS[index].includes(answer)) ? parts : null;
}

export function finderQuery(answers) {
  return `?q=${answers.join('.')}`;
}

/**
 * @template {{ slug: string, volatility: string, boards: string[], buy: boolean, demo: boolean, hotRank: number, max: number }} Game
 * @param {Game[]} pool
 * @param {string[]} answers
 */
export function rankFinderGames(pool, [rhythm, board, buy, demo]) {
  return pool.filter((game) => (buy === 'any' || game.buy) && (demo === 'any' || game.demo))
    .map((game) => {
      const rhythmMatch = rhythm === 'any' || Boolean(FINDER_MAPPING.rhythm[rhythm]?.includes(game.volatility));
      const boardMatch = board === 'any' || game.boards.includes(board);
      return { game, rhythmMatch, boardMatch, score: Number(rhythmMatch) + Number(boardMatch) };
    })
    .sort((a, b) => b.score - a.score || a.game.hotRank - b.game.hotRank ||
      b.game.max - a.game.max || a.game.slug.localeCompare(b.game.slug, 'en'))
    .slice(0, 5);
}
