import { createHash } from 'node:crypto';
import { decodeHTML } from 'entities';

const casinoDomains = [
  'stake.com', 'stake.us', 'caesarspalaceonline.com', 'caesars.com', 'myfavoritecasinogames.com',
  'casino-api-stage.clawbuster.com', 'bc.game', 'bet365', 'olbg.com', 'olybet.dev',
  'livebet.com', 'yesplay.bet', 'retrobet.com', 'keytocasinos.com', 'leovegas.com',
  'roobet.com', 'rollbit.com', 'shuffle.com', 'duelbits.com', 'gamdom.com', 'bitstarz.com',
  'betway.com', '888casino.com', 'unibet.com',
];
const bannedText = new RegExp(
  [...casinoDomains.map((domain) => domain.replaceAll('.', '\\.')), 'slot-demo\\.tw',
    'rg' + 'slot', 'rg' + 'go', 'Join\\?ag=', 'kertn\\.net', 'pragmaticplay\\.fun'].join('|'), 'i',
);
const guidePath = '/guide/slot-demo-vs-real-money/';

export function isCasinoHost(hostname, casinoHostHashes) {
  const labels = hostname.toLowerCase().replace(/^www\./, '').replace(/\.$/, '').split('.');
  return labels.some((_, index) => casinoHostHashes.has(createHash('sha256').update(labels.slice(index).join('.')).digest('hex')));
}

export function isBannedCasinoHost(hostname) {
  const host = hostname.toLowerCase().replace(/\.$/, '');
  return casinoDomains.some((domain) => domain === 'bet365'
    ? host.split('.').includes('bet365')
    : host === domain || host.endsWith('.' + domain));
}

export function checkBuiltHtml(html, casinoHostHashes) {
  const errors = [];
  const decoded = decodeHTML(html);
  if (bannedText.test(decoded.replaceAll(guidePath, ''))) errors.push('prohibited text in generated HTML');

  for (const [, doubleQuoted, singleQuoted, unquoted] of html.matchAll(/\shref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)) {
    const raw = decodeHTML(doubleQuoted ?? singleQuoted ?? unquoted).trim();
    const url = URL.parse(raw, 'https://www.slothub.com.tw');
    if (!url || !['https:', 'http:'].includes(url.protocol)) continue;
    if (isBannedCasinoHost(url.hostname) || isCasinoHost(url.hostname, casinoHostHashes)) {
      errors.push('prohibited external link: ' + url.href);
    }
  }
  return errors;
}
