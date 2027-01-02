import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeHTML, decodeHTMLAttribute } from 'entities';
import { parse as parseHtml } from 'parse5';
import { parse } from 'yaml';
import { buildGameDetailPresentation, formatRecordedRtp, GAME_DETAIL_QUICK_KEYS } from '../src/lib/game-detail-presentation.mjs';
import { buildFreeGameDisplay, formatCatalogFeature, formatCatalogGrid, formatCatalogMaxWin, formatCatalogVolatility, formatCatalogWinDescription } from '../src/lib/game-detail-display.mjs';

const attr = (node, name) => node.attrs?.find((attribute) => attribute.name === name)?.value;
const hasClass = (node, name) => attr(node, 'class')?.split(/\s+/).includes(name);
const descendants = (node, match) => (node?.childNodes ?? []).flatMap((child) => [
  ...(match(child) ? [child] : []), ...descendants(child, match),
]);
const elementsWithClass = (node, name) => descendants(node, (child) => hasClass(child, name));
const anchors = (node) => descendants(node, (child) => child.tagName === 'a');
const linkLabel = (link) => descendants(link, (child) => child.nodeName === '#text')
  .map((child) => child.value).join('').trim().replace(/\s*↗$/, '');
const officialEntryLabels = new Set(['前往原廠免費試玩', '前往原廠遊戲介紹頁', '開啟原廠試玩']);

function verifyOfficialEntries(doc, { slug, intro, directDemo, url, pilotLayout }) {
  const hasEntry = intro || directDemo;
  const label = intro ? '前往原廠遊戲介紹頁' : '前往原廠免費試玩';
  const [hero, ...extraHeroes] = elementsWithClass(doc, 'game-thirty-read');
  const [dashboard, ...extraDashboards] = elementsWithClass(doc, 'wave-specs');
  assert.ok(hero && !extraHeroes.length, slug + ': expected one hero summary');
  assert.ok(dashboard && !extraDashboards.length, slug + ': expected one spec dashboard');
  const entries = elementsWithClass(hero, 'game-thirty-demo');
  const modules = elementsWithClass(doc, 'game-demo-access');
  const dashboardLinks = elementsWithClass(doc, 'wave-demo-link');
  assert.equal(entries.length, Number(hasEntry), slug + ': unexpected hero entry count');
  assert.equal(modules.length, Number(hasEntry && !pilotLayout), slug + ': unexpected demo module count');
  assert.equal(dashboardLinks.length, Number(hasEntry), slug + ': unexpected dashboard entry count');

  const allowedLinks = new Set();
  function verifyLink(links, expectedLabel, placement) {
    assert.equal(links.length, 1, slug + ': expected one official link in ' + placement);
    const [link] = links;
    assert.equal(link.tagName, 'a', slug + ': expected an anchor in ' + placement);
    assert.equal(attr(link, 'href'), url, slug + ': wrong official URL in ' + placement);
    assert.equal(attr(link, 'target'), '_blank', slug + ': official link must open in a new tab in ' + placement);
    assert.equal(attr(link, 'rel'), 'nofollow noopener noreferrer', slug + ': wrong official link attributes in ' + placement);
    assert.equal(linkLabel(link), expectedLabel, slug + ': wrong official label in ' + placement);
    allowedLinks.add(link);
  }

  if (hasEntry) {
    verifyLink(anchors(entries[0]), label, 'hero');
    assert.ok(anchors(dashboard).includes(dashboardLinks[0]), slug + ': dashboard link is outside the specs');
    verifyLink(dashboardLinks, intro ? label : '開啟原廠試玩', 'spec dashboard');
    if (!pilotLayout) verifyLink(anchors(modules[0]), label, 'standard demo module');
  }
  for (const link of anchors(doc)) {
    if (officialEntryLabels.has(linkLabel(link))) {
      assert.ok(allowedLinks.has(link), slug + ': redundant official CTA outside its designated section');
    }
  }
}


