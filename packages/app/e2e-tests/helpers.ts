import { APIRequestContext, Page, expect } from '@playwright/test';

export const BACKEND_URL = process.env.BACKEND_URL ?? 'http://localhost:7007';

/** Signs in with the guest provider (the only sign-in option in the demo). */
export async function signIn(page: Page) {
  await page.goto('/');
  const enter = page.getByRole('button', { name: 'Enter' });
  await expect(enter).toBeVisible();
  await enter.click();
  // The <nav> wrapper itself has no size, so wait for one of its links instead.
  await expect(
    page
      .getByRole('navigation', { name: 'sidebar nav' })
      .getByRole('link', { name: 'Catalog', exact: true }),
  ).toBeVisible();
}

/** A guest token for calling the backend API directly (setup and cleanup). */
export async function guestToken(request: APIRequestContext): Promise<string> {
  const res = await request.get(`${BACKEND_URL}/api/auth/guest/refresh`, {
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
  });
  expect(res.ok()).toBeTruthy();
  return (await res.json()).backstageIdentity.token;
}

/**
 * Removes catalog entities (and their file locations) whose name starts with
 * `prefix`, so e2e runs don't leave anything behind in the demo.
 */
export async function deleteEntitiesByPrefix(
  request: APIRequestContext,
  prefix: string,
) {
  const headers = { Authorization: `Bearer ${await guestToken(request)}` };

  const locations = await (
    await request.get(`${BACKEND_URL}/api/catalog/locations`, { headers })
  ).json();
  for (const { data } of locations) {
    if (data.target.includes(`/${prefix}`)) {
      await request.delete(`${BACKEND_URL}/api/catalog/locations/${data.id}`, {
        headers,
      });
    }
  }

  const { items } = await (
    await request.get(
      `${BACKEND_URL}/api/catalog/entities/by-query?limit=1000&fields=metadata.name,metadata.uid`,
      { headers },
    )
  ).json();
  for (const e of items) {
    if (e.metadata.name.startsWith(prefix)) {
      await request.delete(
        `${BACKEND_URL}/api/catalog/entities/by-uid/${e.metadata.uid}`,
        { headers },
      );
    }
  }
}
