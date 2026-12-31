import { Component, input } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MarketData } from '../../data/market-data';
import { HistogramChart } from '../../scenario/histogram-chart';
import { ReturnsChart } from '../../scenario/returns-chart';
import { ScenarioStore } from '../../scenario/scenario-store';
import { GoalSection } from './goal-section';

/** The real one needs a canvas. */
@Component({ selector: 'app-histogram-chart', template: '{{ show() }}' })
class FakeHistogram {
  readonly show = input<string>();
  readonly scenario = input<unknown>();
  readonly heading = input<string>();
  readonly showHeading = input<boolean>();
  readonly showShares = input<boolean>();
  readonly hint = input<string>();
  readonly range = input<unknown>();
  readonly highestBalance = input<number>();
  readonly threshold = input<number>();
}

@Component({ selector: 'app-returns-chart', template: '{{ show() }} {{ threshold() }}' })
class FakeReturnsChart {
  readonly show = input<string>();
  readonly threshold = input<number>();
  readonly scenarios = input<unknown>();
  readonly heading = input<string>();
  readonly showHeading = input<boolean>();
  readonly height = input<number>();
  readonly showSlider = input<boolean>();
  readonly showShortNames = input<boolean>();
}

/** Constant prices, so that the final balance is what was paid in. */
const monthlySamples = Array.from({ length: 200 }, (_, month) => ({
  date: Date.UTC(2000, month, 1),
  value: 100,
}));

describe('GoalSection', () => {
  let fixture: ComponentFixture<GoalSection>;
  let store: ScenarioStore;

  const element = () => fixture.nativeElement as HTMLElement;
  const text = () => element().textContent ?? '';
  const click = async (label: string) => {
    const button = [...element().querySelectorAll('button')].find(
      (candidate) =>
        candidate.querySelector('strong')?.textContent === label ||
        candidate.textContent?.trim() === label ||
        candidate.getAttribute('aria-label') === label,
    );
    expect(button, label).toBeDefined();
    button!.click();
    await fixture.whenStable();
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [{ provide: MarketData, useValue: { dataSet: () => ({ monthlySamples }) } }],
    });
    TestBed.overrideComponent(GoalSection, {
      remove: { imports: [HistogramChart, ReturnsChart] },
      add: { imports: [FakeHistogram, FakeReturnsChart] },
    });
    store = TestBed.inject(ScenarioStore);
    store.add();
    store.scenarios()[0].settings.update((settings) => ({
      ...settings,
      startSavings: 1000,
      monthlySavings: 0,
    }));
    fixture = TestBed.createComponent(GoalSection);
    await fixture.whenStable();
  });

  it('shows no results until the user has chosen a goal', async () => {
    expect(text()).toContain('Do you have a goal?');
    await click('Set a goal');
    expect(text()).not.toContain('Doubles your money');
    await click('A return per year');
    expect(text()).toContain('Doubles your money in 14 years');
    expect(store.goal()).toBeUndefined();
    expect(element().querySelector('app-comparison-table')).toBeNull();

    await click('An amount of money');
    await click('$1,000');
    expect(store.goal()?.kind).toBe('balance');
    expect(element().querySelector('app-comparison-table')).not.toBeNull();
  });

  it('compares the suggested amounts to the investment', async () => {
    const suggestions = () =>
      [...element().querySelectorAll('.suggestions button')].map((button) =>
        [...button.children].map(({ textContent }) => textContent).join(': '),
      );
    await click('Set a goal');
    expect(suggestions()).toEqual([
      '$1,000: What you invest',
      '$1,500: 1.5 times what you invest',
      '$2,000: 2 times what you invest',
    ]);

    store.add();
    store.scenarios()[1].settings.update((settings) => ({ ...settings, startSavings: 2000 }));
    await fixture.whenStable();
    expect(suggestions()[0]).toBe('$1,000: 0.5 to 1 times what you invest');
  });

  it('only shows the histogram when the user asks for it', async () => {
    const histogram = () => element().querySelector('app-histogram-chart')?.textContent;
    await click('Set a goal');
    await click('$1,000');
    expect(histogram()).toBeUndefined();

    const panel = element().querySelector('details')!;
    panel.open = true;
    panel.dispatchEvent(new Event('toggle'));
    await fixture.whenStable();
    expect(histogram()).toBe('balance');

    await click('Change goal');
    await click('A return per year');
    await click('5%');
    expect(histogram()).toBe('annualizedReturn');
  });

  it('shows the goal in the chart by date, when the user asks for it', async () => {
    const chart = () => element().querySelector('app-returns-chart')?.textContent;
    await click('Set a goal');
    await click('$1,000');
    expect(chart()).toBeUndefined();

    const panel = element().querySelectorAll('details')[1];
    expect(panel.textContent).toContain('Which times were good enough for my goal?');
    panel.open = true;
    panel.dispatchEvent(new Event('toggle'));
    await fixture.whenStable();
    expect(chart()).toBe('balance 1000');
    expect(element().querySelector('app-histogram-chart')).toBeNull();

    await click('Change goal');
    await click('A return per year');
    await click('5%');
    expect(chart()).toBe('annualizedReturn 0.05');
  });

  it('leads back to the plans', async () => {
    const events: string[] = [];
    fixture.componentInstance.addPlan.subscribe(() => events.push('add'));
    fixture.componentInstance.changePlans.subscribe(() => events.push('change'));
    expect(text()).not.toContain('What if you changed your plan?');
    await click('Set a goal');
    await click('A return per year');
    await click('5%');
    await click('Add another plan');
    await click('Change my plan');
    expect(events).toEqual(['add', 'change']);

    while (store.freeSlots() > 0) store.add();
    await fixture.whenStable();
    expect(text()).not.toContain('Add another plan');
    await click('Change my plans');
    expect(events).toEqual(['add', 'change', 'change']);
  });

  it('accepts an own value, if it is valid', async () => {
    await click('Set a goal');
    await click('A return per year');
    await click('Set this return');
    expect(text()).toContain('Enter a percentage.');
    expect(store.goal()).toBeUndefined();

    element().querySelector('input')!.value = '4.5';
    await click('Set this return');
    expect(store.goal()?.kind).toBe('annualizedReturn');
    expect(store.goal()?.value()).toBeCloseTo(0.045, 10);
  });

  it('keeps the goal when the user cancels a change', async () => {
    await click('Set a goal');
    await click('A return per year');
    await click('5%');
    const goal = store.goal();
    await click('Change goal');
    // Starts with the kind of the current goal.
    expect(text()).toContain('Doubles your money');
    await click('Cancel');
    expect(store.goal()).toBe(goal);

    await click('Remove goal');
    expect(store.goal()).toBeUndefined();
    expect(text()).toContain('Do you have a goal?');
  });

  it('warns when only some plans are adjusted for inflation', async () => {
    store.add();
    await click('Set a goal');
    await click('A return per year');
    expect(text()).toContain('Keeps up with inflation');
    store.scenarios()[1].settings.update((settings) => ({ ...settings, afterInflation: false }));
    await fixture.whenStable();
    expect(text()).toContain('No loss');
    await click('0%');
    expect(text()).toContain('Only some of your plans are adjusted for inflation');
  });

  it('offers an amount as the goal when the returns are hard to compare', async () => {
    store.add();
    store.scenarios()[1].settings.update((settings) => ({ ...settings, monthlySavings: 50 }));
    await click('Set a goal');
    await click('A return per year');
    await click('5%');
    expect(text()).toContain('Be careful when you compare these returns');
    await click('Set an amount as the goal');
    await click('$1,000');
    expect(text()).not.toContain('Be careful when you compare these returns');
  });
});