const gamesDirectory = fileURLToPath(new URL('../src/content/games/', import.meta.url));
const distGamesDirectory = fileURLToPath(new URL('../dist/games/', import.meta.url));
const files = (await readdir(gamesDirectory, { recursive: true })).filter((file) => /\.mdx?$/.test(file)).sort();
const records = await Promise.all(files.map(async (file) => {
  const raw = await readFile(join(gamesDirectory, file), 'utf8');
  const frontmatter = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1];
  assert.ok(frontmatter, `${file}: missing frontmatter`);
  const data = parse(frontmatter);
  return { slug: data.slug ?? file.replaceAll('\\', '/').replace(/(?:\/index)?\.mdx?$/, ''), data };
}));
const published = records.filter((record) => record.data.status === 'published');
const gameLinkKey = (url) => {
  const { hostname, pathname } = new URL(url);
  return hostname.replace(/^www\./, '') + pathname.replace(/\/$/, '');
};
const platformEntries = new Set(published
  .filter(({ data }) => data.demo?.accessType === 'platform-game-page' && data.demo.url)
  .map(({ data }) => gameLinkKey(data.demo.url)));

assert.ok(published.length > 0, 'Game detail presentation requires published Games');
assert.deepEqual(GAME_DETAIL_QUICK_KEYS, ['mechanism', 'rtp', 'volatility', 'max-win']);

const rulesPdf = { label: '繁中規則', url: 'https://studio.example/game-rules.pdf' };
const unknownSource = { label: '官方主圖', url: 'https://studio.example/images/game.pdf' };
const noRecord = '尚未記入免費遊戲規則。';
const pending = '此款有免費遊戲功能，詳細觸發條件仍在對照官方規則確認中。';
const summaryPending = '觸發方式見上方摘要；其他細節仍在對照官方規則確認中。';
const recordedTrigger = '官方規則沒有免費遊戲功能；這是已記錄的原文。';
const exactTrigger = buildFreeGameDisplay({ freeGameTrigger: recordedTrigger }, [rulesPdf]);
assert.equal(exactTrigger.text, recordedTrigger);
assert.equal(exactTrigger.evidence, false);
assert.equal(exactTrigger.rulesSource, undefined);
const positiveTrigger = '  出現 Scatter 時，觸發免費旋轉。  ';
assert.equal(buildFreeGameDisplay({ freeGameTrigger: positiveTrigger }).text, positiveTrigger);
assert.equal(buildFreeGameDisplay({ freeGameTrigger: '  ' }, [unknownSource]).text, noRecord);
for (const game of [
  { features: ['free-spins'] }, { tags: ['Free Game'] }, { features: ['Feature Spin'] },
  { bonusFeatures: ['Free Spins Feature'] }, { playSummary: '此款提供免費遊戲。' },
  { summary: '免費旋轉期間會增加倍數。' }, { summary: '這款有免費回合。' },
  { paylines: '免費旋轉時增加賠線。' },
]) {
  assert.equal(buildFreeGameDisplay(game).evidence, true);
  assert.equal(buildFreeGameDisplay(game).text, pending);
}
assert.equal(buildFreeGameDisplay({ summary: '4 個 Scarab（聖甲蟲）符號觸發免費遊戲。' }).text, summaryPending);
assert.equal(buildFreeGameDisplay({ playSummary: 'Scatter 符號啟動免費回合。' }).text, summaryPending);
assert.equal(buildFreeGameDisplay({ summary: '有機會觸發免費遊戲。' }).text, pending);
assert.equal(buildFreeGameDisplay({ summary: '這個符號無法觸發免費遊戲。' }).text, pending);
assert.equal(buildFreeGameDisplay({ features: ['Hold & Spin', 'Hold the Spin', 'respins', 'sticky symbols', 'Jackpot Poker', 'Expanding Wild', 'Multiplier'] }).evidence, false);
assert.equal(buildFreeGameDisplay({ summary: '官方規則沒有免費遊戲功能。' }).evidence, false);
assert.equal(buildFreeGameDisplay({}, [], [{ originalValue: { mode: 'Free Spin' } }]).evidence, true);
assert.equal(buildFreeGameDisplay({}, [], [], '備註：遊戲具備免費旋轉。').evidence, true);
const rulesOnly = buildFreeGameDisplay({}, [unknownSource, rulesPdf]);
assert.equal(rulesOnly.rulesSource, rulesPdf);
assert.equal(rulesOnly.evidence, false);
const helpHostOnly = buildFreeGameDisplay({}, [{ label: '官方入口', url: 'https://help.studio.example/game' }]);
assert.equal(helpHostOnly.evidence, false);
assert.equal(helpHostOnly.rulesSource, undefined);
const paytable = { label: '官方賠付表', url: 'https://studio.example/games/fruit/paytable' };
assert.equal(buildFreeGameDisplay({ features: ['free-spins'] }, [paytable]).rulesSource, paytable);
for (const product of [
  { label: 'JILI 官方 Game Info（類型與欄位）', url: 'https://studio.example/PlusIntro/123' },
  { label: 'RSG 官方單款頁（遊戲規則）', url: 'https://studio.example/game/fruit' },
  { label: '原廠產品頁（免費遊戲與功能規則）', url: 'https://studio.example/game/fruit' },
]) {
  const display = buildFreeGameDisplay({}, [product]);
  assert.equal(display.evidence, false);
  assert.equal(display.text, noRecord);
  assert.equal(display.rulesSource, undefined);
  assert.equal(display.gameSource, product);
}
const directory = { label: '工作室目錄（遊戲說明）', url: 'https://studio.example/studios/example' };
assert.equal(buildFreeGameDisplay({}, [directory]).rulesSource, undefined);
assert.equal(buildFreeGameDisplay({}, [directory]).gameSource, undefined);

