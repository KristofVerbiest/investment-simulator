import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MarketData } from '../data/market-data';
import { Sample } from '../domain/sample';
import { PlanSummary } from './plan-summary';
import { Scenario, ScenarioSettings } from './scenario';

/** The price doubles every year, except in the last month. */
const createMarketData = (length: number, lastValue?: number) => {
  const monthlySamples: Sample[] = Array.from({ length }, (_, month) => ({
    date: Date.UTC(2000, month, 1),
    value: month === length - 1 && lastValue ? lastValue : 100 * 2 ** (month / 12),
  }));
  return { dataSet: () => ({ monthlySamples }) } as unknown as MarketData;
};

const createScenario = (
  settings: Partial<ScenarioSettings> = {},
  marketData = createMarketData(16, 50),
) =>
  new Scenario(
    {
      withDividends: true,
      afterInflation: false,
      startSavings: 1000,
      monthlySavings: 0,
      horizonYears: 1,
      ...settings,
    },
    0,
    marketData,
  );

describe('PlanSummary', () => {
  let fixture: ComponentFixture<PlanSummary>;

  const linesFor = async (...scenarios: Scenario[]) => {
    fixture.componentRef.setInput('scenarios', scenarios);
    await fixture.whenStable();
    return [...(fixture.nativeElement as HTMLElement).querySelectorAll('li')].map(
      ({ textContent }) => textContent?.replace(/\s+/g, ' ').trim(),
    );
  };

  beforeEach(() => (fixture = TestBed.createComponent(PlanSummary)));

  it('describes the usual result, the chance of a loss and the worst case', async () => {
    // 1 of the 4 periods ends in the last month: 50 / (100 * 2^(3/12)).
    expect(await linesFor(createScenario())).toEqual([
      '$1,000 for 1 year typically became $2,000. ' +
        'It made a loss in 25 of 100 cases; the worst result was $420.',
    ]);
  });

  it('describes a plan that never made a loss', async () => {
    const [line] = await linesFor(createScenario({}, createMarketData(16)));
    expect(line).toContain('It never made a loss: the worst result was $2,000.');
  });

  it('adds a line for every plan', async () => {
    const lines = await linesFor(createScenario(), createScenario({ startSavings: 500 }));
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain('$500 for 1 year typically became $1,000.');
  });

  it('mentions the total of monthly savings', async () => {
    const [monthly, combined] = await linesFor(
      createScenario({ startSavings: 0, monthlySavings: 50 }),
      createScenario({ monthlySavings: 50 }),
    );
    expect(monthly).toContain('$50 a month for 1 year ($600 in total) typically');
    expect(combined).toContain(
      '$1,000 and then $50 a month for 1 year ($1,600 in total) typically',
    );
  });

  it('mentions the choices for dividends and inflation', async () => {
    const [line] = await linesFor(createScenario({ withDividends: false, afterInflation: true }));
    expect(line).toContain(
      '$1,000 for 1 year without dividends typically became $2,000 after inflation.',
    );
  });
});
