import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeHTML } from 'entities';
import { parse } from 'yaml';
import {
  SIMILAR_PLAY_DISTINCTIVE_FEATURES,
  SIMILAR_PLAY_EXCLUDED_FEATURES,
  buildSimilarPlayPresentation,
  formatSimilarDifference,
  similarWinCountLabel,
} from '../src/lib/similar-play.mjs';
import { volatilityLabels, winMechanismLabels } from '../src/lib/taxonomy.ts';

const gamesDirectory = fileURLToPath(new URL('../src/content/games/', import.meta.url));
const providersDirectory = fileURLToPath(new URL('../src/content/providers/', import.meta.url));
const distGamesDirectory = fileURLToPath(new URL('../dist/games/', import.meta.url));
assert.equal(similarWinCountLabel('paylines'), '賠付線');
assert.equal(similarWinCountLabel('ways-to-win'), '賠付組合數');
assert.equal(similarWinCountLabel('megaways'), '賠付組合數');
for (const [label, left, right, expected] of [
  ['玩家回報率', '96.89%', '95.50%', '不同：玩家回報率 這款 96.89%／它 95.50%'],
  ['波動度', '高波動', '中波動', '不同：波動度 這款 高波動／它 中波動'],
  ['賠付方式', '賠付線', '多路贏法', '不同：賠付方式 這款 賠付線／它 多路贏法'],
  ['賠付線', '20', '50', '不同：賠付線 這款 20／它 50'],
  ['賠付組合數', '243', '729', '不同：賠付組合數 這款 243／它 729'],
  ['最高倍數', '100 倍', '200 倍', '不同：最高倍數 這款 100 倍／它 200 倍'],
]) assert.equal(formatSimilarDifference(label, left, right), expected);
async function readRecord(directory, file) {
  const raw = await readFile(join(directory, file), 'utf8');
  const frontmatter = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1];
  if (!frontmatter) throw new Error(`${file}: missing frontmatter`);
  return parse(frontmatter);
}
const providerNames = new Map(await Promise.all((await readdir(providersDirectory))
  .filter((file) => file.endsWith('.md'))
  .map(async (file) => [basename(file, '.md'), (await readRecord(providersDirectory, file)).name])));
const files = (await readdir(gamesDirectory)).filter((file) => file.endsWith('.md')).sort();
const records = await Promise.all(files.map(async (file) => {
  const data = await readRecord(gamesDirectory, file);
  return {
    slug: basename(file, '.md'),
    status: data.status,
    layoutVersion: data.layoutVersion,
    v2Explore: data.v2Explore,
    name: data.displayNameZhHant ?? data.originalName ?? data.name,
    provider: data.provider,
    providerName: providerNames.get(data.provider),
    image: data.image,
    seriesId: data.seriesId,
    volatility: data.volatilityNormalized ?? data.volatility,
    rtp: data.rtp,
    maxWinMultiplier: data.maxWinMultiplier,
    winMechanism: data.winMechanism,
    winCount: data.winCount,
    features: data.features ?? [],
    reels: data.reels,
    rows: data.rows,
  };
}));

const published = records.filter((game) => game.status === 'published');
assert.ok(published.length > 0, 'Similar play requires published Games');
assert.deepEqual(SIMILAR_PLAY_DISTINCTIVE_FEATURES, [
  'cascading', 'bonus-buy', 'hold-and-spin', 'respins', 'cash-collection',
  'giant-symbols', 'sticky-symbols', 'symbol-splitting', 'jackpot',
]);
assert.deepEqual(SIMILAR_PLAY_EXCLUDED_FEATURES, ['wild', 'scatter', 'other']);

const presentations = new Map(published.map((game) => [game.slug, buildSimilarPlayPresentation(game.slug, records)]));

