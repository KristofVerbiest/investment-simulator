import { Component, input } from '@angular/core';

/** The numbers behind a bar in the comparison table, as text. */
export interface BarValues {
  readonly p10: string;
  readonly p25: string;
  readonly median: string;
  readonly p75: string;
  readonly p90: string;
}

/**
 * Explains a bar in the comparison table: an enlarged one, with a label and the value next to every
 * part. The parts always have the same size, so that there is room for the labels.
 */
@Component({
  selector: 'app-bar-details',
  template: `
    <p>The results of all simulations</p>
    <svg viewBox="0 0 272 118" width="272" height="118">
      <rect x="34" y="43" width="204" height="2" [attr.fill]="color()" />
      <rect x="80" y="37" width="90" height="14" rx="3" [attr.fill]="color()" />
      <rect class="median" x="110.5" y="33" width="3" height="22" />
      <path class="bracket" d="M80 58 v5 H170 v-5 M125 63 v20" />

      <text x="112" y="12">Typical</text>
      <text class="value" x="112" y="27">{{ values().median }}</text>
      <text x="34" y="66">Bad times</text>
      <text class="value" x="34" y="81">{{ values().p10 }}</text>
      <text x="238" y="66">Good times</text>
      <text class="value" x="238" y="81">{{ values().p90 }}</text>
      <text x="125" y="98">Half of the results</text>
      <text class="value" x="125" y="113">{{ values().p25 }} to {{ values().p75 }}</text>
    </svg>
  `,
  // The same shapes as in the table.
  styles: `
    :host {
      display: block;
    }

    p {
      margin: 0 0 8px;
      color: var(--app-muted);
    }

    svg {
      display: block;
    }

    text {
      fill: var(--app-ink);
      font-size: 12px;
      text-anchor: middle;
    }

    .value {
      font-weight: 600;
    }

    .median {
      fill: var(--app-ink);
      stroke: var(--app-surface);
      stroke-width: 2px;
      paint-order: stroke;
    }

    .bracket {
      fill: none;
      stroke: var(--app-muted);
    }
  `,
})
export class BarDetails {
  /** The color of the plan. */
  readonly color = input.required<string>();
  readonly values = input.required<BarValues>();
}
