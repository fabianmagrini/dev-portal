/*
 * The demo's "wow" moment: create a service from the Node.js golden path in
 * the browser and land on its catalog page.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { test, expect } from '@playwright/test';
import { deleteEntitiesByPrefix, signIn } from './helpers';

const NAME = `e2e-wishlist-${Date.now().toString(36)}`;
const GENERATED = path.resolve(__dirname, '../../../generated');

test.afterAll(async ({ request }) => {
  await deleteEntitiesByPrefix(request, 'e2e-');
  await fs.rm(path.join(GENERATED, NAME), { recursive: true, force: true });
});

test('create a Node.js service from the golden path', async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page);

  await page.goto('/create');
  await expect(page.getByText('Node.js Service')).toBeVisible();
  await page.goto('/create/templates/default/node-service');

  // Page 1: About your service
  await page.getByRole('textbox', { name: 'Name' }).fill(NAME);
  await page
    .getByRole('textbox', { name: 'Description' })
    .fill('Created by the e2e test');

  await page.getByRole('textbox', { name: 'Owner' }).click();
  await page.getByRole('option', { name: /Storefront Team/ }).click();

  await page.getByRole('textbox', { name: 'System' }).click();
  await page
    .getByRole('option', { name: /Storefront/ })
    .first()
    .click();
  await page.getByRole('button', { name: 'Next' }).click();

  // Page 2: Service options - keep defaults but ask for a database
  await page.getByRole('checkbox', { name: /Needs a database/ }).check();
  await page.getByRole('button', { name: /Review|Next/ }).click();

  // Review and create
  await expect(page.getByText(NAME).first()).toBeVisible();
  await page.getByRole('button', { name: 'Create' }).click();

  // The task runs generate → publish → register; then links appear.
  const openInCatalog = page.getByRole('link', { name: /Open in catalog/i });
  await expect(openInCatalog).toBeVisible({ timeout: 60_000 });
  await openInCatalog.click();

  await expect(page.getByRole('heading', { name: NAME, level: 2 })).toBeVisible(
    {
      timeout: 30_000,
    },
  );
  await expect(page.getByText('Storefront Team').first()).toBeVisible();
  await expect(page.getByRole('link', { name: `${NAME}-api` })).toBeVisible();

  // The "repository" really was generated on disk.
  await fs.access(path.join(GENERATED, NAME, 'Dockerfile'));
});
