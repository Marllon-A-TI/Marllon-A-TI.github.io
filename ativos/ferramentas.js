/* Calculadoras Gratuitas do Fluxo (100% JS local, centavos inteiros, CSP estrita, somente textContent).
 * Estimativas ilustrativas para apoio do lojista — sem promessa de resultado (Regra C7).
 */
(function () {
  "use strict";

  function $(id) {
    return document.getElementById(id);
  }

  /* Converte texto decimal pt-BR ("145,90" ou "145.90") para centavos inteiros sem usar float em dinheiro. */
  function parseCentavos(texto) {
    var limpo = String(texto || "").trim().replace(/\s+/g, "");
    if (!limpo) {
      return 0;
    }
    var normal = limpo.indexOf(",") >= 0 ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
    if (!/^\d+(?:\.\d+)?$/.test(normal)) {
      return 0;
    }
    var partes = normal.split(".");
    var reais = parseInt(partes[0], 10) || 0;
    var dec = (partes[1] || "").slice(0, 2);
    while (dec.length < 2) {
      dec += "0";
    }
    return reais * 100 + (parseInt(dec, 10) || 0);
  }

  /* Converte percentual ("3,49") para centésimos de ponto percentual (basis points: 349 = 3,49%). */
  function parseBps(texto) {
    var v = parseCentavos(texto);
    return Math.max(0, Math.min(9900, v));
  }

  /* Converte peso em kg ("15" ou "15,5") para gramas inteiras. */
  function parseGramas(texto) {
    var limpo = String(texto || "").trim().replace(/\s+/g, "");
    if (!limpo) {
      return 0;
    }
    var normal = limpo.indexOf(",") >= 0 ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
    if (!/^\d+(?:\.\d+)?$/.test(normal)) {
      return 0;
    }
    var partes = normal.split(".");
    var kg = parseInt(partes[0], 10) || 0;
    var frac = (partes[1] || "").slice(0, 3);
    while (frac.length < 3) {
      frac += "0";
    }
    return kg * 1000 + (parseInt(frac, 10) || 0);
  }

  function moeda(centavos) {
    var neg = centavos < 0;
    var abs = Math.abs(Math.round(centavos));
    var reais = Math.floor(abs / 100);
    var resto = abs % 100;
    var rStr = String(reais).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return (neg ? "-R$ " : "R$ ") + rStr + "," + (resto < 10 ? "0" + resto : String(resto));
  }

  function formatarPctBps(bps) {
    var neg = bps < 0;
    var abs = Math.abs(Math.round(bps));
    var inteiro = Math.floor(abs / 100);
    var dec = abs % 100;
    return (neg ? "-" : "") + inteiro + "," + (dec < 10 ? "0" + dec : String(dec)) + "%";
  }

  function formatarKgGramas(gramas) {
    var g = Math.max(0, Math.round(gramas));
    var kg = Math.floor(g / 1000);
    var resto = Math.round((g % 1000) / 10);
    if (resto >= 100) {
      kg += 1;
      resto = 0;
    }
    return kg + "," + (resto < 10 ? "0" + resto : String(resto)) + " kg";
  }

  function definirTexto(id, txt) {
    var el = $(id);
    if (el) {
      el.textContent = txt;
    }
  }

  /* 1) Calculadora de Ração a Granel */
  function calcularGranel() {
    var precoSaco = parseCentavos($("gr-preco-saco").value);
    var pesoGramas = parseGramas($("gr-peso-kg").value);
    var quebraBps = parseBps($("gr-quebra").value);
    var margemBps = parseBps($("gr-margem").value);

    var gramasAproveitaveis = Math.round((pesoGramas * (10000 - quebraBps)) / 10000);
    if (precoSaco <= 0 || gramasAproveitaveis <= 0) {
      definirTexto("gr-res-preco-kg", "R$ 0,00 / kg");
      definirTexto("gr-res-lucro-saco", "R$ 0,00");
      definirTexto("gr-res-equilibrio", "0,00 kg");
      definirTexto("gr-res-custo-kg", "R$ 0,00 / kg");
      return;
    }

    var custoPorKg = Math.round((precoSaco * 1000) / gramasAproveitaveis);
    var precoVendaKg = Math.round((custoPorKg * (10000 + margemBps)) / 10000);
    var receitaSaco = Math.round((precoVendaKg * gramasAproveitaveis) / 1000);
    var lucroSaco = receitaSaco - precoSaco;
    var equilibrioGramas = precoVendaKg > 0 ? Math.ceil((precoSaco * 1000) / precoVendaKg) : 0;

    definirTexto("gr-res-preco-kg", moeda(precoVendaKg) + " / kg");
    definirTexto("gr-res-lucro-saco", moeda(lucroSaco));
    definirTexto("gr-res-equilibrio", formatarKgGramas(equilibrioGramas));
    definirTexto("gr-res-custo-kg", moeda(custoPorKg) + " / kg");
  }

  /* 2) Calculadora de Lucro Real vs. Taxa de Maquininha */
  var TAXAS_PADRAO = {
    pix: "0,00",
    debito: "1,69",
    credito_vista: "3,49",
    credito_3x: "5,99",
    credito_6x: "8,99",
    credito_12x: "14,99"
  };

  function calcularMaquininha() {
    var venda = parseCentavos($("mq-venda").value);
    var custo = parseCentavos($("mq-custo").value);
    var taxaBps = parseBps($("mq-taxa").value);

    var taxaCentavos = Math.round((venda * taxaBps) / 10000);
    var liquidoConta = venda - taxaCentavos;
    var lucroReal = liquidoConta - custo;
    var lucroPix = venda - custo;
    var diferencaPix = lucroPix - lucroReal;
    var margemRealBps = venda > 0 ? Math.round((lucroReal * 10000) / venda) : 0;

    definirTexto("mq-res-liquido", moeda(liquidoConta));
    definirTexto("mq-res-lucro", moeda(lucroReal) + " (" + formatarPctBps(margemRealBps) + ")");
    definirTexto("mq-res-taxa", moeda(taxaCentavos));
    definirTexto("mq-res-pix", moeda(lucroPix) + (diferencaPix > 0 ? " (+" + moeda(diferencaPix) + " vs. cartão)" : " (igual ao Pix)"));
  }

  /* 3) Calculadora de Preço de Banho & Tosa */
  function calcularBanhoTosa() {
    var insumos = parseCentavos($("bt-insumos").value);
    var tempoMin = Math.max(1, parseInt($("bt-tempo").value, 10) || 0);
    var comissaoBps = parseBps($("bt-comissao").value);
    var lucroDesejado = parseCentavos($("bt-lucro").value);

    var divisor = 10000 - comissaoBps;
    if (divisor <= 0) {
      definirTexto("bt-res-preco", "Comissão deve ser < 100%");
      definirTexto("bt-res-comissao", "R$ 0,00");
      definirTexto("bt-res-margem", "0,00%");
      definirTexto("bt-res-hora", "R$ 0,00 / h");
      return;
    }

    var baseNecessaria = insumos + lucroDesejado;
    var precoMinimo = Math.ceil((baseNecessaria * 10000) / divisor);
    var comissaoValor = Math.round((precoMinimo * comissaoBps) / 10000);
    var margemLiquida = precoMinimo - insumos - comissaoValor;
    var margemPctBps = precoMinimo > 0 ? Math.round((margemLiquida * 10000) / precoMinimo) : 0;
    var ganhoHora = Math.round((margemLiquida * 60) / tempoMin);

    definirTexto("bt-res-preco", moeda(precoMinimo));
    definirTexto("bt-res-comissao", moeda(comissaoValor));
    definirTexto("bt-res-margem", moeda(margemLiquida) + " (" + formatarPctBps(margemPctBps) + ")");
    definirTexto("bt-res-hora", moeda(ganhoHora) + " / h");
  }

  function ligarAbas() {
    var abas = Array.prototype.slice.call(document.querySelectorAll("[data-ferr-aba]"));
    if (!abas.length) {
      return;
    }
    function ativar(alvo) {
      for (var i = 0; i < abas.length; i += 1) {
        var ativa = abas[i] === alvo;
        abas[i].setAttribute("aria-selected", ativa ? "true" : "false");
        abas[i].tabIndex = ativa ? 0 : -1;
        var painel = $(abas[i].getAttribute("aria-controls"));
        if (painel) {
          painel.hidden = !ativa;
        }
      }
    }
    for (var j = 0; j < abas.length; j += 1) {
      (function (aba) {
        aba.addEventListener("click", function () {
          ativar(aba);
        });
      })(abas[j]);
    }
    ativar(abas[0]);
  }

  function iniciar() {
    ligarAbas();

    var grInputs = ["gr-preco-saco", "gr-peso-kg", "gr-quebra", "gr-margem"];
    for (var i = 0; i < grInputs.length; i += 1) {
      var elGr = $(grInputs[i]);
      if (elGr) {
        elGr.addEventListener("input", calcularGranel);
      }
    }

    var formaSel = $("mq-forma");
    if (formaSel) {
      formaSel.addEventListener("change", function () {
        var padrao = TAXAS_PADRAO[formaSel.value];
        if (padrao !== undefined && $("mq-taxa")) {
          $("mq-taxa").value = padrao;
        }
        calcularMaquininha();
      });
    }
    var mqInputs = ["mq-venda", "mq-custo", "mq-taxa"];
    for (var j = 0; j < mqInputs.length; j += 1) {
      var elMq = $(mqInputs[j]);
      if (elMq) {
        elMq.addEventListener("input", calcularMaquininha);
      }
    }

    var btInputs = ["bt-insumos", "bt-tempo", "bt-comissao", "bt-lucro"];
    for (var k = 0; k < btInputs.length; k += 1) {
      var elBt = $(btInputs[k]);
      if (elBt) {
        elBt.addEventListener("input", calcularBanhoTosa);
      }
    }

    calcularGranel();
    calcularMaquininha();
    calcularBanhoTosa();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