for (const [slug, presentation] of presentations) {
  const current = published.find((game) => game.slug === slug);
  assert.ok(presentation.items.length <= 4, `${slug}: rendered over four cards`);
  assert.equal(new Set(presentation.items.map((item) => item.game.slug)).size, presentation.items.length, `${slug}: duplicate slug`);
  for (const item of presentation.items) {
    assert.notEqual(item.game.slug, slug, `${slug}: included itself`);
    assert.equal(item.game.status, 'published', `${slug}: included a draft`);
    assert.ok(item.game.image?.src, `${slug}: missing cover`);
    if (item.match === 'mechanism') {
      assert.equal(item.game.winMechanism, presentation.mechanism, `${slug}: mechanism mismatch`);
      assert.ok(current.winMechanism && current.winMechanism !== 'other', `${slug}: matched an unspecified mechanism`);
    } else if (item.match === 'series') {
      assert.ok(current.seriesId && item.game.seriesId === current.seriesId, `${slug}: invalid series fallback`);
    } else {
      assert.equal(item.match, 'provider');
      assert.ok(current.provider && item.game.provider === current.provider, `${slug}: invalid provider fallback`);
    }
    const { type, left, right } = item.difference;
    const field = type === 'provider' ? 'providerName' : type;
    assert.ok(left !== undefined && right !== undefined && left !== right, `${slug}: difference needs two known values`);
    assert.equal(left, current[field], `${slug}: current value mismatch`);
    assert.equal(right, item.game[field], `${slug}: candidate value mismatch`);
    assert.ok(item.reasons.length <= 2, `${slug}: rendered over two reasons`);
    for (const reason of item.reasons) {
      if (reason.type === 'feature') {
        assert.ok(!['wild', 'scatter'].includes(reason.value), `${slug}: rendered excluded ${reason.value} reason`);
        assert.ok(current.features.includes(reason.value) && item.game.features.includes(reason.value), `${slug}: unshared feature reason`);
      } else {
        assert.equal(reason.type, 'win-count');
        assert.ok(Number.isFinite(current.winCount) && current.winCount === item.game.winCount, `${slug}: invalid winCount reason`);
      }
    }
  }
}

assert.ok(presentations.get('reactoonz').items.length > 0, 'Reactoonz should retain a similar-play relationship');
assert.ok(presentations.get('mahjong-ways').items.length > 0, 'Mahjong Ways should retain a similar-play relationship');
assert.ok(presentations.get('big-bass-bonanza').items.length > 0, 'Big Bass Bonanza should retain a similar-play relationship');
assert.ok(!presentations.get('super-ace').items.some((item) => item.reasons.some((reason) => reason.value === 'cascading')), 'Super Ace must not receive Cascading');

const mutatedStructure = records.map((game) => ({ ...game, reels: `synthetic-${game.slug}`, rows: 999 }));
const comparablePresentation = (presentation) => ({
  mechanism: presentation.mechanism,
  items: presentation.items.map(({ game, reasons, match, difference }) => ({ slug: game.slug, reasons, match, difference })),
});
const reversed = [...records].reverse();
for (const game of published) {
  const before = comparablePresentation(buildSimilarPlayPresentation(game.slug, records));
  const after = comparablePresentation(buildSimilarPlayPresentation(game.slug, mutatedStructure));
  assert.deepEqual(after, before, `${game.slug}: reels/rows affected qualification, sorting or reasons`);
  assert.deepEqual(
    comparablePresentation(buildSimilarPlayPresentation(game.slug, reversed)),
    before,
    `${game.slug}: collection order affected sorting`,
  );
}

const duplicateFixture = [...records, { ...records.find((game) => game.slug === 'mahjong-ways-2') }];
assert.equal(
  new Set(buildSimilarPlayPresentation('mahjong-ways', duplicateFixture).items.map((item) => item.game.slug)).size,
  presentations.get('mahjong-ways').items.length,
  'duplicate fixture was not deduplicated',
);
const draftFixture = records.map((game) => game.slug === 'mahjong-ways-2' ? { ...game, status: 'draft' } : game);
assert.ok(!buildSimilarPlayPresentation('mahjong-ways', draftFixture).items.some((item) => item.game.slug === 'mahjong-ways-2'), 'draft candidate was included');
const oneResultFixture = records.filter((game) => ['mahjong-ways', 'mahjong-ways-2'].includes(game.slug));
assert.equal(buildSimilarPlayPresentation('mahjong-ways', oneResultFixture).items.length, 1, 'one-card state was not preserved');

const shared = { status: 'published', name: '範例', image: { src: '/cover.webp' }, features: ['cascading'], winMechanism: 'pay-anywhere' };
const rankingFixture = [
  { ...shared, slug: 'current', provider: 'one', providerName: '一', seriesId: 'series', rtp: 94 },
  { ...shared, slug: 'same-provider', provider: 'one', providerName: '一', rtp: 95 },
  { ...shared, slug: 'different-provider', provider: 'two', providerName: '二' },
  { ...shared, slug: 'series-fallback', winMechanism: 'paylines', provider: 'one', providerName: '一', seriesId: 'series' },
  { ...shared, slug: 'plain-mechanism', provider: 'three', providerName: '三', features: [] },
  { ...shared, slug: 'unknown', provider: 'one', providerName: '一' },
];
assert.deepEqual(
  buildSimilarPlayPresentation('current', rankingFixture).items.map(({ game }) => game.slug),
  ['different-provider', 'same-provider', 'series-fallback', 'plain-mechanism'],
  'distinctive mechanism matches should prefer provider variety, then use verified fallback relationships',
);

