import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'parse5';
import { emptyExplorerState, EXPLORER_PAGE_SIZE, filterAndSortGames } from '../src/lib/game-explorer-state.mjs';

const root = new URL('../dist/', import.meta.url);
const siteOrigin = 'https://www.slothub.com.tw';
const schemaContext = 'https://schema.org';
const indexLists = new Map([
  ['games', 'mentions'],
  ['guide', 'mainEntity'],
  ['providers', 'mainEntity'],
  ['tools', 'mainEntity'],
]);
const schemaTypes = new Set([
  'AboutPage', 'Article', 'BreadcrumbList', 'CollectionPage', 'ItemList', 'ListItem',
  'Organization', 'SearchResultsPage', 'VideoGame', 'WebPage', 'WebSite',
]);
const unsupportedClaims = new Set([
  'aggregateRating', 'rating', 'review', 'reviews', 'offers',
]);
const unsupportedGameClaims = new Set(['dateModified', 'inLanguage']);

function expectedSchema(path) {
  if (path === '/') return { type: 'WebSite' };
  if (path === '/404.html') return { type: null };
  if (/^\/games\/page\/\d+\/$/.test(path)) return { type: 'CollectionPage' };
  const [, section, slug] = path.split('/');
  if (slug && ['games', 'guide', 'providers', 'tools'].includes(section)) {
    const breadcrumb = `/${section}/`;
    if (section === 'games') return { type: 'VideoGame', breadcrumb };
    if (section === 'guide') return { type: 'Article', breadcrumb };
    if (path === '/providers/bng-3-oaks-catalog/') {
      return { type: 'CollectionPage', breadcrumb };
    }
    if (section === 'providers') return { type: 'WebPage', breadcrumb, mainEntity: 'Organization' };
    return { type: 'WebPage', breadcrumb };
  }
  const list = indexLists.get(section);
  if (list) return { type: 'CollectionPage', [list]: 'ItemList' };
  if (section === 'collections') return { type: 'CollectionPage', breadcrumb: slug ? '/collections/' : '/', mainEntity: 'ItemList' };
  if (path === '/about/') return { type: 'AboutPage' };
  if (path === '/search/') return { type: 'SearchResultsPage' };
  return { type: 'WebPage' };
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isText(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function httpsUrl(value) {
  if (typeof value !== 'string' || !value.startsWith('https://') || /[\s\\]/u.test(value)) return null;
  const url = URL.parse(value);
  return url && !url.username && !url.password ? url : null;
}

function isCanonicalUrl(value) {
  const url = httpsUrl(value);
  return url?.origin === siteOrigin && value === `${siteOrigin}${url.pathname}`;
}

function isIsoDate(value) {
  if (typeof value !== 'string' || value !== value.trim()) return false;
  const date = value.match(/^(\d{4}-\d{2}-\d{2})(?:T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d))?$/u)?.[1];
  if (!date) return false;
  const parsed = new Date(`${date}T00:00:00Z`);
  return Number.isFinite(+parsed) && parsed.toISOString().slice(0, 10) === date;
}

function htmlMetadata(html, pageUrl) {
  const scripts = [];
  const links = new Set();
  function visit(node) {
    if (node.tagName === 'script' && node.attrs.some(({ name, value }) =>
      name === 'type' && value.trim().toLowerCase() === 'application/ld+json'
    )) {
      scripts.push(node.childNodes.map((child) => child.value).join(''));
    }
    if (node.tagName === 'a') {
      const href = node.attrs.find(({ name }) => name === 'href')?.value;
      if (href) links.add(URL.parse(href, pageUrl)?.href);
    }
    for (const child of node.content?.childNodes ?? node.childNodes ?? []) visit(child);
  }
  visit(parse(html, { scriptingEnabled: false }));
  return { scripts, links };
}

async function verifyGameLibrary() {
  const catalog = JSON.parse(await readFile(new URL('games-catalog.json', root), 'utf8'));
  const games = filterAndSortGames(catalog, emptyExplorerState());
  assert.ok(games.length > EXPLORER_PAGE_SIZE, 'Expected multiple library pages');
  const totalPages = Math.ceil(games.length / EXPLORER_PAGE_SIZE);
  const pathFor = (page) => page === 1 ? '/games/' : `/games/page/${page}/`;

  for (let page = 1; page <= totalPages; page++) {
    const path = pathFor(page);
    const html = await readFile(new URL(`.${path}index.html`, root), 'utf8');
    const cards = [...html.matchAll(/\bdata-library-game="([^"]+)"/g)].map(([, slug]) => slug);
    const start = (page - 1) * EXPLORER_PAGE_SIZE;
    assert.deepEqual(cards, games.slice(start, start + EXPLORER_PAGE_SIZE).map(({ slug }) => slug), `${path} SSR game cards`);
    const head = html.split('</head>', 1)[0];
    for (const [rel, neighbor] of [['prev', page - 1], ['next', page + 1]]) {
      if (neighbor < 1 || neighbor > totalPages) {
        assert.ok(!head.includes(`rel="${rel}"`), `${path} unexpected ${rel}`);
        continue;
      }
      const neighborPath = pathFor(neighbor);
      assert.ok(head.includes(`rel="${rel}" href="${siteOrigin}${neighborPath}"`), `${path} missing head ${rel}`);
      const pagination = html.split('aria-label="遊戲結果分頁"')[1]?.split('</nav>', 1)[0];
      assert.ok(pagination?.includes(`href="${neighborPath}"`), `${path} missing pagination link to ${neighborPath}`);
    }
  }
  console.log(`Game library: ${games.length} games across ${totalPages} static pages with SSR cards and pagination links.`);
}

function validateList(node, at, pageUrl, links, report) {
  const breadcrumb = node['@type'] === 'BreadcrumbList';
  const key = breadcrumb ? 'item' : 'url';
  const items = node.itemListElement;
  if (!Array.isArray(items) || items.length < (breadcrumb ? 2 : 1)) {
    report('invalid-list', `${at}.itemListElement has too few entries or is not an array`);
    return;
  }
  items.forEach((item, index) => {
    const here = `${at}.itemListElement[${index}]`;
    if (item?.['@type'] !== 'ListItem' || !isText(item.name) || !isText(item[key])) {
      report('invalid-list', `${here} must be a named ListItem with ${key}`);
    }
    if (item?.position !== index + 1) {
      report('list-position', `${here}.position must equal ${index + 1}`);
    }
    if (isText(item?.[key]) && !links.has(item[key]) && !(breadcrumb && item[key] === pageUrl)) {
      report('unlinked-list-item', `${here} does not point to a link on the page`);
    }
  });
}

function validateNode(value, at, pageUrl, links, report) {
  if (Array.isArray(value)) {
    value.forEach((item, index) => validateNode(item, `${at}[${index}]`, pageUrl, links, report));
  } else if (isRecord(value)) {
    const type = value['@type'];
    if (!schemaTypes.has(type)) report('invalid-type', `${at}.@type is missing or unsupported`);
    if (type === 'BreadcrumbList' || type === 'ItemList') validateList(value, at, pageUrl, links, report);
    if (type === 'VideoGame') {
      if (value.gamePlatform !== 'Web') report('invalid-game-platform', at + '.gamePlatform must be Web');
      if (value.publisher !== undefined && (value.publisher?.['@type'] !== 'Organization' || !isText(value.publisher.name) || !httpsUrl(value.publisher.url))) {
        report('invalid-publisher', at + '.publisher must identify a provider Organization');
      }
      if (new URL(pageUrl).pathname === '/games/gold-digger/' && value.publisher?.name !== 'Boldplay') {
        report('missing-publisher', at + '.publisher must identify Boldplay');
      }
    }
    for (const [key, field] of Object.entries(value)) {
      const here = `${at}.${key}`;
      if (unsupportedClaims.has(key) || (type === 'VideoGame' && unsupportedGameClaims.has(key))) {
        report('unsupported-claim', `${here} claims details beyond the verified page content`);
      }
      if (['url', '@id', 'image', 'item'].includes(key)) {
        const valid = type === 'Organization' && key === 'url' ? httpsUrl(field) : isCanonicalUrl(field);
        if (!valid) report('invalid-url', `${here} must be an absolute canonical URL`);
      }
      if (key === 'sameAs' && !httpsUrl(field)) report('invalid-url', `${here} must be an absolute HTTPS URL`);
      if (key === 'mainEntityOfPage' && (field?.['@type'] !== 'WebPage' || field.url !== pageUrl)) {
        report('page-url-mismatch', `${here} must identify the current WebPage`);
      }
      if (/^date[A-Z]/u.test(key) && !isIsoDate(field)) report('invalid-date', `${here} must be an ISO date`);
      validateNode(field, here, pageUrl, links, report);
    }
  } else if (
    value === null ||
    (typeof value === 'number' && !Number.isFinite(value)) ||
    (typeof value === 'string' && /^(?:\s*|NaN|undefined|[+-]?Infinity)$/iu.test(value.trim()))
  ) {
    report('invalid-value', `${at} contains a blank or invalid value`);
  }
}

async function verifyStructuredData() {
  const directory = fileURLToPath(root);
  const entries = await readdir(directory, { recursive: true, withFileTypes: true });
  const pages = entries.filter((entry) => entry.isFile() && entry.name.endsWith('.html'));
  const findings = [];
  const counts = new Map();
  const rootTypes = new Map();
  const affectedPages = new Set();
  let scriptCount = 0;
  let pagesWithScripts = 0;
  for (const file of pages) {
    const filePath = join(file.parentPath, file.name);
    const output = relative(directory, filePath).replaceAll('\\', '/');
    const path = `/${output.replace(/(^|\/)index\.html$/u, '$1')}`;
    const pageUrl = new URL(path, siteOrigin).href;
    const expected = expectedSchema(path);
    const { scripts, links } = htmlMetadata(await readFile(filePath, 'utf8'), pageUrl);
    const report = (category, message) => {
      counts.set(category, (counts.get(category) ?? 0) + 1);
      affectedPages.add(output);
      findings.push(`${output}: [${category}] ${message}`);
    };
    const nodes = [];
    scriptCount += scripts.length;
    if (scripts.length) pagesWithScripts++;
    for (const [index, script] of scripts.entries()) {
      const at = `JSON-LD block ${index + 1}`;
      let node;
      try {
        node = JSON.parse(script);
      } catch (error) {
        report('invalid-json', `${at}: ${error.message}`);
        continue;
      }
      if (!isRecord(node)) {
        report('invalid-root', `${at} must contain a schema object`);
        continue;
      }
      nodes.push(node);
      const type = typeof node['@type'] === 'string' ? node['@type'] : '(invalid)';
      rootTypes.set(type, (rootTypes.get(type) ?? 0) + 1);
      if (node['@context'] !== schemaContext) report('invalid-context', `${at}.@context must be ${schemaContext}`);
      if (type !== 'BreadcrumbList') {
        if (type !== expected.type) report('unexpected-page-type', `${at} has unexpected @type ${type}`);
        if (node.url !== pageUrl) report('page-url-mismatch', `${at}.url must be ${pageUrl}`);
        if (!isText(node.name ?? node.headline)) report('missing-name', `${at} needs a name or headline`);
      }
      validateNode(node, at, pageUrl, links, report);
    }

    const primary = nodes.filter((node) => node['@type'] === expected.type);
    if (expected.type && primary.length !== 1) {
      report('page-schema-count', `expected one ${expected.type} schema, found ${primary.length}`);
    }
    for (const field of ['mainEntity', 'mentions']) {
      if (expected[field] && primary[0]?.[field]?.['@type'] !== expected[field]) {
        report('missing-entity', `${expected.type}.${field} must be a ${expected[field]}`);
      }
    }
    const breadcrumbs = nodes.filter((node) => node['@type'] === 'BreadcrumbList');
    if (breadcrumbs.length !== Number(Boolean(expected.breadcrumb))) {
      report('breadcrumb-count', `expected ${Number(Boolean(expected.breadcrumb))} BreadcrumbList, found ${breadcrumbs.length}`);
    }
    if (breadcrumbs.length && expected.breadcrumb) {
      const items = breadcrumbs[0].itemListElement;
      if (Array.isArray(items) && (items.at(-2)?.item !== new URL(expected.breadcrumb, siteOrigin).href || items.at(-1)?.item !== pageUrl)) {
        report('breadcrumb-route', 'breadcrumb must end with the section and current page URLs');
      }
    }
  }

  console.log(`JSON-LD: ${pages.length} HTML files, ${pagesWithScripts} with markup, ${scriptCount} blocks, ${findings.length} errors across ${affectedPages.size} files.`);
  console.log('JSON-LD root types:', Object.fromEntries(rootTypes));
  if (counts.size) console.log('JSON-LD findings:', Object.fromEntries(counts));
  return findings;
}

const expectedPages = [
  'index.html',
  '404.html',
  'guide/index.html',
  'games/index.html',
  'providers/index.html',
  'tools/index.html',
  'slots/index.html',
  'fishing-games/index.html',
  'search/index.html',
  'compare/index.html',
  'sitemap.xml',
  'robots.txt',
  '_headers',
];
const expectedMedia = [
  'assets/games/cash-crew.jpg', 'assets/games/chaos-crew.jpg', 'assets/games/hand-of-anubis.jpg',
  'assets/games/fish-tales-double-catch-max-scatter.png', 'assets/games/fortune-paw.png', 'assets/games/greedy-for-gold-hold-and-win.png',
  'assets/games/ragnarok-gold.jpg', 'assets/games/shadow-of-dominion.jpg', 'assets/games/wildhalla.jpg',
  'assets/games/storm-of-seth-2-awakening.webp', 'assets/games/storm-of-seth.webp', 'assets/games/sun-wu-kong.webp',
  'assets/games/fortune-rabbit.png', 'assets/games/dead-or-alive-2.jpg', 'assets/games/temple-tumble.png', 'assets/games/the-great-pigsby-megaways.png',
  'assets/providers/atg-games.png', 'assets/providers/booming-games.svg', 'assets/providers/hacksaw-gaming.png', 'assets/providers/slotmill.png',
  'assets/providers/relax-gaming.svg',
];

const failures = [];

for (const path of expectedPages) {
  try {
    await stat(new URL(path, root));
  } catch {
    failures.push(`Missing build output: ${path}`);
  }
}
for (const path of expectedMedia) {
  try {
    await stat(new URL(path, root));
  } catch {
    failures.push(`Missing media output: ${path}`);
  }
}

const home = await readFile(new URL('index.html', root), 'utf8');
const sitemap = await readFile(new URL('sitemap.xml', root), 'utf8');
const robots = await readFile(new URL('robots.txt', root), 'utf8');
const headers = await readFile(new URL('_headers', root), 'utf8');
const slots = await readFile(new URL('slots/index.html', root), 'utf8');
const fishing = await readFile(new URL('fishing-games/index.html', root), 'utf8');
const tools = await readFile(new URL('tools/index.html', root), 'utf8');
const guides = await readFile(new URL('guide/index.html', root), 'utf8');
const compare = await readFile(new URL('compare/index.html', root), 'utf8');
const gameLibrary = await readFile(new URL('games/index.html', root), 'utf8');
const search = await readFile(new URL('search/index.html', root), 'utf8');
const middleware = await readFile(new URL('../functions/_middleware.js', import.meta.url), 'utf8');
const approvedHomeTitle = '老虎機電子遊戲資料庫｜RTP、波動度、玩法與遊戲廠商｜Slot Hub';
const approvedHomeDescription = 'Slot Hub 是老虎機電子遊戲資料庫，整理遊戲廠商、玩法、RTP、波動度、最高倍數、版本與資料來源；並收錄吃角子老虎機、角子機及拉霸機等相關名稱，可用時提供官方 Demo／試玩入口，以及搜尋、篩選與比較功能。';

const checks = [
  [home.includes('content="noindex,nofollow"'), 'Homepage meta robots is not noindex,nofollow'],
  [!home.includes('rel="canonical"'), 'Preview must omit canonical'],
  [home.includes(`<title>${approvedHomeTitle}</title>`), 'Homepage approved title has drifted'],
  [home.includes(`<meta name="description" content="${approvedHomeDescription}">`), 'Homepage approved meta description has drifted'],
  [home.includes('property="og:title"'), 'Open Graph title is missing'],
  [(home.match(/data-home-intent-route=/g) ?? []).length === 4, 'Homepage must expose all four find-game intents'],
  [home.includes('<span class="keep">老虎機。</span>'), 'Homepage approved H1 must keep 老虎機 together'],
  [home.includes('data-home-beginner-guide') && home.includes('/guide/slot-beginners-guide/'), 'Homepage beginner entry is missing'],
  [!home.includes('data-guide-reading-summary="home"') && !home.includes('filter-console-v2'), 'Homepage must not duplicate the Guide library or full Explorer'],
  [!sitemap.includes('<url><loc>'), 'Preview sitemap must not publish formal URLs'],
  [robots.includes('Allow: /') && !robots.includes('Disallow: /'), 'robots.txt must allow crawling for noindex discovery'],
  [!headers.includes('X-Robots-Tag'), 'Static headers must not apply a production-wide noindex'],
  [middleware.includes("hostname.endsWith('.pages.dev')") && middleware.includes("'noindex, nofollow'"), 'Cloudflare Preview X-Robots-Tag safeguard is missing'],
  [slots.includes('先分清主要賠付方式') && slots.includes('再看功能如何改變過程') && slots.includes('資料數字要連同基準一起讀'), 'Slot Hub v3 content sections are incomplete'],
  [!slots.includes('filter-console-v2') && !slots.includes('EDITOR\'S SELECTION') && !slots.includes('SLOT PROVIDERS'), 'Slot Hub must not duplicate the full Explorer, editorial list or Provider index'],
  [(slots.match(/href="\/games\/\?mechanism=/g) ?? []).length === 5, 'Slot Hub must expose five exact mechanism Explorer links'],
  [slots.includes('/guide/slot-beginners-guide/') && slots.includes('/guide/slot-hub-data-methodology/'), 'Slot Hub permanent Guide entries are incomplete'],
  [fishing.includes('和老虎機有什麼不同') && fishing.includes('捕魚機入門'), 'Fishing Hub content is incomplete'],
  [tools.includes('全站搜尋') && tools.includes('完整遊戲篩選') && tools.includes('比較遊戲'), 'Tool index is incomplete'],
  [!tools.includes('從查找，到看懂差異') && !tools.includes('data-guided-explorer-pilot'), 'Tools must not duplicate a workflow or guided Explorer'],
  [search.includes('用文字線索找遊戲') && search.includes('其他找遊戲入口'), 'Search task framing or no-query paths are incomplete'],
  [search.includes('href="/games/"') && search.includes('href="/providers/"') && search.includes('href="/slots/"') && search.includes('href="/guide/"'), 'Search ordinary fallback entries are incomplete'],
  [home.includes('href="/tools/"') && home.includes('href="/guide/slot-beginners-guide/"'), 'Footer secondary entries are incomplete'],
  [guides.includes('新手入門') && guides.includes('遊戲機制') && guides.includes('捕魚機教學'), 'Guide topics are incomplete'],
  [!compare.includes('先選擇兩至三款遊戲'), 'Compare page must not server-render the transient empty state'],
  [compare.includes('比較工具需要 JavaScript') && compare.includes('href="/games/"'), 'Compare no-JavaScript fallback is missing'],
  [gameLibrary.includes('data-guided-explorer-pilot') && gameLibrary.includes('id="full-explorer"'), 'Games must expose guided and full Explorer modes on one owner page'],
  [gameLibrary.includes('id="game-results"'), 'Games result landing is missing'],
  [(gameLibrary.match(/href="\/games\/\?mechanism=/g) ?? []).length >= 5, 'Games no-JavaScript mechanism links are missing'],
];

for (const [passed, message] of checks) {
  if (!passed) failures.push(message);
}

const jsonLdFailures = await verifyStructuredData();
failures.push(...jsonLdFailures.slice(0, 20));
if (jsonLdFailures.length > 20) {
  failures.push(`${jsonLdFailures.length - 20} more JSON-LD errors (see category totals above)`);
}

if (failures.length) {
  console.error(failures.map((item) => `FAIL: ${item}`).join('\n'));
  process.exit(1);
}

await verifyGameLibrary();
console.log(`PASS: ${expectedPages.length} outputs, ${expectedMedia.length} media files and ${checks.length} safeguards verified.`);
