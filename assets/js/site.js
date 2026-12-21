/* Comportamento do site (JS externo; só createElement/textContent; sem dependências). */
(function () {
  "use strict";

  var cfg = window.FLUXO_SITE_CONFIG || {};
  var protocoloWeb = window.location.protocol === "http:" || window.location.protocol === "https:";
  var raiz = document.documentElement.getAttribute("data-raiz") || "./";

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

  /* Aberto direto do disco (file:///) não existe "index.html" automático: completa os links de pasta. */
  function linkDeArquivo(href) {
    var m = /^([^?#]*\/)([?#].*)?$/.exec(String(href || ""));
    if (!m || /^[a-z][a-z0-9+.\-]*:/i.test(href) || href.indexOf("//") === 0) {
      return href;
    }
    return m[1] + "index.html" + (m[2] || "");
  }

  function corrigirLink(a) {
    var href = a.getAttribute("href");
    var novo = linkDeArquivo(href);
    if (novo !== href) {
      a.setAttribute("href", novo);
    }
  }

  function ligarLinksDeArquivo() {
    if (window.location.protocol !== "file:") {
      return;
    }
    var links = document.querySelectorAll("a[href]");
    for (var i = 0; i < links.length; i += 1) {
      corrigirLink(links[i]);
    }
    /* Links criados ou alterados depois (demo, checkout, quiz, promoções) também são completados. */
    if (window.MutationObserver) {
      new window.MutationObserver(function (mudancas) {
        mudancas.forEach(function (mudanca) {
          var alvos = mudanca.type === "attributes" ? [mudanca.target] : Array.prototype.slice.call(mudanca.addedNodes);
          alvos.forEach(function (no) {
            if (!no.querySelectorAll) {
              return;
            }
            if (no.tagName === "A" && no.getAttribute("href")) {
              corrigirLink(no);
            }
            Array.prototype.forEach.call(no.querySelectorAll("a[href]"), corrigirLink);
          });
        });
      }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["href"] });
    }
  }

  function emailValido(email) {
    return /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email);
  }

  function formatarTelefoneComercial(bruto) {
    var d = String(bruto || "").replace(/\D/g, "");
    if (d.length === 13 && d.indexOf("55") === 0) {
      return "(" + d.slice(2, 4) + ") " + d.slice(4, 9) + "-" + d.slice(9);
    }
    if (d.length === 12 && d.indexOf("55") === 0) {
      return "(" + d.slice(2, 4) + ") " + d.slice(4, 8) + "-" + d.slice(8);
    }
    return "";
  }

  function linkWhatsapp(assunto) {
    var numero = String(cfg.whatsappComercial || "").replace(/\D/g, "");
    return /^55\d{10,11}$/.test(numero) ? "https://wa.me/" + numero + "?text=" + encodeURIComponent(assunto) : "";
  }

  /* "Falar com a equipe": WhatsApp quando preenchido no config_site.js; senão e-mail; senão o link do próprio HTML. */
  function ligarContato() {
    var email = String((cfg.fornecedor || {}).email || "").trim();
    var zapFmt = formatarTelefoneComercial(cfg.whatsappComercial);
    var links = document.querySelectorAll("[data-link-contato]");
    for (var i = 0; i < links.length; i += 1) {
      var assunto = links[i].getAttribute("data-contato-assunto") || "Quero falar sobre o Fluxo";
      var zap = linkWhatsapp(assunto);
      if (zap) {
        links[i].setAttribute("href", zap);
        links[i].setAttribute("target", "_blank");
        links[i].setAttribute("rel", "noopener noreferrer");
      } else if (emailValido(email)) {
        links[i].setAttribute("href", "mailto:" + email + "?subject=" + encodeURIComponent(assunto));
      }
    }
    var textos = document.querySelectorAll("[data-email-contato]");
    for (var j = 0; j < textos.length; j += 1) {
      if (emailValido(email)) {
        textos[j].textContent = email;
        textos[j].setAttribute("href", "mailto:" + email);
      }
    }
    var exibZap = document.querySelectorAll("[data-whatsapp-exibicao]");
    var geral = linkWhatsapp("Quero falar sobre o Fluxo");
    for (var w = 0; w < exibZap.length; w += 1) {
      if (zapFmt && geral) {
        exibZap[w].textContent = zapFmt;
        if (exibZap[w].tagName === "A") {
          exibZap[w].setAttribute("href", geral);
          exibZap[w].setAttribute("target", "_blank");
          exibZap[w].setAttribute("rel", "noopener noreferrer");
        }
        exibZap[w].hidden = false;
      }
    }
    /* As demos simulam a tela cheia do ERP e não carregam o CSS do site: sem botão flutuante lá. */
    var emDemo = /\/demo\//.test(window.location.pathname);
    if (geral && !emDemo) {
      var botao = el("a", "whats-flutuante", zapFmt ? "WhatsApp · " + zapFmt : "WhatsApp");
      botao.setAttribute("href", geral);
      botao.setAttribute("target", "_blank");
      botao.setAttribute("rel", "noopener noreferrer");
      botao.setAttribute("aria-label", "Falar com a equipe no WhatsApp" + (zapFmt ? " " + zapFmt : ""));
      document.body.appendChild(botao);
      evitarSobreposicaoWhats(botao);
    }
  }

  /* O botão flutuante do WhatsApp nunca cobre Total, "Ver na tela", legendas ou campos de formulário:
     quando o retângulo dele cruza um desses elementos visíveis, ele se recolhe (some e deixa clicar embaixo). */
  function evitarSobreposicaoWhats(botao) {
    var seletor = ".resumo-total, .prova-ver, .janela-legenda, figcaption, .prova-mini-botao, .prova-cartao-botao, " +
      ".janela-real-botao, .oferta-preco, .vc-cartao h3, input, select, textarea, .campo-rotulo, [data-evita-whats]";
    var agendado = false;
    function checar() {
      agendado = false;
      var r = botao.getBoundingClientRect();
      var alturaJanela = window.innerHeight || document.documentElement.clientHeight;
      var alvos = document.querySelectorAll(seletor);
      var cobre = false;
      for (var i = 0; i < alvos.length && !cobre; i += 1) {
        var a = alvos[i].getBoundingClientRect();
        if (a.width === 0 || a.height === 0 || a.bottom < 0 || a.top > alturaJanela) {
          continue;
        }
        cobre = a.left < r.right && a.right > r.left && a.top < r.bottom && a.bottom > r.top;
      }
      if (botao.classList.contains("whats-recuado") !== cobre) {
        botao.classList.toggle("whats-recuado", cobre);
      }
    }
    function agendar() {
      if (!agendado) {
        agendado = true;
        window.requestAnimationFrame(checar);
      }
    }
    window.addEventListener("scroll", agendar, { passive: true });
    window.addEventListener("resize", agendar, { passive: true });
    window.setTimeout(agendar, 400);
    window.setTimeout(agendar, 1500);
  }

  /* PWA: o manifesto e o modo offline só fazem sentido quando o site está publicado (http/https).
     Aberto direto do disco (file:///) o navegador bloqueia ambos; então nem tentamos, e nada dá erro. */
  function ligarPwa() {
    if (!protocoloWeb) {
      return;
    }
    if (!document.querySelector('link[rel="manifest"]')) {
      var link = document.createElement("link");
      link.rel = "manifest";
      link.href = raiz + "manifest.webmanifest";
      document.head.appendChild(link);
    }
    if ("serviceWorker" in navigator) {
      window.addEventListener("load", function () {
        navigator.serviceWorker.register(raiz + "sw.js").catch(function () {
          /* Sem modo offline neste navegador: o site continua funcionando normalmente. */
        });
      });
    }
  }

  function ligarMenu() {
    var botao = document.querySelector("[data-menu-botao]");
    var menu = document.getElementById("menu-principal");
    if (!botao || !menu) {
      return;
    }
    botao.addEventListener("click", function () {
      var aberto = menu.classList.toggle("aberto");
      botao.setAttribute("aria-expanded", aberto ? "true" : "false");
    });
    menu.addEventListener("click", function (ev) {
      if (ev.target && ev.target.tagName === "A") {
        menu.classList.remove("aberto");
        botao.setAttribute("aria-expanded", "false");
      }
    });
  }

  /* Endereço do instalador vindo de config_site.js: https://...exe ou caminho relativo do site terminando em .exe.
     Qualquer outra coisa (vazio, javascript:, outra extensão, "..") é ignorada e o botão abre a janela explicativa. */
  function urlInstaladorValida(bruta) {
    var url = String(bruta || "").trim();
    if (/^https:\/\/[^\s"'<>]+\.exe(\?[^\s"'<>]*)?$/i.test(url)) {
      return url;
    }
    if (/^(\.\/)?[A-Za-z0-9_\-/]+\.exe$/.test(url) && url.indexOf("..") < 0 && url.charAt(0) !== "/") {
      return raiz + url.replace(/^\.\//, "");
    }
    return "";
  }

  function abrirDialogoDownload(modo) {
    var d = document.getElementById("dialogo-download");
    if (!d) {
      return false;
    }
    var partes = d.querySelectorAll("[data-modo-download]");
    for (var i = 0; i < partes.length; i += 1) {
      partes[i].hidden = partes[i].getAttribute("data-modo-download") !== modo;
    }
    var titulo = d.querySelector("[data-download-titulo]");
    if (titulo) {
      titulo.textContent = modo === "baixando" ? "Seu download começou"
        : (titulo.getAttribute("data-titulo-local") || "Como baixar o Fluxo Pet Shop");
    }
    if (typeof d.showModal === "function") {
      if (!d.open) {
        d.showModal();
      }
    } else {
      d.setAttribute("open", "");
    }
    return true;
  }

  function ligarDialogoDownload() {
    var d = document.getElementById("dialogo-download");
    if (!d) {
      return;
    }
    var fechar = d.querySelectorAll("[data-fechar-dialogo]");
    for (var i = 0; i < fechar.length; i += 1) {
      fechar[i].addEventListener("click", function () {
        d.close();
      });
    }
    d.addEventListener("click", function (ev) {
      if (ev.target === d) {
        d.close(); /* clique fora da caixa fecha */
      }
    });
  }

  function ligarDownload() {
    var url = urlInstaladorValida(cfg.urlInstaladorPetShop);
    var urlHf = urlInstaladorValida(cfg.urlInstaladorHortifruti);
    var urlPf = urlInstaladorValida(cfg.urlInstaladorPerfumaria);
    var botoes = document.querySelectorAll("[data-download-direto]"); /* os demais botões levam a /baixar/ */
    var botoesHf = document.querySelectorAll("[data-download-direto-hortifruti]");
    var botoesPf = document.querySelectorAll("[data-download-direto-perfumaria]");
    var status = document.querySelectorAll("[data-download-status]");
    var statusHf = document.querySelectorAll("[data-download-status-hortifruti]");
    var statusPf = document.querySelectorAll("[data-download-status-perfumaria]");
    var i;
    var versoes = document.querySelectorAll("[data-versao-instalador]");
    for (i = 0; i < versoes.length; i += 1) {
      versoes[i].textContent = cfg.versaoInstaladorPetShop || "-";
    }
    var tamanhos = document.querySelectorAll("[data-tamanho-instalador]");
    for (i = 0; i < tamanhos.length; i += 1) {
      tamanhos[i].textContent = cfg.tamanhoInstaladorPetShop || "-";
    }
    var versoesHf = document.querySelectorAll("[data-versao-instalador-hortifruti]");
    for (i = 0; i < versoesHf.length; i += 1) {
      versoesHf[i].textContent = cfg.versaoInstaladorHortifruti || "-";
    }
    var tamanhosHf = document.querySelectorAll("[data-tamanho-instalador-hortifruti]");
    for (i = 0; i < tamanhosHf.length; i += 1) {
      tamanhosHf[i].textContent = cfg.tamanhoInstaladorHortifruti || "-";
    }
    var versoesPf = document.querySelectorAll("[data-versao-instalador-perfumaria]");
    for (i = 0; i < versoesPf.length; i += 1) {
      versoesPf[i].textContent = cfg.versaoInstaladorPerfumaria || "-";
    }
    var tamanhosPf = document.querySelectorAll("[data-tamanho-instalador-perfumaria]");
    for (i = 0; i < tamanhosPf.length; i += 1) {
      tamanhosPf[i].textContent = cfg.tamanhoInstaladorPerfumaria || "-";
    }
    for (i = 0; i < status.length; i += 1) {
      status[i].textContent = url
        ? "Download direto e gratuito. Depois de instalar, você tem 3 dias para usar tudo sem pagar nada."
        : "Clique em Baixar instalador para ver onde pegar o arquivo, baixar o guia completo ou testar a demonstração.";
    }
    for (i = 0; i < statusHf.length; i += 1) {
      statusHf[i].textContent = urlHf
        ? "Download direto e gratuito. Depois de instalar, você tem 3 dias para usar tudo sem pagar nada."
        : "Clique em Baixar instalador para ver o passo a passo de instalação no Windows 10 ou 11.";
    }
    for (i = 0; i < statusPf.length; i += 1) {
      statusPf[i].textContent = urlPf
        ? "Download direto e gratuito. Depois de instalar, você tem 3 dias para usar tudo sem pagar nada."
        : "Instalador unificado v0.15.0 em preparação na próxima etapa; teste o Demo Interativo agora.";
    }
    function conectarBotao(listaBotoes, destinoUrl) {
      for (var k = 0; k < listaBotoes.length; k += 1) {
        if (destinoUrl) {
          listaBotoes[k].setAttribute("href", destinoUrl);
          listaBotoes[k].setAttribute("download", "");
          listaBotoes[k].setAttribute("rel", "noopener");
        }
        listaBotoes[k].addEventListener("click", function (ev) {
          if (destinoUrl) {
            window.setTimeout(function () {
              abrirDialogoDownload("baixando");
            }, 50);
            return;
          }
          if (abrirDialogoDownload("local")) {
            ev.preventDefault();
          }
        });
      }
    }
    conectarBotao(botoes, url);
    conectarBotao(botoesHf, urlHf);
    conectarBotao(botoesPf, urlPf);
  }

  /* Decreto 7.962/2013: identificação do fornecedor no rodapé de todas as páginas (dados só no config_site.js). */
  function ligarFornecedor() {
    var f = cfg.fornecedor || {};
    var alvos = document.querySelectorAll("[data-fornecedor]");
    for (var i = 0; i < alvos.length; i += 1) {
      var partes = [];
      if (f.marca) {
        partes.push(String(f.marca));
      }
      if (/^CNPJ\s/.test(String(f.documento || ""))) {
        partes.push(String(f.documento));
      }
      if (f.cidade) {
        partes.push(String(f.cidade));
      }
      while (alvos[i].firstChild) {
        alvos[i].removeChild(alvos[i].firstChild);
      }
      alvos[i].appendChild(document.createTextNode(partes.join(" · ")));
      var email = String(f.email || "").trim();
      if (/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) {
        alvos[i].appendChild(document.createTextNode(" · "));
        var a = document.createElement("a");
        a.href = "mailto:" + email;
        a.textContent = email;
        alvos[i].appendChild(a);
      }
      if (f.atendimento) {
        alvos[i].appendChild(document.createTextNode(" · " + String(f.atendimento)));
      }
      ligarAvisoAntigolpe(alvos[i]);
    }
  }

  /* v0.15.3: aviso anti-golpe no rodapé de todas as páginas — o número oficial vem só do config_site.js. */
  function ligarAvisoAntigolpe(rodapeFornecedor) {
    if (rodapeFornecedor.hasAttribute("data-sem-antigolpe") || !rodapeFornecedor.parentNode) {
      return;
    }
    var exib = formatarTelefoneComercial(cfg.whatsappComercial);
    if (!exib) {
      return;
    }
    var p = document.createElement("p");
    p.className = "rodape-antigolpe";
    p.setAttribute("data-antigolpe", "1");
    p.textContent = "Cuidado com golpes: nosso único WhatsApp oficial é " + exib + ".";
    rodapeFornecedor.parentNode.insertBefore(p, rodapeFornecedor.nextSibling);
  }

  function estrelas(n) {
    var s = "";
    for (var i = 0; i < 5; i += 1) {
      s += i < n ? "★" : "☆";
    }
    return s;
  }

  function mostrarAvaliacoes(lista, alvo, vazio) {
    var secao = document.getElementById("avaliacoes");
    var links = document.querySelectorAll("[data-avaliacoes-link]");
    if (!Array.isArray(lista) || !lista.length) {
      if (secao) {
        secao.hidden = true;
      }
      for (var k = 0; k < links.length; k += 1) {
        links[k].hidden = true;
      }
      return;
    }
    var validas = [];
    for (var i = 0; i < lista.length; i += 1) {
      var a = lista[i] || {};
      var nota = parseInt(a.nota, 10);
      if (nota >= 1 && nota <= 5 && typeof a.comentario === "string" && a.comentario.trim().length >= 10) {
        validas.push(a);
      }
    }
    if (!validas.length) {
      if (secao) {
        secao.hidden = true;
      }
      return;
    }
    if (secao) {
      secao.hidden = false;
    }
    for (var m = 0; m < links.length; m += 1) {
      links[m].hidden = false;
    }
    vazio.hidden = true;
    alvo.hidden = false;
    for (var j = 0; j < validas.length && j < 9; j += 1) {
      var item = el("article", "avaliacao");
      var est = el("div", "estrelas", estrelas(parseInt(validas[j].nota, 10)));
      est.setAttribute("aria-label", validas[j].nota + " de 5 estrelas");
      item.appendChild(est);
      item.appendChild(el("blockquote", "", validas[j].comentario));
      var rod = el("footer", "", String(validas[j].nome_exibicao || "Cliente") + (validas[j].cidade ? " · " + validas[j].cidade : ""));
      item.appendChild(rod);
      item.appendChild(el("span", "avaliacao-selo", "Cliente verificado"));
      alvo.appendChild(item);
    }
  }

  function ligarAvaliacoes() {
    var secao = document.getElementById("avaliacoes");
    var alvo = document.getElementById("avaliacoes-lista");
    var vazio = document.getElementById("avaliacoes-vazio");
    if (secao) {
      secao.hidden = true;
    }
    if (!alvo || !vazio || !protocoloWeb || !window.fetch) {
      return; /* Sem http/fetch ou sem avaliações aprovadas: seção permanece oculta. */
    }
    fetch(raiz + "dados/avaliacoes.json", { cache: "no-store" })
      .then(function (r) {
        return r.ok ? r.json() : [];
      })
      .then(function (dados) {
        var lista = Array.isArray(dados) ? dados : (dados && Array.isArray(dados.avaliacoes) ? dados.avaliacoes : []);
        mostrarAvaliacoes(lista, alvo, vazio);
      })
      .catch(function () {
        if (secao) {
          secao.hidden = true;
        }
      });
  }

  function ligarImprimir() {
    var botoes = document.querySelectorAll("[data-imprimir]");
    for (var i = 0; i < botoes.length; i += 1) {
      botoes[i].addEventListener("click", function () {
        window.print();
      });
    }
  }

  function ligarAno() {
    var alvos = document.querySelectorAll("[data-ano]");
    for (var i = 0; i < alvos.length; i += 1) {
      alvos[i].textContent = String(new Date().getFullYear());
    }
  }

  /* v0.13.39 — Simulador Honesto de Payback em centavos inteiros (Regra C7: exemplo ilustrativo). */
  function ligarPayback() {
    var caixas = document.querySelectorAll("[data-payback-box]");
    if (!caixas.length) {
      return;
    }
    function moeda(c) {
      var abs = Math.max(0, Math.round(c));
      var r = Math.floor(abs / 100);
      var k = abs % 100;
      return "R$ " + String(r).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "," + (k < 10 ? "0" + k : String(k));
    }
    function atualizar(caixa) {
      var precoCent = parseInt(caixa.getAttribute("data-payback-preco"), 10) || 6999;
      var unidade = caixa.getAttribute("data-payback-unidade") || "vendas";
      var unidadeSing = caixa.getAttribute("data-payback-unidade-sing") || "venda";
      var input = caixa.querySelector("[data-payback-ticket]");
      var saida = caixa.querySelector("[data-payback-resultado]");
      if (!input || !saida) {
        return;
      }
      var ticketReais = parseInt(String(input.value || "0").replace(/[^\d]/g, ""), 10) || 0;
      var ticketCent = Math.max(100, ticketReais * 100);
      var qtdInteira = Math.ceil(precoCent / ticketCent);
      var qtdTexto = qtdInteira <= 1
        ? "menos de 1 " + unidadeSing + "/mês"
        : (precoCent < ticketCent * qtdInteira ? "menos de " + qtdInteira + " " + unidade + "/mês" : qtdInteira + " " + unidade + "/mês");
      saida.textContent = "Com ticket médio de " + moeda(ticketCent) + ", a assinatura de " + moeda(precoCent) + "/mês equivale a " + qtdTexto + " (estimativa ilustrativa).";
    }
    for (var i = 0; i < caixas.length; i += 1) {
      (function (caixa) {
        var input = caixa.querySelector("[data-payback-ticket]");
        if (input) {
          input.addEventListener("input", function () {
            atualizar(caixa);
          });
        }
        atualizar(caixa);
      })(caixas[i]);
    }
  }

  ligarPwa();
  document.addEventListener("DOMContentLoaded", function () {
    ligarLinksDeArquivo();
    ligarMenu();
    ligarDialogoDownload();
    ligarDownload();
    ligarFornecedor();
    ligarContato();
    ligarAvaliacoes();
    ligarImprimir();
    ligarAno();
    ligarPayback();
  });
})();

/* v0.13.22 — "Tudo o que vem no Fluxo": abas acessíveis (setas, Home/End). Sem JS, todos os grupos ficam visíveis. */
(function () {
  "use strict";

  function iniciarAbas(lista) {
    var abas = Array.prototype.slice.call(lista.querySelectorAll('[role="tab"]'));
    if (!abas.length) { return; }

    function ativar(alvo, focar) {
      abas.forEach(function (aba) {
        var ligada = aba === alvo;
        aba.setAttribute("aria-selected", ligada ? "true" : "false");
        aba.tabIndex = ligada ? 0 : -1;
        var painel = document.getElementById(aba.getAttribute("aria-controls"));
        if (painel) { painel.hidden = !ligada; }
      });
      if (focar) { alvo.focus(); }
    }

    abas.forEach(function (aba, i) {
      aba.addEventListener("click", function () { ativar(aba, false); });
      aba.addEventListener("keydown", function (ev) {
        var destino = null;
        if (ev.key === "ArrowRight" || ev.key === "ArrowDown") { destino = abas[(i + 1) % abas.length]; }
        else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") { destino = abas[(i - 1 + abas.length) % abas.length]; }
        else if (ev.key === "Home") { destino = abas[0]; }
        else if (ev.key === "End") { destino = abas[abas.length - 1]; }
        if (destino) { ev.preventDefault(); ativar(destino, true); }
      });
    });
    var inicial = abas.filter(function (a) { return a.getAttribute("aria-selected") === "true"; })[0] || abas[0];
    ativar(inicial, false);
  }

  function iniciar() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-tf-abas]"), iniciarAbas);
  }

  if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", iniciar); }
  else { iniciar(); }
})();

