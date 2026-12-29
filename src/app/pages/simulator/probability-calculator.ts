import { Component, computed, input, signal } from '@angular/core';
import { formatNumber } from '../../core/format';
import { parseAmount, parseNumber } from '../../core/parse';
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
      balance: answer?.balance === undefined ? '' : formatNumber(answer.balance),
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

  /** Adds the thousands separators when the user is done; while typing, the cursor would jump. */
  protected formatBalance(): void {
    const question = this.question();
    if (question?.given !== 'balance') return;
    this.entered.set({ field: 'balance', text: formatNumber(question.value, 2) });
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
