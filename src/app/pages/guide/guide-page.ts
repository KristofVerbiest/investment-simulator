import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DataStatus } from '../../data/data-status';
import { MarketData } from '../../data/market-data';
import { PriceChart } from './price-chart';

@Component({
  selector: 'app-guide-page',
  imports: [DataStatus, PriceChart, RouterLink],
  templateUrl: './guide-page.html',
  styleUrl: './guide-page.scss',
})
export class GuidePage {
  protected readonly marketData = inject(MarketData);
}
