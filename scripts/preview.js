// Only for the previews in the design system. It draws the app's pictures without the app. scripts/tokens.ts puts it behind src/art.ts.
const scene = sceneOf(null, PLAIN, ['Drama']);
document.documentElement.style.setProperty('--wear', wearMask());
document.documentElement.style.setProperty('--grain', grain());
/** Keeps a canvas moving, unless the phone or computer asks for less motion. */
function play(canvas, draw) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let t = 20, last = 0, next = 0;
  const paint = () => {
    const width = canvas.clientWidth, height = canvas.clientHeight, scale = Math.min(2, devicePixelRatio);
    if (canvas.width !== Math.round(width * scale) || canvas.height !== Math.round(height * scale)) { canvas.width = Math.round(width * scale); canvas.height = Math.round(height * scale); }
    const g = canvas.getContext('2d');
    g.setTransform(scale, 0, 0, scale, 0, 0); g.clearRect(0, 0, width, height); draw(g, width, height, t);
  };
  const step = (now) => { t += Math.min(0.05, (now - last) / 1000); last = now; paint(); next = requestAnimationFrame(step); };
  const start = () => { cancelAnimationFrame(next); paint(); if (!calm.matches) { last = performance.now(); next = requestAnimationFrame(step); } };
  calm.addEventListener('change', start);
  start();
}
/** The top of a page, 390 pixels wide: `paint(g, t, near)` draws its picture, `up` pulls a picture of lines up, and a `shore` ends in an edge of its own. */
function page(box, { name, size, idea, up, shore, paint }) {
  const sheet = `style="width: 390px; height: 812px; left: 0; top: ${up ?? 0}px"`;
  box.innerHTML = `<div class="banner${shore ? ' shore' : ''}"><div class="view${up === undefined && !shore ? ' solid' : ''}"><div class="sheet" ${sheet}><canvas></canvas></div>${shore ? '' : '<div class="fade"></div>'}<h1 class="woven" style="font-size: ${size}px">${name}</h1><div class="front"><div class="sheet" ${sheet}><canvas></canvas></div></div></div>${idea ? `<h2 class="idea">${idea}</h2>` : ''}</div>`;
  const foot = () => (box.querySelector('.view').offsetHeight - (up ?? 0)) * SHEET.width / 390;
  box.querySelectorAll('canvas').forEach((canvas, near) => play(canvas, (g, width, height, t) => { g.scale(width / SHEET.width, width / SHEET.width); paint(g, t, !!near, foot()); }));
}