assert.equal(formatCatalogWinDescription('Official field label: Paylines; value: 1024 ways'), '1,024 路');
assert.equal(formatCatalogWinDescription('OFFICIAL FIELD LABEL Paylines; VALUE 50 LINES'), '50 條賠線');
assert.equal(formatCatalogWinDescription('Official field label: Paylines'), undefined);
assert.equal(formatCatalogWinDescription('1 payline'), '1 條賠線');
assert.equal(formatCatalogWinDescription('64–117,649 Megaways'), '64 至 117,649 路（Megaways 動態贏法）');
assert.equal(formatCatalogWinDescription('Cluster Pays'), '群集賠付');
assert.equal(formatCatalogWinDescription('1024 ways (base bet 20)'), '1,024 路（基準投注額 20）');
assert.equal(formatCatalogMaxWin('MAX WIN: 10000x'), '10,000×');
assert.equal(formatCatalogMaxWin('Max Win: €500,000'), '最高獎額: €500,000');
assert.equal(formatCatalogGrid('six tumbling reels; official release also describes a 5×6 slot'), '6 個連鎖掉落轉軸；原廠發布稿另記為 5 × 6 盤面');
for (const [input, label] of [
  ['highly volatile', '高波動'], ['High Volatility', '高波動'], ['HIGH', '高波動'],
  ['LOW-MED', '低至中波動'], ['low-medium', '低至中波動'], ['Session Volatility: Medium', '中波動'],
  ['Extremely High', '極高波動'], ['Extremely high', '極高波動'], ['top end volatility', '極高波動'],
  ['Mid to High', '中高波動'], ['MED LOW', '低至中波動'], ['Mid Low', '低至中波動'],
  ['MED MED', '中波動'], ['LOW HIGH', '低至高波動'], ['INSANE（34.53）', '極高波動（34.53）'],
  ['Extreme (10)', '極高波動（10）'], ['3.56（1–5）', '3.56（1 至 5）'],
  ['14.10', '14.10'], ['★★☆☆☆', '★★☆☆☆'],
  ['Olympus / Hades (more volatile)', '奧林帕斯模式／黑帝斯模式（波動較高）'],
  ['Low→Med/High', '低波動至中／高波動'], ['Low→Ultra', '低波動至極高波動'],
  ['High - Very High', '高波動至極高波動'],
  ['-', undefined], ['unrecognized wording', undefined],
]) assert.equal(formatCatalogVolatility(input), label);
for (const { slug, data } of records) {
  if (data.volatilityOriginal === undefined || data.volatilityOriginal === '-') continue;
  assert.ok(formatCatalogVolatility(data.volatilityOriginal), `${slug}: unmapped volatilityOriginal "${data.volatilityOriginal}"`);
}
const doggie = published.find(({ slug }) => slug === 'doggie-star-simpleplay');
assert.equal(doggie?.data.volatilitySourceType, 'official');
assert.equal(buildGameDetailPresentation(doggie.data).quick.volatility.value, 'very-high');
const doggieHtml = await readFile(join(distGamesDirectory, doggie.slug, 'index.html'), 'utf8');
assert.match(doggieHtml, /<dt>波動度<\/dt>\s*<dd[^>]*>\s*極高波動/);
for (const [input, label] of [
  ['TUMBLE FEATURE', '連鎖消除'], ['progressive global multiplier', '累進全域倍數'],
  ['Free Game', '免費遊戲'], ['Free Spin', '免費旋轉'], ['Free Spins Feature', '免費旋轉'],
  ['Cascading Wins', '連鎖消除'], ['Golden Card', '金色卡牌'], ['10 Free Spins', '10 次免費旋轉'],
  ['Three to five Scatters award ten to twenty Free Spins', '3 至 5 個散佈符號可獲得 10 至 20 次免費旋轉'],
  ['Soul Fire（靈魂之火）：可加乘。', 'Soul Fire（靈魂之火）：可加乘。'],
  ['Untranslated Feature Name', undefined],
]) assert.equal(formatCatalogFeature(input), label);

