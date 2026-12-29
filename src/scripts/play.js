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

  // Wide screens: the game fills the window. Narrow ones: it is as tall as its content, so there is one scrollbar.
  let watch;
  function fit() {
    let main; try { main = frame.contentDocument.querySelector('main'); } catch { return; }
    if (!main) return;
    const h = frame.clientWidth >= 900 ? Math.min(980, Math.max(620, innerHeight - document.querySelector('header').offsetHeight)) : main.offsetHeight;
    if (h > 100 && Math.abs(h - frame.offsetHeight) > 1) frame.style.height = h + 'px';
  }
  function loaded() { watch?.disconnect(); try { const m = frame.contentDocument.querySelector('main'); if (!m) return; watch = new ResizeObserver(fit); watch.observe(m); fit(); } catch {} }
  frame.addEventListener('load', loaded); addEventListener('resize', fit); loaded();
})();
