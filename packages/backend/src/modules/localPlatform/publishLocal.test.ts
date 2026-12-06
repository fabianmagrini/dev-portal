import fs from 'node:fs';
import path from 'node:path';
import { createMockDirectory } from '@backstage/backend-test-utils';
import { createMockActionContext } from '@backstage/plugin-scaffolder-node-test-utils';
import { createPublishLocalAction, REPO_NAME_PATTERN } from './publishLocal';

describe('idp:publish:local', () => {
  const workspace = createMockDirectory();
  const output = createMockDirectory();

  beforeEach(() => {
    output.clear();
    workspace.setContent({
      'catalog-info.yaml': 'kind: Component',
      'src/index.ts': 'console.log("hi")',
      '.github/workflows/ci.yaml': 'name: ci',
    });
  });

  const run = async (name: string) => {
    const action = createPublishLocalAction({ outputDir: output.path });
    const ctx = createMockActionContext({
      input: { name },
      workspacePath: workspace.path,
    });
    await action.handler(ctx);
    return ctx;
  };

  it('copies the whole workspace, including dotfiles, to <outputDir>/<name>', async () => {
    await run('wishlist-service');

    expect(output.content()).toEqual({
      'wishlist-service': {
        'catalog-info.yaml': 'kind: Component',
        src: { 'index.ts': 'console.log("hi")' },
        '.github': { workflows: { 'ci.yaml': 'name: ci' } },
      },
    });
  });

  it('outputs the repository path and its catalog-info.yaml path', async () => {
    const ctx = await run('wishlist-service');
    const repo = path.join(output.path, 'wishlist-service');

    expect(ctx.output).toHaveBeenCalledWith('localPath', repo);
    expect(ctx.output).toHaveBeenCalledWith(
      'catalogInfoPath',
      path.join(repo, 'catalog-info.yaml'),
    );
  });

  it('replaces the output of an earlier run with the same name', async () => {
    output.setContent({ 'wishlist-service': { 'stale.txt': 'old' } });

    await run('wishlist-service');

    const repo = path.join(output.path, 'wishlist-service');
    expect(fs.existsSync(path.join(repo, 'stale.txt'))).toBe(false);
    expect(fs.existsSync(path.join(repo, 'catalog-info.yaml'))).toBe(true);
  });

  it('creates the output directory if it does not exist yet', async () => {
    const nested = path.join(output.path, 'does', 'not', 'exist');
    const action = createPublishLocalAction({ outputDir: nested });
    await action.handler(
      createMockActionContext({
        input: { name: 'svc' },
        workspacePath: workspace.path,
      }),
    );
    expect(fs.existsSync(path.join(nested, 'svc', 'catalog-info.yaml'))).toBe(
      true,
    );
  });

  describe('name validation', () => {
    it.each(['wishlist-service', 'a', 'svc2', '9lives'])('accepts %s', name =>
      expect(REPO_NAME_PATTERN.test(name)).toBe(true),
    );

    // Anything that could escape outputDir, or isn't a valid entity name, is rejected.
    it.each([
      '../evil',
      'a/b',
      '/abs',
      'UpperCase',
      '-leading',
      '',
      'has space',
    ])('rejects %j', name => expect(REPO_NAME_PATTERN.test(name)).toBe(false));
  });
});
