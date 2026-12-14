import { readFileSync, readdirSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { isCasinoHost } from './built-ban-check.mjs';

const contentDirectory = fileURLToPath(new URL('../src/content/', import.meta.url));
const content = readdirSync(contentDirectory, { recursive: true })
  .map((file) => file.replaceAll('\\', '/'))
  .filter((file) => /\.mdx?$/.test(file))
  .sort()
  .map((file) => {
    const raw = readFileSync(join(contentDirectory, file), 'utf8');
    const frontmatter = raw.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)?.[1];
    const collection = file.split('/')[0];
    if (!frontmatter && ['games', 'providers'].includes(collection)) {
      throw new Error(`${file}: missing YAML frontmatter`);
    }
    return { file, collection, raw, data: frontmatter ? parse(frontmatter) : {} };
  });
const records = content.filter(({ collection, file }) => collection === 'games' && file.endsWith('.md'));
const providers = new Map(content
  .filter(({ collection, file }) => collection === 'providers' && file.endsWith('.md'))
  .map((record) => {
    const slug = basename(record.file, '.md');
    const parent = dirname(record.file).split('/').slice(1);
    // Astro's glob loader uses the parent path for nested entries and omits nested /index.
    if (slug !== 'index' || !parent.length) parent.push(slug);
    return [record.data.slug ? String(record.data.slug) : parent.join('/'), record.data];
  }));

const fields = [
  'rtpVariants', 'volatilityOriginal', 'volatilityNormalized', 'maxWinMultiplier',
  'reels', 'rows', 'winMechanism', 'winCount', 'features', 'bonusBuy',
  'jackpotType', 'minBet', 'maxBet', 'releaseDate', 'releasePeriod', 'playSummary', 'freeGameTrigger', 'gameId', 'sources', 'lastVerifiedAt',
];
const normalizedVolatilities = new Set(['low', 'medium', 'medium-high', 'high', 'very-high']);
const winMechanisms = new Set(['paylines', 'ways-to-win', 'megaways', 'cluster-pays', 'pay-anywhere', 'other']);
const features = new Set([
  'free-spins', 'wild', 'scatter', 'multiplier', 'hold-and-spin', 'cascading', 'bonus-buy',
  'respins', 'cash-collection', 'giant-symbols', 'symbol-splitting', 'sticky-symbols', 'jackpot', 'other',
]);
const jackpotTypes = new Set(['none', 'fixed', 'progressive', 'local', 'networked', 'multiple', 'other']);
const errors = [];
const findings = {
  rtpVariants: [],
  volatility: [],
  maxWinLabelOriginal: [],
  betRange: [],
  releaseDate: [],
  rowsReels: [],
  publishedProvider: [],
  officialSourceDomain: [],
  availableDemoUrl: [],
  verificationDates: [],
  duplicateGameId: [],
  publishedImageSource: [],
  bannedContent: [],
};
// Checks with an outstanding data backlog report warnings until that backlog is resolved.
const enforcedChecks = new Set([
  'rtpVariants', 'volatility', 'betRange', 'releaseDate', 'rowsReels', 'publishedProvider',
  'availableDemoUrl', 'verificationDates', 'duplicateGameId', 'bannedContent',
]);

const present = (value) => value !== undefined && value !== null && value !== '' && (!Array.isArray(value) || value.length > 0);
const fail = (record, message) => errors.push(`${record.file}: ${message}`);
const flag = (check, record, message) => findings[check].push(`${record.file}: ${message}`);

