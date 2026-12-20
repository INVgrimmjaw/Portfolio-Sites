import { profile } from '../data/profile.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function renderContent() {
  document.getElementById('about-copy').innerHTML = profile.bio.map((p) => `<p>${esc(p)}</p>`).join('');
  document.getElementById('facts').innerHTML = profile.facts.map((f) => `<div><dt>${esc(f.k)}</dt><dd>${esc(f.v)}</dd></div>`).join('');

  // Each current repeats its list twice so it can loop seamlessly.
  const row = (items) => [...items, ...items].map((s) => `<span>${esc(s)}</span>`).join('');
  document.getElementById('current-a').innerHTML = row(profile.stackA);
  document.getElementById('current-b').innerHTML = row(profile.stackB);

  const btn = document.getElementById('copy-mail');
  btn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(profile.email);
      btn.textContent = 'Copied';
    } catch {
      const sel = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(document.getElementById('mail'));
      sel.removeAllRanges();
      sel.addRange(range);
      btn.textContent = 'Selected, press Ctrl+C';
    }
    setTimeout(() => (btn.textContent = 'Copy address'), 2200);
  });
}
