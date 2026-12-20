# Ashwini Anand · future portfolio

A portfolio styled as an interface from the near future. It opens on a cover: a violet
stage with a twisted ring sculpture, and in front of it the portfolio as a glass Mac app
window. The projects follow on a curved wall of poster cards. There is no WebGL and no
three.js: the sculpture is drawn on a 2D canvas and the wall is CSS perspective.

- **Cover.** A Mac-style window (traffic lights, title, search and theme buttons) holding
  the app's own nav, badges, headline, intro, two buttons, a glowing orb whose glass chip
  cycles through the projects, a strip of the stacks used and a status bar with live stats
  and a clock. The ring behind it is about 110 shaded blades, depth-sorted and turning
  slowly; it pauses when off-screen and holds still under "reduce motion". The site's own
  bar stays hidden while the window's nav is in view.

- **Night and day themes.** The page follows the system setting until the visitor picks
  one with the theme button or the `T` key. The new theme spreads out in a circle from the
  button, and the choice is remembered.
- **Command palette.** `Ctrl K` (or `⌘ K` on a Mac) opens one search box for the
  sections, every project, actions (theme, copy email, résumé) and the profile links. It
  works fully from the keyboard and with screen readers (an ARIA combobox).
- **Work.** A curved wall of white-framed cards: the side cards turn in towards the
  viewer, and the one in the middle is the current project. Drag or swipe it (it springs
  to the nearest card), use Prev and Next, the dashes, a sideways scroll or `←` `→`. A
  side card clicked comes to the middle; the middle card opens the project's sheet. Search
  by name, stack or language (`/` focuses the box) and filter by category; with fewer
  cards than fill the curve, the wall stops at its ends instead of looping. Every card
  has a poster made from the data alone, in one of four layouts (badge, dial, slab,
  headline number), so a new project gets one with no artwork.
- **Project sheet.** Opens from the side with the full write-up: metrics, sections,
  stack and links. Each project has its own address (`#work/<id>`) that can be shared,
  the back button closes the sheet, and `←` `→` step between projects.
- **Telemetry.** Count-up tiles, a rating chart with Codeforces rank bands (one line per
  Codeforces account, each toggled from the legend) and a LeetCode tab, the LeetCode
  difficulty split and badges, and a card with a rating line for each Codeforces account.
  The chart can be read with the pointer or, once focused, with the arrow keys; screen
  readers hear each round. The Codeforces ratings refresh from the public API when the
  page loads.
- **Everywhere else.** A sliding highlight in the section nav, a scroll progress bar,
  a full-screen menu on narrow screens, toasts, and `?` for the list of shortcuts.

The native cursor is never changed: the CSS has no `cursor` rules, and nothing follows the
pointer. With "reduce motion" turned on in the system, nothing drifts, slides, counts up or
scrolls on its own, and everything still works.

## No build step

The site is plain HTML, CSS and ES modules in `public/`, with no dependencies. Run it from
the repository root, which first copies the shared content into `public/js/data/`:

```sh
npm run dev:future   # then open http://127.0.0.1:5182/
```

Any other static file server works too, after `npm run sync`.

## Deploy (Firebase Hosting, free Spark plan)

GitHub Actions deploys this site when `"live"` in `../portfolio.config.json` is `future`.
See "Deploying" in the [root README](../README.md) for the one-time setup and for
switching.

A first visit transfers about 0.2 MB (the three fonts are most of it), so the free 360 MB
a day covers roughly 1,800 new visitors. `firebase.json` serves `public/`, keeps the HTML,
CSS and JavaScript fresh, caches the fonts for 30 days, and adds basic security headers.

## Layout

```
public/
  index.html          page shell: bar, cover window, sections, sheet, palette, menu, shortcuts
  css/main.css        all styles: tokens for both themes, components, layouts
  js/main.js          fills the page, wires the palette, theme, keys and nav
  js/ui/work.js       search, filters, the cards, the project sheet and its addresses
  js/ui/carousel.js   the curved wall: layout, spring, drag, wheel, keys, dots
  js/ui/poster.js     the generated project posters
  js/ui/sculpture.js  the ring sculpture behind the cover window (canvas 2D)
  js/ui/palette.js    the command palette
  js/ui/telemetry.js  tiles, chart tabs and legend, LeetCode card, account cards, live refresh
  js/ui/chart.js      the SVG rating chart
  js/ui/glyph.js      the ring dials used on some posters
  js/ui/              also theme, nav, slider, motion, toast, icons and small helpers
  js/data/            profile.js and projects.js, copied from ../content/ (git-ignored)
  fonts/              Inter, Unbounded and JetBrains Mono, with their licences
  404.html            the not-found page
```

To change the content, edit `../content/profile.js` and `../content/projects.js`, not the
copies in `js/data/`: `npm run sync` overwrites those. A project's `visual` field is used
by the car and space sites only; this site draws a poster for every project.

## Credits

See [CREDITS.md](CREDITS.md).
