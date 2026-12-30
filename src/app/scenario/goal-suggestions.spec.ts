import { MarketData } from '../data/market-data';
import { suggestAmounts } from './goal-suggestions';
import { Scenario, ScenarioSettings } from './scenario';

/** Constant prices, so that the final balance is what was paid in. */
const monthlySamples = Array.from({ length: 24 }, (_, month) => ({
  date: Date.UTC(2000, month, 1),
  value: 100,
}));
const marketData = { dataSet: () => ({ monthlySamples }) } as unknown as MarketData;

const createScenario = (settings: Partial<ScenarioSettings>) =>
  new Scenario(
    {
      withDividends: true,
      afterInflation: true,
      startSavings: 1000,
      monthlySavings: 0,
      horizonYears: 1,
      ...settings,
    },
    0,
    marketData,
  );

describe('suggestAmounts', () => {
  it('starts with a round amount near the median', () => {
    expect(suggestAmounts([createScenario({ startSavings: 1870 })])).toEqual([2000, 3000, 4000]);
  });

  it('always finds three different amounts', () => {
    // 1.5 and 2 times this amount are both nearly 2,000.
    expect(suggestAmounts([createScenario({ startSavings: 1200 })])).toEqual([1000, 2000, 4000]);
  });

  it('covers the lowest and the highest plan', () => {
    const scenarios = [100_000, 1000, 10_000].map((startSavings) =>
      createScenario({ startSavings }),
    );
    expect(suggestAmounts(scenarios)).toEqual([1000, 100_000, 150_000]);
  });

  it('suggests to get back the investment when a plan runs out of money', () => {
    const scenario = createScenario({ startSavings: 1000, monthlySavings: -500 });
    expect(suggestAmounts([scenario])).toEqual([1000, 1500, 2000]);
  });
});
