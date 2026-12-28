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
    /* data-sem-whats-fluxo: no catálogo da loja o cliente fala com a LOJA, nunca com a equipe do Fluxo. */
    /* As demos simulam a tela cheia do ERP e não carregam o CSS do site: sem botão flutuante lá. */
    var emDemo = /\/demo\//.test(window.location.pathname);
    if (geral && !emDemo && !document.body.hasAttribute("data-sem-whats-fluxo")) {
      var botao = el("a", "whats-flutuante", "WhatsApp");
      if (zapFmt) {
        botao.appendChild(el("span", "whats-numero", " · " + zapFmt)); /* na barra do celular fica só "WhatsApp" */
      }
      botao.setAttribute("href", geral);
      botao.setAttribute("target", "_blank");
      botao.setAttribute("rel", "noopener noreferrer");
      botao.setAttribute("aria-label", "Falar com a equipe no WhatsApp" + (zapFmt ? " " + zapFmt : ""));
      posicionarWhats(botao);
      evitarSobreposicaoWhats(botao);
    }
  }

  /* Galerias curtas: depois que a página abriu, busca as telas que faltam para ninguém rolar até um cartão vazio.
     Quem está economizando dados continua recebendo cada tela só quando chega perto dela. */
  function adiantarGalerias() {
    var rede = navigator.connection || {};
    var imagens = document.querySelectorAll(".provas-grade-alinhada img[loading=lazy], .galeria-celular img[loading=lazy]");
    if (rede.saveData || imagens.length > 12) {
      return;
    }
    window.setTimeout(function () {
      Array.prototype.forEach.call(imagens, function (img) { img.loading = "eager"; });
    }, 600);
  }
  window.addEventListener("load", adiantarGalerias);

  /* No celular e no /assinar/ o botão fica dentro da barra do topo: ali ele nunca passa por cima de texto nem do Total.
     No computador, nas outras páginas, continua flutuando no canto. Página sem barra: vai para o fim da página, no fluxo. */
  function posicionarWhats(botao) {
    var menu = document.querySelector(".topo-linha [data-menu-botao]");
    var barra = menu ? menu.closest(".topo-linha") : null; /* apps do dono e do parceiro: a barra já tem o selo de internet */
    var estreita = window.matchMedia("(max-width: 900px)");
    var noCheckout = !!document.querySelector(".resumo-total");
    function aplicar() {
      var fixo = !estreita.matches && !noCheckout;
      botao.classList.toggle("whats-no-topo", !fixo && !!barra);
      botao.classList.toggle("whats-no-fim", !fixo && !barra);
      if (!fixo && barra) {
        menu.parentNode.insertBefore(botao, menu);
      } else {
        document.body.appendChild(botao);
      }
    }
    aplicar();
    estreita.addEventListener("change", aplicar);
  }

  /* O botão flutuante do WhatsApp nunca cobre Total, "Ver na tela", legendas, campos nem texto nenhum da página:
     quando o retângulo dele cruza qualquer um deles, ele se recolhe (some e deixa clicar embaixo). */
  function evitarSobreposicaoWhats(botao) {
    var seletor = ".resumo-total, .prova-ver, .janela-legenda, figcaption, .prova-mini-botao, .prova-cartao-botao, " +
      ".janela-real-botao, .oferta-preco, .vc-cartao h3, input, select, textarea, .campo-rotulo, [data-evita-whats]";
    var agendado = false;
    /* A lista acima não conhece todo título, parágrafo e botão do site: aqui olhamos o que está mesmo embaixo dele. */
    function temConteudoEmbaixo(r) {
      var colunas = [0.04, 0.2, 0.4, 0.6, 0.8, 0.96];
      var alturas = [0.08, 0.5, 0.92];
      var vistos = [];
      for (var c = 0; c < colunas.length; c += 1) {
        for (var h = 0; h < alturas.length; h += 1) {
          var pilha = document.elementsFromPoint(r.left + r.width * colunas[c], r.top + r.height * alturas[h]);
          var alvo = pilha[0] && botao.contains(pilha[0]) ? pilha.filter(function (e) { return !botao.contains(e); })[0] : pilha[0];
          if (!alvo || vistos.indexOf(alvo) >= 0) {
            continue;
          }
          vistos.push(alvo);
          if (alvo.matches(".botao, button, input, select, textarea") || textoCruza(alvo, r)) {
            return true;
          }
        }
      }
      return false;
    }
    function textoCruza(elemento, r) {
      for (var no = elemento.firstChild; no; no = no.nextSibling) {
        if (no.nodeType !== 3 || !no.data.trim()) {
          continue;
        }
        var faixa = document.createRange();
        faixa.selectNodeContents(no);
        var linhas = faixa.getClientRects();
        for (var i = 0; i < linhas.length; i += 1) {
          if (linhas[i].left < r.right && linhas[i].right > r.left && linhas[i].top < r.bottom && linhas[i].bottom > r.top) {
            return true;
          }
        }
      }
      return false;
    }
    function checar() {
      agendado = false;
      if (botao.classList.contains("whats-no-topo") || botao.classList.contains("whats-no-fim")) {
        botao.classList.remove("whats-recuado");
        return;
      }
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
      cobre = cobre || temConteudoEmbaixo(r);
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
    document.addEventListener("click", function () { window.setTimeout(agendar, 60); }); /* abas e perguntas mudam o que está embaixo */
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
      if (ev.target && ev.target.closest && ev.target.closest("a")) {
        menu.classList.remove("aberto");
        botao.setAttribute("aria-expanded", "false");
      }
    });
    ligarMegaMenu(menu);
  }

  /* Painel suspenso de "Sistemas": 15 sistemas em 3 colunas. Mora aqui (e não no HTML) para que a página de um sistema
     nunca cite outro no próprio texto. Sem este script, "Sistemas" segue como link para a lista da página inicial. */
  var MEGA_COLUNAS = [
    ["Pet & Beleza", [
      ["banho-tosa", "Banho & Tosa", "Agenda, fichas e Táxi Dog"],
      ["petshop", "Pet Shop & Casa de Ração", "Balcão, granel e entregas"],
      ["combo-pet", "Combo Pet (Loja + Banho)", "Os dois no mesmo caixa"],
      ["beleza", "Beleza, Barbearia & Estética", "Agenda, comanda e comissões"]
    ]],
    ["Varejo & Comércio", [
      ["hortifruti", "Hortifrúti & Mercearia", "Peso, validade e perdas"],
      ["perfumaria", "Perfumaria & Cosméticos", "Kits, vale-presente e revista"],
      ["mercado", "Mercado & Mercearia", "Leve 3 Pague 2 e busca-preço"],
      ["papelaria", "Papelaria & Armarinho", "Lista escolar e xerox"],
      ["moda", "Moda, Roupas & Calçados", "Grade, malinha e trocas"],
      ["construcao", "Material de Construção", "Conta de m² e entrega em obra"]
    ]],
    ["Alimentação, Serviços & Rua", [
      ["acaiteria", "Açaiteria & Sorveteria", "Copo montado e self-service"],
      ["lanchonete", "Hamburgueria & Lanchonete", "Tela de cozinha e combos"],
      ["adega", "Distribuidora & Adega", "Gelada, cascos e combos"],
      ["assistencia", "Assistência Técnica", "Ordem de serviço e garantia"],
      ["camelo", "Camelô & Ambulante (App)", "Só no celular, sem computador"]
    ]]
  ];

  /* Pasta → nome do sistema, para o conversao.js dizer no WhatsApp de qual página a pessoa veio. */
  window.FLUXO_SISTEMAS = {};
  MEGA_COLUNAS.forEach(function (coluna) {
    coluna[1].forEach(function (s) { window.FLUXO_SISTEMAS[s[0]] = s[1].replace(" (App)", ""); });
  });

  function montarMegaMenu(aqui) {
    var painel = el("div", "mega");
    painel.id = "mega-sistemas";
    var colunas = el("div", "mega-colunas");
    MEGA_COLUNAS.forEach(function (coluna, n) {
      var bloco = el("div", "mega-coluna");
      var titulo = el("p", "mega-titulo", coluna[0]);
      titulo.id = "mega-titulo-" + (n + 1);
      var lista = el("ul", "mega-lista");
      lista.setAttribute("aria-labelledby", titulo.id);
      coluna[1].forEach(function (item) {
        var li = el("li");
        var link = el("a", "mega-item");
        link.href = raiz + item[0] + "/";
        if (item[0] === aqui) {
          link.setAttribute("aria-current", "page");
        }
        link.appendChild(el("span", "mega-nome", item[1]));
        link.appendChild(el("span", "mega-sub", item[2]));
        li.appendChild(link);
        lista.appendChild(li);
      });
      bloco.appendChild(titulo);
      bloco.appendChild(lista);
      colunas.appendChild(bloco);
    });
    painel.appendChild(colunas);
    var pe = el("div", "mega-pe");
    var diagnostico = el("a", "mega-pe-link mega-pe-destaque", "Não sabe qual escolher? Faça o diagnóstico rápido →");
    diagnostico.href = raiz + "diagnostico/";
    var comparar = el("a", "mega-pe-link", "Comparar todas as ofertas");
    comparar.href = raiz + "comparar/";
    pe.appendChild(diagnostico);
    pe.appendChild(comparar);
    painel.appendChild(pe);
    return painel;
  }

  function ligarMegaMenu(menu) {
    var link = menu.querySelector("[data-mega-sistemas]");
    if (!link) {
      return;
    }
    var item = link.parentNode;
    var pastas = [];
    MEGA_COLUNAS.forEach(function (coluna) {
      coluna[1].forEach(function (s) { pastas.push(s[0]); });
    });
    /* A pasta logo abaixo da raiz do site: "/adega/" → "adega" (vale também aberto do disco). */
    var partes = window.location.pathname.replace(/[^/]*$/, "").split("/").filter(Boolean);
    var nivel = (raiz.match(/\.\.\//g) || []).length;
    var pasta = nivel === 1 ? partes[partes.length - 1] : "";
    var aqui = pastas.indexOf(pasta) >= 0 ? pasta : "";
    var gatilho = el("button", "menu-sistemas", "Sistemas");
    gatilho.type = "button";
    gatilho.setAttribute("aria-expanded", "false");
    gatilho.setAttribute("aria-controls", "mega-sistemas");
    gatilho.classList.toggle("menu-sistemas-aqui", !!aqui);
    item.classList.add("menu-item-mega");
    item.replaceChild(gatilho, link);
    item.appendChild(montarMegaMenu(aqui));

    var largo = window.matchMedia("(min-width: 901px)");
    var espera = 0;
    var porMouse = false; /* aberto só por passar o mouse: o clique seguinte fixa, em vez de fechar */
    function aberto() {
      return item.classList.contains("mega-aberto");
    }
    function definir(abrir) {
      window.clearTimeout(espera);
      item.classList.toggle("mega-aberto", abrir);
      gatilho.setAttribute("aria-expanded", abrir ? "true" : "false");
      if (!abrir) {
        porMouse = false;
      }
    }
    gatilho.addEventListener("click", function () {
      if (aberto() && porMouse) {
        window.clearTimeout(espera);
        porMouse = false;
        return;
      }
      definir(!aberto());
    });
    item.addEventListener("pointerenter", function (ev) {
      if (ev.pointerType !== "mouse" || !largo.matches) {
        return;
      }
      window.clearTimeout(espera);
      if (!aberto()) {
        espera = window.setTimeout(function () {
          definir(true);
          porMouse = true;
        }, 80);
      }
    });
    item.addEventListener("pointerleave", function (ev) {
      if (ev.pointerType !== "mouse" || !largo.matches) {
        return;
      }
      window.clearTimeout(espera);
      if (porMouse) {
        espera = window.setTimeout(function () { definir(false); }, 220);
      }
    });
    item.addEventListener("focusout", function (ev) {
      if (largo.matches && ev.relatedTarget && !item.contains(ev.relatedTarget)) {
        definir(false);
      }
    });
    item.addEventListener("click", function (ev) {
      if (ev.target.closest("a")) {
        definir(false);
      }
    });
    document.addEventListener("click", function (ev) {
      if (largo.matches && aberto() && !item.contains(ev.target)) {
        definir(false);
      }
    });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && aberto()) {
        var dentro = item.contains(document.activeElement);
        definir(false);
        if (dentro) {
          gatilho.focus();
        }
      }
    });
    largo.addEventListener("change", function () { definir(false); });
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
    var urlMk = urlInstaladorValida(cfg.urlInstaladorMercado);
    var urlPp = urlInstaladorValida(cfg.urlInstaladorPapelaria);
    var urlBl = urlInstaladorValida(cfg.urlInstaladorBeleza);
    var urlAc = urlInstaladorValida(cfg.urlInstaladorAcaiteria);
    var urlCt = urlInstaladorValida(cfg.urlInstaladorConstrucao);
    var versoesCt = document.querySelectorAll("[data-versao-instalador-construcao]");
    for (i = 0; i < versoesCt.length; i += 1) {
      versoesCt[i].textContent = cfg.versaoInstaladorConstrucao || "-";
    }
    var tamanhosCt = document.querySelectorAll("[data-tamanho-instalador-construcao]");
    for (i = 0; i < tamanhosCt.length; i += 1) {
      tamanhosCt[i].textContent = cfg.tamanhoInstaladorConstrucao || "-";
    }
    var botoesCt = document.querySelectorAll("[data-download-direto-construcao]");
    conectarBotao(botoesCt, urlCt);
    var urlAt = urlInstaladorValida(cfg.urlInstaladorAssistencia);
    var versoesAt = document.querySelectorAll("[data-versao-instalador-assistencia]");
    for (i = 0; i < versoesAt.length; i += 1) {
      versoesAt[i].textContent = cfg.versaoInstaladorAssistencia || "-";
    }
    var tamanhosAt = document.querySelectorAll("[data-tamanho-instalador-assistencia]");
    for (i = 0; i < tamanhosAt.length; i += 1) {
      tamanhosAt[i].textContent = cfg.tamanhoInstaladorAssistencia || "-";
    }
    var botoesAt = document.querySelectorAll("[data-download-direto-assistencia]");
    conectarBotao(botoesAt, urlAt);
    var urlAd = urlInstaladorValida(cfg.urlInstaladorAdega);
    var versoesAd = document.querySelectorAll("[data-versao-instalador-adega]");
    for (i = 0; i < versoesAd.length; i += 1) {
      versoesAd[i].textContent = cfg.versaoInstaladorAdega || "-";
    }
    var tamanhosAd = document.querySelectorAll("[data-tamanho-instalador-adega]");
    for (i = 0; i < tamanhosAd.length; i += 1) {
      tamanhosAd[i].textContent = cfg.tamanhoInstaladorAdega || "-";
    }
    var botoesAd = document.querySelectorAll("[data-download-direto-adega]");
    conectarBotao(botoesAd, urlAd);
    var urlLn = urlInstaladorValida(cfg.urlInstaladorLanchonete);
    var versoesLn = document.querySelectorAll("[data-versao-instalador-lanchonete]");
    for (i = 0; i < versoesLn.length; i += 1) {
      versoesLn[i].textContent = cfg.versaoInstaladorLanchonete || "-";
    }
    var tamanhosLn = document.querySelectorAll("[data-tamanho-instalador-lanchonete]");
    for (i = 0; i < tamanhosLn.length; i += 1) {
      tamanhosLn[i].textContent = cfg.tamanhoInstaladorLanchonete || "-";
    }
    var botoesLn = document.querySelectorAll("[data-download-direto-lanchonete]");
    conectarBotao(botoesLn, urlLn);
    var urlMd = urlInstaladorValida(cfg.urlInstaladorModa);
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
    var versoesMk = document.querySelectorAll("[data-versao-instalador-mercado]");
    for (i = 0; i < versoesMk.length; i += 1) {
      versoesMk[i].textContent = cfg.versaoInstaladorMercado || "-";
    }
    var tamanhosMk = document.querySelectorAll("[data-tamanho-instalador-mercado]");
    for (i = 0; i < tamanhosMk.length; i += 1) {
      tamanhosMk[i].textContent = cfg.tamanhoInstaladorMercado || "-";
    }
    var versoesPp = document.querySelectorAll("[data-versao-instalador-papelaria]");
    for (i = 0; i < versoesPp.length; i += 1) {
      versoesPp[i].textContent = cfg.versaoInstaladorPapelaria || "-";
    }
    var tamanhosPp = document.querySelectorAll("[data-tamanho-instalador-papelaria]");
    for (i = 0; i < tamanhosPp.length; i += 1) {
      tamanhosPp[i].textContent = cfg.tamanhoInstaladorPapelaria || "-";
    }
    var versoesBl = document.querySelectorAll("[data-versao-instalador-beleza]");
    for (i = 0; i < versoesBl.length; i += 1) {
      versoesBl[i].textContent = cfg.versaoInstaladorBeleza || "-";
    }
    var tamanhosBl = document.querySelectorAll("[data-tamanho-instalador-beleza]");
    for (i = 0; i < tamanhosBl.length; i += 1) {
      tamanhosBl[i].textContent = cfg.tamanhoInstaladorBeleza || "-";
    }
    var versoesAc = document.querySelectorAll("[data-versao-instalador-acaiteria]");
    for (i = 0; i < versoesAc.length; i += 1) {
      versoesAc[i].textContent = cfg.versaoInstaladorAcaiteria || "-";
    }
    var tamanhosAc = document.querySelectorAll("[data-tamanho-instalador-acaiteria]");
    for (i = 0; i < tamanhosAc.length; i += 1) {
      tamanhosAc[i].textContent = cfg.tamanhoInstaladorAcaiteria || "-";
    }
    var versoesMd = document.querySelectorAll("[data-versao-instalador-moda]");
    for (i = 0; i < versoesMd.length; i += 1) {
      versoesMd[i].textContent = cfg.versaoInstaladorModa || "-";
    }
    var tamanhosMd = document.querySelectorAll("[data-tamanho-instalador-moda]");
    for (i = 0; i < tamanhosMd.length; i += 1) {
      tamanhosMd[i].textContent = cfg.tamanhoInstaladorModa || "-";
    }
    var botoesMk = document.querySelectorAll("[data-download-direto-mercado]");
    var botoesPp = document.querySelectorAll("[data-download-direto-papelaria]");
    var botoesBl = document.querySelectorAll("[data-download-direto-beleza]");
    var botoesAc = document.querySelectorAll("[data-download-direto-acaiteria]");
    var botoesMd = document.querySelectorAll("[data-download-direto-moda]");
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
        : "Clique em Baixar instalador para ver o passo a passo de instalação no Windows 10 ou 11.";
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
    conectarBotao(botoesMk, urlMk);
    conectarBotao(botoesPp, urlPp);
    conectarBotao(botoesBl, urlBl);
    conectarBotao(botoesAc, urlAc);
    conectarBotao(botoesMd, urlMd);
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

