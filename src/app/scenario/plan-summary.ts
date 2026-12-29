import { Component, computed, inject, input } from '@angular/core';
import { formatMoney, formatYears } from '../core/format';
import { Theme } from '../core/theme';
import { totalInvestment } from '../domain/simulation';
import { shareAtLeast, summarize } from '../domain/statistics';
import { Outcome, Scenario, ScenarioSettings } from './scenario';

/** The results of every scenario in plain words, for somebody who sees them for the first time. */
@Component({
  selector: 'app-plan-summary',
  template: `
    <ul>
      @for (item of items(); track item.id) {
        <li [class.outdated]="item.isOutdated">
          <span class="dot" [style.background-color]="item.color"></span>
          <span>
            <strong>{{ item.plan }}</strong> typically became <strong>{{ item.median }}</strong>{{
              item.addition
            }}. {{ item.risk }}
          </span>
        </li>
      }
    </ul>
    <p>
      "Typically" means the median: half of the starting months gave a better result, and half a
      worse one.
    </p>
  `,
  styles: `
    :host {
      display: block;
    }

    ul {
      display: grid;
      gap: 12px;
      margin: 0 0 12px;
      padding: 0;
      font-size: 1.0625rem;
      list-style: none;
    }

    li {
      display: flex;
      gap: 12px;
      transition: opacity 0.2s;

      &.outdated {
        opacity: 0.4;
      }
    }

    .dot {
      flex-shrink: 0;
      width: 14px;
      height: 14px;
      margin-top: 6px;
      border-radius: 50%;
    }

    strong {
      font-weight: 600;
    }

    p {
      margin: 0;
      color: var(--app-muted);
      font-size: 0.875rem;
    }
  `,
})
export class PlanSummary {
  readonly scenarios = input.required<readonly Scenario[]>();

  private readonly theme = inject(Theme);

  protected readonly items = computed(() => {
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
          plan: describePlan(settings),
          median: formatMoney(summarize(balances).median),
          addition: settings.afterInflation ? ' after inflation' : '',
          risk: describeRisk(outcome),
        },
      ];
    });
  });
}

function describePlan(settings: ScenarioSettings): string {
  const { startSavings, monthlySavings, horizonYears, withDividends } = settings;
  const amounts = [
    ...(startSavings > 0 ? [formatMoney(startSavings)] : []),
    ...(monthlySavings > 0 ? [`${formatMoney(monthlySavings)} a month`] : []),
  ].join(' and then ');
  const total = monthlySavings > 0 ? ` (${formatMoney(totalInvestment(settings))} in total)` : '';
  const dividends = withDividends ? '' : ' without dividends';
  return `${amounts} for ${formatYears(horizonYears)}${total}${dividends}`;
}

function describeRisk({ returns, runsByEndValue }: Outcome): string {
  const worst = formatMoney(runsByEndValue[0].endValue);
  const chance = 1 - shareAtLeast(returns, 0);
  if (chance === 0) return `It never made a loss: the worst result was ${worst}.`;
  // Counts are easier to understand than percentages.
  const count = Math.round(chance * 100);
  const cases = count === 0 ? 'fewer than 1' : count;
  return `It made a loss in ${cases} of 100 cases; the worst result was ${worst}.`;
}
