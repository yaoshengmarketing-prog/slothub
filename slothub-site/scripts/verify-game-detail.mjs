import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { parse } from 'yaml';
import { compareGridLabel } from '../src/lib/compare-presentation.mjs';
import { formatCatalogGrid } from '../src/lib/game-detail-display.mjs';

const root = new URL('../dist/games/', import.meta.url);
const failures = [];
const load = (slug) => readFile(new URL(`${slug}/index.html`, root), 'utf8');
const requireText = (html, expected, page) => {
  for (const text of expected) if (!html.includes(text)) failures.push(`${page}: missing ${text}`);
};

const [seth, seth2, chaos, sparse] = await Promise.all([
  load('storm-of-seth'), load('storm-of-seth-2-awakening'), load('chaos-crew'), load('fortune-paw'),
]);
const representativeSlugs = [
  'mahjong-ways', 'reactoonz', 'sweet-bonanza', 'big-bass-bonanza', 'super-ace',
  'bonanza', 'gates-of-olympus-1000', 'storm-of-seth-2-awakening', 'sun-wu-kong', 'legacy-of-dead',
];
const representativePages = Object.fromEntries(await Promise.all(representativeSlugs.map(async (slug) => [slug, await load(slug)])));

for (const [page, html, title, slug, otherSlug, maxWin] of [
  ['Storm of Seth', seth, '戰神賽特', 'storm-of-seth', 'storm-of-seth-2-awakening', '51,000 倍'],
  ['Storm of Seth 2: Awakening', seth2, '戰神賽特2－覺醒之力', 'storm-of-seth-2-awakening', 'storm-of-seth', '81,000 倍'],
]) {
  requireText(html, ['data-game-layout="v2"', `<h1>${title}</h1>`, `<span lang="en">${page}</span>`], page);
  const series = html.match(/<nav class="gv2-series"[^>]*>[\s\S]*?<\/nav>/)?.[0] ?? '';
  requireText(series, [`href="/games/${slug}/" aria-current="page"`, `href="/games/${otherSlug}/"`], `${page} series`);
  const specs = html.match(/<table class="gv2-specs"[^>]*>[\s\S]*?<\/table>/)?.[0] ?? '';
  requireText(specs, [`<th scope="row">最高倍數</th><td>${maxWin}</td>`], `${page} specs`);
}
requireText(seth2, ['<th scope="row">主要玩法</th><td>無賠付線（隨處支付／全盤消除）</td>'], 'Storm of Seth 2');
requireText(chaos, ['已收錄玩家回報率', '個已收錄數值', '96.30%', '92.40%', '88.40%', '88.4%～96.3%', 'class="wave-version-note"'], 'Chaos Crew');
requireText(seth, ['<th scope="row">回報率（RTP）</th><td>96.89%</td>'], 'Storm of Seth: a sequel does not establish multiple RTP variants');
requireText(sparse, ['Fortune Paw', '最高倍數', '盤面', '發行日期'], 'Fortune Paw');
if (seth2.includes('賠線／Ways 數量')) failures.push('Storm of Seth 2: mechanism text must not render as win count');

// Check the actual summary and full-data output, not an unrelated occurrence in props or sources.
const gridSlugs = ['book-of-8-riches', 'gonzos-quest', 'bonanza', 'the-great-pigsby-megaways', 'jump-high'];
for (const slug of gridSlugs) {
  const raw = await readFile(new URL(`../src/content/games/${slug}.md`, import.meta.url), 'utf8');
  const game = parse(raw.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1]);
  const hasGrid = Boolean(game.reels || game.rows);
  const expected = hasGrid ? compareGridLabel(formatCatalogGrid(game.reels), game.rows) : undefined;
  const html = await load(slug);
  const summary = html.match(/<section class="game-quick-read"[\s\S]*?<\/section>/)?.[0];
  const mechanism = summary?.match(/<dt>主要玩法<\/dt>[\s\S]*?<p>([\s\S]*?)<\/p>/)?.[1];
  const ledger = html.match(/<dl class="game-data-ledger">[\s\S]*?<\/dl>/)?.[0];
  const fullGrid = ledger?.match(/<dt>盤面<\/dt><dd[^>]*>([\s\S]*?)<\/dd>/)?.[1];
  assert.ok(mechanism, `${slug}: quick mechanism note missing`);
  if (hasGrid) assert.ok(mechanism.includes(expected), `${slug}: quick mechanism note must use the shared grid label`);
  else assert.ok(!mechanism.includes('原廠未公布'), `${slug}: absent grid must not insert missing text into the quick note`);
  assert.equal(fullGrid, expected, `${slug}: full grid must use the localized grid label`);
}

