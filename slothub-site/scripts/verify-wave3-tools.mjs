import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { parse as htmlParse } from 'parse5';
import { parse as yamlParse } from 'yaml';
import { checkBuiltHtml } from './built-ban-check.mjs';
import { calculateBonusCost, calculatorShortcuts } from '../src/lib/bonus-buy-calculator.mjs';
import { boardOptions, FINDER_MAPPING, finderAnswersFromQuery, finderQuery, rankFinderGames } from '../src/lib/slot-finder.mjs';
import { rankTaiwanHotGames } from '../src/lib/tw-hot-games.ts';
import { barRatios, decisionNotes, resolveMatchups, VS_MATCHUPS, vsPath } from '../src/lib/vs-matchups.mjs';
import { hasCoreData, hasLocalCover, hasOfficialDemo, numberText } from '../src/lib/wave3-game-data.mjs';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
const importEntries = async (collection) => {
  const directory = `../src/content/${collection}/`;
  const files = (await readdir(new URL(directory, import.meta.url))).filter((name) => name.endsWith('.md'));
  return Promise.all(files.map(async (file) => {
    const source = await read(directory + file);
    const frontMatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(source);
    assert.ok(frontMatter, file);
    return { ...yamlParse(frontMatter[1]), slug: file.slice(0, -3) };
  }));
};
const [entries, providers, queueCsv, copy] = await Promise.all([
  importEntries('games'), importEntries('providers'), read('../data/tw-casino-queue/queue.csv'),
  read('../src/lib/wave3-copy.json').then(JSON.parse),
]);
const providerNames = new Map(providers.filter(({ status }) => status === 'published').map(({ slug, name }) => [slug, name]));
const published = entries.filter(({ status }) => status === 'published');
const validSlugs = new Set(published.map(({ slug }) => slug));
const hot = new Map(rankTaiwanHotGames(published, queueCsv).map(({ slug }, index) => [slug, index]));
const games = entries.map((game) => ({ ...game, name: game.displayNameZhHant ?? game.name, hotRank: hot.get(game.slug) ?? published.length }));
const coverExists = (game) => hasLocalCover(game) && existsSync(new URL(`../public${game.image.src}`, import.meta.url));
const pool = games.filter((game) => hasCoreData(game) && coverExists(game)).map((game) => ({
  slug: game.slug,
  name: game.name,
  provider: providerNames.get(game.provider) ?? '資料未公布',
  src: game.image.src,
  volatility: game.volatilityNormalized,
  max: game.maxWinMultiplier,
  rtp: game.rtp,
  rtpSourceType: game.rtpSourceType,
  boards: boardOptions(game),
  buy: game.bonusBuy === true,
  demo: hasOfficialDemo(game),
  hotRank: game.hotRank,
}));

assert.deepEqual(FINDER_MAPPING, {
  rhythm: { steady: ['low', 'medium-low'], balanced: ['medium', 'medium-high'], high: ['high', 'very-high'], any: null },
  board: { 'pay-anywhere': ['pay-anywhere', 'cluster-pays'], paylines: ['paylines'], 'hold-and-spin': ['hold-and-spin'], any: null },
  buy: { required: true, any: null },
  demo: { required: true, any: null },
});
assert.deepEqual(copy.finder.questions.map(({ id, options }) => [id, options.map((option) => option.id)]),
  Object.entries(FINDER_MAPPING).map(([id, choices]) => [id, Object.keys(choices)]));
assert.deepEqual(boardOptions({}), []);
assert.deepEqual(boardOptions({ winMechanism: 'cluster-pays' }), ['pay-anywhere']);
assert.deepEqual(boardOptions({ winMechanism: 'pay-anywhere' }), ['pay-anywhere']);
assert.deepEqual(boardOptions({ winMechanism: 'ways-to-win', features: ['respins'] }), []);
assert.deepEqual(boardOptions({ paylines: '5 fixed lines' }), ['paylines']);
assert.deepEqual(boardOptions({ features: ['hold-and-spin'] }), ['hold-and-spin']);
assert.deepEqual(boardOptions({ features: ['respins', 'sticky-symbols'] }), ['hold-and-spin']);
assert.deepEqual(boardOptions({ features: ['respins', 'cash-collection'] }), ['hold-and-spin']);
assert.equal(hasOfficialDemo({ demo: { status: 'available', accessType: 'direct-demo' } }), false);
assert.equal(hasOfficialDemo({ demo: { status: 'available', url: 'https://example.org/', accessType: 'platform-game-page' } }), false);
assert.equal(hasOfficialDemo({ demo: { status: 'available', url: 'https://example.org/', accessType: 'official-game-page' } }), true);
assert.ok(pool.length >= 400);
const counts = Object.fromEntries(Object.keys(FINDER_MAPPING.board).map((board) =>
  [board, pool.filter((game) => board === 'any' || game.boards.includes(board)).length]));
