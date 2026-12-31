import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MarketData } from '../../data/market-data';
import { ScenarioStore } from '../../scenario/scenario-store';
import { PlanList } from './plan-list';

describe('PlanList', () => {
  let fixture: ComponentFixture<PlanList>;
  let store: ScenarioStore;

  const element = () => fixture.nativeElement as HTMLElement;
  const horizons = () =>
    [...element().querySelectorAll<HTMLInputElement>('input[type=number]')].map(
      ({ value }) => value,
    );
  const click = async (label: string) => {
    element().querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)?.click();
    await fixture.whenStable();
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [{ provide: MarketData, useValue: { dataSet: () => undefined } }],
    });
    store = TestBed.inject(ScenarioStore);
    store.add();
    store.add();
    store.scenarios()[1].settings.update((settings) => ({ ...settings, horizonYears: 20 }));
    fixture = TestBed.createComponent(PlanList);
    await fixture.whenStable();
  });

  it('removes the simulation of the row', async () => {
    await click('Remove plan 1');
    expect(horizons()).toEqual(['20']);
  });

  it('only asks for the results when all plans are valid', async () => {
    let requests = 0;
    fixture.componentInstance.resultsRequested.subscribe(() => requests++);
    const button = element().querySelector<HTMLButtonElement>('.show-results')!;
    const horizon = element().querySelectorAll<HTMLInputElement>('input[type=number]')[1];
    const enter = async (value: string) => {
      horizon.value = value;
      horizon.dispatchEvent(new Event('input'));
      await fixture.whenStable();
      button.click();
      await fixture.whenStable();
    };

    await enter('50');
    expect(requests).toBe(0);
    expect(element().textContent).toContain('At most 40 years.');
    await enter('30');
    expect(requests).toBe(1);
  });

  it('adds a copy of the last simulation, until all colors are used', async () => {
    const button = element().querySelector<HTMLButtonElement>('button.add')!;
    button.click();
    await fixture.whenStable();
    expect(horizons()).toEqual(['10', '20', '20']);
    expect(button.disabled).toBe(false);

    while (store.freeSlots() > 0) store.add();
    await fixture.whenStable();
    expect(button.disabled).toBe(true);
  });
});
