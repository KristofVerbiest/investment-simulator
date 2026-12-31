import { ECharts, EChartsOption } from './echarts';

/** In milliseconds. */
const DURATION = 350;
/** With a larger difference, the old scale means something else, such as dollars instead of percent. */
const MAX_RATIO = 20;

interface ChartInternals {
  getModel?(): {
    getComponent(type: string): { axis?: { scale: { getExtent(): [number, number] } } } | undefined;
  };
}

interface Scale {
  readonly min: number;
  readonly max: number;
}

/** The scale at a moment between 0 (the start) and 1 (the end). It slows down towards the end. */
export function scaleAt(from: Scale, to: Scale, progress: number): Scale {
  const eased = 1 - (1 - Math.min(1, Math.max(0, progress))) ** 3;
  return {
    min: from.min + (to.min - from.min) * eased,
    max: from.max + (to.max - from.max) * eased,
  };
}

/** Whether the scales differ, but are similar enough to go gradually from one to the other. */
export function canTransition(from: Scale, to: Scale): boolean {
  const [before, after] = [from.max - from.min, to.max - to.min];
  if (!(before > 0) || !(after > 0)) return false;
  // Not visible.
  const tolerance = after * 1e-3;
  const isDifferent =
    Math.abs(from.min - to.min) > tolerance || Math.abs(from.max - to.max) > tolerance;
  return isDifferent && Math.max(before / after, after / before) <= MAX_RATIO;
}

/**
 * Lets the vertical axis of a chart change gradually. The animations of ECharts itself would move the
 * existing lines, while new ones immediately appear on the new scale.
 */
export class ScaleTransition {
  /** What the user sees. Undefined if there is no axis with numbers. */
  private current?: Scale;
  private option: EChartsOption = {};
  private frame?: number;

  constructor(private readonly chart: ECharts) {
    // Without a fixed scale, the axis adapts to the visible part.
    chart.on('datazoom', () => {
      if (this.frame === undefined) this.current = this.readScale();
    });
  }

  /** Shows other content in the chart. */
  apply(option: EChartsOption): void {
    const wasRunning = this.frame !== undefined;
    this.stop();
    this.option = option;
    // Everything except the series is merged, so that the zoom level survives an update.
    this.chart.setOption(option, { replaceMerge: ['series'] });
    if (wasRunning) this.release();

    const from = this.current;
    const to = this.readScale();
    this.current = to;
    const prefersLessMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (from && to && !prefersLessMotion && canTransition(from, to)) this.run(from, to);
  }

  stop(): void {
    if (this.frame !== undefined) cancelAnimationFrame(this.frame);
    this.frame = undefined;
  }

  private run(from: Scale, to: Scale): void {
    const start = performance.now();
    const step = (now: number) => {
      const progress = (now - start) / DURATION;
      if (progress >= 1) {
        this.frame = undefined;
        this.current = to;
        this.release();
        return;
      }
      const scale = scaleAt(from, to, progress);
      this.current = scale;
      this.chart.setOption({
        yAxis: {
          ...scale,
          // ECharts counts it from the start of the axis, so the numbers wouldn't be round.
          ...(from.min === to.min ? {} : { interval: null }),
          // Otherwise, there would be a label with a changing number at the end of the axis.
          axisLabel: {
            showMinLabel: from.min === to.min ? null : false,
            showMaxLabel: from.max === to.max ? null : false,
          },
        },
      } as EChartsOption);
      this.frame = requestAnimationFrame(step);
    };
    // Immediately, so that the new scale isn't visible for a moment.
    step(start);
  }

  /** Gives the axis its own settings back. */
  private release(): void {
    const axis = this.valueAxis();
    this.chart.setOption({
      yAxis: {
        min: axis?.min ?? null,
        max: axis?.max ?? null,
        interval: axis?.interval ?? null,
        axisLabel: { showMinLabel: null, showMaxLabel: null },
      },
    } as EChartsOption);
  }

  private valueAxis() {
    const { yAxis } = this.option;
    if (!yAxis || Array.isArray(yAxis) || yAxis.type !== 'value' || yAxis.show === false) {
      return undefined;
    }
    return yAxis;
  }

  private readScale(): Scale | undefined {
    if (!this.valueAxis()) return undefined;
    // There is no public function for this, and a calculation from pixels isn't exact. If it's not there
    // in another version of ECharts, the scale changes immediately.
    const extent = (this.chart as unknown as ChartInternals)
      .getModel?.()
      .getComponent('yAxis')
      ?.axis?.scale.getExtent();
    if (!extent || !extent.every(Number.isFinite)) return undefined;
    return { min: extent[0], max: extent[1] };
  }
}
