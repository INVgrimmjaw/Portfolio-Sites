// The featured projects, shared by every portfolio. Every fact here comes from the project's
// own repository (README, source tree or notebook) on github.com/INVgrimmjaw.
//
// Edit this file, not the copies in the sites: `npm run sync` copies it into every site, and
// every deploy does the same. `npm run check` (run on every push too) stops a missing field,
// a repeated id or a broken link from reaching the live site.
//
// To add a project, copy this block into `projects` below. The order of the list is the order
// on every site, and every project count on the sites follows the length of the list.
//
//   {
//     id: 'my-project',           // unique: lowercase letters, digits and dashes
//     repo: 'My-Project',         // the repository's name on GitHub
//     title: 'My project',
//     kind: 'One line on what it is',
//     year: '2027',
//     lang: 'TypeScript',         // the main language
//     cat: 'fullstack',           // a category id from `categories`, other than 'all'
//     visual: 'candles',          // optional, for the car and space sites. Leave it out and
//                                 // they draw a code panel. Built-in: candles, orderbook,
//                                 // network, chat, mcp, drones, cube, sonar, compress. The
//                                 // future site ignores it and draws a glyph from the id.
//     summary: 'Two or three sentences on what it does.',
//     metrics: [{ v: '3x', l: 'what the number measures' }],   // three read best
//     stack: ['TypeScript', 'Node.js'],
//     sections: [
//       { h: 'A heading', p: 'A paragraph.' },
//       { h: 'Another heading', list: ['A point.', 'Another point.'] },
//     ],
//     links: [{ label: 'Repository', url: GH + 'My-Project' }],   // the first is the GitHub button
//   },

const GH = 'https://github.com/INVgrimmjaw/';

export const categories = [
  { id: 'all', label: 'All' },
  { id: 'systems', label: 'Systems and finance' },
  { id: 'fullstack', label: 'Full-stack and AI' },
  { id: 'algo', label: 'Algorithms and simulation' },
  { id: 'games', label: 'Games' },
];

