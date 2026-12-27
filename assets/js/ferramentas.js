/* Calculadoras Gratuitas do Fluxo (100% JS local, centavos inteiros, CSP estrita, somente textContent).
 * Simulação estimativa para apoio à gestão; não substitui orientação contábil (Regra C7).
 */
(function () {
  "use strict";

  var SLUGS_ABAS = ["preco", "acai", "salao", "delivery"];

  var TAXAS_PADRAO = {
    pix: "0,00",
    debito: "1,69",
    credito_vista: "3,49",
    credito_3x: "5,99",
    credito_6x: "8,99",
    credito_12x: "14,99"
  };

  var resumosWhats = {
    preco: "",
    acai: "",
    salao: "",
    delivery: ""
  };

  function $(id) {
    return document.getElementById(id);
  }

  /* Converte texto decimal pt-BR ("145,90" ou "145.90") para centavos inteiros sem usar float em dinheiro. */
  function parseCentavos(texto) {
    var limpo = String(texto || "").trim().replace(/R\$/gi, "").replace(/\s+/g, "");
    if (!limpo) {
      return 0;
    }
    /* "1.500" é mil e quinhentos; "12.50" (ponto do teclado do celular) é doze e cinquenta. */
    var milhar = /^[1-9]\d{0,2}(?:\.\d{3})+$/.test(limpo);
    var normal = milhar || limpo.indexOf(",") >= 0 ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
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
  function parseBps(texto, maximo) {
    var teto = typeof maximo === "number" ? maximo : 9900;
    /* Em percentual o ponto é sempre decimal: "3.499" é 3,49%, nunca três mil. */
    var v = parseCentavos(String(texto || "").replace("%", "").replace(/^\s*(\d+)\.(\d+)\s*$/, "$1,$2"));
    return Math.max(0, Math.min(teto, v));
  }

  function parseInteiro(texto, minimo, maximo) {
    var limpo = String(texto || "").replace(/\D+/g, "");
    var val = parseInt(limpo, 10);
    if (isNaN(val)) {
      return minimo;
    }
    return Math.max(minimo, Math.min(maximo, val));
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

  function definirTexto(id, txt) {
    var el = $(id);
    if (el) {
      el.textContent = txt;
    }
  }

  function definirAlerta(id, tipo, texto) {
    var el = $(id);
    if (!el) {
      return;
    }
    el.classList.remove("ferr-alerta-perigo", "ferr-alerta-aviso", "ferr-alerta-ok");
    if (!texto) {
      el.hidden = true;
      el.textContent = "";
      return;
    }
    el.classList.add(tipo === "perigo" ? "ferr-alerta-perigo" : (tipo === "ok" ? "ferr-alerta-ok" : "ferr-alerta-aviso"));
    el.textContent = texto;
    el.hidden = false;
  }

  /* 1) Preço de Venda & Lucro Real (com Taxa da Maquininha) */
  function calcularPreco() {
    var custo = parseCentavos($("pc-custo").value);
    var taxaBps = parseBps($("pc-taxa").value, 9900);
    var despBps = parseBps($("pc-despesas").value, 9900);
    var margemBps = parseBps($("pc-margem").value, 9900);
    var precoAtual = parseCentavos($("pc-preco-atual").value);

    var divisor = 10000 - taxaBps - despBps - margemBps;
    if (divisor <= 0) {
      definirTexto("pc-res-sugerido", "Revise as taxas");
      definirTexto("pc-res-lucro", "R$ 0,00");
      definirTexto("pc-res-margem", "0,00%");
      definirTexto("pc-res-atual", "—");
      definirTexto("pc-res-atual-sub", "Taxa + despesas + margem devem somar menos de 100%");
      definirAlerta("pc-alerta", "perigo", "A soma de taxa da maquininha, despesas e margem desejada chegou a 100% ou mais.");
      resumosWhats.preco = "Simulação de Preço de Venda: ajuste os percentuais para somarem menos de 100%.";
      return;
    }

    var precoSugerido = custo > 0 ? Math.ceil((custo * 10000) / divisor) : 0;
    var descTaxaSug = Math.round((precoSugerido * taxaBps) / 10000);
    var descDespSug = Math.round((precoSugerido * despBps) / 10000);
    var lucroSugerido = precoSugerido - custo - descTaxaSug - descDespSug;
    var margemRealSugBps = precoSugerido > 0 ? Math.round((lucroSugerido * 10000) / precoSugerido) : 0;

    definirTexto("pc-res-sugerido", moeda(precoSugerido));
    definirTexto("pc-res-lucro", moeda(lucroSugerido));
    definirTexto("pc-res-margem", formatarPctBps(margemRealSugBps));

    var divEmpate = 10000 - taxaBps - despBps;
    var precoEmpate = custo > 0 && divEmpate > 0 ? Math.ceil((custo * 10000) / divEmpate) : 0;
    var linhaAtualResumo = "";

    if (precoAtual > 0) {
      var taxaAtual = Math.round((precoAtual * taxaBps) / 10000);
      var despAtual = Math.round((precoAtual * despBps) / 10000);
      var lucroAtual = precoAtual - custo - taxaAtual - despAtual;
      var margemAtualBps = Math.round((lucroAtual * 10000) / precoAtual);

      definirTexto("pc-res-atual", moeda(lucroAtual));
      definirTexto("pc-res-atual-sub", "Margem real no preço atual (" + moeda(precoAtual) + "): " + formatarPctBps(margemAtualBps));
      linhaAtualResumo = "\nPreço atual (" + moeda(precoAtual) + "): " + moeda(lucroAtual) + " (" + formatarPctBps(margemAtualBps) + ")";

      if (lucroAtual < 0) {
        definirAlerta(
          "pc-alerta",
          "perigo",
          "Prejuízo detectado: cobrando " + moeda(precoAtual) + ", você perde " + moeda(Math.abs(lucroAtual)) +
          " por unidade (" + formatarPctBps(margemAtualBps) + "). Preço mínimo para empatar: " + moeda(precoEmpate) + "."
        );
      } else if (lucroAtual === 0) {
        definirAlerta(
          "pc-alerta",
          "aviso",
          "Empate sem sobra: cobrando " + moeda(precoAtual) + ", o valor cobre custo, taxa e despesas sem lucro."
        );
      } else if (margemAtualBps < margemBps) {
        definirAlerta(
          "pc-alerta",
          "aviso",
          "Abaixo da meta: cobrando " + moeda(precoAtual) + ", sobra " + moeda(lucroAtual) +
          " (" + formatarPctBps(margemAtualBps) + "), abaixo da margem desejada de " + formatarPctBps(margemBps) + "."
        );
      } else {
        definirAlerta(
          "pc-alerta",
          "ok",
          "Preço atual saudável: sobra " + moeda(lucroAtual) + " (" + formatarPctBps(margemAtualBps) + ") já descontando taxa e despesas."
        );
      }
    } else {
      definirTexto("pc-res-atual", "Opcional");
      definirTexto("pc-res-atual-sub", "Digite seu preço atual para conferir se há prejuízo");
      definirAlerta("pc-alerta", "", "");
    }

    resumosWhats.preco = [
      "*Simulação de Preço de Venda & Lucro Real*",
      "Custo: " + moeda(custo),
      "Taxa maquininha: " + formatarPctBps(taxaBps) + " | Despesas: " + formatarPctBps(despBps),
      "Preço sugerido: " + moeda(precoSugerido),
      "Lucro líquido: " + moeda(lucroSugerido) + " (" + formatarPctBps(margemRealSugBps) + ")" + linhaAtualResumo,
      "Simulação estimativa para apoio à gestão."
    ].join("\n");
  }

  /* 2) Lucro & CMV por Copo de Açaí / Sorvete */
  function calcularAcai() {
    var custoKg = parseCentavos($("ac-custo-kg").value);
    var gramas = parseInteiro($("ac-gramas").value, 0, 50000);
    var adicionais = parseCentavos($("ac-adicionais").value);
    var embalagem = parseCentavos($("ac-embalagem").value);
    var precoVenda = parseCentavos($("ac-preco").value);
    var coposDia = parseInteiro($("ac-copos-dia").value, 0, 50000);

    var custoBase = Math.round((custoKg * gramas) / 1000);
    var custoTotal = custoBase + adicionais + embalagem;
    var lucroCopo = precoVenda - custoTotal;
    var cmvBps = precoVenda > 0 ? Math.round((custoTotal * 10000) / precoVenda) : 0;
    var lucro30Dias = lucroCopo * coposDia * 30;

    definirTexto("ac-res-lucro", moeda(lucroCopo));
    definirTexto("ac-res-cmv", formatarPctBps(cmvBps));
    definirTexto("ac-res-custo", moeda(custoTotal));
    definirTexto("ac-res-custo-sub", "Base " + moeda(custoBase) + " + adic. " + moeda(adicionais) + " + emb. " + moeda(embalagem));
    definirTexto("ac-res-mes", moeda(lucro30Dias));

    if (precoVenda <= 0) {
      definirAlerta("ac-alerta", "aviso", "Informe o preço de venda do copo para calcular o CMV e o lucro.");
    } else if (lucroCopo < 0) {
      definirAlerta(
        "ac-alerta",
        "perigo",
        "Prejuízo por copo: os insumos e embalagem (" + moeda(custoTotal) + ") superam o preço de venda (" + moeda(precoVenda) + ")."
      );
    } else if (cmvBps > 5500) {
      definirAlerta(
        "ac-alerta",
        "aviso",
        "CMV elevado (" + formatarPctBps(cmvBps) + "): controle o limite de adicionais grátis ou ajuste o preço do copo."
      );
    } else {
      definirAlerta(
        "ac-alerta",
        "ok",
        "Copo equilibrado: CMV de " + formatarPctBps(cmvBps) + " com lucro de " + moeda(lucroCopo) + " por unidade."
      );
    }

    resumosWhats.acai = [
      "*Simulação Copo de Açaí / Sorvete*",
      "Base (" + gramas + " g): " + moeda(custoBase) + " | Adicionais: " + moeda(adicionais) + " | Embalagem: " + moeda(embalagem),
      "Custo total por copo: " + moeda(custoTotal),
      "Preço de venda: " + moeda(precoVenda) + " | CMV: " + formatarPctBps(cmvBps),
      "Lucro por copo: " + moeda(lucroCopo),
      "Projeção em 30 dias (" + coposDia + " copos/dia): " + moeda(lucro30Dias),
      "Simulação estimativa para apoio à gestão."
    ].join("\n");
  }

  /* 3) Comissão de Barbearia & Salão Parceiro */
  function calcularSalao() {
    var valorServico = parseCentavos($("sl-valor").value);
    var taxaBps = parseBps($("sl-taxa").value, 9900);
    var insumo = parseCentavos($("sl-insumo").value);
    var comissaoBps = parseBps($("sl-comissao").value, 10000);
    var abaterAntes = Boolean($("sl-abater") && $("sl-abater").checked);

    var descontoTaxa = Math.round((valorServico * taxaBps) / 10000);
    var descontosTotais = descontoTaxa + insumo;
    var baseComissao = abaterAntes ? (valorServico - descontosTotais) : valorServico;
    var parteProf = baseComissao > 0 ? Math.round((baseComissao * comissaoBps) / 10000) : 0;
    var parteSalao = valorServico - descontosTotais - parteProf;

    definirTexto("sl-res-prof", moeda(parteProf));
    definirTexto("sl-res-salao", moeda(parteSalao));
    definirTexto("sl-res-descontos", moeda(descontosTotais));
    definirTexto("sl-res-descontos-sub", "Taxa " + moeda(descontoTaxa) + " + Insumo " + moeda(insumo));
    definirTexto("sl-res-base", moeda(Math.max(0, baseComissao)));
    definirTexto("sl-res-regra", abaterAntes ? "Comissão sobre líquido (" + formatarPctBps(comissaoBps) + ")" : "Comissão sobre bruto (" + formatarPctBps(comissaoBps) + ")");

    if (abaterAntes && baseComissao <= 0 && valorServico > 0) {
      definirAlerta(
        "sl-alerta",
        "perigo",
        "A taxa da maquininha e o insumo (" + moeda(descontosTotais) + ") consumiram todo o valor do serviço."
      );
    } else if (parteSalao < 0) {
      definirAlerta(
        "sl-alerta",
        "perigo",
        "Saldo negativo para o salão (" + moeda(parteSalao) + "): comissão + insumo + taxa ultrapassam o valor cobrado."
      );
    } else {
      definirAlerta("sl-alerta", "", "");
    }

    resumosWhats.salao = [
      "*Resumo de Comissão — Salão Parceiro*",
      "Serviço: " + moeda(valorServico),
      "Taxa maquininha (" + formatarPctBps(taxaBps) + "): -" + moeda(descontoTaxa),
      "Insumo / material: -" + moeda(insumo),
      "Base aplicada (" + (abaterAntes ? "após taxa e insumo" : "sobre o valor bruto") + "): " + moeda(Math.max(0, baseComissao)),
      "Repasse Profissional (" + formatarPctBps(comissaoBps) + "): " + moeda(parteProf),
      "Líquido do Salão: " + moeda(parteSalao),
      "Simulação estimativa para apoio à gestão."
    ].join("\n");
  }

  /* 4) Economia de Delivery Próprio (Catálogo /loja/ + WhatsApp) */
  function calcularDelivery() {
    var ticket = parseCentavos($("dl-ticket").value);
    var pedidosMes = parseInteiro($("dl-pedidos").value, 0, 100000);
    var comissaoBps = parseBps($("dl-comissao").value, 9900);
    var migracaoBps = parseBps($("dl-migracao").value, 10000);

    var faturamentoMes = ticket * pedidosMes;
    var comissaoMes = Math.round((faturamentoMes * comissaoBps) / 10000);
    var comissaoAno = comissaoMes * 12;
    var economiaMes = Math.round((comissaoMes * migracaoBps) / 10000);
    var economiaAno = economiaMes * 12;

    definirTexto("dl-res-econ-mes", moeda(economiaMes));
    definirTexto("dl-res-econ-ano", moeda(economiaAno));
    definirTexto("dl-res-app-mes", moeda(comissaoMes));
    definirTexto("dl-res-fat-mes", "Faturamento mensal: " + moeda(faturamentoMes));
    definirTexto("dl-res-app-ano", moeda(comissaoAno));

    resumosWhats.delivery = [
      "*Simulação de Economia no Delivery Próprio*",
      "Pedidos/mês: " + pedidosMes + " | Ticket médio: " + moeda(ticket),
      "Comissão média nos aplicativos (" + formatarPctBps(comissaoBps) + "): " + moeda(comissaoMes) + "/mês (" + moeda(comissaoAno) + "/ano)",
      "Migrando " + formatarPctBps(migracaoBps) + " dos recorrentes para pedido direto (/loja/ + WhatsApp):",
      "Economia estimada: " + moeda(economiaMes) + "/mês (" + moeda(economiaAno) + "/ano)",
      "Simulação estimativa para apoio à gestão."
    ].join("\n");
  }

  /* aoFim(true) só quando copiou de verdade: "copiado" sem ter copiado faz a pessoa colar outra coisa no WhatsApp. */
  function copiarTexto(texto, aoFim) {
    if (!texto) {
      return;
    }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(texto).then(function () { aoFim(true); }, function () {
        aoFim(copiarFallback(texto));
      });
      return;
    }
    aoFim(copiarFallback(texto));
  }

  function copiarFallback(texto) {
    var copiou = false;
    var area = document.createElement("textarea");
    area.value = texto;
    area.setAttribute("readonly", "");
    area.className = "ferr-copia-tmp";
    document.body.appendChild(area);
    area.select();
    try {
      copiou = document.execCommand("copy") === true;
    } catch (e) {
      copiou = false; /* navegador bloqueou acesso à área de transferência */
    }
    document.body.removeChild(area);
    return copiou;
  }

  var timersCopia = {};
  function ligarBotoesCopiar() {
    var mapaStatus = {
      preco: "pc-copia-ok",
      acai: "ac-copia-ok",
      salao: "sl-copia-ok",
      delivery: "dl-copia-ok"
    };
    var botoes = Array.prototype.slice.call(document.querySelectorAll("[data-copiar-zap]"));
    for (var i = 0; i < botoes.length; i += 1) {
      (function (btn) {
        btn.addEventListener("click", function () {
          var chave = btn.getAttribute("data-copiar-zap");
          var texto = resumosWhats[chave] || "";
          var statusEl = $(mapaStatus[chave]);
          copiarTexto(texto, function (copiou) {
            if (statusEl) {
              statusEl.textContent = copiou ? "Resultado copiado!" : "Não deu para copiar neste navegador. Tente de novo.";
              statusEl.classList.toggle("ferr-copia-falha", !copiou);
              statusEl.hidden = false;
              if (timersCopia[chave]) {
                window.clearTimeout(timersCopia[chave]);
              }
              timersCopia[chave] = window.setTimeout(function () {
                statusEl.hidden = true;
              }, 3000);
            }
          });
        });
      })(botoes[i]);
    }
  }

  function ligarAbas() {
    var abas = Array.prototype.slice.call(document.querySelectorAll("[data-ferr-aba]"));
    if (!abas.length) {
      return;
    }
    function ativar(alvo, atualizarHash) {
      for (var i = 0; i < abas.length; i += 1) {
        var ativa = abas[i] === alvo;
        abas[i].setAttribute("aria-selected", ativa ? "true" : "false");
        abas[i].tabIndex = ativa ? 0 : -1;
        var painel = $(abas[i].getAttribute("aria-controls"));
        if (painel) {
          painel.hidden = !ativa;
        }
      }
      if (atualizarHash) {
        var slug = alvo.getAttribute("data-ferr-aba");
        if (slug && window.history && typeof window.history.replaceState === "function") {
          window.history.replaceState(null, "", "#" + slug);
        }
      }
    }

    function ativarPorHash() {
      var hash = String(window.location.hash || "").replace(/^#/, "").toLowerCase();
      if (SLUGS_ABAS.indexOf(hash) < 0) {
        return false;
      }
      for (var i = 0; i < abas.length; i += 1) {
        if (abas[i].getAttribute("data-ferr-aba") === hash) {
          ativar(abas[i], false);
          return true;
        }
      }
      return false;
    }

    for (var j = 0; j < abas.length; j += 1) {
      (function (idx, aba) {
        aba.addEventListener("click", function () {
          ativar(aba, true);
        });
        aba.addEventListener("keydown", function (ev) {
          var prox = -1;
          if (ev.key === "ArrowRight") {
            prox = (idx + 1) % abas.length;
          } else if (ev.key === "ArrowLeft") {
            prox = (idx - 1 + abas.length) % abas.length;
          } else if (ev.key === "Home") {
            prox = 0;
          } else if (ev.key === "End") {
            prox = abas.length - 1;
          }
          if (prox >= 0) {
            ev.preventDefault();
            abas[prox].focus();
            ativar(abas[prox], true);
          }
        });
      })(j, abas[j]);
    }

    if (!ativarPorHash()) {
      ativar(abas[0], false);
    }
    window.addEventListener("hashchange", ativarPorHash);
  }

  function ligarInputs(ids, fn) {
    for (var i = 0; i < ids.length; i += 1) {
      var el = $(ids[i]);
      if (el) {
        el.addEventListener("input", fn);
        el.addEventListener("change", fn);
      }
    }
  }

  function iniciar() {
    ligarAbas();
    ligarBotoesCopiar();

    var formaSel = $("pc-forma");
    if (formaSel) {
      formaSel.addEventListener("change", function () {
        var padrao = TAXAS_PADRAO[formaSel.value];
        if (padrao !== undefined && $("pc-taxa")) {
          $("pc-taxa").value = padrao;
        }
        calcularPreco();
      });
    }

    ligarInputs(["pc-custo", "pc-taxa", "pc-despesas", "pc-margem", "pc-preco-atual"], calcularPreco);
    ligarInputs(["ac-custo-kg", "ac-gramas", "ac-adicionais", "ac-embalagem", "ac-preco", "ac-copos-dia"], calcularAcai);
    ligarInputs(["sl-valor", "sl-taxa", "sl-insumo", "sl-comissao", "sl-abater"], calcularSalao);
    ligarInputs(["dl-ticket", "dl-pedidos", "dl-comissao", "dl-migracao"], calcularDelivery);

    calcularPreco();
    calcularAcai();
    calcularSalao();
    calcularDelivery();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
