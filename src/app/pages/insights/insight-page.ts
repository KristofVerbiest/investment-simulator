import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink, RouterOutlet } from '@angular/router';
import { DataStatus } from '../../data/data-status';
import { MarketData } from '../../data/market-data';
import { Insight, INSIGHTS } from './insights';

/** What is the same around every insight. The insight itself is a child route. */
@Component({
  selector: 'app-insight-page',
  imports: [DataStatus, RouterLink, RouterOutlet],
  templateUrl: './insight-page.html',
  styleUrl: './insight-page.scss',
})
export class InsightPage {
  protected readonly marketData = inject(MarketData);
  // Every insight has its own route, so this component is created again for the next one.
  protected readonly insight: Insight = inject(ActivatedRoute).snapshot.data['insight'];
  private readonly index = INSIGHTS.indexOf(this.insight);
  protected readonly previous: Insight | undefined = INSIGHTS[this.index - 1];
  protected readonly next: Insight | undefined = INSIGHTS[this.index + 1];
}
