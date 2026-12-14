/**
 * @param {string | undefined} value Formatted value for the current game and metric.
 * @param {'official' | 'industry'} [origin]
 */
export function describeMetric(value, origin = 'official') {
  const text = value?.trim();
  if (!text || /^0+(?:\.0+)?\s*[%×x倍]?$/iu.test(text)) {
    return { value: undefined, note: '原廠未公開' };
  }
  return { value: text, note: origin === 'industry' ? '原廠未公布，參考業界資料' : undefined };
}
