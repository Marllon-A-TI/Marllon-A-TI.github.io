/* Provas visuais reais do Fluxo (v0.13.47): lightbox acessível + filtros da galeria /por-dentro/.
 * CSP estrita: nenhum HTML injetado por texto, zero estilo inline; a tela é montada só com createElement/textContent/classList.
 * Qualquer elemento com data-prova-src abre a imagem em tela cheia (botões "Ver na tela", miniaturas e capas).
 * Navegação: Anterior/Próxima (clique ou ← →), fechar por botão, clique no fundo ou Esc; o foco volta ao botão.
 */
(function () {
  "use strict";

  var SELO_PADRAO = "Tela real do sistema · dados de exemplo";
  var dialogo = null;
  var partes = {};
  var lista = [];
  var atual = 0;
  var origem = null;

  function el(tag, classe, texto) {
    var e = document.createElement(tag);
    if (classe) {
      e.className = classe;
    }
    if (texto) {
      e.textContent = texto;
    }
    return e;
  }

  function visivelNaGaleria(alvo) {
    var cartao = alvo.closest("[data-provas-grupo]");
    return !(cartao && cartao.hidden);
  }

  function coletar() {
    var vistos = {};
    var itens = [];
    Array.prototype.forEach.call(document.querySelectorAll("[data-prova-src]"), function (alvo) {
      var src = alvo.getAttribute("data-prova-src");
      if (!src || vistos[src] || !visivelNaGaleria(alvo)) {
        return;
      }
      vistos[src] = true;
      itens.push(alvo);
    });
    return itens;
  }

  function montar() {
    dialogo = el("dialog", "provas-lb");
    dialogo.setAttribute("aria-labelledby", "provas-lb-titulo");
    var caixa = el("div", "provas-lb-caixa");
    var topo = el("div", "provas-lb-topo");
    var textos = el("div", "provas-lb-textos");
    partes.selo = el("span", "provas-lb-selo", SELO_PADRAO);
    partes.titulo = el("h2", "provas-lb-titulo");
    partes.titulo.id = "provas-lb-titulo";
    partes.legenda = el("p", "provas-lb-legenda");
    textos.appendChild(partes.selo);
    textos.appendChild(partes.titulo);
    textos.appendChild(partes.legenda);
    partes.fechar = el("button", "provas-lb-fechar", "Fechar");
    partes.fechar.type = "button";
    partes.fechar.setAttribute("aria-label", "Fechar a imagem");
    topo.appendChild(textos);
    topo.appendChild(partes.fechar);
    var figura = el("div", "provas-lb-figura");
    partes.img = el("img", "provas-lb-img");
    partes.img.decoding = "async";
    partes.img.alt = "";
    figura.appendChild(partes.img);
    var rodape = el("div", "provas-lb-rodape");
    partes.anterior = el("button", "provas-lb-nav", "← Anterior");
    partes.anterior.type = "button";
    partes.contador = el("span", "provas-lb-contador");
    partes.contador.setAttribute("aria-live", "polite");
    partes.proxima = el("button", "provas-lb-nav", "Próxima →");
    partes.proxima.type = "button";
    rodape.appendChild(partes.anterior);
    rodape.appendChild(partes.contador);
    rodape.appendChild(partes.proxima);
    caixa.appendChild(topo);
    caixa.appendChild(figura);
    caixa.appendChild(rodape);
    dialogo.appendChild(caixa);
    document.body.appendChild(dialogo);

    partes.fechar.addEventListener("click", fechar);
    partes.anterior.addEventListener("click", function () { mostrar(atual - 1); });
    partes.proxima.addEventListener("click", function () { mostrar(atual + 1); });
    dialogo.addEventListener("click", function (ev) {
      if (ev.target === dialogo) {
        fechar(); /* clique no fundo escuro (fora da caixa) */
      }
    });
    dialogo.addEventListener("keydown", function (ev) {
      if (ev.key === "ArrowLeft") {
        ev.preventDefault();
        mostrar(atual - 1);
      } else if (ev.key === "ArrowRight") {
        ev.preventDefault();
        mostrar(atual + 1);
      }
    });
    dialogo.addEventListener("close", function () {
      document.documentElement.classList.remove("provas-lb-aberto");
      if (origem && typeof origem.focus === "function") {
        origem.focus();
      }
    });
  }

  function mostrar(indice) {
    if (!lista.length) {
      return;
    }
    atual = (indice + lista.length) % lista.length;
    var alvo = lista[atual];
    partes.img.src = alvo.getAttribute("data-prova-src");
    partes.img.width = parseInt(alvo.getAttribute("data-prova-largura") || "0", 10) || 1280;
    partes.img.height = parseInt(alvo.getAttribute("data-prova-altura") || "0", 10) || 800;
    partes.img.alt = alvo.getAttribute("data-prova-alt") || "";
    partes.titulo.textContent = alvo.getAttribute("data-prova-titulo") || "Tela real do Fluxo";
    partes.legenda.textContent = alvo.getAttribute("data-prova-legenda") || "";
    partes.selo.textContent = alvo.getAttribute("data-prova-selo") || SELO_PADRAO;
    partes.contador.textContent = (atual + 1) + " de " + lista.length;
    var um = lista.length < 2;
    partes.anterior.disabled = um;
    partes.proxima.disabled = um;
  }

  function abrir(alvo) {
    if (!dialogo) {
      montar();
    }
    origem = alvo;
    lista = coletar();
    var indice = lista.indexOf(alvo);
    if (indice < 0) {
      var src = alvo.getAttribute("data-prova-src");
      indice = 0;
      lista.forEach(function (item, i) {
        if (item.getAttribute("data-prova-src") === src) {
          indice = i;
        }
      });
    }
    mostrar(indice);
    document.documentElement.classList.add("provas-lb-aberto");
    if (typeof dialogo.showModal === "function") {
      dialogo.showModal();
    } else {
      dialogo.setAttribute("open", "");
    }
    partes.fechar.focus();
  }

  function fechar() {
    if (!dialogo) {
      return;
    }
    if (typeof dialogo.close === "function" && dialogo.open) {
      dialogo.close();
    } else {
      dialogo.removeAttribute("open");
      document.documentElement.classList.remove("provas-lb-aberto");
    }
  }

  function ligarFiltros(grupo) {
    var botoes = grupo.querySelectorAll("[data-filtro]");
    var cartoes = document.querySelectorAll("[data-provas-grupo]");
    var contador = document.querySelector("[data-provas-contador]");
    var inicial = botoes.length ? (botoes[0].getAttribute("data-filtro") || "todas") : "todas";
    function aplicar(filtro) {
      var n = 0;
      var mostrarTudo = filtro === "todas" || filtro === "tudo";
      Array.prototype.forEach.call(botoes, function (b) {
        b.setAttribute("aria-pressed", b.getAttribute("data-filtro") === filtro ? "true" : "false");
      });
      Array.prototype.forEach.call(cartoes, function (c) {
        var grupos = String(c.getAttribute("data-provas-grupo") || "").split(/\s+/);
        var mostra = mostrarTudo || grupos.indexOf(filtro) >= 0;
        c.hidden = !mostra;
        if (c.parentElement && c.parentElement.tagName === "LI") {
          c.parentElement.hidden = !mostra;
        }
        if (mostra) {
          n += 1;
        }
      });
      Array.prototype.forEach.call(document.querySelectorAll("[data-provas-bloco]"), function (bloco) {
        bloco.hidden = !bloco.querySelector("[data-provas-grupo]:not([hidden])");
      });
      if (contador) {
        contador.textContent = n + (n === 1 ? " imagem" : " imagens");
      }
    }
    Array.prototype.forEach.call(botoes, function (b) {
      b.addEventListener("click", function () { aplicar(b.getAttribute("data-filtro")); });
    });
    aplicar(inicial);
  }

  function iniciar() {
    document.addEventListener("click", function (ev) {
      var alvo = ev.target.closest ? ev.target.closest("[data-prova-src]") : null;
      if (!alvo) {
        return;
      }
      ev.preventDefault();
      abrir(alvo);
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-provas-filtros]"), ligarFiltros);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
