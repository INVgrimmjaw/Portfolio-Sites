// Personal details, links and competitive-programming numbers, shared by both portfolios.
//
// Edit this file, not the copies in the sites: `npm run sync` copies it into
// car-themed-portfolio and space-themed-portfolio, and every deploy does the same.
//
// Stats were read from the public profiles on 18 Dec 2026, and Codeforces on 20 Dec 2026.
// Only the Codeforces ratings refresh live in the browser; the rest are updated by hand.

export const profile = {
  first: 'Ashwini',
  last: 'Anand',
  role: 'Software engineer',
  school: 'IIT Roorkee',
  email: 'anandashwin1201@gmail.com',
  intro:
    'IIT Roorkee graduate who builds across the stack: low-latency C++ engines, ' +
    'full-stack TypeScript platforms, AI agents, simulations and games.',
  bio: [
    'I have a strong interest in software engineering, systems and problem-solving, and I like to know how things work under the hood before I trust them.',
    'Most of what I build is real-world and end to end: a C++20 market maker whose hot path never locks or allocates, a trading research desk that measures every signal before it is allowed to vote, an MCP gateway on Kubernetes, AI agents that manage notes from plain speech, and a drone swarm that re-forms when one of its members fails.',
    'Away from projects I solve problems competitively: Expert on Codeforces, with 92 rated rounds across three accounts, top 10.45% in LeetCode contests, and more than 1,000 problems solved across platforms.',
  ],
  facts: [
    { k: 'Education', v: 'IIT Roorkee, graduate' },
    { k: 'Core languages', v: 'C++, TypeScript, Python, C#' },
    { k: 'Codeforces', v: 'Expert, 1668 · 3 accounts' },
    { k: 'Open to', v: 'Full-stack and systems work' },
  ],
  stackA: ['C++20', 'TypeScript', 'Python', 'C#', 'C', 'JavaScript', 'React', 'React Native', 'Next.js', 'Node.js', 'Express', 'FastAPI', 'Django', 'Tailwind CSS'],
  stackB: ['PostgreSQL', 'Prisma', 'MySQL', 'MongoDB', 'Redis', 'Kafka', 'RabbitMQ', 'Docker', 'Kubernetes', 'Helm', 'AWS', 'Google Cloud', 'Firebase', 'Linux', 'Unity', 'Unreal Engine', 'PyBullet', 'Figma'],
  links: [
    { id: 'github', label: 'GitHub', handle: 'INVgrimmjaw', url: 'https://github.com/INVgrimmjaw' },
    { id: 'linkedin', label: 'LinkedIn', handle: 'ashwini-anand', url: 'https://linkedin.com/in/ashwini-anand-841869295' },
    { id: 'leetcode', label: 'LeetCode', handle: 'valogreaterthanbgmi', url: 'https://leetcode.com/u/valogreaterthanbgmi/' },
    { id: 'codeforces', label: 'Codeforces', handle: 'Theonemanarmy', url: 'https://codeforces.com/profile/Theonemanarmy' },
    { id: 'codolio', label: 'Codolio', handle: 'Grimmjaw', url: 'https://codolio.com/profile/Grimmjaw' },
    { id: 'devto', label: 'dev.to', handle: 'ashwini_anand', url: 'https://dev.to/ashwini_anand_0583de1928c' },
  ],
  resume: 'https://drive.google.com/file/d/1xuacqc1PLLNBbUSX6aMcgRqc-mF4_Jb2/view?usp=drive_link',
};

export const stats = {
  asOf: '18 Dec 2026',
  leetcode: {
    solved: 578,
    easy: 191,
    medium: 306,
    hard: 81,
    rating: 1759,
    maxRating: 1818,
    contests: 30,
    topPct: 10.45,
    globalRank: 91897,
    maxStreak: 55,
    activeDays: 171,
    badges: ['100 Days Badge 2026', '50 Days Badge 2026', '50 Days Badge 2025', 'Mar LeetCoding Challenge', 'Feb LeetCoding Challenge'],
  },
  // Three Codeforces accounts, read from the public API on 20 Dec 2026. The headline rating,
  // gauge and rating chart use the highest-rated one, Theonemanarmy.
  codeforces: {
    asOf: '20 Dec 2026',
    handle: 'Theonemanarmy',
    rating: 1668,
    maxRating: 1668,
    rank: 'Expert',
    contests: 19,
    accounts: [
      { handle: 'Theonemanarmy', rating: 1668, maxRating: 1668, rank: 'Expert', maxRank: 'Expert', contests: 19, solved: 105 },
      { handle: 'ashwini_codes', rating: 1490, maxRating: 1495, rank: 'Specialist', maxRank: 'Specialist', contests: 54, solved: 273 },
      { handle: 'ashwini_doesnt_code', rating: 1322, maxRating: 1423, rank: 'Pupil', maxRank: 'Specialist', contests: 19, solved: 52 },
    ],
    // Distinct problems accepted across the three accounts (12 were solved on more than one).
    solved: 418,
    allContests: 92,
  },
  codechef: { rating: 1687, stars: 3, solved: 65, badges: ['Contest Contender, bronze', 'Problem Solver, bronze'] },
};

