import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaults, rtpRange, scaledDistribution, simulateReturns, volatilityModels } from './rtp-volatility-simulator.mjs';

test('every tier has the requested mean throughout the control range', () => {
  for (let tenths = rtpRange.min * 10; tenths <= rtpRange.max * 10; tenths += 1) {
    const rtp = tenths / 10;
    let previousHitRate = 1;
    let previousTopPrize = 0;
    let previousVariance = 0;
    for (const [tier] of volatilityModels.entries()) {
      const distribution = scaledDistribution(rtp, tier);
      const sum = distribution.reduce((total, outcome) => total + outcome.probability, 0);
      const mean = distribution.reduce((total, { multiplier, probability }) => total + multiplier * probability, 0);
      const variance = distribution.reduce((total, { multiplier, probability }) => total + probability * (multiplier - mean) ** 2, 0);
      const hitRate = sum - distribution[0].probability;
      const topPrize = distribution.at(-1).multiplier;

      assert.ok(Math.abs(sum - 1) < 1e-12);
      assert.ok(Math.abs(mean - rtp / 100) < 1e-12);
      assert.ok(hitRate < previousHitRate);
      assert.ok(topPrize > previousTopPrize);
      assert.ok(variance > previousVariance);
      previousHitRate = hitRate;
      previousTopPrize = topPrize;
      previousVariance = variance;
    }
  }
});

test('paths track cumulative return and net result in bet units', () => {
  const settings = { ...defaults, tier: 0, spins: 2, bet: 20 };
  const draws = [0, 0.99, 0.4, 0.4, 0, 0, 0, 0, 0, 0];
  const paths = simulateReturns(settings, () => draws.shift());
  assert.equal(paths.length, 5);
  assert.deepEqual(paths[0], { rates: [0, 384], finalRate: 384, net: 113.6 });
  assert.deepEqual(paths[1], { rates: [96, 96], finalRate: 96, net: (2 * 0.96 - 2) * 20 });
  assert.deepEqual(paths[2], { rates: [0, 0], finalRate: 0, net: -40 });
});
