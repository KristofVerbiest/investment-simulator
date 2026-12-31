import { Component, input, output } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Chart } from '../charts/chart';
import { ChartFigure } from '../charts/chart-figure';
import { MarketData } from '../data/market-data';
import { ReturnsChart } from './returns-chart';
import { ResultKind, Scenario } from './scenario';

/** Charts can't be drawn in the test environment. */
@Component({ selector: 'app-chart', template: '' })
class FakeChart {
  readonly option = input<unknown>();
  readonly label = input<string>();
  readonly legendChanged = output<Record<string, boolean>>();
}

interface Option {
  readonly legend: { readonly selected: Record<string, boolean> };
  readonly yAxis: { readonly min?: number; readonly max?: number };
  readonly tooltip: { readonly formatter: (params: unknown) => HTMLElement };
  readonly series: readonly {
    readonly data: readonly (readonly number[])[];
    readonly markLine?: { readonly data: readonly { readonly yAxis: number }[] };
  }[];
}

const dates = [0, 1, 2].map((month) => Date.UTC(2000, month, 1));
const returns = [0.08, -0.02, 0.03];

/** Lump sums: the returns don't depend on the amount, but the balances do. */
const lumpSum = (amount: number, colorSlot: number, years = 1) =>
  ({
    id: `scenario-${amount}`,
    colorSlot,
    title: () => `$${amount}`,
    isOutdated: () => false,
    outcome: () => ({
      runs: returns.map((annualizedReturn, index) => ({
        beginDate: Date.UTC(2000 - years, index, 1),
        endDate: dates[index],
        annualizedReturn,
        endValue: amount * (1 + annualizedReturn),
      })),
    }),
  }) as unknown as Scenario;

describe('ReturnsChart', () => {
  let fixture: ComponentFixture<ReturnsChart>;

  const text = () => (fixture.nativeElement as HTMLElement).querySelector('p')?.textContent ?? '';
  const option = () =>
    (
      fixture.debugElement.query(By.directive(FakeChart)).componentInstance as FakeChart
    ).option() as Option;
  const lines = () =>
    option()
      .series.at(-1)!
      .markLine!.data.map(({ yAxis }) => yAxis);
  const show = async (kind: ResultKind, threshold?: number) => {
    fixture.componentRef.setInput('show', kind);
    fixture.componentRef.setInput('threshold', threshold);
    await fixture.whenStable();
  };

  beforeEach(() => {
    const monthlySamples = dates.map((date) => ({ date, value: 100 }));
    TestBed.configureTestingModule({
      providers: [{ provide: MarketData, useValue: { dataSets: () => [{ monthlySamples }] } }],
    });
    TestBed.overrideComponent(ChartFigure, {
      remove: { imports: [Chart] },
      add: { imports: [FakeChart] },
    });
    fixture = TestBed.createComponent(ReturnsChart);
    fixture.componentRef.setInput('scenarios', [lumpSum(1000, 0), lumpSum(2000, 1)]);
  });

  it('shows the final balances in chronological order', async () => {
    await show('balance', 1500);
    expect(option().series[0].data).toEqual([
      [dates[0], 1080],
      [dates[1], 980],
      [dates[2], 1030],
    ]);
    const tooltip = option().tooltip.formatter([{ value: [dates[1], 980] }]);
    expect(tooltip.textContent).toContain('$980');
    expect(tooltip.textContent).toContain('$1,960');
  });

  it('can have other names and another description', async () => {
    fixture.componentRef.setInput('names', ['Small', 'Large']);
    fixture.componentRef.setInput('description', 'Every point is one investment.');
    await show('annualizedReturn');
    expect(text()).toContain('Every point is one investment.');
    expect(text()).not.toContain('of every simulation');
    const tooltip = option().tooltip.formatter([{ value: [dates[1], -0.02] }]);
    expect(tooltip.textContent).toContain('Small');
    expect(tooltip.textContent).toContain('Large');
  });

  it('tells when an investment started and ended', async () => {
    const tooltip = () => option().tooltip.formatter([{ value: [dates[1], -0.02] }]).textContent;
    await show('annualizedReturn');
    expect(tooltip()).toContain('Investment started in Feb 1999 and ended in Feb 2000');
    expect(tooltip()).not.toContain('$1000, started');

    fixture.componentRef.setInput('scenarios', [lumpSum(1000, 0), lumpSum(2000, 1, 10)]);
    await show('annualizedReturn');
    expect(tooltip()).toContain('Investments that ended in Feb 2000');
    expect(tooltip()).toContain('$1000, started in Feb 1999');
    expect(tooltip()).toContain('$2000, started in Feb 1990');
  });

  it('highlights the scenario that is clicked in the legend', async () => {
    const [first, second] = ['scenario-1000', 'scenario-2000'];
    const shown = () => option().legend.selected;
    // Like the chart does, a click first changes whether that scenario is shown.
    const click = async (id: string) => {
      (
        fixture.debugElement.query(By.directive(FakeChart)).componentInstance as FakeChart
      ).legendChanged.emit({ ...shown(), [id]: !shown()[id] });
      await fixture.whenStable();
    };
    await show('annualizedReturn');
    expect(shown()).toEqual({ [first]: true, [second]: true });

    await click(second);
    expect(shown()).toEqual({ [first]: false, [second]: true });
    // The scale adapts to the highlighted scenario.
    expect(option().yAxis.max).toBeUndefined();
    const tooltip = option().tooltip.formatter([{ value: [dates[1], -0.02] }]);
    expect(tooltip.textContent).toContain('$2000');
    expect(tooltip.textContent).not.toContain('$1000');

    await click(first);
    expect(shown()).toEqual({ [first]: true, [second]: false });
    await click(first);
    expect(shown()).toEqual({ [first]: true, [second]: true });

    await click(second);
    fixture.componentRef.setInput('scenarios', [lumpSum(1000, 0), lumpSum(3000, 1)]);
    await fixture.whenStable();
    expect(shown()).toEqual({ [first]: true, 'scenario-3000': true });
  });

  it('only shares a line between plans with the same results', async () => {
    await show('annualizedReturn');
    expect(text()).toContain('Plans with the same returns share one line');
    await show('balance');
    expect(text()).not.toContain('share one line');
  });

  it('shows the goal, unless it is outside of the chart', async () => {
    await show('balance', 1500);
    expect(lines()).toEqual([1500]);
    expect(text()).toContain('The dashed line is your goal:');
    await show('balance', 1_000_000);
    expect(lines()).toEqual([]);
    expect(text()).not.toContain('goal');

    await show('annualizedReturn', 0.05);
    expect(lines()).toEqual([0, 0.05]);
    await show('annualizedReturn', 0.5);
    expect(lines()).toEqual([0]);
  });

  it('only has a fixed scale for returns when there is a goal', async () => {
    await show('annualizedReturn');
    expect(option().yAxis.max).toBeUndefined();
    await show('annualizedReturn', 0.05);
    expect(option().yAxis.min).toBeCloseTo(-0.02, 10);
    expect(option().yAxis.max).toBeCloseTo(0.08, 10);
  });
});