// Problems solved across LeetCode, all three Codeforces accounts and CodeChef. Codolio shows 912
// because it counts only one Codeforces account (ashwini_codes) and LeetCode as 574.
stats.totalSolved = stats.leetcode.solved + stats.codeforces.solved + stats.codechef.solved;

// Codeforces rating after each rated round (handle Theonemanarmy).
export const cfHistory = [
  ['Round 1005 (Div. 2)', '2025-02-16', 403],
  ['Round 1026 (Div. 2)', '2025-05-24', 698],
  ['Round 1027 (Div. 3)', '2025-05-26', 876],
  ['Round 1028 (Div. 2)', '2025-05-31', 994],
  ['Educational Round 179', '2025-06-03', 1013],
  ['Round 1029 (Div. 3)', '2025-06-08', 1035],
  ['Round 1031 (Div. 2)', '2025-06-15', 1042],
  ['Round 1032 (Div. 3)', '2025-06-17', 1201],
  ['Round 1033 (Div. 2)', '2025-06-21', 1183],
  ['Educational Round 180', '2025-06-23', 1209],
  ['Round 1034 (Div. 3)', '2025-07-01', 1171],
  ['Round 1035 (Div. 2)', '2025-07-05', 1250],
  ['Round 1036 (Div. 1 + 2)', '2025-07-06', 1342],
  ['Round 1038 (Div. 1 + 2)', '2025-07-19', 1459],
  ['Educational Round 181', '2025-07-22', 1530],
  ['Round 1040 (Div. 2)', '2025-07-31', 1558],
  ['Round 1052 (Div. 2)', '2025-09-21', 1602],
  ['Global Round 31', '2025-12-19', 1559],
  ['Good Bye 2025', '2025-12-27', 1668],
];

