/* Vitrine /equipamentos/ v2: 20 itens x 13 vertentes, Kit Sugerido, Lista de Compras WhatsApp e camada progressiva
 * "Nunca Quebra" (JSON local instantâneo + atualização silenciosa via GET /v1/publico/equipamentos).
 * 100% DOM seguro (createElement/textContent), zero inline, zero preço fixo, allowlist estrita HTTPS ML/Amazon.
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
  var cfg = window.FLUXO_SITE_CONFIG || {};
  var API_BASE = String(cfg.apiBaseUrl || "https://fluxo-api-cliente-45065395815.southamerica-east1.run.app").replace(/\/+$/, "");

  var containerLista = document.getElementById("vit-lista");
  var filtrosEl = document.getElementById("vit-filtros");
  var avisoEl = document.getElementById("vit-estado");
  var btnDestaquesEl = document.getElementById("vit-btn-destaques");
  var seloVerificadoEl = document.getElementById("vit-selo-verificado");
  var kitEl = document.getElementById("vit-kit");
  var kitTagEl = document.getElementById("vit-kit-tag");
  var kitTituloEl = document.getElementById("vit-kit-titulo");
  var kitDescEl = document.getElementById("vit-kit-desc");
  var kitMarcarEl = document.getElementById("vit-kit-marcar");
  var secEssenciaisEl = document.getElementById("vit-secao-essenciais");
  var gradeEssenciaisEl = document.getElementById("vit-grade-essenciais");
  var secRecompraEl = document.getElementById("vit-secao-recompra");
  var gradeRecompraEl = document.getElementById("vit-grade-recompra");
  var gradeGeralEl = document.getElementById("vit-grade-geral");
  var barraListaEl = document.getElementById("vit-barra-lista");
  var barraContagemEl = document.getElementById("vit-barra-contagem");
  var barraFeedbackEl = document.getElementById("vit-barra-feedback");
  var btnWhatsEl = document.getElementById("vit-lista-whats");
  var btnCopiarEl = document.getElementById("vit-lista-copiar");
  var btnLimparEl = document.getElementById("vit-lista-limpar");
  var raiz = document.documentElement.getAttribute("data-raiz") || "./";

  if (!containerLista || !filtrosEl || !avisoEl || !gradeGeralEl) {
    return;
  }

  var estado = {
    nichos: {},
    kits: {},
    itens: [],
    nichoAtivo: "todos",
    soDestaques: false,
    selecionados: {}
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
    if (nicho === "todos") {
      return true;
    }
    var listaNichos = Array.isArray(item.nichos) ? item.nichos : [];
    return listaNichos.indexOf("todos") >= 0 || listaNichos.indexOf(nicho) >= 0;
  }

  function itemEhEssencialNoNicho(item, nicho) {
    var listaEss = Array.isArray(item.essencial_em) ? item.essencial_em : [];
    return listaEss.indexOf(nicho) >= 0;
  }

  function itemEmDestaque(item) {
    if (typeof item.destaque_vivo === "boolean") {
      return item.destaque_vivo;
    }
    return Boolean(item.destaque_padrao);
  }

  function urlLojaEfetiva(item, loja) {
    var vivo = item.links_vivos && item.links_vivos[loja.chave];
    var seguraViva = enderecoSeguro(vivo, loja.hosts);
    if (seguraViva) {
      return seguraViva;
    }
    return enderecoSeguro((item.links || {})[loja.chave], loja.hosts);
  }

  function atualizarBarraLista() {
    if (!barraListaEl || !barraContagemEl) {
      return;
    }
    var ids = Object.keys(estado.selecionados);
    var qtd = ids.length;
    barraListaEl.hidden = qtd === 0;
    document.body.classList.toggle("vit-com-barra", qtd > 0);
    barraContagemEl.textContent = qtd === 1
      ? "1 item na minha lista de compras"
      : qtd + " itens na minha lista de compras";
    if (qtd === 0 && barraFeedbackEl) {
      barraFeedbackEl.textContent = "";
    }
  }

  function alternarItemLista(itemId) {
    if (estado.selecionados[itemId]) {
      delete estado.selecionados[itemId];
    } else {
      estado.selecionados[itemId] = true;
    }
    atualizarBotoesListaDom();
    atualizarBarraLista();
  }

  function atualizarBotoesListaDom() {
    var botoes = containerLista.querySelectorAll("[data-lista-toggle]");
    Array.prototype.forEach.call(botoes, function (btn) {
      var id = btn.getAttribute("data-lista-toggle");
      var ativo = Boolean(estado.selecionados[id]);
      btn.setAttribute("aria-pressed", ativo ? "true" : "false");
      btn.classList.toggle("vit-lista-btn-ativo", ativo);
      btn.textContent = ativo ? "✓ Na minha lista" : "+ Na minha lista";
    });
  }

  function montarTextoListaCompras() {
    var nomeVertente = estado.nichoAtivo !== "todos" && estado.nichos[estado.nichoAtivo]
      ? " (" + estado.nichos[estado.nichoAtivo] + ")"
      : "";
    var linhas = [
      "Minha lista de equipamentos para o balcão" + nomeVertente + " — Fluxo:",
      ""
    ];
    var indice = 0;
    estado.itens.forEach(function (item) {
      if (!estado.selecionados[item.id]) {
        return;
      }
      indice += 1;
      linhas.push(indice + ". " + item.nome);
      LOJAS.forEach(function (loja) {
        var href = urlLojaEfetiva(item, loja);
        if (href) {
          linhas.push("   - " + loja.nome + ": " + href);
        }
      });
    });
    linhas.push("");
    linhas.push("Catálogo completo: https://erpfluxo.com.br/equipamentos/");
    return linhas.join("\n");
  }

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

  function criarCartao(item) {
    var art = el("article", "cartao vit-item");
    art.setAttribute("data-item", item.id);
    art.setAttribute("data-nichos", (item.nichos || []).join(" "));
    if (itemEmDestaque(item)) {
      art.setAttribute("data-destaque", "true");
    }

    var topo = el("div", "vit-topo");
    var esq = el("div", "vit-topo-esq");
    if (ICONE_VALIDO.test(item.icone_svg || "")) {
      var img = el("img", "vit-icone");
      img.src = raiz + item.icone_svg;
      img.alt = "";
      img.width = 48;
      img.height = 48;
      esq.appendChild(img);
    }
    topo.appendChild(esq);

    var badges = el("div", "vit-topo-badges");
    if (itemEmDestaque(item)) {
      badges.appendChild(el("span", "vit-selo-destaque", "Destaque / Oferta"));
    }
    badges.appendChild(el("span", "vit-categoria", item.categoria));
    topo.appendChild(badges);
    art.appendChild(topo);

    art.appendChild(el("h3", "vit-nome", item.nome));
    art.appendChild(el("p", "vit-resumo", item.resumo));
    art.appendChild(el("p", "vit-porque", item.por_que_recomendamos));

    var selos = el("ul", "vit-selos");
    (item.selos || []).forEach(function (selo) {
      selos.appendChild(el("li", "", selo));
    });
    art.appendChild(selos);

    var acoes = el("div", "vit-acoes");
    LOJAS.forEach(function (loja) {
      acoes.appendChild(botaoLoja(loja, item));
    });
    art.appendChild(acoes);

    var rodapeCard = el("div", "vit-card-lista");
    var btnLista = el("button", "vit-lista-btn", estado.selecionados[item.id] ? "✓ Na minha lista" : "+ Na minha lista");
    btnLista.type = "button";
    btnLista.setAttribute("data-lista-toggle", item.id);
    btnLista.setAttribute("aria-pressed", estado.selecionados[item.id] ? "true" : "false");
    if (estado.selecionados[item.id]) {
      btnLista.classList.add("vit-lista-btn-ativo");
    }
    btnLista.addEventListener("click", function () {
      alternarItemLista(item.id);
    });
    rodapeCard.appendChild(btnLista);
    art.appendChild(rodapeCard);

    return art;
  }

  function renderizarCatalogo() {
    var nicho = estado.nichoAtivo;
    var filtrados = estado.itens.filter(function (item) {
      if (!itemPertenceAoNicho(item, nicho)) {
        return false;
      }
      if (estado.soDestaques && !itemEmDestaque(item)) {
        return false;
      }
      return true;
    });

    limparNo(gradeEssenciaisEl);
    limparNo(gradeRecompraEl);
    limparNo(gradeGeralEl);

    if (nicho !== "todos" && secEssenciaisEl && secRecompraEl && gradeEssenciaisEl && gradeRecompraEl) {
      var essenciais = [];
      var complementos = [];
      filtrados.forEach(function (item) {
        if (itemEhEssencialNoNicho(item, nicho)) {
          essenciais.push(item);
        } else {
          complementos.push(item);
        }
      });
      gradeGeralEl.hidden = true;
      secEssenciaisEl.hidden = essenciais.length === 0;
      secRecompraEl.hidden = complementos.length === 0;
      essenciais.forEach(function (item) {
        gradeEssenciaisEl.appendChild(criarCartao(item));
      });
      complementos.forEach(function (item) {
        gradeRecompraEl.appendChild(criarCartao(item));
      });

      if (kitEl && kitTagEl && kitTituloEl && kitDescEl) {
        var kitInfo = estado.kits[nicho];
        var rotuloNicho = estado.nichos[nicho] || nicho;
        kitTagEl.textContent = "Kit sugerido · " + rotuloNicho;
        kitTituloEl.textContent = kitInfo && kitInfo.titulo
          ? kitInfo.titulo
          : "O que " + rotuloNicho + " geralmente usa para começar";
        kitDescEl.textContent = kitInfo && kitInfo.descricao ? kitInfo.descricao : "";
        kitEl.hidden = false;
      }
    } else {
      if (secEssenciaisEl) {
        secEssenciaisEl.hidden = true;
      }
      if (secRecompraEl) {
        secRecompraEl.hidden = true;
      }
      if (kitEl) {
        kitEl.hidden = true;
      }
      gradeGeralEl.hidden = false;
      filtrados.forEach(function (item) {
        gradeGeralEl.appendChild(criarCartao(item));
      });
    }

    Array.prototype.forEach.call(filtrosEl.children, function (botao) {
      botao.setAttribute("aria-pressed", botao.getAttribute("data-nicho") === nicho ? "true" : "false");
    });

    if (btnDestaquesEl) {
      btnDestaquesEl.setAttribute("aria-pressed", estado.soDestaques ? "true" : "false");
      btnDestaquesEl.classList.toggle("vit-btn-destaques-ativo", estado.soDestaques);
    }

    var qtd = filtrados.length;
    var sufixoDestaque = estado.soDestaques ? " em destaque" : "";
    if (qtd === 0) {
      avisoEl.textContent = "Nenhum equipamento encontrado com este filtro.";
    } else if (qtd === 1) {
      avisoEl.textContent = "1 equipamento" + sufixoDestaque + " na lista.";
    } else {
      avisoEl.textContent = qtd + " equipamentos" + sufixoDestaque + " na lista.";
    }
  }

  function selecionarNicho(nicho, opcoes) {
    var alvo = nicho === "todos" || estado.nichos[nicho] ? nicho : "todos";
    estado.nichoAtivo = alvo;
    renderizarCatalogo();
    if (opcoes && opcoes.rolar && alvo !== "todos") {
      var destino = document.getElementById("vit-catalogo");
      if (destino && typeof destino.scrollIntoView === "function") {
        var reduzido = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        destino.scrollIntoView({ behavior: reduzido ? "auto" : "smooth", block: "start" });
      }
    }
  }

  function montarFiltros(nichos) {
    limparNo(filtrosEl);
    var opcoes = [["todos", "Todos"]];
    Object.keys(nichos || {}).forEach(function (chave) {
      opcoes.push([chave, nichos[chave]]);
    });
    opcoes.forEach(function (opcao) {
      var botao = el("button", "provas-filtro", opcao[1]);
      botao.type = "button";
      botao.setAttribute("data-nicho", opcao[0]);
      botao.addEventListener("click", function () {
        selecionarNicho(opcao[0], { rolar: false });
      });
      filtrosEl.appendChild(botao);
    });
  }

  function lerNichoDaUrl() {
    try {
      var params = new window.URLSearchParams(window.location.search || "");
      return String(params.get("nicho") || "").trim().toLowerCase();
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

  if (btnDestaquesEl) {
    btnDestaquesEl.addEventListener("click", function () {
      estado.soDestaques = !estado.soDestaques;
      renderizarCatalogo();
    });
  }

  if (kitMarcarEl) {
    kitMarcarEl.addEventListener("click", function () {
      if (estado.nichoAtivo === "todos") {
        return;
      }
      estado.itens.forEach(function (item) {
        if (itemPertenceAoNicho(item, estado.nichoAtivo) && itemEhEssencialNoNicho(item, estado.nichoAtivo)) {
          estado.selecionados[item.id] = true;
        }
      });
      atualizarBotoesListaDom();
      atualizarBarraLista();
    });
  }

  if (btnWhatsEl) {
    btnWhatsEl.addEventListener("click", function () {
      var texto = montarTextoListaCompras();
      var url = "https://wa.me/?text=" + window.encodeURIComponent(texto);
      window.open(url, "_blank", "noopener,noreferrer");
    });
  }

  if (btnCopiarEl) {
    btnCopiarEl.addEventListener("click", function () {
      var texto = montarTextoListaCompras();
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        navigator.clipboard.writeText(texto).then(function () {
          if (barraFeedbackEl) {
            barraFeedbackEl.textContent = "Lista copiada!";
          }
        }).catch(function () {
          if (barraFeedbackEl) {
            barraFeedbackEl.textContent = "Use o botão do WhatsApp para enviar sua lista.";
          }
        });
      } else if (barraFeedbackEl) {
        barraFeedbackEl.textContent = "Use o botão do WhatsApp para enviar sua lista.";
      }
    });
  }

  if (btnLimparEl) {
    btnLimparEl.addEventListener("click", function () {
      estado.selecionados = {};
      atualizarBotoesListaDom();
      atualizarBarraLista();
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
      estado.kits = dados.kits_vertente || {};
      estado.itens = itens;
      montarFiltros(estado.nichos);
      if (btnDestaquesEl) {
        btnDestaquesEl.hidden = false;
      }
      var nichoUrl = lerNichoDaUrl();
      if (nichoUrl && estado.nichos[nichoUrl]) {
        selecionarNicho(nichoUrl, { rolar: true });
      } else {
        selecionarNicho("todos", { rolar: false });
      }
      consultarNuvemProgressiva();
    })
    .catch(function () {
      avisoEl.textContent = "Não foi possível abrir a lista agora. Atualize a página em alguns instantes.";
    });
}());
