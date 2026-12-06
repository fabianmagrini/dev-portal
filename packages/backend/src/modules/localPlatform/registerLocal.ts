import fs from 'node:fs/promises';
import path from 'node:path';
import { InputError } from '@backstage/errors';
import { Entity, stringifyEntityRef } from '@backstage/catalog-model';
import { createTemplateAction } from '@backstage/plugin-scaffolder-node';
import { CatalogService } from '@backstage/plugin-catalog-node';
import { parseAllDocuments } from 'yaml';

/** Action id used in `templates/*\/template.yaml`. */
export const REGISTER_LOCAL_ACTION_ID = 'idp:catalog:register-local';

/**
 * Picks the entity a template "is about": the first Component, or failing
 * that, the first entity in the file (e.g. a docs-only repo).
 */
export function pickMainEntity(entities: Entity[]): Entity | undefined {
  return entities.find(e => e?.kind === 'Component') ?? entities[0];
}

const isInside = (dir: string, file: string) => file.startsWith(dir + path.sep);

/**
 * Returns `file` as an absolute path if it is inside `dir`, both as written
 * and once symlinks are resolved. Throws an `InputError` otherwise, or if the
 * file doesn't exist.
 */
export async function resolveFileInside(
  dir: string,
  file: string,
): Promise<string> {
  const target = path.resolve(file);
  const outside = () =>
    new InputError(`catalogInfoPath must be inside ${dir}, got ${target}`);
  if (!isInside(path.resolve(dir), target)) {
    throw outside();
  }

  let realDir: string;
  let realTarget: string;
  try {
    [realDir, realTarget] = await Promise.all([
      fs.realpath(dir),
      fs.realpath(target),
    ]);
  } catch {
    throw new InputError(`catalogInfoPath ${target} does not exist`);
  }
  if (!isInside(realDir, realTarget)) {
    throw outside();
  }
  return target;
}

/**
 * `idp:catalog:register-local` stands in for `catalog:register` in the demo.
 *
 * It registers a generated `catalog-info.yaml` as a catalog `file` location
 * and outputs the main entity's ref, so the template's "Open in catalog" link works.
 *
 * - Only files inside `allowedDir` are accepted, checked both on the path as
 *   given and after resolving symlinks. File locations can read any path the
 *   backend can, so this stops a template from registering arbitrary host files.
 * - Re-registering the same file replaces the earlier location instead of failing.
 * - The catalog ingests entities asynchronously, so the entity ref is read
 *   from the file itself rather than from the `addLocation` response.
 * - The step waits (up to `waitTimeoutMs`) until the entity is actually in
 *   the catalog. Otherwise clicking "Open in catalog" straight away shows
 *   "Entity not found" for a few seconds, which is not a good demo moment.
 *   If it times out, the step still succeeds and logs a warning, because the
 *   entity will usually turn up moments later.
 *
 * @param options.catalog - the catalog service
 * @param options.allowedDir - absolute directory that registered files must live in
 * @param options.waitTimeoutMs - how long to wait for ingestion (default 30s, 0 to skip)
 * @param options.pollIntervalMs - how often to check while waiting (default 500ms)
 */
export function createRegisterLocalAction(options: {
  catalog: CatalogService;
  allowedDir: string;
  waitTimeoutMs?: number;
  pollIntervalMs?: number;
}) {
  const { catalog, waitTimeoutMs = 30_000, pollIntervalMs = 500 } = options;
  const allowedDir = path.resolve(options.allowedDir);

  return createTemplateAction({
    id: REGISTER_LOCAL_ACTION_ID,
    description:
      'Registers a local catalog-info.yaml file in the Software Catalog (demo stand-in for catalog:register).',
    examples: [
      {
        description: 'Register the output of idp:publish:local',
        example: [
          'steps:',
          '  - id: register',
          '    action: idp:catalog:register-local',
          '    input:',
          "      catalogInfoPath: ${{ steps['publish'].output.catalogInfoPath }}",
        ].join('\n'),
      },
    ],
    schema: {
      input: {
        catalogInfoPath: z =>
          z.string().describe('Absolute path to a catalog-info.yaml'),
      },
      output: {
        entityRef: z =>
          z.string().describe('Ref of the main entity that was registered'),
      },
    },
    async handler(ctx) {
      const target = await resolveFileInside(
        allowedDir,
        ctx.input.catalogInfoPath,
      );

      const entities = parseAllDocuments(await fs.readFile(target, 'utf8'))
        .map(doc => doc.toJS() as Entity)
        .filter(Boolean);
      const main = pickMainEntity(entities);
      if (!main) {
        throw new InputError(`No entities found in ${target}`);
      }

      const credentials = await ctx.getInitiatorCredentials();
      const existing = await catalog.getLocationByRef(`file:${target}`, {
        credentials,
      });
      if (existing) {
        await catalog.removeLocationById(existing.id, { credentials });
      }
      await catalog.addLocation({ type: 'file', target }, { credentials });

      const entityRef = stringifyEntityRef(main);
      ctx.logger.info(
        `Registered ${entityRef}, waiting for the catalog to ingest it`,
      );

      const deadline = Date.now() + waitTimeoutMs;
      let ingested = false;
      while (!ingested && Date.now() < deadline && !ctx.signal?.aborted) {
        ingested = Boolean(
          await catalog.getEntityByRef(entityRef, { credentials }),
        );
        if (!ingested) {
          await new Promise(resolve => setTimeout(resolve, pollIntervalMs));
        }
      }
      if (ingested) {
        ctx.logger.info(`${entityRef} is in the catalog`);
      } else if (waitTimeoutMs > 0) {
        ctx.logger.warn(
          `${entityRef} was registered but is not in the catalog yet; it should appear shortly`,
        );
      }
      ctx.output('entityRef', entityRef);
    },
  });
}
