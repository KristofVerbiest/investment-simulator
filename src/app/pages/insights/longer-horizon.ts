import { Component, computed } from '@angular/core';
import { commonReturnRange } from '../../scenario/scenario';
import { HistogramChart } from '../../scenario/histogram-chart';
import { ReturnsChart } from '../../scenario/returns-chart';
import { chanceOfLoss, createScenario, separatePeriods, usualBalances } from './insight-numbers';

@Component({
  selector: 'app-longer-horizon',
  imports: [HistogramChart, ReturnsChart],
  templateUrl: './longer-horizon.html',
  styleUrl: './insight.scss',
})
export class LongerHorizon {
  protected readonly oneYear = createScenario(0, 1000, 0, 1);
  protected readonly tenYears = createScenario(1, 1000, 0, 10);
  protected readonly twentyYears = createScenario(2, 1000, 0, 20);
  protected readonly horizons = [this.oneYear, this.tenYears, this.twentyYears];
  protected readonly horizonRange = computed(() => commonReturnRange(this.horizons));

  /** The same investments, but in constant purchasing power. */
  protected readonly oneYearReal = createScenario(0, 1000, 0, 1, true);
  protected readonly tenYearsReal = createScenario(1, 1000, 0, 10, true);
  protected readonly twentyYearsReal = createScenario(2, 1000, 0, 20, true);

  protected readonly chanceOfLoss = chanceOfLoss;
  protected readonly separatePeriods = separatePeriods;
  protected readonly usualBalances = usualBalances;
}
