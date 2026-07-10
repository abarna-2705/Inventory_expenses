/* eslint-disable testing-library/prefer-screen-queries */
const { test, expect } = require('@playwright/test');

const FRONTEND_URL = process.env.FRONTEND_URL || 'http://127.0.0.1:3000';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@company.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';

test.setTimeout(60000);

// Smoke test that signs in through the UI and confirms seeded supplier data renders.
test('supplier management renders seeded supplier row', async ({ page }) => {
  await page.route('**/api/dashboard/**', (route) => {
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: {} }),
    });
  });

  await page.goto(`${FRONTEND_URL}/login`, { waitUntil: 'domcontentloaded' });

  await page.getByLabel('Email Address').fill(ADMIN_EMAIL);
  await page.getByLabel('Password').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Sign In' }).click();

  await page.waitForURL('**/dashboard', { timeout: 15000 });

  await page.getByRole('button', { name: 'Suppliers' }).click();
  await page.waitForURL('**/suppliers', { timeout: 15000 });

  await expect(page.getByRole('heading', { name: 'Supplier Management' })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Alpha Supplies' })).toBeVisible({ timeout: 15000 });
});
