/*
 * Content tests for the golden-path templates in /templates.
 *
 * Each template's skeleton is rendered with Backstage's real `fetch:template`
 * action, using the same values the template's form would send. The generated
 * catalog-info.yaml must be a valid entity whose references resolve against
 * the seeded catalog, with TechDocs that build. That's what makes
 * "Open in catalog" and "Read the docs" work at the end of a demo run.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parse } from 'yaml';
import {
  componentEntityV1alpha1Validator,
  apiEntityV1alpha1Validator,
  resourceEntityV1alpha1Validator,
  Entity,
  stringifyEntityRef,
} from '@backstage/catalog-model';
import { ConfigReader } from '@backstage/config';
import { ScmIntegrations } from '@backstage/integration';
import {
  createMockDirectory,
  mockServices,
} from '@backstage/backend-test-utils';
import { createFetchTemplateAction } from '@backstage/plugin-scaffolder-backend';
import { createMockActionContext } from '@backstage/plugin-scaffolder-node-test-utils';
import { TemplateEntityV1beta3 } from '@backstage/plugin-scaffolder-common';
import {
  findBrokenRelations,
  loadConfiguredCatalog,
  readYamlDocuments,
} from './loadDemoContent';
import {
  PUBLISH_LOCAL_ACTION_ID,
  REGISTER_LOCAL_ACTION_ID,
} from '../modules/localPlatform';

const { entities } = loadConfiguredCatalog();
const templates = entities.filter(
  e => e.entity.kind === 'Template',
) as unknown as {
  entity: TemplateEntityV1beta3;
  file: string;
}[];
const seededRefs = new Set(entities.map(e => e.ref));

/** Actions the templates may use: built-ins we rely on plus the demo's local actions. */
const KNOWN_ACTIONS = [
  'fetch:template',
  PUBLISH_LOCAL_ACTION_ID,
  REGISTER_LOCAL_ACTION_ID,
];

/**
 * What a presenter would enter in each template's form, in the format the
 * form fields produce (OwnerPicker and EntityPicker return full entity refs).
 * A template can have several scenarios, e.g. with and without a database.
 */
const FORM_SCENARIOS: Record<
  string,
  Record<string, Record<string, unknown>>
> = {
  'node-service': {
    'with database': {
      name: 'wishlist-service',
      description: 'Lets customers save products for later',
      owner: 'group:default/storefront-team',
      system: 'system:default/storefront',
      port: 8080,
      lifecycle: 'experimental',
      database: true,
    },
    'without database': {
      name: 'pricing-service',
      description: 'Calculates prices',
      owner: 'group:default/checkout-team',
      system: 'system:default/checkout',
      port: 9000,
      lifecycle: 'production',
      database: false,
    },
  },
  'react-app': {
    'consuming APIs': {
      name: 'loyalty-portal',
      description: 'Customer loyalty points UI',
      owner: 'group:default/storefront-team',
      system: 'system:default/storefront',
      consumesApis: ['api:default/cart-api', 'api:default/identity-api'],
    },
    'consuming no APIs': {
      name: 'status-page',
      description: 'Public status page',
      owner: 'group:default/platform-team',
      system: 'system:default/developer-platform',
    },
  },
  'docs-site': {
    default: {
      name: 'storefront-handbook',
      title: 'Storefront Team Handbook',
      owner: 'group:default/storefront-team',
    },
  },
};

/** Replaces `${{ parameters.x }}` step inputs with form values, like the scaffolder does. */
function resolveParameters(
  value: unknown,
  params: Record<string, unknown>,
): unknown {
  if (typeof value === 'string') {
    const m = value.match(/^\$\{\{\s*parameters\.(\w+)\s*\}\}$/);
    return m ? params[m[1]] : value;
  }
  if (Array.isArray(value)) return value.map(v => resolveParameters(v, params));
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, resolveParameters(v, params)]),
    );
  }
  return value;
}

function allProperties(template: TemplateEntityV1beta3) {
  const pages = ([] as any[]).concat(template.spec.parameters ?? []);
  return pages.flatMap(p => [
    ...Object.keys(p.properties ?? {}).map(name => ({ name, page: p })),
  ]);
}

function walkFiles(dir: string, base = dir): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(d => {
    const full = path.join(dir, d.name);
    return d.isDirectory()
      ? walkFiles(full, base)
      : [path.relative(base, full)];
  });
}

it('has a form scenario for every template', () => {
  expect(templates.map(t => t.entity.metadata.name).sort()).toEqual(
    Object.keys(FORM_SCENARIOS).sort(),
  );
});

