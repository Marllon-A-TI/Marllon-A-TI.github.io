/* Promoções ao vivo (/public/v1/promocoes-ativas) + Isolamento visual ISOLADA_P0 (/public/v1/status-vertentes).
 * Somente DOM seguro (createElement/textContent), zero estilo inline; falha silenciosamente em file:/// ou offline mantendo os preços base.
 */
(function () {
  "use strict";

  var cfg = window.FLUXO_SITE_CONFIG || {};
  var API_BASE = String(cfg.urlApiCheckout || "https://fluxo-api-cliente-45065395815.southamerica-east1.run.app").replace(/\/+$/, "");
  var protocoloWeb = window.location.protocol === "http:" || window.location.protocol === "https:";
  var raiz = document.documentElement.getAttribute("data-raiz") || "./";

  var ROTULOS_VERTENTE = {
    acaiteria: "Fluxo Açaíteria & Sorveteria",
    construcao: "Fluxo Material de Construção & Ferragens",
    assistencia: "Fluxo Assistência Técnica & Oficina",
    adega: "Fluxo Distribuidora de Bebidas & Adega",
    lanchonete: "Fluxo Hamburgueria & Lanchonete",
    moda: "Fluxo Moda, Roupas & Calçados",
    camelo: "Fluxo Camelô & Ambulante",
    servicos_salao: "Fluxo Beleza, Barbearia & Estética",
    papelaria: "Fluxo Papelaria & Armarinho",
    mercado: "Fluxo Mercado & Mercearia",
    hortifruti: "Fluxo Hortifrúti & Mercearia",
    petshop: "Fluxo Pet Shop & Casa de Ração",
    banho_tosa: "Fluxo Banho & Tosa",
    petshop_completo: "Combo Pet Shop + Banho & Tosa"
  };

  var ROTULOS_PLANO = {
    completo: "Plano Único Completo"
  };

  function el(tag, classe, texto) {
    var n = document.createElement(tag);
    if (classe) {
      n.className = classe;
    }
    if (texto !== undefined && texto !== null) {
      n.textContent = texto;
    }
    return n;
  }

  function formatarCentavos(centavos) {
    var c = Math.max(0, Math.round(Number(centavos) || 0));
    var reais = Math.floor(c / 100);
    var resto = c % 100;
    var rStr = String(reais).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return "R$ " + rStr + "," + (resto < 10 ? "0" + resto : String(resto));
  }

  function formatarContagem(msRestantes) {
    if (msRestantes <= 0) {
      return "";
    }
    var seg = Math.floor(msRestantes / 1000);
    var dias = Math.floor(seg / 86400);
    var horas = Math.floor((seg % 86400) / 3600);
    var mins = Math.floor((seg % 3600) / 60);
    var secs = seg % 60;
    var hh = (horas < 10 ? "0" : "") + horas;
    var mm = (mins < 10 ? "0" : "") + mins;
    var ss = (secs < 10 ? "0" : "") + secs;
    return (dias > 0 ? dias + "d " : "") + hh + ":" + mm + ":" + ss;
  }

  function limparNo(no) {
    while (no.firstChild) {
      no.removeChild(no.firstChild);
    }
  }

  function renderizarPaginaPromocoes(promos, statusVertentes) {
    var listaEl = document.getElementById("promocoes-lista");
    var fallbackEl = document.getElementById("promocoes-fallback");
    var statusEl = document.getElementById("promocoes-status");
    if (!listaEl || !fallbackEl) {
      return;
    }
    var agora = Date.now();
    var ativas = [];
    for (var i = 0; i < promos.length; i += 1) {
      var p = promos[i] || {};
      var fimMs = p.fim_utc ? Date.parse(p.fim_utc) : null;
      if (fimMs && !isNaN(fimMs) && fimMs <= agora) {
        continue;
      }
      if (statusVertentes && statusVertentes[p.vertente_id] === "ISOLADA_P0") {
        continue;
      }
      ativas.push({ dado: p, fimMs: fimMs });
    }

    limparNo(listaEl);
    if (!ativas.length) {
      listaEl.hidden = true;
      fallbackEl.hidden = false;
      if (statusEl) {
        statusEl.textContent = "Nenhuma oferta relâmpago ativa no momento. Confira abaixo as condições padrão com desconto no Semestral, Anual e Combo.";
      }
      return;
    }

    fallbackEl.hidden = true;
    listaEl.hidden = false;
    if (statusEl) {
      statusEl.textContent = ativas.length === 1
        ? "1 oferta promocional vigente agora:"
        : ativas.length + " ofertas promocionais vigentes agora:";
    }

    var contadores = [];
    for (var j = 0; j < ativas.length; j += 1) {
      var item = ativas[j];
      var d = item.dado;
      var card = el("article", "promo-card");
      card.appendChild(el("span", "promo-selo", d.nome || "Oferta especial"));
      card.appendChild(el("h2", "", (ROTULOS_VERTENTE[d.vertente_id] || d.vertente_id) + " · " + (ROTULOS_PLANO[d.plano_id] || d.plano_id)));

      var precos = el("p", "");
      precos.appendChild(el("span", "promo-preco-antigo", formatarCentavos(d.preco_base_centavos) + "/mês"));
      precos.appendChild(el("span", "promo-preco-novo", formatarCentavos(d.preco_promocional_centavos) + "/mês"));
      card.appendChild(precos);

      card.appendChild(el("p", "", "Economia de " + formatarCentavos(d.economia_centavos) + " por mês" + (d.abrangencia ? " · " + d.abrangencia : "")));

      if (item.fimMs) {
        var contEl = el("div", "promo-contagem", "Termina em: " + formatarContagem(item.fimMs - agora));
        card.appendChild(contEl);
        contadores.push({ fimMs: item.fimMs, el: contEl });
      }

      var link = el("a", "botao botao-primario", "Assinar com desconto");
      link.href = raiz + "assinar/?produto=" + encodeURIComponent(d.vertente_id) + "&plano=" + encodeURIComponent(d.plano_id);
      card.appendChild(link);
      listaEl.appendChild(card);
    }

    if (contadores.length) {
      var timer = window.setInterval(function () {
        var t = Date.now();
        var expirouAlguma = false;
        for (var k = 0; k < contadores.length; k += 1) {
          var rest = contadores[k].fimMs - t;
          if (rest <= 0) {
            expirouAlguma = true;
          } else {
            contadores[k].el.textContent = "Termina em: " + formatarContagem(rest);
          }
        }
        if (expirouAlguma) {
          window.clearInterval(timer);
          renderizarPaginaPromocoes(promos, statusVertentes);
        }
      }, 1000);
    }
  }

  function aplicarSeloInline(promos, statusVertentes) {
    var slots = document.querySelectorAll("[data-promo-slot]");
    if (!slots.length) {
      return;
    }
    var agora = Date.now();
    var mapa = {};
    for (var i = 0; i < promos.length; i += 1) {
      var p = promos[i] || {};
      var fimMs = p.fim_utc ? Date.parse(p.fim_utc) : null;
      if (fimMs && !isNaN(fimMs) && fimMs <= agora) {
        continue;
      }
      if (statusVertentes && statusVertentes[p.vertente_id] === "ISOLADA_P0") {
        continue;
      }
      var chave = p.vertente_id + ":" + p.plano_id;
      if (!mapa[chave]) {
        mapa[chave] = { dado: p, fimMs: fimMs };
      }
    }

    var contadores = [];
    for (var s = 0; s < slots.length; s += 1) {
      var slot = slots[s];
      var chaveSlot = slot.getAttribute("data-promo-slot");
      limparNo(slot);
      var oferta = mapa[chaveSlot];
      if (!oferta) {
        slot.hidden = true;
        continue;
      }
      slot.hidden = false;
      var d = oferta.dado;
      slot.appendChild(el("span", "promo-preco-antigo", formatarCentavos(d.preco_base_centavos) + "/mês"));
      slot.appendChild(el("strong", "promo-badge-inline", "Promo: " + formatarCentavos(d.preco_promocional_centavos) + "/mês (-" + formatarCentavos(d.economia_centavos) + ")"));
      if (oferta.fimMs) {
        var spanTimer = el("span", "promo-badge-inline", formatarContagem(oferta.fimMs - agora));
        slot.appendChild(spanTimer);
        contadores.push({ fimMs: oferta.fimMs, el: spanTimer });
      }
    }

    if (contadores.length) {
      var timer = window.setInterval(function () {
        var t = Date.now();
        var expirou = false;
        for (var k = 0; k < contadores.length; k += 1) {
          var rest = contadores[k].fimMs - t;
          if (rest <= 0) {
            expirou = true;
          } else {
            contadores[k].el.textContent = formatarContagem(rest);
          }
        }
        if (expirou) {
          window.clearInterval(timer);
          aplicarSeloInline(promos, statusVertentes);
        }
      }, 1000);
    }
  }

  function aplicarIndicadorMenu(promos, statusVertentes) {
    var agora = Date.now();
    var temAtiva = false;
    for (var i = 0; i < promos.length; i += 1) {
      var p = promos[i] || {};
      var fimMs = p.fim_utc ? Date.parse(p.fim_utc) : null;
      if (fimMs && !isNaN(fimMs) && fimMs <= agora) {
        continue;
      }
      if (statusVertentes && statusVertentes[p.vertente_id] === "ISOLADA_P0") {
        continue;
      }
      temAtiva = true;
      break;
    }
    var links = document.querySelectorAll("[data-nav-promocoes]");
    for (var j = 0; j < links.length; j += 1) {
      links[j].classList.toggle("tem-oferta", temAtiva);
      var dot = links[j].querySelector("[data-nav-promo-dot]");
      if (dot) {
        dot.hidden = !temAtiva;
      }
    }
  }

  function aplicarIsolamentoP0(statusVertentes) {
    if (!statusVertentes || typeof statusVertentes !== "object") {
      return;
    }
    var blocos = document.querySelectorAll("[data-vertente-bloco]");
    for (var i = 0; i < blocos.length; i += 1) {
      var bloco = blocos[i];
      var vid = bloco.getAttribute("data-vertente-bloco");
      if (statusVertentes[vid] !== "ISOLADA_P0") {
        continue;
      }
      var ctas = bloco.querySelectorAll("a.botao, button[data-edicao], [data-cta-vertente]");
      for (var c = 0; c < ctas.length; c += 1) {
        ctas[c].hidden = true;
        if (ctas[c].tagName === "BUTTON") {
          ctas[c].disabled = true;
        }
      }
      if (!bloco.querySelector(".isolada-aviso")) {
        bloco.appendChild(el("div", "isolada-aviso", "Manutenção temporária nesta vertente. As demais ofertas do Fluxo seguem disponíveis normalmente."));
      }
    }
  }

  function podeConsultarNuvem() {
    if (!protocoloWeb || typeof window.fetch !== "function") {
      return false;
    }
    var host = String(window.location.hostname || "").toLowerCase();
    return (window.location.protocol === "https:" && (host === "erpfluxo.com.br" || host === "www.erpfluxo.com.br"))
      || Boolean(cfg.permitirApiLocal);
  }

  /* As duas consultas públicas valem por 5 minutos na aba: navegar pelo site não repete o pedido. */
  var CHAVE_CACHE = "fluxo_publico_v1";
  var VALIDADE_CACHE_MS = 5 * 60 * 1000;

  function lerCache() {
    try {
      var c = JSON.parse(window.sessionStorage.getItem(CHAVE_CACHE) || "null");
      var idade = c ? Date.now() - c.quando : -1;
      if (idade >= 0 && idade < VALIDADE_CACHE_MS && Array.isArray(c.promos) && c.vertentes && typeof c.vertentes === "object") {
        return c;
      }
    } catch (_e) {
      /* sem armazenamento: consulta a nuvem */
    }
    return null;
  }

  function gravarCache(promos, vertentes) {
    try {
      window.sessionStorage.setItem(CHAVE_CACHE, JSON.stringify({ quando: Date.now(), promos: promos, vertentes: vertentes }));
    } catch (_e) {
      /* sem armazenamento: segue sem cache */
    }
  }

  function aplicar(promos, vertentes) {
    aplicarIsolamentoP0(vertentes);
    aplicarIndicadorMenu(promos, vertentes);
    aplicarSeloInline(promos, vertentes);
    renderizarPaginaPromocoes(promos, vertentes);
  }

  function iniciar() {
    if (!podeConsultarNuvem()) {
      return;
    }
    var guardado = lerCache();
    if (guardado) {
      aplicar(guardado.promos, guardado.vertentes);
      return;
    }
    var reqPromos = fetch(API_BASE + "/public/v1/promocoes-ativas", { method: "GET", cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });

    var reqStatus = fetch(API_BASE + "/public/v1/status-vertentes", { method: "GET", cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });

    Promise.all([reqPromos, reqStatus]).then(function (res) {
      var dadosPromo = res[0];
      var dadosStatus = res[1];
      var promos = dadosPromo && Array.isArray(dadosPromo.promocoes) ? dadosPromo.promocoes : [];
      var vertentes = dadosStatus && dadosStatus.vertentes && typeof dadosStatus.vertentes === "object" ? dadosStatus.vertentes : {};
      if (dadosPromo && dadosStatus) {
        gravarCache(promos, vertentes);
      }
      aplicar(promos, vertentes);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
