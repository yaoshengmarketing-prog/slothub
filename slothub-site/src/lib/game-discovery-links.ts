import { coverExists, loadWaveGames } from './wave3-catalog';
import { collectionDetails, loadCollectionCatalog } from './wave4-catalog';
import { collectionSlugs } from './wave4-paths';
import { resolveMatchups, vsPath } from './vs-matchups.mjs';

export type GameDiscoveryLink = { href: string; label: string };

export async function loadGameDiscoveryLinks() {
  const games = await loadWaveGames();
  const collections = await loadCollectionCatalog(games);
  const links = new Map<string, GameDiscoveryLink[]>();

  const add = (slug: string, link: GameDiscoveryLink) => {
    const existing = links.get(slug);
    if (existing) existing.push(link);
    else links.set(slug, [link]);
  };

  for (const { slug, a, b } of resolveMatchups(games, coverExists)) {
    const href = vsPath(slug);
    add(a.slug, { href, label: `與《${b.name}》比較` });
    add(b.slug, { href, label: `與《${a.name}》比較` });
  }
  for (const slug of collectionSlugs) {
    const collection = collectionDetails(slug, collections);
    for (const game of collection.games) {
      add(game.slug, { href: collection.path, label: collection.copy.title });
    }
  }
  return links;
}
