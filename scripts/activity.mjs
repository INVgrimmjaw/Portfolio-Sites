// Refreshes content/activity.js, the fallback copy of the numbers the future portfolio's
// Activity view shows. The view loads them live from the profile README's data.json, which a
// GitHub workflow in INVgrimmjaw/INVgrimmjaw redraws every day; this copy is used only when
// that file cannot be reached.
//
//   node scripts/activity.mjs     (or: npm run activity)

import fs from 'node:fs';
import path from 'node:path';
import { CONTENT_DIR, fail, isMain } from './lib.mjs';

export const SOURCE = 'https://raw.githubusercontent.com/INVgrimmjaw/INVgrimmjaw/output/data.json';
const PLATFORMS = ['github', 'codeforces', 'leetcode', 'codechef'];

const active = (list) => (list || []).filter((d) => d[1] > 0);
/** Day lists as code, a few days to a line. */
const lines = (list) => {
  const out = [];
  for (let i = 0; i < list.length; i += 6) out.push('      ' + list.slice(i, i + 6).map((d) => JSON.stringify(d)).join(', ') + ',');
  return out.join('\n');
};

export async function refresh() {
  const res = await fetch(SOURCE, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) fail(`Could not read ${SOURCE}: ${res.status} ${res.statusText}`);
  const d = await res.json();
  const gh = d.github;
  if (!gh?.days?.length) fail(`${SOURCE} has no GitHub calendar.`);
  const days = {
    github: [...new Map([...active(gh.allDays), ...active(gh.days)])].sort((a, b) => (a[0] < b[0] ? -1 : 1)),
    codeforces: active(d.codeforces?.days),
    leetcode: active(d.leetcode?.days),
    codechef: active(d.codechef?.days),
  };
  const body = `// Active days coding: the fallback copy of what the future portfolio's Activity view shows.
//
// The view loads these numbers live from the profile README's data.json, which a GitHub
// workflow redraws every day (INVgrimmjaw/INVgrimmjaw, branch output). This copy is used only
// when that file cannot be reached. Refresh it with \`npm run activity\`; do not edit it by hand.

export const activitySource = '${SOURCE}';

export const activity = {
  asOf: '${d.renderedAt.slice(0, 10)}',
  // The heatmap's span: the last year, as GitHub's contribution calendar shows it.
  calendar: ['${gh.days[0][0]}', '${gh.days.at(-1)[0]}'],
  // Codeforces accounts counted together.
  accounts: ${d.codeforces?.accounts?.length ?? 3},
  // [day, count] for every active day on record: GitHub contributions, and submissions on the others.
  days: {
${PLATFORMS.map((p) => `    ${p}: [\n${lines(days[p])}\n    ],`).join('\n')}
  },
};
`;
  const file = path.join(CONTENT_DIR, 'activity.js');
  fs.writeFileSync(file, body);
  console.log(`Wrote content/activity.js: ${PLATFORMS.map((p) => `${p} ${days[p].length} days`).join(', ')}, as of ${d.renderedAt.slice(0, 10)}.`);
}

if (isMain(import.meta.url)) await refresh();
