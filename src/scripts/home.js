(() => {
  const $ = id => document.getElementById(id), box = $('list'), KEY = 'lns-names'; // the games read the same key
  const intro = $('count').textContent; let before = null;
  const save = () => { try { localStorage.setItem(KEY, box.value); } catch {} };
  // counts the way the games do: one per line, or commas when it is all on one line
  function items() {
    const a = box.value.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
    return a.length === 1 && /[,;]/.test(a[0]) ? a[0].split(/[,;]/).map(x => x.trim()).filter(Boolean) : a;
  }
  function count() {
    const n = items().length;
    $('count').textContent = !n ? intro : n === 1 ? '1 entry. Add at least one more.' : n > 1000 ? `${n.toLocaleString()} entries. The games take up to 1,000.` : `${n.toLocaleString()} entries, ready to go.`;
  }
  function load() { try { box.value = localStorage.getItem(KEY) ?? ''; } catch {} count(); }
  box.addEventListener('input', () => { before = null; $('undo').hidden = true; save(); count(); });
  $('chips').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'undo') { box.value = before ?? ''; before = null; b.hidden = true; box.focus(); }
    else { if (before === null && box.value.trim()) before = box.value; box.value = b.dataset.list.split(',').join('\n'); $('undo').hidden = before === null; }
    save(); count();
  });
  addEventListener('pageshow', load);
})();
