#!/usr/bin/env node
/*
 * Smoke test for a running demo (`yarn demo` in another terminal, then `yarn demo:smoke`).
 *
 * Checks the things that unit tests can't, against the real backend:
 *   1. the catalog ingested the seeded entities (and API specs are attached)
 *   2. every golden-path template runs end to end and its component lands in the catalog
 *   3. TechDocs builds for a seeded component and for a freshly generated one
 *   4. search returns both catalog entities and docs pages
 *   5. the frontend is being served
 *
 * Anything it creates is named `smoke-*` and removed again at the end.
 *
 * Environment:
 *   BACKEND_URL   default http://localhost:7007
 *   FRONTEND_URL  default http://localhost:3000 (set to "" to skip the frontend check)
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BACKEND = process.env.BACKEND_URL ?? 'http://localhost:7007';
const FRONTEND = process.env.FRONTEND_URL ?? 'http://localhost:3000';
const REPO_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);
const GENERATED = path.join(REPO_ROOT, 'generated');

const sleep = ms => new Promise(r => setTimeout(r, ms));
let token;
let failures = 0;
const cleanup = [];

async function api(pathname, init = {}) {
  const res = await fetch(`${BACKEND}${pathname}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
      ...init.headers,
    },
  });
  if (!res.ok) {
    throw new Error(
      `${init.method ?? 'GET'} ${pathname} → ${res.status} ${await res.text()}`,
    );
  }
  const type = res.headers.get('content-type') ?? '';
  return type.includes('json') ? res.json() : res.text();
}

/** Polls `fn` until it returns a truthy value or `timeoutMs` elapses. */
async function until(what, fn, timeoutMs = 30_000, intervalMs = 1_000) {
  const deadline = Date.now() + timeoutMs;
  let lastError;
  while (Date.now() < deadline) {
    try {
      const value = await fn();
      if (value) return value;
    } catch (e) {
      lastError = e;
    }
    await sleep(intervalMs);
  }
  throw new Error(
    `Timed out waiting for ${what}${lastError ? `: ${lastError.message}` : ''}`,
  );
}

async function check(name, fn) {
  const started = Date.now();
  try {
    const detail = await fn();
    console.log(
      `  ✔ ${name}${detail ? ` - ${detail}` : ''} (${Date.now() - started}ms)`,
    );
  } catch (e) {
    failures++;
    console.log(`  ✘ ${name}\n      ${e.message.split('\n').join('\n      ')}`);
  }
}

async function getEntity(ref) {
  const [kind, rest] = ref.split(':');
  const [namespace, name] = rest.split('/');
  return api(`/api/catalog/entities/by-name/${kind}/${namespace}/${name}`);
}

/** Triggers a TechDocs build and resolves when it finishes (the sync endpoint streams events). */
async function buildDocs(name) {
  const body = await api(`/api/techdocs/sync/default/component/${name}`, {
    headers: { Accept: 'text/event-stream' },
  });
  if (/event: error/.test(body))
    throw new Error(`TechDocs build failed: ${body}`);
  const html = await api(
    `/api/techdocs/static/docs/default/component/${name}/index.html`,
  );
  if (!html.includes('<html')) throw new Error('index.html is not HTML');
}

async function runTemplate(templateName, values) {
  const { id } = await api('/api/scaffolder/v2/tasks', {
    method: 'POST',
    body: JSON.stringify({
      templateRef: `template:default/${templateName}`,
      values,
    }),
  });
  const task = await until(
    `${templateName} task to finish`,
    async () => {
      const t = await api(`/api/scaffolder/v2/tasks/${id}`);
      return ['completed', 'failed', 'cancelled'].includes(t.status) && t;
    },
    60_000,
  );
  if (task.status !== 'completed') {
    const events = await api(`/api/scaffolder/v2/tasks/${id}/events`);
    const messages = events
      .map(e => e.body?.message)
      .filter(Boolean)
      .slice(-5);
    throw new Error(`task ${task.status}:\n${messages.join('\n')}`);
  }
  return task;
}

