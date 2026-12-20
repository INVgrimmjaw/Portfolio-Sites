// The orbit loader: a ring fills as the page loads. Progress is real: fonts, the 3D module,
// shader compilation and the first frame.

export function createLoader() {
  const el = document.getElementById('loader');
  const num = document.getElementById('loader-num');
  const text = document.getElementById('loader-text');
  const svg = el.querySelector('.orbit-svg');
  let shown = 0;
  let target = 0;
  let raf = 0;
  const started = performance.now();

  const step = () => {
    shown += (target - shown) * 0.12;
    if (Math.abs(target - shown) < 0.2) shown = target;
    num.textContent = Math.round(shown);
    svg.style.setProperty('--fill', shown.toFixed(1));
    if (shown < 100 || target < 100) raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);

  return {
    set(v, label) {
      target = Math.max(target, Math.min(100, v));
      if (label) text.textContent = label;
      if (!raf) raf = requestAnimationFrame(step);
    },
    async finish(minMs = 900) {
      this.set(100, 'Ready for launch');
      const wait = Math.max(0, minMs - (performance.now() - started));
      await new Promise((r) => setTimeout(r, wait + 350));
      el.classList.add('leaving');
      await new Promise((r) => setTimeout(r, 350));
      el.classList.add('done');
      setTimeout(() => {
        cancelAnimationFrame(raf);
        el.remove();
      }, 1000);
    },
  };
}