assert.ok(Object.values(counts).every((count) => count >= 10), JSON.stringify(counts));
const combinations = Object.values(FINDER_MAPPING).reduce((prefixes, choices) =>
  prefixes.flatMap((prefix) => Object.keys(choices).map((answer) => [...prefix, answer])), [[]]);
assert.equal(combinations.length, 64);
const reversed = [...pool].reverse();
const jargon = /\b(?:RTP|Scatter|Wild|Free Spins|Bonus Buy|Top 5|VS)\b/i;
const invalidText = /\uFFFD|\?{2,}|\b(?:1925|165)\b/;
for (const answers of combinations) {
  const query = finderQuery(answers);
  assert.deepEqual(finderAnswersFromQuery(query), answers);
  const results = rankFinderGames(pool, answers);
  assert.ok(results.length >= 1 && results.length <= 5, query);
  assert.deepEqual(rankFinderGames(reversed, finderAnswersFromQuery(query)), results, query);
  const [rhythm, board, buy, demo] = answers;
  const eligible = pool.filter((game) => (buy === 'any' || game.buy) && (demo === 'any' || game.demo));
  const exact = eligible.filter((game) => (rhythm === 'any' || FINDER_MAPPING.rhythm[rhythm].includes(game.volatility)) &&
    (board === 'any' || game.boards.includes(board)));
  assert.equal(results.filter(({ rhythmMatch, boardMatch }) => rhythmMatch && boardMatch).length, Math.min(5, exact.length), query);
  assert.ok(results.every(({ game }) => eligible.includes(game) && validSlugs.has(game.slug)), query);
  assert.ok(results.every(({ score }, index) => index === 0 || results[index - 1].score >= score), query);
}
for (const invalid of ['', '?q=', '?q=steady.any', '?q=steady.paylines.yes.any', '?q=steady.any.any.any.extra']) {
  assert.equal(finderAnswersFromQuery(invalid), null, invalid);
}
console.log(`Finder pool: ${pool.length} / ${published.length} published (${entries.length} total); ${pool.filter(({ buy }) => buy).length} buy, ${pool.filter(({ demo }) => demo).length} official demo. Board: ${JSON.stringify(counts)}. All 64 answer sets passed.`);

for (const [bet, multiple, cost, spins] of [
  [20, 100, '2,000', '100'], [0.5, 80, '40', '80'], ['0.1', '1.2', '0.12', '1.2'],
  ['99.95', '1.01', '100.9495', '1.01'], [1_000_000, 1_000_000, '1,000,000,000,000', '1,000,000'],
  ['0.000000000001', '0.000000000001', '0.000000000000000000000001', '0.000000000001'],
]) {
  assert.deepEqual(calculateBonusCost(bet, multiple), { cost, spins, count: Number(multiple) });
}
for (const value of ['', '0', '-1', 'hello', 'Infinity', '1000000.01', '0.0000000000001']) {
  assert.equal(calculateBonusCost(value, 100), null);
  assert.equal(calculateBonusCost(20, value), null);
}
const shortcuts = calculatorShortcuts(games, coverExists);
assert.ok(shortcuts.length >= 4 && shortcuts.length <= 6);
assert.ok(shortcuts.every((game) => game.status === 'published' && game.bonusBuy === true && coverExists(game)));
assert.throws(() => calculatorShortcuts(games, () => false), /At least four/);

