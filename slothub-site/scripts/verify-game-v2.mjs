import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { parse } from 'yaml';
import { describeMetric, formatMaxWin } from '../src/components/game-v2/metric-display.mjs';
import { formatCatalogVolatility } from '../src/lib/game-detail-display.mjs';
import provenance from '../data/internal-casino-provenance.json' with { type: 'json' };

assert.deepEqual(describeMetric('96.50%'), { value: '96.50%', note: undefined });
assert.deepEqual(describeMetric('高', 'official'), { value: '高', note: undefined });
assert.deepEqual(describeMetric('5,000×', 'industry'), { value: '5,000×', note: '原廠未公布，參考業界資料' });
assert.equal(formatMaxWin(51000, '最大倍數 25000X'), '51,000 倍');
assert.equal(formatMaxWin(undefined, '最大倍數 25000X'), '25,000 倍');
assert.equal(formatMaxWin(undefined, '25,000x'), '25,000 倍');
assert.equal(formatMaxWin(undefined, '1,250.5 倍'), '1,250.5 倍');
assert.equal(formatMaxWin(undefined, '500X–1000X'), '500X–1000X');
assert.equal(formatMaxWin(undefined, '2,50X'), '2,50X');
assert.equal(formatMaxWin(undefined), undefined);
for (const value of [undefined, '', '0.00%', '0×']) {
  assert.deepEqual(describeMetric(value, 'industry'), { value: undefined, note: '原廠未公開' });
}

const platformNames = new Set(Object.values(provenance.games).map(({ demo }) => demo?.platformName).filter(Boolean));
assert.ok(platformNames.size > 0, 'Expected platform names in internal provenance');

const content = new URL('../src/content/games/', import.meta.url);
const dist = new URL('../dist/games/', import.meta.url);
const sample = 'thunder-hammer-rsg';
const flagshipScreenshotCounts = new Map([
  ['storm-of-seth', 2],
  ['storm-of-seth-2-awakening', 2],
  [sample, 5],
  ['mahjong-ways', 5],
  ['mahjong-ways-2', 5],
  ['super-ace', 5],
]);
const rsgBatch = [
  'happy-farm-rsg',
  'thunder-hammer-2-thunderstorm-rsg',
  'legend-of-lu-bu-rsg',
  'gods-of-war-thor-vs-seth-rsg',
  'rich-mahjong-2-rsg',
  'rich-mahjong-rsg',
  'royal-golden-elephant-rsg',
  'caishen-coming-rsg',
  'wild-panda-rsg',
];
const pgBatch = [
  'mahjong-ways-2', 'mahjong-ways', 'fortune-tiger', 'fortune-ox', 'fortune-rabbit',
  'treasures-of-aztec-pg-soft', 'wild-bounty-showdown-pg-soft', 'queen-of-bounty-pg-soft',
  'lucky-neko-pg-soft', 'captain-s-bounty-pg-soft',
];
const atgBatch = [
  'storm-of-seth', 'storm-of-seth-2-awakening', 'wuxia-atg', 'froststorm-hunter-atg',
  'flaming-three-kingdoms-atg', 'sun-wu-kong', 'tiger-girl-atg', 'elder-god-baphomet',
  'vampire-atg', 'jinlian-atg',
];
const jiliBatch = [
  "money-coming",
  "super-ace",
  "golden-empire",
  "boxing-king-title-match",
  "money-coming-expand-bets",
  "fortune-gems-jili",
  "boxing-king-jili",
  "crazy-777-jili",
  "ali-baba-jili",
  "roma-x-jili"
];
const marker = 'data-game-layout="v2"';
const getGame = async (file) => {
  const raw = await readFile(new URL(file, content), 'utf8');
  const data = parse(raw.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u)?.[1]);
  return [file.slice(0, -3), data];
};
const files = (await readdir(content)).filter((file) => file.endsWith('.md'));
const entries = new Map(await Promise.all(files.map(getGame)));
const routes = (await readdir(dist, { withFileTypes: true }))
  .filter((file) => file.isDirectory() && file.name !== 'page');
const count = (html, pattern) => [...html.matchAll(pattern)].length;
const flagged = [...entries].filter(([, data]) => data.layoutVersion === 'v2').map(([slug]) => slug);
assert.deepEqual(flagged.sort(), [sample, ...rsgBatch, ...pgBatch, ...atgBatch, ...jiliBatch].sort());
for (const slug of flagged) assert.ok(routes.some(({ name }) => name === slug), `${slug}: missing built route`);

