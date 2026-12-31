import { Component } from '@angular/core';
import { RangeChart } from '../../scenario/range-chart';
import { ReturnsChart } from '../../scenario/returns-chart';
import {
  chanceOfLoss,
  createScenario,
  horizon,
  separatePeriods,
  usualBalances,
} from './insight-numbers';

/** In years. */
const HORIZONS = [1, 10, 20, 30];

@Component({
  selector: 'app-longer-horizon',
  imports: [RangeChart, ReturnsChart],
  templateUrl: './longer-horizon.html',
  styleUrl: './insight.scss',
})
export class LongerHorizon {
  protected readonly horizons = HORIZONS.map((years, colorSlot) =>
    createScenario(colorSlot, 1000, 0, years),
  );
  protected readonly longest = this.horizons[this.horizons.length - 1];
  protected readonly horizonNames = this.horizons.map(horizon);
  /** The same investments, but in constant purchasing power. */
  protected readonly horizonsReal = HORIZONS.map((years, colorSlot) =>
    createScenario(colorSlot, 1000, 0, years, true),
  );

  protected readonly horizon = horizon;
  protected readonly chanceOfLoss = chanceOfLoss;
  protected readonly separatePeriods = separatePeriods;
  protected readonly usualBalances = usualBalances;
}