for (const { slug, data } of published) {
  const presentation = buildGameDetailPresentation(data);
  assert.ok(presentation, `${slug}: shared presentation missing`);
  assert.deepEqual(presentation.operation.features, [...new Set(data.features ?? [])], `${slug}: features must derive from the Game record`);
  assert.deepEqual(presentation.operation.ruleNotes, [...new Set((data.bonusFeatures ?? []).map(formatCatalogFeature).filter(Boolean))], `${slug}: rule notes must derive from the Game record`);
  assert.equal(presentation.quick.mechanism.known, Boolean(data.winMechanism && data.winMechanism !== 'other'), `${slug}: mechanism state mismatch`);
  assert.equal(presentation.quick.rtp.hasPrimary, typeof data.rtp === 'number' && Number.isFinite(data.rtp), `${slug}: primary RTP state mismatch`);
  const recordedRtp = [...new Set([data.rtp, ...(data.rtpVariants ?? [])].filter((value) => typeof value === 'number' && Number.isFinite(value)))];
  assert.deepEqual(presentation.quick.rtp.values, recordedRtp, `${slug}: recorded RTP values mismatch`);
  assert.equal(presentation.quick.rtp.hasRecordedValues, recordedRtp.length > 0, `${slug}: recorded RTP availability mismatch`);
  assert.equal(presentation.quick.rtp.valueCount, recordedRtp.length, `${slug}: distinct RTP count mismatch`);
  assert.equal(presentation.quick.volatility.known, Boolean(data.volatilityNormalized ?? data.volatility), `${slug}: volatility state mismatch`);
  assert.equal(presentation.quick.maxWin.known, data.maxWinMultiplier !== undefined, `${slug}: Max Win state mismatch`);
  assert.equal(presentation.trust.sourceCount, data.sources?.length || (data.source ? 1 : 0), `${slug}: source count mismatch`);

  const html = await readFile(join(distGamesDirectory, slug, 'index.html'), 'utf8');
  const demo = data.demo;
  const directDemo = Boolean(demo?.status === 'available' && demo.url && demo.accessType === 'direct-demo');
  const intro = Boolean(demo?.status === 'available' && demo.url && demo.accessType === 'official-game-page');
  const hero = html.match(/<section class="game-thirty-read"[^>]*>([\s\S]*?)<\/section>/)?.[1];
  const quick = html.match(/<section class="game-quick-read"[^>]*>([\s\S]*?)<\/section>/)?.[1];
  const ledger = html.match(/<dl class="game-data-ledger">([\s\S]*?)<\/dl>/)?.[1];
  for (const pattern of [
    /<title>([^<]*)<\/title>/,
    /<meta property="og:title" content="([^"]*)"/,
  ]) {
    const value = html.match(pattern)?.[1];
    assert.ok(value, slug + ': missing title metadata');
    assert.equal(decodeHTML(value).includes('試玩'), directDemo, slug + ': title must follow the official direct entry');
  }
  const storedDescription = data.seoDescription ?? data.summary;
  for (const pattern of [
    /<meta name="description" content="([^"]*)"/,
    /<meta property="og:description" content="([^"]*)"/,
  ]) {
    const value = html.match(pattern)?.[1];
    assert.ok(value, slug + ': missing description metadata');
    assert.equal(decodeHTMLAttribute(value), storedDescription, slug + ': description must match the Game record');
  }
  const schemas = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)]
    .map(([, json]) => JSON.parse(json));
  const gameSchema = schemas.find((schema) => schema['@type'] === 'VideoGame');
  assert.equal(gameSchema?.description, storedDescription, slug + ': JSON-LD description must match the Game record');
  if (!directDemo) {
    assert.doesNotMatch(storedDescription, /試玩/, slug + ': description mentions an unverified direct demo');
    assert.doesNotMatch(JSON.stringify(schemas), /試玩/, slug + ': JSON-LD mentions an unverified direct demo');
  }
  assert.doesNotMatch(html, /本頁附原廠免費試玩入口|展示展示/, slug + ': rewritten description leaked');
  for (const [, url] of html.matchAll(/<a\b[^>]*\bhref="(https?:\/\/[^"]+)"/g)) {
    assert.ok(!platformEntries.has(gameLinkKey(url)), slug + ': platform entry leaked');
  }
  // V2 layout assertions live in verify-game-v2.mjs.
  if (data.layoutVersion === 'v2') continue;
  assert.match(hero ?? '', /^\s*<h2[^>]*>30 秒看懂<\/h2>\s*<p>/, slug + ': hero must open with the summary');
  assert.doesNotMatch(hero, /<dl\b/, slug + ': hero must omit the duplicated stat strip');
  for (const section of [hero, quick, ledger]) {
    assert.doesNotMatch(section ?? '', /<dd[^>]*>\s*(?:原廠未公布|官方目錄未公布|<\/dd>)|缺值不等於不支援/, slug + ': empty cell leaked');
  }
  verifyOfficialEntries(parseHtml(html), { slug, intro, directDemo, url: demo?.url, pilotLayout: data.pilotLayout });
  const dashboard = html.match(/<dl class="wave-specs"[^>]*>[\s\S]*?<\/dl>/)?.[0];
  assert.ok(dashboard, slug + ': missing spec dashboard');
  assert.deepEqual([...dashboard.matchAll(/<dt>([^<]+)<\/dt>/g)].map(([, label]) => label), ['波動度', '最高倍數', '買免費遊戲', intro ? '原廠遊戲介紹' : '原廠試玩', '玩家回報率'], slug + ': spec dashboard labels');
  assert.equal(html.includes('class="wave-version-note"'), new Set(data.rtpVariants ?? []).size > 1, slug + ': note must match this game’s distinct RTP variants');
  assert.doesNotMatch(html, /official\s+field\s+label/i, `${slug}: internal field label leaked`);
  assert.doesNotMatch(html, /原廠未公布免費遊戲規則。|官方目錄未列出免費遊戲規則。/, `${slug}: obsolete free-game fallback leaked`);
  const freeGameRow = html.match(/<p><strong>免費遊戲：<\/strong>(.*?)<\/p>/s)?.[1];
  assert.ok(freeGameRow, `${slug}: missing free-game row`);
  if (!data.freeGameTrigger?.trim()) {
    assert.doesNotMatch(freeGameRow, /官方規則沒有免費遊戲功能/, `${slug}: invented explicit absence`);
    const expected = buildFreeGameDisplay(data);
    if (expected.evidence) assert.ok(freeGameRow.startsWith(expected.text), `${slug}: free-game evidence was ignored`);
  }
  const positions = [
    html.indexOf('class="game-file-hero"'),
    html.indexOf('class="game-quick-read"'),
    html.indexOf('class="game-operation"'),
    html.indexOf('class="game-data-section"'),
    html.indexOf('class="game-next-explore"'),
    html.indexOf('class="game-guide-rail"'),
    html.indexOf('class="game-sources"'),
  ].filter((position) => position >= 0);
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b), `${slug}: shared reading order changed`);
  const expectedQuick = [
    presentation.quick.mechanism.value && '主要玩法',
    recordedRtp.length > 0 && '已收錄玩家回報率',
    presentation.quick.volatility.value && '統一波動度',
    (presentation.quick.maxWin.value !== undefined || presentation.quick.maxWin.original) && '最高倍數',
  ].filter(Boolean);
  assert.equal(Boolean(quick), expectedQuick.length > 0, slug + ': quick section presence');
  assert.deepEqual([...(quick ?? '').matchAll(/<dt>([^<]+)<\/dt>/g)].map(([, label]) => label), expectedQuick, slug + ': quick cells');
  assert.equal((html.match(/class="game-operation"/g) ?? []).length, 1, `${slug}: operation section must render once`);
  assert.equal(html.includes('class="game-data-section"'), Boolean(ledger?.includes('<dt>')), slug + ': empty ledger');
  assert.ok(!html.includes('game-dna-pilot') && !html.includes('遊戲 DNA'), `${slug}: single-game DNA Pilot leaked`);
}