const template = await readFile(new URL('../src/pages/games/[slug].astro', import.meta.url), 'utf8');
const gridExpression = template.match(/const gridDisplay = ([\s\S]*?);/)?.[1];
assert.ok(gridExpression, 'detail grid expression missing');
const detailGrid = new Function('presentation', 'compareGridLabel', `return (${gridExpression});`);
for (const [input, expected] of [
  [{}, undefined], [{ reels: '' }, undefined], [{ rows: 3 }, '3 列'],
  [{ reels: '5' }, '5'], [{ reels: '5', rows: 3 }, '5 × 3'],
  [{ reels: '5x3', rows: 3 }, '5 × 3'],
  [{ reels: 'dynamic 2–7 symbols; source says 6x7', rows: 3 }, 'dynamic 2–7 symbols; source says 6x7'],
  [{ reels: 'Official source conflict: current product page 6x7; launch release 5x3' }, 'Official source conflict: current product page 6x7; launch release 5x3'],
]) {
  const before = structuredClone(input);
  assert.equal(detailGrid({ full: Object.freeze(input) }, compareGridLabel), expected, 'detail grid / missing-value semantics');
  assert.deepEqual(input, before, 'display must not alter original grid data');
}

for (const [page, html] of [['Storm of Seth', seth], ['Storm of Seth 2', seth2], ['Chaos Crew', chaos], ['Fortune Paw', sparse]]) {
  requireText(html, ['"@type":"VideoGame"', 'content="noindex,nofollow"', '加入比較'], page);
  if (html.includes('rel="canonical"')) failures.push(`${page}: Preview must omit canonical`);
  if (html.includes('>待補<') || html.includes('>尚無資料<')) failures.push(`${page}: placeholder value was rendered`);
}

for (const [slug, html] of Object.entries(representativePages)) {
  const guideSlugs = [...html.matchAll(/data-guide-slug="([^"]+)"/g)].map((match) => match[1]);
  if (new Set(guideSlugs).size !== guideSlugs.length) failures.push(`${slug}: duplicate Guide rendered on one page`);
}
// V2 consolidates the same contextual Guides into its Explore section.
if (representativePages['mahjong-ways'].includes('data-game-layout="v2"')) {
  for (const guide of ['slot-ways-to-win-explained', 'rtp-explained', 'volatility-explained', 'slot-max-win-explained']) {
    requireText(representativePages['mahjong-ways'], [`data-guide-slug="${guide}" data-guide-placement="v2-explore"`], 'Mahjong Ways knowledge fields');
  }
} else {
  requireText(representativePages['mahjong-ways'], ['data-guide-placement="core-mechanism"', 'data-guide-placement="core-rtp"', 'data-guide-placement="core-volatility"', 'data-guide-placement="core-max-win"'], 'Mahjong Ways knowledge fields');
}
if ((representativePages['mahjong-ways'].match(/data-guide-slug="rtp-explained"/g) ?? []).length !== 1) failures.push('Mahjong Ways: RTP Guide must appear once despite RTP variants');
requireText(representativePages.reactoonz, ['data-guide-slug="slot-payout-mechanisms-explained"', 'data-guide-slug="slot-cascading-tumble-avalanche-explained"'], 'Reactoonz knowledge links');
requireText(representativePages['sweet-bonanza'], ['data-guide-placement="core-mechanism"', 'data-guide-slug="slot-multiplier-explained"'], 'Sweet Bonanza knowledge links');
for (const placement of ['core-volatility', 'core-max-win']) if (representativePages['big-bass-bonanza'].includes(`data-guide-placement="${placement}"`)) failures.push(`Big Bass Bonanza: missing field rendered ${placement} Guide CTA`);
if (representativePages['super-ace'].includes('data-guide-slug="slot-cascading-tumble-avalanche-explained"')) failures.push('Super Ace: invalid Cascading Guide relation rendered');
for (const slug of ['bonanza', 'gates-of-olympus-1000']) requireText(representativePages[slug], ['<details class="game-guide-overflow">', '查看更多相關教學（1）'], `${slug} overflow`);
for (const slug of ['storm-of-seth-2-awakening', 'sun-wu-kong']) {
  const html = representativePages[slug];
  requireText(html, ['data-game-layout="v2"'], slug);
  const explore = html.match(/<section[^>]*aria-labelledby="explore-title"[^>]*>[\s\S]*?<\/section>/)?.[0] ?? '';
  for (const guide of ['slot-bonus-buy-explained', 'slot-multiplier-explained', 'slot-cascading-tumble-avalanche-explained', 'slot-symbols-and-features']) {
    requireText(explore, [`href="/guide/${guide}/" data-guide-slug="${guide}" data-guide-placement="v2-explore"`], `${slug} Explore`);
  }
}
if (representativePages['legacy-of-dead'].includes('data-guide-placement="core-max-win"')) failures.push('Legacy of Dead: missing Max Win rendered a Guide CTA');

if (failures.length) {
  console.error(failures.map((failure) => `FAIL: ${failure}`).join('\n'));
  process.exit(1);
}

console.log('PASS: 14 game detail fixtures plus 5 scoped grid cases, shared Compare grid labels/missing semantics, contextual knowledge placement, overflow, bilingual identity, sparse data, Schema and Preview safeguards verified.');
