import { Component, computed, inject, input } from '@angular/core';
import { formatMoney, formatPercent, formatYears } from '../core/format';
import { Theme } from '../core/theme';
import { totalInvestment } from '../domain/simulation';
import { shareAtLeast, summarize } from '../domain/statistics';
import { describeAmount, Scenario, ScenarioSettings } from './scenario';

/** The main results of every scenario, for somebody who sees them for the first time. */
@Component({
  selector: 'app-plan-summary',
  template: `
    <!-- The roles are repeated, because browsers drop them when the layout changes on a phone. -->
    <table role="table">
      <thead role="rowgroup">
        <tr role="row">
          <th role="columnheader" scope="col" class="name">Simulation</th>
          <th role="columnheader" scope="col">Invested</th>
          <th role="columnheader" scope="col">Median result</th>
          <th role="columnheader" scope="col">Worst result</th>
          <th role="columnheader" scope="col">Chance of a loss</th>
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
          </tr>
        }
      </tbody>
    </table>
  `,
  styleUrl: './plan-summary.scss',
})
export class PlanSummary {
  readonly scenarios = input.required<readonly Scenario[]>();

  private readonly theme = inject(Theme);

  protected readonly rows = computed(() => {
    const colors = this.theme.chartPalette().series;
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
        },
      ];
    });
  });
}

/** Doesn't depend on the other scenarios, so that the names stay the same when one is added. */
function describePlan(settings: ScenarioSettings): string {
  const { horizonYears, withDividends, afterInflation } = settings;
  return [
    describeAmount(settings),
    formatYears(horizonYears),
    ...(withDividends ? [] : ['without dividends']),
    ...(afterInflation ? ['after inflation'] : []),
  ].join(', ');
}