const mahjong = published.find((record) => record.slug === 'mahjong-ways');
const bigBass = published.find((record) => record.slug === 'big-bass-bonanza');
assert.ok(mahjong && bigBass, 'representative Games missing');
const mahjongPresentation = buildGameDetailPresentation(mahjong.data);
const bigBassPresentation = buildGameDetailPresentation(bigBass.data);
assert.deepEqual(mahjongPresentation.full.rtpValues, [96.92], 'Mahjong Ways must retain the RTP from the rules text');
assert.equal(mahjongPresentation.quick.rtp.hasPrimary, true, 'Mahjong Ways must retain its primary RTP');
assert.equal(bigBassPresentation.quick.volatility.known, true, 'Big Bass industry volatility must render');
assert.equal(bigBassPresentation.quick.maxWin.known, true, 'Big Bass industry Max Win must render');
assert.equal(bigBassPresentation.full.bonusBuy, undefined, 'Big Bass Bonus Buy must remain unknown');

const mahjongHtml = await readFile(join(distGamesDirectory, 'mahjong-ways', 'index.html'), 'utf8');
const bigBassHtml = await readFile(join(distGamesDirectory, 'big-bass-bonanza', 'index.html'), 'utf8');
const mahjongV2 = mahjong.data.layoutVersion === 'v2';
const mahjongSections = mahjongV2
  ? ['data-game-layout="v2"', '玩法流程', '遊戲資料', '回報率（RTP）', '接著探索', '來源與資料狀態']
  : ['30 秒看懂', '這款怎麼運作', '完整資料與版本', '已收錄玩家回報率數值', '接著探索', '資料來源與可信度'];
