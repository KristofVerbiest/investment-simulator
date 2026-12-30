import {
  moneyBinSize,
  moneyHistogram,
  percentHistogram,
  percentile,
  shareAtLeast,
  summarize,
} from './statistics';

describe('summarize', () => {
  it('summarizes an odd number of unsorted values', () => {
    const { min, max, median, standardDeviation } = summarize([10, 1, 4]);
    expect([min, max, median]).toEqual([1, 10, 4]);
    // The mean is 5, so the sample variance is (25 + 16 + 1) / 2.
    expect(standardDeviation).toBeCloseTo(Math.sqrt(21), 10);
  });

  it('uses the average of the middle two values as the median of an even number of values', () => {
    expect(summarize([10, 1, 4, 2]).median).toBe(3);
  });
});

describe('percentile', () => {
  const values = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

  it('picks the value that a percentage of the values stays below', () => {
    expect([0, 10, 25, 50, 90].map((percentage) => percentile(values, percentage))).toEqual([
      1, 2, 3, 6, 10,
    ]);
  });

  it('always picks one of the values, also when there are few', () => {
    expect([10, 90].map((percentage) => percentile([1, 2], percentage))).toEqual([1, 2]);
  });
});

describe('shareAtLeast', () => {
  it('includes values that are equal to the threshold', () => {
    expect(shareAtLeast([-0.1, 0, 0.04, 0.08], 0.04)).toBe(0.5);
  });
});

describe('percentHistogram', () => {
  it('counts the values per percentage point, in order and without empty bins', () => {
    expect(percentHistogram([0.031, 0.005, -0.005, 0.039])).toEqual([
      { from: -0.01, to: 0, count: 1 },
      { from: 0, to: 0.01, count: 1 },
      { from: 0.03, to: 0.04, count: 2 },
    ]);
  });
});

describe('moneyBinSize', () => {
  it('is a round number of whole dollars', () => {
    expect([0, 3.1, 4000, 6000, 1_000_000].map(moneyBinSize)).toEqual([1, 1, 100, 200, 20_000]);
  });
});

describe('moneyHistogram', () => {
  it('counts the amounts per round number of dollars', () => {
    expect(moneyHistogram([4000, 1510, 1500, 900], 100)).toEqual([
      { from: 900, to: 1000, count: 1 },
      { from: 1500, to: 1600, count: 2 },
      { from: 4000, to: 4100, count: 1 },
    ]);
  });

  it('can count per dollar', () => {
    expect(moneyHistogram([2.5, 3.1], 1)).toEqual([
      { from: 2, to: 3, count: 1 },
      { from: 3, to: 4, count: 1 },
    ]);
  });
});
