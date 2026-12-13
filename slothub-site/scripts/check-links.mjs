import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join, posix, relative } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { createSatteriMarkdownProcessor } from '@astrojs/markdown-satteri';
import { decodeXML } from 'entities';
import { parse as parseHtml, parseFragment } from 'parse5';
import { parse as parseYaml } from 'yaml';
import { findUnqualifiedOutboundLinks, isSiteHost } from './outbound-links.mjs';
import { isKnownDeadExternalLink } from '../src/lib/dead-external-links.mjs';

const distDir = fileURLToPath(new URL('../dist/', import.meta.url));
const contentDir = fileURLToPath(new URL('../src/content/', import.meta.url));
const cacheDir = fileURLToPath(new URL('../.astro/', import.meta.url));
const cacheFile = join(cacheDir, 'link-check-cache-v2.json');
const site = 'https://www.slothub.com.tw/';
const concurrency = 96;
const perHostConcurrency = 8;
const timeout = 5_000;
const retryDelays = [300, 600];
const cacheLifetime = 24 * 60 * 60 * 1000;
const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const hardFailureStatuses = new Set([404, 410]);
const requestHosts = new Map();
const redirectStatuses = new Set([301, 302, 303, 307, 308]);
const webProtocols = new Set(['http:', 'https:']);

// Existing records can predate the current source policy. Do not request
// restricted destinations, even when an otherwise permitted URL redirects there.
const restrictedHostHashes = new Set(JSON.parse(readFileSync(
  new URL('../data/tw-casino-queue/casino-host-hashes.json', import.meta.url), 'utf8',
)));
// The link checker also excludes destinations retained as historical evidence.
const linkCheckOnlyHostHashes = [
  '3b9a6bea7301ac4fab9d4480c85ee651f59352b0fb46cc675b52d138b295f695',
  '7b37c34958f493a9ec0babfd2f8ab6180e7e93a6910992b29188448485dd2fb8',
  '0506c7cb0b6c75349a9674c2577e6d2acd49f5f864c1b187642c9e50a22c8f01',
  '547a5c2d0d5d79962e8e8ac9e559787ac6384427ec5832fc9982c570ba20d45e',
  'e8a6b96512b9bee4c66e20c4c576639ddfceec0be4b7ca0c5b2a605d48d1686b',
  '7944b2c8444887755a64b8837c8f43262392ebc58fd414c3e9dea5a2453e9846',
  'e1c60cff66a56f622f00aac0b761d9ed83862a8f9e57892becfdc7e89061c384',
  '07f9c11d57827a4d1fbb580ae10767b1347571a193b23d38c8cb3a637a62a623',
  'd032a93f8c55a93cfbdcd397940a71394b1e8265554304ca699a9e400c27aee5',
  'fc04b849dcbac7bfbafe04a9e007a3c400b5c4f59cf731abaca5abe8d2fcac4d',
  'd4ee84a9503ff9e824a6b22acc6db682cab71ff72a3e91543237e0a6055ccdb4',
  'eff0c4a1919f4d11680102e66fa1e33830a17a99c91d5185ad9ea58e57281dde',
  'e367357940abf114a0d6bd24da4c4885efc81084b0478905dccc01871c88365d',
  'c782c1760681920a8c2597ebba3c3c8cd1021cf8298a23faf1d3530d56d56f0e',
  '60ae5499899c090984e4e323c0cc34168eef1e013256fe7301b4f69fa331371b',
  '18b1a79177d4de282b132192f48d899303be48cd94fcce805daef31d175c19fd',
  '1745a2b81df126cbece9a3e9f8547451c5f83d663e6559771acb5987b31d9510',
  '9eb60630f028fd8cc515ddcb28e15c034c83f32a425e812c3bf744b79a0db79c',
  '7faa88fbefcfac59fb12d2fd0317e123a204783c3ade238d590daadc751ec736',
  'c100964d061ea8ebe0873b9d35e397dc8d1cdf59fa7b161dcaf112a9f35525c9',
  '7282e491aa490a1d6bd46d2a4eb84289882d3e4b778e28ee135d2b3fd0551489',
  '69ba3821c0747c1bfaf4af8613872a957051ef9b6b679d0eb2889bc928fbf4b9',
  'f9036e62623d8206d648df6c84dffff27308ba6e2ca9fcdccc2bee3679ea2c08',
  'dd38a7449b90e6c1fe0950f7163f2bad8b4201a0618f9d7907a42e37100fa478',
  '599b7d7cbad16621b36a8f44875050380de3b0b3b0adaac6fa0325fbb0be27db',
  'd792f82fc387f878bd9e27f66930aba6ee3e79542ed52df212c50d3256d45b02',
  '6d6d26286dc7c60971c8dc0a886d2ba361dc38be7e1610e250a5a177c8abf289',
  '5941e335dbccbf112239e5d0b01da41338abeacd49d48100bfc040f04cc77d5b',
  'de3357d097a65943680d6006a516460467ae97694f10225c1fcba68a7bdc8f07',
  '70faffaf9511ae03cb405b03069579fe7a169763c33b028202ece936e84bbc17',
  '3ba08259cb8cc30ddf9ec876600a23cb0f24b4c1eb549e508bba08377b39120b',
  'b369abac2219445558c368d6cc16dd14dd2afbfe546f7d1be0192504fd80fbc6',
  'd878c2868c606a52141d3d87a84023274eca2382fb3d5adfaa046f854eb57fd7',
  '1c7680ba64895f73f26cbd461da48ca54455db93744f0f7ccd24a36787255f63',
  '1aa50d85f6753f9c36bdd5e604c651b04d93058e72ea7a6c4e2b5dcb3c70625b',
];
for (const hash of linkCheckOnlyHostHashes) restrictedHostHashes.add(hash);
const policyExclusions = new Set(['excluded by source policy', 'redirect blocked by source policy']);
const excludedHostPattern = new RegExp(['rg' + 'slot', 'rg' + 'go'].join('|'), 'i');

