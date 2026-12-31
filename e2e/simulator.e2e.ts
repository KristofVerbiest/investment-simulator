import { expect, Page, test } from '@playwright/test';

/** Found by its text, because the previous tooltip may still be fading out. */
const tooltip = (page: Page, text: string) =>
  page.locator('.help-tooltip').filter({ hasText: text });

/** For a screenshot: a tooltip that is still opening is nearly invisible. */
const waitForTooltip = (page: Page) =>
  page
    .locator('.help-tooltip')
    .last()
    .evaluate((element) =>
      Promise.all(element.getAnimations({ subtree: true }).map(({ finished }) => finished)),
    )
    .then(() => undefined);

/** Goes to another page with the links in the header. On a phone, they are in a menu. */
const visit = async (page: Page, name: string) => {
  const menu = page.getByRole('button', { name: 'Menu' });
  if (await menu.isVisible()) await menu.click();
  await page.locator('header nav').getByRole('link', { name, exact: true }).click();
  await expect(page.locator('header nav a.active')).toHaveText(name);
};

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  // The simulator starts without any simulations.
  await page.getByRole('button', { name: 'Create a plan' }).click();
  await page.getByRole('button', { name: 'Show the results' }).click();
  await expect(page.locator('app-chart canvas, app-chart svg').first()).toBeVisible();
});

test('starts with the plan, and shows the results on request', async ({ page, isMobile }, {
  project,
}) => {
  // Without the results of `beforeEach`.
  await page.reload();
  await page.getByRole('button', { name: 'Create a plan' }).click();
  const plan = page.getByRole('region', { name: 'Your plan' });
  const results = page.getByRole('region', { name: 'Results' });
  const goal = page.getByRole('region', { name: 'Your goal' });
  const showResults = page.getByRole('button', { name: 'Show the results' });
  await expect(plan).toBeFocused();
  // Without scrolling.
  await expect(showResults).toBeInViewport({ ratio: 1 });
  await expect(results).toHaveCount(0);
  await expect(goal).toHaveCount(0);
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await page.screenshot({
      path: `test-results/screenshots/start-plan-${project.name}-${colorScheme}.png`,
      animations: 'disabled',
    });
  }

  // A mistake comes first.
  const horizon = page.getByRole('spinbutton', { name: 'Horizon (years)' });
  await horizon.fill('50');
  await showResults.click();
  await expect(horizon).toBeFocused();
  await expect(page.getByText('At most 40 years.')).toBeVisible();
  await expect(results).toHaveCount(0);

  await horizon.fill('20');
  await showResults.click();
  await expect(results).toBeFocused();
  // At the top of the screen, just below the header, when the page has stopped scrolling.
  await expect(async () => {
    const header = (await page.locator('header').boundingBox())!;
    const { y } = (await results.boundingBox())!;
    expect(y).toBeGreaterThanOrEqual(header.y + header.height);
    expect(y).toBeLessThan(header.y + header.height + 30);
  }).toPass({ timeout: 5000 });
  await expect(results.getByRole('rowheader')).toContainText('20 years');
  await expect(goal).toHaveCount(1);
  await expect(results.locator('app-chart canvas')).toBeVisible();
  await page.screenshot({ path: `test-results/screenshots/start-results-${project.name}.png` });

  // On a phone, the results are too far away to see them change.
  await expect(showResults).toBeVisible({ visible: isMobile });

  // They are kept when the user visits another page.
  await visit(page, 'Insights');
  await visit(page, 'Simulator');
  await expect(results).toHaveCount(1);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`takes a screenshot in ${colorScheme} mode`, async ({ page }, { project }) => {
    await page.emulateMedia({ colorScheme });
    await page.screenshot({
      path: `test-results/screenshots/simulator-${project.name}-${colorScheme}.png`,
      fullPage: true,
      animations: 'disabled',
    });
  });
}

test('shows the fields of a plan on one line when they fit', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Uses its own sizes');
  await page.getByRole('button', { name: 'Add another plan' }).click();
  const plan = page.getByRole('group', { name: 'Plan 1' });
  await plan.getByRole('textbox', { name: 'Starting amount' }).fill('1000000');
  await plan.getByRole('textbox', { name: 'Monthly amount' }).fill('-10000');
  // Shows the notice about withdrawals.
  await plan.getByRole('checkbox', { name: 'Adjust for inflation' }).uncheck();
  // The fonts differ per system, and some are a lot wider.
  await page.addStyleTag({ content: 'label { font-family: Verdana, "DejaVu Sans" !important; }' });
  for (const [width, lines] of [
    [360, 2],
    [559, 2],
    [560, 1],
    [899, 1],
  ]) {
    await page.setViewportSize({ width, height: 900 });
    const boxes = await Promise.all(
      [
        plan.getByRole('textbox', { name: 'Starting amount' }),
        plan.getByRole('textbox', { name: 'Monthly amount' }),
        plan.getByRole('spinbutton', { name: 'Horizon (years)' }),
      ].map(async (field) => (await field.boundingBox())!),
    );
    expect(new Set(boxes.map(({ y }) => Math.round(y))).size, `${width}px`).toBe(lines);
    for (const box of boxes) expect(box.width).toBeLessThanOrEqual(140);
    // On a phone, the button is next to the last option.
    const help = (await plan.getByRole('button', { name: 'Help: Adjust' }).boundingBox())!;
    const remove = (await plan.getByRole('button', { name: 'Remove plan 1' }).boundingBox())!;
    if (lines === 2) expect(remove.x).toBeGreaterThanOrEqual(help.x + help.width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await page.locator('app-plan-list').screenshot({
      path: `test-results/screenshots/plans-${width}.png`,
      animations: 'disabled',
    });
  }
});

