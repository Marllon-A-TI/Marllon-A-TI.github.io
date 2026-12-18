/* Calculadora / Quiz de Diagnóstico (100% JS local, zero envio de dados pessoais, CSP estrita). */
(function () {
  "use strict";

  var selecao = {
    ramo: null,
    lojas: null,
    rotina: null,
    equipamento: null
  };

  var CATALOGO = {
    hortifruti: {
      nome: "Fluxo Hortifrúti & Mercearia",
      preco: "R$ 49,99/mês",
      linkDetalhes: "../hortifruti/",
      rotuloDetalhes: "Conhecer Hortifrúti"
    },
    banho_tosa: {
      nome: "Fluxo Banho & Tosa",
      preco: "R$ 49,99/mês",
      linkDetalhes: "../demo/banho-tosa/",
      rotuloDetalhes: "Testar Demo agora"
    },
    petshop: {
      nome: "Fluxo Pet Shop & Casa de Ração",
      preco: "R$ 69,99/mês",
      linkDetalhes: "../demo/petshop/",
      rotuloDetalhes: "Testar Demo agora"
    },
    petshop_completo: {
      nome: "Combo Pet Shop + Banho & Tosa",
      preco: "R$ 79,99/mês",
      linkDetalhes: "../demo/petshop/",
      rotuloDetalhes: "Testar Demo agora"
    }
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
    var faltando = !selecao.ramo || !selecao.lojas || !selecao.rotina || !selecao.equipamento;
    var aviso = $("quiz-aviso");
    if (aviso) {
      aviso.hidden = !faltando;
    }
    if (faltando) {
      return;
    }
    var produto = selecao.ramo;
    var info = CATALOGO[produto] || CATALOGO.petshop;

    var dicas = [];
    if (selecao.rotina === "maquininha") {
      dicas.push("Ative o desconto automático das taxas de débito e crédito no painel de Lucro Real para enxergar a margem líquida de cada venda.");
    } else if (selecao.rotina === "granel") {
      dicas.push(produto === "hortifruti"
        ? "Use código PLU curto, etiqueta de balança com tara em 1 clique e Perdas & Quebras no Lucro Real."
        : "Use a função Abrir saco → granel em 1 clique para evitar perda de quilos na conversão do saco fechado.");
    } else if (selecao.rotina === "agenda") {
      dicas.push("Organize a agenda em 7 colunas com alertas AGRESSIVO/ALERGIA, Sala de Espera e envio direto do atendimento ao caixa.");
    } else {
      dicas.push("Assistente Lateral local (R$ 0,00), Leitor de nota (arquivo, PDF ou foto) local, Catálogo/Encarte do Dia e Controle Remoto do Dono (/dono/, somente com internet) já vêm incluídos no Plano Único Completo.");
    }

    if (selecao.lojas === "2") {
      dicas.push("Com 2 lojas do mesmo titular, a 2.ª loja tem 20% OFF automático no checkout.");
    } else if (selecao.lojas === "3" || selecao.lojas === "4+") {
      dicas.push("A partir da 3.ª loja do mesmo titular você recebe 30% OFF por filial, com convite individual e dados isolados.");
    }

    if (produto === "banho_tosa") {
      dicas.push("Fiscal correto: no Banho & Tosa você emite recibo não fiscal na hora e NFS-e no portal da prefeitura.");
    } else {
      dicas.push("No varejo no RJ, você emite NFC-e própria com Certificado A1 + CSC sem taxa por nota, já preparada para os campos IBS/CBS de 2027.");
    }

    var ganhoEstimado = selecao.lojas === "1"
      ? "caixa, estoque e fechamento do dia no mesmo lugar, funcionando mesmo se a internet cair"
      : "cada loja com seus próprios dados isolados e visão consolidada no Controle Remoto do Dono (com internet)";

    $("quiz-titulo-rec").textContent = "Recomendado: " + info.nome + " — Plano Único Completo (" + info.preco + ")";
    $("quiz-resumo-rec").textContent = dicas.join(" ");
    $("quiz-estimativa").textContent = "O que muda na prática: " + ganhoEstimado + ".";

    var btnAssinar = $("quiz-btn-assinar");
    btnAssinar.href = "../assinar/?produto=" + encodeURIComponent(produto) +
      "&lojas=" + encodeURIComponent(selecao.lojas) + "&ciclo=ANUAL";

    var btnDemo = $("quiz-btn-demo");
    btnDemo.href = info.linkDetalhes;
    btnDemo.textContent = info.rotuloDetalhes;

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
