// A short confirmation at the bottom of the screen ("Email copied"). The element is a polite
// live region, so screen readers hear it too.

let timer = 0;

export function toast(message) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('on');
  clearTimeout(timer);
  timer = setTimeout(() => el.classList.remove('on'), 2400);
}