describe.each(templates.map(t => [t.entity.metadata.name, t] as const))(
  'template %s',
  (name, { entity: template, file }) => {
    const steps = template.spec.steps;
    const properties = allProperties(template);
    const yamlText = fs.readFileSync(file, 'utf8');

    it('only uses known scaffolder actions', () => {
      expect(
        steps.map(s => s.action).filter(a => !KNOWN_ACTIONS.includes(a)),
      ).toEqual([]);
    });

    it('follows the golden-path shape: generate → publish → register', () => {
      expect(steps.map(s => s.action)).toEqual([
        'fetch:template',
        PUBLISH_LOCAL_ACTION_ID,
        REGISTER_LOCAL_ACTION_ID,
      ]);
    });

    it('marks only fields that exist as required', () => {
      const pages = ([] as any[]).concat(template.spec.parameters ?? []);
      const problems = pages.flatMap(p =>
        (p.required ?? []).filter((r: string) => !(r in (p.properties ?? {}))),
      );
      expect(problems).toEqual([]);
    });

    it('only references form parameters that exist', () => {
      const used = [...yamlText.matchAll(/parameters\.(\w+)/g)].map(m => m[1]);
      const defined = properties.map(p => p.name);
      expect([...new Set(used)].filter(u => !defined.includes(u))).toEqual([]);
    });

    it("only references steps['…'] outputs of earlier steps", () => {
      const ids = steps.map(s => s.id);
      const problems: string[] = [];
      steps.forEach((step, i) => {
        const refs = [
          ...JSON.stringify(step.input ?? {}).matchAll(/steps\['([\w-]+)'\]/g),
        ].map(m => m[1]);
        refs
          .filter(r => ids.indexOf(r) === -1 || ids.indexOf(r) >= i)
          .forEach(r => problems.push(`${step.id} → ${r}`));
      });
      const outputRefs = [
        ...JSON.stringify(template.spec.output ?? {}).matchAll(
          /steps\['([\w-]+)'\]/g,
        ),
      ].map(m => m[1]);
      outputRefs
        .filter(r => !ids.includes(r))
        .forEach(r => problems.push(`output → ${r}`));
      expect(problems).toEqual([]);
    });

    it('validates the name field as a catalog entity name', () => {
      const nameField = properties.find(p => p.name === 'name');
      expect(nameField?.page.properties.name['ui:field']).toBe(
        'EntityNamePicker',
      );
    });

    it('has a skeleton directory for fetch:template', () => {
      const url = steps.find(s => s.action === 'fetch:template')?.input
        ?.url as string;
      const skeleton = path.resolve(path.dirname(file), url);
      expect(fs.existsSync(path.join(skeleton, 'catalog-info.yaml'))).toBe(
        true,
      );
      expect(fs.existsSync(path.join(skeleton, 'mkdocs.yml'))).toBe(true);
    });

    it('only uses values in the skeleton that fetch:template passes in', () => {
      // Nunjucks renders an undefined variable as an empty string, so a typo
      // like `value.owner` or `values.ownr` would silently produce broken output.
      const fetchStep = steps.find(s => s.action === 'fetch:template')!;
      const skeleton = path.resolve(
        path.dirname(file),
        fetchStep.input?.url as string,
      );
      const provided = Object.keys(
        (fetchStep.input?.values as Record<string, unknown>) ?? {},
      );

      const problems: string[] = [];
      for (const rel of walkFiles(skeleton)) {
        const text = fs.readFileSync(path.join(skeleton, rel), 'utf8');
        const loopVars = [...text.matchAll(/\{%-?\s*for\s+(\w+)\s+in/g)].map(
          m => m[1],
        );
        const expressions = [
          ...[...text.matchAll(/\$\{\{(.*?)\}\}/g)].map(m => m[1]),
          ...[
            ...text.matchAll(
              /\{%-?\s*(?:if|elif|for\s+\w+\s+in)\s+(.*?)-?%\}/g,
            ),
          ].map(m => m[1]),
        ];
        for (const expr of expressions) {
          // Identifiers that aren't property accesses, keywords or literals.
          const roots = [
            ...expr.matchAll(/(?<![.\w'"])([A-Za-z_]\w*)(?![\w'"(])/g),
          ]
            .map(m => m[1])
            .filter(
              id => !['and', 'or', 'not', 'in', 'true', 'false'].includes(id),
            );
          for (const id of roots) {
            if (id !== 'values' && !loopVars.includes(id)) {
              problems.push(
                `${rel}: unknown variable "${id}" in "${expr.trim()}"`,
              );
            }
          }
          for (const [, key] of expr.matchAll(/\bvalues\.(\w+)/g)) {
            if (!provided.includes(key)) {
              problems.push(
                `${rel}: values.${key} is not passed by fetch:template`,
              );
            }
          }
        }
      }
      expect(problems).toEqual([]);
    });

    describe.each(Object.entries(FORM_SCENARIOS[name] ?? {}))(
      'rendered with form values: %s',
      (_scenario, form) => {
        const workspace = createMockDirectory();
        const scratch = createMockDirectory();
        let rendered: Entity[] = [];

        beforeAll(async () => {
          workspace.clear();
          scratch.clear();
          const fetchStep = steps.find(s => s.action === 'fetch:template')!;
          const action = createFetchTemplateAction({
            reader: mockServices.urlReader.mock(),
            integrations: ScmIntegrations.fromConfig(new ConfigReader({})),
          });
          const ctx = createMockActionContext({
            input: resolveParameters(fetchStep.input, form) as any,
            workspacePath: workspace.path,
            templateInfo: {
              entityRef: stringifyEntityRef(template),
              baseUrl: pathToFileURL(file).href,
            },
          });
          // The mock reuses the workspace as its temp dir; the real scaffolder doesn't,
          // so keep fetch:template's raw skeleton copy out of the rendered output.
          ctx.createTemporaryDirectory = jest
            .fn()
            .mockResolvedValue(scratch.path);
          await action.handler(ctx);
          rendered = readYamlDocuments(
            path.join(workspace.path, 'catalog-info.yaml'),
          );
        });

        it('leaves no unrendered template syntax in any file', () => {
          const leftovers = walkFiles(workspace.path).filter(f =>
            /\$\{\{|\{%/.test(
              fs.readFileSync(path.join(workspace.path, f), 'utf8'),
            ),
          );
          expect(leftovers).toEqual([]);
        });

        it('produces a valid Component named after the form input', async () => {
          const component = rendered.find(e => e.kind === 'Component');
          expect(component?.metadata.name).toBe(form.name);
          expect(await componentEntityV1alpha1Validator.check(component!)).toBe(
            true,
          );
        });

        it('produces only valid entities', async () => {
          for (const entity of rendered) {
            const results = await Promise.all(
              [
                componentEntityV1alpha1Validator,
                apiEntityV1alpha1Validator,
                resourceEntityV1alpha1Validator,
              ].map(v => v.check(entity)),
            );
            expect(results).toContain(true);
          }
        });

        it('references only entities in the seeded catalog or created alongside it', () => {
          const known = new Set([
            ...seededRefs,
            ...rendered.map(e => stringifyEntityRef(e)),
          ]);
          expect(findBrokenRelations(rendered, known)).toEqual([]);
        });

        it('carries the owner (and system, if asked) from the form', () => {
          const component = rendered.find(e => e.kind === 'Component')!;
          expect(component.spec?.owner).toBe(form.owner);
          expect(component.spec?.system).toBe(form.system); // undefined when the form has none
        });

        it('has TechDocs that will build (dir: ref, mkdocs nav pages exist)', () => {
          const component = rendered.find(e => e.kind === 'Component')!;
          expect(
            component.metadata.annotations?.['backstage.io/techdocs-ref'],
          ).toBe('dir:.');
          const mkdocs = parse(
            fs.readFileSync(path.join(workspace.path, 'mkdocs.yml'), 'utf8'),
          );
          const pages = (mkdocs.nav as Record<string, string>[]).flatMap(
            Object.values,
          );
          for (const page of pages) {
            expect(fs.existsSync(path.join(workspace.path, 'docs', page))).toBe(
              true,
            );
          }
        });

        if (name === 'node-service') {
          it('adds a database resource only when asked for one', () => {
            const resource = rendered.find(e => e.kind === 'Resource');
            const component = rendered.find(e => e.kind === 'Component')!;
            const db = `${form.name}-db`;
            expect(resource?.metadata.name).toBe(
              form.database ? db : undefined,
            );
            expect(component.spec?.dependsOn).toEqual(
              form.database ? [`resource:${db}`] : undefined,
            );
          });

          it('provides an API whose inline spec matches openapi.yaml', () => {
            const api = rendered.find(e => e.kind === 'API')!;
            expect(api.metadata.name).toBe(`${form.name}-api`);
            expect(parse(api.spec?.definition as string)).toEqual(
              parse(
                fs.readFileSync(
                  path.join(workspace.path, 'openapi.yaml'),
                  'utf8',
                ),
              ),
            );
          });

          it('renders valid package.json with the service name and port', () => {
            const pkg = JSON.parse(
              fs.readFileSync(
                path.join(workspace.path, 'package.json'),
                'utf8',
              ),
            );
            expect(pkg.name).toBe(form.name);
            expect(
              fs.readFileSync(
                path.join(workspace.path, 'src/index.ts'),
                'utf8',
              ),
            ).toContain(`?? ${form.port}`);
          });
        }

        if (name === 'react-app') {
          it('declares exactly the APIs picked in the form', () => {
            const component = rendered.find(e => e.kind === 'Component')!;
            expect(component.spec?.consumesApis).toEqual(form.consumesApis);
          });
        }
      },
    );
  },
);