export const projects = [
  {
    id: 'trading',
    repo: 'Trading',
    title: 'Signal Desk',
    kind: 'Trading research and signal engine',
    year: '2026',
    lang: 'Python',
    cat: 'systems',
    visual: 'candles',
    summary:
      'Type a company name and get BUY, SELL or HOLD with an entry zone, stop-loss, targets and the exact price triggers to act on. Every reason is shown, along with the engine\u2019s real, out-of-sample track record.',
    metrics: [
      { v: '40', l: 'signals, each with a measured edge' },
      { v: '250', l: 'stocks in the 2014 to 2024 calibration' },
      { v: '59.9%', l: 'STRONG BUY hit rate at 30 days, out of sample (base 53.1%)' },
    ],
    stack: ['Python', 'FastAPI', 'pandas', 'NumPy', 'scikit-learn', 'yfinance', 'Angel One SmartAPI', 'Groq LLM', 'Telegram Bot API'],
    sections: [
      {
        h: 'Seven tools in one desk',
        list: [
          'Analyze: verdict, score, confidence, reasons, a long or short trade plan with tested exit rules, the chart and every signal with its measured edge.',
          'Scanner: runs the full analysis on a watchlist, your holdings or the Nifty 50/100/200 and ranks the verdicts with entry, stop, target and trigger levels.',
          'Rank: momentum ranking of the Nifty 200 (top 20, re-ranked monthly) with an honest backtest, including the period where it lagged.',
          'Paper: two pretend accounts that follow the app\u2019s advice exactly, so you can see what it would have done with money.',
          'Portfolio, Journal and Alerts: Angel One demat holdings with P&L and trailing stops, every verdict scored once its horizon passes, and a daily job that notifies you.',
        ],
      },
      {
        h: 'How a verdict is made',
        list: [
          'Each signal\u2019s edge is measured, not assumed: calibrate.py replays every signal over 250 stocks (Nifty 200 plus 50 US large caps, 2014 to 2024). Signals with a negative edge vote against their textbook direction.',
          'Edges are also measured per market regime (bull, mixed, bear) and used only where they ranked held-out 2021 to 2024 outcomes better.',
          'The score maps to \u2212100\u2026+100 with calibration quantiles, then blends technicals (0.60), a per-stock gradient-boosted model and news read by an LLM on Groq.',
          'Guards cap confidence when quarterly results fall inside the horizon, in deep downtrends, or when fundamentals are red (losses, profit down 25%+, debt over 2x equity).',
          'Trade plans use ATR stops and targets that plan_sim.py replays on every BUY reading, with gaps through the stop exiting at the open and costs included.',
        ],
      },
      {
        h: 'Data and automation',
        list: [
          'Official NSE/BSE candles from Angel One SmartAPI with automatic TOTP login; splits and bonuses are back-adjusted by comparing against Yahoo\u2019s adjusted series.',
          'Overnight gaps over 30% are flagged (demergers), closes are cross-checked against Yahoo, and any Angel problem falls back to Yahoo with a note on the card.',
          'An end-of-day job merges NSE filings and insider trades, downloads delivery data, scans lists, re-ranks momentum and sends one summary as a Windows toast or a Telegram message.',
          'A Telegram bot answers commands such as /a TCS 10d, /watch, /rank 10 and /paper, and only replies to the owner\u2019s chat id.',
          'Optional stop-loss GTT orders on Angel One: preview first, then a second confirmation; it only ever sends SELL rules for shares you hold.',
        ],
      },
      {
        h: 'Measured honestly',
        p: 'All weights, regimes, score scale and exit rules were fixed with data up to 2024, then tested on Jan 2025 to Dec 2026. At 30 days STRONG BUY was right 59.9% of the time against a 53.1% base rate. SELL readings did not predict declines, so the app treats SELL as \u201cavoid or protect profits\u201d. Tests check that signals at bar t only use bars up to t.',
      },
    ],
    links: [{ label: 'Repository', url: GH + 'Trading' }],
  },
  {
    id: 'lowlatency',
    repo: 'Low-Latenncy-Project',
    title: 'Low-latency market maker',
    kind: 'C++20 engine for Binance Spot',
    year: '2026',
    lang: 'C++',
    cat: 'systems',
    visual: 'orderbook',
    summary:
      'A single-symbol market-making engine. Market data, engine and order gateway each run on a pinned thread and talk through lock-free SPSC queues. Prices are exact int64 fixed-point, and nothing on the hot path locks or allocates.',
    metrics: [
      { v: '3', l: 'pinned threads joined by lock-free SPSC queues' },
      { v: '0', l: 'locks or allocations on the hot path' },
      { v: '4', l: 'run modes: record, backtest, sim, testnet' },
    ],
    stack: ['C++20', 'CMake presets', 'simdjson', 'Boost', 'OpenSSL / Ed25519', 'WebSockets', 'Python tooling', 'Google Cloud VM', 'WSL2'],
    sections: [
      {
        h: 'Architecture',
        list: [
          'core: fixed-point types, SPSC queue, object pool, TSC clock, latency histogram and logging.',
          'marketdata: Binance parser on simdjson, order-book sync from a REST snapshot, order book and WebSocket client.',
          'oms, risk and strategy: an order state machine, PnL, pre-trade risk checks and the market-making strategy.',
          'gateway: a simulated exchange and the Binance WebSocket API gateway with Ed25519 request signing.',
          'engine and backtest: the event loop that ties everything together, plus a recorder and an event-time replayer.',
        ],
      },
      {
        h: 'Four ways to run it',
        list: [
          'record: saves live Binance mainnet market data to binary files, one self-contained file per hour, for days at a time.',
          'backtest: replays recordings against a simulated exchange on an event-time clock; gaps between files replay as book resets.',
          'sim: live mainnet data with a simulated exchange (paper trading).',
          'testnet: real orders on Binance Spot Testnet with fake money. There is deliberately no real-money mode.',
        ],
      },
      {
        h: 'Safety and recovery',
        list: [
          'A kill switch (touch KILL) cancels all orders and blocks new ones; the files are watched by a separate sleeping thread, never by the trading threads.',
          'If the order connection drops, the engine trips its kill switch. On reconnect the gateway cancels open orders, replays missed trades from myTrades and reconciles the balance, logging any POSITION MISMATCH.',
          'Keys never touch the repo or config files.',
        ],
      },
      {
        h: 'Research loop',
        p: 'research.py backtests every recording separately for each parameter combination in parallel, splits the hours in time order into training and test sets, and writes summaries. Every run reports markouts at 1 s, 5 s and 30 s per fill (spread captured versus adverse drift, in bps). A recorder runs on a Google Cloud VM in Mumbai, because Binance refuses US regions.',
      },
    ],
    links: [{ label: 'Repository', url: GH + 'Low-Latenncy-Project' }],
  },
  {
    id: 'social',
    repo: 'Social-Networking-Site',
    title: 'InspyreX',
    kind: 'Social network for hiring stories',
    year: '2026',
    lang: 'TypeScript',
    cat: 'fullstack',
    visual: 'network',
    summary:
      'A social platform where people share how they got hired: stories tied to companies and hiring methods, cheers, follows, private messaging and notifications. One Docker image runs the API and the website behind Caddy, with automatic HTTPS and self-rolling-back deploys.',
    metrics: [
      { v: '12', l: 'feature modules in the API' },
      { v: 'Auto', l: 'rollback when a new version fails its checks' },
      { v: 'HTTP/3', l: 'through Caddy with automatic certificates' },
    ],
    stack: ['TypeScript', 'React 19', 'Vite', 'React Router', 'Express 5', 'Prisma 7', 'PostgreSQL', 'Zod', 'sharp', 'Docker', 'Caddy', 'GitHub Actions'],
    sections: [
      {
        h: 'Features',
        list: [
          'Sign-up with an emailed code, log in with a password or Google; first-time Google users pick a username. JWT access and refresh tokens.',
          'Share a story (hiring method, dates, up to 2,000 words, images); cheer a story once per user; public anonymous stories.',
          'Follow requests (send, cancel, accept, deny) that also decide who can message whom; conversations, messages and notifications.',
          'Explore: search stories by company, author or words, and find people.',
          'Image uploads checked with sharp; a rate-limited contact box (five a day per user).',
        ],
      },
      {
        h: 'How the backend is organised',
        list: [
          'One folder per feature: health, auth, users, posts, feed, explore, companies, images, follows, chat, notifications and contact.',
          'Every module has the same layers: routes, controller, service, a repository that is the only file touching the database, and zod validators.',
          'Features are added or removed by editing the modules list in app.ts; uniform success and error response envelopes.',
        ],
      },
      {
        h: 'Shipping it',
        p: 'Every push to main is typechecked and deployed by GitHub Actions. The deploy script tries the new version first, holds visitors\u2019 requests during the switch and rolls back by itself if the new version fails. In production the API serves the built frontend, exposes /api/health, rate-limits sign-ins and writes, compresses responses and logs every request.',
      },
    ],
    links: [{ label: 'Repository', url: GH + 'Social-Networking-Site' }],
  },
  {
    id: 'noter',
    repo: 'Note-Making-AI',
    title: 'NoterAI',
    kind: 'Notes you manage by talking',
    year: '2026',
    lang: 'TypeScript',
    cat: 'fullstack',
    visual: 'chat',
    summary:
      'A note-taking app with no create, edit or delete buttons. You type or say what you want, such as \u201cremind me to buy milk\u201d or \u201cI bought milk\u201d, and an LLM agent with tool calling works out which notes to change.',
    metrics: [
      { v: '7', l: 'tools the agent can call, all scoped to the user' },
      { v: '10', l: 'steps at most in each tool-calling loop' },
      { v: 'Voice', l: 'input with auto-send after a pause' },
    ],
    stack: ['React 19', 'TypeScript', 'Vite', 'Tailwind CSS 4', 'shadcn/ui', 'Redux Toolkit', 'Express 5', 'Prisma 7', 'PostgreSQL', 'Groq (gpt-oss-120b)', 'Docker', 'nginx'],
    sections: [
      {
        h: 'What makes it work',
        list: [
          'Understands statements, not just commands: \u201cI finished reading\u201d marks the matching reading note as completed.',
          'Tools: create_note, search_notes, search_completed_notes, search_incompleted_notes, update_note, complete_note and delete_note.',
          'Safe matching: stop words are removed and notes ranked by shared words; an exact match wins; on a tie the agent asks which one you meant instead of guessing.',
          'If nothing matches, the agent lists your notes, picks the one with the same meaning and retries with its id.',
        ],
      },
      {
        h: 'Engineering',
        list: [
          'JWT access and refresh tokens in httpOnly cookies, with silent refresh in an Axios interceptor.',
          'Zod validation on every request, Prisma migrations applied on container start, and a health-check route.',
          'Docker Compose runs the nginx-served frontend, the API and PostgreSQL 17 with a persistent volume.',
        ],
      },
    ],
    links: [{ label: 'Repository', url: GH + 'Note-Making-AI' }],
  },
  {
    id: 'mcp',
    repo: 'MCP-gateway-for-WooCommerce-store',
    title: 'MCP gateway for WooCommerce',
    kind: 'One MCP endpoint for a whole team',
    year: '2026',
    lang: 'TypeScript',
    cat: 'fullstack',
    visual: 'mcp',
    summary:
      'An admin registers MCP servers once in a dashboard. Every team member can then use all of their tools through one MCP endpoint, from Claude Code, Cursor or MCP Inspector, and through a chat agent in the dashboard. Built for the Urumi AI FDE internship, round one.',
    metrics: [
      { v: '3', l: 'upstream MCP servers, WooCommerce written from scratch' },
      { v: '1', l: 'endpoint, one code path, one audit log' },
      { v: '1', l: 'Helm chart for Minikube and k3s' },
    ],
    stack: ['TypeScript', 'MCP SDK', 'Express', 'React', 'Prisma 7', 'PostgreSQL', 'WooCommerce REST v3', 'OAuth 1.0a', 'Kubernetes', 'Helm', 'Docker', 'Groq'],
    sections: [
      {
        h: 'Architecture',
        list: [
          'The gateway is one process: UpstreamManager is the MCP client side, McpEndpoint the MCP server side at /mcp, and GatewayService the single code path both the endpoint and the chat agent use to list and call tools.',
          'Every call is routed, given a timeout and written to an audit log in PostgreSQL.',
          'Upstream servers are stateless (a fresh MCP server per request), so any of them can be killed and restarted at any time; the gateway keeps sessions to push tools/list_changed to clients.',
          'The chat agent depends on a small ChatModel interface. Swapping Mistral for Groq meant replacing one class.',
        ],
      },
      {
        h: 'Team features and failure handling',
        list: [
          'Tools are namespaced by server, so one client sees woocommerce__list_orders, utilities__convert_currency and notes__add_note side by side; one prompt can use two servers.',
          'Teammates are invited by link and generate their own API keys. A revoked key fails with 401 on its next call, even inside an open session, and the rejected call is audited.',
          'Disabling a server removes its tools from the chat agent and from external clients at once, through tools/list_changed.',
          'Kill an upstream pod and within about ten seconds it is marked Unreachable and its tools are hidden, while the other servers keep working; it reconnects by itself when Kubernetes restarts it.',
        ],
      },
      {
        h: 'The WooCommerce MCP server',
        p: 'Talks to the store through the official WooCommerce REST API v3, so stock, totals, emails and hooks behave exactly as in WP Admin. Over plain HTTP WooCommerce only accepts consumer keys on requests signed with OAuth 1.0a, so every request is signed with HMAC-SHA256, and responses are trimmed to the useful fields.',
      },
      {
        h: 'On Kubernetes',
        list: [
          'One chart and one namespace: Deployments for WordPress, the three MCP servers, the gateway and the dashboard; StatefulSets with volumes for MariaDB and PostgreSQL.',
          'Every Service is ClusterIP; only the Ingress is public. The WooCommerce MCP server rejects any request without a token that only the gateway pod receives.',
          'Secrets come from a git-ignored file, handed to each container key by key; probes, requests and limits on every workload; Node processes exit cleanly on SIGTERM.',
          'Two-stage images, and an init container that creates the gateway\u2019s tables once PostgreSQL is ready.',
        ],
      },
    ],
    links: [{ label: 'Repository', url: GH + 'MCP-gateway-for-WooCommerce-store' }],
  },
  {
    id: 'drones',
    repo: 'Autonomous-formation-of-Drones-Algorithm-and-simulation',
    title: 'Autonomous drone formation',
    kind: 'Swarm control algorithm and physics simulation',
    year: '2026',
    lang: 'Python',
    cat: 'algo',
    visual: 'drones',
    summary:
      'Seventeen quadcopters fly in formation and morph through the letters I, R, T and E in a PyBullet physics simulation. They avoid each other and obstacles, ride out wind gusts, and re-plan the formation when one drone fails mid-flight.',
    metrics: [
      { v: '17', l: 'Crazyflie drones simulated' },
      { v: '240 Hz', l: 'physics step' },
      { v: '1', l: 'random mid-flight failure, recovered' },
    ],
    stack: ['Python', 'PyBullet', 'NumPy', 'SciPy', 'Jupyter'],
    sections: [
      {
        h: 'Control law',
        list: [
          'Consensus control on a proximity-graph Laplacian rebuilt every step (neighbour radius 2.5 m): u = \u2212\u03b1\u00b7L(x \u2212 r) \u2212 \u03b2\u00b7L\u00b7v.',
          'Adaptive gains: \u03b1 and \u03b2 scale with the mean formation error, high when far off and low once converged.',
          'Inter-drone repulsion inside 1.2 m (safe distance 0.5 m), obstacle repulsion, hover thrust, a centroid hold at 2 m and force clipping.',
        ],
      },
      {
        h: 'Formation switching',
        list: [
          'Every 600 steps the swarm switches letter. The new shape is centred on the swarm and shifted away from obstacles.',
          'Drones are assigned to target slots with the Hungarian algorithm (SciPy linear_sum_assignment), minimising total travel.',
          'Wind gusts change about once a second; five random spherical obstacles are placed in the airspace.',
        ],
      },
      {
        h: 'Fault tolerance',
        p: 'A random drone loses thrust 10 to 15 seconds into the flight and falls. The Laplacian is rebuilt for the active drones only, the current letter is regenerated for sixteen, and the survivors are re-assigned to it.',
      },
    ],
    links: [{ label: 'Repository', url: GH + 'Autonomous-formation-of-Drones-Algorithm-and-simulation' }],
  },
  {
    id: 'cube',
    repo: 'CFOP-Rubik-s-Cube-Solver',
    title: 'CFOP Rubik\u2019s cube solver',
    kind: 'Deterministic solver in standard C++',
    year: '2026',
    lang: 'C++',
    cat: 'algo',
    visual: 'cube',
    summary:
      'A complete Rubik\u2019s cube solver following the speedcuber\u2019s CFOP pipeline. It reads a 54-sticker cube state, simulates real face rotations and outputs the exact move sequence that solves it, with no brute force or search.',
    metrics: [
      { v: '54', l: 'stickers parsed from the input state' },
      { v: '12', l: 'face turns simulated (6 faces, both ways)' },
      { v: '0', l: 'external libraries' },
    ],
    stack: ['C++17', 'Standard library only', 'State simulation'],
    sections: [
      {
        h: 'Solving pipeline',
        list: [
          'White cross: finds the white edges, brings them up, aligns their side colours with the centres and inserts them.',
          'White corners: locates and inserts the corners with right-hand algorithms to finish the first layer.',
          'F2L: solves the middle-layer edges, handling left and right insertions and pulling out misplaced edges.',
          'OLL: detects the yellow pattern (dot, L-shape, line or cross) and orients the last-layer edges.',
          'PLL: aligns the yellow edges with the centres, then positions and orients the yellow corners.',
        ],
      },
      {
        h: 'Input and output',
        p: 'The state is 54 characters, nine per face in the order U, D, L, R, F, B, using W, Y, R, O, G and B. The solution is written as a space-separated list of moves such as UC (U clockwise) or RCC (R counter-clockwise).',
      },
    ],
    links: [{ label: 'Repository', url: GH + 'CFOP-Rubik-s-Cube-Solver' }],
  },
  {
    id: 'uncharted',
    repo: 'uncharted-survival-8',
    title: 'Uncharted Survival 8',
    kind: 'Third-person survival shooter in Unity',
    year: '2025',
    lang: 'C#',
    cat: 'games',
    visual: 'sonar',
    summary:
      'A third-person survival game set in a flooded, overgrown world. You play as Megan: explore, pick up a rifle, fight off zombies with guns and fists, and stay alive, with full main and pause menus.',
    metrics: [
      { v: '3', l: 'zombie AI states: guard, pursue, attack' },
      { v: '120', l: 'player health against 5-damage zombie strikes' },
      { v: 'Video', l: 'gameplay demo available' },
    ],
    stack: ['Unity', 'C#', 'NavMesh AI', 'Animator state machines', 'CharacterController', 'TextMesh Pro'],
    sections: [
      {
        h: 'Player',
        list: [
          'CharacterController movement relative to the camera, with smoothed turning, a sprint that eases up to speed, ground checks, gravity and a timed jump.',
          'Animator states for idle, walk, run, rifle walk and aim, driven from input.',
          'A health bar; when health reaches zero the cursor is released and the player is removed.',
          'Third-person camera with camera switching, a gun script, rifle pickup and a melee punch.',
        ],
      },
      {
        h: 'Zombie AI',
        list: [
          'Guard: wanders between patrol points chosen at random.',
          'Pursue: once the player enters its vision radius, a NavMeshAgent chases the player.',
          'Attack: inside its attack radius it stops, faces the player and raycasts a strike every 3 seconds, dealing damage to the player script it hits.',
          'Each zombie has 100 health, plays a dying animation and is removed seven seconds after death.',
        ],
      },
      {
        h: 'World',
        p: 'Built on a flooded-grounds environment with its own audio, prefabs, weapons, UI pack, sprites and main and pause menus. The full project files and a gameplay video are linked below.',
      },
    ],
    links: [
      { label: 'Repository', url: GH + 'uncharted-survival-8' },
      { label: 'Gameplay video', url: 'https://drive.google.com/file/d/1ma8uFwVBY7fN3mKlDMR9fbU6-jvUwpsa/view' },
    ],
  },
  {
    id: 'compressor',
    repo: 'file-compressor',
    title: 'Data compression portal',
    kind: 'Huffman, RLE and LZ77 in the browser',
    year: '2025',
    lang: 'JavaScript',
    cat: 'algo',
    visual: 'compress',
    summary:
      'A web app that compresses and decompresses text, images and binary files with Huffman coding, run-length encoding and LZ77. It previews uploads, reports the ratio, sizes and time, warns when an algorithm suits a file badly, and downloads the result with its extension preserved.',
    metrics: [
      { v: '3', l: 'algorithms implemented from scratch' },
      { v: 'Any', l: 'file type: text, image or binary' },
      { v: 'Live', l: 'deployed demo' },
    ],
    stack: ['React', 'Tailwind CSS', 'Axios', 'Node.js', 'Express', 'Multer', 'Vercel', 'Render'],
    sections: [
      {
        h: 'Features',
        list: [
          'Upload any file and compress or decompress it with Huffman coding, RLE or LZ77.',
          'Text and image previews before processing.',
          'Statistics: compression ratio, original against compressed size, and processing time.',
          'Warnings when an algorithm is likely to do badly on the chosen file type.',
          'Downloads keep the original file extension.',
        ],
      },
      {
        h: 'Try it here',
        p: 'The panel on this page runs the same three ideas on whatever you type: a real Huffman tree, run-length pairs and an LZ77 sliding window, sized in bits.',
      },
    ],
    links: [
      { label: 'Repository', url: GH + 'file-compressor' },
      { label: 'Live demo', url: 'https://file-compressor-gray.vercel.app' },
    ],
  },
];