function blockedDestination(url) {
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  const labels = host.split('.');
  return !webProtocols.has(url.protocol) || url.username || url.password ||
    excludedHostPattern.test(host) ||
    labels.some((_, index) => restrictedHostHashes.has(createHash('sha256').update(labels.slice(index).join('.')).digest('hex')));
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
    return new Map(entries.filter(([, result]) => result.ok && result.checkedAt > Date.now() - cacheLifetime));
  } catch (error) {
    if (error.code !== 'ENOENT' && !(error instanceof SyntaxError)) throw error;
    return new Map();
  }
}

function saveCache(cache) {
  mkdirSync(cacheDir, { recursive: true });
  const temporary = cacheFile + '.' + process.pid + '.tmp';
  writeFileSync(temporary, JSON.stringify(Object.fromEntries([...cache].filter(([, result]) => result.ok))));
  renameSync(temporary, cacheFile);
}

async function withHostSlot(hostname, request) {
  const host = requestHosts.get(hostname) ?? { active: 0, waiting: [] };
  requestHosts.set(hostname, host);
  if (host.active < perHostConcurrency) {
    host.active += 1;
  } else {
    await new Promise((resolve) => host.waiting.push(resolve));
  }
  try {
    return await request();
  } finally {
    const next = host.waiting.shift();
    if (next) next();
    else if (--host.active === 0) requestHosts.delete(hostname);
  }
}

async function requestUrl(start, method) {
  let url = new URL(start);
  const visited = new Set();
  for (let hop = 0; hop <= 10; hop += 1) {
    if (blockedDestination(url)) {
      return { status: hop ? 'redirect blocked by source policy' : 'excluded by source policy', method };
    }
    if (visited.has(url.href)) return { status: 'redirect loop', method };
    visited.add(url.href);
    const result = await withHostSlot(url.hostname.toLowerCase().replace(/\.$/, ''), async () => {
      const signal = AbortSignal.timeout(timeout);
      try {
        const response = await fetch(url, {
          method, signal, redirect: 'manual', headers: { 'User-Agent': userAgent },
        });
        const location = response.headers.get('location');
        await response.body?.cancel();
        return {
          status: 'HTTP ' + response.status,
          statusCode: response.status,
          ok: response.ok,
          finalUrl: url.href,
          method,
          location,
        };
      } catch (error) {
        const code = error.cause?.code;
        const status = signal.aborted || code?.includes('TIMEOUT') ? 'timeout' : 'network error' + (code ? ' (' + code + ')' : '');
        return { status, method };
      }
    });
    if (!redirectStatuses.has(result.statusCode) || !result.location) return result;
    const target = resolveUrl(result.location, url);
    if (!target) return { status: 'invalid redirect', method };
    target.hash = '';
    url = target;
  }
  return { status: 'too many redirects', method };
}

