import { Component } from '@angular/core';
import { Scenario } from '../../scenario/scenario';
import { ReturnsChart } from '../../scenario/returns-chart';
import { createScenario, percentOf } from './insight-numbers';

@Component({
  selector: 'app-short-term-risk',
  imports: [ReturnsChart],
  templateUrl: './short-term-risk.html',
  styleUrl: './insight.scss',
})
export class ShortTermRisk {
  protected readonly oneYear = createScenario(0, 1000, 0, 1);

  protected worst(scenario: Scenario): string {
    return percentOf(scenario, ({ summary }) => summary.min);
  }

  protected best(scenario: Scenario): string {
    return percentOf(scenario, ({ summary }) => summary.max);
  }
}
