/* Demonstração interativa do Fluxo Distribuidora de Bebidas & Adega (v0.17.0).
 * 100% no navegador (sessionStorage), zero rede, zero CDN, CSP estrita. Dinheiro sempre em centavos inteiros.
 */
(function () {
  "use strict";

  var CHAVE = "fluxo_demo_adega_v1";
  var CHAVE_TOUR = "fluxo_demo_adega_tour_v1";
  var ICONES = "../../assets/img/adega/";
  var TAXA_ENTREGA = 800;
  var CASCO = { nome: "Garrafa Retornável 600ml", caucao: 300 };

  /* `gelada` = preço da mesma bebida gelada (mesmo estoque). `itens` = o que sai do estoque em 1 combo. */
  var BEBIDAS = [
    { id: "pilsen600", nome: "Cerveja Pilsen 600ml", icone: "garrafa.svg", natural: 1000, gelada: 1200, casco: true, estoque: 60 },
    { id: "lata350", nome: "Cerveja Pilsen Lata 350ml", icone: "lata.svg", natural: 400, gelada: 480, estoque: 120 },
    { id: "cola2l", nome: "Refrigerante Cola 2L", icone: "garrafa.svg", natural: 1090, gelada: 1190, estoque: 24 },
    { id: "energetico", nome: "Energético 473ml", icone: "lata.svg", natural: 1190, gelada: 1290, estoque: 20 },
    { id: "whisky", nome: "Whisky Reserva 1L", icone: "destilado.svg", natural: 9990, estoque: 5 },
    { id: "gelococo", nome: "Gelo de Coco 200g", icone: "gelo.svg", natural: 400, estoque: 40 },
    { id: "gelo5kg", nome: "Gelo em Cubos 5 kg", icone: "gelo.svg", natural: 1400, estoque: 12 }
  ];
  var COMBOS = [
    { id: "festa", nome: "Combo Festa: Whisky Reserva + 4 Energéticos + 4 Gelos de Coco", icone: "combo.svg", natural: 13990,
      itens: { whisky: 1, energetico: 4, gelococo: 4 } }
  ];
  var CASCOS = { trouxe: "Trouxe o casco", caucao: "Sem casco (cobrar caução)", pendente: "Deixar pendente" };
  var FORMAS = { pix: "Pix", dinheiro: "Dinheiro", debito: "Débito", credito: "Crédito" };
  /* situação atual -> [próxima, texto do botão] */
  var ENTREGA = {
    separando: ["saiu", "Conferi tudo: saiu para entrega"],
    saiu: ["entregue", "Confirmar entrega"]
  };
  var ROTULO_ENTREGA = { separando: "Separando", saiu: "Saiu para entrega", entregue: "Entregue" };

  var PASSOS = [
    { tela: "caixa", titulo: "1. De natural para gelada em um toque",
      texto: "O pedido já tem 2 cervejas de 600ml. Na linha do pedido, toque em Gelada: o preço muda na hora e o estoque é o mesmo." },
    { tela: "caixa", titulo: "2. Decida o que fazer com o casco",
      texto: "O cliente não trouxe a garrafa? Cobre a caução ou deixe o casco pendente no nome dele. A venda só fecha depois dessa escolha." },
    { tela: "caixa", titulo: "3. Lance um Combo Festa e receba",
      texto: "Toque em Vender combo e depois em Receber. O sistema confere e baixa cada item: 1 whisky, 4 energéticos e 4 gelos de coco." },
    { tela: "entregas", titulo: "4. Confira a entrega",
      texto: "A comanda lista o que separar, já com o combo aberto item por item. Confirme a saída e a entrega. Em Cascos, veja quem ficou devendo." }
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
  function produtoDe(id) { return BEBIDAS.concat(COMBOS).filter(function (p) { return p.id === id; })[0]; }
  function limpar(texto, limite) { return String(texto).replace(/\s+/g, " ").trim().slice(0, limite); }
  function contar(n, um, varios) { return n + " " + (n === 1 ? um : varios); }

  function estadoInicial() {
    var estoque = {};
    BEBIDAS.forEach(function (p) { estoque[p.id] = p.estoque; });
    return {
      tela: "caixa", estoque: estoque, vazios: 84, proxima: 128, forma: "pix", entregar: true,
      cliente: "Marina Exemplo", endereco: "Rua Modelo, 100",
      pedido: [{ id: "pilsen600", gelada: false, casco: "", qtd: 2 }],
      saldos: [{ cliente: "Bar da Esquina Modelo", qtd: 24 }, { cliente: "Paulo Demonstração", qtd: 3 }],
      entregas: [{ numero: 127, cliente: "Rita Fictícia", endereco: "Av. Exemplo, 250", total: 5600, forma: "dinheiro", situacao: "saiu",
        itens: [{ qtd: 12, nome: "Cerveja Pilsen Lata 350ml (gelada)", dentro: [] }], cascos: "" }],
      tour: -1
    };
  }
  function carregar() {
    try {
      var salvo = JSON.parse(window.sessionStorage.getItem(CHAVE) || "null");
      if (salvo && salvo.pedido && salvo.saldos && salvo.entregas && salvo.estoque) { return salvo; }
    } catch (_e) { /* começa do zero */ }
    return estadoInicial();
  }
  function salvar() {
    try { window.sessionStorage.setItem(CHAVE, JSON.stringify(estado)); } catch (_e) { /* aba sem espaço */ }
  }

  var estado = carregar();
  var relogioAviso = null;

  function avisar(texto) {
    var el = $("ad-toast");
    el.textContent = texto;
    el.hidden = false;
    if (relogioAviso) { window.clearTimeout(relogioAviso); }
    relogioAviso = window.setTimeout(function () { el.hidden = true; }, 3600);
  }
  function mostrarErro(texto) {
    $("caixa-erro").textContent = texto;
    $("caixa-erro").hidden = !texto;
  }
  function botao(classe, texto, atributo, valor, rotulo) {
    var b = criar("button", classe, texto.replace("R$ ", "R$\u00a0"));   /* o preço nunca quebra em duas linhas */
    b.type = "button";
    b.setAttribute(atributo, String(valor));
    if (rotulo) { b.setAttribute("aria-label", rotulo); }
    return b;
  }
  function linhaDupla(titulo, detalhe) {
    var nome = criar("span", "", titulo);
    nome.appendChild(criar("small", "", detalhe));
    return nome;
  }

  /* ------------------------------------------------------------------ Contas do pedido */
  function precoDa(l) { var p = produtoDe(l.id); return l.gelada ? p.gelada : p.natural; }
  function nomeDa(l) { return produtoDe(l.id).nome + (l.gelada ? " (gelada)" : ""); }
  function caucao() {
    return estado.pedido.reduce(function (t, l) { return t + (l.casco === "caucao" ? l.qtd * CASCO.caucao : 0); }, 0);
  }
  function produtos() { return estado.pedido.reduce(function (t, l) { return t + l.qtd * precoDa(l); }, 0); }
  function total() { return produtos() + caucao() + (estado.entregar && estado.pedido.length ? TAXA_ENTREGA : 0); }
  /* Quanto cada bebida perde no estoque com este pedido, somando avulsos e itens dos combos. */
  function consumo() {
    var c = {};
    estado.pedido.forEach(function (l) {
      var itens = produtoDe(l.id).itens || {};
      if (!produtoDe(l.id).itens) { itens[l.id] = 1; }
      Object.keys(itens).forEach(function (id) { c[id] = (c[id] || 0) + itens[id] * l.qtd; });
    });
    return c;
  }
  function falta() {
    var c = consumo();
    return Object.keys(c).filter(function (id) { return c[id] > estado.estoque[id]; })[0] || "";
  }
  function adicionar(id, gelada) {
    var linha = estado.pedido.filter(function (l) { return l.id === id && l.gelada === gelada; })[0];
    if (linha) { linha.qtd += 1; } else {
      linha = { id: id, gelada: gelada, casco: "", qtd: 1 };
      estado.pedido.push(linha);
    }
    var acabou = falta();
    if (acabou) {
      linha.qtd -= 1;
      estado.pedido = estado.pedido.filter(function (l) { return l.qtd > 0; });
      mostrarErro("Estoque insuficiente de " + produtoDe(acabou).nome + ". Nada foi baixado.");
      return;
    }
    mostrarErro("");
  }
  function mudarTemperatura(indice, gelada) {
    var l = estado.pedido[indice];
    if (!l || l.gelada === gelada) { return; }
    var igual = estado.pedido.filter(function (o) { return o !== l && o.id === l.id && o.gelada === gelada; })[0];
    l.gelada = gelada;
    if (igual) {                                     /* mesma bebida, mesma temperatura: vira uma linha só */
      l.qtd += igual.qtd;
      estado.pedido.splice(estado.pedido.indexOf(igual), 1);
    }
    if (estado.tour === 0 && gelada) { estado.tour = 1; }
  }

  /* ------------------------------------------------------------------ Receber */
  function receber() {
    var cliente = limpar(estado.cliente, 60);
    var endereco = limpar(estado.endereco, 100);
    var semEscolha = estado.pedido.filter(function (l) { return produtoDe(l.id).casco && !l.casco; })[0];
    var acabou = falta();
    var pendentes = estado.pedido.reduce(function (t, l) { return t + (l.casco === "pendente" ? l.qtd : 0); }, 0);
    if (!estado.pedido.length) { mostrarErro("Coloque pelo menos uma bebida no pedido."); return; }
    if (semEscolha) { mostrarErro("Escolha o casco da " + produtoDe(semEscolha.id).nome + ": trouxe, caução ou pendente."); return; }
    if (acabou) { mostrarErro("Estoque insuficiente de " + produtoDe(acabou).nome + ". Nada foi baixado."); return; }
    if ((pendentes || estado.entregar) && !cliente) { mostrarErro("Informe o cliente para deixar o casco pendente ou entregar."); return; }
    if (estado.entregar && !endereco) { mostrarErro("Informe o endereço da entrega."); return; }
    mostrarErro("");

    var c = consumo();
    Object.keys(c).forEach(function (id) { estado.estoque[id] -= c[id]; });
    estado.pedido.forEach(function (l) { if (l.casco === "trouxe") { estado.vazios += l.qtd; } });
    if (pendentes) { somarSaldo(cliente, pendentes); }
    var venda = {
      numero: estado.proxima, cliente: cliente || "Balcão", endereco: endereco, total: total(), forma: estado.forma, situacao: "separando",
      cascos: pendentes ? contar(pendentes, "casco pendente", "cascos pendentes") + " no nome do cliente" : "",
      caucao: caucao(), taxa: estado.entregar ? TAXA_ENTREGA : 0,
      itens: estado.pedido.map(function (l) {
        var dentro = produtoDe(l.id).itens || {};
        return { qtd: l.qtd, nome: nomeDa(l), centavos: l.qtd * precoDa(l),
          dentro: Object.keys(dentro).map(function (id) { return dentro[id] * l.qtd + "x " + produtoDe(id).nome; }) };
      })
    };
    estado.proxima += 1;
    estado.pedido = [];
    if (estado.entregar) { estado.entregas.unshift(venda); estado.tela = "entregas"; }
    if (estado.tour === 1 || estado.tour === 2) { estado.tour = 3; estado.tela = "entregas"; }
    abrirRecibo("Venda #" + venda.numero + " recebida", comprovante(venda));
  }
  function somarSaldo(cliente, qtd) {
    var s = estado.saldos.filter(function (x) { return x.cliente === cliente; })[0];
    if (s) { s.qtd += qtd; } else { estado.saldos.unshift({ cliente: cliente, qtd: qtd }); }
  }
  function linhasItens(v) {
    return v.itens.map(function (i) {
      return i.qtd + "x " + i.nome + (i.centavos ? "\n   " + brl(i.centavos) : "") + i.dentro.map(function (d) { return "\n   - " + d; }).join("");
    });
  }
  function comprovante(v) {
    return ["ADEGA MODELO EXEMPLO", "VENDA #" + v.numero, "--------------------------------", "Cliente: " + v.cliente].concat(linhasItens(v),
      ["--------------------------------"], v.caucao ? ["Caução de casco: " + brl(v.caucao), "(devolvida quando o casco voltar)"] : [],
      v.taxa ? ["Taxa de entrega: " + brl(v.taxa)] : [], ["TOTAL: " + brl(v.total) + " · " + FORMAS[v.forma]], v.cascos ? [v.cascos] : [],
      ["", "Venda proibida para menores de 18 anos.", "Não é cupom fiscal · dados de exemplo"]).join("\n");
  }
  function comanda(v) {
    return ["PEDIDO PARA ENTREGA · #" + v.numero, "--------------------------------", "SEPARAÇÃO"].concat(
      v.itens.map(function (i) {
        return "[ ] " + i.qtd + "x " + i.nome + i.dentro.map(function (d) { return "\n    [ ] " + d; }).join("");
      }),
      ["--------------------------------", "Destinatário: " + v.cliente, v.endereco, "JÁ PAGO (" + FORMAS[v.forma] + ")", v.cascos || "Sem casco pendente",
        "", "Confira a idade ao entregar bebida alcoólica.", "Não é cupom fiscal · dados de exemplo"]).join("\n");
  }

  /* ------------------------------------------------------------------ Telas */
  function cartao(p, combo) {
    var bloco = criar("div", "ad-produto");
    var img = criar("img");
    img.src = ICONES + p.icone;
    img.alt = "";
    bloco.appendChild(img);
    bloco.appendChild(criar("strong", "", p.nome));
    if (combo) {
      var ok = Object.keys(p.itens).map(function (id) { return Math.floor(estado.estoque[id] / p.itens[id]); });
      bloco.appendChild(criar("small", "d-block text-body-secondary", "Dá para montar " + Math.min.apply(null, ok) + " com o estoque de agora"));
      bloco.appendChild(botao("btn btn-sm btn-primary w-100 mt-2", "Vender combo · " + brl(p.natural), "data-natural", p.id));
      return bloco;
    }
    bloco.appendChild(criar("small", "d-block text-body-secondary", "Estoque: " + estado.estoque[p.id] + (p.casco ? " · retornável" : "")));
    bloco.appendChild(botao("btn btn-sm btn-outline-secondary w-100 mt-2", "+ " + (p.gelada ? "Natural " : "") + brl(p.natural), "data-natural", p.id,
      "Adicionar " + p.nome + (p.gelada ? " natural" : "")));
    if (p.gelada) {
      bloco.appendChild(botao("btn btn-sm btn-primary w-100 mt-1", "+ Gelada " + brl(p.gelada), "data-gelada", p.id, "Adicionar " + p.nome + " gelada"));
    }
    return bloco;
  }
  function opcao(texto, atributo, valor, marcada) {
    var b = botao("ad-opcao", texto, atributo, valor);
    b.setAttribute("aria-pressed", String(marcada));
    return b;
  }
  function desenharCaixa() {
    var combos = $("caixa-combos");
    var bebidas = $("caixa-bebidas");
    combos.textContent = "";
    bebidas.textContent = "";
    COMBOS.forEach(function (p) { combos.appendChild(cartao(p, true)); });
    BEBIDAS.forEach(function (p) { bebidas.appendChild(cartao(p, false)); });

    var lista = $("pedido-lista");
    lista.textContent = "";
    estado.pedido.forEach(function (l, n) {
      var p = produtoDe(l.id);
      var li = criar("li", "ad-item");
      var topo = criar("div", "ad-item-topo");
      topo.appendChild(criar("strong", "", l.qtd + "x " + nomeDa(l)));
      topo.appendChild(criar("strong", "ad-num", brl(l.qtd * precoDa(l))));
      topo.appendChild(botao("btn btn-sm btn-outline-secondary", "Tirar 1", "data-tirar", n, "Tirar 1 " + nomeDa(l)));
      li.appendChild(topo);
      if (p.itens) {
        li.appendChild(criar("small", "", "Baixa do estoque: " + Object.keys(p.itens).map(function (id) {
          return p.itens[id] * l.qtd + "x " + produtoDe(id).nome; }).join(", ")));
      }
      if (p.gelada) {
        var temp = criar("div", "ad-opcoes");
        temp.appendChild(opcao("Natural " + brl(p.natural), "data-para-natural", n, !l.gelada));
        temp.appendChild(opcao("Gelada " + brl(p.gelada), "data-para-gelada", n, l.gelada));
        li.appendChild(temp);
      }
      if (p.casco) {
        var cascos = criar("div", "ad-opcoes");
        Object.keys(CASCOS).forEach(function (c) { cascos.appendChild(opcao(CASCOS[c], "data-casco-" + c, n, l.casco === c)); });
        li.appendChild(cascos);
      }
      lista.appendChild(li);
    });
    if (!estado.pedido.length) { lista.appendChild(criar("li", "ad-vazio", "Pedido vazio. Toque em uma bebida ou em um combo.")); }

    $("pedido-produtos").textContent = brl(produtos());
    $("pedido-caucao").textContent = brl(caucao());
    $("pedido-taxa").textContent = brl(estado.entregar && estado.pedido.length ? TAXA_ENTREGA : 0);
    $("pedido-total").textContent = brl(total());
    ["cliente", "endereco"].forEach(function (c) {
      if ($("caixa-" + c) !== document.activeElement) { $("caixa-" + c).value = estado[c]; }
    });
    $("caixa-forma").value = estado.forma;
    $("caixa-entregar").checked = estado.entregar;
    $("caixa-endereco").disabled = !estado.entregar;
  }
  function desenharCascos() {
    var lista = $("cascos-lista");
    var naRua = estado.saldos.reduce(function (t, s) { return t + s.qtd; }, 0);
    lista.textContent = "";
    estado.saldos.forEach(function (s, n) {
      var li = criar("li", "ad-linha");
      li.appendChild(linhaDupla(s.cliente, contar(s.qtd, "casco", "cascos") + " de " + CASCO.nome));
      li.appendChild(criar("strong", "ad-num", brl(s.qtd * CASCO.caucao)));
      li.appendChild(botao("btn btn-sm btn-primary", "Devolveu 1", "data-devolver", n, s.cliente + " devolveu 1 casco"));
      lista.appendChild(li);
    });
    if (!estado.saldos.length) { lista.appendChild(criar("li", "ad-vazio", "Ninguém está devendo casco.")); }
    $("cascos-rua").textContent = String(naRua);
    $("cascos-vazios").textContent = String(estado.vazios);
  }
  function desenharEntregas() {
    var lista = $("entregas-lista");
    lista.textContent = "";
    estado.entregas.forEach(function (v) {
      var passo = ENTREGA[v.situacao];
      var li = criar("li", "ad-linha ad-linha-entrega");
      li.appendChild(linhaDupla("#" + v.numero + " · " + v.cliente, v.endereco + " · " + brl(v.total) + " · " + FORMAS[v.forma] + (v.cascos ? " · " + v.cascos : "")));
      li.appendChild(criar("span", "ad-selo ad-selo-" + v.situacao, ROTULO_ENTREGA[v.situacao]));
      var acoes = criar("span", "ad-acoes");
      acoes.appendChild(botao("btn btn-sm btn-outline-secondary", "Conferir separação", "data-comanda", v.numero, "Conferir separação do pedido " + v.numero));
      if (passo) { acoes.appendChild(botao("btn btn-sm btn-primary", passo[1], "data-avancar", v.numero)); }
      li.appendChild(acoes);
      lista.appendChild(li);
    });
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
    desenharCaixa();
    desenharCascos();
    desenharEntregas();
    desenharTour();
    salvar();
  }
  function entregaDe(numero) { return estado.entregas.filter(function (v) { return v.numero === parseInt(numero, 10); })[0]; }
  function escolherCasco(tipo) {
    return function (n) {
      estado.pedido[parseInt(n, 10)].casco = tipo;
      mostrarErro("");
      if (estado.tour === 1) { estado.tour = 2; }
    };
  }

  var ACOES = {
    "tela": function (v) { estado.tela = v; $("navbar-linha").classList.remove("show"); $("navbar-toggler").setAttribute("aria-expanded", "false"); },
    "natural": function (id) { adicionar(id, false); },
    "gelada": function (id) { adicionar(id, true); },
    "para-natural": function (n) { mudarTemperatura(parseInt(n, 10), false); },
    "para-gelada": function (n) { mudarTemperatura(parseInt(n, 10), true); },
    "casco-trouxe": escolherCasco("trouxe"),
    "casco-caucao": escolherCasco("caucao"),
    "casco-pendente": escolherCasco("pendente"),
    "tirar": function (n) {
      var l = estado.pedido[parseInt(n, 10)];
      l.qtd -= 1;
      if (!l.qtd) { estado.pedido.splice(parseInt(n, 10), 1); }
      mostrarErro("");
    },
    "devolver": function (n) {
      var s = estado.saldos[parseInt(n, 10)];
      s.qtd -= 1;
      estado.vazios += 1;
      avisar(s.cliente + " devolveu 1 casco. " + (s.qtd ? "Falta" + (s.qtd === 1 ? " 1." : "m " + s.qtd + ".") : "Conta zerada."));
      if (!s.qtd) { estado.saldos.splice(parseInt(n, 10), 1); }   /* o saldo nunca fica negativo */
    },
    "comanda": function (n) { abrirRecibo("Comanda de separação #" + n, comanda(entregaDe(n))); },
    "avancar": function (n) { var v = entregaDe(n); if (ENTREGA[v.situacao]) { v.situacao = ENTREGA[v.situacao][0]; } }
  };
  var CLIQUES = {
    "caixa-receber": receber,
    "btn-ver-tour": function () {
      if (!estado.pedido.length) { estado.pedido = estadoInicial().pedido; }
      irParaPasso(0);
    },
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
      mostrarErro("");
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
    var campo = /^caixa-(cliente|endereco|forma|entregar)$/.exec(ev.target.id || "");
    if (!campo) { return; }
    estado[campo[1]] = campo[1] === "entregar" ? ev.target.checked : ev.target.value;
    if (campo[1] === "entregar") { desenhar(); } else { salvar(); }
  });
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape") { $("modal-recibo").hidden = true; }
  });
  document.addEventListener("DOMContentLoaded", desenhar);
})();
