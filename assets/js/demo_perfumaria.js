/* Demonstração interativa do Fluxo Perfumaria & Cosméticos (CSP estrita, offline, 100% em centavos). */
(function () {
  "use strict";

  var STORAGE_KEY = "fluxo_demo_perfumaria_v1";
  var TOUR_PASSOS = [
    {
      titulo: "Balcão em Grade Visual + Variações",
      texto: "Filtre por Marca, Público ou Tipo, clique em 'Perfume Essência Real' para escolher 50ml ou 100ml (EAN e estoque próprios), ou alterne para o Modo Caixa Rápido.",
      tela: "pdv"
    },
    {
      titulo: "Kit Presente + Vale-Troca sem preço",
      texto: "Adicione um Kit Presente (baixa automática dos componentes), marque 'Vai para presente?' e finalize para gerar o Vale-Troca 80mm sem exibir valores pagos.",
      tela: "pdv"
    },
    {
      titulo: "Vale-Presente & Fidelidade 1 clique",
      texto: "Selecione uma cliente fiel para resgatar 100 pontos (-R$ 15,00) e aplique o Vale-Presente VP-2026-0100 abatendo saldo direto no balcão.",
      tela: "pdv"
    },
    {
      titulo: "Encomendas de Revista & Revista Digital",
      texto: "Acompanhe encomendas de catálogo marcando 'Chegou na loja' e gere a prévia do encarte e lista de WhatsApp em Revista & Catálogo (R$ 0,00).",
      tela: "encomendas"
    },
    {
      titulo: "Plano Único Completo — R$ 49,99/mês",
      texto: "R$ 49,99/mês com tudo liberado, 3 dias grátis sem cartão no Windows, Caixa reserva na rede da loja, sem internet e Controle Remoto do Dono no celular.",
      tela: "pdv",
      final: true
    }
  ];

  var PRODUTOS_BASE = [
    {
      id: "pf-essencia",
      codigo: "PF101",
      nome: "Perfume Essência Real",
      marca: "Essência Real",
      publico: "Feminino",
      tipo: "Perfume",
      img: "perfume_floral.svg",
      variacoes: [
        { id: "pf-essencia-50", rotulo: "50ml Deo Parfum", ean: "7892000101050", preco: 13990, estoque: 14 },
        { id: "pf-essencia-100", rotulo: "100ml Deo Parfum", ean: "7892000101100", preco: 19990, estoque: 9 }
      ]
    },
    {
      id: "pf-amadeirado",
      codigo: "PF102",
      nome: "Deo Parfum Amadeirado Noir",
      marca: "Boticário",
      publico: "Masculino",
      tipo: "Perfume",
      img: "perfume_amadeirado.svg",
      variacoes: [
        { id: "pf-amadeirado-50", rotulo: "50ml", ean: "7892000102050", preco: 14990, estoque: 12 },
        { id: "pf-amadeirado-100", rotulo: "100ml", ean: "7892000102100", preco: 21990, estoque: 7 }
      ]
    },
    {
      id: "pf-intenso",
      codigo: "PF103",
      nome: "Elixir Âmbar Intenso",
      marca: "Importados",
      publico: "Unissex",
      tipo: "Perfume",
      img: "perfume_intenso.svg",
      ean: "7892000103001",
      preco: 24990,
      estoque: 6
    },
    {
      id: "pf-colonia",
      codigo: "PF104",
      nome: "Colônia Brisa Fresca 150ml",
      marca: "Natura",
      publico: "Unissex",
      tipo: "Perfume",
      img: "colonia_fresca.svg",
      ean: "7892000104008",
      preco: 8990,
      estoque: 18
    },
    {
      id: "pf-splash",
      codigo: "PF105",
      nome: "Body Splash Pétalas 200ml",
      marca: "Boticário",
      publico: "Feminino",
      tipo: "Perfume",
      img: "body_splash.svg",
      ean: "7892000105005",
      preco: 6490,
      estoque: 22
    },
    {
      id: "pf-hid-macadamia",
      codigo: "PF201",
      nome: "Hidratante Macadâmia 400ml",
      marca: "Natura",
      publico: "Feminino",
      tipo: "Hidratante",
      img: "hidratante_macadamia.svg",
      ean: "7892000201008",
      preco: 5990,
      estoque: 25
    },
    {
      id: "pf-hid-ameixa",
      codigo: "PF202",
      nome: "Loção Ameixa Dourada 400ml",
      marca: "Boticário",
      publico: "Feminino",
      tipo: "Hidratante",
      img: "hidratante_ameixa.svg",
      ean: "7892000202005",
      preco: 6990,
      estoque: 19
    },
    {
      id: "pf-creme-maos",
      codigo: "PF203",
      nome: "Creme para Mãos Karité 75g",
      marca: "Eudora",
      publico: "Unissex",
      tipo: "Hidratante",
      img: "creme_maos.svg",
      ean: "7892000203002",
      preco: 3490,
      estoque: 30
    },
    {
      id: "pf-batom",
      codigo: "PF301",
      nome: "Batom Matte Veludo",
      marca: "Eudora",
      publico: "Feminino",
      tipo: "Maquiagem",
      img: "batom_matte.svg",
      variacoes: [
        { id: "pf-batom-rubi", rotulo: "Cor Rubi Intenso", ean: "7892000301012", preco: 4290, estoque: 15 },
        { id: "pf-batom-nude", rotulo: "Cor Nude Rosé", ean: "7892000301029", preco: 4290, estoque: 18 }
      ]
    },
    {
      id: "pf-base",
      codigo: "PF302",
      nome: "Base Líquida Efeito Seda",
      marca: "Eudora",
      publico: "Feminino",
      tipo: "Maquiagem",
      img: "base_liquida.svg",
      variacoes: [
        { id: "pf-base-clara", rotulo: "Tom Claro 02", ean: "7892000302019", preco: 6990, estoque: 10 },
        { id: "pf-base-media", rotulo: "Tom Médio 04", ean: "7892000302026", preco: 6990, estoque: 12 }
      ]
    },
    {
      id: "pf-rimel",
      codigo: "PF303",
      nome: "Máscara de Cílios Volume",
      marca: "Natura",
      publico: "Feminino",
      tipo: "Maquiagem",
      img: "mascara_cilios.svg",
      ean: "7892000303009",
      preco: 4990,
      estoque: 20
    },
    {
      id: "pf-paleta",
      codigo: "PF304",
      nome: "Paleta de Sombras Rosé 6 Cores",
      marca: "Essência Real",
      publico: "Feminino",
      tipo: "Maquiagem",
      img: "paleta_sombras.svg",
      ean: "7892000304006",
      preco: 8490,
      estoque: 11
    },
    {
      id: "pf-oleo",
      codigo: "PF401",
      nome: "Óleo Capilar Reparador 100ml",
      marca: "Importados",
      publico: "Unissex",
      tipo: "Cabelos",
      img: "oleo_capilar.svg",
      ean: "7892000401002",
      preco: 8990,
      estoque: 14
    },
    {
      id: "pf-mascara-cap",
      codigo: "PF402",
      nome: "Máscara Nutritiva 250g",
      marca: "Eudora",
      publico: "Unissex",
      tipo: "Cabelos",
      img: "mascara_capilar.svg",
      ean: "7892000402009",
      preco: 5490,
      estoque: 16
    },
    {
      id: "pf-kit-luxo",
      codigo: "KIT01",
      nome: "Kit Presente Essência & Hidratação",
      marca: "Essência Real",
      publico: "Feminino",
      tipo: "Kit Presente",
      img: "kit_presente_luxo.svg",
      ean: "7892000901007",
      preco: 18490,
      estoque: 9,
      ehKit: true,
      componentes: [
        { id: "pf-essencia", varId: "pf-essencia-50", qtd: 1, nome: "Perfume Essência Real 50ml" },
        { id: "pf-hid-macadamia", varId: null, qtd: 1, nome: "Hidratante Macadâmia 400ml" },
        { id: "pf-sacola", varId: null, qtd: 1, nome: "Sacola Presente Dourada" }
      ]
    },
    {
      id: "pf-kit-auto",
      codigo: "KIT02",
      nome: "Kit Autocuidado Ameixa",
      marca: "Boticário",
      publico: "Feminino",
      tipo: "Kit Presente",
      img: "kit_autocuidado.svg",
      ean: "7892000902004",
      preco: 11990,
      estoque: 12,
      ehKit: true,
      componentes: [
        { id: "pf-splash", varId: null, qtd: 1, nome: "Body Splash Pétalas 200ml" },
        { id: "pf-hid-ameixa", varId: null, qtd: 1, nome: "Loção Ameixa Dourada 400ml" },
        { id: "pf-sacola", varId: null, qtd: 1, nome: "Sacola Presente Dourada" }
      ]
    },
    {
      id: "pf-sacola",
      codigo: "PF501",
      nome: "Sacola Presente Dourada Especial",
      marca: "Essência Real",
      publico: "Unissex",
      tipo: "Embalagem",
      img: "sacola_presente.svg",
      ean: "7892000501009",
      preco: 790,
      estoque: 50
    },
    {
      id: "pf-vale-prod",
      codigo: "PF502",
      nome: "Cartão Vale-Presente R$ 100,00",
      marca: "Essência Real",
      publico: "Unissex",
      tipo: "Presente",
      img: "vale_presente.svg",
      ean: "7892000502006",
      preco: 10000,
      estoque: 99
    }
  ];

  var CLIENTES_BASE = [
    { id: "balcao", nome: "Cliente de Balcão (sem cadastro)", pontos: 0, perfil: "-", aniversario: "-" },
    { id: "cl-1", nome: "Mariana Costa", pontos: 140, perfil: "Floral Frutado", aniversario: "Hoje (16/12)" },
    { id: "cl-2", nome: "Beatriz Almeida", pontos: 220, perfil: "Amadeirado Suave", aniversario: "21/12" },
    { id: "cl-3", nome: "Fernanda Souza", pontos: 65, perfil: "Doce / Baunilha", aniversario: "04/01" }
  ];

  var VALES_BASE = [
    { codigo: "VP-2026-0100", beneficiario: "Presente Dia Especial", saldo: 10000, ativo: true },
    { codigo: "VP-2026-0050", beneficiario: "Mariana Costa", saldo: 5000, ativo: true }
  ];

  var ENCOMENDAS_BASE = [
    { id: "ENC-101", cliente: "Mariana Costa", produto: "Kit Natal Floral (Revista Ciclo 18)", sinal: 5000, saldo: 11990, status: "Aguardando pedido" },
    { id: "ENC-102", cliente: "Beatriz Almeida", produto: "Perfume Essência Real 100ml", sinal: 8000, saldo: 11990, status: "Aguardando pedido" },
    { id: "ENC-103", cliente: "Fernanda Souza", produto: "Paleta de Sombras Rosé", sinal: 3000, saldo: 5490, status: "Chegou na loja" }
  ];

  var RECOMPRA_BASE = [
    { cliente: "Mariana Costa", item: "Perfume Essência Real 50ml", dias: "Comprou há 75 dias — hora de oferecer reposição" },
    { cliente: "Beatriz Almeida", item: "Hidratante Macadâmia 400ml", dias: "Comprou há 48 dias — cliente costuma recomprar a cada 45 dias" }
  ];

  function estadoInicial() {
    return {
      modo: "grade",
      produtos: JSON.parse(JSON.stringify(PRODUTOS_BASE)),
      clientes: JSON.parse(JSON.stringify(CLIENTES_BASE)),
      vales: JSON.parse(JSON.stringify(VALES_BASE)),
      encomendas: JSON.parse(JSON.stringify(ENCOMENDAS_BASE)),
      carrinho: [],
      clienteId: "cl-1",
      pontosResgatados: false,
      valeAplicado: null,
      tourPasso: 0,
      tourAtivo: false,
      tourDispensado: false,
      revistaSelecionados: ["pf-essencia", "pf-kit-luxo", "pf-batom", "pf-hid-macadamia"]
    };
  }

  var estado = carregarEstado();

  function carregarEstado() {
    try {
      var bruto = window.sessionStorage.getItem(STORAGE_KEY);
      if (bruto) {
        var parsed = JSON.parse(bruto);
        if (parsed && Array.isArray(parsed.produtos)) {
          return parsed;
        }
      }
    } catch (_e) {
      /* sessionStorage indisponível */
    }
    return estadoInicial();
  }

  function salvarEstado() {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(estado));
    } catch (_e) {
      /* ignora */
    }
  }

  function $(id) {
    return document.getElementById(id);
  }

  function el(tag, classe, texto) {
    var e = document.createElement(tag);
    if (classe) {
      e.className = classe;
    }
    if (texto !== undefined && texto !== null) {
      e.textContent = String(texto);
    }
    return e;
  }

  function limpar(no) {
    while (no.firstChild) {
      no.removeChild(no.firstChild);
    }
  }

  function fmt(centavos) {
    var c = Math.max(0, Math.round(Number(centavos) || 0));
    var reais = Math.floor(c / 100);
    var resto = c % 100;
    return "R$ " + String(reais).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "," + (resto < 10 ? "0" + resto : String(resto));
  }

  function mostrarTela(tela) {
    var botoes = document.querySelectorAll("[data-tela]");
    for (var i = 0; i < botoes.length; i += 1) {
      var ativo = botoes[i].getAttribute("data-tela") === tela;
      botoes[i].classList.toggle("active", ativo);
    }
    var paineis = document.querySelectorAll("[data-painel]");
    for (var j = 0; j < paineis.length; j += 1) {
      paineis[j].hidden = paineis[j].getAttribute("data-painel") !== tela;
    }
  }

  function popularFiltros() {
    var marcas = {};
    var publicos = {};
    var tipos = {};
    estado.produtos.forEach(function (p) {
      marcas[p.marca] = true;
      publicos[p.publico] = true;
      tipos[p.tipo] = true;
    });
    function preencher(selectId, mapa, padrao) {
      var sel = $(selectId);
      limpar(sel);
      var opt0 = el("option", "", padrao);
      opt0.value = "";
      sel.appendChild(opt0);
      Object.keys(mapa).sort().forEach(function (k) {
        var o = el("option", "", k);
        o.value = k;
        sel.appendChild(o);
      });
    }
    preencher("filtro-marca", marcas, "Todas as marcas");
    preencher("filtro-publico", publicos, "Público");
    preencher("filtro-tipo", tipos, "Todos os tipos");
  }

  function produtosFiltrados() {
    var q = String($("pdv-busca").value || "").trim().toLowerCase();
    var m = $("filtro-marca").value;
    var pub = $("filtro-publico").value;
    var tp = $("filtro-tipo").value;
    return estado.produtos.filter(function (p) {
      if (m && p.marca !== m) {
        return false;
      }
      if (pub && p.publico !== pub) {
        return false;
      }
      if (tp && p.tipo !== tp) {
        return false;
      }
      if (!q) {
        return true;
      }
      var hay = (p.nome + " " + p.codigo + " " + p.marca + " " + (p.ean || "")).toLowerCase();
      if (hay.indexOf(q) >= 0) {
        return true;
      }
      if (p.variacoes) {
        return p.variacoes.some(function (v) {
          return (v.rotulo + " " + v.ean).toLowerCase().indexOf(q) >= 0;
        });
      }
      return false;
    });
  }

  function estoqueProduto(p) {
    if (p.variacoes) {
      return p.variacoes.reduce(function (acc, v) { return acc + v.estoque; }, 0);
    }
    return p.estoque;
  }

  function precoExibicao(p) {
    if (p.variacoes && p.variacoes.length) {
      return p.variacoes[0].preco;
    }
    return p.preco;
  }

  function adicionarAoCarrinho(produto, variacao) {
    var itemId = variacao ? variacao.id : produto.id;
    var rotulo = variacao ? (produto.nome + " (" + variacao.rotulo + ")") : produto.nome;
    var preco = variacao ? variacao.preco : produto.preco;
    var existente = null;
    for (var i = 0; i < estado.carrinho.length; i += 1) {
      if (estado.carrinho[i].itemId === itemId) {
        existente = estado.carrinho[i];
        break;
      }
    }
    if (existente) {
      existente.qtd += 1;
    } else {
      estado.carrinho.push({
        itemId: itemId,
        produtoId: produto.id,
        varId: variacao ? variacao.id : null,
        nome: rotulo,
        preco: preco,
        qtd: 1,
        ehKit: Boolean(produto.ehKit)
      });
    }
    $("pdv-alerta").hidden = true;
    salvarEstado();
    renderizarCupom();
  }

  function abrirModalVariacoes(produto) {
    $("modal-var-titulo").textContent = produto.nome;
    $("modal-var-sub").textContent = "Marca: " + produto.marca + " · Selecione a variação (EAN, preço e estoque próprios):";
    var lista = $("modal-var-opcoes");
    limpar(lista);
    produto.variacoes.forEach(function (v) {
      var btn = el("button", "btn btn-outline-dark text-start d-flex justify-content-between align-items-center");
      btn.type = "button";
      var esq = el("div");
      esq.appendChild(el("div", "fw-semibold", v.rotulo));
      esq.appendChild(el("div", "small text-secondary", "EAN " + v.ean + " · Estoque: " + v.estoque + " un"));
      var dir = el("span", "fw-bold text-danger", fmt(v.preco));
      btn.appendChild(esq);
      btn.appendChild(dir);
      btn.addEventListener("click", function () {
        $("modal-variacoes").hidden = true;
        adicionarAoCarrinho(produto, v);
      });
      lista.appendChild(btn);
    });
    $("modal-variacoes").hidden = false;
  }

  function clicarProduto(produto) {
    if (produto.variacoes && produto.variacoes.length) {
      abrirModalVariacoes(produto);
      return;
    }
    adicionarAoCarrinho(produto, null);
  }

  function renderizarCatalogoPdv() {
    var lista = produtosFiltrados();
    var grade = $("pdv-grade-lista");
    var rapido = $("pdv-rapido-lista");
    var tbody = $("pdv-rapido-tbody");
    var ehGrade = estado.modo === "grade";

    grade.hidden = !ehGrade;
    rapido.hidden = ehGrade;
    $("btn-modo-grade").classList.toggle("active", ehGrade);
    $("btn-modo-grade").setAttribute("aria-pressed", ehGrade ? "true" : "false");
    $("btn-modo-rapido").classList.toggle("active", !ehGrade);
    $("btn-modo-rapido").setAttribute("aria-pressed", !ehGrade ? "true" : "false");
    $("pdv-modo-badge").textContent = ehGrade ? "Caixa #1 · Modo Grade Visual" : "Caixa #1 · Modo Caixa Rápido";

    limpar(grade);
    limpar(tbody);

    if (!lista.length) {
      grade.appendChild(el("p", "text-secondary small mb-0", "Nenhum produto encontrado para o filtro selecionado."));
      return;
    }

    lista.forEach(function (p) {
      var card = el("button", "pf-card-produto");
      card.type = "button";
      card.setAttribute("data-produto-id", p.id);

      var topo = el("div", "pf-card-topo");
      var img = el("img");
      img.src = "../../assets/img/perfumaria/" + p.img;
      img.alt = "";
      img.width = 44;
      img.height = 44;
      var info = el("div");
      info.appendChild(el("div", "pf-card-nome", p.nome));
      info.appendChild(el("div", "pf-card-meta", p.marca + " · Est. " + estoqueProduto(p)));
      topo.appendChild(img);
      topo.appendChild(info);
      card.appendChild(topo);

      if (p.variacoes) {
        card.appendChild(el("span", "pf-tag-var", p.variacoes.length + " variações"));
      } else if (p.ehKit) {
        card.appendChild(el("span", "pf-tag-kit", "Kit · baixa automática"));
      }

      var rodape = el("div", "pf-card-rodape");
      rodape.appendChild(el("span", "pf-card-preco", (p.variacoes ? "A partir de " : "") + fmt(precoExibicao(p))));
      rodape.appendChild(el("span", "small fw-semibold text-secondary", p.variacoes ? "Escolher" : "+ Add"));
      card.appendChild(rodape);
      card.addEventListener("click", function () { clicarProduto(p); });
      grade.appendChild(card);

      var tr = el("tr");
      tr.appendChild(el("td", "font-monospace small", p.codigo));
      tr.appendChild(el("td", "fw-semibold", p.nome));
      tr.appendChild(el("td", "small text-secondary", p.marca));
      tr.appendChild(el("td", "text-end fw-bold", fmt(precoExibicao(p))));
      var tdAcao = el("td", "text-end");
      var btnAdd = el("button", "btn btn-sm pf-btn-vinho", p.variacoes ? "Variações" : "+ Lançar");
      btnAdd.type = "button";
      btnAdd.addEventListener("click", function () { clicarProduto(p); });
      tdAcao.appendChild(btnAdd);
      tr.appendChild(tdAcao);
      tbody.appendChild(tr);
    });
  }

  function obterClienteAtual() {
    for (var i = 0; i < estado.clientes.length; i += 1) {
      if (estado.clientes[i].id === estado.clienteId) {
        return estado.clientes[i];
      }
    }
    return estado.clientes[0];
  }

  function calcularTotais() {
    var bruto = estado.carrinho.reduce(function (acc, it) { return acc + (it.preco * it.qtd); }, 0);
    var descFidelidade = estado.pontosResgatados ? Math.min(1500, bruto) : 0;
    var aposFid = Math.max(0, bruto - descFidelidade);
    var descVale = estado.valeAplicado ? Math.min(estado.valeAplicado.saldo, aposFid) : 0;
    var liquido = Math.max(0, aposFid - descVale);
    return {
      bruto: bruto,
      descFidelidade: descFidelidade,
      descVale: descVale,
      liquido: liquido
    };
  }

  function renderizarClientesSelect() {
    var sel = $("pdv-cliente");
    limpar(sel);
    estado.clientes.forEach(function (c) {
      var o = el("option", "", c.nome + (c.pontos ? " (" + c.pontos + " pts)" : ""));
      o.value = c.id;
      sel.appendChild(o);
    });
    sel.value = estado.clienteId;
  }

  function renderizarCupom() {
    var lista = $("pdv-itens-lista");
    limpar(lista);
    var totalItens = estado.carrinho.reduce(function (acc, it) { return acc + it.qtd; }, 0);
    $("cupom-contagem").textContent = totalItens + (totalItens === 1 ? " item" : " itens");

    if (!estado.carrinho.length) {
      lista.appendChild(el("div", "list-group-item px-0 text-secondary", "Clique em um perfume, kit ou maquiagem ao lado para iniciar a venda."));
    } else {
      estado.carrinho.forEach(function (it, idx) {
        var row = el("div", "list-group-item px-0 d-flex justify-content-between align-items-center gap-2");
        var esq = el("div");
        esq.appendChild(el("div", "fw-semibold", it.qtd + "x " + it.nome));
        if (it.ehKit) {
          esq.appendChild(el("div", "small text-warning-emphasis", "Kit Presente · baixa automática nos componentes"));
        }
        var dir = el("div", "d-flex align-items-center gap-2");
        dir.appendChild(el("span", "fw-bold", fmt(it.preco * it.qtd)));
        var btnRm = el("button", "btn btn-sm btn-outline-danger py-0 px-2", "×");
        btnRm.type = "button";
        btnRm.setAttribute("aria-label", "Remover item");
        btnRm.addEventListener("click", function () {
          estado.carrinho.splice(idx, 1);
          salvarEstado();
          renderizarCupom();
        });
        dir.appendChild(btnRm);
        row.appendChild(esq);
        row.appendChild(dir);
        lista.appendChild(row);
      });
    }

    var tot = calcularTotais();
    $("pdv-total-valor").textContent = fmt(tot.liquido);

    var descPartes = [];
    if (tot.descFidelidade > 0) {
      descPartes.push("Fidelidade -" + fmt(tot.descFidelidade));
    }
    if (tot.descVale > 0) {
      descPartes.push("Vale -" + fmt(tot.descVale));
    }
    $("pdv-desconto-resumo").textContent = descPartes.length ? descPartes.join(" · ") : "Sem descontos";

    var cl = obterClienteAtual();
    $("pdv-fidelidade-resumo").textContent = cl.id === "balcao" ? "Cliente balcão" : (cl.nome + " · " + cl.pontos + " pts");
    var btnPts = $("btn-resgatar-pontos");
    btnPts.disabled = cl.pontos < 100 || estado.pontosResgatados;
    btnPts.textContent = estado.pontosResgatados ? "100 pts resgatados (-R$ 15,00)" : "Resgatar 100 pts (-R$ 15,00)";
  }

  function baixarEstoqueItem(item) {
    var prod = null;
    for (var i = 0; i < estado.produtos.length; i += 1) {
      if (estado.produtos[i].id === item.produtoId) {
        prod = estado.produtos[i];
        break;
      }
    }
    if (!prod) {
      return;
    }
    if (prod.ehKit && prod.componentes) {
      prod.estoque = Math.max(0, prod.estoque - item.qtd);
      prod.componentes.forEach(function (comp) {
        estado.produtos.forEach(function (alvo) {
          if (alvo.id !== comp.id) {
            return;
          }
          if (comp.varId && alvo.variacoes) {
            alvo.variacoes.forEach(function (v) {
              if (v.id === comp.varId) {
                v.estoque = Math.max(0, v.estoque - (comp.qtd * item.qtd));
              }
            });
          } else {
            alvo.estoque = Math.max(0, alvo.estoque - (comp.qtd * item.qtd));
          }
        });
      });
      return;
    }
    if (item.varId && prod.variacoes) {
      prod.variacoes.forEach(function (v) {
        if (v.id === item.varId) {
          v.estoque = Math.max(0, v.estoque - item.qtd);
        }
      });
    } else {
      prod.estoque = Math.max(0, prod.estoque - item.qtd);
    }
  }

  function abrirModalCupom(venda) {
    var normal = [
      "ESSÊNCIA REAL PERFUMARIA & COSMÉTICOS",
      "COMPROVANTE DE VENDA (80mm)",
      "----------------------------------------",
      "Vendedora: " + venda.vendedora + " · Pagamento: " + venda.pagamento,
      venda.entrega ? "Entrega em casa: SIM" : "Retirada no balcão",
      "----------------------------------------"
    ];
    venda.itens.forEach(function (it) {
      normal.push(it.qtd + "x " + it.nome + " ... " + fmt(it.preco * it.qtd));
    });
    normal.push("----------------------------------------");
    if (venda.descFidelidade > 0) {
      normal.push("Desconto Fidelidade: -" + fmt(venda.descFidelidade));
    }
    if (venda.descVale > 0) {
      normal.push("Abatimento Vale-Presente: -" + fmt(venda.descVale));
    }
    normal.push("TOTAL PAGO: " + fmt(venda.liquido));
    normal.push("Obrigado pela preferência!");

    var textoNormal = normal.join("\n");
    var textoValeTroca = [
      "ESSÊNCIA REAL PERFUMARIA & COSMÉTICOS",
      "*** VALE-TROCA PRESENTE (SEM PREÇO) ***",
      "----------------------------------------",
      "Venda #" + venda.numero + " · Prazo de troca: 30 dias",
      "Apresente este comprovante com o produto lacrado.",
      "----------------------------------------",
      venda.itens.map(function (it) { return it.qtd + "x " + it.nome; }).join("\n"),
      "----------------------------------------",
      "Valores ocultos por opção de presente.",
      "Felicidades!"
    ].join("\n");

    var pre = $("modal-cupom-conteudo");
    var btnNormal = $("btn-ver-cupom-normal");
    var btnTroca = $("btn-ver-vale-troca");

    btnTroca.hidden = !venda.paraPresente;
    pre.textContent = venda.paraPresente ? textoValeTroca : textoNormal;
    btnNormal.classList.toggle("active", !venda.paraPresente);
    btnTroca.classList.toggle("active", venda.paraPresente);

    btnNormal.onclick = function () {
      pre.textContent = textoNormal;
      btnNormal.classList.add("active");
      btnTroca.classList.remove("active");
    };
    btnTroca.onclick = function () {
      pre.textContent = textoValeTroca;
      btnTroca.classList.add("active");
      btnNormal.classList.remove("active");
    };
    $("modal-cupom").hidden = false;
  }

  function finalizarVenda() {
    if (!estado.carrinho.length) {
      var al = $("pdv-alerta");
      al.className = "alert alert-warning py-2 px-3 small mb-0";
      al.textContent = "Adicione ao menos 1 produto ou kit antes de finalizar.";
      al.hidden = false;
      return;
    }
    var tot = calcularTotais();
    var paraPresente = $("chk-presente").checked;
    var entrega = $("chk-entrega").checked;
    var pagamento = $("pdv-pagamento").value;
    var vendedora = $("pdv-vendedora").value;

    estado.carrinho.forEach(baixarEstoqueItem);

    var cl = obterClienteAtual();
    if (cl.id !== "balcao") {
      if (estado.pontosResgatados) {
        cl.pontos = Math.max(0, cl.pontos - 100);
      }
      cl.pontos += Math.max(1, Math.floor(tot.liquido / 1000));
    }

    if (estado.valeAplicado && tot.descVale > 0) {
      estado.vales.forEach(function (v) {
        if (v.codigo === estado.valeAplicado.codigo) {
          v.saldo = Math.max(0, v.saldo - tot.descVale);
          if (v.saldo === 0) {
            v.ativo = false;
          }
        }
      });
    }

    var venda = {
      numero: Math.floor(1000 + Math.random() * 8999),
      itens: JSON.parse(JSON.stringify(estado.carrinho)),
      paraPresente: paraPresente,
      entrega: entrega,
      pagamento: pagamento,
      vendedora: vendedora,
      descFidelidade: tot.descFidelidade,
      descVale: tot.descVale,
      liquido: tot.liquido
    };

    estado.carrinho = [];
    estado.pontosResgatados = false;
    estado.valeAplicado = null;
    $("chk-presente").checked = false;
    $("chk-entrega").checked = false;
    $("pdv-vale-codigo").value = "";
    $("pdv-vale-status").textContent = "Venda concluída. Estoque de kits e componentes atualizado.";

    salvarEstado();
    /* Cada redesenho é isolado: se um deles falhar, os outros e o recibo continuam funcionando e a tela nunca fica presa. */
    [renderizarCatalogoPdv, renderizarClientesSelect, renderizarCupom, renderizarKitsEVales, renderizarFidelidade].forEach(function (desenhar) {
      try {
        desenhar();
      } catch (erro) {
        if (window.console && console.error) { console.error("Demo: falha ao atualizar a tela após a venda", erro); }
      }
    });

    var alerta = $("pdv-alerta");
    alerta.className = "alert alert-success py-2 px-3 small mb-0";
    alerta.textContent = "Venda #" + venda.numero + " finalizada (" + fmt(venda.liquido) + ")" + (paraPresente ? " com Vale-Troca 80mm sem preço!" : "!");
    alerta.hidden = false;
    abrirModalCupom(venda);
  }

  /* Fecha qualquer janela da demo e devolve o foco ao Balcão: nada fica por cima da tela depois do recibo. */
  function fecharJanelasDaDemo() {
    ["modal-cupom", "modal-variacoes"].forEach(function (id) {
      var m = $(id);
      if (m) { m.hidden = true; }
    });
    var voltar = $("btn-finalizar-venda");
    if (voltar && typeof voltar.focus === "function") { voltar.focus({ preventScroll: true }); }
  }

  function renderizarKitsEVales() {
    var kitsBox = $("kits-lista");
    limpar(kitsBox);
    estado.produtos.filter(function (p) { return p.ehKit; }).forEach(function (k) {
      var card = el("div", "border rounded p-2 bg-light");
      card.appendChild(el("div", "fw-bold", k.nome + " — " + fmt(k.preco) + " (Estoque kit: " + k.estoque + ")"));
      var ul = el("ul", "small mb-1 mt-1");
      k.componentes.forEach(function (c) {
        var estComp = 0;
        estado.produtos.forEach(function (p) {
          if (p.id === compId(c)) {
            estComp = c.varId && p.variacoes
              ? (p.variacoes.find(function (v) { return v.id === c.varId; }) || { estoque: 0 }).estoque
              : p.estoque;
          }
        });
        ul.appendChild(el("li", "", c.qtd + "x " + c.nome + " (estoque atual: " + estComp + ")"));
      });
      card.appendChild(ul);
      kitsBox.appendChild(card);
    });

    function compId(c) { return c.id; }

    var tbody = $("vales-tbody");
    limpar(tbody);
    estado.vales.forEach(function (v) {
      var tr = el("tr");
      tr.appendChild(el("td", "font-monospace fw-semibold", v.codigo));
      tr.appendChild(el("td", "", v.beneficiario));
      tr.appendChild(el("td", "text-end fw-bold", fmt(v.saldo)));
      tr.appendChild(el("td", "", v.ativo && v.saldo > 0 ? "Ativo" : "Saldo zerado"));
      tbody.appendChild(tr);
    });
  }

  function renderizarFidelidade() {
    var tbody = $("fidelidade-tbody");
    limpar(tbody);
    estado.clientes.filter(function (c) { return c.id !== "balcao"; }).forEach(function (c) {
      var tr = el("tr");
      tr.appendChild(el("td", "fw-semibold", c.nome));
      tr.appendChild(el("td", "small", c.perfil));
      tr.appendChild(el("td", "text-end fw-bold", String(c.pontos)));
      tr.appendChild(el("td", "small", c.aniversario));
      var td = el("td", "text-end");
      var btn = el("button", "btn btn-sm btn-outline-success", "WhatsApp (wa.me)");
      btn.type = "button";
      btn.addEventListener("click", function () {
        var al = $("fidelidade-wa-alerta");
        al.textContent = "Prévia WhatsApp pronta para " + c.nome + ": 'Olá " + c.nome + ", você tem " + c.pontos + " pontos na Essência Real Perfumaria!'";
        al.hidden = false;
      });
      td.appendChild(btn);
      tr.appendChild(td);
      tbody.appendChild(tr);
    });

    var recBox = $("recompra-lista");
    limpar(recBox);
    RECOMPRA_BASE.forEach(function (r) {
      var card = el("div", "border rounded p-2 bg-light");
      card.appendChild(el("div", "fw-semibold", r.cliente + " · " + r.item));
      card.appendChild(el("div", "text-secondary", r.dias));
      recBox.appendChild(card);
    });
  }

  function renderizarEncomendas() {
    var tbody = $("encomendas-tbody");
    limpar(tbody);
    estado.encomendas.forEach(function (enc) {
      var tr = el("tr");
      tr.appendChild(el("td", "font-monospace small", enc.id));
      tr.appendChild(el("td", "fw-semibold", enc.cliente));
      tr.appendChild(el("td", "small", enc.produto));
      tr.appendChild(el("td", "text-end", fmt(enc.sinal)));
      tr.appendChild(el("td", "text-end fw-bold", fmt(enc.saldo)));
      tr.appendChild(el("td", "", enc.status));
      var td = el("td", "text-end");
      if (enc.status !== "Chegou na loja") {
        var btn = el("button", "btn btn-sm pf-btn-vinho", "Chegou na loja");
        btn.type = "button";
        btn.addEventListener("click", function () {
          enc.status = "Chegou na loja";
          salvarEstado();
          renderizarEncomendas();
          var al = $("encomendas-alerta");
          al.textContent = "Pedido " + enc.id + " marcado como 'Chegou na loja' — pronto para avisar " + enc.cliente + " pelo WhatsApp.";
          al.hidden = false;
        });
        td.appendChild(btn);
      } else {
        td.appendChild(el("span", "badge bg-success", "Pronto p/ retirada"));
      }
      tr.appendChild(td);
      tbody.appendChild(tr);
    });
  }

  function renderizarRevista() {
    var selBox = $("revista-selecao");
    limpar(selBox);
    estado.produtos.slice(0, 8).forEach(function (p) {
      var lbl = el("label", "pf-rev-item border rounded p-2 d-flex justify-content-between align-items-center gap-2 bg-white");
      var esq = el("span", "pf-rev-nome d-flex align-items-center gap-2");
      var chk = el("input", "form-check-input");
      chk.type = "checkbox";
      chk.checked = estado.revistaSelecionados.indexOf(p.id) >= 0;
      chk.addEventListener("change", function () {
        var i = estado.revistaSelecionados.indexOf(p.id);
        if (chk.checked && i < 0) {
          estado.revistaSelecionados.push(p.id);
        } else if (!chk.checked && i >= 0) {
          estado.revistaSelecionados.splice(i, 1);
        }
        salvarEstado();
        gerarPreviaRevista();
      });
      esq.appendChild(chk);
      esq.appendChild(el("span", "small fw-semibold", p.nome));
      lbl.appendChild(esq);
      lbl.appendChild(el("span", "pf-rev-preco small fw-bold", fmt(precoExibicao(p))));
      selBox.appendChild(lbl);
    });
    gerarPreviaRevista();
  }

  function gerarPreviaRevista() {
    var encarte = $("revista-encarte-previa");
    limpar(encarte);
    encarte.appendChild(el("h3", "h6 fw-bold text-danger mb-2", "Revista Digital Essência Real · Ofertas da Semana"));
    var selecionados = estado.produtos.filter(function (p) {
      return estado.revistaSelecionados.indexOf(p.id) >= 0;
    });
    var linhasWa = ["*Essência Real Perfumaria & Cosméticos — Ofertas da Semana*", ""];
    selecionados.forEach(function (p) {
      var linha = el("div", "d-flex justify-content-between small border-bottom py-1");
      linha.appendChild(el("span", "", p.nome));
      linha.appendChild(el("strong", "", fmt(precoExibicao(p))));
      encarte.appendChild(linha);
      linhasWa.push("• " + p.nome + " — " + fmt(precoExibicao(p)));
    });
    linhasWa.push("", "Peça pelo WhatsApp ou retire na loja!");
    $("revista-texto-wa").value = linhasWa.join("\n");
  }

  function atualizarTour() {
    var convite = $("tour-convite");
    var ativo = $("tour-ativo");
    if (estado.tourAtivo) {
      convite.hidden = true;
      ativo.hidden = false;
      var passo = TOUR_PASSOS[estado.tourPasso] || TOUR_PASSOS[0];
      $("tour-passo-badge").textContent = "Passo " + (estado.tourPasso + 1) + " de " + TOUR_PASSOS.length;
      $("tour-passo-titulo").textContent = passo.titulo;
      $("tour-passo-texto").textContent = passo.texto;
      $("tour-anterior").disabled = estado.tourPasso === 0;
      $("tour-proximo").hidden = Boolean(passo.final);
      $("tour-cta-assinar").hidden = !passo.final;
      mostrarTela(passo.tela);
    } else {
      ativo.hidden = true;
      convite.hidden = estado.tourDispensado;
    }
  }

  function ligarEventos() {
    document.querySelectorAll("[data-tela]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        mostrarTela(btn.getAttribute("data-tela"));
      });
    });

    $("btn-modo-grade").addEventListener("click", function () {
      estado.modo = "grade";
      salvarEstado();
      renderizarCatalogoPdv();
    });
    $("btn-modo-rapido").addEventListener("click", function () {
      estado.modo = "rapido";
      salvarEstado();
      renderizarCatalogoPdv();
    });

    ["pdv-busca", "filtro-marca", "filtro-publico", "filtro-tipo"].forEach(function (id) {
      $(id).addEventListener("input", renderizarCatalogoPdv);
      $(id).addEventListener("change", renderizarCatalogoPdv);
    });

    $("pdv-cliente").addEventListener("change", function () {
      estado.clienteId = $("pdv-cliente").value;
      estado.pontosResgatados = false;
      salvarEstado();
      renderizarCupom();
    });

    $("btn-resgatar-pontos").addEventListener("click", function () {
      var cl = obterClienteAtual();
      if (cl.pontos >= 100 && !estado.pontosResgatados) {
        estado.pontosResgatados = true;
        salvarEstado();
        renderizarCupom();
      }
    });

    $("btn-aplicar-vale").addEventListener("click", function () {
      var cod = String($("pdv-vale-codigo").value || "").trim().toUpperCase();
      var achado = null;
      estado.vales.forEach(function (v) {
        if (v.codigo === cod && v.ativo && v.saldo > 0) {
          achado = v;
        }
      });
      if (!achado) {
        $("pdv-vale-status").textContent = "Vale-Presente não encontrado ou com saldo zerado.";
        return;
      }
      estado.valeAplicado = { codigo: achado.codigo, saldo: achado.saldo };
      $("pdv-vale-status").textContent = "Vale " + achado.codigo + " aplicado (saldo disponível: " + fmt(achado.saldo) + ").";
      salvarEstado();
      renderizarCupom();
    });

    $("btn-finalizar-venda").addEventListener("click", finalizarVenda);
    $("btn-limpar-cupom").addEventListener("click", function () {
      estado.carrinho = [];
      estado.pontosResgatados = false;
      estado.valeAplicado = null;
      $("pdv-alerta").hidden = true;
      salvarEstado();
      renderizarCupom();
    });

    $("btn-emitir-vale").addEventListener("click", function () {
      var num = Math.floor(1000 + Math.random() * 8999);
      estado.vales.unshift({ codigo: "VP-2026-" + num, beneficiario: "Novo Vale Emitido", saldo: 8000, ativo: true });
      salvarEstado();
      renderizarKitsEVales();
    });

    $("btn-gerar-revista").addEventListener("click", gerarPreviaRevista);

    $("modal-var-fechar").addEventListener("click", function () { $("modal-variacoes").hidden = true; });
    $("modal-cupom-fechar").addEventListener("click", fecharJanelasDaDemo);
    $("modal-cupom-ok").addEventListener("click", fecharJanelasDaDemo);
    /* Clique no fundo escuro ou tecla Esc também fecham a janela (nunca deixa o fundo preso). */
    ["modal-cupom", "modal-variacoes"].forEach(function (id) {
      $(id).addEventListener("click", function (ev) { if (ev.target === $(id)) { fecharJanelasDaDemo(); } });
    });
    document.addEventListener("keydown", function (ev) { if (ev.key === "Escape") { fecharJanelasDaDemo(); } });

    $("btn-ver-tour").addEventListener("click", function () {
      estado.tourAtivo = true;
      estado.tourPasso = 0;
      salvarEstado();
      atualizarTour();
    });
    $("tour-iniciar").addEventListener("click", function () {
      estado.tourAtivo = true;
      estado.tourPasso = 0;
      salvarEstado();
      atualizarTour();
    });
    $("tour-pular").addEventListener("click", function () {
      estado.tourDispensado = true;
      estado.tourAtivo = false;
      salvarEstado();
      atualizarTour();
    });
    $("tour-fechar").addEventListener("click", function () {
      estado.tourAtivo = false;
      estado.tourDispensado = true;
      salvarEstado();
      atualizarTour();
    });
    $("tour-anterior").addEventListener("click", function () {
      estado.tourPasso = Math.max(0, estado.tourPasso - 1);
      salvarEstado();
      atualizarTour();
    });
    $("tour-proximo").addEventListener("click", function () {
      estado.tourPasso = Math.min(TOUR_PASSOS.length - 1, estado.tourPasso + 1);
      salvarEstado();
      atualizarTour();
    });

    $("btn-reiniciar").addEventListener("click", function () {
      estado = estadoInicial();
      salvarEstado();
      popularFiltros();
      renderizarCatalogoPdv();
      renderizarClientesSelect();
      renderizarCupom();
      renderizarKitsEVales();
      renderizarFidelidade();
      renderizarEncomendas();
      renderizarRevista();
      atualizarTour();
      mostrarTela("pdv");
    });

    var toggler = $("navbar-toggler");
    var navLinha = $("navbar-linha");
    if (toggler && navLinha) {
      toggler.addEventListener("click", function () {
        var aberto = navLinha.classList.toggle("show");
        toggler.setAttribute("aria-expanded", aberto ? "true" : "false");
      });
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    popularFiltros();
    renderizarCatalogoPdv();
    renderizarClientesSelect();
    renderizarCupom();
    renderizarKitsEVales();
    renderizarFidelidade();
    renderizarEncomendas();
    renderizarRevista();
    atualizarTour();
    ligarEventos();
  });
})();
