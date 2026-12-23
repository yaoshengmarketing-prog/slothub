import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { parse as htmlParse } from 'parse5';
import { parse as yamlParse } from 'yaml';
import { checkBuiltHtml } from './built-ban-check.mjs';
import { rankTaiwanHotGames } from '../src/lib/tw-hot-games.ts';
import { hasCoreData, hasLocalCover, numberText, recordedMechanism, VOLATILITY_LABELS } from '../src/lib/wave3-game-data.mjs';
import { collectionMemberships, familyName, fillCopy } from '../src/lib/wave4-collections.mjs';
import { formatCatalogVolatility } from '../src/lib/game-detail-display.mjs';
import { resolveMatchups, VS_MATCHUPS, vsPath } from '../src/lib/vs-matchups.mjs';

const fromSite = (path) => new URL('../' + path, import.meta.url);
const read = (path) => readFile(fromSite(path), 'utf8');
const exists = (path) => existsSync(fromSite(path));
async function entries(kind) {
  const directory = 'src/content/' + kind + '/';
  const files = (await readdir(fromSite(directory))).filter((file) => file.endsWith('.md'));
  return Promise.all(files.map(async (file) => {
    const source = await read(directory + file);
    const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(source);
    assert.ok(frontmatter, file);
    return { ...yamlParse(frontmatter[1]), slug: file.slice(0, -3) };
  }));
}
const [games, providers, queue, copy, wave3] = await Promise.all([
  entries('games'), entries('providers'), read('data/tw-casino-queue/queue.csv'),
  read('src/lib/wave4-copy.json').then(JSON.parse), read('src/lib/wave3-copy.json').then(JSON.parse),
]);
const allPublished = games.filter(({ status }) => status === 'published');
const publishedProviders = providers.filter(({ status }) => status === 'published');
const providerNames = new Map(publishedProviders.map(({ slug, name }) => [slug, name]));
const ranks = new Map(rankTaiwanHotGames(allPublished, queue).map(({ slug }, index) => [slug, index]));
const published = allPublished.map((game) => ({
  ...game, name: game.displayNameZhHant ?? game.name, hotRank: ranks.get(game.slug) ?? allPublished.length,
}));
const bySlug = new Map(published.map((game) => [game.slug, game]));
const cover = (game) => hasLocalCover(game) && exists('public' + game.image.src);
const order = (a, b) => a.hotRank - b.hotRank || Number(hasCoreData(b)) - Number(hasCoreData(a)) ||
  a.name.localeCompare(b.name, 'zh-Hant-TW') || a.slug.localeCompare(b.slug, 'en');
const covered = published.filter(cover).sort(order);

// Recompute the graph from published front matter independently of page grouping.
const roots = new Map(published.map(({ slug }) => [slug, slug]));
function find(slug) {
  while (roots.get(slug) !== slug) slug = roots.get(slug);
  return slug;
}
const firstBySeries = new Map();
for (const game of published) {
  if (game.seriesId) {
    if (firstBySeries.has(game.seriesId)) roots.set(find(game.slug), find(firstBySeries.get(game.seriesId)));
    else firstBySeries.set(game.seriesId, game.slug);
  }
  for (const other of game.relatedGames ?? []) {
    if (bySlug.get(other)?.provider === game.provider) roots.set(find(game.slug), find(other));
  }
}
const families = [...Map.groupBy(covered, (game) => find(game.slug)).values()]
  .filter((family) => family.length >= 2)
  .sort((a, b) => b.length - a.length || order(a[0], b[0]));
