import { Component, input, output } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Chart } from '../charts/chart';
import { ChartFigure } from '../charts/chart-figure';
import { HistogramChart } from './histogram-chart';
import { Scenario } from './scenario';

/** Charts can't be drawn in the test environment. */
@Component({ selector: 'app-chart', template: '' })
class FakeChart {
  readonly option = input<unknown>();
  readonly label = input<string>();
  readonly xSelected = output<number>();
}

const scenario = {
  colorSlot: 0,
  outcome: () => ({
    returns: [-0.02, 0.03, 0.03, 0.08],
    histogram: [-0.02, 0.03, 0.08].map((from) => ({ from, to: from + 0.01, count: 1 })),
    runsByEndValue: [900, 1500, 1510, 4000].map((endValue) => ({ endValue })),
  }),
} as unknown as Scenario;

describe('HistogramChart', () => {
  let fixture: ComponentFixture<HistogramChart>;

  const text = () =>
    (fixture.nativeElement as HTMLElement).querySelector('p')?.textContent?.replace(/\s+/g, ' ');
  const show = async (kind: 'annualizedReturn' | 'balance', threshold: number) => {
    fixture.componentRef.setInput('show', kind);
    fixture.componentRef.setInput('threshold', threshold);
    await fixture.whenStable();
  };
  const click = (position: number) =>
    (
      fixture.debugElement.query(By.directive(FakeChart)).componentInstance as FakeChart
    ).xSelected.emit(position);

  beforeEach(() => {
    TestBed.overrideComponent(ChartFigure, {
      remove: { imports: [Chart] },
      add: { imports: [FakeChart] },
    });
    fixture = TestBed.createComponent(HistogramChart);
    fixture.componentRef.setInput('scenario', scenario);
  });

  it('splits the returns by the threshold', async () => {
    await show('annualizedReturn', 0.05);
    expect(text()).toContain(
      '75% of the simulations returned less than 5% a year, 25% returned 5% or more.',
    );
    click(3.4);
    expect(fixture.componentInstance.threshold()).toBe(0.03);
  });

  it('shows the chances of the threshold that a click would set', async () => {
    const tooltipAt = (dataIndex: number) => {
      const { option } = fixture.debugElement.query(By.directive(FakeChart))
        .componentInstance as FakeChart;
      const { tooltip } = option() as {
        tooltip: { formatter: (params: unknown) => HTMLElement };
      };
      return [...tooltip.formatter([{ dataIndex }]).querySelectorAll('.title, .row')].map(
        ({ textContent }) => textContent,
      );
    };
    await show('balance', 1500);
    // The edges are $100, $200, …
    expect(tooltipAt(14)).toEqual([
      'A final balance of at least $1,500',
      '🙂Chance to reach it75.0%',
      '🙁Chance to miss it25.0%',
    ]);
    await show('annualizedReturn', 0.05);
    // The edges are -2%, -1%, …
    expect(tooltipAt(5)).toEqual([
      'A return of at least 3% a year',
      '🙂Chance to reach it75.0%',
      '🙁Chance to miss it25.0%',
    ]);
  });

  it('can have the same axes as the histogram of a plan with higher balances', async () => {
    const axes = () => {
      const { option } = fixture.debugElement.query(By.directive(FakeChart))
        .componentInstance as FakeChart;
      const { xAxis, yAxis } = option() as Record<'xAxis' | 'yAxis', { max: number }>;
      return [xAxis.max, yAxis.max];
    };
    fixture.componentRef.setInput('highestBalance', 18_000);
    fixture.componentRef.setInput('highestShare', 0.5);
    await show('balance', 1500);
    expect(axes()).toEqual([20_000, 51]);
    // The bars are $500 wide.
    click(2040);
    expect(fixture.componentInstance.threshold()).toBe(2000);
    click(2300);
    expect(fixture.componentInstance.threshold()).toBe(2500);

    fixture.componentRef.setInput('highestShare', 1);
    await fixture.whenStable();
    expect(axes()).toEqual([20_000, 100]);
  });

  it('can leave out the shares', async () => {
    fixture.componentRef.setInput('showShares', false);
    fixture.componentRef.setInput('hint', 'Click to change your goal.');
    await show('balance', 1500);
    expect(text()?.trim()).toBe('Click to change your goal.');
  });

  it('moves the threshold to the edge of a bar of $100', async () => {
    await show('balance', 1500);
    click(2040);
    expect(fixture.componentInstance.threshold()).toBe(2000);
    // A goal of $0 isn't valid.
    click(3);
    expect(fixture.componentInstance.threshold()).toBe(100);
  });
});