test('uses the full width of a phone', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Only for narrow screens');
  for (const name of ['Simulator', 'Insights', 'How it works']) {
    await visit(page, name);
    const card = page.locator('.card').first();
    // The card is replaced when the page changes, and when its chart is loaded.
    await expect(async () => {
      await card.scrollIntoViewIfNeeded({ timeout: 1000 });
      const { x, width } = (await card.boundingBox())!;
      expect([x, width]).toEqual([0, 390]);
    }).toPass({ timeout: 5000 });
    await expect(card).toHaveCSS('border-radius', '0px');
    await expect(card.locator('canvas, input, a').first()).toBeVisible();
    // Without a horizontal scrollbar.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await page.screenshot({
      path: `test-results/screenshots/full-width-${name.replaceAll(' ', '-')}.png`,
    });
  }
});

test('has a low header with a menu on a phone', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Only for narrow screens');
  const header = page.locator('header');
  const menu = page.getByRole('button', { name: 'Menu' });
  const nav = header.locator('nav');
  await page.setViewportSize({ width: 320, height: 700 });
  expect((await header.boundingBox())!.height).toBeLessThan(60);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await expect(nav).toBeHidden();

  // The row of links scrolls away, and the header with the menu stays.
  const row = page.getByRole('navigation', { name: 'Pages' });
  await expect(row.getByRole('link')).toHaveCount(4);
  for (const link of await row.getByRole('link').all()) {
    const box = (await link.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(320);
  }
  // On one line with most fonts, but the wider font of the build server needs a second one.
  expect((await row.boundingBox())!.height).toBeLessThan(90);
  await page.screenshot({ path: 'test-results/screenshots/links-row-320.png' });
  await page.setViewportSize({ width: 390, height: 700 });
  await page.screenshot({ path: 'test-results/screenshots/links-row-390.png' });
  await page.setViewportSize({ width: 320, height: 700 });
  await page.evaluate(() => window.scrollTo(0, 200));
  await expect(row).not.toBeInViewport();
  await expect(menu).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: 'test-results/screenshots/links-row-scrolled.png' });
  await page.evaluate(() => window.scrollTo(0, 0));

  await menu.tap();
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  await expect(nav.getByRole('link')).toHaveText([
    'Simulator',
    'Insights',
    'Glossary',
    'How it works',
  ]);
  await page.screenshot({ path: 'test-results/screenshots/menu-light.png' });
  // Stays open, to show the difference.
  await page.getByRole('button', { name: 'Use dark colors' }).tap();
  await expect(page.getByRole('button', { name: 'Use light colors' })).toBeVisible();
  await page.screenshot({ path: 'test-results/screenshots/menu-dark.png' });

  await page.keyboard.press('Escape');
  await expect(nav).toBeHidden();
  await expect(menu).toBeFocused();
  await menu.tap();
  await page.touchscreen.tap(160, 600);
  await expect(nav).toBeHidden();
  await visit(page, 'Glossary');
  await expect(nav).toBeHidden();
});

