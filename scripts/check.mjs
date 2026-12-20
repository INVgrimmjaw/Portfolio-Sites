// Checks everything a deploy depends on, so a mistake stops here instead of on the live site:
//   - portfolio.config.json and each portfolio's firebase.json
//   - the shared content: every project's fields, ids, categories and links
//   - that every name a site imports from content/ is still exported
//   - that the Run workflow menu in .github/workflows/deploy.yml lists the same portfolios
//
//   node scripts/check.mjs   (or: npm run check). CI runs it on every push and pull request.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { CONTENT_DIR, KEEP_CHOICE, ROOT, WORKFLOW_FILE, contentFiles, portfolio, portfolioNames, projectId, readConfig } from './lib.mjs';
import { sync } from './sync.mjs';

const errors = [];
const warnings = [];
const err = (m) => errors.push(m);
const warn = (m) => warnings.push(m);

const SKIP_DIRS = new Set(['node_modules', 'dist', 'vendor', 'models', 'fonts', '.git', '.firebase']);
function sourceFiles(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) {
      if (!SKIP_DIRS.has(e.name)) sourceFiles(path.join(dir, e.name), out);
    } else if (/\.m?js$/.test(e.name)) out.push(path.join(dir, e.name));
  }
  return out;
}
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');

// 1. Config.
const cfg = readConfig();
const sites = portfolioNames(cfg).map((n) => portfolio(cfg, n));
for (const s of sites) {
  if (!fs.existsSync(s.dir)) {
    err(`${s.name}: its folder, ${s.folder}, does not exist.`);
    continue;
  }
  const fbFile = path.join(s.dir, 'firebase.json');
  try {
    const fb = JSON.parse(fs.readFileSync(fbFile, 'utf8'));
    if (!fb.hosting?.public) err(`${s.folder}/firebase.json has no hosting.public folder.`);
  } catch (e) {
    err(`${s.folder}/firebase.json is missing or not valid JSON (${e.message}).`);
  }
}
if (!projectId(cfg)) warn('firebaseProjectId in portfolio.config.json is still the placeholder, so deploys are skipped until it is set.');

// 2. Bring the sites' copies up to date, then load the content itself.
sync({ quiet: true });
const mods = {};
for (const f of contentFiles()) {
  const file = path.join(CONTENT_DIR, f);
  try {
    mods[f] = await import(pathToFileURL(file).href);
  } catch (e) {
    // For a typo, node --check names the line and points at the spot.
    const syntax = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
    const detail = syntax.status ? syntax.stderr.split('\n').slice(0, 5).join('\n').replace(file, `content/${f}`) : String(e.stack || e.message).split('\n').slice(0, 4).join('\n');
    err(`content/${f} does not load:\n${detail.trim()}`);
  }
}

// 3. Every name a site imports from a content file is exported by it.
const IMPORT_RE = /import\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g;
for (const s of sites.filter((x) => fs.existsSync(x.dir))) {
  for (const file of sourceFiles(s.dir)) {
    const text = fs.readFileSync(file, 'utf8');
    for (const m of text.matchAll(IMPORT_RE)) {
      if (!m[2].startsWith('.')) continue;
      const target = path.resolve(path.dirname(file), m[2]);
      const name = path.basename(target);
      if (path.dirname(target) !== s.contentDir || !mods[name]) continue;
      for (const raw of m[1].split(',')) {
        const imported = raw.trim().split(/\s+as\s+/)[0].trim();
        if (imported && !(imported in mods[name])) err(`${rel(file)} imports "${imported}" from ${name}, but content/${name} no longer exports it.`);
      }
    }
  }
}

// 4. The visuals each site can draw (any other name gets the generic code panel).
const registries = {};
for (const s of sites.filter((x) => fs.existsSync(x.dir))) {
  const file = sourceFiles(s.dir).find((f) => path.basename(f) === 'visuals.js');
  const m = file && fs.readFileSync(file, 'utf8').match(/const REGISTRY = \{([^}]*)\}/);
  if (m) registries[s.name] = new Set(m[1].split(',').map((x) => x.trim()).filter(Boolean));
}

