import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { parse } from 'yaml';

const content = new URL('../src/content/games/', import.meta.url);
const dist = new URL('../dist/games/', import.meta.url);
const sample = 'thunder-hammer-rsg';
const marker = 'data-game-layout="v2"';
const getGame = async (file) => {
  const raw = await readFile(new URL(file, content), 'utf8');
  const data = parse(raw.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u)?.[1]);
  return [file.slice(0, -3), data];
};
const files = (await readdir(content)).filter((file) => file.endsWith('.md'));
const entries = new Map(await Promise.all(files.map(getGame)));
const routes = (await readdir(dist, { withFileTypes: true })).filter((file) => file.isDirectory());
const count = (html, pattern) => [...html.matchAll(pattern)].length;
const flagged = [...entries].filter(([, data]) => data.layoutVersion === 'v2').map(([slug]) => slug);
assert.deepEqual(flagged, [sample]);
assert.ok(routes.some(({ name }) => name === sample), 'Thor: missing built route');

for (const { name: slug } of routes) {
  const html = await readFile(new URL(`${slug}/index.html`, dist), 'utf8');
  assert.equal(html.includes(marker), entries.get(slug)?.layoutVersion === 'v2', `${slug}: V2 marker must match frontmatter`);
  if (slug !== sample) continue;

  assert.equal(count(html, /<table\b[^>]*class="gv2-specs"/g), 1);
  assert.match(html, /<h2 id="spec-title">遊戲資料<\/h2>/);
  assert.equal(count(html, /最後核對/g), 1);
  assert.equal(count(html, />接著探索<\/h2>/g), 1);
  assert.equal(count(html, />來源與資料狀態<\/h2>/g), 1);
  assert.doesNotMatch(html, /<h[1-6][^>]*>(?:玩法與數值|這款怎麼運作|完整資料與版本)|game-demo-access|game-file-summary/);

  const diagram = html.match(/<section[^>]+id="mechanic"[\s\S]*?<\/section>/)?.[0];
  assert.ok(diagram);
  assert.equal(count(diagram, /<li\b[^>]*\bdata-step-panel\b/g), 3);
  for (const step of entries.get(slug).mechanicSteps) assert.ok(diagram.includes(step), 'Missing server-rendered diagram copy');
  for (const label of ['看組合', '看消除', '看倍數', '規則概念圖，非實際遊戲盤面']) assert.ok(diagram.includes(label));
  assert.equal(count(diagram, /<svg\b/g), 1);
  assert.equal(count(diagram, /<g\b[^>]*data-mechanic-scene=/g), 3);
  assert.equal(count(diagram, /<nav\b[^>]*\bdata-game-diagram-links\b/g), 1);
  assert.match(diagram, /<a\b[^>]*data-diagram-link=/);

  const { demo, heroLead } = entries.get(slug);
  const hero = html.match(/<header[^>]+data-v2-hero[\s\S]*?<\/header>/)?.[0];
  assert.ok(heroLead && hero?.includes(heroLead));
  const comparison = html.match(/<table[^>]+class="gv2-editions"[\s\S]*?<\/table>/)?.[0];
  assert.ok(comparison, 'Missing series comparison');
  const editions = [sample, 'thunder-hammer-2-thunderstorm-rsg'];
  for (const [index, edition] of editions.entries()) {
    const { maxWinLabelOriginal, maxWinMultiplier } = entries.get(edition);
    assert.equal(maxWinMultiplier, [51000, 25000][index]);
    assert.ok(maxWinLabelOriginal.includes(String(maxWinMultiplier)), `${edition}: incorrect frontmatter label`);
    const cell = comparison.split(`headers="edition-field-1 edition-${edition}">`)[1]?.split('</td>')[0];
    assert.ok(cell?.includes(maxWinLabelOriginal), `${edition}: missing frontmatter label in comparison`);
  }
  assert.match(comparison, /2022 年 3 月 23 日/);
  assert.match(comparison, /待查/);

  const pending = html.match(/<summary>查看待查項目<\/summary>[\s\S]*?<\/details>/)?.[0];
  assert.ok(pending);
  assert.equal(count(pending, /<dd>待查<\/dd>/g), 6);
  const faq = html.match(/<section[^>]+class="gv2-panel gv2-faq"[\s\S]*?<\/section>/)?.[0];
  assert.ok(faq, 'Missing FAQ');
  const details = [...faq.matchAll(/<details\b[^>]*>[\s\S]*?<\/details>/g)].map(([item]) => item);
  assert.equal(details.length, 5);
  assert.match(details[0], /^<details open[^>]*>\s*<summary>/);
  assert.ok(details.slice(1).every((item) => item.startsWith('<details>')));
  assert.match(details[4], /<a href="https:\/\/www\.rsg-games\.com\/zh-TW\/games_detail_112\.html"/);

  const demoLinks = [...html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*target="_blank" rel="nofollow noopener noreferrer"[^>]*>前往原廠免費試玩 ↗<\/a>/g)];
  assert.deepEqual(demoLinks.map(([, href]) => href.replaceAll('&amp;', '&')), [demo.url]);
  const schemas = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map(([, json]) => JSON.parse(json));
  assert.ok(schemas.some((item) => item['@type'] === 'BreadcrumbList'));
  assert.doesNotMatch(JSON.stringify(schemas), /"(?:FAQPage|HowTo)"/);
  const videoGame = schemas.find((item) => item['@type'] === 'VideoGame');
  assert.equal(videoGame?.datePublished, '2022-03-23');
  assert.deepEqual(videoGame.alternateName, ['Power of Thor', '雷神之鎚', '雷神之槌']);
}

console.log(`PASS: V2 flags checked across ${routes.length} game routes, and Thunder Hammer markup, demo, and schema verified.`);
