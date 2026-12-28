/* Guia /equipamentos/ v3: ficha educativa por item, 3 blocos por vertente, busca, lista de compras e camada progressiva
 * "Nunca Quebra": JSON local na hora + links vivos de GET /v1/publico/equipamentos (principal e reservas) + busca da loja.
 * 100% DOM seguro (createElement/textContent), zero inline, zero preço fixo, foto só local e allowlist HTTPS ML/Amazon.
 */
(function () {
  "use strict";

  var LOJAS = [
    {
      chave: "mercadolivre",
      nome: "Mercado Livre",
      rotulo: "Ver no Mercado Livre",
      hosts: [
        "mercadolivre.com.br",
        "www.mercadolivre.com.br",
        "lista.mercadolivre.com.br",
        "produto.mercadolivre.com.br",
        "meli.la"
      ]
    },
    {
      chave: "amazon",
      nome: "Amazon",
      rotulo: "Ver na Amazon",
      hosts: [
        "amazon.com.br",
        "www.amazon.com.br",
        "amzn.to"
      ]
    }
  ];
  var ICONE_VALIDO = /^assets\/img\/equipamentos\/[a-z0-9\-]+\.svg$/;
  var FOTO_VALIDA = /^assets\/img\/equipamentos\/fotos\/[a-z0-9\-]+\.webp$/;
  var TAG_AMAZON_VALIDA = /^[A-Za-z0-9][A-Za-z0-9_\-]{1,39}$/;
  var ENDERECO_GUIA = "https://erpfluxo.com.br/equipamentos/"; /* único endereço que entra na lista enviada */
  var SLUG_VALIDO = /^[a-z0-9][a-z0-9\-]{0,59}$/;
  var LIMITE_LISTA_URL = 4000;
  var CHAVE_LISTA = "fluxo_equipamentos_lista_v1";
  var LIMITE_ENDERECO_WHATS = 6000; /* acima disso alguns celulares cortam a mensagem: a lista vai copiada */
  var cfg = window.FLUXO_SITE_CONFIG || {};
  var API_BASE = String(cfg.apiBaseUrl || "https://fluxo-api-cliente-45065395815.southamerica-east1.run.app").replace(/\/+$/, "");

  var containerLista = document.getElementById("vit-lista");
  var filtrosEl = document.getElementById("vit-filtros");
  var selectEl = document.getElementById("vit-select-loja");
  var buscaEl = document.getElementById("vit-busca");
  var avisoEl = document.getElementById("vit-estado");
  var vazioEl = document.getElementById("vit-vazio");
  var vazioTextoEl = document.getElementById("vit-vazio-texto");
  var btnLimparBuscaEl = document.getElementById("vit-limpar-busca");
  var btnDestaquesEl = document.getElementById("vit-btn-destaques");
  var seloVerificadoEl = document.getElementById("vit-selo-verificado");
  var avisoAmazonEl = document.getElementById("vit-amazon-aviso");
  var kitTituloEl = document.getElementById("vit-kit-titulo");
  var kitDescEl = document.getElementById("vit-kit-desc");
  var kitMarcarEl = document.getElementById("vit-kit-marcar");
  var blocos = ["essenciais", "agilizar", "recompra"].map(function (nome) {
    return { nome: nome, secao: document.getElementById("vit-secao-" + nome), grade: document.getElementById("vit-grade-" + nome) };
  });
  var barraListaEl = document.getElementById("vit-barra-lista");
  var barraContagemEl = document.getElementById("vit-barra-contagem");
  var barraItensEl = document.getElementById("vit-barra-itens");
  var barraFeedbackEl = document.getElementById("vit-barra-feedback");
  var btnVerEl = document.getElementById("vit-lista-ver");
  var btnWhatsEl = document.getElementById("vit-lista-whats");
  var btnCopiarEl = document.getElementById("vit-lista-copiar");
  var btnLimparEl = document.getElementById("vit-lista-limpar");
  var recebidaEl = document.getElementById("vit-lista-recebida");
  var recebidaTextoEl = document.getElementById("vit-lista-recebida-texto");
  var btnVerTodosEl = document.getElementById("vit-ver-todos");
  var topoEl = document.getElementById("vit-topo");
  var topoPadrao = topoEl ? Array.prototype.slice.call(topoEl.children) : [];
  var raiz = document.documentElement.getAttribute("data-raiz") || "./";

  if (!containerLista || !filtrosEl || !selectEl || !buscaEl || !avisoEl || blocos.some(function (b) { return !b.secao || !b.grade; })) {
    return;
  }

  var estado = {
    nichos: {},
    apelidos: {},
    ligacoes: {},
    kits: {},
    itens: [],
    porId: {},
    nichoAtivo: "todos",
    termo: "",
    soDestaques: false,
    tagAmazon: "",
    selecionados: {},
    listaDoLink: false, /* a lista na tela veio de ?lista= e ainda não foi mexida */
    recebidos: null /* itens de ?lista= enquanto a página mostra só eles */
  };

  function el(tag, classe, texto) {
    var n = document.createElement(tag);
    if (classe) {
      n.className = classe;
    }
    if (texto !== undefined && texto !== null) {
      n.textContent = String(texto);
    }
    return n;
  }

  function limparNo(no) {
    while (no && no.firstChild) {
      no.removeChild(no.firstChild);
    }
  }

  function enderecoSeguro(valor, hosts) {
    var url;
    try {
      url = new window.URL(String(valor || ""));
    } catch (_erro) {
      return "";
    }
    if (url.protocol !== "https:" || url.username || url.password) {
      return "";
    }
    var host = String(url.hostname || "").toLowerCase();
    for (var i = 0; i < hosts.length; i += 1) {
      if (host === hosts[i]) {
        return url.href;
      }
    }
    return "";
  }

  function itemPertenceAoNicho(item, nicho) {
    return nicho === "todos" || (item.nichos || []).indexOf(nicho) >= 0;
  }

  /* Bloco do item: o que acaba é reposição; o resto é essencial ou "para agilizar", conforme a loja escolhida. */
  function blocoDoItem(item, nicho) {
    if (item.tipo === "consumivel") {
      return "recompra";
    }
    var ess = item.essencial_em || [];
    var essencial = nicho === "todos" ? ess.length > Object.keys(estado.nichos).length / 2 : ess.indexOf(nicho) >= 0;
    return essencial ? "essenciais" : "agilizar";
  }

  /* Texto escrito para a loja escolhida; sem ele, vale o texto comum. */
  function textoDoItem(item, campo) {
    var especial = item.por_nicho && item.por_nicho[estado.nichoAtivo];
    if (especial && especial[campo]) {
      return especial[campo];
    }
    return campo === "como_liga" ? (item.como_liga || {}).texto : item[campo];
  }

  function semAcento(texto) {
    var t = String(texto || "").toLowerCase();
    return typeof t.normalize === "function" ? t.normalize("NFD").replace(/[\u0300-\u036f]/g, "") : t;
  }

  function itemCombinaComBusca(item) {
    var palavras = semAcento(estado.termo).split(/\s+/).filter(Boolean);
    if (!palavras.length) {
      return true;
    }
    var alvo = semAcento([item.nome, item.categoria, item.o_que_e, textoDoItem(item, "como_ajuda"),
      (item.palavras || []).join(" ")].join(" "));
    return palavras.every(function (p) {
      return alvo.indexOf(p) >= 0;
    });
  }

  function itemEmDestaque(item) {
    if (typeof item.destaque_vivo === "boolean") {
      return item.destaque_vivo;
    }
    return Boolean(item.destaque_padrao);
  }

  /* Busca da Amazon leva a tag do associado; a busca do Mercado Livre fica limpa. */
  function comTagAmazon(endereco) {
    if (!endereco || !estado.tagAmazon) {
      return endereco;
    }
    var url = new window.URL(endereco);
    if (url.pathname === "/s" && !url.searchParams.get("tag")) {
      url.searchParams.set("tag", estado.tagAmazon);
    }
    return url.href;
  }

  function buscaDaLoja(item, loja) {
    var termo = semAcento(item["termo_busca_" + (loja.chave === "amazon" ? "amazon" : "ml")]).trim();
    if (!termo) {
      return "";
    }
    return loja.chave === "amazon"
      ? "https://www.amazon.com.br/s?k=" + window.encodeURIComponent(termo).replace(/%20/g, "+")
      : "https://lista.mercadolivre.com.br/" + termo.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  }

  /* Ordem: link vivo da nuvem (principal ou reserva) -> link deste site -> busca da loja. */
  function urlLojaEfetiva(item, loja) {
    var href = enderecoSeguro(item.links_vivos && item.links_vivos[loja.chave], loja.hosts)
      || enderecoSeguro((item.links || {})[loja.chave], loja.hosts)
      || enderecoSeguro(buscaDaLoja(item, loja), loja.hosts);
    return loja.chave === "amazon" ? comTagAmazon(href) : href;
  }

  /* ---------- Minha lista ---------- */
  function idsDaLista() {
    return estado.itens.filter(function (item) {
      return estado.selecionados[item.id];
    }).map(function (item) {
      return item.id;
    });
  }

  /* A lista que chegou por link não apaga a que a pessoa já tinha: só é guardada quando ela mexe na lista. */
  function guardarLista() {
    if (estado.listaDoLink) {
      return;
    }
    try {
      window.localStorage.setItem(CHAVE_LISTA, JSON.stringify(idsDaLista()));
    } catch (_erro) {
      /* navegador sem armazenamento: a lista vale enquanto a página estiver aberta */
    }
  }

  function lerListaGuardada() {
    try {
      var ids = JSON.parse(window.localStorage.getItem(CHAVE_LISTA) || "[]");
      (Array.isArray(ids) ? ids : []).forEach(function (id) {
        if (Object.prototype.hasOwnProperty.call(estado.porId, id)) {
          estado.selecionados[id] = true;
        }
      });
    } catch (_erro) {
      estado.selecionados = {};
    }
  }

  /* ?lista=slug1,slug2: só entra item que existe no catálogo e que pertence à loja do link. O resto é ignorado. */
  function lerListaDaUrl(nicho) {
    var pedido = "";
    try {
      pedido = String(new window.URLSearchParams(window.location.search || "").get("lista") || "").slice(0, LIMITE_LISTA_URL);
    } catch (_erro) {
      return null;
    }
    if (!pedido) {
      return null;
    }
    var ids = {};
    pedido.toLowerCase().split(",").forEach(function (parte) {
      var slug = parte.trim();
      if (SLUG_VALIDO.test(slug) && Object.prototype.hasOwnProperty.call(estado.porId, slug)
          && itemPertenceAoNicho(estado.porId[slug], nicho)) {
        ids[slug] = true;
      }
    });
    return ids;
  }

  function abrirListaDoLink() {
    var ids = lerListaDaUrl(estado.nichoAtivo);
    if (!ids) {
      return false;
    }
    if (Object.keys(ids).length) {
      estado.selecionados = ids;
      estado.listaDoLink = true;
      estado.recebidos = Object.assign({}, ids);
    } else if (recebidaEl) {
      recebidaEl.hidden = false;
      btnVerTodosEl.hidden = true;
      recebidaTextoEl.textContent = "Este link não trouxe nenhum item do nosso guia. Monte a sua lista abaixo.";
    }
    return true;
  }

  function pintarListaRecebida() {
    if (!recebidaEl || !estado.recebidos) {
      return;
    }
    var qtd = Object.keys(estado.recebidos).length;
    recebidaEl.hidden = false;
    btnVerTodosEl.hidden = false;
    recebidaTextoEl.textContent = "Lista recebida: " + (qtd === 1 ? "1 item" : qtd + " itens")
      + ". Veja para que serve cada um e compre pelos botões do próprio item.";
  }

  function mostrarTodosOsItens() {
    estado.recebidos = null;
    if (recebidaEl) {
      recebidaEl.hidden = true;
    }
  }

  /* Endereço da lista: a loja só entra quando todos os itens são dela, senão o link perderia itens ao abrir. */
  function enderecoDaLista() {
    var ids = idsDaLista();
    var nicho = nichoDaLista(ids);
    return ENDERECO_GUIA + "?" + (nicho ? "nicho=" + nicho + "&" : "") + "lista=" + ids.join(",");
  }

  function nichoDaLista(ids) {
    var nicho = estado.nichoAtivo;
    return nicho !== "todos" && ids.every(function (id) {
      return itemPertenceAoNicho(estado.porId[id], nicho);
    }) ? nicho : "";
  }

  function mexeuNaLista() {
    if (estado.listaDoLink) {
      estado.listaDoLink = false;
      atualizarEndereco();
    }
    atualizarLista();
  }

  function avisarNaBarra(texto) {
    if (barraFeedbackEl) {
      barraFeedbackEl.textContent = texto;
    }
  }

  function mostrarItensDaBarra(abrir) {
    barraItensEl.hidden = !abrir;
    btnVerEl.setAttribute("aria-expanded", abrir ? "true" : "false");
    btnVerEl.textContent = abrir ? "Fechar" : "Ver itens";
  }

  function atualizarLista() {
    var ids = idsDaLista();
    barraListaEl.hidden = ids.length === 0;
    document.body.classList.toggle("vit-com-barra", ids.length > 0);
    barraContagemEl.textContent = ids.length === 1 ? "1 item na minha lista" : ids.length + " itens na minha lista";
    avisarNaBarra("");
    limparNo(barraItensEl);
    ids.forEach(function (id) {
      var li = el("li", "", estado.porId[id].nome);
      var tirar = el("button", "vit-barra-limpar", "Tirar");
      tirar.type = "button";
      tirar.setAttribute("aria-label", "Tirar da lista: " + estado.porId[id].nome);
      tirar.addEventListener("click", function () {
        alternarItemLista(id);
      });
      li.appendChild(tirar);
      barraItensEl.appendChild(li);
    });
    if (!ids.length) {
      mostrarItensDaBarra(false);
    }
    Array.prototype.forEach.call(containerLista.querySelectorAll("[data-lista-toggle]"), pintarBotaoLista);
    guardarLista();
  }

  function pintarBotaoLista(btn) {
    var item = estado.porId[btn.getAttribute("data-lista-toggle")];
    var ativo = Boolean(estado.selecionados[item.id]);
    btn.setAttribute("aria-pressed", ativo ? "true" : "false");
    btn.textContent = ativo ? "✓ Na minha lista" : "+ Adicionar à lista";
    btn.setAttribute("aria-label", btn.textContent + ": " + item.nome);
  }

  function alternarItemLista(itemId) {
    if (estado.selecionados[itemId]) {
      delete estado.selecionados[itemId];
    } else {
      estado.selecionados[itemId] = true;
    }
    mexeuNaLista();
  }

  /* Só nomes e um link para o próprio guia. Link de indicação nunca vai na mensagem (regra do Programa da Amazon):
     o clique para comprar acontece dentro do site. */
  function montarTextoListaCompras() {
    var ids = idsDaLista();
    var nicho = nichoDaLista(ids);
    var linhas = ["*Minha lista de compras" + (nicho ? " - " + estado.nichos[nicho] : "") + "*", ""];
    ids.forEach(function (id, indice) {
      linhas.push((indice + 1) + ". " + estado.porId[id].nome);
    });
    linhas.push("");
    linhas.push("Ver a lista e onde comprar: " + enderecoDaLista());
    return linhas.join("\n");
  }

  function copiarLista(sucesso) {
    var falhou = function () {
      avisarNaBarra("Não deu para copiar neste navegador.");
    };
    if (!navigator.clipboard || typeof navigator.clipboard.writeText !== "function") {
      falhou();
      return;
    }
    navigator.clipboard.writeText(montarTextoListaCompras()).then(function () {
      avisarNaBarra(sucesso);
    }).catch(falhou);
  }

  /* ---------- Cartões ---------- */
  function botaoLoja(loja, item) {
    var destino = urlLojaEfetiva(item, loja);
    if (!destino) {
      return el("span", "vit-em-breve", loja.nome + ": link em breve");
    }
    var a = el("a", "botao botao-secundario botao-pequeno", loja.rotulo);
    a.href = destino;
    a.target = "_blank";
    a.rel = "noopener noreferrer sponsored";
    a.setAttribute("data-loja-link", loja.chave);
    a.setAttribute("aria-label", loja.rotulo + ": " + item.nome + " (abre em outra aba)");
    return a;
  }

  function fotoDoItem(item) {
    var quadro = el("div", "vit-foto");
    var img = el("img", "vit-icone");
    var usarFoto = item.foto_pronta === true && FOTO_VALIDA.test(item.foto || "");
    img.alt = "";
    img.width = usarFoto ? 320 : 64;
    img.height = usarFoto ? 320 : 64;
    img.loading = "lazy";
    img.decoding = "async";
    if (usarFoto) {
      quadro.classList.add("vit-foto-real");
      img.addEventListener("error", function trocar() {
        img.removeEventListener("error", trocar);
        quadro.classList.remove("vit-foto-real");
        img.src = raiz + item.icone_svg;
      });
      img.src = raiz + item.foto;
    } else if (ICONE_VALIDO.test(item.icone_svg || "")) {
      img.src = raiz + item.icone_svg;
    }
    quadro.appendChild(img);
    if (itemEmDestaque(item)) {
      quadro.appendChild(el("span", "vit-selo-destaque", "Destaque / Oferta"));
    }
    return quadro;
  }

  function irParaItem(id) {
    var achar = function () {
      return containerLista.querySelector('[data-item="' + id + '"]');
    };
    if (!achar()) {
      limparFiltros();
    }
    var alvo = achar();
    if (!alvo) {
      return;
    }
    Array.prototype.forEach.call(containerLista.querySelectorAll(".vit-item-alvo"), function (n) {
      n.classList.remove("vit-item-alvo");
    });
    alvo.classList.add("vit-item-alvo");
    alvo.tabIndex = -1;
    alvo.focus({ preventScroll: true });
    rolarAte(alvo, "center");
  }

  function linhaDaFicha(rotulo, conteudo) {
    var linha = el("div", "vit-ficha-linha");
    linha.appendChild(el("dt", "", rotulo));
    var dd = el("dd");
    conteudo.forEach(function (no) {
      dd.appendChild(no);
    });
    linha.appendChild(dd);
    return linha;
  }

  function criarCartao(item) {
    var art = el("article", "cartao vit-item");
    art.setAttribute("data-item", item.id);
    if (itemEmDestaque(item)) {
      art.setAttribute("data-destaque", "true");
    }
    art.appendChild(fotoDoItem(item));

    var titulo = el("div", "vit-titulo");
    titulo.appendChild(el("p", "vit-categoria", item.categoria));
    titulo.appendChild(el("h3", "vit-nome", item.nome));
    art.appendChild(titulo);
    art.appendChild(el("p", "vit-resumo", item.o_que_e));

    var ficha = el("dl", "vit-ficha");
    ficha.appendChild(linhaDaFicha("Na prática", [el("p", "", textoDoItem(item, "como_ajuda"))]));
    var tipoLiga = (item.como_liga || {}).tipo;
    var badge = el("span", "vit-liga", estado.ligacoes[tipoLiga] || "");
    badge.setAttribute("data-liga", tipoLiga || "");
    ficha.appendChild(linhaDaFicha("Como liga no Fluxo", [badge, el("p", "", textoDoItem(item, "como_liga"))]));
    var pares = (item.combina_com || []).filter(function (id) {
      return estado.porId[id] && itemPertenceAoNicho(estado.porId[id], estado.nichoAtivo);
    });
    if (pares.length) {
      ficha.appendChild(linhaDaFicha("Combina com", pares.map(function (id) {
        var b = el("button", "vit-par", estado.porId[id].nome);
        b.type = "button";
        b.addEventListener("click", function () {
          irParaItem(id);
        });
        return b;
      })));
    }
    art.appendChild(ficha);

    var dica = el("details", "vit-antes");
    dica.appendChild(el("summary", "", "Antes de comprar"));
    dica.appendChild(el("p", "", item.antes_de_comprar));
    art.appendChild(dica);

    var acoes = el("div", "vit-acoes");
    LOJAS.forEach(function (loja) {
      acoes.appendChild(botaoLoja(loja, item));
    });
    var btnLista = el("button", "vit-lista-btn");
    btnLista.type = "button";
    btnLista.setAttribute("data-lista-toggle", item.id);
    btnLista.addEventListener("click", function () {
      alternarItemLista(item.id);
    });
    pintarBotaoLista(btnLista);
    acoes.appendChild(btnLista);
    art.appendChild(acoes);
    return art;
  }

  function atualizarAvisoAmazon() {
    if (!avisoAmazonEl) {
      return;
    }
    avisoAmazonEl.hidden = !estado.itens.some(function (item) {
      var href = urlLojaEfetiva(item, LOJAS[1]);
      return /[?&]tag=/.test(href) || href.indexOf("https://amzn.to/") === 0;
    });
  }

  // Topo, legenda e dica seguem a loja escolhida: quem não vende por peso não vê balança em lugar nenhum da página.
  function atualizarTopo(nicho) {
    var daLoja = estado.itens.filter(function (item) {
      return itemPertenceAoNicho(item, nicho);
    });
    var temBalanca = daLoja.some(function (item) {
      return item.id.indexOf("balanca") === 0;
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-so-peso]"), function (no) {
      no.hidden = !temBalanca;
    });
    if (!topoEl) {
      return;
    }
    limparNo(topoEl);
    if (nicho === "todos") {
      topoPadrao.forEach(function (li) {
        topoEl.appendChild(li);
      });
      return;
    }
    ["essenciais", "agilizar", "recompra"].reduce(function (lista, bloco) {
      return lista.concat(daLoja.filter(function (item) {
        return blocoDoItem(item, nicho) === bloco;
      }));
    }, []).slice(0, 6).forEach(function (item) {
      var li = document.createElement("li");
      var img = document.createElement("img");
      img.src = raiz + item.icone_svg;
      img.alt = "";
      img.width = 48;
      img.height = 48;
      li.appendChild(img);
      li.appendChild(el("span", "", item.nome));
      topoEl.appendChild(li);
    });
  }

  function renderizarCatalogo() {
    var nicho = estado.nichoAtivo;
    var filtrados = estado.itens.filter(function (item) {
      return itemPertenceAoNicho(item, nicho) && (!estado.recebidos || estado.recebidos[item.id]) && (!estado.soDestaques || itemEmDestaque(item)) && itemCombinaComBusca(item);
    });
    var filtrando = Boolean(estado.recebidos) || estado.soDestaques || Boolean(estado.termo.trim());

    blocos.forEach(function (bloco) {
      var doBloco = filtrados.filter(function (item) {
        return blocoDoItem(item, nicho) === bloco.nome;
      });
      limparNo(bloco.grade);
      doBloco.forEach(function (item) {
        bloco.grade.appendChild(criarCartao(item));
      });
      bloco.secao.hidden = doBloco.length === 0;
    });

    var kit = estado.kits[nicho] || {};
    kitTituloEl.textContent = kit.titulo || "O que quase toda loja usa";
    kitDescEl.textContent = kit.descricao || "Escolha a sua loja acima para ver o kit certo e as dicas do seu ramo.";
    kitMarcarEl.hidden = nicho === "todos" || filtrando;

    Array.prototype.forEach.call(filtrosEl.children, function (botao) {
      botao.setAttribute("aria-pressed", botao.getAttribute("data-nicho") === nicho ? "true" : "false");
    });
    selectEl.value = nicho;
    btnDestaquesEl.setAttribute("aria-pressed", estado.soDestaques ? "true" : "false");

    var qtd = filtrados.length;
    var onde = nicho === "todos" ? "em todas as lojas" : "para " + estado.nichos[nicho];
    vazioEl.hidden = qtd > 0;
    vazioTextoEl.textContent = qtd > 0 ? "" : "Nada encontrado " + onde + ". Tente outra palavra, como cupom, etiqueta ou Pix.";
    avisoEl.textContent = qtd === 0 ? "Nenhum item encontrado."
      : qtd + (qtd === 1 ? " item " : " itens ") + (estado.soDestaques ? "em destaque " : "") + onde + ".";
    pintarListaRecebida();
    atualizarTopo(nicho);
    atualizarAvisoAmazon();
  }

  function limparFiltros() {
    estado.termo = "";
    estado.soDestaques = false;
    buscaEl.value = "";
    mostrarTodosOsItens();
    renderizarCatalogo();
  }

  function rolarAte(no, bloco) {
    var reduzido = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    no.scrollIntoView({ behavior: reduzido ? "auto" : "smooth", block: bloco });
  }

  function nichoValido(nicho) {
    return Object.prototype.hasOwnProperty.call(estado.nichos, nicho) ? nicho : "todos";
  }

  function selecionarNicho(nicho) {
    estado.nichoAtivo = nichoValido(nicho);
    renderizarCatalogo();
  }

  /* Escolha feita na página: o endereço acompanha, para salvar ou mandar o link já filtrado. */
  function escolherNicho(nicho) {
    mostrarTodosOsItens();
    selecionarNicho(nicho);
    atualizarEndereco();
  }

  function atualizarEndereco() {
    var partes = [];
    if (estado.nichoAtivo !== "todos" && (!estado.listaDoLink || nichoDaLista(idsDaLista()))) {
      partes.push("nicho=" + estado.nichoAtivo);
    }
    if (estado.listaDoLink) {
      partes.push("lista=" + idsDaLista().join(","));
    }
    try {
      window.history.replaceState(null, "", window.location.pathname + (partes.length ? "?" + partes.join("&") : ""));
    } catch (_erro) {
      /* sem histórico: a página filtra do mesmo jeito */
    }
  }

  function montarFiltros(nichos) {
    limparNo(filtrosEl);
    limparNo(selectEl);
    [["todos", "Todas as lojas"]].concat(Object.keys(nichos).map(function (chave) {
      return [chave, nichos[chave]];
    })).forEach(function (opcao) {
      var botao = el("button", "provas-filtro", opcao[1]);
      botao.type = "button";
      botao.setAttribute("data-nicho", opcao[0]);
      botao.addEventListener("click", function () {
        escolherNicho(opcao[0]);
      });
      filtrosEl.appendChild(botao);
      var op = el("option", "", opcao[1]);
      op.value = opcao[0];
      selectEl.appendChild(op);
    });
  }

  function lerNichoDaUrl() {
    try {
      var pedido = String(new window.URLSearchParams(window.location.search || "").get("nicho") || "").trim().toLowerCase();
      return Object.prototype.hasOwnProperty.call(estado.apelidos, pedido) ? estado.apelidos[pedido] : pedido;
    } catch (_erro) {
      return "";
    }
  }

  function podeConsultarNuvem() {
    if ((window.location.protocol !== "http:" && window.location.protocol !== "https:") || typeof window.fetch !== "function") {
      return false;
    }
    var host = String(window.location.hostname || "").toLowerCase();
    return (window.location.protocol === "https:" && (host === "erpfluxo.com.br" || host === "www.erpfluxo.com.br"))
      || Boolean(cfg.permitirApiLocal);
  }

  function aplicarDadosNuvem(payload) {
    if (!payload || typeof payload !== "object" || !payload.equipamentos || typeof payload.equipamentos !== "object") {
      return;
    }
    var mapa = payload.equipamentos;
    var aplicouAlgum = false;
    estado.itens.forEach(function (item) {
      var vivo = mapa[item.id];
      if (!vivo || typeof vivo !== "object") {
        return;
      }
      aplicouAlgum = true;
      if (typeof vivo.destaque_semana === "boolean") {
        item.destaque_vivo = vivo.destaque_semana;
      }
      item.links_vivos = {
        mercadolivre: String(vivo.mercadolivre_url || ""),
        amazon: String(vivo.amazon_url || "")
      };
    });
    /* Item que a nuvem ainda não conhece usa a mesma tag que ela já aplica nas buscas dos outros. */
    if (!estado.tagAmazon) {
      Object.keys(mapa).some(function (id) {
        var seguro = enderecoSeguro(mapa[id] && mapa[id].amazon_url, LOJAS[1].hosts);
        var url = seguro ? new window.URL(seguro) : null;
        var tag = url && url.pathname === "/s" ? url.searchParams.get("tag") || "" : "";
        if (TAG_AMAZON_VALIDA.test(tag)) {
          estado.tagAmazon = tag;
        }
        return Boolean(estado.tagAmazon);
      });
    }
    if (aplicouAlgum) {
      renderizarCatalogo();
      if (seloVerificadoEl) {
        seloVerificadoEl.hidden = false;
      }
    }
  }

  function consultarNuvemProgressiva() {
    if (!podeConsultarNuvem()) {
      return;
    }
    window.fetch(API_BASE + "/v1/publico/equipamentos", { method: "GET", cache: "default" })
      .then(function (resp) {
        if (!resp.ok) {
          return null;
        }
        return resp.json();
      })
      .then(function (dadosNuvem) {
        if (dadosNuvem) {
          aplicarDadosNuvem(dadosNuvem);
        }
      })
      .catch(function () {
        /* Camada progressiva "Nunca Quebra": sem rede ou nuvem oscilando, segue 100% com o JSON local. */
      });
  }

  btnDestaquesEl.addEventListener("click", function () {
    estado.soDestaques = !estado.soDestaques;
    renderizarCatalogo();
  });
  selectEl.addEventListener("change", function () {
    escolherNicho(selectEl.value);
  });
  buscaEl.addEventListener("input", function () {
    estado.termo = buscaEl.value;
    renderizarCatalogo();
  });
  btnLimparBuscaEl.addEventListener("click", function () {
    limparFiltros();
    buscaEl.focus();
  });
  kitMarcarEl.addEventListener("click", function () {
    estado.itens.forEach(function (item) {
      if (itemPertenceAoNicho(item, estado.nichoAtivo) && blocoDoItem(item, estado.nichoAtivo) === "essenciais") {
        estado.selecionados[item.id] = true;
      }
    });
    mexeuNaLista();
  });
  btnVerEl.addEventListener("click", function () {
    mostrarItensDaBarra(barraItensEl.hidden);
  });
  btnWhatsEl.addEventListener("click", function () {
    var texto = window.encodeURIComponent(montarTextoListaCompras());
    if (texto.length > LIMITE_ENDERECO_WHATS) {
      copiarLista("Lista grande: já copiei. Cole na conversa do WhatsApp.");
      return;
    }
    window.open("https://wa.me/?text=" + texto, "_blank", "noopener,noreferrer");
  });
  btnCopiarEl.addEventListener("click", function () {
    copiarLista("Lista copiada!");
  });
  btnLimparEl.addEventListener("click", function () {
    estado.selecionados = {};
    mexeuNaLista();
  });
  if (btnVerTodosEl) {
    btnVerTodosEl.addEventListener("click", function () {
      mostrarTodosOsItens();
      renderizarCatalogo();
    });
  }

  /* Aberta direto do disco, a página não consegue ler o arquivo da lista: fica o texto de orientação. */
  if (window.location.protocol === "file:" || !window.fetch) {
    return;
  }

  window.fetch(raiz + "assets/data/equipamentos_recomendados.json", { cache: "no-cache" })
    .then(function (resposta) {
      if (!resposta.ok) {
        throw new Error("lista indisponivel");
      }
      return resposta.json();
    })
    .then(function (dados) {
      var itens = Array.isArray(dados.itens) ? dados.itens : [];
      if (!itens.length) {
        throw new Error("lista vazia");
      }
      estado.nichos = dados.nichos || {};
      estado.apelidos = dados.apelidos || {};
      estado.ligacoes = dados.ligacoes || {};
      estado.kits = dados.kits_vertente || {};
      estado.tagAmazon = TAG_AMAZON_VALIDA.test(dados.tag_amazon || "") ? dados.tag_amazon : "";
      estado.itens = itens;
      itens.forEach(function (item) {
        estado.porId[item.id] = item;
      });
      montarFiltros(estado.nichos);
      btnDestaquesEl.hidden = false;
      lerListaGuardada();
      estado.nichoAtivo = nichoValido(lerNichoDaUrl());
      var veioLista = abrirListaDoLink();
      renderizarCatalogo();
      atualizarLista();
      if (veioLista || estado.nichoAtivo !== "todos") {
        rolarAte(document.getElementById("vit-catalogo"), "start");
      }
      consultarNuvemProgressiva();
    })
    .catch(function () {
      avisoEl.textContent = "Não foi possível abrir a lista agora. Atualize a página em alguns instantes.";
    });
}());