for (const text of mahjongSections) {
  assert.ok(mahjongHtml.includes(text), `Mahjong Ways: missing ${text}`);
}
assert.match(mahjongHtml, mahjongV2
  ? /<th scope="row">回報率（RTP）<\/th><td>96\.92%<\/td>/
  : /<dt>已收錄玩家回報率<\/dt><dd>96\.92%<\/dd>/);
for (const [slug, value] of [
  ['fortune-tiger', 96.81],
  ['mahjong-ways', 96.92],
  ['fortune-ox', 96.75],
  ['fortune-rabbit', 96.75],
  ['mahjong-ways-2', 96.95],
]) {
  const html = await readFile(join(distGamesDirectory, slug, 'index.html'), 'utf8');
  const isV2 = published.find((record) => record.slug === slug).data.layoutVersion === 'v2';
  const rtpRow = html.match(isV2
    ? /<th scope="row">回報率（RTP）<\/th>\s*<td>([\s\S]*?)<\/td>/
    : /<dt>已收錄玩家回報率數值<\/dt>\s*<dd>([\s\S]*?)<\/dd>/)?.[1];
  assert.deepEqual(rtpRow?.match(/\d+\.\d+%/g), [formatRecordedRtp(value)], slug + ': scale marks must not appear as RTP values');
}
const bigBassDashboard = bigBassHtml.match(/<dl class="wave-specs"[^>]*>[\s\S]*?<\/dl>/)[0];
const bigBassHeroStats = bigBassHtml.match(/<dl class="vc-stats"[^>]*>[\s\S]*?<\/dl>/)?.[0];
assert.ok(bigBassHeroStats, 'Big Bass Bonanza must show core metrics in the hero');
assert.deepEqual([...bigBassHeroStats.matchAll(/<dt>([^<]+)<\/dt>/g)].map(([, label]) => label),
  ['回報率', '最高倍數', '波動度', '購買免費遊戲']);
