// Adds a Grid/Wheel switch. The wheel can be dragged, flicked or spun. Without this script the grid stays as it is.
(() => {
  const $ = id => document.getElementById(id), ul = $('games'), cards = [...ul.children], links = cards.map(c => c.firstElementChild), n = cards.length;
  if (n < 3) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), STEP = 2 * Math.PI / n, mod = i => ((i % n) + n) % n;
  const el = c => { const d = document.createElement('div'); d.className = c; return d; };
  const stage = el('stage'), ring = el('ring'), disc = el('disc'), names = links.map(a => a.querySelector('b').textContent);
  ul.before(stage); stage.append(ring); ring.append(disc, ul); ul.classList.add('wheel');
  const shades = links.map(a => { const s = el('shade'); a.append(s); a.draggable = false; a.querySelector('img').draggable = false; return s; });
  $('turn').hidden = $('views').hidden = false; document.querySelector('.wink').hidden = false;

  // pos is the game at the front, as a number that can run past the ends: 0 is the first, n is the first again
  let pos = 0, vel = 0, target = 0, spin = null, drag = null, raf = 0, last = 0, R = 300, front = -1, moved = false, settle = 0, flat = false;
  function draw() {
    if (flat) return;
    for (let i = 0; i < n; i++) {
      const a = (i - pos) * STEP, z = Math.cos(a);
      cards[i].style.transform = `translate3d(${(Math.sin(a) * R).toFixed(2)}px,0,${((z - 1) * R).toFixed(2)}px) rotateY(${(Math.sin(a) * 24).toFixed(2)}deg)`;
      shades[i].style.opacity = ((1 - z) * .34).toFixed(3);
    }
    disc.style.transform = `translate3d(-50%,-50%,${-R}px) rotateX(90deg) rotateZ(${(pos * STEP * 180 / Math.PI).toFixed(2)}deg)`;
    const f = mod(Math.round(pos));
    if (f !== front) { front = f; cards.forEach((c, i) => c.classList.toggle('front', i === f)); $('go').textContent = `Play ${names[f]}`; $('go').href = links[f].href; }
  }
  function size() {
    if (flat) return;
    const w = Math.min(320, stage.clientWidth * .66); R = w * 1.02;
    ul.style.width = `${w}px`; disc.style.width = disc.style.height = `${R * 2 + w * .5}px`; draw();
  }
  function frame(now) {
    const dt = Math.min(.032, (now - last) / 1000 || .016); last = now; raf = 0;
    if (spin) {
      const t = Math.min(1, (now - spin.t0) / spin.ms); pos = spin.from + (spin.to - spin.from) * (1 - (1 - t) ** 4);
      if (t === 1) { pos = target = spin.to; vel = 0; spin = null; landed(); }
    } else if (!drag) {
      // a spring, so a new push always carries on from where the wheel is and how fast it is going
      vel += ((target - pos) * 150 - vel * 21) * dt; pos += vel * dt;
      if (Math.abs(target - pos) < .0008 && Math.abs(vel) < .01) { pos = target; vel = 0; }
    }
    draw(); if (spin || !drag && (pos !== target || vel)) run();
  }
  const run = () => { if (!raf) { if (performance.now() - last > 100) last = performance.now(); raf = requestAnimationFrame(frame); } };
  const landed = () => { $('landed').textContent = `The wheel says ${names[mod(target)]}.`; };
  function to(t) { spin = null; target = t; $('landed').textContent = ''; if (calm.matches) { pos = t; vel = 0; draw(); } else run(); }
  const nearest = i => { let d = mod(i - Math.round(target)); if (d > n / 2) d -= n; return Math.round(target) + d; };
  const step = d => to(Math.round(spin ? pos : target) + d);

  // the plain grid, for anyone who would rather see every game at once. The choice is remembered.
  function show(grid) {
    flat = grid; spin = drag = null; vel = 0; pos = target = Math.round(target); clearTimeout(settle); cancelAnimationFrame(raf); raf = 0; $('landed').textContent = '';
    ul.classList.toggle('wheel', !grid); stage.classList.toggle('flat', grid); disc.hidden = grid; document.querySelector('.wink').hidden = grid;
    $('turn').hidden = grid;
    for (const b of $('views').children) b.setAttribute('aria-pressed', (b.dataset.view === 'grid') === grid);
    if (grid) { ul.style.width = ''; cards.forEach((c, i) => { c.style.transform = ''; shades[i].style.opacity = 0; }); } else size();
  }
  $('views').onclick = e => {
    const b = e.target.closest('button'); if (!b || (b.dataset.view === 'grid') === flat) return;
    show(!flat); try { localStorage.setItem('naw-view', b.dataset.view); } catch {}
  };

  $('prev').onclick = () => step(-1); $('next').onclick = () => step(1);
  $('spin').onclick = () => {
    const r = new Uint32Array(1), top = 2 ** 32 - 2 ** 32 % n; do crypto.getRandomValues(r); while (r[0] >= top);
    const pick = r[0] % n, base = Math.ceil(pos), end = base + mod(pick - base) + n * 3;
    if (calm.matches) { to(nearest(pick)); landed(); return; }
    $('landed').textContent = ''; vel = 0; target = end; spin = { from: pos, to: end, t0: performance.now(), ms: 3200 }; run();
  };

  // drag: the front of the wheel stays under the pointer, and a flick carries on
  stage.addEventListener('pointerdown', e => {
    moved = false; if (flat || e.button || !e.isPrimary) return;
    const spinning = !!spin || Math.abs(vel) > .6; if (spinning) { spin = null; vel = 0; target = pos; $('landed').textContent = ''; }
    drag = { id: e.pointerId, x: e.clientX, pos, on: false, spinning, log: [[e.timeStamp, e.clientX]] };
  });
  addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x;
    if (!drag.on) { if (Math.abs(dx) < 8) return; drag.on = moved = true; drag.x = e.clientX; stage.setPointerCapture(e.pointerId); stage.classList.add('held'); return; }
    drag.log.push([e.timeStamp, e.clientX]); while (drag.log.length > 2 && e.timeStamp - drag.log[0][0] > 90) drag.log.shift();
    pos = drag.pos - dx / (R * STEP); if (!raf) raf = requestAnimationFrame(frame);
  });
  const drop = e => {
    if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; stage.classList.remove('held');
    if (!d.on) { if (d.spinning) { moved = true; to(Math.round(pos)); } return; }
    const [t0, x0] = d.log[0], [t1, x1] = d.log.at(-1), v = e.timeStamp - t1 > 80 || t1 === t0 ? 0 : -(x1 - x0) / (t1 - t0) * 1000 / (R * STEP);
    const t = Math.round(pos + Math.max(-n, Math.min(n, v * .28))); to(t); if (!calm.matches) vel = Math.max(-14, Math.min(14, v));
  };
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  // sideways on a trackpad
  stage.addEventListener('wheel', e => {
    if (flat || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; e.preventDefault(); spin = null; vel = 0; $('landed').textContent = '';
    pos += e.deltaX * (e.deltaMode ? 16 : 1) / (R * STEP); target = pos; draw(); clearTimeout(settle); settle = setTimeout(() => to(Math.round(pos)), 110);
  }, { passive: false });

  links.forEach((a, i) => {
    // a click on a game at the side brings it round; the one at the front opens. Keyboards and screen readers always open.
    a.addEventListener('click', e => { if (flat) return; if (moved && e.detail) { e.preventDefault(); return; } if (e.detail && !e.metaKey && !e.ctrlKey && !e.shiftKey && i !== mod(Math.round(target))) { e.preventDefault(); to(nearest(i)); } });
    a.addEventListener('focus', () => { stage.scrollLeft = 0; if (!flat && a.matches(':focus-visible')) to(nearest(i)); });
  });
  stage.addEventListener('keydown', e => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d || flat) return;
    e.preventDefault(); const i = mod(Math.round(target) + d); to(nearest(i)); links[i].focus({ preventScroll: true });
  });
  new ResizeObserver(size).observe(stage); size();
  let saved = null; try { saved = localStorage.getItem('naw-view'); } catch {}
  show(saved !== 'wheel'); // everyone starts on the grid unless they chose the wheel last time
})();
