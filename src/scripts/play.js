(() => {
  const $ = id => document.getElementById(id), frame = $('game');
  const playing = () => { try { const f = frame.contentDocument.getElementById('fight'); return !!f && !f.hidden; } catch { return false; } };

  // Ask before a link on this site interrupts a round
  let next = '';
  document.addEventListener('click', e => {
    const a = e.target.closest?.('a[href]');
    if (!a || a.origin !== location.origin || a.pathname === location.pathname || e.metaKey || e.ctrlKey || e.shiftKey || !playing()) return;
    e.preventDefault(); next = a.pathname; $('leave').showModal();
  });
  $('stay').onclick = () => $('leave').close();
  $('go').onclick = () => { location.assign(new URL(next, location.origin)); };

  // Small screens: the game's own Start button is a long scroll away, so a copy waits at the bottom until it comes into view
  let typing = false, queued = 0;
  function bar() {
    if (queued) return;
    queued = requestAnimationFrame(() => {
      queued = 0; let d; try { d = frame.contentDocument; } catch { return; }
      const s = d?.getElementById('start'); if (!s) return;
      const f = frame.getBoundingClientRect(), end = f.top + s.getBoundingClientRect().bottom, small = frame.clientWidth < 900 || innerHeight < 520;
      const show = small && !typing && !d.getElementById('setup').hidden && d.getElementById('win').hidden && f.bottom > 200 && end > Math.min(innerHeight, f.bottom);
      $('startbar').hidden = !show; if (!show) return;
      const n = /[\d,]+/.exec(d.getElementById('count').textContent)?.[0];
      $('barinfo').textContent = n ? `${n} ${n === '1' ? 'name' : 'names'}, ${d.getElementById('clock').textContent}` : 'Add some names';
      $('barstart').textContent = s.textContent; $('barstart').disabled = s.disabled;
    });
  }
  $('barstart').onclick = () => {
    const d = frame.contentDocument; d.getElementById('start').click();
    const e = d.getElementById('err'); if (!e.hidden) e.scrollIntoView({ block: 'center' });
  };
  addEventListener('scroll', bar, { passive: true });
  function follow(d) {
    const seen = new MutationObserver(bar); for (const id of ['setup', 'win', 'start', 'count', 'clock']) seen.observe(d.getElementById(id), { attributes: true, childList: true, characterData: true, subtree: id === 'start' || id === 'count' || id === 'clock' });
    const field = e => /^(TEXTAREA|INPUT)$/.test(e.target.tagName) && !/checkbox|range/.test(e.target.type); // out of the way of the keyboard
    d.addEventListener('focusin', e => { typing = field(e); bar(); }); d.addEventListener('focusout', () => { typing = false; bar(); });
    d.querySelector('aside').addEventListener('scroll', bar, { passive: true });
  }

  // Wide screens: the game fills the window. Narrow ones: it is as tall as its content, so there is one scrollbar.
  let watch;
  function fit() {
    let main; try { main = frame.contentDocument.querySelector('main'); } catch { return; }
    if (!main) return;
    const tall = document.documentElement.clientHeight; // a phone held sideways: the picture is never taller than the screen
    frame.contentDocument.documentElement.style.setProperty('--tall', tall + 'px');
    const h = frame.clientWidth >= 900 ? Math.min(980, Math.max(Math.min(480, tall), innerHeight - document.querySelector('header').offsetHeight)) : main.offsetHeight;
    if (h > 100 && Math.abs(h - frame.offsetHeight) > 1) frame.style.height = h + 'px';
    bar();
  }
  function loaded() { watch?.disconnect(); try { const m = frame.contentDocument.querySelector('main'); if (!m) return; watch = new ResizeObserver(fit); watch.observe(m); follow(frame.contentDocument); fit(); } catch {} }
  frame.addEventListener('load', loaded); addEventListener('resize', fit); loaded();
})();
