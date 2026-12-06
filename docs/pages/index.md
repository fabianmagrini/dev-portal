# Vandelay Developer Portal

This portal is a self-contained [Backstage](https://backstage.io) demo of an
**internal developer platform (IDP)** for _Vandelay Industries_, a fictional
e-commerce company. Everything runs on a laptop: no GitHub token, Docker or
cloud account needed.

You're reading the portal's own documentation, rendered by the TechDocs feature
it demonstrates. The source is `docs/pages/` in the repository.

## What it demonstrates

| Capability             | In the demo                                                                                                           |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------- |
| **Software Catalog**   | 2 domains, 4 systems, 9 components, 6 APIs, 4 resources, 6 groups and 8 users, linked by ownership and dependencies   |
| **Software Templates** | 3 golden paths (Node.js Service, React Web App, Documentation Site) that generate code and register it in the catalog |
| **TechDocs**           | Docs-as-code for every component, plus a Platform Handbook                                                            |
| **API docs**           | OpenAPI and AsyncAPI specs rendered in the portal, with provider and consumer relationships                           |
| **Search**             | One search box across catalog entities and documentation                                                              |

## Where to go next

- **[Demo script](demo-script.md)**: a 10-minute walkthrough with talking points.
- **[Architecture](architecture.md)**: how the pieces fit together, and what's demo-only.
- **[Customising](customising.md)**: add services, teams and templates, rebrand, or connect GitHub.
- **[Testing](testing.md)**: unit, content, smoke and browser tests, and when to run each.
- **[Troubleshooting](troubleshooting.md)**: common problems and fixes.

## Quick start

```bash
nvm use            # Node 24, from .nvmrc
corepack enable    # provides Yarn
yarn install       # needed before any yarn script
yarn demo:setup    # one-off: node deps + MkDocs virtualenv
yarn demo          # http://localhost:3000, sign in as Guest
```
