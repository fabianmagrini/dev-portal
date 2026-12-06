/*
 * Test helpers that load the demo's catalog and templates from disk the same
 * way the catalog does: start at the root Location files configured in
 * app-config.yaml and follow every Location target.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseAllDocuments, parse } from 'yaml';
import { resolvePackagePath } from '@backstage/backend-plugin-api';
import {
  Entity,
  parseEntityRef,
  stringifyEntityRef,
} from '@backstage/catalog-model';

/** The backend package directory: its working directory in dev, so app-config file targets resolve against it. */
export const BACKEND_DIR = resolvePackagePath('backend');

/** Repository root. */
export const REPO_ROOT = path.resolve(BACKEND_DIR, '../..');

export type LoadedEntity = {
  entity: Entity;
  /** Absolute path of the YAML file the entity came from. */
  file: string;
  /** e.g. `component:default/cart-service` */
  ref: string;
};

export type CatalogLocationConfig = {
  type: string;
  target: string;
  rules?: { allow: string[] }[];
};

/** Reads `catalog.rules` and `catalog.locations` from app-config.yaml. */
export function readCatalogConfig(): {
  allowedKinds: string[];
  locations: CatalogLocationConfig[];
} {
  const config = parse(
    fs.readFileSync(path.join(REPO_ROOT, 'app-config.yaml'), 'utf8'),
  );
  return {
    allowedKinds: config.catalog.rules.flatMap(
      (r: { allow: string[] }) => r.allow,
    ),
    locations: config.catalog.locations,
  };
}

export function readYamlDocuments(file: string): Entity[] {
  return parseAllDocuments(fs.readFileSync(file, 'utf8'))
    .map(d => d.toJS())
    .filter(Boolean);
}

/**
 * Loads every entity reachable from a root file, following Location targets
 * recursively. Each entity is also tagged with the allowed kinds of the
 * app-config location it was loaded through.
 */
export function loadFrom(rootFile: string): LoadedEntity[] {
  const seen = new Set<string>();
  const result: LoadedEntity[] = [];

  const visit = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);
    if (!fs.existsSync(file)) {
      throw new Error(`Location target does not exist: ${file}`);
    }
    for (const entity of readYamlDocuments(file)) {
      result.push({ entity, file, ref: stringifyEntityRef(entity) });
      if (entity.kind === 'Location') {
        const spec = entity.spec as { target?: string; targets?: string[] };
        for (const t of [spec.target, ...(spec.targets ?? [])]) {
          if (t) visit(path.resolve(path.dirname(file), t));
        }
      }
    }
  };

  visit(rootFile);
  return result;
}

/** Everything the catalog loads from the `file` locations in app-config.yaml. */
export function loadConfiguredCatalog(): {
  entities: LoadedEntity[];
  byLocation: { location: CatalogLocationConfig; entities: LoadedEntity[] }[];
} {
  const byLocation = readCatalogConfig()
    .locations.filter(l => l.type === 'file')
    .map(location => ({
      location,
      entities: loadFrom(path.resolve(BACKEND_DIR, location.target)),
    }));
  return { entities: byLocation.flatMap(l => l.entities), byLocation };
}

/** Resolves a relation target like `group:x` or `x` to a full ref string. */
export function toRef(target: string, defaultKind: string): string {
  return stringifyEntityRef(
    parseEntityRef(target, { defaultKind, defaultNamespace: 'default' }),
  );
}

/**
 * Relation fields to check, and the kind each one defaults to when the target
 * has no `kind:` prefix (mirrors Backstage's own defaults).
 */
export const RELATION_FIELDS: Record<
  string,
  { field: string; defaultKind: string; allowedKinds: string[] }[]
> = {
  Component: [
    { field: 'owner', defaultKind: 'group', allowedKinds: ['group', 'user'] },
    { field: 'system', defaultKind: 'system', allowedKinds: ['system'] },
    { field: 'providesApis', defaultKind: 'api', allowedKinds: ['api'] },
    { field: 'consumesApis', defaultKind: 'api', allowedKinds: ['api'] },
    {
      field: 'dependsOn',
      defaultKind: 'component',
      allowedKinds: ['component', 'resource'],
    },
  ],
  API: [
    { field: 'owner', defaultKind: 'group', allowedKinds: ['group', 'user'] },
    { field: 'system', defaultKind: 'system', allowedKinds: ['system'] },
  ],
  Resource: [
    { field: 'owner', defaultKind: 'group', allowedKinds: ['group', 'user'] },
    { field: 'system', defaultKind: 'system', allowedKinds: ['system'] },
  ],
  System: [
    { field: 'owner', defaultKind: 'group', allowedKinds: ['group', 'user'] },
    { field: 'domain', defaultKind: 'domain', allowedKinds: ['domain'] },
  ],
  Domain: [
    { field: 'owner', defaultKind: 'group', allowedKinds: ['group', 'user'] },
  ],
  Group: [
    { field: 'parent', defaultKind: 'group', allowedKinds: ['group'] },
    { field: 'children', defaultKind: 'group', allowedKinds: ['group'] },
    { field: 'members', defaultKind: 'user', allowedKinds: ['user'] },
  ],
  User: [{ field: 'memberOf', defaultKind: 'group', allowedKinds: ['group'] }],
  Template: [
    { field: 'owner', defaultKind: 'group', allowedKinds: ['group', 'user'] },
  ],
};

/** Returns a list of human-readable broken references (empty when all resolve). */
export function findBrokenRelations(
  entities: Entity[],
  knownRefs: Set<string>,
): string[] {
  const problems: string[] = [];
  for (const entity of entities) {
    const source = stringifyEntityRef(entity);
    for (const { field, defaultKind, allowedKinds } of RELATION_FIELDS[
      entity.kind
    ] ?? []) {
      const value = (entity.spec as Record<string, unknown> | undefined)?.[
        field
      ];
      const targets = ([] as unknown[]).concat(value ?? []) as string[];
      for (const target of targets) {
        const ref = toRef(target, defaultKind);
        const kind = ref.split(':')[0];
        if (!allowedKinds.includes(kind)) {
          problems.push(`${source} spec.${field} → ${ref} has the wrong kind`);
        } else if (!knownRefs.has(ref)) {
          problems.push(`${source} spec.${field} → ${ref} does not exist`);
        }
      }
    }
  }
  return problems;
}
