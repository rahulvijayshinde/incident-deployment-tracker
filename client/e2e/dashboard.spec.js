import { expect, test } from '@playwright/test';

test('registers, creates linked incident and deployment, then restores them after reload', async ({ page }) => {
  const marker = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const email = `tracker-${marker}@example.com`;
  const incidentTitle = `E2E incident ${marker}`;
  const serviceName = `e2e-service-${marker}`;

  page.on('pageerror', (error) => console.error(error.stack || error.message));
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  let token;
  try {
    const toggleRegister = page.locator('button.link-button', { hasText: 'Create account' });
    await toggleRegister.click();

    await page.getByLabel('Name').fill('E2E Tracker User');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill('E2e-test-password-2026');

    const authForm = page.locator('form');
    await authForm.locator('button[type="submit"]').click();
    await expect(page.getByRole('heading', { name: 'Incident tracker' })).toBeVisible();
    token = await page.evaluate(() => localStorage.getItem('authToken'));

    await page.getByRole('button', { name: 'New incident' }).click();
    await page.getByLabel('Title').fill(incidentTitle);
    await page.getByLabel('Affected service').fill(serviceName);
    await page.getByLabel('Description').fill(`Persistent test record ${marker}`);
    await page.getByRole('button', { name: 'Create incident' }).click();
    await expect(page.getByRole('heading', { name: incidentTitle })).toBeVisible();

    await page.getByRole('button', { name: 'New deployment' }).click();
    const deploymentDialog = page.getByRole('dialog');
    await deploymentDialog.getByLabel('Service').fill(serviceName);
    await deploymentDialog.getByLabel('Version').fill(`e2e-${marker}`);
    await deploymentDialog.getByLabel('Environment').fill('staging');
    await deploymentDialog.getByLabel('Related incident').selectOption({ label: incidentTitle });
    await deploymentDialog.getByRole('button', { name: 'Create deployment' }).click();
    await expect(page.getByRole('heading', { name: new RegExp(serviceName) })).toBeVisible();
    await expect(page.getByText(incidentTitle)).toBeVisible();

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'Incident tracker' })).toBeVisible();
    await expect(page.getByRole('heading', { name: incidentTitle })).toBeVisible();
    await expect(page.getByRole('heading', { name: new RegExp(serviceName) })).toBeVisible();
  } finally {
    token ||= await page.evaluate(() => localStorage.getItem('authToken')).catch(() => null);
    if (token) {
      const cleanup = await page.request.post('http://localhost:5000/api/__e2e/cleanup', {
        headers: { authorization: `Bearer ${token}` }
      });
      expect(cleanup.status()).toBe(200);
    }
  }
});