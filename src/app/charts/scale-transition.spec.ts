import { canTransition, scaleAt } from './scale-transition';

describe('scaleAt', () => {
  const from = { min: 0, max: 200 };
  const to = { min: -100, max: 400 };

  it('goes from one scale to the other', () => {
    expect(scaleAt(from, to, 0)).toEqual(from);
    expect(scaleAt(from, to, 1)).toEqual(to);
    // A frame can come too late.
    expect(scaleAt(from, to, 1.2)).toEqual(to);
  });

  it('slows down towards the end', () => {
    expect(scaleAt(from, to, 0.5)).toEqual({ min: -87.5, max: 375 });
  });
});

describe('canTransition', () => {
  const scale = { min: 0, max: 100 };

  it('is only possible between different scales', () => {
    expect(canTransition(scale, { min: 0, max: 200 })).toBe(true);
    expect(canTransition(scale, { min: -10, max: 100 })).toBe(true);
    expect(canTransition(scale, { min: 1e-9, max: 100 })).toBe(false);
  });

  it('is not possible between dollars and percentages', () => {
    expect(canTransition({ min: 0, max: 100_000 }, { min: -0.1, max: 0.2 })).toBe(false);
    expect(canTransition({ min: -0.1, max: 0.2 }, { min: 0, max: 100_000 })).toBe(false);
  });
});
