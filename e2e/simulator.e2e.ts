import { expect, Page, test } from '@playwright/test';

/** Found by its text, because the previous tooltip may still be fading out. */
const tooltip = (page: Page, text: string) =>
  page.locator('.help-tooltip').filter({ hasText: text });

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  // The simulator starts without any simulations.
  await page.getByRole('button', { name: 'Start a simulation' }).click();
  await expect(page.locator('app-chart canvas, app-chart svg').first()).toBeVisible();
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

test('simulates withdrawals', async ({ page }, { project }) => {
  await page.getByRole('textbox', { name: 'Starting amount' }).fill('100000');
  await page.getByRole('textbox', { name: 'Monthly savings' }).fill('-1000');
  await expect(
    page.getByRole('columnheader', { name: 'Chance of running out of money' }),
  ).toBeVisible();
  await expect(page.getByRole('rowheader', { name: '$100,000 − $1,000 a month' })).toBeVisible();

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

  for (const tab of ['Balance over time', 'Final balance', 'Returns']) {
    await page.getByRole('tab', { name: tab }).click();
    await expect(page.locator('app-chart canvas, app-chart svg').first()).toBeVisible();
    await page.screenshot({
      path: `test-results/screenshots/withdrawals-${tab.replaceAll(' ', '-')}-${project.name}.png`,
      fullPage: true,
      animations: 'disabled',
    });
  }
});

test('draws conclusions about withdrawals', async ({ page }, { project }) => {
  await page.getByRole('link', { name: 'Insights' }).click();
  const heading = page.getByRole('heading', { name: '6. Taking out a little more' });
  await expect(heading).toBeVisible();
  // It's only calculated when the user gets there.
  await expect(page.locator('app-balance-chart')).toHaveCount(0);
  await heading.scrollIntoViewIfNeeded();
  await expect(page.getByText('plans that started in 1929–1930 and 1965–1969')).toBeVisible();
  await page.getByText('This website is for educational purposes only').scrollIntoViewIfNeeded();
  await expect(page.locator('app-balance-chart canvas')).toBeVisible();
  // The line in the first histogram is at the median.
  await expect(page.locator('app-histogram-chart').first()).toContainText(
    /50% of the simulations returned less than [\d.]+% a year, 50% returned/,
  );
  // Every conclusion has its own card.
  await expect(page.locator('.card')).toHaveCount(6);
  // The text of the warning is as large as the text around it.
  await expect(page.locator('.prose .notice')).toHaveCSS('font-size', '16px');
  await page.screenshot({
    path: `test-results/screenshots/insights-${project.name}.png`,
    fullPage: true,
    animations: 'disabled',
  });
  await expect(page.getByRole('rowheader')).toHaveText(['$300', '$400', '$500', '$600']);
  // The spread shows the risk of a plan.
  const chart = page.locator('app-balance-chart');
  for (const amount of ['$300', '$600']) {
    const plan = chart.getByRole('button', { name: `−${amount} a month` });
    await plan.click();
    await expect(plan).toHaveAttribute('aria-pressed', 'true');
    await chart.screenshot({
      path: `test-results/screenshots/insights-spread-${amount.slice(1)}-${project.name}.png`,
      animations: 'disabled',
    });
  }
});

test('explains the options', async ({ page, isMobile }) => {
  const options = [
    ['Help: Monthly savings', 'The amount that you add'],
    ['Help: Reinvest dividends', 'Companies pay'],
    ['Help: Adjust for inflation', 'Money buys less'],
    ['Help: Chance of a loss', 'How often you got back'],
  ];
  for (const [name, text] of options) {
    const icon = page.getByRole('button', { name });
    await (isMobile ? icon.tap() : icon.hover());
    await expect(tooltip(page, text)).toBeVisible();

    const heading = page.getByRole('heading', { level: 1 });
    await (isMobile ? heading.tap() : heading.hover());
    await expect(tooltip(page, text)).toBeHidden();
  }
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