const pairs = [
  ['storm-of-seth', 'storm-of-seth-2-awakening'],
  ['storm-of-seth', 'thor-cq9'],
  ['mahjong-ways', 'mahjong-ways-2'],
  ['gates-of-olympus', 'storm-of-seth'],
  ['gates-of-olympus', 'sweet-bonanza'],
  ['fortune-tiger', 'fortune-rabbit'],
];
assert.deepEqual(VS_MATCHUPS.map(({ slug, a, b }) => [slug, a, b]), pairs.map(([a, b]) => [`${a}-vs-${b}`, a, b]));
const matchups = resolveMatchups(games, coverExists);
assert.throws(() => resolveMatchups(games, () => false), /Incomplete matchup/);
assert.throws(() => resolveMatchups(games.filter(({ slug }) => slug !== pairs[0][0]), coverExists), /Incomplete matchup/);
for (const { slug, a, b } of matchups) {
  for (const field of ['rtp', 'maxWinMultiplier']) {
    const max = Math.max(a[field], b[field]);
    assert.deepEqual(barRatios(a[field], b[field]), [a[field] / max, b[field] / max], slug);
  }
  const notes = decisionNotes(a, b);
  assert.equal(notes.length, 2, slug);
  for (const note of notes) assert.doesNotMatch(note, /勝率|必贏|推薦下注|穩賺|更容易|較容易|更好贏/);
}

