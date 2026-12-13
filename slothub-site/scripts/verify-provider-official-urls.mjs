import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { parse } from 'yaml';
import { isBannedCasinoHost } from './built-ban-check.mjs';

const blockedHosts = [
  'slot-demo.tw', 'kertn.net', 'pragmaticplay.fun',
  'colorful-play.com', 'daedalusprovider.com', 'terminalgames-stake.com', 'incredible-gaming.com',
];

const directory = path.resolve('src/content/providers');
const failures = [];
let checked = 0;
let missingOfficialUrl = 0;
for (const file of (await readdir(directory)).filter((name) => name.endsWith('.md'))) {
  const text = await readFile(path.join(directory, file), 'utf8');
  const data = parse(text.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '');
  if (data?.officialUrl === '') {
    if (data.status === 'published') missingOfficialUrl += 1;
    continue;
  }
  const url = typeof data?.officialUrl === 'string' ? URL.parse(data.officialUrl) : null;
  if (!url || !['http:', 'https:'].includes(url.protocol)) {
    failures.push(file + ': invalid officialUrl');
    continue;
  }
  checked += 1;
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  if (isBannedCasinoHost(host) || /rgslot|rggo/i.test(host) ||
      blockedHosts.some((blocked) => host === blocked || host.endsWith('.' + blocked))) {
    failures.push(file + ': prohibited officialUrl host ' + host);
  }
}
if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log('PASS: ' + checked + ' Provider official URLs checked. ' + missingOfficialUrl + ' published Providers have no verified official URL.');
