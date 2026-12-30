import { createBalanceThreshold, createReturnThreshold } from './threshold';

describe('createReturnThreshold', () => {
  it('reads a percentage, without rounding', () => {
    const threshold = createReturnThreshold();
    expect(threshold.value()).toBe(0.05);
    threshold.enter('5,25');
    expect(threshold.value()).toBeCloseTo(0.0525, 10);
  });

  it('remembers the last valid value', () => {
    const threshold = createReturnThreshold();
    threshold.enter('7');
    expect(threshold.lastValidValue()).toBe(0.07);
    threshold.enter('-');
    expect(threshold.value()).toBeUndefined();
    expect(threshold.lastValidValue()).toBe(0.07);
  });

  it('writes a value as a percentage', () => {
    const threshold = createReturnThreshold();
    threshold.set(0.07);
    expect(threshold.text()).toBe('7');
    threshold.set(-0);
    expect(threshold.text()).toBe('0');
  });
});

describe('createBalanceThreshold', () => {
  it('reads and writes amounts with thousands separators', () => {
    const threshold = createBalanceThreshold();
    threshold.enter('1,250.50');
    expect(threshold.value()).toBe(1250.5);
    threshold.set(60_000);
    expect(threshold.text()).toBe('60,000');
  });

  it.each(['0', '-5', 'abc', ''])('rejects "%s"', (text) => {
    const threshold = createBalanceThreshold();
    threshold.enter(text);
    expect(threshold.value()).toBeUndefined();
  });
});