// 5. Projects and categories.
const isText = (v) => typeof v === 'string' && v.trim() !== '';
function checkUrl(where, url) {
  try {
    const u = new URL(url);
    if (!['http:', 'https:', 'mailto:'].includes(u.protocol)) throw new Error();
  } catch {
    err(`${where}: "${url}" is not a full web address (it should start with https://).`);
  }
}
const KNOWN_KEYS = new Set(['id', 'repo', 'title', 'kind', 'year', 'lang', 'cat', 'visual', 'summary', 'metrics', 'stack', 'sections', 'links']);
const P = mods['projects.js'];
let projectCount = 0;
let categoryCount = 0;
if (P) {
  const { projects, categories } = P;
  const catIds = new Set();
  if (!Array.isArray(categories) || !categories.length) err('content/projects.js: `categories` must be a list.');
  else {
    categories.forEach((c, i) => {
      if (!isText(c?.id) || !isText(c?.label)) err(`content/projects.js: category ${i + 1} needs an id and a label.`);
      else if (catIds.has(c.id)) err(`content/projects.js: the category id "${c.id}" is used twice.`);
      else catIds.add(c.id);
    });
    if (!catIds.has('all')) err("content/projects.js: `categories` needs { id: 'all', label: 'All' } for the All filter.");
    categoryCount = catIds.size - (catIds.has('all') ? 1 : 0);
  }
  catIds.delete('all');

  if (!Array.isArray(projects) || !projects.length) err('content/projects.js: `projects` must be a list with at least one project.');
  else {
    projectCount = projects.length;
    const seen = new Set();
    projects.forEach((p, i) => {
      const at = `Project ${i + 1}${isText(p?.title) ? ` ("${p.title}")` : isText(p?.id) ? ` (${p.id})` : ''}`;
      if (!p || typeof p !== 'object') return err(`${at} is not a { ... } block.`);
      for (const k of ['id', 'title', 'kind', 'year', 'lang', 'cat', 'summary']) if (!isText(p[k])) err(`${at}: "${k}" is missing or empty.`);
      for (const k of Object.keys(p)) if (!KNOWN_KEYS.has(k)) warn(`${at}: the sites do not use "${k}". Is it a typo?`);
      if (isText(p.id)) {
        if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.id)) err(`${at}: the id "${p.id}" may only use lowercase letters, digits and single dashes.`);
        if (seen.has(p.id)) err(`${at}: the id "${p.id}" is already used by another project.`);
        seen.add(p.id);
      }
      if (isText(p.cat) && !catIds.has(p.cat)) err(`${at}: "${p.cat}" is not a category. Use one of: ${[...catIds].join(', ')}.`);
      if (!Array.isArray(p.metrics) || p.metrics.some((m) => !isText(m?.v) || !isText(m?.l))) err(`${at}: "metrics" must be a list of { v: '…', l: '…' }.`);
      if (!Array.isArray(p.stack) || !p.stack.length || p.stack.some((x) => !isText(x))) err(`${at}: "stack" must be a list of names, with at least one.`);
      if (!Array.isArray(p.sections) || p.sections.some((s) => !isText(s?.h) || !(isText(s.p) || (Array.isArray(s.list) && s.list.length && s.list.every(isText))))) {
        err(`${at}: "sections" must be a list of { h: '…', p: '…' } or { h: '…', list: ['…'] }.`);
      }
      if (!Array.isArray(p.links) || !p.links.length) err(`${at}: "links" needs at least one link; the first is the GitHub button.`);
      else {
        p.links.forEach((l, j) => {
          if (!isText(l?.label) || !isText(l?.url)) err(`${at}: link ${j + 1} needs a label and a url.`);
          else checkUrl(`${at}, link "${l.label}"`, l.url);
        });
        if (isText(p.links[0]?.url) && !p.links[0].url.includes('github.com')) warn(`${at}: the first link is shown as the GitHub button, but it is not a github.com address.`);
      }
      if (p.visual !== undefined) {
        if (!isText(p.visual)) err(`${at}: "visual" must be a name, or left out.`);
        else for (const [site, names] of Object.entries(registries)) {
          if (!names.has(p.visual)) warn(`${at}: the ${site} site has no "${p.visual}" visual, so it draws a code panel instead.`);
        }
      }
    });
  }
} else if (!errors.length) err('content/projects.js is missing.');

// 6. The profile: web addresses parse, and the computed total is a number.
const PR = mods['profile.js'];
if (PR) {
  const walk = (v, where) => {
    if (typeof v === 'string') {
      if (/^(https?:|mailto:)/.test(v)) checkUrl(where, v);
    } else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${where}.${k}`);
  };
  walk(PR.profile, 'profile');
  if (PR.stats && !Number.isFinite(PR.stats.totalSolved)) err('content/profile.js: stats.totalSolved is not a number.');
}

// 7. The Run workflow menu lists the same portfolios as the config.
if (fs.existsSync(WORKFLOW_FILE)) {
  const m = fs.readFileSync(WORKFLOW_FILE, 'utf8').match(/options:\s*\[([^\]]*)\]/);
  if (!m) err('.github/workflows/deploy.yml: the portfolio options list was not found.');
  else {
    const opts = m[1].split(',').map((x) => x.trim().replace(/^['"]|['"]$/g, ''));
    const want = portfolioNames(cfg);
    const same = opts[0] === KEEP_CHOICE && opts.length === want.length + 1 && want.every((n) => opts.includes(n));
    if (!same) err(`.github/workflows/deploy.yml: the Run workflow menu is [${opts.join(', ')}], but it should be [${[KEEP_CHOICE, ...want].join(', ')}] to match portfolio.config.json.`);
  }
} else warn('.github/workflows/deploy.yml is missing, so nothing deploys automatically.');

// Report. In GitHub Actions the lines also show up as annotations on the run.
const gh = process.env.GITHUB_ACTIONS === 'true';
const enc = (s) => s.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
for (const w of warnings) console.log(gh ? `::warning::${enc(w)}` : `! ${w}`);
for (const e of errors) console.log(gh ? `::error::${enc(e)}` : `✖ ${e}`);
if (errors.length) {
  console.log(`\n${errors.length} problem${errors.length > 1 ? 's' : ''} to fix before this can deploy.`);
  process.exit(1);
}
console.log(`✓ ${projectCount} projects in ${categoryCount} categories, ${sites.length} portfolios, live: ${cfg.live}.`);
