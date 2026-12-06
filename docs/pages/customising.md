# Customising the demo

After any change to `catalog/` or `templates/`, run the content tests. They catch
broken references and invalid YAML before you discover them on stage:

```bash
yarn test:content
```

A running portal picks up catalog file changes on its next refresh, within about
2 minutes. Restart `yarn demo` to see them immediately.

## Add a component

1. Create `catalog/components/<name>/` containing `catalog-info.yaml` (a
   `Component`, plus any `API` it provides), `mkdocs.yml`, `docs/index.md`, and
   `openapi.yaml` or `asyncapi.yaml` if it provides an API.
2. Add `./components/<name>/catalog-info.yaml` to `targets` in `catalog/all.yaml`.
3. Inline the API spec into the API entity's `definition` (see
   [why](architecture.md#demo-only-choices-and-their-production-equivalents)).
   The content tests check that it matches the standalone file.
4. Update the expected counts in `packages/backend/src/demo-content/catalog.test.ts`
   and `scripts/smoke-test.mjs`.

Copy an existing component folder to start with. `cart-service` is a good minimal example.

```yaml
apiVersion: backstage.io/v1alpha1
kind: Component
metadata:
  name: wishlist-service
  description: Lets customers save products for later
  annotations:
    backstage.io/techdocs-ref: dir:.
spec:
  type: service
  lifecycle: production
  owner: storefront-team # a Group in catalog/org/org.yaml
  system: storefront # a System in catalog/systems/systems.yaml
  providesApis: [wishlist-api]
  consumesApis: [product-catalog-api]
  dependsOn: [resource:catalog-db]
```

## Add a team or person

Edit `catalog/org/org.yaml`. A team needs `spec.parent`, and the parent must list
it in `spec.children`. Users join teams with `spec.memberOf`.

The **guest** user (the demo sign-in) is a member of `storefront-team`. Change its
`memberOf` to change what "Owned by me" shows.

## Add a golden-path template

1. Create `templates/<name>/template.yaml` and `templates/<name>/skeleton/`.
2. Keep the three-step shape: `fetch:template` → `idp:publish:local` →
   `idp:catalog:register-local` (copy the steps from `templates/docs-site`).
3. The skeleton must contain `catalog-info.yaml` (with
   `backstage.io/techdocs-ref: dir:.`), `mkdocs.yml` and `docs/`.
4. Add it to `templates/all.yaml`.
5. Add a form scenario to `FORM_SCENARIOS` in
   `packages/backend/src/demo-content/templates.test.ts`. The tests render your
   skeleton with those values and validate the result.

!!! tip "GitHub Actions syntax in skeletons"
    Skeleton files are rendered with Nunjucks using `${{ }}`, which clashes with
    GitHub Actions expressions. Either avoid `${{ }}` in workflow files, or list
    them in `fetch:template`'s `copyWithoutTemplating` input.

## Rebrand

| What                          | Where                                                       |
| ----------------------------- | ----------------------------------------------------------- |
| Portal title                  | `app.title` in `app-config.yaml`                            |
| Organisation name             | `organization.name` in `app-config.yaml`                    |
| Welcome card                  | `packages/app/src/modules/home/homeModule.tsx`              |
| Home page shortcuts (Toolkit) | `home-page-widget:home/toolkit` in `app-config.yaml`        |
| Home page layout              | `page:home` → `defaultConfig` in `app-config.yaml`          |
| Sidebar logo                  | `packages/app/src/modules/nav/LogoFull.tsx`, `LogoIcon.tsx` |

## Connect to GitHub for real

1. Create a token with `repo` scope and run `export GITHUB_TOKEN=...`. The
   `integrations.github` config already reads it.
2. In each `templates/*/template.yaml`, add a `repoUrl` parameter with
   `ui:field: RepoUrlPicker` and `allowedHosts: [github.com]`.
3. Replace the `idp:publish:local` step with `publish:github` (input `repoUrl`).
4. Replace `idp:catalog:register-local` with `catalog:register`, with inputs
   `repoContentsUrl: ${{ steps['publish'].output.repoContentsUrl }}` and
   `catalogInfoPath: /catalog-info.yaml`.
5. Optional: in `packages/backend/src/index.ts`, remove `scaffolderModuleLocalPlatform`
   and `catalogModuleLocalLocations`.
6. Update `KNOWN_ACTIONS` and the step-shape assertion in `templates.test.ts`.

The `publish:github` action is already installed
(`@backstage/plugin-scaffolder-backend-module-github`).

## Use Docker for TechDocs instead of a virtualenv

Set `techdocs.generator.runIn: docker` in `app-config.yaml`, start Docker, and
`yarn start` works without `.venv`.
