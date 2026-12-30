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

  it('duplicates and removes the simulation of the row', async () => {
    expect(horizons()).toEqual(['10', '20']);
    await click('Duplicate simulation 1');
    expect(horizons()).toEqual(['10', '10', '20']);
    await click('Remove simulation 3');
    expect(horizons()).toEqual(['10', '10']);
  });

  it("can't duplicate when all colors are used", async () => {
    while (store.freeSlots() > 0) store.add();
    await fixture.whenStable();
    const buttons = [...element().querySelectorAll<HTMLButtonElement>('button[title=Duplicate]')];
    expect(buttons).toHaveLength(8);
    expect(buttons.every(({ disabled }) => disabled)).toBe(true);
  });
});
