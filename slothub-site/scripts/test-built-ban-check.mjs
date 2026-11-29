import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { checkBuiltHtml } from './built-ban-check.mjs';

const studio = 'https://stake.com/casino/group/18-gaming';
const allowed = new Set([studio]);
const prohibitedHost = 'unapproved.example';
const hashes = new Set([createHash('sha256').update(prohibitedHost).digest('hex')]);

assert.deepEqual(checkBuiltHtml('<a href="/guide/slot-demo-vs-real-money/">Guide</a>', allowed, hashes), []);
assert.deepEqual(checkBuiltHtml(`<a href="${studio}">Studio</a>`, allowed, hashes), []);
assert.deepEqual(checkBuiltHtml('<a href="https://stake.com/casino/games/existing">Existing</a>', allowed, hashes, new Set(['https://stake.com/casino/games/existing'])), []);
assert.ok(checkBuiltHtml('<a href="https://stake.com/casino/group/new-studio">New</a>', allowed, hashes).length);
assert.ok(checkBuiltHtml(`<a href="https://${prohibitedHost}/game">New</a>`, allowed, hashes).length);
assert.ok(checkBuiltHtml('<a href="https://rg' + 'slot.example/game">New</a>', allowed, hashes).length);
console.log('PASS: built-output exceptions are exact and prohibited external links remain blocked.');
