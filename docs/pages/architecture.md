# Architecture

## The big picture

```text
                    ┌───────────────────────── Browser :3000 ─────────────────────────┐
                    │  Backstage frontend (packages/app, new frontend system)         │
                    │  Home · Catalog · Create · APIs · Docs · Search · Catalog Graph │
                    └───────────────────────────────┬─────────────────────────────────┘
                                                    │ /api/*
┌────────────────────────────────── Backend :7007 (packages/backend) ──────────────────────────────────┐
│                                                                                                      │
│  catalog ◀── file locations ── catalog/all.yaml ──▶ org, systems, components (+ inlined API specs)  │
│     ▲                          templates/all.yaml ─▶ 3 golden-path templates                         │
│     │ addLocation(file)                                                                              │
│  scaffolder ── fetch:template ─▶ idp:publish:local ─▶ generated/<name>/ ─▶ idp:catalog:register-local│
│                                                                                                      │
│  techdocs ── mkdocs (from .venv, runIn: local) ─▶ local publisher ─▶ rendered docs                   │
│  search   ── Lunr (in memory) ◀── catalog + techdocs collators, every 2 min                          │
│  auth     ── guest provider          permission ── allow-all policy                                  │
│  database ── SQLite in memory (reset on restart)                                                     │
└──────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

## Repository layout

| Path                                          | What it is                                                                                                                                                                                 |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `app-config.yaml`                             | All configuration: branding, home page, catalog locations, TechDocs, search schedule                                                                                                       |
| `catalog/`                                    | The seeded Vandelay catalog. `all.yaml` is the root Location                                                                                                                               |
| `catalog/org/org.yaml`                        | Teams (Groups) and people (Users), including the `guest` user                                                                                                                              |
| `catalog/systems/`                            | Domains, Systems and Resources                                                                                                                                                             |
| `catalog/components/<name>/`                  | One folder per component, laid out like a repository: `catalog-info.yaml`, `mkdocs.yml`, `docs/` and an API spec                                                                           |
| `templates/`                                  | Golden-path templates. `all.yaml` is the root Location                                                                                                                                     |
| `templates/<name>/skeleton/`                  | Files rendered into the new "repository" (Nunjucks `${{ values.x }}`)                                                                                                                      |
| `packages/app/`                               | Frontend. `src/modules/home/homeModule.tsx` holds the welcome card                                                                                                                         |
| `packages/backend/src/index.ts`               | Backend plugin wiring                                                                                                                                                                      |
| `packages/backend/src/modules/localPlatform/` | Demo-only scaffolder actions (see below)                                                                                                                                                   |
| `packages/backend/src/demo-content/`          | Tests that validate `catalog/`, `templates/`, the docs, and facts repeated across files                                                                                                    |
| `scripts/smoke-test.mjs`                      | End-to-end check against a running instance                                                                                                                                                |
| `catalog-info.yaml`, `docs/`                  | The portal registers itself in its own catalog. Its TechDocs are `docs/mkdocs.yml` + `docs/pages/` (kept out of the repo root, which TechDocs would scan in full, `node_modules` included) |
| `generated/`                                  | Output of templates you run (gitignored)                                                                                                                                                   |

## Catalog model

```text
Domain: commerce ─┬─ System: storefront ─┬─ storefront-web (website)
                  │                      ├─ product-catalog-service ─ provides product-catalog-api ─ dependsOn catalog-db
                  │                      └─ cart-service ─ provides cart-api ─ dependsOn cart-cache
                  └─ System: checkout ───┬─ checkout-service ─ provides checkout-api + order-events
                                         ├─ payments-service ─ provides payments-api
                                         └─ notification-service ─ consumes order-events
Domain: platform ─┬─ System: identity ───── identity-service ─ provides identity-api
                  └─ System: developer-platform ─ golden-path-docs, dev-portal, event-bus
```

Ownership follows the org chart: `vandelay` → `platform-team`, `commerce-tribe`
→ (`storefront-team`, `checkout-team`, `identity-team`).

## Running templates without GitHub

A production template typically ends with:

```yaml
- action: publish:github # create the repository
- action: catalog:register # register its catalog-info.yaml by URL
```

Both need a git host. To keep the demo self-contained,
`packages/backend/src/modules/localPlatform/` provides two drop-in stand-ins:

| Action                       | Does                                                                                                | Stands in for      |
| ---------------------------- | --------------------------------------------------------------------------------------------------- | ------------------ |
| `idp:publish:local`          | Copies the rendered workspace to `generated/<name>/`, replacing any earlier run with the same name  | `publish:github`   |
| `idp:catalog:register-local` | Registers `generated/<name>/catalog-info.yaml` as a `file` location, waits until the catalog has ingested it (so **Open in catalog** works straight away), and outputs the Component's ref | `catalog:register` |

It also adds a small catalog module, `catalogModuleLocalLocations`, that lets the
catalog API accept `file` locations. Backstage only allows `url` by default.

**Safety rails:**

- `name` must be kebab-case, so it can't escape `generated/`.
- `register-local` only accepts files inside the output directory, checked
  both as written and after resolving symlinks, so a template can't register
  arbitrary files from the host.

The output directory is `idpDemo.outputDir` in `app-config.yaml`. Relative paths
resolve against `packages/backend`. The setting is declared in
`packages/backend/config.d.ts`, so Backstage validates it like any plugin's config.

## Backend wiring

`packages/backend/src/index.ts` adds plugins grouped by demo capability:
Catalog, Templates, TechDocs, Search, then platform services (sign-in and
permissions). A final group holds standard Backstage plugins that the demo
script doesn't use but the frontend ships UIs for (notifications, user
settings, Kubernetes).

The demo-only code is one folder, `packages/backend/src/modules/localPlatform/`,
with two backend modules that extend existing plugins through their extension
points. It doesn't fork or patch any Backstage plugin, so moving to a real git
host means deleting two lines from `index.ts` and changing three template steps.
Why it lives in the backend package rather than its own plugin package is
recorded in [Architecture decisions](decisions.md).

## Demo-only choices (and their production equivalents)

| Demo                                      | Why                                                              | Production                                                   |
| ----------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------ |
| Guest sign-in, allow-all permissions      | No setup                                                         | SSO provider + permission policy                             |
| SQLite in memory                          | Clean slate every restart                                        | PostgreSQL (`app-config.production.yaml`)                    |
| Catalog from `file` locations             | No git host needed                                               | GitHub/GitLab discovery providers                            |
| `idp:publish:local` / `register-local`    | No git host needed                                               | `publish:github` + `catalog:register`                        |
| API specs inlined in `definition`         | `$text` placeholders don't resolve relative to `file:` locations | `$text: ./openapi.yaml` with `url` locations                 |
| TechDocs `runIn: local` + local publisher | No Docker or cloud storage                                       | CI builds docs and publishes to S3/GCS (`builder: external`) |
| Lunr search, 2-minute re-index            | Zero infrastructure                                              | PostgreSQL or OpenSearch engine, longer schedule             |
