import { Component, input } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MarketData } from '../../data/market-data';
import { BalanceChart } from '../../scenario/balance-chart';
import { ScenarioStore } from '../../scenario/scenario-store';
import { ResultTabs } from './result-tabs';
import { Results } from './results';

/** Charts can't be drawn in the test environment. */
@Component({ selector: 'app-balance-chart', template: '' })
class FakeBalanceChart {
  readonly scenarios = input<unknown>();
}

@Component({ selector: 'app-result-tabs', template: '' })
class FakeResultTabs {}

describe('Results', () => {
  let fixture: ComponentFixture<Results>;
  let store: ScenarioStore;

  const shown = () =>
    ['app-plan-summary', 'app-balance-chart', 'app-result-tabs'].filter((selector) =>
      (fixture.nativeElement as HTMLElement).querySelector(selector),
    );

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [{ provide: MarketData, useValue: { dataSet: () => undefined } }],
    });
    TestBed.overrideComponent(Results, {
      remove: { imports: [BalanceChart, ResultTabs] },
      add: { imports: [FakeBalanceChart, FakeResultTabs] },
    });
    store = TestBed.inject(ScenarioStore);
    store.add();
    fixture = TestBed.createComponent(Results);
    await fixture.whenStable();
  });

  it('starts with a summary and one chart', () => {
    expect(shown()).toEqual(['app-plan-summary', 'app-balance-chart']);
  });

  it('shows and hides the details', async () => {
    const button = (fixture.nativeElement as HTMLElement).querySelector('button');
    button?.click();
    await fixture.whenStable();
    expect(shown()).toEqual(['app-plan-summary', 'app-result-tabs']);
    button?.click();
    await fixture.whenStable();
    expect(shown()).toEqual(['app-plan-summary', 'app-balance-chart']);
  });

  it('keeps the same layout when a scenario is added', async () => {
    store.add();
    await fixture.whenStable();
    expect(shown()).toEqual(['app-plan-summary', 'app-balance-chart']);
  });
});
