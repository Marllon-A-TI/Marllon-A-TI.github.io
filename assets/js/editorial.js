/* Onda B (v0.12.9) — microinterações leves do site do Fluxo. JS externo puro, CSP estrita.
 * - Revelação suave ao rolar (IntersectionObserver). Sem JS ou sem suporte: tudo já aparece.
 * - Inclinação sutil do cartão do herói ao ponteiro (só desktop com mouse).
 * - Vitrine: legendas sincronizadas com a rolagem. Onda C (v0.13.1): motor de mídia lê assets/media/manifesto_midia.json
 *   (clipe da vitrine com scrub pela rolagem + bloco 'Veja o sistema rodando na prática'), sem 404 e sem peso inicial.
 * - Prévia do Plano Pro: abas, perguntas do Copiloto (contas em centavos inteiros sobre DADOS DE EXEMPLO)
 *   e o Espelho Remoto no celular (validade 1h / 12h / 24h).
 * Tudo desligado em `prefers-reduced-motion: reduce`. Só createElement/textContent.
 */
(function () {
  "use strict";

  var semMovimento = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var temObservador = "IntersectionObserver" in window;

  /* ---------- Revelação ao rolar ---------- */
  function ligarRevelacao() {
    var itens = document.querySelectorAll("[data-revelar]");
    if (!itens.length || semMovimento || !temObservador) {
      return;
    }
    document.documentElement.classList.add("js-editorial");
    var obs = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add("revelado");
          obs.unobserve(e.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });
    /* Rede de segurança: nada fica escondido se o observador não disparar (captura, aba em segundo plano). */
    window.setTimeout(function () {
      itens.forEach(function (el) {
        el.classList.add("revelado");
      });
      obs.disconnect();
    }, 2500);
    itens.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.top < window.innerHeight && r.bottom > 0) {
        el.classList.add("revelado");
      } else {
        obs.observe(el);
      }
    });
  }

  /* ---------- Inclinação do cartão do herói ---------- */
  function ligarInclinacao() {
    var alvo = document.querySelector("[data-inclinar]");
    var mouse = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 1025px)").matches;
    if (!alvo || semMovimento || !mouse) {
      return;
    }
    alvo.classList.add("ed-inclinavel");
    var area = alvo.parentElement || alvo;
    area.addEventListener("pointermove", function (ev) {
      var r = alvo.getBoundingClientRect();
      var x = (ev.clientX - r.left) / r.width - 0.5;
      var y = (ev.clientY - r.top) / r.height - 0.5;
      alvo.style.setProperty("--inc-y", (x * 5).toFixed(2) + "deg");
      alvo.style.setProperty("--inc-x", (-y * 4).toFixed(2) + "deg");
    });
    area.addEventListener("pointerleave", function () {
      alvo.style.setProperty("--inc-y", "0deg");
      alvo.style.setProperty("--inc-x", "0deg");
    });
  }

  /* ---------- Vitrine (scroll-telling) ---------- */
  function ligarVitrine() {
    var vitrine = document.querySelector("[data-vitrine]");
    if (!vitrine) {
      return;
    }
    var passos = vitrine.querySelectorAll("[data-passo]");
    var blocos = vitrine.querySelectorAll("[data-bloco]");
    function ativar(nome) {
      passos.forEach(function (p) {
        p.classList.toggle("ativo", p.getAttribute("data-passo") === nome);
      });
      blocos.forEach(function (b) {
        b.classList.toggle("ativo", b.getAttribute("data-bloco") === nome);
      });
    }
    if (passos.length) {
      ativar(passos[0].getAttribute("data-passo"));
    }
    if (temObservador) {
      var obs = new IntersectionObserver(function (entradas) {
        entradas.forEach(function (e) {
          if (e.isIntersecting) {
            ativar(e.target.getAttribute("data-passo"));
          }
        });
      }, { rootMargin: "-40% 0px -45% 0px", threshold: 0 });
      passos.forEach(function (p) {
        obs.observe(p);
      });
    }
  }

  /* ---------- Motor de mídia plug-and-play (assets/media/manifesto_midia.json) ---------- */
  /* Endereço da pasta de mídia a partir do próprio editorial.js (funciona na raiz e nas subpáginas). */
  var SCRIPT_ATUAL = document.currentScript && document.currentScript.src ? document.currentScript.src : "";
  var RE_MIDIA = /^[a-z0-9][a-z0-9_-]*(\/[a-z0-9][a-z0-9_-]*)*\.(webm|mp4|webp)$/;

  function urlMidia(base, rel, extensoes) {
    if (typeof rel !== "string" || !RE_MIDIA.test(rel)) {
      return "";
    }
    var ext = rel.slice(rel.lastIndexOf(".") + 1);
    return extensoes.indexOf(ext) >= 0 ? new URL(rel, base).href : "";
  }

  function lerManifestoMidia(aoLer) {
    /* Aberto do disco (file:///) o navegador bloqueia fetch: fica a composição estática, sem erro. */
    if (!SCRIPT_ATUAL || window.location.protocol === "file:" || !window.fetch) {
      return;
    }
    var base = new URL("../media/", SCRIPT_ATUAL).href;
    window.fetch(base + "manifesto_midia.json", { cache: "no-cache", credentials: "same-origin" })
      .then(function (r) {
        return r.ok ? r.json() : null;
      })
      .then(function (dados) {
        if (dados && typeof dados === "object") {
          aoLer(dados, base);
        }
      })
      .catch(function () {
        /* sem manifesto: nada muda na página */
      });
  }

  function ligarScrubRolagem(vitrine, video) {
    var alvo = 0;
    var atual = 0;
    var pedido = 0;
    function progresso() {
      var r = vitrine.getBoundingClientRect();
      var total = r.height + window.innerHeight;
      var p = total > 0 ? (window.innerHeight - r.top) / total : 0;
      return Math.max(0, Math.min(1, p));
    }
    function passo() {
      pedido = 0;
      if (!video.duration || !isFinite(video.duration)) {
        return;
      }
      alvo = progresso() * Math.max(0, video.duration - 0.05);
      atual += (alvo - atual) * 0.18;
      if (Math.abs(alvo - atual) < 0.02) {
        atual = alvo;
      }
      if (!video.seeking && Math.abs(video.currentTime - atual) > 0.015) {
        video.currentTime = atual;
      }
      if (atual !== alvo) {
        pedido = window.requestAnimationFrame(passo);
      }
    }
    function agendar() {
      if (!pedido) {
        pedido = window.requestAnimationFrame(passo);
      }
    }
    window.addEventListener("scroll", agendar, { passive: true });
    window.addEventListener("resize", agendar, { passive: true });
    video.addEventListener("loadedmetadata", agendar);
  }

  function montarVitrineVideo(dados, base) {
    var vitrine = document.querySelector("[data-vitrine]");
    var palco = vitrine ? vitrine.querySelector("[data-media]") : null;
    var cfg = dados.vitrine_scroll;
    if (!palco || !cfg || typeof cfg !== "object") {
      return; /* null: composição editorial estática intacta */
    }
    var srcVideo = urlMidia(base, cfg.video, ["webm", "mp4"]);
    var srcPoster = urlMidia(base, cfg.poster, ["webp"]);
    if (!srcVideo || !srcPoster) {
      return;
    }
    var quadro = palco.querySelector(".vitrine-quadro");
    var video = document.createElement("video");
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.setAttribute("muted", "");
    video.setAttribute("playsinline", "");
    video.preload = "metadata";
    video.poster = srcPoster;
    video.className = "vitrine-video";
    video.setAttribute("aria-label", typeof cfg.legenda === "string" ? cfg.legenda.slice(0, 120) : "Clipe do sistema");
    function desfazer() {
      if (video.parentNode) {
        video.parentNode.removeChild(video);
      }
      palco.classList.remove("com-video", "video-manual");
      var b = palco.querySelector(".vitrine-play");
      if (b) {
        b.parentNode.removeChild(b);
      }
      if (quadro) {
        quadro.hidden = false;
      }
    }
    video.addEventListener("loadeddata", function () {
      if (quadro) {
        quadro.hidden = true;
      }
    });
    video.addEventListener("error", desfazer);
    palco.classList.add("com-video");
    palco.insertBefore(video, palco.firstChild);
    if (semMovimento) {
      /* Movimento reduzido: poster nítido parado + botão manual (nada anda sozinho com a rolagem). */
      palco.classList.add("video-manual");
      if (quadro) {
        quadro.hidden = true;
      }
      var botao = document.createElement("button");
      botao.type = "button";
      botao.className = "vitrine-play";
      botao.textContent = "Ver o clipe";
      botao.addEventListener("click", function () {
        video.controls = true;
        botao.hidden = true;
        var tocar = video.play();
        if (tocar && tocar.catch) {
          tocar.catch(function () {});
        }
      });
      palco.appendChild(botao);
    } else {
      ligarScrubRolagem(vitrine, video);
    }
    video.src = srcVideo;
  }

  /* v0.13.7: a página vem do atributo data-videos-reais; sem ele, da rota (aceita "/", "/index.html", "/petshop/",
     "/petshop/index.html", "/banho-tosa/" e "/banho-tosa/index.html"). */
  function paginaDaRota() {
    var p = String(window.location.pathname || "/").replace(/index\.html$/i, "");
    if (/\/banho-tosa\/?$/i.test(p)) {
      return "banho-tosa";
    }
    if (/\/petshop\/?$/i.test(p)) {
      return "petshop";
    }
    return "inicio";
  }

  /* Confere (só o cabeçalho, sem baixar o vídeo) se o arquivo existe de verdade no servidor. */
  function arquivoExiste(url) {
    return window.fetch(url, { method: "HEAD", cache: "no-cache", credentials: "same-origin" })
      .then(function (r) {
        return r.ok;
      })
      .catch(function () {
        return false;
      });
  }

  function mostrarBlocoVideos(bloco, visivel) {
    bloco.classList.toggle("vr-vazio", !visivel);
    bloco.hidden = !visivel;
    document.querySelectorAll("[data-link-videos]").forEach(function (li) {
      li.hidden = !visivel;
    });
  }

  function montarVideosReais(dados, base) {
    var bloco = document.querySelector("[data-videos-reais]");
    var grade = bloco ? bloco.querySelector("[data-videos-reais-grade]") : null;
    if (!bloco || !grade) {
      return;
    }
    var pagina = bloco.getAttribute("data-videos-reais") || paginaDaRota();
    /* v0.13.4: cada vídeo diz em que páginas aparece ("paginas"); sem a lista, aparece em todas. Assim o vídeo
       de NFC-e (Pet Shop, RJ) nunca aparece na página do Banho & Tosa (serviço: recibo + NFS-e na prefeitura). */
    var lista = (Array.isArray(dados.videos_reais) ? dados.videos_reais : []).filter(function (item) {
      return item && typeof item === "object" && (!Array.isArray(item.paginas) || item.paginas.indexOf(pagina) >= 0);
    }).slice(0, 3).map(function (item) {
      return { item: item, video: urlMidia(base, item.video, ["webm", "mp4"]), poster: urlMidia(base, item.poster, ["webp"]) };
    }).filter(function (c) {
      return c.video && c.poster;
    });
    mostrarBlocoVideos(bloco, false);
    if (!lista.length) {
      return; /* lista vazia: o bloco segue oculto (zero espaço morto) */
    }
    /* Só monta o cartão cujo vídeo E poster existem no servidor: nunca um título com buraco branco embaixo. */
    Promise.all(lista.map(function (c) {
      return Promise.all([arquivoExiste(c.video), arquivoExiste(c.poster)]).then(function (r) {
        return r[0] && r[1] ? c : null;
      });
    })).then(function (prontos) {
      prontos.forEach(function (c) {
        if (!c) {
          return;
        }
        var item = c.item;
        var titulo = typeof item.titulo === "string" ? item.titulo.slice(0, 80) : "Sistema em uso";
        var cartao = document.createElement("article");
        cartao.className = "vr-cartao";
        var video = document.createElement("video");
        video.controls = true;
        video.preload = "metadata"; /* v0.13.19: só o cabeçalho (duração + índice); o vídeo baixa no play */
        video.playsInline = true;
        video.setAttribute("playsinline", "");
        video.poster = c.poster;
        video.src = c.video;
        video.setAttribute("aria-label", titulo);
        video.addEventListener("error", function () {
          /* Vídeo que falhou sai da tela; sem nenhum cartão, o bloco e o atalho "Vídeos" somem de novo. */
          if (cartao.parentNode) {
            cartao.parentNode.removeChild(cartao);
          }
          if (!grade.querySelector("video")) {
            mostrarBlocoVideos(bloco, false);
          }
        });
        var h3 = document.createElement("h3");
        h3.textContent = titulo;
        cartao.appendChild(video);
        cartao.appendChild(h3);
        if (typeof item.descricao === "string" && item.descricao) {
          var p = document.createElement("p");
          p.textContent = item.descricao.slice(0, 160);
          cartao.appendChild(p);
        }
        grade.appendChild(cartao);
      });
      /* Atalho "Vídeos" do menu e o bloco só aparecem com ao menos 1 <video> montado (nunca levam a um vazio). */
      mostrarBlocoVideos(bloco, !!grade.querySelector("video"));
    });
  }

  /* v0.13.25: comerciais oficiais com áudio ("comerciais" no manifesto). Um em destaque (grande) e os outros em
     grade; cada um diz em que páginas aparece ("paginas") e onde é o destaque ("destaque"). O som só toca quando a
     pessoa aperta o play (nada de autoplay); tocar um pausa os outros. */
  var MAX_COMERCIAIS = 5;

  function criarCartaoComercial(c, grande, aoFalhar) {
    var item = c.item;
    var titulo = typeof item.titulo === "string" ? item.titulo.slice(0, 80) : "Comercial do Fluxo";
    var cartao = document.createElement("article");
    cartao.className = grande ? "cm-cartao cm-destaque" : "cm-cartao";
    var moldura = document.createElement("div");
    moldura.className = "cm-moldura";
    var video = document.createElement("video");
    video.controls = true;
    video.preload = "metadata";
    video.playsInline = true;
    video.setAttribute("playsinline", "");
    video.poster = c.poster;
    video.src = c.video;
    video.setAttribute("aria-label", titulo + " (vídeo com áudio)");
    video.addEventListener("error", function () {
      if (cartao.parentNode) {
        cartao.parentNode.removeChild(cartao);
      }
      aoFalhar();
    });
    video.addEventListener("play", function () {
      document.querySelectorAll("[data-comerciais] video").forEach(function (outro) {
        if (outro !== video && !outro.paused) {
          outro.pause();
        }
      });
    });
    var selo = document.createElement("span");
    selo.className = "cm-selo-audio";
    selo.textContent = "Com áudio";
    moldura.appendChild(video);
    moldura.appendChild(selo);
    var corpo = document.createElement("div");
    corpo.className = "cm-corpo";
    var h3 = document.createElement("h3");
    h3.textContent = titulo;
    corpo.appendChild(h3);
    if (typeof item.descricao === "string" && item.descricao) {
      var p = document.createElement("p");
      p.textContent = item.descricao.slice(0, 200);
      corpo.appendChild(p);
    }
    var duracao = Number(item.duracao);
    if (duracao > 0 && duracao < 600) {
      var d = document.createElement("span");
      d.className = "cm-duracao";
      var s = Math.floor(duracao);
      d.textContent = Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
      corpo.appendChild(d);
    }
    cartao.appendChild(moldura);
    cartao.appendChild(corpo);
    return cartao;
  }

  function montarComerciais(dados, base) {
    var bloco = document.querySelector("[data-comerciais]");
    var destaque = bloco ? bloco.querySelector("[data-comerciais-destaque]") : null;
    var grade = bloco ? bloco.querySelector("[data-comerciais-grade]") : null;
    if (!bloco || !destaque || !grade) {
      return;
    }
    var pagina = bloco.getAttribute("data-comerciais") || paginaDaRota();
    var lista = (Array.isArray(dados.comerciais) ? dados.comerciais : []).filter(function (item) {
      return item && typeof item === "object" && Array.isArray(item.paginas) && item.paginas.indexOf(pagina) >= 0;
    }).slice(0, MAX_COMERCIAIS).map(function (item) {
      return { item: item, video: urlMidia(base, item.video, ["webm", "mp4"]), poster: urlMidia(base, item.poster, ["webp"]) };
    }).filter(function (c) {
      return c.video && c.poster;
    });
    function atualizar() {
      var algum = !!bloco.querySelector("video");
      bloco.hidden = !algum;
      bloco.classList.toggle("cm-vazio", !algum);
      grade.hidden = !grade.querySelector("video");
    }
    atualizar();
    if (!lista.length) {
      return;
    }
    Promise.all(lista.map(function (c) {
      return Promise.all([arquivoExiste(c.video), arquivoExiste(c.poster)]).then(function (r) {
        return r[0] && r[1] ? c : null;
      });
    })).then(function (prontos) {
      prontos = prontos.filter(Boolean);
      if (!prontos.length) {
        return;
      }
      var principal = prontos.filter(function (c) {
        return Array.isArray(c.item.destaque) && c.item.destaque.indexOf(pagina) >= 0;
      })[0] || prontos[0];
      destaque.appendChild(criarCartaoComercial(principal, true, atualizar));
      prontos.forEach(function (c) {
        if (c !== principal) {
          grade.appendChild(criarCartaoComercial(c, false, atualizar));
        }
      });
      atualizar();
    });
  }

  function ligarMidia() {
    if (!document.querySelector("[data-vitrine] [data-media]") && !document.querySelector("[data-videos-reais]") &&
        !document.querySelector("[data-comerciais]")) {
      return;
    }
    lerManifestoMidia(function (dados, base) {
      montarVitrineVideo(dados, base);
      montarVideosReais(dados, base);
      montarComerciais(dados, base);
    });
  }

  /* ---------- Prévia do Plano Pro ---------- */
  /* Dados de EXEMPLO (loja fictícia), em centavos inteiros. As contas abaixo são feitas de verdade sobre eles. */
  var EXEMPLO = {
    vendas: [
      { dia: 0, forma: "pix", centavos: 18990 }, { dia: 0, forma: "dinheiro", centavos: 4790 },
      { dia: 1, forma: "pix", centavos: 23450 }, { dia: 2, forma: "cartao", centavos: 31980 },
      { dia: 2, forma: "pix", centavos: 9870 }, { dia: 3, forma: "pix", centavos: 41200 },
      { dia: 4, forma: "cartao", centavos: 15600 }, { dia: 5, forma: "pix", centavos: 27340 },
      { dia: 6, forma: "pix", centavos: 12160 }, { dia: 9, forma: "pix", centavos: 50000 }
    ],
    racoes: [
      { nome: "Ração Adultos 15 kg", receitaCentavos: 659700, custoCentavos: 492000 },
      { nome: "Ração Filhotes 10 kg", receitaCentavos: 418800, custoCentavos: 301500 },
      { nome: "Ração Adultos (granel)", receitaCentavos: 283500, custoCentavos: 178200 }
    ],
    contas: [
      { nome: "Distribuidora de rações", venceEmDias: 2, centavos: 184000 },
      { nome: "Energia elétrica", venceEmDias: 5, centavos: 38790 },
      { nome: "Aluguel da loja", venceEmDias: 12, centavos: 250000 }
    ]
  };

  function reais(centavos) {
    var neg = centavos < 0;
    var c = Math.abs(Math.round(centavos));
    var inteiro = String(Math.floor(c / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    var resto = String(c % 100);
    return (neg ? "- " : "") + "R$ " + inteiro + "," + (resto.length < 2 ? "0" + resto : resto);
  }

  var RESPOSTAS = {
    pix: function () {
      var semana = EXEMPLO.vendas.filter(function (v) { return v.dia <= 6 && v.forma === "pix"; });
      var total = semana.reduce(function (s, v) { return s + v.centavos; }, 0);
      return ["Nesta semana entraram " + reais(total) + " no Pix, em " + semana.length + " vendas.",
        "Somado das vendas registradas no caixa dos últimos 7 dias."];
    },
    racao: function () {
      var melhor = EXEMPLO.racoes.map(function (r) {
        return { nome: r.nome, lucro: r.receitaCentavos - r.custoCentavos };
      }).sort(function (a, b) { return b.lucro - a.lucro; })[0];
      return ["A ração que mais deu lucro no mês foi " + melhor.nome + ": " + reais(melhor.lucro) + ".",
        "Lucro = vendido menos o custo de compra registrado no estoque."];
    },
    contas: function () {
      var prox = EXEMPLO.contas.filter(function (c) { return c.venceEmDias <= 7; });
      var total = prox.reduce(function (s, c) { return s + c.centavos; }, 0);
      var nomes = prox.map(function (c) { return c.nome + " (" + reais(c.centavos) + ", em " + c.venceEmDias + " dias)"; });
      return [prox.length + " contas vencem nos próximos 7 dias, somando " + reais(total) + ": " + nomes.join("; ") + ".",
        "Lido das contas a pagar cadastradas no financeiro."];
    }
  };

  function ligarAbas(raiz) {
    var abas = raiz.querySelectorAll("[role='tab']");
    function selecionar(aba) {
      abas.forEach(function (a) {
        var sel = a === aba;
        a.setAttribute("aria-selected", sel ? "true" : "false");
        a.tabIndex = sel ? 0 : -1;
        var painel = document.getElementById(a.getAttribute("aria-controls"));
        if (painel) {
          painel.hidden = !sel;
        }
      });
    }
    abas.forEach(function (a, i) {
      a.addEventListener("click", function () {
        selecionar(a);
      });
      a.addEventListener("keydown", function (ev) {
        if (ev.key !== "ArrowRight" && ev.key !== "ArrowLeft") {
          return;
        }
        var prox = abas[(i + (ev.key === "ArrowRight" ? 1 : abas.length - 1)) % abas.length];
        selecionar(prox);
        prox.focus();
      });
    });
  }

  function ligarCopiloto(raiz) {
    var saida = raiz.querySelector("[data-copiloto-resposta]");
    var botoes = raiz.querySelectorAll("[data-pergunta]");
    if (!saida || !botoes.length) {
      return;
    }
    botoes.forEach(function (b) {
      b.addEventListener("click", function () {
        var fn = RESPOSTAS[b.getAttribute("data-pergunta")];
        if (!fn) {
          return;
        }
        botoes.forEach(function (o) {
          o.setAttribute("aria-pressed", o === b ? "true" : "false");
        });
        var r = fn();
        while (saida.firstChild) {
          saida.removeChild(saida.firstChild);
        }
        var p = document.createElement("p");
        p.textContent = r[0];
        var s = document.createElement("small");
        s.textContent = r[1];
        saida.appendChild(p);
        saida.appendChild(s);
      });
    });
  }

  function ligarEspelho(raiz) {
    var botoes = raiz.querySelectorAll("[data-validade]");
    var texto = raiz.querySelector("[data-validade-texto]");
    var revogar = raiz.querySelector("[data-revogar]");
    var estado = raiz.querySelector("[data-espelho-estado]");
    botoes.forEach(function (b) {
      b.addEventListener("click", function () {
        botoes.forEach(function (o) {
          o.setAttribute("aria-pressed", o === b ? "true" : "false");
        });
        if (texto) {
          texto.textContent = "Link vale por " + b.getAttribute("data-validade") + " e depois se apaga sozinho.";
        }
        if (estado) {
          estado.textContent = "Ligado agora";
        }
      });
    });
    if (revogar) {
      revogar.addEventListener("click", function () {
        botoes.forEach(function (o) {
          o.setAttribute("aria-pressed", "false");
        });
        if (texto) {
          texto.textContent = "Link revogado: ninguém mais abre este resumo.";
        }
        if (estado) {
          estado.textContent = "Desligado";
        }
      });
    }
  }

  function ligarProPrevia() {
    document.querySelectorAll("[data-pro-previa]").forEach(function (raiz) {
      ligarAbas(raiz);
      ligarCopiloto(raiz);
      ligarEspelho(raiz);
    });
  }

  function iniciar() {
    ligarRevelacao();
    ligarInclinacao();
    ligarVitrine();
    ligarMidia();
    ligarProPrevia();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
