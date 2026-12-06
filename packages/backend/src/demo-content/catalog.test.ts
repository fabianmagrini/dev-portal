/*
 * Content tests for the seeded catalog in /catalog.
 *
 * These catch the mistakes that otherwise only show up as warnings in the
 * backend log (or as silently missing entities in the UI): invalid YAML,
 * broken owner/system/API references, unreachable files, missing docs pages
 * and API specs that have drifted from their source file.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import {
  apiEntityV1alpha1Validator,
  componentEntityV1alpha1Validator,
  DefaultNamespaceEntityPolicy,
  domainEntityV1alpha1Validator,
  Entity,
  EntityPolicies,
  FieldFormatEntityPolicy,
  groupEntityV1alpha1Validator,
  locationEntityV1alpha1Validator,
  NoForeignRootFieldsEntityPolicy,
  resourceEntityV1alpha1Validator,
  SchemaValidEntityPolicy,
  systemEntityV1alpha1Validator,
  userEntityV1alpha1Validator,
} from '@backstage/catalog-model';
import { templateEntityV1beta3Validator } from '@backstage/plugin-scaffolder-common';
import {
  findBrokenRelations,
  loadConfiguredCatalog,
  readCatalogConfig,
  REPO_ROOT,
} from './loadDemoContent';

const { entities, byLocation } = loadConfiguredCatalog();
const knownRefs = new Set(entities.map(e => e.ref));
const byKind = (kind: string) =>
  entities.filter(e => e.entity.kind === kind).map(e => e.entity);

const policy = EntityPolicies.allOf([
  new DefaultNamespaceEntityPolicy(),
  new NoForeignRootFieldsEntityPolicy(),
  new FieldFormatEntityPolicy(),
  new SchemaValidEntityPolicy(),
]);
const kindValidators = [
  apiEntityV1alpha1Validator,
  componentEntityV1alpha1Validator,
  domainEntityV1alpha1Validator,
  groupEntityV1alpha1Validator,
  locationEntityV1alpha1Validator,
  resourceEntityV1alpha1Validator,
  systemEntityV1alpha1Validator,
  userEntityV1alpha1Validator,
  templateEntityV1beta3Validator,
];

/** Flattens an mkdocs `nav` into the list of Markdown files it points at. */
function navFiles(nav: unknown): string[] {
  if (typeof nav === 'string') return [nav];
  if (Array.isArray(nav)) return nav.flatMap(navFiles);
  if (nav && typeof nav === 'object')
    return Object.values(nav).flatMap(navFiles);
  return [];
}

describe('seeded catalog', () => {
  it('loads the expected shape of demo data', () => {
    // Guards against a Location target being dropped by accident.
    const counts = Object.fromEntries(
      [
        'Domain',
        'System',
        'Component',
        'API',
        'Resource',
        'Group',
        'User',
        'Template',
      ].map(k => [k, byKind(k).length]),
    );
    expect(counts).toEqual({
      Domain: 2,
      System: 4,
      Component: 9, // 8 demo components + the portal itself
      API: 6,
      Resource: 4,
      Group: 6,
      User: 8,
      Template: 3,
    });
  });

  it('has no duplicate entity refs', () => {
    const dupes = entities
      .map(e => e.ref)
      .filter((ref, i, all) => all.indexOf(ref) !== i);
    expect(dupes).toEqual([]);
  });

  describe.each(entities.map(e => [e.ref, e] as const))(
    '%s',
    (_ref, loaded) => {
      it('passes Backstage entity validation', async () => {
        const entity = await policy.enforce(loaded.entity);
        expect(entity).toBeDefined();
        const results = await Promise.all(
          kindValidators.map(v => v.check(entity as Entity)),
        );
        expect(results).toContain(true); // exactly one validator owns the kind
      });
    },
  );

  it('only contains kinds that the app-config rules allow for their location', () => {
    const { allowedKinds } = readCatalogConfig();
    const problems = byLocation.flatMap(({ location, entities: loaded }) => {
      const allowed = [
        ...allowedKinds,
        ...(location.rules ?? []).flatMap(r => r.allow),
      ];
      return loaded
        .filter(e => !allowed.includes(e.entity.kind))
        .map(e => `${e.ref} (from ${location.target})`);
    });
    expect(problems).toEqual([]);
  });

  it('resolves every owner, system, domain, API, dependency and membership reference', () => {
    expect(
      findBrokenRelations(
        entities.map(e => e.entity),
        knownRefs,
      ),
    ).toEqual([]);
  });

  it('keeps the group hierarchy consistent (children point back at their parent)', () => {
    const groups = byKind('Group');
    const problems = groups.flatMap(g =>
      ((g.spec?.children as string[]) ?? [])
        .map(child => groups.find(c => c.metadata.name === child))
        .filter(c => c?.spec?.parent !== g.metadata.name)
        .map(
          c =>
            `${c?.metadata.name} is a child of ${g.metadata.name} but has another parent`,
        ),
    );
    expect(problems).toEqual([]);
  });

  it('gives every team at least one member and every user a team', () => {
    const users = byKind('User');
    const emptyTeams = byKind('Group')
      .filter(g => g.spec?.type === 'team')
      .filter(
        g =>
          !users.some(u =>
            (u.spec?.memberOf as string[]).includes(g.metadata.name),
          ) && !((g.spec?.members as string[]) ?? []).length,
      )
      .map(g => g.metadata.name);
    expect(emptyTeams).toEqual([]);
    expect(
      users
        .filter(u => !(u.spec?.memberOf as string[])?.length)
        .map(u => u.metadata.name),
    ).toEqual([]);
  });

  it('makes the demo guest user a member of a team that owns things', () => {
    const guest = byKind('User').find(u => u.metadata.name === 'guest');
    const team = (guest?.spec?.memberOf as string[])?.[0];
    expect(team).toBeDefined();
    expect(byKind('Component').some(c => c.spec?.owner === team)).toBe(true);
  });

  it('puts every component and API in a system, and every system in a domain', () => {
    const orphans = [
      ...byKind('Component'),
      ...byKind('API'),
      ...byKind('System'),
    ]
      .filter(e => (e.kind === 'System' ? !e.spec?.domain : !e.spec?.system))
      .map(e => `${e.kind}:${e.metadata.name}`);
    expect(orphans).toEqual([]);
  });

  it('reaches every catalog YAML file from a configured location', () => {
    const reached = new Set(entities.map(e => e.file));
    const walk = (dir: string): string[] =>
      fs
        .readdirSync(dir, { withFileTypes: true })
        .flatMap(d =>
          d.isDirectory()
            ? walk(path.join(dir, d.name))
            : [path.join(dir, d.name)],
        );
    const notEntityFiles = /(openapi|asyncapi)\.yaml$|mkdocs\.yml$/;
    const unreached = walk(path.join(REPO_ROOT, 'catalog'))
      .filter(f => f.endsWith('.yaml') && !notEntityFiles.test(f))
      .filter(f => !reached.has(f));
    expect(unreached).toEqual([]);
  });
});

