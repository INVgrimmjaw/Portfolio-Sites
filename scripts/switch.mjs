// Shows or changes which portfolio is live. The choice is the "live" value in
// portfolio.config.json; pushing that change to main deploys the new portfolio.
//
//   node scripts/switch.mjs          show the live portfolio and the choices
//   node scripts/switch.mjs space    make the space portfolio live

import fs from 'node:fs';
import { CONFIG_FILE, fail, isMain, portfolioNames, readConfig } from './lib.mjs';

export function switchTo(name) {
  const cfg = readConfig();
  if (!cfg.portfolios[name]) fail(`There is no portfolio called "${name}". Choose one of: ${portfolioNames(cfg).join(', ')}.`);
  if (cfg.live === name) return false;
  // Change only the "live" value, so the rest of the file keeps its layout.
  const text = fs.readFileSync(CONFIG_FILE, 'utf8');
  const next = text.replace(/("live"\s*:\s*)"[^"]*"/, `$1"${name}"`);
  if (next === text) fail('Could not find "live" in portfolio.config.json.');
  fs.writeFileSync(CONFIG_FILE, next);
  return true;
}

if (isMain(import.meta.url)) {
  const name = process.argv[2];
  const cfg = readConfig();
  if (!name) {
    console.log(`Live portfolio: ${cfg.live} (${cfg.portfolios[cfg.live].title})`);
    console.log(`Choices: ${portfolioNames(cfg).join(', ')}. Switch with: npm run switch <name>`);
  } else if (switchTo(name)) {
    console.log(`The ${name} portfolio is now live in portfolio.config.json.`);
    console.log('Commit and push that file to main, and the deploy switches over.');
  } else {
    console.log(`The ${name} portfolio is already the live one.`);
  }
}
