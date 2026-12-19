/* Demonstração interativa do Fluxo Pet Shop.
 * Espelha as telas reais do ERP (Balcão em grade, pedido, pagamento dividido/parcelado, comprovante 58/80 mm,
 * abrir saco -> granel, fiados, dívidas/boletos, dashboard, rádio da loja, tutores & pets, banho e tosa e automações).
 * Regras: dinheiro sempre em centavos inteiros e peso em gramas inteiras (nunca número quebrado);
 * estado só no sessionStorage desta aba; telas montadas só com createElement/textContent; nenhum acesso à rede.
 */
(function () {
  "use strict";

  var CHAVE = "fluxo_demo_petshop_v1";
  var PASSO_GRANEL_G = 500; /* igual ao ERP: cada "+" no granel soma 0,500 kg */
  var RAIZ_IMG = "../../assets/img/";
  var RAIZ_PROD = RAIZ_IMG + "produtos/";
  /* Ilustração de cada produto de exemplo (mesma ordem dos ids 1..25). Foto real com o mesmo nome entra no lugar
     sozinha quando aparece no mapa gerado por tools/gerar_ilustracoes_produtos.py (assets/js/fotos_produtos.js). */
  var SLUGS = [
    "racao-premium-caes-granel", "racao-premium-filhotes-granel", "racao-gatos-castrados-granel",
    "racao-economica-caes-granel", "mistura-passaros-granel", "racao-premium-caes-saco-15kg",
    "racao-premium-filhotes-saco-15kg", "racao-gatos-castrados-saco-10kg", "racao-economica-caes-saco-25kg",
    "bifinho-carne-65g", "petisco-dental-bastao", "sache-gato-salmao-85g", "areia-higienica-4kg",
    "tapete-higienico-30un", "shampoo-neutro-500ml", "antipulgas-caes-10-20kg", "vermifugo-4-comprimidos",
    "coleira-nylon-m", "guia-retratil-3m", "comedouro-inox-22cm", "bebedouro-automatico-2l",
    "bolinha-borracha", "arranhador-gato", "cama-pet-m", "ossinho-no-15cm"
  ];

  function mapaFotos() {
    var m = window.FLUXO_FOTOS_PRODUTOS || {};
    return { fotos: m.fotos || {}, busca: m.busca || {} };
  }

  /* Endereço da imagem: foto real (se houver) > ilustração .svg > ícone antigo. Só nomes conhecidos (sem URL livre). */
  function srcFoto(slug) {
    var m = mapaFotos();
    if (slug && Object.prototype.hasOwnProperty.call(m.fotos, slug)) {
      return RAIZ_PROD + m.fotos[slug];
    }
    if (slug && Object.prototype.hasOwnProperty.call(m.busca, slug)) {
      return RAIZ_PROD + slug + ".svg";
    }
    return "";
  }

  function srcProduto(p) {
    return srcFoto(p.foto) || RAIZ_IMG + (p.icone || "ic-acessorio") + ".svg";
  }
  var FORMAS = [
    ["dinheiro", "Dinheiro"],
    ["pix", "Pix"],
    ["debito", "Cartão de débito"],
    ["credito", "Cartão de crédito"]
  ];
  var MAX_PARCELAS = 6;

  /* ------------------------------------------------------------------ utilidades */
  function $(id) {
    return document.getElementById(id);
  }

  function h(tag, attrs, filhos) {
    var n = document.createElement(tag);
    var k;
    if (attrs) {
      for (k in attrs) {
        if (!Object.prototype.hasOwnProperty.call(attrs, k)) {
          continue;
        }
        if (k === "class") {
          n.className = attrs[k];
        } else if (k === "text") {
          n.textContent = attrs[k];
        } else if (k === "hidden" || k === "disabled") {
          n[k] = Boolean(attrs[k]);
        } else {
          n.setAttribute(k, attrs[k]);
        }
      }
    }
    if (filhos) {
      for (var i = 0; i < filhos.length; i += 1) {
        if (filhos[i] === null || filhos[i] === undefined) {
          continue;
        }
        n.appendChild(typeof filhos[i] === "string" ? document.createTextNode(filhos[i]) : filhos[i]);
      }
    }
    return n;
  }

  function limpar(n) {
    while (n.firstChild) {
      n.removeChild(n.firstChild);
    }
  }

  function milhar(s) {
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  }

  function moeda(c) {
    var neg = c < 0;
    var a = Math.abs(c);
    var inteiro = Math.floor(a / 100);
    var cent = a % 100;
    return (neg ? "- " : "") + "R$ " + milhar(String(inteiro)) + "," + (cent < 10 ? "0" : "") + cent;
  }

  function valorBr(c) {
    var a = Math.abs(c);
    var cent = a % 100;
    return milhar(String(Math.floor(a / 100))) + "," + (cent < 10 ? "0" : "") + cent;
  }

  function kg(g) {
    var inteiro = Math.floor(g / 1000);
    var resto = String(g % 1000);
    while (resto.length < 3) {
      resto = "0" + resto;
    }
    return milhar(String(inteiro)) + "," + resto;
  }

  /* "12,5" -> inteiro escalado (casas=2 -> centavos; casas=3 -> gramas). Sem número quebrado. */
  function lerDecimal(texto, casas) {
    var s = String(texto || "").trim().replace(/\s/g, "");
    if (!s) {
      return 0;
    }
    if (s.indexOf(",") >= 0) {
      s = s.replace(/\./g, "").replace(",", ".");
    }
    var m = /^(\d{1,9})(?:\.(\d+))?$/.exec(s);
    if (!m) {
      return null;
    }
    var frac = (m[2] || "").slice(0, casas);
    while (frac.length < casas) {
      frac += "0";
    }
    var base = 1;
    for (var i = 0; i < casas; i += 1) {
      base *= 10;
    }
    return parseInt(m[1], 10) * base + (frac ? parseInt(frac, 10) : 0);
  }

  /* preço por kg (centavos) x gramas -> centavos, arredondando meio para cima */
  function totalGranel(precoKg, gramas) {
    return Math.floor((precoKg * gramas + 500) / 1000);
  }

  function hojeIso(desloc) {
    var d = new Date();
    var u = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) + (desloc || 0) * 86400000;
    return new Date(u).toISOString().slice(0, 10);
  }

  function dataBr(iso) {
    if (!iso) {
      return "-";
    }
    var p = iso.split("-");
    return p[2] + "/" + p[1] + "/" + p[0];
  }

  function diasAte(iso) {
    var a = Date.parse(hojeIso(0) + "T00:00:00Z");
    var b = Date.parse(iso + "T00:00:00Z");
    return Math.round((b - a) / 86400000);
  }

  function horaAgora() {
    var d = new Date();
    return (d.getHours() < 10 ? "0" : "") + d.getHours() + ":" + (d.getMinutes() < 10 ? "0" : "") + d.getMinutes();
  }

  function rotuloForma(f) {
    for (var i = 0; i < FORMAS.length; i += 1) {
      if (FORMAS[i][0] === f) {
        return FORMAS[i][1];
      }
    }
    return f;
  }

  var temporizadorAviso = null;
  function avisar(texto) {
    var a = $("aviso-flutuante");
    a.textContent = texto;
    a.hidden = false;
    if (temporizadorAviso) {
      clearTimeout(temporizadorAviso);
    }
    temporizadorAviso = setTimeout(function () {
      a.hidden = true;
    }, 3200);
  }

  /* ------------------------------------------------------------------ dados de exemplo (fictícios) */
  function produtosIniciais() {
    /* [id, codigo, nome, preco (centavos), estoque (g ou un), minimo, pesavel, icone, plu, saco] */
    var b = [
      [1, "PS-001", "Ração Premium Cães Adultos (granel)", 1890, 22500, 5000, true, "ic-racao-granel", "00001"],
      [2, "PS-002", "Ração Premium Filhotes (granel)", 2290, 8000, 5000, true, "ic-racao-granel", "00002"],
      [3, "PS-003", "Ração Gatos Castrados (granel)", 2690, 5200, 4000, true, "ic-racao-granel", "00003"],
      [4, "PS-004", "Ração Econômica Cães (granel)", 990, 31000, 10000, true, "ic-racao-granel", "00004"],
      [5, "PS-005", "Mistura para Pássaros (granel)", 1250, 4000, 5000, true, "ic-racao-granel", "00005"],
      [6, "PS-006", "Ração Premium Cães Adultos — saco 15 kg", 21990, 6, 2, false, "ic-racao-saco", "", { granel: 1, peso: 15000, custo: 15000 }],
      [7, "PS-007", "Ração Premium Filhotes — saco 15 kg", 25990, 3, 2, false, "ic-racao-saco", "", { granel: 2, peso: 15000, custo: 18500 }],
      [8, "PS-008", "Ração Gatos Castrados — saco 10,1 kg", 22990, 2, 2, false, "ic-racao-saco", "", { granel: 3, peso: 10100, custo: 16200 }],
      [9, "PS-009", "Ração Econômica Cães — saco 25 kg", 15990, 4, 2, false, "ic-racao-saco", "", { granel: 4, peso: 25000, custo: 11000 }],
      [10, "PS-010", "Bifinho Sabor Carne 65 g", 990, 40, 10, false, "ic-petisco"],
      [11, "PS-011", "Petisco Dental Bastão", 790, 25, 10, false, "ic-petisco"],
      [12, "PS-012", "Sachê Gato Salmão 85 g", 349, 60, 20, false, "ic-petisco"],
      [13, "PS-013", "Areia Higiênica 4 kg", 1990, 12, 5, false, "ic-higiene"],
      [14, "PS-014", "Tapete Higiênico 30 unidades", 5490, 7, 4, false, "ic-higiene"],
      [15, "PS-015", "Shampoo Neutro 500 ml", 2490, 9, 4, false, "ic-higiene"],
      [16, "PS-016", "Antipulgas Cães 10 a 20 kg", 5490, 5, 6, false, "ic-saude"],
      [17, "PS-017", "Vermífugo 4 comprimidos", 3290, 8, 4, false, "ic-saude"],
      [18, "PS-018", "Coleira Nylon Tamanho M", 2990, 10, 3, false, "ic-acessorio"],
      [19, "PS-019", "Guia Retrátil 3 m", 6990, 3, 2, false, "ic-acessorio"],
      [20, "PS-020", "Comedouro Inox 22 cm", 2790, 14, 4, false, "ic-acessorio"],
      [21, "PS-021", "Bebedouro Automático 2 L", 8990, 0, 2, false, "ic-acessorio"],
      [22, "PS-022", "Bolinha de Borracha", 1290, 18, 5, false, "ic-brinquedo"],
      [23, "PS-023", "Arranhador para Gato", 7990, 2, 2, false, "ic-brinquedo"],
      [24, "PS-024", "Cama Pet Tamanho M", 11990, 4, 2, false, "ic-brinquedo"],
      [25, "PS-025", "Ossinho de Nó 15 cm", 690, 30, 10, false, "ic-petisco"]
    ];
    var lista = [];
    for (var i = 0; i < b.length; i += 1) {
      lista.push({
        id: b[i][0], codigo: b[i][1], nome: b[i][2], preco: b[i][3], estoque: b[i][4], minimo: b[i][5],
        pesavel: b[i][6], icone: b[i][7], plu: b[i][8] || "", saco: b[i][9] || null, foto: SLUGS[i] || "",
        categoria: ""
      });
    }
    return lista;
  }

  function estadoInicial() {
    return {
      v: 2,
      produtos: produtosIniciais(),
      carrinho: {},
      caixa: { id: 1, fundo: 10000, dinheiro: 0 },
      vendas: [
        { id: 1, hora: "08:42", cliente: "Balcão", itens: [{ id: 10, nome: "Bifinho Sabor Carne 65 g", qtd: 2, pesavel: false, preco: 990, total: 1980 }], subtotal: 1980, desconto: 0, total: 1980, pagamentos: [{ forma: "pix", valor: 1980, parcelas: 1 }], troco: 0 },
        { id: 2, hora: "09:15", cliente: "Balcão", itens: [{ id: 1, nome: "Ração Premium Cães Adultos (granel)", qtd: 3000, pesavel: true, preco: 1890, total: 5670 }], subtotal: 5670, desconto: 0, total: 5670, pagamentos: [{ forma: "dinheiro", valor: 5670, parcelas: 1 }], troco: 0 },
        { id: 3, hora: "10:03", cliente: "Carla", itens: [{ id: 24, nome: "Cama Pet Tamanho M", qtd: 1, pesavel: false, preco: 11990, total: 11990 }], subtotal: 11990, desconto: 0, total: 11990, pagamentos: [{ forma: "credito", valor: 11990, parcelas: 3 }], troco: 0 }
      ],
      fiados: [
        { id: 1, data: hojeIso(-35), cliente: "Maria Souza", venc: hojeIso(-5), total: 8640, situacao: "aberto", itens: [{ id: 2, nome: "Ração Premium Filhotes (granel)", qtd: 3000, pesavel: true, preco: 2290, total: 6870 }, { id: 22, nome: "Bolinha de Borracha", qtd: 1, pesavel: false, preco: 1290, total: 1290 }, { id: 12, nome: "Sachê Gato Salmão 85 g", qtd: 1, pesavel: false, preco: 349, total: 349 }] },
        { id: 2, data: hojeIso(-3), cliente: "João Pereira", venc: hojeIso(12), total: 4580, situacao: "aberto", itens: [{ id: 2, nome: "Ração Premium Filhotes (granel)", qtd: 2000, pesavel: true, preco: 2290, total: 4580 }] }
      ],
      dividas: [
        { id: 1, venc: hojeIso(2), fornecedor: "Distribuidora Ração Forte", valor: 184000, situacao: "aberta" },
        { id: 2, venc: hojeIso(6), fornecedor: "Conta de energia", valor: 32750, situacao: "aberta" },
        { id: 3, venc: hojeIso(18), fornecedor: "Aluguel da loja", valor: 210000, situacao: "aberta" }
      ],
      aberturas: [],
      lotes: [
        { lote: "L0907", produto: "Sachê Gato Salmão 85 g", validade: hojeIso(3) },
        { lote: "L2311", produto: "Bifinho Sabor Carne 65 g", validade: hojeIso(12) },
        { lote: "L1201", produto: "Antipulgas Cães 10 a 20 kg", validade: hojeIso(90) }
      ],
      seq: { venda: 3, fiado: 2, divida: 3 },
      ultimo: null
    };
  }

  /* ------------------------------------------------------------------ estado */
  var E;
  var ui = { filtro: "todos", busca: "", modo: "unico", forma: "dinheiro", parcelasUnico: 1, parcelas: [], largura: 80, telaAtual: "pdv", vista: "cupom", orcamento: null };

  function carregar() {
    try {
      var bruto = window.sessionStorage.getItem(CHAVE);
      if (bruto) {
        var obj = JSON.parse(bruto);
        if (obj && obj.v === 2 && Array.isArray(obj.produtos)) {
          return obj;
        }
      }
    } catch (e) {
      /* sessionStorage indisponível: segue só em memória */
    }
    return estadoInicial();
  }

  function salvar() {
    try {
      window.sessionStorage.setItem(CHAVE, JSON.stringify(E));
    } catch (e) {
      /* sem armazenamento: a demo continua funcionando nesta página */
    }
  }

  function produto(id) {
    for (var i = 0; i < E.produtos.length; i += 1) {
      if (E.produtos[i].id === id) {
        return E.produtos[i];
      }
    }
    return null;
  }

  function estoqueTexto(p) {
    return p.pesavel ? kg(p.estoque) + " KG" : p.estoque + " UN";
  }

  function estaBaixo(p) {
    return p.estoque <= 0 || (p.minimo > 0 && p.estoque <= p.minimo);
  }

  /* ------------------------------------------------------------------ navegação */
  function mostrarTela(nome) {
    ui.telaAtual = nome;
    var paineis = document.querySelectorAll("[data-painel]");
    for (var i = 0; i < paineis.length; i += 1) {
      paineis[i].hidden = paineis[i].getAttribute("data-painel") !== nome;
    }
    var links = document.querySelectorAll("[data-tela]");
    for (var j = 0; j < links.length; j += 1) {
      links[j].classList.toggle("active", links[j].getAttribute("data-tela") === nome);
    }
    $("navbar-linha").classList.remove("show");
    $("navbar-toggler").setAttribute("aria-expanded", "false");
    fecharMenuMais();
    $("btn-menu-mais").classList.toggle("active", !!document.querySelector('#menu-mais [data-tela="' + nome + '"]'));
    if (window.history && window.history.replaceState) {
      window.history.replaceState(null, "", "#" + nome);
    }
    renderizarTudo();
    window.scrollTo(0, 0);
    if (tour.ativo) {
      posicionarTour(true); /* no tour, a tela rola até o ponto destacado */
    }
  }

  /* ------------------------------------------------------------------ Balcão de Vendas */
  function produtosFiltrados() {
    var termo = ui.busca.toLowerCase();
    var lista = [];
    for (var i = 0; i < E.produtos.length; i += 1) {
      var p = E.produtos[i];
      if (ui.filtro === "granel" && !p.pesavel) {
        continue;
      }
      if (ui.filtro === "unidade" && p.pesavel) {
        continue;
      }
      if (ui.filtro === "baixo" && !estaBaixo(p)) {
        continue;
      }
      if (termo && p.nome.toLowerCase().indexOf(termo) < 0 && p.codigo.toLowerCase().indexOf(termo) < 0) {
        continue;
      }
      lista.push(p);
    }
    return lista;
  }

  function renderizarGrade() {
    var grade = $("grade-produtos");
    limpar(grade);
    var lista = produtosFiltrados();
    $("qtd-todos").textContent = String(E.produtos.length);
    $("pdv-mostrando").textContent = "Mostrando " + lista.length + " de " + E.produtos.length + " produtos";
    if (!lista.length) {
      grade.appendChild(h("div", { class: "alert alert-info", text: "Nenhum produto encontrado com esse filtro." }));
      return;
    }
    for (var i = 0; i < lista.length; i += 1) {
      grade.appendChild(cartaoProduto(lista[i]));
    }
  }

  function cartaoProduto(p) {
    var qtd = E.carrinho[p.id] || 0;
    /* Mesma marcação do pdv.html do ERP (card shadow-sm pcard / pcard-topo / card-body / card-footer). */
    var corEstoque = p.estoque <= 0 ? "text-bg-danger" : (estaBaixo(p) ? "text-bg-warning" : "text-bg-light text-dark border");
    var topo = h("div", { class: "pcard-topo" }, [
      h("img", { src: srcProduto(p), alt: "", width: "64", height: "64", class: "pcard-foto" }),
      p.pesavel ? h("span", { class: "badge text-bg-info pcard-tag-granel", text: "Granel KG" }) : null,
      h("span", { class: "badge pcard-estoque " + corEstoque, text: p.estoque <= 0 ? "Esgotado" : "Estoque: " + estoqueTexto(p) })
    ]);
    var corpo = h("div", { class: "card-body p-2" }, [
      h("div", { class: "small text-muted text-truncate", text: p.codigo }),
      h("div", { class: "fw-semibold pcard-nome", text: p.nome.replace(/(\d) (g|kg|ml)\b/g, "$1\u00a0$2") }),
      h("div", { class: "fs-6 fw-bold text-primary text-money mt-1 pcard-preco" }, [moeda(p.preco) + " ", h("small", { class: "fw-normal text-muted", text: "/ " + (p.pesavel ? "KG" : "UN") })])
    ]);
    var menos = h("button", { type: "button", class: "btn btn-outline-secondary btn-menos", "aria-label": "Diminuir", text: "−" });
    var campo = h("input", { type: "text", inputmode: "decimal", class: "form-control text-center pcard-qtd", "aria-label": "Quantidade de " + p.nome + (p.pesavel ? " em quilos (aceita fração, ex.: 1,250)" : ""), autocomplete: "off" });
    var unidadeKg = p.pesavel ? h("span", { class: "input-group-text pcard-kg", title: "Peso fracionado: digite, por exemplo, 1,250", text: "kg" }) : null;
    campo.value = qtd > 0 ? (p.pesavel ? kg(qtd) : String(qtd)) : "0";
    var mais = h("button", { type: "button", class: "btn btn-primary btn-mais", "aria-label": "Adicionar", text: "+" });
    var passo = p.pesavel ? PASSO_GRANEL_G : 1;
    menos.addEventListener("click", function () {
      ajustar(p.id, -passo);
    });
    mais.addEventListener("click", function () {
      ajustar(p.id, passo);
    });
    campo.addEventListener("change", function () {
      var novo = p.pesavel ? lerDecimal(campo.value, 3) : lerDecimal(campo.value, 0);
      if (novo === null) {
        avisar("Quantidade inválida. Use números, por exemplo 1,250.");
        renderizarGrade();
        return;
      }
      definir(p.id, novo);
    });
    var cartao = h("article", { class: "card shadow-sm pcard" + (p.estoque <= 0 ? " esgotado" : "") + (qtd > 0 ? " no-pedido" : ""), "data-id": String(p.id) }, [
      topo, corpo,
      h("div", { class: "card-footer bg-white p-2 border-top-0" }, [h("div", { class: "input-group input-group-sm" }, [menos, campo, unidadeKg, mais])])
    ]);
    if (p.estoque <= 0) {
      menos.disabled = true;
      mais.disabled = true;
      campo.disabled = true;
    }
    return cartao;
  }

  function definir(id, qtd) {
    var p = produto(id);
    if (!p) {
      return;
    }
    if (qtd <= 0) {
      delete E.carrinho[id];
    } else if (qtd > p.estoque) {
      E.carrinho[id] = p.estoque;
      if (p.estoque <= 0) {
        delete E.carrinho[id];
      }
      mostrarAlerta("Estoque insuficiente para " + p.nome + " (disponível: " + estoqueTexto(p) + ").");
    } else {
      E.carrinho[id] = qtd;
      mostrarAlerta("");
    }
    salvar();
    renderizarPdv();
    pulsar(id);
  }

  function ajustar(id, delta) {
    definir(id, (E.carrinho[id] || 0) + delta);
  }

  function pulsar(id) {
    var c = document.querySelector('.pcard[data-id="' + id + '"]');
    if (c) {
      c.classList.add("pulso-balcao");
      setTimeout(function () {
        c.classList.remove("pulso-balcao");
      }, 260);
    }
  }

  function mostrarAlerta(texto) {
    var a = $("alerta-balcao");
    a.textContent = texto;
    a.hidden = !texto;
  }

  function itensDoCarrinho() {
    var itens = [];
    for (var k in E.carrinho) {
      if (!Object.prototype.hasOwnProperty.call(E.carrinho, k)) {
        continue;
      }
      var p = produto(parseInt(k, 10));
      var q = E.carrinho[k];
      if (!p || q <= 0) {
        continue;
      }
      itens.push({ id: p.id, nome: p.nome, qtd: q, pesavel: p.pesavel, preco: p.preco, total: p.pesavel ? totalGranel(p.preco, q) : p.preco * q });
    }
    return itens;
  }

  function calcular() {
    var itens = itensDoCarrinho();
    var subtotal = 0;
    for (var i = 0; i < itens.length; i += 1) {
      subtotal += itens[i].total;
    }
    var tipo = $("pdv-desconto-tipo").value;
    var bruto = lerDecimal($("pdv-desconto").value, 2);
    var desconto = 0;
    if (bruto !== null && bruto > 0) {
      desconto = tipo === "pct" ? Math.floor((subtotal * Math.min(bruto, 10000) + 5000) / 10000) : bruto;
    }
    if (desconto > subtotal) {
      desconto = subtotal;
    }
    var taxa = 0;
    if ($("pdv-entrega").checked) {
      taxa = lerDecimal($("ent-taxa").value, 2) || 0;
    }
    return { itens: itens, subtotal: subtotal, desconto: desconto, taxa: taxa, total: subtotal - desconto + (itens.length ? taxa : 0), descontoInvalido: bruto === null };
  }

  function renderizarPedido() {
    var c = calcular();
    var lista = $("lista-pedido");
    limpar(lista);
    $("carrinho-vazio").hidden = c.itens.length > 0;
    for (var i = 0; i < c.itens.length; i += 1) {
      lista.appendChild(linhaPedido(c.itens[i]));
    }
    $("v-subtotal").textContent = moeda(c.subtotal);
    $("linha-desconto").hidden = c.desconto <= 0;
    $("v-desconto").textContent = "- " + moeda(c.desconto);
    $("linha-taxa").hidden = c.taxa <= 0;
    $("v-taxa").textContent = moeda(c.taxa);
    $("v-total").textContent = moeda(c.total);
    renderizarPagamento(c);
  }

  function linhaPedido(it) {
    var remover = h("button", { type: "button", class: "btn btn-sm btn-outline-secondary", "aria-label": "Remover " + it.nome, text: "×" });
    remover.addEventListener("click", function () {
      definir(it.id, 0);
    });
    var qtdTxt = it.pesavel ? " × " + moeda(it.preco) + "/kg" : it.qtd + " un × " + moeda(it.preco);
    return h("li", { class: "list-group-item px-0 py-1 small" }, [
      h("span", { class: "item-nome fw-semibold", text: it.nome }),
      h("span", { class: "item-acoes" }, [h("strong", { class: "text-money", text: moeda(it.total) }), remover]),
      h("span", { class: "item-sub text-muted" }, [it.pesavel ? h("span", { class: "badge text-bg-info item-peso", text: kg(it.qtd) + " kg" }) : null, qtdTxt])
    ]);
  }

  function preencherFormas() {
    var box = $("formas-unico");
    limpar(box);
    for (var i = 0; i < FORMAS.length; i += 1) {
      (function (f) {
        var b = h("button", { type: "button", class: "btn btn-sm btn-outline-secondary btn-forma" + (ui.forma === f[0] ? " ativo" : ""), "data-forma": f[0], text: f[1] });
        b.addEventListener("click", function () {
          ui.forma = f[0];
          ui.parcelasUnico = 1;
          preencherFormas();
          renderizarPedido();
        });
        box.appendChild(b);
      })(FORMAS[i]);
    }
    var sel = $("parcela-forma");
    if (!sel.options.length) {
      for (var j = 0; j < FORMAS.length; j += 1) {
        sel.appendChild(h("option", { value: FORMAS[j][0], text: FORMAS[j][1] }));
      }
    }
    preencherParcelas($("parcelas-unico"));
    preencherParcelas($("parcela-vezes"));
  }

  function preencherParcelas(sel) {
    if (sel.options.length) {
      return;
    }
    sel.appendChild(h("option", { value: "1", text: "1x (à vista)" }));
    for (var n = 2; n <= MAX_PARCELAS; n += 1) {
      sel.appendChild(h("option", { value: String(n), text: n + "x" }));
    }
  }

  function rotularParcelas(sel, total) {
    for (var i = 0; i < sel.options.length; i += 1) {
      var n = parseInt(sel.options[i].value, 10);
      var base = n === 1 ? "1x (à vista)" : n + "x";
      sel.options[i].textContent = total > 0 && n > 1 ? base + " de " + moeda(Math.floor(total / n)) : base;
    }
  }

  function somaParcelas() {
    var s = 0;
    var dinheiro = 0;
    for (var i = 0; i < ui.parcelas.length; i += 1) {
      s += ui.parcelas[i].valor;
      if (ui.parcelas[i].forma === "dinheiro") {
        dinheiro += ui.parcelas[i].valor;
      }
    }
    return { soma: s, dinheiro: dinheiro };
  }

  function renderizarPagamento(c) {
    var misto = ui.modo === "misto";
    $("box-pagamento-unico").hidden = misto;
    $("box-pagamento-misto").hidden = !misto;
    $("btn-dividir").textContent = misto ? "Voltar para pagamento único" : "+ Dividir pagamento";
    $("box-parcelas-unico").hidden = ui.forma !== "credito";
    var entrega = $("pdv-entrega").checked;
    var cobrarNaEntrega = entrega && $("ent-cobrar").checked;
    $("box-entrega").hidden = !entrega;
    $("box-ent-troco").hidden = !(cobrarNaEntrega && ui.forma === "dinheiro");
    $("box-ent-maquininha").hidden = !(cobrarNaEntrega && (ui.forma === "debito" || ui.forma === "credito"));
    $("box-recebido").hidden = ui.forma !== "dinheiro" || cobrarNaEntrega;
    rotularParcelas($("parcelas-unico"), c.total);
    $("col-parcela-vezes").hidden = $("parcela-forma").value !== "credito";

    var troco = 0;
    var rotulo = "Troco estimado";
    if (misto) {
      var lista = $("lista-parcelas");
      limpar(lista);
      for (var i = 0; i < ui.parcelas.length; i += 1) {
        (function (idx) {
          var pp = ui.parcelas[idx];
          var x = h("button", { type: "button", class: "btn btn-sm btn-outline-secondary", "aria-label": "Remover pagamento", text: "×" });
          x.addEventListener("click", function () {
            ui.parcelas.splice(idx, 1);
            renderizarPedido();
          });
          lista.appendChild(h("li", { class: "list-group-item bg-transparent px-0 py-1" }, [
            h("span", { text: rotuloForma(pp.forma) + (pp.parcelas > 1 ? " " + pp.parcelas + "x" : "") }),
            h("span", { class: "item-acoes" }, [h("strong", { class: "text-money", text: moeda(pp.valor) }), x])
          ]));
        })(i);
      }
      var s = somaParcelas();
      if (s.soma < c.total) {
        rotulo = "Falta receber";
        troco = c.total - s.soma;
      } else {
        troco = s.soma - c.total;
      }
      if (!$("parcela-valor").value && c.total > s.soma) {
        $("parcela-valor").placeholder = valorBr(c.total - s.soma);
      }
    } else if (ui.forma === "dinheiro") {
      var rec = lerDecimal($("valor-recebido").value, 2);
      troco = rec && rec > c.total ? rec - c.total : 0;
    }
    /* Troco só existe quando há dinheiro na venda (ou quando ainda falta receber no pagamento dividido). */
    var mostrarTroco = misto
      ? (rotulo === "Falta receber" || somaParcelas().dinheiro > 0)
      : (ui.forma === "dinheiro" && !cobrarNaEntrega);
    $("linha-troco").hidden = !mostrarTroco;
    $("troco-rotulo").textContent = rotulo;
    $("v-troco").textContent = moeda(troco);
  }

  function adicionarParcela() {
    var c = calcular();
    var forma = $("parcela-forma").value;
    var bruto = $("parcela-valor").value;
    var valor = bruto ? lerDecimal(bruto, 2) : c.total - somaParcelas().soma;
    if (valor === null || valor <= 0) {
      avisar("Informe um valor válido para este pagamento.");
      return;
    }
    var vezes = forma === "credito" ? parseInt($("parcela-vezes").value, 10) || 1 : 1;
    ui.parcelas.push({ forma: forma, valor: valor, parcelas: vezes });
    $("parcela-valor").value = "";
    renderizarPedido();
  }

  function baixarEstoque(itens) {
    for (var i = 0; i < itens.length; i += 1) {
      var p = produto(itens[i].id);
      if (p.estoque < itens[i].qtd) {
        return "Estoque insuficiente para " + p.nome + ".";
      }
    }
    for (var j = 0; j < itens.length; j += 1) {
      produto(itens[j].id).estoque -= itens[j].qtd;
    }
    return "";
  }

  function finalizar() {
    ui.orcamento = null;
    var c = calcular();
    if (!c.itens.length) {
      mostrarAlerta("O pedido está vazio. Clique em + nos produtos.");
      return;
    }
    if (c.descontoInvalido) {
      mostrarAlerta("Desconto inválido. Use números, por exemplo 5,00.");
      return;
    }
    var pagamentos;
    var troco = 0;
    var entrega = null;
    if ($("pdv-entrega").checked) {
      var cobrar = $("ent-cobrar").checked;
      var comDinheiro = cobrar && ui.modo !== "misto" && ui.forma === "dinheiro";
      var trocoPara = comDinheiro && $("ent-troco").value ? lerDecimal($("ent-troco").value, 2) : 0;
      if (trocoPara === null || (trocoPara > 0 && trocoPara < c.total)) {
        mostrarAlerta("O valor de \"Troco para\" precisa ser maior que o total, ou deixe em branco.");
        return;
      }
      entrega = {
        endereco: $("ent-endereco").value.trim(), telefone: $("ent-telefone").value.trim(), taxa: c.taxa, cobrar: cobrar,
        trocoPara: trocoPara > c.total ? trocoPara : 0,
        maquininha: cobrar && (ui.forma === "debito" || ui.forma === "credito") && $("ent-maquininha").checked
      };
    }
    if (entrega && entrega.cobrar) {
      pagamentos = [{ forma: ui.forma, valor: c.total, parcelas: ui.forma === "credito" ? parseInt($("parcelas-unico").value, 10) || 1 : 1 }];
    } else if (ui.modo === "misto") {
      var s = somaParcelas();
      if (!ui.parcelas.length || s.soma < c.total) {
        mostrarAlerta("Ainda falta receber " + moeda(c.total - s.soma) + ". Adicione outro pagamento.");
        return;
      }
      troco = s.soma - c.total;
      if (troco > s.dinheiro) {
        mostrarAlerta("Só é possível dar troco da parte paga em dinheiro. Ajuste os valores.");
        return;
      }
      pagamentos = ui.parcelas.slice();
    } else {
      var valor = c.total;
      if (ui.forma === "dinheiro") {
        var rec = lerDecimal($("valor-recebido").value, 2);
        if (rec === null) {
          mostrarAlerta("Valor recebido inválido.");
          return;
        }
        if (rec > 0 && rec < c.total) {
          mostrarAlerta("O valor recebido é menor que o total. Use + Dividir pagamento para completar com outra forma.");
          return;
        }
        if (rec > c.total) {
          troco = rec - c.total;
          valor = rec;
        }
      }
      pagamentos = [{ forma: ui.forma, valor: valor, parcelas: ui.forma === "credito" ? parseInt($("parcelas-unico").value, 10) || 1 : 1 }];
    }
    var erro = baixarEstoque(c.itens);
    if (erro) {
      mostrarAlerta(erro);
      return;
    }
    var dinheiro = 0;
    for (var i = 0; i < pagamentos.length; i += 1) {
      if (pagamentos[i].forma === "dinheiro") {
        dinheiro += pagamentos[i].valor;
      }
    }
    if (!(entrega && entrega.cobrar)) {
      E.caixa.dinheiro += dinheiro - troco; /* cobrança na entrega só entra no caixa quando o entregador volta */
    }
    E.seq.venda += 1;
    var venda = {
      id: E.seq.venda, hora: horaAgora(), cliente: $("pdv-identificacao").value.trim() || "Balcão",
      itens: c.itens, subtotal: c.subtotal, desconto: c.desconto, total: c.total, pagamentos: pagamentos, troco: troco, entrega: entrega
    };
    E.vendas.push(venda);
    E.ultimo = { tipo: "venda", id: venda.id };
    var recado = troco > 0 && !(entrega && entrega.cobrar) ? " Troco: " + moeda(troco) + "." : "";
    if (entrega) {
      recado += " Entrega: comanda pronta para separar.";
    }
    concluirPedido("Venda #" + venda.id + " concluída!" + recado);
  }

  function confirmarFiado() {
    ui.orcamento = null;
    var c = calcular();
    var cliente = $("pdv-identificacao").value.trim();
    if (!c.itens.length) {
      mostrarAlerta("O pedido está vazio. Clique em + nos produtos.");
      return;
    }
    if (cliente.length < 2) {
      mostrarAlerta("Para vender fiado, escreva o nome do cliente em Cliente / identificação.");
      $("pdv-identificacao").focus();
      return;
    }
    var erro = baixarEstoque(c.itens);
    if (erro) {
      mostrarAlerta(erro);
      return;
    }
    E.seq.fiado += 1;
    var f = { id: E.seq.fiado, data: hojeIso(0), cliente: cliente, venc: $("pdv-vencimento").value || hojeIso(30), total: c.total, situacao: "aberto", itens: c.itens };
    E.fiados.push(f);
    E.ultimo = { tipo: "fiado", id: f.id };
    concluirPedido("Pedido fiado #" + f.id + " confirmado para " + cliente + " (vence em " + dataBr(f.venc) + ").");
  }

  function mostrarCtaPosVenda() {
    if (ui.ctaFechada || document.getElementById("demo-cta-pos-acao")) {
      return;
    }
    var alvo = $("aviso-venda");
    if (!alvo || !alvo.parentNode) {
      return;
    }
    var query = "?produto=petshop";
    try {
      var bruto = window.sessionStorage.getItem("fluxo_utms_v1");
      if (bruto) {
        var utms = JSON.parse(bruto) || {};
        var chaves = ["utm_source", "utm_medium", "utm_campaign", "utm_content"];
        for (var i = 0; i < chaves.length; i += 1) {
          if (utms[chaves[i]]) {
            query += "&" + chaves[i] + "=" + encodeURIComponent(String(utms[chaves[i]]));
          }
        }
      }
    } catch (_e) {
      /* sessionStorage indisponível */
    }
    var barra = document.createElement("div");
    barra.id = "demo-cta-pos-acao";
    barra.className = "demo-cta-barra";
    barra.setAttribute("role", "region");
    barra.setAttribute("aria-label", "Próximo passo");

    var texto = document.createElement("span");
    var negrito = document.createElement("strong");
    negrito.textContent = "Pronto para usar na sua loja? ";
    texto.appendChild(negrito);
    texto.appendChild(document.createTextNode("Teste 3 dias grátis sem cartão no seu computador."));
    barra.appendChild(texto);

    var acoes = document.createElement("div");
    acoes.className = "demo-cta-acoes";

    var linkBaixar = document.createElement("a");
    linkBaixar.className = "btn btn-sm btn-success";
    linkBaixar.href = "../../baixar/";
    linkBaixar.textContent = "Baixar 3 dias grátis";
    acoes.appendChild(linkBaixar);

    var linkAssinar = document.createElement("a");
    linkAssinar.className = "btn btn-sm btn-outline-success";
    linkAssinar.href = "../../assinar/" + query;
    linkAssinar.textContent = "Assinar Pet Shop";
    acoes.appendChild(linkAssinar);

    var fechar = document.createElement("button");
    fechar.type = "button";
    fechar.className = "demo-cta-fechar";
    fechar.setAttribute("aria-label", "Fechar sugestão");
    fechar.textContent = "×";
    fechar.addEventListener("click", function () {
      ui.ctaFechada = true;
      if (barra.parentNode) {
        barra.parentNode.removeChild(barra);
      }
    });
    acoes.appendChild(fechar);
    barra.appendChild(acoes);

    alvo.parentNode.insertBefore(barra, alvo.nextSibling);
  }

  function concluirPedido(msg) {
    E.carrinho = {};
    ui.parcelas = [];
    ui.modo = "unico";
    $("pdv-identificacao").value = "";
    $("pdv-vencimento").value = "";
    reiniciarFormularioVenda();
    mostrarAlerta("");
    salvar();
    $("aviso-venda-texto").textContent = msg;
    $("aviso-venda").hidden = false;
    mostrarCtaPosVenda();
    renderizarTudo();
    ui.vista = "comanda";
    abrirComprovante();
  }

  /* Nova venda sempre começa no padrão: dinheiro, 1x, sem desconto e sem entrega. */
  function reiniciarFormularioVenda() {
    $("pdv-desconto").value = "0,00";
    $("valor-recebido").value = "0,00";
    ui.forma = "dinheiro";
    ui.parcelasUnico = 1;
    ui.modo = "unico";
    ui.parcelas = [];
    $("parcelas-unico").value = "1";
    $("parcela-vezes").value = "1";
    $("parcela-forma").value = "dinheiro";
    $("pdv-entrega").checked = false;
    $("ent-cobrar").checked = false;
    $("ent-maquininha").checked = false;
    $("ent-endereco").value = "";
    $("ent-telefone").value = "";
    $("ent-taxa").value = "0,00";
    $("ent-troco").value = "";
    preencherFormas();
  }

  /* ------------------------------------------------------------------ venda suspensa e orçamento */
  function suspenderVenda() {
    var c = calcular();
    if (!c.itens.length) {
      mostrarAlerta("Monte o pedido antes de suspender.");
      return;
    }
    E.suspensas = E.suspensas || [];
    E.seqSuspensa = (E.seqSuspensa || 0) + 1;
    E.suspensas.push({ id: E.seqSuspensa, hora: horaAgora(), cliente: $("pdv-identificacao").value.trim() || "Balcão", carrinho: E.carrinho, total: c.total - c.taxa });
    E.carrinho = {};
    $("pdv-identificacao").value = "";
    reiniciarFormularioVenda();
    salvar();
    renderizarPdv();
    avisar("Venda suspensa. O estoque não mudou.");
  }

  function retomarVenda(id) {
    if (itensDoCarrinho().length) {
      mostrarAlerta("Finalize ou suspenda o pedido atual antes de retomar outro.");
      return;
    }
    var lista = E.suspensas || [];
    for (var i = 0; i < lista.length; i += 1) {
      if (lista[i].id === id) {
        var s = lista.splice(i, 1)[0];
        E.carrinho = s.carrinho;
        $("pdv-identificacao").value = s.cliente === "Balcão" ? "" : s.cliente;
        break;
      }
    }
    salvar();
    mostrarAlerta("");
    renderizarPdv();
  }

  function renderizarSuspensas() {
    var box = $("lista-suspensas");
    var lista = E.suspensas || [];
    limpar(box);
    $("box-suspensas").hidden = !lista.length;
    lista.forEach(function (s) {
      var botaoRetomar = h("button", { type: "button", class: "btn btn-sm btn-outline-primary", text: "Retomar" });
      botaoRetomar.addEventListener("click", function () {
        retomarVenda(s.id);
      });
      box.appendChild(h("li", { class: "list-group-item d-flex justify-content-between align-items-center px-0" }, [
        h("span", { text: s.hora + " · " + s.cliente + " · " + moeda(s.total) }), botaoRetomar
      ]));
    });
  }

  function abrirOrcamento() {
    var c = calcular();
    if (!c.itens.length) {
      mostrarAlerta("Monte o pedido para gerar o orçamento.");
      return;
    }
    ui.orcamento = { cliente: $("pdv-identificacao").value.trim() || "Balcão", itens: c.itens, subtotal: c.subtotal, desconto: c.desconto, taxa: c.taxa, total: c.total };
    abrirComprovante();
  }

  function renderizarPdv() {
    var esperado = E.caixa.fundo + E.caixa.dinheiro;
    $("badge-caixa").textContent = "Caixa #" + E.caixa.id + " aberto · Esperado: " + moeda(esperado);
    renderizarPreVendas();
    renderizarGrade();
    renderizarPedido();
    renderizarSuspensas();
  }

  function adicionarPorCodigo(texto) {
    var t = texto.trim();
    if (!t) {
      return false;
    }
    /* Etiqueta de balança com código de barras: 2 + PLU(5) + PESO em gramas(6) + dígito verificador */
    if (/^2\d{12}$/.test(t)) {
      var soma = 0;
      for (var i = 0; i < 12; i += 1) {
        soma += parseInt(t.charAt(i), 10) * (i % 2 === 0 ? 1 : 3);
      }
      if ((10 - (soma % 10)) % 10 !== parseInt(t.charAt(12), 10)) {
        mostrarAlerta("Etiqueta de balança com dígito verificador errado. Leia de novo.");
        return true;
      }
      var plu = t.substr(1, 5);
      var gramas = parseInt(t.substr(6, 6), 10);
      for (var j = 0; j < E.produtos.length; j += 1) {
        if (E.produtos[j].plu === plu) {
          ajustar(E.produtos[j].id, gramas);
          avisar("Etiqueta de balança: " + kg(gramas) + " kg de " + E.produtos[j].nome);
          return true;
        }
      }
      mostrarAlerta("Nenhum produto a granel com o código de balança " + plu + ".");
      return true;
    }
    for (var k = 0; k < E.produtos.length; k += 1) {
      if (E.produtos[k].codigo.toLowerCase() === t.toLowerCase()) {
        ajustar(E.produtos[k].id, E.produtos[k].pesavel ? PASSO_GRANEL_G : 1);
        return true;
      }
    }
    return false;
  }

  /* ------------------------------------------------------------------ comprovante */
  function linhaPapel(rotulo, valor) {
    return h("div", { class: "linha-item" }, [h("span", { text: rotulo }), h("span", { text: valor })]);
  }

  function papelOrcamento(papel, doc) {
    papel.appendChild(h("header", null, [
      h("div", { class: "fw-semibold", text: "PET SHOP EXEMPLO" }),
      h("div", { class: "fw-semibold", text: "ORÇAMENTO — não é cupom fiscal" }),
      h("div", { text: "Data: " + dataBr(hojeIso(0)) + " " + horaAgora() })
    ]));
    papel.appendChild(h("div", { text: "Cliente: " + doc.cliente }));
    papel.appendChild(h("div", { class: "separador" }));
    doc.itens.forEach(function (it) {
      papel.appendChild(linhaPapel(it.nome, valorBr(it.total)));
      papel.appendChild(h("div", { class: "text-muted", text: it.pesavel ? kg(it.qtd) + " kg x " + valorBr(it.preco) + "/kg" : it.qtd + " un x " + valorBr(it.preco) }));
    });
    papel.appendChild(h("div", { class: "separador" }));
    if (doc.desconto > 0) {
      papel.appendChild(linhaPapel("Desconto", "-" + valorBr(doc.desconto)));
    }
    if (doc.taxa > 0) {
      papel.appendChild(linhaPapel("Taxa de entrega", valorBr(doc.taxa)));
    }
    papel.appendChild(h("div", { class: "total-comp" }, [h("span", { text: "TOTAL" }), h("span", { text: moeda(doc.total) })]));
    papel.appendChild(h("footer", { text: "Demonstração. O orçamento não baixa o estoque nem mexe no caixa." }));
  }

  function papelComanda(papel, doc) {
    var ent = doc.entrega;
    var forma = rotuloForma(doc.pagamentos[0].forma);
    papel.appendChild(h("header", null, [
      h("div", { class: "fw-bold comanda-faixa", text: "PEDIDO PARA ENTREGA" }),
      h("div", { text: "Pedido #" + doc.id + " · " + dataBr(hojeIso(0)) + " " + doc.hora })
    ]));
    var volumes = 0;
    doc.itens.forEach(function (it) {
      volumes += it.pesavel ? 1 : it.qtd;
      papel.appendChild(h("div", { class: "comanda-item" }, [h("span", { text: "[ ] " }), h("strong", { text: it.pesavel ? kg(it.qtd) + " KG " : it.qtd + "x " }), h("span", { text: it.nome })]));
    });
    papel.appendChild(h("div", { text: "Volumes para conferir: " + volumes }));
    papel.appendChild(h("div", { class: "separador" }));
    papel.appendChild(h("div", { text: "Cliente: " + doc.cliente }));
    if (ent.telefone) {
      papel.appendChild(h("div", { text: "Telefone: " + ent.telefone }));
    }
    if (ent.endereco) {
      papel.appendChild(h("div", { text: "Endereço: " + ent.endereco }));
    }
    papel.appendChild(h("div", { class: "comanda-selo", text: ent.cobrar ? "COBRAR NA ENTREGA (" + forma + ")" : "JÁ PAGO (" + forma + ")" }));
    if (ent.maquininha) {
      papel.appendChild(h("div", { class: "comanda-selo", text: "LEVAR MAQUININHA" }));
    }
    if (ent.trocoPara > 0) {
      papel.appendChild(h("div", { class: "fw-bold", text: "Troco para " + moeda(ent.trocoPara) + " → levar troco " + moeda(ent.trocoPara - doc.total) }));
    }
    papel.appendChild(h("div", { class: "separador" }));
    papel.appendChild(linhaPapel("Subtotal", valorBr(doc.subtotal - doc.desconto)));
    papel.appendChild(linhaPapel("Taxa de entrega", valorBr(ent.taxa)));
    papel.appendChild(h("div", { class: "total-comp" }, [h("span", { text: "TOTAL" }), h("span", { text: moeda(doc.total) })]));
    papel.appendChild(h("div", { text: "Entregador: ______________" }));
    papel.appendChild(h("div", { text: "Recebido por: ______________" }));
    papel.appendChild(h("footer", { text: "Demonstração — comanda de separação, sem valor fiscal." }));
  }

  function abrirComprovante() {
    var orc = ui.orcamento;
    var doc = null;
    if (!orc) {
      if (!E.ultimo) {
        return;
      }
      var lista = E.ultimo.tipo === "venda" ? E.vendas : E.fiados;
      for (var i = 0; i < lista.length; i += 1) {
        if (lista[i].id === E.ultimo.id) {
          doc = lista[i];
        }
      }
      if (!doc) {
        return;
      }
    }
    var papel = $("papel-comprovante");
    limpar(papel);
    papel.className = "comprovante-papel " + (ui.largura === 58 ? "comprovante-58mm" : "comprovante-80mm");
    var temComanda = !orc && !!doc.entrega;
    var vista = orc ? "orcamento" : (temComanda && ui.vista === "comanda" ? "comanda" : "cupom");
    $("titulo-comprovante").textContent = orc ? "Orçamento" : (vista === "comanda" ? "Comanda de entrega" : "Comprovante");
    $("vista-documento").hidden = !temComanda;
    var abasDoc = document.querySelectorAll("[data-vista]");
    for (var a = 0; a < abasDoc.length; a += 1) {
      abasDoc[a].classList.toggle("active", abasDoc[a].getAttribute("data-vista") === vista);
    }
    var larguraBotoes = document.querySelectorAll("[data-largura]");
    for (var w = 0; w < larguraBotoes.length; w += 1) {
      larguraBotoes[w].classList.toggle("ativo", parseInt(larguraBotoes[w].getAttribute("data-largura"), 10) === ui.largura);
    }
    if (vista !== "cupom") {
      if (vista === "orcamento") {
        papelOrcamento(papel, orc);
      } else {
        papelComanda(papel, doc);
      }
      abrirDialogo($("dialogo-comprovante"));
      return;
    }
    var ehVenda = E.ultimo.tipo === "venda";
    papel.appendChild(h("header", null, [
      h("div", { class: "fw-semibold", text: "PET SHOP EXEMPLO" }),
      h("div", { text: "Rua da Demonstração, 100" }),
      h("div", { class: "fw-semibold", text: ehVenda ? "Venda #" + doc.id : "Pedido a receber (Fiado) #" + doc.id }),
      h("div", { text: "Data: " + dataBr(ehVenda ? hojeIso(0) : doc.data) + (ehVenda ? " " + doc.hora : "") + " · Operador: dono" })
    ]));
    papel.appendChild(h("div", { text: "Cliente: " + (doc.cliente || "Balcão") }));
    if (!ehVenda) {
      papel.appendChild(h("div", { text: "Vencimento: " + dataBr(doc.venc) }));
    }
    papel.appendChild(h("div", { class: "separador" }));
    for (var j = 0; j < doc.itens.length; j += 1) {
      var it = doc.itens[j];
      papel.appendChild(h("div", { class: "linha-item" }, [h("span", { text: it.nome }), h("span", { text: valorBr(it.total) })]));
      papel.appendChild(h("div", { class: "text-muted", text: it.pesavel ? kg(it.qtd) + " kg x " + valorBr(it.preco) + "/kg" : it.qtd + " un x " + valorBr(it.preco) }));
    }
    papel.appendChild(h("div", { class: "separador" }));
    if (ehVenda) {
      papel.appendChild(h("div", { class: "linha-item" }, [h("span", { text: "Subtotal" }), h("span", { text: valorBr(doc.subtotal) })]));
      if (doc.desconto > 0) {
        papel.appendChild(h("div", { class: "linha-item" }, [h("span", { text: "Desconto" }), h("span", { text: "-" + valorBr(doc.desconto) })]));
      }
      if (doc.entrega && doc.entrega.taxa > 0) {
        papel.appendChild(linhaPapel("Taxa de entrega", valorBr(doc.entrega.taxa)));
      }
    }
    papel.appendChild(h("div", { class: "total-comp" }, [h("span", { text: "TOTAL" }), h("span", { text: moeda(doc.total) })]));
    if (ehVenda) {
      papel.appendChild(h("div", { class: "separador" }));
      for (var k = 0; k < doc.pagamentos.length; k += 1) {
        var pg = doc.pagamentos[k];
        papel.appendChild(h("div", { class: "linha-item" }, [h("span", { text: rotuloForma(pg.forma) + (pg.parcelas > 1 ? " " + pg.parcelas + "x" : "") }), h("span", { text: valorBr(pg.valor) })]));
      }
      if (doc.troco > 0) {
        papel.appendChild(h("div", { class: "linha-item" }, [h("span", { text: "Troco" }), h("span", { text: valorBr(doc.troco) })]));
      }
    } else {
      papel.appendChild(h("div", { text: "Assinatura do cliente: ______________" }));
    }
    papel.appendChild(h("footer", { text: "Demonstração — documento sem valor fiscal. No sistema de verdade, lojas do RJ emitem a NFC-e com o QR Code." }));
    abrirDialogo($("dialogo-comprovante"));
  }

  function abrirDialogo(d) {
    if (typeof d.showModal === "function") {
      if (!d.open) {
        d.showModal();
      }
    } else {
      d.setAttribute("open", "");
    }
  }

  function fecharDialogo(d) {
    if (typeof d.close === "function") {
      d.close();
    } else {
      d.removeAttribute("open");
    }
  }

  /* ------------------------------------------------------------------ abrir saco (granel em 1 clique) */
  function sacos() {
    var l = [];
    for (var i = 0; i < E.produtos.length; i += 1) {
      if (E.produtos[i].saco) {
        l.push(E.produtos[i]);
      }
    }
    return l;
  }

  function abrirSaco(sacoId, qtdSacos, pesoG) {
    var s = produto(sacoId);
    if (!s || !s.saco) {
      return false;
    }
    if (qtdSacos < 1 || s.estoque < qtdSacos) {
      avisar("Não há sacos suficientes de " + s.nome + " no estoque.");
      return false;
    }
    if (!pesoG || pesoG <= 0) {
      avisar("Informe o peso do saco em kg.");
      return false;
    }
    var g = produto(s.saco.granel);
    var totalG = pesoG * qtdSacos;
    s.estoque -= qtdSacos;
    g.estoque += totalG;
    var custoKg = Math.floor((s.saco.custo * 1000 + Math.floor(pesoG / 2)) / pesoG);
    E.aberturas.unshift({ origem: s.nome, destino: g.nome, totalG: totalG, custoKg: custoKg });
    salvar();
    avisar(qtdSacos + " saco(s) aberto(s): +" + kg(totalG) + " kg em " + g.nome + ".");
    renderizarTudo();
    return true;
  }

  function prepararDialogoSaco() {
    var sel = $("saco-origem");
    limpar(sel);
    var l = sacos();
    for (var i = 0; i < l.length; i += 1) {
      sel.appendChild(h("option", { value: String(l[i].id), text: l[i].nome + " (" + l[i].estoque + " UN)" }));
    }
    atualizarPreviaSaco();
  }

  function atualizarPreviaSaco() {
    var s = produto(parseInt($("saco-origem").value, 10));
    if (!s) {
      return;
    }
    if (document.activeElement !== $("saco-peso")) {
      $("saco-peso").value = kg(s.saco.peso);
    }
    var q = lerDecimal($("saco-qtd").value, 0) || 0;
    var p = lerDecimal($("saco-peso").value, 3) || 0;
    $("saco-previa").textContent = "Vai entrar " + kg(p * q) + " kg em " + produto(s.saco.granel).nome + ".";
  }

  function renderizarPet() {
    var box = $("lista-sacos");
    limpar(box);
    var l = sacos();
    for (var i = 0; i < l.length; i += 1) {
      (function (s) {
        var g = produto(s.saco.granel);
        var b = h("button", { type: "button", class: "btn btn-sm btn-outline-success", text: "Abrir 1 saco", disabled: s.estoque <= 0 });
        b.addEventListener("click", function () {
          abrirSaco(s.id, 1, s.saco.peso);
        });
        box.appendChild(h("div", { class: "par-saco" }, [
          h("div", null, [
            h("div", { class: "fw-semibold", text: s.nome + " — " + s.estoque + " UN" }),
            h("div", { class: "seta", text: "→ " + g.nome + ": " + kg(g.estoque) + " kg (+" + kg(s.saco.peso) + " kg por saco)" })
          ]),
          b
        ]));
      })(l[i]);
    }
    var tab = $("tabela-aberturas");
    limpar(tab);
    if (!E.aberturas.length) {
      tab.appendChild(h("tr", null, [h("td", { colspan: "4", class: "tabela-vazia", text: "Nenhum saco aberto nesta demonstração ainda." })]));
    }
    for (var j = 0; j < E.aberturas.length; j += 1) {
      var a = E.aberturas[j];
      tab.appendChild(h("tr", null, [
        h("td", { text: a.origem }), h("td", { text: a.destino }),
        h("td", { class: "text-end text-money", text: kg(a.totalG) }), h("td", { class: "text-end text-money", text: moeda(a.custoKg) })
      ]));
    }
    var lotes = $("tabela-lotes");
    limpar(lotes);
    var ord = E.lotes.slice().sort(function (x, y) {
      return x.validade < y.validade ? -1 : 1;
    });
    for (var k = 0; k < ord.length; k += 1) {
      var d = diasAte(ord[k].validade);
      var sit = d <= 7 ? ["text-bg-danger", "Vence em " + d + " dia(s)"] : (d <= 30 ? ["text-bg-warning", "Vence em " + d + " dias"] : ["text-bg-success", "No prazo"]);
      lotes.appendChild(h("tr", null, [
        h("td", { text: ord[k].lote }), h("td", { text: ord[k].produto }), h("td", { text: dataBr(ord[k].validade) }),
        h("td", null, [h("span", { class: "badge " + sit[0], text: sit[1] })])
      ]));
    }
  }

  /* ------------------------------------------------------------------ fiados */
  function fiadosAbertos() {
    var l = [];
    for (var i = 0; i < E.fiados.length; i += 1) {
      if (E.fiados[i].situacao === "aberto") {
        l.push(E.fiados[i]);
      }
    }
    return l;
  }

  function renderizarFiados() {
    var tab = $("tabela-fiados");
    limpar(tab);
    var lista = E.fiados.slice().reverse();
    if (!lista.length) {
      tab.appendChild(h("tr", null, [h("td", { colspan: "7", class: "tabela-vazia", text: "Nenhum pedido a receber." })]));
    }
    for (var i = 0; i < lista.length; i += 1) {
      tab.appendChild(linhaFiado(lista[i]));
    }
  }

  function linhaFiado(f) {
    var atrasado = f.situacao === "aberto" && diasAte(f.venc) < 0;
    var sit = f.situacao === "pago" ? h("span", { class: "badge text-bg-success", text: "Recebido (" + rotuloForma(f.recebidoForma) + ")" })
      : h("span", { class: "badge " + (atrasado ? "text-bg-danger" : "text-bg-warning"), text: atrasado ? "Atrasado" : "Em aberto" });
    var acoes = h("td", { class: "text-end" });
    if (f.situacao === "aberto") {
      var sel = h("select", { class: "form-select form-select-sm", "aria-label": "Forma de recebimento" });
      for (var i = 0; i < FORMAS.length; i += 1) {
        sel.appendChild(h("option", { value: FORMAS[i][0], text: FORMAS[i][1] }));
      }
      var b = h("button", { type: "button", class: "btn btn-sm btn-success", text: "Receber" });
      b.addEventListener("click", function () {
        f.situacao = "pago";
        f.recebidoForma = sel.value;
        if (sel.value === "dinheiro") {
          E.caixa.dinheiro += f.total;
        }
        salvar();
        avisar("Fiado #" + f.id + " recebido: " + moeda(f.total) + ".");
        renderizarTudo();
      });
      acoes.appendChild(h("div", { class: "grupo-botoes" }, [sel, b]));
    } else {
      var imp = h("button", { type: "button", class: "btn btn-sm btn-outline-primary", text: "Imprimir" });
      imp.addEventListener("click", function () {
        E.ultimo = { tipo: "fiado", id: f.id };
        abrirComprovante();
      });
      acoes.appendChild(imp);
    }
    return h("tr", null, [
      h("td", { text: String(f.id) }), h("td", { text: dataBr(f.data) }), h("td", { class: "fw-semibold", text: f.cliente }),
      h("td", { class: atrasado ? "texto-perigo negrito" : "", text: dataBr(f.venc) }),
      h("td", { class: "text-end text-money", text: moeda(f.total) }), h("td", null, [sit]), acoes
    ]);
  }

  function atualizarBadgeFiados() {
    var abertos = fiadosAbertos();
    var atrasados = 0;
    for (var i = 0; i < abertos.length; i += 1) {
      if (diasAte(abertos[i].venc) < 0) {
        atrasados += 1;
      }
    }
    var b = $("badge-fiados");
    b.hidden = abertos.length === 0;
    b.textContent = String(abertos.length);
    b.className = "badge rounded-pill ms-1 " + (atrasados ? "text-bg-danger" : "text-bg-warning");
    return { abertos: abertos, atrasados: atrasados };
  }

  /* ------------------------------------------------------------------ dashboard */
  function barras(alvo, dados, classeCor) {
    limpar(alvo);
    if (!dados.length) {
      alvo.appendChild(h("p", { class: "text-muted small", text: "Faça uma venda no Balcão de Vendas para ver o gráfico." }));
      return;
    }
    var max = 0;
    for (var i = 0; i < dados.length; i += 1) {
      max = Math.max(max, dados[i][1]);
    }
    var ns = "http://www.w3.org/2000/svg";
    for (var j = 0; j < dados.length; j += 1) {
      var svg = document.createElementNS(ns, "svg");
      svg.setAttribute("viewBox", "0 0 100 10");
      svg.setAttribute("preserveAspectRatio", "none");
      svg.setAttribute("aria-hidden", "true");
      var fundo = document.createElementNS(ns, "rect");
      fundo.setAttribute("class", "barra-fundo");
      fundo.setAttribute("width", "100");
      fundo.setAttribute("height", "10");
      fundo.setAttribute("rx", "2");
      var val = document.createElementNS(ns, "rect");
      val.setAttribute("class", "barra-valor" + (classeCor ? " " + classeCor : ""));
      val.setAttribute("width", String(max ? Math.max(2, Math.round((dados[j][1] * 100) / max)) : 0));
      val.setAttribute("height", "10");
      val.setAttribute("rx", "2");
      svg.appendChild(fundo);
      svg.appendChild(val);
      alvo.appendChild(h("div", { class: "barra-linha" }, [
        h("span", { class: "barra-nome", title: dados[j][0], text: dados[j][0] }),
        svg,
        h("strong", { class: "text-money", text: moeda(dados[j][1]) })
      ]));
    }
  }

  function renderizarDashboard() {
    var qtd = E.vendas.length;
    var entradas = 0;
    var porProduto = {};
    var porForma = {};
    for (var i = 0; i < E.vendas.length; i += 1) {
      var v = E.vendas[i];
      entradas += v.total;
      for (var j = 0; j < v.itens.length; j += 1) {
        porProduto[v.itens[j].nome] = (porProduto[v.itens[j].nome] || 0) + v.itens[j].total;
      }
      var trocoRestante = v.troco;
      for (var k = 0; k < v.pagamentos.length; k += 1) {
        var pg = v.pagamentos[k];
        var val = pg.valor;
        if (pg.forma === "dinheiro" && trocoRestante > 0) {
          var t = Math.min(trocoRestante, val);
          val -= t;
          trocoRestante -= t;
        }
        porForma[rotuloForma(pg.forma)] = (porForma[rotuloForma(pg.forma)] || 0) + val;
      }
    }
    for (var f = 0; f < E.fiados.length; f += 1) {
      if (E.fiados[f].situacao === "pago") {
        entradas += E.fiados[f].total;
      }
    }
    var info = atualizarBadgeFiados();
    var totalFiado = 0;
    for (var a = 0; a < info.abertos.length; a += 1) {
      totalFiado += info.abertos[a].total;
    }
    var compromissos = 0;
    for (var d = 0; d < E.dividas.length; d += 1) {
      if (E.dividas[d].situacao === "aberta" && diasAte(E.dividas[d].venc) <= 7) {
        compromissos += E.dividas[d].valor;
      }
    }
    var granel = 0;
    var baixos = [];
    for (var p = 0; p < E.produtos.length; p += 1) {
      if (E.produtos[p].pesavel) {
        granel += E.produtos[p].estoque;
      }
      if (estaBaixo(E.produtos[p])) {
        baixos.push(E.produtos[p]);
      }
    }
    $("k-vendas").textContent = String(qtd);
    $("k-entradas").textContent = moeda(entradas);
    $("k-ticket").textContent = moeda(qtd ? Math.floor((entradas - entradasFiado() + Math.floor(qtd / 2)) / qtd) : 0);
    $("k-fiados").textContent = moeda(totalFiado);
    $("k-fiados-qtd").textContent = info.abertos.length + " em aberto" + (info.atrasados ? " · " + info.atrasados + " atrasado(s)" : "");
    $("kpi-fiados").className = "card kpi border-start border-4 shadow-sm h-100 " + (info.atrasados ? "border-danger" : "border-info");
    $("k-caixa").textContent = moeda(E.caixa.fundo + E.caixa.dinheiro);
    $("k-compromissos").textContent = moeda(compromissos);
    $("k-granel").textContent = kg(granel) + " kg";
    $("k-baixo").textContent = String(baixos.length);
    barras($("grafico-top"), ordenar(porProduto).slice(0, 5), "");
    barras($("grafico-formas"), ordenar(porForma), "cor-2");
    var tab = $("tabela-baixo");
    limpar(tab);
    if (!baixos.length) {
      tab.appendChild(h("tr", null, [h("td", { colspan: "4", class: "tabela-vazia", text: "Nenhum item em estoque crítico no momento." })]));
    }
    for (var b = 0; b < baixos.length; b += 1) {
      tab.appendChild(h("tr", null, [
        h("td", { text: baixos[b].codigo }), h("td", { class: "fw-semibold", text: baixos[b].nome }),
        h("td", { class: "text-end text-money text-danger fw-semibold", text: estoqueTexto(baixos[b]) }),
        h("td", { class: "text-end text-money", text: baixos[b].pesavel ? kg(baixos[b].minimo) + " KG" : baixos[b].minimo + " UN" })
      ]));
    }
  }

  function entradasFiado() {
    var s = 0;
    for (var i = 0; i < E.fiados.length; i += 1) {
      if (E.fiados[i].situacao === "pago") {
        s += E.fiados[i].total;
      }
    }
    return s;
  }

  function ordenar(mapa) {
    var l = [];
    for (var k in mapa) {
      if (Object.prototype.hasOwnProperty.call(mapa, k) && mapa[k] > 0) {
        l.push([k, mapa[k]]);
      }
    }
    l.sort(function (x, y) {
      return y[1] - x[1];
    });
    return l;
  }

  /* ------------------------------------------------------------------ dívidas e boletos */
  var BASE_FATOR_2025 = Date.UTC(2025, 1, 22); /* fator 1000 = 22/02/2025 (reinício oficial do fator de vencimento) */

  function lerLinhaDigitavel(texto) {
    var n = String(texto || "").replace(/\D/g, "");
    var fator;
    var valor;
    if (n.length === 47) {
      fator = parseInt(n.substr(33, 4), 10);
      valor = parseInt(n.substr(37, 10), 10);
    } else if (n.length === 44 && n.charAt(0) !== "8") {
      fator = parseInt(n.substr(5, 4), 10);
      valor = parseInt(n.substr(9, 10), 10);
    } else if (n.length === 48 && n.charAt(0) === "8") {
      return { erro: "Conta de consumo (água, luz, telefone): confira o valor e o vencimento impressos na conta." };
    } else {
      return { erro: "O código precisa ter 47 números (linha digitável) ou 44 (código de barras)." };
    }
    var venc = "";
    if (fator >= 1000) {
      venc = new Date(BASE_FATOR_2025 + (fator - 1000) * 86400000).toISOString().slice(0, 10);
    }
    return { valor: valor, venc: venc };
  }

  function codigoExemplo() {
    var dias = 10;
    var alvo = Date.parse(hojeIso(dias) + "T00:00:00Z");
    var fator = 1000 + Math.round((alvo - BASE_FATOR_2025) / 86400000);
    var valor = "0000123450";
    /* 33 posições (3 campos + dígito geral) + fator (4) + valor (10) = 47 */
    return "23790504004" + "00000000000" + "0000000000" + "1" + String(fator) + valor;
  }

  function renderizarFinanceiro() {
    var tab = $("tabela-dividas");
    limpar(tab);
    var l = E.dividas.slice().sort(function (x, y) {
      return x.venc < y.venc ? -1 : 1;
    });
    for (var i = 0; i < l.length; i += 1) {
      (function (d) {
        var dias = diasAte(d.venc);
        var sit = d.situacao === "paga" ? h("span", { class: "badge text-bg-success", text: "Paga" })
          : h("span", { class: "badge " + (dias < 0 ? "text-bg-danger" : (dias <= 7 ? "text-bg-warning" : "text-bg-light")), text: dias < 0 ? "Vencida" : (dias === 0 ? "Vence hoje" : "Em " + dias + " dia(s)") });
        var acao = h("td", { class: "text-end" });
        if (d.situacao !== "paga") {
          var b = h("button", { type: "button", class: "btn btn-sm btn-outline-success", text: "Marcar paga" });
          b.addEventListener("click", function () {
            d.situacao = "paga";
            salvar();
            renderizarTudo();
          });
          acao.appendChild(b);
        }
        tab.appendChild(h("tr", null, [
          h("td", { text: dataBr(d.venc) }), h("td", { class: "fw-semibold", text: d.fornecedor }),
          h("td", { class: "text-end text-money", text: moeda(d.valor) }), h("td", null, [sit]), acao
        ]));
      })(l[i]);
    }
  }

  function lerBoleto() {
    var r = lerLinhaDigitavel($("boleto-codigo").value);
    var caixa = $("boleto-leitura");
    caixa.hidden = false;
    if (r.erro) {
      caixa.className = "alert alert-warning small";
      caixa.textContent = r.erro;
      return;
    }
    caixa.className = "alert alert-info small";
    caixa.textContent = "Lido: valor " + moeda(r.valor) + (r.venc ? ", vencimento " + dataBr(r.venc) : ", sem vencimento no código") + ". Confira e cadastre.";
    $("boleto-valor").value = valorBr(r.valor);
    if (r.venc) {
      $("boleto-vencimento").value = r.venc;
    }
  }

  function cadastrarBoleto(ev) {
    ev.preventDefault();
    var fornecedor = $("boleto-fornecedor").value.trim();
    var valor = lerDecimal($("boleto-valor").value, 2);
    var venc = $("boleto-vencimento").value;
    if (fornecedor.length < 2 || !valor || valor <= 0 || !venc) {
      avisar("Preencha fornecedor, valor e vencimento.");
      return;
    }
    E.seq.divida += 1;
    E.dividas.push({ id: E.seq.divida, venc: venc, fornecedor: fornecedor, valor: valor, situacao: "aberta" });
    salvar();
    $("form-boleto").reset();
    $("boleto-leitura").hidden = true;
    avisar("Dívida cadastrada: " + fornecedor + " — " + moeda(valor) + ".");
    renderizarTudo();
  }

  /* ------------------------------------------------------------------ rádio da loja (voz do navegador) */
  var AVISOS = [
    "Atenção, clientes: hoje tem ração a granel fresquinha, direto do saco!",
    "Banho e tosa: o pet da família Oliveira já está pronto para buscar.",
    "Promoção do dia: na compra de dois sachês, o terceiro sai pela metade do preço.",
    "Lembrete: temos entrega no bairro. Pergunte no caixa."
  ];

  function vozes() {
    if (!("speechSynthesis" in window)) {
      return [];
    }
    var todas = window.speechSynthesis.getVoices();
    var pt = [];
    for (var i = 0; i < todas.length; i += 1) {
      if (/^pt/i.test(todas[i].lang)) {
        pt.push(todas[i]);
      }
    }
    return pt;
  }

  function preencherVozes() {
    var sel = $("radio-voz");
    limpar(sel);
    var l = vozes();
    if (!l.length) {
      sel.appendChild(h("option", { value: "", text: "Voz padrão do navegador" }));
      return;
    }
    for (var i = 0; i < l.length; i += 1) {
      sel.appendChild(h("option", { value: l[i].name, text: l[i].name.replace(/Microsoft |Google /, "") }));
    }
  }

  function falar(texto) {
    var status = $("radio-status");
    if (!("speechSynthesis" in window) || typeof window.SpeechSynthesisUtterance !== "function") {
      status.textContent = "Este navegador não tem voz. No sistema de verdade, o aviso toca nas caixas de som da loja.";
      return;
    }
    window.speechSynthesis.cancel();
    var u = new window.SpeechSynthesisUtterance(texto);
    u.lang = "pt-BR";
    u.rate = parseFloat($("radio-velocidade").value) || 1;
    var nome = $("radio-voz").value;
    var l = vozes();
    for (var i = 0; i < l.length; i += 1) {
      if (l[i].name === nome) {
        u.voice = l[i];
      }
    }
    var comecou = false;
    u.onstart = function () {
      comecou = true;
      status.textContent = "No ar: " + texto;
      noAr(true, Math.max(4000, texto.length * 90));
    };
    u.onend = function () {
      status.textContent = "Pronto para falar.";
      if (comecou) {
        noAr(false); /* sem voz de verdade, o visual segue no ar pelo tempo do texto */
      }
    };
    u.onerror = function () {
      status.textContent = "Não foi possível tocar o aviso neste navegador.";
    };
    window.speechSynthesis.speak(u);
  }

  function renderizarSom() {
    var box = $("lista-avisos");
    if (box.childNodes.length) {
      return;
    }
    for (var i = 0; i < AVISOS.length; i += 1) {
      (function (t) {
        var b = h("button", { type: "button", class: "btn btn-sm btn-outline-primary", text: "Falar" });
        b.addEventListener("click", function () {
          $("radio-texto").value = t;
          falar(t);
        });
        box.appendChild(h("div", { class: "aviso-pronto" }, [h("span", { text: t }), b]));
      })(AVISOS[i]);
    }
  }

  /* ------------------------------------------------------------------ novo produto + "Sugerir fotos pelo nome" */
  /* Na demonstração as sugestões vêm das ilustrações locais (o site não acessa a internet). No sistema instalado o
     mesmo botão busca fotos reais pelo nome — a nota honesta na tela explica isso. */
  var cad = { foto: "", sugestoes: [] };
  var SUGESTOES_GERAIS = ["racao-premium-caes-saco-15kg", "petisco-dental-bastao", "shampoo-neutro-500ml", "bolinha-borracha"];
  var CATEGORIAS = {
    "Rações": ["racao-premium-caes-saco-15kg", "racao-gatos-castrados-saco-10kg", "racao-premium-caes-granel", "mistura-passaros-granel"],
    "Petiscos": ["bifinho-carne-65g", "petisco-dental-bastao", "ossinho-no-15cm", "sache-gato-salmao-85g"],
    "Higiene": ["shampoo-neutro-500ml", "areia-higienica-4kg", "tapete-higienico-30un", "bebedouro-automatico-2l"],
    "Saúde": ["antipulgas-caes-10-20kg", "vermifugo-4-comprimidos", "shampoo-neutro-500ml", "petisco-dental-bastao"],
    "Acessórios": ["coleira-nylon-m", "guia-retratil-3m", "comedouro-inox-22cm", "bebedouro-automatico-2l"],
    "Brinquedos": ["bolinha-borracha", "arranhador-gato", "ossinho-no-15cm", "cama-pet-m"]
  };

  function semAcento(t) {
    var s = String(t || "").toLowerCase();
    if (s.normalize) {
      s = s.normalize("NFD").replace(/[̀-ͯ]/g, "");
    }
    return s;
  }

  function palavrasDe(t) {
    var cru = semAcento(t).split(/[^a-z0-9]+/);
    var l = [];
    for (var i = 0; i < cru.length; i += 1) {
      if (cru[i].length >= 3 || /^\d+$/.test(cru[i])) {
        l.push(cru[i]);
      }
    }
    return l;
  }

  function casa(termo, palavra) {
    if (termo === palavra) {
      return true;
    }
    if (termo.length >= 4 && palavra.length >= 4) {
      return palavra.indexOf(termo) === 0 || termo.indexOf(palavra) === 0;
    }
    return false;
  }

  /* 4 sugestões sempre: as que combinam com o nome primeiro; depois as da categoria; depois as gerais. */
  function sugerirFotos(nome, categoria) {
    var busca = mapaFotos().busca;
    var termos = palavrasDe(nome);
    var pont = [];
    var slug;
    for (var s = 0; s < SLUGS.length; s += 1) {
      slug = SLUGS[s];
      var palavras = palavrasDe(busca[slug] || slug.replace(/-/g, " "));
      var pts = 0;
      for (var t = 0; t < termos.length; t += 1) {
        for (var w = 0; w < palavras.length; w += 1) {
          if (casa(termos[t], palavras[w])) {
            pts += 1;
            break;
          }
        }
      }
      if (pts > 0) {
        pont.push([pts, s, slug]);
      }
    }
    pont.sort(function (a, b) {
      return b[0] - a[0] || a[1] - b[1];
    });
    var saida = [];
    var achou = pont.length > 0;
    function por(lista) {
      for (var i = 0; i < lista.length && saida.length < 4; i += 1) {
        if (saida.indexOf(lista[i]) < 0 && busca[lista[i]] !== undefined) {
          saida.push(lista[i]);
        }
      }
    }
    por(pont.map(function (x) {
      return x[2];
    }));
    por(CATEGORIAS[categoria] || []);
    por(SUGESTOES_GERAIS);
    return { achou: achou, slugs: saida };
  }

  function titulo(slug) {
    for (var i = 0; i < SLUGS.length; i += 1) {
      if (SLUGS[i] === slug) {
        return produtosIniciais()[i].nome;
      }
    }
    return slug;
  }

  function mostrarSugestoes() {
    var nome = $("prod-nome-input").value.trim();
    var msg = $("msg-sugestoes-fotos");
    var grade = $("grade-sugestoes-fotos");
    limpar(grade);
    $("box-sugestoes-fotos").hidden = false;
    if (!nome) {
      msg.textContent = "Digite o nome do produto (por exemplo: ração cão, gato, petisco, shampoo) e clique de novo.";
      $("prod-nome-input").focus();
      return;
    }
    var r = sugerirFotos(nome, $("prod-categoria").value);
    cad.sugestoes = r.slugs;
    msg.textContent = r.achou
      ? "4 sugestões para “" + nome + "”. Clique na imagem para ampliar e em Usar para escolher."
      : "Nenhum desenho com esse nome nesta demonstração; veja 4 sugestões parecidas.";
    for (var i = 0; i < r.slugs.length; i += 1) {
      (function (slug) {
        var img = h("img", { src: srcFoto(slug), alt: titulo(slug), class: "sugestao-foto", width: "120", height: "120" });
        var ampliar = h("button", { type: "button", class: "btn p-0 border-0 bg-transparent d-block w-100 btn-zoom-foto", "aria-label": "Ampliar " + titulo(slug) }, [img]);
        ampliar.addEventListener("click", function () {
          $("zoomFotoImg").setAttribute("src", srcFoto(slug));
          $("zoomFotoImg").setAttribute("alt", titulo(slug));
          $("zoomFotoTitulo").textContent = titulo(slug);
          $("btnUsarZoom").setAttribute("data-slug", slug);
          abrirDialogo($("dialogFotoZoom"));
        });
        var usar = h("button", { type: "button", class: "btn btn-sm " + (cad.foto === slug ? "btn-success" : "btn-outline-success") + " w-100 mt-1 btn-usar-foto", text: cad.foto === slug ? "Escolhida" : "Usar", "data-slug": slug });
        usar.addEventListener("click", function () {
          escolherFoto(slug);
        });
        grade.appendChild(h("div", { class: "col-6 col-md-3" }, [h("div", { class: "card shadow-sm h-100 sugestao-card" + (cad.foto === slug ? " escolhida" : "") }, [h("div", { class: "card-body p-2 text-center" }, [ampliar, h("div", { class: "small text-truncate mt-1", text: titulo(slug) }), usar])])]));
      })(r.slugs[i]);
    }
  }

  function escolherFoto(slug) {
    cad.foto = slug;
    var aviso = $("foto-selecionada-aviso");
    aviso.hidden = !slug;
    limpar(aviso);
    if (slug) {
      aviso.appendChild(h("img", { src: srcFoto(slug), alt: "", width: "44", height: "44", class: "thumb-prod" }));
      aviso.appendChild(document.createTextNode(" Foto escolhida: " + titulo(slug)));
    }
    var botoes = document.querySelectorAll("#grade-sugestoes-fotos .btn-usar-foto");
    for (var i = 0; i < botoes.length; i += 1) {
      var sel = botoes[i].getAttribute("data-slug") === slug;
      botoes[i].className = "btn btn-sm " + (sel ? "btn-success" : "btn-outline-success") + " w-100 mt-1 btn-usar-foto";
      botoes[i].textContent = sel ? "Escolhida" : "Usar";
      botoes[i].closest(".sugestao-card").classList.toggle("escolhida", sel);
    }
  }

  function limparCadastro() {
    $("form-produto").reset();
    cad.foto = "";
    escolherFoto("");
    $("box-sugestoes-fotos").hidden = true;
    $("alerta-cadastro").hidden = true;
  }

  function salvarProduto(ev) {
    ev.preventDefault();
    var alerta = $("alerta-cadastro");
    var nome = $("prod-nome-input").value.trim().replace(/\s+/g, " ");
    var pesavel = $("chkPesavel").checked;
    var preco = lerDecimal($("prod-preco-venda").value, 2);
    var estoque = pesavel ? lerDecimal($("prod-estoque").value, 3) : lerDecimal($("prod-estoque").value, 0);
    var erro = "";
    if (nome.length < 3) {
      erro = "Escreva o nome do produto (pelo menos 3 letras).";
    } else if (preco === null || preco <= 0) {
      erro = "Informe o preço de venda, por exemplo 49,90.";
    } else if (estoque === null) {
      erro = pesavel ? "Estoque inválido. Use o peso em kg, por exemplo 15,000." : "Estoque inválido. Use números inteiros, por exemplo 10.";
    }
    alerta.hidden = !erro;
    alerta.textContent = erro;
    if (erro) {
      return;
    }
    var maior = 0;
    for (var i = 0; i < E.produtos.length; i += 1) {
      maior = Math.max(maior, E.produtos[i].id);
    }
    var id = maior + 1;
    var novo = {
      id: id, codigo: "PS-" + (id < 10 ? "00" : (id < 100 ? "0" : "")) + id, nome: nome.slice(0, 120), preco: preco,
      estoque: estoque || 0, minimo: 0, pesavel: pesavel, icone: "ic-acessorio", plu: "", saco: null,
      foto: cad.foto || sugerirFotos(nome, $("prod-categoria").value).slugs[0], categoria: $("prod-categoria").value
    };
    E.produtos.push(novo);
    salvar();
    limparCadastro();
    ui.filtro = "todos";
    ui.busca = "";
    $("pdv-busca").value = "";
    var filtros = document.querySelectorAll("[data-filtro]");
    for (var f = 0; f < filtros.length; f += 1) {
      filtros[f].classList.toggle("ativo", filtros[f].getAttribute("data-filtro") === "todos");
    }
    mostrarTela("pdv");
    avisar("Produto salvo! " + novo.nome + " já está no Balcão, pronto para vender.");
    var card = document.querySelector('.pcard[data-id="' + id + '"]');
    if (card) {
      card.classList.add("recem-cadastrado");
      card.scrollIntoView({ block: "center" });
    }
  }

  function renderizarCadastro() {
    $("cadastro-total").textContent = String(E.produtos.length);
  }

  function ligarCadastro() {
    $("btn-sugerir-fotos").addEventListener("click", mostrarSugestoes);
    $("btn-nenhuma-foto").addEventListener("click", function () {
      escolherFoto("");
      $("box-sugestoes-fotos").hidden = true;
    });
    $("btnUsarZoom").addEventListener("click", function () {
      escolherFoto($("btnUsarZoom").getAttribute("data-slug") || "");
      fecharDialogo($("dialogFotoZoom"));
    });
    $("form-produto").addEventListener("submit", salvarProduto);
    $("btn-cancelar-cadastro").addEventListener("click", function () {
      limparCadastro();
      mostrarTela("pdv");
    });
    $("prod-nome-input").addEventListener("keydown", function (ev) {
      if (ev.key === "Enter") {
        ev.preventDefault();
        mostrarSugestoes();
      }
    });
  }

  /* ------------------------------------------------------------------ Configurações: Taxas da Maquininha + avisos */
  /* Taxas em centésimos de ponto percentual (199 = 1,99%); dinheiro sempre em centavos inteiros. */
  var TAXAS_PADRAO = { debito: 199, credito: 349, parcelado: 499, pix: 0 };
  var ALERTAS_PADRAO = { resumo: true, estoque: true, contas: true };
  var DIAS_AVISO_CONTAS = 3; /* mesmo padrão do ERP (alerta_contas_dias = 3) */

  function garantirConfig() {
    if (!E.taxas || typeof E.taxas !== "object") {
      E.taxas = { debito: TAXAS_PADRAO.debito, credito: TAXAS_PADRAO.credito, parcelado: TAXAS_PADRAO.parcelado, pix: TAXAS_PADRAO.pix };
    }
    if (!E.alertas || typeof E.alertas !== "object") {
      E.alertas = { resumo: true, estoque: true, contas: true };
    }
    garantirP4();
  }

  /* valor (centavos) x taxa (centésimos de %) -> taxa em centavos, arredondando meio para cima */
  function taxaCentavos(valor, taxa) {
    return Math.floor((valor * taxa + 5000) / 10000);
  }

  function chaveTaxa(forma, parcelas) {
    if (forma === "credito") {
      return parcelas > 1 ? "parcelado" : "credito";
    }
    return forma === "debito" || forma === "pix" ? forma : "";
  }

  function liquidoDoDia() {
    var bruto = 0;
    var taxas = 0;
    for (var i = 0; i < E.vendas.length; i += 1) {
      var v = E.vendas[i];
      bruto += v.total;
      for (var k = 0; k < v.pagamentos.length; k += 1) {
        var pg = v.pagamentos[k];
        var ch = chaveTaxa(pg.forma, pg.parcelas || 1);
        if (ch) {
          taxas += taxaCentavos(pg.valor, E.taxas[ch]);
        }
      }
    }
    return { bruto: bruto, taxas: taxas, liquido: bruto - taxas };
  }

  function atualizarSimulador() {
    var valor = lerDecimal($("sim-valor").value, 2);
    var forma = $("sim-forma").value;
    var taxa = lerDecimal($("taxa-" + forma).value, 2);
    if (valor === null || taxa === null || taxa > 10000) {
      $("sim-taxa").textContent = "—";
      $("sim-liquido").textContent = "confira os números";
      return;
    }
    var t = taxaCentavos(valor, taxa);
    $("sim-taxa").textContent = "- " + moeda(t);
    $("sim-liquido").textContent = moeda(valor - t);
  }

  function mensagensDeAlerta() {
    var msgs = [];
    if (E.alertas.resumo) {
      var r = liquidoDoDia();
      var abertos = atualizarBadgeFiados().abertos;
      var fiado = 0;
      for (var a = 0; a < abertos.length; a += 1) {
        fiado += abertos[a].total;
      }
      msgs.push({
        titulo: "Resumo do dia",
        linhas: [E.vendas.length + " venda(s) · total " + moeda(r.bruto),
          "Taxas da maquininha: - " + moeda(r.taxas),
          "Caiu na conta / caixa: " + moeda(r.liquido),
          "Fiado em aberto: " + moeda(fiado)]
      });
    }
    if (E.alertas.estoque) {
      var baixos = [];
      for (var i = 0; i < E.produtos.length; i += 1) {
        if (estaBaixo(E.produtos[i])) {
          baixos.push(E.produtos[i].nome + ": " + estoqueTexto(E.produtos[i]));
        }
      }
      if (baixos.length) {
        msgs.push({ titulo: "Estoque baixo (" + baixos.length + ")", linhas: baixos.slice(0, 4).concat(baixos.length > 4 ? ["e mais " + (baixos.length - 4) + "…"] : []) });
      }
    }
    if (E.alertas.contas) {
      var contas = [];
      for (var d = 0; d < E.dividas.length; d += 1) {
        var dv = E.dividas[d];
        var dias = diasAte(dv.venc);
        if (dv.situacao === "aberta" && dias <= DIAS_AVISO_CONTAS) {
          contas.push(dv.fornecedor + ": " + moeda(dv.valor) + " vence " + (dias <= 0 ? "hoje" : "em " + dias + " dia(s)") + " (" + dataBr(dv.venc) + ")");
        }
      }
      if (contas.length) {
        msgs.push({ titulo: "Contas vencendo", linhas: contas });
      }
    }
    return msgs;
  }

  function renderizarConfig() {
    garantirConfig();
    var campos = ["debito", "credito", "parcelado", "pix"];
    for (var i = 0; i < campos.length; i += 1) {
      var inp = $("taxa-" + campos[i]);
      if (document.activeElement !== inp) {
        inp.value = valorBr(E.taxas[campos[i]]);
      }
    }
    $("alerta-resumo").checked = !!E.alertas.resumo;
    $("alerta-estoque").checked = !!E.alertas.estoque;
    $("alerta-contas").checked = !!E.alertas.contas;
    atualizarSimulador();
    var lista = $("lista-mensagens-alerta");
    limpar(lista);
    var msgs = mensagensDeAlerta();
    if (!msgs.length) {
      lista.appendChild(h("p", { "class": "small text-muted mb-0", text: "Nenhum aviso ligado." }));
    }
    for (var m = 0; m < msgs.length; m += 1) {
      var bolha = h("div", { "class": "celular-msg" }, [h("strong", { "class": "d-block", text: msgs[m].titulo })]);
      for (var l = 0; l < msgs[m].linhas.length; l += 1) {
        bolha.appendChild(h("span", { "class": "d-block", text: msgs[m].linhas[l] }));
      }
      bolha.appendChild(h("span", { "class": "celular-hora", text: horaAgora() }));
      lista.appendChild(bolha);
    }
  }

  function salvarTaxas(ev) {
    ev.preventDefault();
    var campos = ["debito", "credito", "parcelado", "pix"];
    var novas = {};
    for (var i = 0; i < campos.length; i += 1) {
      var t = lerDecimal($("taxa-" + campos[i]).value, 2);
      if (t === null || t > 10000) {
        $("taxas-erro").textContent = "Confira as taxas: use números de 0,00 a 100,00 (ex.: 1,99).";
        $("taxas-erro").hidden = false;
        return;
      }
      novas[campos[i]] = t;
    }
    $("taxas-erro").hidden = true;
    E.taxas = novas;
    salvar();
    renderizarConfig();
    avisar("Taxas salvas. O valor líquido de cada venda já usa as taxas novas.");
  }

  function ligarConfig() {
    $("form-taxas").addEventListener("submit", salvarTaxas);
    var vivos = ["taxa-debito", "taxa-credito", "taxa-parcelado", "taxa-pix", "sim-valor"];
    for (var i = 0; i < vivos.length; i += 1) {
      $(vivos[i]).addEventListener("input", atualizarSimulador);
    }
    $("sim-forma").addEventListener("change", atualizarSimulador);
    var chaves = ["resumo", "estoque", "contas"];
    chaves.forEach(function (c) {
      $("alerta-" + c).addEventListener("change", function () {
        E.alertas[c] = $("alerta-" + c).checked;
        salvar();
        renderizarConfig();
      });
    });
  }

  /* ------------------------------------------------------------------ tour guiado (6 capítulos, 12 passos, opcional) */
  var CHAVE_TOUR = "fluxo_demo_tour_visto";
  var tour = { ativo: false, passo: 0 };
  var CAPITULOS = ["Balcão", "Estoque & Notas", "Dinheiro de verdade", "Equipe", "Celular & Multi-Lojas", "Loja ao vivo"];
  var PASSOS = [
    {
      cap: 0, tela: "pdv", alvo: ".balcao-pedido-card", titulo: "Balcão Rápido",
      texto: "Clique em + nos produtos e finalize a venda. Dá para dividir o pagamento entre Pix, dinheiro e cartão, parcelar no crédito e imprimir o comprovante em 58 ou 80 mm.",
      acao: "Pôr um bifinho no pedido", fazer: function () {
        ajustar(10, 1);
      }
    },
    {
      cap: 0, tela: "pet", alvo: "#lista-sacos", titulo: "Abrir saco → granel em 1 clique",
      texto: "Abriu um saco de 15 kg? Um clique baixa 1 saco do estoque e soma 15 kg no granel, já com o custo por quilo. Sem planilha e sem conta de cabeça.",
      acao: "Abrir 1 saco agora", fazer: function () {
        abrirSaco(6, 1, 15000);
      }
    },
    {
      cap: 0, tela: "cadastro", alvo: "#bloco-foto-produto", titulo: "Cadastro inteligente + Sugerir fotos pelo nome",
      texto: "Digite o nome do produto e clique em Sugerir fotos pelo nome. Escolha uma imagem, salve e o produto já aparece no Balcão.",
      acao: "Testar com “ração cão”", fazer: function () {
        $("prod-nome-input").value = "Ração cão adulto 15 kg";
        mostrarSugestoes();
      }
    },
    {
      cap: 1, tela: "entrada", alvo: "#cartao-xml", titulo: "Entrada de Notas pelo XML (Básico e Pro)",
      texto: "Chegou mercadoria? O arquivo da nota do fornecedor (XML) preenche produtos, quantidades, custos e boletos. Você ajusta o preço de venda vendo a margem na hora e confirma. Foto ou PDF da nota: só no Pro.",
      acao: "Ler a nota de exemplo", fazer: function () {
        simularXml();
      }
    },
    {
      cap: 2, tela: "config", alvo: "#cartao-taxas", titulo: "Taxas da Maquininha",
      texto: "Informe as taxas de débito, crédito à vista, crédito parcelado e Pix. O sistema mostra na hora quanto de cada venda cai de verdade na sua conta.",
      acao: "Simular R$ 100,00 no crédito parcelado", fazer: function () {
        $("sim-valor").value = "100,00";
        $("sim-forma").value = "parcelado";
        atualizarSimulador();
      }
    },
    {
      cap: 2, tela: "dashboard", alvo: "#cartao-lucro-real", titulo: "Lucro Real do dia",
      texto: "Vendido menos o custo dos produtos e menos as taxas da maquininha: é isso que sobra de verdade. Compare com a taxa de outra maquininha antes de trocar.",
      acao: "Comparar com a Maquininha B", fazer: function () {
        $("lucro-maquininha").value = "b";
        renderizarLucroReal();
      }
    },
    {
      cap: 2, tela: "fiados", alvo: "#cartao-fiados", titulo: "Fiados organizados",
      texto: "Cada venda fiada fica aqui com nome e vencimento. Receba tudo ou só uma parte, em qualquer forma de pagamento, e o caderninho deixa de existir."
    },
    {
      cap: 2, tela: "financeiro", alvo: "#form-boleto", titulo: "Dívidas & Boletos",
      texto: "Bipe ou digite o código do boleto: o sistema lê valor e vencimento e avisa antes de vencer. Os boletos da nota fiscal entram aqui sozinhos.",
      acao: "Ler um boleto de exemplo", fazer: function () {
        $("btn-boleto-exemplo").click();
      }
    },
    {
      cap: 3, tela: "pdv", alvo: "#seletor-perfil", titulo: "3 perfis: Dono, Gerente e Vendedor",
      texto: "Cada pessoa vê só o que precisa. O Vendedor fica no Balcão e no Abrir Saco; o Gerente cuida de estoque e notas; lucro, boletos, taxas e assinatura são só do Dono. Ao seguir, voltamos para o Dono.",
      acao: "Ver como Vendedor", fazer: function () {
        definirPerfil("vendedor");
      }
    },
    {
      cap: 4, tela: "config", alvo: "#cartao-alertas", titulo: "Avisos no Telegram e no WhatsApp (incluso no Básico)",
      texto: "O dono recebe no celular, sem abrir o sistema, o resumo do dia, o estoque baixo e as contas que vão vencer. Veja ao lado as mensagens que sairiam hoje com os dados desta demonstração.",
      acao: "Ligar só o resumo do dia", fazer: function () {
        E.alertas = { resumo: true, estoque: false, contas: false };
        salvar();
        renderizarConfig();
      }
    },
    {
      cap: 4, tela: "celular", alvo: "#celular-aparelho", titulo: "Celular do Dono & Multi-Lojas (Pro)",
      texto: "Fora da loja, o Painel do Dono mostra cada loja da rede, as taxas, os caixas abertos e fechados e o total da rede. Mude um preço no celular e cada loja aplica sozinha.",
      acao: "Mudar o preço do Ossinho nas 3 lojas", fazer: function () {
        trocarAbaCelular("precos");
        $("cel-produto").value = "25";
        $("cel-preco").value = "7,50";
        $("cel-escopo").value = "todas";
        enviarOrdem(25, 750, "todas");
      }
    },
    {
      cap: 5, tela: "som", alvo: "#cartao-radio", titulo: "Rádio da Loja + NFC-e própria + caixa sem internet",
      texto: "Anuncie promoções com a voz da loja, entre as músicas. No sistema instalado a NFC-e própria vem inclusa (lojas do RJ), e se a internet cair o caixa continua vendendo: a nota sai em contingência e é enviada depois, sozinha.",
      acao: "Tocar anúncio de demonstração", fazer: function () {
        tocarAnuncioDemo();
      },
      final: "Instalação R$ 0,00 com guia passo a passo, 3 dias grátis no seu computador e Pet Shop a partir de R$ 69,99/mês com NFC-e própria inclusa (RJ)."
    }
  ];

  function marcarTourVisto() {
    try {
      window.sessionStorage.setItem(CHAVE_TOUR, "1");
    } catch (e) {
      /* sem armazenamento: o convite pode voltar ao recarregar */
    }
  }

  function tourJaVisto() {
    try {
      return window.sessionStorage.getItem(CHAVE_TOUR) === "1";
    } catch (e) {
      return false;
    }
  }

  function tirarDestaque() {
    var antigos = document.querySelectorAll(".tour-alvo");
    for (var i = 0; i < antigos.length; i += 1) {
      antigos[i].classList.remove("tour-alvo");
    }
  }

  function destacar(seletor, rolar) {
    tirarDestaque();
    var alvo = document.querySelector(seletor);
    if (alvo) {
      alvo.classList.add("tour-alvo");
      if (rolar) {
        /* "instant": o Bootstrap liga scroll-behavior smooth; no tour o ponto precisa chegar ao topo na hora. */
        alvo.scrollIntoView({ block: "start", behavior: "instant" });
      }
    }
    return alvo;
  }

  function irPara(tela, seletor) {
    tour.alvoExtra = seletor;
    mostrarTela(tela);
  }

  function posicionarTour(rolar) {
    var p = PASSOS[tour.passo];
    destacar(tour.alvoExtra || p.alvo, rolar);
  }

  function mostrarPasso(n) {
    tour.passo = Math.max(0, Math.min(PASSOS.length - 1, n));
    tour.alvoExtra = "";
    var p = PASSOS[tour.passo];
    var balao = $("tour-balao");
    if (perfilAtual !== "dono") {
      definirPerfil("dono");
    }
    $("tour-contador").textContent = "Passo " + (tour.passo + 1) + " de " + PASSOS.length;
    $("tour-capitulo").textContent = "Capítulo " + (p.cap + 1) + " de " + CAPITULOS.length + " · " + CAPITULOS[p.cap];
    $("tour-progresso").setAttribute("aria-valuenow", String(tour.passo + 1));
    $("tour-progresso-barra").style.width = Math.round(((tour.passo + 1) * 100) / PASSOS.length) + "%";
    $("tour-titulo").textContent = p.titulo;
    $("tour-texto").textContent = p.texto;
    $("tour-final").hidden = !p.final;
    $("tour-final-texto").textContent = p.final || "";
    $("tour-acao").hidden = !p.acao;
    $("tour-acao").textContent = p.acao || "";
    $("tour-voltar").disabled = tour.passo === 0;
    $("tour-proximo").textContent = tour.passo === PASSOS.length - 1 ? "Concluir tour" : "Próximo";
    var pontos = document.querySelectorAll("#tour-pontos span");
    for (var i = 0; i < pontos.length; i += 1) {
      pontos[i].classList.toggle("ativo", i === tour.passo);
    }
    balao.hidden = false;
    mostrarTela(p.tela);
  }

  function iniciarTour() {
    marcarTourVisto();
    $("tour-convite").hidden = true;
    tour.ativo = true;
    document.body.classList.add("tour-ativo");
    mostrarPasso(0);
    $("tour-proximo").focus();
  }

  function encerrarTour() {
    tour.ativo = false;
    tirarDestaque();
    document.body.classList.remove("tour-ativo");
    $("tour-balao").hidden = true;
  }

  function ligarTour() {
    var pontos = $("tour-pontos");
    for (var i = 0; i < PASSOS.length; i += 1) {
      pontos.appendChild(h("span", { "aria-hidden": "true" }));
    }
    $("btn-ver-tour").addEventListener("click", iniciarTour);
    $("tour-iniciar").addEventListener("click", iniciarTour);
    $("tour-pular").addEventListener("click", function () {
      marcarTourVisto();
      $("tour-convite").hidden = true;
    });
    $("tour-fechar").addEventListener("click", encerrarTour);
    $("tour-sair").addEventListener("click", function () {
      encerrarTour();
      avisar("Tour pausado. Reabra quando quiser pelo botão Tour guiado.");
    });
    $("tour-progresso").setAttribute("aria-valuemax", String(PASSOS.length));
    $("tour-voltar").addEventListener("click", function () {
      mostrarPasso(tour.passo - 1);
    });
    $("tour-proximo").addEventListener("click", function () {
      if (tour.passo >= PASSOS.length - 1) {
        encerrarTour();
        avisar("Tour concluído! Continue explorando à vontade.");
        return;
      }
      mostrarPasso(tour.passo + 1);
    });
    $("tour-acao").addEventListener("click", function () {
      var p = PASSOS[tour.passo];
      if (p.fazer) {
        p.fazer();
        posicionarTour(true);
      }
    });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && tour.ativo && !document.querySelector("dialog[open]")) {
        encerrarTour();
      }
    });
    $("tour-convite").hidden = tourJaVisto();
  }

  /* ------------------------------------------------------------------ v0.13.19: perfis, Entrada XML, Lucro Real,
   * Celular do Dono & Multi-Lojas e Rádio ao vivo. Tudo local (sessionStorage), dinheiro só em centavos inteiros. */
  var PERFIS = {
    dono: "Dono: vê tudo, inclusive lucro, taxas e assinatura.",
    gerente: "Gerente: produtos, estoque, entrada de notas, granel e Banho & Tosa. Lucro, boletos, taxas, NFC-e e assinatura ficam só com o dono.",
    vendedor: "Vendedor: vê só o Balcão de Vendas e o Abrir Saco do granel. Custo, lucro e taxas ficam escondidos."
  };
  var perfilAtual = "dono";

  function telaPermitida(tela, perfil) {
    var b = document.querySelector('[data-tela="' + tela + '"]');
    var li = b ? b.closest("[data-perfis]") : null;
    return !li || (" " + li.getAttribute("data-perfis") + " ").indexOf(" " + perfil + " ") >= 0;
  }

  function definirPerfil(perfil) {
    if (!PERFIS[perfil]) {
      return;
    }
    perfilAtual = perfil;
    var itens = document.querySelectorAll("[data-perfis]");
    for (var i = 0; i < itens.length; i += 1) {
      itens[i].hidden = (" " + itens[i].getAttribute("data-perfis") + " ").indexOf(" " + perfil + " ") < 0;
    }
    var bts = document.querySelectorAll("[data-perfil]");
    for (var j = 0; j < bts.length; j += 1) {
      var ativo = bts[j].getAttribute("data-perfil") === perfil;
      bts[j].classList.toggle("active", ativo);
      bts[j].classList.toggle("btn-dark", ativo);
      bts[j].classList.toggle("btn-outline-dark", !ativo);
      bts[j].setAttribute("aria-pressed", ativo ? "true" : "false");
    }
    document.body.classList.toggle("perfil-vendedor", perfil === "vendedor");
    $("perfil-nota").textContent = PERFIS[perfil];
    $("pdv-desconto-quem").textContent = perfil === "dono" ? "(Dono)" : "(só o dono)";
    $("pdv-desconto").disabled = perfil !== "dono";
    $("pdv-desconto-tipo").disabled = perfil !== "dono";
    if (perfil !== "dono") {
      $("pdv-desconto").value = "0,00";
      renderizarPedido();
    }
    if (!telaPermitida(ui.telaAtual, perfil)) {
      mostrarTela("pdv");
    }
  }

  /* ---- custo de compra (centavos) por produto: granel = custo do saco / peso; demais = tabela da demo ou 60% */
  function custoUnitario(p) {
    if (p.pesavel) {
      for (var i = 0; i < E.produtos.length; i += 1) {
        var s = E.produtos[i].saco;
        if (s && s.granel === p.id && s.peso > 0) {
          return Math.floor((s.custo * 1000 + Math.floor(s.peso / 2)) / s.peso); /* por kg */
        }
      }
      return Math.floor((p.preco * 6) / 10);
    }
    if (E.custos && E.custos[p.id]) {
      return E.custos[p.id];
    }
    return CUSTO_DEMO[p.id] || Math.floor((p.preco * 6) / 10);
  }

  function custoDoItem(it) {
    var p = produto(it.id);
    if (!p) {
      return 0;
    }
    var c = custoUnitario(p);
    return it.pesavel ? Math.floor((c * it.qtd + 500) / 1000) : c * it.qtd;
  }

  var MAQUININHAS = {
    a: { debito: 137, credito: 315, parcelado: 439, pix: 0 },
    b: { debito: 99, credito: 249, parcelado: 379, pix: 0 }
  };

  function lucroDoDia(taxas) {
    var bruto = 0;
    var custo = 0;
    var tx = 0;
    for (var i = 0; i < E.vendas.length; i += 1) {
      var v = E.vendas[i];
      bruto += v.total;
      for (var k = 0; k < v.itens.length; k += 1) {
        custo += custoDoItem(v.itens[k]);
      }
      for (var m = 0; m < v.pagamentos.length; m += 1) {
        var pg = v.pagamentos[m];
        var ch = chaveTaxa(pg.forma, pg.parcelas || 1);
        if (ch) {
          tx += taxaCentavos(pg.valor, taxas[ch] || 0);
        }
      }
    }
    return { bruto: bruto, custo: custo, taxas: tx, lucro: bruto - custo - tx };
  }

  function pct(parte, todo) {
    if (!todo) {
      return "—";
    }
    var bp = Math.floor((parte * 1000 + Math.floor(todo / 2)) / todo); /* décimos de % */
    var neg = bp < 0;
    bp = Math.abs(bp);
    return (neg ? "-" : "") + Math.floor(bp / 10) + "," + (bp % 10) + "%";
  }

  function renderizarLucroReal() {
    var sel = $("lucro-maquininha");
    var minhas = lucroDoDia(E.taxas);
    var r = sel.value === "minhas" ? minhas : lucroDoDia(MAQUININHAS[sel.value]);
    $("lucro-valor").textContent = moeda(r.lucro);
    $("lucro-margem").textContent = "Margem real: " + pct(r.lucro, r.bruto) + " do vendido";
    var dif = r.lucro - minhas.lucro;
    $("lucro-diferenca").textContent = sel.value === "minhas"
      ? "Troque a maquininha e veja quanto sobraria hoje."
      : (dif === 0 ? "Mesmo resultado das suas taxas." : (dif > 0 ? "Sobraria " + moeda(dif) + " a mais hoje." : "Sobraria " + moeda(-dif) + " a menos hoje."));
    barras($("grafico-lucro"), E.vendas.length ? [["Vendido", r.bruto], ["Custo dos produtos", r.custo], ["Taxas da maquininha", r.taxas], ["Lucro real", Math.max(0, r.lucro)]] : [], "");
  }

  /* ---- Entrada de notas: XML fictício (Distribuidora PetMais), conferência editável e boletos */
  var NOTA_DEMO = {
    chave: "3326 1212 3456 7800 0190 5500 1000 0048 2110 0004 8215",
    numero: "4821", fornecedor: "Distribuidora PetMais (fictícia)",
    itens: [
      { desc: "RACAO PREMIUM CAES AD 15KG", id: 6, qtd: 4, custo: 15000 },
      { desc: "BIFINHO CARNE 65G", id: 10, qtd: 24, custo: 520 },
      { desc: "AREIA HIGIENICA 4KG", id: 13, qtd: 10, custo: 1150 }
    ],
    dup: [{ n: "1/2", dias: 30, valor: 41990 }, { n: "2/2", dias: 60, valor: 41990 }]
  };
  var xml = { lida: false, vendas: {} };

  function margemTexto(venda, custo) {
    return venda > 0 ? pct(venda - custo, venda) : "—";
  }

  function atualizarTotaisXml() {
    var total = 0;
    var vendaTot = 0;
    var custoTot = 0;
    var ok = true;
    for (var i = 0; i < NOTA_DEMO.itens.length; i += 1) {
      var it = NOTA_DEMO.itens[i];
      var v = xml.vendas[it.id];
      total += it.custo * it.qtd;
      if (v === null || v <= 0) {
        ok = false;
      } else {
        vendaTot += v * it.qtd;
        custoTot += it.custo * it.qtd;
      }
    }
    $("xml-total").textContent = moeda(total);
    $("xml-margem").textContent = ok ? margemTexto(vendaTot, custoTot) : "confira os preços";
    $("btn-xml-confirmar").disabled = !xml.lida || !ok;
  }

  function simularXml() {
    E.notas = E.notas || [];
    if (E.notas.indexOf(NOTA_DEMO.numero) >= 0) {
      $("xml-resultado").textContent = "A NF-e " + NOTA_DEMO.numero + " já entrou no estoque nesta demonstração. Clique em Reiniciar para ver de novo.";
      avisar("Esta nota já foi lançada.");
      return;
    }
    xml.lida = true;
    xml.vendas = {};
    $("xml-cabecalho").textContent = "NF-e " + NOTA_DEMO.numero + " · " + NOTA_DEMO.fornecedor;
    $("xml-chave").textContent = "Chave " + NOTA_DEMO.chave;
    var tab = $("tabela-xml");
    limpar(tab);
    for (var i = 0; i < NOTA_DEMO.itens.length; i += 1) {
      (function (it) {
        var p = produto(it.id);
        xml.vendas[it.id] = p.preco;
        var margem = h("td", { class: "text-end text-money xml-margem-linha", text: margemTexto(p.preco, it.custo) });
        var entrada = h("input", { type: "text", inputmode: "decimal", class: "form-control form-control-sm text-end xml-venda", value: valorBr(p.preco), "aria-label": "Preço de venda de " + p.nome });
        entrada.addEventListener("input", function () {
          var v = lerDecimal(entrada.value, 2);
          xml.vendas[it.id] = v;
          margem.textContent = v ? margemTexto(v, it.custo) : "—";
          margem.classList.toggle("text-danger", !!v && v <= it.custo);
          atualizarTotaisXml();
        });
        tab.appendChild(h("tr", null, [
          h("td", { class: "small font-monospace", text: it.desc }),
          h("td", { class: "small fw-semibold", text: p.nome }),
          h("td", { class: "text-end", text: String(it.qtd) }),
          h("td", { class: "text-end text-money", text: moeda(it.custo) }),
          h("td", { class: "text-end" }, [entrada]),
          margem
        ]));
      })(NOTA_DEMO.itens[i]);
    }
    var bol = $("lista-xml-boletos");
    limpar(bol);
    for (var d = 0; d < NOTA_DEMO.dup.length; d += 1) {
      var du = NOTA_DEMO.dup[d];
      bol.appendChild(h("li", { class: "list-group-item d-flex justify-content-between align-items-center" }, [
        h("span", { class: "small", text: "Parcela " + du.n + " · vence " + dataBr(hojeIso(du.dias)) }),
        h("strong", { class: "text-money", text: moeda(du.valor) })
      ]));
    }
    $("xml-resultado").textContent = "Confira os preços de venda (a margem muda na hora) e confirme.";
    atualizarTotaisXml();
  }

  function confirmarXml() {
    if (!xml.lida) {
      return;
    }
    for (var i = 0; i < NOTA_DEMO.itens.length; i += 1) {
      var it = NOTA_DEMO.itens[i];
      var p = produto(it.id);
      var v = xml.vendas[it.id];
      if (!v || v <= 0) {
        avisar("Confira os preços de venda.");
        return;
      }
      p.estoque += it.qtd;
      p.preco = v;
      E.custos = E.custos || {};
      E.custos[p.id] = it.custo;
    }
    for (var d = 0; d < NOTA_DEMO.dup.length; d += 1) {
      var du = NOTA_DEMO.dup[d];
      E.seq.divida += 1;
      E.dividas.push({ id: E.seq.divida, venc: hojeIso(du.dias), fornecedor: "PetMais NF " + NOTA_DEMO.numero + " (" + du.n + ")", valor: du.valor, situacao: "aberta" });
    }
    E.notas = E.notas || [];
    E.notas.push(NOTA_DEMO.numero);
    xml.lida = false;
    salvar();
    $("btn-xml-confirmar").disabled = true;
    $("xml-resultado").textContent = "Entrada confirmada: estoque e preços atualizados e 2 boletos lançados em Dívidas & Boletos.";
    avisar("NF-e " + NOTA_DEMO.numero + " lançada no estoque.");
    renderizarTudo();
  }

  /* ---- Celular do Dono & Multi-Lojas */
  var LOJAS_REDE = [
    { id: "norte", nome: "Pet Feliz Norte", vendas: 23, bruto: 184320, taxas: 4127, custo: 112480,
      caixas: [["Caixa 1 · Lúcia", "aberto desde 08:02", true], ["Caixa 2 · Rafael", "fechado às 14:10", false]] },
    { id: "praia", nome: "Pet Feliz Praia", vendas: 15, bruto: 97650, taxas: 2380, custo: 61200,
      caixas: [["Caixa 1 · Bia", "aberto desde 09:00", true]] }
  ];
  var cel = { aba: "resumo", ordens: [], seq: 0 };

  function lojaCentro() {
    var r = lucroDoDia(E.taxas);
    return { id: "centro", nome: "Pet Feliz Centro (esta demo)", vendas: E.vendas.length, bruto: r.bruto, taxas: r.taxas, custo: r.custo,
      caixas: [["Caixa 1 · Ana", "aberto desde 08:00", true]] };
  }

  function renderizarCelular() {
    var lojas = [lojaCentro()].concat(LOJAS_REDE);
    var tot = { bruto: 0, taxas: 0, lucro: 0 };
    var box = $("cel-lojas");
    var tab = $("tabela-rede");
    limpar(box);
    limpar(tab);
    for (var i = 0; i < lojas.length; i += 1) {
      var l = lojas[i];
      var lucro = l.bruto - l.custo - l.taxas;
      tot.bruto += l.bruto;
      tot.taxas += l.taxas;
      tot.lucro += lucro;
      var abertos = 0;
      var chips = [];
      for (var c = 0; c < l.caixas.length; c += 1) {
        if (l.caixas[c][2]) {
          abertos += 1;
        }
        chips.push(h("span", { class: "cel-caixa " + (l.caixas[c][2] ? "aberto" : "fechado"), text: l.caixas[c][0] + " · " + l.caixas[c][1] }));
      }
      box.appendChild(h("div", { class: "cel-loja" }, [
        h("div", { class: "d-flex justify-content-between gap-2" }, [h("strong", { text: l.nome }), h("span", { class: "text-money fw-semibold", text: moeda(l.bruto) })]),
        h("div", { class: "cel-loja-linha", text: l.vendas + " vendas · taxas " + moeda(l.taxas) + " · lucro est. " + moeda(lucro) }),
        h("div", { class: "cel-caixas" }, chips)
      ]));
      tab.appendChild(h("tr", null, [
        h("td", { class: "fw-semibold", text: l.nome }),
        h("td", { class: "text-end text-money", text: moeda(l.bruto) }),
        h("td", { class: "text-end text-money", text: moeda(l.taxas) }),
        h("td", { class: "text-end text-money", text: moeda(lucro) }),
        h("td", { class: "small", text: abertos + " aberto(s) de " + l.caixas.length })
      ]));
    }
    tab.appendChild(h("tr", { class: "table-light fw-bold" }, [
      h("td", { text: "TOTAL DA REDE" }), h("td", { class: "text-end text-money", text: moeda(tot.bruto) }),
      h("td", { class: "text-end text-money", text: moeda(tot.taxas) }), h("td", { class: "text-end text-money", text: moeda(tot.lucro) }), h("td", { text: "" })
    ]));
    $("cel-total-rede").textContent = moeda(tot.bruto);
    $("cel-total-liquido").textContent = "Lucro estimado " + moeda(tot.lucro) + " · taxas " + moeda(tot.taxas);
    var sel = $("cel-produto");
    if (!sel.options.length) {
      for (var p = 0; p < E.produtos.length; p += 1) {
        if (!E.produtos[p].pesavel) {
          sel.appendChild(h("option", { value: String(E.produtos[p].id), text: E.produtos[p].nome }));
        }
      }
      sel.value = "25";
      $("cel-preco").value = valorBr(produto(25).preco);
    }
    renderizarOrdens();
  }

  function renderizarOrdens() {
    var ul = $("cel-ordens");
    limpar(ul);
    for (var i = cel.ordens.length - 1; i >= 0; i -= 1) {
      var o = cel.ordens[i];
      ul.appendChild(h("li", { class: "cel-ordem " + (o.aplicada ? "aplicada" : "pendente") }, [
        h("strong", { text: o.nome + " → " + moeda(o.preco) }),
        h("span", { text: o.onde + " · " + (o.aplicada ? "Aplicado pela loja (auditado)" : "Aguardando a loja sincronizar…") })
      ]));
    }
  }

  function trocarAbaCelular(aba) {
    cel.aba = aba;
    var bts = document.querySelectorAll("[data-cel-aba]");
    for (var i = 0; i < bts.length; i += 1) {
      var ativo = bts[i].getAttribute("data-cel-aba") === aba;
      bts[i].classList.toggle("active", ativo);
      bts[i].setAttribute("aria-selected", ativo ? "true" : "false");
    }
    var telas = document.querySelectorAll("[data-cel-tela]");
    for (var j = 0; j < telas.length; j += 1) {
      telas[j].hidden = telas[j].getAttribute("data-cel-tela") !== aba;
    }
  }

  function enviarOrdem(idProduto, preco, escopo) {
    var p = produto(idProduto);
    if (!p || !preco || preco <= 0 || preco > 10000000) {
      avisar("Informe um preço válido (até R$ 100.000,00).");
      return false;
    }
    var nomes = { todas: "Todas as 3 lojas", centro: "Pet Feliz Centro", norte: "Pet Feliz Norte", praia: "Pet Feliz Praia" };
    cel.seq += 1;
    var o = { id: cel.seq, nome: p.nome, preco: preco, onde: nomes[escopo] || nomes.todas, aplicada: false };
    cel.ordens.push(o);
    renderizarOrdens();
    window.setTimeout(function () {
      o.aplicada = true;
      if (escopo === "todas" || escopo === "centro") {
        p.preco = preco; /* a loja desta demo aplica a ordem: o Balcão de Vendas já mostra o preço novo */
        salvar();
      }
      renderizarOrdens();
      avisar("Ordem aplicada: " + p.nome + " agora custa " + moeda(preco) + " em " + o.onde + ".");
    }, 900);
    return true;
  }

  /* ---- Rádio ao vivo: voz pt-BR do navegador + equalizador animado (funciona mesmo sem voz) */
  var ANUNCIO_DEMO = "Atenção, clientes da Pet Feliz: hoje a ração premium a granel está com 10% de desconto no quilo. Aproveite!";
  var timerNoAr = 0;

  function noAr(ligado, ms) {
    $("radio-visor").classList.toggle("no-ar", ligado);
    window.clearTimeout(timerNoAr);
    if (ligado) {
      timerNoAr = window.setTimeout(function () {
        $("radio-visor").classList.remove("no-ar");
      }, ms || 6000);
    }
  }

  function tocarAnuncioDemo() {
    $("radio-texto").value = ANUNCIO_DEMO;
    noAr(true, Math.max(4000, ANUNCIO_DEMO.length * 75));
    if (!("speechSynthesis" in window) || typeof window.SpeechSynthesisUtterance !== "function") {
      $("radio-status").textContent = "No ar (simulação visual): " + ANUNCIO_DEMO + " No sistema instalado, a voz sai nas caixas de som da loja.";
      return;
    }
    falar(ANUNCIO_DEMO);
  }

  function fecharMenuMais() {
    $("menu-mais-item").classList.remove("aberto");
    $("btn-menu-mais").setAttribute("aria-expanded", "false");
  }

  function ligarExtras() {
    $("btn-menu-mais").addEventListener("click", function (ev) {
      ev.stopPropagation();
      var abrir = !$("menu-mais-item").classList.contains("aberto");
      $("menu-mais-item").classList.toggle("aberto", abrir);
      $("btn-menu-mais").setAttribute("aria-expanded", abrir ? "true" : "false");
    });
    document.addEventListener("click", function (ev) {
      if (!$("menu-mais-item").contains(ev.target)) {
        fecharMenuMais();
      }
    });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") {
        fecharMenuMais();
      }
    });
    var bp = document.querySelectorAll("[data-perfil]");
    for (var i = 0; i < bp.length; i += 1) {
      bp[i].addEventListener("click", function (ev) {
        definirPerfil(ev.currentTarget.getAttribute("data-perfil"));
        avisar(PERFIS[perfilAtual]);
      });
    }
    $("lucro-maquininha").addEventListener("change", renderizarLucroReal);
    $("btn-xml-simular").addEventListener("click", simularXml);
    $("btn-xml-confirmar").addEventListener("click", confirmarXml);
    $("btn-xml-foto").addEventListener("click", function () {
      $("xml-resultado").textContent = "No programa instalado, o Leitor de PDF e Foto roda localmente no seu computador (R$ 0,00) e abre um rascunho editável para você conferir antes do estoque. Aqui na demonstração do navegador, teste com o XML.";
    });
    var abas = document.querySelectorAll("[data-cel-aba]");
    for (var j = 0; j < abas.length; j += 1) {
      abas[j].addEventListener("click", function (ev) {
        trocarAbaCelular(ev.currentTarget.getAttribute("data-cel-aba"));
      });
    }
    $("cel-produto").addEventListener("change", function () {
      $("cel-preco").value = valorBr(produto(parseInt($("cel-produto").value, 10)).preco);
    });
    $("btn-cel-enviar").addEventListener("click", function () {
      enviarOrdem(parseInt($("cel-produto").value, 10), lerDecimal($("cel-preco").value, 2), $("cel-escopo").value);
    });
    $("btn-anuncio-demo").addEventListener("click", tocarAnuncioDemo);
  }

  /* ------------------------------------------------------------------ geral */
  /* ------------------------------------------------------------------ P4: Tutores & Pets, Banho e Tosa e Automações
   * Espelha fluxo_petshop/tutores.html, tutor_ficha.html, agenda.html e fluxo_core/automacoes.html.
   * Mesmas regras do ERP: valor do serviço vem da agenda (o caixa só escolhe como receber), um agendamento nunca é
   * cobrado duas vezes, status só anda para a frente e o telefone só fica guardado com autorização (LGPD). */
  var NOME_LOJA = "Pet Feliz";
  var SERVICOS = [["banho", "Banho"], ["tosa", "Tosa"], ["banho_tosa", "Banho e Tosa"], ["tosa_higienica", "Tosa Higiênica"],
    ["hidratacao", "Hidratação"], ["outro", "Outro serviço"]];
  var STATUS_FLUXO = ["agendado", "em_atendimento", "pronto", "entregue"];
  var ROTULO_STATUS = { agendado: "Agendado", em_atendimento: "Em atendimento", pronto: "Pronto", entregue: "Entregue", cancelado: "Cancelado" };
  var DIAS_SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  var VALOR_MAXIMO_SERVICO = 999999; /* R$ 9.999,99 em centavos, igual ao ERP */
  /* Dados fictícios só da demonstração (custo de compra e vendas dos últimos 30 dias por produto). */
  var CUSTO_DEMO = { 12: 380, 10: 520, 11: 410, 13: 1150, 15: 1290, 16: 3100, 17: 1700, 21: 5200, 23: 4600, 6: 15000, 7: 18500, 8: 16200 };
  var VENDIDO_30D = { 6: 9, 7: 4, 8: 3, 10: 36, 11: 20, 12: 75, 13: 14, 16: 9, 21: 3, 23: 2, 1: 41000, 2: 15000, 3: 9000 };
  var QUEBRAS_DEMO = [{ produto: "Sachê Gato Salmão 85 g", vezes: 2, qtd: "3", valor: 1047 }, { produto: "Ração Premium Filhotes (granel)", vezes: 1, qtd: "0,350", valor: 802 }];
  var CAIXA_DEMO = [{ operador: "caixa1", com: 3, de: 5, faltou: 2730, sobrou: 0, repetindo: true }, { operador: "caixa2", com: 1, de: 4, faltou: 0, sobrou: 150, repetindo: false }];
  var ANUNCIOS_P4 = [
    ["boas_vindas", "Atendimento", "Boas-vindas", "Seja bem-vindo à {loja}! Qualquer dúvida, é só chamar a nossa equipe."],
    ["pix_cartao", "Pagamento", "Formas de pagamento", "Aqui na {loja} você paga com Pix, cartão de débito ou crédito e dinheiro."],
    ["promocao_dia", "Ofertas", "Ofertas do dia", "Atenção, clientes da {loja}: confira as ofertas do dia perto do caixa!"],
    ["fidelidade", "Relacionamento", "Peça para avisar", "Quer que a {loja} te avise quando seu produto preferido estiver acabando? Fale com a gente no caixa."],
    ["entrega", "Serviços", "Entrega", "A {loja} também entrega! Pergunte no caixa como funciona."],
    ["fechamento", "Atendimento", "Aviso de fechamento", "A {loja} vai fechar em alguns minutos. Agradecemos a sua visita!"],
    ["pet_banho_tosa", "Serviços", "Banho e tosa", "Seu pet merece um banho caprichado! Agende o banho e tosa aqui na {loja}."],
    ["pet_racao_granel", "Ofertas", "Ração a granel", "Na {loja} você compra ração a granel, só a quantidade que precisar. Peça no balcão!"],
    ["pet_lembrete_racao", "Relacionamento", "Aviso de ração", "Deixe seu telefone no caixa da {loja} e a gente avisa quando a ração do seu pet estiver acabando."]
  ];
  var p4 = { busca: "", tutorAberto: 0, agData: "", visao: "dia", aba: "perdas", petPre: 0 };

  function dadosP4Iniciais() {
    return {
      tutores: [
        { id: 1, nome: "Ana Oliveira", tel: "21999991234", consent: true, obs: "Prefere contato à tarde." },
        { id: 2, nome: "Bruno Lima", tel: "", consent: false, obs: "" },
        { id: 3, nome: "Carla Mendes", tel: "21988887777", consent: true, obs: "" }
      ],
      pets: [
        { id: 1, tutor: 1, nome: "Rex", especie: "Cão", raca: "Vira-lata", porte: "Médio", peso: 12500, alergias: "Alergia a shampoo com perfume", comportamento: "Assusta com secador" },
        { id: 2, tutor: 2, nome: "Mia", especie: "Gato", raca: "Siamês", porte: "Pequeno", peso: 4200, alergias: "", comportamento: "" },
        { id: 3, tutor: 3, nome: "Thor", especie: "Cão", raca: "Labrador", porte: "Grande", peso: 32000, alergias: "", comportamento: "Muito agitado no início" },
        { id: 4, tutor: 1, nome: "Luna", especie: "Cão", raca: "Shih-tzu", porte: "Pequeno", peso: 6300, alergias: "", comportamento: "" }
      ],
      agenda: [
        { id: 1, pet: 1, servico: "banho_tosa", prof: "Bia", data: hojeIso(0), hora: "09:00", dur: 90, valor: 7590, obs: "Tosa na máquina 4", status: "pronto", venda: 0 },
        { id: 2, pet: 3, servico: "banho", prof: "Léo", data: hojeIso(0), hora: "10:30", dur: 60, valor: 6500, obs: "", status: "em_atendimento", venda: 0 },
        { id: 3, pet: 2, servico: "hidratacao", prof: "Bia", data: hojeIso(1), hora: "15:00", dur: 60, valor: 4500, obs: "", status: "agendado", venda: 0 },
        { id: 4, pet: 4, servico: "banho", prof: "Bia", data: hojeIso(-45), hora: "11:00", dur: 60, valor: 5500, obs: "", status: "entregue", venda: 0 },
        { id: 5, pet: 4, servico: "banho", prof: "Léo", data: hojeIso(-24), hora: "11:00", dur: 60, valor: 5500, obs: "", status: "entregue", venda: 0 }
      ],
      preVendas: [],
      radioFila: [],
      comprasTutores: [
        { tutor: 3, produto: "Ração Premium Cães Adultos — saco 15 kg", data: hojeIso(-58) },
        { tutor: 3, produto: "Ração Premium Cães Adultos — saco 15 kg", data: hojeIso(-30) },
        { tutor: 2, produto: "Areia Higiênica 4 kg", data: hojeIso(-24) },
        { tutor: 2, produto: "Areia Higiênica 4 kg", data: hojeIso(-12) }
      ]
    };
  }

  /* Estado antigo da aba (sem P4) ganha os dados novos sem perder vendas/fiados já feitos. */
  function garantirP4() {
    var base = null;
    var campos = ["tutores", "pets", "agenda", "preVendas", "radioFila", "comprasTutores"];
    for (var i = 0; i < campos.length; i += 1) {
      if (!Array.isArray(E[campos[i]])) {
        base = base || dadosP4Iniciais();
        E[campos[i]] = base[campos[i]];
      }
    }
    var seqs = { tutor: E.tutores, pet: E.pets, ag: E.agenda, pv: E.preVendas };
    for (var k in seqs) {
      if (Object.prototype.hasOwnProperty.call(seqs, k) && typeof E.seq[k] !== "number") {
        var maior = 0;
        for (var j = 0; j < seqs[k].length; j += 1) {
          maior = Math.max(maior, seqs[k][j].id);
        }
        E.seq[k] = maior;
      }
    }
  }

  function achar(lista, id) {
    for (var i = 0; i < lista.length; i += 1) {
      if (lista[i].id === id) {
        return lista[i];
      }
    }
    return null;
  }

  function rotuloServico(cod) {
    for (var i = 0; i < SERVICOS.length; i += 1) {
      if (SERVICOS[i][0] === cod) {
        return SERVICOS[i][1];
      }
    }
    return cod;
  }

  function soDigitos(t) {
    return String(t || "").replace(/\D/g, "");
  }

  /* Igual ao ERP: 10 ou 11 dígitos (com DDD); tira o 55 do Brasil se vier junto. */
  function normalizarTelefone(t) {
    var d = soDigitos(t);
    if (!d) {
      return "";
    }
    if (d.length > 11 && d.indexOf("55") === 0) {
      d = d.slice(2);
    }
    return d.length === 10 || d.length === 11 ? d : null;
  }

  function formatarTelefone(d) {
    if (!d) {
      return "";
    }
    var meio = d.length === 11 ? 7 : 6;
    return "(" + d.slice(0, 2) + ") " + d.slice(2, meio) + "-" + d.slice(meio);
  }

  function primeiroNome(nome) {
    return String(nome || "").trim().split(/\s+/)[0] || "";
  }

  function petsDoTutor(tid) {
    var l = [];
    for (var i = 0; i < E.pets.length; i += 1) {
      if (E.pets[i].tutor === tid) {
        l.push(E.pets[i]);
      }
    }
    return l;
  }

  function mostrarErro(id, texto) {
    var n = $(id);
    n.textContent = texto;
    n.hidden = !texto;
  }

  /* ---------------- cobrança (pré-venda) — mesma trava do ERP: (origem, referência) única */
  function preVendaDoAgendamento(agId) {
    for (var i = 0; i < E.preVendas.length; i += 1) {
      if (E.preVendas[i].ag === agId) {
        return E.preVendas[i];
      }
    }
    return null;
  }

  function situacaoCobranca(ag) {
    var pv = preVendaDoAgendamento(ag.id);
    if (!pv || pv.status === "cancelada") {
      return { codigo: "nao_enviado", rotulo: "" };
    }
    if (pv.status === "cobrada") {
      return { codigo: "pago", rotulo: "Pago (Venda #" + pv.venda + ")" };
    }
    return { codigo: "no_caixa", rotulo: "No caixa, aguardando pagamento" };
  }

  function enviarParaCaixa(agId) {
    var ag = achar(E.agenda, agId);
    if (!ag || ag.status === "cancelado") {
      avisar("Agendamento cancelado não pode ser cobrado.");
      return;
    }
    var pv = preVendaDoAgendamento(agId);
    if (pv && pv.status === "cobrada") {
      avisar("Este atendimento já foi cobrado (Venda #" + pv.venda + ").");
      return;
    }
    var pet = achar(E.pets, ag.pet);
    var tutor = achar(E.tutores, pet.tutor);
    if (pv) {
      pv.status = "aberta";
      pv.valor = ag.valor;
    } else {
      E.seq.pv += 1;
      E.preVendas.push({ id: E.seq.pv, ag: agId, descricao: rotuloServico(ag.servico) + " — " + pet.nome, cliente: tutor.nome, valor: ag.valor, status: "aberta", venda: 0 });
    }
    salvar();
    avisar("Enviado para o caixa: " + rotuloServico(ag.servico) + " — " + pet.nome + ". Cobre na tela Vender.");
    renderizarAgenda();
  }

  function cobrarPreVenda(pvId, forma, recebidoTexto) {
    var pv = achar(E.preVendas, pvId);
    if (!pv || pv.status !== "aberta") {
      avisar("Esta cobrança já foi feita ou foi cancelada.");
      renderizarPreVendas();
      return;
    }
    var total = pv.valor; /* preço sempre da agenda, nunca do que foi digitado */
    var rec = lerDecimal(recebidoTexto, 2);
    if (rec === null) {
      avisar("Valor recebido inválido.");
      return;
    }
    var troco = 0;
    var valor = total;
    if (forma === "dinheiro" && rec > total) {
      troco = rec - total;
      valor = rec;
    } else if (rec > 0 && rec < total) {
      avisar("O valor recebido é menor que o total do serviço.");
      return;
    }
    E.caixa.dinheiro += forma === "dinheiro" ? valor - troco : 0;
    E.seq.venda += 1;
    var venda = {
      id: E.seq.venda, hora: horaAgora(), cliente: pv.cliente || "Balcão",
      itens: [{ id: 0, nome: pv.descricao, qtd: 1, pesavel: false, preco: total, total: total }],
      subtotal: total, desconto: 0, total: total, pagamentos: [{ forma: forma, valor: valor, parcelas: 1 }], troco: troco
    };
    E.vendas.push(venda);
    pv.status = "cobrada";
    pv.venda = venda.id;
    var ag = achar(E.agenda, pv.ag);
    if (ag) {
      ag.venda = venda.id;
    }
    E.ultimo = { tipo: "venda", id: venda.id };
    salvar();
    $("aviso-venda-texto").textContent = "Venda #" + venda.id + " concluída (" + pv.descricao + ")!" + (troco > 0 ? " Troco: " + moeda(troco) + "." : "");
    $("aviso-venda").hidden = false;
    renderizarTudo();
    ui.orcamento = null;
    abrirComprovante();
  }

  function renderizarPreVendas() {
    var caixa = $("pdv-pre-vendas");
    var lista = $("lista-pre-vendas");
    limpar(lista);
    var abertas = [];
    for (var i = 0; i < E.preVendas.length; i += 1) {
      if (E.preVendas[i].status === "aberta") {
        abertas.push(E.preVendas[i]);
      }
    }
    caixa.hidden = !abertas.length;
    $("titulo-pre-vendas").textContent = "Serviços aguardando pagamento (" + abertas.length + ")";
    for (var j = 0; j < abertas.length; j += 1) {
      lista.appendChild(itemPreVenda(abertas[j]));
    }
  }

  function itemPreVenda(pv) {
    var sel = h("select", { class: "form-select form-select-sm", id: "pv-forma-" + pv.id });
    for (var f = 0; f < FORMAS.length; f += 1) {
      sel.appendChild(h("option", { value: FORMAS[f][0], text: FORMAS[f][1] }));
    }
    var rec = h("input", { class: "form-control form-control-sm", id: "pv-valor-" + pv.id, inputmode: "decimal", value: valorBr(pv.valor) });
    var form = h("form", { class: "row g-2 align-items-end" }, [
      h("div", { class: "col-12 col-md-5" }, [
        h("div", { class: "fw-semibold", text: pv.descricao }),
        h("div", { class: "small text-muted" }, [(pv.cliente ? pv.cliente + " · " : ""), h("span", { class: "text-money", text: moeda(pv.valor) })])
      ]),
      h("div", { class: "col-6 col-md-3" }, [h("label", { class: "form-label small mb-0", for: "pv-forma-" + pv.id, text: "Pagamento" }), sel]),
      h("div", { class: "col-6 col-md-2" }, [h("label", { class: "form-label small mb-0", for: "pv-valor-" + pv.id, text: "Recebido" }), rec]),
      h("div", { class: "col-12 col-md-2 d-grid" }, [h("button", { type: "submit", class: "btn btn-sm btn-success", text: "Cobrar" })])
    ]);
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      cobrarPreVenda(pv.id, sel.value, rec.value);
    });
    return h("li", { class: "list-group-item pre-venda-item" }, [form]);
  }

  /* ---------------- Banho e Tosa */
  function isoMais(iso, dias) {
    return new Date(Date.parse(iso + "T00:00:00Z") + dias * 86400000).toISOString().slice(0, 10);
  }

  function diaSemana(iso) {
    return new Date(Date.parse(iso + "T00:00:00Z")).getUTCDay();
  }

  function ddmm(iso) {
    var p = iso.split("-");
    return p[2] + "/" + p[1];
  }

  function preencherSelectPets() {
    var sel = $("ag-pet");
    var atual = p4.petPre || parseInt(sel.value, 10) || 0;
    limpar(sel);
    sel.appendChild(h("option", { value: "", text: "Escolha…" }));
    for (var i = 0; i < E.pets.length; i += 1) {
      var pet = E.pets[i];
      var t = achar(E.tutores, pet.tutor);
      var op = h("option", { value: String(pet.id), text: pet.nome + " (" + (t ? t.nome : "") + ")" });
      if (pet.id === atual) {
        op.selected = true;
      }
      sel.appendChild(op);
    }
    p4.petPre = 0;
  }

  function renderizarAgenda() {
    if (!p4.agData) {
      p4.agData = hojeIso(0);
    }
    var hoje = hojeIso(0);
    var inicio = p4.agData;
    var qtdDias = 1;
    if (p4.visao === "semana") {
      inicio = isoMais(p4.agData, -((diaSemana(p4.agData) + 6) % 7)); /* começa na segunda, como no ERP */
      qtdDias = 7;
    }
    $("agenda-visao-dia").className = "btn " + (p4.visao === "dia" ? "btn-primary" : "btn-outline-primary");
    $("agenda-visao-semana").className = "btn " + (p4.visao === "semana" ? "btn-primary" : "btn-outline-primary");
    var alvo = $("agenda-dias");
    limpar(alvo);
    var grade = h("div", { class: p4.visao === "semana" ? "agenda-semana" : "" });
    var total = 0;
    for (var d = 0; d < qtdDias; d += 1) {
      var iso = isoMais(inicio, d);
      var ags = [];
      for (var i = 0; i < E.agenda.length; i += 1) {
        if (E.agenda[i].data === iso) {
          ags.push(E.agenda[i]);
        }
      }
      ags.sort(function (a, b) {
        return a.hora < b.hora ? -1 : a.hora > b.hora ? 1 : a.id - b.id;
      });
      total += ags.length;
      var sec = h("section", { class: "agenda-dia" + (iso === hoje ? " agenda-dia-hoje" : ""), "aria-label": DIAS_SEMANA[diaSemana(iso)] + " " + ddmm(iso) });
      if (p4.visao === "semana") {
        var link = h("button", { type: "button", class: "btn btn-link p-0 fw-semibold", text: DIAS_SEMANA[diaSemana(iso)] + " " + ddmm(iso) });
        (function (dia) {
          link.addEventListener("click", function () {
            p4.agData = dia;
            p4.visao = "dia";
            renderizarAgenda();
          });
        })(iso);
        sec.appendChild(h("h2", { class: "h6 agenda-dia-titulo" }, [link]));
      }
      if (!ags.length) {
        sec.appendChild(h("p", { class: "small text-muted agenda-vazio", text: p4.visao === "semana" ? "Livre" : "Nenhum atendimento neste dia." }));
      }
      for (var c = 0; c < ags.length; c += 1) {
        sec.appendChild(cartaoAgenda(ags[c]));
      }
      grade.appendChild(sec);
    }
    alvo.appendChild(grade);
    var plural = total === 1 ? "" : "s";
    $("agenda-subtitulo").textContent = (p4.visao === "semana" ? "Semana de " + ddmm(inicio) + " a " + dataBr(isoMais(inicio, 6)) : DIAS_SEMANA[diaSemana(inicio)] + ", " + dataBr(inicio)) + " · " + total + " atendimento" + plural;
    $("ag-data").value = p4.agData;
    preencherSelectPets();
  }

  function botao(texto, classe, acao) {
    var b = h("button", { type: "button", class: "btn btn-sm " + classe, text: texto });
    b.addEventListener("click", acao);
    return b;
  }

  function cartaoAgenda(ag) {
    var pet = achar(E.pets, ag.pet) || { nome: "?", tutor: 0 };
    var tutor = achar(E.tutores, pet.tutor) || { nome: "" };
    var cob = situacaoCobranca(ag);
    var idx = STATUS_FLUXO.indexOf(ag.status);
    var proximo = idx >= 0 && idx < STATUS_FLUXO.length - 1 ? STATUS_FLUXO[idx + 1] : "";
    var acoes = h("div", { class: "d-flex flex-wrap gap-1 mt-2" });
    if (proximo) {
      acoes.appendChild(botao(ROTULO_STATUS[proximo], "btn-primary", function () {
        ag.status = proximo;
        salvar();
        avisar(pet.nome + ": " + ROTULO_STATUS[proximo] + ".");
        renderizarAgenda();
      }));
    }
    if (ag.status !== "cancelado" && cob.codigo === "nao_enviado") {
      acoes.appendChild(botao("Enviar para o Caixa", "btn-success", function () {
        enviarParaCaixa(ag.id);
      }));
    } else if (cob.codigo === "no_caixa") {
      acoes.appendChild(botao("Cobrar no caixa", "btn-outline-success", function () {
        mostrarTela("pdv");
      }));
    }
    if (ag.status !== "cancelado" && ag.status !== "entregue" && cob.codigo !== "pago") {
      acoes.appendChild(botao("Cancelar", "btn-outline-danger", function () {
        ag.status = "cancelado";
        var pv = preVendaDoAgendamento(ag.id);
        if (pv && pv.status === "aberta") {
          pv.status = "cancelada";
        }
        salvar();
        avisar(pet.nome + ": Cancelado.");
        renderizarAgenda();
      }));
    }
    var linhaServico = [rotuloServico(ag.servico) + " · ", h("span", { class: "text-money", text: moeda(ag.valor) })];
    if (ag.prof) {
      linhaServico.push(" · " + ag.prof);
    }
    return h("article", { class: "card shadow-sm mb-2 agenda-cartao agenda-status-" + ag.status }, [
      h("div", { class: "card-body p-2" }, [
        h("div", { class: "d-flex justify-content-between gap-2" }, [
          h("div", { class: "fw-semibold", text: ag.hora + " · " + pet.nome }),
          h("span", { class: "badge agenda-badge-" + ag.status, text: ROTULO_STATUS[ag.status] })
        ]),
        h("div", { class: "small" }, linhaServico),
        h("div", { class: "small text-muted", text: tutor.nome + (ag.obs ? " · " + ag.obs : "") }),
        cob.rotulo ? h("div", { class: "small mt-1 fw-semibold " + (cob.codigo === "pago" ? "text-success" : "text-primary"), text: cob.rotulo }) : null,
        acoes
      ])
    ]);
  }

  function agendar(ev) {
    ev.preventDefault();
    var petId = parseInt($("ag-pet").value, 10) || 0;
    var valor = lerDecimal($("ag-valor").value, 2);
    var data = $("ag-data").value;
    var hora = $("ag-hora").value;
    if (!achar(E.pets, petId)) {
      mostrarErro("ag-erro", "Escolha o pet.");
      return;
    }
    if (valor === null || valor <= 0 || valor > VALOR_MAXIMO_SERVICO) {
      mostrarErro("ag-erro", "Valor inválido. Use, por exemplo, 65,00.");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || !/^\d{2}:\d{2}$/.test(hora)) {
      mostrarErro("ag-erro", "Informe a data e o horário.");
      return;
    }
    for (var i = 0; i < E.agenda.length; i += 1) {
      var a = E.agenda[i];
      if (a.pet === petId && a.data === data && a.hora === hora && a.status !== "cancelado") {
        mostrarErro("ag-erro", "Este pet já tem atendimento marcado nesse dia e horário.");
        return;
      }
    }
    mostrarErro("ag-erro", "");
    var prof = $("ag-prof").value.trim().slice(0, 60);
    E.seq.ag += 1;
    var novo = { id: E.seq.ag, pet: petId, servico: $("ag-servico").value, prof: prof, data: data, hora: hora,
      dur: parseInt($("ag-dur").value, 10) || 60, valor: valor, obs: $("ag-obs").value.trim().slice(0, 300), status: "agendado", venda: 0 };
    var conflitos = 0;
    for (var j = 0; j < E.agenda.length; j += 1) {
      if (prof && E.agenda[j].prof === prof && E.agenda[j].data === data && E.agenda[j].hora === hora && E.agenda[j].status !== "cancelado") {
        conflitos += 1;
      }
    }
    E.agenda.push(novo);
    salvar();
    $("ag-obs").value = "";
    p4.agData = data;
    avisar("Agendado: " + rotuloServico(novo.servico) + " de " + achar(E.pets, petId).nome + " às " + hora + "." +
      (conflitos ? " Atenção: " + prof + " já tem " + conflitos + " atendimento(s) nesse mesmo horário." : ""));
    renderizarAgenda();
  }

  /* ---------------- Tutores & Pets */
  function semAcentoMin(t) {
    return semAcento(String(t || "")).toLowerCase();
  }

  function buscarTutores(consulta) {
    var q = semAcentoMin(consulta.trim());
    var dig = soDigitos(consulta);
    var out = [];
    for (var i = 0; i < E.tutores.length; i += 1) {
      var t = E.tutores[i];
      var ok = !q;
      if (!ok && semAcentoMin(t.nome).indexOf(q) >= 0) {
        ok = true;
      }
      if (!ok && dig.length >= 4 && t.tel.indexOf(dig) >= 0) {
        ok = true;
      }
      var pets = petsDoTutor(t.id);
      for (var p = 0; !ok && p < pets.length; p += 1) {
        if (semAcentoMin(pets[p].nome).indexOf(q) >= 0) {
          ok = true;
        }
      }
      if (ok) {
        out.push(t);
      }
    }
    return out;
  }

  function renderizarTutores() {
    var lista = $("lista-tutores");
    limpar(lista);
    var achados = buscarTutores(p4.busca);
    $("tutores-titulo-lista").textContent = p4.busca ? "Resultado da busca (" + achados.length + ")" : "Atendidos recentemente";
    if (!achados.length) {
      lista.appendChild(h("li", { class: "list-group-item small text-muted", text: "Ninguém encontrado. Cadastre ao lado." }));
    }
    for (var i = 0; i < achados.length; i += 1) {
      (function (t) {
        var pets = petsDoTutor(t.id);
        var nomes = [];
        for (var p = 0; p < pets.length; p += 1) {
          nomes.push(pets[p].nome);
        }
        var b = h("button", { type: "button", class: "list-group-item list-group-item-action d-flex justify-content-between gap-2" + (p4.tutorAberto === t.id ? " active" : "") }, [
          h("span", {}, [h("span", { class: "fw-semibold", text: t.nome }), h("span", { class: "d-block small", text: (t.tel ? formatarTelefone(t.tel) : "Sem telefone") })]),
          h("span", { class: "small text-end", text: nomes.join(", ") || "Sem pet" })
        ]);
        b.addEventListener("click", function () {
          p4.tutorAberto = t.id;
          renderizarTutores();
        });
        lista.appendChild(b);
      })(achados[i]);
    }
    renderizarFicha();
  }

  function campoFicha(rotulo, input) {
    return h("div", { class: "col-6 col-sm-4" }, [h("label", { class: "form-label small mb-0", for: input.id, text: rotulo }), input]);
  }

  function renderizarFicha() {
    var t = achar(E.tutores, p4.tutorAberto);
    var ficha = $("ficha-tutor");
    ficha.hidden = !t;
    if (!t) {
      return;
    }
    var pets = petsDoTutor(t.id);
    $("ficha-titulo").textContent = t.nome + " · " + (t.tel ? formatarTelefone(t.tel) : "Sem telefone") + (t.consent ? " · autorizou avisos" : "");
    $("ficha-agendar").hidden = !pets.length;
    var corpo = $("ficha-corpo");
    limpar(corpo);
    if (t.obs) {
      corpo.appendChild(h("p", { class: "small text-muted mb-2", text: t.obs }));
    }
    for (var i = 0; i < pets.length; i += 1) {
      var pet = pets[i];
      var desc = [pet.especie, pet.raca, pet.porte, pet.peso ? kg(pet.peso).replace(/0+$/, "").replace(/,$/, "") + " kg" : ""].filter(Boolean).join(" · ");
      var bloco = h("section", { class: "card mb-2 ficha-pet" }, [
        h("div", { class: "card-header bg-white d-flex flex-wrap justify-content-between gap-2" }, [
          h("h3", { class: "h6 mb-0" }, [pet.nome + " ", h("span", { class: "small text-muted fw-normal", text: "· " + desc })])
        ]),
        h("div", { class: "card-body p-2" }, [
          pet.alergias ? h("div", { class: "alert alert-danger py-1 px-2 small mb-2" }, [h("strong", { text: "Alergias/restrições: " }), pet.alergias]) : null,
          pet.comportamento ? h("div", { class: "alert alert-warning py-1 px-2 small mb-2" }, [h("strong", { text: "Comportamento: " }), pet.comportamento]) : null,
          formPeso(pet)
        ])
      ]);
      var ag = botao("Agendar", "btn-outline-primary", (function (pid) {
        return function () {
          p4.petPre = pid;
          mostrarTela("agenda");
        };
      })(pet.id));
      bloco.firstChild.appendChild(ag);
      corpo.appendChild(bloco);
    }
    corpo.appendChild(historicoTutor(t, pets));
  }

  function formPeso(pet) {
    var inp = h("input", { class: "form-control form-control-sm", id: "peso-pet-" + pet.id, inputmode: "decimal", value: pet.peso ? kg(pet.peso) : "" });
    var f = h("form", { class: "row g-2 align-items-end" }, [
      campoFicha("Peso (kg)", inp),
      h("div", { class: "col-6 col-sm-4 d-grid" }, [h("button", { type: "submit", class: "btn btn-sm btn-success", text: "Salvar peso" })])
    ]);
    f.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var g = lerDecimal(inp.value, 3);
      if (g === null || g <= 0 || g > 200000) {
        avisar("Peso inválido. Use, por exemplo, 8,5 (até 200 kg).");
        return;
      }
      pet.peso = g;
      salvar();
      avisar("Ficha de " + pet.nome + " salva.");
      renderizarFicha();
    });
    return f;
  }

  function historicoTutor(t, pets) {
    var linhas = [];
    for (var i = 0; i < E.agenda.length; i += 1) {
      var a = E.agenda[i];
      for (var p = 0; p < pets.length; p += 1) {
        if (pets[p].id === a.pet) {
          linhas.push([a.data, a.hora, pets[p].nome, rotuloServico(a.servico), ROTULO_STATUS[a.status], a.valor]);
        }
      }
    }
    linhas.sort(function (x, y) {
      return x[0] + x[1] < y[0] + y[1] ? 1 : -1;
    });
    var compras = [];
    for (var v = 0; v < E.vendas.length; v += 1) {
      if (E.vendas[v].cliente === t.nome) {
        compras.push(E.vendas[v]);
      }
    }
    var tb = h("tbody");
    for (var l = 0; l < linhas.length; l += 1) {
      tb.appendChild(h("tr", {}, [h("td", { text: dataBr(linhas[l][0]) + " " + linhas[l][1] }), h("td", { text: linhas[l][2] }), h("td", { text: linhas[l][3] }),
        h("td", { text: linhas[l][4] }), h("td", { class: "text-end text-money", text: moeda(linhas[l][5]) })]));
    }
    var tbc = h("tbody");
    for (var c = 0; c < compras.length; c += 1) {
      for (var k = 0; k < compras[c].itens.length; k += 1) {
        var it = compras[c].itens[k];
        tbc.appendChild(h("tr", {}, [h("td", { text: "Hoje " + compras[c].hora }), h("td", { text: it.nome }), h("td", { class: "text-end text-money", text: moeda(it.total) })]));
      }
    }
    return h("div", {}, [
      h("h3", { class: "h6 mt-3", text: "Serviços (banho e tosa)" }),
      linhas.length ? h("div", { class: "table-responsive" }, [h("table", { class: "table table-sm align-middle mb-0" }, [
        h("thead", {}, [h("tr", {}, [h("th", { text: "Data" }), h("th", { text: "Pet" }), h("th", { text: "Serviço" }), h("th", { text: "Situação" }), h("th", { class: "text-end", text: "Valor" })])]), tb])])
        : h("p", { class: "small text-muted", text: "Nenhum serviço ainda." }),
      h("h3", { class: "h6 mt-3", text: "Compras no caixa" }),
      compras.length ? h("div", { class: "table-responsive" }, [h("table", { class: "table table-sm align-middle mb-0" }, [
        h("thead", {}, [h("tr", {}, [h("th", { text: "Data" }), h("th", { text: "Produto" }), h("th", { class: "text-end", text: "Total" })])]), tbc])])
        : h("p", { class: "small text-muted mb-0", text: "Nenhuma compra registrada com este tutor. Aparecem aqui as vendas em que o nome do tutor foi escolhido como cliente." })
    ]);
  }

  function salvarTutor(ev) {
    ev.preventDefault();
    var nome = $("t-nome").value.trim().replace(/\s+/g, " ");
    var telBruto = $("t-tel").value;
    var consent = $("t-consent").checked;
    var petNome = $("p-nome").value.trim();
    if (nome.length < 2) {
      mostrarErro("t-erro", "Escreva o nome do tutor.");
      return;
    }
    var tel = normalizarTelefone(telBruto);
    if (tel === null) {
      mostrarErro("t-erro", "Telefone inválido. Use o DDD + o número (10 ou 11 algarismos).");
      return;
    }
    if (tel && !consent) {
      mostrarErro("t-erro", "Para guardar o telefone, marque a autorização do tutor (LGPD).");
      return;
    }
    var peso = lerDecimal($("p-peso").value, 3);
    if (petNome && (peso === null || peso > 200000)) {
      mostrarErro("t-erro", "Peso inválido. Use, por exemplo, 8,5 (até 200 kg).");
      return;
    }
    mostrarErro("t-erro", "");
    E.seq.tutor += 1;
    var t = { id: E.seq.tutor, nome: nome.slice(0, 120), tel: tel, consent: consent, obs: "" };
    E.tutores.unshift(t);
    if (petNome) {
      E.seq.pet += 1;
      E.pets.push({ id: E.seq.pet, tutor: t.id, nome: petNome.slice(0, 60), especie: $("p-especie").value, raca: "", porte: $("p-porte").value,
        peso: peso || 0, alergias: $("p-alergias").value.trim().slice(0, 300), comportamento: "" });
    }
    salvar();
    $("form-tutor").reset();
    p4.tutorAberto = t.id;
    p4.busca = "";
    $("tutores-busca").value = "";
    avisar("Tutor " + nome + " cadastrado" + (petNome ? " com o pet " + petNome : "") + ".");
    renderizarTutores();
  }

  /* ---------------- Automações (mesmas contas do fluxo-core, aqui em centavos/gramas inteiros) */
  function cabecalho(colunas) {
    var tr = h("tr");
    for (var i = 0; i < colunas.length; i += 1) {
      var c = colunas[i];
      tr.appendChild(h("th", { class: c.charAt(0) === ">" ? "text-end" : "", text: c.replace(/^>/, "") }));
    }
    return h("thead", {}, [tr]);
  }

  function tabela(colunas, linhas) {
    return h("div", { class: "table-responsive" }, [h("table", { class: "table table-sm align-middle mb-0" }, [cabecalho(colunas), h("tbody", {}, linhas)])]);
  }

  function td(texto, classe) {
    return h("td", { class: classe || "", text: texto });
  }

  function cartaoSecao(titulo, conteudo, extraTopo) {
    return h("section", { class: "card shadow-sm mb-3" }, [
      h("div", { class: "card-header bg-white" }, [h("h2", { class: "h6 mb-0", text: titulo }), extraTopo || null]), conteudo
    ]);
  }

  function kpi(rotulo, valor, classe) {
    return h("div", { class: "col-6 col-lg-3" }, [h("div", { class: "card shadow-sm h-100" }, [h("div", { class: "card-body py-3" }, [
      h("div", { class: "small text-muted", text: rotulo }), h("div", { class: "kpi-valor text-money " + (classe || ""), text: moeda(valor) })
    ])])]);
  }

  function abaPerdas(corpo) {
    var margem = [];
    var prejuizo = 0;
    for (var i = 0; i < E.produtos.length; i += 1) {
      var p = E.produtos[i];
      var custo = CUSTO_DEMO[p.id];
      if (!p.pesavel && custo && p.preco <= custo) {
        var perda = (custo - p.preco) * (VENDIDO_30D[p.id] || 0);
        prejuizo += perda;
        margem.push(h("tr", {}, [td(p.nome), td(moeda(custo), "text-end text-money"), td(moeda(p.preco), "text-end text-money"),
          td(moeda(p.preco - custo), "text-end text-money text-danger"), td(moeda(perda), "text-end text-money")]));
      }
    }
    var validade = [];
    var risco = 0;
    for (var l = 0; l < E.lotes.length; l += 1) {
      var lt = E.lotes[l];
      var dias = diasAte(lt.validade);
      if (dias > 30) {
        continue;
      }
      var prod = null;
      for (var q = 0; q < E.produtos.length; q += 1) {
        if (E.produtos[q].nome === lt.produto) {
          prod = E.produtos[q];
        }
      }
      var saldo = prod ? Math.min(prod.estoque, 12) : 1;
      var valor = (CUSTO_DEMO[prod ? prod.id : 0] || (prod ? prod.preco : 0)) * saldo;
      risco += valor;
      var nivel = dias < 0 ? ["Vencido", "text-bg-danger"] : dias <= 7 ? ["Crítico", "text-bg-warning"] : ["Atenção", "text-bg-info"];
      validade.push(h("tr", {}, [td(lt.produto), td(lt.lote), td(dataBr(lt.validade)), h("td", {}, [h("span", { class: "badge " + nivel[1], text: nivel[0] })]),
        td(String(saldo), "text-end"), td(moeda(valor), "text-end text-money")]));
    }
    var quebras = 0;
    var linhasQ = [];
    for (var b = 0; b < QUEBRAS_DEMO.length; b += 1) {
      quebras += QUEBRAS_DEMO[b].valor;
      linhasQ.push(h("tr", {}, [td(QUEBRAS_DEMO[b].produto), td(String(QUEBRAS_DEMO[b].vezes), "text-end"), td(QUEBRAS_DEMO[b].qtd, "text-end"), td(moeda(QUEBRAS_DEMO[b].valor), "text-end text-money")]));
    }
    var faltas = 0;
    var linhasC = [];
    for (var c = 0; c < CAIXA_DEMO.length; c += 1) {
      var cx = CAIXA_DEMO[c];
      faltas += cx.faltou;
      linhasC.push(h("tr", { class: cx.repetindo ? "table-warning" : "" }, [
        h("td", {}, [cx.operador, cx.repetindo ? " " : "", cx.repetindo ? h("span", { class: "badge text-bg-warning", text: "Repetindo" }) : null]),
        td(cx.com + " de " + cx.de, "text-end"), td(moeda(cx.faltou), "text-end text-money text-danger"), td(moeda(cx.sobrou), "text-end text-money")]));
    }
    corpo.appendChild(h("div", { class: "row g-3 mb-3" }, [
      kpi("Vendendo abaixo do custo (30 dias)", prejuizo, margem.length ? "text-danger" : ""),
      kpi("Em risco de vencer", risco, validade.length ? "text-warning" : ""),
      kpi("Quebras e saídas sem venda", quebras, "text-danger"),
      kpi("Faltas no fechamento do caixa", faltas, "text-danger")
    ]));
    corpo.appendChild(cartaoSecao("Produtos com preço abaixo (ou igual) ao custo", margem.length ? tabela(["Produto", ">Custo", ">Preço", ">Por unidade", ">Perdido em 30 dias"], margem)
      : h("div", { class: "card-body small text-muted", text: "Nenhum produto vendido abaixo do custo. Ótimo!" })));
    corpo.appendChild(cartaoSecao("Validade nos próximos 30 dias", validade.length ? tabela(["Produto", "Lote", "Vence", "Situação", ">Saldo", ">Valor em risco"], validade)
      : h("div", { class: "card-body small text-muted", text: "Nenhum lote vencendo nos próximos 30 dias." })));
    corpo.appendChild(h("div", { class: "row g-3" }, [
      h("div", { class: "col-lg-6" }, [cartaoSecao("Quebras e saídas sem venda (30 dias)", tabela(["Produto", ">Vezes", ">Quantidade", ">Valor"], linhasQ))]),
      h("div", { class: "col-lg-6" }, [cartaoSecao("Diferenças no fechamento do caixa (acima de R$ 1,00)", tabela(["Operador", ">Com diferença", ">Faltou", ">Sobrou"], linhasC))])
    ]));
  }

  /* giro por dia em milésimos; necessidade = giro x (cobertura + prazo) + mínimo; arredonda a compra para cima */
  function sugestoesCompra(cobertura, prazo) {
    var out = [];
    for (var i = 0; i < E.produtos.length; i += 1) {
      var p = E.produtos[i];
      var vendido = VENDIDO_30D[p.id] || 0;
      var escala = p.pesavel ? 1 : 1000; /* tudo em milésimos: gramas (KG) ou milésimos de unidade (UN) */
      var giroMil = Math.floor((vendido * escala) / 30);
      var estoqueMil = p.estoque * escala;
      var precisa = giroMil * (cobertura + prazo) + p.minimo * escala;
      var falta = precisa - estoqueMil;
      if (falta <= 0 || (!vendido && p.estoque > p.minimo)) {
        continue;
      }
      var qtd = p.pesavel ? falta : Math.ceil(falta / 1000);
      var custoUn = CUSTO_DEMO[p.id] || Math.floor((p.preco * 6) / 10);
      var custo = p.pesavel ? Math.floor((custoUn * qtd + 500) / 1000) : custoUn * qtd;
      var diasCobre = giroMil ? Math.floor(estoqueMil / giroMil) : 0;
      var situacao = p.estoque <= 0 ? ["Em falta", "text-bg-danger"] : diasCobre < prazo + 3 ? ["Acaba logo", "text-bg-warning"] : ["Repor", "text-bg-secondary"];
      out.push({ p: p, qtd: qtd, custo: custo, situacao: situacao,
        motivo: vendido ? "Vende " + (p.pesavel ? kg(giroMil) + " kg" : String(Math.round(giroMil / 100) / 10).replace(".", ",")) + " por dia; o estoque cobre " + diasCobre + " dia(s)." : "Abaixo do estoque mínimo." });
    }
    out.sort(function (a, b) {
      var ordem = ["Em falta", "Acaba logo", "Repor"];
      return ordem.indexOf(a.situacao[0]) - ordem.indexOf(b.situacao[0]) || (a.p.nome < b.p.nome ? -1 : 1);
    });
    return out;
  }

  function abaReposicao(corpo) {
    var cob = h("input", { class: "form-control form-control-sm", id: "rep-cobertura", type: "number", min: "7", max: "60", value: String(p4.cobertura || 15) });
    var prazo = h("input", { class: "form-control form-control-sm", id: "rep-prazo", type: "number", min: "0", max: "30", value: String(p4.prazo === undefined ? 3 : p4.prazo) });
    var form = h("form", { class: "row g-2 align-items-end mb-3" }, [
      h("div", { class: "col-6 col-md-3" }, [h("label", { class: "form-label small mb-0", for: "rep-cobertura", text: "Comprar para quantos dias" }), cob]),
      h("div", { class: "col-6 col-md-3" }, [h("label", { class: "form-label small mb-0", for: "rep-prazo", text: "Dias até o fornecedor entregar" }), prazo]),
      h("div", { class: "col-12 col-md-2 d-grid" }, [h("button", { type: "submit", class: "btn btn-sm btn-primary", text: "Recalcular" })])
    ]);
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      p4.cobertura = Math.min(60, Math.max(7, parseInt(cob.value, 10) || 15));
      p4.prazo = Math.min(30, Math.max(0, parseInt(prazo.value, 10) || 0));
      renderizarAutomacoes();
    });
    corpo.appendChild(form);
    var sug = sugestoesCompra(p4.cobertura || 15, p4.prazo === undefined ? 3 : p4.prazo);
    var total = 0;
    var linhas = [];
    for (var i = 0; i < sug.length; i += 1) {
      var s = sug[i];
      total += s.custo;
      linhas.push(h("tr", {}, [td(s.p.nome), h("td", {}, [h("span", { class: "badge " + s.situacao[1], text: s.situacao[0] })]),
        td(s.p.pesavel ? kg(s.qtd) + " KG" : s.qtd + " UN", "text-end fw-semibold"), td(moeda(s.custo), "text-end text-money"), td(s.motivo, "small")]));
    }
    corpo.appendChild(cartaoSecao("Sugestão de compra pelo que você vende (" + sug.length + " itens)",
      sug.length ? tabela(["Produto", "Situação", ">Comprar", ">Custo", "Por quê"], linhas) : h("div", { class: "card-body small text-muted", text: "Nada para comprar agora: o estoque cobre o período escolhido." }),
      h("div", { class: "small" }, ["Custo estimado: ", h("strong", { class: "text-money", text: moeda(total) })])));
  }

  function lembretesP4() {
    var out = [];
    var hoje = hojeIso(0);
    /* recompra: intervalo entre as compras repetidas do mesmo produto */
    var grupos = {};
    for (var i = 0; i < E.comprasTutores.length; i += 1) {
      var c = E.comprasTutores[i];
      var k = c.tutor + "|" + c.produto;
      (grupos[k] = grupos[k] || []).push(c.data);
    }
    for (var g in grupos) {
      if (!Object.prototype.hasOwnProperty.call(grupos, g)) {
        continue;
      }
      var datas = grupos[g].sort();
      if (datas.length < 2) {
        continue;
      }
      var intervalo = Math.round((Date.parse(datas[datas.length - 1]) - Date.parse(datas[0])) / 86400000 / (datas.length - 1));
      var prevista = isoMais(datas[datas.length - 1], intervalo);
      var dias = diasAte(prevista);
      var tutor = achar(E.tutores, parseInt(g.split("|")[0], 10));
      if (dias > 5 || dias < -30 || !tutor || !tutor.consent) {
        continue;
      }
      var produtoNome = g.split("|")[1];
      out.push({ tipo: "recompra", nome: tutor.nome, alvo: produtoNome, intervalo: intervalo, prevista: prevista, dias: dias,
        msg: "Oi, " + primeiroNome(tutor.nome) + "! Aqui é da " + NOME_LOJA + ". Pelas suas últimas compras, o(a) " + produtoNome + " deve estar acabando por aí. Quer que a gente separe para você?" });
    }
    /* banho: pets com 2+ banhos entregues e sem horário marcado à frente */
    for (var p = 0; p < E.pets.length; p += 1) {
      var pet = E.pets[p];
      var feitos = [];
      var futuro = false;
      for (var a = 0; a < E.agenda.length; a += 1) {
        var ag = E.agenda[a];
        if (ag.pet !== pet.id || ag.status === "cancelado") {
          continue;
        }
        if (ag.data >= hoje) {
          futuro = true;
        } else if (ag.status === "entregue") {
          feitos.push(ag.data);
        }
      }
      if (futuro || feitos.length < 2) {
        continue;
      }
      feitos.sort();
      var iv = Math.round((Date.parse(feitos[feitos.length - 1]) - Date.parse(feitos[0])) / 86400000 / (feitos.length - 1));
      var prev = isoMais(feitos[feitos.length - 1], iv);
      var d = diasAte(prev);
      var t = achar(E.tutores, pet.tutor);
      if (iv < 7 || d > 3 || d < -30 || !t || !t.consent) {
        continue;
      }
      out.push({ tipo: "banho", nome: t.nome, alvo: "Banho do(a) " + pet.nome, intervalo: iv, prevista: prev, dias: d,
        msg: "Oi, " + primeiroNome(t.nome) + "! Aqui é da " + NOME_LOJA + ". Já está chegando a hora do próximo banho do(a) " + pet.nome + ". Quer que a gente reserve um horário?" });
    }
    out.sort(function (x, y) {
      return x.dias - y.dias;
    });
    return out;
  }

  function copiar(btn, texto) {
    var original = btn.textContent;
    function ok() {
      btn.textContent = "Copiado!";
      setTimeout(function () {
        btn.textContent = original;
      }, 1800);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(texto).then(ok, function () {
        avisar("Não deu para copiar aqui. Selecione o texto e copie.");
      });
    } else {
      avisar("Não deu para copiar aqui. Selecione o texto e copie.");
    }
  }

  function abaRecompra(corpo) {
    var lbs = lembretesP4();
    var lista = h("ul", { class: "list-group list-group-flush" });
    for (var i = 0; i < lbs.length; i += 1) {
      (function (lb) {
        var sit = lb.dias < 0 ? ["Atrasado", "text-bg-danger"] : lb.dias === 0 ? ["Hoje", "text-bg-warning"] : ["Em breve", "text-bg-info"];
        var b = h("button", { type: "button", class: "btn btn-sm btn-outline-primary", text: "Copiar mensagem" });
        b.addEventListener("click", function () {
          copiar(b, lb.msg);
        });
        lista.appendChild(h("li", { class: "list-group-item" }, [
          h("div", { class: "d-flex flex-wrap justify-content-between gap-2" }, [
            h("div", {}, [h("span", { class: "fw-semibold", text: lb.nome }), " · " + lb.alvo,
              h("div", { class: "small text-muted", text: (lb.tipo === "recompra" ? "Compra" : "Banho") + " a cada " + lb.intervalo + " dias · previsto para " + dataBr(lb.prevista) })]),
            h("span", { class: "badge align-self-start " + sit[1], text: sit[0] })
          ]),
          h("div", { class: "d-flex flex-wrap gap-2 align-items-start mt-2" }, [h("p", { class: "small bg-light border rounded p-2 mb-0 flex-grow-1 mensagem-pronta", text: lb.msg }), b])
        ]));
      })(lbs[i]);
    }
    var topo = h("div", { class: "small text-muted", text: "Pelas compras repetidas de cada cliente (e banhos, quando houver agenda). Copie a mensagem e envie do seu celular." });
    corpo.appendChild(cartaoSecao("Clientes para chamar (" + lbs.length + ")", lbs.length ? lista : h("div", { class: "card-body small text-muted", text: "Ninguém para chamar agora." }), topo));
  }

  function abaRadio(corpo) {
    var lista = h("ul", { class: "list-group list-group-flush" });
    for (var i = 0; i < ANUNCIOS_P4.length; i += 1) {
      (function (a) {
        var texto = a[3].replace("{loja}", NOME_LOJA);
        var naFila = E.radioFila.indexOf(a[0]) >= 0;
        var b = h("button", { type: "button", class: "btn btn-sm " + (naFila ? "btn-success" : "btn-outline-success"), text: naFila ? "No Som da Loja" : "Adicionar ao Som da Loja" });
        b.addEventListener("click", function () {
          if (E.radioFila.indexOf(a[0]) < 0) {
            E.radioFila.push(a[0]);
            salvar();
          }
          avisar("Anúncio “" + a[2] + "” adicionado ao Som da Loja.");
          renderizarTudo();
        });
        var ouvir = h("button", { type: "button", class: "btn btn-sm btn-outline-primary", text: "Ouvir" });
        ouvir.addEventListener("click", function () {
          falar(texto);
        });
        lista.appendChild(h("li", { class: "list-group-item" }, [h("div", { class: "d-flex flex-wrap gap-2 align-items-start" }, [
          h("div", { class: "flex-grow-1" }, [h("span", { class: "badge text-bg-light border", text: a[1] }), " ", h("span", { class: "fw-semibold", text: a[2] }),
            h("p", { class: "small mb-0 mt-1", text: texto })]), ouvir, b
        ])]));
      })(ANUNCIOS_P4[i]);
    }
    var topo = h("div", { class: "small text-muted", text: "Escolha e mande para a fila. Você decide se toca agora, de tempos em tempos ou num horário fixo. Na fila: " + E.radioFila.length + "." });
    corpo.appendChild(cartaoSecao("Anúncios prontos para a Rádio da Loja", lista, topo));
  }

  function renderizarAutomacoes() {
    var abas = document.querySelectorAll("[data-aut]");
    for (var i = 0; i < abas.length; i += 1) {
      abas[i].classList.toggle("active", abas[i].getAttribute("data-aut") === p4.aba);
    }
    var corpo = $("automacoes-corpo");
    limpar(corpo);
    if (p4.aba === "reposicao") {
      abaReposicao(corpo);
    } else if (p4.aba === "recompra") {
      abaRecompra(corpo);
    } else {
      abaPerdas(corpo);
    }
  }

  function ligarP4() {
    var sel = $("ag-servico");
    for (var i = 0; i < SERVICOS.length; i += 1) {
      sel.appendChild(h("option", { value: SERVICOS[i][0], text: SERVICOS[i][1] }));
    }
    $("form-agenda").addEventListener("submit", agendar);
    $("agenda-hoje").addEventListener("click", function () {
      p4.agData = hojeIso(0);
      renderizarAgenda();
    });
    $("agenda-anterior").addEventListener("click", function () {
      p4.agData = isoMais(p4.agData || hojeIso(0), p4.visao === "semana" ? -7 : -1);
      renderizarAgenda();
    });
    $("agenda-seguinte").addEventListener("click", function () {
      p4.agData = isoMais(p4.agData || hojeIso(0), p4.visao === "semana" ? 7 : 1);
      renderizarAgenda();
    });
    $("agenda-visao-dia").addEventListener("click", function () {
      p4.visao = "dia";
      renderizarAgenda();
    });
    $("agenda-visao-semana").addEventListener("click", function () {
      p4.visao = "semana";
      renderizarAgenda();
    });
    $("form-tutor").addEventListener("submit", salvarTutor);
    var espera = null;
    $("tutores-busca").addEventListener("input", function () {
      if (espera) {
        clearTimeout(espera);
      }
      espera = setTimeout(function () {
        p4.busca = $("tutores-busca").value;
        renderizarTutores();
      }, 200);
    });
    $("ficha-agendar").addEventListener("click", function () {
      var pets = petsDoTutor(p4.tutorAberto);
      p4.petPre = pets.length ? pets[0].id : 0;
      mostrarTela("agenda");
    });
    var abas = document.querySelectorAll("[data-aut]");
    for (var a = 0; a < abas.length; a += 1) {
      abas[a].addEventListener("click", function (ev) {
        p4.aba = ev.currentTarget.getAttribute("data-aut");
        renderizarAutomacoes();
      });
    }
  }

  function renderizarNfce() {
    var tbody = $("tabela-nfce");
    if (!tbody) {
      return;
    }
    var vendas = (E.vendas || []).slice().reverse();
    $("k-nfce-qtd").textContent = String(vendas.length);
    limpar(tbody);
    if (!vendas.length) {
      var trVazio = el("tr");
      var tdVazio = el("td", "text-muted small py-3", "Finalize uma venda no Balcão de Vendas para ver a NFC-e aparecer aqui na hora.");
      tdVazio.setAttribute("colspan", "5");
      trVazio.appendChild(tdVazio);
      tbody.appendChild(trVazio);
      return;
    }
    for (var i = 0; i < vendas.length; i += 1) {
      var v = vendas[i];
      var tr = el("tr");
      tr.appendChild(el("td", "text-money fw-semibold", "NFC-e #" + String(1000 + (v.id || i + 1))));
      tr.appendChild(el("td", "small text-muted", v.hora || "hoje"));
      tr.appendChild(el("td", "", v.cliente || "Consumidor final"));
      tr.appendChild(el("td", "text-end text-money", moeda(v.total || 0)));
      var tdSit = el("td");
      tdSit.appendChild(el("span", "badge text-bg-success", "Autorizada (demo)"));
      tr.appendChild(tdSit);
      tbody.appendChild(tr);
    }
  }

  function renderizarTudo() {
    atualizarBadgeFiados();
    if (ui.telaAtual === "pdv") {
      renderizarPdv();
    } else if (ui.telaAtual === "fiados") {
      renderizarFiados();
    } else if (ui.telaAtual === "dashboard") {
      renderizarDashboard();
      renderizarLucroReal();
    } else if (ui.telaAtual === "celular") {
      renderizarCelular();
    } else if (ui.telaAtual === "pet") {
      renderizarPet();
    } else if (ui.telaAtual === "financeiro") {
      renderizarFinanceiro();
    } else if (ui.telaAtual === "nfce") {
      renderizarNfce();
    } else if (ui.telaAtual === "som") {
      var anuncios = $("som-anuncios");
      limpar(anuncios);
      abaRadio(anuncios);
      renderizarSom();
    } else if (ui.telaAtual === "cadastro") {
      renderizarCadastro();
    } else if (ui.telaAtual === "config") {
      renderizarConfig();
    } else if (ui.telaAtual === "agenda") {
      renderizarAgenda();
    } else if (ui.telaAtual === "tutores") {
      renderizarTutores();
    } else if (ui.telaAtual === "automacoes") {
      renderizarAutomacoes();
    }
    if (tour.ativo) {
      posicionarTour();
    }
  }

  function ligarEventos() {
    var links = document.querySelectorAll("[data-tela]");
    for (var i = 0; i < links.length; i += 1) {
      links[i].addEventListener("click", function (ev) {
        mostrarTela(ev.currentTarget.getAttribute("data-tela"));
      });
    }
    var atalhos = document.querySelectorAll("[data-ir]");
    for (var j = 0; j < atalhos.length; j += 1) {
      atalhos[j].addEventListener("click", function (ev) {
        mostrarTela(ev.currentTarget.getAttribute("data-ir"));
      });
    }
    $("navbar-toggler").addEventListener("click", function () {
      var aberta = $("navbar-linha").classList.toggle("show"); /* mesma classe do collapse do Bootstrap */
      $("navbar-toggler").setAttribute("aria-expanded", aberta ? "true" : "false");
    });
    $("btn-reiniciar").addEventListener("click", function () {
      if (window.confirm("Reiniciar a demonstração? Vendas, fiados e estoque voltam ao começo.")) {
        E = estadoInicial();
        garantirConfig();
        ui.parcelas = [];
        ui.modo = "unico";
        ui.forma = "dinheiro";
        salvar();
        $("aviso-venda").hidden = true;
        preencherFormas();
        avisar("Demonstração reiniciada.");
        mostrarTela("pdv");
      }
    });

    $("form-busca").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var t = $("pdv-busca").value;
      if (adicionarPorCodigo(t)) {
        $("pdv-busca").value = "";
        ui.busca = "";
      } else {
        ui.busca = t.trim();
      }
      renderizarGrade();
    });
    $("pdv-busca").addEventListener("input", function () {
      ui.busca = $("pdv-busca").value.trim();
      renderizarGrade();
    });
    var filtros = document.querySelectorAll("[data-filtro]");
    for (var f = 0; f < filtros.length; f += 1) {
      filtros[f].addEventListener("click", function (ev) {
        ui.filtro = ev.currentTarget.getAttribute("data-filtro");
        for (var x = 0; x < filtros.length; x += 1) {
          filtros[x].classList.toggle("ativo", filtros[x] === ev.currentTarget);
        }
        renderizarGrade();
      });
    }
    $("btn-limpar").addEventListener("click", function () {
      E.carrinho = {};
      ui.parcelas = [];
      salvar();
      mostrarAlerta("");
      renderizarPdv();
    });
    $("pdv-desconto").addEventListener("input", renderizarPedido);
    $("pdv-desconto-tipo").addEventListener("change", renderizarPedido);
    $("valor-recebido").addEventListener("input", renderizarPedido);
    $("parcela-forma").addEventListener("change", renderizarPedido);
    $("btn-dividir").addEventListener("click", function () {
      ui.modo = ui.modo === "misto" ? "unico" : "misto";
      ui.parcelas = [];
      renderizarPedido();
    });
    $("btn-add-parcela").addEventListener("click", adicionarParcela);
    $("btn-finalizar").addEventListener("click", finalizar);
    $("btn-fiado").addEventListener("click", confirmarFiado);
    document.addEventListener("keydown", function (ev) {
      if (ui.telaAtual !== "pdv" || !(ev.ctrlKey || ev.metaKey) || ev.key !== "Enter") {
        return;
      }
      ev.preventDefault();
      if (ev.shiftKey) {
        confirmarFiado();
      } else {
        finalizar();
      }
    });

    $("btn-ver-comprovante").addEventListener("click", function () {
      ui.orcamento = null;
      abrirComprovante();
    });
    $("dialogo-comprovante").addEventListener("close", function () {
      ui.orcamento = null;
    });
    var vistas = document.querySelectorAll("[data-vista]");
    for (var v = 0; v < vistas.length; v += 1) {
      vistas[v].addEventListener("click", function (ev) {
        ui.vista = ev.currentTarget.getAttribute("data-vista");
        abrirComprovante();
      });
    }
    $("btn-suspender").addEventListener("click", suspenderVenda);
    $("btn-orcamento").addEventListener("click", abrirOrcamento);
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "F9" && ui.telaAtual === "pdv") {
        ev.preventDefault();
        suspenderVenda();
      }
    });
    ["pdv-entrega", "ent-cobrar"].forEach(function (id) {
      $(id).addEventListener("change", renderizarPedido);
    });
    $("ent-taxa").addEventListener("input", renderizarPedido);
    var larguras = document.querySelectorAll("[data-largura]");
    for (var l = 0; l < larguras.length; l += 1) {
      larguras[l].addEventListener("click", function (ev) {
        ui.largura = parseInt(ev.currentTarget.getAttribute("data-largura"), 10);
        abrirComprovante();
      });
    }
    $("btn-imprimir").addEventListener("click", function () {
      window.print();
    });
    var fechar = document.querySelectorAll("[data-fechar]");
    for (var c = 0; c < fechar.length; c += 1) {
      fechar[c].addEventListener("click", function (ev) {
        fecharDialogo(ev.currentTarget.closest("dialog"));
      });
    }

    $("btn-abrir-saco").addEventListener("click", function () {
      prepararDialogoSaco();
      abrirDialogo($("dialogo-saco"));
    });
    $("saco-origem").addEventListener("change", function () {
      $("saco-peso").value = "";
      atualizarPreviaSaco();
    });
    $("saco-qtd").addEventListener("input", atualizarPreviaSaco);
    $("saco-peso").addEventListener("input", atualizarPreviaSaco);
    $("btn-converter-saco").addEventListener("click", function () {
      var ok = abrirSaco(parseInt($("saco-origem").value, 10), lerDecimal($("saco-qtd").value, 0) || 0, lerDecimal($("saco-peso").value, 3) || 0);
      if (ok) {
        fecharDialogo($("dialogo-saco"));
      }
    });

    $("btn-boleto-exemplo").addEventListener("click", function () {
      $("boleto-codigo").value = codigoExemplo();
      $("boleto-fornecedor").value = "Distribuidora Pet Exemplo";
      lerBoleto();
    });
    $("btn-boleto-ler").addEventListener("click", lerBoleto);
    $("form-boleto").addEventListener("submit", cadastrarBoleto);

    if ($("btn-pacote-contador")) {
      $("btn-pacote-contador").addEventListener("click", function () {
        var box = $("aviso-pacote-contador");
        var total = (E.vendas || []).length;
        box.textContent = "Pacote do Contador pronto (simulação): " + total + " nota(s) XML + relatório mensal em um único ZIP. No sistema instalado, baixa direto no PC mesmo sem internet.";
        box.hidden = false;
      });
    }

    $("btn-falar").addEventListener("click", function () {
      falar($("radio-texto").value.trim() || AVISOS[0]);
    });
    $("btn-parar").addEventListener("click", function () {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      $("radio-status").textContent = "Pronto para falar.";
    });
    if ("speechSynthesis" in window) {
      preencherVozes();
      window.speechSynthesis.addEventListener("voiceschanged", preencherVozes);
    } else {
      preencherVozes();
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    E = carregar();
    garantirConfig();
    preencherFormas();
    ligarEventos();
    ligarConfig();
    ligarP4();
    ligarExtras();
    var inicial = (window.location.hash || "").replace("#", "");
    var validas = ["pdv", "fiados", "dashboard", "pet", "entrada", "financeiro", "nfce", "som", "celular", "cadastro", "config", "agenda", "tutores", "automacoes"];
    mostrarTela(validas.indexOf(inicial) >= 0 ? inicial : "pdv");
    ligarCadastro();
    ligarTour();
    if (inicial === "abrir-saco") {
      prepararDialogoSaco();
      abrirDialogo($("dialogo-saco"));
    }
  });
})();
