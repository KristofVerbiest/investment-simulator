import { signal } from '@angular/core';
import { Scenario } from '../../scenario/scenario';
import { separatePeriods } from './insight-numbers';

describe('separatePeriods', () => {
  const withStarts = (starts: number) =>
    ({
      settings: signal({ horizonYears: 1 }),
      outcome: signal({ runs: Array.from({ length: starts }) }),
    }) as unknown as Scenario;

  it('counts the periods that start when the previous one has ended', () => {
    // With 12 possible starts, the second period would start one month too late.
    expect([1, 12, 13, 24, 25].map((starts) => separatePeriods(withStarts(starts)))).toEqual([
      1, 1, 2, 2, 3,
    ]);
  });
});
