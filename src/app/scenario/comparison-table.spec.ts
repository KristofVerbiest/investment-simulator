import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MarketData } from '../data/market-data';
import { firstSampleOfEachMonth, Sample } from '../domain/sample';
import { axisTicks, ComparisonTable } from './comparison-table';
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

describe('axisTicks', () => {
  it('uses round values that cover all values', () => {
    expect(axisTicks([-3, 17])).toEqual([-5, 0, 5, 10, 15, 20]);
  });

  it('always includes 0', () => {
    expect(axisTicks([7.1, 11.2])).toEqual([0, 2, 4, 6, 8, 10, 12]);
    expect(axisTicks([-40, -10])).toEqual([-40, -30, -20, -10, 0]);
  });

  it('has a length, even if all values are 0', () => {
    expect(axisTicks([0, 0])).toEqual([0, 1]);
  });

  it('also works for large amounts', () => {
    expect(axisTicks([1200, 230_000])).toEqual([0, 50_000, 100_000, 150_000, 200_000, 250_000]);
  });
});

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
  const showBalances = async () => {
    fixture.componentRef.setInput('show', 'balance');
    fixture.componentRef.setInput('threshold', createBalanceThreshold());
    await fixture.whenStable();
  };

  beforeEach(async () => {
    fixture = TestBed.createComponent(ComparisonTable);
    fixture.componentRef.setInput('threshold', createReturnThreshold());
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

  it('shows the investment, the median and the worst final balance', async () => {
    await showBalances();
    await enter('1200');
    // 1.01^12 and 1.01^24; the worst period ends with the crash.
    expect(rows()).toEqual([
      ['1 year', '$1,000', '$1,127', '$563', '0.0%'],
      ['2 years', '$1,000', '$1,270', '$635', '97.3%'],
    ]);
  });

  it('calculates the chance of the entered return', async () => {
    await enter('13');
    expect(rows().map((row) => row.at(-1))).toEqual(['0.0%', '0.0%']);

    await enter('abc');
    expect(rows().map((row) => row.at(-1))).toEqual(['–', '–']);
    expect(input().getAttribute('aria-invalid')).toBe('true');
    expect(fixture.nativeElement.textContent).toContain('Enter a percentage.');
  });

  it('adds thousands separators when the user is done', async () => {
    await showBalances();
    await enter('1250');
    expect(input().value).toBe('1250');
    input().dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    expect(input().value).toBe('1,250');
  });

  it('describes the bars for screen readers', () => {
    const plot = (fixture.nativeElement as HTMLElement).querySelector('.plot');
    expect(plot?.getAttribute('aria-label')).toMatch(
      /^Middle 80%: 12\.\d% to 12\.\d%\. Middle 50%/,
    );
  });
});
