import {
  Component,
  computed,
  createComponent,
  DestroyRef,
  EnvironmentInjector,
  inject,
  input,
} from '@angular/core';
import { ChartFigure, FigureTable } from '../charts/chart-figure';
import { axisStyle, axisTicks, tooltipStyle } from '../charts/chart-options';
import { EChartsOption } from '../charts/echarts';
import { formatPercent } from '../core/format';
import { Theme } from '../core/theme';
import { percentile } from '../domain/statistics';
import { BarDetails, BarValues } from './bar-details';
import { Scenario } from './scenario';

const ROW_HEIGHT = 44;
/** The height of the mark of the typical result, the highest part of a bar. */
const MARK_HEIGHT = 22;
/** The space below the bars, for the axis. */
const AXIS_HEIGHT = 28;

/** The parts of a bar, by percentile: a line, with a bar for half of the results, and a mark. */
const PERCENTILES = [10, 25, 50, 75, 90];

/**
 * One bar for every scenario, with its usual annualized returns. The bars look like the ones in the
 * comparison table (comparison-table.scss), and also leave out the extremes.
 */
@Component({
  selector: 'app-range-chart',
  imports: [ChartFigure],
  template: `
    <app-chart-figure [heading]="heading()" [option]="option()" [table]="table" [height]="height()">
      {{ description() }}
    </app-chart-figure>
  `,
})
export class RangeChart {
  readonly scenarios = input.required<readonly Scenario[]>();
  /** The names of the scenarios, in the same order. */
  readonly names = input.required<readonly string[]>();
  readonly heading = input.required<string>();
  readonly description = input('');

  private readonly theme = inject(Theme);
  /** Explains a bar, like in the comparison table. */
  private readonly details = createComponent(BarDetails, {
    environmentInjector: inject(EnvironmentInjector),
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.details.destroy());
  }

  protected readonly height = computed(() => this.scenarios().length * ROW_HEIGHT + AXIS_HEIGHT);

  private readonly rows = computed(() =>
    this.scenarios().flatMap((scenario, index) => {
      const outcome = scenario.outcome();
      if (!outcome) return [];
      const returns = [...outcome.returns].sort((a, b) => a - b);
      return [
        {
          name: this.names()[index],
          color: this.theme.chartPalette().series[scenario.colorSlot],
          /** For every percentile, from low to high. */
          values: PERCENTILES.map((percentage) => percentile(returns, percentage)),
        },
      ];
    }),
  );

  protected readonly option = computed<EChartsOption>(() => {
    const palette = this.theme.chartPalette();
    const rows = this.rows();
    const ticks = axisTicks(rows.flatMap(({ values }) => values.map((value) => value * 100)));

    return {
      animation: false,
      grid: { left: 64, right: 20, top: 0, bottom: AXIS_HEIGHT },
      tooltip: {
        ...tooltipStyle(palette),
        axisPointer: { type: 'none' },
        // Below the bar, also when that is outside of the chart.
        confine: false,
        position: ([x], params, _element, _rect, { contentSize: [width], viewSize }) => {
          const { dataIndex } = (Array.isArray(params) ? params[0] : params) as {
            dataIndex: number;
          };
          return [
            Math.max(0, Math.min(x - width / 2, viewSize[0] - width)),
            (dataIndex + 0.5) * ROW_HEIGHT + MARK_HEIGHT / 2 + 4,
          ];
        },
        formatter: (params) => {
          const { dataIndex } = Array.isArray(params) ? params[0] : params;
          return this.detailsOf(rows[dataIndex]);
        },
      },
      xAxis: {
        ...axisStyle(palette),
        type: 'value',
        min: ticks[0],
        max: ticks[ticks.length - 1],
        interval: ticks[1] - ticks[0],
        axisLabel: { ...axisStyle(palette).axisLabel, formatter: (value: number) => `${value}%` },
      },
      yAxis: {
        ...axisStyle(palette),
        type: 'category',
        inverse: true,
        data: rows.map(({ name }) => name),
        axisLine: { show: false },
        axisLabel: { color: palette.ink, fontSize: 12 },
      },
      series: [
        {
          type: 'custom',
          cursor: 'help',
          data: rows.map(({ values }, index) => [index, ...values.map((value) => value * 100)]),
          encode: { x: [1, 2, 3, 4, 5], y: 0 },
          renderItem: ({ dataIndex }, api) => {
            const { color, values } = rows[dataIndex];
            const [bad, low, typical, high, good] = values.map(
              (value) => api.coord([value * 100, dataIndex])[0],
            );
            const center = api.coord([0, dataIndex])[1];
            const rect = (x: number, width: number, height: number, fill: string, r = 0) => ({
              type: 'rect' as const,
              shape: { x, y: center - height / 2, width, height, r },
              style: { fill },
            });
            return {
              type: 'group',
              emphasisDisabled: true,
              children: [
                rect(bad, good - bad, 2, color),
                rect(low, high - low, 14, color, 3),
                // The outline separates the mark from the bar, whatever its color.
                rect(typical - 2.5, 5, MARK_HEIGHT + 2, palette.surface),
                rect(typical - 1.5, 3, MARK_HEIGHT, palette.ink),
              ],
            };
          },
          z: 3,
          markLine: {
            silent: true,
            symbol: 'none',
            z: 2,
            data: [{ xAxis: 0 }],
            label: { show: false },
            lineStyle: { color: palette.mutedInk, width: 1, type: 'solid' },
          },
        },
      ],
    };
  });

  protected readonly table = computed<FigureTable>(() => ({
    columns: ['', 'Bad times', 'Typical', 'Good times', 'Half of the results'],
    rows: this.rows().map(({ name, values }) => {
      const { p10, p25, median, p75, p90 } = formatValues(values);
      return [name, p10, median, p90, `${p25} to ${p75}`];
    }),
  }));

  private detailsOf({ color, values }: { color: string; values: readonly number[] }): HTMLElement {
    this.details.setInput('color', color);
    this.details.setInput('values', formatValues(values));
    // It isn't part of a template, so it isn't updated automatically.
    this.details.changeDetectorRef.detectChanges();
    const root = document.createElement('div');
    root.className = 'chart-tooltip';
    root.append(this.details.location.nativeElement);
    return root;
  }
}

function formatValues(values: readonly number[]): BarValues {
  const [p10, p25, median, p75, p90] = values.map((value) => formatPercent(value));
  return { p10, p25, median, p75, p90 };
}
