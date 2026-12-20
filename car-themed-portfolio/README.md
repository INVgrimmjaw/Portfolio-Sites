# Ashwini Anand · sports-car portfolio

A 3D portfolio set in a dark car studio. A sports car turns on a turntable. As the page
scrolls, the camera moves around the car, and the projects slide past side by side.

- **Left panel:** the navigation (Home, About, Projects, Problem solving, Contact), with a
  sliding highlight. It also holds a small dashboard: speed from the scroll speed, the
  gear (the section number), shift lights and lap progress. Below 900 px wide it becomes
  a drawer opened from the Menu button.
- **Home:** a paint configurator with seven paints, headlights, doors and a turntable
  switch.
- **Projects:** a pinned horizontal track. Scrolling down, a sideways trackpad swipe,
  dragging, the arrow buttons or the arrow keys all slide the cards. Each card opens a full
  project sheet. Filters narrow the track by kind.
- **Problem solving:** five gauges, a card for each of the three Codeforces accounts
  (rating, rank and a rating line), the Codeforces and LeetCode rating traces, and the
  LeetCode difficulty split. One call to the public Codeforces API refreshes all three
  accounts when the page loads. The problems-solved total adds LeetCode, the three
  Codeforces accounts (problems solved on more than one count once) and CodeChef.
- **Contact:** email with a copy button, and profile links.

The native cursor is never changed: the CSS has no `cursor` rules.

## No build step

The site is plain HTML, CSS and ES modules in `public/`. An import map in `index.html`
points `three`, `three/addons/` and `lenis` at copies in `public/vendor/`, so it needs no
npm install, bundler or Node at runtime. This also means it works on this machine, where
Windows Application Control blocks the native build tool that the space-themed site
needs.

Run it from the repository root, which first copies the shared content into
`public/js/data/`:

```sh
npm run dev:car      # then open http://127.0.0.1:5180/
```

Any other static file server works too, after `npm run sync`. It must send `.wasm` files
as `application/wasm`. Python's `http.server` and Firebase Hosting both do.

Add `?q=low` or `?q=high` to the URL to force a quality level. By default it picks
"low" on touch devices and on devices with under 4 GB of memory, and "high" otherwise.
When the level is not forced, "high" drops to a lighter mode if the first seconds run
slowly. Either way the page never renders below one pixel per CSS pixel.

## Deploy (Firebase Hosting, free Spark plan)

GitHub Actions deploys this site when `"live"` in `../portfolio.config.json` is `car`. See
"Deploying" in the [root README](../README.md) for the one-time setup and for switching.

`firebase.json` serves `public/`. It keeps the HTML, CSS and app JavaScript fresh,
caches the vendor libraries, fonts and car model for a week, and adds basic security
headers.

## Layout

```
public/
  index.html            page shell, import map, sidebar, sections, project sheet
  css/main.css          all styles
  js/main.js            builds the page, smooth scroll, frame loop, starts the 3D scene
  js/three/garage.js    the 3D studio: car, paints, floor, sky, camera keyframes
  js/ui/                sidebar, track, sheet, telemetry, loader, visuals, slider, icons
  js/data/              profile.js and projects.js, copied from ../content/ (git-ignored)
  models/car-concept/   the car (glTF with Draco geometry and KTX2 textures)
  vendor/               three.js 0.187 and Lenis 1.3.31, with their licences
  fonts/                Inter and JetBrains Mono, with their licences
```

To change the content, edit `../content/profile.js` and `../content/projects.js`, not the
copies in `js/data/`: `npm run sync` overwrites those.

## Credits

The car is "Car Concept" by Eric Chadwick, Darmstadt Graphics Group (CC BY 4.0). See
[CREDITS.md](CREDITS.md) for it and the other third-party parts.
