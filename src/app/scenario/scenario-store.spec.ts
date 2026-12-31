import { TestBed } from '@angular/core/testing';
import { MarketData } from '../data/market-data';
import { firstSampleOfEachMonth, Sample } from '../domain/sample';
import { Goal } from './goal';
import { haveSameResults } from './scenario';
import { ScenarioStore } from './scenario-store';

/** Prices that rise by 1% a month. */
const samples: Sample[] = Array.from({ length: 200 }, (_, month) => ({
  date: Date.UTC(2000, month, 1),
  value: 100 * Math.pow(1.01, month),
}));
const marketData: Partial<MarketData> = {
  dataSet: (options) => ({
    ...options,
    name: '',
    samples,
    monthlySamples: firstSampleOfEachMonth(samples),
  }),
};

describe('ScenarioStore', () => {
  let store: ScenarioStore;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [{ provide: MarketData, useValue: marketData }] });
    store = TestBed.inject(ScenarioStore);
    store.add();
  });

  it('is empty until the user adds a scenario', () => {
    store.remove(store.scenarios()[0]);
    expect(store.scenarios()).toEqual([]);
    expect(store.returnRange()).toEqual({ min: 0, max: 0 });
  });

  it('keeps the goal and the results until the last scenario is removed', () => {
    expect(store.showResults()).toBe(false);
    store.showResults.set(true);
    const goal = new Goal('balance', 2000);
    store.goal.set(goal);
    store.add();
    store.remove(store.scenarios()[0]);
    expect(store.goal()).toBe(goal);
    expect(store.showResults()).toBe(true);
    store.remove(store.scenarios()[0]);
    expect(store.goal()).toBeUndefined();
    expect(store.showResults()).toBe(false);
  });

  it('starts with an amount and monthly savings for 10 years, after inflation', () => {
    const [scenario] = store.scenarios();
    expect(scenario.title()).toBe(
      '$10,000 + $100 a month, 10 years, with dividends, after inflation',
    );
    expect(scenario.outcome()?.runs).toHaveLength(80);
    expect(scenario.outcome()?.summary.median).toBeCloseTo(0.127, 2);
  });

  it('adds a copy of the last scenario, that can be changed separately', () => {
    const [first] = store.scenarios();
    first.settings.update((settings) => ({ ...settings, monthlySavings: 50, horizonYears: 5 }));
    store.add();
    const [, second] = store.scenarios();
    expect(second.settings()).toEqual(first.settings());

    second.settings.update((settings) => ({ ...settings, horizonYears: 8 }));
    expect(first.settings().horizonYears).toBe(5);
  });

  it('adds the default scenario when there is nothing to copy', () => {
    store.remove(store.scenarios()[0]);
    store.add();
    expect(store.scenarios().map((scenario) => scenario.title())).toEqual([
      '$10,000 + $100 a month, 10 years, with dividends, after inflation',
    ]);
  });

  it('recalculates the outcome when the settings change', () => {
    const [scenario] = store.scenarios();
    scenario.settings.update((settings) => ({ ...settings, horizonYears: 5 }));
    expect(scenario.outcome()?.runs).toHaveLength(140);
  });

  it('mentions in the title what the returns include', () => {
    const [scenario] = store.scenarios();
    const titleWith = (withDividends: boolean, afterInflation: boolean) => {
      scenario.settings.update((settings) => ({ ...settings, withDividends, afterInflation }));
      return scenario.title();
    };
    expect(titleWith(false, false)).toBe('$10,000 + $100 a month, 10 years');
    expect(titleWith(false, true)).toBe('$10,000 + $100 a month, 10 years, after inflation');
    expect(titleWith(true, true)).toBe(
      '$10,000 + $100 a month, 10 years, with dividends, after inflation',
    );
  });

  it('recognizes scenarios with the same returns, whatever the amount', () => {
    store.scenarios()[0].settings.update((settings) => ({ ...settings, monthlySavings: 0 }));
    store.add();
    const [first, second] = store.scenarios();
    second.settings.update((settings) => ({ ...settings, startSavings: 777, horizonYears: 10 }));
    expect(haveSameResults(first, second, 'annualizedReturn')).toBe(true);
    expect(haveSameResults(first, second, 'balance')).toBe(false);

    second.settings.update((settings) => ({ ...settings, horizonYears: 5 }));
    expect(haveSameResults(first, second, 'annualizedReturn')).toBe(false);
  });

  it('keeps the colors of the other scenarios when one is removed', () => {
    store.add();
    store.add();
    store.remove(store.scenarios()[1]);
    expect(store.scenarios().map(({ colorSlot }) => colorSlot)).toEqual([0, 2]);

    store.add();
    expect(store.scenarios().map(({ colorSlot }) => colorSlot)).toEqual([0, 2, 1]);
  });

  it('never has more scenarios than there are colors', () => {
    for (let i = 0; i < 20; i++) store.add();
    expect(store.scenarios()).toHaveLength(8);
    expect(store.freeSlots()).toBe(0);
  });

  it('uses one return range for all scenarios, that includes 0%', () => {
    const { min, max } = store.returnRange();
    expect(min).toBe(0);
    expect(max).toBeCloseTo(0.13, 10);
  });
});
