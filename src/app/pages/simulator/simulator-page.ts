import { Component, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { DataStatus } from '../../data/data-status';
import { MarketData } from '../../data/market-data';
import { ReturnsChart } from '../../scenario/returns-chart';
import { ScenarioStore } from '../../scenario/scenario-store';
import { PriceChart } from './price-chart';
import { ScenarioCard } from './scenario-card';

@Component({
  selector: 'app-simulator-page',
  imports: [DataStatus, MatButton, MatIcon, PriceChart, ReturnsChart, ScenarioCard],
  templateUrl: './simulator-page.html',
  styleUrl: './simulator-page.scss',
})
export class SimulatorPage {
  protected readonly marketData = inject(MarketData);
  protected readonly store = inject(ScenarioStore);
}
