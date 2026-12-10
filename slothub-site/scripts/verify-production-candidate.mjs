import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { XMLParser, XMLValidator } from 'fast-xml-parser';
import { ELEMENT_NODE, parse as parseHtml, walkSync } from 'ultrahtml';
import { parse as parseYaml } from 'yaml';

const siteRoot = fileURLToPath(new URL('../', import.meta.url));
const dist = join(siteRoot, 'dist');
const origin = 'https://www.slothub.com.tw';
const sitemapUrl = origin + '/sitemap.xml';
const sitemapNamespace = 'http://www.sitemaps.org/schemas/sitemap/0.9';
const noindexPages = new Map([
  ['/404', 'noindex,nofollow'],
  ['/compare/', 'noindex,follow'],
  ['/search/', 'noindex,follow'],
]);
const collectionRoutes = { games: 'games', providers: 'providers', guides: 'guide' };
const migratedGuideSlugs = [
  'slot-screen-beginners-guide',
  'slot-rng-explained',
  'slot-near-miss-explained',
  'slot-hold-and-win-explained',
  'slot-jackpot-explained',
  'slot-chasing-losses',
  'slot-gambling-harm-signs',
  'slot-gamble-feature-explained',
  'slot-demo-vs-real-money',
];

const absoluteSiteUrls = /(?:https?:)?\/\/(?:www\.)?slothub\.com\.tw(?=[:/\s"'<>?#]|$)|(?:https?:)?\/\/(?:[\w-]+\.)*(?:(?:slothub-4cu|slot-hub)\.pages\.dev|wixsite\.com)(?=[:/\s"'<>?#]|$)/gi;
const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '',
  parseTagValue: false,
  isArray: (name) => name === 'url' || name === 'xhtml:link',
});

function blocksSiteForDefaultCrawler(robots) {
  const defaultRules = [];
  let agents = [];
  let hasRules = false;
  for (const line of robots.split(/\r?\n/)) {
    const [, directive, value] = /^\s*([\w-]+)\s*:\s*([^#]*)/u.exec(line) ?? [];
    const rule = directive?.toLowerCase();
    if (rule === 'user-agent') {
      if (hasRules) agents = [];
      agents.push(value.trim());
      hasRules = false;
    } else if (rule === 'allow' || rule === 'disallow') {
      hasRules = true;
      if (agents.includes('*') && /^\/\**$/u.test(value.trim())) defaultRules.push(rule);
    }
  }
  return defaultRules.includes('disallow') && !defaultRules.includes('allow');
}

async function listFiles(directory) {
  const entries = await readdir(directory, { recursive: true, withFileTypes: true });
  return entries.filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name));
}

async function readCollections() {
  const entries = new Map();
  const counts = {};
  for (const [collection, route] of Object.entries(collectionRoutes)) {
    const directory = join(siteRoot, 'src', 'content', collection);
    const files = (await listFiles(directory)).filter((file) => file.endsWith('.md'));
    counts[collection] = { published: 0, draft: 0, other: 0 };
    for (const file of files) {
      const source = await readFile(file, 'utf8');
      const frontmatter = source.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)?.[1];
      assert.ok(frontmatter, file + ': missing frontmatter');
      const data = parseYaml(frontmatter);
      const slug = data.slug ?? relative(directory, file).slice(0, -3);
      assert.match(slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/, file + ': invalid route slug');
      const url = origin + '/' + route + '/' + slug + '/';
      assert.ok(!entries.has(url), 'Duplicate collection URL: ' + url);
      const status = data.status ?? (collection === 'providers' ? 'candidate' : 'draft');
      const count = status === 'published' || status === 'draft' ? status : 'other';
      counts[collection][count]++;
      entries.set(url, {
        status,
        lastmod: status === 'published' ? new Date(data.updatedAt).toISOString().slice(0, 10) : null,
      });
    }
  }
  assert.ok(counts.guides.published >= 23, 'Production candidate must retain the approved published Guides');
  for (const slug of migratedGuideSlugs) {
    assert.equal(entries.get(origin + '/guide/' + slug + '/')?.status, 'published', slug + ': approved migrated Guide missing');
  }
  return { entries, counts };
}

