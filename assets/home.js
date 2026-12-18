const root = document.documentElement;
const stage = document.querySelector('.stage');
const reduced = matchMedia('(prefers-reduced-motion: reduce), (prefers-reduced-data: reduce)');
const pointer = matchMedia('(hover: hover) and (pointer: fine)');
const net = navigator.connection;
const smallDevice = navigator.deviceMemory <= 4 || navigator.hardwareConcurrency <= 4;
let stop;

function configure() {
  stop?.();
  stop = undefined;
  const light = reduced.matches || smallDevice || net?.saveData ||
    ['slow-2g', '2g', '3g'].includes(net?.effectiveType) || !pointer.matches;
  if (light || !('IntersectionObserver' in window)) return;

  const controller = new AbortController();
  const { signal } = controller;
  const options = { signal, passive: true };
  root.classList.add('motion');
  const cards = document.querySelectorAll('.card');
  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('arrive');
      reveal.unobserve(entry.target);
    }
  }, { threshold: .08 });
  for (const card of cards) {
    reveal.observe(card);
    const strength = card.id ? 2 : 4;
    card.addEventListener('pointermove', e => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--rx', ((.5 - (e.clientY - rect.top) / rect.height) * strength) + 'deg');
      card.style.setProperty('--ry', (((e.clientX - rect.left) / rect.width - .5) * strength) + 'deg');
    }, options);
    card.addEventListener('pointerleave', () => card.removeAttribute('style'), options);
  }

  const canvas = document.createElement('canvas');
  let scene, frame, idle, attempted = false, visible = false;
  let x = 0, y = 0, scroll = 0, targetX = 0, targetY = 0;
  const canDraw = () => visible && !document.hidden && !signal.aborted;
  const schedule = () => {
    if (!frame && scene && canDraw()) frame = requestAnimationFrame(draw);
  };
  function fallback() {
    cancelAnimationFrame(frame);
    stage.classList.remove('active');
    canvas.remove();
    scene?.dispose();
    scene = undefined;
  }
  function draw() {
    frame = undefined;
    if (!canDraw() || !scene) return;
    const width = Math.min(1280, Math.round(stage.clientWidth * Math.min(devicePixelRatio, 2)));
    if (!width) return;
    const targetScroll = Math.min(1, window.scrollY / innerHeight);
    x += (targetX - x) * .14;
    y += (targetY - y) * .14;
    scroll += (targetScroll - scroll) * .15;
    try {
      scene.draw(x, y, scroll, width);
      stage.classList.add('active');
    } catch {
      fallback();
      return;
    }
    // Stop completely at rest, even when the hero is on screen.
    if (Math.max(Math.abs(targetX - x), Math.abs(targetY - y), Math.abs(targetScroll - scroll)) > .002) schedule();
  }
  async function start() {
    idle = undefined;
    if (!canDraw() || attempted) return;
    attempted = true;
    try {
      const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
      if (!context) return;
      canvas.addEventListener('webglcontextlost', fallback, { once: true, signal });
      const [T, { createScene }] = await Promise.all([
        import('https://cdn.jsdelivr.net/npm/three@0.184.0/build/three.module.min.js'),
        import('./scene.js')
      ]);
      if (signal.aborted || context.isContextLost()) return;
      scene = createScene(T, canvas, context);
      stage.append(canvas);
      schedule();
    } catch {
      fallback();
    }
  }
  function update() {
    if (!canDraw()) {
      cancelAnimationFrame(frame);
      frame = undefined;
      if ('cancelIdleCallback' in window) window.cancelIdleCallback(idle);
      else clearTimeout(idle);
      idle = undefined;
    } else if (!attempted && idle === undefined && document.readyState === 'complete') {
      idle = 'requestIdleCallback' in window ? requestIdleCallback(start) : setTimeout(start, 1000);
    } else {
      schedule();
    }
  }
  const watch = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  });
  watch.observe(stage);
  window.addEventListener('load', update, options);
  document.addEventListener('visibilitychange', update, options);
  window.addEventListener('scroll', schedule, options);
  window.addEventListener('resize', schedule, options);
  window.addEventListener('pointermove', e => {
    if (!canDraw()) return;
    targetX = 2 * e.clientX / innerWidth - 1;
    targetY = 2 * e.clientY / innerHeight - 1;
    schedule();
  }, options);
  stop = () => {
    controller.abort();
    update();
    watch.disconnect();
    reveal.disconnect();
    root.classList.remove('motion');
    for (const card of cards) {
      card.removeAttribute('style');
      card.classList.remove('arrive');
    }
    fallback();
  };
}

configure();
for (const source of [net, reduced, pointer]) source?.addEventListener?.('change', configure);
