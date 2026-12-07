/* Busca do catálogo DEUTSCH — código tolerante + descrição.
   Usado no navegador (window.ConnectSearch) e nos testes (module.exports). */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ConnectSearch = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function normalize(s) {
    return String(s == null ? '' : s)
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }
  function compact(s) { return normalize(s).replace(/ /g, ''); }

  // palavras que não ajudam (marca, ruído de frase)
  var STOP = new Set(['de', 'da', 'do', 'conector', 'conectores', 'peca', 'peças', 'peça',
    'deutsch', 'deutch', 'deusch', 'deutsh', 'doich', 'dutch', 'te', 'tyco', 'connect',
    'import', 'catalogo', 'catalog', 'para', 'com', 'sem', 'o', 'a', 'os', 'as', 'um', 'uma',
    'quero', 'preciso', 'procuro', 'buscar', 'busca']);

  var CORES = [
    [/cinz|gray|grey|prata|silver/, 'Cinza'], [/pret|black/, 'Preto'], [/verde|green/, 'Verde'],
    [/marrom|brown|cafe/, 'Marrom'], [/azul|blue/, 'Azul'], [/vermelh|red/, 'Vermelho'],
    [/branc|white|natural/, 'Branco'], [/laranj|orange/, 'Laranja'], [/amarel|yellow/, 'Amarelo']
  ];
  var ESTILOS = [
    [/receptac|tomada/, 'Receptáculo'], [/plug|plugue/, 'Plug']
  ];
  var GENERO = [
    [/femea|soquete|socket|tomada/, 'Soquete'], [/macho|pino|\bpin\b/, 'Pino']
  ];
  var SERIES = ['dtm', 'dtp', 'dthd', 'dt', 'hd30', 'hdp20', 'hdp', 'hd10', 'drc', 'drb', 'aec'];
  var TIPOS = [
    [/wedgelock|cunha|trava/, ['trava', 'acessorio']],
    [/terminal|contato|pino eletrico/, ['terminal']],
    [/bota|boot/, ['bota']],
    [/backshell|capa traseira/, ['backshell']],
    [/tampa|dust cap|cap/, ['tampa']],
    [/selo|seal/, ['selo']],
    [/junta|gasket|oring/, ['junta']],
    [/ferramenta|tool|alicate|crimpadora/, ['ferramenta']],
    [/porca|nut/, ['porca']],
    [/arruela|washer/, ['arruela']],
    [/conector|carcaca|housing/, ['conector']]
  ];
  var VIAS_RE = /\b(2|3|4|6|8|12)\s*(vias?|pinos?|furos?|polos?|fios?|caminhos?|cavidades?|posicoes?|posicoes)?\b/;
  var AWG_RE = /\b(10|12|14|16|18|20|22)\s*(awg)?\b/;

  function parse(q) {
    var raw = String(q || '');
    var n = normalize(raw);
    var out = { q: raw, n: n, vias: null, cor: null, estilo: null, genero: null,
      serie: null, tipos: [], bitola: null, amb: false, terms: [], code: '' };
    var tokens = n.split(' ').filter(function (t) { return t && !STOP.has(t); });
    out.terms = tokens;

    var mv = n.match(VIAS_RE);
    if (mv) {
      var antes = n.slice(0, mv.index).trim();
      var comPalavra = !!mv[2];
      if (comPalavra || !/[a-z]/.test(antes)) out.vias = Number(mv[1]);
    }
    var ma = n.match(/\b(10|12|14|16|18|20|22)\s*awg\b/);
    if (ma) out.bitola = ma[1];

    for (var i = 0; i < CORES.length && !out.cor; i++) if (CORES[i][0].test(n)) out.cor = CORES[i][1];
    for (var j = 0; j < ESTILOS.length && !out.estilo; j++) if (ESTILOS[j][0].test(n)) out.estilo = ESTILOS[j][1];
    for (var g = 0; g < GENERO.length && !out.genero; g++) if (GENERO[g][0].test(n)) out.genero = GENERO[g][1];
    if (/femea|macho|plugue|tomada|soquete|socket/.test(n)) out.amb = true;

    var nc = n.replace(/ /g, '');
    for (var k = 0; k < SERIES.length && !out.serie; k++) {
      if (new RegExp('(^|\\s)' + SERIES[k] + '(\\s|$|\\d)').test(n) ||
          new RegExp('^' + SERIES[k] + '(\\d|$)').test(nc)) out.serie = SERIES[k];
    }
    for (var t = 0; t < TIPOS.length; t++) {
      if (TIPOS[t][0].test(n)) out.tipos = out.tipos.concat(TIPOS[t][1]);
    }
    // termos livres: o que sobrou depois de tirar critérios e ruído
    var critPalavras = /^(vias?|pinos?|furos?|polos?|fios?|caminhos?|cavidades?|posicoes?|awg|bitola|cinza|gray|preto|black|verde|green|marrom|brown|azul|blue|vermelho|red|branco|white|natural|laranja|orange|amarelo|yellow|macho|femea|plug|plugue|receptaculo|tomada|soquete|socket|terminal|conector|carcaca|trava|wedgelock|cunha|bota|tampa|selo|junta|ferramenta|porca|arruela|backshell|dt|dtm|dtp|dthd|hd10|hd30|hdp20|hdp|drc|drb|aec)$/;
    out.terms = tokens.filter(function (t) { return !critPalavras.test(t); });

    // candidato a código
    var trem = String(raw || '').trim();
    var semEspaco = !/\s/.test(trem);
    var pareceDescricao = /^\d+(vias?|pinos?|furos?|polos?|fios?|awg)$/i.test(trem);
    if (semEspaco && /\d/.test(trem) && /[a-z]/i.test(trem) && !pareceDescricao) {
      out.code = compact(trem);
    } else {
      var cand = normalize(raw).split(' ').filter(function (x) {
        return /\d/.test(x) && x.length >= 3 && !/^\d+(vias?|pinos?|furos?|polos?|fios?|awg)$/.test(x);
      });
      out.code = cand.length ? compact(cand.join('')) : '';
    }
    if (out.code.length < 3) out.code = '';
    return out;
  }

  // Damerau-Levenshtein com corte (os) — erro de digitação e troca de letras
  function dl(a, b, os) {
    if (Math.abs(a.length - b.length) > os) return os + 1;
    var prev2 = null, prev = [], cur, i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur = [i];
      var best = i;
      for (j = 1; j <= b.length; j++) {
        var cost = a[i - 1] === b[j - 1] ? 0 : 1;
        cur[j] = Math.min(cur[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
        if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
          cur[j] = Math.min(cur[j], prev2[j - 2] + 1);
        if (cur[j] < best) best = cur[j];
      }
      if (best > os) return os + 1;
      prev2 = prev; prev = cur;
    }
    return prev[b.length];
  }

  function tolerancia(code) {
    if (code.length <= 4) return 0;
    if (code.length <= 7) return 1;
    if (code.length <= 10) return 1;
    return 2;
  }

  function scoreItem(it, p, codeQ) {
    var s = 0, hits = [];
    if (p.vias && Number(it.v) === p.vias) { s += 45; hits.push('vias'); }
    if (p.vias && Number(it.v) !== p.vias) return -1;
    if (p.cor) { if (it.c === p.cor) { s += 25; hits.push('cor'); } else return -1; }
    if (p.estilo && it.e) {
      if (it.e === p.estilo) { s += 25; hits.push('estilo'); }
      else return -1;
    }
    if (p.genero) {
      var g = it.g || '';
      if (g === p.genero) { s += 22; hits.push('genero'); }
      else if (g) return -1;
    }
    if (p.serie) {
      var se = (it.se || '').toLowerCase();
      if (se === p.serie || (p.serie === 'hdp' && se === 'hdp20')) { s += 18; hits.push('serie'); }
      else if (se) return -1;
    }
    if (p.tipos.length) {
      if (p.tipos.indexOf(it.t) >= 0) { s += 16; hits.push('tipo'); }
      else return -1;
    }
    if (p.bitola) {
      if (String(it.bt || '').indexOf(p.bitola) >= 0) { s += 12; hits.push('bitola'); }
      else if (it.bt) return -1;
    }
    // código
    if (codeQ) {
      var cp = compact(it.p);
      if (cp === codeQ) return 100 + s;
      if (cp.indexOf(codeQ) === 0) { s += 40; hits.push('prefixo'); }
      else if (cp.indexOf(codeQ) > 0) s += 30;
      else {
        var d = dl(codeQ, cp, tolerancia(codeQ));
        if (d <= tolerancia(codeQ)) { s += 34 - d * 8; hits.push('aproximado'); }
        else return -1;
      }
    } else if (p.terms.length) {
      var hay = normalize(it.p + ' ' + it.d + ' ' + (it.e || '') + ' ' + (it.c || '') + ' ' +
        (it.se || '') + ' ' + (it.t || '') + ' ' + it.v + ' vias ' + (it.bt || ''));
      var achou = 0;
      for (var i = 0; i < p.terms.length; i++) {
        var t = p.terms[i];
        if (t.length < 2) continue;
        if (hay.indexOf(t) >= 0) achou++;
      }
      if (achou) s += 6 * achou;
      else if (!hits.length) return -1;   // sem critério casando, o termo livre é obrigatório
    }
    return s;
  }

  function search(items, q) {
    var p = parse(q);
    var codeQ = p.code;
    // "hdp20", "hd30", "dtm": nome de série não é part number — vira filtro, não código
    if (codeQ && p.serie && codeQ === p.serie) codeQ = '';
    var scored = [];
    for (var i = 0; i < items.length; i++) {
      var s = scoreItem(items[i], p, codeQ);
      if (s > 0) scored.push({ it: items[i], s: s });
    }
    scored.sort(function (a, b) { return b.s - a.s || (a.it.p < b.it.p ? -1 : 1); });
    var melhor = scored.length ? scored[0].s : 0;
    var typo = codeQ && scored.length > 0 && melhor < 100 && scored[0].s >= 26;
    var out = {
      parsed: p, typo: typo,
      items: scored.map(function (x) { return x.it; }),
      scores: scored.map(function (x) { return x.s; })
    };
    if (!scored.length) out.suggestions = suggest(items, q);
    return out;
  }

  // sugestões para "você quis dizer": códigos próximos, depois termos parecidos
  function suggest(items, q, limite) {
    limite = limite || 3;
    var cq = parse(q).code || compact(q);
    var dist = [];
    if (cq && cq.length >= 3) {
      for (var i = 0; i < items.length; i++) {
        var d = dl(cq, compact(items[i].p), 4);
        if (d <= 3) dist.push({ it: items[i], d: d });
      }
      dist.sort(function (a, b) { return a.d - b.d || (a.it.p < b.it.p ? -1 : 1); });
      if (dist.length) return dist.slice(0, limite).map(function (x) { return x.it; });
    }
    var terms = parse(q).terms.filter(function (t) { return t.length >= 3; });
    var pts = [];
    for (var j = 0; j < items.length; j++) {
      var hay = normalize(items[j].p + ' ' + items[j].d);
      var n = 0;
      for (var k = 0; k < terms.length; k++) if (hay.indexOf(terms[k].slice(0, 4)) >= 0) n++;
      if (n) pts.push({ it: items[j], n: n });
    }
    pts.sort(function (a, b) { return b.n - a.n; });
    return pts.slice(0, limite).map(function (x) { return x.it; });
  }

  return { normalize: normalize, compact: compact, parse: parse, search: search,
    suggest: suggest, distance: dl };
});
