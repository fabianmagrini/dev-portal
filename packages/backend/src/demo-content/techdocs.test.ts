/*
 * Builds every TechDocs site in the catalog with `mkdocs build --strict`, the
 * same generator the portal uses (runIn: local). Strict mode fails on broken
 * nav entries and links between pages, which otherwise only show up when
 * someone opens the docs mid-demo.
 *
 * Needs the MkDocs virtualenv from `yarn demo:setup`. Skipped without it.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadConfiguredCatalog, REPO_ROOT } from './loadDemoContent';

const MKDOCS = path.join(REPO_ROOT, '.venv', 'bin', 'mkdocs');
const hasMkdocs = fs.existsSync(MKDOCS);

const sites = loadConfiguredCatalog()
  .entities.filter(
    e => e.entity.metadata.annotations?.['backstage.io/techdocs-ref'],
  )
  .map(e => {
    const ref = e.entity.metadata.annotations![
      'backstage.io/techdocs-ref'
    ].replace(/^dir:/, '');
    return [e.ref, path.resolve(path.dirname(e.file), ref)] as const;
  });

(hasMkdocs ? describe : describe.skip)(
  'TechDocs builds (mkdocs --strict)',
  () => {
    it.each(sites)('%s', (_ref, dir) => {
      const out = fs.mkdtempSync(path.join(os.tmpdir(), 'techdocs-'));
      try {
        execFileSync(MKDOCS, ['build', '--strict', '--quiet', '-d', out], {
          cwd: dir,
          env: { ...process.env, NO_MKDOCS_2_WARNING: '1' },
          stdio: 'pipe',
        });
        expect(fs.existsSync(path.join(out, 'index.html'))).toBe(true);
      } catch (e: any) {
        throw new Error(
          `mkdocs build failed in ${dir}:\n${e.stderr?.toString() ?? e}`,
        );
      } finally {
        fs.rmSync(out, { recursive: true, force: true });
      }
    });
  },
);
