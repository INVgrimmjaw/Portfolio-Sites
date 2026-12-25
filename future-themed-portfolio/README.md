# Ashwini Anand · future portfolio

A portfolio styled as an interface from the near future, on one screen that never scrolls. A
dark violet stage fills the whole window, with a twisted ring sculpture turning in it, and
in front of it the portfolio is an app window of fully clear, lustrous glass: the sculpture
shows through it untouched, a bright rim catches the light along its edges, and now and then
a slow glint slides across it. The boxes inside shine the same way: buttons, the navbar's
highlight, chips, tiles, cards and dialogs carry a sheen and edges lit from the top-left.
Only the skill chips on Profile stay flat.
The navbar at its top swaps the views in place: Home, Profile, Projects, Telemetry,
Activity and Contact. There is no WebGL and no three.js: the sculpture is drawn on a 2D canvas and the
project wall is CSS perspective.

- **One screen.** The page itself never scrolls. Each navbar link shows its view inside the
  window, with a sliding highlight under the current one and a short entrance. Every view
  has its own address (`#home`, `#profile`, `#work`, `#telemetry`, `#activity`, `#contact`), so
  links can be shared and the back button steps through the views. The views are sized to
  fit desktop and laptop screens down to about 1024 × 650; on a phone, a long view
  (profile, telemetry, activity, contact) scrolls inside the window, and the navbar becomes a
  full-screen menu.
- **Home.** Flat badges, the headline, the intro, two flat buttons, and a glass chip that
  cycles through the projects, each with its one-line description and language (a click
  opens that project).
- **Projects.** A curved wall of cards in clear, lustrous glass frames, like the window.
  The one in the middle is the current project, set back and a little smaller; the side
  cards turn in towards the viewer and grow towards their outer edge. The sizes come only
  from depth, so each side card's near edge meets the middle card's edge at the same
  height and the wall reads as the inside of one ring. Each card shows the project's
  live demo, the same as on the car and space sites (an order book, candles, a drone swarm,
  a cube solver and so on); only the cards in sight run, and only while the view is open.
  Drag or swipe the wall (it springs to the nearest card), use Prev and Next, the dashes,
  the mouse wheel or `←` `→`. A side card clicked comes to the middle; the middle card
  opens the project's sheet. Search by name, stack or language (`/` focuses the box) and
  filter by category; with fewer cards than fill the curve, the wall stops at its ends
  instead of looping.
- **Project sheet.** Opens from the side with the live demo at full size and the full
  write-up: metrics, sections, stack and links. Each project has its own address
  (`#work/<id>`), the back button closes the sheet, and `←` `→` step between projects.
- **Telemetry.** Count-up tiles, a rating chart with Codeforces rank bands (one line per
  Codeforces account, each toggled from the legend) and a LeetCode tab with the difficulty
  split, contest stats and badges, beside a card with a rating line for each Codeforces
  account. Every line is a neon tube (a hot pale core, the colour, a soft glow): each
  Codeforces account has its own colour (blue, red, green) in the legend, the chart and its
  card, LeetCode's line is pink, and the solved split is three tubes (LeetCode pink,
  Codeforces blue, CodeChef green). Every line casts a soft shade of its colour down to the
  axis; the main line's rounds are glowing beads, and the round under the pointer lights up
  with a halo and a pulsing ring. The chart can be read with the pointer or, once
  focused, with the arrow keys; screen readers hear each round. The Codeforces ratings refresh from the public API when
  the page loads.
- **Activity.** Active days coding on GitHub, Codeforces (all three accounts together),
  LeetCode and CodeChef. An all-time summary (active days on any platform, the longest
  streak, and how the contributions and submissions split between the platforms) sits beside
  a tile per platform. Below, the last 12 months: a neon line per platform, week by week
  (GitHub green, Codeforces blue, LeetCode pink, CodeChef red, as in the profile README), over
  a heatmap of every day in solid neon green, which stands out from the violet behind the glass. The pointer reads a week or a day; the arrow keys step through the
  weeks. The numbers load live from the profile README's `data.json`, which its workflow
  redraws every day; `content/activity.js` is the copy used until then, or if that file
  cannot be reached (`npm run activity` refreshes it).
- **Night and day themes.** At night the window is fully clear glass, with no tint or blur;
  the cards are lightly tinted glass and the text has a soft dark outline, so it stays
  readable over the sculpture. By day the glass is lightly frosted, just enough for dark
  text. Every visit opens in the night theme, whatever the system setting. The theme button
  or the `T` key switches it; the new theme spreads out in a circle from the button, and the
  switch lasts for the rest of the visit in that tab.
- **Command palette.** `Ctrl K` (or `⌘ K` on a Mac) opens one search box for the views,
  every project, actions (theme, copy email, résumé) and the profile links. It works fully
  from the keyboard and with screen readers (an ARIA combobox).
- **Keys.** `1`–`5` open the five views, `/` searches the projects, `T` switches the theme,
  `Esc` closes whatever is open and `?` lists every shortcut.

The native cursor is never changed: the CSS has no `cursor` rules, and nothing follows the
pointer. With "reduce motion" turned on in the system, nothing drifts, slides or counts up,
the demos show one still frame, and everything still works.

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

A first visit transfers about 0.3 MB (the three fonts are most of it), so the free 360 MB
a day covers roughly 1,200 new visitors. `firebase.json` serves `public/`, keeps the HTML,
CSS and JavaScript fresh, caches the fonts for 30 days, and adds basic security headers.

## Layout

```
public/
  index.html          page shell: stage, app window with its navbar and five views, sheet,
                      palette, menu, shortcuts
  css/main.css        all styles: tokens for both themes, components, layouts
  js/main.js          fills the views, wires the palette, theme, keys and navbar
  js/ui/nav.js        the view router: navbar, addresses, back and forward, the phone menu
  js/ui/work.js       search, filters, the cards, the project sheet and its addresses,
                      and starting or stopping the live demos
  js/ui/carousel.js   the curved wall: layout, spring, drag, wheel, keys, dots
  js/ui/visuals.js    the live project demos, shared with the car and space sites
  js/ui/sculpture.js  the ring sculpture on the stage behind the window (canvas 2D)
  js/ui/palette.js    the command palette
  js/ui/telemetry.js  tiles, chart tabs and legend, LeetCode card, account cards, live refresh
  js/ui/chart.js      the SVG rating chart
  js/ui/activity.js   the Activity view: summary, platform tiles, weekly lines and heatmap
  js/ui/              also theme, slider, motion, toast, icons and small helpers
  js/data/            profile.js, projects.js and activity.js, copied from ../content/
                      (git-ignored)
  fonts/              Inter, Unbounded and JetBrains Mono, with their licences
  404.html            the not-found page
```

To change the content, edit `../content/profile.js` and `../content/projects.js`, not the
copies in `js/data/`: `npm run sync` overwrites those. A project's `visual` field picks its
live demo, as on the other two sites; without one, the card types out code in the
project's language. A new demo goes into `js/ui/visuals.js` here and in the other sites'.

## Credits

See [CREDITS.md](CREDITS.md).
