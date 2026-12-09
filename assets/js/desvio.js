/* serie/<x>/produtos.html -> catalogo.html?serie=X (lista única com o filtro da série aplicado, que o cliente pode limpar).
   Mantém os outros parâmetros da URL antiga (cat, vias, estilo, cor). */
(function () {
  var s = document.currentScript && document.currentScript.getAttribute('data-serie');
  if (!s) return;
  var q = new URLSearchParams(location.search);
  q.set('serie', s);
  location.replace('../../catalogo.html?' + q.toString());
})();
