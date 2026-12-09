/* produto/<wm3s>.html (grafia sem hífen) → produto/wm-3s.html (grafia oficial TE, decisão do Miguel 09/12).
   O arquivo do desvio continua no ar para link antigo e favorito; o canonical, o noindex e a lista de
   páginas do sitemap são gerados pelo gerador (fora do sitemap e do catálogo). */
(function () {
  var s = document.currentScript && document.currentScript.getAttribute('data-alvo');
  if (!s) return;
  location.replace(s + location.search + location.hash);
})();
