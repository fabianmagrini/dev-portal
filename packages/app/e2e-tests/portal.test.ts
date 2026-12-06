/*
 * Browser tests that follow the demo script (docs/demo-script.md):
 * home page → catalog → system relations → APIs → TechDocs → search.
 */
import { test, expect } from '@playwright/test';
import { signIn } from './helpers';

test.beforeEach(async ({ page }) => {
  await signIn(page);
});

test('home page welcomes you to the Vandelay portal with platform shortcuts', async ({
  page,
}) => {
  await expect(
    page.getByRole('heading', {
      name: /Welcome to the Vandelay Developer Portal/,
    }),
  ).toBeVisible();
  await expect(
    page.getByPlaceholder('Search in Vandelay Developer Portal'),
  ).toBeVisible();

  const nav = page.getByRole('navigation', { name: 'sidebar nav' });
  for (const item of ['Catalog', 'Create', 'APIs', 'Docs']) {
    await expect(
      nav.getByRole('link', { name: item, exact: true }),
    ).toBeVisible();
  }
});

test('catalog lists the Vandelay services and shows ownership', async ({
  page,
}) => {
  await page.goto('/catalog');
  await expect(
    page.getByRole('link', { name: 'Checkout Service' }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Payments Service' }),
  ).toBeVisible();

  await page.getByRole('link', { name: 'Checkout Service' }).click();
  await expect(
    page.getByRole('heading', { name: 'Checkout Service', level: 2 }),
  ).toBeVisible();
  await expect(
    page.getByText('Checkout & Payments Team').first(),
  ).toBeVisible();
  // Provided and consumed APIs are linked from the component.
  await expect(page.getByRole('link', { name: 'Order Events' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Payments API' })).toBeVisible();
});

test('a system page shows its components, resources and relations graph', async ({
  page,
}) => {
  await page.goto('/catalog/default/system/checkout');
  await expect(
    page.getByRole('heading', { name: 'Checkout', exact: true, level: 2 }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Payments Service' }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Orders DB (PostgreSQL)' }),
  ).toBeVisible();
  await expect(page.getByText('Relations', { exact: true })).toBeVisible();
});

test('API page renders the OpenAPI definition', async ({ page }) => {
  await page.goto('/api-docs');
  await page.getByRole('link', { name: 'Payments API' }).click();
  await expect(
    page.getByRole('heading', { name: 'Payments API', level: 2 }),
  ).toBeVisible();
  // The definition lives under the entity's Documentation menu.
  await page.goto('/catalog/default/api/payments-api/definition');
  await expect(page.getByRole('tab', { name: 'OpenAPI' })).toBeVisible();
  await expect(
    page.getByText('Authorise, capture and refund payments.').first(),
  ).toBeVisible();
  await expect(page.getByText('/payments/{id}')).toBeVisible();
});

test('API page renders the AsyncAPI definition for Kafka events', async ({
  page,
}) => {
  await page.goto('/catalog/default/api/order-events/definition');
  await expect(page.getByText('orders.placed').first()).toBeVisible();
});

test('TechDocs renders a component’s docs with navigation', async ({
  page,
}) => {
  // First view triggers a docs build, which can take a few seconds.
  await page.goto('/docs/default/component/checkout-service');
  await expect(
    page
      .getByText(
        'Orchestrates checkout - prices the cart, takes payment and emits order events.',
      )
      .first(),
  ).toBeVisible({ timeout: 60_000 });
  await page.getByRole('link', { name: 'Runbook' }).first().click();
  await expect(
    page.getByRole('heading', { name: 'Runbook' }).first(),
  ).toBeVisible();
});

test('the portal documents itself', async ({ page }) => {
  await page.goto('/docs/default/component/dev-portal');
  await expect(
    page.getByRole('heading', { name: 'Vandelay Developer Portal' }).first(),
  ).toBeVisible({ timeout: 60_000 });
});

test('search finds catalog entities', async ({ page }) => {
  await page.goto('/search?query=payments');
  await expect(
    page.getByRole('link', { name: /Payments Service/ }).first(),
  ).toBeVisible({
    timeout: 30_000,
  });
});
