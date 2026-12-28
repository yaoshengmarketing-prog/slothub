import { getCollection } from 'astro:content';
import { SITE } from '../consts';
import { absoluteUrl, additionalGamesPages, gamesPageUrl, gameUrl, providerUrl, guideUrl } from '../lib/urls';
import { VS_MATCHUPS, vsPath } from '../lib/vs-matchups.mjs';
import { calculator, finder, vs } from '../lib/wave3-copy.json';

import { collectionPath, collectionSlugs } from '../lib/wave4-paths';
import { index as collectionsIndex } from '../lib/wave4-copy.json';

const staticPaths = [
  '/', '/games/', '/providers/', '/guide/', '/tools/', '/slots/', '/fishing-games/',
  '/about/', '/tools/net-result-calculator/', '/tools/rtp-volatility-simulator/',
  finder.path, calculator.path, vs.indexPath, ...VS_MATCHUPS.map(({ slug }) => vsPath(slug)),
  collectionsIndex.path, ...collectionSlugs.map(collectionPath),
];

export async function GET() {
  const production = SITE.environment === 'production';
  const urls: string[] = [];
  if (production) {
    const [games, providers, guides] = await Promise.all([
      getCollection('games', (entry) => entry.data.status === 'published'),
      getCollection('providers', (entry) => entry.data.status === 'published'),
      getCollection('guides', (entry) => entry.data.status === 'published'),
    ]);
    const content = [
      ...games.map(({ id, data }) => ({ path: gameUrl(id), updatedAt: data.updatedAt })),
      ...providers.map(({ id, data }) => ({ path: providerUrl(id), updatedAt: data.updatedAt })),
      ...guides.map(({ id, data }) => ({ path: guideUrl(id), updatedAt: data.updatedAt })),
    ];
    urls.push(
      ...[...staticPaths, ...additionalGamesPages(games.length).map(gamesPageUrl)]
        .map((path) => `  <url><loc>${absoluteUrl(path)}</loc></url>`),
      ...content.map(({ path, updatedAt }) =>
        `  <url><loc>${absoluteUrl(path)}</loc><lastmod>${updatedAt.toISOString().slice(0, 10)}</lastmod></url>`),
    );
  }
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`;
  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'X-Robots-Tag': production ? 'index, follow' : 'noindex, nofollow',
    },
  });
}
