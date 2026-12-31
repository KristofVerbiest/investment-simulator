import { MarketData } from '../data/market-data';
import { Scenario, ScenarioSettings } from './scenario';
import { namePlans, nameScenarios } from './scenario-names';

const marketData = { dataSet: () => undefined } as unknown as MarketData;
const DEFAULTS: ScenarioSettings = {
  withDividends: true,
  afterInflation: false,
  startSavings: 1000,
  monthlySavings: 0,
  horizonYears: 10,
};

const createScenarios = (changes: Partial<ScenarioSettings>[]) =>
  changes.map((change) => new Scenario({ ...DEFAULTS, ...change }, 0, marketData));
const namesOf = (...changes: Partial<ScenarioSettings>[]) => [
  ...nameScenarios(createScenarios(changes)).values(),
];
const planNamesOf = (...changes: Partial<ScenarioSettings>[]) => [
  ...namePlans(createScenarios(changes)).values(),
];

describe('nameScenarios', () => {
  it('only mentions the differences', () => {
    expect(namesOf({}, { horizonYears: 20 })).toEqual(['10 years', '20 years']);
  });

  it('mentions every part that differs between any of the scenarios', () => {
    expect(namesOf({}, { startSavings: 0, monthlySavings: 50 }, { withDividends: false })).toEqual([
      '$1,000, with dividends',
      '$50 a month, with dividends',
      '$1,000, without dividends',
    ]);
  });

  it("doesn't repeat a starting amount that is the same for all plans", () => {
    expect(namesOf({ monthlySavings: -50 }, { monthlySavings: 100 })).toEqual([
      '−$50 a month',
      '+$100 a month',
    ]);
    // Without a monthly amount, there would be nothing left to mention.
    expect(namesOf({}, { monthlySavings: 100 })).toEqual(['$1,000', '$1,000 + $100 a month']);
  });

  it('also names the scenario without an option', () => {
    expect(namesOf({}, { afterInflation: true })).toEqual(['Before inflation', 'After inflation']);
  });

  it('gives identical scenarios a number', () => {
    expect(namesOf({}, {})).toEqual(['Plan 1', 'Plan 2']);
    expect(namesOf({}, { horizonYears: 20 }, {})).toEqual([
      '10 years (plan 1)',
      '20 years',
      '10 years (plan 3)',
    ]);
  });

  it('uses the full title of a single scenario', () => {
    expect(namesOf({})).toEqual(['$1,000, 10 years, with dividends']);
  });

  it('accepts an empty list', () => {
    expect(namesOf()).toEqual([]);
  });
});

describe('namePlans', () => {
  it("doesn't describe a single plan", () => {
    expect(planNamesOf({})).toEqual(['Your plan']);
  });

  it('gives several plans a number and mentions the differences', () => {
    expect(planNamesOf({}, { afterInflation: true })).toEqual([
      'Plan 1: before inflation',
      'Plan 2: after inflation',
    ]);
  });

  it('only gives identical plans a number', () => {
    expect(planNamesOf({}, {})).toEqual(['Plan 1', 'Plan 2']);
    expect(planNamesOf({}, { horizonYears: 20 }, {})).toEqual([
      'Plan 1: 10 years',
      'Plan 2: 20 years',
      'Plan 3: 10 years',
    ]);
  });
});
