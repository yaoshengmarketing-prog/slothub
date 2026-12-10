import { mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join, posix, relative } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { createSatteriMarkdownProcessor } from '@astrojs/markdown-satteri';
import { decodeXML } from 'entities';
import { parse as parseHtml, parseFragment } from 'parse5';
import { parse as parseYaml } from 'yaml';
import { findUnqualifiedOutboundLinks, isSiteHost } from './outbound-links.mjs';

const distDir = fileURLToPath(new URL('../dist/', import.meta.url));
const contentDir = fileURLToPath(new URL('../src/content/', import.meta.url));
const cacheDir = fileURLToPath(new URL('../.astro/', import.meta.url));
const cacheFile = join(cacheDir, 'link-check-cache-v1.json');
const site = 'https://www.slothub.com.tw/';
const concurrency = 8;
const timeout = 15_000;
const cacheLifetime = 24 * 60 * 60 * 1000;
const userAgent = 'SlotHub Link Checker/1.0 (+https://www.slothub.com.tw/)';
const redirectStatuses = new Set([301, 302, 303, 307, 308]);
const webProtocols = new Set(['http:', 'https:']);

// Existing records can predate the current source policy. Do not request
// restricted destinations, even when an otherwise permitted URL redirects there.
const excludedHosts = [
  'slot-demo' + '.tw', 'kertn.net', 'pragmaticplay.fun', 'stake.com', 'stake.us',
  'roobet.com', 'bc.game', 'rollbit.com', 'shuffle.com', 'duelbits.com', 'gamdom.com', 'bitstarz.com',
  'bet365.com', 'bet365.it', 'betway.com', '888casino.com', 'unibet.com', 'leovegas.com',
  'caesarspalaceonline.com', 'caesars.com', 'olybet.dev', 'livebet.com', 'retrobet.com', 'yesplay.bet',
  'myfavoritecasinogames.com', 'keytocasinos.com', 'olbg.com', 'aboutslots.com',
  'play.hotrisegames.com', 'videoslot.com',
  'colorful-play.com', 'daedalusprovider.com', 'terminalgames-stake.com', 'incredible-gaming.com',
  'affiliate.engine.io',
];
const excludedHostPattern = new RegExp(['rg' + 'slot', 'rg' + 'go'].join('|'), 'i');

function blockedDestination(url) {
  const host = url.hostname.replace(/\.$/, '');
  return !webProtocols.has(url.protocol) || url.username || url.password ||
    excludedHostPattern.test(host) ||
    excludedHosts.some((domain) => host === domain || host.endsWith('.' + domain));
}

function* walk(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) yield* walk(path);
    if (entry.isFile()) yield path;
  }
}

function slashPath(base, file) {
  return relative(base, file).replaceAll('\\', '/');
}

function resolveUrl(value, base) {
  try {
    return new URL(value, base);
  } catch {
    return null;
  }
}

function* elements(node) {
  if (node.attrs) yield node;
  for (const child of node.childNodes ?? []) yield* elements(child);
  if (node.content) yield* elements(node.content);
}

function* srcsetUrls(value) {
  // A comma inside a URL (including a data URL) is valid. Candidate descriptors
  // and any comma after them do not form part of the URL.
  let rest = value;
  while ((rest = rest.replace(/^[,\s]+/, ''))) {
    const url = rest.match(/^\S+/)[0];
    yield url.replace(/,+$/, '');
    rest = rest.slice(url.length);
    if (!url.endsWith(',')) {
      const next = rest.indexOf(',');
      rest = next < 0 ? '' : rest.slice(next + 1);
    }
  }
}

function* cssUrls(css) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const match of text.matchAll(/\burl\(\s*(?:"([^"]*)"|'([^']*)'|([^)'"\s]+))\s*\)|@import\s+(?:"([^"]*)"|'([^']*)')/gi)) {
    yield match.slice(1).find((value) => value !== undefined);
  }
}

const urlAttributes = new Set(['href', 'src', 'poster', 'action', 'formaction', 'cite', 'longdesc']);
const metadataUrls = /^(?:og:(?:url|image|video|audio)(?::(?:url|secure_url))?|twitter:(?:url|image|player)(?::src)?)$/i;

function* htmlUrls(nodes) {
  for (const node of nodes) {
    for (const { name, value } of node.attrs) {
      if (urlAttributes.has(name) && node.tagName !== 'base') yield value;
      if (name === 'data' && node.tagName === 'object') yield value;
      if (name === 'srcset' || name === 'imagesrcset') yield* srcsetUrls(value);
      if (name === 'style') yield* cssUrls(value);
    }
    if (node.tagName === 'style') yield* cssUrls(node.childNodes[0]?.value ?? '');
    if (node.tagName === 'meta') {
      const attrs = Object.fromEntries(node.attrs.map(({ name, value }) => [name, value]));
      if (attrs.content && metadataUrls.test(attrs.property ?? attrs.name)) yield attrs.content;
    }
  }
}

