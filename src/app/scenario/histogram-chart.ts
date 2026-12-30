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
import { HistogramBin, moneyBinSize, moneyHistogram, shareAtLeast } from '../domain/statistics';
import {
  commonReturnRange,
  highestBalance,
  Outcome,
  ResultKind,
  resultsOf,
  ReturnRange,
  Scenario,
} from './scenario';

const BAR_GAP = 2;

/** What is counted, and how it's shown. */
interface Kind {
  readonly name: string;
  /** The number of units on the axis for a value of 1. */
  readonly scale: number;
  readonly binsOf: (outcome: Outcome, moneyBinSize: number) => readonly HistogramBin[];
  readonly formatEdge: (value: number) => string;
  readonly formatThreshold: (value: number) => string;
  /** Completes the title of the tooltip. */
  readonly describeThreshold: (threshold: string) => string;
}

const KINDS: Record<ResultKind, Kind> = {
  annualizedReturn: {
    name: 'Annualized return',
    scale: 100,
    binsOf: ({ histogram }) => histogram,
    formatEdge: (value) => formatPercent(value, 0),
    formatThreshold: formatShortPercent,
    describeThreshold: (threshold) => `A return of at least ${threshold} a year`,
  },
  balance: {
    name: 'Final balance',
    scale: 1,
    binsOf: (outcome, size) => moneyHistogram(resultsOf(outcome, 'balance'), size),
    formatEdge: formatMoney,
    formatThreshold: formatMoney,
    describeThreshold: (threshold) => `A final balance of at least ${threshold}`,
  },
};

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
      [showHeading]="showHeading()"
      [option]="option()"
      [table]="table"
      [height]="height()"
      (xSelected)="moveThreshold($event)"
    >
      @if (showShares()) {
        {{ percent(shares().below) }} of the simulations returned less than {{ thresholdLabel() }} a
        year, {{ percent(shares().above) }} returned {{ thresholdLabel() }} or more.
      }
      {{ hint() }}
      <ng-content select="[figureLegend]" ngProjectAs="[figureLegend]" />
    </app-chart-figure>
  `,
})
export class HistogramChart {
  readonly scenario = input.required<Scenario>();
  readonly show = input<ResultKind>('annualizedReturn');
  /** The returns on the axis, to give several histograms the same scale. */
  readonly range = input<ReturnRange>();
  /** The highest balance on the axis, to give several histograms the same scale and bars. */
  readonly highestBalance = input<number>();
  readonly threshold = model(0);
  readonly heading = input('How often did each return occur?');
  /** Not needed when the chart is in a panel with the same title. */
  readonly showHeading = input(true);
  readonly height = input(240);
  /** What a click in the chart does; empty if that isn't useful. */
  readonly hint = input('Click in the chart to move the line.');
  /** Mentions how many returns are below and above the threshold. Not available for balances. */
  readonly showShares = input(true);
  /** The share (0-1) that must fit in the chart, to give several histograms the same height. */
  readonly highestShare = input<number>();

  private readonly theme = inject(Theme);
  private readonly kind = computed(() => KINDS[this.show()]);
  private readonly values = computed(() => {
    const outcome = this.scenario().outcome();
    return outcome ? resultsOf(outcome, this.show()) : [];
  });
  private readonly highest = computed(
    () => this.highestBalance() ?? highestBalance([this.scenario()]),
  );
  private readonly moneyBinSize = computed(() => moneyBinSize(this.highest()));
  private readonly bins = computed(() => {
    const outcome = this.scenario().outcome();
    return outcome ? this.kind().binsOf(outcome, this.moneyBinSize()) : [];
  });

  protected readonly thresholdLabel = computed(() => this.kind().formatThreshold(this.threshold()));

  protected readonly shares = computed(() => this.sharesFor(this.threshold()));

  /** The horizontal axis, in its own units: percentages or dollars. */
  private readonly axis = computed(() => {
    if (this.show() === 'balance') {
      const size = this.moneyBinSize();
      // The end of the last bar.
      const ticks = axisTicks([(Math.floor(this.highest() / size) + 1) * size]);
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

  /** Where the threshold can be moved to, in the units of the axis: the edges of the bars. */
  private readonly edges = computed(() => {
    const { min, max } = this.axis();
    if (this.show() === 'annualizedReturn') {
      return Array.from({ length: max - min + 1 }, (_, index) => min + index);
    }
    if (this.bins().length === 0) return [];
    const size = this.moneyBinSize();
    // An amount of 0 isn't useful: every simulation ends with at least that.
    return Array.from({ length: Math.round(max / size) }, (_, index) => (index + 1) * size);
  });

  protected readonly option = computed<EChartsOption>(() => {
    const palette = this.theme.chartPalette();
    const color = palette.series[this.scenario().colorSlot];
    const threshold = this.threshold();
    const bins = this.bins();
    const { scale, formatThreshold, describeThreshold } = this.kind();
    const { min, max, interval, format, showsEnds } = this.axis();
    const highestShare = this.highestShare();
    // A multiple of 3, to divide the axis in three round intervals.
    const yMax = highestShare ? Math.min(100, Math.ceil((highestShare * 100) / 3) * 3) : undefined;

    return {
      animation: false,
      grid: { left: 44, right: showsEnds ? 28 : 16, top: 24, bottom: 28 },
      tooltip: {
        ...tooltipStyle(palette),
        // Shows what a click does: it moves the threshold to this line.
        axisPointer: {
          type: 'line',
          lineStyle: { color: palette.mutedInk, width: 1, type: [6, 4] },
        },
        formatter: (params) => {
          const { dataIndex } = Array.isArray(params) ? params[0] : params;
          const threshold = this.edges()[dataIndex] / scale;
          const { above, below } = this.sharesFor(threshold);
          return tooltipContent(describeThreshold(formatThreshold(threshold)), [
            { icon: '🙂', label: 'Chance to reach it', value: formatPercent(above) },
            { icon: '🙁', label: 'Chance to miss it', value: formatPercent(below) },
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
        interval: yMax && (yMax === 100 ? 25 : yMax / 3),
        axisLabel: { ...axisStyle(palette).axisLabel, formatter: '{value}%' },
      },
      series: [
        {
          type: 'custom',
          // The tooltip is about the edges, not about the bars.
          tooltip: { show: false },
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
              emphasisDisabled: true,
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
        {
          // Invisible: the tooltip jumps to the nearest of these points.
          type: 'line',
          data: this.edges().map((edge) => [edge, 0]),
          symbol: 'none',
          silent: true,
          lineStyle: { opacity: 0 },
        },
      ],
    };
  });

  protected readonly table = computed<FigureTable>(() => ({
    columns: [this.kind().name, 'Share of the simulations', 'Number of simulations'],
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
    const edges = this.edges();
    if (edges.length === 0) return;
    const nearest = edges.reduce((best, edge) =>
      Math.abs(edge - position) < Math.abs(best - position) ? edge : best,
    );
    this.threshold.set(nearest / this.kind().scale);
  }

  private sharesFor(threshold: number): { above: number; below: number } {
    const above = shareAtLeast(this.values(), threshold);
    return { above, below: 1 - above };
  }

  private describe({ from, to }: HistogramBin): string {
    const { formatEdge } = this.kind();
    return `${formatEdge(from)} to ${formatEdge(to)}`;
  }

  private shareOf({ count }: HistogramBin): number {
    return count / this.values().length;
  }
}
