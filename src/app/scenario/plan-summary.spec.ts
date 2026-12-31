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
      afterInflation: true,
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

  const rowsFor = async (...scenarios: Scenario[]) => {
    fixture.componentRef.setInput('scenarios', scenarios);
    await fixture.whenStable();
    return [...(fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr')].map((row) => {
      const details = row.querySelector('.details')?.textContent;
      const [name, ...cells] = [...row.children].map(({ textContent }) => textContent?.trim());
      return [name?.replace(details ?? '', '').trim(), details, ...cells];
    });
  };

  beforeEach(() => (fixture = TestBed.createComponent(PlanSummary)));

  it('shows the investment, the spread of the results and the chance of a loss', async () => {
    // 1 of the 4 periods ends in the last month: 50 / (100 * 2^(3/12)).
    expect(await rowsFor(createScenario())).toEqual([
      ['$1,000', '1 year · $1,000 invested', '$420', '$2,000', '$2,000', '25.0%'],
    ]);
  });

  it('adds a row for every scenario, and keeps the other names', async () => {
    const rows = await rowsFor(createScenario(), createScenario({ startSavings: 500 }));
    expect(rows.map(([name]) => name)).toEqual(['$1,000', '$500']);
  });

  it('shows the total of monthly savings', async () => {
    const [[name, details]] = await rowsFor(createScenario({ monthlySavings: 50 }));
    expect(name).toBe('$1,000 + $50 a month');
    expect(details).toBe('1 year · $1,600 invested');
  });

  it('shows the chance of running out for plans with withdrawals', async () => {
    const [saving, withdrawing, tooMuch] = await rowsFor(
      createScenario(),
      createScenario({ monthlySavings: -10 }),
      createScenario({ monthlySavings: -500 }),
    );
    expect(saving.slice(-2)).toEqual(['25.0%', '–']);
    expect(withdrawing.at(-2)).toBe('–');
    expect(withdrawing.slice(0, 2)).toEqual(['$1,000 − $10 a month', '1 year · $1,000 invested']);
    expect(withdrawing.at(-1)).toBe('0.0%');
    expect(tooMuch.at(-1)).toBe('100.0%');
    expect(withdrawing[2]).toMatch(/^\$/);
    expect(tooMuch[2]).toBe('Ran out after 3 months');
  });

  it('leaves out the chance of a loss when all plans have withdrawals', async () => {
    const [row] = await rowsFor(createScenario({ monthlySavings: -500 }));
    expect(row).toHaveLength(6);
    expect(row.at(-1)).toBe('100.0%');
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Chance of a loss');
  });

  it('mentions the choices for dividends and inflation', async () => {
    const [[, details]] = await rowsFor(
      createScenario({ withDividends: false, afterInflation: false }),
    );
    expect(details).toBe('1 year, without dividends, before inflation · $1,000 invested');
  });
});
