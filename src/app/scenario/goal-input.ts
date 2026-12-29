import { Component, computed, input } from '@angular/core';
import { Threshold } from './threshold';

const KINDS = {
  balance: {
    label: 'My goal: a final balance of at least',
    prefix: '$',
    suffix: '',
    error: 'Enter an amount of more than 0.',
  },
  annualizedReturn: {
    label: 'My goal: a return of at least',
    prefix: '',
    suffix: '% a year',
    error: 'Enter a percentage.',
  },
};

/** Asks which result the user wants to achieve. */
@Component({
  selector: 'app-goal-input',
  template: `
    <label>
      {{ texts().label }}
      <span class="entry">
        {{ texts().prefix }}
        <input
          type="text"
          inputmode="decimal"
          autocomplete="off"
          [attr.aria-invalid]="goal().value() === undefined"
          [value]="goal().text()"
          (input)="enter($event)"
          (blur)="format()"
        />
        {{ texts().suffix }}
      </span>
    </label>
    <span class="error" aria-live="polite">
      {{ goal().value() === undefined ? texts().error : '' }}
    </span>
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 12px;
      align-items: center;
    }

    label {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 8px;
      align-items: center;
      font-weight: 600;
    }

    .entry {
      display: flex;
      gap: 4px;
      align-items: center;
    }

    input {
      box-sizing: border-box;
      width: 112px;
      padding: 6px 10px;
      border: 1px solid var(--app-input-border);
      border-radius: 8px;
      background: var(--app-surface);
      color: var(--app-ink);
      font: inherit;
      text-align: right;

      &:focus {
        border-color: var(--mat-sys-primary);
        outline: 1px solid var(--mat-sys-primary);
      }

      &[aria-invalid='true'] {
        border-color: var(--mat-sys-error);
        outline-color: var(--mat-sys-error);
      }
    }

    .error {
      color: var(--mat-sys-error);
      font-size: 0.875rem;
    }
  `,
})
export class GoalInput {
  readonly goal = input.required<Threshold>();
  readonly kind = input.required<keyof typeof KINDS>();

  protected readonly texts = computed(() => KINDS[this.kind()]);

  protected enter(event: Event): void {
    this.goal().enter((event.target as HTMLInputElement).value);
  }

  /** Adds the thousands separators when the user is done; while typing, the cursor would jump. */
  protected format(): void {
    const value = this.goal().value();
    if (value !== undefined) this.goal().set(value);
  }
}
