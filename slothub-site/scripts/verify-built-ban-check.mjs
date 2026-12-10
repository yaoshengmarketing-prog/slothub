import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { checkBuiltHtml } from './built-ban-check.mjs';

const site = fileURLToPath(new URL('../', import.meta.url));
const casinoHostHashes = new Set(JSON.parse(await readFile(join(site, 'data/tw-casino-queue/casino-host-hashes.json'), 'utf8')));
const errors = [];
async function scan(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) await scan(path);
    else if (entry.name.endsWith('.html')) {
      for (const error of checkBuiltHtml(await readFile(path, 'utf8'), casinoHostHashes)) {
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
console.log('PASS: generated HTML contains no prohibited links or text.');
