import { loadPublishedGameCatalog } from '../lib/game-catalog';
import { buildLuckyPickerPool } from '../lib/lucky-picker-pool';

export async function GET() {
  const { games } = await loadPublishedGameCatalog();
  return Response.json(await buildLuckyPickerPool(games));
}
