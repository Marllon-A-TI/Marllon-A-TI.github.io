/* Demonstração interativa do Fluxo Papelaria & Armarinho (Etapa 4.2) — local no navegador / CSP estrita.
 * Dinheiro em centavos inteiros e quantidades em milésimos inteiros. Nada sai desta aba (sessionStorage).
 */
(function () {
  "use strict";

  var CHAVE = "fluxo_demo_papelaria_v1";
  var CHAVE_TOUR = "fluxo_demo_papelaria_tour_visto";

  function item(cod, nome, cat, un, preco, custo, estoque, img, extra) {
    return Object.assign(
      { cod: cod, nome: nome, cat: cat, un: un, preco: preco, custo: custo, estoque: estoque, img: img, servico: false, semEan: false },
      extra || {}
    );
  }

  var PRODUTOS_BASE = [
    item("PAP-001", "Caderno Universitário 10 Matérias 160fls", "Escolar", "UN", 2890, 1450, 32000, "caderno-10m.svg"),
    item("PAP-002", "Caderno Brochura Capa Dura 96fls", "Escolar", "UN", 1290, 620, 45000, "caderno-brochura.svg"),
    item("PAP-003", "Caixa Lápis de Cor 24 Cores", "Escolar", "UN", 2690, 1300, 2000, "lapis-cor-24.svg"),
    item("PAP-004", "Papel Sulfite A4 75g Resma 500fls", "Escolar", "UN", 3190, 2050, 28000, "sulfite-a4.svg"),
    item("PAP-005", "Caneta Esferográfica Azul 1.0mm", "Escrita", "UN", 250, 85, 140000, "caneta-azul.svg"),
    item("PAP-006", "Caneta Esferográfica Preta 1.0mm", "Escrita", "UN", 250, 85, 120000, "caneta-preta.svg"),
    item("PAP-007", "Cola Branca Escolar Lavável 90g", "Escolar", "UN", 650, 280, 36000, "cola-branca.svg"),
    item("PAP-008", "Tesoura Escolar Sem Ponta 13cm", "Escolar", "UN", 990, 420, 18000, "tesoura-escolar.svg"),
    item("PAP-009", "Borracha Branca Macia Capa Plástica", "Escrita", "UN", 320, 110, 60000, "borracha-branca.svg"),
    item("PAP-010", "Marca-Texto Amarelo Fluorescente", "Escrita", "UN", 790, 340, 22000, "marca-texto.svg"),
    item("PAP-011", "Mochila Escolar Reforçada 3 Bolsos", "Escolar", "UN", 11990, 5800, 7000, "mochila-escolar.svg"),
    item("PAP-012", "Estojo Escolar Duplo Zíper", "Escolar", "UN", 2490, 1120, 19000, "estojo-duplo.svg"),
    item("PAP-013", "Régua Acrílica 30 cm", "Escolar", "UN", 390, 130, 54000, "regua-30cm.svg"),
    item("PAP-014", "Apontador com Depósito", "Escrita", "UN", 490, 170, 44000, "apontador.svg"),
    item("PAP-015", "Pasta Polionda com Elástico A4", "Escolar", "UN", 890, 390, 30000, "pasta-elastico.svg"),
    item("MIU-LAPIS", "Lápis Grafite HB nº 2 Avulso", "Escrita", "UN", 180, 55, 110000, "lapis-grafite.svg", { semEan: true }),
    item("INT-00001", "Fita de Cetim 15mm Vermelha", "Armarinho", "MT", 280, 90, 35500, "fita-cetim.svg", { semEan: true }),
    item("INT-00002", "Elástico Chato 10mm Branco", "Armarinho", "MT", 220, 65, 42000, "elastico-branco.svg", { semEan: true }),
    item("INT-00003", "Renda Guipir 3cm Off-White", "Armarinho", "MT", 750, 290, 18250, "renda-guipir.svg", { semEan: true }),
    item("MIU-BOTAO", "Botão Infantil 4 Furos Colorido (avulso)", "Armarinho", "UN", 90, 25, 95000, "botao-colorido.svg", { semEan: true }),
    item("MIU-LINHA", "Linha de Costura Retrós 100m", "Armarinho", "UN", 490, 210, 48000, "linha-costura.svg", { semEan: true }),
    item("SRV-XEROX-PB", "Cópia P&B A4 (Xerox)", "Serviços de Balcão", "UN", 50, 10, 0, "xerox-pb.svg", { servico: true }),
    item("SRV-XEROX-COR", "Cópia Colorida A4", "Serviços de Balcão", "UN", 200, 45, 0, "xerox-cor.svg", { servico: true }),
    item("SRV-ENCAD", "Encadernação Espiral até 100fls", "Serviços de Balcão", "UN", 1200, 220, 0, "encadernacao.svg", { servico: true }),
    item("SRV-PLAST", "Plastificação A4", "Serviços de Balcão", "UN", 600, 110, 0, "plastificacao.svg", { servico: true })
  ];

  var LISTAS_BASE = [
    {
      id: "horizonte_5",
      escola: "Colégio Horizonte",
      serie: "5º Ano Fundamental",
      obs: "Desmarque o que a família já tem em casa. A Caixa de Lápis 24 Cores está com 2 UN em estoque para demonstrar o alerta.",
      itens: [
        { cod: "PAP-001", qtdMil: 2000, obrig: true, marcado: true },
        { cod: "PAP-003", qtdMil: 4000, obrig: true, marcado: true },
        { cod: "PAP-004", qtdMil: 1000, obrig: true, marcado: true },
        { cod: "PAP-005", qtdMil: 3000, obrig: true, marcado: true },
        { cod: "PAP-007", qtdMil: 1000, obrig: true, marcado: true },
        { cod: "PAP-008", qtdMil: 1000, obrig: false, marcado: true },
        { cod: "INT-00001", qtdMil: 1500, obrig: false, marcado: true }
      ]
    },
    {
      id: "parque_2",
      escola: "Escola Parque das Letras",
      serie: "2º Ano Fundamental",
      obs: "Lista padrão de início de semestre para o 2º ano.",
      itens: [
        { cod: "PAP-002", qtdMil: 3000, obrig: true, marcado: true },
        { cod: "PAP-007", qtdMil: 2000, obrig: true, marcado: true },
        { cod: "PAP-009", qtdMil: 2000, obrig: true, marcado: true },
        { cod: "MIU-LAPIS", qtdMil: 4000, obrig: true, marcado: true },
        { cod: "PAP-013", qtdMil: 1000, obrig: false, marcado: true }
      ]
    }
  ];

  var METROS = [1500, 500, 1250, 2750];

  var TOUR = [
    { titulo: "1. Caderno, fita por metro e xerox no mesmo balcão", texto: "Misture produtos, fitas por metro fracionado (MT) e serviços rápidos de balcão na mesma venda. Clique em Próximo para ver os itens entrarem no carrinho.", alvo: "form-pdv", tela: "pdv" },
    { titulo: "2. Serviços separados da NFC-e automaticamente", texto: "Cópia P&B e Encadernação saem no recibo da loja separados da NFC-e de mercadorias — sem erro fiscal na SEFAZ.", alvo: "bloco-separacao-servico", tela: "pdv" },
    { titulo: "3. Lista Escolar vira orçamento em 1 clique", texto: "Desmarque o que o cliente já tem em casa, veja o alerta de estoque baixo na hora e mande os itens marcados para orçamento ou venda.", alvo: "painel-lista-ativa", tela: "listas" },
    { titulo: "4. Reajuste de preço em lote com prévia", texto: "Simule +8% com arredondamento ,90, confira a nova margem linha a linha antes de gravar e gere códigos internos para miudezas.", alvo: "form-reajuste", tela: "reajuste" },
    { titulo: "5. Plano Único Completo por R$ 49,99/mês", texto: "Instalação R$ 0,00, 3 dias grátis sem cartão (7 dias com parceiro) e balcão que funciona mesmo quando a internet cai.", alvo: "tour-assinar", tela: "pdv" }
  ];

  function copiar(v) { return JSON.parse(JSON.stringify(v)); }

  function estadoInicial() {
    return {
      tela: "pdv",
      modo: "express",
      cat: "Todas",
      metroIdx: 0,
      carrinho: [],
      produtos: copiar(PRODUTOS_BASE),
      listas: copiar(LISTAS_BASE),
      listaAtivaId: "horizonte_5",
      orcamentos: [
        { numero: 1, desc: "Colégio Horizonte — 5º Ano (convertido em venda)", total: 9720, convertido: true },
        { numero: 2, desc: "Escola Parque das Letras — 2º Ano (convertido em venda)", total: 6530, convertido: true },
        { numero: 3, desc: "Colégio Horizonte — 5º Ano (aguardando cliente)", total: 11240, convertido: false }
      ],
      proxInt: 4,
      previaReajuste: [],
      histReajuste: [],
      pgto: "Dinheiro",
      recebido: 0,
      tour: -1
    };
  }

  var estado = estadoInicial();
  var busca = "";

  function carregar() {
    try {
      var salvo = JSON.parse(sessionStorage.getItem(CHAVE) || "null");
      if (salvo && Array.isArray(salvo.produtos) && salvo.produtos.length === PRODUTOS_BASE.length) {
        estado = Object.assign(estadoInicial(), salvo);
      }
    } catch (_e) { /* segue em memória */ }
  }

  function salvar() {
    try { sessionStorage.setItem(CHAVE, JSON.stringify(estado)); } catch (_e) { /* idem */ }
  }

  function $(id) { return document.getElementById(id); }

  function el(tag, classe, texto) {
    var n = document.createElement(tag);
    if (classe) { n.className = classe; }
    if (texto !== undefined) { n.textContent = texto; }
    return n;
  }

  function reais(c) {
    var abs = Math.abs(c);
    var inteiro = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return (c < 0 ? "-" : "") + "R$ " + inteiro + "," + String(abs % 100).padStart(2, "0");
  }

  function centavosDe(texto) {
    var m = String(texto || "").trim().replace(/\./g, "").match(/^(-?\d{1,7})(?:,(\d{1,2}))?$/);
    if (!m) { return null; }
    var neg = m[1].indexOf("-") === 0;
    var base = Math.abs(parseInt(m[1], 10)) * 100 + parseInt((m[2] || "0").padEnd(2, "0"), 10);
    return neg ? -base : base;
  }

  function milDe(texto) {
    var s = String(texto || "").trim().replace(".", ",");
    var m = s.match(/^(\d{1,5})(?:,(\d{1,3}))?$/);
    if (!m) { return 0; }
    return parseInt(m[1], 10) * 1000 + parseInt((m[2] || "0").padEnd(3, "0"), 10);
  }

  function qtdTexto(mil, un) {
    if (un === "MT") {
      var cent = Math.round(mil / 10);
      return Math.floor(cent / 100) + "," + String(cent % 100).padStart(2, "0") + " MT";
    }
    return Math.floor(mil / 1000) + " " + un;
  }

  function vezes(preco, mil) { return Math.floor((preco * mil + 500) / 1000); }

  function semAcento(t) { return String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }

  function prodPorCod(cod) {
    for (var i = 0; i < estado.produtos.length; i += 1) {
      if (estado.produtos[i].cod === cod) { return estado.produtos[i]; }
    }
    return null;
  }

  var toastTimer = null;
  function avisar(msg) {
    var t = $("pp-toast");
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 3200);
  }

  function resumoCarrinho() {
    var total = 0;
    var prodTotal = 0;
    var srvTotal = 0;
    var qtdLinhas = estado.carrinho.length;
    var temSrv = false;
    var temProd = false;
    for (var i = 0; i < estado.carrinho.length; i += 1) {
      var lin = estado.carrinho[i];
      var p = prodPorCod(lin.cod);
      if (!p) { continue; }
      var sub = vezes(p.preco, lin.mil);
      total += sub;
      if (p.servico) { srvTotal += sub; temSrv = true; } else { prodTotal += sub; temProd = true; }
    }
    return { total: total, prodTotal: prodTotal, srvTotal: srvTotal, qtdLinhas: qtdLinhas, temSrv: temSrv, temProd: temProd };
  }

  function adicionarNoCarrinho(cod, mil) {
    var p = prodPorCod(cod);
    if (!p) { return; }
    var qtd = mil || (p.un === "MT" ? METROS[estado.metroIdx] : 1000);
    for (var i = 0; i < estado.carrinho.length; i += 1) {
      if (estado.carrinho[i].cod === cod) {
        estado.carrinho[i].mil += qtd;
        salvar();
        desenharPdv();
        return;
      }
    }
    estado.carrinho.push({ cod: cod, mil: qtd });
    salvar();
    desenharPdv();
  }

  function removerDoCarrinho(cod) {
    estado.carrinho = estado.carrinho.filter(function (c) { return c.cod !== cod; });
    salvar();
    desenharPdv();
  }

  function desenharGrade() {
    var grade = $("grade-produtos");
    grade.textContent = "";
    grade.className = "pp-grade" + (estado.modo === "express" ? " pp-lista-rapida" : "");
    var q = semAcento(busca);
    for (var i = 0; i < estado.produtos.length; i += 1) {
      var p = estado.produtos[i];
      if (estado.cat !== "Todas" && p.cat !== estado.cat) { continue; }
      if (q && semAcento(p.nome + " " + p.cod).indexOf(q) < 0) { continue; }
      var btn = el("button", "pp-prod");
      btn.type = "button";
      btn.setAttribute("data-cod", p.cod);
      var img = document.createElement("img");
      img.className = "pp-prod-img";
      img.src = "../../assets/img/papelaria/" + p.img;
      img.alt = "";
      img.width = 52;
      img.height = 52;
      btn.appendChild(img);
      var info = el("span", "pp-prod-info");
      info.appendChild(el("span", "pp-prod-nome", p.nome));
      info.appendChild(el("span", "pp-prod-preco pp-num", reais(p.preco) + " / " + p.un));
      if (p.un === "MT") {
        info.appendChild(el("span", "pp-selo pp-selo-metro", "Por metro (MT)"));
      } else if (p.servico) {
        info.appendChild(el("span", "pp-selo pp-selo-srv", "Serviço (recibo)"));
      } else if (p.semEan) {
        info.appendChild(el("span", "pp-selo pp-selo-miud", "Cód. " + p.cod));
      }
      btn.appendChild(info);
      grade.appendChild(btn);
    }
  }

  function desenharPdv() {
    $("metro-atual").textContent = qtdTexto(METROS[estado.metroIdx], "MT");
    desenharGrade();
    var lista = $("lista-cupom");
    lista.textContent = "";
    var r = resumoCarrinho();
    $("visor-total").textContent = reais(r.total);
    $("cupom-total").textContent = reais(r.total);
    $("visor-itens").textContent = String(r.qtdLinhas);
    $("btn-receber").disabled = r.qtdLinhas === 0;

    if (r.qtdLinhas === 0) {
      lista.appendChild(el("li", "pp-vazio", "Toque nos itens ao lado ou clique em Carregar Lista Escolar."));
      $("bloco-separacao-servico").hidden = true;
      $("resumo-composicao").textContent = "Adicione produtos, fitas por metro ou serviços de balcão.";
      return;
    }

    for (var i = 0; i < estado.carrinho.length; i += 1) {
      var lin = estado.carrinho[i];
      var p = prodPorCod(lin.cod);
      if (!p) { continue; }
      var li = el("li", "pp-item");
      var info = el("div", "pp-item-info");
      info.appendChild(el("strong", "", p.nome));
      var det = qtdTexto(lin.mil, p.un) + " × " + reais(p.preco) + (p.servico ? " · Serviço (recibo)" : "");
      info.appendChild(el("span", "pp-item-det pp-num", det));
      li.appendChild(info);
      li.appendChild(el("strong", "pp-num", reais(vezes(p.preco, lin.mil))));
      var rm = el("button", "btn btn-sm btn-outline-danger", "×");
      rm.type = "button";
      rm.setAttribute("aria-label", "Remover " + p.nome);
      rm.setAttribute("data-rm", lin.cod);
      li.appendChild(rm);
      lista.appendChild(li);
    }

    var blocoSrv = $("bloco-separacao-servico");
    if (r.temSrv) {
      blocoSrv.hidden = false;
      blocoSrv.textContent = "Separação fiscal automática: mercadorias (" + reais(r.prodTotal) + ") vão para a NFC-e; serviços de balcão (" + reais(r.srvTotal) + ") saem no recibo da loja (NFS-e eventual no portal nacional).";
    } else {
      blocoSrv.hidden = true;
    }
    $("resumo-composicao").textContent = "Mercadorias: " + reais(r.prodTotal) + " · Serviços de balcão: " + reais(r.srvTotal);
  }

  function listaAtiva() {
    for (var i = 0; i < estado.listas.length; i += 1) {
      if (estado.listas[i].id === estado.listaAtivaId) { return estado.listas[i]; }
    }
    return estado.listas[0];
  }

  function desenharListas() {
    var sel = $("seletor-listas");
    sel.textContent = "";
    for (var i = 0; i < estado.listas.length; i += 1) {
      var l = estado.listas[i];
      var b = el("button", "btn btn-sm " + (l.id === estado.listaAtivaId ? "btn-primary" : "btn-outline-primary"), l.escola + " — " + l.serie);
      b.type = "button";
      b.setAttribute("data-lista-id", l.id);
      sel.appendChild(b);
    }

    var atual = listaAtiva();
    $("lista-titulo").textContent = atual.escola + " · " + atual.serie;
    $("lista-obs").textContent = atual.obs;

    var tbody = $("tabela-lista-itens");
    tbody.textContent = "";
    var total = 0;
    var insuf = 0;

    for (var j = 0; j < atual.itens.length; j += 1) {
      var it = atual.itens[j];
      var p = prodPorCod(it.cod);
      if (!p) { continue; }
      var falta = it.marcado && it.qtdMil > p.estoque;
      if (falta) { insuf += 1; }
      var sub = it.marcado ? vezes(p.preco, it.qtdMil) : 0;
      total += sub;

      var tr = document.createElement("tr");
      if (falta) { tr.className = "pp-linha-falta"; }

      var tdChk = document.createElement("td");
      var chk = document.createElement("input");
      chk.type = "checkbox";
      chk.className = "form-check-input";
      chk.checked = it.marcado;
      chk.setAttribute("data-lista-chk", String(j));
      chk.setAttribute("aria-label", "Incluir " + p.nome);
      tdChk.appendChild(chk);
      tr.appendChild(tdChk);

      var tdNome = document.createElement("td");
      tdNome.appendChild(el("strong", "", p.nome));
      tr.appendChild(tdNome);

      var tdTipo = document.createElement("td");
      tdTipo.appendChild(el("span", "pp-selo " + (it.obrig ? "pp-selo-obrig" : "pp-selo-opc"), it.obrig ? "Obrigatório" : "Opcional"));
      tr.appendChild(tdTipo);

      var tdEst = document.createElement("td");
      tdEst.appendChild(el("span", "pp-num", qtdTexto(p.estoque, p.un) + " "));
      if (falta) {
        tdEst.appendChild(el("span", "pp-selo pp-selo-falta", "Estoque insuficiente"));
      }
      tr.appendChild(tdEst);

      var tdQtd = document.createElement("td");
      var inp = document.createElement("input");
      inp.type = "text";
      inp.className = "form-control form-control-sm pp-qtd-input pp-num";
      inp.value = p.un === "MT" ? qtdTexto(it.qtdMil, "MT").replace(" MT", "") : String(Math.floor(it.qtdMil / 1000));
      inp.setAttribute("data-lista-qtd", String(j));
      inp.setAttribute("aria-label", "Quantidade de " + p.nome);
      tdQtd.appendChild(inp);
      tr.appendChild(tdQtd);

      var tdSub = el("td", "text-end fw-semibold pp-num", reais(sub));
      tr.appendChild(tdSub);
      tbody.appendChild(tr);
    }

    $("lista-total").textContent = reais(total);
    var alerta = $("lista-alerta-estoque");
    if (insuf > 0) {
      alerta.hidden = false;
      alerta.textContent = "Atenção ao estoque: " + insuf + " item(ns) marcado(s) acima do saldo atual. Você pode salvar o orçamento normalmente e já sabe o que repor.";
    } else {
      alerta.hidden = true;
    }

    var totalOrc = estado.orcamentos.length;
    var conv = estado.orcamentos.filter(function (o) { return o.convertido; }).length;
    var taxaDecimos = totalOrc ? Math.round((conv * 1000) / totalOrc) : 0;
    var taxaTxt = Math.floor(taxaDecimos / 10) + "," + (taxaDecimos % 10) + "%";
    $("kpi-conversao").textContent = "Taxa de conversão no mês: " + taxaTxt + " (" + conv + "/" + totalOrc + " orçamentos)";

    var ulOrc = $("lista-orcamentos");
    ulOrc.textContent = "";
    for (var k = estado.orcamentos.length - 1; k >= 0; k -= 1) {
      var o = estado.orcamentos[k];
      ulOrc.appendChild(el("li", "", "Orçamento #" + String(o.numero).padStart(4, "0") + " — " + o.desc + " · " + reais(o.total)));
    }
  }

  function arredondarPreco(c, regra) {
    if (c < 10) { return 10; }
    if (regra === "final_90") { return Math.floor(c / 100) * 100 + 90; }
    if (regra === "final_99") { return Math.floor(c / 100) * 100 + 99; }
    return c;
  }

  function simularReajuste() {
    var cat = $("reaj-cat").value;
    var tipo = $("reaj-tipo").value;
    var arred = $("reaj-arred").value;
    var valCent = centavosDe($("reaj-valor").value);
    if (valCent === null || valCent === 0) {
      avisar("Informe um valor válido para o reajuste (ex.: 8 ou -5).");
      return;
    }
    var linhas = [];
    for (var i = 0; i < estado.produtos.length; i += 1) {
      var p = estado.produtos[i];
      if (p.servico) { continue; }
      if (cat && p.cat !== cat) { continue; }
      var bruto = tipo === "percentual"
        ? Math.round((p.preco * (10000 + valCent)) / 10000)
        : p.preco + valCent;
      var novo = arredondarPreco(bruto, arred);
      var margemDec = novo > 0 ? Math.round(((novo - p.custo) * 1000) / novo) : 0;
      linhas.push({ cod: p.cod, nome: p.nome, atual: p.preco, novo: novo, margem: margemDec });
    }
    estado.previaReajuste = linhas;
    salvar();
    desenharReajuste();
  }

  function desenharReajuste() {
    var bloco = $("bloco-previa-reajuste");
    var tbody = $("tabela-previa-reajuste");
    tbody.textContent = "";
    if (estado.previaReajuste.length === 0) {
      bloco.hidden = true;
    } else {
      bloco.hidden = false;
      $("titulo-previa-reajuste").textContent = "Prévia do reajuste: " + estado.previaReajuste.length + " produto(s) — nenhum preço alterado ainda";
      for (var i = 0; i < estado.previaReajuste.length; i += 1) {
        var r = estado.previaReajuste[i];
        var tr = document.createElement("tr");
        tr.appendChild(el("td", "", r.nome));
        tr.appendChild(el("td", "text-end pp-num", reais(r.atual)));
        tr.appendChild(el("td", "text-end fw-bold pp-num", reais(r.novo)));
        var mTxt = Math.floor(r.margem / 10) + "," + Math.abs(r.margem % 10) + "%";
        tr.appendChild(el("td", "text-end pp-num", mTxt));
        tbody.appendChild(tr);
      }
    }
    var ul = $("historico-reajuste");
    ul.textContent = "";
    for (var j = estado.histReajuste.length - 1; j >= 0; j -= 1) {
      ul.appendChild(el("li", "", estado.histReajuste[j]));
    }
  }

  function desenharEtiquetas() {
    var grade = $("grade-etiquetas");
    grade.textContent = "";
    for (var i = 0; i < estado.produtos.length; i += 1) {
      var p = estado.produtos[i];
      if (!p.semEan) { continue; }
      var card = el("article", "pp-etiqueta-card");
      card.appendChild(el("div", "pp-etiqueta-nome", p.nome));
      card.appendChild(el("div", "pp-etiqueta-preco pp-num", reais(p.preco) + " / " + p.un));
      card.appendChild(el("div", "pp-etiqueta-cod", "Cód.: " + p.cod + (p.cod.indexOf("INT-") === 0 ? " (interno único)" : " (sem código interno ainda)")));
      card.appendChild(el("div", "pp-etiqueta-barras"));
      grade.appendChild(card);
    }
  }

  function desenharRecibo() {
    var r = resumoCarrinho();
    var linhas = [
      "PAPELARIA & ARMARINHO MODELO",
      "COMPROVANTE DE VENDA (DEMONSTRAÇÃO)",
      "------------------------------------"
    ];
    for (var i = 0; i < estado.carrinho.length; i += 1) {
      var lin = estado.carrinho[i];
      var p = prodPorCod(lin.cod);
      if (!p) { continue; }
      linhas.push(p.nome.slice(0, 34));
      linhas.push("  " + qtdTexto(lin.mil, p.un) + " x " + reais(p.preco) + " = " + reais(vezes(p.preco, lin.mil)));
    }
    linhas.push("------------------------------------");
    linhas.push("TOTAL: " + reais(r.total) + " (" + estado.pgto + ")");
    if (r.temSrv) {
      linhas.push("");
      linhas.push("SEPARAÇÃO FISCAL (C7):");
      linhas.push("  Mercadorias (NFC-e): " + reais(r.prodTotal));
      linhas.push("  Serviços (recibo):   " + reais(r.srvTotal));
      linhas.push("  NFS-e eventual: portal nacional");
    }
    $("previa-cupom").textContent = linhas.join("\n");
  }

  function atualizarModalReceber() {
    var r = resumoCarrinho();
    $("receber-total").textContent = reais(r.total);
    $("bloco-dinheiro").hidden = estado.pgto !== "Dinheiro";
    var troco = estado.pgto === "Dinheiro" ? Math.max(0, estado.recebido - r.total) : 0;
    $("receber-troco").textContent = reais(troco);
    desenharRecibo();
  }

  function irParaTela(nome) {
    estado.tela = nome;
    var paineis = document.querySelectorAll("[data-painel]");
    for (var i = 0; i < paineis.length; i += 1) {
      paineis[i].hidden = paineis[i].getAttribute("data-painel") !== nome;
    }
    var links = document.querySelectorAll("[data-tela]");
    for (var j = 0; j < links.length; j += 1) {
      links[j].classList.toggle("active", links[j].getAttribute("data-tela") === nome);
    }
    if (nome === "pdv") { desenharPdv(); }
    if (nome === "listas") { desenharListas(); }
    if (nome === "reajuste") { desenharReajuste(); }
    if (nome === "etiquetas") { desenharEtiquetas(); }
    salvar();
  }

  function limparDestaques() {
    var els = document.querySelectorAll(".pp-destaque");
    for (var i = 0; i < els.length; i += 1) { els[i].classList.remove("pp-destaque"); }
  }

  function mostrarPassoTour(idx) {
    limparDestaques();
    estado.tour = idx;
    var box = $("tour-ativo");
    if (idx < 0 || idx >= TOUR.length) {
      box.hidden = true;
      salvar();
      return;
    }
    var p = TOUR[idx];
    irParaTela(p.tela);
    if (idx === 1 && estado.carrinho.length === 0) {
      adicionarNoCarrinho("PAP-001", 2000);
      adicionarNoCarrinho("INT-00001", 1500);
      adicionarNoCarrinho("SRV-XEROX-PB", 5000);
      adicionarNoCarrinho("SRV-ENCAD", 1000);
    }
    box.hidden = false;
    $("tour-convite").hidden = true;
    $("tour-passo").textContent = "Passo " + (idx + 1) + " de " + TOUR.length;
    $("tour-titulo").textContent = p.titulo;
    $("tour-texto").textContent = p.texto;
    $("tour-anterior").disabled = idx === 0;
    $("tour-proximo").hidden = idx === TOUR.length - 1;
    $("tour-assinar").hidden = idx !== TOUR.length - 1;
    var alvo = $(p.alvo);
    if (alvo) { alvo.classList.add("pp-destaque"); }
    salvar();
  }

  function iniciar() {
    carregar();

    $("navbar-toggler").addEventListener("click", function () {
      var nav = $("navbar-linha");
      var aberto = nav.classList.toggle("show");
      this.setAttribute("aria-expanded", aberto ? "true" : "false");
    });

    document.querySelectorAll("[data-tela]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        irParaTela(btn.getAttribute("data-tela"));
      });
    });

    $("btn-modo-express").addEventListener("click", function () {
      estado.modo = "express";
      this.classList.add("active");
      this.setAttribute("aria-pressed", "true");
      $("btn-modo-grade").classList.remove("active");
      $("btn-modo-grade").setAttribute("aria-pressed", "false");
      salvar();
      desenharGrade();
    });

    $("btn-modo-grade").addEventListener("click", function () {
      estado.modo = "grade";
      this.classList.add("active");
      this.setAttribute("aria-pressed", "true");
      $("btn-modo-express").classList.remove("active");
      $("btn-modo-express").setAttribute("aria-pressed", "false");
      salvar();
      desenharGrade();
    });

    document.querySelectorAll("[data-cat]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        estado.cat = btn.getAttribute("data-cat");
        document.querySelectorAll("[data-cat]").forEach(function (b) { b.classList.toggle("active", b === btn); });
        salvar();
        desenharGrade();
      });
    });

    $("btn-metro").addEventListener("click", function () {
      estado.metroIdx = (estado.metroIdx + 1) % METROS.length;
      salvar();
      desenharPdv();
    });

    $("campo-pdv").addEventListener("input", function () {
      busca = this.value;
      desenharGrade();
    });

    $("form-pdv").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var bruto = $("campo-pdv").value.trim();
      if (!bruto) { return; }
      var mult = 0;
      var termo = bruto;
      var m = bruto.match(/^(\d+(?:[.,]\d+)?)\*(.+)$/);
      if (m) {
        mult = milDe(m[1]);
        termo = m[2].trim();
      }
      var alvo = null;
      var tNorm = semAcento(termo);
      for (var i = 0; i < estado.produtos.length; i += 1) {
        var p = estado.produtos[i];
        if (semAcento(p.cod) === tNorm || semAcento(p.nome).indexOf(tNorm) >= 0) {
          alvo = p;
          break;
        }
      }
      if (!alvo) {
        avisar("Item não encontrado na demonstração.");
        return;
      }
      adicionarNoCarrinho(alvo.cod, mult || (alvo.un === "MT" ? METROS[estado.metroIdx] : 1000));
      $("campo-pdv").value = "";
      busca = "";
      desenharGrade();
    });

    $("grade-produtos").addEventListener("click", function (ev) {
      var btn = ev.target.closest("button[data-cod]");
      if (btn) { adicionarNoCarrinho(btn.getAttribute("data-cod")); }
    });

    $("lista-cupom").addEventListener("click", function (ev) {
      var btn = ev.target.closest("button[data-rm]");
      if (btn) { removerDoCarrinho(btn.getAttribute("data-rm")); }
    });

    $("btn-limpar").addEventListener("click", function () {
      estado.carrinho = [];
      salvar();
      desenharPdv();
    });

    $("btn-carregar-lista-rapida").addEventListener("click", function () {
      var l = listaAtiva();
      for (var i = 0; i < l.itens.length; i += 1) {
        if (l.itens[i].marcado) {
          adicionarNoCarrinho(l.itens[i].cod, l.itens[i].qtdMil);
        }
      }
      avisar("Lista escolar (" + l.escola + ") carregada no balcão em 1 clique!");
    });

    $("btn-receber").addEventListener("click", function () {
      var r = resumoCarrinho();
      if (r.qtdLinhas === 0) { return; }
      estado.recebido = r.total;
      $("valor-recebido").value = (r.total / 100).toFixed(2).replace(".", ",");
      $("modal-receber").hidden = false;
      atualizarModalReceber();
    });

    $("btn-fechar-receber").addEventListener("click", function () { $("modal-receber").hidden = true; });

    document.querySelectorAll("[data-pgto]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        estado.pgto = btn.getAttribute("data-pgto");
        document.querySelectorAll("[data-pgto]").forEach(function (b) { b.classList.toggle("active", b === btn); });
        atualizarModalReceber();
      });
    });

    $("valor-recebido").addEventListener("input", function () {
      var c = centavosDe(this.value);
      estado.recebido = c !== null && c >= 0 ? c : 0;
      atualizarModalReceber();
    });

    document.querySelectorAll("[data-nota]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var n = parseInt(btn.getAttribute("data-nota"), 10);
        var r = resumoCarrinho();
        estado.recebido = n === 0 ? r.total : n * 100;
        $("valor-recebido").value = (estado.recebido / 100).toFixed(2).replace(".", ",");
        atualizarModalReceber();
      });
    });

    $("btn-confirmar").addEventListener("click", function () {
      var r = resumoCarrinho();
      for (var i = 0; i < estado.carrinho.length; i += 1) {
        var p = prodPorCod(estado.carrinho[i].cod);
        if (p && !p.servico) {
          p.estoque = Math.max(0, p.estoque - estado.carrinho[i].mil);
        }
      }
      estado.carrinho = [];
      $("modal-receber").hidden = true;
      salvar();
      desenharPdv();
      avisar("Venda registrada (" + reais(r.total) + ")! Serviços separados no recibo.");
    });

    $("seletor-listas").addEventListener("click", function (ev) {
      var btn = ev.target.closest("button[data-lista-id]");
      if (btn) {
        estado.listaAtivaId = btn.getAttribute("data-lista-id");
        salvar();
        desenharListas();
      }
    });

    $("tabela-lista-itens").addEventListener("change", function (ev) {
      var t = ev.target;
      var atual = listaAtiva();
      if (t.hasAttribute("data-lista-chk")) {
        var idx = parseInt(t.getAttribute("data-lista-chk"), 10);
        atual.itens[idx].marcado = t.checked;
        salvar();
        desenharListas();
      } else if (t.hasAttribute("data-lista-qtd")) {
        var idxQ = parseInt(t.getAttribute("data-lista-qtd"), 10);
        var m = milDe(t.value);
        if (m > 0) { atual.itens[idxQ].qtdMil = m; }
        salvar();
        desenharListas();
      }
    });

    $("btn-lista-obrigatorios").addEventListener("click", function () {
      var atual = listaAtiva();
      for (var i = 0; i < atual.itens.length; i += 1) { atual.itens[i].marcado = atual.itens[i].obrig; }
      salvar();
      desenharListas();
    });

    $("btn-lista-todos").addEventListener("click", function () {
      var atual = listaAtiva();
      for (var i = 0; i < atual.itens.length; i += 1) { atual.itens[i].marcado = true; }
      salvar();
      desenharListas();
    });

    $("btn-gerar-orcamento").addEventListener("click", function () {
      var atual = listaAtiva();
      var total = 0;
      var qtd = 0;
      for (var i = 0; i < atual.itens.length; i += 1) {
        if (!atual.itens[i].marcado) { continue; }
        var p = prodPorCod(atual.itens[i].cod);
        if (p) { total += vezes(p.preco, atual.itens[i].qtdMil); qtd += 1; }
      }
      if (qtd === 0) { avisar("Marque pelo menos 1 item da lista."); return; }
      var num = estado.orcamentos.length + 1;
      estado.orcamentos.push({ numero: num, desc: atual.escola + " — " + atual.serie + " (" + qtd + " itens)", total: total, convertido: false });
      salvar();
      desenharListas();
      avisar("Orçamento #" + String(num).padStart(4, "0") + " salvo (" + reais(total) + ").");
    });

    $("btn-enviar-lista-pdv").addEventListener("click", function () {
      var atual = listaAtiva();
      var total = 0;
      var qtd = 0;
      for (var i = 0; i < atual.itens.length; i += 1) {
        if (!atual.itens[i].marcado) { continue; }
        var p = prodPorCod(atual.itens[i].cod);
        if (p) {
          adicionarNoCarrinho(p.cod, atual.itens[i].qtdMil);
          total += vezes(p.preco, atual.itens[i].qtdMil);
          qtd += 1;
        }
      }
      if (qtd === 0) { avisar("Marque pelo menos 1 item da lista."); return; }
      var num = estado.orcamentos.length + 1;
      estado.orcamentos.push({ numero: num, desc: atual.escola + " — " + atual.serie + " (convertido em venda)", total: total, convertido: true });
      salvar();
      irParaTela("pdv");
      avisar(qtd + " itens da lista escolar enviados ao balcão!");
    });

    $("form-reajuste").addEventListener("submit", function (ev) {
      ev.preventDefault();
      simularReajuste();
    });

    $("btn-aplicar-reajuste").addEventListener("click", function () {
      if (estado.previaReajuste.length === 0) { return; }
      var n = estado.previaReajuste.length;
      for (var i = 0; i < n; i += 1) {
        var r = estado.previaReajuste[i];
        var p = prodPorCod(r.cod);
        if (p) { p.preco = r.novo; }
      }
      estado.histReajuste.push("Reajuste aplicado em " + n + " produto(s) — registrado na auditoria.");
      estado.previaReajuste = [];
      salvar();
      desenharReajuste();
      avisar("Reajuste em lote aplicado em " + n + " produto(s)!");
    });

    $("btn-gerar-cod-interno").addEventListener("click", function () {
      var alvo = null;
      for (var i = 0; i < estado.produtos.length; i += 1) {
        if (estado.produtos[i].semEan && estado.produtos[i].cod.indexOf("INT-") !== 0) {
          alvo = estado.produtos[i];
          break;
        }
      }
      if (!alvo) {
        avisar("Todas as miudezas da demo já têm código interno único (INT-).");
        return;
      }
      var novoCod = "INT-" + String(estado.proxInt).padStart(5, "0");
      var antigo = alvo.cod;
      alvo.cod = novoCod;
      estado.proxInt += 1;
      for (var j = 0; j < estado.listas.length; j += 1) {
        for (var k = 0; k < estado.listas[j].itens.length; k += 1) {
          if (estado.listas[j].itens[k].cod === antigo) { estado.listas[j].itens[k].cod = novoCod; }
        }
      }
      salvar();
      desenharEtiquetas();
      avisar("Código interno " + novoCod + " gerado para " + alvo.nome + "!");
    });

    $("btn-ver-tour").addEventListener("click", function () { mostrarPassoTour(0); });
    $("tour-iniciar").addEventListener("click", function () { mostrarPassoTour(0); });
    $("tour-pular").addEventListener("click", function () {
      $("tour-convite").hidden = true;
      try { sessionStorage.setItem(CHAVE_TOUR, "1"); } catch (_e) { /* ok */ }
    });
    $("tour-anterior").addEventListener("click", function () { mostrarPassoTour(Math.max(0, estado.tour - 1)); });
    $("tour-proximo").addEventListener("click", function () { mostrarPassoTour(estado.tour + 1); });
    $("tour-fechar").addEventListener("click", function () {
      mostrarPassoTour(-1);
      try { sessionStorage.setItem(CHAVE_TOUR, "1"); } catch (_e) { /* ok */ }
    });

    $("btn-reiniciar").addEventListener("click", function () {
      estado = estadoInicial();
      busca = "";
      $("campo-pdv").value = "";
      try { sessionStorage.removeItem(CHAVE); } catch (_e) { /* ok */ }
      irParaTela("pdv");
      avisar("Demonstração reiniciada.");
    });

    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && !$("modal-receber").hidden) { $("modal-receber").hidden = true; }
      if (ev.key === "F7" && estado.tela === "pdv" && !$("btn-receber").disabled) {
        ev.preventDefault();
        $("btn-receber").click();
      }
    });

    irParaTela(estado.tela);
    try {
      if (!sessionStorage.getItem(CHAVE_TOUR) && estado.tour < 0) { $("tour-convite").hidden = false; }
    } catch (_e) { /* ok */ }
  }

  document.addEventListener("DOMContentLoaded", iniciar);
})();
