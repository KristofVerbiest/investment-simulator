import {
  afterNextRender,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { ECharts, EChartsOption, init } from './echarts';

/** Thin wrapper around ECharts. The host element determines the size of the chart. */
@Component({
  selector: 'app-chart',
  template: '',
  styles: `
    :host {
      display: block;
      /* ECharts rounds its size up to whole pixels, which could cause a scrollbar around it. */
      overflow: hidden;
    }
  `,
  host: { role: 'img', '[attr.aria-label]': 'label()' },
})
export class Chart {
  readonly option = input.required<EChartsOption>();
  /** Describes the chart to people who can't see it. */
  readonly label = input.required<string>();
  /** The horizontal position in the chart that was clicked, in the unit of the x-axis. */
  readonly xSelected = output<number>();
  /** For every name in the legend, whether it's shown; after a click on one of them. */
  readonly legendChanged = output<Record<string, boolean>>();

  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly chart = signal<ECharts | undefined>(undefined);

  constructor() {
    const destroyRef = inject(DestroyRef);
    this.keepPageScrollable();

    afterNextRender(() => {
      const chart = init(this.element);
      chart.getZr().on('click', ({ offsetX, offsetY }) => {
        const point = [offsetX, offsetY];
        if (chart.containPixel('grid', point)) {
          this.xSelected.emit(chart.convertFromPixel('grid', point)[0]);
        }
      });

      chart.on('legendselectchanged', (event) =>
        this.legendChanged.emit((event as { selected: Record<string, boolean> }).selected),
      );

      const resizeObserver = new ResizeObserver(() => chart.resize());
      resizeObserver.observe(this.element);
      destroyRef.onDestroy(() => {
        resizeObserver.disconnect();
        chart.dispose();
      });
      this.chart.set(chart);
    });

    // Everything except the series is merged, so that the zoom level survives an update.
    effect(() => this.chart()?.setOption(this.option(), { replaceMerge: ['series'] }));
  }

  /** Zooms in on a range of x-values. */
  zoom(startValue: number, endValue: number): void {
    this.chart()?.dispatchAction({ type: 'dataZoom', dataZoomIndex: 0, startValue, endValue });
  }

  /**
   * Hides the mouse wheel from ECharts unless Ctrl is pressed. Otherwise it blocks the scrolling of
   * the page when the mouse is above a chart that can be zoomed, even if it doesn't zoom.
   */
  private keepPageScrollable(): void {
    for (const type of ['wheel', 'mousewheel']) {
      this.element.addEventListener(
        type,
        (event) => {
          if (!(event as WheelEvent).ctrlKey) event.stopPropagation();
        },
        { capture: true, passive: true },
      );
    }
  }
}
