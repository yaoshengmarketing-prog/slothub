// Slot Hub teaching assumptions. Each tier has an unscaled mean of one bet.
export const volatilityModels = [
  { label: '低', outcomes: [[0, 0.35], [1, 0.60], [8, 0.05]] },
  { label: '中', outcomes: [[0, 0.65], [1.25, 0.32], [20, 0.03]] },
  { label: '高', outcomes: [[0, 0.84], [2, 0.15], [70, 0.01]] },
  { label: '極高', outcomes: [[0, 0.938], [5, 0.06], [350, 0.002]] },
];

export const spinOptions = [50, 200, 1000, 5000];
export const betPresets = [10, 20, 50];
export const rtpRange = { min: 92, max: 98, step: 0.1 };
export const defaults = { rtp: 96, tier: 1, spins: 200, bet: 10 };
const pathCount = 5;

/** @param {number} rtp Percentage, e.g. 96
 *  @param {number} tier Index in volatilityModels
 */
export function scaledDistribution(rtp, tier) {
  const { outcomes } = volatilityModels[tier];
  const mean = outcomes.reduce((sum, [multiplier, probability]) => sum + multiplier * probability, 0);
  const scale = (rtp / 100) / mean;
  return outcomes.map(([multiplier, probability]) => ({ multiplier: multiplier * scale, probability }));
}

/** @param {typeof defaults} settings
 *  @param {() => number} random Uniform in [0, 1)
 */
export function simulateReturns({ rtp, tier, spins, bet }, random = Math.random) {
  let upperBound = 0;
  const distribution = scaledDistribution(rtp, tier).map(({ multiplier, probability }) => {
    upperBound += probability;
    return { multiplier, upperBound };
  });
  // Avoid gaps at the upper boundary from floating-point addition.
  distribution[distribution.length - 1].upperBound = 1;

  return Array.from({ length: pathCount }, () => {
    let totalMultiplier = 0;
    const rates = Array.from({ length: spins }, (_, index) => {
      const draw = random();
      totalMultiplier += distribution.find(({ upperBound }) => draw < upperBound).multiplier;
      return (totalMultiplier / (index + 1)) * 100;
    });
    return {
      rates,
      finalRate: rates[spins - 1],
      net: (totalMultiplier - spins) * bet,
    };
  });
}
