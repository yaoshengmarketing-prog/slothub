import { getCollection } from 'astro:content';
import queueCsv from '../../data/tw-casino-queue/queue.csv?raw';
import type { GameCatalogItem } from './game-catalog';
import { volatilityLabels } from './taxonomy';
import { rankTaiwanHotGames } from './tw-hot-games';
import { waveFeatureLabel, waveMechanismLabel, waveMultiplierLabel, waveRtpLabel } from './wave-game-labels';

export type LuckyGame = {
  slug: string;
  name: string;
  provider: string;
  cover: string;
  highlight: string;
  highlightSourceType?: GameCatalogItem['rtpSourceType'];
  isTwHotProvider: boolean;
  hasOfficialDemo: boolean;
};

const hotProviders = new Set(['rsg', 'atg-games', 'pg-soft', 'jili-games', 'bng', 'cq9-gaming', 'gaming-revolution']);

function highlight(game: GameCatalogItem) {
  if (game.maxWinMultiplier !== undefined) return `最高倍數 ${waveMultiplierLabel(game.maxWinMultiplier)}`;
  if (game.rtp !== undefined) return `玩家回報率 ${waveRtpLabel(game.rtp)}`;
  if (game.volatilityNormalized) return `${volatilityLabels[game.volatilityNormalized]}波動`;
  if (game.winMechanism && game.winMechanism !== 'other') return waveMechanismLabel(game.winMechanism);
  const feature = game.features.find((key) => key !== 'other' && waveFeatureLabel(key));
  return feature ? waveFeatureLabel(feature) : '已收錄原廠資料';
}

export async function buildLuckyPickerPool(games: GameCatalogItem[]) {
  const entries = await getCollection('games', ({ data }) => data.status === 'published');
  const officialDemos = new Set(entries.filter(({ data: { demo } }) =>
    demo?.status === 'available' && demo.url && (demo.accessType === 'direct-demo' || demo.accessType === 'official-game-page'))
    .map(({ id }) => id));
  const covered = games.filter((game) => game.image);
  const hot = rankTaiwanHotGames(covered, queueCsv);
  const bySlug = new Map([...hot, ...covered].map((game) => [game.slug, game]));
  const ordered = [...bySlug.values()];
  const prioritized = [
    ...hot.slice(0, 24),
    ...[...hotProviders].flatMap((provider) => ordered.find((game) => game.provider === provider) ?? []),
    ...ordered.filter((game) => hotProviders.has(game.provider) && officialDemos.has(game.slug)).slice(0, 95),
    ...ordered.filter((game) => officialDemos.has(game.slug)).slice(0, 95),
    ...ordered,
  ];
  return [...new Set(prioritized.map((game) => game.slug))].slice(0, 300).map((slug): LuckyGame => {
    const game = bySlug.get(slug)!;
    return {
      slug,
      name: game.name,
      provider: game.providerName,
      cover: game.image!.src,
      highlight: highlight(game),
      highlightSourceType: game.maxWinMultiplier !== undefined ? undefined
        : game.rtp !== undefined ? game.rtpSourceType
        : game.volatilityNormalized ? game.volatilitySourceType : undefined,
      isTwHotProvider: hotProviders.has(game.provider),
      hasOfficialDemo: officialDemos.has(slug),
    };
  });
}