assert.equal(bigBassHeroStats.match(/原廠未公開/g)?.length, 1, 'The missing Bonus Buy metric must stay unpublished in the hero');
assert.equal(bigBassHeroStats.match(/原廠未公布，參考業界資料/g)?.length, 2, 'Big Bass volatility and Max Win must retain industry attribution');
assert.match(bigBassHeroStats, /2,100 倍/);
assert.match(bigBassHeroStats, /中高/);
const bigBassQuick = bigBassHtml.match(/<section class="game-quick-read"[^>]*>[\s\S]*?<\/section>/)?.[0] ?? '';
assert.match(bigBassQuick, /<dt>統一波動度<\/dt><dd>中高(?:<small\b|<\/dd>)/);
assert.match(bigBassQuick, /<dt>最高倍數<\/dt><dd>2,100×(?:<small\b|<\/dd>)/);
assert.doesNotMatch(bigBassHtml.replace(bigBassDashboard, '').replace(bigBassHeroStats, ''), /<dt>購買功能<\/dt>/, 'Unknown Bonus Buy must stay absent from the quick/full data');
assert.match(bigBassDashboard, /中高波動/);
assert.match(bigBassDashboard, /2,100 倍/);
for (const label of ['買免費遊戲']) {
  assert.match(bigBassDashboard, new RegExp(`<dt>${label}</dt>\\s*<dd class="wave-unknown">\\s*未公開\\s*</dd>`));
}
assert.doesNotMatch(mahjongHtml + bigBassHtml, /DNA 分數|完整度百分比|推薦指數|最值得玩|容易贏/);
const mahjongTrigger = published.find((record) => record.slug === 'mahjong-ways')?.data.freeGameTrigger?.trim();
assert.ok(mahjongTrigger, 'Mahjong Ways must carry the recorded official free-game rule');
assert.ok(mahjongHtml.includes(`<strong>免費遊戲：</strong>${mahjongTrigger}</p>`), 'Mahjong Ways: recorded free-game rule not rendered');
assert.doesNotMatch(mahjongHtml, /詳細觸發條件仍在對照官方規則確認中。/);
for (const slug of ['10-sparkling-crown', 'fortune-gems-jili', 'coin-tree', '3x5-joker-hold-the-spin']) {
  const html = await readFile(join(distGamesDirectory, slug, 'index.html'), 'utf8');
  const record = published.find((item) => item.slug === slug);
  // V2 pages no longer render the legacy free-game paragraph. Keep the same guarantee:
  // no unsupported free-game rule is recorded, and the official game page stays linked.
  if (record?.data.layoutVersion === 'v2') {
    assert.match(html, /data-game-layout="v2"/, `${slug}: expected the V2 layout`);
    assert.ok(!record.data.freeGameTrigger?.trim(), `${slug}: unsupported free-game feature`);
    assert.doesNotMatch(html, /<strong>免費遊戲：<\/strong>/, `${slug}: legacy free-game row leaked into V2`);
    const officialUrl = record.data.demo?.url ?? record.data.source?.url;
    assert.ok(officialUrl && html.includes(officialUrl.replaceAll('&', '&amp;')), `${slug}: official game page link missing`);
    assert.doesNotMatch(html, />官方規則 ↗<\/a>/, `${slug}: official game page must not be labelled as official rules`);
    continue;
  }
  const row = html.match(/<p><strong>免費遊戲：<\/strong>(.*?)<\/p>/s)?.[1];
  assert.ok(row?.startsWith(noRecord), `${slug}: unsupported free-game feature`);
  assert.match(row, />原廠遊戲頁 ↗<\/a>/);
  assert.doesNotMatch(row, />官方規則 ↗<\/a>/);
}
// Fire Spin now records matching official symbol/expanding-reel help. That
// source must not be interpreted as evidence of a free-game feature.
const fireSpinHtml = await readFile(join(distGamesDirectory, 'fire-spin-rsg', 'index.html'), 'utf8');
const fireSpinRow = fireSpinHtml.match(/<p><strong>免費遊戲：<\/strong>(.*?)<\/p>/s)?.[1];
assert.ok(fireSpinRow?.startsWith(noRecord), 'Fire Spin: symbol/reel help must not imply free games');
assert.match(fireSpinRow, /href="https:\/\/gameresource3\.rsg-games\.com\/WebUI3\/help\/FireSpin\/js\/lang\.bundle\.js"/);
assert.match(fireSpinRow, />官方規則 ↗<\/a>/);
assert.doesNotMatch(fireSpinRow, />原廠遊戲頁 ↗<\/a>/);
const stormHtml = await readFile(join(distGamesDirectory, 'storm-of-seth', 'index.html'), 'utf8');
const storm = published.find((record) => record.slug === 'storm-of-seth');
const stormTrigger = storm?.data.freeGameTrigger?.trim();
assert.ok(stormTrigger, 'Storm of Seth must carry the recorded official free-game rule');
if (storm.data.layoutVersion === 'v2') {
  assert.match(stormHtml, /data-game-layout="v2"/);
  const flow = stormHtml.match(/<ol class="gv2-steps">[\s\S]*?<\/ol>/)?.[0] ?? '';
  assert.match(flow, /<p>集滿 4 隻聖甲蟲觸發免費遊戲；期間每次出現靈魂之火，倍數都可持續累積。<\/p>/, 'Storm of Seth: recorded free-game rule missing from the V2 mechanic flow');
} else {
  assert.ok(stormHtml.includes(`<strong>免費遊戲：</strong>${stormTrigger}</p>`), 'Storm of Seth: recorded free-game rule not rendered');
}
assert.ok(!stormHtml.includes(summaryPending), 'Storm of Seth: summary pending line still rendered');
const gatesHtml = await readFile(join(distGamesDirectory, 'gates-of-olympus', 'index.html'), 'utf8');
assert.match(gatesHtml, />高波動<\/dd>/);
assert.match(gatesHtml, /<li>累進全域倍數<\/li>/);
assert.doesNotMatch(gatesHtml, /<li>TUMBLE FEATURE<\/li>|<dd>highly volatile<\/dd>/i);
const aceHtml = await readFile(join(distGamesDirectory, 'super-ace', 'index.html'), 'utf8');
const ace = published.find(({ slug }) => slug === 'super-ace');
if (ace?.data.layoutVersion === 'v2') {
  // V2 keeps the same recorded facts in its hero stats, spec table and mechanic flow.
  assert.match(aceHtml, /data-game-layout="v2"/);
  assert.match(aceHtml, /<dt>波動度<\/dt><dd>低至中波動/);
  assert.match(aceHtml, /<th scope="row">波動度<\/th><td>低至中波動<\/td>/);
  assert.match(aceHtml, /主要玩法<\/th><td>1,024 路<\/td>/);
  assert.ok(ace.data.bonusFeatures?.includes('Golden Card'), 'super-ace: recorded Golden Card feature missing');
  assert.match(aceHtml, /黃金撲克/, 'super-ace: Golden Card feature not described');
} else {
  assert.match(aceHtml, />低至中波動<\/dd>/);
  assert.match(aceHtml, /<p>1,024 路<\/p>/);
  assert.match(aceHtml, /<li>金色卡牌<\/li>/);
}
const noFreeGame = published.find(({ slug }) => slug === 'fire-coins-bng');
assert.ok(noFreeGame?.data.freeGameTrigger.includes('官方規則沒有免費遊戲功能'));
const noFreeGameHtml = await readFile(join(distGamesDirectory, 'fire-coins-bng', 'index.html'), 'utf8');
assert.ok(noFreeGameHtml.includes(`<strong>免費遊戲：</strong>${noFreeGame.data.freeGameTrigger}</p>`));

