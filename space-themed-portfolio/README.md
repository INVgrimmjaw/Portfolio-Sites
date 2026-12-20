# Ashwini Anand · portfolio

A space-themed, 3D portfolio. Scrolling is a flight: the page starts in low Earth
orbit over the day side of a live Three.js Earth, then heads out past the Moon, a comet,
Mars, the asteroid belt, Jupiter, Saturn, Uranus, Neptune and Pluto to one light-day
(25.9 billion km) from Earth. A gauge reads the
distance from Earth, the light delay and the distance in AU on the way.

The scene is drawn at up to twice the screen's resolution in each direction (about 4K
on a 1080p screen) and filtered down, so stars, edges and type stay sharp.

The cursor is never changed: there are no `cursor` rules and no custom cursor.

## Run it locally

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # static site in dist/
npm run preview    # serves dist/ on http://localhost:4173
```

`npm run dev` and `npm run build` first copy the shared content from `../content/` into
`src/data/`. Node 20.19 or newer is needed (Vite 8).

## Deploy free on Firebase Hosting (Google)

Firebase Hosting's free Spark plan serves static sites like this one at no cost
(10 GB storage, 360 MB/day transfer), with HTTPS and a CDN.

GitHub Actions builds and deploys this site when `"live"` in `../portfolio.config.json` is
`space`. See "Deploying" in the [root README](../README.md) for the one-time setup and for
switching. The site goes live at `https://<project-id>.web.app`. A custom domain can be
added under Hosting in the Firebase console.

`firebase.json` serves `dist/`, caches hashed assets for a year, keeps HTML fresh,
and sets basic security headers.

## Where the content lives

| What | File |
| --- | --- |
| Name, bio, facts, skills, links, résumé | `../content/profile.js` (`profile`) |
| Competitive programming numbers and rating history | `../content/profile.js` (`stats`, `cfHistory`, `cfOtherHistory`, `lcHistory`) |
| The projects, their sheets and links | `../content/projects.js` |
| Regions of space named by the distance gauge | `src/data/zones.js` |
| Page structure and headings | `index.html` |
| Look and layout | `src/styles/main.css` |

`src/data/profile.js` and `src/data/projects.js` are copies of the files in `../content/`
(shared with the car site). Edit the originals: the copies are git-ignored and overwritten.

The ratings of all three Codeforces accounts refresh live from the official Codeforces
API. The LeetCode and CodeChef numbers are copied in by hand (dated in `stats.asOf`),
because those platforms have no public API a browser can call. The problems-solved total
is worked out in `profile.js` from LeetCode, the three Codeforces accounts and CodeChef.

## How it is built

- **Vite** builds a static site; Three.js loads as a separate chunk after the page shell.
- **Three.js** with custom shaders: a Milky Way, nebulae and a far galaxy baked once into
  a cube map; about 16,000 stars drawn as sharp point spreads, the brightest with
  diffraction spikes; Earth with oceans, sunglint, clouds, city lights and a scattering
  atmosphere; the Moon, Mars, Jupiter, Saturn and its rings, Uranus, Neptune, and Pluto
  with its bright heart and its moon Charon; an
  asteroid belt and a comet with ion and dust tails, in front of vivid nebulae and a faint coloured haze that fills the rest of the sky. A half-float
  render target, bloom, a faint lens flare and a supersampling filter finish the frame.
- **Lenis** for smooth scrolling and **GSAP** (ScrollTrigger) for reveals.
- Each project has a live visual: candlesticks with a signal score, an order book,
  a social graph, an agent chat, an MCP gateway diagram, a drone swarm forming
  letters with the Hungarian algorithm, a CSS 3D Rubik's cube, a zombie AI radar,
  and a working Huffman/RLE/LZ77 compressor. A project without a visual of its own gets
  a panel that types out code in its language.
- **Free flight** (Explore): fly the route yourself and find every project as a signal.
- The nav and the project filters have a highlight that slides to the hovered tab before
  any click, and returns to the current one when the pointer leaves.
- The name, headings, tags and figures are drawn in a spectrum gradient (ice blue, violet,
  pink, amber) with a sheen that sweeps across the name; pills, buttons and cards have
  glowing rims that slowly turn. All of it holds still under `prefers-reduced-motion`.
- Ambient sound (a low drone) is generated with WebAudio and is off until the visitor
  turns it on.
- Falls back to a CSS starfield without WebGL2, and calms motion for `prefers-reduced-motion`.
