import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { buildGameDetailPresentation, GAME_DETAIL_QUICK_KEYS } from '../src/lib/game-detail-presentation.mjs';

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

for (const { slug, data } of published) {
  const presentation = buildGameDetailPresentation(data);
  assert.ok(presentation, `${slug}: shared presentation missing`);
  assert.deepEqual(presentation.operation.features, [...new Set(data.features ?? [])], `${slug}: features must derive from the Game record`);
  assert.deepEqual(presentation.operation.ruleNotes, [...new Set(data.bonusFeatures ?? [])], `${slug}: rule notes must derive from the Game record`);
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
for (const text of ['統一波動度</dt><dd class="is-unknown">原廠未公布', '最高倍數</dt><dd class="is-unknown">原廠未公布', 'Bonus Buy</dt><dd class="is-unknown">原廠未公布']) {
  assert.ok(bigBassHtml.includes(text), `Big Bass Bonanza: missing honest unknown state ${text}`);
}
assert.doesNotMatch(mahjongHtml + bigBassHtml, /DNA 分數|完整度百分比|推薦指數|最值得玩|容易贏/);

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
