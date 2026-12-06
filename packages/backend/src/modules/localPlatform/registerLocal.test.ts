import fs from 'node:fs';
import path from 'node:path';
import {
  createMockDirectory,
  mockServices,
} from '@backstage/backend-test-utils';
import { catalogServiceMock } from '@backstage/plugin-catalog-node/testUtils';
import { createMockActionContext } from '@backstage/plugin-scaffolder-node-test-utils';
import { createRegisterLocalAction, pickMainEntity } from './registerLocal';

const SERVICE_YAML = `
apiVersion: backstage.io/v1alpha1
kind: API
metadata: { name: wishlist-api }
spec: { type: openapi, lifecycle: experimental, owner: team-a, definition: x }
---
apiVersion: backstage.io/v1alpha1
kind: Component
metadata: { name: wishlist-service }
spec: { type: service, lifecycle: experimental, owner: team-a }
`;

describe('idp:catalog:register-local', () => {
  const dir = createMockDirectory();

  const setup = (existingLocation?: { id: string }) => {
    const catalog = catalogServiceMock.mock({
      getLocationByRef: jest.fn().mockResolvedValue(
        existingLocation && {
          ...existingLocation,
          type: 'file',
          target: 'x',
        },
      ),
      removeLocationById: jest.fn().mockResolvedValue(undefined),
      addLocation: jest
        .fn()
        .mockResolvedValue({ location: { id: 'new' }, entities: [] }),
      // By default the entity is ingested immediately.
      getEntityByRef: jest.fn().mockResolvedValue({ kind: 'Component' }),
    });
    const action = createRegisterLocalAction({
      catalog,
      allowedDir: dir.path,
      waitTimeoutMs: 200,
      pollIntervalMs: 10,
    });
    return { catalog, action };
  };

  const ctxFor = (catalogInfoPath: string) =>
    createMockActionContext({
      input: { catalogInfoPath },
      logger: mockServices.logger.mock(),
    });

  beforeEach(() => {
    dir.setContent({
      'wishlist-service': { 'catalog-info.yaml': SERVICE_YAML },
      'docs-only': {
        'catalog-info.yaml':
          'kind: Component\nmetadata:\n  name: handbook\n  namespace: docs\n',
      },
      empty: { 'catalog-info.yaml': '' },
    });
  });

  it('registers the file as a `file` location', async () => {
    const { catalog, action } = setup();
    const target = path.join(dir.path, 'wishlist-service', 'catalog-info.yaml');

    await action.handler(ctxFor(target));

    expect(catalog.addLocation).toHaveBeenCalledWith(
      { type: 'file', target },
      expect.objectContaining({ credentials: expect.anything() }),
    );
    expect(catalog.removeLocationById).not.toHaveBeenCalled();
  });

  it('outputs the Component ref even when it is not the first document', async () => {
    const { action } = setup();
    const ctx = ctxFor(
      path.join(dir.path, 'wishlist-service', 'catalog-info.yaml'),
    );

    await action.handler(ctx);

    expect(ctx.output).toHaveBeenCalledWith(
      'entityRef',
      'component:default/wishlist-service',
    );
  });

  it('keeps a non-default namespace in the output ref', async () => {
    const { action } = setup();
    const ctx = ctxFor(path.join(dir.path, 'docs-only', 'catalog-info.yaml'));

    await action.handler(ctx);

    expect(ctx.output).toHaveBeenCalledWith(
      'entityRef',
      'component:docs/handbook',
    );
  });

  it('replaces an existing registration of the same file', async () => {
    const { catalog, action } = setup({ id: 'old-location' });
    const target = path.join(dir.path, 'wishlist-service', 'catalog-info.yaml');

    await action.handler(ctxFor(target));

    expect(catalog.getLocationByRef).toHaveBeenCalledWith(
      `file:${target}`,
      expect.anything(),
    );
    expect(catalog.removeLocationById).toHaveBeenCalledWith(
      'old-location',
      expect.anything(),
    );
    expect(catalog.addLocation).toHaveBeenCalled();
  });

  it.each([
    ['a file outside the allowed directory', '/etc/passwd'],
    ['a path that climbs out with ..', '{dir}/../catalog-info.yaml'],
    ['the allowed directory itself', '{dir}'],
    ['a sibling directory sharing the prefix', '{dir}-other/catalog-info.yaml'],
  ])('refuses %s', async (_label, raw) => {
    const { catalog, action } = setup();

    await expect(
      action.handler(ctxFor(raw.replace('{dir}', dir.path))),
    ).rejects.toThrow(/must be inside/);
    expect(catalog.addLocation).not.toHaveBeenCalled();
  });

  describe('symlinks', () => {
    const outside = createMockDirectory();

    beforeEach(() => {
      outside.setContent({ 'catalog-info.yaml': SERVICE_YAML });
    });

    it('refuses a file that is a symlink to somewhere outside', async () => {
      const { catalog, action } = setup();
      fs.mkdirSync(path.join(dir.path, 'sneaky'));
      const link = path.join(dir.path, 'sneaky', 'catalog-info.yaml');
      fs.symlinkSync(path.join(outside.path, 'catalog-info.yaml'), link);

      await expect(action.handler(ctxFor(link))).rejects.toThrow(
        /must be inside/,
      );
      expect(catalog.addLocation).not.toHaveBeenCalled();
    });

    it('refuses a file under a symlinked directory that points outside', async () => {
      const { catalog, action } = setup();
      fs.symlinkSync(outside.path, path.join(dir.path, 'linked-dir'));

      await expect(
        action.handler(
          ctxFor(path.join(dir.path, 'linked-dir', 'catalog-info.yaml')),
        ),
      ).rejects.toThrow(/must be inside/);
      expect(catalog.addLocation).not.toHaveBeenCalled();
    });

    it('accepts a symlink that stays inside the allowed directory', async () => {
      const { catalog, action } = setup();
      const link = path.join(dir.path, 'alias.yaml');
      fs.symlinkSync(
        path.join(dir.path, 'wishlist-service', 'catalog-info.yaml'),
        link,
      );

      await action.handler(ctxFor(link));

      expect(catalog.addLocation).toHaveBeenCalled();
    });
  });

  it('fails clearly when the file does not exist', async () => {
    const { catalog, action } = setup();

    await expect(
      action.handler(ctxFor(path.join(dir.path, 'nope', 'catalog-info.yaml'))),
    ).rejects.toThrow(/does not exist/);
    expect(catalog.addLocation).not.toHaveBeenCalled();
  });

  it('fails clearly when the file has no entities', async () => {
    const { catalog, action } = setup();

    await expect(
      action.handler(ctxFor(path.join(dir.path, 'empty', 'catalog-info.yaml'))),
    ).rejects.toThrow(/No entities found/);
    expect(catalog.addLocation).not.toHaveBeenCalled();
  });

  describe('waiting for ingestion', () => {
    const target = () =>
      path.join(dir.path, 'wishlist-service', 'catalog-info.yaml');

    it('finishes only once the entity is in the catalog', async () => {
      const { catalog, action } = setup();
      catalog.getEntityByRef
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce(undefined)
        .mockResolvedValue({ kind: 'Component' } as any);
      const ctx = ctxFor(target());

      await action.handler(ctx);

      expect(catalog.getEntityByRef).toHaveBeenCalledTimes(3);
      expect(catalog.getEntityByRef).toHaveBeenCalledWith(
        'component:default/wishlist-service',
        expect.anything(),
      );
      expect(ctx.logger.warn).not.toHaveBeenCalled();
      expect(ctx.output).toHaveBeenCalledWith(
        'entityRef',
        'component:default/wishlist-service',
      );
    });

    it('still succeeds, with a warning, if ingestion takes longer than the timeout', async () => {
      const { catalog, action } = setup();
      catalog.getEntityByRef.mockResolvedValue(undefined);
      const ctx = ctxFor(target());

      await action.handler(ctx);

      expect(ctx.logger.warn).toHaveBeenCalledWith(
        expect.stringMatching(/not in the catalog yet/),
      );
      expect(ctx.output).toHaveBeenCalledWith(
        'entityRef',
        'component:default/wishlist-service',
      );
    });

    it('does not wait at all when the timeout is 0', async () => {
      const { catalog } = setup();
      const action = createRegisterLocalAction({
        catalog,
        allowedDir: dir.path,
        waitTimeoutMs: 0,
      });
      const ctx = ctxFor(target());

      await action.handler(ctx);

      expect(catalog.getEntityByRef).not.toHaveBeenCalled();
      expect(ctx.logger.warn).not.toHaveBeenCalled();
    });

    it('stops waiting when the task is cancelled', async () => {
      const { catalog, action } = setup();
      catalog.getEntityByRef.mockResolvedValue(undefined);
      const controller = new AbortController();
      controller.abort();
      const ctx = ctxFor(target());
      // createMockActionContext doesn't forward `signal`, so set it directly.
      Object.assign(ctx, { signal: controller.signal });

      await action.handler(ctx);

      expect(catalog.getEntityByRef).not.toHaveBeenCalled();
    });
  });

  describe('pickMainEntity', () => {
    const e = (kind: string, name: string) =>
      ({ apiVersion: 'v1', kind, metadata: { name } } as any);

    it('prefers the first Component', () => {
      expect(
        pickMainEntity([
          e('API', 'a'),
          e('Component', 'c'),
          e('Component', 'd'),
        ])?.metadata.name,
      ).toBe('c');
    });

    it('falls back to the first entity', () => {
      expect(
        pickMainEntity([e('Resource', 'r'), e('API', 'a')])?.metadata.name,
      ).toBe('r');
    });

    it('returns undefined for no entities', () => {
      expect(pickMainEntity([])).toBeUndefined();
    });
  });
});
