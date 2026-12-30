import { Component, computed, inject, input } from '@angular/core';
import { HelpIcon } from '../core/help-icon';
import { formatMoney, formatPercent, formatYears } from '../core/format';
import { Theme } from '../core/theme';
import { chanceOfRunningOut, totalInvestment } from '../domain/simulation';
import { shareAtLeast, summarize } from '../domain/statistics';
import { formatChance, Goal } from './goal';
import { describeAmount, hasWithdrawals, Scenario, ScenarioSettings } from './scenario';

/** The main results of every scenario, for somebody who sees them for the first time. */
@Component({
  selector: 'app-plan-summary',
  imports: [HelpIcon],
  template: `
    <!-- The roles are repeated, because browsers drop them when the layout changes on a phone. -->
    <table role="table" [class.many-columns]="showRanOut() || goal()">
      <thead role="rowgroup">
        <tr role="row">
          <th role="columnheader" scope="col" class="name">Plan</th>
          <th role="columnheader" scope="col">Paid in</th>
          <th role="columnheader" scope="col">Median final balance</th>
          <th role="columnheader" scope="col">Worst final balance</th>
          <th role="columnheader" scope="col">
            Chance of a loss
            <app-help-icon label="Chance of a loss" [text]="lossHelp" />
          </th>
          @if (showRanOut()) {
            <th role="columnheader" scope="col">Chance of running out of money</th>
          }
          @if (goal()) {
            <th role="columnheader" scope="col">Chance to reach my goal</th>
          }
        </tr>
      </thead>
      <tbody role="rowgroup">
        @for (row of rows(); track row.id) {
          <tr role="row" [class.outdated]="row.isOutdated">
            <th role="rowheader" scope="row" class="name">
              <div>
                <span class="dot" [style.background-color]="row.color"></span>
                {{ row.name }}
              </div>
            </th>
            <td role="cell">{{ row.invested }}</td>
            <td role="cell" class="median">{{ row.median }}</td>
            <td role="cell">{{ row.worst }}</td>
            <td role="cell">{{ row.chanceOfLoss }}</td>
            @if (showRanOut()) {
              <td role="cell">{{ row.chanceOfRunningOut }}</td>
            }
            @if (goal()) {
              <td role="cell" class="goal">{{ row.chanceOfGoal }}</td>
            }
          </tr>
        }
      </tbody>
    </table>
  `,
  styleUrl: './plan-summary.scss',
})
export class PlanSummary {
  readonly scenarios = input.required<readonly Scenario[]>();
  /** Repeated here, close to the plans, to see at once how a change of a plan affects the goal. */
  readonly goal = input<Goal>();

  private readonly theme = inject(Theme);

  protected readonly lossHelp =
    'How often you got back less than you paid in. Money that you took out along the way counts as ' +
    'money that you got back, so a plan can run out of money without a loss.';

  /** Only plans with withdrawals can run out of money. */
  protected readonly showRanOut = computed(() =>
    this.scenarios().some((scenario) => hasWithdrawals(scenario.settings())),
  );

  protected readonly rows = computed(() => {
    const colors = this.theme.chartPalette().series;
    const goal = this.goal();
    return this.scenarios().flatMap((scenario) => {
      const outcome = scenario.outcome();
      if (!outcome) return [];
      const settings = scenario.settings();
      const balances = outcome.runsByEndValue.map(({ endValue }) => endValue);
      return [
        {
          id: scenario.id,
          color: colors[scenario.colorSlot],
          isOutdated: scenario.isOutdated(),
          name: describePlan(settings),
          invested: formatMoney(totalInvestment(settings)),
          median: formatMoney(summarize(balances).median),
          worst: formatMoney(balances[0]),
          chanceOfLoss: formatPercent(1 - shareAtLeast(outcome.returns, 0)),
          chanceOfRunningOut: hasWithdrawals(settings)
            ? formatPercent(chanceOfRunningOut(outcome.runs))
            : '–',
          chanceOfGoal: goal && formatChance(outcome, goal),
        },
      ];
    });
  });
}

/**
 * Only mentions the options that differ from the default. Doesn't depend on the other scenarios, so
 * that the names stay the same when one is added.
 */
function describePlan(settings: ScenarioSettings): string {
  const { horizonYears, withDividends, afterInflation } = settings;
  return [
    describeAmount(settings),
    formatYears(horizonYears),
    ...(withDividends ? [] : ['without dividends']),
    ...(afterInflation ? [] : ['before inflation']),
  ].join(', ');
}
