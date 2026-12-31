import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { formatMoney, formatNumber, formatPercent } from '../../core/format';
import { HelpIcon } from '../../core/help-icon';
import { totalInvestment } from '../../domain/simulation';
import { Goal, GOAL_FORMATS } from '../../scenario/goal';
import { suggestAmounts } from '../../scenario/goal-suggestions';
import { ResultKind, Scenario } from '../../scenario/scenario';

const SUGGESTED_RETURNS = [0.03, 0.05, 0.07];

/** Assumes that all money is invested from the start. */
function yearsToDouble(yearlyReturn: number): number {
  return Math.round(Math.log(2) / Math.log(1 + yearlyReturn));
}

/** Lets the user choose a goal: a suggestion, or an own value. Nothing is selected in advance. */
@Component({
  selector: 'app-goal-picker',
  imports: [HelpIcon, MatButton],
  templateUrl: './goal-picker.html',
  styleUrl: './goal-picker.scss',
  host: { role: 'group', tabindex: '-1', 'aria-labelledby': 'goal-question' },
})
export class GoalPicker {
  /** The suggestions depend on them. */
  readonly scenarios = input.required<readonly Scenario[]>();
  /** The kind of goal to start with. */
  readonly initialKind = input<ResultKind>('balance');
  readonly picked = output<Goal>();
  readonly cancelled = output();

  protected readonly kind = linkedSignal(() => this.initialKind());
  /** Whether the user submitted a value that isn't valid; not anymore after choosing another kind. */
  protected readonly isInvalid = linkedSignal({ source: this.kind, computation: () => false });

  protected readonly choices = computed(() => {
    const isAfterInflation = this.scenarios().every(({ settings }) => settings().afterInflation);
    return [
      {
        kind: 'balance' as const,
        format: GOAL_FORMATS.balance,
        title: 'An amount of money',
        explanation: 'What you want to have at the end.',
        help: undefined,
        suggestions: suggestAmounts(this.scenarios()).map((value) => ({
          value,
          label: formatMoney(value),
          meaning: this.compareToInvestment(value),
        })),
        ownLabel: 'Other amount',
        submitLabel: 'Set this amount',
      },
      {
        kind: 'annualizedReturn' as const,
        format: GOAL_FORMATS.annualizedReturn,
        title: 'A return per year',
        explanation: 'How fast you want your money to grow.',
        help: 'The interest rate that a savings account would need to give the same result.',
        suggestions: [
          {
            value: 0,
            label: '0%',
            meaning: isAfterInflation ? 'Keeps up with inflation' : 'No loss',
          },
          ...SUGGESTED_RETURNS.map((value) => ({
            value,
            label: formatPercent(value, 0),
            meaning: `Doubles your money in ${yearsToDouble(value)} years`,
          })),
        ],
        ownLabel: 'Other return',
        submitLabel: 'Set this return',
      },
    ];
  });

  protected readonly choice = computed(() =>
    this.choices().find(({ kind }) => kind === this.kind())!,
  );

  /** The plans can invest different amounts, so this can be a range. */
  private compareToInvestment(amount: number): string {
    const factors = this.scenarios()
      .map(({ settings }) => amount / totalInvestment(settings()))
      .sort((a, b) => a - b)
      .map((factor) => formatNumber(factor, factor < 10 ? 1 : 0));
    const [lowest, highest] = [factors[0], factors[factors.length - 1]];
    if (lowest !== highest) return `${lowest} to ${highest} times what you invest`;
    return lowest === '1' ? 'What you invest' : `${lowest} times what you invest`;
  }

  protected pick(value: number): void {
    this.picked.emit(new Goal(this.kind(), value));
  }

  protected pickOwn(text: string): void {
    const value = GOAL_FORMATS[this.kind()].parse(text);
    if (value === undefined) {
      this.isInvalid.set(true);
    } else {
      this.pick(value);
    }
  }
}