test('shows the good and bad times in the chart of the balance', async ({ page }, { project }) => {
  const chart = page.locator('app-balance-chart app-chart');
  const tooltip = chart.locator('.chart-tooltip');
  const takeScreenshot = (name: string) =>
    chart.screenshot({ path: `test-results/screenshots/balance-${name}-${project.name}.png` });
  await chart.scrollIntoViewIfNeeded();
  await takeScreenshot('labels');
  await page.emulateMedia({ colorScheme: 'dark' });
  await takeScreenshot('labels-dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await chart.click({ position: { x: 180, y: 150 } });
  await expect(tooltip.locator('.label')).toHaveText(['Good times', 'Typical', 'Bad times']);
  await takeScreenshot('tooltip');

  // In bad times, the money runs out.
  await page.mouse.move(0, 0);
  await page.getByRole('textbox', { name: 'Starting amount' }).fill('100000');
  await page.getByRole('textbox', { name: 'Monthly amount' }).fill('-900');
  await expect(page.locator('app-plan-summary tbody .value').first()).toHaveText(
    /^\s*Ran out after \d years\s*$/,
  );
  await chart.scrollIntoViewIfNeeded();
  await takeScreenshot('labels-withdrawals');
  const box = (await chart.boundingBox())!;
  await chart.click({ position: { x: box.width - 20, y: 150 } });
  await expect(tooltip.locator('.row').last()).toHaveText(/Bad times\s*Out of money/);
  await page.mouse.move(0, 0);

  // Long names and large amounts still have to fit.
  await page.getByRole('button', { name: 'Add another plan' }).click();
  const second = page.getByRole('group', { name: 'Plan 2' });
  await second.getByRole('textbox', { name: 'Starting amount' }).fill('1000000');
  await second.getByRole('textbox', { name: 'Monthly amount' }).fill('1000');
  await expect(page.locator('app-plan-summary tbody tr')).toHaveCount(2);
  await chart.scrollIntoViewIfNeeded();
  await chart.click({ position: { x: 260, y: 150 } });
  await expect(tooltip.locator('th')).toHaveText(['Bad times', 'Typical', 'Good times']);
  await expect(tooltip.locator('.name')).toHaveCount(2);
  await takeScreenshot('tooltip-plans');
  const inner = (await tooltip.boundingBox())!;
  const outer = (await chart.boundingBox())!;
  expect(inner.x).toBeGreaterThanOrEqual(outer.x);
  expect(inner.x + inner.width).toBeLessThanOrEqual(outer.x + outer.width);
});

test('closes the tooltip of a chart with a tap', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Needs a touch screen');
  const chart = page.locator('app-balance-chart app-chart');
  const tooltip = chart.locator('.chart-tooltip');
  const title = tooltip.locator('.title');
  await chart.scrollIntoViewIfNeeded();
  await chart.tap({ position: { x: 180, y: 150 } });
  await expect(tooltip).toBeVisible();
  const first = await title.innerText();

  // Another point in the chart moves it.
  await chart.tap({ position: { x: 300, y: 150 } });
  await expect(title).not.toHaveText(first);
  await expect(tooltip).toBeVisible();

  // Next to the chart.
  await page.getByRole('heading', { name: 'How does the balance change over time?' }).tap();
  await expect(tooltip).toBeHidden();
  await chart.screenshot({ path: 'test-results/screenshots/balance-tooltip-closed.png' });

  // On the tooltip itself.
  await chart.tap({ position: { x: 180, y: 150 } });
  await expect(tooltip).toBeVisible();
  const { x, y, width, height } = (await tooltip.boundingBox())!;
  await page.touchscreen.tap(x + width / 2, y + height / 2);
  await expect(tooltip).toBeHidden();

  // It can be opened again at the same place.
  await chart.tap({ position: { x: 180, y: 150 } });
  await expect(tooltip).toBeVisible();
});

test('enters a withdrawal with a numeric keyboard', async ({ page, isMobile }, { project }) => {
  const amount = page.getByRole('textbox', { name: 'Monthly amount' });
  const sign = page.getByRole('button', { name: 'Change the sign of the monthly amount' });
  await expect(amount).toHaveAttribute('inputmode', 'decimal');
  // A real keyboard has a minus sign.
  await expect(sign).toBeVisible({ visible: isMobile });
  if (!isMobile) return;

  // Without opening the keyboard.
  await sign.tap();
  await expect(amount).toHaveValue(/^-\d/);
  await expect(amount).not.toBeFocused();

  // The keyboard stays open, and the cursor stays behind the sign.
  await amount.tap();
  await amount.fill('');
  await sign.tap();
  await expect(amount).toHaveValue('-');
  await expect(amount).toBeFocused();
  await page.keyboard.type('10000');
  await expect(amount).toHaveValue('-10000');
  await page.getByRole('textbox', { name: 'Starting amount' }).fill('1000000');
  await expect(amount).toHaveValue('-10,000');
  // The amount still fits next to the button, also on a small phone.
  await page.setViewportSize({ width: 360, height: 800 });
  expect(await amount.evaluate((input) => input.scrollWidth - input.clientWidth)).toBe(0);
  await page.locator('app-plan-list').screenshot({
    path: `test-results/screenshots/plan-sign-${project.name}.png`,
    animations: 'disabled',
  });
});

