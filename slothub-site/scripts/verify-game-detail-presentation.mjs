import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { buildGameDetailPresentation, GAME_DETAIL_QUICK_KEYS } from '../src/lib/game-detail-presentation.mjs';
import { buildFreeGameDisplay, formatCatalogFeature, formatCatalogGrid, formatCatalogMaxWin, formatCatalogVolatility, formatCatalogWinDescription } from '../src/lib/game-detail-display.mjs';

const gamesDirectory = fileURLToPath(new URL('../src/content/games/', import.meta.url));
const distGamesDirectory = fileURLToPath(new URL('../dist/games/', import.meta.url));
const files = (await readdir(gamesDirectory)).filter((file) => file.endsWith('.md')).sort();
const records = await Promise.all(files.map(async (file) => {
  const raw = await readFile(join(gamesDirectory, file), 'utf8');
  const frontmatter = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1];
  assert.ok(frontmatter, `${file}: missing frontmatter`);
  return { slug: basename(file, '.md'), data: parse(frontmatter) };
}));
const published = records.filter((record) => record.data.status === 'published');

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
]) assert.equal(formatCatalogVolatility(input), label);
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
  assert.equal((html.match(/class="game-quick-read"/g) ?? []).length, 1, `${slug}: quick read must render once`);
  const quickReadHtml = html.match(/<section class="game-quick-read"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.equal((quickReadHtml.match(/<dt>(主要玩法|已收錄 RTP|統一波動度|最高倍數)<\/dt>/g) ?? []).length, 4, `${slug}: quick read must expose four fields`);
  assert.equal((html.match(/class="game-operation"/g) ?? []).length, 1, `${slug}: operation section must render once`);
  assert.equal((html.match(/class="game-data-section"/g) ?? []).length, 1, `${slug}: full data section must render once`);
  assert.ok(!html.includes('game-dna-pilot') && !html.includes('遊戲 DNA'), `${slug}: single-game DNA Pilot leaked`);
}

const mahjong = published.find((record) => record.slug === 'mahjong-ways');
const bigBass = published.find((record) => record.slug === 'big-bass-bonanza');
assert.ok(mahjong && bigBass, 'representative Games missing');
const mahjongPresentation = buildGameDetailPresentation(mahjong.data);
const bigBassPresentation = buildGameDetailPresentation(bigBass.data);
assert.equal(mahjongPresentation.full.rtpValues.length, 7, 'Mahjong Ways must retain seven collected RTP values');
assert.equal(mahjongPresentation.quick.rtp.hasPrimary, true, 'Mahjong Ways must retain its primary RTP');
assert.equal(mahjongPresentation.quick.rtp.valueCount, 7, 'Mahjong Ways quick read must count distinct recorded RTP values');
assert.equal(bigBassPresentation.quick.volatility.known, false, 'Big Bass volatility must remain unknown');
assert.equal(bigBassPresentation.quick.maxWin.known, false, 'Big Bass Max Win must remain unknown');
assert.equal(bigBassPresentation.full.bonusBuy, undefined, 'Big Bass Bonus Buy must remain unknown');

