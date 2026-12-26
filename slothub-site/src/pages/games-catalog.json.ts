import { loadPublishedGameCatalog } from '../lib/game-catalog';
import { projectExplorerGame } from '../lib/explorer-catalog';

export async function GET() {
  const { games } = await loadPublishedGameCatalog({ includeImageDimensions: true });
  return Response.json(games.map(projectExplorerGame));
}