function* xmlUrls(xml) {
  for (const [, value] of xml.matchAll(/<(?:loc|link)>\s*([^<]+?)\s*<\/(?:loc|link)>/gi)) {
    yield decodeXML(value);
  }
  for (const [, , value] of xml.matchAll(/<(?:[\w-]+:)?(?:link|enclosure|content)\b[^>]*?\s(?:href|url|src)=(["'])(.*?)\1/gi)) {
    yield decodeXML(value);
  }
}

function builtTargetExists(url, files) {
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname).slice(1);
  } catch {
    return false;
  }
  const index = pathname.endsWith('/') || !pathname ? pathname + 'index.html' : pathname + '/index.html';
  return files.has(pathname) || files.has(index) ||
    (!pathname.endsWith('/') && !posix.extname(pathname) && files.has(pathname + '.html'));
}

function checkDist() {
  const files = new Set([...walk(distDir)].map((file) => slashPath(distDir, file)));
  const missing = new Map();
  const nofollow = new Map();
  let references = 0;
  let htmlFiles = 0;
  for (const file of files) {
    const extension = posix.extname(file).toLowerCase();
    if (!['.html', '.svg', '.css', '.xml'].includes(extension)) continue;
    const text = readFileSync(join(distDir, file), 'utf8');
    const route = file === 'index.html' || file.endsWith('/index.html') ? file.slice(0, -'index.html'.length) : file;
    let base = new URL(route.split('/').map(encodeURIComponent).join('/'), site);
    let urls;
    if (extension === '.html' || extension === '.svg') {
      const nodes = [...elements(parseHtml(text, { scriptingEnabled: false }))];
      const baseHref = nodes.find((node) => node.tagName === 'base')?.attrs.find(({ name }) => name === 'href');
      if (baseHref) base = resolveUrl(baseHref.value, base) ?? base;
      urls = htmlUrls(nodes);
      if (extension === '.html') {
        htmlFiles += 1;
        for (const anchor of findUnqualifiedOutboundLinks(text)) {
          addReference(nofollow, anchor.slice(0, 240), file);
        }
      }
    } else {
      urls = extension === '.css' ? cssUrls(text) : xmlUrls(text);
    }

    for (const value of urls) {
      const url = resolveUrl(value, base);
      if (!url || !webProtocols.has(url.protocol) || !isSiteHost(url.hostname)) continue;
      references += 1;
      if (!builtTargetExists(url, files)) addReference(missing, value, file);
    }
  }
  if (!htmlFiles) throw new Error('No built HTML files in dist. Run npm run build first.');
  return { htmlFiles, references, missing, nofollow };
}

function addReference(targets, target, reference) {
  if (!targets.has(target)) targets.set(target, []);
  targets.get(target).push(reference);
}

function sourceUrls(data) {
  return [
    ['source.url', data.source?.url],
    ...(data.sources ?? []).map(({ url }, index) => ['sources[' + index + '].url', url]),
    ['demo.url', data.demo?.url],
    ['officialUrl', data.officialUrl],
    ['image.sourceUrl', data.image?.sourceUrl],
    ['logo.sourceUrl', data.logo?.sourceUrl],
  ];
}

async function collectExternal() {
  const markdown = await createSatteriMarkdownProcessor({ syntaxHighlight: false });
  const external = new Map();
  for (const collection of ['games', 'providers']) {
    for (const file of walk(join(contentDir, collection))) {
      if (!/\.mdx?$/i.test(file)) continue;
      const name = slashPath(contentDir, file);
      const text = readFileSync(file, 'utf8');
      const frontmatter = text.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/);
      if (!frontmatter) throw new Error(name + ': missing YAML frontmatter');
      const sources = sourceUrls(parseYaml(frontmatter[1]));
      const body = text.slice(frontmatter[0].length).trim();
      if (body) {
        const { code } = await markdown.render(body);
        for (const url of htmlUrls(elements(parseFragment(code)))) sources.push(['body', url]);
      }
      for (const [field, value] of sources) {
        if (typeof value !== 'string' || !value) continue;
        const url = resolveUrl(value, site);
        if (!url || !webProtocols.has(url.protocol) || isSiteHost(url.hostname)) continue;
        url.hash = '';
        addReference(external, url.href, name + ' ' + field);
      }
    }
  }
  return external;
}

function readCache() {
  try {
    const entries = Object.entries(JSON.parse(readFileSync(cacheFile, 'utf8')));
    return new Map(entries.filter(([, result]) => result.checkedAt > Date.now() - cacheLifetime));
  } catch (error) {
    if (error.code !== 'ENOENT' && !(error instanceof SyntaxError)) throw error;
    return new Map();
  }
}

function saveCache(cache) {
  mkdirSync(cacheDir, { recursive: true });
  const temporary = cacheFile + '.' + process.pid + '.tmp';
  writeFileSync(temporary, JSON.stringify(Object.fromEntries(cache)));
  renameSync(temporary, cacheFile);
}

