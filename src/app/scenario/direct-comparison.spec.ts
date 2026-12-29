import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MarketData } from '../data/market-data';
import { Sample } from '../domain/sample';
import { DirectComparison } from './direct-comparison';
import { Scenario, ScenarioSettings } from './scenario';

/** Prices that keep rising: investing earlier is always better. */
const monthlySamples: Sample[] = Array.from({ length: 40 }, (_, month) => ({
  date: Date.UTC(2000, month, 1),
  value: 100 + month,
}));
const marketData = { dataSet: () => ({ monthlySamples }) } as unknown as MarketData;

const createScenario = (settings: Partial<ScenarioSettings>) =>
  new Scenario(
    {
      withDividends: false,
      afterInflation: false,
      startSavings: 1200,
      monthlySavings: 0,
      horizonYears: 1,
      ...settings,
    },
    0,
    marketData,
  );
const atOnce = () => createScenario({});
const gradually = () => createScenario({ startSavings: 0, monthlySavings: 100 });

describe('DirectComparison', () => {
  let fixture: ComponentFixture<DirectComparison>;

  const element = () => fixture.nativeElement as HTMLElement;
  const rows = () =>
    [...element().querySelectorAll('li')].map(({ textContent }) =>
      textContent?.replace(/\s+/g, ' ').trim(),
    );
  const show = async (...scenarios: Scenario[]) => {
    fixture.componentRef.setInput('scenarios', scenarios);
    await fixture.whenStable();
  };

  beforeEach(() => (fixture = TestBed.createComponent(DirectComparison)));

  it('tells how often a plan ended with more money', async () => {
    await show(atOnce(), gradually());
    expect(element().querySelector('.sentence')?.textContent).toContain('Lump sum of $1,200');
    expect(rows()).toEqual(['$100 a month: in 100.0% of the months']);
  });

  it('compares all others with the chosen plan', async () => {
    const scenarios = [atOnce(), gradually(), atOnce()];
    await show(...scenarios);
    expect(rows()).toEqual([
      '$100 a month: in 100.0% of the months',
      'Lump sum of $1,200 (simulation 3): always the same amount',
    ]);

    const list = element().querySelector('select') as HTMLSelectElement;
    list.value = scenarios[1].id;
    list.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(rows()).toEqual([
      'Lump sum of $1,200 (simulation 1): in 0.0% of the months',
      'Lump sum of $1,200 (simulation 3): in 0.0% of the months',
    ]);
  });

  it.each([
    ['investment', { startSavings: 1000 }],
    ['horizon', { horizonYears: 2 }],
    ['choice for inflation', { afterInflation: true }],
  ])('shows nothing for plans with another %s', async (_, settings) => {
    await show(atOnce(), createScenario(settings));
    expect(element().textContent?.trim()).toBe('');
  });

  it('leaves out the plans that can not be compared', async () => {
    await show(createScenario({ horizonYears: 2 }), atOnce(), gradually());
    expect(rows()).toHaveLength(1);
  });
});
