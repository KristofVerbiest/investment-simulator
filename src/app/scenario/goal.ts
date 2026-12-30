import { computed, linkedSignal, signal } from '@angular/core';
import { formatNumber, formatPercent } from '../core/format';
import { parseAmount, parseNumber } from '../core/parse';
import { shareAtLeast } from '../domain/statistics';
import { Outcome, ResultKind, resultsOf } from './scenario';

interface GoalFormat {
  /** Returns undefined if the text isn't valid. */
  readonly parse: (text: string) => number | undefined;
  readonly format: (value: number) => string;
  /** What is shown before and after the text. */
  readonly prefix: string;
  readonly suffix: string;
  readonly error: string;
}

export const GOAL_FORMATS: Record<ResultKind, GoalFormat> = {
  balance: {
    parse: (text) => {
      const value = parseAmount(text);
      // A smaller amount would be rounded to 0.
      return value >= 0.01 && Number.isFinite(value) ? value : undefined;
    },
    format: (value) => formatNumber(value, 2),
    prefix: '$',
    suffix: '',
    error: 'Enter an amount of more than 0.',
  },
  // The value is a fraction (0.05), the text a percentage (5).
  annualizedReturn: {
    parse: (text) => {
      const value = parseNumber(text);
      return Number.isFinite(value) ? value / 100 : undefined;
    },
    // Adding 0 turns -0 into 0.
    format: (value) => String(Number((value * 100).toFixed(2)) + 0),
    prefix: '',
    suffix: '% a year',
    error: 'Enter a percentage.',
  },
};

/** The result that the user wants to achieve: a final balance or a return of at least some value. */
export class Goal {
  private readonly _text;
  readonly text;
  /** Undefined if the entered text isn't valid. */
  readonly value;
  readonly lastValidValue;

  constructor(
    readonly kind: ResultKind,
    initialValue: number,
  ) {
    const { parse, format } = GOAL_FORMATS[kind];
    this._text = signal(format(initialValue));
    this.text = this._text.asReadonly();
    this.value = computed(() => parse(this.text()));
    this.lastValidValue = linkedSignal<number | undefined, number>({
      source: this.value,
      computation: (value, previous) => value ?? previous?.value ?? initialValue,
    }).asReadonly();
  }

  enter(text: string): void {
    this._text.set(text);
  }

  set(value: number): void {
    this._text.set(GOAL_FORMATS[this.kind].format(value));
  }
}

/** How often the results were at least as good as the goal. */
export function formatChance(outcome: Outcome, goal: Goal): string {
  const value = goal.value();
  return value === undefined
    ? '–'
    : formatPercent(shareAtLeast(resultsOf(outcome, goal.kind), value));
}
