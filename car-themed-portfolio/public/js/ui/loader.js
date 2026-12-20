// The loader is a tachometer: the needle follows the download, revs to the red line when the
// garage is ready, then the overlay fades away.

export function createLoader() {
  const el = document.getElementById('loader');
  const pct = el.querySelector('.loader-pct');
  const ticks = el.querySelector('.loader-ticks');
  const NS = 'http://www.w3.org/2000/svg';
  // 0 to 8 (x1000 rpm) over 270 degrees, red from 6.5.
  for (let i = 0; i <= 32; i++) {
    const v = i / 4;
    const a = (-135 + (i / 32) * 270) * (Math.PI / 180);
    const major = i % 4 === 0;
    const r0 = major ? 62 : 67, r1 = 72;
    const l = document.createElementNS(NS, 'line');
    l.setAttribute('x1', 100 + r0 * Math.sin(a));
    l.setAttribute('y1', 100 - r0 * Math.cos(a));
    l.setAttribute('x2', 100 + r1 * Math.sin(a));
    l.setAttribute('y2', 100 - r1 * Math.cos(a));
    l.setAttribute('class', `${major ? 'major' : ''} ${v >= 6.5 ? 'red' : ''}`.trim());
    ticks.appendChild(l);
    if (major) {
      const t = document.createElementNS(NS, 'text');
      t.setAttribute('x', 100 + 50 * Math.sin(a));
      t.setAttribute('y', 100 - 50 * Math.cos(a));
      t.textContent = String(v);
      ticks.appendChild(t);
    }
  }

  let target = 0, shown = 0, raf = 0, finished = false;
  const set = (p) => {
    el.style.setProperty('--p', p.toFixed(2));
    pct.textContent = String(Math.round(p));
  };
  const tick = () => {
    shown += (target - shown) * 0.12;
    if (Math.abs(target - shown) < 0.2) shown = target;
    set(shown);
    if (shown !== target) raf = requestAnimationFrame(tick);
    else raf = 0;
  };
  // Creep forward on its own so a slow first byte still shows life.
  let creep = setInterval(() => { if (target < 30) progress(target / 100 + 0.01); }, 120);

  function progress(f) {
    if (finished) return;
    target = Math.max(target, Math.min(96, f * 100));
    if (!raf) raf = requestAnimationFrame(tick);
  }

  function done() {
    if (finished) return;
    finished = true;
    clearInterval(creep);
    target = 100;
    if (!raf) raf = requestAnimationFrame(tick);
    setTimeout(() => {
      el.classList.add('done');
      document.documentElement.classList.add('ready');
      setTimeout(() => el.remove(), 900);
    }, 520);
  }

  return { progress, done };
}