if (process.argv.includes('--built')) {
  const production = process.env.PUBLIC_SITE_ENV === 'production';
  const origin = 'https://www.slothub.com.tw';
  const routes = ['/tools/', copy.finder.path, copy.calculator.path, copy.vs.indexPath, ...matchups.map(({ slug }) => vsPath(slug))];
  const casinoHashes = new Set(JSON.parse(await read('../data/tw-casino-queue/casino-host-hashes.json')));
  const sitemap = await read('../dist/sitemap.xml');
  const readPage = (route) => read(`../dist${route}index.html`);
  const attr = (node, name) => node.attrs?.find((item) => item.name === name)?.value;
  const all = (node, predicate) => [
    ...(predicate(node) ? [node] : []),
    ...(node.childNodes ?? []).flatMap((child) => all(child, predicate)),
  ];
  const tags = (node, name) => all(node, (child) => child.tagName === name);
  const text = (node) => node.nodeName === '#text' ? node.value :
    ['script', 'style', 'template'].includes(node.tagName) ? '' : (node.childNodes ?? []).map(text).join(' ');
  const linkTargets = (node) => tags(node, 'a').map((anchor) => attr(anchor, 'href'));
  const unpack = ([kind, value]) => kind === 1 ? value.map(unpack) : kind === 0 && value && typeof value === 'object'
    ? Object.fromEntries(Object.entries(value).map(([key, nested]) => [key, unpack(nested)])) : value;

  const titles = new Set();
  for (const route of routes) {
    const html = await readPage(route);
    const doc = htmlParse(html, { scriptingEnabled: false });
    const [main] = tags(doc, 'main');
    const [footer] = tags(doc, 'footer');
    const [heading] = tags(doc, 'h1');
    assert.equal(tags(doc, 'h1').length, 1, route);
    assert.ok(text(heading).trim(), route);
    assert.doesNotMatch(text(main), jargon, route);
    assert.doesNotMatch(`${text(main)} ${text(footer)}`, invalidText, route);
    assert.deepEqual(checkBuiltHtml(html, casinoHashes), [], route);
    const [title] = tags(doc, 'title').map(text);
    assert.ok(title && !titles.has(title), route);
    titles.add(title);
    const robots = tags(doc, 'meta').find((node) => attr(node, 'name') === 'robots');
    const canonicals = tags(doc, 'link').filter((node) => attr(node, 'rel') === 'canonical').map((node) => attr(node, 'href'));
    assert.equal(attr(robots, 'content'), production ? 'index,follow' : 'noindex,nofollow', route);
    assert.deepEqual(canonicals, production ? [origin + route] : [], route);
    assert.equal(sitemap.includes(`<loc>${origin + route}</loc>`), production, route);

    const schemas = tags(doc, 'script').filter((node) => attr(node, 'type') === 'application/ld+json')
      .map((node) => JSON.parse(node.childNodes[0].value));
    assert.ok(schemas.every((schema) => schema['@type'] !== 'FAQPage'));
    if (route.startsWith('/vs/')) assert.deepEqual(schemas.map((schema) => schema['@type']), ['WebPage'], route);
    for (const img of tags(main, 'img')) {
      assert.match(attr(img, 'src'), /^\/assets\/games\//, route);
      assert.ok(Number(attr(img, 'width')) > 0 && Number(attr(img, 'height')) > 0, route);
    }
    const links = linkTargets(main);
    for (const link of links.filter((href) => href?.startsWith('/compare/?games='))) {
      const slugs = new URL(link, origin).searchParams.get('games').split(',');
      assert.ok(slugs.length >= 2 && slugs.length <= 3 && new Set(slugs).size === slugs.length, link);
      for (const slug of slugs) {
        assert.ok(validSlugs.has(slug), link);
        assert.ok(existsSync(new URL(`../dist/games/${slug}/index.html`, import.meta.url)), link);
      }
    }
    if (route === '/tools/') {
      assert.deepEqual(links, ['/search/', '/games/', '/compare/', '/tools/net-result-calculator/', copy.finder.path, copy.vs.indexPath, copy.calculator.path, '/tools/rtp-volatility-simulator/']);
      assert.deepEqual(schemas[0].mainEntity.itemListElement.map(({ url }) => url), links.map((link) => origin + link));
    } else if (route === copy.finder.path) {
      const [island] = tags(main, 'astro-island');
      assert.equal(attr(island, 'client'), 'visible');
      const packed = unpack([0, JSON.parse(attr(island, 'props'))]).pool;
      const actual = packed.map(({ cover, mechanism, ...game }) => {
        assert.ok(cover.width > 0 && cover.height > 0 && mechanism);
        return { ...game, src: cover.src };
      }).sort((a, b) => a.slug.localeCompare(b.slug, 'en'));
      assert.deepEqual(actual, [...pool].sort((a, b) => a.slug.localeCompare(b.slug, 'en')));
      assert.ok(linkTargets(tags(main, 'noscript')[0]).includes('/games/'));
      assert.ok(text(main).includes(copy.finder.disclaimer));
    } else if (route === copy.calculator.path) {
      assert.equal(attr(tags(main, 'astro-island')[0], 'client'), 'visible');
      assert.deepEqual(tags(main, 'button').map((node) => Number(text(node))),
        [...copy.calculator.betPresets, ...copy.calculator.multPresets]);
      assert.deepEqual(links.filter((link) => link.startsWith('/games/')), shortcuts.map(({ slug }) => `/games/${slug}/`));
      assert.ok(text(main).includes(copy.calculator.note));
    } else if (route === copy.vs.indexPath) {
      assert.deepEqual(links.filter((link) => link.startsWith('/vs/')), matchups.map(({ slug }) => vsPath(slug)));
      assert.equal(tags(main, 'img').length, 12);
    } else {
      const { a, b } = matchups.find(({ slug }) => vsPath(slug) === route);
      assert.ok(links.includes(`/compare/?games=${a.slug},${b.slug}`));
      assert.ok([a, b].every(({ slug }) => links.includes(`/games/${slug}/`)));
      assert.equal(links.filter((link) => link.startsWith('/vs/')).length, 6);
      assert.equal(tags(main, 'img').length, 2);
      const barStyles = tags(main, 'i').map((node) => attr(node, 'style'));
      const values = [[a.maxWinMultiplier, b.maxWinMultiplier], [a.rtp, b.rtp]];
      assert.deepEqual(barStyles, values.flatMap(([left, right]) => barRatios(left, right).map((ratio) => `--w3-ratio:${ratio * 100}%`)));
      for (const [index, metric] of values.entries()) for (const value of metric) {
        assert.ok(text(main).includes(numberText(value) + (index === 0 ? ' 倍' : '%')), route);
      }
      const [decision] = all(main, (node) => attr(node, 'aria-labelledby') === 'w3-vs-decision');
      assert.deepEqual(tags(decision, 'li').map(text), decisionNotes(a, b));
    }
  }
  console.log(`Wave 3 built HTML: checked ${routes.length} routes in ${production ? 'production' : 'preview'}.`);
}

console.log(`PASS: Wave 3 finder, purchase calculator (${shortcuts.length} shortcuts), and six matchups.`);
