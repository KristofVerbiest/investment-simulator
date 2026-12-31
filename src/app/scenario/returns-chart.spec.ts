import { Component, input } from '@angular/core';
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
}

interface Option {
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
const lumpSum = (amount: number, colorSlot: number) =>
  ({
    id: `scenario-${amount}`,
    colorSlot,
    title: () => `$${amount}`,
    isOutdated: () => false,
    outcome: () => ({
      runs: returns.map((annualizedReturn, index) => ({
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