const catalogHtml = await readFile(join(distGamesDirectory, 'little-farm-bng', 'index.html'), 'utf8');
assert.doesNotMatch(catalogHtml, /<dd[^>]*>\s*(?:官方目錄未公布|原廠未公布)/);

const pageSource = await readFile(new URL('../src/pages/games/[slug].astro', import.meta.url), 'utf8');
assert.match(pageSource, /buildGameDetailPresentation\(entry\.data\)/, 'shared presentation must project from the current Game record');
assert.doesNotMatch(pageSource, /GAME_DNA_PILOT_SLUG|buildGameDnaPilot|data-game-dna-pilot/, 'single-game Pilot code must be removed');

const styles = await readFile(new URL('../src/styles/global.css', import.meta.url), 'utf8');
assert.match(styles, /\.game-quick-read>dl\{[^}]*grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/, 'desktop quick read must expose four readable fields');
assert.match(styles, /@media\(max-width:620px\)[^{]*\{\.game-quick-read[^}]*[\s\S]*?\.game-data-ledger>div\{[^}]*grid-template-columns:/, 'mobile shared presentation must reflow safely');
assert.match(styles, /@media\(forced-colors:active\)\{\.game-quick-read/, 'forced-colors support missing');
assert.match(styles, /@media print\{\.game-quick-read/, 'print support missing');

console.log(`PASS: shared Game detail presentation renders for ${published.length} Games; Mahjong Ways complete data and Big Bass Bonanza industry metrics/missing Bonus Buy verified.`);
