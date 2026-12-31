import { Component, input } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Chart } from '../charts/chart';
import { ChartFigure } from '../charts/chart-figure';
import { RangeChart } from './range-chart';
import { Scenario } from './scenario';

/** Charts can't be drawn in the test environment. */
@Component({ selector: 'app-chart', template: '' })
class FakeChart {
  readonly option = input<unknown>();
  readonly label = input<string>();
}

const createScenario = (returns: readonly number[]) =>
  ({ colorSlot: 0, outcome: () => ({ returns }) }) as unknown as Scenario;

describe('RangeChart', () => {
  it('shows the usual returns, that are not in order', async () => {
    TestBed.overrideComponent(ChartFigure, {
      remove: { imports: [Chart] },
      add: { imports: [FakeChart] },
    });
    const fixture = TestBed.createComponent(RangeChart);
    // From -5% to 14%, from high to low.
    const returns = Array.from({ length: 20 }, (_, index) => (14 - index) / 100);
    fixture.componentRef.setInput('scenarios', [createScenario(returns), createScenario([0.02])]);
    fixture.componentRef.setInput('names', ['Long', 'Short']);
    fixture.componentRef.setInput('heading', 'Returns');
    await fixture.whenStable();

    const { option } = fixture.debugElement.query(By.directive(FakeChart))
      .componentInstance as FakeChart;
    const { tooltip, xAxis } = option() as {
      tooltip: { formatter: (params: unknown) => HTMLElement };
      xAxis: { min: number; max: number };
    };
    expect(xAxis).toMatchObject({ min: -5, max: 15 });
    expect(tooltip.formatter([{ dataIndex: 0 }]).textContent).toContain('0.0% to 10.0%');
    expect(tooltip.formatter([{ dataIndex: 1 }]).textContent).toContain('2.0% to 2.0%');

    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>('button[title="Show as table"]')?.click();
    await fixture.whenStable();
    const texts = (selector: string) =>
      [...element.querySelectorAll(selector)].map(({ textContent }) => textContent);
    expect(texts('th')).toEqual(['', 'Bad times', 'Typical', 'Good times', 'Half of the results']);
    expect(texts('tbody tr:first-child td')).toEqual([
      'Long',
      '-3.0%',
      '5.0%',
      '13.0%',
      '0.0% to 10.0%',
    ]);
  });
});
