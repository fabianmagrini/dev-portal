/*
 * Checks that the pieces of the demo which repeat the same fact agree with
 * each other: branding, the output directory, the portal's own catalog entry,
 * and the links and commands the docs promise. These drift silently when
 * something is renamed, and then show up as a wrong title or a dead link
 * in front of an audience.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { BACKEND_DIR, REPO_ROOT } from './loadDemoContent';

const read = (rel: string) =>
  fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
const readYaml = (rel: string) => parse(read(rel));

const appConfig = readYaml('app-config.yaml');
const productionConfig = readYaml('app-config.production.yaml');
const rootPackage = JSON.parse(read('package.json'));
const portalEntity = readYaml('catalog-info.yaml');
const docsSite = readYaml('docs/mkdocs.yml');
const orgGroup = parse(read('catalog/org/org.yaml').split(/^---$/m)[0]);
const homeModule = read('packages/app/src/modules/home/homeModule.tsx');
const readme = read('README.md');

describe('branding', () => {
  const title: string = appConfig.app.title;
  const company: string = appConfig.organization.name;

  it('uses one portal title everywhere it appears', () => {
    expect({
      'catalog-info.yaml title': portalEntity.metadata.title,
      'docs/mkdocs.yml site_name': docsSite.site_name,
      'README heading': readme.split('\n')[0].replace(/^# /, '').split(':')[0],
    }).toEqual({
      'catalog-info.yaml title': title,
      'docs/mkdocs.yml site_name': title,
      'README heading': title,
    });
  });

  it('welcomes people to the portal by its title on the home page', () => {
    expect(homeModule).toContain(`Welcome to the ${title}`);
  });

  it('names the company the same way in config and in the org chart', () => {
    expect(orgGroup.spec.type).toBe('organization');
    expect(orgGroup.metadata.title).toBe(company);
    expect(readme).toContain(`**${company}**`);
  });
});

describe('template output directory', () => {
  const outputDir = path.resolve(BACKEND_DIR, appConfig.idpDemo.outputDir);

  it('is generated/ at the repository root', () => {
    expect(outputDir).toBe(path.join(REPO_ROOT, 'generated'));
  });

  it('is gitignored, prettier-ignored and cleared by demo:reset', () => {
    expect(read('.gitignore').split('\n')).toContain('/generated');
    expect(read('.prettierignore')).toMatch(/^\/?generated\/?$/m);
    expect(rootPackage.scripts['demo:reset']).toMatch(/rm -rf generated\b/);
  });
});

describe('the portal’s own catalog entry', () => {
  const docsLink = `/docs/default/component/${portalEntity.metadata.name}`;

  it('is linked from the home page by its current name', () => {
    expect(homeModule).toContain(docsLink);
  });

  it('is loaded by both the dev and production config', () => {
    for (const config of [appConfig, productionConfig]) {
      const rootTargets: string[] = config.catalog.locations.map(
        (l: { target: string }) => l.target,
      );
      const catalogRoot = rootTargets.find(t => t.endsWith('catalog/all.yaml'));
      expect(catalogRoot).toBeDefined();
      expect(read('catalog/all.yaml')).toContain('../catalog-info.yaml');
    }
  });
});

describe('documentation', () => {
  const pagesDir = path.join(REPO_ROOT, 'docs', docsSite.docs_dir);
  const pages = fs.readdirSync(pagesDir).filter(f => f.endsWith('.md'));
  const navPages: string[] = docsSite.nav.map(
    (entry: Record<string, string>) => Object.values(entry)[0],
  );

  it('lists every page in the docs nav', () => {
    expect([...navPages].sort()).toEqual([...pages].sort());
  });

  it('links from the README to every docs page except the overview', () => {
    for (const page of pages.filter(p => p !== 'index.md')) {
      expect(readme).toContain(`docs/pages/${page}`);
    }
  });

  // mkdocs --strict checks links between docs pages; this covers the README,
  // which GitHub renders but mkdocs never sees.
  it.each(
    [...readme.matchAll(/\]\(([^)#\s]+)(#[^)]*)?\)/g)]
      .map(m => m[1])
      .filter(href => !/^[a-z]+:/i.test(href)),
  )('README link %s points at a file that exists', href => {
    expect(fs.existsSync(path.join(REPO_ROOT, href))).toBe(true);
  });

  it.each([...readme.matchAll(/^\| `yarn ([\w:-]+)`/gm)].map(m => m[1]))(
    'README command `yarn %s` is a root script',
    script => {
      expect(rootPackage.scripts).toHaveProperty([script]);
    },
  );
});
