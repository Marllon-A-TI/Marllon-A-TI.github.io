/* Página /status/ — v0.15.3. Consulta somente leitura (GET /health) dos serviços públicos listados em
 * config_site.js → statusServicos. CSP estrita: só textContent/createElement, nada guardado, nenhuma resposta cacheada.
 * A resposta é lida em modo "no-cors": sabemos se o serviço respondeu ou não, sem ler o conteúdo dele.
 */
(function () {
  "use strict";

  var cfg = window.FLUXO_SITE_CONFIG || {};
  var LIMITE_MS = 8000;
  var INTERVALO_MS = 60000;
  var timer = 0;

  function $(id) {
    return document.getElementById(id);
  }

  function baseValida(bruta) {
    try {
      var u = new URL(String(bruta || "").trim());
      var local = u.protocol === "http:" && (u.hostname === "127.0.0.1" || u.hostname === "localhost");
      if (local || (u.protocol === "https:" && u.hostname)) {
        return u.origin;
      }
    } catch (_e) {
      return "";
    }
    return "";
  }

  function servicos() {
    var lista = Array.isArray(cfg.statusServicos) ? cfg.statusServicos : [];
    var saida = [];
    lista.forEach(function (s) {
      var base = baseValida(s && s.url);
      var rotulo = String((s && s.rotulo) || "").trim();
      if (base && rotulo) {
        saida.push({ rotulo: rotulo, base: base });
      }
    });
    return saida;
  }

  function linha(servico, estado) {
    var li = document.createElement("li");
    li.className = "st-item st-item-" + estado;
    var nome = document.createElement("span");
    nome.className = "st-nome";
    nome.textContent = servico.rotulo;
    var selo = document.createElement("span");
    selo.className = "st-selo";
    selo.textContent = estado === "ok" ? "Operando normalmente" : estado === "falha" ? "Sem conexão no momento" : "Verificando...";
    li.appendChild(nome);
    li.appendChild(selo);
    return li;
  }

  function verificar(servico) {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return Promise.resolve("falha");
    }
    var ctl = typeof window.AbortController === "function" ? new window.AbortController() : null;
    var corte = window.setTimeout(function () {
      if (ctl) {
        ctl.abort();
      }
    }, LIMITE_MS);
    var opcoes = { method: "GET", mode: "no-cors", cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer" };
    if (ctl) {
      opcoes.signal = ctl.signal;
    }
    return window
      .fetch(servico.base + "/health", opcoes)
      .then(function () {
        window.clearTimeout(corte);
        return "ok";
      })
      .catch(function () {
        window.clearTimeout(corte);
        return "falha";
      });
  }

  function mostrarHora() {
    var p = $("st-hora");
    if (!p) {
      return;
    }
    var d = new Date();
    var hh = String(d.getHours()).padStart(2, "0");
    var mm = String(d.getMinutes()).padStart(2, "0");
    p.textContent = "Última verificação às " + hh + ":" + mm + " (horário do seu aparelho).";
    p.hidden = false;
  }

  function atualizar() {
    var ul = $("st-lista");
    var lista = servicos();
    if (!ul) {
      return Promise.resolve();
    }
    if (!lista.length) {
      while (ul.firstChild) {
        ul.removeChild(ul.firstChild);
      }
      var li = document.createElement("li");
      li.className = "st-item st-item-verificando";
      li.textContent = "A verificação ao vivo não está disponível neste momento.";
      ul.appendChild(li);
      return Promise.resolve();
    }
    while (ul.firstChild) {
      ul.removeChild(ul.firstChild);
    }
    var itens = lista.map(function (s) {
      var el = linha(s, "verificando");
      ul.appendChild(el);
      return el;
    });
    return Promise.all(
      lista.map(function (s, i) {
        return verificar(s).then(function (estado) {
          if (itens[i].parentNode !== ul) {
            return; /* outra verificação começou no meio e já redesenhou a lista */
          }
          var novo = linha(s, estado);
          ul.replaceChild(novo, itens[i]);
          itens[i] = novo;
        });
      })
    ).then(mostrarHora);
  }

  function agendar() {
    window.clearInterval(timer);
    timer = window.setInterval(function () {
      if (!document.hidden) {
        atualizar();
      }
    }, INTERVALO_MS);
  }

  function iniciar() {
    var btn = $("st-atualizar");
    if (btn) {
      btn.addEventListener("click", function () {
        atualizar();
      });
    }
    window.addEventListener("online", atualizar);
    atualizar();
    agendar();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
