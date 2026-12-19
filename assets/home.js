'use strict';

const root = document.documentElement;
const stage = document.querySelector('.stage');
const reduced = matchMedia('(prefers-reduced-motion: reduce), (prefers-reduced-data: reduce)');
const pointer = matchMedia('(hover: hover) and (pointer: fine)');
const net = navigator.connection;
const smallDevice = navigator.deviceMemory <= 4 || navigator.hardwareConcurrency <= 4;
const world = document.querySelector('#world');
const portal = document.querySelector('.portal');
const night = document.querySelector('.night img');
const conserve = () => reduced.matches || smallDevice || net?.saveData ||
  ['slow-2g', '2g', '3g'].includes(net?.effectiveType);
let stop, flyIn, returnTo, endFlight;

function openWorld(link) {
  if (world.open) return;
  returnTo = link;
  const animate = Boolean(link) && !conserve();
  world.classList.toggle('entering', animate);
  if (animate) {
    const rect = (link === portal ? stage : link).getBoundingClientRect();
    // Centre the lightweight transition on the monitor's glass or the story illustration.
    const anchorX = link === portal ? .4 : .5;
    const anchorY = link === portal ? .44 : .5;
    world.style.setProperty('--origin-x', (rect.left + rect.width * anchorX - innerWidth / 2) + 'px');
    world.style.setProperty('--origin-y', (rect.top + rect.height * anchorY - innerHeight / 2) + 'px');
  }
  world.showModal();
  world.scrollTop = 0;
  if (animate && link === portal) flyIn?.();
}

function leaveWorld() {
  if (!world.open) return;
  endFlight?.();
  world.close();
  world.classList.remove('entering', 'flying');
  returnTo?.focus({ preventScroll: true });
}

// Leave the real website links intact for new tabs and browsers without dialog support.
if (world.showModal) {
  for (const link of document.querySelectorAll('[data-world]')) {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.button || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      history.pushState({ fromHome: true }, '', '#world');
      openWorld(link);
    });
  }
  const dismiss = event => {
    event.preventDefault();
    if (history.state?.fromHome) history.back();
    else {
      history.replaceState(null, '', location.pathname + location.search);
      leaveWorld();
    }
  };
  world.querySelector('.return').addEventListener('click', dismiss);
  world.addEventListener('cancel', dismiss);
  const sync = () => location.hash === '#world' ? openWorld() : leaveWorld();
  window.addEventListener('popstate', sync);
  window.addEventListener('hashchange', sync);
  sync();
}

function configure() {
  stop?.();
  stop = undefined;
  if (conserve()) world.classList.remove('entering');
  if (conserve() || !pointer.matches || !('IntersectionObserver' in window)) return;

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
  const canDraw = () => visible && !document.hidden && !world.open && !signal.aborted;
  const schedule = () => {
    if (!frame && scene && canDraw()) frame = requestAnimationFrame(draw);
  };
  function fallback() {
    endFlight?.();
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
      const peek = portal.matches(':hover, :focus-visible');
      scene.draw(x, y, scroll, width, peek ? night : null);
      stage.classList.add('active');
    } catch {
      fallback();
      return;
    }
    // Stop completely at rest, even when the hero is on screen.
    if (Math.max(Math.abs(targetX - x), Math.abs(targetY - y), Math.abs(targetScroll - scroll)) > .002) schedule();
  }
  // Move the existing WebGL canvas into the dialog without creating a second renderer.
  flyIn = () => {
    if (!scene || !stage.classList.contains('active')) return;
    const rect = stage.getBoundingClientRect();
    const dx = (innerWidth - rect.width) / 2 - rect.left;
    const dy = (innerHeight - rect.height) / 2 - rect.top;
    const scale = Math.max(innerWidth / rect.width, innerHeight / rect.height);
    Object.assign(canvas.style, {
      left: rect.left + 'px', top: rect.top + 'px',
      width: rect.width + 'px', height: rect.height + 'px'
    });
    world.classList.add('flying');
    world.style.setProperty('--origin-x', '0px');
    world.style.setProperty('--origin-y', '0px');
    world.append(canvas);
    const start = performance.now();
    let flight;
    endFlight = () => {
      cancelAnimationFrame(flight);
      endFlight = undefined;
      canvas.removeAttribute('style');
      stage.append(canvas);
      stage.classList.remove('active');
    };
    function step(now) {
      const t = Math.max(0, Math.min(1, (now - start) / 820));
      if (t >= 1 || document.hidden) return endFlight();
      const p = t * t * (3 - 2 * t);
      canvas.style.transform = `translate(${dx * p}px,${dy * p}px) scale(${1 + (scale - 1) * p})`;
      canvas.style.opacity = Math.min(1, (1 - t) * 4);
      try {
        scene.draw(x, y, scroll, Math.max(canvas.width, Math.min(1280, innerWidth)), night, p);
        flight = requestAnimationFrame(step);
      } catch {
        fallback();
      }
    }
    step(start);
  };
  for (const event of ['pointerenter', 'focus']) {
    portal.addEventListener(event, () => {
      night.loading = 'eager';
      schedule();
    }, options);
  }
  portal.addEventListener('pointerleave', schedule, options);
  portal.addEventListener('blur', schedule, options);
  night.addEventListener('load', schedule, options);
  async function start() {
    idle = undefined;
    if (!canDraw() || attempted || location.protocol === 'file:') return;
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
  world.addEventListener('close', update, options);
  window.addEventListener('scroll', schedule, options);
  window.addEventListener('resize', schedule, options);
  window.addEventListener('pointermove', e => {
    if (!canDraw()) return;
    targetX = 2 * e.clientX / innerWidth - 1;
    targetY = 2 * e.clientY / innerHeight - 1;
    schedule();
  }, options);
  stop = () => {
    flyIn = undefined;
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
