import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { loadPublishedGameCatalog } from '../lib/game-catalog';
import { createGuideRelationshipIndex, relationshipSearchItems } from '../lib/guide-relationship-catalog';
import { buildPublishedSearchCatalog } from '../lib/search-catalog';

export const GET: APIRoute = async () => {
  const { games, providers } = await loadPublishedGameCatalog();
  const guides = await getCollection('guides', (guide) => guide.data.status === 'published');
  const relationships = createGuideRelationshipIndex(guides, games);
  const items = buildPublishedSearchCatalog(games, providers, guides, relationshipSearchItems(relationships));
  return new Response(JSON.stringify(items), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