for (const seed of ['storm-of-seth', 'mahjong-ways', 'gates-of-olympus', 'sweet-bonanza']) {
  assert.ok(families.some((family) => family.some(({ slug }) => slug === seed)), seed);
}
const mechanism = (game) => ['pay-anywhere', 'cluster-pays', 'scatter'].includes(recordedMechanism(game));
const groups = {
  'official-demo': covered.filter(({ demo }) => demo?.accessType === 'direct-demo' &&
    demo.status === 'available' && Boolean(demo.url?.trim())),
  'bonus-buy': covered.filter((game) => game.bonusBuy === true),
  'pay-anywhere': covered.filter(mechanism),
  'popular-series': families.flat().sort(order),
};
const slugs = Object.keys(copy.collections);
const pathFor = (slug) => copy.index.path + slug + '/';
assert.deepEqual(slugs, Object.keys(groups));
const implementation = collectionMemberships(games.map((game) => bySlug.get(game.slug) ?? game), cover);
const demoFixture = (slug, demo) => ({ slug, name: slug, provider: 'test', hotRank: 0, status: 'published', demo });
const direct = { status: 'available', accessType: 'direct-demo', url: 'https://example.org/demo' };
assert.deepEqual(collectionMemberships([
  demoFixture('verified', direct),
  demoFixture('intro', { ...direct, accessType: 'official-game-page' }),
  demoFixture('restricted', { ...direct, status: 'access-restricted' }),
  demoFixture('unverified', { ...direct, status: 'not-verified' }),
  demoFixture('missing-url', { ...direct, url: undefined }),
  demoFixture('blank-url', { ...direct, url: '  ' }),
], () => true)['official-demo'].map(({ slug }) => slug), ['verified']);
for (const slug of slugs) {
  assert.ok(groups[slug].length, slug);
  assert.deepEqual(implementation[slug].map((game) => game.slug), groups[slug].map((game) => game.slug), slug);
}
assert.deepEqual(implementation.families.map((family) => family.map(({ slug }) => slug)),
  families.map((family) => family.map(({ slug }) => slug)));

const gamesByProvider = Map.groupBy(published, ({ provider }) => provider);
assert.ok([...gamesByProvider.keys()].every((id) => providerNames.has(id)), 'Missing published provider');
const focus = publishedProviders.filter(({ slug }) => slug !== 'bng-3-oaks-catalog')
  .map((provider) => ({ ...provider, count: gamesByProvider.get(provider.slug)?.length ?? 0 }))
  .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-Hant-TW') || a.slug.localeCompare(b.slug, 'en')).slice(0, 17);
assert.equal(focus.length, 17);
const matchupSlugs = [
  'storm-of-seth-vs-storm-of-seth-2-awakening',
  'mahjong-ways-vs-mahjong-ways-2',
  'gates-of-olympus-vs-sweet-bonanza',
];
const matchups = resolveMatchups(published, cover);
assert.ok(matchupSlugs.every((slug) => matchups.some((matchup) => matchup.slug === slug)));

const jargon = /\b(?:RTP|Scatter|Wild|Free Spins|Bonus Buy|Top 5|VS|Megaways)\b/i;
const invalid = /\uFFFD|\?{2,}|\b(?:1925|165)\b/;
function checkCopy(value, location) {
  if (typeof value === 'string') {
    assert.doesNotMatch(value, jargon, location);
    assert.doesNotMatch(value, invalid, location);
  } else {
    for (const [key, nested] of Object.entries(value)) {
      if (!['note', 'path'].includes(key)) checkCopy(nested, location + '.' + key);
    }
  }
}
checkCopy(copy, 'wave4-copy');
assert.equal(exists('public/_redirects'), false);

const counts = Object.fromEntries(slugs.map((slug) => [
  slug, { games: groups[slug].length, complete: groups[slug].filter(hasCoreData).length },
]));
console.log(JSON.stringify({
  pool: { files: games.length, published: published.length, covered: covered.length, providers: publishedProviders.length },
  counts,
  families: families.length,
  officialDemoMissingReturn: groups['official-demo'].filter(({ rtp }) => !(rtp > 0)).length,
  providers: focus.map(({ slug, count }) => [slug, count]),
}));

if (!process.argv.includes('--built')) process.exit(0);

const production = process.env.PUBLIC_SITE_ENV === 'production';
const origin = 'https://www.slothub.com.tw';
const casinoHashes = new Set(JSON.parse(await read('data/tw-casino-queue/casino-host-hashes.json')));
const sitemap = await read('dist/sitemap.xml');
assert.equal(exists('dist/_redirects'), false);

const attr = (node, key) => node?.attrs?.find(({ name }) => name === key)?.value;
const all = (node, match) => [
  ...(match(node) ? [node] : []),
  ...(node.childNodes ?? []).flatMap((child) => all(child, match)),
];
const tags = (node, name) => all(node, (child) => child.tagName === name);
const marked = (node, name) => all(node, (child) => attr(child, name) !== undefined);
const byAttr = (node, name, value) => all(node, (child) => attr(child, name) === value);
const text = (node, omitRecords = false) => node.nodeName === '#text' ? node.value :
  ['script', 'style', 'template'].includes(node.tagName) || (omitRecords && (attr(node, 'data-w4-record') !== undefined || node.tagName === 'figcaption')) ? '' :
    (node.childNodes ?? []).map((child) => text(child, omitRecords)).join('');
