import { getCollection, type CollectionEntry } from 'astro:content';
import { existsSync } from 'node:fs';
import queueCsv from '../../data/tw-casino-queue/queue.csv?raw';
import { rankTaiwanHotGames } from './tw-hot-games';
import { publicImageDimensions } from './public-image-dimensions';
import { hasLocalCover } from './wave3-game-data.mjs';

export type WaveGame = CollectionEntry<'games'>['data'] & {
  slug: string;
  providerName: string;
  hotRank: number;
};

export async function loadWaveGames(): Promise<WaveGame[]> {
  const [entries, providers] = await Promise.all([getCollection('games'), getCollection('providers')]);
  const names = new Map(providers.filter(({ data }) => data.status === 'published').map(({ id, data }) => [id, data.name]));
  const published = entries.filter(({ data }) => data.status === 'published');
  const ranks = new Map(rankTaiwanHotGames(published.map(({ id }) => ({ slug: id })), queueCsv)
    .map(({ slug }, index) => [slug, index]));
  return published.map(({ id, data }) => ({
    ...data,
    slug: id,
    name: data.displayNameZhHant ?? data.name,
    providerName: names.get(data.provider) ?? '資料未公布',
    hotRank: ranks.get(id) ?? published.length,
  }));
}

export function coverExists(game: WaveGame) {
  return hasLocalCover(game) && existsSync(`public${game.image!.src}`);
}

export async function waveCover(game: WaveGame) {
  const src = game.image!.src;
  const { width, height } = await publicImageDimensions(src);
  return { src, width, height };
}
