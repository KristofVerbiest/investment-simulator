import { Component } from '@angular/core';
import { BalanceChart } from '../../scenario/balance-chart';
import { createScenario, medianBalance } from './insight-numbers';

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
  protected readonly moneyOrTimeNames = [
    '$10,000 for 20 years',
    '$20,000 for 20 years',
    '$10,000 for 30 years',
  ];

  protected readonly medianBalance = medianBalance;
}
