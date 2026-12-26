import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { decodeHTML } from 'entities';
import { checkBuiltHtml } from './built-ban-check.mjs';
import {
  advanceLab, cascadeMatches, CASCADE_FRAMES, CASCADE_NOTE, CASCADE_STEPS, INITIAL_LAB,
  LAB_TITLES, MULTIPLIERS, PAYLINE, PAYOUT_BOARD, PAYOUT_MODES, PAYOUT_NOTE, payoutMarks,
  RESPIN_FRAMES, RESPIN_NOTE, RESPIN_STEPS,
} from '../src/lib/mechanism-lab.mjs';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
const [logic, component, page, hashes] = await Promise.all([
  read('../src/lib/mechanism-lab.mjs'), read('../src/components/MechanismLab.tsx'),
  read('../src/pages/slots/index.astro'), read('../data/tw-casino-queue/casino-host-hashes.json'),
]);
const extractSection = (source) => source.match(/<section\b[^>]*id="mechanism-lab"[\s\S]*?<\/section>/)?.[0];
const casinoHosts = new Set(JSON.parse(hashes));
const forbiddenCopy = /\b(?:RTP|Scatter|Wild|Free Spins?|Hold (?:and|&) Spin|Multiplier|Paytable|vs)\b|娛樂城|賭場|百家樂|\b(?:Bet365|Caesars|Roobet|Unibet|Bitstarz|LeoVegas|Betway|Rollbit|Duelbits|Gamdom|888casino)\b/i;
const visibleCopy = (html) => decodeHTML(html.replace(/<[^>]*>/g, ' '));
assert.doesNotMatch(logic, /\b(?:random|setTimeout|setInterval|document|window)\b/);
const localized = [...(logic + component).matchAll(/[^\n'"]+[\u3400-\u9fff][^\n'"<>]*/g)].map(([line]) => line).join('\n');
assert.doesNotMatch(localized + visibleCopy(extractSection(page)), forbiddenCopy);
assert.deepEqual(checkBuiltHtml(logic + component + extractSection(page), casinoHosts), []);
assert.match(page, /<MechanismLab client:visible/);
assert.equal(PAYOUT_BOARD.length, 30);
assert.deepEqual(PAYLINE, [12, 13, 14, 15, 16, 17]);
assert.deepEqual(payoutMarks('line'), [12, 13, 14, 15]);
assert.deepEqual(payoutMarks('anywhere'), [3, 7, 12, 13, 14, 15, 21, 28]);
assert.equal(payoutMarks('anywhere').filter((cell) => !PAYLINE.includes(cell)).length, 4);
assert.deepEqual(MULTIPLIERS.map((value) => `×${value}`), ['×1', '×2', '×4', '×8']);

for (const [index, frame] of CASCADE_FRAMES.entries()) {
  assert.deepEqual(frame.map(({ cell }) => cell).sort((a, b) => a - b), Array.from({ length: 16 }, (_, cell) => cell));
  assert.equal(new Set(frame.map(({ id }) => id)).size, 16);
  const bottom = frame.filter(({ cell }) => [12, 13, 14].includes(cell));
  if (index === 4) {
    assert.equal(new Set(bottom.map(({ shape }) => shape)).size, 3, 'Refill must end the round');
    assert.deepEqual(cascadeMatches(frame), []);
    break;
  }
  assert.deepEqual(bottom.map(({ shape }) => shape), Array(3).fill(['c', 't', 'd', 's'][index]));
  assert.deepEqual(cascadeMatches(frame), bottom.map(({ id }) => id));
  const next = CASCADE_FRAMES[index + 1];
  for (const original of frame) {
    const survivor = next.find(({ id }) => id === original.id);
    if (bottom.includes(original)) assert.equal(survivor, undefined, 'Winning symbols are removed');
    else {
      assert.equal(survivor.shape, original.shape);
      assert.equal(survivor.cell, original.cell + (original.cell % 4 < 3 ? 4 : 0), 'Survivors must drop within their own column');
    }
  }
  assert.deepEqual(next.filter(({ id }) => !frame.some((token) => token.id === id)).map(({ cell }) => cell), [0, 1, 2]);
}

assert.deepEqual(RESPIN_FRAMES.map(({ added }) => added), [[], [1, 7, 13], [], [10], [], [], []]);
assert.deepEqual(RESPIN_FRAMES.map(({ remaining }) => remaining), [3, 3, 2, 3, 2, 1, 0]);
for (const [index, frame] of RESPIN_FRAMES.entries()) {
  if (!index) continue;
  assert.deepEqual(frame.locked, [...RESPIN_FRAMES[index - 1].locked, ...frame.added]);
  assert.equal(new Set(frame.locked).size, frame.locked.length);
  assert.ok(frame.locked.every((cell) => cell >= 0 && cell < 15));
}
const actionScript = ['show', 'anywhere', 'show', ...Array(5).fill('cascade'), ...Array(7).fill('respin')];
const run = () => actionScript.reduce((state, action) => advanceLab(state, action), INITIAL_LAB);
assert.deepEqual(run(), { mode: 'anywhere', payout: 1, cascade: 4, respin: 6 });
assert.deepEqual(run(), run(), 'Repeat the same teaching outcomes');
const resets = ['reset-payout', 'reset-cascade', 'reset-respin'];
assert.deepEqual(resets.reduce((state, action) => advanceLab(state, action), run()), INITIAL_LAB);
assert.deepEqual(INITIAL_LAB, { mode: 'line', payout: 0, cascade: 0, respin: 0 });
assert.equal(advanceLab(advanceLab(INITIAL_LAB, 'show'), 'anywhere').payout, 0, 'Switching rules clears the previous result');

if (process.argv.includes('--built')) {
  const [slots, guide] = await Promise.all([read('../dist/slots/index.html'), read('../dist/guide/index.html')]);
  assert.equal([...slots.matchAll(/<section\b[^>]*id="mechanism-lab"/g)].length, 1);
  assert.doesNotMatch(guide, /id="mechanism-lab"/);
  const lab = extractSection(slots);
  assert.ok(lab);
  assert.match(lab, /<noscript>/);
  assert.match(lab, /client="visible"/);
  assert.ok(/href="\/guide\/#screen-anatomy"[^>]*>看懂遊戲畫面/.test(slots), 'Slots jump to the screen guide');
  assert.ok(/href="#mechanism-lab"[^>]*>動手玩玩法/.test(slots), 'Slots jump to the lab');
  for (const [index, cells] of [30, 16, 15].entries()) {
    const panel = lab.match(new RegExp(`<article[^>]*id="wave-lab-panel-${index}"[\\s\\S]*?<\\/article>`))?.[0];
    assert.ok(panel);
    assert.equal(panel.split('class="wave-lab-slot"').length - 1, cells, 'Full server-rendered board');
    assert.equal((panel.match(/<use href="#lab-shape-/g) ?? []).length, [30, 16, 4][index]);
    assert.match(panel, /aria-live="polite"/);
    assert.match(panel, /重新開始/);
  }
  const text = visibleCopy(lab);
  for (const line of [...LAB_TITLES, ...Object.values(PAYOUT_MODES).flatMap(({ rule, result }) => [rule, result]),
    ...CASCADE_STEPS, ...RESPIN_STEPS, PAYOUT_NOTE, CASCADE_NOTE, RESPIN_NOTE]) assert.ok(text.includes(line), line);
  assert.doesNotMatch(text, forbiddenCopy);
  assert.deepEqual(checkBuiltHtml(lab, casinoHosts), []);
  assert.doesNotMatch(lab, /<(?:img|iframe|audio|video)\b/);

  const oldMarkers = [
    ['data-', 'payout-demo'], ['id="', 'payout-mechanism-demo"'], ['id="', 'features"'],
    ['id="', 'cascading-demo"'], ['data-', 'cascading-demo'],
  ].map((parts) => parts.join(''));
  // The existing payout island has one section attribute and one inline selector.
  const originalCounts = [2, 1, 1, 1, 1];
  oldMarkers.forEach((marker, index) => assert.equal(slots.split(marker).length - 1, originalCounts[index], marker));
  const offsets = oldMarkers.map((marker) => slots.indexOf(marker));
  assert.ok(Math.max(offsets[0], offsets[1]) < offsets[2] && offsets[2] < Math.min(offsets[3], offsets[4]));
  assert.ok(slots.indexOf(lab) < Math.min(offsets[0], offsets[1]) || slots.indexOf(lab) > Math.max(offsets[3], offsets[4]));

  const directory = new URL('../dist/games/', import.meta.url);
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const html = entry.isDirectory() && entry.name !== 'page' ? await read(`../dist/games/${entry.name}/index.html`) : null;
    if (html) assert.doesNotMatch(html, /id="(?:mechanism-lab|screen-anatomy)"|\/(?:MechanismLab|ScreenAnatomy)\.[\w-]+\.js|wave-(?:lab|screen)-(?:panel|pin)/, entry.name);
  }
}
console.log('PASS: mechanism lab fixed rules, gravity, multipliers, locked coins and reset behavior' +
  (process.argv.includes('--built') ? ', including static boards and route isolation.' : '.'));