async function main() {
  console.log(`Smoke testing ${BACKEND}\n`);

  await until(
    'the backend to be ready',
    async () => {
      const res = await fetch(`${BACKEND}/.backstage/health/v1/readiness`);
      return res.ok;
    },
    120_000,
  );

  const session = await api('/api/auth/guest/refresh', {
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
  });
  token = session.backstageIdentity.token;

  console.log('Catalog');
  await check('seeded entities are ingested', async () => {
    const expected = {
      Component: 9,
      API: 6,
      System: 4,
      Domain: 2,
      Resource: 4,
      Group: 6,
      Template: 3,
    };
    const counts = await until(
      'catalog ingestion',
      async () => {
        const { facets } = await api('/api/catalog/entity-facets?facet=kind');
        const c = Object.fromEntries(facets.kind.map(f => [f.value, f.count]));
        return (
          Object.entries(expected).every(([k, n]) => (c[k] ?? 0) >= n) && c
        );
      },
      60_000,
    );
    return Object.entries(expected)
      .map(([k]) => `${counts[k]} ${k}`)
      .join(', ');
  });
  await check(
    'relations are resolved (checkout-service consumes payments-api)',
    async () => {
      const e = await getEntity('component:default/checkout-service');
      const rel = e.relations.find(
        r =>
          r.type === 'consumesApi' &&
          r.targetRef === 'api:default/payments-api',
      );
      if (!rel) throw new Error('relation missing');
    },
  );
  await check('API specs are attached', async () => {
    const e = await getEntity('api:default/payments-api');
    if (!String(e.spec.definition).includes('openapi:'))
      throw new Error('definition is empty');
  });

  console.log('\nSoftware Templates');
  const runs = [
    [
      'node-service',
      {
        name: 'smoke-node-service',
        description: 'Smoke test',
        owner: 'group:default/storefront-team',
        system: 'system:default/storefront',
        port: 8080,
        lifecycle: 'experimental',
        database: true,
      },
    ],
    [
      'react-app',
      {
        name: 'smoke-react-app',
        description: 'Smoke test',
        owner: 'group:default/storefront-team',
        system: 'system:default/storefront',
        consumesApis: ['api:default/cart-api'],
      },
    ],
    [
      'docs-site',
      {
        name: 'smoke-docs-site',
        title: 'Smoke Docs',
        owner: 'group:default/platform-team',
      },
    ],
  ];
  for (const [template, values] of runs) {
    await check(`${template} runs and registers ${values.name}`, async () => {
      cleanup.push(values.name);
      await runTemplate(template, values);
      const ref = `component:default/${values.name}`;
      const entity = await until(
        `${ref} in the catalog`,
        () => getEntity(ref),
        30_000,
      );
      if (entity.spec.owner !== values.owner)
        throw new Error(`owner is ${entity.spec.owner}`);
      await fs.access(path.join(GENERATED, values.name, 'catalog-info.yaml'));
      return `owner ${entity.spec.owner}`;
    });
  }

  console.log('\nTechDocs');
  await check('builds docs for a seeded component (checkout-service)', () =>
    buildDocs('checkout-service'),
  );
  await check(
    'builds docs for a generated component (smoke-node-service)',
    () => buildDocs('smoke-node-service'),
  );

  console.log('\nSearch');
  await check(
    'returns catalog entities and docs pages for "checkout"',
    async () => {
      // The index refreshes on a schedule (see search.collators in app-config.yaml).
      const types = await until(
        'search results from catalog and techdocs',
        async () => {
          const { results } = await api('/api/search/query?term=checkout');
          const t = new Set(results.map(r => r.type));
          return t.has('software-catalog') && t.has('techdocs') && [...t];
        },
        180_000,
        5_000,
      );
      return types.join(' + ');
    },
  );

  if (FRONTEND) {
    console.log('\nFrontend');
    await check(`serves the app at ${FRONTEND}`, async () => {
      const res = await fetch(FRONTEND);
      if (!res.ok) throw new Error(`status ${res.status}`);
    });
  }
}

async function removeSmokeArtifacts() {
  if (!token) return;
  const locations = await api('/api/catalog/locations').catch(() => []);
  for (const { data } of locations) {
    if (cleanup.some(n => data.target.includes(`${path.sep}${n}${path.sep}`))) {
      await api(`/api/catalog/locations/${data.id}`, {
        method: 'DELETE',
      }).catch(() => {});
    }
  }
  // Deleting a location leaves its entities behind as orphans, so remove them too.
  const { items } = await api(
    '/api/catalog/entities/by-query?limit=1000&fields=kind,metadata.name,metadata.uid',
  ).catch(() => ({ items: [] }));
  for (const e of items.filter(i => i.metadata.name.startsWith('smoke-'))) {
    await api(`/api/catalog/entities/by-uid/${e.metadata.uid}`, {
      method: 'DELETE',
    }).catch(() => {});
  }
  for (const name of cleanup) {
    await fs.rm(path.join(GENERATED, name), { recursive: true, force: true });
  }
}

try {
  await main();
} catch (e) {
  failures++;
  console.log(`\n✘ ${e.message}`);
} finally {
  await removeSmokeArtifacts();
}

console.log(
  failures ? `\n${failures} check(s) failed` : '\nAll smoke checks passed',
);
process.exit(failures ? 1 : 0);