async function requestUrl(start, method) {
  let url = new URL(start);
  const signal = AbortSignal.timeout(timeout);
  for (let hop = 0; hop <= 10; hop += 1) {
    if (blockedDestination(url)) {
      return { status: hop ? 'redirect blocked by source policy' : 'excluded by source policy', method };
    }
    try {
      const response = await fetch(url, {
        method, signal, redirect: 'manual', headers: { 'User-Agent': userAgent },
      });
      const location = response.headers.get('location');
      await response.body?.cancel();
      if (redirectStatuses.has(response.status) && location) {
        const target = resolveUrl(location, url);
        if (!target) return { status: 'invalid redirect', method };
        url = target;
        continue;
      }
      return { status: 'HTTP ' + response.status, ok: response.ok, finalUrl: url.href, method };
    } catch (error) {
      const code = error.cause?.code;
      const status = signal.aborted || code?.includes('TIMEOUT') ? 'timeout' : 'network error' + (code ? ' (' + code + ')' : '');
      return { status, method };
    }
  }
  return { status: 'too many redirects', method };
}

async function checkExternalUrl(url) {
  const head = await requestUrl(url, 'HEAD');
  const result = head.ok || head.status.endsWith('source policy') ? head : await requestUrl(url, 'GET');
  return { ...result, checkedAt: Date.now() };
}

function groupByHost(urls) {
  const hosts = new Map();
  for (const url of urls) addReference(hosts, new URL(url).hostname, url);
  return [...hosts.values()].map((urls) => ({ urls: urls.reverse(), active: 0 }));
}

function printReferences(targets, redact = false) {
  for (const [target, refs] of targets) {
    const label = redact ? '[restricted destination]' : target;
    console.log('- ' + label + ' (' + refs.length + '): ' + [...new Set(refs)].join(', '));
  }
}

function countReferences(targets) {
  return [...targets.values()].reduce((count, refs) => count + refs.length, 0);
}

async function checkExternal(external) {
  const cache = readCache();
  let excluded = 0;
  // Reapply the current policy even if a prior run cached an HTTP result.
  for (const url of external.keys()) {
    if (blockedDestination(new URL(url))) {
      cache.set(url, { status: 'excluded by source policy', checkedAt: Date.now() });
      excluded += 1;
    }
  }
  const pending = [...external.keys()].filter((url) => !cache.has(url));
  const hosts = groupByHost(pending);
  const cached = external.size - pending.length - excluded;
  console.log('External links: ' + external.size + ' unique, ' + pending.length + ' to request');
  let completed = 0;
  await Promise.all(Array.from({ length: Math.min(concurrency, pending.length) }, async () => {
    while (hosts.length) {
      // Rotate hosts and give each at most two active URL checks.
      const index = hosts.findIndex((host) => host.active < 2);
      if (index < 0) return;
      const [host] = hosts.splice(index, 1);
      const url = host.urls.pop();
      if (host.urls.length) hosts.push(host);
      host.active += 1;
      cache.set(url, await checkExternalUrl(url));
      completed += 1;
      if (completed % 256 === 0) {
        saveCache(cache);
        console.log('External progress: ' + completed + '/' + pending.length);
      }
      if (host.urls.length) await pause(200);
      host.active -= 1;
    }
  }));
  if (pending.length || excluded) saveCache(cache);
  const groups = new Map();
  let ok = 0;
  let okReferences = 0;
  for (const [url, references] of external) {
    const result = cache.get(url);
    if (result.ok) {
      ok += 1;
      okReferences += references.length;
      continue;
    }
    if (!groups.has(result.status)) groups.set(result.status, new Map());
    groups.get(result.status).set(url, references);
  }
  for (const [status, targets] of [...groups].sort(([a], [b]) => a.localeCompare(b))) {
    console.log('\n' + status + ' (' + targets.size + ' URLs, ' + countReferences(targets) + ' references)');
    printReferences(targets, status === 'excluded by source policy');
  }
  console.log('\nExternal status totals (unique URLs / references):');
  console.log('- HTTP 2xx: ' + ok + ' / ' + okReferences);
  for (const [status, targets] of [...groups].sort(([a], [b]) => a.localeCompare(b))) {
    console.log('- ' + status + ': ' + targets.size + ' / ' + countReferences(targets));
  }
  console.log('External link check: ' + (ok === external.size ? 'PASS' : 'FAIL') + ' (' +
    ok + '/' + external.size + ' unique URLs OK, ' + countReferences(external) + ' references, ' +
    cached + ' cached, ' + excluded + ' excluded)');
  return ok === external.size;
}

const internalOnly = process.argv.includes('--internal-only');
const { htmlFiles, references, missing, nofollow } = checkDist();
if (missing.size) {
  console.log('Missing built target (' + missing.size + ' link values, ' + countReferences(missing) + ' references)');
  printReferences(missing);
}
if (nofollow.size) {
  console.log('Missing outbound nofollow (' + countReferences(nofollow) + ' references)');
  printReferences(nofollow);
}
console.log('Internal link check: ' + (missing.size ? 'FAIL' : 'PASS') + ' (' + htmlFiles +
  ' HTML files, ' + references + ' references, ' + missing.size + ' missing link values, ' +
  countReferences(missing) + ' missing references)');
console.log('Outbound nofollow check: ' + (nofollow.size ? 'FAIL' : 'PASS'));
const externalPassed = internalOnly || await checkExternal(await collectExternal());
if (missing.size || nofollow.size || !externalPassed) process.exitCode = 1;