/* v0.13.34 — Tracking First-Party do funil (POST /public/v1/eventos-funil, zero PII, zero script externo). */
(function () {
  "use strict";

  var cfg = window.FLUXO_SITE_CONFIG || {};
  var API_BASE = String(cfg.urlApiCheckout || "https://fluxo-api-cliente-45065395815.southamerica-east1.run.app").replace(/\/+$/, "");
  var EVENTOS_OK = { visita: true, demo_iniciado: true, quiz_concluido: true, download_24h: true, checkout_iniciado: true };
  var VERTENTES_OK = { petshop: true, banho_tosa: true, petshop_completo: true, hortifruti: true, perfumaria: true, geral: true };
  var UTMS = ["utm_source", "utm_medium", "utm_campaign", "utm_content"];
  var RE_UTM = /^[a-z0-9][a-z0-9_.\-]{0,39}$/;
  var RE_PII = /@|\d{8,}|\d{3}\.\d{3}\.\d{3}|\(\d{2}\)/;

  function limparUtm(valor) {
    var v = String(valor || "").trim().toLowerCase();
    if (!v || RE_PII.test(v) || !RE_UTM.test(v)) {
      return "";
    }
    return v;
  }

  function capturarUtms() {
    var salvo = {};
    try {
      var bruto = window.sessionStorage.getItem("fluxo_utms_v1");
      if (bruto) {
        salvo = JSON.parse(bruto) || {};
      }
    } catch (_e) {
      salvo = {};
    }
    try {
      var params = new URLSearchParams(window.location.search);
      var mudou = false;
      for (var i = 0; i < UTMS.length; i += 1) {
        var chave = UTMS[i];
        var limpo = limparUtm(params.get(chave));
        if (limpo) {
          salvo[chave] = limpo;
          mudou = true;
        }
      }
      if (mudou) {
        window.sessionStorage.setItem("fluxo_utms_v1", JSON.stringify(salvo));
      }
    } catch (_e2) {
      /* sessionStorage indisponível */
    }
    return salvo;
  }

  function vertenteDaPagina(explicita) {
    var v = String(explicita || document.documentElement.getAttribute("data-vertente") || "").trim().toLowerCase();
    if (VERTENTES_OK[v]) {
      return v;
    }
    var p = String(window.location.pathname || "").toLowerCase();
    if (p.indexOf("perfumaria") >= 0) {
      return "perfumaria";
    }
    if (p.indexOf("hortifruti") >= 0) {
      return "hortifruti";
    }
    if (p.indexOf("banho-tosa") >= 0) {
      return "banho_tosa";
    }
    if (p.indexOf("petshop") >= 0) {
      return "petshop";
    }
    return "geral";
  }

  function podeEnviarFunil() {
    if (typeof window.fetch !== "function") {
      return false;
    }
    var host = String(window.location.hostname || "").toLowerCase();
    return (window.location.protocol === "https:" && (host === "erpfluxo.com.br" || host === "www.erpfluxo.com.br"))
      || Boolean(cfg.permitirApiLocal);
  }

  function enviarEventoFunil(evento, vertenteExplicita) {
    if (!EVENTOS_OK[evento] || !podeEnviarFunil()) {
      return;
    }
    var utms = capturarUtms();
    var payload = {
      evento: evento,
      vertente_id: vertenteDaPagina(vertenteExplicita)
    };
    for (var i = 0; i < UTMS.length; i += 1) {
      var k = UTMS[i];
      if (utms[k]) {
        payload[k] = utms[k];
      }
    }
    try {
      fetch(API_BASE + "/public/v1/eventos-funil", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        keepalive: true
      }).catch(function () {
        /* falha silenciosa: nunca bloqueia a navegação */
      });
    } catch (_err) {
      /* sem rede */
    }
  }

  window.fluxoEnviarEventoFunil = enviarEventoFunil;

  /* Uma contagem por visita: o botão que leva a /baixar/ e o botão de lá não podem contar duas vezes. */
  function contarDownload() {
    try {
      if (window.sessionStorage.getItem("fluxo_download_contado")) {
        return;
      }
      window.sessionStorage.setItem("fluxo_download_contado", "1");
    } catch (_e) {
      /* sessionStorage indisponível: conta mesmo assim */
    }
    var vAtual = vertenteDaPagina();
    enviarEventoFunil(
      "download_24h",
      vAtual === "banho_tosa" ? "banho_tosa" : (vAtual === "hortifruti" ? "hortifruti" : (vAtual === "perfumaria" ? "perfumaria" : "petshop"))
    );
  }

  document.addEventListener("DOMContentLoaded", function () {
    capturarUtms();
    enviarEventoFunil("visita");
    var downloads = document.querySelectorAll("[data-download-petshop], [data-download-hortifruti], [data-download-perfumaria]");
    for (var i = 0; i < downloads.length; i += 1) {
      downloads[i].addEventListener("click", contarDownload);
    }
    var demos = document.querySelectorAll('a[href*="demo/"]');
    for (var j = 0; j < demos.length; j += 1) {
      demos[j].addEventListener("click", function (ev) {
        var href = String(ev.currentTarget.getAttribute("href") || "");
        var vDemo = href.indexOf("banho-tosa") >= 0 ? "banho_tosa"
          : (href.indexOf("hortifruti") >= 0 ? "hortifruti"
            : (href.indexOf("perfumaria") >= 0 ? "perfumaria" : "petshop"));
        enviarEventoFunil("demo_iniciado", vDemo);
      });
    }
  });
})();

