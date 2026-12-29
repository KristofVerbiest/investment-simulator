import { percentHistogram, shareAtLeast, summarize } from './statistics';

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