for (const [slug, expectedCount] of flagshipScreenshotCounts) {
  const html = await readFile(new URL(`${slug}/index.html`, dist), 'utf8');
  const gallery = html.match(/<section[^>]+aria-labelledby="game-screens-title"[\s\S]*?<\/section>/)?.[0];
  assert.ok(gallery, `${slug}: missing screenshot gallery`);
  assert.equal(count(gallery, /<img\b/g), expectedCount, slug);
  const { screenshots } = entries.get(slug);
  assert.equal(screenshots.length, expectedCount, slug);
  for (const [index, screenshot] of screenshots.entries()) {
    const suffix = index === 0 ? 'main' : `rules-${index}`;
    assert.equal(screenshot.src, `/assets/games/screens/${slug}-${suffix}.webp`);
    assert.ok(gallery.includes(`href="${screenshot.src}"`), screenshot.src);
    assert.ok(gallery.includes(`src="${screenshot.src}" alt="${screenshot.alt}" width="${screenshot.width}" height="${screenshot.height}" loading="lazy"`), screenshot.src);
    assert.ok(gallery.includes(`<figcaption>${screenshot.caption}</figcaption>`), screenshot.src);
    const bytes = await readFile(new URL(`../dist${screenshot.src}`, import.meta.url));
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', screenshot.src);
    assert.ok(screenshot.width <= 1280 && bytes.length < 250_000, screenshot.src);
  }
}

