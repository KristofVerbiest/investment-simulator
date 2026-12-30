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

test('explains the options', async ({ page, isMobile }) => {
  const options = [
    ['Help: Reinvest dividends', 'Companies pay'],
    ['Help: Adjust for inflation', 'Money buys less'],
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
