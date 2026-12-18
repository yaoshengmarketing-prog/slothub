const maxWinNumber = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 21 });

/**
 * @param {number | undefined} multiplier
 * @param {string} [originalLabel]
 */
export function formatMaxWin(multiplier, originalLabel) {
  if (multiplier !== undefined) return `${maxWinNumber.format(multiplier)} 倍`;

  const match = originalLabel?.trim().match(/^(?:(?:最大倍數|最高倍數|max(?:imum)? win)\s*[:：]?\s*)?((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)\s*[x倍]$/iu);
  if (!match) return originalLabel;

  const parsed = Number(match[1].replaceAll(',', ''));
  return Number.isFinite(parsed) ? `${maxWinNumber.format(parsed)} 倍` : originalLabel;
}

/**
 * @param {string | undefined} value Formatted value for the current game and metric.
 * @param {'official' | 'industry' | 'unpublished'} [origin]
 */
export function describeMetric(value, origin = 'official') {
  const text = value?.trim();
  if (!text || /^0+(?:\.0+)?\s*[%×x倍]?$/iu.test(text)) {
    return { value: undefined, note: '原廠未公開' };
  }
  return { value: text, note: origin === 'industry' ? '原廠未公布，參考業界資料' : undefined };
}
