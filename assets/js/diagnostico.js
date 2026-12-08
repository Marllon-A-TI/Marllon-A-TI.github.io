/* Calculadora / Quiz de Diagnóstico (100% JS local, zero envio de dados pessoais, CSP estrita). */
(function () {
  "use strict";

  var selecao = {
    ramo: "petshop",
    lojas: "1",
    rotina: "granel",
    equipamento: "pc"
  };

  function $(id) {
    return document.getElementById(id);
  }

  function marcarGrupo(grupo, valor) {
    var botoes = document.querySelectorAll('[data-quiz-grupo="' + grupo + '"]');
    for (var i = 0; i < botoes.length; i += 1) {
      var ativo = botoes[i].getAttribute("data-quiz-valor") === valor;
      botoes[i].classList.toggle("ativo", ativo);
      botoes[i].setAttribute("aria-pressed", ativo ? "true" : "false");
    }
  }

  function calcularDiagnostico() {
    var produto = selecao.ramo;
    var plano = selecao.rotina === "entregas" ? "pro" : "basico";
    var nomeProduto = produto === "banho_tosa"
      ? "Fluxo Banho & Tosa"
      : (produto === "petshop_completo" ? "Combo Pet Shop + Banho & Tosa" : "Fluxo Pet Shop & Casa de Ração");
    var nomePlano = plano === "pro" ? "Plano Pro" : "Plano Básico";

    var precoMensal = produto === "banho_tosa"
      ? (plano === "pro" ? "R$ 109,99/mês" : "R$ 59,99/mês")
      : (produto === "petshop_completo"
        ? (plano === "pro" ? "R$ 139,99/mês" : "R$ 89,99/mês")
        : (plano === "pro" ? "R$ 119,99/mês" : "R$ 69,99/mês"));

    var dicas = [];
    if (selecao.rotina === "maquininha") {
      dicas.push("Ative o desconto automático das taxas de débito e crédito no painel de Lucro Real para enxergar a margem líquida de cada venda.");
    } else if (selecao.rotina === "granel") {
      dicas.push("Use a função Abrir saco -> granel em 1 clique para evitar perda de quilos na conversão do saco fechado.");
    } else if (selecao.rotina === "agenda") {
      dicas.push("Organize a agenda por profissional com ficha de alergias e envio direto do atendimento para o caixa.");
    } else {
      dicas.push("Com o Plano Pro você lê notas por foto ou PDF com IA, usa o Copiloto Financeiro e acompanha o Espelho Remoto no celular.");
    }

    if (selecao.lojas === "2") {
      dicas.push("Com 2 lojas do mesmo titular, a 2.ª loja tem 20% OFF automático no checkout.");
    } else if (selecao.lojas === "3" || selecao.lojas === "4+") {
      dicas.push("A partir da 3.ª loja do mesmo titular você recebe 30% OFF por filial, com convite individual e dados isolados.");
    }

    if (produto === "banho_tosa") {
      dicas.push("Fiscal correto: no Banho & Tosa você emite recibo não fiscal na hora e NFS-e no portal da prefeitura.");
    } else {
      dicas.push("No Pet Shop e no Combo (RJ), você emite NFC-e própria com Certificado A1 sem taxa por nota.");
    }

    var ganhoEstimado = selecao.lojas === "1" ? "3 a 6 horas por semana" : "6 a 12 horas por semana na rede";
    if (selecao.rotina === "granel" || selecao.rotina === "maquininha") {
      ganhoEstimado += " e redução estimada de 2% a 5% em furos de estoque/taxas";
    }

    $("quiz-titulo-rec").textContent = "Recomendado para você: " + nomeProduto + " — " + nomePlano + " (" + precoMensal + ")";
    $("quiz-resumo-rec").textContent = dicas.join(" ");
    $("quiz-estimativa").textContent = "Ganho ilustrativo de organização e controle: " + ganhoEstimado + ".";

    var btnAssinar = $("quiz-btn-assinar");
    btnAssinar.href = "../assinar/index.html?produto=" + encodeURIComponent(produto) +
      "&plano=" + encodeURIComponent(plano) +
      "&lojas=" + encodeURIComponent(selecao.lojas) + "&ciclo=ANUAL";

    var btnDemo = $("quiz-btn-demo");
    btnDemo.href = produto === "banho_tosa" ? "../demo/banho-tosa/index.html" : "../demo/petshop/index.html";

    var btnAppBt = $("quiz-btn-app-bt");
    btnAppBt.hidden = !(selecao.equipamento === "celular" || produto === "banho_tosa" || produto === "petshop_completo");

    var resBox = $("quiz-resultado");
    resBox.hidden = false;

    if (typeof window.fluxoEnviarEventoFunil === "function") {
      window.fluxoEnviarEventoFunil("quiz_concluido", produto);
    }
  }

  function iniciar() {
    var botoes = document.querySelectorAll("[data-quiz-grupo]");
    for (var i = 0; i < botoes.length; i += 1) {
      botoes[i].addEventListener("click", function () {
        var grupo = this.getAttribute("data-quiz-grupo");
        var valor = this.getAttribute("data-quiz-valor");
        selecao[grupo] = valor;
        marcarGrupo(grupo, valor);
      });
    }
    var btnCalc = $("quiz-calcular");
    if (btnCalc) {
      btnCalc.addEventListener("click", calcularDiagnostico);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
