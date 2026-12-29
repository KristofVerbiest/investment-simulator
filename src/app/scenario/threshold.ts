import { computed, linkedSignal, signal } from '@angular/core';
import { formatNumber, formatPercent } from '../core/format';
import { parseAmount, parseNumber } from '../core/parse';
import { shareAtLeast } from '../domain/statistics';

/** A result that the user is interested in: how often did the scenarios achieve at least that? */
export class Threshold {
  private readonly _text;
  readonly text;
  /** Undefined if the entered text isn't valid. */
  readonly value;
  readonly lastValidValue;

  constructor(
    initialText: string,
    /** Returns undefined if the text isn't valid. */
    parse: (text: string) => number | undefined,
    private readonly format: (value: number) => string,
  ) {
    this._text = signal(initialText);
    this.text = this._text.asReadonly();
    this.value = computed(() => parse(this.text()));
    this.lastValidValue = linkedSignal<number | undefined, number>({
      source: this.value,
      computation: (value, previous) => value ?? previous?.value ?? 0,
    }).asReadonly();
  }

  enter(text: string): void {
    this._text.set(text);
  }

  set(value: number): void {
    this._text.set(this.format(value));
  }
}

/** The value is a fraction (0.05), the text a percentage (5). */
export const createReturnThreshold = () =>
  new Threshold(
    '5',
    (text) => {
      const value = parseNumber(text);
      return Number.isFinite(value) ? value / 100 : undefined;
    },
    // Adding 0 turns -0 into 0.
    (value) => String(Number((value * 100).toFixed(2)) + 0),
  );

export const createBalanceThreshold = () =>
  new Threshold(
    '2,000',
    (text) => {
      const value = parseAmount(text);
      return value > 0 && Number.isFinite(value) ? value : undefined;
    },
    (value) => formatNumber(value, 2),
  );

/** How often the results were at least as good as the threshold. */
export function formatChance(results: readonly number[], threshold: Threshold): string {
  const value = threshold.value();
  return value === undefined ? '–' : formatPercent(shareAtLeast(results, value));
}
