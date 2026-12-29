import { Component, computed, inject, input, model } from '@angular/core';
import { ChartFigure, FigureTable } from '../charts/chart-figure';
import { axisStyle, tooltipContent, tooltipStyle } from '../charts/chart-options';
import { EChartsOption } from '../charts/echarts';
import { formatMonth, formatNumber, formatPercent, formatShortPercent } from '../core/format';
import { Theme } from '../core/theme';
import { HistogramBin, shareAtLeast } from '../domain/statistics';
import { ReturnRange, Scenario } from './scenario';

const BAR_GAP = 2;

/** How often each annualized return occurred, split in two parts by a threshold. */
@Component({
  selector: 'app-histogram-chart',
  imports: [ChartFigure],
  template: `
    <app-chart-figure
      [heading]="heading()"
      [option]="option()"
      [table]="table"
      [height]="height()"
      (xSelected)="threshold.set(roundToPercent($event / 100))"
    >
      @if (showPeriod()) {
        {{ period() }}
      }
      {{ percent(shares().below) }} of the simulations returned less than {{ thresholdLabel() }} a
      year, {{ percent(shares().above) }} returned {{ thresholdLabel() }} or more.
      @if (showHint()) {
        Click in the chart to move the line.
      }
    </app-chart-figure>
  `,
})
export class HistogramChart {
  readonly scenario = input.required<Scenario>();
  readonly range = input.required<ReturnRange>();
  readonly threshold = model(0);
  readonly heading = input('How often did each return occur?');
  readonly height = input(240);
  readonly showHint = input(true);
  /** Mentions how many periods were simulated. */
  readonly showPeriod = input(false);
  /** The share (0-1) that must fit in the chart, to give several histograms the same height. */
  readonly highestShare = input<number>();

  private readonly theme = inject(Theme);
  private readonly returns = computed(() => this.scenario().outcome()?.returns ?? []);
  private readonly bins = computed(() => this.scenario().outcome()?.histogram ?? []);

  protected readonly period = computed(() => {
    const runs = this.scenario().outcome()?.runs ?? [];
    if (runs.length === 0) return '';
    const [first, last] = [runs[0], runs[runs.length - 1]].map((run) => formatMonth(run.beginDate));
    return `Based on ${formatNumber(runs.length)} simulations, starting every month from ${first} to ${last}.`;
  });

  protected readonly thresholdLabel = computed(() => formatShortPercent(this.threshold()));

  protected readonly shares = computed(() => {
    const above = shareAtLeast(this.returns(), this.threshold());
    return { above, below: 1 - above };
  });

  protected readonly option = computed<EChartsOption>(() => {
    const palette = this.theme.chartPalette();
    const color = palette.series[this.scenario().colorSlot];
    const threshold = this.threshold();
    const bins = this.bins();
    const { min, max } = this.range();
    const highestShare = this.highestShare();
    // A multiple of 3, to divide the axis in three round intervals.
    const yMax = highestShare ? Math.ceil((highestShare * 100) / 3) * 3 : undefined;

    return {
      animation: false,
      grid: { left: 44, right: 16, top: 24, bottom: 28 },
      tooltip: {
        ...tooltipStyle(palette),
        axisPointer: { type: 'none' },
        formatter: (params) => {
          const bin = bins[(Array.isArray(params) ? params[0] : params).dataIndex];
          return tooltipContent(`Return of ${this.describe(bin)}`, [
            { color, label: 'of the simulations', value: formatPercent(this.shareOf(bin)) },
          ]);
        },
      },
      xAxis: {
        ...axisStyle(palette),
        type: 'value',
        min: Math.round(min * 100),
        max: Math.round(max * 100),
        minInterval: 1,
        splitLine: { show: false },
        axisLabel: {
          ...axisStyle(palette).axisLabel,
          formatter: '{value}%',
          // The range is rarely a multiple of the interval between the labels.
          showMinLabel: false,
          showMaxLabel: false,
        },
      },
      yAxis: {
        ...axisStyle(palette),
        axisLine: { show: false },
        type: 'value',
        splitNumber: 3,
        max: yMax,
        interval: yMax && yMax / 3,
        axisLabel: { ...axisStyle(palette).axisLabel, formatter: '{value}%' },
      },
      series: {
        type: 'custom',
        data: bins.map((bin) => [((bin.from + bin.to) / 2) * 100, this.shareOf(bin) * 100]),
        renderItem: ({ dataIndex }, api) => {
          const bin = bins[dataIndex];
          const [left, top] = api.coord([bin.from * 100, api.value(1)]);
          const [right, bottom] = api.coord([bin.to * 100, 0]);
          const width = Math.max(right - left - BAR_GAP, 1);
          const height = bottom - top;
          const radius = Math.min(4, width / 2, height);
          return {
            type: 'rect',
            shape: { x: left + BAR_GAP / 2, y: top, width, height, r: [radius, radius, 0, 0] },
            style: { fill: color, opacity: (bin.from + bin.to) / 2 < threshold ? 0.4 : 1 },
          };
        },
        markLine: {
          silent: true,
          symbol: 'none',
          // An entered threshold can be far outside of the chart.
          data: threshold >= min && threshold <= max ? [{ xAxis: threshold * 100 }] : [],
          lineStyle: { color: palette.mutedInk, width: 1.5, type: [6, 4] },
          label: { formatter: this.thresholdLabel(), color: palette.ink, fontSize: 12 },
        },
      },
    };
  });

  protected readonly table = computed<FigureTable>(() => ({
    columns: ['Annualized return', 'Share of the simulations', 'Number of simulations'],
    rows: this.bins().map((bin) => [
      this.describe(bin),
      formatPercent(this.shareOf(bin)),
      formatNumber(bin.count),
    ]),
  }));

  protected percent(fraction: number): string {
    return formatPercent(fraction, 0);
  }

  protected roundToPercent(fraction: number): number {
    return Math.round(fraction * 100) / 100;
  }

  private describe({ from, to }: HistogramBin): string {
    return `${formatPercent(from, 0)} to ${formatPercent(to, 0)}`;
  }

  private shareOf({ count }: HistogramBin): number {
    return count / this.returns().length;
  }
}
