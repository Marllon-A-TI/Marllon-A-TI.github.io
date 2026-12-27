/* Demonstração interativa do Fluxo Material de Construção & Ferragens (v0.17.0).
 * 100% no navegador (sessionStorage), zero rede, zero CDN, CSP estrita.
 * Dinheiro em centavos inteiros, quantidade em milésimos inteiros e medida em centímetros inteiros.
 */
(function () {
  "use strict";

  var CHAVE = "fluxo_demo_construcao_v1";
  var CHAVE_TOUR = "fluxo_demo_construcao_tour_v1";
  var ICONES = "../../assets/img/construcao/";

  /* mil: estoque em milésimos; cobre: centésimos de m² por embalagem; sugestao: o que já vem digitado no balcão. */
  var PRODUTOS = [
    { id: "piso", nome: "Porcelanato 60x60 Cinza", icone: "piso.svg", un: "CX", nomes: ["caixa", "caixas"], centavos: 8990, mil: 64000, cobre: 216, sugestao: "1" },
    { id: "argamassa", nome: "Argamassa ACII 20 kg", icone: "cimento.svg", un: "SC", nomes: ["saco", "sacos"], centavos: 2190, mil: 90000, cobre: 400, sugestao: "1" },
    { id: "tinta", nome: "Tinta Acrílica Branca 18 L", icone: "tinta.svg", un: "UN", nomes: ["lata", "latas"], centavos: 27990, mil: 14000, cobre: 10000, sugestao: "1" },
    { id: "cimento", nome: "Cimento CP II 50 kg", icone: "cimento.svg", un: "SC", nomes: ["saco", "sacos"], centavos: 3990, mil: 180000, sugestao: "1" },
    { id: "fio", nome: "Fio Flexível 2,5 mm", icone: "eletrica.svg", un: "MT", centavos: 280, mil: 450000, fracao: true, sugestao: "12,50" },
    { id: "prego", nome: "Prego 17x21 com Cabeça", icone: "parafuso.svg", un: "KG", centavos: 1990, mil: 38500, fracao: true, balanca: "0,750", sugestao: "" },
    { id: "solvente", nome: "Solvente a Granel", icone: "tinta.svg", un: "LT", centavos: 2200, mil: 26000, fracao: true, sugestao: "0,5" },
    { id: "tubo", nome: "Tubo PVC Soldável 25 mm 6 m", icone: "hidraulica.svg", un: "UN", nomes: ["unidade", "unidades"], centavos: 2890, mil: 42000, sugestao: "1" }
  ];

  var PASSOS = [
    { tela: "calculadora", titulo: "1. Calcule as caixas de piso",
      texto: "Sala de 4 × 5 metros com 10% de quebra: 22 m² pedem 11 caixas fechadas de porcelanato. Clique em Levar para o balcão." },
    { tela: "balcao", titulo: "2. Venda por metro e a quilo na mesma compra",
      texto: "Adicione 12,50 metros de fio e leia o peso do prego na balança (aqui, simulada). O total sai exato, até o centavo." },
    { tela: "obra", titulo: "3. Registre a 1ª viagem do cimento",
      texto: "A Marina pagou 50 sacos de cimento e quer 20 hoje. Clique em Registrar viagem: o romaneio sai na hora, com o que foi no caminhão." },
    { tela: "obra", titulo: "4. O saldo nunca se perde",
      texto: "Restam 30 sacos a entregar. O sistema não deixa mandar mais do que foi comprado, e a entrega fecha sozinha quando o saldo zera." }
  ];

  function criar(tag, classe, texto) {
    var el = document.createElement(tag);
    if (classe) { el.className = classe; }
    if (texto !== undefined) { el.textContent = texto; }
    return el;
  }
  function $(id) { return document.getElementById(id); }
  function milhar(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "."); }
  function brl(centavos) { return "R$ " + milhar(Math.floor(centavos / 100)) + "," + ("0" + (centavos % 100)).slice(-2); }
  function produtoDe(id) { return PRODUTOS.filter(function (p) { return p.id === id; })[0]; }

  /* "12,50" -> 12500 com casas = 3. Devolve null quando não é um número positivo com até `casas` decimais. */
  function lerInteiro(texto, casas) {
    var m = /^(\d{1,5})(?:[.,](\d+))?$/.exec(String(texto).trim());
    if (!m || (m[2] || "").length > casas) { return null; }
    return parseInt(m[1] + ((m[2] || "") + "000").slice(0, casas), 10);
  }
  function area(centesimos) { return milhar(Math.floor(centesimos / 100)) + "," + ("0" + (centesimos % 100)).slice(-2) + " m²"; }
  function qtd(p, mil) {
    if (!p.fracao) {
      var n = mil / 1000;
      return n + " " + p.nomes[n === 1 ? 0 : 1];
    }
    var casas = p.un === "KG" ? 3 : 2;
    var fracao = ("00" + (mil % 1000)).slice(-3);
    if (casas === 2 && fracao.charAt(2) === "0") { fracao = fracao.slice(0, 2); }
    return milhar(Math.floor(mil / 1000)) + "," + fracao + " " + { MT: "m", KG: "kg", LT: "L" }[p.un];
  }
  function subtotal(p, mil) { return Math.floor((p.centavos * mil + 500) / 1000); }

  function estadoInicial() {
    var estoque = {};
    var digitado = {};
    PRODUTOS.forEach(function (p) { estoque[p.id] = p.mil; digitado[p.id] = p.sugestao; });
    return {
      tela: "calculadora",
      calc: { material: "piso", largura: "4,00", comprimento: "5,00", quebra: "10" },
      estoque: estoque,
      digitado: digitado,
      carrinho: [],
      vendas: [{ numero: 212, texto: "Marina Exemplo · entrega em obra", centavos: 307380 }],
      proximaVenda: 213,
      obra: [{ id: "cimento", total: 50, entregue: 0, agora: "20" }, { id: "piso", total: 12, entregue: 0, agora: "0" }],
      viagens: [],
      tour: -1
    };
  }
  function carregar() {
    try {
      var salvo = JSON.parse(window.sessionStorage.getItem(CHAVE) || "null");
      if (salvo && salvo.calc && salvo.obra && salvo.estoque) { return salvo; }
    } catch (_e) { /* começa do zero */ }
    return estadoInicial();
  }
  function salvar() {
    try { window.sessionStorage.setItem(CHAVE, JSON.stringify(estado)); } catch (_e) { /* aba sem espaço */ }
  }

  var estado = carregar();
  var relogioAviso = null;

  function avisar(texto) {
    var el = $("ct-toast");
    el.textContent = texto;
    el.hidden = false;
    if (relogioAviso) { window.clearTimeout(relogioAviso); }
    relogioAviso = window.setTimeout(function () { el.hidden = true; }, 3600);
  }
  function mostrarErro(id, texto) {
    $(id).textContent = texto;
    $(id).hidden = !texto;
  }

  /* ------------------------------------------------------------------ Calculadora de m² */
  function calcular() {
    var c = estado.calc;
    var p = produtoDe(c.material);
    var largura = lerInteiro(c.largura, 2);
    var comprimento = lerInteiro(c.comprimento, 2);
    var quebra = lerInteiro(c.quebra, 0);
    if (!largura || !comprimento) { return { erro: "Digite a largura e o comprimento em metros, por exemplo 4,00." }; }
    if (quebra === null || quebra > 100) { return { erro: "A margem de quebra vai de 0% a 100%." }; }
    var cm2 = largura * comprimento;                         /* 1 m² = 10.000 cm² */
    var comQuebra = cm2 * (100 + quebra);                    /* cm² × 100 */
    var embalagens = Math.ceil(comQuebra / (p.cobre * 10000));
    return { produto: p, embalagens: embalagens, area: Math.round(cm2 / 100), comQuebra: Math.ceil(comQuebra / 10000),
      coberta: embalagens * p.cobre, total: embalagens * p.centavos };
  }
  function desenharCalculo() {
    var r = calcular();
    var p = produtoDe(estado.calc.material);
    $("calc-rendimento").textContent = "Cada " + p.nomes[0] + " cobre " + area(p.cobre) + " e custa " + brl(p.centavos) + ".";
    $("calc-resultado").textContent = r.erro ? "—" : r.embalagens + " " + p.nomes[r.embalagens === 1 ? 0 : 1];
    $("calc-area").textContent = r.erro ? "—" : area(r.area);
    $("calc-area-quebra").textContent = r.erro ? "—" : area(r.comQuebra);
    $("calc-coberta").textContent = r.erro ? "—" : area(r.coberta);
    $("calc-total").textContent = r.erro ? "—" : brl(r.total);
    $("calc-levar").disabled = Boolean(r.erro);
    mostrarErro("calc-erro", r.erro || "");
  }
  function levarCalculo() {
    var r = calcular();
    if (r.erro) { return; }
    if (adicionar(r.produto, r.embalagens * 1000)) { estado.tela = "balcao"; }
  }

  /* ------------------------------------------------------------------ Balcão de Vendas */
  function adicionar(p, mil) {
    var linha = estado.carrinho.filter(function (x) { return x.id === p.id; })[0];
    var novo = (linha ? linha.mil : 0) + mil;
    if (novo > estado.estoque[p.id]) {
      avisar("Só há " + qtd(p, estado.estoque[p.id]) + " de " + p.nome + " no estoque.");
      return false;
    }
    if (linha) { linha.mil = novo; } else { estado.carrinho.push({ id: p.id, mil: mil }); }
    avisar(qtd(p, mil) + " de " + p.nome + " no pedido.");
    return true;
  }
  function adicionarDigitado(id) {
    var p = produtoDe(id);
    var mil = p.fracao ? lerInteiro(estado.digitado[id], 3) : (lerInteiro(estado.digitado[id], 0) || 0) * 1000;
    if (!mil) {
      avisar(p.balanca ? "Leia o peso na balança ou digite a quantidade." : p.fracao ? "Digite a quantidade, por exemplo 12,50." : "Digite uma quantidade inteira.");
      return;
    }
    adicionar(p, mil);
  }
  function totalCarrinho() {
    return estado.carrinho.reduce(function (t, x) { return t + subtotal(produtoDe(x.id), x.mil); }, 0);
  }
  function linhasDoPedido() {
    return estado.carrinho.map(function (x) {
      var p = produtoDe(x.id);
      return p.nome + "\n   " + qtd(p, x.mil) + " x " + brl(p.centavos) + " = " + brl(subtotal(p, x.mil));
    });
  }
  function desenharBalcao() {
    var alvo = $("balcao-vitrine");
    alvo.textContent = "";
    PRODUTOS.forEach(function (p) {
      var bloco = criar("div", "ct-peca");
      var img = criar("img");
      img.src = ICONES + p.icone;
      img.alt = "";
      bloco.appendChild(img);
      bloco.appendChild(criar("strong", "", p.nome));
      bloco.appendChild(criar("span", "ct-peca-preco ct-num", brl(p.centavos) + " / " + (p.nomes ? p.nomes[0] : { MT: "metro", KG: "quilo", LT: "litro" }[p.un])));
      bloco.appendChild(criar("small", "d-block text-body-secondary", "Estoque: " + qtd(p, estado.estoque[p.id])));
      var linha = criar("div", "ct-qtd");
      var campo = criar("input", "form-control form-control-sm ct-num");
      campo.type = "text";
      campo.inputMode = "decimal";
      campo.maxLength = 9;
      campo.value = estado.digitado[p.id];
      campo.setAttribute("data-digitado", p.id);
      campo.setAttribute("aria-label", "Quantidade de " + p.nome);
      linha.appendChild(campo);
      var b = criar("button", "btn btn-sm btn-primary", "Pôr");
      b.type = "button";
      b.setAttribute("data-por", p.id);
      b.setAttribute("aria-label", "Pôr " + p.nome + " no pedido");
      linha.appendChild(b);
      bloco.appendChild(linha);
      if (p.balanca) {
        var peso = criar("button", "ct-opcao w-100 mt-2", "Ler balança (simulada)");
        peso.type = "button";
        peso.setAttribute("data-balanca", p.id);
        bloco.appendChild(peso);
      }
      alvo.appendChild(bloco);
    });
    var lista = $("balcao-lista");
    lista.textContent = "";
    estado.carrinho.forEach(function (x, i) {
      var p = produtoDe(x.id);
      var li = criar("li", "ct-linha");
      var nome = criar("span", "", p.nome);
      nome.appendChild(criar("small", "ct-num", qtd(p, x.mil) + " × " + brl(p.centavos)));
      li.appendChild(nome);
      li.appendChild(criar("strong", "ct-num", brl(subtotal(p, x.mil))));
      var tirar = criar("button", "btn btn-sm btn-outline-secondary", "Tirar");
      tirar.type = "button";
      tirar.setAttribute("data-tirar", String(i));
      tirar.setAttribute("aria-label", "Tirar " + p.nome);
      li.appendChild(tirar);
      lista.appendChild(li);
    });
    if (!estado.carrinho.length) { lista.appendChild(criar("li", "ct-vazio", "Escolha um material ou use a calculadora de m².")); }
    $("balcao-total").textContent = brl(totalCarrinho());
    $("balcao-finalizar").disabled = !estado.carrinho.length;
    $("balcao-orcamento").disabled = !estado.carrinho.length;
    var vendas = $("balcao-vendas");
    vendas.textContent = "";
    estado.vendas.slice(0, 5).forEach(function (v) {
      var li = criar("li", "ct-linha");
      var nome = criar("span", "", "Venda #" + v.numero);
      nome.appendChild(criar("small", "", v.texto));
      li.appendChild(nome);
      li.appendChild(criar("strong", "ct-num", brl(v.centavos)));
      vendas.appendChild(li);
    });
  }
  function finalizar() {
    if (!estado.carrinho.length) { return; }
    var total = totalCarrinho();
    var numero = estado.proximaVenda;
    var texto = ["DEPÓSITO MODELO EXEMPLO", "Venda #" + numero, "--------------------------------"].concat(linhasDoPedido(),
      ["--------------------------------", "TOTAL: " + brl(total), "", "Não é cupom fiscal · dados de exemplo"]);
    estado.carrinho.forEach(function (x) { estado.estoque[x.id] -= x.mil; });
    estado.vendas.unshift({ numero: numero, texto: estado.carrinho.length + " material(is) no balcão", centavos: total });
    estado.proximaVenda += 1;
    estado.carrinho = [];
    abrirRecibo("Comprovante da venda", texto.join("\n"));
  }
  function orcamento() {
    if (!estado.carrinho.length) { return; }
    abrirRecibo("Orçamento de obra", ["ORÇAMENTO DE OBRA", "Cliente: Joana Modelo", "Válido por 7 dias", "--------------------------------"].concat(
      linhasDoPedido(), ["--------------------------------", "TOTAL: " + brl(totalCarrinho()), "",
        "O estoque só baixa quando o orçamento vira venda.", "Não é cupom fiscal · dados de exemplo"]).join("\n"));
  }

  /* ------------------------------------------------------------------ Entregas em Obra */
  function textoSaldo(p, n) { return n + " " + p.nomes[n === 1 ? 0 : 1]; }
  function desenharObra() {
    var alvo = $("obra-itens");
    alvo.textContent = "";
    var falta = 0;
    var entregue = 0;
    estado.obra.forEach(function (it) {
      var p = produtoDe(it.id);
      var saldo = it.total - it.entregue;
      falta += saldo;
      entregue += it.entregue;
      var bloco = criar("div", "ct-obra");
      var info = criar("div");
      info.appendChild(criar("strong", "", p.nome));
      info.appendChild(criar("small", "ct-num", "Comprado: " + textoSaldo(p, it.total) + " · Entregue: " + it.entregue + " · Falta: " + saldo));
      var barra = criar("progress");
      barra.max = it.total;
      barra.value = it.entregue;
      barra.setAttribute("aria-label", p.nome + ": " + it.entregue + " de " + it.total + " entregues");
      info.appendChild(barra);
      bloco.appendChild(info);
      var campo = criar("input", "form-control ct-num");
      campo.type = "text";
      campo.inputMode = "numeric";
      campo.maxLength = 4;
      campo.value = it.agora;
      campo.disabled = saldo === 0;
      campo.setAttribute("data-agora", it.id);
      campo.setAttribute("aria-label", "Levar agora de " + p.nome);
      var caixa = criar("label", "small fw-semibold", "Levar agora");
      caixa.appendChild(campo);
      bloco.appendChild(caixa);
      alvo.appendChild(bloco);
    });
    $("obra-situacao").textContent = !falta ? "Tudo entregue" : entregue ? "Entregue em parte" : "A entregar";
    $("obra-registrar").disabled = !falta;
    var viagens = $("obra-viagens");
    viagens.textContent = "";
    estado.viagens.forEach(function (v) {
      var li = criar("li", "ct-linha");
      var nome = criar("span", "", "Viagem " + v.numero);
      nome.appendChild(criar("small", "", v.resumo));
      li.appendChild(nome);
      var b = criar("button", "btn btn-sm btn-outline-secondary", "Ver romaneio");
      b.type = "button";
      b.setAttribute("data-romaneio", String(v.numero));
      li.appendChild(b);
      viagens.appendChild(li);
    });
    if (!estado.viagens.length) { viagens.appendChild(criar("li", "ct-vazio", "Nenhuma viagem ainda. A 1ª já está preenchida com 20 sacos.")); }
  }
  function registrarViagem() {
    var levar = [];
    var erro = "";
    estado.obra.forEach(function (it) {
      var p = produtoDe(it.id);
      var saldo = it.total - it.entregue;
      var n = String(it.agora).trim() === "" ? 0 : lerInteiro(it.agora, 0);
      if (n === null) { erro = erro || "Digite uma quantidade inteira para " + p.nome + "."; return; }
      if (n > saldo) { erro = erro || "Falta entregar só " + textoSaldo(p, saldo) + " de " + p.nome + "."; return; }
      if (n) { levar.push({ item: it, produto: p, n: n }); }
    });
    if (!erro && !levar.length) { erro = "Informe o que vai no caminhão nesta viagem."; }
    mostrarErro("obra-erro", erro);
    if (erro) { return; }
    var numero = estado.viagens.length + 1;
    levar.forEach(function (x) { x.item.entregue += x.n; });
    var saldo = estado.obra.map(function (it) { return produtoDe(it.id).nome + ": " + textoSaldo(produtoDe(it.id), it.total - it.entregue); });
    var texto = ["ROMANEIO DE ENTREGA · VIAGEM " + numero, "Venda #212 · Marina Exemplo", "Rua do Exemplo, 100 (fictício)", "--------------------------------", "NO CAMINHÃO:"]
      .concat(levar.map(function (x) { return "[ ] " + textoSaldo(x.produto, x.n) + " · " + x.produto.nome; }),
        ["--------------------------------", "SALDO A ENTREGAR:"], saldo,
        ["", "Recebido por: ____________________", "", "Não é cupom fiscal · dados de exemplo"]).join("\n");
    estado.viagens.push({ numero: numero, texto: texto,
      resumo: levar.map(function (x) { return textoSaldo(x.produto, x.n) + " de " + x.produto.nome; }).join(", ") });
    estado.obra.forEach(function (it) { it.agora = "0"; });
    if (estado.tour === 2) { estado.tour = 3; }
    abrirRecibo("Romaneio da viagem " + numero, texto);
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
  function preencherCalculadora() {
    var sel = $("calc-material");
    if (!sel.options.length) {
      PRODUTOS.filter(function (p) { return p.cobre; }).forEach(function (p) {
        var o = criar("option", "", p.nome);
        o.value = p.id;
        sel.appendChild(o);
      });
    }
    sel.value = estado.calc.material;
    ["largura", "comprimento", "quebra"].forEach(function (c) { $("calc-" + c).value = estado.calc[c]; });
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
    preencherCalculadora();
    desenharCalculo();
    desenharBalcao();
    desenharObra();
    desenharTour();
    salvar();
  }

  var ACOES = {
    "tela": function (v) { estado.tela = v; $("navbar-linha").classList.remove("show"); $("navbar-toggler").setAttribute("aria-expanded", "false"); },
    "por": adicionarDigitado,
    "balanca": function (v) { estado.digitado[v] = produtoDe(v).balanca; adicionarDigitado(v); },
    "tirar": function (v) { estado.carrinho.splice(parseInt(v, 10), 1); },
    "romaneio": function (v) { abrirRecibo("Romaneio da viagem " + v, estado.viagens[parseInt(v, 10) - 1].texto); }
  };
  var CLIQUES = {
    "calc-levar": levarCalculo,
    "balcao-finalizar": finalizar,
    "balcao-orcamento": orcamento,
    "obra-registrar": registrarViagem,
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
      mostrarErro("obra-erro", "");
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
    var el = ev.target;
    var campo = /^calc-(material|largura|comprimento|quebra)$/.exec(el.id || "");
    if (campo) { estado.calc[campo[1]] = el.value; desenharCalculo(); }
    else if (el.getAttribute("data-digitado")) { estado.digitado[el.getAttribute("data-digitado")] = el.value; }
    else if (el.getAttribute("data-agora")) {
      estado.obra.filter(function (it) { return it.id === el.getAttribute("data-agora"); })[0].agora = el.value;
    }
    salvar();
  });
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape") { $("modal-recibo").hidden = true; }
  });
  document.addEventListener("DOMContentLoaded", desenhar);
})();
