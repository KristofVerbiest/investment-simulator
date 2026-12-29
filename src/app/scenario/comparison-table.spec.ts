import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MarketData } from '../data/market-data';
import { firstSampleOfEachMonth, Sample } from '../domain/sample';
import { ComparisonTable } from './comparison-table';
import { Scenario } from './scenario';
import { createBalanceThreshold, createReturnThreshold } from './threshold';

/** Prices that rise by 1% a month, and halve at the end. */
const samples: Sample[] = Array.from({ length: 61 }, (_, month) => ({
  date: Date.UTC(2000, month, 1),
  value: 100 * Math.pow(1.01, month) * (month === 60 ? 0.5 : 1),
}));
const marketData = {
  dataSet: () => ({ samples, monthlySamples: firstSampleOfEachMonth(samples) }),
} as unknown as MarketData;

const createScenario = (horizonYears: number, colorSlot: number) =>
  new Scenario(
    {
      withDividends: false,
      afterInflation: false,
      startSavings: 1000,
      monthlySavings: 0,
      horizonYears,
    },
    colorSlot,
    marketData,
  );

describe('ComparisonTable', () => {
  let fixture: ComponentFixture<ComparisonTable>;

  const rows = () =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr')].map((row) =>
      [...row.querySelectorAll('th, td:not(.range)')].map((cell) => cell.textContent?.trim()),
    );

  const input = () =>
    (fixture.nativeElement as HTMLElement).querySelector('input') as HTMLInputElement;
  const enter = async (text: string) => {
    input().value = text;
    input().dispatchEvent(new Event('input'));
    await fixture.whenStable();
  };
  beforeEach(async () => {
    fixture = TestBed.createComponent(ComparisonTable);
    fixture.componentRef.setInput('goal', createReturnThreshold());
    fixture.componentRef.setInput('scenarios', [createScenario(1, 0), createScenario(2, 1)]);
    await fixture.whenStable();
  });

  it('shows the returns of every scenario', () => {
    const [first, second] = rows();
    // 1 of the 49 periods of a year ends with the crash, and 1 of the 37 periods of two years.
    expect([0, 1, 3, 4].map((column) => first[column])).toEqual([
      '1 year',
      '12.7%',
      '2.0%',
      '98.0%',
    ]);
    expect([0, 1, 3, 4].map((column) => second[column])).toEqual([
      '2 years',
      '12.7%',
      '2.7%',
      '97.3%',
    ]);
    expect(parseFloat(first[2] ?? '')).toBeCloseTo(-43.7, 0);
    expect(parseFloat(second[2] ?? '')).toBeCloseTo(-20.3, 0);
  });

  it('only shows the chance next to the bars of the final balances', async () => {
    fixture.componentRef.setInput('show', 'balance');
    fixture.componentRef.setInput('goal', createBalanceThreshold());
    await fixture.whenStable();
    await enter('1200');
    // 1.01^12 and 1.01^24.
    expect(rows()).toEqual([
      ['1 year', '0.0%'],
      ['2 years', '97.3%'],
    ]);
  });

  it('calculates the chance of the entered return', async () => {
    await enter('13');
    expect(rows().map((row) => row.at(-1))).toEqual(['0.0%', '0.0%']);

    await enter('abc');
    expect(rows().map((row) => row.at(-1))).toEqual(['–', '–']);
  });

  it('describes the bars for screen readers', () => {
    const plot = (fixture.nativeElement as HTMLElement).querySelector('.plot');
    expect(plot?.getAttribute('aria-label')).toMatch(
      /^Middle 80%: 12\.\d% to 12\.\d%\. Middle 50%/,
    );
  });
});
