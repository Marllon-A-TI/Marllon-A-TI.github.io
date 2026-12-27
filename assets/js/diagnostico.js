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
    camelo: {
      nome: "Fluxo Camelô & Ambulante",
      preco: "R$ 29,99/mês",
      linkDetalhes: "../demo/camelo/",
      rotuloDetalhes: "Testar Demo agora"
    },
    construcao: {
      nome: "Fluxo Material de Construção & Ferragens",
      preco: "R$ 49,99/mês",
      linkDetalhes: "../demo/construcao/",
      rotuloDetalhes: "Testar Demo agora"
    },
    assistencia: {
      nome: "Fluxo Assistência Técnica & Oficina",
      preco: "R$ 49,99/mês",
      linkDetalhes: "../demo/assistencia/",
      rotuloDetalhes: "Testar Demo agora"
    },
    adega: {
      nome: "Fluxo Distribuidora de Bebidas & Adega",
      preco: "R$ 49,99/mês",
      linkDetalhes: "../demo/adega/",
      rotuloDetalhes: "Testar Demo agora"
    },
    lanchonete: {
      nome: "Fluxo Hamburgueria & Lanchonete",
      preco: "R$ 49,99/mês",
      linkDetalhes: "../demo/lanchonete/",
      rotuloDetalhes: "Testar Demo agora"
    },
    moda: {
      nome: "Fluxo Moda, Roupas & Calçados",
      preco: "R$ 49,99/mês",
      linkDetalhes: "../demo/moda/",
      rotuloDetalhes: "Testar Demo agora"
    },
    acaiteria: {
      nome: "Fluxo Açaíteria & Sorveteria",
      preco: "R$ 49,99/mês",
      linkDetalhes: "../acaiteria/",
      rotuloDetalhes: "Conhecer Açaíteria"
    },
    servicos_salao: {
      nome: "Fluxo Beleza, Barbearia & Estética",
      preco: "R$ 49,99/mês",
      linkDetalhes: "../beleza/",
      rotuloDetalhes: "Conhecer Beleza & Estética"
    },
    papelaria: {
      nome: "Fluxo Papelaria & Armarinho",
      preco: "R$ 49,99/mês",
      linkDetalhes: "../papelaria/",
      rotuloDetalhes: "Conhecer Papelaria"
    },
    mercado: {
      nome: "Fluxo Mercado & Mercearia",
      preco: "R$ 49,99/mês",
      linkDetalhes: "../mercado/",
      rotuloDetalhes: "Conhecer Mercado"
    },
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

  /* Só celular: nada de loja, computador, nota ou desconto por filial. */
  function mostrarCamelo(info) {
    $("quiz-titulo-rec").textContent = "Recomendado: " + info.nome + " (" + info.preco + ")";
    $("quiz-resumo-rec").textContent = "Você só precisa do celular. Anote a venda em 2 toques, lance a compra do atacado para saber o custo de cada item e " +
      "separe todo dia o dinheiro da mercadoria. Se mais alguém vende com você, cada celular tem a sua própria assinatura." +
      (selecao.equipamento === "celular" ? "" : " Este aplicativo não funciona junto com o computador da loja.");
    $("quiz-estimativa").textContent = "O que muda na prática: no fim do dia você sabe quanto é para repor e quanto é seu, mesmo sem sinal na rua.";
    $("quiz-btn-assinar").href = "../assinar/?oferta=camelo&isolado=1";
    $("quiz-btn-demo").href = info.linkDetalhes;
    $("quiz-btn-demo").textContent = info.rotuloDetalhes;
    $("quiz-btn-app-bt").hidden = true;
    $("quiz-resultado").hidden = false;
    if (typeof window.fluxoEnviarEventoFunil === "function") {
      window.fluxoEnviarEventoFunil("quiz_concluido", "camelo");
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

    if (produto === "camelo") {
      mostrarCamelo(info);
      return;
    }

    var dicas = [];
    if (selecao.rotina === "maquininha") {
      dicas.push("Ative o desconto automático das taxas de débito e crédito no painel de Lucro Real para enxergar a margem líquida de cada venda.");
    } else if (selecao.rotina === "granel") {
      dicas.push(produto === "lanchonete"
        ? "Use a montagem do lanche com extras e combo, a Tela de Cozinha com senha e a taxa de entrega por bairro."
        : produto === "adega"
        ? "Use o preço gelada e natural, o controle de casco com caução e os combos que baixam cada item do estoque."
        : produto === "assistencia"
        ? "Use a Ordem de Serviço com protocolo em duas vias, as peças e a mão de obra na mesma conta e o controle de garantia de 90 dias."
        : produto === "construcao"
        ? "Use a calculadora de m² com a margem de quebra, a venda por metro e quilo e a entrega em obra com saldo e romaneio."
        : produto === "moda"
        ? "Use a grade de tamanho e cor, a Malinha em Casa com fechamento em 1 clique e a Troca Fácil com Vale-Crédito."
        : produto === "acaiteria"
        ? "Use o Montador 3 toques com limite de adicionais grátis, Self-Service por peso com Tara 1 clique + Happy Hour do Quilo no mesmo cupom e Ficha Técnica do balde de 10 L."
        : produto === "papelaria"
        ? "Use modelos de Lista Escolar em 1 clique, venda fitas por metro (MT) no teclado e lance xerox ou encadernação na mesma venda."
        : produto === "mercado"
        ? "Use a etiqueta da balança nos frios, o Abrir Fardo para virar unidades soltas e o Leve X Pague Y no caixa."
        : produto === "hortifruti"
        ? "Use código PLU curto, etiqueta de balança com tara em 1 clique e Perdas & Quebras no Lucro Real."
        : "Use a função Abrir saco → granel em 1 clique para evitar perda de quilos na conversão do saco fechado.");
    } else if (selecao.rotina === "agenda") {
      dicas.push(produto === "servicos_salao"
        ? "Organize a agenda por profissional e salas/cabines sem conflito, use Clube & Pacotes, Comanda Multiprofissional com comissões Salão Parceiro e Retorno Programado."
        : "Organize a agenda em 7 colunas com alertas AGRESSIVO/ALERGIA, Sala de Espera e envio direto do atendimento ao caixa.");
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
    } else if (produto === "servicos_salao") {
      dicas.push("Transparência fiscal: serviços saem no recibo/comanda da loja (eventual NFS-e emitida no portal nacional gratuito) e a revenda opcional de produtos fica separada automaticamente.");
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
