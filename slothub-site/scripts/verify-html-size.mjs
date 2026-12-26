import { readFile, readdir, stat } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const pageLimit = 1_500_000;
const smallPageLimit = 500_000;
const tracked = new Set(['/', '/games/', '/games/page/2/', '/search/', '/compare/']);

async function* htmlFiles(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) yield* htmlFiles(path);
    else if (entry.isFile() && entry.name.endsWith('.html')) yield path;
  }
}

function hasNoindex(html) {
  const head = html.split(/<\/head\s*>/i, 1)[0];
  for (const [tag] of head.matchAll(/<meta\b[^>]*>/gi)) {
    if (/\bname\s*=\s*(?:"(?:robots|googlebot)"|'(?:robots|googlebot)'|(?:robots|googlebot)(?=\s|>))/i.test(tag)) {
      const content = tag.match(/\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
      if (content?.slice(1).find(Boolean)?.split(/[\s,]+/).some((directive) => /^(noindex|none)$/i.test(directive))) {
        return true;
      }
    }
  }
  return false;
}

const rows = [];
for await (const file of htmlFiles(dist)) {
  const route = '/' + relative(dist, file).split(sep).join('/').replace(/(^|\/)index\.html$/, '$1');
  const { size } = await stat(file);
  let result = 'pass';
  const gameLibrary = route === '/games/' || /^\/games\/page\/\d+\/$/.test(route);
  if ((route === '/' || gameLibrary) && size >= smallPageLimit) {
    result = `fail (${gameLibrary ? 'game library' : 'homepage'} target)`;
  } else if (size > pageLimit) {
    result = hasNoindex(await readFile(file, 'utf8')) ? 'warn (noindex)' : 'fail (indexable)';
  }
  rows.push({ route, bytes: size, result });
}

if (!rows.some(({ route }) => route === '/')) throw new Error('Missing built homepage');
console.log(`Checked ${rows.length} HTML pages. Showing tracked routes and all over-budget pages.`);
console.table(rows.filter(({ route, result }) => tracked.has(route) || result !== 'pass')
  .sort((a, b) => b.bytes - a.bytes));
if (rows.some(({ result }) => result.startsWith('fail'))) process.exitCode = 1;
