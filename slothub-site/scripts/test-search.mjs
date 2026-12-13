import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { matchedSearchAlias, normalizeSearch, rankSearch } from '../src/lib/search.js';

const games = [
  { slug: 'storm-of-seth', title: '戰神賽特', secondaryTitle: 'Storm of Seth', aliases: ['Storm Seth', '戰神 賽特', '賽特'], description: 'ATG Games 遊戲', kind: '遊戲', url: '/games/storm-of-seth/', providerName: 'ATG Games', seriesName: '戰神賽特系列', installment: 1 },
  { slug: 'storm-of-seth-2-awakening', title: '戰神賽特2－覺醒之力', secondaryTitle: 'Storm of Seth 2: Awakening', aliases: ['戰神賽特2', '戰神賽特 2', '覺醒之力', 'Storm Seth 2', '戰神賽特二代'], description: 'ATG Games 遊戲', kind: '遊戲', url: '/games/storm-of-seth-2-awakening/', providerName: 'ATG Games', seriesName: '戰神賽特系列', installment: 2 },
];

const cases = [
  ['戰神賽特', ['storm-of-seth', 'storm-of-seth-2-awakening']],
  ['戰神賽特2', ['storm-of-seth-2-awakening']],
  ['覺醒之力', ['storm-of-seth-2-awakening']],
  ['Storm of Seth', ['storm-of-seth', 'storm-of-seth-2-awakening']],
  ['Storm Seth 2', ['storm-of-seth-2-awakening']],
  ['戰神 賽特', ['storm-of-seth', 'storm-of-seth-2-awakening']],
  ['賽特', ['storm-of-seth', 'storm-of-seth-2-awakening']],
];

assert.equal(normalizeSearch('Ｓｔｏｒｍ－ｏｆ　Ｓｅｔｈ'), 'stormseth');
assert.equal(normalizeSearch('雷神之槌'), normalizeSearch('雷神之錘'));
assert.equal(normalizeSearch('雷神之鎚'), normalizeSearch('雷神之錘'));
assert.equal(normalizeSearch('臺灣裡'), normalizeSearch('台灣裏'));
for (const [query, expectedOrder] of cases) {
  const actual = rankSearch(games, query).map((game) => game.slug);
  assert.deepEqual(actual.slice(0, expectedOrder.length), expectedOrder, `${query}: ${actual.join(', ')}`);
  console.log(`✓ ${query} → ${actual.join(' > ')}`);
}

const chineseGames = [
  { slug: 'dragon-legend-rsg', title: '魔龍傳奇', secondaryTitle: 'Dragon Legend', providerName: 'RSG', aliases: ['魔龙传奇'] },
  { slug: 'dragon-legend-pg-soft', title: 'Dragon Legend', providerName: 'PG SOFT' },
  { slug: 'thunder-hammer-rsg', title: '雷神之錘', providerName: 'RSG', aliases: ['雷神之鎚'] },
  { slug: 'mjolnir-jdb', title: 'Mjolnir', providerName: 'JDB Gaming', aliases: ['雷神之錘', '雷神之锤'] },
  { slug: 'hand-of-anubis', title: '阿努比斯之手', secondaryTitle: 'Hand of Anubis', providerName: 'Hacksaw Gaming' },
];
for (const [query, expected] of [
  ['魔龍傳奇', ['dragon-legend-rsg']],
  ['雷神之錘', ['thunder-hammer-rsg', 'mjolnir-jdb']],
  ['雷神之鎚', ['thunder-hammer-rsg', 'mjolnir-jdb']],
  ['雷神之槌', ['thunder-hammer-rsg', 'mjolnir-jdb']],
  ['阿努比斯之手', ['hand-of-anubis']],
]) {
  assert.deepEqual(rankSearch(chineseGames, query).map((game) => game.slug), expected, query);
}

const taiwanAliases = JSON.parse(readFileSync(new URL('../src/data/tw-search-aliases.json', import.meta.url), 'utf8'));
assert.ok(Object.keys(taiwanAliases).length >= 30, 'Expected at least 30 Taiwan queries');
const aliasedGames = new Map();
for (const [alias, slugs] of Object.entries(taiwanAliases)) {
  for (const slug of slugs) {
    if (!aliasedGames.has(slug)) {
      const raw = readFileSync(new URL(`../src/content/games/${slug}.md`, import.meta.url), 'utf8');
      const data = parse(raw.match(/^---\r?\n([\s\S]+?)\r?\n---/)?.[1]);
      assert.equal(data.status, 'published', `${alias}: alias points to unpublished game ${slug}`);
      aliasedGames.set(slug, {
        slug, title: data.displayNameZhHant ?? data.name, secondaryTitle: data.originalName ?? data.name,
        providerName: data.provider, aliases: data.aliases ?? [], taiwanAliases: [],
      });
    }
    aliasedGames.get(slug).taiwanAliases.push(alias);
  }
}
for (const [query, expected] of [
  ['賽特', 'storm-of-seth'],
  ['賽特2', 'storm-of-seth-2-awakening'],
  ['雷神之槌', 'thunder-hammer-rsg'],
  ['麻將胡了', 'mahjong-ways'],
  ['奧林匹斯', 'gates-of-olympus'],
  ['甜蜜大富翁', 'sweet-bonanza'],
  ['公主', 'starlight-princess-pragmatic-play'],
]) {
  assert.equal(rankSearch([...aliasedGames.values()], query)[0]?.slug, expected, query);
}
assert.deepEqual(taiwanAliases['賽特2'], ['storm-of-seth-2-awakening']);
assert.deepEqual(taiwanAliases['戰神'], ['storm-of-seth', 'storm-of-seth-2-awakening']);
assert.deepEqual(rankSearch([...aliasedGames.values()], '戰神', 2).map((item) => item.slug), taiwanAliases['戰神']);

const naturalMatches = ['bng-lady-fortune', '3-china-pots-bng', 'bng-thunder-of-olympus'].map((slug) => {
  const raw = readFileSync(new URL(`../src/content/games/${slug}.md`, import.meta.url), 'utf8');
  const data = parse(raw.match(/^---\r?\n([\s\S]+?)\r?\n---/)?.[1]);
  assert.equal(data.status, 'published', slug);
  return { slug, title: data.displayNameZhHant ?? data.name, aliases: data.aliases };
});
assert.equal(taiwanAliases['天宮'], undefined);
assert.deepEqual(rankSearch(naturalMatches, '天宮').map((item) => item.slug), ['bng-lady-fortune']);
assert.equal(taiwanAliases['集鴻運'], undefined);
assert.deepEqual(new Set(rankSearch(naturalMatches, '集鴻運').map((item) => item.slug)), new Set(['3-china-pots-bng', 'bng-thunder-of-olympus']));

const sameName = rankSearch([...aliasedGames.values()], '有請財神', 2);
assert.deepEqual(new Set(sameName.map((item) => item.providerName)), new Set(['rsg', 'jdb-gaming']));
assert.equal(matchedSearchAlias(aliasedGames.get('sweet-bonanza'), '甜蜜大富翁'), '甜蜜大富翁');
assert.equal(matchedSearchAlias(aliasedGames.get('mahjong-ways'), '麻將胡了'), undefined);
