# Architecture decisions

Short records of the choices that shape this demo: what was decided, why, and
what it costs. Each one names the production alternative, so you can tell a
deliberate shortcut from a recommendation.

| #   | Decision                                                                 | Status   |
| --- | ------------------------------------------------------------------------ | -------- |
| 1   | [Run fully locally, with no external services](#1-run-fully-locally)      | Accepted |
| 2   | [Stand in for the git host with two scaffolder actions](#2-stand-in-for-the-git-host-with-two-scaffolder-actions) | Accepted |
| 3   | [Keep the demo-only modules inside the backend package](#3-keep-the-demo-only-modules-inside-the-backend-package) | Accepted |
| 4   | [Inline API definitions](#4-inline-api-definitions)                       | Accepted |
| 5   | [Keep the portal's own docs out of the repository root](#5-keep-the-portals-own-docs-out-of-the-repository-root) | Accepted |
| 6   | [Wait for ingestion before a template finishes](#6-wait-for-ingestion-before-a-template-finishes) | Accepted |
| 7   | [Treat catalog and template YAML as tested code](#7-treat-catalog-and-template-yaml-as-tested-code) | Accepted |
| 8   | [Use the new frontend and backend systems](#8-use-the-new-frontend-and-backend-systems) | Accepted |

## 1. Run fully locally

**Context.** The demo has to work on a laptop in a meeting room: no GitHub
token, Docker, cloud account or reliable network.

**Decision.** Use an in-memory SQLite database, guest sign-in, the allow-all
permission policy, catalog `file` locations, TechDocs `runIn: local` with MkDocs
from a Python virtualenv, and in-memory Lunr search.

**Consequences.** `yarn install && yarn demo:setup && yarn demo` is the whole setup, and every
restart is a clean slate. Nothing is persisted, and none of these choices is
suitable for production. The [architecture page](architecture.md#demo-only-choices-and-their-production-equivalents)
lists the production equivalent of each.

## 2. Stand in for the git host with two scaffolder actions

**Context.** A real golden path ends with `publish:github` and
`catalog:register`, which both need a git host (decision 1 rules that out).

**Decision.** Add `idp:publish:local`, which copies the generated repository to
`generated/<name>/`, and `idp:catalog:register-local`, which registers its
`catalog-info.yaml` as a `file` location. They take the same place in a
template's steps as the actions they replace.

**Consequences.** The full create → register → browse loop runs offline, and
the generated code can be opened on disk. Because `file` locations can read any
path the backend can, `register-local` only accepts files inside the output
directory, checked after resolving symlinks, and names must be kebab-case.
Switching to GitHub means changing three template steps and removing two lines
from `packages/backend/src/index.ts`.

## 3. Keep the demo-only modules inside the backend package

**Context.** Backstage convention is to ship backend modules as their own
packages under `plugins/`, one module per package (for example
`plugin-scaffolder-backend-module-local-platform`). That makes them reusable
and independently versioned.

**Decision.** Keep both modules in `packages/backend/src/modules/localPlatform/`.

**Consequences.** Everything demo-specific is in one folder that's easy to
find, read and delete, and nothing is published or reused. If these actions
were ever wanted elsewhere, they would move to two packages under `plugins/`
(one for the catalog module, one for the scaffolder module). The code already
uses only public extension points, so that move needs no code changes.

## 4. Inline API definitions

**Context.** The usual way to attach a spec is
`definition: { $text: ./openapi.yaml }`. Placeholders like `$text` resolve
through URL readers, which don't handle paths relative to `file` locations.

**Decision.** Inline each spec in `catalog-info.yaml` as a `definition: |`
block, and keep the standalone `openapi.yaml` / `asyncapi.yaml` next to it.

**Consequences.** The API pages render without a URL reader. The spec now
exists twice, so a content test fails if the inline copy and the file drift
apart. With `url` locations in production, use `$text` and keep one copy.

## 5. Keep the portal's own docs out of the repository root

**Context.** The portal registers itself in its own catalog, with TechDocs.
TechDocs checks every file in the docs directory and rejects symlinks that
point outside it. The repository root holds `node_modules` and `.venv`, which
are full of such symlinks.

**Decision.** Put the portal's docs in `docs/`, with `docs/mkdocs.yml` and
`docs_dir: pages`, and point `backstage.io/techdocs-ref` at `dir:./docs`.

**Consequences.** The docs build, and they're readable both on GitHub and in
the portal. A content test fails if any docs directory is the repository root
or contains a symlink that escapes it.

## 6. Wait for ingestion before a template finishes

**Context.** The catalog ingests new locations asynchronously. Clicking
**Open in catalog** straight after a template ran showed "Entity not found"
for a few seconds, which the browser tests caught.

**Decision.** `register-local` polls the catalog until the new entity exists,
for up to 30 seconds. If it times out, the step still succeeds and logs a
warning, and it stops early if the task is cancelled.

**Consequences.** The link works as soon as the template finishes, at the
cost of a step that takes a couple of seconds. The real `catalog:register`
action doesn't wait, so in production the portal's normal refresh hides the gap.

## 7. Treat catalog and template YAML as tested code

**Context.** Most of this demo is YAML and Markdown. A typo there doesn't fail
a build; it shows up as a missing owner, an empty field or a dead link in
front of an audience.

**Decision.** Test the content with the same validators Backstage uses: load
entities the way the catalog does, render every template with the real
`fetch:template` action, build every docs site with `mkdocs --strict`, validate
config against the plugins' schemas, and check that repeated facts (titles,
names, links) agree. See [Testing](testing.md).

**Consequences.** Content mistakes fail `yarn test` in seconds. Adding a
service or template sometimes means updating an expected count in
`catalog.test.ts` or a form scenario in `templates.test.ts`, which is intentional.

## 8. Use the new frontend and backend systems

**Context.** Backstage has a newer extension-based frontend system and backend
system alongside the legacy ones. New projects default to them.

**Decision.** Use the new frontend system (`packages: all`, plugins discovered
from dependencies) and the new backend system (`createBackend`, backend
modules, extension points).

**Consequences.** The app needs almost no wiring code: plugins are added as
dependencies and configured in `app-config.yaml`. Some older community plugins
that only support the legacy frontend would need a compatibility wrapper.
