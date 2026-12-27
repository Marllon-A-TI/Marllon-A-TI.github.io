/* Demonstração interativa do Fluxo Hamburgueria & Lanchonete (v0.17.0).
 * 100% no navegador (sessionStorage), zero rede, zero CDN, CSP estrita. Dinheiro sempre em centavos inteiros.
 */
(function () {
  "use strict";

  var CHAVE = "fluxo_demo_lanchonete_v1";
  var CHAVE_TOUR = "fluxo_demo_lanchonete_tour_v1";
  var ICONES = "../../assets/img/lanchonete/";
  var COMBO = { nome: "Batata Frita Média", centavos: 1590 };

  var LANCHES = [
    { id: "xburger", nome: "X-Burger", icone: "lanche.svg", centavos: 1990 },
    { id: "xsalada", nome: "X-Salada", icone: "lanche.svg", centavos: 2290 },
    { id: "xbacon", nome: "X-Bacon", icone: "lanche.svg", centavos: 2690 },
    { id: "duplo", nome: "Duplo Cheddar", icone: "lanche.svg", centavos: 3190 }
  ];
  /* `cozinha: false` = sai direto do balcão, a chapa não precisa preparar. */
  var SIMPLES = [
    { id: "hotdog", nome: "Hot Dog Completo", icone: "hotdog.svg", centavos: 1690, cozinha: true },
    { id: "batata", nome: "Batata Frita Média", icone: "batata.svg", centavos: 1490, cozinha: true },
    { id: "refri", nome: "Refrigerante Cola 350ml", icone: "bebida.svg", centavos: 650, cozinha: false },
    { id: "shake", nome: "Milk-shake 400ml", icone: "sobremesa.svg", centavos: 1790, cozinha: true }
  ];
  var PONTOS = { mal: "Mal passado", ponto: "Ao ponto", bem: "Bem passado" };
  var RETIRAR = { cebola: "Sem cebola", picles: "Sem picles", maionese: "Sem maionese", queijo: "Sem queijo" };
  var EXTRAS = { bacon: ["Bacon", 500], cheddar: ["Cheddar", 400], carne: ["Hambúrguer extra", 900], ovo: ["Ovo", 300] };
  var BEBIDAS = { cola: "Refrigerante Cola 350ml", laranja: "Refrigerante Laranja 350ml", suco: "Suco de Laranja 300ml" };
  var BAIRROS = {
    centro: { nome: "Centro", taxa: 500, tempo: 30 },
    jardim: { nome: "Jardim Modelo", taxa: 700, tempo: 40 },
    vila: { nome: "Vila Exemplo", taxa: 950, tempo: 50 },
    parque: { nome: "Parque Fictício", taxa: 1200, tempo: 60 }
  };
  /* etapa atual -> [próxima, texto do botão] */
  var ETAPAS = {
    fila: ["chapa", "Colocar na chapa"],
    chapa: ["pronto", "Está pronto"],
    pronto: ["entregue", "Entregue"]
  };

  var PASSOS = [
    { tela: "caixa", titulo: "1. Monte do jeito do cliente",
      texto: "Escolha o ponto da carne, toque em Sem cebola e coloque um extra. O preço muda na hora." },
    { tela: "caixa", titulo: "2. Vire combo e lance no pedido",
      texto: "Toque em Com batata e bebida, escolha a bebida e depois em Lançar no pedido." },
    { tela: "caixa", titulo: "3. Escolha o bairro e receba",
      texto: "Cada bairro tem a sua taxa e o seu tempo. Ao receber, a Comanda da Chapa sai com a senha e sem preço." },
    { tela: "cozinha", titulo: "4. Acompanhe na Tela de Cozinha",
      texto: "A senha aparece na fila. Toque em Colocar na chapa e em Está pronto. Amarelo passa de 15 minutos, vermelho passa de 25." }
  ];

  function criar(tag, classe, texto) {
    var el = document.createElement(tag);
    if (classe) { el.className = classe; }
    if (texto !== undefined) { el.textContent = texto; }
    return el;
  }
  function $(id) { return document.getElementById(id); }
  function brl(centavos) {
    return "R$ " + String(Math.floor(centavos / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "," + ("0" + (centavos % 100)).slice(-2);
  }
  function achar(lista, id) { return lista.filter(function (p) { return p.id === id; })[0]; }
  function limpar(texto, limite) { return String(texto).replace(/\s+/g, " ").trim().slice(0, limite); }
  function senhaTexto(n) { return "#" + ("00" + n).slice(-3); }

  function lancheNovo(id) { return { id: id || "xburger", ponto: "ponto", sem: [], com: [], combo: false, bebida: "" }; }
  function estadoInicial() {
    return {
      tela: "caixa", proxima: 42, montar: lancheNovo(), pedido: [], cliente: "Marina Exemplo", endereco: "Rua Modelo, 100",
      entregar: true, bairro: "", forma: "Pix", tour: -1,
      cozinha: [
        { senha: 39, etapa: "chapa", minutos: 28, quem: "Balcão · Rita Fictícia", itens: [{ qtd: 1, nome: "X-Salada", marcas: ["AO PONTO", "SEM PICLES"], extras: ["Ovo"] }] },
        { senha: 40, etapa: "chapa", minutos: 17, quem: "Entrega · Bruno Modelo", itens: [{ qtd: 1, nome: "Duplo Cheddar", marcas: ["MAL PASSADO"], extras: ["Bacon"] }] },
        { senha: 41, etapa: "fila", minutos: 6, quem: "Balcão · Lia Exemplo", itens: [{ qtd: 2, nome: "Hot Dog Completo", marcas: [], extras: [] }] },
        { senha: 38, etapa: "pronto", minutos: 10, quem: "Balcão · Paulo Demonstração", itens: [{ qtd: 2, nome: "X-Bacon", marcas: ["BEM PASSADO"], extras: [] }] }
      ]
    };
  }
  function carregar() {
    try {
      var salvo = JSON.parse(window.sessionStorage.getItem(CHAVE) || "null");
      if (salvo && salvo.montar && salvo.pedido && salvo.cozinha) { return salvo; }
    } catch (_e) { /* começa do zero */ }
    return estadoInicial();
  }
  function salvar() {
    try { window.sessionStorage.setItem(CHAVE, JSON.stringify(estado)); } catch (_e) { /* aba sem espaço */ }
  }

  var estado = carregar();

  function erro(id, texto) {
    $(id).textContent = texto;
    $(id).hidden = !texto;
  }
  function botao(classe, texto, atributo, valor, marcado) {
    var b = criar("button", classe, texto.replace("R$ ", "R$\u00a0"));   /* o preço nunca quebra em duas linhas */
    b.type = "button";
    b.setAttribute(atributo, String(valor));
    if (marcado !== undefined) { b.setAttribute("aria-pressed", String(marcado)); }
    return b;
  }

  /* ------------------------------------------------------------------ Contas */
  function precoLanche(m) {
    return achar(LANCHES, m.id).centavos + m.com.reduce(function (t, e) { return t + EXTRAS[e][1]; }, 0) + (m.combo ? COMBO.centavos : 0);
  }
  function resumoLanche(m) {
    return [PONTOS[m.ponto]].concat(m.sem.map(function (r) { return RETIRAR[r]; }), m.com.map(function (e) { return "+ " + EXTRAS[e][0]; }),
      m.combo ? ["Combo: " + COMBO.nome + (m.bebida ? " + " + BEBIDAS[m.bebida] : "")] : []).join(" · ");
  }
  function produtos() { return estado.pedido.reduce(function (t, l) { return t + l.qtd * l.centavos; }, 0); }
  function taxa() { return estado.entregar && estado.pedido.length && estado.bairro ? BAIRROS[estado.bairro].taxa : 0; }

  function lancarLinha(linha) {
    var igual = estado.pedido.filter(function (l) { return l.nome === linha.nome && l.resumo === linha.resumo; })[0];
    if (igual) { igual.qtd += 1; } else { estado.pedido.push(linha); }
    erro("caixa-erro", "");
  }
  function lancarLanche() {
    var m = estado.montar;
    if (m.combo && !m.bebida) { erro("montar-erro", "Escolha a bebida do combo."); return; }
    erro("montar-erro", "");
    lancarLinha({ nome: achar(LANCHES, m.id).nome, qtd: 1, centavos: precoLanche(m), resumo: resumoLanche(m), cozinha: true,
      marcas: [PONTOS[m.ponto]].concat(m.sem.map(function (r) { return RETIRAR[r]; })).map(function (t) { return t.toUpperCase(); }),
      extras: m.com.map(function (e) { return EXTRAS[e][0]; }), combo: m.combo ? COMBO.nome + " + " + BEBIDAS[m.bebida] : "" });
    estado.montar = lancheNovo();
    if (estado.tour === 0 || estado.tour === 1) { estado.tour = 2; }
  }
  function receber() {
    if (!estado.pedido.length) { erro("caixa-erro", "Lance pelo menos um item no pedido."); return; }
    if (estado.entregar && !estado.bairro) { erro("caixa-erro", "Escolha o bairro para somar a taxa de entrega."); return; }
    if (estado.entregar && !limpar(estado.endereco, 100)) { erro("caixa-erro", "Informe o endereço da entrega."); return; }
    erro("caixa-erro", "");
    var pedido = {
      senha: estado.proxima, etapa: "fila", minutos: 0, itens: estado.pedido,
      quem: (estado.entregar ? "Entrega" : "Balcão") + " · " + (limpar(estado.cliente, 60) || "Cliente")
    };
    var preparar = estado.pedido.some(function (l) { return l.cozinha; });
    var resumo = "Recebido: " + brl(produtos() + taxa()) + " em " + estado.forma + (taxa() ? ", com taxa de " + brl(taxa()) : "") + ".";
    estado.pedido = [];
    if (!preparar) {
      abrirRecibo("Venda recebida", "Só itens de balcão: nada foi para a cozinha.", resumo);
      return;
    }
    estado.proxima += 1;
    estado.cozinha.push(pedido);
    estado.tela = "cozinha";
    if (estado.tour >= 0) { estado.tour = 3; }
    abrirRecibo("Comanda da Chapa " + senhaTexto(pedido.senha), comanda(pedido), resumo);
  }
  function comanda(p) {
    var chapa = p.itens.filter(function (i) { return i.cozinha !== false; });
    var balcao = p.itens.filter(function (i) { return i.cozinha === false; });
    return ["HAMBURGUERIA MODELO", "COMANDA DA CHAPA", "SENHA " + senhaTexto(p.senha), p.quem, "--------------------------------"].concat(
      chapa.map(function (i) {
        return [i.qtd + "x " + i.nome].concat(i.marcas.map(function (m) { return "   [ " + m + " ]"; }), i.extras.map(function (e) { return "   + " + e; }),
          i.combo ? ["   Combo: " + i.combo] : []).join("\n");
      }),
      balcao.length ? ["--------------------------------", "SEPARAR NO BALCÃO"].concat(balcao.map(function (i) { return i.qtd + "x " + i.nome; })) : [],
      ["--------------------------------", "Comanda sem preço · dados de exemplo"]).join("\n");
  }

  /* ------------------------------------------------------------------ Telas */
  function cartao(p, atributo, marcado) {
    var b = criar("button", "ln-produto");
    b.type = "button";
    b.setAttribute(atributo, p.id);
    if (marcado !== undefined) { b.setAttribute("aria-pressed", String(marcado)); }
    var img = criar("img");
    img.src = ICONES + p.icone;
    img.alt = "";
    b.appendChild(img);
    b.appendChild(criar("strong", "", p.nome));
    b.appendChild(criar("span", "ln-num", brl(p.centavos)));
    return b;
  }
  function opcoes(id, mapa, atributo, marcado, rotulo) {
    var caixa = $(id);
    caixa.textContent = "";
    Object.keys(mapa).forEach(function (k) { caixa.appendChild(botao("ln-opcao", rotulo(mapa[k]), atributo, k, marcado(k))); });
  }
  function igualA(valor) { return function (k) { return k === valor; }; }
  function dentroDe(lista) { return function (k) { return lista.indexOf(k) >= 0; }; }
  function texto(v) { return v; }

  function desenharCaixa() {
    var m = estado.montar;
    var lanches = $("caixa-lanches");
    var simples = $("caixa-simples");
    lanches.textContent = "";
    simples.textContent = "";
    LANCHES.forEach(function (p) { lanches.appendChild(cartao(p, "data-lanche", p.id === m.id)); });
    SIMPLES.forEach(function (p) { simples.appendChild(cartao(p, "data-simples")); });

    $("montar-nome").textContent = achar(LANCHES, m.id).nome + " do jeito do cliente";
    opcoes("montar-ponto", PONTOS, "data-ponto", igualA(m.ponto), texto);
    opcoes("montar-retirar", RETIRAR, "data-retirar", dentroDe(m.sem), texto);
    opcoes("montar-extras", EXTRAS, "data-extra", dentroDe(m.com), function (e) { return e[0] + " + " + brl(e[1]); });
    opcoes("montar-combo", { nao: "Só o lanche", sim: "Com batata e bebida + " + brl(COMBO.centavos) }, "data-combo", igualA(m.combo ? "sim" : "nao"), texto);
    opcoes("montar-bebida", BEBIDAS, "data-bebida", igualA(m.bebida), texto);
    $("montar-bloco-bebida").hidden = !m.combo;
    $("montar-total").textContent = brl(precoLanche(m));
    $("montar-resumo").textContent = resumoLanche(m);

    var lista = $("pedido-lista");
    lista.textContent = "";
    estado.pedido.forEach(function (l, n) {
      var li = criar("li", "ln-item");
      var topo = criar("div", "ln-item-topo");
      topo.appendChild(criar("strong", "", l.qtd + "x " + l.nome));
      topo.appendChild(criar("strong", "ln-num", brl(l.qtd * l.centavos)));
      var tirar = botao("btn btn-sm btn-outline-secondary", "Tirar 1", "data-tirar", n);
      tirar.setAttribute("aria-label", "Tirar 1 " + l.nome);
      topo.appendChild(tirar);
      li.appendChild(topo);
      if (l.resumo) { li.appendChild(criar("small", "", l.resumo)); }
      lista.appendChild(li);
    });
    if (!estado.pedido.length) { lista.appendChild(criar("li", "ln-vazio", "Pedido vazio. Monte um lanche ou toque em um item.")); }

    $("pedido-produtos").textContent = brl(produtos());
    $("pedido-taxa").textContent = brl(taxa());
    $("pedido-total").textContent = brl(produtos() + taxa());
    ["cliente", "endereco"].forEach(function (c) {
      if ($("caixa-" + c) !== document.activeElement) { $("caixa-" + c).value = estado[c]; }
    });
    $("caixa-forma").value = estado.forma;
    $("caixa-entregar").checked = estado.entregar;
    $("caixa-bairro").value = estado.bairro;
    $("caixa-bairro").disabled = !estado.entregar;
    $("caixa-endereco").disabled = !estado.entregar;
    $("caixa-tempo").textContent = !estado.entregar ? "" : estado.bairro
      ? "Taxa de " + brl(BAIRROS[estado.bairro].taxa) + " · cerca de " + BAIRROS[estado.bairro].tempo + " min"
      : "A taxa e o tempo aparecem ao escolher o bairro.";
  }
  function desenharCozinha() {
    Object.keys(ETAPAS).forEach(function (etapa) {
      var coluna = $("cozinha-" + etapa);
      var pedidos = estado.cozinha.filter(function (p) { return p.etapa === etapa; });
      coluna.textContent = "";
      $("qtd-" + etapa).textContent = String(pedidos.length);
      pedidos.forEach(function (p) {
        var nivel = p.etapa === "pronto" || p.minutos < 15 ? "normal" : p.minutos < 25 ? "atencao" : "atrasado";
        var li = criar("li", "ln-senha ln-espera-" + nivel);
        var topo = criar("div", "ln-senha-topo");
        topo.appendChild(criar("strong", "", senhaTexto(p.senha)));
        topo.appendChild(criar("span", "ln-tempo", p.minutos + " min" + { normal: "", atencao: " · atenção", atrasado: " · atrasado" }[nivel]));
        li.appendChild(topo);
        li.appendChild(criar("small", "", p.quem));
        p.itens.forEach(function (i) {
          li.appendChild(criar("p", "ln-prato", i.qtd + "x " + i.nome));
          var marcas = criar("div", "ln-marcas");
          (i.marcas || []).forEach(function (t) { marcas.appendChild(criar("span", "ln-marca", t)); });
          (i.extras || []).forEach(function (t) { marcas.appendChild(criar("span", "ln-marca ln-marca-extra", "+ " + t.toUpperCase())); });
          li.appendChild(marcas);
          if (i.combo) { li.appendChild(criar("small", "", "Combo: " + i.combo)); }
        });
        var b = botao("btn btn-primary w-100 fw-semibold mt-2", ETAPAS[etapa][1], "data-avancar", p.senha);
        b.setAttribute("aria-label", ETAPAS[etapa][1] + ": senha " + senhaTexto(p.senha));
        li.appendChild(b);
        coluna.appendChild(li);
      });
      if (!pedidos.length) { coluna.appendChild(criar("li", "ln-vazio", "Nenhuma senha aqui.")); }
    });
  }
  function desenharBairros() {
    var lista = $("bairros-lista");
    lista.textContent = "";
    Object.keys(BAIRROS).forEach(function (k) {
      var b = BAIRROS[k];
      var li = criar("li", "ln-linha");
      li.appendChild(criar("strong", "", b.nome));
      li.appendChild(criar("span", "", "cerca de " + b.tempo + " min"));
      li.appendChild(criar("strong", "ln-num", brl(b.taxa)));
      lista.appendChild(li);
    });
  }

  /* ------------------------------------------------------------------ Tour, telas e eventos */
  function abrirRecibo(titulo, papel, resumo) {
    $("titulo-recibo").textContent = titulo;
    $("texto-recibo").textContent = papel;
    $("resumo-recibo").textContent = resumo;
    $("modal-recibo").hidden = false;
    $("btn-fechar-recibo").focus();
  }
  function desenharTour() {
    var visto = false;
    try { visto = window.sessionStorage.getItem(CHAVE_TOUR) === "1"; } catch (_e) { /* sem memória */ }
    var ativo = estado.tour >= 0;
    $("tour-convite").hidden = ativo || visto;
    $("tour-ativo").hidden = !ativo;
    if (!ativo) { return; }
    var passo = PASSOS[estado.tour];
    $("tour-passo").textContent = "Passo " + (estado.tour + 1) + " de " + PASSOS.length;
    $("tour-titulo").textContent = passo.titulo;
    $("tour-texto").textContent = passo.texto;
    $("tour-anterior").disabled = estado.tour === 0;
    $("tour-proximo").hidden = estado.tour === PASSOS.length - 1;
    $("tour-assinar").hidden = estado.tour !== PASSOS.length - 1;
  }
  function irParaPasso(n) {
    estado.tour = n;
    if (n >= 0) { estado.tela = PASSOS[n].tela; } else {
      try { window.sessionStorage.setItem(CHAVE_TOUR, "1"); } catch (_e) { /* sem memória */ }
    }
  }
  /* Depois de redesenhar, o foco volta para o mesmo botão: quem usa teclado não perde o lugar. */
  function chaveDoFoco() {
    var a = document.activeElement;
    var attr = a && a.tagName === "BUTTON" ? Array.prototype.filter.call(a.attributes, function (x) { return x.name.indexOf("data-") === 0; })[0] : null;
    return attr ? "[" + attr.name + "=\"" + attr.value + "\"]" : "";
  }
  function desenhar() {
    var foco = chaveDoFoco();
    Array.prototype.forEach.call(document.querySelectorAll("[data-painel]"), function (s) {
      s.hidden = s.getAttribute("data-painel") !== estado.tela;
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-tela]"), function (b) {
      var ativa = b.getAttribute("data-tela") === estado.tela;
      b.classList.toggle("active", ativa);
      if (ativa) { b.setAttribute("aria-current", "page"); } else { b.removeAttribute("aria-current"); }
    });
    desenharCaixa();
    desenharCozinha();
    desenharBairros();
    desenharTour();
    salvar();
    if (foco && document.activeElement === document.body && document.querySelector(foco)) { document.querySelector(foco).focus({ preventScroll: true }); }
  }
  function alternar(lista, valor) {
    if (lista.indexOf(valor) >= 0) { lista.splice(lista.indexOf(valor), 1); } else { lista.push(valor); }
    if (estado.tour === 0) { estado.tour = 1; }
  }

  var ACOES = {
    "tela": function (v) { estado.tela = v; $("navbar-linha").classList.remove("show"); $("navbar-toggler").setAttribute("aria-expanded", "false"); },
    "lanche": function (id) { estado.montar = lancheNovo(id); erro("montar-erro", ""); },
    "ponto": function (v) { estado.montar.ponto = v; },
    "retirar": function (v) { alternar(estado.montar.sem, v); },
    "extra": function (v) { alternar(estado.montar.com, v); },
    "combo": function (v) { estado.montar.combo = v === "sim"; if (v !== "sim") { estado.montar.bebida = ""; erro("montar-erro", ""); } },
    "bebida": function (v) { estado.montar.bebida = v; erro("montar-erro", ""); },
    "simples": function (id) {
      var p = achar(SIMPLES, id);
      lancarLinha({ nome: p.nome, qtd: 1, centavos: p.centavos, resumo: "", cozinha: p.cozinha, marcas: [], extras: [], combo: "" });
    },
    "tirar": function (n) {
      var i = parseInt(n, 10);
      estado.pedido[i].qtd -= 1;
      if (!estado.pedido[i].qtd) { estado.pedido.splice(i, 1); }
      erro("caixa-erro", "");
    },
    "avancar": function (n) {
      var p = estado.cozinha.filter(function (x) { return x.senha === parseInt(n, 10); })[0];
      p.etapa = ETAPAS[p.etapa][0];
      if (p.etapa === "entregue") { estado.cozinha.splice(estado.cozinha.indexOf(p), 1); }
    }
  };
  var CLIQUES = {
    "montar-lancar": lancarLanche,
    "caixa-receber": receber,
    "btn-ver-tour": function () { irParaPasso(0); },
    "tour-iniciar": function () { irParaPasso(0); },
    "tour-pular": function () { irParaPasso(-1); },
    "tour-fechar": function () { irParaPasso(-1); },
    "tour-anterior": function () { irParaPasso(Math.max(0, estado.tour - 1)); },
    "tour-proximo": function () { irParaPasso(Math.min(PASSOS.length - 1, estado.tour + 1)); },
    "btn-fechar-recibo": function () { $("modal-recibo").hidden = true; },
    "navbar-toggler": function () {
      var aberto = $("navbar-linha").classList.toggle("show");
      $("navbar-toggler").setAttribute("aria-expanded", String(aberto));
    },
    "btn-reiniciar": function () {
      try { window.sessionStorage.removeItem(CHAVE_TOUR); } catch (_e) { /* sem memória */ }
      estado = estadoInicial();
      erro("caixa-erro", "");
      erro("montar-erro", "");
    }
  };

  document.addEventListener("click", function (ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest("button") : null;
    if (!b || b.disabled) { return; }
    if (CLIQUES[b.id]) { CLIQUES[b.id](); desenhar(); return; }
    Object.keys(ACOES).some(function (nome) {
      var valor = b.getAttribute("data-" + nome);
      if (valor === null) { return false; }
      ACOES[nome](valor);
      desenhar();
      return true;
    });
  });
  document.addEventListener("input", function (ev) {
    var campo = /^caixa-(cliente|endereco|forma|entregar|bairro)$/.exec(ev.target.id || "");
    if (!campo) { return; }
    estado[campo[1]] = campo[1] === "entregar" ? ev.target.checked : ev.target.value;
    if (campo[1] === "entregar" || campo[1] === "bairro") { erro("caixa-erro", ""); desenhar(); } else { salvar(); }
  });
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape") { $("modal-recibo").hidden = true; }
  });
  document.addEventListener("DOMContentLoaded", desenhar);
})();