/* Origem da visita e funil próprio (POST /public/v1/eventos-funil): zero dado pessoal, zero cookie, zero script externo.
 * A campanha (UTM) e o sistema de entrada ficam só no sessionStorage desta aba; conversao.js e assinar.js leem daqui. */
(function () {
  "use strict";

  var cfg = window.FLUXO_SITE_CONFIG || {};
  var API_BASE = String(cfg.urlApiCheckout || "https://fluxo-api-cliente-45065395815.southamerica-east1.run.app").replace(/\/+$/, "");
  var CHAVE = "fluxo_campanha_v1";
  var CHAVE_VERTENTE = "fluxo_vertente_vista_v1";
  var CHAVE_CONTADOS = "fluxo_eventos_contados_v1";
  var EVENTOS_OK = { visita: true, demo_iniciado: true, quiz_concluido: true, download_24h: true, checkout_iniciado: true };
  /* Só a nuvem nova conhece estes; a antiga responde 400 e eles param de sair nesta aba (os de cima seguem iguais). */
  var EVENTOS_NOVOS = { whatsapp_clique: true, diagnostico_aberto: true, assinar_aberto: true };
  var VERTENTES_OK = { petshop: true, banho_tosa: true, petshop_completo: true, mercado: true, papelaria: true, servicos_salao: true, acaiteria: true, moda: true, construcao: true, assistencia: true, adega: true, lanchonete: true, camelo: true, hortifruti: true, perfumaria: true, geral: true };
  var PASTAS_COM_OUTRO_NOME = { "combo-pet": "petshop_completo", beleza: "servicos_salao", salao: "servicos_salao" };
  var UTMS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];
  var UTMS_DO_FUNIL = UTMS.slice(0, 4); /* o contrato do funil não tem utm_term: ele vai só no pedido de assinatura */
  var CLIQUES = ["fbclid", "gclid", "ttclid"];
  var ORIGEM_DO_CLIQUE = { fbclid: "facebook", gclid: "google_ads", ttclid: "tiktok_ads" };
  var RE_UTM = /^[a-z0-9][a-z0-9_.\-]{0,39}$/;
  var RE_CLIQUE = /^[\w.\-]{8,500}$/;
  var RE_PII = /@|\d{8,}|\d{3}\.\d{3}\.\d{3}|\(\d{2}\)/; /* e-mail, CPF ou telefone colado na URL nunca é guardado */

  function ler(chave) {
    try {
      return JSON.parse(window.sessionStorage.getItem(chave) || "null");
    } catch (_e) {
      return null;
    }
  }

  function gravar(chave, valor) {
    try {
      window.sessionStorage.setItem(chave, JSON.stringify(valor));
    } catch (_e) {
      /* navegador sem armazenamento: a origem vale só nesta página */
    }
  }

  /* "Gancho A – Dor" vira "gancho-a-dor": é o único formato que a nuvem aceita. */
  function limparUtm(valor) {
    var bruto = String(valor || "").trim();
    if (!bruto || RE_PII.test(bruto)) {
      return "";
    }
    var v = bruto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
      .replace(/[^a-z0-9_.\-]+/g, "-").replace(/^[^a-z0-9]+/, "").slice(0, 40).replace(/[-.]+$/, "");
    return RE_UTM.test(v) && !RE_PII.test(v) ? v : "";
  }

  /* ---------- Sistema (vertente) da página, do endereço ou da visita ---------- */
  function vertenteDoCaminho(caminho) {
    var partes = String(caminho || "").toLowerCase().split("/");
    for (var i = 0; i < partes.length; i += 1) {
      var pasta = partes[i].replace(/^app-/, "");
      var v = PASTAS_COM_OUTRO_NOME[pasta] || pasta.replace(/-/g, "_");
      if (v !== "geral" && Object.prototype.hasOwnProperty.call(VERTENTES_OK, v)) {
        return v;
      }
    }
    return String(caminho || "").indexOf("banho-tosa") >= 0 ? "banho_tosa" : ""; /* guia /guias/gestao-banho-tosa-... */
  }

  function nomeDoSistema(vertente) {
    var nomes = window.FLUXO_SISTEMAS || {};
    var pasta = Object.keys(nomes).filter(function (p) { return vertenteDoCaminho(p) === vertente; })[0];
    return pasta ? nomes[pasta] : "";
  }

  function vertenteDaPagina(explicita) {
    var v = String(explicita || document.documentElement.getAttribute("data-vertente") || "").trim().toLowerCase();
    return VERTENTES_OK[v] ? v : (vertenteDoCaminho(window.location.pathname) || "geral");
  }

  function vertenteDoEndereco() {
    var p = new URLSearchParams(window.location.search);
    var v = String(p.get("oferta") || p.get("produto") || p.get("nicho") || "").trim().toLowerCase();
    return VERTENTES_OK[v] ? v : "";
  }

  /* Em /baixar/, /assinar/ e outras páginas comuns vale o último sistema que a pessoa abriu. */
  function vertenteDaVisita() {
    var v = vertenteDaPagina();
    if (v === "geral") {
      v = vertenteDoEndereco() || String(ler(CHAVE_VERTENTE) || "") || campanha().nicho;
    }
    return VERTENTES_OK[v] ? v : "geral";
  }

  /* ---------- Campanha ---------- */
  function campanha() {
    var c = ler(CHAVE);
    return c && typeof c === "object" ? c : {};
  }

  /* Um anúncio novo substitui o anterior inteiro; navegar sem parâmetros não apaga nada. */
  function capturar() {
    var params = new URLSearchParams(window.location.search);
    var nova = {};
    UTMS.forEach(function (k) {
      var v = limparUtm(params.get(k));
      if (v) {
        nova[k] = v;
      }
    });
    CLIQUES.forEach(function (k) {
      var v = String(params.get(k) || "").trim();
      if (RE_CLIQUE.test(v)) {
        nova[k] = v;
        nova.utm_source = nova.utm_source || ORIGEM_DO_CLIQUE[k];
      }
    });
    var vertente = vertenteDaPagina();
    vertente = vertente === "geral" ? vertenteDoEndereco() : vertente;
    if (Object.keys(nova).length) {
      nova.nicho = vertente || "geral";
      nova.sistema = nomeDoSistema(vertente);
      nova.em_ms = Date.now();
      gravar(CHAVE, nova);
      limparEndereco(params);
    }
    if (vertente) {
      gravar(CHAVE_VERTENTE, vertente);
    }
  }

  /* Só nas idas internas em aba nova (ver levarParaAbaNova): já guardou, então o endereço volta a ficar limpo. */
  function limparEndereco(params) {
    if (!document.referrer || document.referrer.indexOf(window.location.origin + "/") !== 0) {
      return;
    }
    UTMS.concat(CLIQUES).forEach(function (k) { params.delete(k); });
    var resto = params.toString();
    window.history.replaceState(window.history.state, "", window.location.pathname + (resto ? "?" + resto : "") + window.location.hash);
  }

  /* Vai junto do pedido de assinatura. O código do clique (Meta/Google) só segue se a pessoa tocou em "Aceitar". */
  function atribuicao() {
    var c = campanha();
    var saida = {};
    UTMS.forEach(function (k) {
      if (c[k]) {
        saida[k] = c[k];
      }
    });
    if (!Object.keys(saida).length) {
      return null;
    }
    saida.nicho = c.nicho || "geral";
    var aceitou = "";
    try {
      aceitou = window.localStorage.getItem("fluxo_anuncios_v1");
    } catch (_e) {
      /* sem armazenamento: vale como "não" */
    }
    if (aceitou === "sim" && (c.fbclid || c.gclid)) {
      saida.anuncios_aceitos = true;
      saida.clique_em_ms = c.em_ms;
      ["fbclid", "gclid"].forEach(function (k) {
        if (c[k]) {
          saida[k] = c[k];
        }
      });
    }
    return saida;
  }

  /* ---------- Envio ---------- */
  function podeEnviarFunil() {
    if (typeof window.fetch !== "function") {
      return false;
    }
    var host = String(window.location.hostname || "").toLowerCase();
    return (window.location.protocol === "https:" && (host === "erpfluxo.com.br" || host === "www.erpfluxo.com.br"))
      || Boolean(cfg.permitirApiLocal);
  }

  function enviarEventoFunil(evento, vertenteExplicita, pagina) {
    var novo = Object.prototype.hasOwnProperty.call(EVENTOS_NOVOS, evento);
    if ((!EVENTOS_OK[evento] && !novo) || !podeEnviarFunil() || (novo && jaContou("nuvem-antiga"))) {
      return;
    }
    var c = campanha();
    var payload = { evento: evento, vertente_id: vertenteDaPagina(vertenteExplicita) };
    UTMS_DO_FUNIL.forEach(function (k) {
      if (c[k]) {
        payload[k] = c[k];
      }
    });
    if (novo && pagina) {
      payload.pagina = pagina;
    }
    try {
      fetch(API_BASE + "/public/v1/eventos-funil", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        keepalive: true
      }).then(function (r) {
        if (novo && r.status === 400) {
          contarUmaVez("nuvem-antiga");
        }
      }).catch(function () {
        /* falha silenciosa: nunca bloqueia a navegação */
      });
    } catch (_err) {
      /* sem rede */
    }
  }

  function jaContou(marca) {
    return (ler(CHAVE_CONTADOS) || []).indexOf(marca) >= 0;
  }

  /* Recarregar a página ou clicar duas vezes não vira duas pessoas. */
  function contarUmaVez(marca) {
    if (jaContou(marca)) {
      return false;
    }
    gravar(CHAVE_CONTADOS, (ler(CHAVE_CONTADOS) || []).concat(marca));
    return true;
  }

  /* ---------- Cliques que valem como conversão ---------- */
  function nomeDaPagina() {
    var p = window.location.pathname.toLowerCase().replace(/(index)?\.html$/, "").replace(/^\/+|\/+$/g, "").replace(/[^a-z0-9]+/g, "-");
    return p.slice(0, 40).replace(/^-+|-+$/g, "") || "inicio";
  }

  function ehTesteGratis(link) {
    return /\.exe$/i.test(link.pathname) || /\/app-(camelo|banho-tosa)\/(index\.html)?$/.test(link.pathname);
  }

  function ehWhatsDaEquipe(link) {
    var numero = String(cfg.whatsappComercial || "").replace(/\D/g, "");
    return Boolean(numero) && link.hostname === "wa.me" && link.pathname.replace(/\D/g, "") === numero;
  }

  /* O arquivo baixado diz qual é o sistema; o instalador do Pet Shop também serve ao Banho & Tosa e ao Combo. */
  function vertenteDoArquivo(link) {
    var nome = (/-release-([a-z\-]+)\//.exec(link.pathname) || [])[1] || link.pathname;
    var v = vertenteDoCaminho(nome) || vertenteDaVisita();
    var visita = vertenteDaVisita();
    return v === "petshop" && (visita === "banho_tosa" || visita === "petshop_completo") ? visita : v;
  }

  /* Aba nova nasce sem o sessionStorage: a origem viaja no link só nesse clique e some do endereço ao chegar. */
  function levarParaAbaNova(link, ev) {
    var abaNova = link.target === "_blank" || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.button === 1;
    var c = campanha();
    if (!abaNova || !c.utm_source && !c.utm_campaign || link.origin !== window.location.origin || !/(\/|\.html)$/.test(link.pathname)) {
      return;
    }
    var original = link.getAttribute("href");
    var url = new URL(link.href);
    UTMS.concat(CLIQUES).forEach(function (k) {
      if (c[k]) {
        url.searchParams.set(k, c[k]);
      }
    });
    link.setAttribute("href", url.href);
    window.setTimeout(function () { link.setAttribute("href", original); }, 0);
  }

  function aoClicar(ev) {
    var link = ev.target && ev.target.closest ? ev.target.closest("a[href]") : null;
    if (!link || (ev.type === "auxclick" && ev.button !== 1)) {
      return;
    }
    if (ehWhatsDaEquipe(link)) {
      if (contarUmaVez("whats:" + nomeDaPagina())) {
        enviarEventoFunil("whatsapp_clique", vertenteDaVisita(), nomeDaPagina());
      }
    } else if (ehTesteGratis(link)) {
      var v = vertenteDoArquivo(link);
      if (contarUmaVez("baixar:" + v)) {
        enviarEventoFunil("download_24h", v);
      }
    } else {
      levarParaAbaNova(link, ev);
    }
  }

  /* Contar na chegada (e não no botão) pega também quem veio do anúncio direto para a demonstração. */
  function contarChegada() {
    var p = window.location.pathname;
    var v = vertenteDaVisita();
    if (/\/demo\/[a-z\-]+\//.test(p) && contarUmaVez("demo:" + vertenteDaPagina())) {
      enviarEventoFunil("demo_iniciado");
    } else if (/\/diagnostico\//.test(p) && contarUmaVez("diagnostico")) {
      enviarEventoFunil("diagnostico_aberto", v, nomeDaPagina());
    } else if (/\/assinar\//.test(p) && contarUmaVez("assinar:" + v)) {
      enviarEventoFunil("assinar_aberto", v, nomeDaPagina());
    }
  }

  capturar();
  window.fluxoEnviarEventoFunil = enviarEventoFunil;
  window.fluxoCampanha = campanha;
  window.fluxoAtribuicao = atribuicao;
  window.fluxoEhWhatsDaEquipe = ehWhatsDaEquipe;
  window.fluxoEhTesteGratis = ehTesteGratis;
  document.addEventListener("click", aoClicar, true);
  document.addEventListener("auxclick", aoClicar, true);
  document.addEventListener("DOMContentLoaded", function () {
    enviarEventoFunil("visita");
    contarChegada();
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
