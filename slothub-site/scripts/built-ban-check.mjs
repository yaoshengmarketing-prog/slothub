import { createHash } from 'node:crypto';

const bannedText = new RegExp(['slot-demo\\.tw', 'rg' + 'slot', 'rg' + 'go', 'Join\\?ag='].join('|'), 'i');
const guidePath = '/guide/slot-demo-vs-real-money/';

export function isCasinoHost(hostname, casinoHostHashes) {
  const labels = hostname.toLowerCase().replace(/^www\./, '').replace(/\.$/, '').split('.');
  return labels.some((_, index) => casinoHostHashes.has(createHash('sha256').update(labels.slice(index).join('.')).digest('hex')));
}

export function checkBuiltHtml(html, allowedStudioUrls, casinoHostHashes, existingExternalUrls = new Set()) {
  const errors = [];
  const scrubbed = html
    .replaceAll(guidePath, '')
    .replace(/https:\/\/stake\.com\/casino\/group\/[a-z0-9-]+/gi, (url) => {
      if (allowedStudioUrls.has(url)) return '';
      errors.push(`unauthorized studio directory: ${url}`);
      return url;
    });
  if (bannedText.test(scrubbed)) errors.push('prohibited text in generated HTML');

  for (const [, raw] of html.matchAll(/\bhref=["'](https?:\/\/[^"']+)["']/gi)) {
    const url = URL.parse(raw.replaceAll('&amp;', '&'));
    if (!url) continue;
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'stake.com') {
      if (!allowedStudioUrls.has(url.href) && !existingExternalUrls.has(url.href)) errors.push(`unauthorized external link: ${url.href}`);
      continue;
    }
    if (!existingExternalUrls.has(url.href) && isCasinoHost(host, casinoHostHashes)) {
      errors.push(`prohibited external link: ${url.href}`);
    }
  }
  return errors;
}
