import { Component, computed, inject, input, model } from '@angular/core';
import { ChartFigure, FigureTable } from '../charts/chart-figure';
import { axisStyle, axisTicks, tooltipContent, tooltipStyle } from '../charts/chart-options';
import { EChartsOption } from '../charts/echarts';
import {
  formatCompactMoney,
  formatMoney,
  formatNumber,
  formatPercent,
  formatShortPercent,
} from '../core/format';
import { Theme } from '../core/theme';
import { HistogramBin, moneyHistogram, shareAtLeast } from '../domain/statistics';
import { commonReturnRange, Outcome, ReturnRange, Scenario } from './scenario';

const BAR_GAP = 2;

/** What is counted, and how it's shown. */
interface Kind {
  readonly name: string;
  /** For the sentence "10% of the simulations returned less than 5% a year". */
  readonly verb: string;
  readonly suffix: string;
  /** The number of units on the axis for a value of 1. */
  readonly scale: number;
  readonly valuesOf: (outcome: Outcome) => readonly number[];
  readonly binsOf: (outcome: Outcome) => readonly HistogramBin[];
  readonly formatEdge: (value: number) => string;
  readonly formatThreshold: (value: number) => string;
}

const endValuesOf = ({ runsByEndValue }: Outcome) => runsByEndValue.map(({ endValue }) => endValue);

const KINDS = {
  annualizedReturn: {
    name: 'Annualized return',
    verb: 'returned',
    suffix: ' a year',
    scale: 100,
    valuesOf: ({ returns }) => returns,
    binsOf: ({ histogram }) => histogram,
    formatEdge: (value) => formatPercent(value, 0),
    formatThreshold: formatShortPercent,
  },
  balance: {
    name: 'Final balance',
    verb: 'ended with',
    suffix: '',
    scale: 1,
    valuesOf: endValuesOf,
    binsOf: (outcome) => moneyHistogram(endValuesOf(outcome)),
    formatEdge: formatMoney,
    formatThreshold: formatMoney,
  },
} satisfies Record<string, Kind>;

/**
 * How often each annualized return or final balance occurred, split in two parts by a threshold. A
 * legend above the chart can be passed as content, with the `figureLegend` attribute.
 */
@Component({
  selector: 'app-histogram-chart',
  imports: [ChartFigure],
  template: `
    <app-chart-figure
      [heading]="heading()"
      [option]="option()"
      [table]="table"
      [height]="height()"
      (xSelected)="moveThreshold($event)"
    >
      {{ percent(shares().below) }} of the simulations {{ texts().verb }} less than
      {{ thresholdLabel() }}{{ texts().suffix }}, {{ percent(shares().above) }} {{ texts().verb }}
      {{ thresholdLabel() }} or more.
      @if (showHint()) {
        Click in the chart to move the line.
      }
      <ng-content select="[figureLegend]" ngProjectAs="[figureLegend]" />
    </app-chart-figure>
  `,
})
export class HistogramChart {
  readonly scenario = input.required<Scenario>();
  readonly show = input<keyof typeof KINDS>('annualizedReturn');
  /** The returns on the axis, to give several histograms the same scale. */
  readonly range = input<ReturnRange>();
  readonly threshold = model(0);
  readonly heading = input('How often did each return occur?');
  readonly height = input(240);
  readonly showHint = input(true);
  /** The share (0-1) that must fit in the chart, to give several histograms the same height. */
  readonly highestShare = input<number>();

  private readonly theme = inject(Theme);
  protected readonly texts = computed<Kind>(() => KINDS[this.show()]);
  private readonly values = computed(() => {
    const outcome = this.scenario().outcome();
    return outcome ? this.texts().valuesOf(outcome) : [];
  });
  private readonly bins = computed(() => {
    const outcome = this.scenario().outcome();
    return outcome ? this.texts().binsOf(outcome) : [];
  });

  protected readonly thresholdLabel = computed(() =>
    this.texts().formatThreshold(this.threshold()),
  );

