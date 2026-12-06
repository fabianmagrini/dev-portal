# Demo script

A walkthrough of about 10 minutes. Each step has a **do** (what to click) and a
**say** (the point it makes). The browser tests in `packages/app/e2e-tests`
follow the same path, so if they pass, this script works.

## Before you start

- [ ] `yarn demo` is running, and http://localhost:3000 shows the sign-in page.
- [ ] `yarn demo:reset` has been run if you've demoed before. The catalog resets on restart anyway.
- [ ] Optional: open a couple of Docs pages beforehand, so the first build (a few seconds) doesn't happen live.
- [ ] Optional: run `yarn demo:smoke` to check everything end to end (about 15 seconds).

## 1. The problem

**Do:** sign in as **Guest**, which lands you on the home page.

**Say:** "Where does a developer go to find out who owns a service, how to start
a new one, or where its runbook is? Usually it's Slack and tribal knowledge.
This portal is the front door instead."

## 2. Software Catalog: who owns what

**Do:**

1. Open **Catalog**. Point out the filters (kind, type, owner, lifecycle, tags).
   Switch **Owned** to see what _your_ team (Storefront) owns.
2. Change **Kind** to _System_ and open **Checkout**. Show the owner and domain,
   the components and resources it contains, and scroll to the **Relations** graph.
3. Open **Payments Service**. Show the owner, lifecycle, tags, the **Links**
   (dashboard, runbook) and the provided and consumed APIs.
4. Open the owner, **Checkout & Payments Team**: its members and everything it owns.

**Say:** "Every piece of software has an owning _team_, belongs to a _system_,
and declares its APIs and dependencies. This is the map you need during an
incident or a reorg, and it lives in YAML next to the code, so it stays current."

**Optional:** the **Catalog Graph** page (sidebar) or the _Checkout graph_
shortcut on the home page shows the whole web of relationships.

## 3. APIs: contracts you can discover

**Do:** open **APIs**, then **Payments API**, then the **Documentation** tab. Expand an endpoint.
Then open **Order Events** to show an AsyncAPI (Kafka) spec in the same place.

**Say:** "API specs are first-class. You can see who provides an API and who
consumes it, which tells you who to talk to before making a breaking change."

## 4. TechDocs: docs next to the code

**Do:** on **Checkout Service**, open **TechDocs**, then **Runbook**. Then open the
**Platform Handbook** from the home page.

**Say:** "These are Markdown files in each repository, built and rendered here.
Engineers write docs in the same pull request as the code, and everyone reads
them in one place, searchable."

## 5. Golden path: the "wow" moment

**Do:**

1. Open **Create** and choose **Node.js Service**.
2. Name it `wishlist-service`, add a description, pick **Storefront Team** and
   the **Storefront** system. On the next page tick **Needs a database**.
3. Click **Create** and watch _Generate → Publish repository → Register in catalog_.
4. Click **Open in catalog**. The new service already has an owner, a system,
   an API, a database resource and docs.
5. Click **TechDocs** (or the **Read the docs** link) to show the docs working from day one.
6. Optional: show the generated code in `generated/wishlist-service/` (Dockerfile,
   CI workflow, OpenAPI spec, `catalog-info.yaml`).

**Say:** "From idea to a catalogued, documented, owned service in about 30
seconds, instead of two weeks of tickets and copy-paste. And because it came
from the golden path, it's consistent with every other service."

!!! note "What's simulated"
    In this demo, _Publish repository_ writes to a local folder instead of creating
    a GitHub repo. Everything else (rendering, catalog registration, TechDocs) is
    standard Backstage. See [Architecture](architecture.md#running-templates-without-github).

## 6. Search: one box for everything

**Do:** type _payments_ or _checkout_ into the search bar.

**Say:** "Catalog entities and documentation pages, in one search."

Components created in step 5 appear in search within about 2 minutes, after the next re-index.

## Likely questions

| Question                                     | Answer                                                                                                                                     |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| _How does data get into the catalog?_        | Each repo has a `catalog-info.yaml`. Backstage discovers it from GitHub/GitLab orgs, or you register it. See `catalog/`.                   |
| _Do teams have to adopt everything at once?_ | No. Start with the catalog (ownership), then docs, then golden paths.                                                                      |
| _What about Kubernetes, CI status, cost…?_   | Those are plugins. The catalog is the backbone they attach to.                                                                             |
| _Is it secure?_                              | This demo uses guest sign-in and allow-all permissions. A real deployment uses SSO (GitHub, Okta, Entra ID…) and the permission framework. |
