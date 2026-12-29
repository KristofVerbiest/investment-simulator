import { Component, computed, inject, input } from '@angular/core';
import { formatMoney, formatPercent } from '../../core/format';
import { Theme } from '../../core/theme';
import { answerProbability, ProbabilityQuestion } from '../../domain/probability';
import { Outcome, Scenario } from '../../scenario/scenario';
import { nameScenarios } from '../../scenario/scenario-names';
import { QuestionKind, SharedQuestion } from '../../scenario/shared-question';

interface KindOption {
  readonly kind: QuestionKind;
  readonly label: string;
  readonly inputLabel: string;
  readonly hint: string;
  readonly error: string;
}

const KIND_OPTIONS: readonly KindOption[] = [
  {
    kind: 'annualizedReturn',
    label: 'How often was the return per year at least',
    inputLabel: 'Annualized return in percent',
    hint: 'This is also the line in the histograms: click in a histogram to move it.',
    error: 'Enter a percentage.',
  },
  {
    kind: 'balance',
    label: 'How often was the final balance at least',
    inputLabel: 'Final balance in dollars',
    hint: 'The final balance is the value of the portfolio at the end of the investment horizon.',
    error: 'Enter an amount of more than 0.',
  },
  {
    kind: 'probability',
    label: 'Which result had a probability of',
    inputLabel: 'Probability in percent',
    hint: 'A high probability gives a cautious estimate; 50% gives the median.',
    error: 'Enter a probability from 1 to 100.',
  },
];

/** One question about the simulation results, that is answered for every scenario. */
@Component({
  selector: 'app-probability-panel',
  templateUrl: './probability-panel.html',
  styleUrl: './probability-panel.scss',
})
export class ProbabilityPanel {
  readonly question = input.required<SharedQuestion>();
  readonly scenarios = input.required<readonly Scenario[]>();

  private readonly theme = inject(Theme);

  protected readonly options = KIND_OPTIONS;
  protected readonly selected = computed(
    () => KIND_OPTIONS.find(({ kind }) => kind === this.question().kind()) ?? KIND_OPTIONS[0],
  );
  protected readonly isValid = computed(() => this.question().question() !== undefined);

  protected readonly answers = computed(() => {
    const question = this.question().question();
    const colors = this.theme.chartPalette().series;
    const names = nameScenarios(this.scenarios()).byScenario;
    return this.scenarios().flatMap((scenario) => {
      const outcome = scenario.outcome();
      if (!outcome) return [];
      return {
        id: scenario.id,
        isOutdated: scenario.isOutdated(),
        name: names.get(scenario),
        color: colors[scenario.colorSlot],
        text: question ? describeAnswer(outcome, question) : '–',
      };
    });
  });

  protected selectKind(event: Event): void {
    this.question().kind.set((event.target as HTMLSelectElement).value as QuestionKind);
  }

  protected enter(event: Event): void {
    this.question().enter((event.target as HTMLInputElement).value);
  }
}

function describeAnswer({ runsByEndValue }: Outcome, question: ProbabilityQuestion): string {
  const { probability, balance, annualizedReturn } = answerProbability(runsByEndValue, question);
  if (question.given !== 'probability') return formatPercent(probability);
  // There is always a result for a valid probability.
  return `≥ ${formatPercent(annualizedReturn ?? 0)} or ${formatMoney(balance ?? 0)}`;
}
