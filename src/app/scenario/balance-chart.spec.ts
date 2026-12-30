import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Chart } from '../charts/chart';
import { Component, input } from '@angular/core';
import { EChartsOption } from '../charts/echarts';
import { By } from '@angular/platform-browser';
import { ChartFigure } from '../charts/chart-figure';
import { MarketData } from '../data/market-data';
import { Sample } from '../domain/sample';
import { BalanceChart, placeLabels } from './balance-chart';
import { Scenario } from './scenario';

/** Charts can't be drawn in the test environment. */
@Component({ selector: 'app-chart', template: '' })
class FakeChart {
  readonly option = input<unknown>();
  readonly label = input<string>();
}

const monthlySamples: Sample[] = Array.from({ length: 60 }, (_, month) => ({
  date: Date.UTC(2000, month, 1),
  value: 100,
}));
const marketData = { dataSet: () => ({ monthlySamples }) } as unknown as MarketData;

const createScenario = (startSavings: number, horizonYears: number, colorSlot: number) =>
  new Scenario(
    { withDividends: false, afterInflation: false, startSavings, monthlySavings: 0, horizonYears },
    colorSlot,
    marketData,
  );

describe('BalanceChart', () => {
  let fixture: ComponentFixture<BalanceChart>;

  const element = () => fixture.nativeElement as HTMLElement;
  const texts = (selector: string) =>
    [...element().querySelectorAll(selector)].map(({ textContent }) => textContent?.trim());
  const show = async (...scenarios: Scenario[]) => {
    fixture.componentRef.setInput('scenarios', scenarios);
    await fixture.whenStable();
    element().querySelector<HTMLButtonElement>('button[title="Show as table"]')?.click();
    await fixture.whenStable();
  };

  beforeEach(() => {
    TestBed.overrideComponent(ChartFigure, {
      remove: { imports: [Chart] },
      add: { imports: [FakeChart] },
    });
    fixture = TestBed.createComponent(BalanceChart);
  });

  it('shows all percentiles of a single scenario', async () => {
    await show(createScenario(1000, 1, 0));
    expect(texts('app-scenario-picker button')).toEqual([]);
    expect(texts('thead th')).toHaveLength(10);
    expect(texts('thead th').slice(1, 3)).toEqual(['10th (bad times)', '20th']);
  });

  it('shows all medians, also when the horizons differ', async () => {
    await show(createScenario(1000, 1, 0), createScenario(500, 2, 1));
    expect(texts('tbody tr:last-child td')).toEqual(['2', '–', '$500']);
  });

  it('keeps the same scale when another scenario is selected', async () => {
    fixture.componentRef.setInput('scenarios', [
      createScenario(1000, 1, 0),
      createScenario(5000, 2, 1),
    ]);
    await fixture.whenStable();
    const scale = () => {
      const chart = fixture.debugElement.query(By.directive(FakeChart));
      const { grid, yAxis } = (chart.componentInstance as FakeChart).option() as EChartsOption;
      const { max, interval } = yAxis as { max: number; interval: number };
      return { grid, max, interval };
    };
    const before = scale();
    expect(before).toMatchObject({ max: 5000, interval: 1000 });

    element().querySelectorAll<HTMLButtonElement>('app-scenario-picker button')[1].click();
    await fixture.whenStable();
    expect(scale()).toEqual(before);
  });

  it('fades the other lines when a scenario is selected', async () => {
    fixture.componentRef.setInput('scenarios', [
      createScenario(1000, 1, 0),
      createScenario(500, 1, 1),
    ]);
    await fixture.whenStable();
    const opacities = () => {
      const chart = fixture.debugElement.query(By.directive(FakeChart));
      const { series } = (chart.componentInstance as FakeChart).option() as EChartsOption;
      const lines = series as { lineStyle: { opacity: number } }[];
      return lines.slice(0, 2).map(({ lineStyle }) => lineStyle.opacity);
    };
    expect(opacities()).toEqual([1, 1]);

    element().querySelectorAll<HTMLButtonElement>('app-scenario-picker button')[1].click();
    await fixture.whenStable();
    expect(opacities()).toEqual([0.4, 1]);
  });

  it('only shows the spread of the scenario that was clicked', async () => {
    const [first, second] = [createScenario(1000, 1, 0), createScenario(500, 2, 1)];
    await show(first, second);
    const click = async () => {
      element().querySelectorAll<HTMLButtonElement>('app-scenario-picker button')[1].click();
      await fixture.whenStable();
    };
    expect(texts('app-scenario-picker [aria-pressed=true]')).toEqual([]);
    expect(texts('thead th')).toHaveLength(3);

    await click();
    expect(texts('app-scenario-picker [aria-pressed=true]')).toEqual(['$500, 2 years']);
    expect(texts('thead th').at(-1)).toBe('Good times');

    await click();
    expect(texts('app-scenario-picker [aria-pressed=true]')).toEqual([]);

    fixture.componentRef.setInput('scenarios', [first]);
    await fixture.whenStable();
    expect(texts('thead th')).toHaveLength(10);
  });

  it('shows the good and bad times of every plan in the tooltip', async () => {
    const tooltip = (month: number) => {
      const chart = fixture.debugElement.query(By.directive(FakeChart));
      const option = (chart.componentInstance as FakeChart).option() as {
        tooltip: { formatter: (params: unknown) => HTMLElement };
      };
      const content = option.tooltip.formatter([{ dataIndex: month }]);
      return [...content.querySelectorAll('.title, .row, tr')].map(({ children, textContent }) =>
        children.length > 0
          ? [...children].map((child) => child.textContent).join('|')
          : textContent,
      );
    };
    const [first, second] = [createScenario(1000, 1, 0), createScenario(500, 2, 1)];
    fixture.componentRef.setInput('scenarios', [first]);
    await fixture.whenStable();
    expect(tooltip(12)).toEqual([
      'After 1 year',
      '|Good times|$1,000',
      '|Typical|$1,000',
      '|Bad times|$1,000',
    ]);

    fixture.componentRef.setInput('scenarios', [first, second]);
    await fixture.whenStable();
    expect(tooltip(12)).toEqual([
      'After 1 year',
      '||Bad times|Typical|Good times',
      '|$1,000, 1 year|$1,000|$1,000|$1,000',
      '|$500, 2 years|$500|$500|$500',
    ]);
    // The first one has ended by then.
    expect(tooltip(24)).toEqual([
      'After 2 years',
      '||Bad times|Typical|Good times',
      '|$500, 2 years|$500|$500|$500',
    ]);
  });
});

describe('placeLabels', () => {
  /** The final balances of all percentiles, of which only the 10th, 50th and 90th matter. */
  const place = (bad: number, typical: number, good: number) =>
    Object.fromEntries(
      placeLabels(
        [bad, 0, 0, 0, typical, 0, 0, 0, good].map((balance) => Float64Array.of(balance)),
        100,
      ),
    );

  it('puts the label of the bad times below the line', () => {
    expect(place(1000, 2000, 3000)).toEqual({ 10: 'below', 50: 'above', 90: 'above' });
  });

  it('puts it above the line when the balance is almost $0', () => {
    expect(place(0, 2000, 3000)).toEqual({ 10: 'above', 50: 'above', 90: 'above' });
  });

  it('leaves out labels that would overlap', () => {
    expect(place(0, 0, 3000)).toEqual({ 50: 'above', 90: 'above' });
    expect(place(1000, 2000, 2050)).toEqual({ 10: 'below', 90: 'above' });
  });
});
