/*
 * Demo-only backend modules that let Software Templates run fully locally.
 *
 *   idp:publish:local          copies the scaffolded workspace to <outputDir>/<name>
 *                              (stand-in for publish:github / publish:gitlab)
 *   idp:catalog:register-local registers <outputDir>/<name>/catalog-info.yaml as a
 *                              `file` location (stand-in for catalog:register)
 *
 * <outputDir> comes from `idpDemo.outputDir` in app-config.yaml. Relative paths
 * resolve against the backend's working directory (packages/backend in dev).
 *
 * For a real platform, switch the template steps to publish:github and
 * catalog:register, and stop adding these modules in src/index.ts.
 * See docs/pages/customising.md.
 */
import path from 'node:path';
import {
  coreServices,
  createBackendModule,
} from '@backstage/backend-plugin-api';
import { scaffolderActionsExtensionPoint } from '@backstage/plugin-scaffolder-node';
import {
  catalogLocationsExtensionPoint,
  catalogServiceRef,
} from '@backstage/plugin-catalog-node';
import { createPublishLocalAction } from './publishLocal';
import { createRegisterLocalAction } from './registerLocal';

export * from './publishLocal';
export * from './registerLocal';

/** Default for `idpDemo.outputDir`, relative to packages/backend. */
export const DEFAULT_OUTPUT_DIR = '../../generated';

/**
 * Lets the catalog API accept `file` locations as well as `url` ones.
 * Backstage only allows `url` by default.
 */
export const catalogModuleLocalLocations = createBackendModule({
  pluginId: 'catalog',
  moduleId: 'local-locations',
  register(env) {
    env.registerInit({
      deps: { locations: catalogLocationsExtensionPoint },
      async init({ locations }) {
        locations.setAllowedLocationTypes(['url', 'file']);
      },
    });
  },
});

/** Registers the `idp:*` scaffolder actions. */
export const scaffolderModuleLocalPlatform = createBackendModule({
  pluginId: 'scaffolder',
  moduleId: 'local-platform',
  register(env) {
    env.registerInit({
      deps: {
        scaffolder: scaffolderActionsExtensionPoint,
        catalog: catalogServiceRef,
        config: coreServices.rootConfig,
      },
      async init({ scaffolder, catalog, config }) {
        const outputDir = path.resolve(
          config.getOptionalString('idpDemo.outputDir') ?? DEFAULT_OUTPUT_DIR,
        );
        scaffolder.addActions(
          createPublishLocalAction({ outputDir }),
          createRegisterLocalAction({ catalog, allowedDir: outputDir }),
        );
      },
    });
  },
});
