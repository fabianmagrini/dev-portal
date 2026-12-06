# AGENTS.md

Guidance for AI coding agents (and humans) working in this repository. Read
this before making changes. Human-facing docs live in `README.md` and
`docs/pages/`; this file is the short, operational version.

## What this is

A self-contained [Backstage](https://backstage.io) demo of an internal
developer platform for **Vandelay Industries**, a fictional company. It runs
fully locally: no GitHub token, Docker or cloud. It showcases the Software
Catalog, Software Templates, TechDocs, and API docs + Search.

Most of the repo is **content** (catalog YAML, templates, Markdown), not code.
Content is tested like code. Treat a failing content test as a real bug.

## Environment

- Node 24 via nvm (`.nvmrc`), Yarn 4 via corepack, Python 3 for MkDocs.
- Non-interactive shells don't load nvm. Prefix commands with
  `source ~/.nvm/nvm.sh && nvm use >/dev/null && …`, or Node 22 may be picked
  up and Backstage will refuse to run.
- One-off setup: `yarn install && yarn demo:setup` (node deps + `.venv` with
  `mkdocs-techdocs-core`). Yarn 4 refuses to run any script before the first install.
- If the repo folder is moved or renamed, `.venv` breaks (absolute paths).
  Fix: `rm -rf .venv && yarn demo:setup`.

## Commands

| Task                       | Command                                      | Notes                                                |
| -------------------------- | -------------------------------------------- | ---------------------------------------------------- |
| Start the portal           | `yarn demo`                                  | Not `yarn start`: `demo` puts MkDocs on the `PATH`   |
| Type check                 | `yarn tsc`                                   |                                                      |
| Lint                       | `yarn lint:all`                              | `yarn lint` needs an `origin/main` remote            |
| Format check               | `yarn prettier:check`                        | Fix with `yarn prettier --write <files>`             |
| Config check               | `yarn lint:config`                           | Strict schema validation, dev + production config    |
| Unit + content + app tests | `CI=true yarn test`                          | `CI=true` stops Jest from entering watch mode        |
| Content tests only         | `CI=true yarn test:content`                  | Fastest loop when editing `catalog/` or `templates/` |
| One test file              | `CI=true yarn workspace backend test <path>` |                                                      |
| Smoke test                 | `yarn demo:smoke`                            | Needs a running portal                               |
| Browser tests              | `yarn test:e2e`                              | Reuses a running portal, or starts one               |
| Remove template output     | `yarn demo:reset`                            | Deletes `generated/`                                 |

Ports: frontend `3000`, backend `7007`. In dev the backend restarts itself on
code changes and the frontend hot-reloads. Catalog file changes are picked up
on the next refresh (about 2 minutes) or on restart. The database is in-memory
SQLite, so a restart resets catalog registrations.

## Definition of done

Run these, in order, and report the results honestly (including failures):

1. `yarn tsc`
2. `yarn lint:all`
3. `yarn prettier:check`
4. `yarn lint:config` (if you touched `app-config*.yaml` or `config.d.ts`)
5. `CI=true yarn test`
6. If you changed behaviour visible in the running portal (templates, actions,
   frontend, config): start it with `yarn demo`, then run `yarn demo:smoke`
   and `yarn test:e2e`.

Leave no `generated/`, `smoke-*` or `e2e-*` output behind. Update the docs in
the same change as the code (see "Documentation" below).

## Repository map

```
app-config.yaml                  all dev config: branding, home page, catalog locations, TechDocs, search
app-config.production.yaml       production overrides (PostgreSQL, paths inside the image)
catalog/all.yaml                 root Location: every catalog file must be reachable from here
catalog/org/ systems/ components/<name>/   entities; each component folder is laid out like a repo
templates/all.yaml               root Location for templates
templates/<name>/template.yaml + skeleton/   golden-path templates (Nunjucks ${{ values.x }})
catalog-info.yaml + docs/        the portal's own catalog entry and TechDocs (docs/mkdocs.yml, docs/pages/)
packages/app/                    frontend (new frontend system, `app.packages: all`)
packages/app/e2e-tests/          Playwright tests of the demo script
packages/backend/src/index.ts    backend wiring, grouped by capability
packages/backend/src/modules/localPlatform/   demo-only scaffolder actions + catalog module
packages/backend/src/demo-content/            content tests (catalog, templates, TechDocs, consistency)
packages/backend/config.d.ts     config schema for idpDemo.* settings
scripts/smoke-test.mjs           end-to-end check against a running portal
generated/                       template output (gitignored)
```

## Architecture rules

- Use the **new backend system** (`createBackendModule`, extension points) and
  the **new frontend system**. Don't add legacy `createRouter`/`App.tsx` route wiring.
- Frontend plugins are discovered from `packages/app/package.json` dependencies
  (`app.packages: all`). Add a plugin by adding the dependency, then configure
  its extensions in `app-config.yaml` under `app.extensions`.
- Demo-only backend code stays in `modules/localPlatform/`. It extends
  Backstage only through public extension points; never fork or patch a plugin.
- New config keys must be declared in `packages/backend/config.d.ts` (or the
  owning plugin's schema), with a doc comment.
- Decisions with trade-offs get an entry in `docs/pages/decisions.md`
  (context, decision, consequences). Read it before reversing a past choice.

## Security boundaries (do not weaken)

- `idp:publish:local` only accepts kebab-case names (`REPO_NAME_PATTERN`).
- `idp:catalog:register-local` only registers files inside the output
  directory, checked as written **and** after resolving symlinks. Catalog
  `file` locations can read any path the backend can, so this check matters.
- Never commit secrets. `GITHUB_TOKEN` is read from the environment; `.env`
  is gitignored.
- Guest auth and the allow-all permission policy are demo-only. Don't present
  them as production patterns in docs or code comments.

## Content gotchas

- **API specs are inlined** in `catalog-info.yaml` (`definition: |`), because
  `$text` placeholders don't resolve for `file` locations. Keep the standalone
  `openapi.yaml`/`asyncapi.yaml` identical; a test enforces this.
- **Adding or removing entities**: update the expected counts in
  `demo-content/catalog.test.ts` and `scripts/smoke-test.mjs`, and add the file
  to `catalog/all.yaml` (a test fails on unreachable files).
- **Templates**: steps must follow `fetch:template` → `idp:publish:local` →
  `idp:catalog:register-local`. Skeletons may only use `values.*` passed by
  `fetch:template`. Add a scenario to `FORM_SCENARIOS` in
  `demo-content/templates.test.ts` for any new template or form option, and add
  new action ids to `KNOWN_ACTIONS`.
- **TechDocs**: every component has `backstage.io/techdocs-ref: dir:.` and a
  `mkdocs.yml` using `techdocs-core`. Never put a docs root at the repo root
  (TechDocs scans the whole directory and rejects `node_modules`/`.venv` symlinks).
- **MkDocs Markdown** (Python-Markdown): admonition and list continuation
  content needs **4-space** indentation, and nested lists render unreliably, so
  prefer flat lists or tables. `docs/pages`, `catalog` and `templates` are in
  `.prettierignore` for this reason: don't run Prettier on them.
- **Branding**: the portal title and company name appear in several files.
  `demo-content/consistency.test.ts` lists them all and fails if they disagree.
  To rename, change them together and run the tests.

## Code conventions

- TypeScript, Prettier (Backstage config), ESLint via `backstage-cli`.
- In backend source, don't use `__dirname`; use `resolvePackagePath('backend')`.
- Errors meant for template users are `InputError` from `@backstage/errors`.
- Scaffolder actions: `createTemplateAction` with zod schema functions, an
  `examples` entry, and doc comments explaining safety rules.
- Tests: Jest with `@backstage/backend-test-utils` (`createMockDirectory`,
  `startTestBackend`, `mockServices`) and
  `@backstage/plugin-scaffolder-node-test-utils` (`createMockActionContext`).
  Avoid conditional `expect` (lint rule `jest/no-conditional-expect`). For a
  security check, prove the test fails when the check is removed.
- Playwright: prefer role-based locators. Entity page titles are `heading`
  level 2. Tests that create entities use an `e2e-` prefix and clean up after themselves.

## Documentation

Update docs in the same change as the behaviour:

| You changed                      | Update                                               |
| -------------------------------- | ---------------------------------------------------- |
| Demo flow or what's on screen    | `docs/pages/demo-script.md`, e2e tests               |
| Structure, actions, wiring       | `docs/pages/architecture.md`                         |
| A trade-off or reversed decision | `docs/pages/decisions.md`                            |
| How to add or change content     | `docs/pages/customising.md`                          |
| Tests or CI                      | `docs/pages/testing.md`, `.github/workflows/ci.yaml` |
| A problem you had to work around | `docs/pages/troubleshooting.md`                      |
| Commands or layout               | `README.md` and this file                            |

New docs pages must be added to `docs/mkdocs.yml` `nav` and linked from the
README (a test checks both). `mkdocs build --strict` runs in the test suite.

## Git

- The default branch is `main`. Work on a branch; keep commits focused.
- Don't commit `generated/`, `.venv/`, `e2e-test-report/`, `dist-types/` or `.env`.
- Upgrade Backstage with `yarn backstage-cli versions:bump`, then run the full
  definition of done: Backstage releases often rename APIs.
