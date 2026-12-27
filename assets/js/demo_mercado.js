/* Demonstração interativa do Fluxo Mercado & Mercearia (Etapa 4.1) — local no navegador / CSP estrita.
 * Dinheiro em centavos inteiros e quantidades em milésimos inteiros. Nada sai desta aba (sessionStorage).
 */
(function () {
  "use strict";

  var CHAVE = "fluxo_demo_mercado_v1";
  var CHAVE_TOUR = "fluxo_demo_mercado_tour_visto";
  var LIMPAR_APOS_S = 8;

  function produto(cod, nome, cat, un, preco, custo, estoque, img, extra) {
    return Object.assign({ cod: cod, ean: "7890000002" + cod, nome: nome, cat: cat, un: un, preco: preco, custo: custo,
      estoque: estoque, img: img, atacMin: 0, atacPreco: 0 }, extra || {});
  }

  var PRODUTOS_BASE = [
    produto("101", "Refrigerante Cola Lata 350 ml", "Bebidas", "UN", 449, 270, 18000, "refri-cola-lata.svg"),
    produto("102", "Refrigerante Guaraná Lata 350 ml", "Bebidas", "UN", 449, 270, 30000, "refri-guarana-lata.svg"),
    produto("103", "Refrigerante Laranja Lata 350 ml", "Bebidas", "UN", 429, 260, 26000, "refri-laranja-lata.svg"),
    produto("104", "Refrigerante Cola 2 L", "Bebidas", "UN", 999, 640, 24000, "refri-cola-2l.svg"),
    produto("105", "Água Mineral 500 ml", "Bebidas", "UN", 250, 130, 9000, "agua-500ml.svg"),
    produto("106", "Cerveja Pilsen Lata 350 ml", "Bebidas", "UN", 399, 240, 40000, "cerveja-pilsen.svg"),
    produto("107", "Cerveja Puro Malte Lata 350 ml", "Bebidas", "UN", 479, 310, 36000, "cerveja-puro-malte.svg"),
    produto("108", "Suco de Uva 1 L", "Bebidas", "UN", 890, 560, 15000, "suco-uva.svg"),
    produto("109", "Biscoito Recheado Chocolate", "Mercearia", "UN", 349, 205, 48000, "biscoito-chocolate.svg"),
    produto("110", "Biscoito Recheado Morango", "Mercearia", "UN", 349, 205, 44000, "biscoito-morango.svg"),
    produto("111", "Arroz Tipo 1 (5 kg)", "Mercearia", "PC", 2790, 2150, 45000, "arroz-5kg.svg", { atacMin: 3000, atacPreco: 2590 }),
    produto("112", "Feijão Carioca (1 kg)", "Mercearia", "PC", 790, 520, 70000, "feijao-1kg.svg", { atacMin: 5000, atacPreco: 699 }),
    produto("113", "Açúcar Refinado (1 kg)", "Mercearia", "PC", 499, 340, 60000, "acucar-1kg.svg"),
    produto("114", "Café Torrado e Moído 500 g", "Mercearia", "PC", 1890, 1390, 28000, "cafe-500g.svg"),
    produto("115", "Óleo de Soja 900 ml", "Mercearia", "UN", 749, 560, 50000, "oleo-900ml.svg", { atacMin: 6000, atacPreco: 699 }),
    produto("116", "Macarrão Espaguete 500 g", "Mercearia", "PC", 429, 255, 52000, "macarrao-500g.svg"),
    produto("117", "Molho de Tomate 300 g", "Mercearia", "UN", 299, 170, 66000, "molho-tomate.svg"),
    produto("118", "Farinha de Trigo (1 kg)", "Mercearia", "PC", 549, 360, 34000, "farinha-trigo.svg"),
    produto("119", "Leite Integral 1 L", "Frios & Laticínios", "UN", 579, 440, 20000, "leite-1l.svg"),
    produto("120", "Queijo Mussarela Fatiado", "Frios & Laticínios", "KG", 4990, 3480, 12500, "mussarela.svg", { pesavel: true }),
    produto("121", "Presunto Cozido Fatiado", "Frios & Laticínios", "KG", 3490, 2290, 9800, "presunto.svg", { pesavel: true }),
    produto("122", "Iogurte de Morango 170 g", "Frios & Laticínios", "UN", 329, 195, 25000, "iogurte-morango.svg"),
    produto("123", "Pão Francês", "Padaria", "KG", 1790, 920, 14000, "pao-frances.svg", { pesavel: true }),
    produto("124", "Detergente 500 ml", "Limpeza", "UN", 279, 165, 58000, "detergente.svg"),
    produto("125", "Papel Higiênico (12 rolos)", "Limpeza", "PC", 2190, 1520, 22000, "papel-higienico.svg")
  ];

  var PROMOS_BASE = [
    { id: 1, nome: "Refrigerante lata (sabores à escolha)", tipo: "leve", x: 3, y: 2, preco: 0, cods: ["101", "102", "103"], ativa: true },
    { id: 2, nome: "Pack 6 cervejas misturadas", tipo: "pack", x: 6, y: 0, preco: 1990, cods: ["106", "107"], ativa: true },
    { id: 3, nome: "Biscoito recheado (sabores à escolha)", tipo: "leve", x: 4, y: 3, preco: 0, cods: ["109", "110"], ativa: true }
  ];

  var FARDOS_BASE = [
    { id: "agua", nome: "Fardo de Água Mineral 500 ml", tipo: "Fardo", un: 12, custo: 1560, cod: "105", saldo: 4 },
    { id: "cola", nome: "Fardo de Refrigerante Cola Lata", tipo: "Fardo", un: 12, custo: 3240, cod: "101", saldo: 6 },
    { id: "leite", nome: "Caixa Fechada de Leite Integral 1 L", tipo: "Caixa fechada", un: 12, custo: 5280, cod: "119", saldo: 3 },
    { id: "pilsen", nome: "Engradado de Cerveja Pilsen", tipo: "Engradado", un: 24, custo: 5760, cod: "106", saldo: 2 }
  ];

  var PESOS = [320, 465, 210, 850, 1240];

  var TOUR = [
    { titulo: "1. Passe os produtos", texto: "Toque na foto, digite o nome ou passe o código de barras. Clique em Próximo e veja 3 refrigerantes de sabores diferentes entrarem no carrinho.", alvo: "form-pdv", tela: "pdv" },
    { titulo: "2. Leve 3 Pague 2 aplicado sozinho", texto: "O sistema achou a promoção, misturou os sabores e descontou o mais barato. O operador não faz conta de cabeça.", alvo: "bloco-promos", tela: "pdv" },
    { titulo: "3. Busca-Preço para o cliente", texto: "Deixe um tablet ou celular no corredor: o cliente passa o código e vê o preço e a promoção em letra grande. A tela se limpa sozinha.", alvo: "painel-busca", tela: "busca" },
    { titulo: "4. Fardo vira unidade em 1 clique", texto: "Abriu o fardo na gôndola? Um clique baixa 1 fardo, soma as unidades e calcula o custo de cada uma.", alvo: "lista-fardos", tela: "fardo" },
    { titulo: "5. Tudo incluso em um plano só", texto: "Plano Único Completo por R$ 49,99/mês, 3 dias grátis sem cartão. O balcão continua vendendo mesmo quando a internet cai.", alvo: "tour-assinar", tela: "pdv" }
  ];

  function copiar(v) { return JSON.parse(JSON.stringify(v)); }

  function estadoInicial() {
    return { tela: "pdv", modo: "express", cat: "Todas", pesoIdx: 0, carrinho: [], produtos: copiar(PRODUTOS_BASE),
      promos: copiar(PROMOS_BASE), fardos: copiar(FARDOS_BASE), historico: [], pgto: "Dinheiro", recebido: 0, tour: -1 };
  }

  var estado = estadoInicial();
  var busca = "";
  var timerBusca = null;

  function carregar() {
    try {
      var salvo = JSON.parse(sessionStorage.getItem(CHAVE) || "null");
      if (salvo && Array.isArray(salvo.produtos) && salvo.produtos.length === PRODUTOS_BASE.length) {
        estado = Object.assign(estadoInicial(), salvo);
      }
    } catch (_e) { /* aba sem armazenamento: segue em memória */ }
  }

  function salvar() {
    try { sessionStorage.setItem(CHAVE, JSON.stringify(estado)); } catch (_e) { /* idem */ }
  }

  function $(id) { return document.getElementById(id); }

  function el(tag, classe, texto) {
    var n = document.createElement(tag);
    if (classe) { n.className = classe; }
    if (texto !== undefined) { n.textContent = texto; }
    return n;
  }

  function reais(c) {
    var abs = Math.abs(c);
    var inteiro = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return (c < 0 ? "-" : "") + "R$ " + inteiro + "," + String(abs % 100).padStart(2, "0");
  }

  /* "1.234,5" -> 123450 centavos, só com inteiros. Texto inválido = -1. */
  function centavosDe(texto) {
    var m = String(texto || "").trim().replace(/\./g, "").match(/^(\d{1,7})(?:,(\d{1,2}))?$/);
    return m ? parseInt(m[1], 10) * 100 + parseInt((m[2] || "0").padEnd(2, "0"), 10) : -1;
  }

  function qtdTexto(mil, un) {
    if (un === "KG") { return Math.floor(mil / 1000) + "," + String(mil % 1000).padStart(3, "0") + " KG"; }
    return Math.floor(mil / 1000) + " " + un;
  }

  /* centavos x milésimos com arredondamento de meio centavo para cima, em inteiros. */
  function vezes(preco, mil) { return Math.floor((preco * mil + 500) / 1000); }

  function semAcento(t) { return String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }

  function acharCod(cod) {
    var alvo = String(cod || "").trim();
    return estado.produtos.find(function (p) { return p.cod === alvo || p.ean === alvo; }) || null;
  }

  function acharTexto(t) {
    var q = semAcento(t).trim();
    return estado.produtos.filter(function (p) { return !q || p.cod.indexOf(q) === 0 || semAcento(p.nome).indexOf(q) !== -1; });
  }

  function rotuloPromo(p) { return p.tipo === "leve" ? "Leve " + p.x + " Pague " + p.y : p.x + " por " + reais(p.preco); }

  function promoDoProduto(cod) {
    return estado.promos.find(function (p) { return p.ativa && p.cods.indexOf(cod) !== -1; }) || null;
  }

  function unitario(prod, mil) { return prod.atacMin && mil >= prod.atacMin ? prod.atacPreco : prod.preco; }

  /* Mesma regra do sistema: junta os sabores, forma grupos completos começando pelos mais caros e, em cada grupo,
     os mais baratos saem grátis (Leve X Pague Y) ou o grupo sai pelo preço fechado (Pack). A sobra paga preço normal. */
  function calcularPromos() {
    var saida = [];
    estado.promos.forEach(function (promo) {
      if (!promo.ativa) { return; }
      var unidades = [];
      estado.carrinho.forEach(function (it) {
        if (promo.cods.indexOf(it.cod) === -1) { return; }
        var preco = unitario(acharCod(it.cod), it.mil);
        for (var i = 0; i < Math.floor(it.mil / 1000); i += 1) { unidades.push(preco); }
      });
      unidades.sort(function (a, b) { return b - a; });
      var grupos = Math.floor(unidades.length / promo.x);
      var desconto = 0;
      var aplicados = 0;
      for (var g = 0; g < grupos; g += 1) {
        var grupo = unidades.slice(g * promo.x, (g + 1) * promo.x);
        var soma = function (lista) { return lista.reduce(function (a, b) { return a + b; }, 0); };
        var d = promo.tipo === "leve" ? soma(grupo.slice(promo.y)) : soma(grupo) - promo.preco;
        if (d > 0) { desconto += d; aplicados += 1; }
      }
      if (desconto > 0) { saida.push({ promo: promo, vezes: aplicados, desconto: desconto }); }
    });
    return saida;
  }

  function totais() {
    var bruto = 0;
    var atacado = 0;
    estado.carrinho.forEach(function (it) {
      var p = acharCod(it.cod);
      var sub = vezes(unitario(p, it.mil), it.mil);
      bruto += sub;
      atacado += vezes(p.preco, it.mil) - sub;
    });
    var promos = calcularPromos();
    var desc = promos.reduce(function (a, x) { return a + x.desconto; }, 0);
    return { bruto: bruto, promos: promos, desconto: desc, economia: desc + atacado, total: bruto - desc,
      itens: estado.carrinho.length };
  }

  function aviso(msg) {
    var t = $("mk-toast");
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(aviso.t);
    aviso.t = setTimeout(function () { t.hidden = true; }, 2600);
  }

  function pesoAtual() { return PESOS[estado.pesoIdx % PESOS.length]; }

  function adicionar(prod, mil, calado) {
    var qtd = mil || (prod.pesavel ? pesoAtual() : 1000);
    var it = estado.carrinho.find(function (x) { return x.cod === prod.cod; });
    if ((it ? it.mil : 0) + qtd > prod.estoque) {
      aviso("Só há " + qtdTexto(prod.estoque, prod.un) + " de " + prod.nome + ". Abra um fardo ou dê entrada.");
      return;
    }
    if (it) { it.mil += qtd; } else { estado.carrinho.push({ cod: prod.cod, mil: qtd }); }
    var antes = adicionar.desc || 0;
    var t = totais();
    adicionar.desc = t.desconto;
    render();
    if (!calado) {
      aviso(t.desconto > antes ? "Promoção aplicada! Desconto de " + reais(t.desconto) : prod.nome + " · " + qtdTexto(qtd, prod.un));
    }
  }

  function comando(texto) {
    var bruto = String(texto || "").trim();
    if (!bruto) { return true; }
    /* Etiqueta da balança: 2 + código (4) + peso em gramas (5) + dígito. */
    if (/^2\d{12}$/.test(bruto)) {
      var pe = acharCod(String(parseInt(bruto.slice(1, 5), 10)));
      var g = parseInt(bruto.slice(5, 10), 10);
      if (pe && g > 0) { adicionar(pe, g); return true; }
    }
    var m = bruto.match(/^(\d{1,3})\s*\*\s*(\d+)$/);
    if (m) {
      var pm = acharCod(m[2]);
      if (pm && parseInt(m[1], 10) > 0) { adicionar(pm, parseInt(m[1], 10) * 1000); return true; }
    }
    var p = acharCod(bruto);
    if (p) { adicionar(p); return true; }
    var achados = acharTexto(bruto);
    if (achados.length === 1) { adicionar(achados[0]); return true; }
    aviso(achados.length ? "Toque no produto certo na lista." : "Produto não encontrado. Confira o nome ou o código.");
    return !achados.length;
  }

  function imagem(p, lado) {
    var img = el("img", "mk-prod-img");
    img.src = "../../assets/img/mercado/" + p.img;
    img.alt = "";
    img.width = lado;
    img.height = lado;
    return img;
  }

  function renderProdutos() {
    var grade = $("grade-produtos");
    grade.textContent = "";
    grade.classList.toggle("mk-lista-rapida", estado.modo === "express");
    var lista = acharTexto(busca.indexOf("*") === -1 ? busca : "").filter(function (p) {
      return estado.cat === "Todas" || p.cat === estado.cat;
    });
    lista.forEach(function (p) {
      var b = el("button", "mk-prod");
      b.type = "button";
      b.setAttribute("data-produto", p.cod);
      b.appendChild(imagem(p, 52));
      var info = el("span", "mk-prod-info");
      info.appendChild(el("span", "mk-prod-nome", p.nome));
      info.appendChild(el("span", "mk-prod-preco", reais(p.preco) + " / " + p.un));
      var promo = promoDoProduto(p.cod);
      if (promo) {
        info.appendChild(el("span", "mk-selo mk-selo-promo", rotuloPromo(promo)));
      } else if (p.atacMin) {
        info.appendChild(el("span", "mk-selo mk-selo-atac", "A partir de " + Math.floor(p.atacMin / 1000) + ": " + reais(p.atacPreco)));
      }
      b.appendChild(info);
      b.addEventListener("click", function () { adicionar(p); });
      grade.appendChild(b);
    });
    if (!lista.length) { grade.appendChild(el("p", "mk-vazio", "Nenhum produto encontrado.")); }
  }

  function renderCarrinho() {
    var ul = $("lista-cupom");
    ul.textContent = "";
    estado.carrinho.forEach(function (it, i) {
      var p = acharCod(it.cod);
      var un = unitario(p, it.mil);
      var li = el("li", "mk-item");
      var esq = el("div", "mk-item-info");
      esq.appendChild(el("strong", "", p.nome));
      esq.appendChild(el("span", "mk-item-det", qtdTexto(it.mil, p.un) + " x " + reais(un) + (un !== p.preco ? " · atacado" : "")));
      li.appendChild(esq);
      li.appendChild(el("strong", "mk-num", reais(vezes(un, it.mil))));
      var r = el("button", "btn btn-sm btn-outline-danger", "×");
      r.type = "button";
      r.setAttribute("aria-label", "Remover " + p.nome);
      r.addEventListener("click", function () { estado.carrinho.splice(i, 1); adicionar.desc = totais().desconto; render(); });
      li.appendChild(r);
      ul.appendChild(li);
    });
    if (!estado.carrinho.length) { ul.appendChild(el("li", "mk-vazio", "Nenhum item ainda. Passe um produto para começar.")); }

    var t = totais();
    var bloco = $("bloco-promos");
    bloco.textContent = "";
    bloco.hidden = !t.promos.length;
    t.promos.forEach(function (x) {
      var d = el("div", "mk-promo-linha");
      var txt = el("span");
      txt.appendChild(el("strong", "", rotuloPromo(x.promo)));
      txt.appendChild(document.createTextNode(" · " + x.promo.nome + (x.vezes > 1 ? " (" + x.vezes + " vezes)" : "")));
      d.appendChild(txt);
      d.appendChild(el("strong", "mk-num", "-" + reais(x.desconto)));
      bloco.appendChild(d);
    });
    $("visor-total").textContent = reais(t.total);
    $("visor-itens").textContent = String(t.itens);
    $("visor-economia").textContent = reais(t.economia);
    $("cupom-total").textContent = reais(t.total);
    $("btn-receber").disabled = !t.itens;
  }

  function renderPromos() {
    var corpo = $("lista-promocoes");
    corpo.textContent = "";
    estado.promos.forEach(function (p) {
      var c = el("article", "mk-cartao");
      c.appendChild(el("span", "mk-selo " + (p.ativa ? "mk-selo-promo" : "mk-selo-off"), p.ativa ? "Ativa" : "Pausada"));
      c.appendChild(el("h2", "mk-cartao-titulo", rotuloPromo(p)));
      c.appendChild(el("p", "mk-cartao-sub", p.nome));
      c.appendChild(el("p", "mk-item-det", p.cods.map(function (x) { return acharCod(x).nome; }).join(" · ")));
      var b = el("button", "btn btn-sm " + (p.ativa ? "btn-outline-secondary" : "btn-primary"), p.ativa ? "Pausar" : "Ativar");
      b.type = "button";
      b.addEventListener("click", function () { p.ativa = !p.ativa; render(); });
      c.appendChild(b);
      corpo.appendChild(c);
    });
    var sel = $("promo-grupo");
    if (!sel.options.length) {
      [["Leite integral", "119"], ["Iogurte de morango", "122"], ["Molho de tomate", "117"], ["Detergente", "124"],
        ["Macarrão espaguete", "116"]].forEach(function (o) {
        var op = el("option", "", o[0]);
        op.value = o[1];
        sel.appendChild(op);
      });
    }
  }

  function limparBusca() {
    clearInterval(timerBusca);
    timerBusca = null;
    $("busca-resultado").hidden = true;
    $("busca-espera").hidden = false;
    $("busca-codigo").value = "";
  }

  function mostrarPreco(texto) {
    var p = acharCod(texto) || (acharTexto(texto).length === 1 ? acharTexto(texto)[0] : null);
    clearInterval(timerBusca);
    $("busca-espera").hidden = true;
    $("busca-resultado").hidden = false;
    $("busca-nome").textContent = p ? p.nome : "Produto não encontrado";
    $("busca-preco").textContent = p ? reais(p.preco) : "—";
    $("busca-unidade").textContent = p ? (p.un === "KG" ? "por quilo" : "por unidade") : "Confira o código ou chame um atendente.";
    var promo = p ? promoDoProduto(p.cod) : null;
    var linha = promo ? rotuloPromo(promo) + " · " + promo.nome
      : (p && p.atacMin ? "Levando " + Math.floor(p.atacMin / 1000) + " ou mais: " + reais(p.atacPreco) + " cada" : "");
    $("busca-promo").textContent = linha;
    $("busca-promo").hidden = !linha;
    var resta = LIMPAR_APOS_S;
    $("busca-contagem").textContent = "A tela se limpa em " + resta + " s";
    timerBusca = setInterval(function () {
      resta -= 1;
      $("busca-contagem").textContent = "A tela se limpa em " + resta + " s";
      if (resta <= 0) { limparBusca(); }
    }, 1000);
    $("busca-codigo").value = "";
  }

  function renderFardos() {
    var lista = $("lista-fardos");
    lista.textContent = "";
    estado.fardos.forEach(function (f) {
      var p = acharCod(f.cod);
      var c = el("article", "mk-cartao");
      c.setAttribute("data-fardo", f.id);
      c.appendChild(el("h2", "mk-cartao-titulo", f.nome));
      c.appendChild(el("p", "mk-cartao-sub", "1 " + f.tipo.toLowerCase() + " = " + f.un + " unidades"));
      var dl = el("dl", "mk-dados");
      [["Fechados no estoque", String(f.saldo)], ["Unidades na gôndola", qtdTexto(p.estoque, p.un)],
        ["Custo de cada unidade", reais(Math.floor((f.custo + f.un / 2) / f.un))]].forEach(function (l) {
        dl.appendChild(el("dt", "", l[0]));
        dl.appendChild(el("dd", "mk-num", l[1]));
      });
      c.appendChild(dl);
      var b = el("button", "btn btn-primary fw-semibold", f.saldo ? "Abrir 1 " + f.tipo.toLowerCase() : "Sem fechados no estoque");
      b.type = "button";
      b.disabled = !f.saldo;
      b.addEventListener("click", function () {
        f.saldo -= 1;
        p.estoque += f.un * 1000;
        var h = new Date();
        estado.historico.unshift(String(h.getHours()).padStart(2, "0") + ":" + String(h.getMinutes()).padStart(2, "0")
          + " · " + f.nome + ": -1 fechado, +" + f.un + " unidades na gôndola");
        estado.historico = estado.historico.slice(0, 8);
        render();
        aviso("Pronto: +" + f.un + " unidades de " + p.nome);
      });
      c.appendChild(b);
      lista.appendChild(c);
    });
    var hist = $("historico-fardos");
    hist.textContent = "";
    (estado.historico.length ? estado.historico : ["Nenhuma abertura nesta demonstração."]).forEach(function (t) {
      hist.appendChild(el("li", "", t));
    });
  }

  function trocarTela(nome) {
    estado.tela = nome;
    document.querySelectorAll("[data-painel]").forEach(function (s) { s.hidden = s.getAttribute("data-painel") !== nome; });
    document.querySelectorAll("[data-tela]").forEach(function (b) {
      var ativo = b.getAttribute("data-tela") === nome;
      b.classList.toggle("active", ativo);
      if (ativo) { b.setAttribute("aria-current", "page"); } else { b.removeAttribute("aria-current"); }
    });
    if (nome !== "busca") { limparBusca(); }
    salvar();
  }

  function renderTour() {
    document.querySelectorAll(".mk-destaque").forEach(function (n) { n.classList.remove("mk-destaque"); });
    var passo = TOUR[estado.tour];
    $("tour-ativo").hidden = !passo;
    if (!passo) { return; }
    $("tour-convite").hidden = true;
    if (estado.tela !== passo.tela) { trocarTela(passo.tela); }
    $("tour-passo").textContent = "Passo " + (estado.tour + 1) + " de " + TOUR.length;
    $("tour-titulo").textContent = passo.titulo;
    $("tour-texto").textContent = passo.texto;
    $("tour-anterior").disabled = estado.tour === 0;
    $("tour-proximo").hidden = estado.tour === TOUR.length - 1;
    $("tour-assinar").hidden = estado.tour !== TOUR.length - 1;
    var alvo = $(passo.alvo);
    if (alvo) { alvo.classList.add("mk-destaque"); }
  }

  function irTour(n) {
    estado.tour = n;
    if (n === 1 && !calcularPromos().length) {
      ["101", "102", "103"].forEach(function (c) { adicionar(acharCod(c), 1000, true); });
    }
    if (n === 2) { trocarTela("busca"); mostrarPreco("101"); }
    renderTour();
    salvar();
  }

  function render() {
    ["express", "grade"].forEach(function (m) {
      $("btn-modo-" + m).classList.toggle("active", estado.modo === m);
      $("btn-modo-" + m).setAttribute("aria-pressed", String(estado.modo === m));
    });
    $("peso-atual").textContent = qtdTexto(pesoAtual(), "KG");
    renderProdutos();
    renderCarrinho();
    renderPromos();
    renderFardos();
    trocarTela(estado.tela);
  }

  function previaCupom() {
    var t = totais();
    var troco = estado.pgto === "Dinheiro" ? Math.max(0, estado.recebido - t.total) : 0;
    $("receber-total").textContent = reais(t.total);
    $("receber-troco").textContent = reais(troco);
    $("bloco-dinheiro").hidden = estado.pgto !== "Dinheiro";
    $("btn-confirmar").disabled = estado.pgto === "Dinheiro" && estado.recebido < t.total;
    var l = ["MERCADO MODELO", "Demonstração · não é documento fiscal", "--------------------------------"];
    estado.carrinho.forEach(function (it) {
      var p = acharCod(it.cod);
      var un = unitario(p, it.mil);
      l.push(p.nome, "  " + qtdTexto(it.mil, p.un) + " x " + reais(un) + " = " + reais(vezes(un, it.mil)));
    });
    l.push("--------------------------------");
    t.promos.forEach(function (x) { l.push(rotuloPromo(x.promo) + ": -" + reais(x.desconto)); });
    l.push("TOTAL: " + reais(t.total), "PAGAMENTO: " + estado.pgto);
    if (estado.pgto === "Dinheiro") { l.push("RECEBIDO: " + reais(estado.recebido), "TROCO: " + reais(troco)); }
    if (t.economia > 0) { l.push("Você economizou " + reais(t.economia)); }
    l.push("Obrigado pela preferência!");
    $("previa-cupom").textContent = l.join("\n");
  }

  function escreverRecebido() {
    $("valor-recebido").value = Math.floor(estado.recebido / 100) + "," + String(estado.recebido % 100).padStart(2, "0");
    previaCupom();
  }

  function abrirReceber() {
    if (!estado.carrinho.length) { aviso("Passe um produto antes de receber."); return; }
    estado.recebido = totais().total;
    $("modal-receber").hidden = false;
    escreverRecebido();
    $("btn-confirmar").focus();
  }

  function fecharReceber() { $("modal-receber").hidden = true; }

  function eventos() {
    $("navbar-toggler").addEventListener("click", function () {
      this.setAttribute("aria-expanded", String($("navbar-linha").classList.toggle("show")));
    });
    document.querySelectorAll("[data-tela]").forEach(function (b) {
      b.addEventListener("click", function () {
        trocarTela(b.getAttribute("data-tela"));
        $("navbar-linha").classList.remove("show");
        $("navbar-toggler").setAttribute("aria-expanded", "false");
        if (estado.tela === "busca") { $("busca-codigo").focus(); }
      });
    });
    ["express", "grade"].forEach(function (m) {
      $("btn-modo-" + m).addEventListener("click", function () { estado.modo = m; render(); });
    });
    document.querySelectorAll("[data-cat]").forEach(function (b) {
      b.addEventListener("click", function () {
        estado.cat = b.getAttribute("data-cat");
        document.querySelectorAll("[data-cat]").forEach(function (x) { x.classList.toggle("active", x === b); });
        renderProdutos();
      });
    });
    $("form-pdv").addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (comando($("campo-pdv").value)) { $("campo-pdv").value = ""; busca = ""; renderProdutos(); }
      $("campo-pdv").focus();
    });
    $("campo-pdv").addEventListener("input", function () { busca = this.value; renderProdutos(); });
    $("btn-peso").addEventListener("click", function () {
      estado.pesoIdx = (estado.pesoIdx + 1) % PESOS.length;
      $("peso-atual").textContent = qtdTexto(pesoAtual(), "KG");
      salvar();
    });
    $("btn-limpar").addEventListener("click", function () { estado.carrinho = []; adicionar.desc = 0; render(); });
    $("btn-receber").addEventListener("click", abrirReceber);
    $("btn-fechar-receber").addEventListener("click", fecharReceber);
    document.querySelectorAll("[data-pgto]").forEach(function (b) {
      b.addEventListener("click", function () {
        estado.pgto = b.getAttribute("data-pgto");
        document.querySelectorAll("[data-pgto]").forEach(function (x) { x.classList.toggle("active", x === b); });
        previaCupom();
      });
    });
    $("valor-recebido").addEventListener("input", function () { estado.recebido = Math.max(0, centavosDe(this.value)); previaCupom(); });
    document.querySelectorAll("[data-nota]").forEach(function (b) {
      b.addEventListener("click", function () {
        var n = parseInt(b.getAttribute("data-nota"), 10);
        estado.recebido = n ? n * 100 : totais().total;
        escreverRecebido();
      });
    });
    $("btn-confirmar").addEventListener("click", function () {
      var t = totais();
      estado.carrinho.forEach(function (it) { acharCod(it.cod).estoque -= it.mil; });
      estado.carrinho = [];
      adicionar.desc = 0;
      fecharReceber();
      render();
      aviso("Venda de " + reais(t.total) + " concluída. Estoque atualizado.");
    });
    $("form-promo").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var x = parseInt($("promo-x").value, 10);
      var y = parseInt($("promo-y").value, 10);
      if (!(x >= 2 && y >= 1 && y < x)) { aviso("O cliente precisa levar mais do que paga. Ex.: Leve 3 Pague 2."); return; }
      var cod = $("promo-grupo").value;
      estado.promos = estado.promos.filter(function (p) { return p.cods[0] !== cod; });
      estado.promos.push({ id: Date.now(), nome: acharCod(cod).nome, tipo: "leve", x: x, y: y, preco: 0, cods: [cod], ativa: true });
      render();
      aviso("Promoção criada. Ela já vale no balcão e no Busca-Preço.");
    });
    $("form-busca").addEventListener("submit", function (ev) {
      ev.preventDefault();
      if ($("busca-codigo").value.trim()) { mostrarPreco($("busca-codigo").value); }
    });
    document.querySelectorAll("[data-exemplo]").forEach(function (b) {
      b.addEventListener("click", function () { mostrarPreco(b.getAttribute("data-exemplo")); });
    });
    function vistoTour() { try { sessionStorage.setItem(CHAVE_TOUR, "1"); } catch (_e) { /* ok */ } }
    $("btn-ver-tour").addEventListener("click", function () { irTour(0); });
    $("tour-iniciar").addEventListener("click", function () { vistoTour(); irTour(0); });
    $("tour-pular").addEventListener("click", function () { vistoTour(); $("tour-convite").hidden = true; });
    $("tour-anterior").addEventListener("click", function () { irTour(Math.max(0, estado.tour - 1)); });
    $("tour-proximo").addEventListener("click", function () { irTour(Math.min(TOUR.length - 1, estado.tour + 1)); });
    $("tour-fechar").addEventListener("click", function () { irTour(-1); });
    $("btn-reiniciar").addEventListener("click", function () {
      estado = estadoInicial();
      busca = "";
      adicionar.desc = 0;
      $("campo-pdv").value = "";
      render();
      renderTour();
      aviso("Demonstração reiniciada.");
    });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "F7") { ev.preventDefault(); trocarTela("pdv"); abrirReceber(); }
      if (ev.key === "F2") { ev.preventDefault(); trocarTela("pdv"); $("campo-pdv").focus(); }
      if (ev.key === "Escape") { fecharReceber(); }
    });
  }

  carregar();
  eventos();
  render();
  renderTour();
  var visto = "";
  try { visto = sessionStorage.getItem(CHAVE_TOUR) || ""; } catch (_e) { /* ok */ }
  $("tour-convite").hidden = Boolean(visto) || estado.tour >= 0;
})();
