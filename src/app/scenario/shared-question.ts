import { computed, linkedSignal, signal } from '@angular/core';
import { formatNumber } from '../core/format';
import { parseAmount, parseNumber } from '../core/parse';
import { ProbabilityQuestion } from '../domain/probability';

export type QuestionKind = ProbabilityQuestion['given'];

/** The question that the user asks about all scenarios at once. */
export class SharedQuestion {
  readonly kind = signal<QuestionKind>('annualizedReturn');

  /** The numbers as they were entered. Every kind of question keeps its own number. */
  private readonly texts = signal<Readonly<Record<QuestionKind, string>>>({
    annualizedReturn: '5',
    balance: '2,000',
    probability: '90',
  });
  readonly text = computed(() => this.texts()[this.kind()]);

  /** Undefined if the entered text isn't valid. */
  readonly question = computed(() => parseQuestion(this.kind(), this.text()));

  /** The last valid return that was asked for. It splits the histograms in two. */
  readonly returnThreshold = linkedSignal<number | undefined, number>({
    source: () => parseQuestion('annualizedReturn', this.texts().annualizedReturn)?.value,
    computation: (value, previous) => value ?? previous?.value ?? 0,
  }).asReadonly();

  enter(text: string): void {
    this.texts.update((texts) => ({ ...texts, [this.kind()]: text }));
  }

  /** Asks how often a return was achieved, rounded to a whole percentage. */
  askReturn(annualizedReturn: number): void {
    this.kind.set('annualizedReturn');
    this.enter(String(Math.round(annualizedReturn * 100)));
  }

  /** Adds the thousands separators when the user is done; while typing, the cursor would jump. */
  formatBalance(): void {
    const question = this.question();
    if (question?.given === 'balance') this.enter(formatNumber(question.value, 2));
  }
}

function parseQuestion(given: QuestionKind, text: string): ProbabilityQuestion | undefined {
  const value = given === 'balance' ? parseAmount(text) : parseNumber(text);
  switch (given) {
    case 'probability':
      return value >= 1 && value <= 100 ? { given, value: value / 100 } : undefined;
    case 'balance':
      return value > 0 && Number.isFinite(value) ? { given, value } : undefined;
    case 'annualizedReturn':
      return Number.isFinite(value) ? { given, value: value / 100 } : undefined;
  }
}
