// Aplica o tema salvo antes do primeiro paint (evita flash claro/escuro).
// Script externo para respeitar a CSP `script-src 'self'`.
(function () {
  try {
    var stored = localStorage.getItem('theme');
    var root = document.documentElement;
    if (stored === 'light' || stored === 'dark') root.dataset.theme = stored;
    else root.removeAttribute('data-theme');
    var dark =
      stored === 'dark' ||
      ((stored === 'system' || stored === 'auto' || !stored) &&
        window.matchMedia &&
        window.matchMedia('(prefers-color-scheme: dark)').matches);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#11241f' : '#f8f9f3');
  } catch (error) {
    // Sem armazenamento/matchMedia: CSS usa a preferência do sistema.
  }
})();
