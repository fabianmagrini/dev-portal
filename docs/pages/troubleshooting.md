# Troubleshooting

Backend logs are in the terminal running `yarn demo`. Most catalog problems show
up there as `catalog warn` lines naming the entity and file.

## Setup

**"Node version 22 is not a supported LTS version"**
: Backstage needs Node 24 (or 26). Run `nvm install 24 && nvm use`. The repo's `.nvmrc` pins it.

**`yarn: command not found`**
: Run `corepack enable`. The repo pins its Yarn version in `package.json`.

**`Couldn't find the node_modules state file` from `yarn demo:setup`**
: Yarn 4 won't run package scripts before the first install. Run `yarn install`, then `yarn demo:setup`.

**Port 3000 or 7007 already in use**
: Another Backstage is running. Stop it with `lsof -ti tcp:3000 -ti tcp:7007 | xargs kill`.

## Catalog

**An entity is missing**
: Run `yarn test:content`. It reports unreachable files, invalid entities and
broken references, with file names. Also check the backend log for `catalog warn`.

**"Placeholder $text could not form a URL"**
: An API entity uses `$text: ./openapi.yaml`. These don't resolve for `file:`
locations, so inline the spec into `definition: |` instead.

**Edits to `catalog/` don't show up**
: File locations refresh roughly every 2 minutes. Restart `yarn demo` to apply them at once.

## Templates

**"Registered locations must be of an allowed type"**
: `catalogModuleLocalLocations` isn't loaded. Check that `packages/backend/src/index.ts` adds it.

**"catalogInfoPath must be inside …"**
: `idp:catalog:register-local` only accepts files under `idpDemo.outputDir`.
Pass it the `catalogInfoPath` output of `idp:publish:local`.

**A template I ran earlier vanished from the catalog**
: The database is in memory and resets on restart. The files remain in
`generated/`; run the template again, or run `yarn demo:reset` to clear them.

**"Entity not found" after clicking Open in catalog**
: The catalog took longer than 30 seconds to ingest the new component (the step
  logs a warning). Wait a moment and reload the page.

**The form's Owner or System dropdown is empty**
: The catalog is still ingesting just after startup. Wait a few seconds and reload.

## TechDocs

**"Failed to generate docs … mkdocs: command not found"**
: Start the portal with `yarn demo`, which puts `.venv/bin` on the `PATH`. Plain
`yarn start` doesn't. If `.venv` is missing, run `yarn demo:setup`.

**The first docs page load is slow**
: Docs build on first view (a few seconds). After that, they're cached until the
backend restarts.

**"A newer version of this documentation is now available"**
: Docs were rebuilt while you were viewing them. Click **Refresh**.

## Search

**"Missing index for software-catalog"**
: The index is built shortly after startup, about 15–30 seconds in (see
`search.collators` in `app-config.yaml`). Wait and retry.

**A new component isn't in search**
: Search re-indexes every 2 minutes, and TechDocs pages are only indexed once
they've been built (viewed) at least once.

## Tests

**Browser tests: "Executable doesn't exist"**
: Run `yarn playwright install chromium`.

**The smoke test times out waiting for search**
: The portal has only just started. Search can take up to ~2 minutes after a
restart. Run the smoke test again.