function readPage(html) {
  const page = { canonicals: [], robots: [], alternateLinks: [], insecureResources: [] };
  walkSync(parseHtml(html), ({ type, name, attributes, parent }) => {
    if (type !== ELEMENT_NODE) return;
    const rel = (attributes.rel ?? '').toLowerCase().split(/\s+/);
    if (name === 'link' && rel.includes('canonical')) {
      page.canonicals.push({ href: attributes.href, inHead: parent?.name === 'head' });
    }
    if (name === 'link' && 'hreflang' in attributes) {
      page.alternateLinks.push({ ...attributes, valid: rel.includes('alternate') && parent?.name === 'head' });
    }
    if (name === 'meta' && attributes.name?.toLowerCase() === 'robots') {
      page.robots.push(...(attributes.content ?? '').toLowerCase().split(/\s*,\s*/));
    }
    const resource = name === 'link' && rel.some((value) => ['stylesheet', 'icon', 'preload', 'modulepreload'].includes(value))
      ? attributes.href
      : attributes.src ?? (name === 'video' ? attributes.poster : undefined);
    if (resource && /^http:\/\//i.test(resource)) page.insecureResources.push(resource);
  });
  return page;
}

function alternates(links, url, pages, record) {
  const targets = new Map();
  for (const { hreflang, href, valid } of links) {
    const lang = hreflang?.toLowerCase();
    let languageValid = lang === 'x-default';
    try {
      languageValid ||= Boolean(lang && Intl.getCanonicalLocales(lang).length);
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
    }
    if (!valid || !languageValid || targets.has(lang) || !pages.has(href) || pages.get(href).noindex) {
      record('invalidHreflang', url + ' -> ' + hreflang + ' ' + href);
      continue;
    }
    targets.set(lang, href);
  }
  return targets;
}

function sameAlternates(left, right) {
  return left.size === right.size && [...left].every(([lang, href]) => right.get(lang) === href);
}

async function verifySite(directory, production, { entries, counts }) {
  const findings = Object.fromEntries([
    'robotsSitemap', 'sitemapFiles', 'invalidXml', 'missingPublished', 'missingStatic',
    'draftInSitemap', 'nonpublishedInSitemap', 'draftBuilt', 'nonpublishedBuilt', 'unexpectedSitemap',
    'duplicateSitemap', 'sitemapWithoutPage', 'invalidSitemapPath', 'noindexInSitemap', 'missingLastmod',
    'wrongLastmod', 'unexpectedLastmod', 'canonicalCount', 'canonicalUrl', 'canonicalWithoutPage',
    'robotsPolicy', 'robotsDisallowsSite', 'insecureSiteUrls', 'legacySiteUrls', 'insecureResources', 'invalidHreflang',
    'hreflangMismatch',
  ].map((key) => [key, 0]));
  const examples = [];
  const record = (key, value) => {
    if (++findings[key] <= 4) examples.push(key + ': ' + value);
  };

  function checkSiteUrls(source, label) {
    for (const [prefix] of source.matchAll(absoluteSiteUrls)) {
      const host = prefix.split('//')[1].toLowerCase();
      if (host !== 'www.slothub.com.tw') {
        record('legacySiteUrls', label + ' -> ' + prefix);
      }
      if (host.endsWith('slothub.com.tw') && !prefix.startsWith('https://')) {
        record('insecureSiteUrls', label + ' -> ' + prefix);
      }
    }
  }

  const files = await listFiles(directory);
  const pages = new Map();
  let canonicalTags = 0;
  let htmlAlternates = 0;
  for (const file of files.filter((path) => path.endsWith('.html'))) {
    const output = relative(directory, file).split(sep).join('/');
    // Cloudflare Pages serves the error template at /404 and redirects /404.html and /404/ there.
    const path = output === '404.html' ? '/404' : '/' + output.replace(/(^|\/)index\.html$/, '$1');
    const url = origin + path;
    const html = await readFile(file, 'utf8');
    const page = readPage(html);
    page.noindex = page.robots.includes('noindex');
    pages.set(url, page);
    canonicalTags += page.canonicals.length;
    htmlAlternates += page.alternateLinks.length;
    if (page.canonicals.length !== Number(production)) record('canonicalCount', url + ' has ' + page.canonicals.length);
    for (const { href, inHead } of page.canonicals) {
      if (!inHead || href !== url) record('canonicalUrl', url + ' -> ' + href);
    }

    const expectedRobots = production ? (noindexPages.get(path) ?? 'index,follow') : 'noindex,nofollow';
    if (page.robots.join(',') !== expectedRobots) record('robotsPolicy', url);
    for (const resource of page.insecureResources) record('insecureResources', url + ' -> ' + resource);
    checkSiteUrls(html, url);
  }
  for (const [url, page] of pages) {
    for (const { href } of page.canonicals) {
      if (!pages.has(href)) record('canonicalWithoutPage', url + ' -> ' + href);
    }
  }

  const robots = await readFile(join(directory, 'robots.txt'), 'utf8');
  const directives = [...robots.matchAll(/^\s*Sitemap:[^\S\r\n]*([^\r\n#]+)/gim)].map((match) => match[1].trim());
  if (directives.length !== 1 || directives[0] !== sitemapUrl) record('robotsSitemap', JSON.stringify(directives));
  if (blocksSiteForDefaultCrawler(robots)) record('robotsDisallowsSite', 'User-agent: * is blocked from crawling the site');
  checkSiteUrls(robots, 'robots.txt');
  const sitemapFiles = files.filter((file) => /^sitemap.*\.xml$/i.test(relative(directory, file)));
  if (sitemapFiles.length !== 1 || sitemapFiles[0] !== join(directory, 'sitemap.xml')) {
    record('sitemapFiles', sitemapFiles.map((file) => relative(directory, file)).join(', '));
  }

  const sitemap = await readFile(join(directory, 'sitemap.xml'), 'utf8');
  checkSiteUrls(sitemap, 'sitemap.xml');
  const validity = XMLValidator.validate(sitemap);
  const urlset = validity === true ? xmlParser.parse(sitemap).urlset : undefined;
  if (urlset?.xmlns !== sitemapNamespace) record('invalidXml', 'Expected a valid sitemap urlset');
  const rows = urlset?.url ?? [];
  const expected = new Map();
  for (const [url, entry] of entries) {
    if (entry.status === 'published') {
      if (production) expected.set(url, entry.lastmod);
    } else if (pages.has(url)) {
      record(entry.status === 'draft' ? 'draftBuilt' : 'nonpublishedBuilt', url);
    }
  }
  if (production) {
    const detailPath = /^\/(?:games|providers|guide)\/[^/]+\/$/;
    for (const url of pages.keys()) {
      const { pathname } = new URL(url);
      if (!noindexPages.has(pathname) && !detailPath.test(pathname)) expected.set(url, null);
    }
  }

  const seen = new Set();
  const xmlAlternates = new Map();
  let xmlAlternateCount = 0;
  let matchingLastmod = 0;
  for (const row of rows) {
    const { loc, lastmod } = row;
    const links = row['xhtml:link'] ?? [];
    xmlAlternateCount += links.length;
    if (links.length) {
      const valid = urlset['xmlns:xhtml'] === 'http://www.w3.org/1999/xhtml';
      xmlAlternates.set(loc, alternates(links.map((link) => ({ ...link, valid: valid && link.rel === 'alternate' })), loc, pages, record));
    }
    if (seen.has(loc)) record('duplicateSitemap', loc);
    seen.add(loc);
    const parsed = typeof loc === 'string' ? URL.parse(loc) : null;
    if (!parsed || parsed.href !== loc || parsed.origin !== origin || !loc.endsWith('/') || parsed.search || parsed.hash) {
      record('invalidSitemapPath', loc);
    }
    if (!pages.has(loc)) record('sitemapWithoutPage', loc);
    if (pages.get(loc)?.noindex) record('noindexInSitemap', loc);
    const entry = entries.get(loc);
    if (entry && entry.status !== 'published') {
      record(entry.status === 'draft' ? 'draftInSitemap' : 'nonpublishedInSitemap', loc);
    } else if (!expected.has(loc)) {
      record('unexpectedSitemap', loc);
    }

    const date = expected.get(loc);
    if (date) {
      if (lastmod === undefined) record('missingLastmod', loc + ': expected ' + date);
      else if (lastmod !== date) record('wrongLastmod', loc + ': ' + lastmod + ' vs ' + date);
      else matchingLastmod++;
    } else if (lastmod !== undefined) {
      record('unexpectedLastmod', loc);
    }
  }
  for (const [url, date] of expected) {
    if (!seen.has(url)) record(date ? 'missingPublished' : 'missingStatic', url);
  }

  const clusters = new Map();
  for (const [url, page] of pages) {
    const xmlLinks = xmlAlternates.get(url);
    const htmlLinks = alternates(page.alternateLinks, url, pages, record);
    if (xmlLinks && htmlLinks.size && !sameAlternates(xmlLinks, htmlLinks)) record('hreflangMismatch', url);
    if (htmlLinks.size || xmlLinks?.size) clusters.set(url, htmlLinks.size ? htmlLinks : xmlLinks);
  }
  for (const [url, cluster] of clusters) {
    if (!production || pages.get(url).noindex || ![...cluster.values()].includes(url)
      || [...cluster.values()].some((target) => !clusters.has(target) || !sameAlternates(cluster, clusters.get(target)))) {
      record('hreflangMismatch', url + ': expected a reciprocal cluster with a self-reference on indexable pages');
    }
  }

  const [headers, rss] = await Promise.all([
    readFile(join(directory, '_headers'), 'utf8'),
    readFile(join(directory, 'rss.xml'), 'utf8'),
  ]);
  assert.ok(!headers.includes('X-Robots-Tag'), 'Static production headers must not contain a global noindex');
  checkSiteUrls(rss, 'rss.xml');
  console.log(JSON.stringify({
    environment: production ? 'production' : 'preview',
    collections: counts,
    pages: pages.size,
    canonicalTags,
    sitemapFiles: sitemapFiles.length,
    sitemapUrls: rows.length,
    uniqueSitemapUrls: seen.size,
    sitemapCollectionUrls: Object.fromEntries(Object.entries(collectionRoutes).map(([key, route]) => [
      key, [...seen].filter((url) => typeof url === 'string' && url.startsWith(origin + '/' + route + '/') && url !== origin + '/' + route + '/').length,
    ])),
    sitemapExpected: expected.size,
    matchingLastmod,
    htmlAlternates,
    xmlAlternates: xmlAlternateCount,
    findings,
  }, null, 2));
  assert.deepEqual(examples, [], 'Sitemap, robots, canonical and hreflang verification failed');
}

const collections = await readCollections();
if (process.argv.includes('--with-preview')) {
  await verifySite(dist, false, collections);
  const buildDir = join(siteRoot, '.astro');
  await mkdir(buildDir, { recursive: true });
  const productionDist = await mkdtemp(join(buildDir, 'verify-production-'));
  try {
    const astro = fileURLToPath(import.meta.resolve('astro/package.json'));
    const { bin } = JSON.parse(await readFile(astro, 'utf8'));
    const result = spawnSync(process.execPath, [join(astro, '..', bin.astro), 'build', '--outDir', productionDist, '--silent'], {
      cwd: siteRoot,
      env: { ...process.env, PUBLIC_SITE_ENV: 'production' },
      stdio: 'inherit',
    });
    if (result.error) throw result.error;
    assert.equal(result.status, 0, 'Production audit build failed');
    await verifySite(productionDist, true, collections);
  } finally {
    await rm(productionDist, { recursive: true, force: true });
  }
} else {
  await verifySite(dist, true, collections);
}
console.log('PASS: sitemap, robots, canonical and hreflang verified.');
