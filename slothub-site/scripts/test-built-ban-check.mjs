import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { checkBuiltHtml } from './built-ban-check.mjs';

const hashedHost = 'unapproved.example';
const hashes = new Set([createHash('sha256').update(hashedHost).digest('hex')]);

assert.deepEqual(checkBuiltHtml('<a href="/guide/slot-demo-vs-real-money/">Guide</a>', hashes), []);
assert.deepEqual(checkBuiltHtml('<img src="https://mediumrare.imgix.net/image" alt="Sweet Stake">', hashes), []);
assert.deepEqual(checkBuiltHtml('<a href="https://www.stakelogic.com/">Stakelogic</a>', hashes), []);
for (const host of ['stake.com', 'caesarspalaceonline.com', 'myfavoritecasinogames.com',
  'casino-api-stage.clawbuster.com', 'bc.game', 'bet365.it', 'olbg.com']) {
  assert.ok(checkBuiltHtml('<a href="https://www.' + host + '/game">Game</a>', hashes).length, host);
  assert.ok(checkBuiltHtml('<p>' + host + '</p>', hashes).length, host);
}
assert.ok(checkBuiltHtml('<a href="https://stake.com/casino/group/18-gaming">Studio</a>', hashes).length);
assert.ok(checkBuiltHtml('<a href="//stak&#101;.com/game">Game</a>', hashes).length);
assert.ok(checkBuiltHtml('<a href=https://%73take.com/game>Game</a>', hashes).length);
assert.ok(checkBuiltHtml('<a href="https://sub.' + hashedHost + '/game">Game</a>', hashes).length);
assert.ok(checkBuiltHtml('<a href="https://rg' + 'slot.example/game">Game</a>', hashes).length);
console.log('PASS: casino links and domain text are blocked, including former studio directory exceptions.');
