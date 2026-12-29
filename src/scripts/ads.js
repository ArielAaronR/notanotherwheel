(() => {
  const $ = id => document.getElementById(id);
  // Ads load only when an AdSense ID was set at build time
  const slots = [...document.querySelectorAll('ins.adsbygoogle')], client = slots[0]?.dataset.adClient;
  if (client) {
    const s = document.createElement('script'); s.async = true; s.crossOrigin = 'anonymous';
    s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(client);
    document.head.append(s);
    for (const _ of slots) (window.adsbygoogle = window.adsbygoogle || []).push({});
    const c = $('choices');
    if (c) c.onclick = () => { const g = window.googlefc = window.googlefc || {}; (g.callbackQueue = g.callbackQueue || []).push(() => g.showRevocationMessage?.()); };
  } else if (['localhost', '127.0.0.1'].includes(location.hostname)) for (const e of document.querySelectorAll('.ad')) e.hidden = false; // show where ads will sit
})();
