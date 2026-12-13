import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { decodeHTML } from 'entities';
import { SCREEN_HEIGHT, SCREEN_WIDTH, SCREEN_ZONES } from '../src/lib/screen-anatomy.mjs';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
const [component, page, css] = await Promise.all([
  read('../src/components/ScreenAnatomy.tsx'), read('../src/pages/guide/index.astro'), read('../src/styles/global.css'),
]);
assert.deepEqual(SCREEN_ZONES.map(({ title }) => title), [
  '盤面與符號區',
  '百搭符號（可替代一般符號）',
  '免費遊戲觸發符號（集滿進免費遊戲）',
  '倍數加成區',
  '單次下注額與餘額顯示',
  '規則與賠付表按鈕（看規則跟玩家回報率的地方）',
  '自動旋轉／加速鍵',
]);
assert.deepEqual(SCREEN_ZONES.map(({ number }) => number), [1, 2, 3, 4, 5, 6, 7]);
assert.equal(new Set(SCREEN_ZONES.map(({ id }) => id)).size, 7);
for (const { region, pin, explanation } of SCREEN_ZONES) {
  const { x, y, width, height } = region;
  assert.ok(x > 0 && y > 0 && width > 0 && height > 0 && x + width < SCREEN_WIDTH && y + height < SCREEN_HEIGHT);
  assert.ok(pin.x >= x && pin.x <= x + width && pin.y >= y && pin.y <= y + height, 'Pin must identify its own zone');
  assert.ok(explanation.endsWith('。'));
}
assert.match(page, /<ScreenAnatomy client:visible/);
assert.match(component, /<svg viewBox=/);
assert.doesNotMatch(component, /<svg\s+[^>]*(?<![-\w])(?:width|height)=|<(?:img|iframe|video)\b/);
assert.match(css, /\.wave-screen-art > svg\s*\{[^}]*width:\s*100%[^}]*height:\s*auto/);
assert.match(css, /\.wave-screen-pin\s*\{[^}]*width:\s*44px[^}]*height:\s*44px/);
assert.match(css, /@media \(max-width: 760px\)\s*\{\s*\.wave-lab-panel, \.wave-screen-layout\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\)/);

if (process.argv.includes('--built')) {
  const [guide, slots] = await Promise.all([read('../dist/guide/index.html'), read('../dist/slots/index.html')]);
  assert.equal([...guide.matchAll(/<section\b[^>]*id="screen-anatomy"/g)].length, 1);
  assert.doesNotMatch(slots, /id="screen-anatomy"/);
  const section = guide.match(/<section\b[^>]*id="screen-anatomy"[\s\S]*?<\/section>/)?.[0];
  assert.ok(section);
  assert.match(section, /client="visible"/);
  assert.match(section, /href="\/slots\/#mechanism-lab"/);
  const details = section.match(/<details\b[\s\S]*?<\/details>/)?.[0];
  assert.ok(details, 'Static explanations must be accessible without hydration');
  assert.equal((details.match(/<li>/g) ?? []).length, 7);
  const pins = [...section.matchAll(/<button\b[^>]*class="wave-screen-pin"[^>]*>[\s\S]*?<\/button>/g)].map(([button]) => decodeHTML(button));
  assert.equal(pins.length, 7);
  for (const [index, { number, title, explanation }] of SCREEN_ZONES.entries()) {
    assert.ok(decodeHTML(details).includes(`<strong>${title}</strong><p>${explanation}</p>`));
    assert.ok(pins[index].includes(`aria-label="${number} ${title}"`));
    assert.ok(pins[index].includes(`aria-pressed="${index === 0}"`));
    assert.ok(pins[index].includes('aria-controls="wave-screen-explanation"'));
    assert.match(pins[index], new RegExp(`<span>${number}</span>`));
  }
  assert.match(section, /id="wave-screen-explanation" aria-live="polite"/);
  const svg = section.match(/<svg\b[\s\S]*?<\/svg>/)?.[0];
  assert.ok(svg);
  assert.match(svg, /viewBox="0 0 600 400"/);
  assert.doesNotMatch(decodeHTML(svg.replace(/<[^>]*>/g, ' ')), /[\p{Sc}\d]|元|現金/u, 'Artwork uses abstract bars for amounts');
}
console.log('PASS: seven screen zones, accessible touch targets and scalable geometry' +
  (process.argv.includes('--built') ? ', including static copy and amount-free artwork.' : '.'));
