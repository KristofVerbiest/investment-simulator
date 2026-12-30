import { Component, input } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';

/** A small question mark that explains a setting, on hover, focus or tap. */
@Component({
  selector: 'app-help-icon',
  imports: [MatIcon, MatTooltip],
  // The gestures of the tooltip need a long press; a click also works with a short tap.
  template: `
    <button
      #tooltip="matTooltip"
      type="button"
      [attr.aria-label]="'Help: ' + label()"
      [matTooltip]="text()"
      [matTooltipPosition]="position()"
      matTooltipClass="help-tooltip"
      matTooltipTouchGestures="off"
      (click)="tooltip.show()"
    >
      <mat-icon svgIcon="help" />
    </button>
  `,
  styles: `
    :host {
      display: inline-flex;
    }

    button {
      display: inline-flex;
      padding: 4px;
      border: 0;
      border-radius: 50%;
      background: none;
      color: var(--app-muted);
      cursor: help;

      &:hover,
      &:focus-visible {
        color: var(--app-ink);
      }
    }

    mat-icon {
      width: 16px;
      height: 16px;
    }
  `,
})
export class HelpIcon {
  /** The name of the setting, for screen readers. */
  readonly label = input.required<string>();
  readonly text = input.required<string>();
  /** Above, if the explanation would cover what it explains. */
  readonly position = input<'above' | 'below'>('below');
}
