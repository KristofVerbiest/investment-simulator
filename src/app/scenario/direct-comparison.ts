import { Component, computed, inject, input, signal } from '@angular/core';
import { formatPercent } from '../core/format';
import { Theme } from '../core/theme';
import { chanceOfMore } from '../domain/simulation';
import { haveComparableBalances, Scenario } from './scenario';
import { nameScenarios } from './scenario-names';

/**
 * How often one scenario ended with more money than the others, if both started in the same month.
 * Shows nothing when there are no scenarios whose final balances can be compared.
 */
@Component({
  selector: 'app-direct-comparison',
  templateUrl: './direct-comparison.html',
  styleUrl: './direct-comparison.scss',
})
export class DirectComparison {
  readonly scenarios = input.required<readonly Scenario[]>();

  private readonly theme = inject(Theme);
  private readonly names = computed(() => nameScenarios(this.scenarios()).byScenario);

  /** The scenarios that can be compared with at least one other scenario. */
  protected readonly options = computed(() =>
    this.scenarios()
      .filter((scenario) =>
        this.scenarios().some(
          (other) => other !== scenario && haveComparableBalances(scenario, other),
        ),
      )
      .map((scenario) => this.describe(scenario)),
  );

  /** The scenario that the user wants to compare with the others. */
  private readonly chosen = signal<Scenario | undefined>(undefined);
  protected readonly selected = computed(
    () => this.options().find(({ scenario }) => scenario === this.chosen()) ?? this.options().at(0),
  );

  protected readonly rows = computed(() => {
    const scenario = this.selected()?.scenario;
    const runs = scenario?.outcome()?.runs;
    if (!scenario || !runs) return [];
    return this.scenarios().flatMap((other) => {
      const otherRuns = other.outcome()?.runs;
      if (other === scenario || !otherRuns || !haveComparableBalances(scenario, other)) return [];
      const more = chanceOfMore(runs, otherRuns);
      const isEqual = more === 0 && chanceOfMore(otherRuns, runs) === 0;
      return [
        {
          ...this.describe(other),
          isOutdated: scenario.isOutdated() || other.isOutdated(),
          text: isEqual ? 'always the same amount' : `in ${formatPercent(more)} of the months`,
        },
      ];
    });
  });

  protected select(event: Event): void {
    const id = (event.target as HTMLSelectElement).value;
    this.chosen.set(this.scenarios().find((scenario) => scenario.id === id));
  }

  private describe(scenario: Scenario) {
    return {
      scenario,
      name: this.names().get(scenario) ?? '',
      color: this.theme.chartPalette().series[scenario.colorSlot],
    };
  }
}
