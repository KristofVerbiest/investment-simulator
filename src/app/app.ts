import { Component, computed, inject } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { formatMonth } from './core/format';
import { Theme } from './core/theme';
import { MarketData } from './data/market-data';

@Component({
  selector: 'app-root',
  imports: [MatIcon, MatIconButton, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly theme = inject(Theme);
  private readonly marketData = inject(MarketData);

  protected readonly dataPeriod = computed(() => {
    const samples = this.marketData.dataSet('sp500')?.samples;
    if (!samples) return '';
    return `${formatMonth(samples[0].date)} to ${formatMonth(samples[samples.length - 1].date)}`;
  });
}
