import assert from 'node:assert/strict';
import { normalizeSearch, rankSearch } from '../src/lib/search.js';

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