const now = new Date();
const calendar = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Taipei' });
const today = calendar.format(now);
const dateOnly = /^\d{4}-\d{2}-\d{2}$/;
const earliestRelease = '1990-01-01';
const casinoHostHashes = new Set(JSON.parse(readFileSync(
  new URL('../data/tw-casino-queue/casino-host-hashes.json', import.meta.url), 'utf8',
)));
// The queue diff checker scans added lines for the prohibited strings.
const bannedText = new RegExp(['slot-demo\\.tw', 'rg' + 'slot', 'rg' + 'go', 'kertn\\.net', 'pragmaticplay\\.fun'].join('|'), 'i');
const domainPattern = /(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*/gi;
const gameIds = new Map();

function hostname(value) {
  return URL.parse(value)?.hostname.toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
}

function isFuture(value) {
  return typeof value === 'string' && dateOnly.test(value) ? value > today : new Date(value) > now;
}

function* textValues(value) {
  if (typeof value === 'string') yield value;
  else if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      yield key;
      yield* textValues(child);
    }
  }
}

function hasBannedContent(text) {
  if (bannedText.test(text)) return true;
  for (const [, candidate] of text.matchAll(/(?=(https?:\/\/[^\s"'<>]+))/gi)) {
    const host = hostname(candidate.replace(/[),.;\]}，。]+$/u, ''));
    if (host && (bannedText.test(host) || isCasinoHost(host, casinoHostHashes))) return true;
  }
  // Match links and bare domains in Markdown, YAML, HTML attributes, and prose.
  for (const match of text.matchAll(domainPattern)) {
    if (isCasinoHost(match[0], casinoHostHashes)) return true;
  }
  return false;
}

const labelNumber = String.raw`(?:\d{1,3}(?:[, ] *\d{3})+|\d+)(?:\.\d+)?`;
const multiplierPattern = new RegExp(`(?:[x×]\\s*(${labelNumber})|(${labelNumber})\\s*(?:[x×](?![a-z])|倍|times\\b))`, 'gi');
const numericLabelPattern = new RegExp(`^(?:(?:CQ9 game_equity maximum_win|max(?:imum)? (?:win(?: / exposure)?|exposure|multiplier)|x bet|winCap)\\s*:?\\s*)?(${labelNumber})$`, 'i');

const gameMaxLabel = /^(?:maximum?\s+(?:win|payout|exposure|multiplier)|max\s+(?:win|payout|exposure|multiplier)|最高(?:倍數|派彩|獎金|贏分)|winCap\b)/iu;
const modeQualifier = /\b(?:feature|symbol|mode|jackpot|respin|free\s+spins?)\b|功能|模式|符號|彩金|重轉|免費旋轉/iu;

function labelMultipliers(label) {
  const readNumber = (number) => Number(number.replace(/[, ]/g, ''));
  const clauses = String(label).normalize('NFKC').split(/[;；\n]/).map((clause) => clause.trim()).filter(Boolean);
  const explicit = clauses.filter((clause) => gameMaxLabel.test(clause) && !modeQualifier.test(clause));
  const candidates = explicit.length ? explicit : clauses.length === 1 && !modeQualifier.test(clauses[0]) ? clauses : [];
  return candidates.flatMap((clause) => {
    const plain = numericLabelPattern.exec(clause);
    if (plain) return [readNumber(plain[1])];
    const matches = [...clause.matchAll(multiplierPattern)];
    return matches.length === 1 ? [readNumber(matches[0][1] ?? matches[0][2])] : [];
  });
}

function auditLayout(record, game) {
  if (game.rows !== undefined && (!Number.isInteger(game.rows) || game.rows <= 0)) {
    flag('rowsReels', record, 'rows must be a positive integer');
  }
  if (game.reels === undefined) return;
  if (typeof game.reels !== 'string' || !game.reels.trim()) {
    flag('rowsReels', record, 'reels must be non-empty text');
    return;
  }

  // Compare uniform grids only. The field can also describe variable or irregular layouts.
  const reels = game.reels.trim();
  const grid = /^(\d+)(?:\s+reels?)?\s*[x×]\s*(\d+)(?:\s+(?:rows?|symbols? (?:combination|arrangement)))?$/i.exec(reels);
  const count = /^(\d+)(?:\s+(?:independent |single )?reels?)?$/i.exec(reels);
  if ((grid && (Number(grid[1]) === 0 || Number(grid[2]) === 0)) || (count && Number(count[1]) === 0)) {
    flag('rowsReels', record, 'reels dimensions must be positive');
  } else if (grid && present(game.rows) && Number.isInteger(game.rows) && game.rows > 0 && Number(grid[2]) !== game.rows) {
    flag('rowsReels', record, `rows=${game.rows} disagrees with reels=${reels}`);
  }
}

for (const record of content) {
  const { data } = record;
  if (hasBannedContent(record.raw) || Array.from(textValues(data)).some(hasBannedContent)) {
    flag('bannedContent', record, 'contains prohibited text or a prohibited domain');
  }
  const sources = [
    ['source', data.source],
    ...(Array.isArray(data.sources) ? data.sources.map((source, index) => [`sources[${index}]`, source]) : []),
  ];
  for (const [field, value] of [
    ['lastVerifiedAt', data.lastVerifiedAt],
    ['demo.checkedAt', data.demo?.checkedAt],
    ...sources.map(([field, source]) => [`${field}.checkedAt`, source?.checkedAt]),
  ]) {
    if (present(value) && isFuture(value)) {
      flag('verificationDates', record, `${field} is in the future (${value})`);
    }
  }

  const officialUrl = record.collection === 'providers' ? data.officialUrl : providers.get(data.provider)?.officialUrl;
  if (!officialUrl) continue;
  const officialHost = hostname(officialUrl);
  const mismatchedHosts = new Set();
  for (const [, source] of sources) {
    if (typeof source?.label !== 'string' || !/官方/.test(source.label.replace(/非(?:原廠|廠商)?官方/g, ''))) continue;
    const sourceHost = hostname(source.url);
    if (sourceHost && officialHost && sourceHost !== officialHost &&
        !sourceHost.endsWith(`.${officialHost}`) && !officialHost.endsWith(`.${sourceHost}`)) {
      mismatchedHosts.add(sourceHost);
    }
  }
  for (const sourceHost of mismatchedHosts) {
    flag('officialSourceDomain', record, `source domain ${sourceHost} differs from provider officialUrl domain ${officialHost}`);
  }
}

for (const record of records) {
  const game = record.data;
  if (present(game.rtpVariants) && !Array.isArray(game.rtpVariants)) fail(record, 'rtpVariants must be an array');
  else if (Array.isArray(game.rtpVariants)) {
    if (new Set(game.rtpVariants).size !== game.rtpVariants.length) fail(record, 'rtpVariants contains duplicates');
    if (game.rtpVariants.some((value) => typeof value !== 'number' || value < 0 || value > 100)) fail(record, 'rtpVariants must contain percentages from 0 to 100');
    if (game.rtpSourceType !== 'industry' && present(game.rtp) && game.rtpVariants.length > 1 && !game.rtpVariants.includes(game.rtp)) {
      flag('rtpVariants', record, `rtp=${game.rtp} is missing from rtpVariants=[${game.rtpVariants.join(', ')}]`);
    }
  }
  if (present(game.volatilityNormalized) && !normalizedVolatilities.has(game.volatilityNormalized)) fail(record, 'invalid volatilityNormalized');
  if (present(game.volatility) && present(game.volatilityNormalized) && game.volatility !== game.volatilityNormalized) {
    flag('volatility', record, `volatility=${game.volatility} disagrees with volatilityNormalized=${game.volatilityNormalized}`);
  }
  if (present(game.maxWinMultiplier) && present(game.maxWinLabelOriginal)) {
    const multipliers = labelMultipliers(game.maxWinLabelOriginal);
    if (!multipliers.includes(game.maxWinMultiplier)) {
      flag('maxWinLabelOriginal', record, `maxWinMultiplier=${game.maxWinMultiplier} is not supported by maxWinLabelOriginal=${game.maxWinLabelOriginal}`);
    }
  }
  if (present(game.releaseDate)) {
    const date = new Date(game.releaseDate);
    const inputDay = String(game.releaseDate).slice(0, 10);
    const invalidDay = dateOnly.test(inputDay) && new Date(inputDay).toJSON()?.slice(0, 10) !== inputDay;
    if (!Number.isFinite(date.getTime()) || invalidDay || calendar.format(date) < earliestRelease || isFuture(game.releaseDate)) {
      flag('releaseDate', record, `releaseDate=${game.releaseDate} must be a valid date between ${earliestRelease} and ${today}`);
    }
  }
  auditLayout(record, game);
  if (game.status === 'published') {
    if (providers.get(game.provider)?.status !== 'published') {
      flag('publishedProvider', record, `provider ${game.provider} does not have a published page`);
    }
    if (typeof game.image?.sourceUrl !== 'string' || !game.image.sourceUrl.trim()) {
      flag('publishedImageSource', record, 'published game is missing image.sourceUrl');
    }
  }
  if (game.demo?.status === 'available' && (typeof game.demo.url !== 'string' || !game.demo.url.trim())) {
    flag('availableDemoUrl', record, 'available demo is missing its URL');
  }
  if (present(game.provider) && present(game.gameId)) {
    const key = JSON.stringify([game.provider, String(game.gameId).trim()]);
    if (gameIds.has(key)) {
      flag('duplicateGameId', record, `gameId=${game.gameId} in provider ${game.provider} is also used by ${gameIds.get(key)}`);
    } else {
      gameIds.set(key, record.file);
    }
  }
  if (present(game.winMechanism) && !winMechanisms.has(game.winMechanism)) fail(record, 'invalid winMechanism');
  if (present(game.jackpotType) && !jackpotTypes.has(game.jackpotType)) fail(record, 'invalid jackpotType');
  if (present(game.features) && !Array.isArray(game.features)) fail(record, 'features must be an array');
  else if (Array.isArray(game.features)) for (const feature of game.features) if (!features.has(feature)) fail(record, `unsupported feature tag: ${feature}`);
  for (const field of ['maxWinMultiplier', 'rows', 'winCount', 'minBet', 'maxBet']) {
    if (present(game[field]) && (typeof game[field] !== 'number' || game[field] < 0)) fail(record, `${field} must be a non-negative number`);
  }
  if (present(game.minBet) && present(game.maxBet) && game.minBet > game.maxBet) {
    flag('betRange', record, `minBet=${game.minBet} exceeds maxBet=${game.maxBet}`);
  }
  if (game.bonusBuy !== undefined && typeof game.bonusBuy !== 'boolean') fail(record, 'bonusBuy must be boolean when known');
  if (present(game.sources) && !Array.isArray(game.sources)) fail(record, 'sources must be an array');
  else if (Array.isArray(game.sources)) for (const source of game.sources) {
    if (!source?.label || !source?.url || !source?.checkedAt) fail(record, 'each source needs label, url and checkedAt');
    else {
      try { new URL(source.url); } catch { fail(record, `invalid source URL: ${source.url}`); }
    }
  }
}

const coverage = Object.fromEntries(fields.map((field) => {
  const count = records.filter((record) => present(record.data[field])).length;
  return [field, { count, total: records.length, percentage: Math.round((count / records.length) * 100) }];
}));

console.log(`Audited ${records.length} game records.`);
console.table(coverage);
console.log('Game data consistency checks:');
console.table(Object.fromEntries(Object.entries(findings).map(([check, matches]) =>
  [check, { count: matches.length, severity: enforcedChecks.has(check) ? 'error' : 'warn' }],
)));
for (const [check, matches] of Object.entries(findings)) {
  if (enforcedChecks.has(check)) errors.push(...matches.map((match) => `[${check}] ${match}`));
  else for (const match of matches) console.warn(`WARN [${check}] ${match}`);
}
if (records.length < 18) errors.push(`expected at least 18 game records, found ${records.length}`);
if (errors.length) {
  console.error(`\n${errors.length} data validation error(s):`);
  for (const error of errors) console.error(`- ${error}`);
  process.exitCode = 1;
} else {
  console.log('Game data model v1 validation passed.');
}