  protected readonly shares = computed(() => {
    const above = shareAtLeast(this.values(), this.threshold());
    return { above, below: 1 - above };
  });

  /** The horizontal axis, in its own units: percentages or dollars. */
  private readonly axis = computed(() => {
    if (this.show() === 'balance') {
      const ticks = axisTicks(this.bins().map(({ to }) => to));
      const max = ticks[ticks.length - 1];
      return {
        min: 0,
        max,
        interval: ticks[1],
        format: max >= 10_000 ? formatCompactMoney : formatMoney,
        showsEnds: true,
      };
    }
    const { min, max } = this.range() ?? commonReturnRange([this.scenario()]);
    return {
      min: Math.round(min * 100),
      max: Math.round(max * 100),
      interval: undefined,
      format: (value: number) => `${value}%`,
      // The range is rarely a multiple of the interval between the labels.
      showsEnds: false,
    };
  });

  protected readonly option = computed<EChartsOption>(() => {
    const palette = this.theme.chartPalette();
    const color = palette.series[this.scenario().colorSlot];
    const threshold = this.threshold();
    const bins = this.bins();
    const { scale, name } = this.texts();
    const { min, max, interval, format, showsEnds } = this.axis();
    const highestShare = this.highestShare();
    // A multiple of 3, to divide the axis in three round intervals.
    const yMax = highestShare ? Math.ceil((highestShare * 100) / 3) * 3 : undefined;

    return {
      animation: false,
      grid: { left: 44, right: showsEnds ? 28 : 16, top: 24, bottom: 28 },
      tooltip: {
        ...tooltipStyle(palette),
        axisPointer: { type: 'none' },
        formatter: (params) => {
          const bin = bins[(Array.isArray(params) ? params[0] : params).dataIndex];
          return tooltipContent(`${name}: ${this.describe(bin)}`, [
            { color, label: 'of the simulations', value: formatPercent(this.shareOf(bin)) },
          ]);
        },
      },
      xAxis: {
        ...axisStyle(palette),
        type: 'value',
        min,
        max,
        interval,
        minInterval: 1,
        splitLine: { show: false },
        axisLabel: {
          ...axisStyle(palette).axisLabel,
          formatter: format,
          showMinLabel: showsEnds,
          showMaxLabel: showsEnds,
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
        data: bins.map((bin) => [((bin.from + bin.to) / 2) * scale, this.shareOf(bin) * 100]),
        renderItem: ({ dataIndex }, api) => {
          const bin = bins[dataIndex];
          const [left, top] = api.coord([bin.from * scale, api.value(1)]);
          const [right, bottom] = api.coord([bin.to * scale, 0]);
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
          data:
            threshold * scale >= min && threshold * scale <= max
              ? [{ xAxis: threshold * scale }]
              : [],
          lineStyle: { color: palette.mutedInk, width: 1.5, type: [6, 4] },
          label: { formatter: this.thresholdLabel(), color: palette.ink, fontSize: 12 },
        },
      },
    };
  });

  protected readonly table = computed<FigureTable>(() => ({
    columns: [this.texts().name, 'Share of the simulations', 'Number of simulations'],
    rows: this.bins().map((bin) => [
      this.describe(bin),
      formatPercent(this.shareOf(bin)),
      formatNumber(bin.count),
    ]),
  }));

  protected percent(fraction: number): string {
    return formatPercent(fraction, 0);
  }

  /** Moves the line to the nearest edge of a bar. */
  protected moveThreshold(position: number): void {
    if (this.show() === 'annualizedReturn') {
      this.threshold.set(Math.round(position) / 100);
    } else if (this.bins().length > 0) {
      const [{ from, to }] = this.bins();
      const size = to - from;
      this.threshold.set(Math.max(1, Math.round(position / size)) * size);
    }
  }

  private describe({ from, to }: HistogramBin): string {
    const { formatEdge } = this.texts();
    return `${formatEdge(from)} to ${formatEdge(to)}`;
  }

  private shareOf({ count }: HistogramBin): number {
    return count / this.values().length;
  }
}
