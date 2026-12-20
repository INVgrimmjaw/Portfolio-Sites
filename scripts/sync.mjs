// Copies the shared content (content/*.js) into every portfolio listed in
// portfolio.config.json. The copies are generated: git ignores them, and each one starts with
// a line saying where to edit instead. A copy is only rewritten when it changed, so a running
// dev server does not reload for nothing.
//
//   node scripts/sync.mjs     (or: npm run sync)

import fs from 'node:fs';
import path from 'node:path';
import { CONTENT_DIR, contentFiles, isMain, portfolio, portfolioNames, readConfig } from './lib.mjs';

const MARK = '// GENERATED from content/';
const banner = (file) => `${MARK}${file} by \`npm run sync\`. Edit that file: changes made here are overwritten.\n`;

export function sync({ quiet = false } = {}) {
  const cfg = readConfig();
  const files = contentFiles();
  let written = 0;
  for (const name of portfolioNames(cfg)) {
    const site = portfolio(cfg, name);
    fs.mkdirSync(site.contentDir, { recursive: true });
    for (const file of files) {
      const out = banner(file) + fs.readFileSync(path.join(CONTENT_DIR, file), 'utf8');
      const dest = path.join(site.contentDir, file);
      if (fs.existsSync(dest) && fs.readFileSync(dest, 'utf8') === out) continue;
      fs.writeFileSync(dest, out);
      written++;
    }
    // Remove copies whose source was deleted or renamed in content/.
    for (const file of fs.readdirSync(site.contentDir)) {
      if (!file.endsWith('.js') || files.includes(file)) continue;
      const dest = path.join(site.contentDir, file);
      if (fs.readFileSync(dest, 'utf8').startsWith(MARK)) {
        fs.rmSync(dest);
        written++;
      }
    }
  }
  if (!quiet) console.log(written ? `Synced content/ into ${portfolioNames(cfg).length} portfolios (${written} files updated).` : 'Content is already in sync.');
  return written;
}

if (isMain(import.meta.url)) sync();
