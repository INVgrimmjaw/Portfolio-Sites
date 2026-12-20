// Builds a portfolio so its Firebase Hosting folder is ready to deploy: syncs the shared
// content, installs and builds where the portfolio needs it, then checks that the folder
// has an index.html.
//
//   node scripts/build.mjs          the live portfolio (or: npm run build)
//   node scripts/build.mjs space    one portfolio
//   node scripts/build.mjs --all    every portfolio, as CI does to catch breakage early
//
// In GitHub Actions it also writes step outputs for the deploy: name, folder, public, project.

import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fail, hostingDir, isMain, portfolio, portfolioNames, projectId, readConfig, ROOT } from './lib.mjs';
import { sync } from './sync.mjs';

function run(cmd, cwd) {
  console.log(`\n> ${cmd}   (in ${path.relative(ROOT, cwd) || '.'})`);
  try {
    execSync(cmd, { cwd, stdio: 'inherit' });
  } catch {
    fail(`"${cmd}" failed in ${path.relative(ROOT, cwd)}.`);
  }
}

export function build(cfg, name) {
  const site = portfolio(cfg, name);
  if (!fs.existsSync(site.dir)) fail(`The ${name} portfolio's folder, ${site.folder}, does not exist.`);
  if (site.install && (process.env.CI || !fs.existsSync(path.join(site.dir, 'node_modules')))) run(site.install, site.dir);
  if (site.build) run(site.build, site.dir);
  const out = hostingDir(site);
  if (!fs.existsSync(path.join(out, 'index.html'))) fail(`${path.relative(ROOT, out)}/index.html is missing after the build.`);
  console.log(`✓ ${name}: ${path.relative(ROOT, out).split(path.sep).join('/')} is ready to deploy.`);
  return { site, out };
}

if (isMain(import.meta.url)) {
  const arg = process.argv[2];
  const cfg = readConfig();
  sync();
  const names = arg === '--all' ? portfolioNames(cfg) : [arg || cfg.live];
  const built = names.map((name) => build(cfg, name));

  const ghOut = process.env.GITHUB_OUTPUT;
  if (ghOut && !arg) {
    const { site, out } = built[0];
    const lines = {
      name: site.name,
      title: site.title || site.name,
      folder: site.folder,
      public: path.relative(ROOT, out).split(path.sep).join('/'),
      project: projectId(cfg),
    };
    fs.appendFileSync(ghOut, Object.entries(lines).map(([k, v]) => `${k}=${v}\n`).join(''));
  }
}
