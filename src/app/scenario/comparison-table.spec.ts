import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MarketData } from '../data/market-data';
import { firstSampleOfEachMonth, Sample } from '../domain/sample';
import { ComparisonTable } from './comparison-table';
import { Goal } from './goal';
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

describe('ComparisonTable', () => {
  let fixture: ComponentFixture<ComparisonTable>;

  const rows = () =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr')].map((row) =>
      [...row.querySelectorAll('th, td:not(.range)')].map((cell) => cell.textContent?.trim()),
    );

  beforeEach(async () => {
    fixture = TestBed.createComponent(ComparisonTable);
    fixture.componentRef.setInput('goal', new Goal('annualizedReturn', 0.05));
    fixture.componentRef.setInput('scenarios', [createScenario(1, 0), createScenario(2, 1)]);
    await fixture.whenStable();
  });

  it('shows the returns of every scenario', () => {
    const [first, second] = rows();
    // 1 of the 49 periods of a year ends with the crash, and 1 of the 37 periods of two years.
    expect([0, 1, 3].map((column) => first[column])).toEqual(['1 year', '12.7%', '98.0%']);
    expect([0, 1, 3].map((column) => second[column])).toEqual(['2 years', '12.7%', '97.3%']);
    expect(parseFloat(first[2] ?? '')).toBeCloseTo(-43.7, 0);
    expect(parseFloat(second[2] ?? '')).toBeCloseTo(-20.3, 0);
  });

  it('only shows the chance next to the bars of the final balances', async () => {
    fixture.componentRef.setInput('goal', new Goal('balance', 1200));
    await fixture.whenStable();
    // 1.01^12 and 1.01^24.
    expect(rows()).toEqual([
      ['1 year', '0.0%'],
      ['2 years', '97.3%'],
    ]);
  });

  it('calculates the chance of the entered return', async () => {
    const goal = new Goal('annualizedReturn', 0.13);
    fixture.componentRef.setInput('goal', goal);
    await fixture.whenStable();
    expect(rows().map((row) => row.at(-1))).toEqual(['0.0%', '0.0%']);

    goal.enter('abc');
    await fixture.whenStable();
    expect(rows().map((row) => row.at(-1))).toEqual(['–', '–']);
  });

  it('marks the goal, also when it is outside of the axis', async () => {
    const element = fixture.nativeElement as HTMLElement;
    const goal = new Goal('annualizedReturn', 0.125);
    fixture.componentRef.setInput('goal', goal);
    await fixture.whenStable();
    const label = () => element.querySelector('.goal-label')?.textContent?.trim();
    const lines = () => element.querySelectorAll<HTMLElement>('.plot .goal');
    expect(label()).toBe('My goal');
    expect(lines()).toHaveLength(2);

    goal.set(0.9);
    await fixture.whenStable();
    expect(label()).toBe('My goal →');
    expect(lines()).toHaveLength(0);

    goal.set(-0.9);
    await fixture.whenStable();
    expect(label()).toBe('← My goal');
    expect(lines()).toHaveLength(0);
  });

  it('describes the bars for screen readers', () => {
    const plot = (fixture.nativeElement as HTMLElement).querySelector('.plot');
    expect(plot?.getAttribute('aria-label')).toMatch(
      /^Chance of at least: 12\.\d%: 90%, 12\.\d%: 75%, 12\.7%: 50%, /,
    );
  });
});
