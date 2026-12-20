import { expect, test } from '@playwright/test';

test('registers, creates linked incident and deployment, then restores them after reload', async ({ page }) => {
  const marker = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const email = `tracker-${marker}@example.com`;
  const incidentTitle = `E2E incident ${marker}`;
  const serviceName = `e2e-service-${marker}`;

  await page.goto('/');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByLabel('Name').fill('E2E Tracker User');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('E2e-test-password-2026');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Incident tracker' })).toBeVisible();

  await page.getByRole('button', { name: 'New incident' }).click();
  await page.getByLabel('Title').fill(incidentTitle);
  await page.getByLabel('Affected service').fill(serviceName);
  await page.getByLabel('Description').fill(`Persistent test record ${marker}`);
  await page.getByRole('button', { name: 'Create incident' }).click();
  await expect(page.getByRole('heading', { name: incidentTitle })).toBeVisible();

  await page.getByRole('button', { name: 'New deployment' }).click();
  await page.getByLabel('Service').fill(serviceName);
  await page.getByLabel('Version').fill(`e2e-${marker}`);
  await page.getByLabel('Environment').fill('staging');
  await page.getByLabel('Related incident').selectOption({ label: incidentTitle });
  await page.getByRole('button', { name: 'Create deployment' }).click();
  await expect(page.getByRole('heading', { name: new RegExp(serviceName) })).toBeVisible();
  await expect(page.getByText(incidentTitle)).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Incident tracker' })).toBeVisible();
  await expect(page.getByRole('heading', { name: incidentTitle })).toBeVisible();
  await expect(page.getByRole('heading', { name: new RegExp(serviceName) })).toBeVisible();
});
