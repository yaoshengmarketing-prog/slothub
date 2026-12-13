export const CALCULATOR_MAX = 1_000_000;

function decimal(value) {
  // Work with decimal digits so the result keeps the exact value entered on the form.
  const match = /^(?:([0-9]{1,7})(?:\.([0-9]{0,12}))?|\.([0-9]{1,12}))$/.exec(String(value).trim());
  const numeric = Number(value);
  if (!match || numeric <= 0 || numeric > CALCULATOR_MAX) return null;
  const fraction = match[2] ?? match[3] ?? '';
  return { digits: BigInt((match[1] ?? '0') + fraction), places: fraction.length };
}

function formatDecimal(digits, places) {
  const raw = digits.toString().padStart(places + 1, '0');
  const split = raw.length - places;
  const whole = BigInt(raw.slice(0, split)).toLocaleString('zh-TW');
  const fraction = raw.slice(split).replace(/0+$/, '');
  return fraction ? `${whole}.${fraction}` : whole;
}

export function calculateBonusCost(bet, multiple) {
  const amount = decimal(bet);
  const factor = decimal(multiple);
  if (!amount || !factor) return null;
  return {
    cost: formatDecimal(amount.digits * factor.digits, amount.places + factor.places),
    spins: formatDecimal(factor.digits, factor.places),
    count: Number(multiple),
  };
}

/**
 * @template {{ slug: string, hotRank: number, bonusBuy?: boolean, status: string }} Game
 * @param {Game[]} games
 * @param {(game: Game) => boolean} coverExists
 */
export function calculatorShortcuts(games, coverExists) {
  const shortcuts = games.filter((game) => game.status === 'published' && game.bonusBuy === true && coverExists(game))
    .sort((a, b) => a.hotRank - b.hotRank || a.slug.localeCompare(b.slug, 'en'))
    .slice(0, 6);
  if (shortcuts.length < 4) throw new Error('At least four covered games with a purchase feature are required');
  return shortcuts;
}
