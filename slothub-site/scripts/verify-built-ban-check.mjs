import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { checkBuiltHtml } from './built-ban-check.mjs';

const site = fileURLToPath(new URL('../', import.meta.url));
const providers = join(site, 'src/content/providers');
const allowedStudioUrls = new Set();
for (const file of await readdir(providers)) {
  if (!file.endsWith('.md')) continue;
  const content = await readFile(join(providers, file), 'utf8');
  if (!/^status: published$/m.test(content)) continue;
  const url = content.match(/^officialUrl: (https:\/\/stake\.com\/casino\/group\/[a-z0-9-]+)$/m)?.[1];
  if (url) allowedStudioUrls.add(url);
}
const casinoHostHashes = new Set(JSON.parse(await readFile(join(site, 'data/tw-casino-queue/casino-host-hashes.json'), 'utf8')));
const baseline = execFileSync('git', ['grep', '-h', '-E', 'https://', 'origin/main', '--', 'slothub-site/src/content/games', 'slothub-site/src/content/providers'], {
  cwd: join(site, '..'), encoding: 'utf8', maxBuffer: 32 * 1024 * 1024,
});
const existingExternalUrls = new Set([...baseline.matchAll(/https?:\/\/[^\s"'<>}]+/g)]
  .map((match) => match[0].replace(/[),.;\]]+$/, '').replaceAll('&amp;', '&')));
const errors = [];
async function scan(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) await scan(path);
    else if (entry.name.endsWith('.html')) {
      for (const error of checkBuiltHtml(await readFile(path, 'utf8'), allowedStudioUrls, casinoHostHashes, existingExternalUrls)) {
        errors.push(`${path.slice(site.length)}: ${error}`);
      }
    }
  }
}
await scan(join(site, 'dist'));
if (errors.length) {
  for (const error of errors.slice(0, 20)) console.error(error);
  throw new Error(`Generated HTML ban check failed: ${errors.length} issue(s).`);
}
console.log('PASS: generated HTML contains no prohibited links or text outside exact approved exceptions.');
