import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MarketData } from '../data/market-data';
import { firstSampleOfEachMonth, Sample } from '../domain/sample';
import { axisTicks, ComparisonTable } from './comparison-table';
import { Scenario } from './scenario';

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

  beforeEach(async () => {
    fixture = TestBed.createComponent(ComparisonTable);
    fixture.componentRef.setInput('scenarios', [createScenario(1, 0), createScenario(2, 1)]);
    await fixture.whenStable();
  });

  it('shows the median, the chance of a loss and the worst return of every scenario', () => {
    const [first, second] = rows();
    // 1 of the 49 periods of a year ends with the crash, and 1 of the 37 periods of two years.
    expect(first.slice(0, 3)).toEqual(['Lump sum of $1,000, 1 year', '12.7%', '2.0%']);
    expect(second.slice(0, 3)).toEqual(['Lump sum of $1,000, 2 years', '12.7%', '2.7%']);
    expect(parseFloat(first[3] ?? '')).toBeCloseTo(-43.7, 0);
    expect(parseFloat(second[3] ?? '')).toBeCloseTo(-20.3, 0);
  });

  it('shows the investment, the median and the worst final balance', async () => {
    fixture.componentRef.setInput('show', 'balance');
    await fixture.whenStable();
    // 1.01^12 and 1.01^24; the worst period ends with the crash.
    expect(rows()).toEqual([
      ['Lump sum of $1,000, 1 year', '$1,000', '$1,127', '$563'],
      ['Lump sum of $1,000, 2 years', '$1,000', '$1,270', '$635'],
    ]);
  });

  it('describes the bars for screen readers', () => {
    const plot = (fixture.nativeElement as HTMLElement).querySelector('.plot');
    expect(plot?.getAttribute('aria-label')).toMatch(
      /^Middle 80%: 12\.\d% to 12\.\d%\. Middle 50%/,
    );
  });
});
