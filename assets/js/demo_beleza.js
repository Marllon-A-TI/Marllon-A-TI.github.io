/* Demonstração interativa do Fluxo Beleza, Barbearia & Estética (Etapa 4.3).
 * 100% em centavos inteiros (zero ponto flutuante em dinheiro), sessionStorage local, CSP estrita (só DOM seguro).
 */
(function () {
  "use strict";

  var CHAVE_ESTADO = "fluxo_demo_beleza_v1";

  var PERFIS = {
    barbearia: {
      nome: "Barbearia Clássica Modelo",
      rotuloProf: "Barbeiro",
      mostraSala: false,
      mostraAnamnese: false,
      fichaCorte: "Degradê navalhado zero alta, barba baixa alinhada na navalha",
      fichaFormula: "Sem química registrada",
      fichaAnamnese: "Nenhuma alergia relatada",
      servicos: [
        { id: "s1", nome: "Corte Masculino Degradê", prof: "Carlos", precoCent: 4500, insumoCent: 0, pctComissao: 50 },
        { id: "s2", nome: "Barba Toalha Quente", prof: "Carlos", precoCent: 3500, insumoCent: 250, pctComissao: 50 },
        { id: "s3", nome: "Combo Corte + Barba", prof: "Rafael", precoCent: 7000, insumoCent: 250, pctComissao: 45 },
        { id: "s4", nome: "Acabamento & Sobrancelha", prof: "Rafael", precoCent: 2000, insumoCent: 0, pctComissao: 45 }
      ],
      profs: ["Carlos", "Rafael"],
      revenda: { nome: "Pomada Modeladora Matte 120g", prof: "Carlos", precoCent: 4990, pctComissao: 12 }
    },
    salao: {
      nome: "Studio Aurora Salão & Esmalteria",
      rotuloProf: "Profissional",
      mostraSala: true,
      mostraAnamnese: true,
      fichaCorte: "Repicado leve nas pontas com escova modelada",
      fichaFormula: "7.1 (45g) + 8.0 (15g) + OX 20 vol (60ml) — pausa 35 min",
      fichaAnamnese: "Preferência por produtos sem amônia forte",
      servicos: [
        { id: "s1", nome: "Coloração & Hidratação", prof: "Bruna", precoCent: 14500, insumoCent: 1800, pctComissao: 45 },
        { id: "s2", nome: "Manicure & Pedicure", prof: "Lia", precoCent: 6500, insumoCent: 400, pctComissao: 40 },
        { id: "s3", nome: "Escova Modelada", prof: "Bruna", precoCent: 7500, insumoCent: 500, pctComissao: 45 },
        { id: "s4", nome: "Design de Sobrancelhas", prof: "Lia", precoCent: 4500, insumoCent: 300, pctComissao: 40 }
      ],
      profs: ["Bruna", "Lia", "Carlos"],
      revenda: { nome: "Óleo Reparador de Pontas 60ml", prof: "Bruna", precoCent: 6490, pctComissao: 10 }
    },
    estetica: {
      nome: "Clínica Lumina Estética & Cílios",
      rotuloProf: "Esteticista / Lash",
      mostraSala: true,
      mostraAnamnese: true,
      fichaCorte: "Atendimento facial e cílios",
      fichaFormula: "Protocolo hidratação calmante + vitamina C",
      fichaAnamnese: "Volume Brasileiro · Curvatura D · 0.07 · Pele mista, sem uso recente de ácidos",
      servicos: [
        { id: "s1", nome: "Limpeza de Pele Profunda", prof: "Lia", precoCent: 15000, insumoCent: 1500, pctComissao: 40 },
        { id: "s2", nome: "Extensão de Cílios Volume", prof: "Bruna", precoCent: 16000, insumoCent: 1200, pctComissao: 45 },
        { id: "s3", nome: "Drenagem Linfática Corporal", prof: "Lia", precoCent: 12000, insumoCent: 600, pctComissao: 40 },
        { id: "s4", nome: "Manutenção de Cílios (15d)", prof: "Bruna", precoCent: 9500, insumoCent: 600, pctComissao: 45 }
      ],
      profs: ["Lia", "Bruna"],
      revenda: { nome: "Sérum Nutritivo Sobrancelhas", prof: "Lia", precoCent: 5990, pctComissao: 10 }
    }
  };

  var PASSOS_TOUR = [
    {
      tela: "agenda",
      titulo: "1. Perfil adaptável em 1 clique",
      texto: "Alterne no topo entre Barbearia, Salão & Esmalteria e Clínica de Estética: o sistema oculta ou exibe Salas/Cabines e Anamnese automaticamente."
    },
    {
      tela: "agenda",
      titulo: "2. Agenda anti-conflito + Salas/Cabines",
      texto: "Tente agendar o mesmo profissional ou a mesma cabine no horário já ocupado (ex.: 10:00): a trava impede conflito duplo na hora."
    },
    {
      tela: "comanda",
      titulo: "3. Comanda Multiprofissional + Lei do Salão Parceiro",
      texto: "Adicione serviços de profissionais diferentes, 1 revenda de prateleira e teste marcar ou desmarcar a taxa da maquininha e o insumo no cálculo da comissão."
    },
    {
      tela: "clube",
      titulo: "4. Clube Mensal & Pacotes de Sessões",
      texto: "Acompanhe o saldo de sessões (ex.: 3/10 realizadas), dê baixa de 1 crédito sem cobrar novamente no caixa e veja o rateio de comissão."
    },
    {
      tela: "ficha",
      titulo: "5. Ficha Técnica, Anamnese & Retorno Programado",
      texto: "Fórmulas de tintura, mapa de cílios, aviso transparente de uso estético (não médico) e lista de clientes no prazo de retorno de 15–30 dias."
    }
  ];

  function estadoInicial() {
    return {
      perfil: "salao",
      tela: "agenda",
      tourPasso: -1,
      tourVisto: false,
      agendamentos: [
        { id: 1, hora: "09:00", cliente: "Rafael Mendes", servico: "Corte Masculino Degradê", prof: "Carlos", sala: "" },
        { id: 2, hora: "10:00", cliente: "Camila Duarte", servico: "Coloração & Hidratação", prof: "Bruna", sala: "Cabine Estética 01" },
        { id: 3, hora: "11:00", cliente: "Juliana Tavares", servico: "Limpeza de Pele Profunda", prof: "Lia", sala: "Cabine Cílios & Maca 02" }
      ],
      proxAgId: 4,
      comanda: [
        { id: 1, nome: "Coloração & Hidratação", tipo: "servico", prof: "Bruna", cobradoCent: 14500, baseComissaoCent: 14500, insumoCent: 1800, pct: 45, viaClube: false },
        { id: 2, nome: "Manicure & Pedicure", tipo: "servico", prof: "Lia", cobradoCent: 6500, baseComissaoCent: 6500, insumoCent: 400, pct: 40, viaClube: false }
      ],
      proxItemId: 3,
      descTaxa: true,
      descInsumo: true,
      clubes: [
        { id: "c1", cliente: "Rafael Mendes", nome: "Clube Corte & Barba 4x/mês", tipo: "Clube Mensal", usadas: 1, total: 4, situacao: "Em dia", rateioCent: 3200, profPadrao: "Carlos", pct: 50 },
        { id: "c2", cliente: "Juliana Tavares", nome: "Pacote 10 Sessões Drenagem", tipo: "Pacote de Sessões", usadas: 3, total: 10, situacao: "Em dia", rateioCent: 8500, profPadrao: "Lia", pct: 40 }
      ],
      retornos: [
        { cliente: "Rafael Mendes", servico: "Barba Toalha Quente", dias: 22, prazo: 15, situacao: "Atrasado 7d" },
        { cliente: "Beatriz Nogueira", servico: "Extensão de Cílios Volume", dias: 18, prazo: 18, situacao: "Hoje" },
        { cliente: "Camila Duarte", servico: "Coloração & Hidratação", dias: 27, prazo: 30, situacao: "Em 3 dias" }
      ]
    };
  }

  var estado = carregarEstado();
  var timerToast = null;

  function $(id) {
    return document.getElementById(id);
  }

  function limpar(no) {
    while (no && no.firstChild) {
      no.removeChild(no.firstChild);
    }
  }

  function el(tag, classe, texto) {
    var n = document.createElement(tag);
    if (classe) {
      n.className = classe;
    }
    if (texto !== undefined && texto !== null) {
      n.textContent = String(texto);
    }
    return n;
  }

  function reais(centavos) {
    var c = Math.max(0, Math.round(Number(centavos) || 0));
    var r = Math.floor(c / 100);
    var k = c % 100;
    return "R$ " + String(r).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "," + (k < 10 ? "0" + k : String(k));
  }

  function carregarEstado() {
    try {
      var bruto = window.sessionStorage.getItem(CHAVE_ESTADO);
      if (bruto) {
        var parsed = JSON.parse(bruto);
        if (parsed && parsed.perfil && Array.isArray(parsed.agendamentos)) {
          return parsed;
        }
      }
    } catch (_e) {
      /* sessionStorage indisponível */
    }
    return estadoInicial();
  }

  function salvarEstado() {
    try {
      window.sessionStorage.setItem(CHAVE_ESTADO, JSON.stringify(estado));
    } catch (_e) {
      /* segue em memória */
    }
  }

  function toast(msg) {
    var t = $("bl-toast");
    if (!t) {
      return;
    }
    t.textContent = msg;
    t.hidden = false;
    window.clearTimeout(timerToast);
    timerToast = window.setTimeout(function () {
      t.hidden = true;
    }, 3200);
  }

  function cfgPerfil() {
    return PERFIS[estado.perfil] || PERFIS.salao;
  }

  function trocarTela(nome) {
    estado.tela = nome;
    salvarEstado();
    var paineis = document.querySelectorAll("[data-painel]");
    for (var i = 0; i < paineis.length; i += 1) {
      paineis[i].hidden = paineis[i].getAttribute("data-painel") !== nome;
    }
    var links = document.querySelectorAll("[data-tela]");
    for (var j = 0; j < links.length; j += 1) {
      links[j].classList.toggle("active", links[j].getAttribute("data-tela") === nome);
    }
  }

  function aplicarPerfil(novoPerfil) {
    if (!PERFIS[novoPerfil]) {
      return;
    }
    estado.perfil = novoPerfil;
    salvarEstado();
    var p = cfgPerfil();
    $("marca-espaco").textContent = p.nome;
    $("lbl-prof-agenda").textContent = p.rotuloProf;
    $("col-prof").textContent = p.rotuloProf;
    $("wrap-ag-sala").hidden = !p.mostraSala;
    $("col-sala").hidden = !p.mostraSala;
    $("dt-anamnese").hidden = !p.mostraAnamnese;
    $("dd-anamnese").hidden = !p.mostraAnamnese;
    $("ficha-corte").textContent = p.fichaCorte;
    $("ficha-formula").textContent = p.fichaFormula;
    $("dd-anamnese").textContent = p.fichaAnamnese;

    var botoes = document.querySelectorAll("[data-perfil]");
    for (var i = 0; i < botoes.length; i += 1) {
      var ativo = botoes[i].getAttribute("data-perfil") === novoPerfil;
      botoes[i].classList.toggle("active", ativo);
      botoes[i].classList.toggle("btn-dark", ativo);
      botoes[i].classList.toggle("btn-outline-dark", !ativo);
      botoes[i].setAttribute("aria-pressed", ativo ? "true" : "false");
    }

    var selProf = $("ag-prof");
    limpar(selProf);
    p.profs.forEach(function (nome) {
      var opt = document.createElement("option");
      opt.value = nome;
      opt.textContent = nome;
      selProf.appendChild(opt);
    });

    var selSrv = $("ag-servico");
    limpar(selSrv);
    p.servicos.forEach(function (s) {
      var opt = document.createElement("option");
      opt.value = s.nome;
      opt.textContent = s.nome + " (" + reais(s.precoCent) + ")";
      selSrv.appendChild(opt);
    });

    renderAgenda();
    renderGradeComanda();
    renderComanda();
    renderClubes();
    renderRetornos();
  }

  function renderAgenda() {
    var tbody = $("tabela-agenda");
    limpar(tbody);
    var p = cfgPerfil();
    var lista = estado.agendamentos.slice().sort(function (a, b) {
      return String(a.hora).localeCompare(String(b.hora));
    });
    $("ag-contagem").textContent = lista.length + (lista.length === 1 ? " horário" : " horários");
    lista.forEach(function (ag) {
      var tr = document.createElement("tr");
      tr.appendChild(el("td", "fw-bold bl-num", ag.hora));
      tr.appendChild(el("td", "", ag.cliente));
      tr.appendChild(el("td", "", ag.servico));
      tr.appendChild(el("td", "", ag.prof));
      if (p.mostraSala) {
        tr.appendChild(el("td", "", ag.sala || "—"));
      }
      var tdAcao = el("td", "text-end");
      var btn = el("button", "btn btn-sm btn-outline-primary", "Abrir comanda");
      btn.type = "button";
      btn.addEventListener("click", function () {
        $("cmd-cliente-nome").textContent = ag.cliente;
        trocarTela("comanda");
        toast("Comanda de " + ag.cliente + " aberta.");
      });
      tdAcao.appendChild(btn);
      tr.appendChild(tdAcao);
      tbody.appendChild(tr);
    });

    var ocupados = {};
    lista.forEach(function (ag) {
      ocupados[ag.hora] = true;
    });
    var todosHorarios = ["09:00", "10:00", "11:00", "14:00", "15:00", "16:00", "17:00"];
    var livres = todosHorarios.filter(function (h) { return !ocupados[h]; });
    $("radar-horarios").textContent = livres.length
      ? "Horários livres hoje na agenda: " + livres.join(", ") + "."
      : "Agenda lotada hoje — sem cadeira vazia!";
  }

  function renderGradeComanda() {
    var grade = $("grade-servicos-cmd");
    limpar(grade);
    var p = cfgPerfil();
    p.servicos.forEach(function (s) {
      var btn = el("button", "bl-item-btn");
      btn.type = "button";
      btn.setAttribute("data-add-servico", s.id);
      btn.appendChild(el("span", "bl-item-nome", s.nome));
      btn.appendChild(el("span", "bl-item-meta", p.rotuloProf + ": " + s.prof + " · Comissão " + s.pctComissao + "%"));
      btn.appendChild(el("span", "bl-item-preco bl-num", reais(s.precoCent)));
      btn.addEventListener("click", function () {
        estado.comanda.push({
          id: estado.proxItemId++,
          nome: s.nome,
          tipo: "servico",
          prof: s.prof,
          cobradoCent: s.precoCent,
          baseComissaoCent: s.precoCent,
          insumoCent: s.insumoCent,
          pct: s.pctComissao,
          viaClube: false
        });
        salvarEstado();
        renderComanda();
        toast(s.nome + " adicionado com " + s.prof + ".");
      });
      grade.appendChild(btn);
    });
  }

  function calcularComissaoCentavos(item) {
    var base = item.baseComissaoCent;
    if (estado.descTaxa && !item.viaClube) {
      var taxa = Math.floor((base * 349 + 5000) / 10000);
      base = Math.max(0, base - taxa);
    }
    if (estado.descInsumo && item.insumoCent > 0) {
      base = Math.max(0, base - item.insumoCent);
    }
    return {
      liquida: base,
      comissao: Math.floor((base * item.pct + 50) / 100)
    };
  }

  function renderComanda() {
    var ul = $("lista-comanda");
    limpar(ul);
    var totalCobrado = 0;
    var totalServicos = 0;
    var totalRevenda = 0;
    var porProf = {};

    if (!estado.comanda.length) {
      ul.appendChild(el("li", "bl-vazio", "Nenhum item na comanda."));
    } else {
      estado.comanda.forEach(function (it) {
        totalCobrado += it.cobradoCent;
        if (it.tipo === "revenda") {
          totalRevenda += it.cobradoCent;
        } else {
          totalServicos += it.cobradoCent;
        }
        var calc = calcularComissaoCentavos(it);
        if (!porProf[it.prof]) {
          porProf[it.prof] = { qtd: 0, liquida: 0, comissao: 0 };
        }
        porProf[it.prof].qtd += 1;
        porProf[it.prof].liquida += calc.liquida;
        porProf[it.prof].comissao += calc.comissao;

        var li = el("li", "bl-item-linha");
        var info = el("div");
        info.appendChild(el("strong", "", it.nome + (it.viaClube ? " (Clube/Pacote)" : "")));
        info.appendChild(el("span", "bl-item-det", (it.tipo === "revenda" ? "Revenda" : "Serviço") + " · " + it.prof + " · Comissão " + reais(calc.comissao)));
        li.appendChild(info);
        li.appendChild(el("strong", "bl-num", reais(it.cobradoCent)));
        var btnRem = el("button", "btn btn-sm btn-outline-danger py-0 px-2", "×");
        btnRem.type = "button";
        btnRem.setAttribute("aria-label", "Remover " + it.nome);
        btnRem.addEventListener("click", function () {
          estado.comanda = estado.comanda.filter(function (x) { return x.id !== it.id; });
          salvarEstado();
          renderComanda();
        });
        li.appendChild(btnRem);
        ul.appendChild(li);
      });
    }

    $("cmd-total").textContent = reais(totalCobrado);
    $("cmd-qtd").textContent = String(estado.comanda.length);
    $("resumo-cmd-separacao").textContent = "Serviços: " + reais(totalServicos) + " · Revenda separada: " + reais(totalRevenda);

    var tbody = $("tabela-comissoes");
    limpar(tbody);
    var nomesProf = Object.keys(porProf);
    if (!nomesProf.length) {
      var trV = document.createElement("tr");
      var tdV = el("td", "text-muted text-center", "Adicione itens na comanda acima para ver o extrato de comissões.");
      tdV.colSpan = 4;
      trV.appendChild(tdV);
      tbody.appendChild(trV);
    } else {
      nomesProf.forEach(function (nome) {
        var r = porProf[nome];
        var tr = document.createElement("tr");
        tr.appendChild(el("td", "fw-semibold", nome));
        tr.appendChild(el("td", "", r.qtd + (r.qtd === 1 ? " item" : " itens")));
        tr.appendChild(el("td", "text-end bl-num", reais(r.liquida)));
        tr.appendChild(el("td", "text-end fw-bold bl-num", reais(r.comissao)));
        tbody.appendChild(tr);
      });
    }
  }

  function renderClubes() {
    var grade = $("grade-clubes");
    limpar(grade);
    estado.clubes.forEach(function (cl) {
      var col = el("div", "col-md-6");
      var card = el("div", "bl-card h-100 d-flex flex-column gap-2");
      var topo = el("div", "d-flex justify-content-between align-items-start gap-2");
      topo.appendChild(el("h2", "h6 fw-bold mb-0", cl.nome));
      topo.appendChild(el("span", "badge text-bg-success", cl.situacao));
      card.appendChild(topo);
      card.appendChild(el("p", "small mb-0", "Cliente: " + cl.cliente + " · " + cl.tipo));
      card.appendChild(el("p", "mb-0 fw-bold bl-num", "Saldo: " + cl.usadas + "/" + cl.total + " realizadas (restam " + Math.max(0, cl.total - cl.usadas) + ")"));
      card.appendChild(el("p", "small text-secondary mb-1", "Rateio de comissão por uso: " + reais(cl.rateioCent) + " (" + cl.pct + "% para " + cl.profPadrao + ")"));
      var btn = el("button", "btn btn-sm btn-primary fw-semibold mt-auto", "Dar baixa em 1 sessão na comanda");
      btn.type = "button";
      btn.disabled = cl.usadas >= cl.total;
      btn.addEventListener("click", function () {
        if (cl.usadas >= cl.total) {
          return;
        }
        cl.usadas += 1;
        estado.comanda.push({
          id: estado.proxItemId++,
          nome: cl.nome + " (" + cl.usadas + "/" + cl.total + ")",
          tipo: "servico",
          prof: cl.profPadrao,
          cobradoCent: 0,
          baseComissaoCent: cl.rateioCent,
          insumoCent: 0,
          pct: cl.pct,
          viaClube: true
        });
        salvarEstado();
        renderClubes();
        renderComanda();
        toast("1 sessão baixada (" + cl.usadas + "/" + cl.total + ") — R$ 0,00 no caixa e rateio lançado.");
      });
      card.appendChild(btn);
      col.appendChild(card);
      grade.appendChild(col);
    });
  }

  function renderRetornos() {
    var ul = $("lista-retornos");
    limpar(ul);
    estado.retornos.forEach(function (r) {
      var li = el("li", "list-group-item d-flex justify-content-between align-items-center px-0");
      var esq = el("div");
      esq.appendChild(el("strong", "", r.cliente));
      esq.appendChild(el("div", "text-secondary", r.servico + " · último há " + r.dias + " dias (prazo " + r.prazo + "d)"));
      li.appendChild(esq);
      li.appendChild(el("span", "badge text-bg-warning text-dark", r.situacao));
      ul.appendChild(li);
    });
  }

  function atualizarTour() {
    var conv = $("tour-convite");
    var ativo = $("tour-ativo");
    if (estado.tourPasso >= 0 && estado.tourPasso < PASSOS_TOUR.length) {
      var passo = PASSOS_TOUR[estado.tourPasso];
      conv.hidden = true;
      ativo.hidden = false;
      $("tour-passo").textContent = "Passo " + (estado.tourPasso + 1) + " de " + PASSOS_TOUR.length;
      $("tour-titulo").textContent = passo.titulo;
      $("tour-texto").textContent = passo.texto;
      $("tour-anterior").disabled = estado.tourPasso === 0;
      var ultimo = estado.tourPasso === PASSOS_TOUR.length - 1;
      $("tour-proximo").hidden = ultimo;
      $("tour-assinar").hidden = !ultimo;
      trocarTela(passo.tela);
    } else {
      ativo.hidden = true;
      conv.hidden = Boolean(estado.tourVisto);
    }
  }

  function gerarRecibo() {
    var p = cfgPerfil();
    var linhas = [
      p.nome.toUpperCase(),
      "RECIBO DE COMANDA (NÃO É DOCUMENTO FISCAL)",
      "----------------------------------------",
      "Cliente: " + $("cmd-cliente-nome").textContent,
      "----------------------------------------"
    ];
    var totSrv = 0;
    var totRev = 0;
    estado.comanda.forEach(function (it) {
      linhas.push((it.tipo === "revenda" ? "[REVENDA] " : "[SERVIÇO] ") + it.nome);
      linhas.push("  Prof.: " + it.prof + "  Valor: " + reais(it.cobradoCent) + (it.viaClube ? " (Clube/Pacote)" : ""));
      if (it.tipo === "revenda") {
        totRev += it.cobradoCent;
      } else {
        totSrv += it.cobradoCent;
      }
    });
    linhas.push("----------------------------------------");
    linhas.push("Subtotal Serviços: " + reais(totSrv));
    linhas.push("Subtotal Revenda:  " + reais(totRev));
    linhas.push("TOTAL PAGO:        " + reais(totSrv + totRev));
    linhas.push("----------------------------------------");
    linhas.push("Eventual NFS-e de serviço: emissor nacional gratuito.");
    return linhas.join("\n");
  }

  function ligarEventos() {
    var toggle = $("navbar-toggler");
    var navLinha = $("navbar-linha");
    if (toggle && navLinha) {
      toggle.addEventListener("click", function () {
        var ab = navLinha.classList.toggle("show");
        toggle.setAttribute("aria-expanded", ab ? "true" : "false");
      });
    }

    var btnsTela = document.querySelectorAll("[data-tela]");
    for (var i = 0; i < btnsTela.length; i += 1) {
      btnsTela[i].addEventListener("click", function (ev) {
        trocarTela(ev.currentTarget.getAttribute("data-tela"));
        if (navLinha) {
          navLinha.classList.remove("show");
        }
      });
    }

    var btnsPerfil = document.querySelectorAll("[data-perfil]");
    for (var j = 0; j < btnsPerfil.length; j += 1) {
      btnsPerfil[j].addEventListener("click", function (ev) {
        aplicarPerfil(ev.currentTarget.getAttribute("data-perfil"));
        toast("Perfil alterado para " + cfgPerfil().nome + ".");
      });
    }

    $("form-agenda").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var erroEl = $("ag-erro");
      erroEl.hidden = true;
      var cliente = String($("ag-cliente").value || "").trim();
      var prof = $("ag-prof").value;
      var servico = $("ag-servico").value;
      var sala = cfgPerfil().mostraSala ? $("ag-sala").value : "";
      var hora = $("ag-hora").value;
      if (!cliente) {
        erroEl.textContent = "Informe o nome do cliente.";
        erroEl.hidden = false;
        return;
      }
      var conflito = estado.agendamentos.filter(function (ag) {
        return ag.hora === hora && (ag.prof === prof || (sala && ag.sala === sala));
      })[0];
      if (conflito) {
        erroEl.textContent = conflito.prof === prof
          ? "Conflito bloqueado: " + prof + " já tem atendimento às " + hora + "."
          : "Conflito bloqueado: " + sala + " já está ocupada às " + hora + ".";
        erroEl.hidden = false;
        return;
      }
      estado.agendamentos.push({
        id: estado.proxAgId++,
        hora: hora,
        cliente: cliente,
        servico: servico,
        prof: prof,
        sala: sala
      });
      salvarEstado();
      renderAgenda();
      toast("Agendado: " + cliente + " às " + hora + " com " + prof + ".");
    });

    $("btn-encaixe-rapido").addEventListener("click", function () {
      var p = cfgPerfil();
      estado.agendamentos.push({
        id: estado.proxAgId++,
        hora: "Encaixe",
        cliente: "Cliente Ordem de Chegada",
        servico: p.servicos[0].nome,
        prof: p.profs[0],
        sala: ""
      });
      salvarEstado();
      renderAgenda();
      toast("Encaixe por ordem de chegada adicionado.");
    });

    $("btn-usar-clube-cmd").addEventListener("click", function () {
      var cl = estado.clubes[0];
      if (!cl || cl.usadas >= cl.total) {
        toast("Sem créditos restantes no Clube desta demo.");
        return;
      }
      cl.usadas += 1;
      estado.comanda.push({
        id: estado.proxItemId++,
        nome: cl.nome + " (" + cl.usadas + "/" + cl.total + ")",
        tipo: "servico",
        prof: cl.profPadrao,
        cobradoCent: 0,
        baseComissaoCent: cl.rateioCent,
        insumoCent: 0,
        pct: cl.pct,
        viaClube: true
      });
      salvarEstado();
      renderClubes();
      renderComanda();
      toast("Crédito do Clube baixado (" + cl.usadas + "/" + cl.total + ") com rateio para " + cl.profPadrao + ".");
    });

    $("btn-add-revenda-cmd").addEventListener("click", function () {
      var rev = cfgPerfil().revenda;
      estado.comanda.push({
        id: estado.proxItemId++,
        nome: rev.nome,
        tipo: "revenda",
        prof: rev.prof,
        cobradoCent: rev.precoCent,
        baseComissaoCent: rev.precoCent,
        insumoCent: 0,
        pct: rev.pctComissao,
        viaClube: false
      });
      salvarEstado();
      renderComanda();
      toast("Revenda separada adicionada: " + rev.nome + ".");
    });

    $("chk-desc-taxa").checked = Boolean(estado.descTaxa);
    $("chk-desc-insumo").checked = Boolean(estado.descInsumo);
    $("chk-desc-taxa").addEventListener("change", function (ev) {
      estado.descTaxa = ev.target.checked;
      salvarEstado();
      renderComanda();
    });
    $("chk-desc-insumo").addEventListener("change", function (ev) {
      estado.descInsumo = ev.target.checked;
      salvarEstado();
      renderComanda();
    });

    $("btn-limpar-cmd").addEventListener("click", function () {
      estado.comanda = [];
      salvarEstado();
      renderComanda();
    });

    $("btn-fechar-cmd").addEventListener("click", function () {
      if (!estado.comanda.length) {
        toast("Adicione pelo menos 1 item antes de fechar a comanda.");
        return;
      }
      $("texto-recibo").textContent = gerarRecibo();
      $("modal-recibo").hidden = false;
    });

    $("btn-fechar-recibo").addEventListener("click", function () {
      $("modal-recibo").hidden = true;
    });

    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && !$("modal-recibo").hidden) {
        $("modal-recibo").hidden = true;
      }
    });

    $("btn-ver-tour").addEventListener("click", function () {
      estado.tourPasso = 0;
      estado.tourVisto = true;
      salvarEstado();
      atualizarTour();
    });
    $("tour-iniciar").addEventListener("click", function () {
      estado.tourPasso = 0;
      estado.tourVisto = true;
      salvarEstado();
      atualizarTour();
    });
    $("tour-pular").addEventListener("click", function () {
      estado.tourPasso = -1;
      estado.tourVisto = true;
      salvarEstado();
      atualizarTour();
    });
    $("tour-anterior").addEventListener("click", function () {
      if (estado.tourPasso > 0) {
        estado.tourPasso -= 1;
        salvarEstado();
        atualizarTour();
      }
    });
    $("tour-proximo").addEventListener("click", function () {
      if (estado.tourPasso < PASSOS_TOUR.length - 1) {
        estado.tourPasso += 1;
        salvarEstado();
        atualizarTour();
      }
    });
    $("tour-fechar").addEventListener("click", function () {
      estado.tourPasso = -1;
      estado.tourVisto = true;
      salvarEstado();
      atualizarTour();
    });

    $("btn-reiniciar").addEventListener("click", function () {
      estado = estadoInicial();
      salvarEstado();
      aplicarPerfil(estado.perfil);
      trocarTela("agenda");
      atualizarTour();
      toast("Demonstração reiniciada.");
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    ligarEventos();
    aplicarPerfil(estado.perfil);
    trocarTela(estado.tela || "agenda");
    atualizarTour();
  });
})();
