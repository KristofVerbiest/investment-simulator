import { Component, computed, input } from '@angular/core';
import { Goal, GOAL_FORMATS } from './goal';
import { ResultKind } from './scenario';

const LABELS: Record<ResultKind, string> = {
  balance: 'a final balance of at least',
  annualizedReturn: 'a return of at least',
};

/** Shows the goal of the user, and adjusts its value. The text continues after "My goal:". */
@Component({
  selector: 'app-goal-input',
  template: `
    <label>
      {{ label() }}
      <span class="entry">
        {{ format().prefix }}
        <input
          type="text"
          class="goal-field"
          inputmode="decimal"
          autocomplete="off"
          [attr.aria-invalid]="goal().value() === undefined"
          [value]="goal().text()"
          (input)="enter($event)"
          (blur)="tidy()"
        />
        {{ format().suffix }}
      </span>
    </label>
    <span class="error" aria-live="polite">
      {{ goal().value() === undefined ? format().error : '' }}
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
    }

    .entry {
      display: flex;
      gap: 4px;
      align-items: center;
    }

    .error {
      color: var(--mat-sys-error);
      font-size: 0.875rem;
    }
  `,
})
export class GoalInput {
  readonly goal = input.required<Goal>();

  protected readonly label = computed(() => LABELS[this.goal().kind]);
  protected readonly format = computed(() => GOAL_FORMATS[this.goal().kind]);

  protected enter(event: Event): void {
    this.goal().enter((event.target as HTMLInputElement).value);
  }

  /** Adds the thousands separators when the user is done; while typing, the cursor would jump. */
  protected tidy(): void {
    const value = this.goal().value();
    if (value !== undefined) this.goal().set(value);
  }
}