test('simulates withdrawals', async ({ page, isMobile }, { project }) => {
  await page.getByRole('textbox', { name: 'Starting amount' }).fill('100000');
  await page.getByRole('textbox', { name: 'Monthly amount' }).fill('-1000');
  // In the header of the table, or on a phone next to the number of every plan.
  const summary = page.locator('app-plan-summary');
  const visibleLabel = (text: string) => summary.getByText(text).filter({ visible: true });
  await expect(visibleLabel('Chance of running out of money')).toHaveCount(1);
  await expect(visibleLabel('Chance of a loss')).toHaveCount(0);
  await expect(summary.getByRole('rowheader', { name: 'Your plan' })).toBeVisible();

  // Both kinds of plans together have the most columns.
  await page.getByRole('button', { name: 'Add another plan' }).click();
  const secondPlan = page.getByRole('group', { name: 'Plan 2' });
  await secondPlan.getByRole('textbox', { name: 'Monthly amount' }).fill('500');
  await expect(visibleLabel('Chance of a loss')).toHaveCount(1);
  await expect(visibleLabel('Chance of running out of money')).toHaveCount(1);
  await expect(visibleLabel('What you end up with')).toHaveCount(isMobile ? 2 : 1);
  await summary.screenshot({
    path: `test-results/screenshots/summary-all-columns-${project.name}.png`,
    animations: 'disabled',
  });
  await secondPlan.getByRole('button', { name: 'Remove plan 2' }).click();
  await expect(secondPlan).toHaveCount(0);

  const inflation = page.getByRole('checkbox', { name: 'Adjust for inflation' });
  const notice = page.getByText('these withdrawals stay the same');
  await expect(notice).toBeHidden();
  await inflation.uncheck();
  await expect(notice).toBeVisible();
  await page.screenshot({
    path: `test-results/screenshots/withdrawals-notice-${project.name}.png`,
    fullPage: true,
    animations: 'disabled',
  });
  await page.getByRole('button', { name: 'Adjust for inflation', exact: true }).click();
  await expect(notice).toBeHidden();
  await expect(inflation).toBeChecked();
  await expect(inflation).toBeFocused();

  await page.getByRole('button', { name: 'Set a goal' }).click();
  await page.getByRole('group', { name: 'An amount of money' }).getByRole('button').first().click();
  await page.getByText('How often did each final balance occur?').click();
  await expect(page.locator('app-histogram-chart canvas')).toBeVisible();
  // Long names, also in hidden tooltips, must not make the page wider than the screen.
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.screen.width),
  ).toBeLessThanOrEqual(0);
  await page.screenshot({
    path: `test-results/screenshots/withdrawals-goal-${project.name}.png`,
    fullPage: true,
    animations: 'disabled',
  });
});

test('builds up the page around a goal', async ({ page, isMobile }, { project }) => {
  const takeScreenshot = (name: string) =>
    page.screenshot({
      path: `test-results/screenshots/goal-${name}-${project.name}.png`,
      fullPage: true,
      animations: 'disabled',
    });
  // In the header of the table, or on a phone next to the number of every plan.
  const chance = page.getByText('Chance to reach your goal').filter({ visible: true });
  const picker = page.getByRole('group', { name: 'What do you want to achieve?' });
  await page.getByRole('button', { name: 'Add another plan' }).click();
  await page.getByRole('textbox', { name: 'Monthly amount' }).last().fill('50');

  await page.getByRole('button', { name: 'Set a goal' }).click();
  await expect(picker).toBeFocused();
  await expect(chance).toHaveCount(0);
  await page.mouse.move(0, 0);
  await takeScreenshot('choices');

  await picker.getByRole('textbox', { name: 'Other amount' }).fill('20000');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Your goal', exact: true })).toBeFocused();
  await expect(chance).toHaveCount(isMobile ? 2 : 1);
  await expect(page.locator('app-histogram-chart')).toHaveCount(0);
  await takeScreenshot('without-histogram');
  await page.getByText('How often did each final balance occur?').click();
  await expect(page.locator('app-histogram-chart canvas')).toBeVisible();
  const goal = page.getByRole('textbox', { name: 'A final balance of at least' });
  await expect(goal).toHaveValue('20,000');
  await takeScreenshot('balance');
  // The axis stays the same for another plan.
  await page
    .getByRole('group', { name: 'Show the histogram of' })
    .getByRole('button', { pressed: false })
    .click();
  await takeScreenshot('balance-other-plan');
  const table = page.locator('app-comparison-table');
  const bar = table.getByRole('img').first();
  // Above all bars on a wide screen, and below every bar on a phone.
  const axes = table.locator('.axis').filter({ visible: true });
  await expect(axes).toHaveCount(isMobile ? 2 : 1);
  const axisTop = (await axes.first().boundingBox())!.y;
  expect(axisTop > (await bar.boundingBox())!.y).toBe(isMobile);
  const details = table.locator('app-bar-details');
  await (isMobile ? bar.tap() : bar.hover());
  await expect(details).toContainText('Half of the results');
  for (const colorScheme of ['dark', 'light'] as const) {
    await page.emulateMedia({ colorScheme });
    await page.screenshot({
      path: `test-results/screenshots/goal-details-${project.name}-${colorScheme}.png`,
    });
  }
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.screen.width),
  ).toBeLessThanOrEqual(0);
  const title = page.getByRole('heading', { name: 'Your goal', exact: true });
  await (isMobile ? title.tap() : title.hover());
  await expect(details).toHaveCount(0);
  if (isMobile) {
    // A tap on the details closes them too.
    // The mouse of an earlier click must not hover over another bar when the page scrolls.
    await page.mouse.move(0, 0);
    await bar.tap();
    await details.tap();
    await expect(details).toHaveCount(0);
  } else {
    await goal.focus();
    await page.keyboard.press('Tab');
    await expect(bar).toBeFocused();
    await expect(details).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(details).toHaveCount(0);
  }
  await goal.fill('500000');
  // On a phone, below every bar.
  await expect(table.getByText('$500,000 →').filter({ visible: true })).toHaveCount(
    isMobile ? 2 : 1,
  );
  await table.screenshot({
    path: `test-results/screenshots/goal-outside-${project.name}.png`,
    animations: 'disabled',
  });
  await goal.fill('20000');
  await goal.blur();

  // The goal survives a visit to another page.
  await visit(page, 'Insights');
  await visit(page, 'Simulator');
  await expect(goal).toHaveValue('20,000');

  // The histogram stays open when the goal changes.
  await page.getByText('How often did each final balance occur?').click();
  await expect(page.locator('app-histogram-chart canvas')).toBeVisible();
  await page.getByRole('button', { name: 'Change goal' }).click();
  await picker.getByRole('button', { name: 'A return per year', exact: true }).click();
  await page.mouse.move(0, 0);
  await takeScreenshot('choices-return');
  await page.emulateMedia({ colorScheme: 'dark' });
  await picker.screenshot({
    path: `test-results/screenshots/goal-choices-dark-${project.name}.png`,
    animations: 'disabled',
  });
  await page.emulateMedia({ colorScheme: 'light' });
  await picker.getByRole('button', { name: '5% Doubles your money' }).click();
  await expect(page.getByRole('textbox', { name: 'A return of at least' })).toHaveValue('5');
  await expect(page.locator('app-histogram-chart canvas')).toBeVisible();
  await page.emulateMedia({ colorScheme: 'dark' });
  // The label is directly below the line, also when the layout changes on a phone.
  const middleOf = async (selector: string) => {
    const box = await table.locator(selector).filter({ visible: true }).last().boundingBox();
    return box!.x + box!.width / 2;
  };
  expect(
    Math.abs((await middleOf('.goal-label span')) - (await middleOf('.plot .goal'))),
  ).toBeLessThan(2);
  await takeScreenshot('return-dark');
  await table.screenshot({
    path: `test-results/screenshots/goal-bars-${project.name}.png`,
    animations: 'disabled',
  });

  await page.getByRole('button', { name: 'Remove goal' }).click();
  await expect(page.getByRole('button', { name: 'Set a goal' })).toBeFocused();
  await expect(chance).toHaveCount(0);
});

