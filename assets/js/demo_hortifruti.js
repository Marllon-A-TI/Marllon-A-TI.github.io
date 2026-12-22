/* Demonstração interativa do Fluxo Hortifrúti & Mercearia (v0.14.2) — local no navegador / CSP estrita.
 * Cálculos em centavos inteiros e gramas inteiras (milésimos). Zero estilo inline, zero CDN.
 */
(function () {
  "use strict";

  var STORAGE_KEY = "fluxo_demo_hortifruti_v0142";
  var TOUR_VISTO_KEY = "fluxo_demo_hortifruti_tour_visto";

  var PRODUTOS_BASE = [
    { plu: "101", ean: "7890000001011", nome: "Banana Prata", categoria: "Frutas", unidade: "KG", pesavel: true, precoCentavos: 599, atacadoQtdMin: 3000, atacadoCentavos: 499, custoCentavos: 310, estoque: 85000, img: "banana-prata.svg" },
    { plu: "102", ean: "7890000001028", nome: "Tomate Italiano", categoria: "Legumes & Verduras", unidade: "KG", pesavel: true, precoCentavos: 799, atacadoQtdMin: 3000, atacadoCentavos: 649, custoCentavos: 420, estoque: 64000, img: "tomate-italiano.svg" },
    { plu: "103", ean: "7890000001035", nome: "Batata Inglesa Lavada", categoria: "Legumes & Verduras", unidade: "KG", pesavel: true, precoCentavos: 549, atacadoQtdMin: 5000, atacadoCentavos: 449, custoCentavos: 290, estoque: 120000, img: "batata-inglesa.svg" },
    { plu: "104", ean: "7890000001042", nome: "Cheiro-Verde", categoria: "Legumes & Verduras", unidade: "MÇ", pesavel: false, precoCentavos: 299, atacadoQtdMin: 5000, atacadoCentavos: 249, custoCentavos: 120, estoque: 40000, img: "cheiro-verde.svg" },
    { plu: "105", ean: "7890000001059", nome: "Morango Bandeja 250g", categoria: "Frutas", unidade: "BD", pesavel: false, precoCentavos: 899, atacadoQtdMin: 4000, atacadoCentavos: 750, custoCentavos: 500, estoque: 32000, img: "morango.svg" },
    { plu: "106", ean: "7890000001066", nome: "Ovos Brancos Grandes", categoria: "Mercearia & Ovos", unidade: "DZ", pesavel: false, precoCentavos: 1190, atacadoQtdMin: 3000, atacadoCentavos: 1050, custoCentavos: 780, estoque: 50000, img: "ovos-brancos.svg" },
    { plu: "107", ean: "7890000001073", nome: "Cebola Pêra", categoria: "Legumes & Verduras", unidade: "KG", pesavel: true, precoCentavos: 499, atacadoQtdMin: 5000, atacadoCentavos: 399, custoCentavos: 250, estoque: 90000, img: "cebola-pera.svg" },
    { plu: "108", ean: "7890000001080", nome: "Maçã Gala Nacional", categoria: "Frutas", unidade: "KG", pesavel: true, precoCentavos: 999, atacadoQtdMin: 3000, atacadoCentavos: 849, custoCentavos: 560, estoque: 55000, img: "maca-gala.svg" },
    { plu: "109", ean: "7890000001097", nome: "Mamão Formosa", categoria: "Frutas", unidade: "KG", pesavel: true, precoCentavos: 649, atacadoQtdMin: 3000, atacadoCentavos: 549, custoCentavos: 350, estoque: 48000, img: "mamao-formosa.svg" },
    { plu: "110", ean: "7890000001103", nome: "Laranja Pêra Rio", categoria: "Frutas", unidade: "KG", pesavel: true, precoCentavos: 449, atacadoQtdMin: 5000, atacadoCentavos: 369, custoCentavos: 210, estoque: 110000, img: "laranja-pera.svg" },
    { plu: "111", ean: "7890000001110", nome: "Alface Crespa Hidropônica", categoria: "Legumes & Verduras", unidade: "MÇ", pesavel: false, precoCentavos: 349, atacadoQtdMin: 4000, atacadoCentavos: 289, custoCentavos: 150, estoque: 35000, img: "alface-crespa.svg" },
    { plu: "112", ean: "7890000001127", nome: "Abacaxi Pérola", categoria: "Frutas", unidade: "UN", pesavel: false, precoCentavos: 799, atacadoQtdMin: 3000, atacadoCentavos: 679, custoCentavos: 430, estoque: 28000, img: "abacaxi-perola.svg" },
    { plu: "113", ean: "7890000001134", nome: "Limão Taiti", categoria: "Frutas", unidade: "KG", pesavel: true, precoCentavos: 599, atacadoQtdMin: 3000, atacadoCentavos: 479, custoCentavos: 290, estoque: 42000, img: "limao-taiti.svg" },
    { plu: "114", ean: "7890000001141", nome: "Cenoura Extra", categoria: "Legumes & Verduras", unidade: "KG", pesavel: true, precoCentavos: 529, atacadoQtdMin: 4000, atacadoCentavos: 429, custoCentavos: 260, estoque: 60000, img: "cenoura.svg" },
    { plu: "115", ean: "7890000001158", nome: "Melancia Inteira", categoria: "Frutas", unidade: "UN", pesavel: false, precoCentavos: 1890, atacadoQtdMin: 3000, atacadoCentavos: 1590, custoCentavos: 1050, estoque: 22000, img: "melancia.svg" },
    { plu: "116", ean: "7890000001165", nome: "Manga Palmer", categoria: "Frutas", unidade: "KG", pesavel: true, precoCentavos: 699, atacadoQtdMin: 3000, atacadoCentavos: 589, custoCentavos: 380, estoque: 44000, img: "manga-palmer.svg" },
    { plu: "117", ean: "7890000001172", nome: "Alho Roxo Graúdo", categoria: "Legumes & Verduras", unidade: "KG", pesavel: true, precoCentavos: 2490, atacadoQtdMin: 2000, atacadoCentavos: 2190, custoCentavos: 1650, estoque: 18000, img: "alho-roxo.svg" },
    { plu: "118", ean: "7890000001189", nome: "Arroz Tipo 1 (5 kg)", categoria: "Mercearia & Ovos", unidade: "PC", pesavel: false, precoCentavos: 2790, atacadoQtdMin: 3000, atacadoCentavos: 2590, custoCentavos: 2150, estoque: 45000, img: "arroz-5kg.svg" },
    { plu: "119", ean: "7890000001196", nome: "Feijão Carioca (1 kg)", categoria: "Mercearia & Ovos", unidade: "PC", pesavel: false, precoCentavos: 790, atacadoQtdMin: 5000, atacadoCentavos: 699, custoCentavos: 520, estoque: 70000, img: "feijao-1kg.svg" },
    { plu: "120", ean: "7890000001202", nome: "Azeite Extra Virgem 500ml", categoria: "Mercearia & Ovos", unidade: "UN", pesavel: false, precoCentavos: 3490, atacadoQtdMin: 3000, atacadoCentavos: 3190, custoCentavos: 2600, estoque: 25000, img: "azeite-500ml.svg" }
  ];

  var TARA_ROTULOS = { 0: "Sem tara", 15: "Bandeja 15g", 25: "Saco 25g", 400: "Caixa 400g" };
  var PESOS_SIMULADOS = [850, 1250, 1480, 2150, 620, 1730, 3120];
  var TOUR_PASSOS = [
    {
      titulo: "1. Pesagem na balança + Tara em 1 clique",
      texto: "Clique em 'Colocar na balança / Pesar', escolha uma tara (ex.: Bandeja 15g) e veja o peso líquido e os visores gigantes atualizarem centavo por centavo.",
      alvo: "painel-balanca",
      tela: "pdv"
    },
    {
      titulo: "2. Multiplicador 3*101 + Atacarejo automático",
      texto: "Digite 3*101 (ou clique no atalho 3*101) para lançar 3 kg de Banana Prata. Ao atingir a quantidade mínima, o selo 'Atacado aplicado' entra automaticamente!",
      alvo: "form-pdv-express",
      tela: "pdv"
    },
    {
      titulo: "3. Troco Rápido (F7) + Cupom 80mm",
      texto: "Clique em 'Finalizar / Troco Rápido (F7)', use os botões +R$ 10 / +R$ 20 / Valor Exato, marque Entrega se quiser e confira a prévia do cupom térmico.",
      alvo: "btn-abrir-troco",
      tela: "pdv"
    },
    {
      titulo: "4. Preços do Dia (CEASA) & Perdas no Lucro Real",
      texto: "Troque para 'Preços do Dia (CEASA)' para ajustar valores na hora, ou abra 'Perdas & Quebras' para registrar descarte e ver o impacto no Lucro Real.",
      alvo: "nav-ceasa",
      tela: "pdv"
    },
    {
      titulo: "5. Tudo incluso no balcão sem internet",
      texto: "Plano Único Completo por R$ 49,99/mês, 3 dias grátis sem cartão, roda no balcão sem internet e conversa com balanças antigas e novas (cabo serial, USB e código de barras).",
      alvo: "tour-cta-assinar",
      tela: "pdv"
    }
  ];

  function clonarProdutos() {
    return PRODUTOS_BASE.map(function (p) { return Object.assign({}, p); });
  }

  function estadoInicial() {
    return {
      tela: "pdv",
      modoPdv: "express",
      catFiltro: "Todas",
      balancaBrutoG: 1250,
      taraG: 0,
      pesoIdx: 0,
      ultimoItem: null,
      cupom: [],
      faturamentoBaseCentavos: 184000,
      lucroBaseCentavos: 61200,
      perdas: [],
      produtos: clonarProdutos(),
      pgtoForma: "Dinheiro",
      valorRecebidoCentavos: 0,
      entrega: false,
      tourPasso: -1
    };
  }

  var estado = estadoInicial();

  function carregarEstado() {
    try {
      var bruto = sessionStorage.getItem(STORAGE_KEY);
      if (!bruto) { return; }
      var salvo = JSON.parse(bruto);
      if (salvo && Array.isArray(salvo.produtos) && salvo.produtos.length === PRODUTOS_BASE.length) {
        estado = Object.assign(estadoInicial(), salvo);
      }
    } catch (_e) { /* ignora erro de storage */ }
  }

  function salvarEstado() {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(estado));
    } catch (_e) { /* ignora */ }
  }

  function $(id) { return document.getElementById(id); }

  function formatarReais(centavos) {
    var v = Math.round(Number(centavos) || 0);
    var sinal = v < 0 ? "-" : "";
    var abs = Math.abs(v);
    var r = Math.floor(abs / 100);
    var c = abs % 100;
    var rStr = String(r).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return sinal + "R$ " + rStr + "," + (c < 10 ? "0" + c : String(c));
  }

  function formatarQtd(mil, unidade) {
    if (unidade === "KG") {
      var kg = Math.floor(mil / 1000);
      var g = mil % 1000;
      var gStr = String(g).padStart(3, "0");
      return kg + "," + gStr + " KG";
    }
    var un = Math.round(mil / 1000);
    return un + " " + unidade;
  }

  function calcularSubtotalCentavos(precoUnitCentavos, mil) {
    return Math.round((precoUnitCentavos * mil) / 1000);
  }

  function pesoLiquidoG() {
    return Math.max(0, estado.balancaBrutoG - estado.taraG);
  }

  function buscarProdutoPorPlu(plu) {
    var alvo = String(plu || "").trim();
    for (var i = 0; i < estado.produtos.length; i += 1) {
      if (estado.produtos[i].plu === alvo) { return estado.produtos[i]; }
    }
    return null;
  }

  function mostrarToast(msg) {
    var el = $("hf-toast");
    if (!el) { return; }
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(mostrarToast._t);
    mostrarToast._t = setTimeout(function () { el.hidden = true; }, 2600);
  }

  function calcularTotaisCupom() {
    var total = 0;
    var economia = 0;
    var qtdItens = 0;
    for (var i = 0; i < estado.cupom.length; i += 1) {
      var it = estado.cupom[i];
      var prod = buscarProdutoPorPlu(it.plu);
      if (!prod) { continue; }
      var atacado = it.mil >= prod.atacadoQtdMin;
      var unit = atacado ? prod.atacadoCentavos : prod.precoCentavos;
      var sub = calcularSubtotalCentavos(unit, it.mil);
      var subVarejo = calcularSubtotalCentavos(prod.precoCentavos, it.mil);
      total += sub;
      if (atacado) { economia += Math.max(0, subVarejo - sub); }
      qtdItens += 1;
    }
    return { total: total, economia: economia, qtdItens: qtdItens };
  }

  function adicionarAoCupom(prod, mil) {
    if (!prod || mil <= 0) { return; }
    var existente = null;
    for (var i = 0; i < estado.cupom.length; i += 1) {
      if (estado.cupom[i].plu === prod.plu) {
        existente = estado.cupom[i];
        break;
      }
    }
    if (existente) {
      existente.mil += mil;
    } else {
      estado.cupom.push({ plu: prod.plu, mil: mil });
    }
    var itemAtual = existente || estado.cupom[estado.cupom.length - 1];
    var atacado = itemAtual.mil >= prod.atacadoQtdMin;
    var unit = atacado ? prod.atacadoCentavos : prod.precoCentavos;
    estado.ultimoItem = {
      plu: prod.plu,
      nome: prod.nome,
      unidade: prod.unidade,
      mil: mil,
      unitCentavos: unit,
      subtotalCentavos: calcularSubtotalCentavos(unit, mil),
      atacado: atacado
    };
    salvarEstado();
    renderTudo();
    mostrarToast((atacado ? "Atacado aplicado! " : "") + prod.nome + " (" + formatarQtd(mil, prod.unidade) + ")");
  }

  function processarComandoPdv(texto) {
    var raw = String(texto || "").trim();
    if (!raw) { return; }

    /* Etiqueta código de barras de balança (prefixo 2: 2 + PLU 4 dígitos + peso 5 dígitos em gramas + DV) */
    if (/^2\d{12}$/.test(raw)) {
      var pluEan = String(parseInt(raw.slice(1, 5), 10));
      var gramasEan = parseInt(raw.slice(5, 10), 10);
      var prodEan = buscarProdutoPorPlu(pluEan);
      if (prodEan && gramasEan > 0) {
        adicionarAoCupom(prodEan, gramasEan);
        return;
      }
    }

    /* Multiplicador rápido: 3*101 ou 0,5*102 */
    var mMult = raw.match(/^(\d+(?:[.,]\d+)?)\s*\*\s*(\d+)$/);
    if (mMult) {
      var fator = parseFloat(mMult[1].replace(",", "."));
      var prodM = buscarProdutoPorPlu(mMult[2]);
      if (prodM && fator > 0) {
        var mil = Math.round(fator * 1000);
        adicionarAoCupom(prodM, mil);
        return;
      }
    }

    /* Código PLU simples */
    var prod = buscarProdutoPorPlu(raw);
    if (prod) {
      var qtd = prod.pesavel ? (pesoLiquidoG() > 0 ? pesoLiquidoG() : 1000) : 1000;
      adicionarAoCupom(prod, qtd);
      return;
    }

    mostrarToast("Código não encontrado. Tente 101, 3*101, 0,5*102 ou abra F10.");
  }

  function renderVisores() {
    var liq = pesoLiquidoG();
    $("visor-peso").textContent = formatarQtd(liq, "KG");
    $("visor-tara-info").textContent = "Tara: " + estado.taraG + " g (" + (TARA_ROTULOS[estado.taraG] || "Personalizada") + ")";

    if (estado.ultimoItem) {
      $("visor-unitario").textContent = formatarReais(estado.ultimoItem.unitCentavos) + "/" + estado.ultimoItem.unidade;
      $("visor-item-nome").textContent = estado.ultimoItem.nome + (estado.ultimoItem.atacado ? " · Atacado aplicado" : "");
      $("visor-subtotal").textContent = formatarReais(estado.ultimoItem.subtotalCentavos);
      $("visor-subtotal-info").textContent = formatarQtd(estado.ultimoItem.mil, estado.ultimoItem.unidade);
    } else {
      $("visor-unitario").textContent = "R$ 0,00";
      $("visor-item-nome").textContent = "Aguardando item (PLU ou balança)";
      $("visor-subtotal").textContent = "R$ 0,00";
      $("visor-subtotal-info").textContent = "Pronto para lançar";
    }

    var totais = calcularTotaisCupom();
    $("visor-total-compra").textContent = formatarReais(totais.total);
    $("visor-itens-contagem").textContent = totais.qtdItens + (totais.qtdItens === 1 ? " item no cupom" : " itens no cupom");
    $("cupom-economia").textContent = formatarReais(totais.economia);
    $("cupom-total-rodape").textContent = formatarReais(totais.total);
  }

  function renderCupom() {
    var lista = $("lista-cupom");
    lista.textContent = "";
    if (estado.cupom.length === 0) {
      var p = document.createElement("p");
      p.className = "text-muted text-center py-4 mb-0";
      p.textContent = "Cupom vazio. Digite um PLU (ex.: 101 ou 3*101) ou pese na balança.";
      lista.appendChild(p);
      return;
    }

    estado.cupom.forEach(function (it, idx) {
      var prod = buscarProdutoPorPlu(it.plu);
      if (!prod) { return; }
      var atacado = it.mil >= prod.atacadoQtdMin;
      var unit = atacado ? prod.atacadoCentavos : prod.precoCentavos;
      var sub = calcularSubtotalCentavos(unit, it.mil);

      var row = document.createElement("div");
      row.className = "hf-cupom-item d-flex justify-content-between align-items-center gap-2";

      var esq = document.createElement("div");
      var titulo = document.createElement("div");
      titulo.className = "fw-bold";
      titulo.textContent = prod.plu + " · " + prod.nome + " ";
      if (atacado) {
        var badge = document.createElement("span");
        badge.className = "hf-selo-atacado";
        badge.textContent = "Atacado aplicado";
        titulo.appendChild(badge);
      }
      var det = document.createElement("div");
      det.className = "small text-muted";
      det.textContent = formatarQtd(it.mil, prod.unidade) + " x " + formatarReais(unit);
      esq.appendChild(titulo);
      esq.appendChild(det);

      var dir = document.createElement("div");
      dir.className = "d-flex align-items-center gap-2";
      var val = document.createElement("strong");
      val.className = "hf-tabular";
      val.textContent = formatarReais(sub);
      var btnRem = document.createElement("button");
      btnRem.type = "button";
      btnRem.className = "btn btn-sm btn-outline-danger py-0 px-1";
      btnRem.textContent = "×";
      btnRem.title = "Remover item";
      btnRem.addEventListener("click", function () {
        estado.cupom.splice(idx, 1);
        salvarEstado();
        renderTudo();
      });
      dir.appendChild(val);
      dir.appendChild(btnRem);

      row.appendChild(esq);
      row.appendChild(dir);
      lista.appendChild(row);
    });
  }

  function renderGradeProdutos() {
    var grade = $("grade-produtos");
    grade.textContent = "";
    estado.produtos.forEach(function (prod) {
      if (estado.catFiltro !== "Todas" && prod.categoria !== estado.catFiltro) { return; }
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "hf-prod-card d-flex align-items-center gap-2";
      btn.addEventListener("click", function () {
        var qtd = prod.pesavel ? (pesoLiquidoG() > 0 ? pesoLiquidoG() : 1000) : 1000;
        adicionarAoCupom(prod, qtd);
      });

      var img = document.createElement("img");
      img.className = "hf-prod-img";
      img.src = "../../assets/img/hortifruti/" + prod.img;
      img.alt = prod.nome;
      img.width = 44;
      img.height = 44;

      var info = document.createElement("div");
      info.className = "hf-prod-info";
      var nome = document.createElement("div");
      nome.className = "small fw-bold hf-prod-nome";
      nome.textContent = prod.plu + " · " + prod.nome;
      var preco = document.createElement("div");
      preco.className = "small fw-bold hf-tabular hf-prod-preco";
      preco.textContent = formatarReais(prod.precoCentavos) + "/" + prod.unidade;
      var atac = document.createElement("div");
      atac.className = "small text-muted";
      atac.textContent = "Atac. " + formatarReais(prod.atacadoCentavos);
      info.appendChild(nome);
      info.appendChild(preco);
      info.appendChild(atac);

      btn.appendChild(img);
      btn.appendChild(info);
      grade.appendChild(btn);
    });
  }

  function renderTabelaCeasa() {
    var tbody = $("tabela-ceasa-corpo");
    tbody.textContent = "";
    estado.produtos.slice(0, 10).forEach(function (prod) {
      var tr = document.createElement("tr");

      var tdPlu = document.createElement("td");
      tdPlu.className = "fw-bold";
      tdPlu.textContent = prod.plu;

      var tdNome = document.createElement("td");
      tdNome.textContent = prod.nome;

      var tdUn = document.createElement("td");
      tdUn.textContent = prod.unidade;

      var tdCusto = document.createElement("td");
      tdCusto.className = "hf-tabular text-muted";
      tdCusto.textContent = formatarReais(prod.custoCentavos);

      var tdVar = document.createElement("td");
      var inpVar = document.createElement("input");
      inpVar.type = "text";
      inpVar.className = "form-control form-control-sm hf-tabular";
      inpVar.value = (prod.precoCentavos / 100).toFixed(2).replace(".", ",");
      tdVar.appendChild(inpVar);

      var tdAtac = document.createElement("td");
      var inpAtac = document.createElement("input");
      inpAtac.type = "text";
      inpAtac.className = "form-control form-control-sm hf-tabular";
      inpAtac.value = (prod.atacadoCentavos / 100).toFixed(2).replace(".", ",");
      tdAtac.appendChild(inpAtac);

      var tdMin = document.createElement("td");
      tdMin.textContent = formatarQtd(prod.atacadoQtdMin, prod.unidade);

      var tdAcao = document.createElement("td");
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-sm btn-success";
      btn.textContent = "Aplicar";
      btn.addEventListener("click", function () {
        var v1 = Math.round(parseFloat(inpVar.value.replace(",", ".")) * 100);
        var v2 = Math.round(parseFloat(inpAtac.value.replace(",", ".")) * 100);
        if (v1 > 0 && v2 > 0) {
          prod.precoCentavos = v1;
          prod.atacadoCentavos = v2;
          salvarEstado();
          renderTudo();
          mostrarToast("Preço do dia atualizado: " + prod.nome + " → " + formatarReais(v1));
        }
      });
      tdAcao.appendChild(btn);

      tr.appendChild(tdPlu);
      tr.appendChild(tdNome);
      tr.appendChild(tdUn);
      tr.appendChild(tdCusto);
      tr.appendChild(tdVar);
      tr.appendChild(tdAtac);
      tr.appendChild(tdMin);
      tr.appendChild(tdAcao);
      tbody.appendChild(tr);
    });
  }

  function renderPerdas() {
    var sel = $("perda-produto");
    if (sel.options.length === 0) {
      estado.produtos.forEach(function (p) {
        var opt = document.createElement("option");
        opt.value = p.plu;
        opt.textContent = p.plu + " · " + p.nome + " (" + p.unidade + ")";
        if (p.plu === "102") { opt.selected = true; }
        sel.appendChild(opt);
      });
    }

    var totalPerdas = 0;
    estado.perdas.forEach(function (pd) { totalPerdas += pd.custoPerdidoCentavos; });
    $("dash-faturamento").textContent = formatarReais(estado.faturamentoBaseCentavos);
    $("dash-perdas").textContent = formatarReais(totalPerdas);
    $("dash-lucro-real").textContent = formatarReais(estado.lucroBaseCentavos - totalPerdas);

    var tbody = $("tabela-perdas-corpo");
    tbody.textContent = "";
    if (estado.perdas.length === 0) {
      var trV = document.createElement("tr");
      var tdV = document.createElement("td");
      tdV.colSpan = 5;
      tdV.className = "text-center text-muted py-3";
      tdV.textContent = "Nenhuma perda registrada ainda. Experimente registrar 2,000 KG de tomate.";
      trV.appendChild(tdV);
      tbody.appendChild(trV);
      return;
    }
    estado.perdas.forEach(function (pd) {
      var tr = document.createElement("tr");
      [pd.hora, pd.nome, formatarQtd(pd.mil, pd.unidade), pd.motivo, formatarReais(pd.custoPerdidoCentavos)].forEach(function (txt, idx) {
        var td = document.createElement("td");
        if (idx === 4) { td.className = "text-danger fw-bold hf-tabular"; }
        td.textContent = txt;
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
  }

  function renderEncarte() {
    var linhas = ["*OFERTAS DE HOJE — SACOLÃO & HORTIFRÚTI*", "Fresquinho direto da CEASA:", ""];
    estado.produtos.slice(0, 8).forEach(function (p) {
      linhas.push("• " + p.nome + ": " + formatarReais(p.precoCentavos) + "/" + p.unidade + " (Atacado " + formatarReais(p.atacadoCentavos) + ")");
    });
    linhas.push("", "Peça pelo WhatsApp ou passe no balcão!");
    $("texto-encarte-wpp").value = linhas.join("\n");

    var sel = $("select-cartazete-produto");
    if (sel.options.length === 0) {
      estado.produtos.forEach(function (p) {
        var opt = document.createElement("option");
        opt.value = p.plu;
        opt.textContent = p.plu + " · " + p.nome;
        sel.appendChild(opt);
      });
    }
    var prod = buscarProdutoPorPlu(sel.value || "101") || estado.produtos[0];
    $("cartazete-nome").textContent = prod.nome;
    $("cartazete-sub").textContent = "PLU " + prod.plu + " · Oferta válida hoje";
    $("cartazete-preco").textContent = formatarReais(prod.precoCentavos);
    $("cartazete-unid").textContent = "o " + prod.unidade;
    $("cartazete-atacado").textContent = "Atacarejo a partir de " + formatarQtd(prod.atacadoQtdMin, prod.unidade) + ": " + formatarReais(prod.atacadoCentavos) + "/" + prod.unidade;
  }

  function renderTabelaPlu(filtro) {
    var tbody = $("tabela-plu-corpo");
    tbody.textContent = "";
    var q = String(filtro || "").trim().toLowerCase();
    estado.produtos.forEach(function (p) {
      if (q && p.plu.indexOf(q) === -1 && p.nome.toLowerCase().indexOf(q) === -1) { return; }
      var tr = document.createElement("tr");
      var td1 = document.createElement("td"); td1.className = "fw-bold"; td1.textContent = p.plu;
      var td2 = document.createElement("td"); td2.textContent = p.nome + " (" + p.unidade + ")";
      var td3 = document.createElement("td"); td3.className = "hf-tabular"; td3.textContent = formatarReais(p.precoCentavos);
      var td4 = document.createElement("td"); td4.className = "hf-tabular text-success"; td4.textContent = formatarReais(p.atacadoCentavos);
      var td5 = document.createElement("td");
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-sm btn-success";
      btn.textContent = "Lançar";
      btn.addEventListener("click", function () {
        var qtd = p.pesavel ? (pesoLiquidoG() > 0 ? pesoLiquidoG() : 1000) : 1000;
        adicionarAoCupom(p, qtd);
        $("modal-plu").hidden = true;
      });
      td5.appendChild(btn);
      tr.appendChild(td1); tr.appendChild(td2); tr.appendChild(td3); tr.appendChild(td4); tr.appendChild(td5);
      tbody.appendChild(tr);
    });
  }

  function atualizarPreviewTroco() {
    var totais = calcularTotaisCupom();
    $("troco-total").textContent = formatarReais(totais.total);
    var rec = estado.valorRecebidoCentavos;
    var troco = estado.pgtoForma === "Dinheiro" ? Math.max(0, rec - totais.total) : 0;
    $("troco-calculado").textContent = formatarReais(troco);
    $("bloco-troco-dinheiro").hidden = estado.pgtoForma !== "Dinheiro";

    var linhas = [
      "==================================",
      "   SACOLÃO & HORTIFRÚTI EXEMPLO   ",
      "      CUPOM NÃO FISCAL (80mm)     ",
      "==================================",
      "ITEM                      SUBTOTAL"
    ];
    estado.cupom.forEach(function (it) {
      var prod = buscarProdutoPorPlu(it.plu);
      if (!prod) { return; }
      var atac = it.mil >= prod.atacadoQtdMin;
      var unit = atac ? prod.atacadoCentavos : prod.precoCentavos;
      var sub = calcularSubtotalCentavos(unit, it.mil);
      linhas.push(prod.plu + " " + prod.nome.slice(0, 20));
      linhas.push("  " + formatarQtd(it.mil, prod.unidade) + " x " + formatarReais(unit) + " = " + formatarReais(sub));
    });
    linhas.push("----------------------------------");
    linhas.push("TOTAL: " + formatarReais(totais.total));
    linhas.push("PGTO:  " + estado.pgtoForma);
    if (estado.pgtoForma === "Dinheiro") {
      linhas.push("RECEB: " + formatarReais(rec));
      linhas.push("TROCO: " + formatarReais(troco));
    }
    if (estado.entrega) {
      linhas.push("MODALIDADE: ENTREGA EM DOMICÍLIO");
    }
    linhas.push("==================================");
    linhas.push("  Obrigado pela preferência!      ");
    $("preview-cupom-termico").textContent = linhas.join("\n");
  }

  function trocarTela(novaTela) {
    estado.tela = novaTela;
    document.querySelectorAll("[data-painel]").forEach(function (sec) {
      sec.hidden = sec.getAttribute("data-painel") !== novaTela;
    });
    document.querySelectorAll("[data-tela]").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-tela") === novaTela);
    });
    salvarEstado();
  }

  function renderTour() {
    document.querySelectorAll(".hf-destaque-tour").forEach(function (el) {
      el.classList.remove("hf-destaque-tour");
    });
    if (estado.tourPasso < 0 || estado.tourPasso >= TOUR_PASSOS.length) {
      $("tour-ativo").hidden = true;
      return;
    }
    var p = TOUR_PASSOS[estado.tourPasso];
    if (p.tela && estado.tela !== p.tela) { trocarTela(p.tela); }
    $("tour-convite").hidden = true;
    $("tour-ativo").hidden = false;
    $("tour-passo-badge").textContent = "Passo " + (estado.tourPasso + 1) + " de " + TOUR_PASSOS.length;
    $("tour-passo-titulo").textContent = p.titulo;
    $("tour-passo-texto").textContent = p.texto;
    $("tour-anterior").disabled = estado.tourPasso === 0;
    $("tour-proximo").hidden = estado.tourPasso === TOUR_PASSOS.length - 1;
    $("tour-cta-assinar").hidden = estado.tourPasso !== TOUR_PASSOS.length - 1;
    var alvo = $(p.alvo);
    if (alvo) { alvo.classList.add("hf-destaque-tour"); }
  }

  function renderTudo() {
    trocarTela(estado.tela);
    $("painel-modo-grade").hidden = estado.modoPdv !== "grade";
    $("btn-modo-express").classList.toggle("active", estado.modoPdv === "express");
    $("btn-modo-grade").classList.toggle("active", estado.modoPdv === "grade");
    document.querySelectorAll("[data-tara-g]").forEach(function (btn) {
      btn.classList.toggle("ativo", parseInt(btn.getAttribute("data-tara-g"), 10) === estado.taraG);
    });
    renderVisores();
    renderCupom();
    renderGradeProdutos();
    renderTabelaCeasa();
    renderPerdas();
    renderEncarte();
    renderTour();
  }

  function inicializarEventos() {
    $("navbar-toggler").addEventListener("click", function () {
      var nav = $("navbar-linha");
      var aberto = nav.classList.toggle("show");
      this.setAttribute("aria-expanded", aberto ? "true" : "false");
    });

    document.querySelectorAll("[data-tela]").forEach(function (btn, idx) {
      if (btn.getAttribute("data-tela") === "ceasa") { btn.id = "nav-ceasa"; }
      btn.addEventListener("click", function () { trocarTela(this.getAttribute("data-tela")); });
    });

    document.querySelectorAll("[data-ir]").forEach(function (btn) {
      btn.addEventListener("click", function () { trocarTela(this.getAttribute("data-ir")); });
    });

    $("btn-modo-express").addEventListener("click", function () {
      estado.modoPdv = "express";
      salvarEstado();
      renderTudo();
    });

    $("btn-modo-grade").addEventListener("click", function () {
      estado.modoPdv = "grade";
      salvarEstado();
      renderTudo();
    });

    document.querySelectorAll("[data-cat-filtro]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        estado.catFiltro = this.getAttribute("data-cat-filtro");
        document.querySelectorAll("[data-cat-filtro]").forEach(function (b) { b.classList.remove("active"); });
        this.classList.add("active");
        renderGradeProdutos();
      });
    });

    $("form-pdv-express").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var inp = $("input-pdv-comando");
      processarComandoPdv(inp.value);
      inp.value = "";
      inp.focus();
    });

    document.querySelectorAll("[data-atalho-cmd]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        processarComandoPdv(this.getAttribute("data-atalho-cmd"));
      });
    });

    $("btn-pesar-balanca").addEventListener("click", function () {
      estado.pesoIdx = (estado.pesoIdx + 1) % PESOS_SIMULADOS.length;
      estado.balancaBrutoG = PESOS_SIMULADOS[estado.pesoIdx];
      salvarEstado();
      renderVisores();
      mostrarToast("Balança estabilizada: " + formatarQtd(pesoLiquidoG(), "KG"));
    });

    $("btn-lancar-peso-balanca").addEventListener("click", function () {
      var liq = pesoLiquidoG();
      if (liq <= 0) {
        mostrarToast("Peso líquido zerado após tara.");
        return;
      }
      adicionarAoCupom(buscarProdutoPorPlu("101"), liq);
    });

    document.querySelectorAll("[data-tara-g]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        estado.taraG = parseInt(this.getAttribute("data-tara-g"), 10) || 0;
        salvarEstado();
        renderTudo();
      });
    });

    $("btn-limpar-cupom").addEventListener("click", function () {
      estado.cupom = [];
      estado.ultimoItem = null;
      salvarEstado();
      renderTudo();
    });

    function abrirPlu() {
      renderTabelaPlu("");
      $("busca-plu").value = "";
      $("modal-plu").hidden = false;
      $("busca-plu").focus();
    }

    $("btn-abrir-plu").addEventListener("click", abrirPlu);
    $("btn-fechar-plu").addEventListener("click", function () { $("modal-plu").hidden = true; });
    $("busca-plu").addEventListener("input", function () { renderTabelaPlu(this.value); });

    function abrirTroco() {
      if (estado.cupom.length === 0) {
        adicionarAoCupom(buscarProdutoPorPlu("101"), 1500);
      }
      var totais = calcularTotaisCupom();
      if (estado.valorRecebidoCentavos < totais.total) {
        estado.valorRecebidoCentavos = totais.total;
      }
      $("input-valor-recebido").value = (estado.valorRecebidoCentavos / 100).toFixed(2).replace(".", ",");
      atualizarPreviewTroco();
      $("modal-troco").hidden = false;
    }

    $("btn-abrir-troco").addEventListener("click", abrirTroco);
    $("btn-fechar-venda-cupom").addEventListener("click", abrirTroco);
    $("btn-fechar-troco").addEventListener("click", function () { $("modal-troco").hidden = true; });

    document.querySelectorAll("[data-pgto]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        estado.pgtoForma = this.getAttribute("data-pgto");
        document.querySelectorAll("[data-pgto]").forEach(function (b) {
          b.className = b === btn ? "btn btn-success active" : "btn btn-outline-success";
        });
        atualizarPreviewTroco();
      });
    });

    $("input-valor-recebido").addEventListener("input", function () {
      var v = Math.round(parseFloat(this.value.replace(",", ".")) * 100);
      estado.valorRecebidoCentavos = isNaN(v) ? 0 : Math.max(0, v);
      atualizarPreviewTroco();
    });

    $("btn-troco-exato").addEventListener("click", function () {
      estado.valorRecebidoCentavos = calcularTotaisCupom().total;
      $("input-valor-recebido").value = (estado.valorRecebidoCentavos / 100).toFixed(2).replace(".", ",");
      atualizarPreviewTroco();
    });

    document.querySelectorAll("[data-soma-nota]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var nota = parseInt(this.getAttribute("data-soma-nota"), 10) * 100;
        estado.valorRecebidoCentavos += nota;
        $("input-valor-recebido").value = (estado.valorRecebidoCentavos / 100).toFixed(2).replace(".", ",");
        atualizarPreviewTroco();
      });
    });

    $("check-entrega").addEventListener("change", function () {
      estado.entrega = this.checked;
      atualizarPreviewTroco();
    });

    $("btn-confirmar-venda").addEventListener("click", function () {
      var totais = calcularTotaisCupom();
      estado.faturamentoBaseCentavos += totais.total;
      estado.lucroBaseCentavos += Math.round(totais.total * 0.32);
      estado.cupom = [];
      estado.ultimoItem = null;
      $("modal-troco").hidden = true;
      salvarEstado();
      renderTudo();
      mostrarToast("Venda concluída (" + formatarReais(totais.total) + ")! Cupom térmico gerado.");
    });

    $("form-perda").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var plu = $("perda-produto").value;
      var prod = buscarProdutoPorPlu(plu);
      var qtd = parseFloat($("perda-qtd").value.replace(",", "."));
      if (!prod || isNaN(qtd) || qtd <= 0) { return; }
      var mil = Math.round(qtd * 1000);
      var custoPerdido = calcularSubtotalCentavos(prod.custoCentavos, mil);
      var agora = new Date();
      var hhmm = String(agora.getHours()).padStart(2, "0") + ":" + String(agora.getMinutes()).padStart(2, "0");
      estado.perdas.unshift({
        hora: hhmm,
        nome: prod.nome,
        unidade: prod.unidade,
        mil: mil,
        motivo: $("perda-motivo").value,
        custoPerdidoCentavos: custoPerdido
      });
      salvarEstado();
      renderPerdas();
      mostrarToast("Perda registrada: -" + formatarReais(custoPerdido) + " no Lucro Real.");
    });

    $("btn-copiar-encarte").addEventListener("click", function () {
      var txt = $("texto-encarte-wpp").value;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).catch(function () {});
      }
      mostrarToast("Encarte copiado para enviar no WhatsApp!");
    });

    $("select-cartazete-produto").addEventListener("change", renderEncarte);

    /* Tour guiado */
    $("btn-ver-tour").addEventListener("click", function () {
      estado.tourPasso = 0;
      renderTour();
    });
    $("tour-iniciar").addEventListener("click", function () {
      estado.tourPasso = 0;
      try { sessionStorage.setItem(TOUR_VISTO_KEY, "1"); } catch (_e) {}
      renderTour();
    });
    $("tour-pular").addEventListener("click", function () {
      $("tour-convite").hidden = true;
      try { sessionStorage.setItem(TOUR_VISTO_KEY, "1"); } catch (_e) {}
    });
    $("tour-anterior").addEventListener("click", function () {
      if (estado.tourPasso > 0) { estado.tourPasso -= 1; renderTour(); }
    });
    $("tour-proximo").addEventListener("click", function () {
      if (estado.tourPasso < TOUR_PASSOS.length - 1) { estado.tourPasso += 1; renderTour(); }
    });
    $("tour-fechar").addEventListener("click", function () {
      estado.tourPasso = -1;
      renderTour();
    });

    $("btn-reiniciar").addEventListener("click", function () {
      try { sessionStorage.removeItem(STORAGE_KEY); } catch (_e) {}
      estado = estadoInicial();
      renderTudo();
      mostrarToast("Demonstração reiniciada.");
    });

    document.addEventListener("keydown", function (ev) {
      if (ev.key === "F10") { ev.preventDefault(); abrirPlu(); }
      if (ev.key === "F7") { ev.preventDefault(); abrirTroco(); }
      if (ev.key === "Escape") {
        $("modal-plu").hidden = true;
        $("modal-troco").hidden = true;
      }
    });
  }

  carregarEstado();
  inicializarEventos();
  renderTudo();
  try {
    if (!sessionStorage.getItem(TOUR_VISTO_KEY) && estado.tourPasso < 0) {
      $("tour-convite").hidden = false;
    }
  } catch (_e) {
    $("tour-convite").hidden = false;
  }
})();
