import { Goal } from './goal';

describe('Goal for a return', () => {
  it('reads a percentage, without rounding', () => {
    const goal = new Goal('annualizedReturn', 0.05);
    expect(goal.text()).toBe('5');
    expect(goal.value()).toBe(0.05);
    goal.enter('5,25');
    expect(goal.value()).toBeCloseTo(0.0525, 10);
  });

  it('remembers the last valid value', () => {
    const goal = new Goal('annualizedReturn', 0.05);
    goal.enter('');
    expect(goal.lastValidValue()).toBe(0.05);
    goal.enter('7');
    expect(goal.lastValidValue()).toBe(0.07);
    goal.enter('-');
    expect(goal.value()).toBeUndefined();
    expect(goal.lastValidValue()).toBe(0.07);
  });

  it('writes a value as a percentage', () => {
    const goal = new Goal('annualizedReturn', 0.05);
    goal.set(0.07);
    expect(goal.text()).toBe('7');
    goal.set(-0);
    expect(goal.text()).toBe('0');
  });
});

describe('Goal for a final balance', () => {
  it('reads and writes amounts with thousands separators', () => {
    const goal = new Goal('balance', 2000);
    expect(goal.text()).toBe('2,000');
    goal.enter('1,250.50');
    expect(goal.value()).toBe(1250.5);
    goal.set(60_000);
    expect(goal.text()).toBe('60,000');
  });

  it.each(['0', '0.001', '-5', 'abc', ''])('rejects "%s"', (text) => {
    const goal = new Goal('balance', 2000);
    goal.enter(text);
    expect(goal.value()).toBeUndefined();
  });
});
