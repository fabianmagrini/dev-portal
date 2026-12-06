# Vandelay Developer Portal: a Backstage IDP demo

A self-contained [Backstage](https://backstage.io) demo of an internal developer
platform for **Vandelay Industries**, a fictional e-commerce company. It runs
entirely on your laptop: no GitHub token, Docker or cloud accounts.

| Capability             | What's in the demo                                                                                                    |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------- |
| **Software Catalog**   | 2 domains, 4 systems, 9 components, 6 APIs, 4 resources, 6 groups and 8 users, linked by ownership and dependencies   |
| **Software Templates** | 3 golden paths (Node.js Service, React Web App, Documentation Site) that generate code and register it in the catalog |
| **TechDocs**           | Docs-as-code for every component (overview, architecture, runbook), plus a Platform Handbook                          |
| **API docs + Search**  | OpenAPI and AsyncAPI specs rendered in the portal, with one search across the catalog and docs                        |

## Quick start

Prerequisites: **Node.js 24** (via `nvm`), **Python 3**, and **Yarn** via corepack.

```bash
nvm use            # Node 24, from .nvmrc
corepack enable
yarn install       # Yarn won't run package scripts before the first install
yarn demo:setup    # one-off: node deps + MkDocs virtualenv for TechDocs
yarn demo          # frontend http://localhost:3000, backend :7007
```

Sign in as **Guest**. Then follow the **[demo script](docs/pages/demo-script.md)**.

| Command               | What it does                                                                              |
| --------------------- | ----------------------------------------------------------------------------------------- |
| `yarn demo`           | Start the portal. Use this rather than `yarn start`, because it puts MkDocs on the `PATH` |
| `yarn demo:reset`     | Delete the output of templates you've run (`generated/`)                                  |
| `yarn demo:smoke`     | Check a running portal end to end (~15 s)                                                 |
| `yarn test`           | Unit, content and frontend tests (no portal needed)                                       |
| `yarn test:content`   | Validate `catalog/` and `templates/` only                                                 |
| `yarn test:e2e`       | Browser tests of the demo script (Playwright)                                             |
| `yarn tsc`            | Type check                                                                                |
| `yarn lint:config`    | Validate `app-config*.yaml` against the config schemas                                    |
| `yarn lint:all`       | Lint every package                                                                        |
| `yarn prettier:check` | Check formatting                                                                          |

## Documentation

The docs are also rendered inside the portal: open **Docs → Vandelay Developer Portal**.

- **[Demo script](docs/pages/demo-script.md)**: a 10-minute walkthrough with talking points and likely questions
- **[Architecture](docs/pages/architecture.md)**: how it fits together, the catalog model, and what's demo-only
- **[Architecture decisions](docs/pages/decisions.md)**: why it's built this way, and the trade-offs
- **[Customising](docs/pages/customising.md)**: add services, teams and templates, rebrand, or connect GitHub
- **[Testing](docs/pages/testing.md)**: the four test layers and when to run them
- **[Troubleshooting](docs/pages/troubleshooting.md)**: common problems and fixes

## Development

Clone, run `yarn install && yarn demo:setup`, then work on a branch off `main`. Changes to
catalog YAML, templates and docs are tested like code, so run the content tests
as you go (`CI=true yarn test:content`, a few seconds).

**Before you call a change done:**

```bash
yarn tsc && yarn lint:all && yarn prettier:check && yarn lint:config
CI=true yarn test                 # unit, content, TechDocs builds, frontend
yarn demo                         # in another terminal, if the change shows up in the portal
yarn demo:smoke && yarn test:e2e
```

CI (`.github/workflows/ci.yaml`) runs the same steps on every push and pull request.

**Principles the codebase follows:**

- **Standard Backstage first.** The new frontend and backend systems, public
  extension points, and no forked plugins. Demo-only code is confined to
  `packages/backend/src/modules/localPlatform/`.
- **Content is code.** Catalog entities, templates and docs are validated with
  Backstage's own validators, rendered with the real template engine, and built
  with `mkdocs --strict`.
- **Safety rails stay on.** The local scaffolder actions refuse names and paths
  that could escape `generated/`, and each rule has a test that fails without it.
- **Docs change with the code.** Each kind of change has a home in `docs/pages/`
  (see the table in [AGENTS.md](AGENTS.md#documentation)), and decisions with
  trade-offs are recorded in [Architecture decisions](docs/pages/decisions.md).

### Working with AI coding agents

[`AGENTS.md`](AGENTS.md) is the operating manual for coding agents (Claude Code,
Codex, Cursor, Copilot and others that read it). `CLAUDE.md` just imports it, so
there is one source of truth. It covers environment quirks, the commands and
definition of done, architecture and security rules, and the content gotchas
that tests enforce.

Tips that work well here:

- **Ask for a plan first** on anything bigger than one file, and point the
  agent at the relevant doc page (for example "follow docs/pages/customising.md
  to add a wishlist-service").
- **Let the tests be the reviewer.** Agents should run the definition of done
  and paste real output. The content tests catch most mistakes an agent makes
  in YAML, such as a misspelled owner, an unreachable file, or a template
  variable typo.
- **Keep the agent file current.** When you or an agent hit a new trap, add it
  to `AGENTS.md` (and `docs/pages/troubleshooting.md` if people can hit it too).
- **Review security-relevant diffs yourself**, especially anything touching
  `modules/localPlatform/`, auth, permissions or catalog location rules.

## Repository layout

```
catalog/                         seeded catalog (root: catalog/all.yaml)
  org/  systems/  components/<name>/{catalog-info.yaml,mkdocs.yml,docs/,openapi.yaml}
templates/                       golden-path templates (root: templates/all.yaml)
  node-service/  react-app/  docs-site/
packages/app/                    frontend (welcome card: src/modules/home/homeModule.tsx)
packages/app/e2e-tests/          Playwright browser tests
packages/backend/config.d.ts     config schema for the idpDemo.* settings
AGENTS.md                        guide for AI coding agents (CLAUDE.md imports it)
packages/backend/src/
  index.ts                       backend plugin wiring, grouped by capability
  modules/localPlatform/         demo-only scaffolder actions + unit tests
  demo-content/                  tests for catalog/, templates/, docs and consistency
scripts/smoke-test.mjs           end-to-end check against a running portal
docs/                            this documentation (TechDocs: docs/mkdocs.yml)
generated/                       output of templates you run (gitignored)
```

## How templates run without GitHub

Real platforms publish to a git host (`publish:github`) and register the repo URL
(`catalog:register`). Here, two small custom actions stand in for them:
`idp:publish:local` writes to `generated/<name>/`, and `idp:catalog:register-local`
registers that folder's `catalog-info.yaml`. Everything else is standard Backstage.
For details, and how to switch to GitHub, see [Architecture](docs/pages/architecture.md#running-templates-without-github)
and [Customising](docs/pages/customising.md#connect-to-github-for-real).
