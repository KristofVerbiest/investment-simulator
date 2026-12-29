import { Component, computed, input, signal } from '@angular/core';
import { answerProbability, ProbabilityQuestion } from '../../domain/probability';
import { Outcome } from '../../scenario/scenario';

type Field = ProbabilityQuestion['given'];

/**
 * A sentence with three linked numbers: the user can change any of them, after which the other two
 * are looked up in the simulation results.
 */
@Component({
  selector: 'app-probability-calculator',
  templateUrl: './probability-calculator.html',
  styleUrl: './probability-calculator.scss',
})
export class ProbabilityCalculator {
  readonly outcome = input.required<Outcome>();

  /** The number that was entered by the user. It's kept when the simulation results change. */
  private readonly entered = signal<{ field: Field; text: string }>({
    field: 'probability',
    text: '50',
  });

  private readonly question = computed(() => {
    const { field, text } = this.entered();
    return parseQuestion(field, text);
  });

  private readonly answer = computed(() => {
    const question = this.question();
    return question && answerProbability(this.outcome().runsByEndValue, question);
  });

  protected readonly texts = computed<Record<Field, string>>(() => {
    const { field, text } = this.entered();
    const answer = this.answer();
    return {
      probability: answer ? (answer.probability * 100).toFixed(0) : '',
      balance: answer?.balance?.toFixed(0) ?? '',
      annualizedReturn:
        answer?.annualizedReturn === undefined ? '' : (answer.annualizedReturn * 100).toFixed(2),
      [field]: text,
    };
  });

  protected readonly invalidField = computed(() =>
    this.question() ? undefined : this.entered().field,
  );

  protected readonly message = computed(() => {
    if (this.answer()?.probability === 0) return 'None of the simulations did that well.';
    switch (this.invalidField()) {
      case 'probability':
        return 'Enter a probability from 1 to 100.';
      case 'balance':
        return 'Enter an amount of more than 0.';
      case 'annualizedReturn':
        return 'Enter a percentage.';
      default:
        return '';
    }
  });

  protected enter(field: Field, event: Event): void {
    this.entered.set({ field, text: (event.target as HTMLInputElement).value });
  }
}

function parseQuestion(given: Field, text: string): ProbabilityQuestion | undefined {
  const value = given === 'balance' ? parseAmount(text) : parseNumber(text);
  switch (given) {
    case 'probability':
      return value >= 1 && value <= 100 ? { given, value: value / 100 } : undefined;
    case 'balance':
      return value > 0 ? { given, value } : undefined;
    case 'annualizedReturn':
      return Number.isFinite(value) ? { given, value: value / 100 } : undefined;
  }
}

/** Accepts both decimal separators: 7.5 or 7,5. */
export function parseNumber(text: string): number {
  const trimmed = text.trim();
  return trimmed === '' ? NaN : Number(trimmed.replace(',', '.'));
}

/**
 * Also accepts thousands separators: 1,500 or 1.500 or 1,250.50. A single separator that is followed
 * by three digits is read as a thousands separator, so this isn't suitable for percentages.
 */
export function parseAmount(text: string): number {
  const grouped = /^([1-9]\d{0,2}(?:([.,\s])\d{3})(?:\2\d{3})*)(?:(?!\2)[.,](\d+))?$/.exec(
    text.trim(),
  );
  if (!grouped) return parseNumber(text);
  const [, whole, , decimals = '0'] = grouped;
  return Number(`${whole.replace(/[.,\s]/g, '')}.${decimals}`);
}