// Rating after each rated round on the other two Codeforces accounts, read on 20 Dec 2026.
export const cfOtherHistory = {
  ashwini_codes: [
    ['Round 921 (Div. 2)', '2024-01-27', 335],
    ['Round 922 (Div. 2)', '2024-01-30', 589],
    ['Round 923 (Div. 3)', '2024-02-06', 714],
    ['Round 929 (Div. 3)', '2024-02-27', 807],
    ['Round 937 (Div. 4)', '2024-03-28', 793],
    ['Round 945 (Div. 2)', '2024-05-17', 752],
    ['Round 946 (Div. 3)', '2024-05-20', 660],
    ['Round 947 (Div. 1 + Div. 2)', '2024-05-25', 693],
    ['Codeforces Global Round 26', '2024-06-09', 686],
    ['Round 953 (Div. 2)', '2024-06-16', 701],
    ['Round 955 (Div. 2, with prizes from NEAR!)', '2024-06-25', 749],
    ['Educational Codeforces Round 167 (Rated for Div. 2)', '2024-06-27', 659],
    ['EPIC Institute of Technology Round Summer 2024 (Div. 1 + Div. 2)', '2024-06-30', 686],
    ['Round 960 (Div. 2)', '2024-07-20', 599],
    ['Educational Codeforces Round 168 (Rated for Div. 2)', '2024-07-30', 519],
    ['Round 965 (Div. 2)', '2024-08-10', 683],
    ['EPIC Institute of Technology Round August 2024 (Div. 1 + Div. 2)', '2024-08-11', 709],
    ['Educational Codeforces Round 169 (Rated for Div. 2)', '2024-08-15', 747],
    ['Educational Codeforces Round 170 (Rated for Div. 2)', '2024-10-14', 747],
    ['Round 979 (Div. 2)', '2024-10-19', 926],
    ['Round 980 (Div. 2)', '2024-10-20', 907],
    ['Round 982 (Div. 2)', '2024-10-26', 985],
    ['Codeforces Global Round 27', '2024-10-27', 1025],
    ['Educational Codeforces Round 171 (Rated for Div. 2)', '2024-10-28', 1051],
    ['Round 983 (Div. 2)', '2024-11-01', 1146],
    ['Refact.ai Match 1 (Codeforces Round 985)', '2024-11-09', 1133],
    ['Round 986 (Div. 2)', '2024-11-10', 1103],
    ['Rayan Programming Contest 2024 - Selection (Codeforces Round 989, Div. 1 + Div. 2)', '2024-11-30', 1143],
    ['Educational Codeforces Round 172 (Rated for Div. 2)', '2024-12-02', 1121],
    ['Round 990 (Div. 2)', '2024-12-03', 1109],
    ['Round 991 (Div. 3)', '2024-12-05', 1162],
    ['Round 992 (Div. 2)', '2024-12-08', 1118],
    ['Round 993 (Div. 4)', '2024-12-15', 1196],
    ['Codeforces Global Round 28', '2024-12-19', 1197],
    ['Round 994 (Div. 2)', '2024-12-20', 1152],
    ['Round 995 (Div. 3)', '2024-12-22', 1094],
    ['Educational Codeforces Round 173 (Rated for Div. 2)', '2024-12-24', 1026],
    ['Good Bye 2024: 2025 is NEAR', '2024-12-28', 1072],
    ['Round 996 (Div. 2)', '2025-01-12', 1060],
    ['Round 997 (Div. 2)', '2025-01-17', 989],
    ['Round 998 (Div. 3)', '2025-01-19', 944],
    ['Round 1058 (Div. 2)', '2025-10-12', 921],
    ['Round 1107 (Div. 3)', '2026-06-30', 814],
    ['Educational Codeforces Round 192 (Rated for Div. 2)', '2026-07-06', 921],
    ['Round 1115 (Div. 2)', '2026-08-06', 1089],
    ['Educational Codeforces Round 193 (Rated for Div. 2)', '2026-08-07', 1214],
    ['Round 1116 (Div. 2)', '2026-08-09', 1222],
    ['Round 1117 (Div. 2)', '2026-08-17', 1302],
    ['Round 1118 (Div. 2)', '2026-08-29', 1404],
    ['Round 1119 (Div. 3)', '2026-09-05', 1393],
    ['Educational Codeforces Round 194 (Rated for Div. 2)', '2026-09-08', 1446],
    ['Round 1120 (Div. 2)', '2026-09-12', 1419],
    ['Round 1121 (Div. 2)', '2026-09-13', 1495],
    ['Round 1122 (Div. 3)', '2026-09-21', 1490],
  ],
  ashwini_doesnt_code: [
    ['EPIC Institute of Technology Round Summer 2024 (Div. 1 + Div. 2)', '2024-06-30', 376],
    ['Round 956 (Div. 2) and ByteRace 2024', '2024-07-07', 645],
    ['Pinely Round 4 (Div. 1 + Div. 2)', '2024-07-28', 851],
    ['Round 963 (Div. 2)', '2024-08-04', 894],
    ['EPIC Institute of Technology Round August 2024 (Div. 1 + Div. 2)', '2024-08-11', 1078],
    ['Educational Codeforces Round 169 (Rated for Div. 2)', '2024-08-15', 1090],
    ['Round 1046 (Div. 2)', '2025-08-28', 1096],
    ['Round 1053 (Div. 2)', '2025-09-24', 1019],
    ['Educational Codeforces Round 183 (Rated for Div. 2)', '2025-10-06', 971],
    ['Round 1066 (Div. 1 + Div. 2)', '2025-11-23', 997],
    ['Educational Codeforces Round 185 (Rated for Div. 2)', '2025-11-28', 1030],
    ['Round 1070 (Div. 2)', '2025-12-11', 1157],
    ['Hello 2026', '2026-01-07', 1382],
    ['Round 1077 (Div. 2)', '2026-01-29', 1369],
    ['Round 1085 (Div. 1 + Div. 2)', '2026-03-08', 1423],
    ['Educational Codeforces Round 188 (Rated for Div. 2)', '2026-03-16', 1365],
    ['Round 1089 (Div. 2)', '2026-03-29', 1299],
    ['Round 1105 (Div. 2)', '2026-06-27', 1331],
    ['Round 1106 (Div. 2)', '2026-06-28', 1322],
  ],
};

// LeetCode contest rating after each attended contest.
export const lcHistory = [
  ['Biweekly 158', '2025-06-07', 1512], ['Biweekly 176', '2026-02-14', 1449], ['Biweekly 185', '2026-06-20', 1514],
  ['Weekly 507', '2026-06-21', 1615], ['Weekly 508', '2026-06-28', 1660], ['Biweekly 186', '2026-07-04', 1630],
  ['Weekly 509', '2026-07-05', 1653], ['Weekly 510', '2026-07-12', 1635], ['Biweekly 187', '2026-07-18', 1612],
  ['Weekly 511', '2026-07-19', 1595], ['Biweekly 188', '2026-08-01', 1595], ['Weekly 513', '2026-08-02', 1618],
  ['Weekly 514', '2026-08-09', 1667], ['Biweekly 189', '2026-08-15', 1749], ['Weekly 515', '2026-08-16', 1809],
  ['Biweekly 190', '2026-08-29', 1818], ['Weekly 517', '2026-08-30', 1802], ['Weekly 518', '2026-09-06', 1803],
  ['Biweekly 191', '2026-09-12', 1765], ['Weekly 519', '2026-09-13', 1721], ['Weekly 521', '2026-09-27', 1741],
  ['Weekly 522', '2026-10-04', 1768], ['Weekly 523', '2026-10-11', 1767], ['Weekly 524', '2026-10-18', 1775],
  ['Biweekly 194', '2026-10-24', 1745], ['Weekly 525', '2026-10-25', 1757], ['Weekly 526', '2026-11-01', 1725],
  ['Weekly 527', '2026-11-08', 1723], ['Biweekly 196', '2026-11-21', 1711], ['Weekly 530', '2026-11-29', 1704],
  ['Weekly 532', '2026-12-13', 1759],
];