test('leads from the goal to the plans', async ({ page }, { project }) => {
  const takeScreenshot = (name: string) =>
    page.screenshot({ path: `test-results/screenshots/loop-${name}-${project.name}.png` });
  await page.getByRole('button', { name: 'Set a goal' }).click();
  await page.getByRole('button', { name: '$40,000' }).click();
  const change = page.getByRole('button', { name: 'Change plan' });
  await change.scrollIntoViewIfNeeded();
  await takeScreenshot('next-step');
  await page.emulateMedia({ colorScheme: 'dark' });
  await takeScreenshot('next-step-dark');
  await page.emulateMedia({ colorScheme: 'light' });

  await change.click();
  await expect(page.getByRole('region', { name: 'Your plan' })).toBeFocused();
  await expect(page.getByRole('group', { name: 'Plan 1' })).toBeInViewport({ ratio: 1 });

  // The goal follows the changes.
  await page.getByRole('button', { name: 'Add another plan' }).click();
  await expect(page.locator('app-comparison-table tbody tr')).toHaveCount(2);
  await expect(page.getByRole('button', { name: 'Change plans' })).toHaveCount(1);
});

test('previews another goal in the histogram', async ({ page, isMobile }, { project }) => {
  test.skip(isMobile, 'Needs a mouse');
  await page.getByRole('button', { name: 'Set a goal' }).click();
  await page.getByRole('button', { name: '$40,000' }).click();
  await page.getByText('How often did each final balance occur?').click();
  const chart = page.locator('app-histogram-chart app-chart');
  await expect(chart.locator('canvas')).toBeVisible();
  await chart.scrollIntoViewIfNeeded();
  // Also above the bars, where there is nothing to point at.
  const position = { x: 500, y: 60 };
  await chart.hover({ position });
  const preview = chart.locator('.chart-tooltip');
  await expect(preview).toContainText('A final balance of at least');
  await page.screenshot({ path: `test-results/screenshots/goal-preview-${project.name}.png` });

  const [amount] = /[\d,]+$/.exec(await preview.locator('.title').innerText())!;
  const chance = await preview.locator('strong').first().innerText();
  expect(amount).not.toBe('40,000');
  await chart.click({ position });
  await expect(page.getByRole('textbox', { name: 'A final balance of at least' })).toHaveValue(
    amount,
  );
  await expect(page.locator('app-comparison-table tbody .result .value')).toHaveText(chance);
});

