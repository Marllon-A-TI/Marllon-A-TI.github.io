/* Central de Ajuda do Fluxo (v0.13.9): busca instantânea por palavras-chave, igual no site e no sistema.
 * CSP estrita: só DOM (hidden/open/textContent), sem HTML montado em texto. Sem internet, sem cookies.
 */
(function () {
  "use strict";

  function normalizar(texto) {
    return String(texto || "")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  }

  var SINONIMOS = {
    imprimir: "impressora", impressao: "impressora", cupom: "impressora", bipar: "leitor", bip: "leitor",
    pistola: "leitor", scanner: "leitor", pesar: "balanca", peso: "balanca", pendura: "fiado",
    caderninho: "fiado", nfce: "nfc-e", backup: "copia", zap: "whatsapp", tablet: "celular"
  };
  var PARADAS = { a: 1, o: 1, as: 1, os: 1, de: 1, da: 1, "do": 1, das: 1, dos: 1, e: 1, em: 1, no: 1, na: 1,
    um: 1, uma: 1, para: 1, pra: 1, por: 1, com: 1, que: 1, como: 1, onde: 1, meu: 1, minha: 1 };

  function termos(consulta) {
    return normalizar(consulta).split(/[^a-z0-9+\-]+/).filter(function (t) {
      return t.length >= 2 && !PARADAS[t];
    });
  }

  function casa(termo, texto) {
    if (texto.indexOf(termo) !== -1) { return true; }
    var sin = SINONIMOS[termo];
    if (sin && texto.indexOf(sin) !== -1) { return true; }
    return termo.length >= 6 && texto.indexOf(termo.slice(0, 5)) !== -1;
  }

  function iniciar() {
    var raiz = document.querySelector("[data-ajuda-central]");
    var campo = document.querySelector("[data-ajuda-busca]");
    if (!raiz || !campo) { return; }
    var limpar = document.querySelector("[data-ajuda-limpar]");
    var contador = document.querySelector("[data-ajuda-contador]");
    var vazio = document.querySelector("[data-ajuda-vazio]");
    var artigos = Array.prototype.slice.call(raiz.querySelectorAll("[data-ajuda-artigo]"));
    var secoes = Array.prototype.slice.call(raiz.querySelectorAll("[data-ajuda-secao]"));
    var textos = artigos.map(function (art) {
      return normalizar((art.getAttribute("data-palavras") || "") + " " + art.textContent);
    });
    var titulos = artigos.map(function (art) {
      var s = art.querySelector("summary");
      return normalizar((s ? s.textContent : "") + " " + (art.getAttribute("data-palavras") || ""));
    });

    function aplicar() {
      var ts = termos(campo.value);
      var visiveis = 0;
      artigos.forEach(function (art, i) {
        var ok = ts.every(function (t) { return casa(t, textos[i]); });
        art.hidden = !ok;
        if (ok) { visiveis += 1; }
        art.open = ok && ts.length > 0 && ts.some(function (t) { return casa(t, titulos[i]); });
      });
      secoes.forEach(function (sec) {
        var algum = sec.querySelector("[data-ajuda-artigo]:not([hidden])");
        sec.hidden = !algum;
        var item = raiz.querySelector('[data-ajuda-indice="' + sec.id + '"]');
        if (item) { item.hidden = !algum; }
      });
      if (vazio) { vazio.hidden = visiveis > 0; }
      if (contador) {
        contador.textContent = ts.length === 0
          ? "Digite uma palavra para filtrar na hora."
          : visiveis + (visiveis === 1 ? " tutorial encontrado." : " tutoriais encontrados.");
      }
      if (limpar) { limpar.disabled = ts.length === 0; }
    }

    campo.addEventListener("input", aplicar);
    if (limpar) {
      limpar.addEventListener("click", function () {
        campo.value = "";
        aplicar();
        artigos.forEach(function (art) { art.open = false; });
        campo.focus();
      });
    }
    raiz.querySelectorAll("[data-ajuda-abrir]").forEach(function (link) {
      link.addEventListener("click", function () {
        var alvo = document.getElementById(link.getAttribute("data-ajuda-abrir"));
        if (alvo) { alvo.hidden = false; alvo.open = true; }
      });
    });
    if (!campo.value && window.URLSearchParams) {
      var q = new URLSearchParams(window.location.search).get("q");
      if (q) { campo.value = q.slice(0, 120); }
    }
    if (window.location.hash && window.location.hash.indexOf("#artigo-") === 0) {
      var alvo = document.getElementById(window.location.hash.slice(1));
      if (alvo) { alvo.open = true; }
    }
    aplicar();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
