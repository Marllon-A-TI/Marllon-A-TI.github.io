/* Créditos das fotos de exemplo das demonstrações (autor, licença e origem), lidos do mapa gerado
 * fotos_produtos.js. Só texto: nada de link externo, nada de HTML vindo do mapa. */
(function () {
  "use strict";

  function montar() {
    var caixa = document.getElementById("creditos-fotos");
    var mapa = (window.FLUXO_FOTOS_PRODUTOS || {}).creditos || {};
    if (!caixa) {
      return;
    }
    var lista = caixa.querySelector("ul");
    var chaves = Object.keys(mapa).sort();
    if (!lista || !chaves.length) {
      caixa.hidden = true;
      return;
    }
    for (var i = 0; i < chaves.length; i += 1) {
      var li = document.createElement("li");
      li.textContent = mapa[chaves[i]];
      lista.appendChild(li);
    }
    caixa.hidden = false;
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", montar);
  } else {
    montar();
  }
})();
