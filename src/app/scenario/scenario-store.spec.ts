import { TestBed } from '@angular/core/testing';
import { MarketData } from '../data/market-data';
import { firstSampleOfEachMonth, Sample } from '../domain/sample';
import { ScenarioStore } from './scenario-store';

/** Prices that rise by 1% a month. */
const samples: Sample[] = Array.from({ length: 200 }, (_, month) => ({
  date: Date.UTC(2000, month, 1),
  value: 100 * Math.pow(1.01, month),
}));
const marketData: Partial<MarketData> = {
  dataSet: (id) => ({ id, name: id, samples, monthlySamples: firstSampleOfEachMonth(samples) }),
};

describe('ScenarioStore', () => {
  let store: ScenarioStore;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [{ provide: MarketData, useValue: marketData }] });
    store = TestBed.inject(ScenarioStore);
  });

  it('starts with a lump sum of 10 years', () => {
    const [scenario] = store.scenarios();
    expect(scenario.title()).toBe('Lump sum of $1,000, 10 years');
    expect(scenario.outcome()?.runs).toHaveLength(80);
    expect(scenario.outcome()?.summary.median).toBeCloseTo(0.127, 2);
  });

  it('recalculates the outcome when the settings change', () => {
    const [scenario] = store.scenarios();
    scenario.settings.update((settings) => ({ ...settings, horizonYears: 5 }));
    expect(scenario.outcome()?.runs).toHaveLength(140);
  });

  it('keeps the colors of the other scenarios when one is removed', () => {
    store.addDefault('monthly');
    store.addDefault('monthly');
    store.remove(store.scenarios()[1]);
    expect(store.scenarios().map(({ colorSlot }) => colorSlot)).toEqual([0, 2]);

    store.addDefault('lumpSum');
    expect(store.scenarios().map(({ colorSlot }) => colorSlot)).toEqual([0, 2, 1]);
  });

  it('never has more scenarios than there are colors', () => {
    for (let i = 0; i < 20; i++) store.addDefault('lumpSum');
    expect(store.scenarios()).toHaveLength(8);
    expect(store.freeSlots()).toBe(0);
  });

  it('uses one return range for all scenarios, that includes 0%', () => {
    const { min, max } = store.returnRange();
    expect(min).toBe(0);
    expect(max).toBeCloseTo(0.13, 10);
  });
});
