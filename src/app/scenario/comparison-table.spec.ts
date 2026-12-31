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

  it('shows the chance to reach a return for every scenario', () => {
    // 1 of the 49 periods of a year ends with the crash, and 1 of the 37 periods of two years.
    expect(rows()).toEqual([
      ['Plan 1: 1 year', '98.0%'],
      ['Plan 2: 2 years', '97.3%'],
    ]);
  });

  it('shows the chance to reach a final balance', async () => {
    fixture.componentRef.setInput('goal', new Goal('balance', 1200));
    await fixture.whenStable();
    // 1.01^12 and 1.01^24.
    expect(rows()).toEqual([
      ['Plan 1: 1 year', '0.0%'],
      ['Plan 2: 2 years', '97.3%'],
    ]);
  });

  it('calculates the chance of the entered return', async () => {
    const goal = new Goal('annualizedReturn', 0.13);
    fixture.componentRef.setInput('goal', goal);
    await fixture.whenStable();
    expect(rows().map((row) => row[1])).toEqual(['0.0%', '0.0%']);

    goal.enter('abc');
    await fixture.whenStable();
    expect(rows().map((row) => row[1])).toEqual(['–', '–']);
  });

  it('marks the goal, also when it is outside of the axis', async () => {
    const element = fixture.nativeElement as HTMLElement;
    const goal = new Goal('annualizedReturn', 0.125);
    fixture.componentRef.setInput('goal', goal);
    await fixture.whenStable();
    const label = () => element.querySelector('.goal-label')?.textContent?.trim();
    const lines = () => element.querySelectorAll<HTMLElement>('.plot .goal');
    expect(label()).toBe('12.5%');
    expect(lines()).toHaveLength(2);

    goal.set(0.9);
    await fixture.whenStable();
    expect(label()).toBe('90% →');
    expect(lines()).toHaveLength(0);

    goal.set(-0.9);
    await fixture.whenStable();
    expect(label()).toBe('← -90%');
    expect(lines()).toHaveLength(0);
  });

  it('describes the bars for screen readers', () => {
    const plot = (fixture.nativeElement as HTMLElement).querySelector('.plot');
    expect(plot?.getAttribute('aria-label')).toMatch(
      /^Bad times: 12\.\d%, typical: 12\.7%, good times: 12\.\d%\. Half of the results: 12/,
    );
  });
});
