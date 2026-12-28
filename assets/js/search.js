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
    [/receptac|tomada/, 'Receptáculo'], [/plug|plugue/, 'Plugue']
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
    [/ferramenta|tool|alicate|crimpad(?:ora|eira|or)|crimpagem|extrator|saca\s*pino/, ['ferramenta']],
    [/porca|nut/, ['porca']],
    [/arruela|washer/, ['arruela']],
    [/conector|carcaca|housing/, ['conector']]
  ];
  var VIAS_RE = /\b(\d{1,3})\s*(vias?|pinos?|furos?|polos?|fios?|caminhos?|cavidades?|posicoes?)\b|\b(2|3|4|6|8|12)\b/;
  var AWG_RE = /\b(10|12|14|16|18|20|22)\s*(awg)?\b/;

  function parse(q) {
    var raw = String(q || '');
    var n = normalize(raw);
    var out = { q: raw, n: n, vias: null, cor: null, estilo: null, genero: null,
      serie: null, tipos: [], bitola: null, amb: false, terms: [], code: '', codeFull: '' };
    var tokens = n.split(' ').filter(function (t) { return t && !STOP.has(t); });
    out.terms = tokens;

    var mv = n.match(VIAS_RE);
    if (mv) {
      var antes = n.slice(0, mv.index).trim();
      var comPalavra = !!mv[2];
      if (comPalavra || !/[a-z]/.test(antes)) out.vias = Number(mv[1] || mv[3]);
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

    // código da busca inteira, compactado: tolera espaço e hífen ("HDP24 24 47 SE" → "hdp242447se",
    // "dt04 08 pa" → "dt0408pa"). Só vale quando a busca parece código (prefixo letra+número) e não
    // tem palavra de unidade ("21 vias hdp" não é código). O acerto exato vai ao topo no scoreItem.
    var UNIDADE = /^(vias?|pinos?|furos?|polos?|fios?|caminhos?|cavidades?|posicoes?|awg|bitola)$/;
    if (!tokens.some(function (t) { return UNIDADE.test(t); })) {
      var cc = tokens.filter(function (t) { return !critPalavras.test(t); }).join('');
      if (cc.length >= 4 && /^[a-z]{1,5}\d/.test(cc)) out.codeFull = cc;
    }

    // candidato a código
    var trem = String(raw || '').trim();
    var semEspaco = !/\s/.test(trem);
    var pareceDescricao = /^\d+(vias?|pinos?|furos?|polos?|fios?|awg)$/i.test(trem);
    if (semEspaco && /\d/.test(trem) && /[a-z]/i.test(trem) && !pareceDescricao) {
      out.code = compact(trem);
    } else {
      var cand = normalize(raw).split(' ').filter(function (x) {
        return /\d/.test(x) && x.length >= 3 && x !== String(out.vias) && !/^\d+(vias?|pinos?|furos?|polos?|fios?|awg)$/.test(x);
      });
      out.code = cand.length ? compact(cand.join('')) : '';
    }
    // código só de números com separador ("1060-16-0622"): vale inteiro; o filtro acima descartava o "16"
    if (/^\d{4}(?:[\s.\-]+\d+)+$/.test(trem)) out.code = compact(trem);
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

  // Referência cruzada de outra marca (Amphenol, Caterpillar, John Deere) → o produto Deutsch.
  // it.r = [[código compactado, código como se escreve, marca], ...]. Devolve {i: índice, q: 3 exato / 2 prefixo / 1 aproximado}.
  function refMatch(it, codeQ) {
    if (!codeQ || !it.r || !it.r.length) return null;
    var os = tolerancia(codeQ), pre = null, ia = -1, dmin = 99, i, c, d;
    for (i = 0; i < it.r.length; i++) {
      c = it.r[i][0];
      if (c === codeQ) return { i: i, q: 3 };
      if (!pre && codeQ.length >= 4 && c.indexOf(codeQ) === 0) pre = { i: i, q: 2 };
      d = dl(codeQ, c, os);
      if (d > 0 && d <= os && d < dmin) { dmin = d; ia = i; }
    }
    if (pre) return pre;
    if (ia >= 0) return { i: ia, q: 1, d: dmin };
    return null;
  }

  function scoreItem(it, p, codeQ, rm) {
    // acerto exato do código compactado (sem espaço/hífen): vai ao topo e não é derrubado por
    // nenhum outro critério (ex.: "hd34 18 8 se" não pode ser filtrado pelo "8" lido como vias)
    if (codeQ && compact(it.p) === codeQ) return 300;
    // código de referência exato (57M7533, AT04-2P, 155-2270): mesma regra — vai ao topo, e o número do
    // código não pode ser lido como vias nem como outro critério
    if (rm === undefined) rm = refMatch(it, codeQ);
    if (rm) return rm.q === 3 ? 295 : (rm.q === 2 ? 200 : 190 - rm.d * 10);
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
      // Nomenclatura original da TE (it.en; reunião 2235, ação 4): só entra quando o texto em
      // português não achou nada — assim a busca em português mantém a mesma ordem de antes.
      if (!achou && it.en) {
        var hayEn = normalize(it.en);
        for (var j = 0; j < p.terms.length; j++) {
          var te = p.terms[j];
          if (!/^[a-z]{4,}$/.test(te)) continue;   // só palavras (nº de vias, bitola etc. não entram aqui)
          if (hayEn.indexOf(te) >= 0) achou++;
        }
      }
      if (achou) s += 6 * achou;
      else if (!hits.length) return -1;   // sem critério casando, o termo livre é obrigatório
    }
    return s;
  }

  function search(items, q) {
    var p = parse(q);
    var codeQ = p.codeFull || p.code;      // busca inteira compactada primeiro (tolera espaço/hífen)
    // "hdp20", "hd30", "dtm": nome de série não é part number — vira filtro, não código
    if (codeQ && p.serie && codeQ === p.serie) codeQ = '';
    var scored = [], refs = {};
    for (var i = 0; i < items.length; i++) {
      var rm = refMatch(items[i], codeQ);
      var s = scoreItem(items[i], p, codeQ, rm);
      if (s > 0) { scored.push({ it: items[i], s: s }); if (rm) refs[items[i].p] = rm; }
    }
    // o "código" compactado não achou nada: a busca era descrição, não código (não perder o resultado)
    if (!scored.length && p.codeFull && p.codeFull !== p.code) {
      codeQ = p.code;
      for (var i2 = 0; i2 < items.length; i2++) {
        var rm2 = refMatch(items[i2], codeQ);
        var s4 = scoreItem(items[i2], p, codeQ, rm2);
        if (s4 > 0) { scored.push({ it: items[i2], s: s4 }); if (rm2) refs[items[i2].p] = rm2; }
      }
    }
    var viasAprox = null;
    if (!scored.length && p.vias) {
      // não existe conector com essa quantidade de vias (com os demais critérios): oferece a mais próxima,
      // dando preferência à MAIOR (31 para quem pediu 30), porque sobra uma via e não falta nenhuma
      var q2 = JSON.parse(JSON.stringify(p)); q2.vias = null;
      // o número de vias pedido (ex.: "30") não pode ficar como termo livre obrigatório
      q2.terms = q2.terms.filter(function (t) { return t !== String(p.vias) && !/^(vias?|pinos?|furos?|polos?|fios?|caminhos?|cavidades?|posicoes?)$/.test(t); });
      var vs = {};
      for (var a = 0; a < items.length; a++) {
        var v = Number(items[a].v);
        if (!p.tipos.length && items[a].t !== 'conector') continue;   // sem pedir tipo, a aproximação vale só para conectores
        if (v > 0 && scoreItem(items[a], q2, codeQ) >= 0) vs[v] = 1;   // 0 = sem outro critério, mas não excluído
      }
      var lista = Object.keys(vs).map(Number).sort(function (x, y) { return x - y; });
      var alvo = null;
      for (var b = 0; b < lista.length; b++) if (lista[b] > p.vias) { alvo = lista[b]; break; }
      if (alvo === null) for (var c = lista.length - 1; c >= 0; c--) if (lista[c] < p.vias) { alvo = lista[c]; break; }
      if (alvo !== null) {
        var p3 = JSON.parse(JSON.stringify(p)); p3.vias = alvo; p3.terms = q2.terms;
        for (var k = 0; k < items.length; k++) {
          if (!p.tipos.length && items[k].t !== 'conector') continue;
          var s3 = scoreItem(items[k], p3, codeQ);
          if (s3 > 0) scored.push({ it: items[k], s: s3 });
        }
        viasAprox = { pedido: p.vias, usado: alvo, maior: alvo > p.vias };
      }
    }
    // código exato achado (PN ou referência): não mostrar junto produto trazido por código de outra marca "parecido"
    // (57M7533 exato não pode vir acompanhado de outro conector por causa do 57M7535 — leva o cliente à peça errada)
    if (scored.some(function (x) { return x.s >= 295; }))
      scored = scored.filter(function (x) { var r = refs[x.it.p]; return x.s >= 295 || !(r && r.q === 1); });
    scored.forEach(function (x) { x.o = x.s + (x.it.t === 'conector' ? 3 : 0); });   // empate: conectores antes de acessórios
    scored.sort(function (a, b) { return b.o - a.o || b.s - a.s || (a.it.p < b.it.p ? -1 : 1); });
    var melhor = scored.length ? scored[0].s : 0;
    var typo = codeQ && scored.length > 0 && melhor < 100 && scored[0].s >= 26;
    var out = {
      parsed: p, typo: typo, viasAprox: viasAprox,
      items: scored.map(function (x) { return x.it; }),
      scores: scored.map(function (x) { return x.s; }),
      refMap: refs                       // pn → {i, q}: qual código de outra marca trouxe o produto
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

  // Variantes especiais do catálogo TE que NÃO têm página (decisão do Miguel, 09/12): entram SÓ na
  // busca e SÓ quando o que foi digitado é o código delas — exato ("HD34-24-14PN-059") ou prefixo
  // forte (≥8 caracteres e faltando no máximo 2, ex.: "HD34-24-14PN-0"). Nunca no meio de uma busca
  // por descrição ("8 vias cinza"), nem por erro de digitação: a ficha não existe para receber o cliente.
  function variantes(list, q, limite) {
    if (!list || !list.length) return [];
    var p = parse(q);
    var qc = p.codeFull || p.code;
    if (!qc || qc.length < 4 || !/[a-z]/.test(qc)) return [];
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var it = list[i], pc = compact(it.p);
      var exato = pc === qc;
      var forte = !exato && qc.length >= 8 && pc.indexOf(qc) === 0 && pc.length - qc.length <= 2;
      if (exato || forte) out.push({ it: it, exato: exato });
    }
    out.sort(function (a, b) { return (b.exato - a.exato) || (a.it.p.length - b.it.p.length) || (a.it.p < b.it.p ? -1 : 1); });
    return out.slice(0, limite || 8).map(function (x) { return x.it; });
  }

  return { normalize: normalize, compact: compact, parse: parse, search: search,
    suggest: suggest, distance: dl, variantes: variantes };
});
