import { Component, computed, inject, input } from '@angular/core';
import { HelpIcon } from '../core/help-icon';
import { formatMoney, formatPercent, formatWholeYears, formatYears } from '../core/format';
import { Theme } from '../core/theme';
import { chanceOfRunningOut, monthsUntilEmpty, totalInvestment } from '../domain/simulation';
import { percentile, shareAtLeast } from '../domain/statistics';
import { describeAmount, hasWithdrawals, Scenario, ScenarioSettings } from './scenario';
import { SPREAD } from './spread';

/** The main results of every scenario, for somebody who sees them for the first time. */
@Component({
  selector: 'app-plan-summary',
  imports: [HelpIcon],
  template: `
    <!--
      On a phone, every plan has its own labels instead of the column headers.
      The roles are repeated, because browsers drop them when the layout changes on a phone.
    -->
    <table role="table">
      <thead role="rowgroup">
        <tr role="row">
          <th role="columnheader" scope="col" rowspan="2" class="name">Plan</th>
          <th role="columnheader" scope="colgroup" [attr.colspan]="spread.length" class="group">
            What you end up with
            <app-help-icon label="What you end up with" [text]="spreadHelp()" />
          </th>
          @if (showLoss()) {
            <th role="columnheader" scope="col" rowspan="2" class="risk">
              Chance of a loss
              <app-help-icon label="Chance of a loss" [text]="lossHelp" />
            </th>
          }
          @if (showRanOut()) {
            <th role="columnheader" scope="col" rowspan="2" class="risk">
              Chance of running out of money
              <app-help-icon label="Chance of running out of money" [text]="ranOutHelp" />
            </th>
          }
        </tr>
        <tr role="row">
          @for (item of spread; track item.percentile) {
            <th role="columnheader" scope="col">{{ item.label }}</th>
          }
        </tr>
      </thead>
      <tbody role="rowgroup">
        @for (row of rows(); track row.id) {
          <tr role="row" [class.outdated]="row.isOutdated">
            <th role="rowheader" scope="row" class="name">
              <div>
                <span class="dot" [style.background-color]="row.color"></span>
                <div>
                  <span class="plan-name">{{ row.name }}</span>
                  <div class="details">{{ row.details }}</div>
                </div>
              </div>
              <span class="label group-label">
                What you end up with
                <app-help-icon label="What you end up with" [text]="spreadHelp()" />
              </span>
            </th>
            @for (item of row.balances; track item.percentile) {
              <td role="cell" [class.typical]="item.percentile === 50">
                <span class="label">{{ item.label }}</span>
                <span class="value">{{ item.balance }}</span>
              </td>
            }
            @if (showLoss()) {
              <td role="cell" class="risk" [class.not-applicable]="row.hasWithdrawals">
                <span class="label">
                  Chance of a loss
                  <app-help-icon label="Chance of a loss" [text]="lossHelp" />
                </span>
                <span class="value">{{ row.chanceOfLoss }}</span>
              </td>
            }
            @if (showRanOut()) {
              <td role="cell" class="risk" [class.not-applicable]="!row.hasWithdrawals">
                <span class="label">
                  Chance of running out of money
                  <app-help-icon label="Chance of running out of money" [text]="ranOutHelp" />
                </span>
                <span class="value">{{ row.chanceOfRunningOut }}</span>
              </td>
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

  private readonly theme = inject(Theme);

  protected readonly spread = SPREAD;
  protected readonly spreadHelp = computed(() =>
    [
      'Bad times: percentile 10 – only 10% did worse',
      'Typical: median – 50% did better, 50% did worse',
      'Good times: percentile 90 – only 10% did better',
      ...(this.showRanOut() ? ["The money that you took out isn't included."] : []),
    ].join('\n'),
  );
  protected readonly lossHelp = 'How often you got back less than you invested.';
  protected readonly ranOutHelp =
    "How often there wasn't enough money to take out the monthly amount until the end.";

  /**
   * Every plan shows the risk that fits it. With withdrawals, the question is whether the money lasts:
   * a plan can run out of money without a loss, because the withdrawals count as money that you got
   * back.
   */
  protected readonly showLoss = computed(() =>
    this.scenarios().some((scenario) => !hasWithdrawals(scenario.settings())),
  );
  protected readonly showRanOut = computed(() =>
    this.scenarios().some((scenario) => hasWithdrawals(scenario.settings())),
  );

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
          name: describeAmount(settings),
          details: describeDetails(settings),
          hasWithdrawals: hasWithdrawals(settings),
          balances: SPREAD.map((item) => {
            // $0 would look like a normal result.
            const months = monthsUntilEmpty(outcome.runs, item.percentile);
            return {
              percentile: item.percentile,
              label: item.label,
              balance:
                months === undefined
                  ? formatMoney(percentile(balances, item.percentile))
                  : `Ran out after ${formatWholeYears(months)}`,
            };
          }),
          chanceOfLoss: hasWithdrawals(settings)
            ? '–'
            : formatPercent(1 - shareAtLeast(outcome.returns, 0)),
          chanceOfRunningOut: hasWithdrawals(settings)
            ? formatPercent(chanceOfRunningOut(outcome.runs))
            : '–',
        },
      ];
    });
  });
}

/**
 * Only mentions the options that differ from the default. Doesn't depend on the other scenarios, so
 * that the names stay the same when one is added.
 */
function describeDetails(settings: ScenarioSettings): string {
  const { horizonYears, withDividends, afterInflation } = settings;
  const options = [
    formatYears(horizonYears),
    ...(withDividends ? [] : ['without dividends']),
    ...(afterInflation ? [] : ['before inflation']),
  ].join(', ');
  return `${options} · ${formatMoney(totalInvestment(settings))} invested`;
}
