// Small line icons (24 px grid, stroked with currentColor).
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;

export const ICONS = {
  github: svg('<path d="M6 3v12M18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 9c0 5-6 4-12 9"/>'),
  linkedin: svg('<path d="M4 8h16v12H4zM9 8V5h6v3M4 13h16"/>'),
  leetcode: svg('<path d="M13 3L6 13h6l-1 8 7-10h-6z"/>'),
  codeforces: svg('<path d="M5 20V11M12 20V5M19 20v-6"/>'),
  codolio: svg('<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>'),
  devto: svg('<path d="M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3"/>'),
  mail: svg('<path d="M3 6h18v12H3zM3 7l9 6 9-6"/>'),
  resume: svg('<path d="M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6"/>'),
  arrow: svg('<path d="M7 17L17 7M9 7h8v8"/>'),
};
