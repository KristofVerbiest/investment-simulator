import { ViewportScroller } from '@angular/common';
import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withInMemoryScrolling } from '@angular/router';
import { routes } from './app.routes';
import { provideIcons } from './core/icons';

/**
 * Room for the header when a link leads to a part of a page. The header stays at the top of the
 * window, and is higher on a phone.
 */
const anchorOffset = (): [number, number] => [
  0,
  (document.querySelector('header')?.offsetHeight ?? 0) + 16,
];

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' }),
    ),
    provideAppInitializer(() => inject(ViewportScroller).setOffset(anchorOffset)),
    provideIcons(),
  ],
};
