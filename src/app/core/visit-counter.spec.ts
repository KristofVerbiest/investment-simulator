import { DOCUMENT, Injector, runInInjectionContext } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { countVisits } from './visit-counter';

describe('countVisits', () => {
  /** Opens the pages, and returns the parameters of every visit that was sent. */
  const open = (urls: string[], { hostname = 'kristofverbiest.github.io', referrer = '' } = {}) => {
    const events = new Subject<unknown>();
    const sendBeacon = vi.fn<(url: string) => boolean>(() => true);
    const document = {
      location: { hostname, origin: `https://${hostname}` },
      referrer,
      defaultView: { navigator: { sendBeacon } },
    };
    const injector = Injector.create({
      providers: [
        { provide: DOCUMENT, useValue: document },
        { provide: Router, useValue: { events } },
      ],
    });
    runInInjectionContext(injector, countVisits);
    urls.forEach((url, id) => events.next(new NavigationEnd(id, url, url)));
    return sendBeacon.mock.calls.map(([url]) => Object.fromEntries(new URL(url).searchParams));
  };

  it('counts every page once', () => {
    expect(open(['/', '/insights', '/'])).toEqual([{ p: '/' }, { p: '/insights' }]);
  });

  it('only sends the path of the page', () => {
    expect(open(['/glossary?amount=100#inflation', '/glossary#dividends'])).toEqual([
      { p: '/glossary' },
    ]);
  });

  it('sends the other website for the first page, without its path', () => {
    const referrer = 'https://example.com/private?q=1';
    expect(open(['/', '/insights'], { referrer })).toEqual([
      { p: '/', r: 'https://example.com' },
      { p: '/insights' },
    ]);
  });

  it.each(['https://kristofverbiest.github.io/other', 'android-app://com.example'])(
    'does not send the referrer %s',
    (referrer) => {
      expect(open(['/'], { referrer })).toEqual([{ p: '/' }]);
    },
  );

  it('does not count on another host', () => {
    expect(open(['/'], { hostname: 'localhost' })).toEqual([]);
  });
});
