import type { CollectionEntry } from 'astro:content';
import { guideUrl, providerUrl } from './urls';
import { toGameSearchItem, type CatalogProvider, type GameCatalogItem } from './game-catalog';
import type { SearchItem } from './search.js';
import twSearchAliases from '../data/tw-search-aliases.json';

const aliasesBySlug = new Map<string, string[]>();
for (const [alias, slugs] of Object.entries(twSearchAliases)) {
  for (const slug of slugs) {
    const aliases = aliasesBySlug.get(slug) ?? [];
    aliases.push(alias);
    aliasesBySlug.set(slug, aliases);
  }
}

export function buildPublishedSearchCatalog(
  games: GameCatalogItem[],
  providers: CatalogProvider[],
  guides: CollectionEntry<'guides'>[],
  relationshipItems: SearchItem[] = [],
): SearchItem[] {
  return [
    ...relationshipItems,
    ...games.map((game) => ({
      ...toGameSearchItem(game),
      imageSrc: game.image?.src,
      taiwanAliases: aliasesBySlug.get(game.slug),
    })),
    ...providers.map((provider) => ({
      slug: provider.id,
      title: provider.data.name,
      description: provider.data.summary,
      kind: '廠商' as const,
      url: providerUrl(provider.id),
      aliases: provider.data.aliases,
      searchText: [provider.data.brandName ?? '', provider.data.summary],
    })),
    ...guides
      .filter((guide) => guide.data.status === 'published')
      .map((guide) => ({
        slug: guide.id,
        title: guide.data.title,
        description: guide.data.description,
        kind: '教學' as const,
        url: guideUrl(guide.id),
        aliases: guide.data.tags,
        searchText: [guide.data.description],
      })),
  ];
}
