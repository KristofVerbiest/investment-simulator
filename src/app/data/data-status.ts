import { Component, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MarketData } from './market-data';

/** Shown instead of the content as long as the market data isn't available. */
@Component({
  selector: 'app-data-status',
  imports: [MatButton, MatProgressBar],
  template: `
    @if (marketData.hasFailed()) {
      <div class="card" role="alert">
        <p>The historical data could not be loaded.</p>
        <button matButton="filled" (click)="marketData.reload()">Try again</button>
      </div>
    } @else {
      <mat-progress-bar mode="indeterminate" aria-label="Loading historical data" />
    }
  `,
  styles: `
    .card {
      padding: 24px;
      text-align: center;
    }
  `,
})
export class DataStatus {
  protected readonly marketData = inject(MarketData);
}
