import fs from 'node:fs/promises';
import path from 'node:path';
import { createTemplateAction } from '@backstage/plugin-scaffolder-node';

/** Action id used in `templates/*\/template.yaml`. */
export const PUBLISH_LOCAL_ACTION_ID = 'idp:publish:local';

/** Kebab-case names only: this also guarantees the name can't escape `outputDir`. */
export const REPO_NAME_PATTERN = /^[a-z0-9][a-z0-9-]*$/;

/**
 * `idp:publish:local` stands in for `publish:github` in the demo.
 *
 * It copies the scaffolder workspace (the rendered template skeleton) to
 * `<outputDir>/<name>` so the "repository" can be opened on disk. Running a
 * template again with the same name replaces the earlier output.
 *
 * Outputs:
 *  - `localPath`: absolute path of the generated "repository"
 *  - `catalogInfoPath`: absolute path of its `catalog-info.yaml`
 *
 * @param options.outputDir - absolute directory that generated repositories are written to
 */
export function createPublishLocalAction(options: { outputDir: string }) {
  const outputDir = path.resolve(options.outputDir);

  return createTemplateAction({
    id: PUBLISH_LOCAL_ACTION_ID,
    description:
      'Copies the scaffolded workspace to a local folder (demo stand-in for publishing a repository).',
    examples: [
      {
        description: 'Publish the workspace as generated/wishlist-service',
        example: [
          'steps:',
          '  - id: publish',
          '    action: idp:publish:local',
          '    input:',
          '      name: wishlist-service',
        ].join('\n'),
      },
    ],
    schema: {
      input: {
        name: z =>
          z
            .string()
            .regex(REPO_NAME_PATTERN, 'must be kebab-case, e.g. my-service')
            .describe('Repository / component name'),
      },
      output: {
        localPath: z =>
          z.string().describe('Absolute path of the generated repository'),
        catalogInfoPath: z =>
          z.string().describe('Absolute path of its catalog-info.yaml'),
      },
    },
    async handler(ctx) {
      const target = path.join(outputDir, ctx.input.name);

      await fs.rm(target, { recursive: true, force: true });
      await fs.mkdir(outputDir, { recursive: true });
      await fs.cp(ctx.workspacePath, target, { recursive: true });

      ctx.logger.info(`Published repository to ${target}`);
      ctx.output('localPath', target);
      ctx.output('catalogInfoPath', path.join(target, 'catalog-info.yaml'));
    },
  });
}
