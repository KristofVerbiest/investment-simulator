import { computed, DOCUMENT, effect, inject, Injectable, signal } from '@angular/core';
import { DARK_PALETTE, LIGHT_PALETTE } from './palette';

type ColorScheme = 'light' | 'dark';

const STORAGE_KEY = 'color-scheme';

/** Light or dark: follows the operating system until the user makes a choice. */
@Injectable({ providedIn: 'root' })
export class Theme {
  private readonly document = inject(DOCUMENT);
  private readonly window = this.document.defaultView;
  private readonly systemQuery = this.window?.matchMedia?.('(prefers-color-scheme: dark)');

  private readonly systemIsDark = signal(this.systemQuery?.matches ?? false);
  private readonly choice = signal(this.readChoice());

  readonly isDark = computed(() =>
    this.choice() === undefined ? this.systemIsDark() : this.choice() === 'dark',
  );
  readonly chartPalette = computed(() => (this.isDark() ? DARK_PALETTE : LIGHT_PALETTE));

  constructor() {
    this.systemQuery?.addEventListener('change', ({ matches }) => this.systemIsDark.set(matches));
    effect(() => {
      this.document.documentElement.style.colorScheme = this.isDark() ? 'dark' : 'light';
    });
  }

  toggle(): void {
    const choice: ColorScheme = this.isDark() ? 'light' : 'dark';
    this.choice.set(choice);
    this.window?.localStorage.setItem(STORAGE_KEY, choice);
  }

  private readChoice(): ColorScheme | undefined {
    const stored = this.window?.localStorage.getItem(STORAGE_KEY);
    return stored === 'light' || stored === 'dark' ? stored : undefined;
  }
}
