import { axisTicks } from './chart-options';

describe('axisTicks', () => {
  it('uses round values that cover all values', () => {
    expect(axisTicks([-3, 17])).toEqual([-5, 0, 5, 10, 15, 20]);
  });

  it('always includes 0', () => {
    expect(axisTicks([7.1, 11.2])).toEqual([0, 2, 4, 6, 8, 10, 12]);
    expect(axisTicks([-40, -10])).toEqual([-40, -30, -20, -10, 0]);
  });

  it('has a length, even if all values are 0', () => {
    expect(axisTicks([0, 0])).toEqual([0, 1]);
  });

  it('also works for large amounts', () => {
    expect(axisTicks([1200, 230_000])).toEqual([0, 50_000, 100_000, 150_000, 200_000, 250_000]);
  });
});
