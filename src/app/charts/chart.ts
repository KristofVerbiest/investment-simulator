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
import { ScaleTransition } from './scale-transition';

/** Thin wrapper around ECharts. The host element determines the size of the chart. */
@Component({
  selector: 'app-chart',
  template: '',
  styles: `
    :host {
      display: block;
      /*
       * ECharts rounds its size up to whole pixels, which could cause a scrollbar around it. The height
       * is always a whole number, and a tooltip can be higher than the chart.
       */
      overflow-x: clip;
    }
  `,
  host: {
    role: 'img',
    '[attr.aria-label]': 'label()',
    '(document:pointerdown)': 'closeTooltipOutside($event)',
  },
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

  private readonly transition = signal<ScaleTransition | undefined>(undefined);

  constructor() {
    const destroyRef = inject(DestroyRef);
    this.keepPageScrollable();
    this.closeTooltipOnTap();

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
      const transition = new ScaleTransition(chart);
      destroyRef.onDestroy(() => {
        transition.stop();
        resizeObserver.disconnect();
        chart.dispose();
      });
      this.chart.set(chart);
      this.transition.set(transition);
    });

    effect(() => this.transition()?.apply(this.option()));
  }

  /** Zooms in on a range of x-values. */
  zoom(startValue: number, endValue: number): void {
    this.chart()?.dispatchAction({ type: 'dataZoom', dataZoomIndex: 0, startValue, endValue });
  }

  /** A finger doesn't leave the chart like a mouse does, so a tap next to the chart does the same. */
  protected closeTooltipOutside(event: PointerEvent): void {
    if (event.pointerType === 'mouse' || this.element.contains(event.target as Node)) return;
    this.closeTooltip();
  }

  /**
   * Closes the tooltip with a tap on it. ECharts ignores that the tooltip is there, and would move it
   * to the point below it, so it shouldn't notice the tap.
   */
  private closeTooltipOnTap(): void {
    const options = { capture: true, passive: true };
    let isTapOnTooltip = false;
    this.element.addEventListener(
      'pointerdown',
      (event) => {
        isTapOnTooltip = event.pointerType !== 'mouse' && this.isOnTooltip(event);
        if (isTapOnTooltip) this.closeTooltip();
      },
      options,
    );
    // For a device with both a touch screen and a mouse.
    this.element.addEventListener(
      'pointermove',
      (event) => {
        if (event.pointerType === 'mouse') isTapOnTooltip = false;
      },
      options,
    );
    // After a tap, browsers also send the events of a mouse.
    for (const type of [
      ...['touchstart', 'touchmove', 'touchend'],
      ...['mousemove', 'mousedown', 'mouseup', 'click'],
    ]) {
      this.element.addEventListener(
        type,
        (event) => {
          if (isTapOnTooltip) event.stopPropagation();
        },
        options,
      );
    }
  }

  private isOnTooltip({ clientX, clientY }: PointerEvent): boolean {
    // ECharts adds the border and the padding around the content.
    const tooltip = this.element.querySelector('.chart-tooltip')?.parentElement;
    if (!tooltip?.checkVisibility({ visibilityProperty: true })) return false;
    const { left, right, top, bottom } = tooltip.getBoundingClientRect();
    return clientX >= left && clientX <= right && clientY >= top && clientY <= bottom;
  }

  /** Also hides the line at the selected point, just like when the mouse leaves the chart. */
  private closeTooltip(): void {
    this.chart()?.getZr().trigger('globalout', {});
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
