/* Checkout público (/assinar/) — Plano Único Completo (v0.14.1), 4 vertentes ativas.
 * Integração real com /v1/web/checkout/iniciar e /v1/web/checkout/status.
 * Somente DOM seguro (createElement/textContent), zero estilo inline, valores em centavos inteiros.
 */
(function () {
  "use strict";

  var cfg = window.FLUXO_SITE_CONFIG || {};
  var API_BASE = String(cfg.urlApiCheckout || "https://fluxo-api-cliente-45065395815.southamerica-east1.run.app").replace(/\/+$/, "");
  var STORAGE_KEY = "fluxo_checkout_web_pedido_v1";
  var INTERVALO_POLL_MS = 16000;
  var MAX_POLLS = 112;
  var TERMOS_VERSAO = "2026-12";

  /* Tabela espelho apenas para prévia visual (Plano Único Completo); o valor cobrado é sempre calculado no servidor. */
  var PRECOS_MENSAL_CENTAVOS = {
    camelo: { completo: 2999, basico: 2999, pro: 2999 },
    acaiteria: { completo: 4999, basico: 4999, pro: 4999 },
    construcao: { completo: 4999, basico: 4999, pro: 4999 },
    assistencia: { completo: 4999, basico: 4999, pro: 4999 },
    adega: { completo: 4999, basico: 4999, pro: 4999 },
    lanchonete: { completo: 4999, basico: 4999, pro: 4999 },
    moda: { completo: 4999, basico: 4999, pro: 4999 },
    servicos_salao: { completo: 4999, basico: 4999, pro: 4999 },
    papelaria: { completo: 4999, basico: 4999, pro: 4999 },
    mercado: { completo: 4999, basico: 4999, pro: 4999 },
    hortifruti: { completo: 4999, basico: 4999, pro: 4999 },
    perfumaria: { completo: 4999, basico: 4999, pro: 4999 },
    banho_tosa: { completo: 4999, basico: 4999, pro: 4999 },
    petshop: { completo: 6999, basico: 6999, pro: 6999 },
    petshop_completo: { completo: 7999, basico: 7999, pro: 7999 }
  };
  var MESES_CICLO = { MENSAL: 1, SEMESTRAL: 6, ANUAL: 12 };
  var TETO_PRECO_CENTAVOS = 1000000;

  function centavosValidos(v) {
    return typeof v === "number" && v > 0 && v <= TETO_PRECO_CENTAVOS && Math.floor(v) === v;
  }

  function aplicarCatalogoAoVivo(dados) {
    var ofertas = dados && typeof dados === "object" ? dados.ofertas : null;
    if (!ofertas || typeof ofertas !== "object") {
      return false;
    }
    var novos = {};
    var edicoes = ["camelo", "lanchonete", "adega", "assistencia", "construcao", "moda", "acaiteria", "servicos_salao", "papelaria", "mercado", "hortifruti", "perfumaria", "banho_tosa", "petshop", "petshop_completo"];
    for (var i = 0; i < edicoes.length; i += 1) {
      var ed = edicoes[i];
      var o = ofertas[ed];
      if (!o) {
        novos[ed] = PRECOS_MENSAL_CENTAVOS[ed];
        continue;
      }
      var valor = centavosValidos(o.completo) ? o.completo : (centavosValidos(o.basico) ? o.basico : 0);
      if (!centavosValidos(valor)) {
        return false;
      }
      novos[ed] = { completo: valor, basico: valor, pro: valor };
    }
    PRECOS_MENSAL_CENTAVOS = novos;
    return true;
  }

  function carregarCatalogoAoVivo(aoTerminar) {
    if (typeof fetch !== "function") {
      return;
    }
    var host = String(window.location.hostname || "").toLowerCase();
    if (window.location.protocol !== "https:" || (host !== "erpfluxo.com.br" && host !== "www.erpfluxo.com.br")) {
      return;
    }
    fetch(API_BASE + "/public/v1/catalogo", { method: "GET", cache: "no-store" })
      .then(function (resp) {
        return resp.ok ? resp.json() : null;
      })
      .then(function (dados) {
        if (aplicarCatalogoAoVivo(dados)) {
          aoTerminar();
        }
      })
      .catch(function () {
        /* Offline ou rota indisponível: segue com a tabela estática. */
      });
  }

  var ROTULO_EDICAO = {
    camelo: "Fluxo Camelô & Ambulante",
    acaiteria: "Fluxo Açaíteria & Sorveteria",
    construcao: "Fluxo Material de Construção & Ferragens",
    assistencia: "Fluxo Assistência Técnica & Oficina",
    adega: "Fluxo Distribuidora de Bebidas & Adega",
    lanchonete: "Fluxo Hamburgueria & Lanchonete",
    moda: "Fluxo Moda, Roupas & Calçados",
    servicos_salao: "Fluxo Beleza, Barbearia & Estética",
    papelaria: "Fluxo Papelaria & Armarinho",
    mercado: "Fluxo Mercado & Mercearia",
    hortifruti: "Fluxo Hortifrúti & Mercearia",
    perfumaria: "Fluxo Perfumaria & Cosméticos",
    banho_tosa: "Fluxo Banho & Tosa",
    petshop: "Fluxo Pet Shop & Casa de Ração",
    petshop_completo: "Fluxo Combo (Pet Shop + Banho & Tosa)"
  };
  var ROTULO_CICLO = { MENSAL: "Mensal (1 mês)", SEMESTRAL: "Semestral (6 meses)", ANUAL: "Anual (12 meses)" };
  var ROTULO_FORMA = { pix: "Pix", cartao: "Cartão de crédito" };

  /* Sem instalador publicado não há o que baixar: a página mostra a demonstração e não gera cobrança.
     O Camelô fica de fora porque é só aplicativo de celular. */
  var INSTALADOR_POR_EDICAO = {
    acaiteria: "urlInstaladorAcaiteria",
    construcao: "urlInstaladorConstrucao",
    assistencia: "urlInstaladorAssistencia",
    adega: "urlInstaladorAdega",
    lanchonete: "urlInstaladorLanchonete",
    moda: "urlInstaladorModa",
    servicos_salao: "urlInstaladorBeleza",
    papelaria: "urlInstaladorPapelaria",
    mercado: "urlInstaladorMercado",
    hortifruti: "urlInstaladorHortifruti",
    perfumaria: "urlInstaladorPerfumaria",
    banho_tosa: "urlInstaladorPetShop",
    petshop: "urlInstaladorPetShop",
    petshop_completo: "urlInstaladorPetShop"
  };

  function semInstalador(edicao) {
    var chave = INSTALADOR_POR_EDICAO[edicao];
    return !!chave && !/^https:\/\/[^\s"'<>]+\.exe(\?[^\s"'<>]*)?$/i.test(String(cfg[chave] || "").trim());
  }

  var estado = {
    edicao: "petshop",
    plano: "completo",
    qtdLojas: "1",
    ciclo: "MENSAL",
    forma: "pix",
    isolado: false,
    pedido: null,
    timerPoll: null,
    tentativasPoll: 0,
    consultando: false
  };

  function calcularCicloCentavos(totalMensalBase, ciclo) {
    if (ciclo === "SEMESTRAL") {
      var bruto6 = totalMensalBase * 6;
      var liq6 = Math.floor((bruto6 * 90 + 50) / 100);
      return { total: liq6, equivMes: Math.round(liq6 / 6), economia: Math.max(0, bruto6 - liq6) };
    }
    if (ciclo === "ANUAL") {
      var bruto12 = totalMensalBase * 12;
      var liq12 = totalMensalBase * 10;
      return { total: liq12, equivMes: Math.round(liq12 / 12), economia: Math.max(0, bruto12 - liq12) };
    }
    return { total: totalMensalBase, equivMes: totalMensalBase, economia: 0 };
  }

  function calcularLojasCentavos(mensalCentavos, meses, qtdInt, ciclo) {
    var itens = [];
    var totalMensalRede = 0;
    for (var pos = 1; pos <= qtdInt; pos += 1) {
      var pct = pos === 1 ? 0 : (pos === 2 ? 20 : 30);
      var descMensal = pct > 0 ? Math.floor((mensalCentavos * pct + 50) / 100) : 0;
      var mensalFinal = Math.max(0, mensalCentavos - descMensal);
      totalMensalRede += mensalFinal;
      var cicloItem = calcularCicloCentavos(mensalFinal, ciclo);
      itens.push({
        loja: pos,
        papel: pos === 1 ? "Matriz" : "Filial",
        pct: pct,
        mensalFinal: mensalFinal,
        finalCiclo: cicloItem.total
      });
    }
    var cicloRede = calcularCicloCentavos(totalMensalRede, ciclo);
    return {
      itens: itens,
      totalMensalRede: totalMensalRede,
      total: cicloRede.total,
      equivMes: cicloRede.equivMes,
      economia: cicloRede.economia
    };
  }

  function $(id) {
    return document.getElementById(id);
  }

  function formatarCentavos(centavos) {
    var c = Math.max(0, Math.round(Number(centavos) || 0));
    var reais = Math.floor(c / 100);
    var resto = c % 100;
    var rStr = String(reais).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return "R$ " + rStr + "," + (resto < 10 ? "0" + resto : String(resto));
  }

  function somenteDigitos(txt) {
    return String(txt || "").replace(/\D+/g, "");
  }

  function validarCpf(digitos) {
    if (digitos.length !== 11 || /^(\d)\1{10}$/.test(digitos)) {
      return false;
    }
    var soma = 0;
    var i;
    for (i = 0; i < 9; i += 1) {
      soma += parseInt(digitos.charAt(i), 10) * (10 - i);
    }
    var d1 = (soma * 10) % 11;
    if (d1 === 10) {
      d1 = 0;
    }
    if (d1 !== parseInt(digitos.charAt(9), 10)) {
      return false;
    }
    soma = 0;
    for (i = 0; i < 10; i += 1) {
      soma += parseInt(digitos.charAt(i), 10) * (11 - i);
    }
    var d2 = (soma * 10) % 11;
    if (d2 === 10) {
      d2 = 0;
    }
    return d2 === parseInt(digitos.charAt(10), 10);
  }

  function validarCnpj(digitos) {
    if (digitos.length !== 14 || /^(\d)\1{13}$/.test(digitos)) {
      return false;
    }
    var pesos1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    var pesos2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    var soma = 0;
    var i;
    for (i = 0; i < 12; i += 1) {
      soma += parseInt(digitos.charAt(i), 10) * pesos1[i];
    }
    var r1 = soma % 11;
    var d1 = r1 < 2 ? 0 : 11 - r1;
    if (d1 !== parseInt(digitos.charAt(12), 10)) {
      return false;
    }
    soma = 0;
    for (i = 0; i < 13; i += 1) {
      soma += parseInt(digitos.charAt(i), 10) * pesos2[i];
    }
    var r2 = soma % 11;
    var d2 = r2 < 2 ? 0 : 11 - r2;
    return d2 === parseInt(digitos.charAt(13), 10);
  }

  function documentoValido(bruto) {
    var d = somenteDigitos(bruto);
    return d.length === 11 ? validarCpf(d) : (d.length === 14 ? validarCnpj(d) : false);
  }

  function formatarDocumento(bruto) {
    var d = somenteDigitos(bruto).slice(0, 14);
    if (d.length <= 11) {
      return d
        .replace(/^(\d{3})(\d)/, "$1.$2")
        .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
        .replace(/\.(\d{3})(\d)/, ".$1-$2");
    }
    return d
      .replace(/^(\d{2})(\d)/, "$1.$2")
      .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
      .replace(/\.(\d{3})(\d)/, ".$1/$2")
      .replace(/(\d{4})(\d)/, "$1-$2");
  }

  var MSG_ERRO_PADRAO = "Não foi possível iniciar o pagamento agora. Tente novamente em instantes.";

  function textoLimpo(valor) {
    if (typeof valor !== "string") {
      return "";
    }
    var t = valor.replace(/\s+/g, " ").trim();
    return t && t.indexOf("[object") < 0 ? t.slice(0, 300) : "";
  }

  function extrairMensagemErro(dados, padrao) {
    var reserva = textoLimpo(padrao) || MSG_ERRO_PADRAO;
    if (dados === null || dados === undefined) {
      return reserva;
    }
    if (typeof dados === "string") {
      return textoLimpo(dados) || reserva;
    }
    if (typeof dados !== "object") {
      return reserva;
    }
    var candidatos = [];
    var erro = dados.erro !== undefined ? dados.erro : dados.error;
    if (erro && typeof erro === "object") {
      candidatos.push(erro.mensagem, erro.message, erro.detail);
    } else {
      candidatos.push(erro);
    }
    candidatos.push(dados.mensagem, dados.message);
    if (typeof dados.detail === "string") {
      candidatos.push(dados.detail);
    } else if (Array.isArray(dados.detail) && dados.detail.length && dados.detail[0] && typeof dados.detail[0] === "object") {
      candidatos.push(dados.detail[0].msg);
    }
    for (var i = 0; i < candidatos.length; i += 1) {
      var t = textoLimpo(candidatos[i]);
      if (t) {
        return t;
      }
    }
    return reserva;
  }

  function mostrarErro(caixa, dados, padrao) {
    caixa.textContent = extrairMensagemErro(dados, padrao);
    caixa.hidden = false;
  }

  function limparNome(bruto) {
    return String(bruto || "").replace(/\s+/g, " ").trim();
  }

  function limparCupom(bruto) {
    return String(bruto || "").replace(/\s+/g, "").trim().toUpperCase();
  }

  function urlAsaasSegura(url) {
    var limpa = String(url || "").trim();
    if (!limpa || limpa.length > 512) {
      return "";
    }
    try {
      var u = new URL(limpa);
      if (u.protocol !== "https:") {
        return "";
      }
      var host = u.hostname.toLowerCase();
      if (host === "asaas.com" || host.slice(-10) === ".asaas.com") {
        return u.toString();
      }
    } catch (_err) {
      return "";
    }
    return "";
  }

  function copiarTexto(texto, alvoMsg) {
    function avisar(msg) {
      if (alvoMsg) {
        alvoMsg.textContent = msg;
      }
    }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(texto).then(function () {
        avisar("Copiado!");
      }).catch(function () {
        avisar("Selecione e copie o texto acima.");
      });
      return;
    }
    avisar("Selecione e copie o texto acima.");
  }

  function atualizarBotoesGrupo(attr, valorAtual) {
    var botoes = document.querySelectorAll("[" + attr + "]");
    for (var i = 0; i < botoes.length; i += 1) {
      var ativo = botoes[i].getAttribute(attr) === valorAtual;
      botoes[i].classList.toggle("ativo", ativo);
      botoes[i].setAttribute("aria-pressed", ativo ? "true" : "false");
    }
  }

  /* Textos do resumo por oferta (C7 estrita: Banho & Tosa nunca promete NFC-e). */
  var TEXTOS_OFERTA = {
    camelo: {
      ilimitado: "vendas, itens, compras no atacado, fiado, gastos da rua e fechamento do dia.",
      notaFiscal: "Controle pessoal de vendas: os registros não têm valor fiscal",
      detalhe: "Aplicativo só para o celular (Android e iPhone): venda em 2 toques com troco, QR Code Pix da sua chave, cartão com a taxa descontada, meta do dia, lucro livre separado da mercadoria, compras no atacado, fiado com cobrança no WhatsApp e cópia de segurança. Na rua funciona sem internet; só precisa dela para ativar, assinar e renovar.",
      baixar: "../app-camelo/",
      demo: "../demo/camelo/",
      unidade: "vendas",
      unidadeSing: "venda",
      ticket: 15,
      rotuloTicket: "Valor médio de uma venda na rua (R$)",
      pergunta: "Ajuste o valor médio de uma venda sua:"
    },
    construcao: {
      ilimitado: "vendas, materiais por metro, m², quilo e litro, calculadora de m², orçamentos de obra, entregas por viagens com romaneio, fiado e pedidos por fornecedor.",
      notaFiscal: "NFC-e própria para produtos (lojas do RJ, Certificado A1 + CSC e base pronta para 2027)",
      detalhe: "Feito para depósito de material de construção e loja de ferragens (Windows 10/11). Traz calculadora de m² com margem de quebra, venda por metro, m², quilo e litro com leitura da balança, entrega em obra por viagens com saldo e romaneio, orçamento que vira venda, Catálogo Online /loja/ sem comissão e Controle Remoto do Dono (somente com internet).",
      baixar: "../construcao/#download",
      demo: "../demo/construcao/",
      unidade: "vendas",
      unidadeSing: "venda",
      ticket: 150,
      rotuloTicket: "Valor médio de uma venda na sua loja (R$)",
      pergunta: "Ajuste o valor médio de uma venda na sua loja:"
    },
    assistencia: {
      ilimitado: "Ordens de Serviço, protocolos, peças e mão de obra, garantias, vendas de balcão, orçamentos, fiado e pedidos por fornecedor.",
      notaFiscal: "NFC-e própria para as peças (lojas do RJ, Certificado A1 + CSC e base pronta para 2027)",
      detalhe: "Feito para assistência técnica de celular, informática e eletrodoméstico e para oficina (Windows 10/11). Traz Ordem de Serviço com protocolo em duas vias, peças do estoque e mão de obra na mesma conta, garantia de 90 dias com retorno, balcão de acessórios, Catálogo Online /loja/ sem comissão e Controle Remoto do Dono (somente com internet).",
      baixar: "../assistencia/#download",
      demo: "../demo/assistencia/",
      unidade: "consertos",
      unidadeSing: "conserto",
      ticket: 150,
      rotuloTicket: "Valor médio de um conserto (R$)",
      pergunta: "Ajuste o valor médio de um conserto:"
    },
    adega: {
      ilimitado: "Vendas de balcão, bebidas natural e gelada, cascos e cauções, combos, entregas, fiado, orçamentos e pedidos por fornecedor.",
      notaFiscal: "NFC-e própria das mercadorias (lojas do RJ, Certificado A1 + CSC e base pronta para 2027); a caução do casco fica fora da nota",
      detalhe: "Feito para adega, distribuidora e depósito de bebidas (Windows 10/11). Traz preço natural e gelada com um estoque só, controle de casco retornável com caução, combos e Kit Festa que baixam cada item, fila de entregas, Catálogo Online /loja/ sem comissão e Controle Remoto do Dono (somente com internet).",
      baixar: "../adega/#download",
      demo: "../demo/adega/",
      unidade: "vendas",
      unidadeSing: "venda",
      ticket: 45,
      rotuloTicket: "Valor médio de uma venda (R$)",
      pergunta: "Ajuste o valor médio de uma venda:"
    },
    lanchonete: {
      ilimitado: "Vendas de balcão, lanches montados, combos, senhas da cozinha, mesas, entregas por bairro, fiado, orçamentos e pedidos por fornecedor.",
      notaFiscal: "NFC-e própria das mercadorias (lojas do RJ, Certificado A1 + CSC e base pronta para 2027)",
      detalhe: "Feito para hamburgueria, lanchonete e food truck com computador no balcão (Windows 10/11). Traz montagem do lanche com ponto da carne, retirada e extras, combo com batata e bebida, Tela de Cozinha com senha e tempo de espera, Comanda da Chapa em 58 ou 80 mm, taxa de entrega por bairro, Catálogo Online /loja/ sem comissão e Controle Remoto do Dono (somente com internet).",
      baixar: "../lanchonete/#download",
      demo: "../demo/lanchonete/",
      unidade: "pedidos",
      unidadeSing: "pedido",
      ticket: 40,
      rotuloTicket: "Valor médio de um pedido (R$)",
      pergunta: "Ajuste o valor médio de um pedido:"
    },
    moda: {
      ilimitado: "vendas, peças com grade de tamanho e cor, Malinha em Casa, Troca Fácil com Vale-Crédito, etiquetas de tag, coleções, Vale-Presente, fidelidade e comissões.",
      notaFiscal: "NFC-e própria para produtos (lojas do RJ, Certificado A1 + CSC e base pronta para 2027)",
      detalhe: "Feito para loja de roupas, calçados e acessórios (Windows 10/11). Traz grade de tamanho e cor, Malinha em Casa com fechamento em 1 clique, Troca Fácil com diferença exata e Vale-Crédito de código único, etiquetas de tag em 58 mm, 80 mm ou A4, liquidação por coleção, Catálogo Online /loja/ sem comissão e Controle Remoto do Dono (somente com internet).",
      baixar: "../moda/#download",
      demo: "../demo/moda/",
      unidade: "vendas",
      unidadeSing: "venda",
      ticket: 90,
      rotuloTicket: "Valor médio de uma venda na sua loja (R$)",
      pergunta: "Ajuste o valor médio de uma venda na sua loja:"
    },
    acaiteria: {
      ilimitado: "vendas, Montador de Copos e Barcas com limite de grátis, Self-Service por peso com Tara 1 clique + Happy Hour do Quilo no mesmo cupom, Via da Bancada com senha, Ficha Técnica de Insumos (Balde 10 L) e Comandas/Mesas.",
      notaFiscal: "NFC-e própria para produtos (lojas do RJ, Certificado A1 + CSC e base pronta para 2027); sem integração automática com iFood/99Food nesta fase (lançamento manual JÁ PAGO + canal /loja/ 0% comissão)",
      detalhe: "Feito para açaíteria e sorveteria (Windows 10/11): Montador 3 toques com limite de adicionais grátis, extras, premium e Meio a Meio, Modo Híbrido no mesmo cupom (copo montado + Self-Service com Tara 1 clique + Happy Hour do Quilo), Via da Bancada 58/80 mm com senha sequencial e selo JÁ PAGO (sem integração automática com iFood/99Food nesta fase), Ficha Técnica com baixa automática do Balde 10 L e CMV real, Mesas/Comandas, Catálogo Online /loja/ sem comissão, Balança Universal e Controle Remoto do Dono (somente com internet).",
      baixar: "../acaiteria/#download",
      demo: "../demo/acaiteria/",
      unidade: "copos",
      unidadeSing: "copo",
      ticket: 24,
      rotuloTicket: "Valor médio de um pedido na sua loja (R$)",
      pergunta: "Ajuste o valor médio de um pedido na sua açaíteria:"
    },
    servicos_salao: {
      ilimitado: "profissionais ilimitados, agenda por profissional e salas/cabines, Clube & Pacotes, Comanda Multiprofissional, Comissões Salão Parceiro, Ficha Técnica/Anamnese e Retorno Programado.",
      notaFiscal: "Serviços saem no recibo/comanda da loja (eventual NFS-e emitida no portal nacional gratuito); revenda opcional de produtos separada automaticamente",
      detalhe: "Feito para barbearia, salão de beleza, esmalteria, estúdio de cílios e clínica de estética (Windows 10/11) com perfil adaptável em 1 clique: profissionais ilimitados sem taxa extra, agenda com bloqueio de conflito de profissional e sala/cabine, encaixe, sinal Pix local, Clube Mensal e Pacotes de Sessões com rateio de comissão, Comanda Multiprofissional e Comissões Lei do Salão Parceiro, Ficha Técnica/Anamnese (uso estético/beleza, não médico), Fotos Antes/Depois locais (LGPD), Estoque Uso Interno × Revenda e Retorno Programado + Cadeira Vazia.",
      baixar: "../beleza/#download",
      demo: "../demo/beleza/",
      unidade: "atendimentos",
      unidadeSing: "atendimento",
      ticket: 65,
      rotuloTicket: "Valor médio de um atendimento no seu espaço (R$)",
      pergunta: "Ajuste o valor médio de um atendimento no seu espaço:"
    },
    banho_tosa: {
      ilimitado: "atendimentos, agenda 7 colunas, caixa, tutores, pets e serviços.",
      notaFiscal: "Recibo não fiscal do atendimento; a NFS-e do serviço é emitida no portal da prefeitura",
      detalhe: "Gestão dedicada para estética pet: agenda 7 colunas, alertas AGRESSIVO/ALERGIA, Sala de Espera, Táxi Dog, App Celular sem internet, Assistente Lateral local e Controle Remoto do Dono (somente com internet). Recibo não fiscal; NFS-e na prefeitura.",
      baixar: "../baixar/",
      demo: "../demo/banho-tosa/",
      unidade: "banhos",
      unidadeSing: "banho",
      ticket: 45,
      rotuloTicket: "Valor médio de 1 atendimento de banho (R$)",
      pergunta: "Ajuste o valor médio de um banho no seu salão:"
    },
    papelaria: {
      ilimitado: "vendas, Listas Escolares em 1 clique, serviços de balcão (xerox/encadernação), metro fracionado (MT), etiquetas de miudezas e reajuste em lote.",
      notaFiscal: "NFC-e própria para produtos (lojas do RJ, Certificado A1 + CSC e base pronta para 2027); serviços de balcão saem separados no recibo",
      detalhe: "Feito para papelaria, bazar e armarinho (Windows 10/11): modelos de Lista Escolar por escola e série que viram orçamento em 1 clique com alerta de estoque, serviços rápidos de balcão (xerox, impressão, encadernação, plastificação) na mesma venda separados da NFC-e, armarinho por metro fracionado (MT), gerador de código interno e etiquetas para miudezas, reajuste de preço em lote com prévia e auditoria, grade de cores, caixa que vende sem internet e Controle Remoto do Dono (somente com internet).",
      baixar: "../papelaria/#download",
      demo: "../demo/papelaria/",
      unidade: "vendas",
      unidadeSing: "venda",
      ticket: 35,
      rotuloTicket: "Valor médio de uma compra na sua papelaria (R$)",
      pergunta: "Ajuste o valor médio de uma compra na sua papelaria:"
    },
    mercado: {
      ilimitado: "vendas, Leve X Pague Y e pack no caixa, Busca-Preço, Abrir Fardo, balança, etiquetas e validade.",
      notaFiscal: "NFC-e própria para produtos (lojas do RJ, Certificado A1 + CSC e base pronta para 2027)",
      detalhe: "Feito para mercado de bairro, mercearia e loja de bebidas (Windows 10/11): Leve X Pague Y e pack com preço fechado aplicados sozinhos no caixa, Busca-Preço para o cliente, Abrir Fardo em unidades com o custo certo, balança e etiquetas de gôndola, validade, perdas no Lucro Real, caixa que vende sem internet, Leitor de nota (arquivo, PDF ou foto) local e Controle Remoto do Dono (somente com internet).",
      baixar: "../mercado/#download",
      demo: "../demo/mercado/",
      unidade: "vendas",
      unidadeSing: "venda",
      ticket: 45,
      rotuloTicket: "Valor médio de uma compra no seu mercado (R$)",
      pergunta: "Ajuste o valor médio de uma compra no seu mercado:"
    },
    hortifruti: {
      ilimitado: "vendas, Balcão rápido PLU/balança, tara 1 clique, atacarejo, perdas, validade (vence primeiro), etiquetas e Encarte do Dia.",
      notaFiscal: "NFC-e própria para produtos (lojas do RJ, Certificado A1 + CSC e base pronta para 2027)",
      detalhe: "Feito para Hortifrúti, Sacolão e Mercearia (Windows 10/11 + suporte universal a balanças novas e antigas): Balcão em Caixa Rápido Express por PLU e etiqueta de código de barras com tara em 1 clique, atacarejo automático, Perdas & Quebras no Lucro Real, validade (vence primeiro), etiquetas de gôndola, Encarte do Dia, Assistente Lateral local, Leitor PDF/Foto local e Controle Remoto do Dono (somente com internet).",
      baixar: "../hortifruti/#download",
      demo: "../demo/hortifruti/",
      unidade: "vendas",
      unidadeSing: "venda",
      ticket: 45,
      rotuloTicket: "Valor médio de uma compra na sua loja (R$)",
      pergunta: "Ajuste o valor médio de uma compra no seu hortifrúti:"
    },
    perfumaria: {
      ilimitado: "vendas, Balcão em Grade Visual com variações (ml/fragrância/cor), Kits Presente, Vale-Troca sem preço, Vale-Presente, Fidelidade, Comissões e Revista Digital.",
      notaFiscal: "NFC-e própria para produtos (lojas do RJ, Certificado A1 + CSC e base pronta para 2027)",
      detalhe: "Feito para Perfumaria, Cosméticos & Presentes (Windows 10/11 + continua vendendo sem internet + Caixa reserva na rede da loja + Controle Remoto do Dono): Balcão em Grade Visual com variações, Kits Presente com baixa automática, Vale-Troca 80mm sem preço, Vale-Presente, Fidelidade & Aniversariantes (wa.me), Provadores, Comissões por Vendedora, Encomendas de Revista e Revista/Catálogo Digital (R$ 0,00).",
      baixar: "../perfumaria/#download",
      demo: "../demo/perfumaria/",
      unidade: "vendas",
      unidadeSing: "venda",
      ticket: 85,
      rotuloTicket: "Valor médio de um presente ou venda na loja (R$)",
      pergunta: "Ajuste o valor médio de uma venda na sua perfumaria:"
    },
    petshop: {
      ilimitado: "vendas, caixa, ração a granel, produtos, estoque, entregas e clientes.",
      notaFiscal: "NFC-e própria para produtos (lojas do RJ, Certificado A1 + CSC e base pronta para 2027)",
      detalhe: "Operação completa para Pet Shop & Casa de Ração: Balcão rápido, granel em 1 clique, lotes, fiados, Catálogo de Vendas / Encarte do Dia (R$ 0,00), Assistente Lateral local (R$ 0,00), Leitor de nota (arquivo, PDF ou foto) local (R$ 0,00), Outros Aparelhos sem taxa e Controle Remoto do Dono (somente com internet).",
      baixar: "../baixar/",
      demo: "../demo/petshop/",
      unidade: "vendas",
      unidadeSing: "venda",
      ticket: 75,
      rotuloTicket: "Valor médio de uma venda na loja (R$)",
      pergunta: "Ajuste o valor médio de uma venda na sua loja:"
    },
    petshop_completo: {
      ilimitado: "vendas, caixa, ração a granel, estoque, Tutores & Pets e agenda de Banho & Tosa.",
      notaFiscal: "NFC-e própria para produtos (RJ, pronta para 2027); serviço de banho usa recibo não fiscal e NFS-e na prefeitura",
      detalhe: "Pet Shop + Banho & Tosa integrados no mesmo caixa: economia de R$ 39,99/mês frente aos dois separados, com Catálogo de Vendas, Assistente Lateral local, Leitor de nota (arquivo, PDF ou foto) local, Outros Aparelhos na Loja sem taxa e Controle Remoto do Dono (somente com internet).",
      baixar: "../baixar/",
      demo: "../demo/petshop/",
      unidade: "vendas",
      unidadeSing: "venda",
      ticket: 85,
      rotuloTicket: "Valor médio de uma venda ou atendimento (R$)",
      pergunta: "Ajuste o valor médio por atendimento na sua loja:"
    }
  };

  function definirTexto(id, texto) {
    var el = $(id);
    if (el) {
      el.textContent = texto;
    }
  }

  /* O Camelô é só celular: loja, filial, computador e nota somem da tela; os textos do aplicativo aparecem. */
  function alternarBlocos(seletor, visivel) {
    Array.prototype.forEach.call(document.querySelectorAll(seletor), function (no) {
      no.hidden = !visivel;
    });
  }

  function atualizarTextosDaOferta() {
    var o = TEXTOS_OFERTA[estado.edicao] || TEXTOS_OFERTA.petshop;
    var soServico = estado.edicao === "banho_tosa";
    definirTexto("res-ilimitado", o.ilimitado);
    definirTexto("res-nota-fiscal", o.notaFiscal);
    definirTexto("detalhe-plano-atual", o.detalhe);
    if ($("res-teste-baixar")) {
      $("res-teste-baixar").setAttribute("href", o.baixar);
    }
    if ($("res-teste-demo")) {
      $("res-teste-demo").setAttribute("href", o.demo);
    }
    var soCamelo = estado.edicao === "camelo";
    alternarBlocos("[data-so-loja]", !soCamelo);
    alternarBlocos("[data-so-camelo]", soCamelo);
    var requisito = document.querySelector("[data-requisito-windows]");
    if (requisito) {
      requisito.hidden = soServico || soCamelo;
    }
    if ($("res-so-celular")) {
      $("res-so-celular").hidden = !soServico;
    }
    if ($("pago-app-celular")) {
      $("pago-app-celular").hidden = estado.edicao !== "banho_tosa" && estado.edicao !== "petshop_completo";
    }
    var blocos = document.querySelectorAll("[data-vertente-bloco]");
    for (var i = 0; i < blocos.length; i += 1) {
      var v = blocos[i].getAttribute("data-vertente-bloco");
      blocos[i].hidden = estado.isolado && v !== estado.edicao;
    }
    if (estado.isolado) {
      if ($("caixa-order-bump")) {
        $("caixa-order-bump").hidden = true;
      }
      definirTexto("assinar-hero-titulo", "Assinar " + (ROTULO_EDICAO[estado.edicao] || "Fluxo"));
      definirTexto("rotulo-escolha-sistema", "1. Sistema selecionado (Plano Único Completo — tudo incluso)");
    }
    if ($("link-outros-sistemas")) {
      $("link-outros-sistemas").hidden = !estado.isolado;
    }
  }

  function atualizarRetorno(mensalCentavos) {
    var caixa = document.querySelector("[data-payback-box]");
    if (!caixa) {
      return;
    }
    var o = TEXTOS_OFERTA[estado.edicao] || TEXTOS_OFERTA.petshop;
    var porMes = mensalCentavos;
    if (estado.ciclo !== "MENSAL") {
      porMes = calcularCicloCentavos(mensalCentavos, estado.ciclo).equivMes;
    }
    var nomeCiclo = estado.ciclo === "ANUAL" ? "anual" : (estado.ciclo === "SEMESTRAL" ? "semestral" : "mensal");
    caixa.setAttribute("data-payback-preco", String(porMes));
    caixa.setAttribute("data-payback-unidade", o.unidade);
    caixa.setAttribute("data-payback-unidade-sing", o.unidadeSing);
    definirTexto("payback-tag", "Plano Único " + formatarCentavos(porMes) + "/mês · ciclo " + nomeCiclo);
    definirTexto("payback-texto", (ROTULO_EDICAO[estado.edicao] || "") + " · Plano Único Completo no ciclo " + nomeCiclo + (estado.edicao === "camelo" ? ", por celular. " : ", por loja. ") + o.pergunta);
    var rotulo = caixa.querySelector("label");
    if (rotulo) {
      rotulo.textContent = o.rotuloTicket;
    }
    var campo = caixa.querySelector("[data-payback-ticket]");
    if (campo) {
      if (!campo.getAttribute("data-editado")) {
        campo.value = String(o.ticket);
      }
      campo.dispatchEvent(new Event("input"));
    }
  }

  function atualizarResumo() {
    if (estado.edicao === "camelo") {
      estado.qtdLojas = "1"; /* cada celular tem a sua assinatura: não há rede de lojas */
    }
    atualizarBotoesGrupo("data-edicao", estado.edicao);
    atualizarBotoesGrupo("data-qtd-lojas", estado.qtdLojas);
    atualizarBotoesGrupo("data-ciclo", estado.ciclo);
    atualizarBotoesGrupo("data-forma", estado.forma);

    var ehQuatroMais = estado.qtdLojas === "4+";
    var qtdInt = ehQuatroMais ? 3 : (parseInt(estado.qtdLojas, 10) || 1);
    if (qtdInt < 1 || qtdInt > 3) {
      qtdInt = 1;
    }

    var tabela = PRECOS_MENSAL_CENTAVOS[estado.edicao] || PRECOS_MENSAL_CENTAVOS.petshop;
    var mensal = tabela.completo || tabela.basico;
    var meses = MESES_CICLO[estado.ciclo] || 1;
    var calc = calcularLojasCentavos(mensal, meses, qtdInt, estado.ciclo);
    var totalCentavos = calc.total;

    if ($("ciclo-desc-mensal")) {
      $("ciclo-desc-mensal").textContent = formatarCentavos(calc.totalMensalRede) + "/mês";
    }
    if ($("ciclo-desc-semestral")) {
      var cSem = calcularCicloCentavos(calc.totalMensalRede, "SEMESTRAL");
      $("ciclo-desc-semestral").textContent = "Equiv. " + formatarCentavos(cSem.equivMes) + "/mês · economize " + formatarCentavos(cSem.economia);
    }
    if ($("ciclo-desc-anual")) {
      var cAnu = calcularCicloCentavos(calc.totalMensalRede, "ANUAL");
      $("ciclo-desc-anual").textContent = "Equiv. " + formatarCentavos(cAnu.equivMes) + "/mês · economize " + formatarCentavos(cAnu.economia);
    }

    var equivEl = $("res-equiv-economia");
    if (equivEl) {
      var economiaRede = Math.max(0, (mensal * qtdInt - calc.totalMensalRede) * meses);
      if (!ehQuatroMais && (calc.economia > 0 || economiaRede > 0)) {
        var partesEco = [];
        if (calc.economia > 0) {
          partesEco.push(formatarCentavos(calc.economia) + " pelo ciclo");
        }
        if (economiaRede > 0) {
          partesEco.push(formatarCentavos(economiaRede) + " pelo desconto Multi-Lojas");
        }
        var prefixoEq = meses > 1 ? "Equivalente a " + formatarCentavos(calc.equivMes) + "/mês · " : "";
        equivEl.textContent = prefixoEq + "economia de " + partesEco.join(" + ") + (partesEco.length > 1 ? " (total " + formatarCentavos(calc.economia + economiaRede) + ")" : "") + ".";
        equivEl.hidden = false;
      } else {
        equivEl.hidden = true;
      }
    }

    var bumpBox = $("caixa-order-bump");
    if (bumpBox) {
      bumpBox.hidden = !(estado.edicao === "petshop" && estado.qtdLojas === "1");
    }
    if ($("bump-combo")) {
      $("bump-combo").checked = estado.edicao === "petshop_completo";
    }

    var aviso4 = $("aviso-4-mais-lojas");
    if (aviso4) {
      aviso4.hidden = !ehQuatroMais;
    }

    $("res-edicao").textContent = ROTULO_EDICAO[estado.edicao] || estado.edicao;
    $("res-plano").textContent = "Plano Único Completo";
    if ($("res-lojas")) {
      $("res-lojas").textContent = ehQuatroMais
        ? "4+ lojas (equipe)"
        : (qtdInt === 1 ? "1 loja" : (String(qtdInt) + " lojas"));
    }
    $("res-ciclo").textContent = ROTULO_CICLO[estado.ciclo] || estado.ciclo;
    $("res-forma").textContent = ROTULO_FORMA[estado.forma] || estado.forma;
    $("res-total").textContent = ehQuatroMais
      ? "Sob consulta"
      : (estado.pedido && typeof estado.pedido.valor_centavos === "number"
        ? formatarCentavos(estado.pedido.valor_centavos)
        : formatarCentavos(totalCentavos));

    var listaDet = $("res-detalhe-lojas");
    if (listaDet) {
      while (listaDet.firstChild) {
        listaDet.removeChild(listaDet.firstChild);
      }
      if (!ehQuatroMais && qtdInt > 1) {
        for (var j = 0; j < calc.itens.length; j += 1) {
          var it = calc.itens[j];
          var li = document.createElement("li");
          var span = document.createElement("span");
          span.textContent = it.loja + ".ª loja (" + (it.pct > 0 ? it.pct + "% OFF" : "Matriz") + ")";
          var strong = document.createElement("strong");
          strong.textContent = formatarCentavos(it.finalCiclo);
          li.appendChild(span);
          li.appendChild(strong);
          listaDet.appendChild(li);
        }
        listaDet.hidden = false;
      } else {
        listaDet.hidden = true;
      }
    }

    var emPreparo = semInstalador(estado.edicao);
    $("aviso-sem-instalador").hidden = !emPreparo;
    $("form-teste-baixar").hidden = emPreparo || estado.edicao === "camelo";
    $("res-teste-baixar").textContent = emPreparo ? "Veja o que já dá para baixar" : "Baixe grátis e use 3 dias completos";
    if (emPreparo) {
      $("aviso-sem-instalador-nome").textContent = ROTULO_EDICAO[estado.edicao] || "Este sistema";
      $("aviso-sem-instalador-demo").setAttribute("href", (TEXTOS_OFERTA[estado.edicao] || {}).demo || "../demo/petshop/");
    }
    var btnGerar = $("btn-gerar-pagamento");
    var aceiteEl = $("ck-aceite");
    if (btnGerar && aceiteEl) {
      btnGerar.disabled = emPreparo || ehQuatroMais || !aceiteEl.checked;
    }

    var cupomDigitado = estado.pedido ? "" : limparCupom($("ck-cupom") ? $("ck-cupom").value : "");
    var cupomPedido = estado.pedido && typeof estado.pedido.cupom === "string" ? estado.pedido.cupom : "";
    var cupomVisivel = cupomPedido || cupomDigitado;
    $("res-cupom-linha").hidden = !cupomVisivel;
    $("res-cupom").textContent = cupomVisivel ? cupomVisivel.slice(0, 24) : "";
    $("res-cupom-aviso").hidden = !cupomDigitado;

    if (estado.edicao === "banho_tosa") {
      definirTexto("res-nota-fiscal", TEXTOS_OFERTA.banho_tosa.notaFiscal);
    }
    atualizarTextosDaOferta();
    atualizarRetorno(mensal);
  }

  function formatarWhatsapp(bruto) {
    var d = somenteDigitos(bruto);
    if (d.length > 11 && d.indexOf("55") === 0) {
      d = d.slice(2);
    }
    d = d.slice(0, 11);
    if (d.length <= 2) {
      return d;
    }
    var corte = d.length > 10 ? 7 : 6;
    var meio = d.slice(2, corte);
    var fim = d.slice(corte);
    return "(" + d.slice(0, 2) + ") " + meio + (fim ? "-" + fim : "");
  }

  function whatsappValido(d) {
    return (d.length === 10 || d.length === 11) && d.charAt(0) !== "0" && d.charAt(1) !== "0" && (d.length === 10 || d.charAt(2) === "9");
  }

  function mostrarEtapa(nome) {
    $("etapa-formulario").hidden = nome !== "formulario";
    $("etapa-pagamento").hidden = nome !== "pagamento";
    $("etapa-pago").hidden = nome !== "pago";
  }

  function pararPolling() {
    if (estado.timerPoll !== null) {
      window.clearInterval(estado.timerPoll);
      estado.timerPoll = null;
    }
  }

  function salvarPedidoSessao(pedido) {
    try {
      if (pedido) {
        window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(pedido));
      } else {
        window.sessionStorage.removeItem(STORAGE_KEY);
      }
    } catch (_err) {
      /* Navegador em modo restrito: segue só em memória. */
    }
  }

  function lerPedidoSessao() {
    try {
      var bruto = window.sessionStorage.getItem(STORAGE_KEY);
      if (!bruto) {
        return null;
      }
      var dados = JSON.parse(bruto);
      if (dados && dados.pedido_id && dados.pedido_token) {
        return dados;
      }
    } catch (_err) {
      return null;
    }
    return null;
  }

  function renderizarPago(codigo, codigosLista) {
    pararPolling();
    var lista = Array.isArray(codigosLista) && codigosLista.length > 0
      ? codigosLista
      : (codigo ? [String(codigo)] : []);
    var blocoUnico = $("bloco-codigo-unico");
    var blocoMulti = $("bloco-codigos-multiplos");
    var contLista = $("lista-codigos-ativacao");
    if (lista.length > 1 && blocoMulti && contLista) {
      if (blocoUnico) {
        blocoUnico.hidden = true;
      }
      while (contLista.firstChild) {
        contLista.removeChild(contLista.firstChild);
      }
      for (var i = 0; i < lista.length; i += 1) {
        (function (idx, codValor) {
          var card = document.createElement("div");
          card.className = "codigo-ativacao-item";
          var rotulo = document.createElement("span");
          rotulo.className = "codigo-ativacao-rotulo";
          rotulo.textContent = (idx + 1) + ".ª loja (" + (idx === 0 ? "Matriz" : "Filial") + ") — 1 código por loja";
          var codeEl = document.createElement("code");
          codeEl.className = "codigo-ativacao-valor";
          codeEl.textContent = String(codValor || "");
          var acoes = document.createElement("div");
          acoes.className = "assinar-acoes";
          var btn = document.createElement("button");
          btn.type = "button";
          btn.className = "botao botao-primario";
          btn.textContent = "Copiar";
          var msg = document.createElement("span");
          msg.className = "nota-pequena";
          msg.setAttribute("role", "status");
          btn.addEventListener("click", function () {
            copiarTexto(String(codValor || ""), msg);
          });
          acoes.appendChild(btn);
          acoes.appendChild(msg);
          card.appendChild(rotulo);
          card.appendChild(codeEl);
          card.appendChild(acoes);
          contLista.appendChild(card);
        })(i, lista[i]);
      }
      blocoMulti.hidden = false;
    } else {
      if (blocoMulti) {
        blocoMulti.hidden = true;
      }
      if (blocoUnico) {
        blocoUnico.hidden = false;
      }
      $("codigo-ativacao-texto").textContent = String(lista[0] || codigo || "");
      $("msg-copiar-codigo").textContent = "";
    }
    mostrarEtapa("pago");
    atualizarResumo();
  }

  function renderizarPagamento(pedido) {
    estado.pedido = pedido;
    estado.edicao = pedido.edicao || estado.edicao;
    estado.plano = "completo";
    if (pedido.quantidade_lojas) {
      estado.qtdLojas = String(pedido.quantidade_lojas);
    }
    estado.ciclo = pedido.ciclo || estado.ciclo;
    estado.forma = pedido.forma || estado.forma;
    atualizarResumo();

    var listaCod = Array.isArray(pedido.codigos_licenca) && pedido.codigos_licenca.length > 0
      ? pedido.codigos_licenca
      : null;
    if (pedido.estado === "PAGO" && (pedido.codigo_ativacao || pedido.codigo_licenca || listaCod)) {
      renderizarPago(pedido.codigo_ativacao || pedido.codigo_licenca, listaCod);
      return;
    }

    var blocoPix = $("bloco-pix");
    var blocoCartao = $("bloco-cartao");
    var qrBox = $("qr-pix-container");
    while (qrBox.firstChild) {
      qrBox.removeChild(qrBox.firstChild);
    }

    var temPix = Boolean(pedido.pix_copia_cola);
    blocoPix.hidden = !temPix;
    if (temPix) {
      $("pix-copia-cola").value = String(pedido.pix_copia_cola);
      $("msg-copiar-pix").textContent = "";
      if (window.FluxoQR && typeof window.FluxoQR.criarSvg === "function") {
        try {
          qrBox.appendChild(window.FluxoQR.criarSvg(String(pedido.pix_copia_cola), "QR Code Pix para pagamento da assinatura Fluxo"));
        } catch (_err) {
          var aviso = document.createElement("p");
          aviso.className = "nota-pequena";
          aviso.textContent = "Use o botão Copiar Pix abaixo para pagar no aplicativo do seu banco.";
          qrBox.appendChild(aviso);
        }
      }
    }

    var linkSeguro = urlAsaasSegura(pedido.link_pagamento_asaas);
    blocoCartao.hidden = !linkSeguro;
    if (linkSeguro) {
      $("btn-link-asaas").setAttribute("href", linkSeguro);
    }

    $("pag-erro").hidden = true;
    $("pag-status-msg").textContent = "Aguardando confirmação do pagamento. Verificamos automaticamente a cada 16 segundos.";
    mostrarEtapa("pagamento");
    iniciarPolling();
  }

  function consultarStatus(manual) {
    if (!estado.pedido || !estado.pedido.pedido_id || !estado.pedido.pedido_token || estado.consultando) {
      return;
    }
    estado.consultando = true;
    var btn = $("btn-verificar-agora");
    if (manual) {
      btn.disabled = true;
      btn.textContent = "Verificando...";
      $("pag-erro").hidden = true;
    }
    var url = API_BASE + "/v1/web/checkout/status?pedido_id=" + encodeURIComponent(estado.pedido.pedido_id);
    fetch(url, {
      method: "GET",
      headers: { "X-Fluxo-Pedido-Token": estado.pedido.pedido_token },
      cache: "no-store"
    })
      .then(function (resp) {
        return resp.json().catch(function () {
          return {};
        }).then(function (dados) {
          return { ok: resp.ok, status: resp.status, dados: dados };
        });
      })
      .then(function (res) {
        if (!res.ok) {
          if (manual) {
            mostrarErro($("pag-erro"), res.dados, "Não foi possível consultar o pagamento agora.");
          }
          return;
        }
        var d = res.dados || {};
        var codigosPago = Array.isArray(d.codigos_licenca) && d.codigos_licenca.length > 0 ? d.codigos_licenca : null;
        if (d.estado === "PAGO" && (d.codigo_ativacao || d.codigo_licenca || codigosPago)) {
          estado.pedido.estado = "PAGO";
          estado.pedido.codigo_ativacao = d.codigo_ativacao || d.codigo_licenca || (codigosPago ? codigosPago[0] : "");
          if (codigosPago) {
            estado.pedido.codigos_licenca = codigosPago;
          }
          salvarPedidoSessao(estado.pedido);
          renderizarPago(estado.pedido.codigo_ativacao, codigosPago);
          return;
        }
        if (d.estado === "REVOGADO" || d.estado === "EM_DISPUTA") {
          pararPolling();
          $("pag-erro").textContent = "Este pedido foi cancelado ou estornado. Inicie um novo pedido se precisar.";
          $("pag-erro").hidden = false;
          return;
        }
        if (manual) {
          $("pag-status-msg").textContent = "Ainda aguardando a confirmação do banco. Se acabou de pagar, aguarde alguns segundos e tente novamente.";
        }
      })
      .catch(function () {
        if (manual) {
          $("pag-erro").textContent = "Sem conexão com o servidor de pagamentos agora. Verifique sua internet e tente novamente.";
          $("pag-erro").hidden = false;
        }
      })
      .finally(function () {
        estado.consultando = false;
        if (manual) {
          btn.disabled = false;
          btn.textContent = "Já paguei — verificar agora";
        }
      });
  }

  function iniciarPolling() {
    pararPolling();
    estado.tentativasPoll = 0;
    estado.timerPoll = window.setInterval(function () {
      estado.tentativasPoll += 1;
      if (estado.tentativasPoll > MAX_POLLS) {
        pararPolling();
        $("pag-status-msg").textContent = "A verificação automática pausou. Clique em \"Já paguei — verificar agora\" quando concluir o pagamento.";
        return;
      }
      consultarStatus(false);
    }, INTERVALO_POLL_MS);
  }

  /* v0.15.1 — Código de parceiro (PARC-XXXX): conferido ao vivo; não soma com o Indique um Vizinho (IND-). */
  var RE_PARC = /^PARC-[A-Z0-9]{2,20}$/;
  var MSG_PARC_PADRAO = "Veio por um parceiro do Fluxo? Informe o código dele. O preço é o mesmo da tabela, sem desconto extra, e o teste grátis vai para 7 dias. O código de parceiro e o Indique um Vizinho não podem ser usados juntos.";
  var timerParceiro = 0;
  var contadorParceiro = 0;

  function limparParceiro(bruto) {
    return String(bruto || "").replace(/\s+/g, "").trim().toUpperCase();
  }

  function mensagemParceiro(texto, tipo) {
    var caixa = $("ck-parceiro-msg");
    if (!caixa) {
      return;
    }
    caixa.textContent = texto;
    caixa.className = "nota-pequena campo-msg" + (tipo ? " campo-msg-" + tipo : "");
  }

  function conflitoParceiroIndicacao() {
    var parc = $("ck-parceiro") ? limparParceiro($("ck-parceiro").value) : "";
    var cupom = $("ck-cupom") ? limparCupom($("ck-cupom").value) : "";
    return Boolean(parc) && cupom.indexOf("IND-") === 0;
  }

  function validarParceiroAoVivo() {
    var campo = $("ck-parceiro");
    if (!campo) {
      return;
    }
    var codigo = limparParceiro(campo.value);
    contadorParceiro += 1;
    var minha = contadorParceiro;
    estado.parceiroConfirmado = "";
    if (!codigo) {
      mensagemParceiro(MSG_PARC_PADRAO, "");
      return;
    }
    if (conflitoParceiroIndicacao()) {
      mensagemParceiro("O código de parceiro e o Indique um Vizinho (IND-) não podem ser usados juntos. Use só um dos dois.", "erro");
      return;
    }
    if (!RE_PARC.test(codigo)) {
      mensagemParceiro("O código de parceiro tem o formato PARC-XXXX.", "erro");
      return;
    }
    mensagemParceiro("Conferindo o código...", "");
    fetch(API_BASE + "/public/v1/parceiros/validar-codigo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ codigo: codigo }),
      cache: "no-store"
    })
      .then(function (resp) {
        return resp.json().catch(function () {
          return {};
        }).then(function (dados) {
          return { ok: resp.ok, status: resp.status, dados: dados };
        });
      })
      .then(function (res) {
        if (minha !== contadorParceiro) {
          return;
        }
        if (res.ok && res.dados && res.dados.valido) {
          estado.parceiroConfirmado = codigo;
          var nome = String(res.dados.nome_exibicao || "").slice(0, 30) || "parceiro";
          var dias = Number(res.dados.dias_teste) || 7;
          mensagemParceiro("Parceiro confirmado: " + nome + " · Mesmo preço da tabela (sem desconto extra) · Benefício: " + dias + " dias grátis para testar o sistema", "ok");
        } else if (res.status === 429) {
          mensagemParceiro("Muitas conferências seguidas. Aguarde um pouco; o código também é conferido ao gerar o pagamento.", "erro");
        } else if (res.status === 404 || res.status === 400) {
          mensagemParceiro("Código de parceiro inválido ou inativo. Confira com quem indicou.", "erro");
        } else {
          mensagemParceiro("Não foi possível conferir agora. O código será conferido ao gerar o pagamento.", "");
        }
      })
      .catch(function () {
        if (minha === contadorParceiro) {
          mensagemParceiro("Sem conexão para conferir agora. O código será conferido ao gerar o pagamento.", "");
        }
      });
  }

  function agendarValidacaoParceiro() {
    window.clearTimeout(timerParceiro);
    timerParceiro = window.setTimeout(validarParceiroAoVivo, 450);
  }

  function enviarCheckout(ev) {
    ev.preventDefault();
    var erroBox = $("ck-erro");
    erroBox.hidden = true;

    var nome = limparNome($("ck-nome").value);
    var doc = somenteDigitos($("ck-doc").value);
    var cupom = limparCupom($("ck-cupom").value);
    var parceiro = $("ck-parceiro") ? limparParceiro($("ck-parceiro").value) : "";
    if (cupom.indexOf("PARC-") === 0) {
      parceiro = parceiro || cupom;
      cupom = "";
      $("ck-cupom").value = "";
      if ($("ck-parceiro")) {
        $("ck-parceiro").value = parceiro;
      }
    }
    var zap = $("ck-whatsapp") ? somenteDigitos(formatarWhatsapp($("ck-whatsapp").value)) : "";
    $("ck-nome").value = nome;
    $("ck-cupom").value = cupom;

    if (nome.length < 3) {
      erroBox.textContent = "Informe seu nome completo (pelo menos 3 letras).";
      erroBox.hidden = false;
      $("ck-nome").focus();
      return;
    }
    if (doc.length !== 11 && doc.length !== 14) {
      erroBox.textContent = "O CPF tem 11 números e o CNPJ tem 14. Você digitou " + doc.length + (doc.length === 1 ? " número." : " números.");
      erroBox.hidden = false;
      $("ck-doc").focus();
      return;
    }
    if (!documentoValido(doc)) {
      erroBox.textContent = doc.length === 11
        ? "Este CPF não confere. Revise os 11 números (inclusive os 2 últimos)."
        : "Este CNPJ não confere. Revise os 14 números (inclusive os 2 últimos).";
      erroBox.hidden = false;
      $("ck-doc").focus();
      return;
    }
    if (zap && !whatsappValido(zap)) {
      erroBox.textContent = "WhatsApp incompleto. Use DDD + número, ou deixe em branco.";
      erroBox.hidden = false;
      $("ck-whatsapp").focus();
      return;
    }
    if (parceiro && cupom.indexOf("IND-") === 0) {
      erroBox.textContent = "O código de parceiro e o Indique um Vizinho (IND-) não podem ser usados juntos. Apague um dos dois.";
      erroBox.hidden = false;
      $("ck-parceiro").focus();
      return;
    }
    if (parceiro && !RE_PARC.test(parceiro)) {
      erroBox.textContent = "O código de parceiro tem o formato PARC-XXXX. Confira ou deixe o campo em branco.";
      erroBox.hidden = false;
      $("ck-parceiro").focus();
      return;
    }
    if (!$("ck-aceite").checked) {
      erroBox.textContent = "Para continuar, marque que leu e aceita os Termos de Uso e a Política de Privacidade.";
      erroBox.hidden = false;
      $("ck-aceite").focus();
      return;
    }

    if (semInstalador(estado.edicao)) {
      erroBox.textContent = "Este sistema ainda não está disponível para baixar, por isso a assinatura está fechada. Nenhuma cobrança foi gerada.";
      erroBox.hidden = false;
      return;
    }

    if (estado.qtdLojas === "4+") {
      erroBox.textContent = "Redes com 4 ou mais lojas exigem liberação pela equipe. Use o botão Falar com a equipe ou escolha 1, 2 ou 3 lojas.";
      erroBox.hidden = false;
      return;
    }

    var btn = $("btn-gerar-pagamento");
    btn.disabled = true;
    btn.textContent = "Gerando cobrança...";

    var qtdEnvio = parseInt(estado.qtdLojas, 10) || 1;
    var payload = {
      edicao: estado.edicao,
      plano: "completo",
      ciclo: estado.ciclo,
      forma: estado.forma,
      quantidade_lojas: qtdEnvio,
      adicionais: estado.edicao === "petshop_completo" ? ["banho_tosa"] : [],
      nome: nome,
      cpf_cnpj: doc,
      termos_aceitos_versao: TERMOS_VERSAO
    };
    if (zap) {
      payload.whatsapp = zap;
    }
    if (cupom) {
      if (cupom.indexOf("IND-") === 0) {
        payload.codigo_indicacao = cupom;
      } else {
        payload.cupom = cupom;
      }
    }
    if (parceiro) {
      payload.codigo_parceiro = parceiro;
    }
    var origem = typeof window.fluxoAtribuicao === "function" ? window.fluxoAtribuicao() : null;
    if (origem) {
      payload.atribuicao = origem; /* de qual anúncio veio: sem dado pessoal, nunca muda preço nem trava o pedido */
    }
    if (typeof window.fluxoEnviarEventoFunil === "function") {
      window.fluxoEnviarEventoFunil("checkout_iniciado", estado.edicao);
    }

    fetch(API_BASE + "/v1/web/checkout/iniciar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    })
      .then(function (resp) {
        return resp.json().catch(function () {
          return {};
        }).then(function (dados) {
          return { ok: resp.ok, status: resp.status, dados: dados };
        });
      })
      .then(function (res) {
        if (!res.ok) {
          mostrarErro(erroBox, res.dados, MSG_ERRO_PADRAO);
          return;
        }
        var d = res.dados || {};
        salvarPedidoSessao(d);
        renderizarPagamento(d);
      })
      .catch(function () {
        erroBox.textContent = "Não foi possível conectar ao servidor de pagamentos. Verifique sua internet ou tente novamente em instantes.";
        erroBox.hidden = false;
      })
      .finally(function () {
        btn.disabled = !$("ck-aceite").checked;
        btn.textContent = "Gerar pagamento";
      });
  }

  function lerQueryString() {
    var params;
    try {
      params = new URLSearchParams(window.location.search);
    } catch (_err) {
      return;
    }
    var prod = String(params.get("oferta") || params.get("produto") || params.get("edicao") || "").trim().toLowerCase();
    var adic = String(params.get("adicional") || "").trim().toLowerCase();
    var ofertaValida = false;
    if (prod === "camelo" || prod === "ambulante") {
      estado.edicao = "camelo";
      ofertaValida = true;
    } else if (prod === "construcao" || prod === "ferragens" || prod === "ferragem" || prod === "deposito") {
      estado.edicao = "construcao";
      ofertaValida = true;
    } else if (prod === "assistencia" || prod === "assistencia-tecnica" || prod === "oficina" || prod === "conserto") {
      estado.edicao = "assistencia";
      ofertaValida = true;
    } else if (prod === "adega" || prod === "distribuidora" || prod === "bebidas" || prod === "deposito-bebidas") {
      estado.edicao = "adega";
      ofertaValida = true;
    } else if (prod === "lanchonete" || prod === "hamburgueria" || prod === "lanches" || prod === "food-truck") {
      estado.edicao = "lanchonete";
      ofertaValida = true;
    } else if (prod === "moda" || prod === "roupas" || prod === "calcados" || prod === "boutique") {
      estado.edicao = "moda";
      ofertaValida = true;
    } else if (prod === "acaiteria" || prod === "acai" || prod === "sorveteria" || prod === "gelateria") {
      estado.edicao = "acaiteria";
      ofertaValida = true;
    } else if (prod === "servicos_salao" || prod === "beleza" || prod === "salao" || prod === "barbearia" || prod === "estetica") {
      estado.edicao = "servicos_salao";
      ofertaValida = true;
    } else if (prod === "papelaria" || prod === "armarinho" || prod === "bazar") {
      estado.edicao = "papelaria";
      ofertaValida = true;
    } else if (prod === "mercado" || prod === "mercadinho" || prod === "minimercado") {
      estado.edicao = "mercado";
      ofertaValida = true;
    } else if (prod === "hortifruti" || prod === "mercearia" || prod === "sacolao") {
      estado.edicao = "hortifruti";
      ofertaValida = true;
    } else if (prod === "perfumaria" || prod === "cosmeticos" || prod === "presentes") {
      estado.edicao = "perfumaria";
      ofertaValida = true;
    } else if (prod === "petshop_completo" || prod === "combo" || prod === "petshop+banho_tosa" || prod === "petshop_banho_tosa" || (prod === "petshop" && adic === "banho_tosa")) {
      estado.edicao = "petshop_completo";
      ofertaValida = true;
    } else if (prod === "banho_tosa" || prod === "banho-tosa" || prod === "banhotosa") {
      estado.edicao = "banho_tosa";
      ofertaValida = true;
    } else if (prod === "petshop") {
      estado.edicao = "petshop";
      ofertaValida = true;
    }
    var iso = String(params.get("isolado") || "").trim();
    estado.isolado = iso === "1" && ofertaValida;
    var ci = String(params.get("ciclo") || "").trim().toUpperCase();
    if (ci === "MENSAL" || ci === "SEMESTRAL" || ci === "ANUAL") {
      estado.ciclo = ci;
    }
    var fo = String(params.get("forma") || "").trim().toLowerCase();
    if (fo === "pix" || fo === "cartao") {
      estado.forma = fo;
    }
    var ql = String(params.get("lojas") || params.get("quantidade_lojas") || "").trim();
    if (ql === "1" || ql === "2" || ql === "3" || ql === "4+") {
      estado.qtdLojas = ql;
    }
  }

  function ligarEventos() {
    function ligarGrupo(attr, chave) {
      var botoes = document.querySelectorAll("[" + attr + "]");
      for (var i = 0; i < botoes.length; i += 1) {
        botoes[i].addEventListener("click", function (ev) {
          estado[chave] = ev.currentTarget.getAttribute(attr);
          atualizarResumo();
        });
      }
    }
    if ($("bump-combo")) {
      $("bump-combo").addEventListener("change", function (ev) {
        estado.edicao = ev.target.checked ? "petshop_completo" : "petshop";
        atualizarResumo();
      });
    }
    ligarGrupo("data-edicao", "edicao");
    ligarGrupo("data-qtd-lojas", "qtdLojas");
    ligarGrupo("data-ciclo", "ciclo");
    ligarGrupo("data-forma", "forma");

    $("ck-doc").addEventListener("input", function (ev) {
      ev.target.value = formatarDocumento(ev.target.value);
    });

    $("ck-cupom").addEventListener("input", atualizarResumo);
    if ($("ck-parceiro")) {
      $("ck-parceiro").addEventListener("input", agendarValidacaoParceiro);
      $("ck-cupom").addEventListener("input", agendarValidacaoParceiro);
      var salvoParc = typeof window.fluxoParceiroSalvo === "function" ? window.fluxoParceiroSalvo() : "";
      if (salvoParc && !$("ck-parceiro").value) {
        $("ck-parceiro").value = salvoParc;
        validarParceiroAoVivo();
      }
    }

    if ($("ck-whatsapp")) {
      $("ck-whatsapp").addEventListener("input", function (ev) {
        ev.target.value = formatarWhatsapp(ev.target.value);
      });
    }
    var campoRetorno = document.querySelector("[data-payback-ticket]");
    if (campoRetorno) {
      campoRetorno.addEventListener("keydown", function () {
        campoRetorno.setAttribute("data-editado", "1");
      });
      campoRetorno.addEventListener("change", function () {
        campoRetorno.setAttribute("data-editado", "1");
      });
    }

    $("form-checkout").addEventListener("submit", enviarCheckout);

    function sincronizarAceite() {
      $("btn-gerar-pagamento").disabled = semInstalador(estado.edicao) || estado.qtdLojas === "4+" || !$("ck-aceite").checked;
    }
    $("ck-aceite").addEventListener("change", sincronizarAceite);
    sincronizarAceite();

    $("btn-copiar-pix").addEventListener("click", function () {
      copiarTexto($("pix-copia-cola").value, $("msg-copiar-pix"));
    });

    $("btn-copiar-codigo").addEventListener("click", function () {
      copiarTexto($("codigo-ativacao-texto").textContent, $("msg-copiar-codigo"));
    });

    $("btn-verificar-agora").addEventListener("click", function () {
      consultarStatus(true);
    });

    function reiniciar() {
      pararPolling();
      estado.pedido = null;
      salvarPedidoSessao(null);
      mostrarEtapa("formulario");
      atualizarResumo();
    }
    $("btn-novo-pedido").addEventListener("click", reiniciar);
    $("btn-fazer-outra").addEventListener("click", reiniciar);
  }

  document.addEventListener("DOMContentLoaded", function () {
    lerQueryString();
    ligarEventos();
    var salvo = lerPedidoSessao();
    if (salvo && !window.location.search) {
      renderizarPagamento(salvo);
    } else {
      mostrarEtapa("formulario");
      atualizarResumo();
    }
    carregarCatalogoAoVivo(atualizarResumo);
  });
})();
