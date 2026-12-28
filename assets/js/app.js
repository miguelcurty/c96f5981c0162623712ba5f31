/* Interface do catálogo DEUTSCH — sem framework.
   Busca, filtros, lista de pedido (localStorage), gaveta, oferta de kit, página da lista e impressão. */
(function () {
  'use strict';
  var CAT = (window.CATALOGO || { itens: [], config: {} });
  var ITENS = CAT.itens || [];
  var POR = {};
  ITENS.forEach(function (x) { POR[x.p] = x; });
  var CFG = CAT.config || {};
  var BASE = document.body.getAttribute('data-base') || '';
  var SITE = CFG.site || 'https://conectoresdeutsch.com.br';
  var TEL = CFG.tel || 'tel:+5548999757159';
  var FONE = CFG.telefone || '5548999757159';
  var MAIL = CFG.email || 'contato@connectimport.com.br';
  var ASSUNTO_EMAIL = 'Solicitação de orçamento — DEUTSCH';
  var PRAZO_APP_EMAIL = 1500;   // espera para ver se o app de e-mail abriu (blur/visibilitychange/pagehide)
  var CHAVE = 'connect-lista-v2';
  // último pedido enviado (WhatsApp/e-mail): guardado no mesmo navegador, por DIAS_ULTIMO_PEDIDO dias
  var CHAVE_PEDIDO = 'connect-ultimo-pedido-v1';
  var DIAS_ULTIMO_PEDIDO = 7;   // ← trocar os dias aqui (reunião 1617, ação 7)
  var VIEW = document.body.getAttribute('data-view') || '';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // ícone oficial do WhatsApp (mesmo glifo do gerador, gerador/templates.py): a cor vem do contexto
  var WA_SVG = '<svg class="wa-ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">' +
    '<path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function foto(it, vista, largura) {
    return BASE + 'assets/img/' + it.s + '/' + (vista || 1) + '-' + (largura || 480) + '.webp';
  }
  function urlProduto(it) { return BASE + 'produtos/' + it.s; }
  function urlAbsoluta(it) { return SITE + '/produtos/' + it.s; }

  /* ---------------------------------------------------------------- B02: Voltar fecha a folha/janela aberta
     Cada folha, janela ou gaveta que cobre a página ("camada") ganha uma entrada no histórico ao abrir. O Voltar
     (botão do celular ou do navegador) fecha a camada mais de cima e a pessoa continua na mesma página, com o que
     já digitou. Fechar por X, Esc ou toque fora tira a própria entrada (history.back), então abrir e fechar várias
     vezes não enche o histórico e o Voltar seguinte já sai da página. */
  var camadas = [], popIgnorar = 0;
  (function () {
    var rs = history.replaceState;                      // o código de filtros troca o estado da entrada: preserva o marcador
    history.replaceState = function (s, t, u) { return rs.call(history, (s == null && history.state && history.state.camada) ? history.state : s, t, u); };
    // recarregou com a folha aberta: a entrada marcada sobrou; volta uma para cair na entrada sem camada
    if (history.state && history.state.camada) { popIgnorar++; try { history.back(); } catch (e) { popIgnorar = 0; } }
  })();
  function camadaAbrir(id, fechador) {
    for (var i = 0; i < camadas.length; i++) if (camadas[i].id === id) { camadas[i].fecha = fechador; return; }
    camadas.push({ id: id, fecha: fechador });
    try { history.pushState({ camada: id }, '', location.href); } catch (e) { }
  }
  function camadaFechou(id) {
    for (var i = 0; i < camadas.length; i++) {
      if (camadas[i].id !== id) continue;
      camadas.splice(i, 1);
      popIgnorar++; try { history.back(); } catch (e) { popIgnorar--; }
      return;
    }
  }
  window.addEventListener('popstate', function () {
    if (popIgnorar > 0) { popIgnorar--; return; }
    var topo = camadas.pop();                           // Voltar: fecha a camada de cima e fica na página
    if (topo) { topo.fecha(); return; }
    if (history.state && history.state.camada) { try { history.back(); } catch (e) { } }   // entrada marcada que sobrou (Avançar): pula
  });
  // seguir um link com camada aberta: desfaz as entradas das camadas antes, para o Voltar da página nova não cair numa página "aberta pela metade"
  document.addEventListener('click', function (e) {
    if (!camadas.length || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
    var u; try { u = new URL(a.href, location.href); } catch (err) { return; }
    if (!/^https?:$/.test(u.protocol) || u.origin !== location.origin) return;
    if (u.pathname === location.pathname && u.search === location.search) return;   // só âncora na mesma página
    e.preventDefault();
    var n = camadas.length, fechar = camadas.splice(0);
    fechar.forEach(function (c) { try { c.fecha(); } catch (err) { } });
    popIgnorar += 1;                                     // o popstate do history.go é nosso; o ouvinte abaixo (registrado depois do principal) segue o link
    window.addEventListener('popstate', function volta() { window.removeEventListener('popstate', volta); location.assign(u.href); });
    history.go(-n);
  }, true);

  /* ---------------------------------------------------------------- estado */
  var state = { items: [], name: '', email: '', phone: '', company: '', city: '', note: '' };
  var storageOK = true;
  var PEDIDO = document.body.hasAttribute('data-pedido');   // página do vendedor: lê só o link, nunca a lista nem o armazenamento do cliente
  try {
    if (PEDIDO) throw new Error('somente leitura');
    var salvo = JSON.parse(localStorage.getItem(CHAVE) || 'null');
    if (salvo) { state = Object.assign(state, salvo); ['name', 'company', 'city'].forEach(function (k) { state[k] = String(state[k] == null ? '' : state[k]).slice(0, 120); }); state.phone = String(state.phone == null ? '' : state.phone).slice(0, 30); state.email = String(state.email == null ? '' : state.email).slice(0, 160); state.note = String(state.note == null ? '' : state.note).slice(0, 600); }
  } catch (e) { storageOK = PEDIDO; }   // na página do vendedor não há armazenamento de propósito: não é falha
  state.items = limpar(state.items);

  function limpar(arr) {
    if (!Array.isArray(arr)) return [];
    var out = [];
    for (var i = 0; i < arr.length && out.length < 80; i++) {
      var x = arr[i], q = Number(x && x.qty), p = x && POR[x.pn];
      if (p && isFinite(q) && q >= 1) {
        out.push({ pn: p.p, qty: Math.min(99999, Math.round(q)),
          note: String(x.note || '').slice(0, 240), kitOf: POR[x.kitOf] ? x.kitOf : '' });
      }
    }
    return out;
  }

  function salvar() {
    if (PEDIDO) return;
    try { localStorage.setItem(CHAVE, JSON.stringify(state)); }
    catch (e) { storageOK = false; }
    contadores();
  }

  /* ---------------------------------------------------------------- último pedido (7 dias) */
  // Ao enviar pelo WhatsApp/e-mail: o pedido vai para uma chave própria, com a data, e a lista esvazia.
  // Por DIAS_ULTIMO_PEDIDO dias a página da lista oferece "Recuperar". Passado o prazo, apaga sozinho.
  function lerUltimoPedido() {
    var o;
    try { o = JSON.parse(localStorage.getItem(CHAVE_PEDIDO) || 'null'); } catch (e) { return null; }
    if (!o || !o.quando) return null;
    var dias = (Date.now() - new Date(o.quando).getTime()) / 86400000;
    if (!isFinite(dias) || dias > DIAS_ULTIMO_PEDIDO) {
      try { localStorage.removeItem(CHAVE_PEDIDO); } catch (e) { }
      return null;
    }
    var itens = limpar(o.items);
    return itens.length ? { quando: o.quando, items: itens, note: String(o.note || '').slice(0, 600) } : null;
  }
  function guardarUltimoPedido() {
    if (!state.items.length) return;
    try {
      localStorage.setItem(CHAVE_PEDIDO, JSON.stringify({
        quando: new Date().toISOString(), items: state.items, note: state.note
      }));
    } catch (e) { storageOK = false; }
  }
  function recuperarUltimoPedido() {
    var up = lerUltimoPedido();
    if (!up) return;
    up.items.forEach(function (x) {
      var igual = state.items.filter(function (y) { return y.pn === x.pn && y.kitOf === x.kitOf; })[0];
      if (igual) igual.qty = Math.min(99999, igual.qty + x.qty);
      else if (state.items.length < 80) state.items.push(x);
    });
    if (up.note && !state.note) state.note = up.note;
    // recuperou uma vez: o aviso sai, para um segundo clique não somar as quantidades de novo
    try { localStorage.removeItem(CHAVE_PEDIDO); } catch (e) { }
    salvar(); redesenharListas();
    toast('Último pedido recuperado.');
  }
  // aviso pequeno na página da lista: "Seu último pedido foi guardado. Recuperar"
  function avisoRecuperar() {
    var up = lerUltimoPedido();
    $$('[data-ultimo-pedido]').forEach(function (el) {
      if (!up) { el.hidden = true; el.innerHTML = ''; return; }
      el.hidden = false;
      el.innerHTML = 'Seu último pedido foi guardado.' +
        ' <button type="button" class="link" data-recuperar>Recuperar</button>';
    });
  }
  window.addEventListener('storage', function (e) {
    if (e.key !== CHAVE || !e.newValue) return;
    try {
      var o = JSON.parse(e.newValue);
      state.items = limpar(o.items); state.note = String(o.note || '').slice(0, 600);
      if (typeof paginaLista === 'function' && VIEW === 'lista') { redesenharListas(); contadores(); }
      else contadores();
    } catch (err) { }
  });

  function contadores() {
    $$('[data-count]').forEach(function (el) { el.textContent = state.items.length; });
  }
  function add(pn, qtd, kitOf) {
    if (!POR[pn]) return;
    qtd = Math.max(1, Math.round(Number(qtd) || 1));
    var igual = state.items.filter(function (x) { return x.pn === pn && x.kitOf === (kitOf || ''); })[0];
    if (igual) igual.qty = Math.min(99999, igual.qty + qtd);
    else state.items.push({ pn: pn, qty: qtd, note: '', kitOf: kitOf || '' });
    salvar();
    if (dialogo && dialogo.open) return;      // a gaveta/oferta já mostra o item
    toast(pn + ' na lista · ' + state.items.length + (state.items.length === 1 ? ' código' : ' códigos'));
  }
  function removerLinha(i) {
    var x = state.items[i];
    state.items.splice(i, 1);
    salvar(); redesenharListas();
    if (x) toast(x.pn + ' removido da lista', true);
  }

  /* ---------------------------------------------------------------- gaveta */
  var dialogo = null, ultimoFoco = null;
  function abrirDialogo(titulo, html, modo) {
    if (!dialogo) {
      dialogo = document.createElement('dialog');
      dialogo.id = 'overlay';
      dialogo.className = 'dialog';
      dialogo.setAttribute('aria-labelledby', 'dialog-title');
      dialogo.innerHTML = '<div class="dialog-head"><h2 id="dialog-title"></h2>' +
        '<button class="icon-btn" type="button" data-fechar aria-label="Fechar">✕</button></div>' +
        '<div class="dialog-body" id="dialog-content"></div>';
      document.body.appendChild(dialogo);
      dialogo.addEventListener('click', function (e) {
        if (e.target === dialogo || e.target.closest('[data-fechar]')) fechar();
      });
      dialogo.addEventListener('cancel', function (e) { e.preventDefault(); if (dialogo.classList.contains('limpar-aberta')) { confirmaLimpar(false); return; } fechar(); });
    }
    fechandoTk++;                                   // cancela um fechamento animado que ainda esteja pendente
    var jaAberto = dialogo.open;
    $$('.dialog-trash, .limpar-confirma', dialogo).forEach(function (el) { el.remove(); });
    if (!jaAberto) ultimoFoco = document.activeElement;
    dialogo.className = 'dialog ' + (modo || '');
    $('#dialog-title', dialogo).textContent = titulo;
    $('#dialog-content', dialogo).innerHTML = html;
    if (!dialogo.open) dialogo.showModal();
    camadaAbrir('dialogo', function () { fechar(); });     // B02: o Voltar fecha a janela (kit, lista, foto ampliada)
    document.body.classList.add('modal-open');
    // o toast do <body> fica atrás do dialog (top layer): se havia um aviso na tela, ele passa para
    // dentro da janela — o cliente vê o "… na lista" que antes ficava escondido (regra 4)
    var t = $('#toast');
    if (t && !t.hidden && t.textContent) {
      t.hidden = true;
      avisoNoDialogo(dialogo, t.textContent, false);
    }
    var gavetaCel = modo === 'drawer' && celular();   // no celular a lista desliza pelo CSS, como o menu lateral
    if (!gavetaCel && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      dialogo.animate([{ opacity: .6, transform: modo === 'drawer' ? 'translateX(24px)' : 'translateY(8px)' },
        { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.32,.72,0,1)' });
    }
    if (gavetaCel) {
      if (!jaAberto) { dialogo.setAttribute('tabindex', '-1'); dialogo.focus({ preventScroll: true }); }   // sem contorno em botão; Tab segue para o primeiro
    } else {
      var foco = dialogo.querySelector('input, button, a');
      if (foco) foco.focus();
    }
  }
  var fechandoTk = 0;
  function fechar() {
    if (!dialogo) return;
    var reduz = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // celular: a lista sai deslizando (e o fundo some) antes de fechar de verdade
    if (dialogo.open && celular() && dialogo.classList.contains('drawer') && !reduz) {
      if (dialogo.classList.contains('saindo')) return;
      var tk = ++fechandoTk;
      dialogo.classList.add('saindo');
      setTimeout(function () { if (tk === fechandoTk) concluirFechar(); }, 240);
      return;
    }
    concluirFechar();
  }
  function concluirFechar() {
    if (!dialogo) return;
    dialogo.classList.remove('saindo', 'limpar-aberta');
    if (dialogo.open) dialogo.close();
    camadaFechou('dialogo');
    document.body.classList.remove('modal-open');
    if (ultimoFoco && ultimoFoco.isConnected) { if (celular()) ultimoFoco.focus({ preventScroll: true }); else ultimoFoco.focus(); }
  }
  // lixeira no topo da lista (celular e computador): pede confirmação embaixo do cabeçalho, sem janela do sistema.
  // `lx` é o botão da lixeira (no diálogo da gaveta ou no topo da página da lista); o painel é o
  // que o aria-controls dele aponta.
  function confirmaLimpar(abrir, lx) {
    if (!lx && dialogo && dialogo.open) lx = $('[data-lixeira]', dialogo);
    if (!lx) return;
    var id = lx.getAttribute('aria-controls');
    var cont = id ? document.getElementById(id) : null;
    if (!cont) return;
    var dlg = lx.closest('dialog');
    var quer = (abrir === undefined) ? !(dlg ? dlg.classList.contains('limpar-aberta') : cont.classList.contains('limpar-aberta')) : !!abrir;
    cont.classList.toggle('limpar-aberta', quer);
    if (dlg) dlg.classList.toggle('limpar-aberta', quer);
    lx.setAttribute('aria-expanded', quer ? 'true' : 'false');
    var alvo = quer ? $('[data-limpar-cancela]', cont) : lx;
    if (alvo) alvo.focus({ preventScroll: true });
  }
  function limparTudo() {
    state.items = []; state.note = '';
    salvar(); redesenharListas();
    try { if (/^#v[123]=/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search); } catch (err) { }
    if (dialogo && dialogo.open) { mostrarGaveta(); }
    toast('Lista limpa.');
  }

  // `comNota` = campo de observação do item. Sai da lista e da gaveta; fica só na tela de revisar e enviar
  // (reunião 1617, ação 7).
  // linha do pedido do vendedor: só leitura (sem botões de quantidade, remover nem campos)
  function linhaPedido(x, i) {
    var p = POR[x.pn];
    if (!p) return '';
    var img = p.i ? '<img class="related-thumb" src="' + foto(p, 1, 480) + '" width="480" height="360" alt="' + esc(p.d) + '" loading="lazy">' : '<span class="thumb-empty" aria-hidden="true"></span>';
    return '<article class="list-item pedido-item" data-line="' + i + '">' + img +
      '<div><h3><span class="mono" translate="no">' + esc(p.p) + '</span></h3><p>' + esc(p.d) + '</p>' +
      (x.kitOf ? '<p class="small">Relacionado a <span class="mono">' + esc(x.kitOf) + '</span></p>' : '') +
      '<p class="pedido-qtd"><strong>Quantidade:</strong> ' + x.qty + '</p>' +
      (x.note ? '<p class="small">Observação: ' + esc(x.note) + '</p>' : '') + '</div></article>';
  }
  function paginaPedido() {
    var ok = lerHash();
    var hoje = new Date();
    $$('[data-date]').forEach(function (el) { el.textContent = hoje.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }); });
    var box = $('[data-list-items]');
    var total = state.items.length;
    if (box && total) box.innerHTML = state.items.map(linhaPedido).join('');
    $$('[data-totals]').forEach(function (el) { el.textContent = total + (total === 1 ? ' código no pedido' : ' códigos no pedido'); });
    $$('[data-print-meta]').forEach(function (el) { el.textContent = state.note ? 'Observação geral: ' + state.note : ''; });
    var linhas = [['Nome', state.name], ['E-mail', state.email], ['Telefone', state.phone], ['Empresa', state.company], ['Cidade', state.city]].filter(function (p) { return p[1]; });
    $$('[data-pedido-cliente]').forEach(function (sec) {
      sec.hidden = !linhas.length;
      var dl = $('dl', sec); if (dl) dl.innerHTML = linhas.map(function (p) { return '<div><dt>' + p[0] + '</dt><dd>' + esc(p[1]) + '</dd></div>'; }).join('');
    });
    $$('[data-planilha]').forEach(function (b) { b.disabled = !total; });
  }

  function linhaHtml(x, i, comNota) {
    var p = POR[x.pn];
    if (!p) return '';
    var img = p.i ? '<img class="related-thumb" src="' + foto(p, 1, 480) + '" width="480" height="360" alt="' +
      esc(p.d) + '" loading="lazy">' : '<span class="thumb-empty" aria-hidden="true"></span>';
    return '<article class="list-item' + (comNota && x.note ? ' nota-aberta' : '') + '" data-line="' + i + '">' + img +
      '<div><h3><a class="mono" translate="no" href="' + urlProduto(p) + '">' + esc(p.p) + '</a></h3>' +
      '<p>' + esc(p.d) + '</p>' +
      (x.kitOf ? '<p class="small">Relacionado a <span class="mono">' + esc(x.kitOf) + '</span></p>' : '') +
      '<div class="row"><div class="quantity">' +
      '<button type="button" data-passo="-1" data-linha="' + i + '" aria-label="Diminuir ' + esc(p.p) + '">−</button>' +
      '<input type="number" inputmode="numeric" min="' + (ehEstampado(p.p) ? PACOTE_ESTAMPADO : 1) + '" max="99999" step="' +
      (ehEstampado(p.p) ? PACOTE_ESTAMPADO : 1) + '" value="' + x.qty + '" data-qtd="' + i + '" aria-label="Quantidade de ' + esc(p.p) + '">' +
      '<button type="button" data-passo="1" data-linha="' + i + '" aria-label="Aumentar ' + esc(p.p) + '">+</button></div>' +
      (comNota ? '<button class="btn quiet nota-toggle" type="button" data-nota-toggle="' + i + '" aria-expanded="' + (x.note ? 'true' : 'false') + '" aria-label="Observação do item ' + esc(p.p) + '"><svg class="ic-m" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9a2.1 2.1 0 0 0-4-4L4 16v4zM14 6l4 4"/></svg><span class="rm-t">Observação</span></button>' : '') +
      '<button class="btn quiet" type="button" data-remover="' + i + '" aria-label="Remover ' + esc(p.p) + '"><svg class="ic-m" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 12.5a1.5 1.5 0 0 0 1.5 1.5h6a1.5 1.5 0 0 0 1.5-1.5L17.5 7M10 11v6M14 11v6"/></svg><span class="rm-t">Remover</span></button></div>' +
      (ehEstampado(p.p) ? '<p class="item-notice">Terminal estampado: vendido em pacotes de 20.</p>' : '') +
      '<p class="print-url" hidden>' + esc(urlAbsoluta(p)) + '</p>' +
      (x.note ? '<p class="print-item-note" hidden>Observação: ' + esc(x.note) + '</p>' : '') +
      '</div>' + (comNota ? '<div class="item-note field"><label for="nota-' + i + '">Observação do item (opcional)</label>' +
      '<input class="input" id="nota-' + i + '" data-nota="' + i + '" value="' + esc(x.note) + '" maxlength="240" placeholder="Ex.: conferir bitola do fio…"></div>' : '') +
      '</article>';
  }

  function vazioHtml() {
    return '<div class="empty"><h2>Sua lista está vazia.</h2><p>Adicione produtos e informe as quantidades para pedir um orçamento.</p>' +
      '<a class="btn primary" href="' + BASE + 'catalogo">Ver o catálogo</a></div>';
  }

  function mostrarGaveta() {
    var n = state.items.length;
    var html = '<p class="small muted">' + (n ? n + (n === 1 ? ' código adicionado' : ' códigos adicionados') +
      '. Ajuste as quantidades antes de enviar.' : 'Nenhum item ainda.') + '</p>' +
      '<div data-list-items>' + (n ? state.items.map(function (x, i) { return linhaHtml(x, i); }).join('') : vazioHtml()) + '</div>' +
      (n ? '<a class="btn primary full mt" href="' + BASE + 'lista">Revisar lista e enviar</a>' +
        '<button class="btn full mt-sm" type="button" data-continuar>Continuar escolhendo</button>' +
        '<button class="btn quiet full mt-sm" type="button" data-limpar-lista>Limpar lista</button>' : '');
    abrirDialogo('Sua lista de pedido', html, 'drawer');
    if (n) {                                          // lixeira ao lado do X (só aparece no celular, por CSS)
      var cab = $('.dialog-head', dialogo), fx = cab && $('[data-fechar]', cab);
      if (cab && fx) {
        var lx = document.createElement('button');
        lx.type = 'button'; lx.className = 'dialog-trash icon-btn'; lx.setAttribute('data-lixeira', '');
        lx.setAttribute('aria-label', 'Limpar a lista'); lx.setAttribute('aria-expanded', 'false'); lx.setAttribute('aria-controls', 'limpar-confirma');
        lx.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 12.5a1.5 1.5 0 0 0 1.5 1.5h6a1.5 1.5 0 0 0 1.5-1.5L17.5 7M10 11v6M14 11v6"/></svg>';
        cab.insertBefore(lx, fx);
        var cf = document.createElement('div');
        cf.className = 'limpar-confirma'; cf.id = 'limpar-confirma'; cf.setAttribute('role', 'group'); cf.setAttribute('aria-label', 'Confirmar limpar a lista');
        cf.innerHTML = '<div class="limpar-in"><div class="limpar-corpo"><p>Tirar todos os itens da lista?</p><div class="limpar-acoes">' +
          '<button type="button" class="btn" data-limpar-cancela>Cancelar</button><button type="button" class="btn perigo" data-limpar-ok>Limpar</button></div></div></div>';
        cab.insertAdjacentElement('afterend', cf);
      }
    }
  }

  /* ---------------------------------------------------------------- kit */
  // Regra 1 do briefing v2: terminal ESTAMPADO (1060-/1062-) é vendido só de 20 em 20 (pacote da
  // Connect). A conta é: quantidade por conector × nº de conectores e, no estampado, arredonda para
  // cima no múltiplo de 20 (64 → 80; 2 → 20). Sólido não arredonda.
  var PACOTE_ESTAMPADO = 20;
  function ehEstampado(pn) { return /^10(60|62)-/.test(String(pn || '').toUpperCase()); }
  function pacote(n) {
    n = Number(n) || 0;
    return Math.max(PACOTE_ESTAMPADO, Math.ceil(n / PACOTE_ESTAMPADO) * PACOTE_ESTAMPADO);
  }
  function qtdSugerida(it, n) {
    var v = (Number(it.q) || 1) * (it.mul ? n : 1);
    return it.f === 'estampado' ? pacote(v) : v;
  }
  function contaKit(it, n) {
    if (!it.mul) return '1 unidade';
    if (it.b === 'trava') return '1 por conector · ' + n + (n === 1 ? ' conector' : ' conectores') + ' = ' + n * (Number(it.q) || 1);
    var por = Number(it.q) || 1;
    var base = por * n;
    var txt = n + (n === 1 ? ' conector × ' : ' conectores × ') + por +
      (it.b === 'term' ? ' vias' : ' por conector') + ' = ' + base;
    if (it.f === 'estampado') txt += ' · pacote de 20 → ' + pacote(base);
    return txt;
  }
  function kitImg(pn) {
    var c = POR[pn];
    return (c && c.i)
      ? '<img class="kit-thumb" src="' + foto(c, 1, 480) + '" width="480" height="360" alt="' + esc(c.d) + '" loading="lazy">'
      : '<span class="thumb-empty" aria-hidden="true"></span>';
  }
  function kitQtdHtml(it, n) {
    var p = it.f === 'estampado' ? PACOTE_ESTAMPADO : 1;
    return '<span class="kit-qtd"><input type="number" inputmode="numeric" min="' + p + '" max="99999" step="' + p +
      '" value="' + qtdSugerida(it, n) + '" data-kitq="' + esc(it.p) + '" aria-label="Quantidade de ' + esc(it.p) + '"></span>';
  }
  function kitCartao(fab, lista, grupo, n, tituloVazio) {
    var titulo = fab === 'estampado' ? 'Estampado' : 'Sólido';
    var dif = fab === 'estampado' ? 'econômico · volume' : 'usinado · reparo';
    if (!lista || !lista.length) {
      return '<div class="kit-card kit-card-vazio"><p class="kit-card-t">' + titulo +
        '</p><p class="small muted">' + esc(tituloVazio || 'Sem esta opção neste tamanho — só o outro tipo.') + '</p></div>';
    }
    // linha fina (reunião 1617, ação 4): código e conta à esquerda, quantidade à direita, foto pequena no título
    var ops = lista.map(function (it) {
      return '<div class="kit-opc"><label class="kit-opt"><input type="radio" name="' + grupo + '" value="' + esc(it.p) + '">' +
        '<span class="kit-opt-t"><strong class="mono" translate="no">' + esc(it.p) + '</strong>' +
        '<span class="small muted">fio ' + esc(it.bt || '—') + ' AWG · ' + contaKit(it, n) + '</span></span></label>' +
        kitQtdHtml(it, n) + '</div>';
    }).join('');
    return '<div class="kit-card"><div class="kit-card-head"><p class="kit-card-t">' + titulo +
      ' <span class="muted">· ' + dif + '</span></p><span class="kit-card-img">' + kitImg(lista[0].p) + '</span></div>' +
      ops + '</div>';
  }
  function kitTerminais(porTamanho, vias, n, prefixo) {
    var tams = Object.keys(porTamanho).sort(function (a, b) { return (Number(a) || 99) - (Number(b) || 99); });
    var out = [];
    tams.forEach(function (z) {
      var lista = porTamanho[z];
      var est = lista.filter(function (x) { return x.f === 'estampado'; });
      var sol = lista.filter(function (x) { return x.f === 'solido'; });
      var q = (vias && vias[z]) ? vias[z] : (lista[0].q || '');
      out.push('<div class="kit-tam"><p class="kit-tam-t">Tamanho ' + esc(z) + ' · ' + esc(String(q)) +
        (String(q) === '1' ? ' contato' : ' contatos') + ' por conector</p><div class="kit-tipos">' +
        kitCartao('estampado', est, prefixo + 'e' + z, n,
                  'Não existe terminal estampado no tamanho ' + z + ' — só o sólido.') +
        kitCartao('solido', sol, prefixo + 's' + z, n) + '</div></div>');
    });
    return out.join('');
  }
  function kitItem(pn, rot, n, marcado, it) {
    var qtd = it ? kitQtdHtml(it, n) : '';
    var conta = it ? '<span class="kit-conta">' + contaKit(it, n) + '</span>' : '';
    return '<label class="kit-item"><input type="checkbox" name="kit" value="' + esc(pn) + '"' + (marcado ? ' checked' : '') + '>' +
      '<span class="kit-thumb-wrap">' + kitImg(pn) + '</span>' +
      '<span class="kit-item-t"><strong class="mono" translate="no">' + esc(pn) + '</strong>' +
      '<span class="small muted">' + esc(rot) + '</span>' + conta + '</span>' + qtd + '</label>';
  }

  function termObj(a) { return { b: 'term', f: a[0] === 'e' ? 'estampado' : 'solido', p: a[1], z: a[2], q: a[3], bt: a[4], ns: a[5], mul: 1 }; }

  function ofertaKit(pn, qtd) {
    var p = POR[pn];
    var itens = (p && p.xk) || [];
    if (!p || !itens.length) return;
    var n = Math.max(1, Math.round(Number(qtd) || 1));
    var kv = p.kv || {};
    var trava = [], termos = {}, contras = [], opcs = [];
    itens.forEach(function (a) {
      var t = a[0];
      if (t === 't') trava.push({ p: a[1], r: a[2], q: a[3], ns: !!a[4], mul: 1, b: 'trava', f: '' });
      else if (t === 'e' || t === 's') { var o = termObj(a); (termos[o.z] = termos[o.z] || []).push(o); }
      else if (t === 'c') contras.push({ p: a[1], r: a[2], q: a[3], ns: !!a[4], mul: 1, b: 'contra', f: '',
        g: a[5] || '', i: a[6] || '',
        tv: (a[7] || []).map(function (x) { return { p: x[0], r: x[1], q: x[2], ns: !!x[3] }; }),
        tm: (a[8] || []).map(termObj) });
      else opcs.push({ p: a[1], r: a[2] });
    });
    var H = [];
    // cabeçalho: foto do conector + "8× DT04-08PA adicionados" + "Para montar, você vai precisar de:"
    H.push('<div class="kit-topo">' +
      (p.i ? '<img class="kit-topo-img" src="' + foto(p, 1, 480) + '" width="480" height="360" alt="' + esc(p.d) + '">' : '') +
      '<div><strong class="kit-topo-t">' + n + '× <span class="mono" translate="no">' + esc(p.p) + '</span> ' +
      (n === 1 ? 'adicionado à lista' : 'adicionados à lista') + '</strong>' +
      '<p class="kit-sub">Para montar, você vai precisar de:</p></div></div>');

    if (trava.length) {
      H.push('<section class="kit-bloco"><h3 class="kit-bloco-t">Obrigatório</h3>');
      trava.forEach(function (it) {
        if (it.ns) {
          H.push('<div class="kit-item kit-item-ns"><span class="kit-thumb-wrap"><span class="thumb-empty" aria-hidden="true"></span></span>' +
            '<span class="kit-item-t"><strong class="mono" translate="no">' + esc(it.p) + '</strong>' +
            '<span class="small muted">' + esc(it.r) + '</span>' +
            '<span class="small muted">Código do catálogo TE 2016 sem página nesta loja: sob consulta.</span></span></div>');
        } else {
          H.push(kitItem(it.p, it.r, n, true, it));
        }
      });
      H.push('</section>');
    }

    if (Object.keys(termos).length) {
      H.push('<section class="kit-bloco"><h3 class="kit-bloco-t">Terminais <span class="muted">— escolha o tipo</span></h3>' +
        kitTerminais(termos, kv.m, n, 'kit-') +
        '<p class="small muted kit-nota">O estampado é o econômico, de produção em volume; o sólido é usinado, ' +
        'mais robusto, e vai melhor no reparo. Os outros códigos de terminal ficam na ficha do produto.</p></section>');
    }

    contras.forEach(function (cp, ci) {
      H.push('<section class="kit-bloco"><h3 class="kit-bloco-t">Contrapeça</h3>');
      if (cp.ns) {
        H.push('<div class="kit-item kit-item-ns"><span class="kit-thumb-wrap"><span class="thumb-empty" aria-hidden="true"></span></span>' +
          '<span class="kit-item-t"><strong class="mono" translate="no">' + esc(cp.p) + '</strong>' +
          '<span class="small muted">' + esc(cp.r) + '</span>' +
          '<span class="small muted">Código do catálogo TE 2016 sem página nesta loja: sob consulta.</span></span></div>');
      } else {
        H.push(kitItem(cp.p, 'O outro lado do conjunto', n, false, cp));
      }
      (cp.tv || []).forEach(function (t) {
        H.push(kitItem(t.p, t.r, n, false, { q: t.q, mul: 1, b: 'trava', f: '' }));
      });
      var porT = {};
      (cp.tm || []).forEach(function (t) { (porT[t.z] = porT[t.z] || []).push(t); });
      if (Object.keys(porT).length && !kv.h) H.push(kitTerminais(porT, kv.m, n, 'kit-c' + ci + '-'));
      H.push('</section>');
    });

    if (opcs.length) {
      H.push('<section class="kit-bloco"><h3 class="kit-bloco-t">Opcionais</h3>');
      opcs.forEach(function (it) { H.push(kitItem(it.p, it.r, n, false, { q: 1, mul: 0, b: 'opc', f: '' })); });
      H.push('</section>');
    }

    H.push('<div class="kit-acoes"><button class="btn primary full" type="submit" data-kit-add disabled>Nenhum item marcado</button>' +
      '<button class="btn quiet full" type="button" data-pular>Continuar só com a carcaça</button></div>');
    abrirDialogo('Complete o conjunto.', '<form id="kit-form">' + H.join('') + '</form>', 'kit');
    atualizarTotalKit();
  }

  // rodapé fixo com o total: o botão diz quantos itens vão entrar na lista
  function atualizarTotalKit() {
    var f = $('#kit-form');
    if (!f) return;
    var b = f.querySelector('[data-kit-add]');
    if (!b) return;
    var marcados = $$('input[name=kit]:checked, input[type=radio]:checked', f).filter(function (c) { return !c.disabled; });
    b.textContent = marcados.length
      ? 'Adicionar ' + marcados.length + (marcados.length === 1 ? ' item' : ' itens')
      : 'Nenhum item marcado';
    b.disabled = !marcados.length;
  }

  /* ---------------------------------------------------------------- mensagem */
  function linkLista() {
    // v2 (reunião 1617): carga compacta, ~5x menor que o JSON da v1 (40 itens: ~4.000 → <1.000 caracteres).
    // item = código*qtd[*índice do item-pai do kit[*observação]], itens separados por vírgula; ;observação geral no fim.
    var cod = function (t) { return encodeURIComponent(t).replace(/\*/g, '%2A'); };
    var idx = {}; state.items.forEach(function (x, i) { idx[x.pn] = i; });
    var carga = state.items.map(function (x) {
      var f = [cod(x.pn), x.qty];
      var k = x.kitOf && idx[x.kitOf] != null ? String(idx[x.kitOf]) : '';
      if (k || x.note) f.push(k);
      if (x.note) f.push(cod(x.note));
      return f.join('*');
    }).join(',');
    // v3: itens;observação;nome;e-mail;telefone;empresa;cidade (campos vazios ficam vazios). O vendedor recebe os dados no pedido.
    var cli = [state.note, state.name, state.email, state.phone, state.company, state.city].map(function (v) { return v ? cod(v) : ''; });
    while (cli.length && !cli[cli.length - 1]) cli.pop();
    carga += cli.length ? ';' + cli.join(';') : '';
    var base = SITE + '/pedido';
    // fora do domínio final (prévia, testes), o link aponta para o próprio site de onde o pedido saiu, senão cairia no servidor antigo (404)
    try { if (/^https?:/.test(location.protocol) && location.hostname !== new URL(SITE).hostname) base = new URL(BASE + 'pedido', location.href).href.split('#')[0].split('?')[0]; } catch (e) { }
    if (!/^https?:/.test(location.protocol)) base = new URL(BASE + 'pedido', location.href).href.split('#')[0].split('?')[0];
    return base + '#v3=' + carga;
  }
  function mensagem() {
    // mensagem curta (reunião 1617, ação 9): saudação com o total + link do pedido. Observações (geral e
    // dos itens) não vão no texto: já vão na carga #v2= do link. Nome/empresa/cidade em uma linha.
    var n = state.items.length;
    var L = ['Olá, Connect Import. Gostaria de solicitar um orçamento destes ' + n +
      (n === 1 ? ' item:' : ' itens:'), linkLista()];
    var quem = [state.name && 'Nome: ' + state.name, state.email && 'E-mail: ' + state.email, state.phone && 'Telefone: ' + state.phone,
      state.company && 'Empresa: ' + state.company,
      state.city && 'Cidade: ' + state.city].filter(Boolean);
    if (quem.length) L.push('', quem.join(' · '));
    return L.join('\n');
  }
  // a mensagem copiada no plano B leva o mesmo assunto e o mesmo corpo do mailto
  function mensagemEmail() {
    return 'Assunto: ' + ASSUNTO_EMAIL + '\n\n' + mensagem();
  }
  function canais() {
    var texto = mensagem();
    if (!state.items.length) return '<p class="small muted mt-sm">Adicione pelo menos um item para enviar.</p>';
    return '<a class="btn primary full" href="https://wa.me/' + FONE + '?text=' + encodeURIComponent(texto) +
      '" target="_blank" rel="noopener">' + WA_SVG + 'Pedir pelo WhatsApp</a>' +
      '<a class="btn full mt-sm" href="mailto:' + MAIL + '?subject=' + encodeURIComponent(ASSUNTO_EMAIL) +
      '&body=' + encodeURIComponent(texto) + '">Pedir por e-mail</a>' +
      '<a class="link mt-sm" href="' + TEL + '">Ligar: ' + (CFG.telefone ? '(48) 99975-7159' : '') + '</a>';
  }

  /* ---------------------------------------------------------------- planilha do Tiny (só produtos) */
  // Modelo de importação de PEDIDOS do Tiny: 46 colunas, uma linha por item. O botão segue `hidden` —
  // o Miguel ainda vai importar um pedido de teste no Tiny (segunda) e só então ligamos.
  // Regras do modelo: sem dados do cliente e sem preço; cabeçalho = o do arquivo de teste do Carlos,
  // na mesma ordem e grafia; formato do arquivo de teste = separador vírgula, CRLF, UTF-8 sem BOM,
  // aspas só quando o campo tem vírgula, aspas ou quebra de linha; nome `pedido-tiny-<N>.csv`.
  // O mapa de colunas fica isolado aqui: é o único lugar a mexer se o modelo mudar.
  function vazioTiny() { return ''; }
  function doisDigitos(n) { return (n < 10 ? '0' : '') + n; }
  function dataDoPedido() {
    var d = new Date();
    return doisDigitos(d.getDate()) + '/' + doisDigitos(d.getMonth() + 1) + '/' + d.getFullYear();
  }
  // Número do pedido: 6 dígitos, o MESMO em todas as linhas — é o que o Tiny usa para agrupar os itens
  // num pedido só. Derivado do próprio pedido: FNV-1a de "data + códigos e quantidades", levado para a
  // faixa 900000–999999 (reservada ao pedido que vem do site; pedido digitado no Tiny fica abaixo).
  // Mesma lista no mesmo dia = mesmo número; lista diferente = número diferente.
  function numeroDoPedido() {
    var base = dataDoPedido() + '|' + state.items.map(function (x) { return x.pn + 'x' + x.qty; }).join(';');
    var h = 2166136261;
    for (var i = 0; i < base.length; i++) { h ^= base.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return String(900000 + (h % 100000));
  }
  // texto digitado pelo cliente que começaria com = + - @ vira texto no Excel/Tiny (evita fórmula)
  function seguroPlanilha(t) { t = String(t || ''); return /^(=|@|[+\-][^\d(\s])/.test(t) ? "'" + t : t; }
  function telDigitos(t) { return String(t || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, ''); }
  var COLUNAS_TINY = [
    { titulo: 'ID', valor: vazioTiny },
    { titulo: 'Número do pedido', valor: function (p, x, o) { return o.numero; } },
    { titulo: 'Data', valor: function (p, x, o) { return o.data; } },
    { titulo: 'Data prevista', valor: vazioTiny },
    { titulo: 'ID contato', valor: vazioTiny },
    { titulo: 'Nome do contato*', valor: function (p, x, o) { return seguroPlanilha(state.name) || ('Cliente do site - pedido ' + o.numero); } },
    { titulo: 'Tipo de Pessoa', valor: vazioTiny },
    { titulo: 'CPF/CNPJ', valor: vazioTiny },
    { titulo: 'RG/IE', valor: vazioTiny },
    { titulo: 'CEP', valor: vazioTiny },
    { titulo: 'Município', valor: function () { return seguroPlanilha(state.city); } },
    { titulo: 'UF', valor: vazioTiny },
    { titulo: 'Endereço', valor: vazioTiny },
    { titulo: 'Endereço Nro', valor: vazioTiny },
    { titulo: 'Complemento', valor: vazioTiny },
    { titulo: 'Bairro', valor: vazioTiny },
    { titulo: 'Fone', valor: function () { return telDigitos(state.phone).length === 11 ? '' : state.phone; } },
    { titulo: 'Celular', valor: function () { return telDigitos(state.phone).length === 11 ? state.phone : ''; } },
    { titulo: 'e-mail', valor: function () { return seguroPlanilha(state.email); } },
    { titulo: 'Desconto pedido (% ou valor)', valor: vazioTiny },
    { titulo: 'Frete', valor: vazioTiny },
    { titulo: 'Observações', valor: function () { return seguroPlanilha([state.company && 'Empresa: ' + state.company, state.note && 'Obs.: ' + state.note].filter(Boolean).join(' | ')); } },
    { titulo: 'Situação', valor: function () { return 'Em aberto'; } },
    { titulo: 'ID produto', valor: vazioTiny },
    { titulo: 'Descrição', valor: function (p, x) { return 'DEUTSCH ' + p.p + ' - ' + p.d + (x && x.note ? ' (Obs.: ' + x.note + ')' : ''); } },
    { titulo: 'Quantidade', valor: function (p, x) { return x.qty; } },
    { titulo: 'Valor unitário', valor: vazioTiny },
    { titulo: 'Desconto item %', valor: vazioTiny },
    { titulo: 'Código de rastreamento', valor: vazioTiny },
    { titulo: 'Número da ordem de compra', valor: vazioTiny },
    { titulo: 'Vendedor', valor: vazioTiny },
    { titulo: 'Despesas', valor: vazioTiny },
    { titulo: 'Desconto do pedido rateado', valor: vazioTiny },
    { titulo: 'Frete pedido rateado', valor: vazioTiny },
    { titulo: 'Despesas pedido rateado', valor: vazioTiny },
    { titulo: 'Destinatário', valor: vazioTiny },
    { titulo: 'CPF/CNPJ entrega', valor: vazioTiny },
    { titulo: 'CEP entrega', valor: vazioTiny },
    { titulo: 'Município entrega', valor: vazioTiny },
    { titulo: 'UF entrega', valor: vazioTiny },
    { titulo: 'Endereço entrega', valor: vazioTiny },
    { titulo: 'Endereço Nro entrega', valor: vazioTiny },
    { titulo: 'Complemento entrega', valor: vazioTiny },
    { titulo: 'Bairro entrega', valor: vazioTiny },
    { titulo: 'Fone entrega', valor: vazioTiny },
    { titulo: 'Código (SKU)', valor: function (p) { return p.p; } }
  ];
  function planilhaTiny() {
    var o = { numero: numeroDoPedido(), data: dataDoPedido() };
    var campo = function (v) {
      v = String(v == null ? '' : v);
      return /[,"\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
    };
    var linhas = [COLUNAS_TINY.map(function (c) { return campo(c.titulo); }).join(',')];
    state.items.forEach(function (x) {
      var p = POR[x.pn]; if (!p) return;
      linhas.push(COLUNAS_TINY.map(function (c) { return campo(c.valor(p, x, o)); }).join(','));
    });
    return linhas.join('\r\n') + '\r\n';
  }
  function baixarPlanilhaTiny() {
    if (!state.items.length) { toast('A lista está vazia.'); return; }
    try {
      var texto = planilhaTiny();
      var blob = new Blob([texto], { type: 'text/csv;charset=utf-8' });   // UTF-8 sem BOM, como o arquivo de teste
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'pedido-tiny-' + numeroDoPedido() + '.csv';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    } catch (err) { toast('Não foi possível gerar a planilha neste navegador.'); }
  }

  // ---- Tiny: o download pede a senha do vendedor (só a impressão digital PBKDF2 fica no site; a senha não) ----
  // Até 3 erros seguidos; depois espera 1 min, 2, 4, 8... (máx. 60 min). O contador fica salvo no aparelho (não zera ao recarregar).
  var VEND = { sal: 'e6b37c1a2f1600efdca204c7618ae135', hash: 'c3e2d622f215f1d4c1d5b554eb3dde5a09fddad0e86e0b53bf4fb8117b7def48', it: 150000 };
  var CHAVE_TENT = 'connect-tent';
  function lerTent() { try { var o = JSON.parse(localStorage.getItem(CHAVE_TENT) || 'null'); if (o && typeof o.f === 'number') return o; } catch (e) { } return { f: 0, r: 0, ate: 0, ult: 0 }; }
  function gravarTent(o) { try { localStorage.setItem(CHAVE_TENT, JSON.stringify(o)); } catch (e) { } }
  var vendLiberado = false;   // só na memória: gravar algo no console não libera (recarregar a página pede a senha de novo)
  var vendOcupado = false;
  function ehVendedor() { return vendLiberado === true; }
  function hexParaBytes(h) { var o = new Uint8Array(h.length / 2); for (var i = 0; i < o.length; i++) o[i] = parseInt(h.substr(i * 2, 2), 16); return o; }
  function conferirSenha(s) {
    if (!window.crypto || !crypto.subtle || !window.TextEncoder) return Promise.resolve(false);
    return crypto.subtle.importKey('raw', new TextEncoder().encode(s), 'PBKDF2', false, ['deriveBits']).then(function (k) {
      return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: hexParaBytes(VEND.sal), iterations: VEND.it }, k, 256);
    }).then(function (buf) {
      var hex = Array.prototype.map.call(new Uint8Array(buf), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
      return hex === VEND.hash;
    }).catch(function () { return false; });
  }
  function textoEspera(ms) { var s = Math.ceil(ms / 1000); return s >= 60 ? Math.ceil(s / 60) + ' min' : s + ' s'; }
  function pedirSenhaVendedor(aoLiberar) {
    abrirDialogo('Baixar pedido de venda',
      '<form id="vend-form" autocomplete="off"><p class="muted">Digite a senha do vendedor para baixar o pedido de venda do Tiny.</p>' +
      '<label class="vend-campo"><span class="vend-rot">Senha</span><input type="password" id="vend-senha" autocomplete="off" autocapitalize="off" spellcheck="false" required></label>' +
      '<p class="vend-erro" id="vend-erro" role="alert" hidden></p>' +
      '<button class="btn primary full" type="submit">Liberar download</button></form>', '');
    var f = $('#vend-form'), c = $('#vend-senha'), er = $('#vend-erro');
    if (!f) return;
    var btn = f.querySelector('button[type=submit]'), tm = null;
    function atualizarBloqueio() {
      var t = lerTent(), resta = t.ate - Date.now();
      if (resta > 0) {
        btn.disabled = true; c.disabled = true; er.hidden = false;
        er.textContent = 'Muitas tentativas. Tente de novo em ' + textoEspera(resta) + '.';
        clearTimeout(tm); tm = setTimeout(atualizarBloqueio, 1000);
      } else {
        clearTimeout(tm); btn.disabled = false; c.disabled = false;
        if (t.ate) { t.ate = 0; gravarTent(t); er.hidden = true; }
      }
    }
    atualizarBloqueio();
    if (!c.disabled) c.focus();
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (vendOcupado) return;   // uma conferência por vez (envios em paralelo contam como um só)
      var t = lerTent();
      if (t.ate > Date.now()) { atualizarBloqueio(); return; }
      vendOcupado = true;
      if (Date.now() - t.ult > 86400000) { t.f = 0; t.r = 0; }   // passou 1 dia sem erro: recomeça
      btn.disabled = true;
      conferirSenha(c.value).then(function (ok) {
        vendOcupado = false;
        c.value = '';
        if (ok) {
          gravarTent({ f: 0, r: 0, ate: 0, ult: 0 });
          vendLiberado = true;
          fechar(); if (aoLiberar) aoLiberar();
          return;
        }
        t.f++; t.ult = Date.now();
        if (t.f >= 3) {
          t.r++; t.f = 0;
          t.ate = Date.now() + Math.min(60, Math.pow(2, t.r - 1)) * 60000;   // 1, 2, 4, 8... min
          gravarTent(t); atualizarBloqueio(); return;
        }
        gravarTent(t);
        er.hidden = false; er.textContent = 'Senha incorreta. Restam ' + (3 - t.f) + (3 - t.f === 1 ? ' tentativa.' : ' tentativas.');
        btn.disabled = false; c.focus();
      });
    });
  }
  function baixarComSenha() {
    if (ehVendedor()) { baixarPlanilhaTiny(); return; }
    pedirSenhaVendedor(baixarPlanilhaTiny);
  }

  function redesenharListas() {
    var comNota = VIEW === 'lista';   // observação do item só na tela de revisar e enviar
    var html = state.items.length ? state.items.map(function (x, i) { return linhaHtml(x, i, comNota); }).join('') : vazioHtml();
    $$('[data-list-items]').forEach(function (el) { el.innerHTML = html; });
    $$('[data-totals]').forEach(function (el) {
      el.textContent = state.items.length + ' ' + (state.items.length === 1 ? 'código' : 'códigos') +
        ' na lista · sem valores comerciais';
    });
    $$('[data-channels]').forEach(function (el) { el.innerHTML = canais(); });
    if (!state.items.length) limparPlanoBEmail();
    $$('[data-message]').forEach(function (el) { el.textContent = mensagem(); });
    var longo = state.items.length && linkLista().length > 50000;   // acima disso o pedido não abre no vendedor
    $$('[data-limit]').forEach(function (el) { el.hidden = !longo; });
    $$('[data-print-meta]').forEach(function (el) {
      el.textContent = [state.name && 'Nome: ' + state.name, state.email && 'E-mail: ' + state.email, state.phone && 'Telefone: ' + state.phone,
        state.company && 'Empresa: ' + state.company,
        state.city && 'Cidade: ' + state.city, state.note && 'Observação: ' + state.note].filter(Boolean).join(' · ');
    });
    avisoRecuperar();
    if (typeof atualizarBarraEnvio === 'function') atualizarBarraEnvio();
    // "Limpar lista" só faz sentido com item na lista
    $$('[data-limpar-lista]').forEach(function (b) { b.hidden = !state.items.length; });
    // lixeira do topo da página da lista (computador): aparece com item, some com a lista vazia
    $$('[data-lixeira-lista]').forEach(function (b) {
      b.hidden = !state.items.length;
      if (!state.items.length) {
        var c = document.getElementById(b.getAttribute('aria-controls'));
        if (c) c.classList.remove('limpar-aberta');
        b.setAttribute('aria-expanded', 'false');
      }
    });
  }

  /* ---------------------------------------------------------------- busca */
  var IDX = null;
  var BUSCA_PARECIDO = '';    // B01: aviso "Não achamos X. Códigos parecidos:" quando nada bate com o que foi digitado
  var BUSCA_REFS = null;      // refMap da última busca: qual código de outra marca trouxe cada produto
  var VARS = window.VARIANTES || [];   // variantes sem página (assets/data/variantes.js): só na busca
  // grafias do mesmo tipo de carcaça vindas de fontes diferentes viram uma só opção de filtro
  function estiloNorm(e) { e = e || ''; return ({ 'Plug': 'Plugue', 'Recaptáculo': 'Receptáculo', 'Receptacle': 'Receptáculo' })[e] || e; }

  function corNorm(c) { c = c || ''; return ({ 'Black': 'Preto', 'Gray': 'Cinza', 'Grey': 'Cinza', 'Green': 'Verde', 'Brown': 'Marrom', 'White': 'Branco', 'Orange': 'Laranja', 'Red': 'Vermelho', 'Blue': 'Azul', 'Yellow': 'Amarelo' })[c] || c; }

  function indiceBusca() {
    if (IDX) return IDX;
    var TE = CAT.te || [];        // dicionário da nomenclatura original da TE (catalogo.js): só busca
    IDX = (window.BUSCA || []).map(function (b) {
      var p = POR[b.p] || {};
      return { p: b.p, s: b.s, d: String(b.d || p.d || '').replace(/^Plug\b/, 'Plugue').replace(/\bBlack\b/, 'Preto'), v: b.v || p.v || 0, e: estiloNorm(p.e), c: corNorm(p.c),
        se: p.se || '', t: p.t || '', g: p.g || '', bt: p.bt || '', i: p.i || '', ca: b.ca || '', r: p.r || b.r || [],
        en: (p.te || []).map(function (i) { return TE[i] || ''; }).join(' ') };
    });
    return IDX;
  }

  // "equivale a <código> (<marca>)": a busca achou o produto Deutsch por um código de outra marca
  function refLinha(pn, refMap) {
    var m = refMap && refMap[pn];
    if (!m) return '';
    var r = (POR[pn] || {}).r || [];
    var par = r[m.i] || [];
    if (!par.length) return '';
    return '<span class="card-ref">equivale a <span class="mono" translate="no">' + esc(par[1]) +
      '</span> (' + esc(par[2]) + ')</span>';
  }

  function comecaCom(r, q) {
    var n = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); };
    var p = r && r.items && r.items[0] && r.items[0].p;
    return !!p && n(p).indexOf(n(q)) === 0;
  }

  // código antigo (grafia que a TE não abre) → código atual do catálogo; vem de assets/data/aliases.js
  function aliasDe(q) {
    var A = window.ALIASES || {}, k = String(q || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!k) return null;
    for (var c in A) {
      if (c.toLowerCase().replace(/[^a-z0-9]/g, '') !== k) continue;
      // quem digita exatamente o código atual não vê aviso de código antigo
      return String(q).trim() === A[c].codigo ? null : A[c];
    }
    return null;
  }
  function avisoAlias(a) {
    return a && a.codigo ? 'Código antigo: “' + a.codigo + '” é o código atual na TE.' : '';
  }

  // C06: `aria-expanded` não existe em campo de busca (type=search sem role=combobox). O estado das sugestões
  // vai para uma região de aviso (role=status): quem usa leitor de tela ouve quantas sugestões apareceram.
  function sugEstado(campo, aberto) {
    var reg = document.getElementById('sug-status');
    if (!reg) {
      reg = document.createElement('div');
      reg.id = 'sug-status'; reg.className = 'visually-hidden';
      reg.setAttribute('role', 'status'); reg.setAttribute('aria-live', 'polite'); reg.setAttribute('aria-atomic', 'true');
      document.body.appendChild(reg);
    }
    var txt = '';
    if (aberto) {
      var painel = campo && document.getElementById(campo.getAttribute('aria-controls') || '');
      var n = painel ? painel.querySelectorAll('a.suggestion').length : 0;
      txt = n ? n + (n === 1 ? ' sugestão' : ' sugestões') + ' abaixo do campo' : 'Nenhuma sugestão';
    }
    if (reg.textContent !== txt) reg.textContent = txt;
  }

  // HTML das sugestões de busca (usado pelo campo do topo e pelo campo da barra inferior do celular)
  function montarSugestoes(q, idx) {
        var al = aliasDe(q);
        var r = ConnectSearch.search(idx, al ? al.codigo : q);
        var vs = (!al && ConnectSearch.variantes) ? ConnectSearch.variantes(VARS, q, 3) : [];
        var top = r.items.slice(0, 5);
        var h = '<p class="small muted">' + (avisoAlias(al) || (r.items.length ? viasAviso(r) : '') ||
          (vs.length ? vs.length + (vs.length === 1 ? ' versão especial sob consulta' : ' versões especiais sob consulta') + ' para este código' : '') ||
          (r.typo && !comecaCom(r, q) ? 'Você quis dizer…' : r.items.length + (r.items.length === 1 ? ' correspondência' : ' correspondências'))) +
          (r.parsed.amb ? ' · confirme o tipo pela foto' : '') + '</p>';
        h += top.map(function (x) {
          var full = POR[x.p] || x;
          return '<a class="suggestion" href="' + urlProduto({ s: x.s }) + '">' +
            (x.i || (full && full.i) ? '<img src="' + BASE + 'assets/img/' + x.s + '/1-480.webp" width="480" height="360" alt="">' : '') +
            '<span><strong class="mono" translate="no">' + esc(x.p) + '</strong><br><small class="muted">' + esc(x.d) + '</small>' + refLinha(x.p, r.refMap) + '</span></a>';
        }).join('');
        h += vs.map(function (v) {
          return '<a class="suggestion" href="' + BASE + 'busca?q=' + encodeURIComponent(v.p) + '">' +
            '<span><strong class="mono" translate="no">' + esc(v.p) + '</strong><br>' +
            '<small class="muted">Versão especial — sob consulta' + (v.bp ? ' · veja também ' + esc(v.bp) : '') + '</small></span></a>';
        }).join('');
        if (!r.items.length && !vs.length) {
          h += '<h3 class="mt-sm">Não encontrei esse código.</h3><p class="small muted">Confira os caracteres ou procure pelo número de vias.</p>' +
            '<a class="btn full mt-sm" href="https://wa.me/' + FONE + '?text=' + encodeURIComponent('Olá, Connect Import. Não sei o código do conector. Posso enviar a foto da peça?') +
            '" target="_blank" rel="noopener">' + WA_SVG + 'Enviar uma foto pelo WhatsApp</a>';
        } else {
          h += '<a class="link" href="' + BASE + 'busca?q=' + encodeURIComponent(q) + '">Ver resultados ' +
            ((r.items.length + vs.length) > 5 ? '(' + (r.items.length + vs.length) + ')' : '') + '</a>';
        }
        return h;
  }

  function prepararBusca() {
    if (!window.ConnectSearch || !window.BUSCA) return;
    var idx = indiceBusca();
    // vindo do botão Busca da barra inferior do celular: o cursor já cai no campo visível
    if (/[?&]foco=1/.test(location.search)) {
      var primeiro = $$('.search-area .search-box input[type=search]').filter(function (c) { return c.offsetParent !== null; })[0];
      if (primeiro && !primeiro.value) primeiro.focus();
      else if (!primeiro) {
        // tablet (600–900 px): a busca da linha do título é uma lupa; abre a barra e põe o cursor no campo (F-1 do Marcos)
        var ts = $('[data-title-search]'), lupa = ts && $('[data-title-search-toggle]', ts), ca = ts && $('.search-box input[type=search]', ts);
        if (ts && lupa && ca) { ts.classList.add('aberta'); lupa.setAttribute('aria-expanded', 'true'); ca.focus(); }
      }
    }
    // cada campo de busca da página (a faixa do cabeçalho e, no computador/tablet, a busca da
    // linha do título) tem o seu próprio painel de sugestões (ids diferentes: busca / busca-titulo)
    $$('.search-area').forEach(function (area) {
      var campo = $('.search-box input[type=search]', area);
      var alvo = $('.search-panel', area);
      if (!campo || !alvo) return;
      var tmr;
      // teclado: seta para baixo/cima percorre as sugestões; Esc fecha e volta ao campo
      campo.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown' && !alvo.hidden) { var a = $('a', alvo); if (a) { e.preventDefault(); a.focus(); } }
      });
      alvo.addEventListener('keydown', function (e) {
        var links = $$('a', alvo), i = links.indexOf(document.activeElement);
        if (e.key === 'ArrowDown') { e.preventDefault(); (links[i + 1] || links[0]).focus(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); if (i <= 0) campo.focus(); else links[i - 1].focus(); }
        else if (e.key === 'Escape') { alvo.hidden = true; campo.focus(); }
      });
      campo.addEventListener('input', function () {
        clearTimeout(tmr);
        var q = campo.value.trim();
        if (q.length < 2) { alvo.hidden = true; sugEstado(campo, false); return; }
        tmr = setTimeout(function () {
          var h = montarSugestoes(q, idx);
          alvo.innerHTML = h;
          alvo.hidden = false;
          sugEstado(campo, true);
        }, 120);
      });
      document.addEventListener('click', function (e) {
        if (!e.target.closest('.search-area')) { alvo.hidden = true; sugEstado(campo, false); }
      });
      campo.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { alvo.hidden = true; sugEstado(campo, false); }
      });
      area.addEventListener('focusout', function (e) { if (!area.contains(e.relatedTarget)) { alvo.hidden = true; sugEstado(campo, false); } });
    });
  }

  // Busca da linha do título (reunião 2235): no computador a barra fica sempre aberta (CSS); na faixa
  // de tablet é só a lupa, que abre a barra inteira no mesmo lugar, já com o cursor pronto.
  function buscaDoTitulo() {
    $$('[data-title-search]').forEach(function (ts) {
      var btn = $('[data-title-search-toggle]', ts), area = $('.search-area', ts);
      var campo = area && $('.search-box input[type=search]', area), alvo = area && $('.search-panel', area);
      if (!btn || !area || !campo) return;
      function aberta() { return ts.classList.contains('aberta'); }
      function abrir() {
        ts.classList.add('aberta'); btn.setAttribute('aria-expanded', 'true');
        campo.focus();                                   // cursor pronto para digitar
      }
      function fechar(devolveFoco) {
        if (!aberta()) return;
        ts.classList.remove('aberta'); btn.setAttribute('aria-expanded', 'false');
        if (alvo) alvo.hidden = true;
        if (devolveFoco) btn.focus();
      }
      btn.addEventListener('click', function () { if (aberta()) fechar(true); else abrir(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && aberta()) { e.preventDefault(); fechar(true); } });
      document.addEventListener('click', function (e) { if (aberta() && !ts.contains(e.target)) fechar(false); });
      window.addEventListener('resize', function () { if (window.matchMedia && window.matchMedia('(min-width: 901px)').matches) fechar(false); });
    });
  }

  /* ---------------------------------------------------------------- página de produtos */
  function filtros(idLista) {
    var painel = $('#filtros');
    var lista = idLista || 'results';
    var naBusca = lista === 'results-filtrados';
    var jaLigado = !!window.__filtrosLigados;   // botões globais (abrir, Esc, ordenar) só uma vez; o painel pode ser refeito a cada busca
    window.__filtrosLigados = true;
    // cada bloco de filtro vira uma "pasta" (abre e fecha ao clicar); a pasta mostra quantas opções estão marcadas
    $$('#filtros fieldset.filter-group').forEach(function (fs) {
      var lg = $('legend', fs); if (!lg) return;
      var det = document.createElement('details'); det.className = 'filter-group';
      var sm = document.createElement('summary');
      sm.innerHTML = '<span class="fg-nome">' + esc(lg.textContent) + '</span><span class="fg-sel" hidden></span>';
      det.appendChild(sm);
      Array.prototype.slice.call(fs.childNodes).forEach(function (n) { if (n !== lg) det.appendChild(n); });
      det.dataset.grupo = (det.querySelector('input') || {}).name || '';
      fs.parentNode.replaceChild(det, fs);
    });
    var caixas = $$('#filtros input[type=checkbox]');
    var vazio = $('#empty');
    function marcados(nome) {
      return caixas.filter(function (c) { return c.name === nome && c.checked; }).map(function (c) { return c.value; });
    }
    var GRUPOS = [['serie', 'serie'], ['cat', 'categoria'], ['vias', 'vias'], ['estilo', 'estilo'], ['cor', 'cor']];
    var cartoes = $$('#' + lista + ' .product-card');
    cartoes.forEach(function (c, i) { if (c.dataset.ord === undefined) c.dataset.ord = i; });   // ordem original = relevância
    // contador ao lado de cada opção
    caixas.forEach(function (c) {
      var lab = c.closest('label'); if (!lab || lab.querySelector('.n')) return;
      var sp = document.createElement('span'); sp.className = 'n'; lab.appendChild(sp);
    });
    function passa(c, sel, ignorar) {
      for (var g = 0; g < GRUPOS.length; g++) {
        var nome = GRUPOS[g][0];
        if (nome === ignorar || !sel[nome].length) continue;
        if (sel[nome].indexOf(c.dataset[GRUPOS[g][1]]) < 0) return false;
      }
      return true;
    }
    function aplicar() {
      var sel = {}; GRUPOS.forEach(function (g) { sel[g[0]] = marcados(g[0]); });
      var n = 0;
      cartoes.forEach(function (c) { var ok = passa(c, sel, null); c.hidden = !ok; if (ok) n++; });
      // contagem por opção: quantos itens sobram se ESTA opção for marcada (os outros grupos continuam valendo)
      caixas.forEach(function (c) {
        var campo = GRUPOS.filter(function (g) { return g[0] === c.name; })[0][1], q = 0;
        cartoes.forEach(function (k) { if (k.dataset[campo] === c.value && passa(k, sel, c.name)) q++; });
        var lab = c.closest('label'), sp = lab && lab.querySelector('.n');
        if (sp) sp.textContent = q;
        var fora = (q === 0 && !c.checked);
        // na busca, opção fora do resultado continua clicável: leva ao catálogo inteiro com esse filtro
        c.disabled = naBusca ? false : fora;
        if (lab) { lab.classList.toggle('off', fora); lab.title = (naBusca && fora) ? 'Ver ' + c.value + ' no catálogo inteiro' : ''; }
      });
      // marcador na pasta: quantas opções marcadas; pasta com marcação fica aberta
      $$('#filtros details.filter-group').forEach(function (d) {
        var m = d.querySelectorAll('input:checked').length, tag = d.querySelector('.fg-sel');
        if (tag) { tag.hidden = !m; tag.textContent = m ? m + (m === 1 ? ' marcada' : ' marcadas') : ''; }
        if (m && !d.dataset.tocou) d.open = true;
      });
      var txt = n + (n === 1 ? ' produto' : ' produtos');
      // B01: código que não existe e só tem parecidos: o contador não chama parecido de resultado
      if (BUSCA_PARECIDO) txt = BUSCA_PARECIDO + (n !== cartoes.length ? ' ' + n + ' com os filtros.' : '');
      var rc = $('#result-count-filtro') || $('#result-count'); if (rc) { rc.textContent = txt; rc.classList.toggle('busca-parecido', !!BUSCA_PARECIDO); }
      // resumo dos filtros ativos, visível fora da gaveta
      var barra = $('#filtros-ativos');
      if (!barra && rc && rc.parentNode) { barra = document.createElement('div'); barra.id = 'filtros-ativos'; barra.className = 'chips-filtro'; rc.parentNode.appendChild(barra); }
      if (barra) {
        var ativos = [];
        GRUPOS.forEach(function (g) { sel[g[0]].forEach(function (v) { ativos.push([g[0], v]); }); });
        barra.innerHTML = ativos.length ? ativos.map(function (p) {
          return '<button type="button" class="chip" data-limpar-filtro="' + esc(p[0]) + '" data-valor="' + esc(p[1]) + '">' + esc(p[0] === 'serie' ? p[1] : p[1]) + ' <span aria-hidden="true">×</span><span class="visually-hidden">remover filtro</span></button>';
        }).join('') + '<button type="button" class="chip chip-limpar" data-clear>Limpar filtros</button>' : '';
        barra.hidden = !ativos.length;
      }
      var ver = $('[data-ver-resultados]'); if (ver) ver.textContent = n ? 'Ver ' + txt : 'Nenhum produto';
      if (vazio && lista === 'results') vazio.hidden = n > 0;
      var u = new URL(location.href);
      GRUPOS.forEach(function (g) {
        if (sel[g[0]].length) u.searchParams.set(g[0], sel[g[0]].join(','));
        else u.searchParams.delete(g[0]);
      });
      try { history.replaceState(null, '', u); } catch (e) { }
    }
    caixas.forEach(function (c) {
      c.addEventListener('change', function () {
        var lab = c.closest('label');
        if (naBusca && c.checked && lab && lab.classList.contains('off')) {
          location.href = BASE + 'catalogo?' + encodeURIComponent(c.name) + '=' + encodeURIComponent(c.value);
          return;
        }
        aplicar();
      });
    });
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-limpar-filtro]');
      if (!b) return;
      var n = b.getAttribute('data-limpar-filtro'), v = b.getAttribute('data-valor');
      $$('#filtros input[name="' + n + '"]').forEach(function (c) { if (c.value === v) c.checked = false; });
      window.__aplicarFiltros && window.__aplicarFiltros();
    });
    window.__aplicarFiltros = aplicar;
    $$('[data-clear]').forEach(function (b) {
      if (b.dataset.lig) return; b.dataset.lig = '1';
      b.addEventListener('click', function () {
        $$('#filtros input[type=checkbox]').forEach(function (c) { c.checked = false; });
        window.__aplicarFiltros();
      });
    });
    var ordenar = $('[data-sort]');
    if (ordenar && !jaLigado) ordenar.addEventListener('change', function () {
      var cont = $('#' + lista);
      var cards = $$('.product-card', cont);
      if (ordenar.value === 'relevance') cards.sort(function (a, b) { return a.dataset.ord - b.dataset.ord; });
      else if (ordenar.value === 'pn') cards.sort(function (a, b) { return a.dataset.pn.localeCompare(b.dataset.pn); });
      else if (ordenar.value === 'vias') cards.sort(function (a, b) {
        return (Number(a.dataset.vias) || 99) - (Number(b.dataset.vias) || 99) || a.dataset.pn.localeCompare(b.dataset.pn);
      });
      // reordenação não reexecuta a animação de entrada (evita a grade em branco por ~1,5 s)
      cont.classList.add('sem-anim');
      cards.forEach(function (c) { cont.appendChild(c); });
    });
    var botaoFiltros = $('[data-toggle-filters]');
    if (painel && !$('.filters-bar', painel)) {
      // celular: o painel vira uma gaveta em tela cheia, com botão fixo "Ver N produtos"
      var topo = document.createElement('div'); topo.className = 'filters-bar';
      topo.innerHTML = '<button type="button" class="btn quiet" data-fechar-filtros aria-label="Fechar filtros"><svg class="fil-x" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg><span class="fil-x-t">Fechar</span></button>';
      painel.insertBefore(topo, painel.firstChild);
      var rodape = document.createElement('div'); rodape.className = 'filters-foot';
      rodape.innerHTML = '<button type="button" class="btn primary" data-ver-resultados data-fechar-filtros>Ver produtos</button>';
      painel.appendChild(rodape);
    }
    // celular e tablet (até 900 px): o painel desliza pela esquerda, com fundo desfocado e fresta que fecha ao toque (como o menu, mas do outro lado).
    // Rodada 3 (reunião 2235): a mesma gaveta vale no tablet; no computador (901 px ou mais) o painel é a coluna lateral.
    var fundoF = $('.filtros-fundo');
    if (painel && !fundoF) {
      fundoF = document.createElement('div'); fundoF.className = 'filtros-fundo'; fundoF.setAttribute('aria-hidden', 'true');
      document.body.appendChild(fundoF);
      fundoF.addEventListener('click', function () { window.__gaveta(false); });
      painel.setAttribute('tabindex', '-1');
    }
    function gavetaFiltros() { return !!(window.matchMedia && window.matchMedia('(max-width: 900px)').matches); }
    function gaveta(abrir) {
      if (!painel) return;
      var gav = gavetaFiltros();
      painel.classList.toggle('open', abrir);
      if (abrir && gav) camadaAbrir('filtros', function () { gaveta(false); }); else camadaFechou('filtros');   // B02
      if (fundoF) fundoF.classList.toggle('on', abrir && gav);
      document.body.classList.toggle('filters-lock', abrir && gav);
      if (botaoFiltros) botaoFiltros.setAttribute('aria-expanded', abrir ? 'true' : 'false');
      if (abrir) {
        if (gav) painel.focus({ preventScroll: true });   // foco no painel (sem contorno); o Tab segue para o primeiro campo
        // no computador o painel é a coluna lateral: abrir não mexe no foco (como era)
      } else if (botaoFiltros) { if (gav) botaoFiltros.focus({ preventScroll: true }); else botaoFiltros.focus(); }
    }
    window.__gaveta = gaveta;
    $$('[data-fechar-filtros]').forEach(function (b) { b.addEventListener('click', function () { gaveta(false); var t = $('#titulo-lista') || $('h1'); if (t) t.scrollIntoView({ block: 'start' }); }); });
    if (!jaLigado) {
      if (botaoFiltros) botaoFiltros.addEventListener('click', function () { var pf = $('#filtros'); window.__gaveta(!pf.classList.contains('open')); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && painel && painel.classList.contains('open')) gaveta(false); });
    }
    // parâmetros da URL (seletor de vias, busca guiada, links)
    var qs = new URLSearchParams(location.search);
    ['cat', 'serie', 'vias', 'estilo', 'cor'].forEach(function (k) {
      var v = qs.get(k);
      if (!v) return;
      v.split(',').forEach(function (x) {
        caixas.forEach(function (c) { if (c.name === k && c.value === x) c.checked = true; });
      });
    });
    aplicar();
  }

  /* ---------------------------------------------------------------- página de busca */
  // sem a quantidade de vias pedida, a busca mostra a mais próxima (preferindo a maior); aqui o texto do aviso
  function viasAviso(r) {
    var v = r && r.viasAprox;
    if (!v) return '';
    return 'Não temos ' + v.pedido + ' vias. ' + (v.maior ? 'Mostrando ' + v.usado + ' vias, a opção maior mais próxima.' : 'Mostrando ' + v.usado + ' vias, a opção mais próxima.');
  }

  // variante especial: código do catálogo TE sem ficha nesta loja — "sob consulta" + WhatsApp com o PN
  function varianteHtml(v) {
    var wa = 'https://wa.me/' + FONE + '?text=' + encodeURIComponent(
      'Olá, Connect Import. Tenho interesse na versão especial ' + v.p + ' (sob consulta).');
    return '<article class="variant-card" data-pn="' + esc(v.p) + '">' +
      '<p class="variant-flag">Versão especial</p>' +
      '<h3 translate="no">' + esc(v.p) + '</h3>' +
      '<p>Versão especial do catálogo TE, <strong>sob consulta</strong>. Não é o modelo padrão desta loja.</p>' +
      (v.bp ? '<p class="small muted">Veja também <a href="' + BASE + 'produtos/' + v.b + '"><span class="mono" translate="no">' +
        esc(v.bp) + '</span></a>, o produto base desta família.</p>' : '') +
      '<div class="card-actions"><a class="btn" href="' + wa + '" target="_blank" rel="noopener">' + WA_SVG + 'Consultar pelo WhatsApp</a></div>' +
      '</article>';
  }
  // desenha em UM bloco só (o da seção visível): grade de produtos ou lista simples
  function renderVariantes(q, ativo) {
    var alvos = $$('[data-variantes]');
    if (!alvos.length) return 0;
    var vs = (window.ConnectSearch && ConnectSearch.variantes) ? ConnectSearch.variantes(VARS, q) : [];
    var html = '';
    if (vs.length) {
      html = '<h2 class="variant-title">' + (vs.length === 1 ? 'Versão especial sob consulta' :
        vs.length + ' versões especiais sob consulta') + '</h2>' +
        '<p class="small muted">Código do catálogo TE que ainda não tem ficha nesta loja. Peça pelo WhatsApp com o código.</p>' +
        '<div class="cards variant-grid">' + vs.map(varianteHtml).join('') + '</div>';
    }
    alvos.forEach(function (a) {
      var mostra = !!vs.length && (!ativo || a === ativo);
      a.innerHTML = mostra ? html : '';
      a.hidden = !mostra;
    });
    return vs.length;
  }

  function paginaBusca() {
    var qs = new URLSearchParams(location.search);
    var q = qs.get('q') || '';
    // reunião 2235, rodada 2: no computador e no tablet o campo da página de busca é o da linha do título
    // (a faixa do cabeçalho só existe no celular). Pega o campo desenhado agora; no tablet a barra da
    // linha do título só é desenhada depois do clique na lupa (aí o próprio campo é o da linha do título).
    var campos = $$('.search-area .search-box input[type=search]');
    var campo = campos.filter(function (c) { return c.offsetParent !== null; })[0] ||
      $('[data-title-search] .search-box input[type=search]') || $('#busca');
    if (campo && q) campo.value = q;
    var idx = indiceBusca();
    if (q) { mostrarResultados(q); }
    var form = campo ? campo.form : null;
    if (form) form.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = campo.value.trim();
      var u = new URL(location.href);
      if (v) u.searchParams.set('q', v); else u.searchParams.delete('q');
      history.replaceState(null, '', u);
      mostrarResultados(v);
    });
    $$('.face-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        location.href = BASE + 'catalogo?serie=DT&cat=Conectores&vias=' + b.getAttribute('data-vias');
      });
    });

    function mostrarResultados(q) {
      var res = $('#results'), vazio = $('#empty'), cont = $('#result-count'), inte = $('#interpretation');
      if (!q) {
        cont.textContent = 'Digite um código ou uma descrição.'; cont.classList.remove('visually-hidden');
        var fx = $('.help-band'); if (fx) fx.hidden = false;
        res.innerHTML = ''; if (vazio) vazio.hidden = true;
        $$('[data-variantes]').forEach(function (a) { a.hidden = true; a.innerHTML = ''; });
        return;
      }
      var eco = q.length > 60 ? q.slice(0, 60) + '…' : q;
      var al = aliasDe(q);
      var r = ConnectSearch.search(idx, al ? al.codigo : q);
      BUSCA_REFS = r.refMap || null;
      // variante especial: só aparece quando o que foi digitado é o código dela (exato/prefixo forte)
      var nvar = (!al && ConnectSearch.variantes) ? ConnectSearch.variantes(VARS, q).length : 0;
      // B01: o código digitado não existe (nada bate exato, pelo começo nem por dentro) e a lista só traz códigos parecidos
      var nq = String(q).toLowerCase().replace(/[^a-z0-9]/g, '');
      var parecido = r.items.length > 0 && !al && !nvar && !!r.typo && !comecaCom(r, q) &&
        !r.items.some(function (x) { return String(x.p).toLowerCase().replace(/[^a-z0-9]/g, '').indexOf(nq) >= 0; });
      BUSCA_PARECIDO = parecido ? 'Não achamos “' + eco + '”. Códigos parecidos:' : '';
      cont.textContent = parecido ? r.items.length + (r.items.length === 1 ? ' código parecido' : ' códigos parecidos') + ' com “' + eco + '”' :
        r.items.length ? r.items.length + (r.items.length === 1 ? ' resultado' : ' resultados') +
        ' para “' + eco + '”' : (nvar ? nvar + (nvar === 1 ? ' versão especial sob consulta' : ' versões especiais sob consulta') +
        ' para “' + eco + '”' : 'Nenhum resultado para “' + eco + '”');
      var aviso = avisoAlias(al) || viasAviso(r);
      if (aviso) cont.textContent = aviso + ' · ' + cont.textContent.replace(/ para “.*$/, '');
      if (inte) inte.textContent = r.parsed.amb ?
        '“Macho/fêmea” pode indicar a carcaça ou o contato. Confira o produto pela foto e pela ficha.' : '';
      var cartao = function (x) {
        var full = POR[x.p] || {};
        return '<article class="product-card" data-pn="' + esc(x.p) + '" data-vias="' + (x.v || '') + '" data-estilo="' + esc(x.e || '') +
          '" data-cor="' + esc(x.c || '') + '" data-categoria="' + esc(x.ca || '') + '" data-serie="' + esc(full.se || '') + '">' +
          '<a class="card-photo" href="' + urlProduto({ s: x.s }) + '" aria-label="Ver ' + esc(x.p) + '">' +
          (full.i ? '<img class="card-img" src="' + foto({ s: x.s }, 1, 480) + '" srcset="' + foto({ s: x.s }, 1, 480) + ' 480w, ' +
            foto({ s: x.s }, 1, 960) + ' 960w" sizes="(max-width:600px) 92vw, 320px" width="960" height="720" alt="' + esc(x.d) + '" loading="lazy">' : '') +
          (!full.i && full.ar ? '<span class="card-arranjo"><img class="card-img" src="' + BASE + esc(full.ar.arquivo) + '" width="' +
            ((full.ar.px && full.ar.px[0]) || 0) + '" height="' + ((full.ar.px && full.ar.px[1]) || 0) +
            '" alt="Arranjo de cavidades ' + esc(full.ar.cod || '') + ' (desenho do catálogo TE)" title="' + esc(full.ar.fonte || '') +
            '" loading="lazy" decoding="async"><small>Desenho do arranjo de cavidades (catálogo TE). Sem foto deste código.</small></span>' : '') +
          '</a><h3><a class="mono" translate="no" href="' + urlProduto({ s: x.s }) + '">' + esc(x.p) + '</a></h3>' +
          '<p>' + esc(x.d) + '</p>' + refLinha(x.p, BUSCA_REFS) + '<div class="card-actions"><a class="btn" href="' + urlProduto({ s: x.s }) + '">Ver ficha</a>' +
          '<button class="btn quiet" type="button" data-add="' + esc(x.p) + '">+ Lista</button></div></article>';
      };
      var layout = $('#busca-layout'), simples = $('#results'), filtrados = $('#results-filtrados'), painelF = $('#filtros');
      if (r.items.length && layout && filtrados && painelF) {
        // resultados no formato do catálogo: filtros por série, categoria, vias, carcaça e cor (só as opções que existem nesta busca)
        // as opções vêm do catálogo inteiro (igual à página do catálogo), não só do que a busca achou;
        // o que não existe nesta busca aparece desativado com 0, e o chip da busca permite voltar ao catálogo todo
        var uniq = function (f) { var o = {}; indiceBusca().forEach(function (x) { var v = f(x); if (v !== '' && v != null && v !== '0') o[v] = 1; }); return Object.keys(o); };
        var grupo = function (nome, titulo, vals, grade) {
          if (vals.length < 2) return '';
          return '<fieldset class="filter-group"><legend>' + titulo + '</legend>' + (grade ? '<div class="check-grid">' : '') +
            vals.map(function (v) { return '<label class="check"><input type="checkbox" name="' + nome + '" value="' + esc(v) + '">' + esc(v) + '</label>'; }).join('') +
            (grade ? '</div>' : '') + '</fieldset>';
        };
        var ord = function (v) { return v.sort(function (x, y) { return String(x).localeCompare(String(y), 'pt-BR', { numeric: true }); }); };
        painelF.innerHTML = '<div class="spread"><h3>Filtros</h3><button class="btn quiet" type="button" data-clear>Limpar</button></div>' +
          '<p class="chips-filtro busca-chip"><a class="chip" href="' + BASE + 'catalogo" title="Ver o catálogo inteiro com todos os filtros">Busca: ' + esc(eco) +
          ' <span aria-hidden="true">×</span><span class="visually-hidden">remover a busca e ver o catálogo inteiro</span></a></p>' +
          grupo('serie', 'Série', ord(uniq(function (x) { return (POR[x.p] || {}).se; })), false) +
          grupo('cat', 'Categoria', ord(uniq(function (x) { return x.ca; })), false) +
          grupo('vias', 'Vias', ord(uniq(function (x) { return x.v ? String(x.v) : ''; })), true) +
          grupo('estilo', 'Carcaça', ord(uniq(function (x) { return x.e; })), false) +
          grupo('cor', 'Cor', ord(uniq(function (x) { return x.c; })), false);
        painelF.dataset.ok = '';
        filtrados.innerHTML = r.items.map(cartao).join('');
        layout.hidden = false; simples.innerHTML = '';
        // aviso de resultado (relevância fica na ordem da busca)
        filtros('results-filtrados');
        var rc = $('#result-count-filtro'); if (rc && !BUSCA_PARECIDO) rc.textContent = $$('#results-filtrados .product-card:not([hidden])').length + ' produtos';
        var so = $('[data-sort]'); if (so) so.value = 'relevance';
      } else {
        if (layout) layout.hidden = true;
        res.innerHTML = '';
      }
      renderVariantes(q, (layout && !layout.hidden) ? $('#busca-layout [data-variantes]') : $('#busca-simples [data-variantes]'));
      if (vazio) {
        vazio.hidden = r.items.length > 0 || nvar > 0;
        // sem resultado: uma mensagem só na tela (a linha de contagem fica para o leitor de tela)
        var tv = $('h2', vazio); if (tv) tv.textContent = 'Não encontrei “' + eco + '”.';
        cont.classList.toggle('visually-hidden', !vazio.hidden && !aviso);
        // o quadro já oferece mandar a foto: a faixa "Não sabe o código?" logo abaixo repetiria o convite
        var faixa = $('.help-band'); if (faixa) faixa.hidden = !vazio.hidden;
      }
      var sug = $('#sugestoes-lista');
      if (sug) sug.innerHTML = (r.suggestions && r.suggestions.length) ?
        '<p class="small muted">Você quis dizer:</p>' + r.suggestions.map(function (x) {
          return '<a class="link" href="' + urlProduto({ s: x.s }) + '"><span class="mono">' + esc(x.p) + '</span> — ' + esc(x.d) + '</a>';
        }).join('') : '';
      ligarBotoes();
    }
  }

  /* ---------------------------------------------------------------- página de produto */
  function paginaProduto() {
    var v = 1;
    // celular (até 599 px): fotos em faixa deslizante com pontinhos e contador, como no Instagram.
    // A faixa é montada uma vez; o CSS só a mostra no celular, então computador e tablet seguem com as miniaturas.
    (function carrosselCelular() {
      var miniaturas = $$('.thumbs [data-view-photo]'), folha = $('.gallery-sheet .sheet-photo');
      if (miniaturas.length < 2 || !folha) return;
      var s = document.body.getAttribute('data-slug'), pnx = document.body.getAttribute('data-pn') || '';
      var vistas = miniaturas.map(function (b) { return Number(b.getAttribute('data-view-photo')); });
      var n = vistas.length;
      var trilho = document.createElement('div'); trilho.className = 'cel-trilho'; trilho.setAttribute('tabindex', '0');
      trilho.setAttribute('role', 'group'); trilho.setAttribute('aria-roledescription', 'carrossel'); trilho.setAttribute('aria-label', 'Fotos de ' + pnx);
      trilho.innerHTML = vistas.map(function (k, i) {
        var ss = [480, 960, 1600].map(function (w) { return BASE + 'assets/img/' + s + '/' + k + '-' + w + '.webp ' + w + 'w'; }).join(', ');
        return '<div class="cel-slide" role="group" aria-roledescription="foto" aria-label="Foto ' + (i + 1) + ' de ' + n + '"><img data-zoom data-vista="' + k + '" src="' + BASE + 'assets/img/' + s + '/' + k + '-960.webp" srcset="' + ss + '" sizes="100vw" width="960" height="720" alt="' + esc(pnx) + ' — foto ' + (i + 1) + ' de ' + n + '" ' + (i ? 'loading="lazy"' : 'loading="eager"') + ' decoding="async" draggable="false"></div>';
      }).join('');
      var cont = document.createElement('span'); cont.className = 'cel-cont'; cont.setAttribute('aria-hidden', 'true'); cont.textContent = '1/' + n;
      var pontos = document.createElement('div'); pontos.className = 'cel-pontos'; pontos.setAttribute('role', 'group'); pontos.setAttribute('aria-label', 'Escolher foto');
      pontos.innerHTML = vistas.map(function (k, i) { return '<button type="button" data-ponto="' + i + '" aria-label="Foto ' + (i + 1) + ' de ' + n + '"' + (i ? '' : ' aria-current="true"') + '></button>'; }).join('');
      folha.appendChild(trilho); folha.appendChild(cont);
      folha.parentNode.insertBefore(pontos, folha.nextSibling);
      folha.classList.add('tem-carrossel'); pontos.closest('.sheet').classList.add('tem-carrossel');
      var atual = 0, tick = 0;
      function marcar(i) {
        if (i === atual) return; atual = i; v = vistas[i];
        cont.textContent = (i + 1) + '/' + n;
        cont.classList.remove('bump'); void cont.offsetWidth; cont.classList.add('bump');
        $$('button', pontos).forEach(function (p, j) { if (j === i) p.setAttribute('aria-current', 'true'); else p.removeAttribute('aria-current'); });
        var ref = $('.gallery-sheet .sheet-meta span:last-child');
        if (ref && pnx) ref.textContent = 'REF. ' + pnx + ' · VISTA ' + (v < 10 ? '0' : '') + v;
      }
      trilho.addEventListener('scroll', function () {
        if (tick) return;
        tick = requestAnimationFrame(function () { tick = 0; var w = trilho.clientWidth || 1; marcar(Math.max(0, Math.min(n - 1, Math.round(trilho.scrollLeft / w)))); });
      }, { passive: true });
      pontos.addEventListener('click', function (e) {
        var b = e.target.closest('[data-ponto]'); if (!b) return;
        var i = Number(b.getAttribute('data-ponto')), reduz = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        trilho.scrollTo({ left: i * trilho.clientWidth, behavior: reduz ? 'auto' : 'smooth' });
      });
      trilho.addEventListener('keydown', function (e) {
        var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
        e.preventDefault(); trilho.scrollBy({ left: d * trilho.clientWidth, behavior: 'smooth' });
      });
      // girou a tela ou mudou a largura: mantém a mesma foto em vista
      window.addEventListener('resize', function () { trilho.scrollLeft = atual * trilho.clientWidth; });
    })();
    $$('[data-view-photo]').forEach(function (b) {
      b.addEventListener('click', function () {
        v = Number(b.getAttribute('data-view-photo'));
        var s = document.body.getAttribute('data-slug');
        var img = $('.sheet-photo img');
        if (img) {
          img.src = BASE + 'assets/img/' + s + '/' + v + '-960.webp';
          var ss = [480, 960, 1600].map(function (w) { return BASE + 'assets/img/' + s + '/' + v + '-' + w + '.webp ' + w + 'w'; });
          img.srcset = ss.join(', ');
        }
        $$('[data-view-photo]').forEach(function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
        var ref = $('.gallery-sheet .sheet-meta span:last-child'), pnx = document.body.getAttribute('data-pn');
        if (ref && pnx) ref.textContent = 'REF. ' + pnx + ' · VISTA ' + (v < 10 ? '0' : '') + v;
      });
    });
    $$('[data-zoom]').forEach(function (b) {
      var abrir = function () {
        var s = document.body.getAttribute('data-slug');
        var pn = document.body.getAttribute('data-pn');
        // a foto aberta agora (v) e o maior tamanho que existir (alguns produtos só têm 960 px)
        abrirDialogo(pn + ' · foto ampliada',
          '<div class="zoom-scroll" data-zs><img class="zoom-img" src="' + BASE + 'assets/img/' + s + '/' + v + '-1600.webp" alt="Fotografia ampliada de ' + esc(pn) + '"></div>' +
          '<p class="zoom-dica small muted">Toque na foto para ver em tamanho real; depois arraste para os lados. Toque de novo para voltar.</p>', 'zoom');
        var zs = $('[data-zs]'), zi = zs && $('img', zs);
        if (!zi) return;
        zi.addEventListener('error', function () {
          if (zi.dataset.fb) return; zi.dataset.fb = '1';
          zi.src = BASE + 'assets/img/' + s + '/' + v + '-960.webp';
        });
        zi.addEventListener('click', function (e) {
          var ampliado = zs.classList.toggle('real'); var dk=$('.zoom-dica'); if (dk) dk.textContent = zs.classList.contains('real') ? 'Arraste a foto para ver os detalhes. Toque de novo para voltar.' : 'Toque na foto para ver em tamanho real; depois arraste para os lados. Toque de novo para voltar.';
          if (ampliado) {
            // centraliza no ponto clicado (ou no centro) ao passar para o tamanho real
            var r = zi.getBoundingClientRect(), fx = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) || 0.5, fy = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) || 0.5;
            requestAnimationFrame(function () {
              zs.scrollLeft = fx * zi.scrollWidth - zs.clientWidth / 2;
              zs.scrollTop = fy * zi.scrollHeight - zs.clientHeight / 2;
            });
          } else { zs.scrollLeft = 0; zs.scrollTop = 0; }
        });
      };
      b.addEventListener('click', abrir);
      b.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(); } });
    });
    $$('[data-copy-pn]').forEach(function (b) {
      b.addEventListener('click', function () {
        var t = b.getAttribute('data-copy-pn');
        var marcar = function () {
          toast('Código ' + t + ' copiado.');
          // aviso "Copiado" colado no botão: no tablet (e no celular) o botão é só o ícone
          b.classList.add('copiado');
          clearTimeout(b._tkCopiado);
          b._tkCopiado = setTimeout(function () { b.classList.remove('copiado'); }, 1800);
        };
        (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject())
          .then(marcar)
          .catch(function () { toast('Copie o código: ' + t); });
      });
    });
    var qtd = $('.order-panel .quantity');
    if (qtd) {
      var campo = qtd.querySelector('input');
      var alvoPn = campo.getAttribute('data-qty') || document.body.getAttribute('data-pn') || '';
      qtd.addEventListener('click', function (e) {
        var b = e.target.closest('[data-step]');
        if (!b) return;
        var dir = Number(b.getAttribute('data-step'));
        var atual = Number(campo.value) || 1;
        // terminal estampado: o "+" soma um pacote de 20 (regra 1 do briefing v2)
        var n = ehEstampado(alvoPn)
          ? (dir > 0 ? pacote(atual + 1) : Math.max(PACOTE_ESTAMPADO, pacote(atual) - PACOTE_ESTAMPADO))
          : Math.max(1, Math.min(99999, atual + dir));
        campo.value = Math.min(99999, n);
      });
      // terminal estampado digitado à mão: 30 vira 40 (pacote de 20), com o aviso
      campo.addEventListener('change', function () {
        if (!ehEstampado(alvoPn)) return;
        var v = Math.max(1, Math.min(99999, Math.round(Number(campo.value)) || PACOTE_ESTAMPADO));
        var pv = Math.min(99999, pacote(v));
        if (pv !== v) {
          campo.value = pv;
          toast('Terminal estampado é vendido em pacotes de 20 — quantidade ajustada para ' + pv + '.');
        }
      });
    }
  }

  /* ---------------------------------------------------------------- lista / impressão */
  function lerHash() {
    var tipo = location.hash.slice(0, 4);
    if ((tipo !== '#v1=' && tipo !== '#v2=' && tipo !== '#v3=') || location.hash.length > 60000) return false;
    try {
      var o = tipo === '#v1=' ? JSON.parse(decodeURIComponent(location.hash.slice(4))) : tipo === '#v3=' ? lerV3(location.hash.slice(4)) : lerV2(location.hash.slice(4));
      var itens = limpar(o && o.items);
      if (!itens.length) return false;
      state.items = itens;
      state.note = String((o && o.note) || '').slice(0, 600);
      if (o && o.cli) { state.name = o.cli.name; state.email = o.cli.email; state.phone = o.cli.phone; state.company = o.cli.company; state.city = o.cli.city; }
      salvar();
      return true;
    } catch (e) { return false; }
  }

  function lerV3(h) {
    var partes = h.split(';'), dec = function (t) { try { return decodeURIComponent(t || ''); } catch (e) { return ''; } };
    var o = lerV2(partes[0]);   // itens (a observação geral vem no campo 1)
    o.note = dec(partes[1]);
    o.cli = { name: dec(partes[2]).slice(0, 120), email: dec(partes[3]).slice(0, 160), phone: dec(partes[4]).slice(0, 30), company: dec(partes[5]).slice(0, 120), city: dec(partes[6]).slice(0, 120) };
    return o;
  }

  function lerV2(h) {
    var partes = h.split(';'), dec = function (t) { return decodeURIComponent(t || ''); };
    var crus = partes[0] ? partes[0].split(',').map(function (it) { return it.split('*'); }) : [];
    var items = crus.map(function (f) {
      var pai = f[2] !== undefined && f[2] !== '' && crus[+f[2]] ? dec(crus[+f[2]][0]) : '';
      return { pn: dec(f[0]), qty: Number(f[1]), kitOf: pai, note: dec(f[3]) };
    });
    return { items: items, note: dec(partes.slice(1).join(';')) };
  }

  /* ---------------------------------------------------------------- pedir por e-mail */
  // Nome e e-mail são obrigatórios só para o envio por e-mail; o WhatsApp continua funcionando sem eles.
  function campoCliente(nome) { return $('[data-customer="' + nome + '"]'); }
  function avisoDoCampo(campo) {
    return campo ? document.getElementById(campo.getAttribute('aria-describedby') || '') : null;
  }
  function mostrarErroCampo(campo, texto) {
    if (!campo) return;
    var av = avisoDoCampo(campo);
    campo.setAttribute('aria-invalid', 'true');
    if (av) { av.textContent = texto; av.hidden = false; }
  }
  function limparErroCampo(campo) {
    if (!campo) return;
    var av = avisoDoCampo(campo);
    campo.removeAttribute('aria-invalid');
    if (av) { av.textContent = ''; av.hidden = true; }
  }
  function emailDoCampoValido(campo) {
    return !!(campo && campo.value.trim() && campo.checkValidity());
  }
  function validarPedidoEmail() {
    var nome = campoCliente('name'), mail = campoCliente('email');
    limparErroCampo(nome); limparErroCampo(mail);
    var faltaNome = !nome || !nome.value.trim();
    var faltaEmail = !emailDoCampoValido(mail);
    if (faltaNome) mostrarErroCampo(nome, 'Preencha seu nome para pedir por e-mail.');
    if (faltaEmail) mostrarErroCampo(mail, 'Informe um e-mail válido para a Connect responder.');
    var primeiro = faltaNome ? nome : (faltaEmail ? mail : null);
    if (primeiro) {
      try { primeiro.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (err) { try { primeiro.scrollIntoView(); } catch (e2) { } }
      try { primeiro.focus({ preventScroll: true }); } catch (err) { primeiro.focus(); }
      return false;
    }
    return true;
  }
  function limparPlanoBEmail() {
    $$('[data-email-fallback]').forEach(function (el) { el.hidden = true; el.innerHTML = ''; });
  }
  function mostrarPlanoBEmail() {
    $$('[data-email-fallback]').forEach(function (el) {
      el.hidden = false;
      // texto pedido pelo Miguel (14/12): explicar POR QUE não abriu e o que fazer, em 3 passos
      el.innerHTML = '<div class="alert mt-sm email-fallback" role="status" tabindex="-1">' +
        '<p><strong>O e-mail não abriu sozinho?</strong></p>' +
        '<p>Isso acontece quando o aparelho não tem um aplicativo de e-mail configurado (é comum no computador). ' +
        'Você pode enviar pelo e-mail que já usa (Gmail, Outlook ou outro):</p>' +
        '<ol class="email-passos">' +
        '<li>Copie o endereço da Connect: <strong>' + esc(MAIL) + '</strong>' +
        '<button class="btn" type="button" data-copy-email>Copiar endereço</button></li>' +
        '<li>Copie a mensagem com a sua lista' +
        '<button class="btn" type="button" data-copy-email-msg>Copiar mensagem</button></li>' +
        '<li>Abra o seu e-mail, cole o endereço em “Para” e a mensagem no texto, e envie.</li>' +
        '</ol><p>Sua lista continua salva aqui.</p></div>';
      var caixa = el.querySelector('.email-fallback');
      if (caixa) {
        try { caixa.focus({ preventScroll: true }); } catch (err) { caixa.focus(); }
        caixa.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    });
  }
  var esperaEmail = null;
  function esperarAppEmail() {
    // Depois do clique válido em "Pedir por e-mail": se em 1,5 s a janela perdeu o foco ou ficou oculta
    // (blur, visibilitychange com document.hidden ou pagehide), o app de e-mail abriu → como sempre.
    // Se nada disso acontecer (aparelho sem app de e-mail), a lista fica e aparece o plano B.
    if (esperaEmail) esperaEmail();
    var resolvido = false, t = null;
    function encerrar() {
      window.removeEventListener('blur', abriu);
      window.removeEventListener('pagehide', abriu);
      document.removeEventListener('visibilitychange', verificarVisivel);
      if (t) clearTimeout(t);
    }
    function confirmarEnvio() {
      if (resolvido) return;
      resolvido = true; encerrar(); esperaEmail = null;
      limparPlanoBEmail();
      guardarUltimoPedido();
      setTimeout(function () {
        state.items = []; state.note = ''; salvar(); redesenharListas();
        // sem o #v1= na barra de endereços: recarregar a página não traz de volta a lista enviada
        try { history.replaceState(null, '', location.pathname + location.search); } catch (err) { }
      }, 60);
    }
    function abriu() { confirmarEnvio(); }
    function verificarVisivel() { if (document.hidden) confirmarEnvio(); }
    window.addEventListener('blur', abriu);
    window.addEventListener('pagehide', abriu);
    document.addEventListener('visibilitychange', verificarVisivel);
    t = setTimeout(function () {
      if (resolvido) return;
      resolvido = true; encerrar(); esperaEmail = null;
      mostrarPlanoBEmail();
    }, PRAZO_APP_EMAIL);
    esperaEmail = encerrar;
  }


  /* ---------------------------------------------------------------- lista no celular: barra "Enviar pedido" + folha de baixo para dados e envio */
  // Até 599 px os dados do cliente e os botões de enviar saem do fim da página e vão para uma folha que sobe de baixo,
  // aberta por uma barra fixa. No computador e no tablet os elementos ficam onde sempre estiveram.
  var envioBarrado = null;   // C03: o clique em "Pedir por e-mail" que a validação barrou (a folha não fecha)
  var envioBarra = null, envioSheet = null, envioFundo = null, envioCorpo = null, envioRodape = null, envioMarcas = null;
  function medirBarraBaixo() {
    var mb = $('.mobile-bar');
    if (mb && mb.offsetHeight) document.documentElement.style.setProperty('--envio-b', mb.offsetHeight + 'px');
  }
  function atualizarBarraEnvio() {
    if (!envioBarra) return;
    medirBarraBaixo();
    var n = state.items.length;
    envioBarra.hidden = !n;
    var c = envioBarra.querySelector('[data-envio-n]');
    if (c) c.textContent = n + (n === 1 ? ' item' : ' itens');
    document.documentElement.classList.toggle('tem-envio', !!n);
  }
  function abrirEnvio(abrir) {
    if (!envioSheet) return;
    envioSheet.classList.toggle('on', abrir); envioFundo.classList.toggle('on', abrir);
    document.documentElement.classList.toggle('envio-aberto', abrir);
    envioBarra.setAttribute('aria-expanded', abrir ? 'true' : 'false');
    envioSheet.setAttribute('aria-hidden', abrir ? 'false' : 'true');
    if (abrir) { envioSheet.focus({ preventScroll: true }); camadaAbrir('envio', function () { abrirEnvio(false); }); }
    else { camadaFechou('envio'); if (envioBarra && !envioBarra.hidden) envioBarra.focus({ preventScroll: true }); }
  }
  function posicionarEnvio() {
    if (!envioSheet) return;
    var cel = celular();
    var campos = $('.list-fields'), resumo = $('.summary'), canaisEl = $('[data-channels]');
    if (cel && envioCorpo) {
      if (campos && campos.parentNode !== envioCorpo) { envioCorpo.appendChild(campos); }
      if (resumo && resumo.parentNode !== envioCorpo) { envioCorpo.appendChild(resumo); }
      if (canaisEl && envioRodape && canaisEl.parentNode !== envioRodape) { envioMarcas.canais = envioMarcas.canais || document.createComment('canais'); if (!envioMarcas.canais.parentNode) canaisEl.parentNode.insertBefore(envioMarcas.canais, canaisEl); envioRodape.appendChild(canaisEl); }
    } else if (envioMarcas) {
      if (canaisEl && envioMarcas.canais && envioMarcas.canais.parentNode && canaisEl.parentNode === envioRodape) envioMarcas.canais.parentNode.insertBefore(canaisEl, envioMarcas.canais.nextSibling);
      if (campos && envioMarcas.campos.parentNode && campos.parentNode === envioCorpo) envioMarcas.campos.parentNode.insertBefore(campos, envioMarcas.campos.nextSibling);
      if (resumo && envioMarcas.resumo.parentNode && resumo.parentNode === envioCorpo) envioMarcas.resumo.parentNode.insertBefore(resumo, envioMarcas.resumo.nextSibling);
      if (envioSheet.classList.contains('on')) abrirEnvio(false);
    }
  }
  function prepararEnvioCelular() {
    var campos = $('.list-fields'), resumo = $('.summary');
    if (!campos || !resumo || envioSheet) return;
    envioMarcas = { campos: document.createComment('campos'), resumo: document.createComment('resumo') };
    campos.parentNode.insertBefore(envioMarcas.campos, campos); resumo.parentNode.insertBefore(envioMarcas.resumo, resumo);
    envioBarra = document.createElement('button'); envioBarra.type = 'button'; envioBarra.className = 'envio-barra no-print'; envioBarra.hidden = true;
    envioBarra.setAttribute('aria-haspopup', 'dialog'); envioBarra.setAttribute('aria-expanded', 'false'); envioBarra.setAttribute('aria-controls', 'envio-sheet');
    envioBarra.innerHTML = '<span class="envio-t">Enviar pedido</span><span class="envio-n" data-envio-n></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 15 6-6 6 6"/></svg>';
    envioFundo = document.createElement('div'); envioFundo.className = 'envio-fundo no-print'; envioFundo.setAttribute('aria-hidden', 'true');
    envioSheet = document.createElement('section'); envioSheet.className = 'envio-sheet no-print'; envioSheet.id = 'envio-sheet';
    envioSheet.setAttribute('role', 'dialog'); envioSheet.setAttribute('aria-modal', 'true'); envioSheet.setAttribute('aria-label', 'Enviar pedido'); envioSheet.setAttribute('aria-hidden', 'true'); envioSheet.tabIndex = -1;
    envioSheet.innerHTML = '<div class="envio-alca" aria-hidden="true"></div><div class="envio-topo"><strong>Enviar pedido</strong>' +
      '<button type="button" class="envio-x" data-envio-fechar aria-label="Fechar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
      '<div class="envio-corpo"></div><div class="envio-rodape"></div>';
    document.body.appendChild(envioFundo); document.body.appendChild(envioSheet); document.body.appendChild(envioBarra);
    envioCorpo = envioSheet.querySelector('.envio-corpo'); envioRodape = envioSheet.querySelector('.envio-rodape');
    envioBarra.addEventListener('click', function () { abrirEnvio(true); });
    envioFundo.addEventListener('click', function () { abrirEnvio(false); });
    envioSheet.addEventListener('click', function (e) {
      if (e.target.closest('[data-envio-fechar]')) { abrirEnvio(false); return; }
      // depois de escolher WhatsApp ou e-mail a folha fecha sozinha (a mensagem abre em outro app)
      // C03: se a validação do e-mail barrou o clique (envioBarrado, marcado no handler do document), a folha fica aberta com o erro e o foco no campo
      if (e.target.closest('[data-channels] a')) setTimeout(function () { if (envioBarrado !== e) abrirEnvio(false); }, 350);
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && envioSheet.classList.contains('on')) { abrirEnvio(false); } });
    var mq = window.matchMedia('(max-width: 599px)');
    (mq.addEventListener ? mq.addEventListener('change', posicionarEnvio) : mq.addListener(posicionarEnvio));
    window.addEventListener('resize', medirBarraBaixo);
    posicionarEnvio(); atualizarBarraEnvio();
  }

  function paginaLista(impressao) {
    lerHash();
    if (!impressao && VIEW === 'lista') prepararEnvioCelular();
    var hoje = new Date();
    $$('[data-date]').forEach(function (el) {
      el.textContent = hoje.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    });
    if (/^#v[123]=/.test(location.hash)) $$('a[href*="lista-impressao"]').forEach(function (lk) { lk.href = lk.getAttribute('href').split('#')[0] + location.hash; });
    $$('[data-customer]').forEach(function (el) {
      el.value = state[el.getAttribute('data-customer')] || '';
      el.addEventListener('input', function () {
        state[el.getAttribute('data-customer')] = el.value.slice(0, 600);
        // o erro do nome/e-mail some assim que o campo fica válido
        var qual = el.getAttribute('data-customer');
        if (qual === 'name' && el.value.trim()) limparErroCampo(el);
        if (qual === 'email' && emailDoCampoValido(el)) limparErroCampo(el);
        salvar(); redesenharListas();
      });
    });
    redesenharListas();
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-share]');
      if (b) {
        var l = linkLista();
        (navigator.clipboard ? navigator.clipboard.writeText(l) : Promise.reject())
          .then(function () { toast('Link copiado. Ele abre a lista com fotos.'); })
          .catch(function () { toast('Copie o endereço: ' + l.slice(0, 120)); });
      }
      if (e.target.closest('[data-copy-message]')) {
        (navigator.clipboard ? navigator.clipboard.writeText(mensagem()) : Promise.reject())
          .then(function () { toast('Mensagem copiada.'); })
          .catch(function () { (()=>{var d=document.querySelector('.summary details');if(d)d.open=true;})(); toast('Selecione a mensagem e copie.'); });
      }
      if (e.target.closest('[data-print]')) window.print();
      // plano B do e-mail: os dois botões usam a mesma cópia do site (navigator.clipboard + alternativa)
      if (e.target.closest('[data-copy-email]')) {
        (navigator.clipboard ? navigator.clipboard.writeText(MAIL) : Promise.reject())
          .then(function () { toast('Endereço copiado: ' + MAIL); })
          .catch(function () { toast('Copie o endereço: ' + MAIL); });
      }
      if (e.target.closest('[data-copy-email-msg]')) {
        (navigator.clipboard ? navigator.clipboard.writeText(mensagemEmail()) : Promise.reject())
          .then(function () { toast('Mensagem copiada.'); })
          .catch(function () { (()=>{var d=document.querySelector('.summary details');if(d)d.open=true;})(); toast('Selecione a mensagem e copie.'); });
      }
      // enviar o pedido: WhatsApp/telefone como hoje; e-mail exige nome e e-mail e só confirma se o app abrir
      var canal = e.target.closest('[data-channels] a[href]');
      if (canal && state.items.length) {
        var href = canal.getAttribute('href') || '';
        if (/^mailto:/i.test(href)) {
          if (!validarPedidoEmail()) { e.preventDefault(); envioBarrado = e; return; }
          esperarAppEmail();
        } else {
          guardarUltimoPedido();
          setTimeout(function () {
            state.items = []; state.note = ''; salvar(); redesenharListas();
            // sem o #v1= na barra de endereços: recarregar a página não traz de volta a lista enviada
            try { history.replaceState(null, '', location.pathname + location.search); } catch (err) { }
          }, 60);
        }
      }
    });
    if (impressao && !state.items.length) {
      var box = $('[data-list-items]');
      if (box) box.innerHTML = '<p class="muted">Nenhum item nesta lista. Abra a lista pela página de pedido.</p>';
    }
  }

  /* ---------------------------------------------------------------- util */
  var timerToast, timerAviso;
  function toast(txt, desfazer) {
    // A janela é um <dialog> aberto com showModal(): ele vive na *top layer* do navegador e fica
    // acima de qualquer z-index — o toast no <body> aparecia atrás dela (caso real do Miguel).
    // Com janela aberta o aviso vai para DENTRO dela (regra 4 do briefing v2).
    var d = document.querySelector('dialog[open]');
    if (d) { avisoNoDialogo(d, txt, desfazer); return; }
    var el = $('#toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast'; el.className = 'toast'; el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.innerHTML = esc(txt) + (desfazer ? '<button type="button" data-desfazer>Desfazer</button>' : '');
    el.hidden = false;
    clearTimeout(timerToast);
    timerToast = setTimeout(function () { el.hidden = true; }, desfazer ? 9000 : 4000);
  }
  // aviso dentro da janela: linha visível abaixo do título, com o mesmo texto do toast
  function avisoNoDialogo(d, txt, desfazer) {
    var el = d.querySelector('.dialog-aviso');
    if (!el) {
      el = document.createElement('div');
      el.className = 'dialog-aviso';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      var head = d.querySelector('.dialog-head');
      if (head && head.nextSibling) d.insertBefore(el, head.nextSibling);
      else d.appendChild(el);
    }
    el.innerHTML = esc(txt) + (desfazer ? '<button type="button" data-desfazer>Desfazer</button>' : '');
    el.hidden = false;
    clearTimeout(timerAviso);
    timerAviso = setTimeout(function () { el.hidden = true; }, desfazer ? 9000 : 5000);
  }

  function ligarBotoes() {
    $$('[data-add]').forEach(function (b) {
      if (b.dataset.ligado) return;
      b.dataset.ligado = '1';
      b.addEventListener('click', function (e) {
        e.preventDefault();
        var pn = b.getAttribute('data-add');
        var campo = $('.order-panel .quantity input');
        var qtd = (b.hasAttribute('data-product-add') && campo) ? Number(campo.value) : 1;
        add(pn, qtd || 1, '');
        if (!document.body.classList.contains('nao-ofertar')) ofertaKit(pn, qtd || 1);
      });
    });
    $$('[data-open-list]').forEach(function (b) {
      if (b.dataset.ligado) return;
      b.dataset.ligado = '1';
      b.addEventListener('click', mostrarGaveta);
    });
    $$('.face-btn').forEach(function (b) {
      if (b.dataset.ligado) return;
      b.dataset.ligado = '1';
      b.addEventListener('click', function () {
        location.href = BASE + 'catalogo?serie=DT&cat=Conectores&vias=' + b.getAttribute('data-vias');
      });
    });
  }

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (t.closest('[data-fechar]')) { fechar(); return; }
    if (t.closest('[data-continuar]')) { fechar(); return; }
    if (t.closest('[data-pular]')) { fechar(); return; }
    // limpar a lista inteira, com confirmação (reunião 1617, ação 7) — vale na lista e na gaveta
    var lix = t.closest('[data-lixeira]');
    if (lix) { confirmaLimpar(undefined, lix); return; }
    var cancela = t.closest('[data-limpar-cancela]');
    if (cancela) {
      var contL = cancela.closest('.limpar-confirma');
      var dono = contL && contL.id ? document.querySelector('[data-lixeira][aria-controls="' + contL.id + '"]') : null;
      confirmaLimpar(false, dono || undefined); return;
    }
    if (t.closest('[data-limpar-ok]')) { limparTudo(); return; }
    if (t.closest('[data-limpar-lista]')) {
      if (!state.items.length) { toast('A lista já está vazia.'); return; }
      if (!window.confirm('Tem certeza? Isso tira todos os itens da lista.')) return;
      limparTudo();
      return;
    }
    if (t.closest('[data-recuperar]')) { recuperarUltimoPedido(); return; }
    // "Salvar em PDF": é o diálogo de impressão do navegador (escolher "Salvar como PDF"), sem biblioteca
    if (t.closest('[data-pdf]')) {
      var dica = document.querySelector('[data-dica-pdf]');
      if (dica) dica.hidden = false;
      window.print();
      return;
    }
    if (t.closest('[data-planilha]')) { baixarComSenha(); return; }
    var passo = t.closest('[data-passo]');
    if (passo) {
      var i = Number(passo.getAttribute('data-linha'));
      var n = state.items[i];
      if (n) {
        var delta = Number(passo.getAttribute('data-passo'));
        // terminal estampado: passo de 20 (pacote comercial da Connect)
        n.qty = ehEstampado(n.pn)
          ? (delta > 0 ? pacote(n.qty + 1) : Math.max(PACOTE_ESTAMPADO, pacote(n.qty) - PACOTE_ESTAMPADO))
          : Math.max(1, Math.min(99999, n.qty + delta));
        salvar(); redesenharListas();
      }
      return;
    }
    var nt = t.closest('[data-nota-toggle]');
    if (nt) {
      var art = nt.closest('.list-item'); if (art) {
        var abre = !art.classList.contains('nota-aberta');
        art.classList.toggle('nota-aberta', abre); nt.setAttribute('aria-expanded', abre ? 'true' : 'false');
        if (abre) { var cp = art.querySelector('[data-nota]'); if (cp) cp.focus({ preventScroll: false }); }
      }
      return;
    }
    var rem = t.closest('[data-remover]');
    if (rem) { removerLinha(Number(rem.getAttribute('data-remover'))); return; }
    if (t.closest('[data-desfazer]')) {
      $('#toast').hidden = true;
      return;
    }
    var form = t.closest('#kit-form');
    if (form && t.type === 'submit') return;
  });

  // ao sair do campo de quantidade, mostra exatamente o valor que vai na mensagem (inteiro de 1 a 99.999) e avisa se corrigiu
  document.addEventListener('change', function (e) {
    var campo = e.target;
    if (!campo.hasAttribute || !campo.hasAttribute('data-qtd')) return;
    var bruto = Number(campo.value), v = Math.max(1, Math.min(99999, Math.round(bruto) || 1));
    var i = Number(campo.getAttribute('data-qtd'));
    var item = state.items[i];
    // terminal estampado é vendido de 20 em 20: digitar 30 vira 40 (regra 1 do briefing v2)
    if (item && ehEstampado(item.pn) && v !== pacote(v)) {
      var pv = Math.min(99999, pacote(v));
      campo.value = pv;
      if (item) { item.qty = pv; salvar(); }
      toast('Terminal estampado é vendido em pacotes de 20 — quantidade ajustada para ' + pv + '.');
      return;
    }
    if (String(v) !== String(campo.value).trim()) { campo.value = v; toast('Quantidade ajustada para ' + v + ' (de 1 a 99.999, número inteiro).'); }
    if (item) { item.qty = v; salvar(); }
  });

  document.addEventListener('input', function (e) {
    var campo = e.target;
    if (campo.hasAttribute('data-qtd')) {
      var i = Number(campo.getAttribute('data-qtd'));
      var v = Math.max(1, Math.min(99999, Math.round(Number(campo.value)) || 1));
      if (state.items[i]) { state.items[i].qty = v; salvar(); }
    }
    if (campo.hasAttribute('data-nota')) {
      var j = Number(campo.getAttribute('data-nota'));
      if (state.items[j]) { state.items[j].note = campo.value.slice(0, 240); salvar(); }
    }
    // janela do conjunto: cada marcação atualiza o total do rodapé
    if (campo.closest && campo.closest('#kit-form')) atualizarTotalKit();
  });
  // "Complete o conjunto": a opção de terminal é um grupo de botões de escolha (radio), que o navegador não deixa desmarcar.
  // Aqui, tocar de novo na opção já marcada a desmarca (mouse, dedo e teclado com Espaço).
  var radioEstavaMarcado = null;
  function radioDoAlvo(el) {
    if (!el || !el.closest || !el.closest('#kit-form')) return null;
    if (el.matches && el.matches('input[type=radio]')) return el;
    var rot = el.closest('label.kit-opt');
    return rot ? rot.querySelector('input[type=radio]') : null;
  }
  document.addEventListener('pointerdown', function (e) { var r = radioDoAlvo(e.target); radioEstavaMarcado = r && r.checked ? r : null; }, true);
  document.addEventListener('keydown', function (e) {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    var r = radioDoAlvo(e.target); radioEstavaMarcado = r && r.checked ? r : null;
  }, true);
  document.addEventListener('click', function (e) {
    var r = e.target && e.target.matches && e.target.matches('input[type=radio]') ? radioDoAlvo(e.target) : null;
    if (!r || radioEstavaMarcado !== r) { if (r) radioEstavaMarcado = null; return; }
    radioEstavaMarcado = null;
    r.checked = false;
    atualizarTotalKit();
  });

  document.addEventListener('change', function (e) {
    var campo = e.target;
    if (campo.closest && campo.closest('#kit-form') && !campo.hasAttribute('data-kitq')) { atualizarTotalKit(); return; }
    if (!campo.hasAttribute || !campo.hasAttribute('data-kitq')) return;
    if (!campo.closest || !campo.closest('#kit-form')) return;
    if (ehEstampado(campo.getAttribute('data-kitq'))) {
      var n = Math.max(1, Math.min(99999, Math.round(Number(campo.value)) || PACOTE_ESTAMPADO));
      var pv = Math.min(99999, pacote(n));
      if (pv !== n) { campo.value = pv; toast('Terminal estampado é vendido em pacotes de 20 — quantidade ajustada para ' + pv + '.'); }
    }
    atualizarTotalKit();
  });

  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (f.id !== 'kit-form') return;
    e.preventDefault();
    var marcados = $$('input[name=kit]:checked, input[type=radio]:checked', f);
    var erro = null;
    var itens = [];
    marcados.forEach(function (c) {
      var pn = c.value;
      // a quantidade é a do próprio cartão da peça (dois blocos podem repetir o mesmo PN — a
      // contrapeça de 2 plugs de um header, por exemplo)
      var caixa = c.closest('.kit-opc') || c.closest('.kit-item');
      var q = caixa ? caixa.querySelector('[data-kitq]') : null;
      var n = Number(q && q.value);
      if (!isFinite(n) || n < 1 || n > 99999 || (q && q.value === '')) { erro = pn; return; }
      n = Math.round(n);
      if (ehEstampado(pn)) { n = pacote(n); if (q) q.value = n; }   // vendido de 20 em 20
      itens.push({ pn: pn, qty: n });
    });
    if (erro) { toast('Informe a quantidade de ' + erro + ' (1 a 99.999).'); return; }
    var dono = document.body.getAttribute('data-pn') || (state.items[state.items.length - 1] || {}).pn || '';
    itens.forEach(function (x) {
      var pn = x.pn;
      var igual = state.items.filter(function (y) { return y.pn === pn && y.kitOf === dono; })[0];
      if (igual) igual.qty = Math.min(99999, igual.qty + x.qty);
      else state.items.push({ pn: pn, qty: x.qty, note: '', kitOf: dono });
    });
    salvar();
    fechar();
    if (itens.length) toast(itens.length + (itens.length === 1 ? ' componente adicionado' : ' componentes adicionados'));
    redesenharListas();
  });

  /* ---------------------------------------------------------------- cotas da prancha */
  function desenharCotas() {
    $$('.sheet-photo').forEach(function (stage) {
      var img = stage.querySelector('img');
      var marcas = $$('.callout', stage);
      if (!img || !img.naturalWidth || !marcas.length) return;
      var svg = stage.querySelector('.leader-svg');
      if (!svg) {
        svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('class', 'leader-svg');
        svg.setAttribute('aria-hidden', 'true');
        stage.appendChild(svg);
      }
      var r = stage.getBoundingClientRect(), ir = img.getBoundingClientRect();
      var escala = Math.min(ir.width / img.naturalWidth, ir.height / img.naturalHeight);
      var iw = img.naturalWidth * escala, ih = img.naturalHeight * escala;
      var ox = ir.left - r.left + (ir.width - iw) / 2, oy = ir.top - r.top + (ir.height - ih) / 2;
      svg.setAttribute('viewBox', '0 0 ' + r.width + ' ' + r.height);
      // âncora da linha de chamada: cada conector traz a sua (data-ax/data-ay, fração da foto); padrão = carcaça do DT04-08PA
      var ax = parseFloat(stage.getAttribute('data-ax')), ay = parseFloat(stage.getAttribute('data-ay'));
      var pontos = [[isNaN(ax) ? 0.31 : ax, isNaN(ay) ? 0.56 : ay]];
      svg.innerHTML = marcas.map(function (marca, i) {
        var b = marca.getBoundingClientRect();
        var x1 = i ? b.left - r.left : b.right - r.left;
        var y1 = i ? b.top - r.top : b.bottom - r.top;
        var pt = pontos[i] || pontos[0];
        var x2 = ox + pt[0] * iw, y2 = oy + pt[1] * ih;
        return '<line pathLength="1" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 +
          '" stroke="currentColor" stroke-width="1"/><circle cx="' + x2 + '" cy="' + y2 +
          '" r="2.5" fill="currentColor"/>';
      }).join('');
    });
  }


  /* ---------------------------------------------------------------- prancha da home: conectores da série DT em rotação */
  function rotacaoHero() {
    var fig = $('.sheet[data-rot]');
    if (!fig) return;
    var pool;
    try { pool = JSON.parse(fig.getAttribute('data-rot')); } catch (e) { return; }
    if (!pool || pool.length < 2) { fig.classList.add('is-ready'); return; }
    // sorteio a cada visita: até 6 conectores. Na home, de séries diferentes (uma de cada série primeiro); numa série, variedade de vias/carcaça
    for (var k = pool.length - 1; k > 0; k--) { var r = Math.floor(Math.random() * (k + 1)), tmp = pool[k]; pool[k] = pool[r]; pool[r] = tmp; }
    var itens = [], usadoSerie = {}, usadoComb = {};
    pool.forEach(function (x) { if (itens.length < 6 && !usadoSerie[x.se]) { usadoSerie[x.se] = 1; usadoComb[x.v + '|' + x.e] = 1; itens.push(x); } });
    pool.forEach(function (x) { var c = x.v + '|' + x.e; if (itens.length < 6 && itens.indexOf(x) < 0 && !usadoComb[c]) { usadoComb[c] = 1; itens.push(x); } });
    pool.forEach(function (x) { if (itens.length < 6 && itens.indexOf(x) < 0) itens.push(x); });

    function dados(x) {
      var base = BASE + 'assets/img/' + x.slug + '/1-', fm = '.webp';
      var srcset = x.w.map(function (w) { return base + w + fm + ' ' + w + 'w'; }).join(', ');
      return { src: base + x.w[x.w.length - 1] + fm, srcset: srcset, wmax: x.w[x.w.length - 1],
        txt: (x.e || 'Conector') + (x.v ? ' de ' + x.v + ' vias' : ''),
        folio: 'FOLHA ' + (x.se || 'DEUTSCH') + (x.v ? ' / ' + (x.v < 10 ? '0' : '') + x.v : ''), href: BASE + 'produtos/' + x.slug };
    }
    var foto = $('.sheet-photo', fig), img = $('img', foto), chamada = $('.callout', foto), elo = $('.sheet-link', foto);
    var topo = $$('.sheet-meta', fig)[0].children[1], meta0 = $$('.sheet-meta', fig)[0].children[0];
    var pe = $('.sheet-foot', fig), pn = $('.mono', pe), sub = $('small', pe);
    var base = $('.sheet-meta.bottom', fig).children;
    var caixa = $('.sheet-dots', fig);
    caixa.innerHTML = itens.map(function (x, i) {
      return '<button type="button" data-i="' + i + '" aria-label="Ver ' + esc(x.pn) + '"' + (i === 0 ? ' aria-current="true"' : '') + '></button>';
    }).join('');
    var pontos = $$('button', caixa);
    var atual = 0, tmr = null, ocupado = false, parado = false;
    var reduz = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    itens.forEach(function (x, i) { if (i) { var d = dados(x), pre = new Image(); pre.srcset = d.srcset; pre.src = d.src; } });

    // pn do rodapé vira link para a ficha
    var linkPn = document.createElement('a'); linkPn.className = 'mono'; linkPn.setAttribute('translate', 'no');
    pn.parentNode.replaceChild(linkPn, pn); pn = linkPn;

    function aplicar(x) {
      var d = dados(x);
      img.srcset = d.srcset; img.src = d.src; img.width = d.wmax; img.height = Math.round(d.wmax * 0.75); img.alt = x.alt;
      chamada.textContent = d.txt;
      foto.setAttribute('data-ax', x.ax); foto.setAttribute('data-ay', x.ay);
      topo.textContent = 'REF. ' + x.pn + ' · VISTA 01';
      if (meta0) meta0.textContent = 'DEUTSCH / ' + (x.se || '');
      pn.textContent = x.pn; pn.href = d.href; elo.href = d.href; elo.setAttribute('aria-label', 'Ver ficha de ' + x.pn);
      sub.textContent = x.sub;
      base[0].textContent = x.sis; base[1].textContent = d.folio;
    }
    function quandoPronta(fn) {
      var feito = false, uma = function () { if (!feito) { feito = true; fn(); } };
      if (img.decode) img.decode().then(uma, uma); else { img.onload = uma; img.onerror = uma; }
      setTimeout(uma, 2500);
    }
    // primeira imagem: sem animação de troca, só mostra quando carregou (evita piscar o conector fixo do HTML)
    aplicar(itens[0]);
    quandoPronta(function () { fig.classList.add('is-ready'); desenharCotas(); });

    function ir(i) {
      if (ocupado || i === atual) return;
      ocupado = true; atual = i;
      pontos.forEach(function (b, n) { if (n === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
      fig.classList.add('is-swap');
      setTimeout(function () {
        aplicar(itens[i]);
        quandoPronta(function () {
          fig.classList.remove('is-swap');
          fig.classList.add('is-draw');
          desenharCotas();
          setTimeout(function () { fig.classList.remove('is-draw'); ocupado = false; }, 800);
        });
      }, reduz ? 0 : 220);
    }
    function proximo() { if (!parado && !document.hidden) ir((atual + 1) % itens.length); }
    function ligar() { if (!reduz && !tmr) tmr = setInterval(proximo, 5500); }
    function desligar() { clearInterval(tmr); tmr = null; }
    pontos.forEach(function (b) {
      b.addEventListener('click', function () { desligar(); ir(Number(b.getAttribute('data-i'))); ligar(); });
    });
    fig.addEventListener('mouseenter', function () { parado = true; });
    fig.addEventListener('mouseleave', function () { parado = false; });
    fig.addEventListener('focusin', function () { parado = true; });
    fig.addEventListener('focusout', function () { parado = false; });
    ligar();
  }


  /* ---------------------------------------------------------------- menu: séries (desktop) e menu do celular */
  function menus() {
    var caixa = $('.nav-series');
    if (caixa) {
      var btn = $('.nav-series-btn', caixa), tAbrir = null, tFechar = null;
      var abrir = function () { clearTimeout(tFechar); caixa.classList.add('open'); btn.setAttribute('aria-expanded', 'true'); };
      var fechar = function (devolveFoco) { var estavaAberto = caixa.classList.contains('open'); caixa.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); if (devolveFoco === true && estavaAberto) btn.focus(); };
      btn.setAttribute('aria-haspopup', 'true');
      caixa.addEventListener('mouseenter', function () { clearTimeout(tFechar); tAbrir = setTimeout(abrir, 80); });
      caixa.addEventListener('mouseleave', function () { clearTimeout(tAbrir); tFechar = setTimeout(fechar, 160); });
      btn.addEventListener('click', function () { caixa.classList.contains('open') ? fechar() : abrir(); });
      caixa.addEventListener('focusout', function (e) { if (!caixa.contains(e.relatedTarget)) fechar(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { fechar(true); } });
      btn.addEventListener('keydown', function (e) { if (e.key === 'ArrowDown') { e.preventDefault(); abrir(); var l = $('a', caixa.querySelector('.nav-series-panel')); if (l) l.focus(); } });
      document.addEventListener('click', function (e) { if (!caixa.contains(e.target)) fechar(); });
    }
    var bm = $('[data-menu]'), mm = $('#menu-mobile');
    if (bm && mm) bm.addEventListener('click', function () {
      if (celular() && $('#menu-gaveta')) return;          // no celular quem abre é a gaveta lateral
      var aberto = !mm.hidden; mm.hidden = aberto;
      bm.setAttribute('aria-expanded', aberto ? 'false' : 'true'); bm.setAttribute('aria-label', aberto ? 'Abrir menu' : 'Fechar menu');
      if (!aberto) { var p1 = $('a,button', mm); if (p1) p1.focus(); }
    });
    if (mm) document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !mm.hidden) { mm.hidden = true; bm.setAttribute('aria-expanded', 'false'); bm.focus(); }
    });
    iniciarMobile();
  }

  /* ---------------------------------------------------------------- celular (até 599 px): gaveta lateral e busca na barra inferior
     Tudo aqui só age quando a tela é de celular; no computador e no tablet nada disso aparece nem responde. */
  function celular() { return !!(window.matchMedia && window.matchMedia('(max-width: 599px)').matches); }

  function iniciarMobile() {
    var g = $('#menu-gaveta'), fundo = $('[data-gaveta-fundo]'), bm = $('[data-menu]');
    var barra = $('.mobile-bar'), abrirB = $('[data-bb-abrir]'), form = $('[data-bb-form]'), campoB = $('#bb-q'), sug = $('#bb-sug');
    var raiz = document.documentElement, mq = window.matchMedia ? window.matchMedia('(max-width: 599px)') : null;
    var travados = [], focoAntes = null, tmrB;

    /* ---------- gaveta lateral do menu ---------- */
    function gavetaAberta() { return !!g && g.classList.contains('on'); }
    function travar(sim) {
      if (sim) {
        travados = [].filter.call(document.body.children, function (el) {
          return el !== g && el !== fundo && !/^(SCRIPT|NOSCRIPT|STYLE)$/.test(el.tagName) && !el.inert;
        });
        travados.forEach(function (el) { el.inert = true; });
      } else { travados.forEach(function (el) { el.inert = false; }); travados = []; }
    }
    // pasta "Séries": abre e fecha com animação (a altura é animada por CSS; aqui só o estado)
    function pastaSeries(abrir) {
      var p = g && $('.gaveta-pasta', g), b = p && $('[data-gaveta-pasta]', p);
      if (!p || !b) return;
      p.classList.toggle('aberta', !!abrir);
      b.setAttribute('aria-expanded', abrir ? 'true' : 'false');
    }
    function abrirGaveta() {
      if (!g || !fundo || !celular() || gavetaAberta()) return;
      fecharBusca(false);
      focoAntes = document.activeElement;
      g.classList.add('on'); fundo.classList.add('on'); raiz.classList.add('gaveta-aberta');
      camadaAbrir('gaveta', function () { fecharGaveta(true); });   // B02
      travar(true);
      if (bm) { bm.setAttribute('aria-expanded', 'true'); bm.setAttribute('aria-label', 'Fechar menu'); }
      g.focus({ preventScroll: true });          // o foco entra na gaveta sem acender um contorno no X; Tab segue para o primeiro botão
    }
    function fecharGaveta(devolverFoco) {
      if (!g || !gavetaAberta()) return;
      g.classList.remove('on'); fundo.classList.remove('on'); raiz.classList.remove('gaveta-aberta');
      camadaFechou('gaveta');
      travar(false);
      pastaSeries(false);
      if (bm) { bm.setAttribute('aria-expanded', 'false'); bm.setAttribute('aria-label', 'Abrir menu'); }
      if (devolverFoco !== false && bm) bm.focus({ preventScroll: true });   // sem preventScroll a página pularia para o topo, onde fica o botão
      focoAntes = null;
    }
    if (g && fundo && bm) {
      bm.addEventListener('click', function () { if (celular()) { gavetaAberta() ? fecharGaveta(true) : abrirGaveta(); } });
      fundo.addEventListener('click', function () { fecharGaveta(true); });          // a fresta desfocada também fecha
      $$('[data-gaveta-fechar]', g).forEach(function (b) { b.addEventListener('click', function () { fecharGaveta(true); }); });
      var bp = $('[data-gaveta-pasta]', g);
      if (bp) bp.addEventListener('click', function () { pastaSeries(!$('.gaveta-pasta', g).classList.contains('aberta')); });
      // ao seguir um link, fecha antes de sair: se a pessoa voltar, a página não reaparece com o menu aberto
      g.addEventListener('click', function (e) { if (e.target.closest('a[href]')) fecharGaveta(false); });
      document.addEventListener('keydown', function (e) {
        if (!gavetaAberta()) return;
        if (e.key === 'Escape') { e.preventDefault(); fecharGaveta(true); return; }
        if (e.key === 'Tab') {                                                       // foco preso dentro da gaveta
          var f = $$('a[href], button', g).filter(function (el) { return el.offsetParent !== null && getComputedStyle(el).visibility !== 'hidden'; });
          if (!f.length) return;
          var p = f[0], u = f[f.length - 1];
          if (e.shiftKey && document.activeElement === p) { e.preventDefault(); u.focus(); }
          else if (!e.shiftKey && document.activeElement === u) { e.preventDefault(); p.focus(); }
        }
      });
    }

    /* ---------- busca dentro da barra inferior ---------- */
    function buscaAberta() { return !!barra && barra.classList.contains('bb-aberta'); }
    function posTeclado() {
      var vv = window.visualViewport;
      if (!vv) return;
      var kb = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      raiz.style.setProperty('--bb-kb', kb + 'px');
      raiz.style.setProperty('--bb-vh', Math.round(vv.height) + 'px');
    }
    function limparTeclado() { raiz.style.removeProperty('--bb-kb'); raiz.style.removeProperty('--bb-vh'); }
    function mostrarSug() {
      if (!sug || !campoB) return;
      var q = campoB.value.trim();
      if (q.length < 2 || !window.ConnectSearch || !window.BUSCA) { sug.hidden = true; sugEstado(campoB, false); return; }
      sug.innerHTML = montarSugestoes(q, indiceBusca());
      sug.hidden = false; sugEstado(campoB, true);
    }
    function abrirBusca(e) {
      if (!celular() || !barra || !form || !campoB) return;                          // fora do celular o link segue normal
      if (document.body.getAttribute('data-view') === 'busca') {                      // na página de busca usa o campo dela
        var c = $('#busca'); if (c) { if (e) e.preventDefault(); window.scrollTo(0, 0); c.focus(); }
        return;
      }
      if (e) e.preventDefault();
      if (buscaAberta()) { campoB.focus(); return; }
      fecharGaveta(false);
      barra.classList.add('bb-aberta');
      if (abrirB) abrirB.setAttribute('aria-expanded', 'true');
      camadaAbrir('busca', function () { fecharBusca(true); });   // B02: o Voltar fecha a busca da barra de baixo
      posTeclado();
      campoB.focus();
    }
    function fecharBusca(devolverFoco) {
      if (!buscaAberta()) return;
      clearTimeout(tmrB);
      camadaFechou('busca');
      barra.classList.remove('bb-aberta');
      if (abrirB) abrirB.setAttribute('aria-expanded', 'false');
      if (campoB) { campoB.value = ''; sugEstado(campoB, false); campoB.blur(); }
      if (sug) { sug.hidden = true; sug.innerHTML = ''; }
      limparTeclado();
      if (devolverFoco !== false && abrirB) abrirB.focus({ preventScroll: true });
    }
    if (barra && form && campoB && abrirB) {
      abrirB.addEventListener('click', abrirBusca);
      $('[data-bb-fechar]', form).addEventListener('click', function () { fecharBusca(true); });
      campoB.addEventListener('input', function () { clearTimeout(tmrB); tmrB = setTimeout(mostrarSug, 120); });
      campoB.addEventListener('focus', function () { if (campoB.value.trim().length >= 2) mostrarSug(); });
      campoB.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); fecharBusca(true); } });
      form.addEventListener('submit', function (e) {
        if (campoB.value.trim().length === 0) { e.preventDefault(); campoB.focus(); return; }
        // B02: com a busca aberta (uma entrada a mais no histórico) desfaz a entrada antes de ir aos resultados, para o Voltar da página nova cair na página de antes
        var ix = -1; for (var i = 0; i < camadas.length; i++) if (camadas[i].id === 'busca') ix = i;
        if (ix < 0 || camadas.length !== 1) return;
        e.preventDefault();
        var u = new URL(form.getAttribute('action') || 'busca', document.baseURI); u.searchParams.set(campoB.name || 'q', campoB.value);
        camadas.splice(ix, 1); popIgnorar += 1;
        window.addEventListener('popstate', function volta() { window.removeEventListener('popstate', volta); location.assign(u.href); });
        history.back();
      });
      // tocar fora da barra e da lista esconde só as sugestões; a barra continua em modo busca até a seta
      document.addEventListener('pointerdown', function (e) {
        if (buscaAberta() && sug && !e.target.closest('.mobile-bar, #bb-sug')) { sug.hidden = true; sugEstado(campoB, false); }
      });
      if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', function () { if (buscaAberta()) posTeclado(); });
        window.visualViewport.addEventListener('scroll', function () { if (buscaAberta()) posTeclado(); });
      }
    }

    /* ---------- tela muda de tamanho ou a página volta do histórico ---------- */
    function sairDoCelular() { fecharGaveta(false); fecharBusca(false); }
    if (mq) { if (mq.addEventListener) mq.addEventListener('change', function () { if (!mq.matches) sairDoCelular(); }); else if (mq.addListener) mq.addListener(function () { if (!mq.matches) sairDoCelular(); }); }
    window.addEventListener('pageshow', function (e) {
      if (!e.persisted) return;
      sairDoCelular();
      if (celular() && dialogo && dialogo.open && dialogo.classList.contains('drawer')) concluirFechar();   // a lista não volta aberta do histórico
    });
  }


  /* ---------------------------------------------------------------- movimento: entrada da página e seções que surgem ao rolar */
  function movimento() {
    var reduz = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduz) return;
    var raiz = document.documentElement; raiz.classList.add('js-anim');
    $$('.product-card').forEach(function (c, i) { c.style.setProperty('--i', Math.min(i, 12)); });
    if (!('IntersectionObserver' in window)) return;
    var alvos = $$('main > section, main .band, .help-band, .site-footer').filter(function (e) { return e.getBoundingClientRect().top > window.innerHeight * 0.9; });
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    alvos.forEach(function (e) { e.classList.add('reveal'); io.observe(e); });
  }


  /* ---------------------------------------------------------------- como escolher: cruza vias, AWG e corrente com as faixas da TE */
  function escolher() {
    var raiz = $('#escolher'); if (!raiz) return;
    var series; try { series = JSON.parse(raiz.getAttribute('data-series')); } catch (e) { return; }
    var ev = $('#e-vias'), ea = $('#e-awg'), ei = $('#e-amp'), res = $('#e-res');
    function num(x) { var n = parseFloat(String(x).replace(',', '.')); return isNaN(n) ? null : n; }
    function fmt(n) { return String(n).replace('.', ','); }
    function render() {
      var v = num(ev.value), g = num(ea.value), i = num(ei.value);
      if (v === null && g === null && i === null) { res.innerHTML = '<p class="muted">Preencha ao menos um campo para ver as séries compatíveis.</p>'; return; }
      var linhas = series.map(function (s) {
        var motivos = [], falhas = [];
        if (v !== null) {
          var naFaixa = v >= s.vmin && v <= s.vmax, noCatalogo = !!s.disp[String(v)];
          if (naFaixa && noCatalogo) motivos.push(v + (v === 1 ? ' via' : ' vias') + ' disponível');
          else if (naFaixa) falhas.push('a série aceita ' + v + ' vias, mas não há esse arranjo no catálogo da Connect');
          else falhas.push('a série tem ' + s.vmin + (s.vmin === s.vmax ? '' : ' a ' + s.vmax) + ' vias');
        }
        if (g !== null) { if (g >= s.amin && g <= s.amax) motivos.push(g + ' AWG dentro de ' + s.amin + ' a ' + s.amax + ' AWG'); else falhas.push('aceita fio de ' + s.amin + ' a ' + s.amax + ' AWG'); }
        if (i !== null) { if (i <= s.imax) motivos.push(fmt(i) + ' A cabe no contato (até ' + fmt(s.imax) + ' A)'); else falhas.push('chega a ' + fmt(s.imax) + ' A por contato'); }
        return { s: s, motivos: motivos, falhas: falhas };
      });
      var ok = linhas.filter(function (l) { return !l.falhas.length; });
      var quase = linhas.filter(function (l) { return l.falhas.length <= 1 && (l.motivos.length || l.falhas.length === 1); });
      var html = '';
      if (ok.length) {
        html += '<h3>' + (ok.length === 1 ? '1 série compatível' : ok.length + ' séries compatíveis') + '</h3><div class="e-cards">' + ok.map(function (l) { return cartao(l, true); }).join('') + '</div>';
      } else {
        html += '<p class="alert warning">Nenhuma série cobre tudo isso ao mesmo tempo. Veja as mais próximas abaixo ou fale com a Connect.</p>';
      }
      if (!ok.length && quase.length) {
        html += '<h3>Quase lá</h3><div class="e-cards">' + quase.map(function (l) { return cartao(l, false); }).join('') + '</div>';
      }
      res.innerHTML = html;
    }
    function cartao(l, bom) {
      var s = l.s, v = num(ev.value), extra = '';
      var disp = Object.keys(s.disp).map(Number);
      if (v !== null && disp.length) {
        if (s.disp[String(v)]) extra = '<p class="e-disp">No catálogo da Connect: ' + s.disp[String(v)] + (s.disp[String(v)] === 1 ? ' modelo' : ' modelos') + ' com ' + v + ' vias. <a class="link" href="' + BASE + 'catalogo?serie=' + encodeURIComponent(s.s) + '&cat=Conectores&vias=' + v + '">Ver</a></p>';
        else {
          var maior = disp.filter(function (x) { return x > v; }).sort(function (a, b) { return a - b; })[0];
          var menor = disp.filter(function (x) { return x < v; }).sort(function (a, b) { return b - a; })[0];
          var viz = maior !== undefined ? maior : menor;
          if (viz !== undefined) extra = '<p class="e-disp">Sem ' + v + ' vias no catálogo da Connect. Mais próxima: ' + viz + ' vias. <a class="link" href="' + BASE + 'catalogo?serie=' + encodeURIComponent(s.s) + '&cat=Conectores&vias=' + viz + '">Ver</a></p>';
        }
      }
      var lis = (bom ? l.motivos : l.motivos.concat(l.falhas.map(function (f) { return 'mas ' + f; }))).map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('');
      return '<article class="e-card' + (bom ? '' : ' e-quase') + '"><div class="e-topo"><strong>' + esc(s.s) + '</strong><span class="small muted">contato ' + esc(s.contato.replace('tamanhos ', '').replace('tamanho ', '')) + '</span></div>' +
        '<p class="small muted">' + esc(s.resumo) + '</p><ul class="e-motivos">' + lis + '</ul>' + extra +
        '<a class="btn quiet" href="' + BASE + 'serie/' + s.slug + '">Conhecer a série ' + esc(s.s) + '</a></article>';
    }
    var form = $('.escolher-form'); if (form) form.addEventListener('submit', function (e) { e.preventDefault(); });
    [ev, ea, ei].forEach(function (c) { c.addEventListener('input', render); c.addEventListener('change', render); });
    var lim = $('[data-e-limpar]'); if (lim) lim.addEventListener('click', function () { ev.value = ''; ea.value = ''; ei.value = ''; render(); ev.focus(); });
    // links com parâmetros: como-escolher?vias=12&awg=16&amp=7
    var qs = new URLSearchParams(location.search);
    if (qs.get('vias')) ev.value = qs.get('vias'); if (qs.get('awg')) ea.value = qs.get('awg'); if (qs.get('amp')) ei.value = qs.get('amp');
    render();
  }

  /* ---------------------------------------------------------------- iniciar */
  // porta de teste: a mesma função que a interface usa
  window.CONNECT_BUSCA = function (q) { return window.ConnectSearch.search(indiceBusca(), q); };
  window.CONNECT_VARIANTES = function (q) {
    return (window.ConnectSearch.variantes ? window.ConnectSearch.variantes(VARS, q) : []);
  };

  // C07: segundo link de salto, "Ir para a busca". Leva ao primeiro lugar de busca visível nesta largura:
  // o campo (computador), a lupa do título (tablet) ou o botão Busca da barra inferior (celular).
  function ligarSaltoBusca() {
    var visivel = function (el) { return el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden'; };
    $$('[data-skip-busca]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var alvo = null;
        ['#busca', '#busca-titulo', '[data-title-search-toggle]', '[data-bb-abrir]'].some(function (s) {
          alvo = $$(s).filter(visivel)[0] || null; return !!alvo;
        });
        if (!alvo) return;                       // sem alvo visível: o link segue o #busca como âncora normal
        e.preventDefault();
        alvo.focus();
      });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    contadores();
    ligarBotoes();
    prepararBusca();
    buscaDoTitulo();
    ligarSaltoBusca();
    if (VIEW === 'produtos') filtros();
    if (VIEW === 'escolher') escolher();
    if (VIEW === 'busca') paginaBusca();
    if (VIEW === 'produto') paginaProduto();
    if (VIEW === 'lista') paginaLista(false);
    if (PEDIDO) { paginaPedido(); window.addEventListener('hashchange', function () { location.reload(); }); }
    else if (VIEW === 'impressao') paginaLista(true);
    desenharCotas();
    menus();
    movimento();
    if (VIEW === 'inicio' || VIEW === 'serie') rotacaoHero();
    var t;
    window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(desenharCotas, 150); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(desenharCotas);
    if (window.ResizeObserver) {
      var ro = new ResizeObserver(function () { desenharCotas(); });
      $$('.sheet-photo').forEach(function (s) { ro.observe(s); });
    }
    var el = $('#toast');
    if (!storageOK && el) toast('O navegador não está salvando a lista. Copie o link antes de sair.');
  });
})();