const mahjongHtml = await readFile(join(distGamesDirectory, 'mahjong-ways', 'index.html'), 'utf8');
const bigBassHtml = await readFile(join(distGamesDirectory, 'big-bass-bonanza', 'index.html'), 'utf8');
for (const text of ['30 秒看懂', '這款怎麼運作', '完整資料與版本', '已收錄 RTP 數值', '查看 7 個已收錄數值', '接著探索', '資料來源與可信度']) {
  assert.ok(mahjongHtml.includes(text), `Mahjong Ways: missing ${text}`);
}
assert.ok(mahjongHtml.includes('7 個已收錄數值'), 'Mahjong Ways: quick RTP count mismatch');
for (const text of ['統一波動度</dt><dd class="is-unknown">原廠未公布', '最高倍數</dt><dd class="is-unknown">原廠未公布', '購買功能</dt><dd class="is-unknown">原廠未公布']) {
  assert.ok(bigBassHtml.includes(text), `Big Bass Bonanza: missing honest unknown state ${text}`);
}
assert.doesNotMatch(mahjongHtml + bigBassHtml, /DNA 分數|完整度百分比|推薦指數|最值得玩|容易贏/);
const mahjongTrigger = published.find((record) => record.slug === 'mahjong-ways')?.data.freeGameTrigger?.trim();
assert.ok(mahjongTrigger, 'Mahjong Ways must carry the recorded official free-game rule');
assert.ok(mahjongHtml.includes(`<strong>免費遊戲：</strong>${mahjongTrigger}</p>`), 'Mahjong Ways: recorded free-game rule not rendered');
assert.doesNotMatch(mahjongHtml, /詳細觸發條件仍在對照官方規則確認中。/);
for (const slug of ['10-sparkling-crown', 'fortune-gems-jili', 'coin-tree', '3x5-joker-hold-the-spin', 'fire-spin-rsg']) {
  const html = await readFile(join(distGamesDirectory, slug, 'index.html'), 'utf8');
  const row = html.match(/<p><strong>免費遊戲：<\/strong>(.*?)<\/p>/s)?.[1];
  assert.ok(row?.startsWith(noRecord), `${slug}: unsupported free-game feature`);
  assert.match(row, />原廠遊戲頁 ↗<\/a>/);
  assert.doesNotMatch(row, />官方規則 ↗<\/a>/);
}
const stormHtml = await readFile(join(distGamesDirectory, 'storm-of-seth', 'index.html'), 'utf8');
const stormTrigger = published.find((record) => record.slug === 'storm-of-seth')?.data.freeGameTrigger?.trim();
assert.ok(stormTrigger, 'Storm of Seth must carry the recorded official free-game rule');
assert.ok(stormHtml.includes(`<strong>免費遊戲：</strong>${stormTrigger}</p>`), 'Storm of Seth: recorded free-game rule not rendered');
assert.ok(!stormHtml.includes(summaryPending), 'Storm of Seth: summary pending line still rendered');
const gatesHtml = await readFile(join(distGamesDirectory, 'gates-of-olympus', 'index.html'), 'utf8');
assert.match(gatesHtml, />高波動<\/dd>/);
assert.match(gatesHtml, /<li>累進全域倍數<\/li>/);
assert.doesNotMatch(gatesHtml, /<li>TUMBLE FEATURE<\/li>|<dd>highly volatile<\/dd>/i);
const aceHtml = await readFile(join(distGamesDirectory, 'super-ace', 'index.html'), 'utf8');
assert.match(aceHtml, />低至中波動<\/dd>/);
assert.match(aceHtml, /<p>1,024 路<\/p>/);
assert.match(aceHtml, /<li>金色卡牌<\/li>/);
const noFreeGame = published.find(({ slug }) => slug === 'fire-coins-bng');
assert.ok(noFreeGame?.data.freeGameTrigger.includes('官方規則沒有免費遊戲功能'));
const noFreeGameHtml = await readFile(join(distGamesDirectory, 'fire-coins-bng', 'index.html'), 'utf8');
assert.ok(noFreeGameHtml.includes(`<strong>免費遊戲：</strong>${noFreeGame.data.freeGameTrigger}</p>`));

const catalogHtml = await readFile(join(distGamesDirectory, 'little-farm-bng', 'index.html'), 'utf8');
assert.ok(catalogHtml.includes('官方目錄未公布'), 'catalog-overlap Game must use the official catalog missing-value label');
assert.ok(!catalogHtml.includes('原廠未公布'), 'catalog-overlap Game must not use the manufacturer missing-value label');
assert.ok(bigBassHtml.includes('原廠未公布'), 'non-catalog Game must retain the manufacturer missing-value label');

const pageSource = await readFile(new URL('../src/pages/games/[slug].astro', import.meta.url), 'utf8');
assert.match(pageSource, /buildGameDetailPresentation\(entry\.data\)/, 'shared presentation must project from the current Game record');
assert.doesNotMatch(pageSource, /GAME_DNA_PILOT_SLUG|buildGameDnaPilot|data-game-dna-pilot/, 'single-game Pilot code must be removed');

const styles = await readFile(new URL('../src/styles/global.css', import.meta.url), 'utf8');
assert.match(styles, /\.game-quick-read>dl\{[^}]*grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/, 'desktop quick read must expose four readable fields');
assert.match(styles, /@media\(max-width:620px\)[^{]*\{\.game-quick-read[^}]*[\s\S]*?\.game-data-ledger>div\{[^}]*grid-template-columns:/, 'mobile shared presentation must reflow safely');
assert.match(styles, /@media\(forced-colors:active\)\{\.game-quick-read/, 'forced-colors support missing');
assert.match(styles, /@media print\{\.game-quick-read/, 'print support missing');

console.log(`PASS: shared Game detail presentation renders for ${published.length} Games; Mahjong Ways complete data and Big Bass Bonanza honest missing states verified.`);