const linkTargets = (node) => tags(node, 'a').map((link) => attr(link, 'href'));
const meta = (node, name) => attr(byAttr(node, 'name', name)[0], 'content');
const gamePath = (slug) => '/games/' + slug + '/';
for (const slug of ['gold-digger', 'storm-of-seth', '20-hot-super-fruits']) {
  const game = bySlug.get(slug);
  const directDemo = slug === '20-hot-super-fruits';
  const doc = htmlParse(await read('dist' + gamePath(slug) + 'index.html'));
  if (byAttr(doc, 'data-game-layout', 'v2').length > 0) {
    const launch = byAttr(doc, 'class', 'gv2-launch-link')[0];
    assert.equal(attr(launch, 'href'), game.demo.url, slug);
    assert.ok(text(launch).includes(directDemo ? '開啟原廠試玩' : '前往原廠遊戲介紹頁'), slug + ' v2 launch link');
    assert.ok(tags(doc, 'a').some((link) => link !== launch && attr(link, 'href') === game.demo.url), slug + ' v2 source link');
  } else {
    const card = byAttr(doc, 'class', 'wave-demo-link')[0];
    const secondary = tags(doc, 'a').find((link) => link !== card && attr(link, 'href') === game.demo.url &&
      text(link).includes(directDemo ? '前往原廠免費試玩' : '前往原廠遊戲介紹頁'));
    assert.equal(attr(card, 'href'), game.demo.url, slug);
    assert.ok(secondary, slug + ' secondary official link');
    assert.equal(text(card).trim(), directDemo ? '開啟原廠試玩' : '前往原廠遊戲介紹頁', slug);
  }
  assert.equal(groups['official-demo'].some((member) => member.slug === slug), directDemo, slug);
}
const pages = {};
const uniqueTitles = new Set();
const uniqueDescriptions = new Set();

function schemasOf(doc) {
  const roots = byAttr(doc, 'type', 'application/ld+json').map((node) =>
    JSON.parse(node.childNodes.map(({ value }) => value).join('')));
  const objects = (value) => value && typeof value === 'object'
    ? [value, ...Object.values(value).flatMap(objects)] : [];
  return roots.flatMap(objects);
}

async function loadPage(route, limit) {
  const html = await read('dist' + route + 'index.html');
  const size = Buffer.byteLength(html);
  assert.ok(size < limit, route + ' has ' + size + ' bytes');
  pages[route] = size;
  assert.deepEqual(checkBuiltHtml(html, casinoHashes), [], route);
  const doc = htmlParse(html, { scriptingEnabled: false });
  const [main] = tags(doc, 'main');
  assert.equal(tags(doc, 'h1').length, 1, route);
  assert.equal(meta(doc, 'robots'), production ? 'index,follow' : 'noindex,nofollow', route);
  assert.deepEqual(byAttr(doc, 'rel', 'canonical').map((node) => attr(node, 'href')), production ? [origin + route] : [], route);
  return { doc, main };
}

