/* Demonstração interativa do Fluxo Açaíteria & Sorveteria (Etapa 4.4).
 * 100% no navegador (sessionStorage), zero rede, zero CDN, CSP estrita, cálculos em centavos inteiros.
 */
(function () {
  "use strict";

  var CHAVE_ESTADO = "fluxo_demo_acaiteria_v1";
  var CHAVE_TOUR = "fluxo_demo_acaiteria_tour_v1";

  var TAMANHOS = [
    { id: "c300", nome: "Copo 300 ml", baseCent: 1400, limiteGratis: 3, extraCent: 250, ficha: "c500" },
    { id: "c500", nome: "Copo 500 ml", baseCent: 1900, limiteGratis: 3, extraCent: 250, ficha: "c500" },
    { id: "c700", nome: "Copo 700 ml", baseCent: 2500, limiteGratis: 4, extraCent: 250, ficha: "c500" },
    { id: "tigela", nome: "Tigela 600 ml", baseCent: 2400, limiteGratis: 4, extraCent: 250, ficha: "c500" },
    { id: "barca", nome: "Barca 1 L", baseCent: 4200, limiteGratis: 6, extraCent: 300, ficha: "barca" }
  ];

  var BASES = ["Açaí Tradicional", "Cupuaçu Cremoso", "Creme de Ninho", "Sorvete de Morango"];
  var INCLUSOS = ["Banana", "Granola Crocante", "Leite em Pó", "Leite Condensado", "Paçoca", "Calda de Morango", "Confete"];
  var PREMIUMS = [
    { id: "nutella", nome: "Nutella", cent: 450 },
    { id: "morango", nome: "Morango Fresco", cent: 350 },
    { id: "ovomaltine", nome: "Creme de Ovomaltine", cent: 400 }
  ];

  var TARAS = [
    { id: "sem", nome: "Sem tara", gramas: 0 },
    { id: "p300", nome: "Pote 300 ml (15g)", gramas: 15 },
    { id: "p700", nome: "Pote 700 ml (25g)", gramas: 25 },
    { id: "tig", nome: "Tigela (40g)", gramas: 40 }
  ];

  var PRECO_KG_NORMAL_CENT = 5890;
  var PRECO_KG_HAPPY_CENT = 4690;

  var FICHAS = {
    c500: {
      nome: "Copo 500 ml (Montado)",
      precoVendaCent: 1900,
      itens: [
        { insumo: "balde", qtdMil: 350, rotulo: "0,350 kg" },
        { insumo: "copo500", qtdMil: 1000, rotulo: "1 un" },
        { insumo: "tampa500", qtdMil: 1000, rotulo: "1 un" },
        { insumo: "colher", qtdMil: 1000, rotulo: "1 un" }
      ]
    },
    barca: {
      nome: "Barca de Açaí 1 L",
      precoVendaCent: 4200,
      itens: [
        { insumo: "balde", qtdMil: 750, rotulo: "0,750 kg" },
        { insumo: "barca_emb", qtdMil: 1000, rotulo: "1 un" },
        { insumo: "colher", qtdMil: 2000, rotulo: "2 un" }
      ]
    }
  };

  var PASSOS_TOUR = [
    {
      tela: "montador",
      titulo: "1. Montador 3 toques com limite de grátis",
      texto: "O Copo 500 ml inclui até 3 acompanhamentos grátis. Clique em 4 inclusos (ex.: Banana, Granola, Leite Condensado e Paçoca) e veja o 4.º virar extra (+R$ 2,50) automaticamente!"
    },
    {
      tela: "montador",
      titulo: "2. Self-Service com Tara 1 clique + Happy Hour",
      texto: "No mesmo cupom, escolha a tara do pote (ex.: Pote 700 ml = 25g), ligue o Happy Hour do Quilo e clique em '+ Pesar no cupom' para misturar copo montado + peso."
    },
    {
      tela: "bancada",
      titulo: "3. Via da Bancada #042 + Selo JÁ PAGO",
      texto: "Cada venda gera uma senha sequencial do dia e a Via da Bancada em 80 mm separada do recibo. Pedidos externos entram marcados como JÁ PAGO (sem integração automática com iFood nesta fase)."
    },
    {
      tela: "ficha",
      titulo: "4. Ficha Técnica & Baixa do Balde 10 L",
      texto: "Cada Copo 500 ml ou Barca vendido dá baixa automática no Balde de Açaí 10 L, copo, tampa e colher, calculando CMV e Lucro Real em centavos."
    },
    {
      tela: "mesas",
      titulo: "5. Comandas / Mesas Leves",
      texto: "Adicione rodadas de copos ou bebidas em cada mesa e feche direto no caixa sem risco de fechamento duplo."
    }
  ];

  function estadoInicial() {
    return {
      tela: "montador",
      proxSenha: 42,
      mont: {
        tamanhoId: "c500",
        bases: ["Açaí Tradicional", "Creme de Ninho"],
        inclusos: ["Banana", "Granola Crocante", "Leite Condensado"],
        premiums: ["nutella"],
        obs: "para viagem, tampa bolha"
      },
      ss: {
        pesoBrutoGramas: 415,
        taraId: "p700",
        happyHour: false
      },
      cupom: [
        {
          id: "ini-1",
          titulo: "Copo 500 ml (Montado)",
          detalhe: "MEIO A MEIO: Açaí Tradicional + Creme de Ninho · GRÁTIS: Banana, Granola Crocante, Leite Condensado · PREMIUM: +Nutella · OBS: para viagem",
          valorCent: 2350,
          ficha: "c500"
        }
      ],
      pedidos: [
        {
          id: "ped-41",
          senha: 41,
          cliente: "Beatriz (Catálogo /loja/)",
          status: "PRONTO",
          pagamento: "JA_PAGO",
          totalCent: 4950,
          itens: [
            {
              titulo: "Barca 1 L (Montado)",
              detalhe: "Açaí Tradicional + Cupuaçu Cremoso · GRÁTIS: Banana, Granola, Leite em Pó, Paçoca · PREMIUM: +Morango Fresco, +Nutella · OBS: colher extra"
            }
          ]
        }
      ],
      insumos: {
        balde: { nome: "Balde Açaí Cremoso 10 L", un: "kg", saldoMil: 28000, minMil: 12000, custoUnCent: 1600 },
        copo500: { nome: "Copo Descartável 500 ml", un: "un", saldoMil: 180000, minMil: 50000, custoUnCent: 45 },
        tampa500: { nome: "Tampa Bolha 500 ml", un: "un", saldoMil: 180000, minMil: 50000, custoUnCent: 35 },
        colher: { nome: "Colher Reforçada", un: "un", saldoMil: 320000, minMil: 80000, custoUnCent: 12 },
        barca_emb: { nome: "Barca Plástica 1 L", un: "un", saldoMil: 45000, minMil: 15000, custoUnCent: 180 }
      },
      mesas: [
        {
          id: "m1",
          nome: "Mesa 04 — Família Rocha",
          itens: [
            { titulo: "Copo 500 ml (Açaí + Ninho)", valorCent: 2150 },
            { titulo: "Água Mineral 500 ml", valorCent: 400 }
          ]
        },
        {
          id: "m2",
          nome: "Mesa 07 — João & Carla",
          itens: [
            { titulo: "Barca 1 L (Açaí + Cupuaçu + Nutella)", valorCent: 4650 }
          ]
        }
      ],
      tourPasso: -1
    };
  }

  var estado = carregarEstado();
  var timerToast = null;

  function carregarEstado() {
    try {
      var salvo = window.sessionStorage.getItem(CHAVE_ESTADO);
      if (salvo) {
        var parsed = JSON.parse(salvo);
        if (parsed && parsed.mont && parsed.insumos) {
          return parsed;
        }
      }
    } catch (e) { /* segue com padrão */ }
    return estadoInicial();
  }

  function salvarEstado() {
    try {
      window.sessionStorage.setItem(CHAVE_ESTADO, JSON.stringify(estado));
    } catch (e) { /* ignora cota */ }
  }

  function fmtBRL(cent) {
    var sinal = cent < 0 ? "-" : "";
    var abs = Math.abs(Math.round(cent));
    var reais = Math.floor(abs / 100);
    var c = abs % 100;
    return sinal + "R$ " + String(reais) + "," + (c < 10 ? "0" + c : String(c));
  }

  function fmtQtdMil(mil, un) {
    if (un === "un") {
      return String(Math.round(mil / 1000)) + " un";
    }
    return (mil / 1000).toFixed(3).replace(".", ",") + " kg";
  }

  function acharTamanho(id) {
    for (var i = 0; i < TAMANHOS.length; i += 1) {
      if (TAMANHOS[i].id === id) return TAMANHOS[i];
    }
    return TAMANHOS[1];
  }

  function acharTara(id) {
    for (var i = 0; i < TARAS.length; i += 1) {
      if (TARAS[i].id === id) return TARAS[i];
    }
    return TARAS[0];
  }

  function mostrarToast(msg) {
    var el = document.getElementById("ac-toast");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    if (timerToast) clearTimeout(timerToast);
    timerToast = setTimeout(function () {
      el.hidden = true;
    }, 3200);
  }

  function calcularMontagem() {
    var tam = acharTamanho(estado.mont.tamanhoId);
    var gratis = estado.mont.inclusos.slice(0, tam.limiteGratis);
    var extras = estado.mont.inclusos.slice(tam.limiteGratis);
    var extrasCent = extras.length * tam.extraCent;
    var premNomes = [];
    var premCent = 0;
    for (var i = 0; i < PREMIUMS.length; i += 1) {
      if (estado.mont.premiums.indexOf(PREMIUMS[i].id) >= 0) {
        premNomes.push("+" + PREMIUMS[i].nome);
        premCent += PREMIUMS[i].cent;
      }
    }
    var totalCent = tam.baseCent + extrasCent + premCent;
    var partes = [];
    if (estado.mont.bases.length === 2) {
      partes.push("MEIO A MEIO: " + estado.mont.bases.join(" + "));
    } else if (estado.mont.bases.length === 1) {
      partes.push("BASE: " + estado.mont.bases[0]);
    }
    if (gratis.length) partes.push("GRÁTIS: " + gratis.join(", "));
    if (extras.length) partes.push("EXTRA (+" + fmtBRL(extrasCent) + "): " + extras.join(", "));
    if (premNomes.length) partes.push("PREMIUM (+" + fmtBRL(premCent) + "): " + premNomes.join(", "));
    if (estado.mont.obs && estado.mont.obs.trim()) partes.push("OBS: " + estado.mont.obs.trim());
    return {
      tam: tam,
      gratis: gratis,
      extras: extras,
      extrasCent: extrasCent,
      premNomes: premNomes,
      premCent: premCent,
      totalCent: totalCent,
      detalhe: partes.join(" · ")
    };
  }

  function renderMontador() {
    var calc = calcularMontagem();
    var gradeTam = document.getElementById("grade-tamanhos");
    gradeTam.textContent = "";
    for (var i = 0; i < TAMANHOS.length; i += 1) {
      var t = TAMANHOS[i];
      var b = document.createElement("button");
      b.type = "button";
      b.className = "ac-tam-btn" + (t.id === estado.mont.tamanhoId ? " ativo" : "");
      b.setAttribute("data-tam-id", t.id);
      b.setAttribute("aria-pressed", t.id === estado.mont.tamanhoId ? "true" : "false");
      var st = document.createElement("strong");
      st.textContent = t.nome + " · " + fmtBRL(t.baseCent);
      var sm = document.createElement("small");
      sm.textContent = "Até " + t.limiteGratis + " grátis · extra +" + fmtBRL(t.extraCent);
      b.appendChild(st);
      b.appendChild(sm);
      gradeTam.appendChild(b);
    }

    var badgeLim = document.getElementById("badge-limite-gratis");
    if (calc.extras.length > 0) {
      badgeLim.textContent = calc.tam.limiteGratis + " grátis + " + calc.extras.length + " extra pago (" + fmtBRL(calc.extrasCent) + ")";
    } else {
      badgeLim.textContent = calc.gratis.length + " de " + calc.tam.limiteGratis + " grátis usados";
    }

    var gradeBases = document.getElementById("grade-bases");
    gradeBases.textContent = "";
    for (var bIdx = 0; bIdx < BASES.length; bIdx += 1) {
      var nomeB = BASES[bIdx];
      var ativoB = estado.mont.bases.indexOf(nomeB) >= 0;
      var btnB = document.createElement("button");
      btnB.type = "button";
      btnB.className = "ac-chip" + (ativoB ? " ativo" : "");
      btnB.setAttribute("data-base-nome", nomeB);
      btnB.setAttribute("aria-pressed", ativoB ? "true" : "false");
      btnB.textContent = nomeB;
      gradeBases.appendChild(btnB);
    }
    document.getElementById("resumo-bases-lbl").textContent =
      estado.mont.bases.length === 2 ? "Meio a Meio selecionado" : (estado.mont.bases.length + " selecionada");

    var gradeInc = document.getElementById("grade-inclusos");
    gradeInc.textContent = "";
    for (var k = 0; k < INCLUSOS.length; k += 1) {
      var nomeInc = INCLUSOS[k];
      var pos = estado.mont.inclusos.indexOf(nomeInc);
      var ehExtra = pos >= calc.tam.limiteGratis;
      var btnInc = document.createElement("button");
      btnInc.type = "button";
      btnInc.className = "ac-chip" + (pos >= 0 ? (ehExtra ? " extra" : " ativo") : "");
      btnInc.setAttribute("data-inc-nome", nomeInc);
      btnInc.setAttribute("aria-pressed", pos >= 0 ? "true" : "false");
      btnInc.textContent = nomeInc + (ehExtra ? " (+" + fmtBRL(calc.tam.extraCent) + ")" : "");
      gradeInc.appendChild(btnInc);
    }

    var gradePrem = document.getElementById("grade-premium");
    gradePrem.textContent = "";
    for (var p = 0; p < PREMIUMS.length; p += 1) {
      var pr = PREMIUMS[p];
      var ativoP = estado.mont.premiums.indexOf(pr.id) >= 0;
      var btnP = document.createElement("button");
      btnP.type = "button";
      btnP.className = "ac-chip premium" + (ativoP ? " ativo" : "");
      btnP.setAttribute("data-prem-id", pr.id);
      btnP.setAttribute("aria-pressed", ativoP ? "true" : "false");
      btnP.textContent = pr.nome + " (+" + fmtBRL(pr.cent) + ")";
      gradePrem.appendChild(btnP);
    }

    document.getElementById("mont-obs").value = estado.mont.obs || "";
    document.getElementById("mont-total-btn").textContent = fmtBRL(calc.totalCent);
    document.getElementById("previa-montagem").textContent =
      "Base: " + fmtBRL(calc.tam.baseCent) +
      " · Extras: " + fmtBRL(calc.extrasCent) +
      " · Premium: " + fmtBRL(calc.premCent) +
      " — " + (calc.detalhe || "Escolha seus acompanhamentos.");
  }

  function renderSelfService() {
    var gradeT = document.getElementById("grade-taras");
    gradeT.textContent = "";
    for (var i = 0; i < TARAS.length; i += 1) {
      var tr = TARAS[i];
      var ativo = tr.id === estado.ss.taraId;
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ac-chip" + (ativo ? " ativo" : "");
      btn.setAttribute("data-tara-id", tr.id);
      btn.setAttribute("aria-pressed", ativo ? "true" : "false");
      btn.textContent = tr.nome;
      gradeT.appendChild(btn);
    }
    var precoKgCent = estado.ss.happyHour ? PRECO_KG_HAPPY_CENT : PRECO_KG_NORMAL_CENT;
    document.getElementById("chk-happy-hour").checked = !!estado.ss.happyHour;
    document.getElementById("lbl-preco-kg").textContent = fmtBRL(precoKgCent) + "/kg";
    document.getElementById("ss-peso-bruto").value = (estado.ss.pesoBrutoGramas / 1000).toFixed(3);

    var tara = acharTara(estado.ss.taraId);
    var liqGramas = estado.ss.pesoBrutoGramas - tara.gramas;
    var errEl = document.getElementById("ss-erro");
    var resEl = document.getElementById("ss-resumo-peso");
    if (liqGramas <= 0) {
      errEl.textContent = "Peso líquido inválido (<= 0 kg). Aumente o peso bruto ou troque a tara.";
      errEl.hidden = false;
      resEl.textContent = "Peso líquido: 0,000 kg";
    } else {
      errEl.hidden = true;
      var valorCent = Math.round((liqGramas * precoKgCent) / 1000);
      resEl.textContent = "Peso líquido: " + (liqGramas / 1000).toFixed(3).replace(".", ",") + " kg · Valor: " + fmtBRL(valorCent) + (estado.ss.happyHour ? " (Happy Hour)" : "");
    }
  }

  function renderCupom() {
    var ul = document.getElementById("lista-cupom");
    ul.textContent = "";
    var total = 0;
    if (!estado.cupom.length) {
      var liV = document.createElement("li");
      liV.className = "ac-vazio";
      liV.textContent = "Adicione um copo montado, um pote self-service ou uma bebida.";
      ul.appendChild(liV);
    } else {
      for (var i = 0; i < estado.cupom.length; i += 1) {
        var it = estado.cupom[i];
        total += it.valorCent;
        var li = document.createElement("li");
        li.className = "ac-item-linha";

        var info = document.createElement("div");
        var st = document.createElement("strong");
        st.textContent = it.titulo;
        var det = document.createElement("div");
        det.className = "ac-item-det";
        det.textContent = it.detalhe || "";
        info.appendChild(st);
        if (it.detalhe) info.appendChild(det);

        var val = document.createElement("strong");
        val.className = "ac-num";
        val.textContent = fmtBRL(it.valorCent);

        var rem = document.createElement("button");
        rem.type = "button";
        rem.className = "btn btn-sm btn-outline-secondary";
        rem.setAttribute("data-rm-cupom", it.id);
        rem.setAttribute("aria-label", "Remover " + it.titulo);
        rem.textContent = "×";

        li.appendChild(info);
        li.appendChild(val);
        li.appendChild(rem);
        ul.appendChild(li);
      }
    }
    document.getElementById("cupom-total").textContent = fmtBRL(total);
    document.getElementById("cupom-qtd").textContent = String(estado.cupom.length);
  }

  function abrirViaBancada(pedido) {
    var linhas = [
      "========================================",
      "   FLUXO AÇAÍTERIA & SORVETERIA (DEMO)  ",
      "           VIA DA BANCADA (80 mm)       ",
      "========================================",
      "SENHA: #" + String(pedido.senha).padStart(3, "0"),
      "CLIENTE: " + pedido.cliente,
      "PAGAMENTO: " + (pedido.pagamento === "JA_PAGO" ? "*** JÁ PAGO (Pix/Online/App) ***" : "COBRAR NO BALCÃO/ENTREGA"),
      "----------------------------------------"
    ];
    for (var i = 0; i < pedido.itens.length; i += 1) {
      var it = pedido.itens[i];
      linhas.push("1x " + it.titulo.toUpperCase());
      if (it.detalhe) linhas.push("   " + it.detalhe);
    }
    linhas.push("----------------------------------------");
    linhas.push("TOTAL DO PEDIDO: " + fmtBRL(pedido.totalCent));
    linhas.push("Via de preparo (não é documento fiscal)");
    linhas.push("========================================");

    document.getElementById("titulo-via").textContent = "Via da Bancada — Senha #" + String(pedido.senha).padStart(3, "0");
    document.getElementById("texto-via").textContent = linhas.join("\n");
    document.getElementById("modal-via").hidden = false;
  }

  function renderBancada() {
    var cols = {
      PREPARANDO: document.getElementById("col-preparando"),
      PRONTO: document.getElementById("col-pronto"),
      ENTREGUE: document.getElementById("col-entregue")
    };
    cols.PREPARANDO.textContent = "";
    cols.PRONTO.textContent = "";
    cols.ENTREGUE.textContent = "";

    for (var i = 0; i < estado.pedidos.length; i += 1) {
      var p = estado.pedidos[i];
      var card = document.createElement("div");
      card.className = "ac-pedido-card " + p.status.toLowerCase();

      var topo = document.createElement("div");
      topo.className = "d-flex justify-content-between align-items-center gap-2 mb-1";
      var tit = document.createElement("strong");
      tit.textContent = "#" + String(p.senha).padStart(3, "0") + " · " + p.cliente;
      var tag = document.createElement("span");
      tag.className = p.pagamento === "JA_PAGO" ? "ac-tag-japago" : "ac-tag-cobrar";
      tag.textContent = p.pagamento === "JA_PAGO" ? "JÁ PAGO" : "COBRAR";
      topo.appendChild(tit);
      topo.appendChild(tag);
      card.appendChild(topo);

      var ul = document.createElement("ul");
      ul.className = "small mb-2 ps-3";
      for (var j = 0; j < p.itens.length; j += 1) {
        var li = document.createElement("li");
        li.textContent = p.itens[j].titulo + (p.itens[j].detalhe ? " — " + p.itens[j].detalhe : "");
        ul.appendChild(li);
      }
      card.appendChild(ul);

      var acoes = document.createElement("div");
      acoes.className = "d-flex flex-wrap gap-2";
      var btnVia = document.createElement("button");
      btnVia.type = "button";
      btnVia.className = "btn btn-sm btn-outline-secondary";
      btnVia.setAttribute("data-ver-via", p.id);
      btnVia.textContent = "Via da Bancada";
      acoes.appendChild(btnVia);

      if (p.status === "PREPARANDO") {
        var btnPr = document.createElement("button");
        btnPr.type = "button";
        btnPr.className = "btn btn-sm btn-success fw-semibold";
        btnPr.setAttribute("data-avancar-ped", p.id);
        btnPr.textContent = "Marcar Pronto";
        acoes.appendChild(btnPr);
      } else if (p.status === "PRONTO") {
        var btnEnt = document.createElement("button");
        btnEnt.type = "button";
        btnEnt.className = "btn btn-sm btn-primary fw-semibold";
        btnEnt.setAttribute("data-avancar-ped", p.id);
        btnEnt.textContent = "Confirmar Entregue";
        acoes.appendChild(btnEnt);
      }

      card.appendChild(acoes);
      (cols[p.status] || cols.PREPARANDO).appendChild(card);
    }

    var chaves = ["PREPARANDO", "PRONTO", "ENTREGUE"];
    for (var c = 0; c < chaves.length; c += 1) {
      if (!cols[chaves[c]].children.length) {
        var vz = document.createElement("p");
        vz.className = "small text-secondary mb-0";
        vz.textContent = "Nenhum pedido nesta coluna.";
        cols[chaves[c]].appendChild(vz);
      }
    }
  }

  function renderFichaTecnica() {
    var tbody = document.getElementById("tabela-insumos");
    tbody.textContent = "";
    var chaves = Object.keys(estado.insumos);
    for (var i = 0; i < chaves.length; i += 1) {
      var ins = estado.insumos[chaves[i]];
      var tr = document.createElement("tr");
      var tdN = document.createElement("td");
      tdN.textContent = ins.nome;
      var tdS = document.createElement("td");
      tdS.className = "text-end ac-num fw-semibold" + (ins.saldoMil <= ins.minMil ? " text-danger" : "");
      tdS.textContent = fmtQtdMil(ins.saldoMil, ins.un);
      var tdM = document.createElement("td");
      tdM.className = "text-end ac-num text-secondary";
      tdM.textContent = fmtQtdMil(ins.minMil, ins.un);
      tr.appendChild(tdN);
      tr.appendChild(tdS);
      tr.appendChild(tdM);
      tbody.appendChild(tr);
    }

    var grade = document.getElementById("grade-fichas");
    grade.textContent = "";
    var fKeys = ["c500", "barca"];
    for (var f = 0; f < fKeys.length; f += 1) {
      var ficha = FICHAS[fKeys[f]];
      var cmvCent = 0;
      for (var k = 0; k < ficha.itens.length; k += 1) {
        var fi = ficha.itens[k];
        cmvCent += Math.round((fi.qtdMil * estado.insumos[fi.insumo].custoUnCent) / 1000);
      }
      var lucroCent = ficha.precoVendaCent - cmvCent;
      var margem = Math.round((lucroCent * 1000) / ficha.precoVendaCent) / 10;

      var col = document.createElement("div");
      col.className = "col-md-6";
      var card = document.createElement("div");
      card.className = "ac-card h-100";

      var h3 = document.createElement("h3");
      h3.className = "h6 fw-bold mb-1";
      h3.textContent = ficha.nome;
      card.appendChild(h3);

      var resumo = document.createElement("p");
      resumo.className = "small mb-2 ac-num";
      resumo.textContent = "Venda: " + fmtBRL(ficha.precoVendaCent) + " · CMV: " + fmtBRL(cmvCent) + " · Lucro Real: " + fmtBRL(lucroCent) + " (" + String(margem).replace(".", ",") + "%)";
      card.appendChild(resumo);

      var ul = document.createElement("ul");
      ul.className = "small mb-0 ps-3";
      for (var m = 0; m < ficha.itens.length; m += 1) {
        var itF = ficha.itens[m];
        var liF = document.createElement("li");
        liF.textContent = estado.insumos[itF.insumo].nome + ": " + itF.rotulo;
        ul.appendChild(liF);
      }
      card.appendChild(ul);
      col.appendChild(card);
      grade.appendChild(col);
    }
  }

  function renderMesas() {
    var grade = document.getElementById("grade-mesas");
    grade.textContent = "";
    if (!estado.mesas.length) {
      var colV = document.createElement("div");
      colV.className = "col-12";
      var pV = document.createElement("p");
      pV.className = "text-secondary";
      pV.textContent = "Todas as mesas foram fechadas! Clique em '+ Abrir nova mesa' para iniciar outra comanda.";
      colV.appendChild(pV);
      grade.appendChild(colV);
      return;
    }
    for (var i = 0; i < estado.mesas.length; i += 1) {
      var ms = estado.mesas[i];
      var tot = 0;
      for (var j = 0; j < ms.itens.length; j += 1) tot += ms.itens[j].valorCent;

      var col = document.createElement("div");
      col.className = "col-md-6";
      var card = document.createElement("div");
      card.className = "ac-card";

      var topo = document.createElement("div");
      topo.className = "d-flex justify-content-between align-items-center mb-2";
      var h3 = document.createElement("h3");
      h3.className = "h6 fw-bold mb-0";
      h3.textContent = ms.nome;
      var val = document.createElement("strong");
      val.className = "ac-num";
      val.textContent = fmtBRL(tot);
      topo.appendChild(h3);
      topo.appendChild(val);
      card.appendChild(topo);

      var ul = document.createElement("ul");
      ul.className = "small mb-3 ps-3";
      for (var k = 0; k < ms.itens.length; k += 1) {
        var li = document.createElement("li");
        li.textContent = ms.itens[k].titulo + " — " + fmtBRL(ms.itens[k].valorCent);
        ul.appendChild(li);
      }
      card.appendChild(ul);

      var acoes = document.createElement("div");
      acoes.className = "d-flex flex-wrap gap-2";
      var btnAdd = document.createElement("button");
      btnAdd.type = "button";
      btnAdd.className = "btn btn-sm btn-outline-dark";
      btnAdd.setAttribute("data-mesa-rodada", ms.id);
      btnAdd.textContent = "+ Rodada (Copo 500 ml)";
      var btnFechar = document.createElement("button");
      btnFechar.type = "button";
      btnFechar.className = "btn btn-sm btn-primary fw-semibold";
      btnFechar.setAttribute("data-mesa-fechar", ms.id);
      btnFechar.textContent = "Fechar mesa no caixa";
      acoes.appendChild(btnAdd);
      acoes.appendChild(btnFechar);
      card.appendChild(acoes);

      col.appendChild(card);
      grade.appendChild(col);
    }
  }

  function irParaTela(tela) {
    estado.tela = tela;
    var paineis = document.querySelectorAll("[data-painel]");
    for (var i = 0; i < paineis.length; i += 1) {
      paineis[i].hidden = paineis[i].getAttribute("data-painel") !== tela;
    }
    var links = document.querySelectorAll("[data-tela]");
    for (var j = 0; j < links.length; j += 1) {
      var ativo = links[j].getAttribute("data-tela") === tela;
      links[j].classList.toggle("active", ativo);
      links[j].classList.toggle("fw-semibold", ativo);
    }
    salvarEstado();
  }

  function renderTour() {
    var conv = document.getElementById("tour-convite");
    var atv = document.getElementById("tour-ativo");
    var visto = false;
    try { visto = window.sessionStorage.getItem(CHAVE_TOUR) === "1"; } catch (e) { /* noop */ }
    if (estado.tourPasso >= 0 && estado.tourPasso < PASSOS_TOUR.length) {
      var p = PASSOS_TOUR[estado.tourPasso];
      conv.hidden = true;
      atv.hidden = false;
      document.getElementById("tour-passo").textContent = "Passo " + (estado.tourPasso + 1) + " de " + PASSOS_TOUR.length;
      document.getElementById("tour-titulo").textContent = p.titulo;
      document.getElementById("tour-texto").textContent = p.texto;
      document.getElementById("tour-anterior").disabled = estado.tourPasso === 0;
      var ultimo = estado.tourPasso === PASSOS_TOUR.length - 1;
      document.getElementById("tour-proximo").hidden = ultimo;
      document.getElementById("tour-assinar").hidden = !ultimo;
      irParaTela(p.tela);
    } else {
      atv.hidden = true;
      conv.hidden = visto;
    }
  }

  function baixarFicha(fichaId) {
    var f = FICHAS[fichaId];
    if (!f) return;
    for (var i = 0; i < f.itens.length; i += 1) {
      var it = f.itens[i];
      if (estado.insumos[it.insumo]) {
        estado.insumos[it.insumo].saldoMil = Math.max(0, estado.insumos[it.insumo].saldoMil - it.qtdMil);
      }
    }
  }

  function renderTudo() {
    renderMontador();
    renderSelfService();
    renderCupom();
    renderBancada();
    renderFichaTecnica();
    renderMesas();
    irParaTela(estado.tela);
    renderTour();
  }

  document.addEventListener("DOMContentLoaded", function () {
    renderTudo();

    var toggler = document.getElementById("navbar-toggler");
    var linha = document.getElementById("navbar-linha");
    if (toggler && linha) {
      toggler.addEventListener("click", function () {
        var aberto = linha.classList.toggle("show");
        toggler.setAttribute("aria-expanded", aberto ? "true" : "false");
      });
    }

    document.addEventListener("click", function (ev) {
      var t = ev.target.closest("button");
      if (!t) return;

      var tela = t.getAttribute("data-tela");
      if (tela) {
        irParaTela(tela);
        if (linha) linha.classList.remove("show");
        return;
      }

      var tamId = t.getAttribute("data-tam-id");
      if (tamId) {
        estado.mont.tamanhoId = tamId;
        renderMontador();
        salvarEstado();
        return;
      }

      var baseNome = t.getAttribute("data-base-nome");
      if (baseNome) {
        var idxB = estado.mont.bases.indexOf(baseNome);
        if (idxB >= 0) {
          if (estado.mont.bases.length > 1) estado.mont.bases.splice(idxB, 1);
        } else {
          if (estado.mont.bases.length >= 2) estado.mont.bases.shift();
          estado.mont.bases.push(baseNome);
        }
        renderMontador();
        salvarEstado();
        return;
      }

      var incNome = t.getAttribute("data-inc-nome");
      if (incNome) {
        var idxI = estado.mont.inclusos.indexOf(incNome);
        if (idxI >= 0) {
          estado.mont.inclusos.splice(idxI, 1);
        } else {
          estado.mont.inclusos.push(incNome);
          var tamAtual = acharTamanho(estado.mont.tamanhoId);
          if (estado.mont.inclusos.length === tamAtual.limiteGratis + 1) {
            mostrarToast("Limite de " + tamAtual.limiteGratis + " grátis atingido! 4.º adicional passou a pago (+" + fmtBRL(tamAtual.extraCent) + ").");
          }
        }
        renderMontador();
        salvarEstado();
        return;
      }

      var premId = t.getAttribute("data-prem-id");
      if (premId) {
        var idxP = estado.mont.premiums.indexOf(premId);
        if (idxP >= 0) estado.mont.premiums.splice(idxP, 1);
        else estado.mont.premiums.push(premId);
        renderMontador();
        salvarEstado();
        return;
      }

      var taraId = t.getAttribute("data-tara-id");
      if (taraId) {
        estado.ss.taraId = taraId;
        renderSelfService();
        salvarEstado();
        return;
      }

      var rmCupom = t.getAttribute("data-rm-cupom");
      if (rmCupom) {
        estado.cupom = estado.cupom.filter(function (x) { return x.id !== rmCupom; });
        renderCupom();
        salvarEstado();
        return;
      }

      var verVia = t.getAttribute("data-ver-via");
      if (verVia) {
        for (var i = 0; i < estado.pedidos.length; i += 1) {
          if (estado.pedidos[i].id === verVia) {
            abrirViaBancada(estado.pedidos[i]);
            break;
          }
        }
        return;
      }

      var avPed = t.getAttribute("data-avancar-ped");
      if (avPed) {
        for (var j = 0; j < estado.pedidos.length; j += 1) {
          if (estado.pedidos[j].id === avPed) {
            estado.pedidos[j].status = estado.pedidos[j].status === "PREPARANDO" ? "PRONTO" : "ENTREGUE";
            mostrarToast("Senha #" + String(estado.pedidos[j].senha).padStart(3, "0") + " atualizada para " + estado.pedidos[j].status + ".");
            break;
          }
        }
        renderBancada();
        salvarEstado();
        return;
      }

      var mesaRod = t.getAttribute("data-mesa-rodada");
      if (mesaRod) {
        for (var m = 0; m < estado.mesas.length; m += 1) {
          if (estado.mesas[m].id === mesaRod) {
            estado.mesas[m].itens.push({ titulo: "Copo 500 ml (Rodada extra)", valorCent: 1900 });
            mostrarToast("Nova rodada adicionada em " + estado.mesas[m].nome + ".");
            break;
          }
        }
        renderMesas();
        salvarEstado();
        return;
      }

      var mesaFechar = t.getAttribute("data-mesa-fechar");
      if (mesaFechar) {
        var alvo = null;
        estado.mesas = estado.mesas.filter(function (ms) {
          if (ms.id === mesaFechar) {
            alvo = ms;
            return false;
          }
          return true;
        });
        if (alvo) {
          baixarFicha("c500");
          mostrarToast(alvo.nome + " fechada atomicamente no caixa (baixa de insumos aplicada).");
        }
        renderMesas();
        renderFichaTecnica();
        salvarEstado();
      }
    });

    document.getElementById("mont-obs").addEventListener("input", function (ev) {
      estado.mont.obs = ev.target.value;
      renderMontador();
      salvarEstado();
    });

    document.getElementById("btn-add-montado").addEventListener("click", function () {
      var calc = calcularMontagem();
      estado.cupom.push({
        id: "m-" + Date.now() + "-" + Math.random().toString(16).slice(2, 6),
        titulo: calc.tam.nome + " (Montado)",
        detalhe: calc.detalhe,
        valorCent: calc.totalCent,
        ficha: calc.tam.ficha
      });
      renderCupom();
      salvarEstado();
      mostrarToast(calc.tam.nome + " adicionado ao cupom (" + fmtBRL(calc.totalCent) + ").");
    });

    document.getElementById("ss-peso-bruto").addEventListener("input", function (ev) {
      var v = parseFloat(ev.target.value);
      estado.ss.pesoBrutoGramas = isNaN(v) ? 0 : Math.round(v * 1000);
      renderSelfService();
      salvarEstado();
    });

    document.getElementById("chk-happy-hour").addEventListener("change", function (ev) {
      estado.ss.happyHour = !!ev.target.checked;
      renderSelfService();
      salvarEstado();
    });

    document.getElementById("btn-add-self-service").addEventListener("click", function () {
      var tara = acharTara(estado.ss.taraId);
      var liqGramas = estado.ss.pesoBrutoGramas - tara.gramas;
      if (liqGramas <= 0) {
        renderSelfService();
        return;
      }
      var precoKgCent = estado.ss.happyHour ? PRECO_KG_HAPPY_CENT : PRECO_KG_NORMAL_CENT;
      var valorCent = Math.round((liqGramas * precoKgCent) / 1000);
      estado.cupom.push({
        id: "ss-" + Date.now(),
        titulo: "Açaí Self-Service (" + (liqGramas / 1000).toFixed(3).replace(".", ",") + " kg)",
        detalhe: "Tara: " + tara.nome + " · " + fmtBRL(precoKgCent) + "/kg" + (estado.ss.happyHour ? " (Happy Hour)" : ""),
        valorCent: valorCent,
        ficha: null
      });
      renderCupom();
      salvarEstado();
      mostrarToast("Self-Service pesado e somado no mesmo cupom (" + fmtBRL(valorCent) + ").");
    });

    document.getElementById("btn-add-agua").addEventListener("click", function () {
      estado.cupom.push({ id: "ag-" + Date.now(), titulo: "Água Mineral 500 ml", detalhe: "Bebida de geladeira", valorCent: 400, ficha: null });
      renderCupom();
      salvarEstado();
    });

    document.getElementById("btn-add-picole").addEventListener("click", function () {
      estado.cupom.push({ id: "pc-" + Date.now(), titulo: "Picolé Morango com Leite Condensado", detalhe: "Freezer", valorCent: 750, ficha: null });
      renderCupom();
      salvarEstado();
    });

    document.getElementById("btn-limpar-cupom").addEventListener("click", function () {
      estado.cupom = [];
      renderCupom();
      salvarEstado();
    });

    document.getElementById("btn-finalizar-cupom").addEventListener("click", function () {
      if (!estado.cupom.length) {
        mostrarToast("Adicione pelo menos um item ao cupom antes de concluir.");
        return;
      }
      var pgto = "COBRAR";
      var radios = document.querySelectorAll("input[name=cupom-pgto]");
      for (var r = 0; r < radios.length; r += 1) {
        if (radios[r].checked) pgto = radios[r].value;
      }
      var cliente = (document.getElementById("cupom-cliente").value || "Cliente Balcão").trim();
      var total = 0;
      for (var i = 0; i < estado.cupom.length; i += 1) {
        total += estado.cupom[i].valorCent;
        if (estado.cupom[i].ficha) baixarFicha(estado.cupom[i].ficha);
      }
      var pedido = {
        id: "ped-" + estado.proxSenha,
        senha: estado.proxSenha,
        cliente: cliente,
        status: "PREPARANDO",
        pagamento: pgto,
        totalCent: total,
        itens: estado.cupom.slice()
      };
      estado.proxSenha += 1;
      estado.pedidos.unshift(pedido);
      estado.cupom = [];
      renderTudo();
      salvarEstado();
      abrirViaBancada(pedido);
      mostrarToast("Senha #" + String(pedido.senha).padStart(3, "0") + " gerada e insumos baixados pela Ficha Técnica!");
    });

    document.getElementById("btn-lancar-externo").addEventListener("click", function () {
      var ped = {
        id: "ped-" + estado.proxSenha,
        senha: estado.proxSenha,
        cliente: "Mariana (App Externo Manual)",
        status: "PREPARANDO",
        pagamento: "JA_PAGO",
        totalCent: 2600,
        itens: [
          {
            titulo: "Copo 500 ml (Montado)",
            detalhe: "Açaí Tradicional · GRÁTIS: Banana, Granola, Paçoca · PREMIUM: +Nutella · OBS: entrega na portaria"
          }
        ]
      };
      estado.proxSenha += 1;
      estado.pedidos.unshift(ped);
      baixarFicha("c500");
      renderBancada();
      renderFichaTecnica();
      salvarEstado();
      abrirViaBancada(ped);
    });

    document.getElementById("btn-nova-mesa").addEventListener("click", function () {
      var n = estado.mesas.length + 1;
      estado.mesas.push({
        id: "m-" + Date.now(),
        nome: "Mesa 0" + (n + 7) + " — Novo atendimento",
        itens: [{ titulo: "Copo 300 ml (Açaí + Banana + Granola)", valorCent: 1400 }]
      });
      renderMesas();
      salvarEstado();
    });

    document.getElementById("btn-fechar-via").addEventListener("click", function () {
      document.getElementById("modal-via").hidden = true;
    });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") document.getElementById("modal-via").hidden = true;
    });

    document.getElementById("tour-iniciar").addEventListener("click", function () {
      estado.tourPasso = 0;
      renderTour();
      salvarEstado();
    });
    document.getElementById("btn-ver-tour").addEventListener("click", function () {
      estado.tourPasso = 0;
      renderTour();
      salvarEstado();
    });
    document.getElementById("tour-pular").addEventListener("click", function () {
      try { window.sessionStorage.setItem(CHAVE_TOUR, "1"); } catch (e) { /* noop */ }
      estado.tourPasso = -1;
      renderTour();
    });
    document.getElementById("tour-fechar").addEventListener("click", function () {
      try { window.sessionStorage.setItem(CHAVE_TOUR, "1"); } catch (e) { /* noop */ }
      estado.tourPasso = -1;
      renderTour();
    });
    document.getElementById("tour-anterior").addEventListener("click", function () {
      if (estado.tourPasso > 0) {
        estado.tourPasso -= 1;
        renderTour();
        salvarEstado();
      }
    });
    document.getElementById("tour-proximo").addEventListener("click", function () {
      if (estado.tourPasso < PASSOS_TOUR.length - 1) {
        estado.tourPasso += 1;
        renderTour();
        salvarEstado();
      }
    });

    document.getElementById("btn-reiniciar").addEventListener("click", function () {
      estado = estadoInicial();
      try {
        window.sessionStorage.removeItem(CHAVE_ESTADO);
        window.sessionStorage.removeItem(CHAVE_TOUR);
      } catch (e) { /* noop */ }
      renderTudo();
      mostrarToast("Demonstração reiniciada com dados de exemplo.");
    });
  });
})();
