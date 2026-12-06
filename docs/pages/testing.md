# Testing

The demo has four layers of tests. Each catches a different kind of failure,
and you run them at different times.

| Layer             | Command             | Needs a running portal? | Time   | Catches                                                                    |
| ----------------- | ------------------- | ----------------------- | ------ | -------------------------------------------------------------------------- |
| **Unit**          | `yarn test`         | No                      | ~5 s   | Bugs in the custom scaffolder actions and backend wiring                   |
| **Content** | `yarn test:content` | No | ~15 s | Invalid YAML, broken references, docs that don't build, templates that render badly |
| **Smoke**         | `yarn demo:smoke`   | Yes                     | ~15 s  | Real ingestion, template runs, TechDocs builds, search indexing            |
| **Browser (e2e)** | `yarn test:e2e`     | Starts one if needed    | ~1 min | The demo script, clicked through in Chromium                               |

`yarn test` runs the unit **and** content tests, plus the frontend render test.

**Before a demo:** run `yarn test`, then start the portal and run `yarn demo:smoke`.

## Unit tests

`packages/backend/src/modules/localPlatform/*.test.ts`

- **`publishLocal.test.ts`**: copies the whole workspace (including dotfiles),
  replaces earlier output, creates missing directories, and rejects names that
  could escape the output directory.
- **`registerLocal.test.ts`**: registers a `file` location, outputs the
  Component ref (even when it isn't the first document), keeps non-default
  namespaces, replaces an existing registration, refuses paths outside the
  allowed directory (including `..`, same-prefix siblings, and symlinks that
  point outside), fails clearly on missing or empty files, and waits for catalog ingestion (with a timeout, and stopping
  early if the task is cancelled).
- **`index.test.ts`**: the backend modules register both actions, read
  `idpDemo.outputDir`, default it correctly, and enable `file` locations.
  Uses `startTestBackend`.

`packages/app/src/App.test.tsx` checks that the frontend app renders.

## Content tests

`packages/backend/src/demo-content/`

These treat `catalog/` and `templates/` as code. They load entities exactly as
the catalog does: they start from the `file` locations in `app-config.yaml` and
follow every `Location` target.

**Catalog (`catalog.test.ts`):**

- Every entity passes Backstage's own validation (envelope, field formats, kind schema).
- Kinds are allowed by the `catalog.rules` for the location they're loaded through.
- Every `owner`, `system`, `domain`, `providesApis`, `consumesApis`, `dependsOn`,
  `parent`, `children`, `members` and `memberOf` reference resolves, to the right kind.
- The group hierarchy is consistent, every team has members, and every user has a team.
- Every component and API is in a system, and every system is in a domain.
- No catalog YAML file is unreachable, so nothing is silently not loaded.
- The expected entity counts haven't changed by accident.
- **TechDocs:** every component has docs, `mkdocs.yml` uses `techdocs-core`, and
  every nav page exists.
- **APIs:** definitions are inline, match their declared type, and are in sync
  with the standalone spec file.

**Consistency (`consistency.test.ts`):** facts that are repeated across files
still agree, so a rename can't leave a stale name behind:

- The portal title is the same in `app-config.yaml`, the portal's
  `catalog-info.yaml`, `docs/mkdocs.yml`, the README and the home page.
- The company name matches the `organization` Group.
- `idpDemo.outputDir` is `generated/`, which is gitignored and cleared by `demo:reset`.
- The home page links to the portal's docs by its current entity name.
- Every docs page is in the nav and linked from the README, every README link
  resolves, and every command in the README's table is a real script.

**TechDocs builds (`techdocs.test.ts`):** every docs site is built with
`mkdocs build --strict`, which fails on broken nav entries and links between
pages. This needs the MkDocs virtualenv from `yarn demo:setup`, and is skipped without it.

**Templates (`templates.test.ts`):**

- Only known actions are used, in the golden-path order: generate → publish → register.
- Skeleton files only use `values.*` that `fetch:template` actually passes in.
  Nunjucks renders typos like `value.owner` as an empty string, so this catches
  them before they reach a generated repo.
- `required` fields exist, `${{ parameters.x }}` references exist, and
  `steps['id']` references point at earlier steps.
- Each template is **rendered with Backstage's real `fetch:template` action**,
  using realistic form values (`FORM_SCENARIOS`), in every scenario (for example
  with and without a database).

For each rendered template, the tests check:

| Check | Why it matters |
|---|---|
| No unrendered `${{ }}` or `{% %}` is left in any file | A typo in a skeleton shows up in the generated repo |
| The output is a valid Component (plus API and Resource), named and owned per the form | "Open in catalog" works |
| Every reference resolves against the seeded catalog | The new service shows up linked to its team and system |
| TechDocs will build | "Read the docs" works |
| Template-specific behaviour (database resource, consumed APIs, inline API spec) | Form options really change the output |

## Smoke test

`scripts/smoke-test.mjs` runs against a live instance (default
`http://localhost:7007`; override with `BACKEND_URL` and `FRONTEND_URL`). It:

1. waits for backend readiness and signs in as guest
2. checks entity counts, a resolved relation and an attached API spec
3. runs **every template** through the scaffolder API and waits for each component to appear in the catalog
4. builds TechDocs for a seeded and a generated component
5. waits for search to return both catalog and docs results
6. checks the frontend responds

Everything it creates is named `smoke-*` and removed at the end, including the
catalog entities and the `generated/` folders.

## Browser tests (Playwright)

`packages/app/e2e-tests/`

- **`portal.test.ts`**: the home page, the catalog and ownership, the system
  relations, OpenAPI and AsyncAPI rendering, TechDocs navigation, the portal's own
  docs, and search.
- **`golden-path.test.ts`**: fills in the Node.js Service form in the browser,
  runs it, follows **Open in catalog**, and checks that the new service and its
  API exist. Cleans up `e2e-*` entities afterwards.

```bash
yarn playwright install chromium   # one-off
yarn test:e2e                       # reuses a running `yarn demo`, otherwise starts one
```

Reports go to `e2e-test-report/`. Open it with `yarn playwright show-report e2e-test-report`.

## Continuous integration

`.github/workflows/ci.yaml` runs on every push and pull request:

1. type check, lint and format check (`yarn tsc`, `yarn lint:all`, `yarn prettier:check`)
2. config check (`yarn lint:config`): `app-config.yaml`, alone and with
   `app-config.production.yaml`, validated strictly against every plugin's
   config schema, including this repo's own (`packages/backend/config.d.ts`)
3. unit, content and frontend tests (`yarn test`)
4. start the portal, then run the smoke test and the browser tests