test('shows which times were good enough for the goal', async ({ page }, { project }) => {
  const takeScreenshot = (name: string) =>
    page.locator('app-goal-section').screenshot({
      path: `test-results/screenshots/by-date-${name}-${project.name}.png`,
      animations: 'disabled',
    });
  const chart = page.locator('app-returns-chart');
  const goalLine = chart.getByText('The dashed line is your goal:');
  // The same returns as the first plan, but not the same balances.
  await page.getByRole('textbox', { name: 'Monthly amount' }).fill('0');
  await page.getByRole('button', { name: 'Add another plan' }).click();
  await page.getByRole('textbox', { name: 'Starting amount' }).last().fill('20000');
  await page.getByRole('button', { name: 'Set a goal' }).click();
  await page
    .getByRole('group', { name: 'What do you want to achieve?' })
    .getByRole('textbox', { name: 'Other amount' })
    .fill('30000');
  await page.keyboard.press('Enter');
  await expect(chart).toHaveCount(0);

  await page.getByText('Which times were good enough for your goal?').click();
  await expect(chart.locator('canvas')).toBeVisible();
  await expect(chart).toContainText('The final balance of every simulation');
  await expect(chart).not.toContainText('alternating colors');
  await expect(goalLine).toBeVisible();
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await takeScreenshot(`balance-${colorScheme}`);
  }
  await page.getByRole('textbox', { name: 'A final balance of at least' }).fill('5000000');
  await expect(goalLine).toHaveCount(0);

  // The panel stays open when the goal changes.
  await page.getByRole('button', { name: 'Change goal' }).click();
  await page.getByRole('button', { name: 'A return per year', exact: true }).click();
  await page.getByRole('button', { name: /^5%/ }).click();
  await expect(chart.locator('canvas')).toBeVisible();
  await expect(chart).toContainText('The annualized return of every simulation');
  await expect(chart).toContainText('alternating colors');
  await expect(goalLine).toBeVisible();
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await takeScreenshot(`return-${colorScheme}`);
  }
});

/** Opens an insight from the overview, and waits for its charts. */
const openInsight = async (page: Page, title: string, charts = 1) => {
  await visit(page, 'Insights');
  await page.locator('main').getByRole('link', { name: title }).click();
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
  const card = page.locator('.card');
  // The charts are only drawn when the user gets there. They replace the placeholder, perhaps while
  // it's being scrolled into view.
  await expect(() =>
    card.locator('app-chart, .chart-placeholder').first().scrollIntoViewIfNeeded({ timeout: 1000 }),
  ).toPass({ timeout: 5000 });
  await expect(card.locator('canvas')).toHaveCount(charts);
  // Without a horizontal scrollbar.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    page.viewportSize()!.width,
  );
  return card;
};

test('gives an overview of the insights', async ({ page }, { project }) => {
  await visit(page, 'Insights');
  const links = page.locator('main .card').getByRole('link');
  await expect(links).toHaveCount(8);
  // The text of the warning is as large as the text around it.
  await expect(page.locator('.prose .notice')).toHaveCSS('font-size', '16px');
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await page.screenshot({
      path: `test-results/screenshots/insights-${project.name}-${colorScheme}.png`,
      fullPage: true,
      animations: 'disabled',
    });
  }
});

test('leads from one insight to the next', async ({ page }, { project }) => {
  await page.goto('/insights/high-return');
  const others = page.getByRole('navigation', { name: 'Other insights' });
  const titles: string[] = [];
  for (let index = 0; index < 8; index++) {
    const title = page.getByRole('heading', { level: 1 });
    if (index > 0) await expect(title).not.toHaveText(titles[index - 1]);
    titles.push(await title.innerText());
    await expect(page).toHaveTitle(`${titles[index]} – Investment Simulator`);
    await expect(page.locator('.card p').first()).toBeVisible();
    await expect(others.getByRole('link', { name: 'Previous' })).toHaveCount(index > 0 ? 1 : 0);
    if (index < 7) await others.getByRole('link', { name: 'Next' }).click();
  }
  await expect(others.getByRole('link', { name: 'Next' })).toHaveCount(0);
  expect(new Set(titles).size).toBe(8);
  await others.scrollIntoViewIfNeeded();
  await page.screenshot({
    path: `test-results/screenshots/insight-last-${project.name}.png`,
    animations: 'disabled',
  });
  await others.getByRole('link', { name: 'Back to all insights' }).click();
  await expect(page).toHaveURL(/\/insights$/);

  await page.goto('/insights/unknown');
  await expect(page).toHaveURL(/\/insights$/);
});

test('explains the bars of an insight', async ({ page, isMobile }, { project }) => {
  const card = await openInsight(page, 'The longer you invest', 2);
  await expect(card.locator('.prose').getByRole('rowheader')).toHaveText([
    '1 year',
    '10 years',
    '20 years',
    '30 years',
  ]);
  const chart = card.locator('app-range-chart');
  const canvas = chart.locator('canvas');
  // The first bar.
  const position = { x: (await canvas.boundingBox())!.width / 2, y: 22 };
  await (isMobile ? canvas.tap({ position }) : canvas.hover({ position }));
  await expect(chart.getByText('Half of the results')).toBeVisible();
  await expect(chart.getByText(/^-?\d+\.\d% to \d+\.\d%$/)).toBeVisible();
  // It isn't cut off, although it's higher than the chart.
  await expect(chart.getByText('Half of the results')).toBeInViewport({ ratio: 1 });
  await page.screenshot({
    path: `test-results/screenshots/insight-bar-${project.name}.png`,
    animations: 'disabled',
  });
});

