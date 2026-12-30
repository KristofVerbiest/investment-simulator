import { Component, computed, input, output, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { formatMoney, formatPercent } from '../../core/format';
import { Goal, GOAL_FORMATS } from '../../scenario/goal';
import { suggestAmounts } from '../../scenario/goal-suggestions';
import { ResultKind, Scenario } from '../../scenario/scenario';

const SUGGESTED_RETURNS = [0.03, 0.05, 0.07];

/** Lets the user choose a goal: a suggestion, or an own value. Nothing is selected in advance. */
@Component({
  selector: 'app-goal-picker',
  imports: [MatButton],
  templateUrl: './goal-picker.html',
  styleUrl: './goal-picker.scss',
  host: { role: 'group', tabindex: '-1', 'aria-labelledby': 'goal-question' },
})
export class GoalPicker {
  /** The suggestions depend on them. */
  readonly scenarios = input.required<readonly Scenario[]>();
  readonly picked = output<Goal>();
  readonly cancelled = output();

  /** The kind of goal for which the user submitted something that isn't valid. */
  protected readonly invalidKind = signal<ResultKind | undefined>(undefined);

  protected readonly choices = computed(() => {
    const isAfterInflation = this.scenarios().every(({ settings }) => settings().afterInflation);
    return [
      {
        kind: 'balance' as const,
        format: GOAL_FORMATS.balance,
        title: 'An amount of money at the end',
        suggestions: suggestAmounts(this.scenarios()).map((value) => ({
          value,
          label: formatMoney(value),
        })),
        ownLabel: 'Another amount:',
        submitLabel: 'Set this amount',
      },
      {
        kind: 'annualizedReturn' as const,
        format: GOAL_FORMATS.annualizedReturn,
        title: 'A return per year',
        suggestions: [
          { value: 0, label: isAfterInflation ? 'Keep up with inflation (0%)' : 'No loss (0%)' },
          ...SUGGESTED_RETURNS.map((value) => ({ value, label: formatPercent(value, 0) })),
        ],
        ownLabel: 'Another return:',
        submitLabel: 'Set this return',
      },
    ];
  });

  protected pick(kind: ResultKind, value: number): void {
    this.picked.emit(new Goal(kind, value));
  }

  protected pickOwn(kind: ResultKind, text: string): void {
    const value = GOAL_FORMATS[kind].parse(text);
    if (value === undefined) {
      this.invalidKind.set(kind);
    } else {
      this.pick(kind, value);
    }
  }
}
