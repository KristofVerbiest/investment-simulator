import { Component, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { BalanceChart } from '../../scenario/balance-chart';
import { PlanSummary } from '../../scenario/plan-summary';
import { ScenarioStore } from '../../scenario/scenario-store';
import { ResultTabs } from './result-tabs';

/**
 * The results of the scenarios. Starts with a summary and one chart, to introduce the results gently;
 * the details are only shown when the user asks for them. The layout doesn't depend on the number of
 * scenarios, so that adding one doesn't change everything.
 */
@Component({
  selector: 'app-results',
  imports: [BalanceChart, MatButton, PlanSummary, ResultTabs],
  template: `
    <app-plan-summary [scenarios]="store.scenarios()" />
    <button
      matButton="outlined"
      [attr.aria-expanded]="store.showsAllResults()"
      (click)="store.showsAllResults.set(!store.showsAllResults())"
    >
      {{ store.showsAllResults() ? 'Show fewer results' : 'Show all results' }}
    </button>
    @if (store.showsAllResults()) {
      <app-result-tabs />
    } @else {
      <app-balance-chart [scenarios]="store.scenarios()" />
    }
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 20px;
    }

    button {
      justify-self: start;
    }
  `,
})
export class Results {
  protected readonly store = inject(ScenarioStore);
}
