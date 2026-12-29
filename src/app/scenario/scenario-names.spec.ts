import { MarketData } from '../data/market-data';
import { Scenario, ScenarioSettings } from './scenario';
import { nameScenarios } from './scenario-names';

const marketData = { dataSet: () => undefined } as unknown as MarketData;
const DEFAULTS: ScenarioSettings = {
  withDividends: true,
  afterInflation: false,
  startSavings: 1000,
  monthlySavings: 0,
  horizonYears: 10,
};

const namesOf = (...changes: Partial<ScenarioSettings>[]) => [
  ...nameScenarios(
    changes.map((change) => new Scenario({ ...DEFAULTS, ...change }, 0, marketData)),
  ).values(),
];

describe('nameScenarios', () => {
  it('only mentions the differences', () => {
    expect(namesOf({}, { horizonYears: 20 })).toEqual(['10 years', '20 years']);
  });

  it('mentions every part that differs between any of the scenarios', () => {
    expect(namesOf({}, { startSavings: 0, monthlySavings: 50 }, { withDividends: false })).toEqual([
      'Lump sum of $1,000, with dividends',
      '$50 a month, with dividends',
      'Lump sum of $1,000, without dividends',
    ]);
  });

  it('also names the scenario without an option', () => {
    expect(namesOf({}, { afterInflation: true })).toEqual(['Before inflation', 'After inflation']);
  });

  it('gives identical scenarios a number', () => {
    expect(namesOf({}, {})).toEqual(['Simulation 1', 'Simulation 2']);
    expect(namesOf({}, { horizonYears: 20 }, {})).toEqual([
      '10 years (simulation 1)',
      '20 years',
      '10 years (simulation 3)',
    ]);
  });

  it('uses the full title of a single scenario', () => {
    expect(namesOf({})).toEqual(['Lump sum of $1,000, 10 years, with dividends']);
  });

  it('accepts an empty list', () => {
    expect(namesOf()).toEqual([]);
  });
});