describe('TechDocs', () => {
  const documented = entities.filter(
    e => e.entity.metadata.annotations?.['backstage.io/techdocs-ref'],
  );

  it('documents every component', () => {
    const undocumented = entities
      .filter(e => e.entity.kind === 'Component')
      .filter(e => !documented.includes(e))
      .map(e => e.ref);
    expect(undocumented).toEqual([]);
  });

  describe.each(documented.map(e => [e.ref, e] as const))(
    '%s',
    (_ref, loaded) => {
      const ref = loaded.entity.metadata.annotations![
        'backstage.io/techdocs-ref'
      ] as string;
      // The directory TechDocs builds from, relative to the catalog-info.yaml.
      const dir = path.resolve(
        path.dirname(loaded.file),
        ref.replace(/^dir:/, ''),
      );

      it('uses a local dir: reference', () => {
        expect(ref).toMatch(/^dir:/);
      });

      it('builds from a self-contained directory that TechDocs will accept', () => {
        // TechDocs scans its whole input directory and refuses symlinks that point
        // outside it. The repo root has node_modules and .venv, so it must never be
        // the input directory.
        expect(dir).not.toBe(REPO_ROOT);
        const outside = (
          fs.readdirSync(dir, {
            recursive: true,
            withFileTypes: true,
          }) as fs.Dirent[]
        )
          .filter(d => d.isSymbolicLink())
          .map(d => path.join(d.parentPath, d.name))
          .filter(p => !fs.realpathSync(p).startsWith(dir + path.sep));
        expect(outside).toEqual([]);
      });

      it('has an mkdocs.yml with the techdocs-core plugin and a nav whose pages all exist', () => {
        const mkdocsFile = path.join(dir, 'mkdocs.yml');
        expect(fs.existsSync(mkdocsFile)).toBe(true);
        const mkdocs = parse(fs.readFileSync(mkdocsFile, 'utf8'));
        const docsDir = path.join(dir, mkdocs.docs_dir ?? 'docs');

        expect(mkdocs.plugins).toContain('techdocs-core');
        const pages = navFiles(mkdocs.nav);
        expect(pages.length).toBeGreaterThan(0);
        const missing = pages.filter(
          p => !fs.existsSync(path.join(docsDir, p)),
        );
        expect(missing).toEqual([]);
      });
    },
  );
});

describe('API definitions', () => {
  describe.each(
    entities.filter(e => e.entity.kind === 'API').map(e => [e.ref, e] as const),
  )('%s', (_ref, loaded) => {
    const spec = loaded.entity.spec as { type: string; definition: string };
    const definition = parse(spec.definition);

    it('is an inline definition, not an unresolved $text placeholder', () => {
      // $text placeholders do not resolve for `file:` locations - see README.
      expect(typeof spec.definition).toBe('string');
    });

    it('matches its declared type', () => {
      expect(['openapi', 'asyncapi']).toContain(spec.type);
      expect(definition).toHaveProperty(spec.type);
      expect(
        Object.keys(definition.paths ?? definition.channels).length,
      ).toBeGreaterThan(0);
    });

    it('is in sync with the standalone spec file next to the component', () => {
      const specFile = path.join(
        path.dirname(loaded.file),
        `${spec.type}.yaml`,
      );
      expect(fs.existsSync(specFile)).toBe(true);
      expect(definition).toEqual(parse(fs.readFileSync(specFile, 'utf8')));
    });
  });
});
