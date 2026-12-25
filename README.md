# Ashwini Anand · portfolio sites

Three themed versions of one portfolio. All of them read the same profile and project data,
and GitHub Actions deploys whichever one is live to Firebase Hosting on Google's free plan.

| Portfolio | Folder | Theme | Build |
| --- | --- | --- | --- |
| `car` | [`car-themed-portfolio/`](car-themed-portfolio/README.md) | A studio sports car on a turntable, left navigation panel, projects on a sliding track | None: `public/` deploys as it is |
| `space` | [`space-themed-portfolio/`](space-themed-portfolio/README.md) | A flight from low Earth orbit to one light-day out | Vite, to `dist/` |
| `future` | [`future-themed-portfolio/`](future-themed-portfolio/README.md) | An interface from the near future: one screen that never scrolls, a glass app window over a canvas sculpture, with a navbar that swaps the views in place, a curved wall of the same live project demos as the other two sites, command palette, rating chart, night and day themes. No WebGL | None: `public/` deploys as it is |

## What is where

```
portfolio.config.json      which portfolio is live, the Firebase project id, and how each one builds
content/
  profile.js               bio, links, résumé, competitive-programming stats   ← edit here
  projects.js              the projects and their categories                    ← edit here
scripts/                   sync, check, switch, build and serve (plain Node, no packages)
.github/workflows/
  deploy.yml               checks every portfolio and deploys the live one
car-themed-portfolio/      the car site
space-themed-portfolio/    the space site
future-themed-portfolio/   the future site
```

`content/` is the only copy of the data to edit. `npm run sync` copies it into
`car-themed-portfolio/public/js/data/`, `space-themed-portfolio/src/data/` and
`future-themed-portfolio/public/js/data/`. Those copies
are generated: git ignores them, and every deploy makes them fresh. The space site's own
`npm run dev` and `npm run build` sync first by themselves.

## Everyday tasks

Node 22.12 or newer. Run these from this folder.

| Task | Command |
| --- | --- |
| Check the content and config, as CI does | `npm run check` |
| Copy `content/` into every site | `npm run sync` |
| Refresh the future site's fallback copy of the activity numbers (`content/activity.js`) from the profile README's live data | `npm run activity` |
| Run the car site at http://127.0.0.1:5180/ | `npm run dev:car` |
| Run the space site at http://localhost:5173/ | `npm install --prefix space-themed-portfolio`, then `npm run dev:space` |
| Run the future site at http://127.0.0.1:5182/ | `npm run dev:future` |
| See which portfolio is live | `npm run switch` |
| Make another portfolio live | `npm run switch future` (or `car`, `space`), then commit and push |

The space site cannot build or run its dev server on this PC: Windows Application Control
blocks the native part of its build tool. GitHub's Linux machines build it without
trouble.

### Add or change a project

1. Edit `content/projects.js`. A template for a new project is at the top of the file.
   The order of the list is the order on the sites. "Nine projects" and the other counts
   follow the length of the list on every site.
2. `visual` is optional, and all three sites use it. Leave it out, and they
   show a panel that types out code in the project's language, captioned with its stack.
   To give a project a live visual of its own, add a function to each site's `visuals.js`
   (car, space and future) and to `REGISTRY` there.
3. Run `npm run check`. It names any missing field, repeated id, unknown category or broken
   link by project.
4. Commit and push. Every site gets the change, and the live one is deployed.

Open a pull request instead of pushing to `main` to get a preview address first.

## Deploying

Pushing to `main` runs `.github/workflows/deploy.yml`:

1. **Check:** `npm run check`, then a build of every portfolio, so a broken inactive
   portfolio is caught before you switch to it.
2. **Deploy:** builds the live portfolio and deploys its folder to Firebase Hosting with
   that portfolio's own `firebase.json`, which sets its caching and security headers.

| Event | What happens |
| --- | --- |
| Push to `main` | Check, then deploy the live portfolio to `https://<project-id>.web.app` |
| Pull request | Check, then deploy to a preview address that lasts 7 days; a comment on the pull request links it |
| Actions → Deploy portfolio → Run workflow | Pick `car`, `space`, `future` or "keep the current one". A new choice is committed to `portfolio.config.json`, then deployed |

Edits to `.md` files alone do not deploy.

### Switch the live portfolio

Any of these works. The file is the single record of which portfolio is live.

- **On GitHub:** Actions → Deploy portfolio → Run workflow → pick the portfolio → Run.
- **Locally:** `npm run switch space`, then commit and push `portfolio.config.json`.
- **In the GitHub web editor:** change `"live"` in `portfolio.config.json` and commit.

Firebase also keeps earlier releases. Hosting → Release history → Rollback in the Firebase
console puts a previous release back at once, without a new deploy.

### One-time setup

Until steps 2 and 5 are both done, every run still checks and builds, and the deploy step
is skipped with a note that says what is missing.

1. **Firebase project.** In the [Firebase console](https://console.firebase.google.com/),
   add a project. The free Spark plan needs no billing account. Open Build → Hosting and
   click Get started once. You can skip the CLI steps it shows.
2. **Project id.** Put the project id in `portfolio.config.json` in place of
   `your-firebase-project-id`.
3. **Service account.** In the [Google Cloud console](https://console.cloud.google.com/iam-admin/serviceaccounts),
   with the same project selected, create a service account, for example
   `github-deploy`, with these roles:
   - Firebase Hosting Admin
   - API Keys Viewer
   - Service Usage Consumer
   - Firebase Authentication Admin (lets preview addresses work)
4. **Key.** Open the service account → Keys → Add key → Create new key → JSON. A file
   downloads.
5. **Secret.** Push this folder to a GitHub repository (below). In the repository, go to
   Settings → Secrets and variables → Actions → New repository secret. Name it
   `FIREBASE_SERVICE_ACCOUNT` and paste the whole JSON file as its value. Then delete the
   downloaded file.

To put this folder on GitHub for the first time, create an empty repository there and run:

```sh
git init -b main
git add .
git commit -m "Portfolio sites with CI/CD"
git remote add origin https://github.com/INVgrimmjaw/<repository>.git
git push -u origin main
```

### Free-tier limits

- **Firebase Spark:** 10 GB of storage and 360 MB of transfer a day. A first visit costs
  about 4 MB on the car site, 0.4 MB on the space site and 0.3 MB on the future site, so
  they serve roughly 85, 900 and 1,200 new visitors a day.
- **GitHub Actions:** unlimited minutes for a public repository, and 2,000 a month for a
  private one. A run takes about two to three minutes.

## Adding another portfolio later

1. Put it in its own folder, with a `firebase.json` whose `hosting.public` is the folder
   to deploy.
2. Add it under `portfolios` in `portfolio.config.json`:
   - `folder`
   - `content`: where its copy of `content/` goes
   - `install` and `build`: commands, or empty
3. Add its name to the `options` list in `.github/workflows/deploy.yml`.
   `npm run check` fails until the list and the config match.
