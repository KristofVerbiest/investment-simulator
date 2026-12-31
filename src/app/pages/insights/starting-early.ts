import { Component } from '@angular/core';
import { formatYears } from '../../core/format';
import { Scenario } from '../../scenario/scenario';
import { BalanceChart } from '../../scenario/balance-chart';
import { amount, createScenario, medianBalance } from './insight-numbers';

@Component({
  selector: 'app-starting-early',
  imports: [BalanceChart],
  templateUrl: './starting-early.html',
  styleUrl: './insight.scss',
})
export class StartingEarly {
  /** An investment, followed by the same one with twice the money or with more time. */
  protected readonly moneyOrTime = [
    createScenario(0, 10_000, 0, 20, true),
    createScenario(1, 20_000, 0, 20, true),
    createScenario(2, 10_000, 0, 30, true),
  ];
  protected readonly moneyOrTimeNames = ['Reference', 'Double starting amount', 'Ten extra years'];

  protected readonly amount = amount;
  protected readonly medianBalance = medianBalance;

  protected horizon(scenario: Scenario): string {
    return formatYears(scenario.settings().horizonYears);
  }
}
