import baseline from '../../data/dead-external-links.json' with { type: 'json' };

const knownDead = new Set(baseline);

export function isKnownDeadExternalLink(value) {
  const url = new URL(value);
  url.hash = '';
  return knownDead.has(url.href);
}