for (const { name: slug } of routes) {
  const html = await readFile(new URL(`${slug}/index.html`, dist), 'utf8');
  assert.equal(html.includes(marker), entries.get(slug)?.layoutVersion === 'v2', `${slug}: V2 marker must match frontmatter`);
  if (!flagged.includes(slug)) continue;

  const heroStats = html.match(/<dl class="vc-stats"[^>]*aria-label="核心遊戲規格"[^>]*>[\s\S]*?<\/dl>/)?.[0];
  assert.ok(heroStats, slug + ': missing hero metrics');
  assert.deepEqual([...heroStats.matchAll(/<dt>([^<]+)<\/dt>/g)].map(([, label]) => label),
    ['回報率', '最高倍數', '波動度', '購買免費遊戲'], slug + ': incorrect hero metric labels');

  for (const name of platformNames) {
    assert.ok(!html.includes(name), `Leaked internal platform name: ${name}`);
  }
  // ATG keeps official-page entry status and optional screenshots independent.
  if (atgBatch.includes(slug)) {
    const data = entries.get(slug);
    assert.equal(data.provider, 'atg-games');
    assert.equal(data.pilotLayout, undefined, `${slug}: obsolete pilot flag`);
    assert.doesNotMatch(html, /原廠產品頁識別|\b\d{3,}[xX]\b/u, slug);
    const footer = html.match(/<footer\b[\s\S]*?<\/footer>/)?.[0];
    assert.ok(footer, `${slug}: missing footer`);
    assert.doesNotMatch(footer, /(?<!\d)(?:1925|165)(?!\d)/u, slug);
    const hero = html.match(/<header[^>]+data-v2-hero[\s\S]*?<\/header>/)?.[0];
    assert.ok(data.heroLead && hero?.includes(data.heroLead), `${slug}: missing hero lead`);
    if (data.demo?.status === 'available') {
      assert.ok(['direct-demo', 'official-game-page'].includes(data.demo.accessType));
      assert.ok(['atg-games.com', 'www.atg-games.com'].includes(new URL(data.demo.url).hostname));
      assert.ok(hero.includes(data.demo.url.replaceAll('&', '&amp;')), `${slug}: missing official entry`);
    } else {
      assert.doesNotMatch(hero, /class="gv2-launch-link"/, `${slug}: unverified demo button`);
    }
    const mechanic = html.match(/<section[^>]+id="mechanic"[\s\S]*?<\/section>/)?.[0];
    assert.ok(mechanic, `${slug}: missing mechanic`);
    assert.equal(count(mechanic, /<button\b[^>]*\bdata-step-button=/g), 3);
    assert.equal(count(mechanic, /<li\b[^>]*\bdata-step-panel\b/g), 3);
    assert.equal(data.mechanicSteps.length, 3);
    assert.equal(data.mechanicLabels.length, 3);
    for (const label of data.mechanicLabels) {
      assert.match(label, /^[\p{Script=Han}]{4,6}$/u);
      assert.ok(mechanic.includes(label));
    }
    for (const step of data.mechanicSteps) assert.ok(mechanic.includes(step), `${slug}: missing mechanic step`);
    const gallery = html.match(/<section[^>]+aria-labelledby="game-screens-title"[\s\S]*?<\/section>/)?.[0];
    assert.equal(Boolean(gallery), Boolean(data.screenshots), `${slug}: optional screenshot gallery`);
    if (data.screenshots) {
      assert.equal(count(gallery, /<img\b/g), data.screenshots.length);
      for (const screenshot of data.screenshots) {
        assert.ok(screenshot.src.startsWith(`/assets/games/screens/${slug}-`));
        assert.ok(gallery.includes(screenshot.src));
        const bytes = await readFile(new URL(`../public${screenshot.src}`, import.meta.url));
        assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
      }
    }
    assert.equal(count(html, /<table\b[^>]*class="gv2-specs"/g), 1);
    const specs = html.match(/<table[^>]+class="gv2-specs"[\s\S]*?<\/table>/)?.[0];
    const faq = html.match(/<section[^>]+class="gv2-panel gv2-faq"[\s\S]*?<\/section>/)?.[0];
    assert.ok(faq, `${slug}: missing FAQ`);
    const details = [...faq.matchAll(/<details\b[^>]*>[\s\S]*?<\/details>/g)].map(([item]) => item);
    assert.ok(details.length >= 4 && details.length <= 5);
    for (const item of details) assert.match(item, /<summary>.+<\/summary>\s*<p>/);
    const comparison = html.match(/<table[^>]+class="gv2-editions"[\s\S]*?<\/table>/)?.[0];
    assert.equal(Boolean(comparison), ['storm-of-seth', 'storm-of-seth-2-awakening'].includes(slug));
    if (comparison) {
      for (const edition of ['storm-of-seth', 'storm-of-seth-2-awakening']) {
        assert.ok(data.relatedGames.includes(edition) || edition === slug);
        assert.ok(comparison.includes(`id="edition-${edition}"`));
        for (const value of Object.values(entries.get(edition).v2Series)) assert.ok(comparison.includes(value));
      }
      assert.ok(comparison.includes('初代') && comparison.includes('2 代'));
    }
    const values = [
      describeMetric(data.rtp ? `${data.rtp.toFixed(2)}%` : undefined, data.rtpSourceType ?? data.metricOrigin?.rtp),
      describeMetric(data.volatilityNormalized ?? data.volatility ?? data.volatilityOriginal, data.volatilitySourceType ?? data.metricOrigin?.volatility),
      describeMetric(formatMaxWin(data.maxWinMultiplier, data.maxWinLabelOriginal), data.metricOrigin?.maxWin),
    ];
    assert.equal(count(html, /原廠未公布，參考業界資料/g), 2 * values.filter(({ note }) => note === '原廠未公布，參考業界資料').length);
    for (const index of [0, 2]) {
      const metric = values[index];
      if (metric.value) {
        assert.ok(specs.includes(metric.value), `${slug}: metric missing from specs`);
        assert.ok(heroStats.includes(metric.value), `${slug}: metric missing from hero`);
        assert.equal(html.split(metric.value).length - 1, 2, `${slug}: metric must appear in hero and specs`);
      } else assert.ok(specs.includes('原廠未公開'));
    }
    assert.ok(data.v2Explore.games.length && data.v2Explore.guides.length);
    for (const game of data.v2Explore.games) {
      assert.equal(entries.get(game)?.status, 'published');
      assert.ok(html.includes(`href="/games/${game}/"`));
    }
    for (const guide of data.v2Explore.guides) {
      const raw = await readFile(new URL(`../src/content/guides/${guide}.md`, import.meta.url), 'utf8');
      assert.equal(parse(raw.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1]).status, 'published');
      assert.ok(html.includes(`href="/guide/${guide}/"`));
    }
    const expected = {
      'storm-of-seth': [96.89, 51000],
      'storm-of-seth-2-awakening': [96.89, 81000],
      'wuxia-atg': [97, 100000],
      'froststorm-hunter-atg': [96.6, 10000],
      'flaming-three-kingdoms-atg': [96.89, 51000],
      'sun-wu-kong': [96.7, 3000],
      'tiger-girl-atg': [96.89, 81000],
      'elder-god-baphomet': [96.35, 65536],
      'vampire-atg': [96.1, 60000],
      'jinlian-atg': [96.38, 20000],
    };
    assert.deepEqual([data.rtp, data.maxWinMultiplier], expected[slug], slug);
    assert.equal(data.demo.status, ['storm-of-seth', 'storm-of-seth-2-awakening', 'sun-wu-kong'].includes(slug) ? 'available' : 'not-verified');
    if (['froststorm-hunter-atg', 'vampire-atg', 'jinlian-atg'].includes(slug)) {
      for (const game of ['froststorm-hunter-atg', 'vampire-atg', 'jinlian-atg'].filter((game) => game !== slug)) {
        assert.ok(data.v2Explore.games.includes(game), slug + ': missing Lucky Moment cross-link');
      }
      assert.ok(faq.includes('幸運時刻'));
    }
    if (slug === 'wuxia-atg') {
      assert.equal(data.winCount, 32400);
      assert.equal(data.paylines, '最多 32,400 種');
      assert.ok(faq.includes('超過百萬種'));
    }
    if (slug === 'storm-of-seth') {
      assert.ok(faq.includes('完整軸列數') && faq.includes('英文頁資料格'));
    }
    if (slug === 'storm-of-seth-2-awakening') {
      assert.equal(data.reels, '6x5');
      assert.equal(data.winMechanism, 'pay-anywhere');
      assert.ok(specs.includes('無賠付線'));
    }
    if (slug === 'flaming-three-kingdoms-atg') assert.equal(data.paylines, '無賠付線');
    if (slug === 'sun-wu-kong') assert.deepEqual([data.reels, data.rows, data.winCount], ['5x3', 3, 20]);
    if (slug === 'elder-god-baphomet') assert.deepEqual([data.reels, data.rows, data.paylines], ['5x5', 5, '5+ Cluster Pays']);
    if (slug === 'tiger-girl-atg') {
      assert.equal(data.seriesId, undefined);
      assert.ok(!data.relatedGames?.length);
      assert.ok(faq.includes('未將兩者確認為同一系列'));
    }
    continue;
  }

  // PG official-page entries and optional screenshots differ from RSG's direct demos.
  if (pgBatch.includes(slug)) {
    const data = entries.get(slug);
    assert.equal(data.provider, 'pg-soft');
    assert.doesNotMatch(html, /原廠產品頁識別|\b\d{3,}[xX]\b/u, slug);
    const footer = html.match(/<footer\b[\s\S]*?<\/footer>/)?.[0];
    assert.ok(footer, `${slug}: missing footer`);
    assert.doesNotMatch(footer, /(?<!\d)(?:1925|165)(?!\d)/u, slug);
    const hero = html.match(/<header[^>]+data-v2-hero[\s\S]*?<\/header>/)?.[0];
    assert.ok(data.heroLead && hero?.includes(data.heroLead), `${slug}: missing hero lead`);
    if (data.demo?.status === 'available') {
      assert.ok(['direct-demo', 'official-game-page'].includes(data.demo.accessType));
      assert.equal(new URL(data.demo.url).hostname, 'www.pgsoft.com');
      assert.ok(hero.includes(data.demo.url.replaceAll('&', '&amp;')), `${slug}: missing official entry`);
    } else {
      assert.doesNotMatch(hero, /class="gv2-launch-link"/, `${slug}: unverified demo button`);
    }
    const mechanic = html.match(/<section[^>]+id="mechanic"[\s\S]*?<\/section>/)?.[0];
    assert.ok(mechanic, `${slug}: missing mechanic`);
    assert.equal(count(mechanic, /<button\b[^>]*\bdata-step-button=/g), 3);
    assert.equal(count(mechanic, /<li\b[^>]*\bdata-step-panel\b/g), 3);
    assert.equal(data.mechanicSteps.length, 3);
    assert.equal(data.mechanicLabels.length, 3);
    for (const label of data.mechanicLabels) {
      assert.match(label, /^[\p{Script=Han}]{4,6}$/u);
      assert.ok(mechanic.includes(label));
    }
    for (const step of data.mechanicSteps) assert.ok(mechanic.includes(step), `${slug}: missing mechanic step`);
    const gallery = html.match(/<section[^>]+aria-labelledby="game-screens-title"[\s\S]*?<\/section>/)?.[0];
    assert.equal(Boolean(gallery), Boolean(data.screenshots), `${slug}: optional screenshot gallery`);
    if (data.screenshots) {
      assert.equal(count(gallery, /<img\b/g), data.screenshots.length);
      for (const screenshot of data.screenshots) {
        assert.ok(screenshot.src.startsWith(`/assets/games/screens/${slug}-`));
        assert.ok(gallery.includes(screenshot.src));
        const bytes = await readFile(new URL(`../public${screenshot.src}`, import.meta.url));
        assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
      }
    }
    assert.equal(count(html, /<table\b[^>]*class="gv2-specs"/g), 1);
    const specs = html.match(/<table[^>]+class="gv2-specs"[\s\S]*?<\/table>/)?.[0];
    const faq = html.match(/<section[^>]+class="gv2-panel gv2-faq"[\s\S]*?<\/section>/)?.[0];
    assert.ok(faq, `${slug}: missing FAQ`);
    const details = [...faq.matchAll(/<details\b[^>]*>[\s\S]*?<\/details>/g)].map(([item]) => item);
    assert.ok(details.length >= 4 && details.length <= 5);
    for (const item of details) assert.match(item, /<summary>.+<\/summary>\s*<p>/);
    const comparison = html.match(/<table[^>]+class="gv2-editions"[\s\S]*?<\/table>/)?.[0];
    assert.equal(Boolean(comparison), ['mahjong-ways', 'mahjong-ways-2'].includes(slug));
    if (comparison) {
      for (const edition of ['mahjong-ways', 'mahjong-ways-2']) {
        assert.ok(data.relatedGames.includes(edition) || edition === slug);
        assert.ok(comparison.includes(`id="edition-${edition}"`));
        for (const value of Object.values(entries.get(edition).v2Series)) assert.ok(comparison.includes(value));
      }
      assert.ok(comparison.includes('初代') && comparison.includes('2 代'));
    }
    const values = [
      describeMetric(data.rtp ? `${data.rtp.toFixed(2)}%` : undefined, data.rtpSourceType ?? data.metricOrigin?.rtp),
      describeMetric(data.volatilityNormalized ?? data.volatility ?? data.volatilityOriginal, data.volatilitySourceType ?? data.metricOrigin?.volatility),
      describeMetric(formatMaxWin(data.maxWinMultiplier, data.maxWinLabelOriginal), data.metricOrigin?.maxWin),
    ];
    assert.equal(count(html, /原廠未公布，參考業界資料/g), 2 * values.filter(({ note }) => note === '原廠未公布，參考業界資料').length);
    for (const index of [0, 2]) {
      const metric = values[index];
      if (metric.value) {
        assert.ok(specs.includes(metric.value), `${slug}: metric missing from specs`);
        assert.ok(heroStats.includes(metric.value), `${slug}: metric missing from hero`);
        assert.equal(html.split(metric.value).length - 1, 2, `${slug}: metric must appear in hero and specs`);
      } else assert.ok(specs.includes('原廠未公開'));
    }
    assert.ok(data.v2Explore.games.length && data.v2Explore.guides.length);
    for (const game of data.v2Explore.games) {
      assert.equal(entries.get(game)?.status, 'published');
      assert.ok(html.includes(`href="/games/${game}/"`));
    }
    for (const guide of data.v2Explore.guides) {
      const raw = await readFile(new URL(`../src/content/guides/${guide}.md`, import.meta.url), 'utf8');
      assert.equal(parse(raw.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1]).status, 'published');
      assert.ok(html.includes(`href="/guide/${guide}/"`));
    }
    continue;
  }
  // JILI official-page entries retain optional galleries and existing long-form facts.
  if (jiliBatch.includes(slug)) {
    const data = entries.get(slug);
    assert.equal(data.provider, 'jili-games');
    assert.doesNotMatch(html, /原廠產品頁識別|\b\d{3,}[xX]\b/u, slug);
    const footer = html.match(/<footer\b[\s\S]*?<\/footer>/)?.[0];
    assert.ok(footer, `${slug}: missing footer`);
    assert.doesNotMatch(footer, /(?<!\d)(?:1925|165)(?!\d)/u, slug);
    const hero = html.match(/<header[^>]+data-v2-hero[\s\S]*?<\/header>/)?.[0];
    assert.ok(data.heroLead && hero?.includes(data.heroLead), `${slug}: missing hero lead`);
    if (data.demo?.status === 'available') {
      assert.ok(['direct-demo', 'official-game-page'].includes(data.demo.accessType));
      assert.equal(new URL(data.demo.url).hostname, 'jiligames.com');
      assert.ok(hero.includes(data.demo.url.replaceAll('&', '&amp;')), `${slug}: missing official entry`);
    } else {
      assert.doesNotMatch(hero, /class="gv2-launch-link"/, `${slug}: unverified demo button`);
    }
    const mechanic = html.match(/<section[^>]+id="mechanic"[\s\S]*?<\/section>/)?.[0];
    assert.ok(mechanic, `${slug}: missing mechanic`);
    assert.equal(count(mechanic, /<button\b[^>]*\bdata-step-button=/g), 3);
    assert.equal(count(mechanic, /<li\b[^>]*\bdata-step-panel\b/g), 3);
    assert.equal(data.mechanicSteps.length, 3);
    assert.equal(data.mechanicLabels.length, 3);
    for (const label of data.mechanicLabels) {
      assert.match(label, /^[\p{Script=Han}]{4,6}$/u);
      assert.ok(mechanic.includes(label));
    }
    for (const step of data.mechanicSteps) assert.ok(mechanic.includes(step), `${slug}: missing mechanic step`);
    const gallery = html.match(/<section[^>]+aria-labelledby="game-screens-title"[\s\S]*?<\/section>/)?.[0];
    assert.equal(Boolean(gallery), Boolean(data.screenshots), `${slug}: optional screenshot gallery`);
    if (data.screenshots) {
      assert.equal(count(gallery, /<img\b/g), data.screenshots.length);
      for (const screenshot of data.screenshots) {
        assert.ok(screenshot.src.startsWith(`/assets/games/screens/${slug}-`));
        assert.ok(gallery.includes(screenshot.src));
        assert.ok(gallery.includes(`alt="${screenshot.alt}" width="${screenshot.width}" height="${screenshot.height}" loading="lazy"`));
        assert.ok(gallery.includes(`<figcaption>${screenshot.caption}</figcaption>`));
        const bytes = await readFile(new URL(`../public${screenshot.src}`, import.meta.url));
        assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
      }
    }
    assert.equal(count(html, /<table\b[^>]*class="gv2-specs"/g), 1);
    const specs = html.match(/<table[^>]+class="gv2-specs"[\s\S]*?<\/table>/)?.[0];
    const faq = html.match(/<section[^>]+class="gv2-panel gv2-faq"[\s\S]*?<\/section>/)?.[0];
    assert.ok(faq, `${slug}: missing FAQ`);
    const details = [...faq.matchAll(/<details\b[^>]*>[\s\S]*?<\/details>/g)].map(([item]) => item);
    assert.ok(details.length >= 4 && details.length <= 5);
    for (const item of details) assert.match(item, /<summary>.+<\/summary>\s*<p>/);
    // These two official sheets list configurations but do not identify a
    // universal primary. Preserve and render all reported values.
    const variantsOnly = {
      'fortune-gems-jili': [98.5, 98.01, 97.5, 96.99, 96.5, 96.01],
      'money-coming': [96, 96.5, 97, 97.5],
    }[slug];
    if (variantsOnly) {
      assert.equal(data.rtp, undefined, `${slug}: no provider-confirmed universal primary`);
      assert.deepEqual(data.rtpVariants, variantsOnly, `${slug}: official total RTP variants`);
      assert.equal(data.rtpSourceType ?? data.metricOrigin?.rtp, 'official');
      assert.equal(data.freeGameTrigger, undefined, `${slug}: unknown trigger must not be encoded as a feature`);
      assert.match(data.summary, /未列固定/);
    }
    const rtpValue = variantsOnly
      ? variantsOnly.map((value) => `${value.toFixed(2)}%`).join('／')
      : data.rtp ? `${data.rtp.toFixed(2)}%` : undefined;
    const values = [
      describeMetric(rtpValue, data.rtpSourceType ?? data.metricOrigin?.rtp),
      describeMetric(formatCatalogVolatility(data.volatilityOriginal), data.volatilitySourceType ?? data.metricOrigin?.volatility),
      describeMetric(formatMaxWin(data.maxWinMultiplier, data.maxWinLabelOriginal), data.metricOrigin?.maxWin),
    ];
    assert.equal(count(html, /原廠未公布，參考業界資料/g), 2 * values.filter(({ note }) => note === '原廠未公布，參考業界資料').length);
    for (const index of [0, 1, 2]) {
      const metric = values[index];
      if (metric.value) {
        assert.ok(specs.includes(metric.value), `${slug}: metric missing from specs`);
        assert.ok(heroStats.includes(metric.value), `${slug}: metric missing from hero`);
      } else assert.ok(specs.includes('原廠未公開'));
    }
    assert.ok(data.v2Explore.games.length && data.v2Explore.guides.length);
    for (const game of data.v2Explore.games) {
      assert.equal(entries.get(game)?.status, 'published');
      assert.ok(html.includes(`href="/games/${game}/"`));
    }
    for (const guide of data.v2Explore.guides) {
      const raw = await readFile(new URL(`../src/content/guides/${guide}.md`, import.meta.url), 'utf8');
      assert.equal(parse(raw.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1]).status, 'published');
      assert.ok(html.includes(`href="/guide/${guide}/"`));
    }
    continue;
  }
  if (slug !== sample) {
    const data = entries.get(slug);
    assert.doesNotMatch(html, /原廠產品頁識別|\b\d{3,}[xX]\b/u, slug);
    const footer = html.match(/<footer\b[\s\S]*?<\/footer>/)?.[0];
    assert.ok(footer, `${slug}: missing footer`);
    assert.doesNotMatch(footer, /(?<!\d)(?:1925|165)(?!\d)/u, slug);
    const hero = html.match(/<header[^>]+data-v2-hero[\s\S]*?<\/header>/)?.[0];
    assert.ok(hero?.includes(data.heroLead));
    assert.ok(hero.includes(data.demo.url.replaceAll('&', '&amp;')));
    assert.equal(new URL(data.demo.url).searchParams.get('gameid'), data.gameId);
    const mechanic = html.match(/<section[^>]+id="mechanic"[\s\S]*?<\/section>/)?.[0];
    assert.ok(mechanic);
    assert.equal(count(mechanic, /<button\b[^>]*\bdata-step-button=/g), 3);
    assert.equal(count(mechanic, /<li\b[^>]*\bdata-step-panel\b/g), 3);
    for (const step of data.mechanicSteps) assert.ok(mechanic.includes(step), `${slug}: missing mechanic step`);
    const gallery = html.match(/<section[^>]+aria-labelledby="game-screens-title"[\s\S]*?<\/section>/)?.[0];
    assert.ok(gallery);
    assert.equal(count(gallery, /<img\b/g), 3);
    for (const [index, screenshot] of data.screenshots.entries()) {
      const suffix = ['main', 'rules-1', 'rules-2'][index];
      assert.equal(screenshot.src, `/assets/games/screens/${slug}-${suffix}.webp`);
      const image = gallery.match(new RegExp(`<img src="${screenshot.src}"[^>]+>`))?.[0];
      assert.ok(image?.includes(`alt="${screenshot.alt}" width="${screenshot.width}" height="${screenshot.height}" loading="lazy"`));
      const bytes = await readFile(new URL(`../dist${screenshot.src}`, import.meta.url));
      assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
    }
    assert.equal(count(html, /<table\b[^>]*class="gv2-specs"/g), 1);
    const specs = html.match(/<table[^>]+class="gv2-specs"[\s\S]*?<\/table>/)?.[0];
    assert.ok(specs, `${slug}: missing specs`);
    assert.match(html, /class="gv2-panel gv2-faq"[\s\S]*?<details>/);
    assert.equal(html.includes('class="gv2-editions"'), data.relatedGames.length > 0);
    const industryMetrics = [data.rtpSourceType, data.volatilitySourceType].filter((type) => type === 'industry').length;
    assert.equal(count(heroStats, /原廠未公布，參考業界資料/g), industryMetrics, `${slug}: hero industry notes`);
    assert.equal(count(specs, /原廠未公布，參考業界資料/g), industryMetrics, `${slug}: specs industry notes`);
    const visibleMax = formatMaxWin(data.maxWinMultiplier, data.maxWinLabelOriginal);
    assert.ok(heroStats.includes(visibleMax), `${slug}: maximum win missing from hero`);
    assert.ok(specs.includes(visibleMax), `${slug}: maximum win missing from specs`);
    if (data.rtp) {
      const rtp = `${data.rtp.toFixed(2)}%`;
      assert.ok(heroStats.includes(rtp), `${slug}: RTP missing from hero`);
      assert.ok(specs.includes(rtp), `${slug}: RTP missing from specs`);
    }
    continue;
  }
  assert.doesNotMatch(html, /原廠未公布，待查|原廠產品頁識別|51000X|25000X/);
  const sampleData = entries.get(slug);
  assert.equal(sampleData.rtp, 96.19);
  assert.equal(sampleData.rtpSourceType, 'industry');
  assert.equal(sampleData.volatilityNormalized, 'very-high');
  assert.equal(sampleData.volatilitySourceType, 'industry');
  const industryNote = '<small class="gv2-metric-note"> 原廠未公布，參考業界資料</small>';
  const rtp = `96.19%${industryNote}`;
  const volatility = `極高／極高（5/5）${industryNote}`;
  assert.ok(heroStats.includes(`<dt>回報率</dt><dd>${rtp}</dd>`));
  assert.ok(heroStats.includes(`<dt>波動度</dt><dd>${volatility}</dd>`));
  const summary = html.match(/<dl class="gv2-summary">[\s\S]*?<\/dl>/)?.[0] ?? '';
  assert.match(summary, /id="summary-max-win"[^>]*>\s*<dt>最高倍數<\/dt><dd>51,000 倍<\/dd>/);
  assert.ok(summary.includes(rtp));
  assert.ok(summary.includes(volatility));

  assert.equal(count(html, /<table\b[^>]*class="gv2-specs"/g), 1);
  const specs = html.match(/<table[^>]+class="gv2-specs"[\s\S]*?<\/table>/)?.[0] ?? '';
  assert.match(specs, /<th scope="row">最高倍數<\/th><td>51,000 倍<\/td>/);
  assert.ok(specs.includes(`<th scope="row">回報率（RTP）</th><td>${rtp}</td>`));
  assert.ok(specs.includes(`<th scope="row">波動度</th><td>${volatility}</td>`));
  assert.ok(specs.includes('<th scope="row">盤面大小</th><td>6 × 5</td>'));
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
    assert.equal(cell?.split('</span>').at(-1).trim(), ['51,000 倍', '25,000 倍'][index], `${edition}: incorrect max win in comparison`);
  }
  assert.match(comparison, /2022 年 3 月 23 日/);
  assert.match(comparison, /2026 年 1 月 28 日/);

  const pending = html.match(/<summary>查看待查項目<\/summary>[\s\S]*?<\/details>/)?.[0];
  assert.ok(pending);
  assert.doesNotMatch(pending, /<dt>(?:回報率（RTP）|波動度|盤面大小)<\/dt>/);
  for (const label of ['命中率', '完整符號賠付表']) {
    assert.ok(pending.includes(`<dt>${label}</dt><dd>待查</dd>`));
  }
  const faq = html.match(/<section[^>]+class="gv2-panel gv2-faq"[\s\S]*?<\/section>/)?.[0];
  assert.ok(faq, 'Missing FAQ');
  const details = [...faq.matchAll(/<details\b[^>]*>[\s\S]*?<\/details>/g)].map(([item]) => item);
  assert.equal(details.length, 5);
  assert.equal(entries.get(slug).bonusBuy, true);
  assert.ok(html.includes('<dt>購買免費遊戲</dt><dd>支援</dd>'));
  assert.ok(!pending.includes('<dt>購買免費遊戲</dt>'));
  assert.ok(details[3].includes('當前投注額的 100 倍'));
  assert.match(details[0], /^<details open[^>]*>\s*<summary>/);
  assert.match(details[1], /<p>[^<]*96\.19%[^<]*原廠未公布，參考業界資料/);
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

console.log(`PASS: ${routes.length} game routes checked, including the Thunder Hammer sample, nine RSG, ten PG SOFT and ten ATG and ten JILI V2 pages.`);