/* v0.15.1 — Código de parceiro (?parc=PARC-XXXX): vale por 30 dias neste aparelho e preenche sozinho o campo do
 * checkout e do app do celular. Só o código (sem dados pessoais) fica guardado; nunca é enviado a terceiros. */
(function () {
  "use strict";

  var CHAVE = "fluxo_parc_v1";
  var VALIDADE_MS = 30 * 24 * 60 * 60 * 1000;
  var RE_PARC = /^PARC-[A-Z0-9]{2,20}$/;

  function normalizar(bruto) {
    var v = String(bruto || "").trim().toUpperCase();
    return RE_PARC.test(v) ? v : "";
  }

  function lerSalvo() {
    try {
      var bruto = window.localStorage.getItem(CHAVE);
      if (!bruto) {
        return "";
      }
      var d = JSON.parse(bruto) || {};
      var codigo = normalizar(d.codigo);
      if (!codigo || !(Number(d.expira_ms) > Date.now())) {
        window.localStorage.removeItem(CHAVE);
        return "";
      }
      return codigo;
    } catch (_e) {
      return "";
    }
  }

  function capturar() {
    try {
      var novo = normalizar(new URLSearchParams(window.location.search).get("parc"));
      if (novo) {
        window.localStorage.setItem(CHAVE, JSON.stringify({ codigo: novo, expira_ms: Date.now() + VALIDADE_MS }));
        return novo;
      }
    } catch (_e) {
      /* armazenamento indisponível: o código só vale nesta visita */
    }
    return lerSalvo();
  }

  window.fluxoParceiroSalvo = function () {
    return lerSalvo();
  };
  window.fluxoParceiroNormalizar = normalizar;
  capturar();
})();