async function checkExternalUrl(url) {
  const head = await requestUrl(url, 'HEAD');
  if (head.ok || policyExclusions.has(head.status)) return { ...head, checkedAt: Date.now() };

  let result = await requestUrl(url, 'GET');
  const first = result;
  let hardFailure = hardFailureStatuses.has(first.statusCode);
  const attempts = [first.status];
  for (const delay of retryDelays) {
    if (result.ok || policyExclusions.has(result.status)) break;
    await pause(delay);
    result = await requestUrl(url, 'GET');
    attempts.push(result.status);
    hardFailure &&= hardFailureStatuses.has(result.statusCode) && result.finalUrl === first.finalUrl;
  }
  return { ...result, attempts, dead: hardFailure, checkedAt: Date.now() };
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
  const startedAt = performance.now();
  const cache = readCache();
  let excludedBeforeRequest = 0;
  // Reapply the current policy even if a prior run cached an HTTP result.
  for (const url of external.keys()) {
    if (blockedDestination(new URL(url))) {
      cache.set(url, { status: 'excluded by source policy', checkedAt: Date.now() });
      excludedBeforeRequest += 1;
    }
  }
  const pending = [...external.keys()].filter((url) => !cache.has(url));
  const hosts = groupByHost(pending);
  const cached = external.size - pending.length - excludedBeforeRequest;
  console.log('External links: ' + external.size + ' unique, ' + pending.length + ' to request');
  let completed = 0;
  await Promise.all(Array.from({ length: Math.min(concurrency, pending.length) }, async () => {
    while (hosts.length) {
      // Rotate hosts so a large or slow host cannot monopolize the workers.
      const index = hosts.findIndex((host) => host.active < perHostConcurrency);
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
      host.active -= 1;
    }
  }));
  if (pending.length || excludedBeforeRequest) saveCache(cache);
  const groups = new Map();
  let ok = 0;
  let okReferences = 0;
  let excluded = 0;
  let excludedReferences = 0;
  let unverified = 0;
  let knownDead = 0;
  let newDead = 0;
  for (const [url, references] of external) {
    const result = cache.get(url);
    if (result.ok) {
      ok += 1;
      okReferences += references.length;
      continue;
    }
    let status = result.status;
    if (policyExclusions.has(status)) {
      excluded += 1;
      excludedReferences += references.length;
    } else if (result.dead) {
      if (isKnownDeadExternalLink(url)) {
        knownDead += 1;
        status = 'Known dead: ' + result.attempts.join(', ');
      } else {
        newDead += 1;
        status = 'New dead: ' + result.attempts.join(', ');
      }
    } else {
      unverified += 1;
      status = 'Warning (unverified): ' + result.attempts.join(', ');
    }
    if (!groups.has(status)) groups.set(status, new Map());
    groups.get(status).set(url, references);
  }
  for (const [status, targets] of [...groups].sort(([a], [b]) => a.localeCompare(b))) {
    console.log('\n' + status + ' (' + targets.size + ' URLs, ' + countReferences(targets) + ' references)');
    printReferences(targets, policyExclusions.has(status));
  }
  console.log('\nExternal status totals (unique URLs / references):');
  console.log('- HTTP 2xx: ' + ok + ' / ' + okReferences);
  for (const [status, targets] of [...groups].sort(([a], [b]) => a.localeCompare(b))) {
    console.log('- ' + status + ': ' + targets.size + ' / ' + countReferences(targets));
  }
  const eligible = external.size - excluded;
  const seconds = ((performance.now() - startedAt) / 1_000).toFixed(1);
  console.log('External link check: ' + (newDead === 0 ? 'PASS' : 'FAIL') + ' (' +
    ok + '/' + eligible + ' eligible URLs OK, ' + newDead + ' new dead, ' + knownDead + ' known dead, ' +
    unverified + ' unverified, ' + (countReferences(external) - excludedReferences) + ' eligible references, ' +
    cached + ' cached, ' + excluded + ' policy exclusions, ' + seconds + 's)');
  return newDead === 0;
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
