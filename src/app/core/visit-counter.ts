import { DOCUMENT, inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';

const ENDPOINT = 'https://kristofverbiest.goatcounter.com/count';

/** Not on a development server, in the tests, or in a copy of the website. */
const COUNTED_HOST = 'kristofverbiest.github.io';

/**
 * Counts which pages are opened, once until the app is reloaded. The script of GoatCounter isn't
 * used, because it also sends the size of the screen, and would be code of somebody else on a page
 * with financial plans. The privacy page describes what is sent: keep them in sync.
 *
 * See https://www.goatcounter.com/help/pixel for the parameters.
 */
export function countVisits(): void {
  const { defaultView: window, location, referrer } = inject(DOCUMENT);
  const router = inject(Router);
  if (location.hostname !== COUNTED_HOST) return;

  const counted = new Set<string>();
  router.events.subscribe((event) => {
    if (!(event instanceof NavigationEnd)) return;
    const path = event.urlAfterRedirects.split(/[?#]/)[0];
    if (counted.has(path)) return;

    const params = new URLSearchParams({ p: path });
    // Only the first page was opened from another website.
    const site = counted.size === 0 ? otherSite(referrer, location.origin) : undefined;
    if (site) params.set('r', site);
    counted.add(path);
    window?.navigator.sendBeacon?.(`${ENDPOINT}?${params}`);
  });
}

/** Only the website, without the page. */
function otherSite(referrer: string, ownOrigin: string): string | undefined {
  if (!/^https?:/.test(referrer)) return undefined;
  const { origin } = new URL(referrer);
  return origin === ownOrigin ? undefined : origin;
}
