/* Demonstração interativa do Fluxo Assistência Técnica & Oficina (v0.17.0).
 * 100% no navegador (sessionStorage), zero rede, zero CDN, CSP estrita. Dinheiro sempre em centavos inteiros.
 */
(function () {
  "use strict";

  var CHAVE = "fluxo_demo_assistencia_v1";
  var CHAVE_TOUR = "fluxo_demo_assistencia_tour_v1";
  var ICONES = "../../assets/img/assistencia/";
  var DIA_MS = 86400000;

  var PECAS = [
    { id: "tela", nome: "Tela para Celular Modelo A1", icone: "tela.svg", centavos: 24990, estoque: 8 },
    { id: "bateria", nome: "Bateria para Celular Modelo A1", icone: "bateria.svg", centavos: 9990, estoque: 14 },
    { id: "conector", nome: "Conector de Carga Tipo C", icone: "placa.svg", centavos: 3990, estoque: 30 },
    { id: "cabo", nome: "Cabo USB Tipo C 1 m", icone: "cabo.svg", centavos: 2490, estoque: 40 }
  ];
  var STATUS = {
    aberta: "Aberta", em_diagnostico: "Em diagnóstico", aguardando_aprovacao: "Aguardando aprovação",
    em_reparo: "Em reparo", pronta: "Pronta", entregue: "Entregue"
  };
  /* situação atual -> [próxima, texto do botão] */
  var PROXIMO = {
    aberta: ["em_diagnostico", "Iniciar diagnóstico"],
    em_diagnostico: ["aguardando_aprovacao", "Pedir aprovação do cliente"],
    aguardando_aprovacao: ["em_reparo", "Cliente aprovou: iniciar reparo"],
    em_reparo: ["pronta", "Marcar como pronta"]
  };
  var FORMAS = { pix: "Pix", dinheiro: "Dinheiro", debito: "Débito", credito: "Crédito", fiado: "Fiado (a receber)" };

  var PASSOS = [
    { tela: "fila", titulo: "1. Abra a Ordem de Serviço",
      texto: "O formulário já vem preenchido com um celular que não acende. Clique em Abrir OS: o protocolo sai em duas vias, do cliente e da loja." },
    { tela: "ordem", titulo: "2. Lance a peça e a mão de obra",
      texto: "Separe a tela (ela sai do estoque na hora) e inclua a troca por R$ 120,00. O total da OS é somado sozinho." },
    { tela: "ordem", titulo: "3. Avance até Pronta e receba",
      texto: "Use o botão do próximo passo até a OS ficar Pronta. Depois escolha a forma de pagamento e clique em Fechar e entregar." },
    { tela: "garantias", titulo: "4. Garantia de 90 dias, contada da entrega",
      texto: "Busque pelo cliente, pelo número da OS ou pela série. Se o aparelho voltar, o retorno abre ligado ao conserto original, começando em R$ 0,00." }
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
  function pecaDe(id) { return PECAS.filter(function (p) { return p.id === id; })[0]; }
  /* "120,00" ou "1.250" -> centavos inteiros; null quando não é um valor positivo. */
  function lerCentavos(texto) {
    var t = String(texto).replace(/R\$|\s/g, "").replace(/\.(?=\d{3}(?:\D|$))/g, "");
    var m = /^(\d{1,6})(?:[.,](\d{1,2}))?$/.exec(t);
    var n = m ? parseInt(m[1], 10) * 100 + parseInt(((m[2] || "") + "00").slice(0, 2), 10) : 0;
    return n > 0 ? n : null;
  }
  function codigo(numero) { return "OS-" + ("000" + numero).slice(-4); }
  function data(ms) { return new Date(ms).toLocaleDateString("pt-BR"); }
  function limpar(texto, limite) { return String(texto).replace(/\s+/g, " ").trim().slice(0, limite); }

  function estadoInicial() {
    var hoje = Date.now();
    var estoque = {};
    PECAS.forEach(function (p) { estoque[p.id] = p.estoque; });
    return {
      tela: "fila", aberta: 0, proxima: 43, busca: "", estoque: estoque, servico: { descricao: "Troca de tela", valor: "120,00" }, forma: "pix",
      form: { cliente: "Marina Exemplo", equipamento: "Celular Modelo A1 preto", serie: "000000000000017", defeito: "Caiu e a tela não acende", acessorios: "Carregador e capa" },
      ordens: [
        { numero: 42, cliente: "Paulo Demonstração", equipamento: "Notebook N14 prata", serie: "DEMO-N14-07", defeito: "Desliga sozinho", acessorios: "Fonte", status: "em_reparo", entrada: hoje - 2 * DIA_MS, garantia: 90, itens: [{ tipo: "servico", nome: "Limpeza interna e troca de pasta", centavos: 11000 }] },
        { numero: 41, cliente: "Rita Fictícia", equipamento: "Tablet T8", serie: "DEMO-T8-19", defeito: "Não carrega", acessorios: "Capa", status: "entregue", entrada: hoje - 82 * DIA_MS, entrega: hoje - 78 * DIA_MS, garantia: 90, forma: "pix", itens: [{ tipo: "peca", id: "conector", nome: "Conector de Carga Tipo C", centavos: 3990 }, { tipo: "servico", nome: "Troca do conector", centavos: 9000 }] },
        { numero: 40, cliente: "Carlos Amostra", equipamento: "Celular Modelo B2", serie: "000000000000033", defeito: "Bateria acaba rápido", acessorios: "", status: "entregue", entrada: hoje - 104 * DIA_MS, entrega: hoje - 100 * DIA_MS, garantia: 90, forma: "dinheiro", itens: [{ tipo: "peca", id: "bateria", nome: "Bateria para Celular Modelo A1", centavos: 9990 }, { tipo: "servico", nome: "Troca de bateria", centavos: 6000 }] }
      ],
      caixa: [], tour: -1
    };
  }
  function carregar() {
    try {
      var salvo = JSON.parse(window.sessionStorage.getItem(CHAVE) || "null");
      if (salvo && salvo.ordens && salvo.form && salvo.estoque) { return salvo; }
    } catch (_e) { /* começa do zero */ }
    return estadoInicial();
  }
  function salvar() {
    try { window.sessionStorage.setItem(CHAVE, JSON.stringify(estado)); } catch (_e) { /* aba sem espaço */ }
  }

  var estado = carregar();
  var relogioAviso = null;

  function avisar(texto) {
    var el = $("at-toast");
    el.textContent = texto;
    el.hidden = false;
    if (relogioAviso) { window.clearTimeout(relogioAviso); }
    relogioAviso = window.setTimeout(function () { el.hidden = true; }, 3600);
  }
  function mostrarErro(id, texto) {
    $(id).textContent = texto;
    $(id).hidden = !texto;
  }
  function ordemDe(numero) { return estado.ordens.filter(function (o) { return o.numero === numero; })[0]; }
  function total(o) { return o.itens.reduce(function (t, i) { return t + i.centavos; }, 0); }
  function linhaDupla(titulo, detalhe) {
    var nome = criar("span", "", titulo);
    nome.appendChild(criar("small", "", detalhe));
    return nome;
  }
  function botao(classe, texto, atributo, valor, rotulo) {
    var b = criar("button", classe, texto);
    b.type = "button";
    b.setAttribute(atributo, String(valor));
    if (rotulo) { b.setAttribute("aria-label", rotulo); }
    return b;
  }
  function selo(o) {
    if (!o.garantia) { return { texto: "Sem garantia", vigente: false }; }
    var inicio = new Date(o.entrega).setHours(12, 0, 0, 0);
    var faltam = o.garantia - Math.round((new Date().setHours(12, 0, 0, 0) - inicio) / DIA_MS);
    if (faltam < 0) { return { texto: "Garantia vencida", vigente: false }; }
    return { texto: faltam === 0 ? "Na Garantia — último dia" : "Na Garantia — falta" + (faltam === 1 ? " 1 dia" : "m " + faltam + " dias"), vigente: true };
  }

  /* ------------------------------------------------------------------ Abertura e fila */
  function protocolo(o) {
    function via(nome) {
      return ["PROTOCOLO DE ENTRADA · " + codigo(o.numero), nome, "--------------------------------", "Cliente: " + o.cliente, "Equipamento: " + o.equipamento,
        "Série/IMEI: " + (o.serie || "não informado"), "Defeito: " + o.defeito, "Ficou na loja: " + (o.acessorios || "nada além do equipamento"),
        o.origem ? "Retorno em garantia da " + codigo(o.origem) : "O conserto só começa com a sua aprovação.", "", "Assinatura: ____________________"].join("\n");
    }
    return via("VIA DO CLIENTE") + "\n\n- - - - - - - corte aqui - - - - - - -\n\n" + via("VIA DA LOJA") + "\n\nNão é cupom fiscal · dados de exemplo";
  }
  function abrirOs() {
    var f = estado.form;
    var nova = { numero: estado.proxima, cliente: limpar(f.cliente, 60), equipamento: limpar(f.equipamento, 80), serie: limpar(f.serie, 40),
      defeito: limpar(f.defeito, 160), acessorios: limpar(f.acessorios, 120), status: "aberta", entrada: Date.now(), garantia: 90, itens: [] };
    if (!nova.cliente || !nova.equipamento || !nova.defeito) {
      mostrarErro("nova-erro", "Preencha o cliente, o equipamento e o defeito.");
      return;
    }
    mostrarErro("nova-erro", "");
    guardar(nova);
    if (estado.tour === 0) { estado.tour = 1; }
  }
  function guardar(nova) {
    estado.ordens.unshift(nova);
    estado.proxima += 1;
    estado.aberta = nova.numero;
    estado.tela = "ordem";
    abrirRecibo("Protocolo " + codigo(nova.numero) + " em duas vias", protocolo(nova));
  }
  function desenharFila() {
    ["cliente", "equipamento", "serie", "defeito", "acessorios"].forEach(function (c) {
      if ($("nova-" + c) !== document.activeElement) { $("nova-" + c).value = estado.form[c]; }
    });
    var lista = $("fila-lista");
    lista.textContent = "";
    var ativas = estado.ordens.filter(function (o) { return o.status !== "entregue"; });
    ativas.forEach(function (o) {
      var li = criar("li", "at-linha");
      li.appendChild(linhaDupla(codigo(o.numero) + " · " + o.cliente, o.equipamento + " · " + o.defeito));
      li.appendChild(criar("span", "at-selo at-selo-" + o.status, STATUS[o.status]));
      li.appendChild(botao("btn btn-sm btn-outline-secondary", "Abrir", "data-ordem", o.numero, "Abrir " + codigo(o.numero)));
      lista.appendChild(li);
    });
    if (!ativas.length) { lista.appendChild(criar("li", "at-vazio", "Bancada livre. Abra uma nova Ordem de Serviço.")); }
    $("fila-total").textContent = String(ativas.length);
  }

  /* ------------------------------------------------------------------ Dentro da OS */
  function ordemAtual() {
    return ordemDe(estado.aberta) || estado.ordens.filter(function (o) { return o.status !== "entregue"; })[0] || estado.ordens[0];
  }
  function editavel(o) { return o.status !== "pronta" && o.status !== "entregue"; }
  function separar(id) {
    var o = ordemAtual();
    var p = pecaDe(id);
    if (!editavel(o) || estado.estoque[id] < 1) { return; }
    estado.estoque[id] -= 1;
    o.itens.push({ tipo: "peca", id: id, nome: p.nome, centavos: o.origem ? 0 : p.centavos });
    avisar(p.nome + ": saiu do estoque para a " + codigo(o.numero) + ".");
  }
  function incluirServico() {
    var o = ordemAtual();
    var nome = limpar(estado.servico.descricao, 80);
    var valor = o.origem ? 0 : lerCentavos(estado.servico.valor);
    if (!editavel(o)) { return; }
    if (!nome || valor === null) { mostrarErro("servico-erro", "Escreva o serviço e um valor maior que zero, por exemplo 120,00."); return; }
    mostrarErro("servico-erro", "");
    o.itens.push({ tipo: "servico", nome: nome, centavos: valor });
  }
  function tirar(indice) {
    var o = ordemAtual();
    if (!editavel(o)) { return; }
    var item = o.itens.splice(parseInt(indice, 10), 1)[0];
    if (item && item.tipo === "peca") {
      estado.estoque[item.id] += 1;
      avisar(item.nome + ": voltou para o estoque.");
    }
  }
  function avancar() {
    var o = ordemAtual();
    var passo = PROXIMO[o.status];
    if (!passo) { return; }
    if (passo[0] === "aguardando_aprovacao" && !o.itens.length) {
      mostrarErro("servico-erro", "Coloque a peça ou a mão de obra antes de pedir a aprovação.");
      return;
    }
    mostrarErro("servico-erro", "");
    o.status = passo[0];
    if (estado.tour === 1) { estado.tour = 2; }
  }
  function fechar() {
    var o = ordemAtual();
    if (o.status !== "pronta") { return; }          /* segundo clique não cobra de novo */
    o.status = "entregue";
    o.entrega = Date.now();
    o.forma = estado.forma;
    if (total(o)) { estado.caixa.unshift({ numero: o.numero, forma: o.forma, centavos: total(o) }); }
    if (estado.tour === 2) { estado.tour = 3; estado.tela = "garantias"; }
    abrirRecibo("Entrega e garantia " + codigo(o.numero), comprovante(o));
  }
  function comprovante(o) {
    return ["BANCADA MODELO EXEMPLO", "ENTREGA E GARANTIA · " + codigo(o.numero), "--------------------------------", "Cliente: " + o.cliente, "Equipamento: " + o.equipamento, ""]
      .concat(o.itens.map(function (i) { return i.nome + "\n   " + (o.origem ? "coberto pela garantia" : brl(i.centavos)); }),
        ["--------------------------------", "TOTAL: " + brl(total(o)) + (total(o) ? " · " + FORMAS[o.forma] : ""), "",
          "GARANTIA DE " + o.garantia + " DIAS", "Válida até " + data(o.entrega + o.garantia * DIA_MS), "", "Não é cupom fiscal · dados de exemplo"]).join("\n");
  }
  function desenharOrdem() {
    var o = ordemAtual();
    var pode = editavel(o);
    estado.aberta = o.numero;
    $("titulo-ordem").textContent = codigo(o.numero) + " · " + o.cliente;
    $("ordem-resumo").textContent = o.equipamento + " · " + o.defeito + (o.origem ? " · Retorno em garantia da " + codigo(o.origem) : "");
    $("ordem-status").textContent = STATUS[o.status];
    $("ordem-status").className = "at-selo at-selo-" + o.status;
    var trilha = $("ordem-trilha");
    trilha.textContent = "";
    var nomes = Object.keys(STATUS);
    nomes.forEach(function (s, i) {
      var li = criar("li", i <= nomes.indexOf(o.status) ? "feito" : "", STATUS[s]);
      if (s === o.status) { li.setAttribute("aria-current", "step"); }
      trilha.appendChild(li);
    });
    var vitrine = $("ordem-pecas");
    vitrine.textContent = "";
    PECAS.forEach(function (p) {
      var bloco = criar("div", "at-peca");
      var img = criar("img");
      img.src = ICONES + p.icone;
      img.alt = "";
      bloco.appendChild(img);
      bloco.appendChild(criar("strong", "", p.nome));
      bloco.appendChild(criar("span", "at-peca-preco at-num", brl(p.centavos)));
      bloco.appendChild(criar("small", "d-block text-body-secondary", "Estoque: " + estado.estoque[p.id]));
      var b = botao("btn btn-sm btn-primary w-100 mt-2", "Separar", "data-separar", p.id, "Separar " + p.nome);
      b.disabled = !pode || estado.estoque[p.id] < 1;
      bloco.appendChild(b);
      vitrine.appendChild(bloco);
    });
    ["descricao", "valor"].forEach(function (c) {
      if ($("servico-" + c) !== document.activeElement) { $("servico-" + c).value = estado.servico[c]; }
      $("servico-" + c).disabled = !pode;
    });
    $("servico-incluir").disabled = !pode;
    var lista = $("ordem-itens");
    lista.textContent = "";
    o.itens.forEach(function (i, n) {
      var li = criar("li", "at-linha");
      li.appendChild(linhaDupla(i.nome, (i.tipo === "peca" ? "Peça do estoque" : "Mão de obra") + (o.origem ? " · coberto pela garantia" : "")));
      li.appendChild(criar("strong", "at-num", brl(i.centavos)));
      if (pode) { li.appendChild(botao("btn btn-sm btn-outline-secondary", "Tirar", "data-tirar", n, "Tirar " + i.nome)); }
      lista.appendChild(li);
    });
    if (!o.itens.length) { lista.appendChild(criar("li", "at-vazio", "Separe uma peça ou inclua a mão de obra.")); }
    $("ordem-total").textContent = brl(total(o));
    var passo = PROXIMO[o.status];
    $("ordem-avancar").hidden = !passo;
    if (passo) { $("ordem-avancar").textContent = passo[1]; }
    $("ordem-fechamento").hidden = o.status !== "pronta";
    $("ordem-forma").value = estado.forma;
    $("ordem-entregue").hidden = o.status !== "entregue";
    if (o.status === "entregue") { $("ordem-entregue").textContent = "Entregue em " + data(o.entrega) + ". " + selo(o).texto + "."; }
    var caixa = $("ordem-caixa");
    caixa.textContent = "";
    estado.caixa.slice(0, 5).forEach(function (v) {
      var li = criar("li", "at-linha");
      li.appendChild(linhaDupla(codigo(v.numero), FORMAS[v.forma]));
      li.appendChild(criar("strong", "at-num", brl(v.centavos)));
      caixa.appendChild(li);
    });
    if (!estado.caixa.length) { caixa.appendChild(criar("li", "at-vazio", "Nenhuma OS recebida hoje.")); }
  }

  /* ------------------------------------------------------------------ Garantias */
  function desenharGarantias() {
    var termo = estado.busca.toLowerCase().trim();
    if ($("garantia-busca") !== document.activeElement) { $("garantia-busca").value = estado.busca; }
    var lista = $("garantia-lista");
    lista.textContent = "";
    var achadas = estado.ordens.filter(function (o) {
      return o.status === "entregue" && (codigo(o.numero) + " " + o.cliente + " " + o.equipamento + " " + o.serie).toLowerCase().indexOf(termo) >= 0;
    });
    achadas.forEach(function (o) {
      var s = selo(o);
      var li = criar("li", "at-linha at-linha-garantia");
      li.appendChild(linhaDupla(codigo(o.numero) + " · " + o.cliente, o.equipamento + " · série " + (o.serie || "não informada") + " · entregue em " + data(o.entrega)));
      li.appendChild(criar("span", "at-selo " + (s.vigente ? "at-selo-ok" : "at-selo-fim"), s.texto));
      var acoes = criar("span", "at-acoes");
      acoes.appendChild(botao("btn btn-sm btn-outline-secondary", "Comprovante", "data-comprovante", o.numero, "Ver comprovante da " + codigo(o.numero)));
      var b = botao("btn btn-sm btn-primary", "Abrir retorno", "data-retorno", o.numero, "Abrir retorno da " + codigo(o.numero));
      b.disabled = !s.vigente;
      acoes.appendChild(b);
      li.appendChild(acoes);
      lista.appendChild(li);
    });
    if (!achadas.length) { lista.appendChild(criar("li", "at-vazio", "Nada encontrado. Tente o nome do cliente ou o número da OS.")); }
  }
  function retorno(numero) {
    var o = ordemDe(parseInt(numero, 10));
    if (!o || !selo(o).vigente) { return; }
    guardar({ numero: estado.proxima, cliente: o.cliente, equipamento: o.equipamento, serie: o.serie, defeito: "Voltou com o mesmo defeito", acessorios: "",
      status: "aberta", entrada: Date.now(), garantia: 90, itens: [], origem: o.numero });
  }

  /* ------------------------------------------------------------------ Tour, telas e eventos */
  function abrirRecibo(titulo, texto) {
    $("titulo-recibo").textContent = titulo;
    $("texto-recibo").textContent = texto;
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
  function desenhar() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-painel]"), function (s) {
      s.hidden = s.getAttribute("data-painel") !== estado.tela;
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-tela]"), function (b) {
      var ativa = b.getAttribute("data-tela") === estado.tela;
      b.classList.toggle("active", ativa);
      if (ativa) { b.setAttribute("aria-current", "page"); } else { b.removeAttribute("aria-current"); }
    });
    desenharFila();
    desenharOrdem();
    desenharGarantias();
    desenharTour();
    salvar();
  }

  var ACOES = {
    "tela": function (v) { estado.tela = v; $("navbar-linha").classList.remove("show"); $("navbar-toggler").setAttribute("aria-expanded", "false"); },
    "ordem": function (v) { estado.aberta = parseInt(v, 10); estado.tela = "ordem"; mostrarErro("servico-erro", ""); },
    "separar": separar,
    "tirar": tirar,
    "retorno": retorno,
    "comprovante": function (v) { var o = ordemDe(parseInt(v, 10)); abrirRecibo("Entrega e garantia " + codigo(o.numero), comprovante(o)); }
  };
  var CLIQUES = {
    "nova-abrir": abrirOs,
    "servico-incluir": incluirServico,
    "ordem-avancar": avancar,
    "ordem-fechar": fechar,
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
      mostrarErro("nova-erro", "");
      mostrarErro("servico-erro", "");
      avisar("Demonstração reiniciada com dados de exemplo.");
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
    var campo = /^(nova|servico|ordem|garantia)-(cliente|equipamento|serie|defeito|acessorios|descricao|valor|forma|busca)$/.exec(ev.target.id || "");
    if (!campo) { return; }
    if (campo[1] === "nova") { estado.form[campo[2]] = ev.target.value; }
    else if (campo[1] === "servico") { estado.servico[campo[2]] = ev.target.value; }
    else if (campo[1] === "ordem") { estado.forma = ev.target.value; }
    else { estado.busca = ev.target.value; desenharGarantias(); }
    salvar();
  });
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape") { $("modal-recibo").hidden = true; }
  });
  document.addEventListener("DOMContentLoaded", desenhar);
})();
