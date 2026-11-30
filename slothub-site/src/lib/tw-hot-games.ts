import type { GameCatalogItem } from './game-catalog';

type QueueRow = Record<string, string>;
type Rank = { score: number; clicks: number };

function parseCsv(source: string): QueueRow[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (char === '"') {
      if (quoted && source[i + 1] === '"') { cell += '"'; i += 1; }
      else quoted = !quoted;
    } else if (char === ',' && !quoted) {
      row.push(cell); cell = '';
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && source[i + 1] === '\n') i += 1;
      row.push(cell); cell = '';
      if (row.some(Boolean)) rows.push(row);
      row = [];
    } else cell += char;
  }
  row.push(cell);
  if (row.some(Boolean)) rows.push(row);
  const [headers, ...values] = rows;
  return values.map((cells) => Object.fromEntries(headers.map((header, index) => [header, cells[index] ?? ''])));
}

export function rankTaiwanHotGames(games: GameCatalogItem[], queueCsv: string) {
  const queue = parseCsv(queueCsv.replace(/^\uFEFF/, ''));
  const ranks = new Map<string, Rank>();
  for (const row of queue) {
    if (!row.slothub_slug) continue;
    const score = Number(row.game_casino_count) || 0;
    const clicks = Number(row.lobby_clicks_sum) || 0;
    const previous = ranks.get(row.slothub_slug);
    // A repeated slug is the same published game, so keep its strongest queue observation.
    if (!previous || score > previous.score || (score === previous.score && clicks > previous.clicks)) {
      ranks.set(row.slothub_slug, { score, clicks });
    }
  }
  return games
    .filter((game) => ranks.has(game.slug))
    .sort((a, b) => {
      const left = ranks.get(a.slug);
      const right = ranks.get(b.slug);
      return right!.score - left!.score || right!.clicks - left!.clicks || a.slug.localeCompare(b.slug, 'en');
    })
    .map((game) => ({ ...game, rankingScore: ranks.get(game.slug)!.score }));
}