test('highlights one line of an insight', async ({ page }, { project }) => {
  const card = await openInsight(page, 'The longer you invest', 2);
  const chart = card.locator('app-returns-chart');
  const canvas = chart.locator('canvas');
  await canvas.scrollIntoViewIfNeeded();
  const all = await canvas.screenshot();
  await canvas.hover({ position: { x: 200, y: 150 } });
  await expect(chart.getByText(/^Investments that ended in/)).toBeVisible();
  await chart.screenshot({ path: `test-results/screenshots/insight-lines-${project.name}.png` });
  // The second name in the legend: 10 years.
  const clickName = () => canvas.click({ position: { x: 105, y: 7 } });
  await clickName();
  await expect(async () => expect((await canvas.screenshot()).equals(all)).toBe(false)).toPass();
  await canvas.hover({ position: { x: 200, y: 150 } });
  await expect(chart.getByText(/^Investment started in .* and ended in/)).toBeVisible();
  await chart.screenshot({ path: `test-results/screenshots/insight-line-${project.name}.png` });
  await clickName();
  await page.mouse.move(0, 0);
  await expect(async () => expect((await canvas.screenshot()).equals(all)).toBe(true)).toPass({
    timeout: 5000,
  });
});

test('draws conclusions about the return and the risk', async ({ page }, { project }) => {
  for (const [title, charts] of [
    ['The stock market has given a high return', 1],
    ['The short-term risk is very high', 1],
    ['The longer you invest', 2],
    ['investing can be better than paying off a debt', 1],
  ] as const) {
    const card = await openInsight(page, title, charts);
    // Every number is filled in.
    await expect(card.locator('.prose')).toContainText(/\d%/);
    await page.screenshot({
      path: `test-results/screenshots/insight-${new URL(page.url()).pathname.split('/').pop()}-${project.name}.png`,
      fullPage: true,
      animations: 'disabled',
    });
    if (charts > 1 || title.startsWith('investing can')) {
      await expect(card.locator('.footnote')).toHaveText(/^\s*Note: .* room for \d+\s+separate/s);
    }
    if (title.startsWith('The stock market')) {
      await expect(card).toContainText(/grew by \d+\.\d% a year/);
      await expect(card).toContainText(/doubles about every \d+ years/);
      await expect(card.getByRole('rowheader')).toHaveText(['10 years', '20 years', '30 years']);
      await expect(card.getByRole('cell').last()).toHaveText(
        /^\s*\$\d{2,3},\d{3}\s*\d+(\.\d)? times as much\s*$/,
      );
    }
  }
});

test('compares the amounts and the horizon', async ({ page }, { project }) => {
  for (const { title, last, name } of [
    {
      title: "You don't need a large amount to start",
      last: '$200 a month',
      name: 'amounts',
    },
    { title: 'Starting ten years earlier', last: '$10,000 for 30 years', name: 'horizon' },
  ]) {
    const card = await openInsight(page, title);
    await expect(card.getByRole('rowheader')).toHaveCount(3);
    await expect(card.locator('tbody td:last-child').last()).toHaveText(/^\$\d{2,3},\d{3}$/);
    await expect(card.getByRole('rowheader').last()).toContainText(last);
    const plan = card.getByRole('button', { name: last });
    await expect(plan).toHaveAttribute('aria-pressed', 'false');
    await card.screenshot({
      path: `test-results/screenshots/insights-savings-${name}-${project.name}.png`,
      animations: 'disabled',
    });
    // The spread of one plan.
    await plan.click();
    await expect(plan).toHaveAttribute('aria-pressed', 'true');
    await card.locator('app-balance-chart').screenshot({
      path: `test-results/screenshots/insights-spread-${name}-${project.name}.png`,
      animations: 'disabled',
    });
  }
});

test('changes the scale of a chart gradually', async ({ page }) => {
  const card = await openInsight(page, 'The stock market has given a high return');
  const canvas = card.locator('app-balance-chart canvas');
  const plan = card.getByRole('button', { name: 'Before inflation' });
  /** The number of different pictures after a click, until the chart stops changing. */
  const countPictures = async () =>
    plan.evaluate(
      async (button, chart) => {
        const pictures = new Set<string>();
        (button as HTMLElement).click();
        const end = performance.now() + 1000;
        while (performance.now() < end) {
          await new Promise(requestAnimationFrame);
          pictures.add((chart as HTMLCanvasElement).toDataURL());
        }
        return pictures.size;
      },
      await canvas.elementHandle(),
    );

  // At most the old and the new one.
  expect(await countPictures()).toBeLessThanOrEqual(2);
  const selected = await canvas.screenshot();
  await plan.click();
  await expect(plan).toHaveAttribute('aria-pressed', 'false');
  const all = await canvas.screenshot();

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  expect(await countPictures()).toBeGreaterThan(4);
  // The result is the same.
  expect((await canvas.screenshot()).equals(selected)).toBe(true);
  expect(await countPictures()).toBeGreaterThan(4);
  expect((await canvas.screenshot()).equals(all)).toBe(true);
});

test('compares both ways to invest $60,000', async ({ page }, { project }) => {
  const card = await openInsight(page, 'Investing all at once', 2);
  // By their final balance.
  await expect(card.getByText('The line is the $60,000 that you invested.')).toHaveCount(1);
  await expect(card.getByRole('heading')).toHaveText(['All at once', 'Spread over 5 years']);
  await card.screenshot({
    path: `test-results/screenshots/insights-timing-${project.name}.png`,
    animations: 'disabled',
  });
});

