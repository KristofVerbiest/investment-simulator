import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, ElementRef, inject, signal, viewChild } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import {
  NavigationEnd,
  NavigationSkipped,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { formatMonth } from './core/format';
import { Theme } from './core/theme';
import { MarketData } from './data/market-data';

@Component({
  selector: 'app-root',
  imports: [MatIcon, MatIconButton, NgTemplateOutlet, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  host: {
    '(document:pointerdown)': 'closeMenuOutside($event)',
    '(document:keydown.escape)': 'closeMenuWithKeyboard()',
  },
})
export class App {
  protected readonly theme = inject(Theme);
  protected readonly themeLabel = computed(() =>
    this.theme.isDark() ? 'Use light colors' : 'Use dark colors',
  );
  private readonly marketData = inject(MarketData);

  /** Only on a phone; a wide screen always shows everything. */
  protected readonly isMenuOpen = signal(false);
  private readonly menuButton = viewChild.required('menuButton', {
    read: ElementRef<HTMLElement>,
  });

  protected readonly dataPeriod = computed(() => {
    const samples = this.marketData.dataSets()?.[0].samples;
    if (!samples) return '';
    return `${formatMonth(samples[0].date)} to ${formatMonth(samples[samples.length - 1].date)}`;
  });

  constructor() {
    inject(Router)
      .events.pipe(takeUntilDestroyed())
      .subscribe((event) => {
        // Skipped: a link to the page that is already open.
        if (event instanceof NavigationEnd || event instanceof NavigationSkipped) {
          this.isMenuOpen.set(false);
        }
      });
  }

  protected closeMenuOutside({ target }: Event): void {
    if (!(target as Element).closest('header')) this.isMenuOpen.set(false);
  }

  protected closeMenuWithKeyboard(): void {
    if (!this.isMenuOpen()) return;
    this.isMenuOpen.set(false);
    this.menuButton().nativeElement.focus();
  }
}
