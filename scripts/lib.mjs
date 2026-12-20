// Shared helpers for the scripts: where things are, and reading portfolio.config.json.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const CONFIG_FILE = path.join(ROOT, 'portfolio.config.json');
export const CONTENT_DIR = path.join(ROOT, 'content');
export const WORKFLOW_FILE = path.join(ROOT, '.github', 'workflows', 'deploy.yml');
export const PLACEHOLDER_PROJECT = 'your-firebase-project-id';
export const KEEP_CHOICE = 'keep the current one';

export function fail(message) {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
}

/** True when the calling module was run directly (node scripts/x.mjs), not imported. */
export const isMain = (url) => process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === url;

export function readConfig() {
  let cfg;
  try {
    cfg = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
  } catch (err) {
    fail(`portfolio.config.json could not be read: ${err.message}`);
  }
  if (!cfg.portfolios || typeof cfg.portfolios !== 'object' || !Object.keys(cfg.portfolios).length) {
    fail('portfolio.config.json needs a "portfolios" list.');
  }
  if (!cfg.portfolios[cfg.live]) {
    fail(`"live" in portfolio.config.json is "${cfg.live}", which is not one of: ${portfolioNames(cfg).join(', ')}.`);
  }
  return cfg;
}

export const portfolioNames = (cfg) => Object.keys(cfg.portfolios);

/** One portfolio's settings, with absolute paths added. */
export function portfolio(cfg, name) {
  const p = cfg.portfolios[name];
  if (!p) fail(`There is no portfolio called "${name}". Choose one of: ${portfolioNames(cfg).join(', ')}.`);
  const dir = path.join(ROOT, p.folder);
  return { name, ...p, dir, contentDir: path.join(dir, p.content) };
}

/** The folder Firebase Hosting serves for a portfolio, read from its firebase.json. */
export function hostingDir(site) {
  const file = path.join(site.dir, 'firebase.json');
  let fb;
  try {
    fb = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    fail(`${site.folder}/firebase.json could not be read: ${err.message}`);
  }
  if (!fb.hosting?.public) fail(`${site.folder}/firebase.json has no hosting.public folder.`);
  return path.join(site.dir, fb.hosting.public);
}

/** The Firebase project to deploy to, or '' while the placeholder is still in place. */
export function projectId(cfg) {
  const id = String(cfg.firebaseProjectId || '').trim();
  return id === PLACEHOLDER_PROJECT ? '' : id;
}

export const contentFiles = () => fs.readdirSync(CONTENT_DIR).filter((f) => f.endsWith('.js')).sort();
