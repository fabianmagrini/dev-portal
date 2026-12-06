import path from 'node:path';
import { mockServices, startTestBackend } from '@backstage/backend-test-utils';
import { scaffolderActionsExtensionPoint } from '@backstage/plugin-scaffolder-node';
import { catalogLocationsExtensionPoint } from '@backstage/plugin-catalog-node';
import { catalogServiceMock } from '@backstage/plugin-catalog-node/testUtils';
import { createMockActionContext } from '@backstage/plugin-scaffolder-node-test-utils';
import {
  catalogModuleLocalLocations,
  PUBLISH_LOCAL_ACTION_ID,
  REGISTER_LOCAL_ACTION_ID,
  scaffolderModuleLocalPlatform,
} from '.';

describe('local platform backend modules', () => {
  it('allows `file` locations in addition to `url`', async () => {
    const locations = { setAllowedLocationTypes: jest.fn() };

    await startTestBackend({
      extensionPoints: [[catalogLocationsExtensionPoint, locations]],
      features: [catalogModuleLocalLocations],
    });

    expect(locations.setAllowedLocationTypes).toHaveBeenCalledWith([
      'url',
      'file',
    ]);
  });

  it('registers both idp:* actions with the configured output directory', async () => {
    const scaffolder = { addActions: jest.fn() };

    await startTestBackend({
      extensionPoints: [[scaffolderActionsExtensionPoint, scaffolder]],
      features: [
        scaffolderModuleLocalPlatform,
        catalogServiceMock.factory(),
        mockServices.rootConfig.factory({
          data: { idpDemo: { outputDir: '/tmp/dev-portal-out' } },
        }),
      ],
    });

    const actions = scaffolder.addActions.mock.calls.flat();
    expect(actions.map(a => a.id)).toEqual([
      PUBLISH_LOCAL_ACTION_ID,
      REGISTER_LOCAL_ACTION_ID,
    ]);
  });

  it('defaults the output directory to <repo>/generated when not configured', async () => {
    const scaffolder = { addActions: jest.fn() };

    await startTestBackend({
      extensionPoints: [[scaffolderActionsExtensionPoint, scaffolder]],
      features: [scaffolderModuleLocalPlatform, catalogServiceMock.factory()],
    });

    // The register action only accepts files under the output dir, so its
    // error message shows which directory was resolved.
    const register = scaffolder.addActions.mock.calls
      .flat()
      .find(a => a.id === REGISTER_LOCAL_ACTION_ID);
    await expect(
      register.handler(
        createMockActionContext({
          input: { catalogInfoPath: '/elsewhere.yaml' },
        }),
      ),
    ).rejects.toThrow(path.resolve('../../generated'));
  });
});