test('draws conclusions about withdrawals', async ({ page }, { project }) => {
  const card = await openInsight(page, 'Taking out a little more');
  await expect(card.getByText('plans that started in 1929–1930 and 1965–1969')).toBeVisible();
  await expect(card.getByRole('rowheader')).toHaveText(['$300', '$400', '$500', '$600']);
  const lasted = card.locator('tbody td:last-child');
  await expect(lasted.first()).toHaveText('all 30 years');
  await expect(lasted.last()).toHaveText(/^\d+ years$/);
  const chart = card.locator('app-balance-chart');
  await card.screenshot({
    path: `test-results/screenshots/insights-withdrawals-${project.name}.png`,
    animations: 'disabled',
  });
  // The spread of one plan.
  for (const amount of ['$300', '$600']) {
    const plan = chart.getByRole('button', { name: `${amount} a month` });
    await plan.click();
    await expect(plan).toHaveAttribute('aria-pressed', 'true');
    await chart.screenshot({
      path: `test-results/screenshots/insights-spread-${amount.slice(1)}-${project.name}.png`,
      animations: 'disabled',
    });
  }
});

test('explains the options', async ({ page, isMobile }, { project }) => {
  const options = [
    ['Help: Monthly amount', 'Negative: you take money out'],
    ['Help: Reinvest dividends', 'Companies pay'],
    ['Help: Adjust for inflation', 'Money buys less'],
    ['Help: What you end up with', 'only 10% did worse'],
    ['Help: Chance of a loss', 'How often you got back'],
  ];
  for (const [name, text] of options) {
    const icon = page.getByRole('button', { name });
    await (isMobile ? icon.tap() : icon.hover());
    await expect(tooltip(page, text)).toBeVisible();
    if (name === 'Help: What you end up with' || name === 'Help: Monthly amount') {
      await waitForTooltip(page);
      await page.screenshot({
        path: `test-results/screenshots/help-${name.slice(6).replaceAll(' ', '-')}-${project.name}.png`,
      });
    }

    const heading = page.getByRole('heading', { level: 1 });
    await (isMobile ? heading.tap() : heading.hover());
    await expect(tooltip(page, text)).toBeHidden();
  }
});

test('explains the chance of running out of money and the return', async ({ page, isMobile }, {
  project,
}) => {
  await page.getByRole('textbox', { name: 'Monthly amount' }).fill('-10');
  const show = async (name: string, text: string) => {
    const icon = page.getByRole('button', { name: `Help: ${name}`, exact: true });
    await (isMobile ? icon.tap() : icon.hover());
    await expect(tooltip(page, text)).toBeVisible();
    await waitForTooltip(page);
    await page.screenshot({
      path: `test-results/screenshots/help-${name.replaceAll(' ', '-')}-${project.name}.png`,
    });
  };
  await show('Chance of running out of money', "there wasn't enough money");
  await show('What you end up with', 'only 10% did worse');
  await page.getByRole('button', { name: 'Set a goal' }).click();
  await page.getByRole('button', { name: 'A return per year', exact: true }).click();
  await show('A return per year', 'The interest rate that a savings account');
});

test('links to a part of the explanation', async ({ page }, { project }) => {
  const isBelowHeader = (id: string) =>
    expect(async () => {
      const header = (await page.locator('header').boundingBox())!;
      const { y } = (await page.locator(`#${id}`).boundingBox())!;
      expect(y).toBeGreaterThanOrEqual(header.y + header.height);
      expect(y).toBeLessThan(header.y + header.height + 60);
    }).toPass({ timeout: 5000 });

  await visit(page, 'Insights');
  await page.getByRole('link', { name: 'The short-term risk is very high' }).click();
  await page.getByRole('link', { name: 'adjusted for inflation' }).click();
  await expect(page).toHaveURL(/glossary#inflation$/);
  await isBelowHeader('inflation');
  await page.screenshot({ path: `test-results/screenshots/glossary-${project.name}.png` });

  // Also when the page is opened with the link.
  await page.reload();
  await isBelowHeader('inflation');

  await visit(page, 'How it works');
  const contents = page.getByRole('navigation', { name: 'On this page' });
  await contents.getByRole('link', { name: 'The data' }).click();
  await isBelowHeader('data');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: `test-results/screenshots/guide-${project.name}.png`,
    fullPage: true,
  });
});

test('explains the privacy from the footer', async ({ page }, { project }) => {
  await page.locator('footer').getByRole('link', { name: 'Privacy' }).click();
  await expect(page.getByRole('heading', { name: 'Your privacy' })).toBeInViewport();
  await page.screenshot({
    path: `test-results/screenshots/privacy-${project.name}.png`,
    fullPage: true,
  });
});

test('explains an option with the keyboard', async ({ page }) => {
  const icon = page.getByRole('button', { name: 'Help: Adjust for inflation' });
  await page.keyboard.press('Tab');
  while (!(await icon.evaluate((element) => element === document.activeElement))) {
    await page.keyboard.press('Tab');
  }
  await expect(tooltip(page, 'Money buys less')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(tooltip(page, 'Money buys less')).toBeHidden();
});