for (const game of published) {
  const html = await readFile(join(distGamesDirectory, game.slug, 'index.html'), 'utf8');
  const hasModule = html.includes('class="game-similar-play"');
  if (game.layoutVersion === 'v2') {
    assert.ok(html.includes('data-game-layout="v2"'), `${game.slug}: missing V2 layout`);
    assert.equal(hasModule, false, `${game.slug}: unexpected legacy similar-play cards`);
    const explore = html.match(/<section[^>]+aria-labelledby="explore-title"[\s\S]*?<\/section>/)?.[0] ?? '';
    for (const slug of game.v2Explore?.games ?? []) {
      if (slug === game.slug || !presentations.has(slug)) continue;
      assert.ok(explore.includes(`href="/games/${slug}/"`), `${game.slug}: missing curated game ${slug}`);
    }
    continue;
  }
  assert.equal(hasModule, presentations.get(game.slug).items.length > 0, `${game.slug}: module visibility mismatch`);
  if (!hasModule) continue;
  assert.ok(html.includes('相似遊戲與下一款') && html.includes('功能與規則可能不同。'), `${game.slug}: heading or explanation missing`);
  const { mechanism, items } = presentations.get(game.slug);
  if (mechanism) assert.ok(html.includes(`/games/?mechanism=${mechanism}`), `${game.slug}: exact mechanism Explore URL missing`);
  assert.equal((html.match(/data-similar-play-slug=/g) ?? []).length, presentations.get(game.slug).items.length, `${game.slug}: rendered card count mismatch`);
  const cards = new Map([...html.matchAll(/data-similar-play-slug="([^"]+)">([\s\S]*?)<\/li>/g)]
    .map(([, slug, content]) => [slug, decodeHTML(content)]));
  for (const { game: candidate, difference } of items) {
    const card = cards.get(candidate.slug);
    assert.ok(card?.includes(`</a><button type="button" class="wave-favorite" data-favorite-slug="${candidate.slug}"`), `${candidate.slug}: favorite must be separate from the game link`);
    const { type, left, right } = difference;
    const rows = [...card.matchAll(/<small>(不同[^<]*)<\/small>/g)].map(([, row]) => row);
    assert.equal(rows.length, 1, `${candidate.slug}: exactly one difference`);
    if (type === 'provider') {
      assert.equal(rows[0], `不同廠商：它屬 ${right}`, `${candidate.slug}: show only the other provider`);
    } else {
      const labels = { maxWinMultiplier: '最高倍數', rtp: '玩家回報率', volatility: '波動度',
        winMechanism: '賠付方式', winCount: similarWinCountLabel(game.winMechanism) };
      const formats = {
        maxWinMultiplier: (value) => `${value.toLocaleString('zh-TW', { maximumFractionDigits: 20 })} 倍`,
        rtp: (value) => `${value}%`,
        volatility: (value) => `${volatilityLabels[value]}波動`,
        winMechanism: (value) => ({ paylines: '賠付線', megaways: '變動多路賠付' }[value] ?? winMechanismLabels[value]),
        winCount: (value) => value.toLocaleString('zh-TW'),
      };
      assert.match(rows[0], /^不同：[^／/]+ 這款 .+／它 .+$/, `${candidate.slug}: bare comparison pair`);
      assert.equal(rows[0], `不同：${labels[type]} 這款 ${formats[type](left)}／它 ${formats[type](right)}`, `${candidate.slug}: label both values`);
    }
  }
  assert.ok(!html.includes('similarity-score'), `${game.slug}: similarity score rendered`);
}

const representativeHtml = await readFile(join(distGamesDirectory, 'big-bass-bonanza', 'index.html'), 'utf8');
assert.ok(representativeHtml.indexOf('class="game-next-explore"') < representativeHtml.indexOf('class="game-similar-play"'), 'similar-play must belong to the shared next-explore section');
assert.ok(representativeHtml.indexOf('class="game-similar-play"') < representativeHtml.indexOf('class="game-guide-rail"'), 'similar-play must precede the related Guide section');
const styles = await readFile(fileURLToPath(new URL('../src/styles/global.css', import.meta.url)), 'utf8');
assert.match(styles, /\.similar-play-explore\{[^}]*min-height:44px/, 'Explore CTA must preserve a 44px touch target');
assert.match(styles, /\.similar-play-grid>li>a:focus-visible[^}]*outline:/, 'similar-play links need a visible keyboard focus style');

console.log(`PASS: Similar play computed for ${published.length} Games with stable sorting, exact reasons and mechanism URLs verified.`);
