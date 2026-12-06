# Golden paths

A *golden path* is the supported, opinionated way to build a particular kind of software.
You're free to go off-path, but on-path you get support, security patches and upgrades for free.

| Template | Use it for | You get |
|---|---|---|
| **Node.js Service** | Backend REST services | Express + TypeScript, OpenAPI spec, Dockerfile, CI, TechDocs |
| **React Web App** | Customer or internal frontends | Vite + React + TypeScript, CI, TechDocs |
| **Documentation Site** | Team handbooks, ADRs, guides | MkDocs site rendered in TechDocs |

## What every template does

1. Scaffolds a repository from the template skeleton.
2. Fills in names, owner and system from the form.
3. Registers the new component in the **Software Catalog** with the right ownership.
4. Publishes docs to **TechDocs** so they're searchable from day one.