function checkList(schemas, type, key, names, paths) {
  const matches = schemas.filter((schema) => schema['@type'] === type);
  assert.equal(matches.length, 1, type);
  assert.deepEqual(matches[0].itemListElement, names.map((name, index) => ({
    '@type': 'ListItem', position: index + 1, name, [key]: origin + paths[index],
  })));
}
function validateUi(node) {
  assert.doesNotMatch(text(node, true), jargon);
  assert.doesNotMatch(text(node, true), invalid);
  for (const name of ['aria-label', 'title', 'placeholder']) {
    for (const item of marked(node, name)) {
      assert.doesNotMatch(attr(item, name), jargon);
      assert.doesNotMatch(attr(item, name), invalid);
    }
  }
}
function checkCovers(node, paths, lazy = false) {
  const images = tags(node, 'img');
  assert.deepEqual(images.map((image) => attr(image, 'src')), paths);
  for (const image of images) {
    assert.ok(Number(attr(image, 'width')) > 0 && Number(attr(image, 'height')) > 0, attr(image, 'src'));
    if (lazy) assert.equal(attr(image, 'loading'), 'lazy');
  }
}
function checkPreviewCovers(tiles, route, coversPerCard, lazy = false) {
  const coverSlug = (src) => /^\/assets\/games\/([^/?#]+)\.[^./?#]+$/.exec(src)?.[1];
  const pathsByCard = tiles.map((tile) => tags(tile, 'img').map((image) => attr(image, 'src')));
  const coverSlugs = pathsByCard.flat().map((src) => coverSlug(src) ?? `invalid source (${src})`);
  const summary = `${route} preview covers: ${coverSlugs.join(', ')}`;
  for (const [index, paths] of pathsByCard.entries()) {
    assert.equal(paths.length, coversPerCard, `${summary}; wrong cover count for ${slugs[index]}`);
  }
  assert.ok(pathsByCard.flat().every(coverSlug), `${summary}; expected local game covers`);
  assert.equal(new Set(coverSlugs).size, slugs.length * coversPerCard, `${summary}; expected distinct cover slugs`);

  const used = new Set();
  for (const [index, tile] of tiles.entries()) {
    const expected = pathsByCard[index].map(() => {
      const game = groups[slugs[index]].find(({ image }) => !used.has(coverSlug(image.src)));
      assert.ok(game, `${summary}; no unused cover in ${slugs[index]}`);
      used.add(coverSlug(game.image.src));
      return game.image.src;
    });
    checkCovers(tile, expected, lazy);
  }
}
function checkCount(node, slug) {
  const [label] = marked(node, 'data-w4-count');
  const count = groups[slug].length;
  const familyCount = slug === 'popular-series' ? families.length : 0;
  assert.equal(Number(attr(label, 'data-w4-count')), count);
  assert.equal(Number(attr(label, 'data-w4-families')), familyCount);
  assert.equal(text(label).trim(), fillCopy(familyCount ? copy.home.collections.cardSeriesCount : copy.home.collections.cardCount,
    { count, families: familyCount }));
}

for (const slug of [null, ...slugs]) {
  const route = slug ? pathFor(slug) : copy.index.path;
  const { doc, main } = await loadPage(route, 1_500_000);
  assert.equal(sitemap.includes('<loc>' + origin + route + '</loc>'), production, route);
  validateUi(main);
  assert.doesNotMatch(text(tags(doc, 'footer')[0]), invalid);
  const count = slug ? groups[slug].length : 0;
  const familyCount = slug === 'popular-series' ? families.length : 0;
  const labels = slug ? copy.collections[slug] : copy.index;
  const format = (str) => fillCopy(str, { count, families: familyCount });
  const title = text(tags(doc, 'title')[0]);
  const description = meta(doc, 'description');
  assert.equal(title, format(labels.seoTitle));
  assert.equal(description, format(labels.seoDescription));
  assert.ok(!uniqueTitles.has(title) && !uniqueDescriptions.has(description));
  uniqueTitles.add(title);
  uniqueDescriptions.add(description);
  const schemas = schemasOf(doc);
  assert.ok(schemas.every((node) => !['FAQPage', 'Product', 'AggregateRating', 'Review'].includes(node['@type'])));
  const crumbs = [copy.index.breadcrumbHome, copy.index.breadcrumbSection];
  const crumbPaths = ['/', copy.index.path];
  if (slug) {
    crumbs.push(labels.title);
    crumbPaths.push(route);
  }
  checkList(schemas, 'BreadcrumbList', 'item', crumbs, crumbPaths);
  assert.ok(linkTargets(main).includes(wave3.finder.path), route);

  if (!slug) {
    const tiles = marked(main, 'data-w4-index-card');
    assert.deepEqual(tiles.map((node) => attr(node, 'href')), slugs.map(pathFor));
    checkPreviewCovers(tiles, route, 3);
    for (const [i, tile] of tiles.entries()) {
      checkCount(tile, slugs[i]);
      assert.ok(text(tile).includes(copy.index.cardCta));
    }
    checkList(schemas, 'ItemList', 'url', slugs.map((key) => copy.collections[key].title), slugs.map(pathFor));
    assert.ok(linkTargets(main).includes(wave3.vs.indexPath));
    continue;
  }

  assert.equal(text(tags(doc, 'h1')[0]), format(labels.heading));
  assert.equal(text(marked(main, 'data-w4-total')[0]), String(count));
  if (familyCount) assert.equal(text(marked(main, 'data-w4-family-total')[0]), String(familyCount));
  const [current] = byAttr(main, 'aria-current', 'page');
  assert.equal(attr(current, 'href'), route);
  assert.ok(slugs.every((key) => linkTargets(main).includes(pathFor(key))));
  if (slug === 'bonus-buy') assert.ok(linkTargets(main).includes(wave3.calculator.path));
  assert.ok(text(main).includes(format(labels.criteria)) && text(main).includes('缺值就是未知，不等於 0'));

  const [blob, ...extras] = marked(main, 'data-w4-catalog');
  assert.equal(extras.length, 0);
  assert.equal(attr(blob, 'type'), 'application/json');
  const payload = JSON.parse(blob.childNodes[0].value);
  assert.deepEqual(payload.g.map(({ w, h, ...game }) => {
    assert.ok(w > 0 && h > 0, game.s);
    return game;
  }), groups[slug].map((game) => {
    const v = game.volatilityNormalized ?? game.volatility;
    const vl = v ? undefined : formatCatalogVolatility(game.volatilityOriginal);
    return {
      s: game.slug, n: game.name, p: game.provider, i: game.image.src,
      ...(game.rtp > 0 ? { r: game.rtp } : {}),
      ...(v ? { v } : {}),
      ...(vl ? { vl } : {}),
      ...(game.volatilitySourceType === 'industry' && (v || vl) ? { vi: true } : {}),
      ...(game.maxWinMultiplier > 0 ? { m: game.maxWinMultiplier } : {}),
      o: game.hotRank, c: hasCoreData(game),
    };
  }));
  const names = Object.fromEntries(groups[slug].map(({ provider }) => [provider, providerNames.get(provider)]));
  assert.deepEqual(payload.p, names);
  assert.deepEqual(payload.f, familyCount ? families.map((members) =>
    ({ n: familyName(members), g: members.map(({ slug }) => slug) })) : undefined);
  const visible = familyCount ? families.slice(0, 12).flat() : groups[slug].slice(0, count > 36 ? 24 : count);
  const cards = marked(main, 'data-w4-game');
  assert.deepEqual(cards.map((node) => attr(node, 'data-w4-game')), visible.map((game) => game.slug));
  assert.deepEqual(cards.map((node) => attr(marked(node, 'data-w4-detail')[0], 'href')), visible.map((game) => gamePath(game.slug)));
  assert.deepEqual(cards.map((node) => attr(marked(node, 'data-favorite-slug')[0], 'data-favorite-slug')), visible.map((game) => game.slug));
  for (const [i, card] of cards.entries()) {
    const game = visible[i];
    checkCovers(card, [game.image.src], true);
    const spec = (field) => text(byAttr(card, 'data-w4-metric', field)[0]);
    assert.equal(spec('maxWin'), game.maxWinMultiplier > 0 ? numberText(game.maxWinMultiplier) + ' ' + copy.card.multiplierUnit : copy.filters.unknown);
    assert.equal(spec('returnRate'), game.rtp > 0 ? numberText(game.rtp) + '%' : copy.filters.unknown);
    const volatility = VOLATILITY_LABELS[game.volatilityNormalized ?? game.volatility] ?? formatCatalogVolatility(game.volatilityOriginal);
    assert.equal(spec('volatility'), volatility ?? copy.filters.unknown);
    assert.equal(attr(marked(card, 'data-w4-volatility-source')[0], 'hidden') === undefined,
      Boolean(volatility && game.volatilitySourceType === 'industry'));
  }
  checkList(schemas, 'ItemList', 'url', visible.slice(0, 24).map((game) => game.name), visible.slice(0, 24).map((game) => gamePath(game.slug)));

  const [form] = marked(main, 'data-w4-filters');
  const volatility = byAttr(form, 'name', 'vol').map((node) => attr(node, 'value'));
  assert.deepEqual(volatility, ['', ...Object.keys(VOLATILITY_LABELS).filter((key) => payload.g.some((game) => game.v === key))]);
  const [provider] = byAttr(form, 'name', 'provider');
  const providerIds = Object.keys(names).sort((a, b) =>
    payload.g.filter((game) => game.p === b).length - payload.g.filter((game) => game.p === a).length ||
    names[a].localeCompare(names[b], 'zh-Hant-TW'));
  assert.deepEqual(tags(provider, 'option').map((node) => attr(node, 'value')), ['', ...providerIds]);
  const [sort] = byAttr(form, 'name', 'sort');
  assert.deepEqual(tags(sort, 'option').map((node) => attr(node, 'value')), ['', 'max', 'return']);
  assert.equal(attr(byAttr(form, 'name', 'complete')[0], 'type'), 'checkbox');
  assert.equal(byAttr(form, 'type', 'reset').length, 1);
  const [summary] = marked(main, 'data-w4-summary');
  assert.equal(attr(summary, 'aria-live'), 'polite');
  assert.equal(text(summary), fillCopy(copy.filters.summary, { shown: visible.length, total: count }));
  assert.equal(marked(main, 'data-w4-empty').length, 1);
  assert.equal(marked(main, 'data-w4-more').length, Number(familyCount ? familyCount > 12 : count > 36));
  if (familyCount) assert.equal(marked(main, 'data-w4-family').length, Math.min(familyCount, 12));
}

const { doc, main } = await loadPage('/', 500_000);
assert.equal(text(tags(doc, 'title')[0]), '老虎機電子遊戲資料庫｜RTP、波動度、玩法與遊戲廠商｜Slot Hub');
assert.equal(meta(doc, 'description'), 'Slot Hub 是老虎機電子遊戲資料庫，整理遊戲廠商、玩法、RTP、波動度、最高倍數、版本與資料來源；並收錄吃角子老虎機、角子機及拉霸機等相關名稱，可用時提供官方 Demo／試玩入口，以及搜尋、篩選與比較功能。');
assert.equal(text(tags(doc, 'h1')[0]), '用你記得的線索，找到並看懂老虎機。');
const home = marked(main, 'data-w4-home');
assert.deepEqual(home.map((node) => attr(node, 'data-w4-home')), ['showcase', 'collections', 'providers']);
for (const section of home) {
  assert.equal(tags(section, 'script').length + tags(section, 'astro-island').length, 0);
  validateUi(section);
}
assert.ok([wave3.finder.path, wave3.calculator.path, wave3.vs.indexPath].every((path) => linkTargets(home[0]).includes(path)));
const cards = marked(home[0], 'data-w4-matchup');
assert.deepEqual(cards.map((node) => attr(node, 'data-w4-matchup')), matchupSlugs);
for (const [i, matchCard] of cards.entries()) {
  const { slug, a, b, teaser } = matchups.find(({ slug }) => slug === matchupSlugs[i]);
  assert.deepEqual(linkTargets(matchCard), [vsPath(slug)]);
  assert.ok(text(matchCard).includes(teaser));
  assert.deepEqual(tags(matchCard, 'figcaption').map((caption) => text(caption).trim()), [a.name, b.name]);
  checkCovers(matchCard, [a.image.src, b.image.src], true);
}
assert.ok(text(home[0]).includes(fillCopy(copy.home.showcase.versusAll, { n: VS_MATCHUPS.length })));
const tiles = marked(home[1], 'data-w4-home-card');
assert.deepEqual(tiles.map((node) => attr(node, 'href')), slugs.map(pathFor));
assert.ok(linkTargets(home[1]).includes(copy.index.path));
checkPreviewCovers(tiles, '/', 1, true);
for (const [i, tile] of tiles.entries()) {
  checkCount(tile, slugs[i]);
}
const logos = marked(home[2], 'data-w4-provider');
assert.deepEqual(logos.map((node) => attr(node, 'data-w4-provider')), focus.map(({ slug }) => slug));
const [providerIndex] = marked(home[2], 'data-w4-provider-total');
assert.equal(attr(providerIndex, 'href'), '/providers/');
assert.equal(text(providerIndex), fillCopy(copy.home.providers.allWithCount, { n: publishedProviders.length }));
for (const [i, node] of logos.entries()) {
  const { slug, name, count, logo } = focus[i];
  const href = '/providers/' + slug + '/';
  assert.ok(exists('dist' + href + 'index.html'), href);
  assert.equal(attr(node, 'href'), href);
  assert.equal(text(tags(node, 'strong')[0]), name);
  assert.equal(text(marked(node, 'data-w4-count')[0]), fillCopy(copy.home.providers.count, { count }));
  const src = logo?.src;
  checkCovers(node, src && /^\/assets\/providers\/[^/?#]+$/.test(src) && exists('public' + src) ? [src] : [], true);
}
console.log('Wave 4 ' + (production ? 'production' : 'preview') + ' HTML bytes:', JSON.stringify(pages));
console.log('PASS: Wave 4 collections, discovery, provider focus, structured data, and page budgets.');
