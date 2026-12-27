/* Base para anúncios pagos (Meta Ads e Google Ads). Sem os IDs do config_site.js, NADA externo é carregado e nenhum
 * evento sai do site: só a origem da campanha fica guardada nesta aba (sessionStorage) para ir na mensagem do WhatsApp.
 * Com os IDs preenchidos, o visitante escolhe no aviso de cookies antes de qualquer medição. Guia: TRAFEGO_PAGO_IDS.md */
(function () {
  "use strict";

  var cfg = window.FLUXO_SITE_CONFIG || {};
  var CHAVE = "fluxo_campanha_v1";
  var CHAVE_SISTEMA = "fluxo_ultimo_sistema_v1";
  var CHAVE_ESCOLHA = "fluxo_anuncios_v1";
  var UTMS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];
  var CLIQUES = ["gclid", "fbclid"];
  var RE_UTM = /^[\wÀ-ÿ .+\-|:]{1,100}$/;
  var RE_CLIQUE = /^[\w.\-]{8,500}$/;
  var RE_PII = /@|\d{3}\.\d{3}\.\d{3}-?\d{2}|\(\d{2}\)/; /* e-mail, CPF ou telefone colado na URL nunca é guardado */

  var idMeta = validar(cfg.META_PIXEL_ID, /^\d{10,20}$/);
  var idAds = validar(cfg.GOOGLE_ADS_ID, /^AW-\d{6,15}$/);
  var rotuloLead = validar(cfg.GOOGLE_ADS_LABEL_LEAD, /^[\w\-]{6,60}$/);
  var medindo = false;

  function validar(valor, formato) {
    var v = String(valor || "").trim();
    return formato.test(v) ? v : "";
  }

  function ler(armazem, chave) {
    try {
      return window[armazem].getItem(chave) || "";
    } catch (_e) {
      return "";
    }
  }

  function gravar(armazem, chave, valor) {
    try {
      window[armazem].setItem(chave, valor);
    } catch (_e) {
      /* navegador sem armazenamento: segue sem guardar */
    }
  }

  /* ---------- Origem da visita ---------- */
  function sistemaDaPagina() {
    var nomes = window.FLUXO_SISTEMAS || {};
    var partes = window.location.pathname.split("/");
    for (var i = 0; i < partes.length; i += 1) {
      if (Object.prototype.hasOwnProperty.call(nomes, partes[i])) {
        return nomes[partes[i]];
      }
    }
    return "";
  }

  function campanha() {
    try {
      var v = JSON.parse(ler("sessionStorage", CHAVE) || "{}");
      return v && typeof v === "object" ? v : {};
    } catch (_e) {
      return {};
    }
  }

  /* Um anúncio novo substitui o anterior inteiro; navegar sem parâmetros não apaga nada. */
  function capturar() {
    var params = new URLSearchParams(window.location.search);
    var nova = {};
    UTMS.concat(CLIQUES).forEach(function (chave) {
      var v = String(params.get(chave) || "").trim();
      if ((CLIQUES.indexOf(chave) >= 0 ? RE_CLIQUE : RE_UTM).test(v) && (CLIQUES.indexOf(chave) >= 0 || !RE_PII.test(v))) {
        nova[chave] = v;
      }
    });
    var sistema = sistemaDaPagina();
    if (Object.keys(nova).length) {
      nova.sistema = sistema;
      gravar("sessionStorage", CHAVE, JSON.stringify(nova));
    }
    if (sistema) {
      gravar("sessionStorage", CHAVE_SISTEMA, sistema);
    }
  }

  function veioDeAnuncio(c) {
    return UTMS.concat(CLIQUES).some(function (k) { return Boolean(c[k]); });
  }

  function frasePara(c) {
    var sistema = c.sistema || sistemaDaPagina() || ler("sessionStorage", CHAVE_SISTEMA);
    if (veioDeAnuncio(c)) {
      return sistema ? "vim pelo anúncio de " + sistema : "vim pelo anúncio";
    }
    return sistema ? "sobre " + sistema : "";
  }

  /* ---------- WhatsApp da equipe (os links que mandam mensagem para outras pessoas não mudam) ---------- */
  function ehWhatsDaEquipe(link) {
    var numero = String(cfg.whatsappComercial || "").replace(/\D/g, "");
    return Boolean(numero) && link.hostname === "wa.me" && link.pathname.replace(/\D/g, "") === numero;
  }

  function anotarOrigem(link) {
    var frase = frasePara(campanha());
    var url = new URL(link.href);
    var texto = url.searchParams.get("text") || "";
    if (!frase || !texto || texto.indexOf(frase) >= 0 || /LGPD/.test(texto)) {
      return;
    }
    link.href = url.origin + url.pathname + "?text=" + encodeURIComponent(texto + " (" + frase + ")");
  }

  /* ---------- Eventos ---------- */
  function detalhes() {
    var c = campanha();
    return { content_name: sistemaDaPagina() || c.sistema || "Fluxo", content_category: "sistema de gestão" };
  }

  function enviar(evento) {
    if (!medindo) {
      return;
    }
    var d = detalhes();
    if (idMeta && window.fbq) {
      window.fbq("track", evento, d);
    }
    if (idAds && window.gtag) {
      if (evento === "Lead" && rotuloLead) {
        window.gtag("event", "conversion", { send_to: idAds + "/" + rotuloLead });
      }
      window.gtag("event", { Lead: "generate_lead", StartTrial: "start_trial", InitiateCheckout: "begin_checkout" }[evento],
        { send_to: idAds, item_name: d.content_name });
    }
  }

  function ehTesteGratis(link) {
    return /\.exe$/i.test(link.pathname) || /\/app-camelo\/(index\.html)?$/.test(link.pathname) ||
      /\/app-banho-tosa\/(index\.html)?$/.test(link.pathname);
  }

  function aoClicar(ev) {
    var link = ev.target && ev.target.closest ? ev.target.closest("a[href]") : null;
    if (!link) {
      return;
    }
    if (ehWhatsDaEquipe(link)) {
      anotarOrigem(link);
      enviar("Lead");
    } else if (ehTesteGratis(link)) {
      enviar("StartTrial");
    } else if (/\/assinar\/(index\.html)?$/.test(link.pathname) && !/\/assinar\//.test(window.location.pathname)) {
      enviar("InitiateCheckout");
    }
  }

  /* ---------- Scripts externos: só com ID preenchido e com o "Aceitar" do visitante ---------- */
  function carregar(endereco) {
    var s = document.createElement("script");
    s.async = true;
    s.src = endereco;
    document.head.appendChild(s);
  }

  function ligarMedicao() {
    if (medindo) {
      return;
    }
    medindo = true;
    if (idMeta) {
      var fbq = window.fbq = function () {
        if (fbq.callMethod) {
          fbq.callMethod.apply(fbq, arguments);
        } else {
          fbq.queue.push(arguments);
        }
      };
      window._fbq = fbq;
      fbq.push = fbq;
      fbq.loaded = true;
      fbq.version = "2.0";
      fbq.queue = [];
      fbq("set", "autoConfig", false, idMeta); /* nada de ler botões e formulários da página sozinho */
      fbq("init", idMeta);
      fbq("track", "PageView");
      carregar("https://connect.facebook.net/pt_BR/fbevents.js");
    }
    if (idAds) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag("js", new Date());
      window.gtag("config", idAds);
      carregar("https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(idAds));
    }
  }

  function perguntar() {
    var caixa = document.createElement("section");
    caixa.className = "aviso-anuncios";
    caixa.setAttribute("aria-label", "Cookies de anúncios");
    var texto = document.createElement("p");
    texto.textContent = "Podemos usar cookies da Meta e do Google para saber qual anúncio trouxe você? O site funciona igual se você recusar.";
    caixa.appendChild(texto);
    [["Recusar", "nao", "botao botao-secundario botao-pequeno"], ["Aceitar", "sim", "botao botao-primario botao-pequeno"]].forEach(function (b) {
      var botao = document.createElement("button");
      botao.type = "button";
      botao.className = b[2];
      botao.textContent = b[0];
      botao.addEventListener("click", function () {
        gravar("localStorage", CHAVE_ESCOLHA, b[1]);
        caixa.remove();
        if (b[1] === "sim") {
          ligarMedicao();
        }
      });
      caixa.appendChild(botao);
    });
    document.body.appendChild(caixa);
  }

  function iniciar() {
    capturar();
    document.addEventListener("click", aoClicar, true);
    document.addEventListener("auxclick", aoClicar, true);
    if (!idMeta && !idAds) {
      return;
    }
    var escolha = ler("localStorage", CHAVE_ESCOLHA);
    if (escolha === "sim") {
      ligarMedicao();
    } else if (escolha !== "nao") {
      perguntar();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
