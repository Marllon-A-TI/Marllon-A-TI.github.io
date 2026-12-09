/* Demonstração do Fluxo Banho & Tosa (edição enxuta). Dados fictícios, só neste navegador (sessionStorage).
 * Mesmo comportamento do ERP: agenda Agendado -> Em atendimento -> Pronto -> Entregue; "Enviar para o Caixa (PDV)"
 * cria UMA cobrança por atendimento (referência única); o caixa cobra pelo valor da agenda; nada é cobrado duas vezes.
 * Dinheiro sempre em centavos inteiros. Só createElement/textContent (CSP estrita, zero HTML montado em texto).
 */
(function () {
  "use strict";

  var CHAVE = "fluxo_demo_banho_tosa_v1";
  var SERVICOS = [
    ["banho", "Banho", 5500], ["tosa", "Tosa", 6000], ["banho_tosa", "Banho e Tosa", 8500],
    ["tosa_higienica", "Tosa Higiênica", 4500], ["hidratacao", "Hidratação", 7000], ["outro", "Outro serviço", 3000]
  ];
  var STATUS = ["agendado", "em_atendimento", "pronto", "entregue"];
  var ROTULO_STATUS = { agendado: "Agendado", em_atendimento: "Em atendimento", pronto: "Pronto", entregue: "Entregue", cancelado: "Cancelado" };
  var FORMAS = { pix: "Pix", dinheiro: "Dinheiro", debito: "Cartão de débito", credito: "Cartão de crédito" };
  var ITENS = [
    { id: "laco", nome: "Laço de pelúcia", preco: 600, foto: "laco-pelucia" },
    { id: "perfume", nome: "Perfume pet 60 ml", preco: 2490, foto: "perfume-pet-60ml" },
    { id: "shampoo", nome: "Shampoo neutro 500 ml", preco: 2990, foto: "shampoo-neutro-500ml" },
    { id: "bandana", nome: "Bandana pet", preco: 1200, foto: "bandana-pet" },
    { id: "escova", nome: "Escova rasqueadeira", preco: 3490, foto: "escova-rasqueadeira" },
    { id: "petisco", nome: "Petisco dental", preco: 890, foto: "petisco-dental-bastao" }
  ];
  /* Fotos de exemplo (assets/img/produtos/, mapa em fotos_produtos.js). Só nomes conhecidos, nunca URL livre. */
  var FOTO_SERVICO = {
    banho: "servico-banho", tosa: "servico-tosa", banho_tosa: "servico-banho-tosa",
    tosa_higienica: "servico-tosa-higienica", hidratacao: "servico-hidratacao"
  };

  function srcFoto(slug) {
    var m = (window.FLUXO_FOTOS_PRODUTOS || {}).fotos || {};
    return slug && Object.prototype.hasOwnProperty.call(m, slug) ? "../../assets/img/produtos/" + m[slug] : "";
  }
  var DIAS_SEMANA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

  var E = null; /* estado salvo */
  var ui = { tela: "agenda", dia: null, visao: "dia", tutorAberto: null, finalizando: false };
  var tour = { ativo: false, passo: 0 };

  function $(id) {
    return document.getElementById(id);
  }

  function h(tag, attrs, filhos) {
    var n = document.createElement(tag);
    var a = attrs || {};
    for (var k in a) {
      if (!Object.prototype.hasOwnProperty.call(a, k) || a[k] === null || a[k] === undefined) {
        continue;
      }
      if (k === "text") {
        n.textContent = a[k];
      } else if (k === "class") {
        n.className = a[k];
      } else {
        n.setAttribute(k, a[k]);
      }
    }
    var lista = filhos || [];
    for (var i = 0; i < lista.length; i += 1) {
      if (lista[i] === null || lista[i] === undefined) {
        continue;
      }
      n.appendChild(typeof lista[i] === "string" ? document.createTextNode(lista[i]) : lista[i]);
    }
    return n;
  }

  function limpar(n) {
    while (n.firstChild) {
      n.removeChild(n.firstChild);
    }
  }

  function moeda(c) {
    var neg = c < 0;
    var v = Math.abs(Math.round(c));
    var inteiro = String(Math.floor(v / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    var cent = String(v % 100);
    return (neg ? "- " : "") + "R$ " + inteiro + "," + (cent.length < 2 ? "0" + cent : cent);
  }

  /* "55", "55,5", "55,50" -> 5550 centavos; qualquer outra coisa -> null (nunca float). */
  function lerValor(txt) {
    var t = String(txt || "").trim().replace(/^R\$\s*/, "");
    var m = /^(\d{1,4})(?:,(\d{1,2}))?$/.exec(t);
    if (!m) {
      return null;
    }
    var cent = m[2] ? (m[2].length === 1 ? m[2] + "0" : m[2]) : "00";
    var v = parseInt(m[1], 10) * 100 + parseInt(cent, 10);
    return v > 0 && v <= 999999 ? v : null;
  }

  function hojeIso(desloc) {
    var d = new Date();
    var u = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) + (desloc || 0) * 86400000;
    return new Date(u).toISOString().slice(0, 10);
  }

  function somarDias(iso, n) {
    return new Date(Date.parse(iso + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
  }

  function diasEntre(a, b) {
    return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000);
  }

  function dataBr(iso) {
    var p = String(iso || "").split("-");
    return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : "-";
  }

  function diaSemana(iso) {
    return DIAS_SEMANA[new Date(Date.parse(iso + "T00:00:00Z")).getUTCDay()];
  }

  var temporizador = null;
  function avisar(texto) {
    var a = $("aviso-flutuante");
    a.textContent = texto;
    a.hidden = false;
    if (temporizador) {
      clearTimeout(temporizador);
    }
    temporizador = setTimeout(function () {
      a.hidden = true;
    }, 3400);
  }

  /* ------------------------------------------------------------------ dados de exemplo (fictícios) */
  function estadoInicial() {
    var pets = [
      { id: 1, tutor: 1, nome: "Thor", especie: "Cão", porte: "Grande", alergias: "", obs: "Tosa na máquina 4", intervalo: 14, ultimo: hojeIso(-15) },
      { id: 2, tutor: 1, nome: "Mel", especie: "Cão", porte: "Pequeno", alergias: "Shampoo com perfume", obs: "", intervalo: 21, ultimo: hojeIso(-20) },
      { id: 3, tutor: 2, nome: "Paçoca", especie: "Cão", porte: "Médio", alergias: "", obs: "Medroso com secador", intervalo: 30, ultimo: hojeIso(-33) },
      { id: 4, tutor: 3, nome: "Luna", especie: "Gato", porte: "Pequeno", alergias: "Não usar secador quente", obs: "", intervalo: 45, ultimo: hojeIso(-10) },
      { id: 5, tutor: 4, nome: "Bolinha", especie: "Cão", porte: "Mini", alergias: "", obs: "", intervalo: 14, ultimo: hojeIso(-13) },
      { id: 6, tutor: 4, nome: "Fred", especie: "Cão", porte: "Médio", alergias: "Pulgas: usar xampu próprio", obs: "", intervalo: 21, ultimo: hojeIso(-24) },
      { id: 7, tutor: 3, nome: "Pipoca", especie: "Cão", porte: "Pequeno", alergias: "", obs: "Gosta de laço", intervalo: 21, ultimo: hojeIso(-23) }
    ];
    return {
      versao: 1,
      tourVisto: false,
      proxId: 100,
      tutores: [
        { id: 1, nome: "Ana Souza", tel: "final 4321" },
        { id: 2, nome: "Carlos Lima", tel: "final 8812" },
        { id: 3, nome: "Júlia Rocha", tel: "final 1907" },
        { id: 4, nome: "Pedro Alves", tel: "final 5530" }
      ],
      pets: pets,
      agendamentos: [
        { id: 11, pet: 1, servico: "banho_tosa", valor: 8500, data: hojeIso(0), hora: "08:30", prof: "Bia", dur: 90, obs: "", status: "pronto", cobranca: null },
        { id: 12, pet: 2, servico: "hidratacao", valor: 7000, data: hojeIso(0), hora: "10:00", prof: "Bia", dur: 60, obs: "Usar o xampu hipoalergênico", status: "em_atendimento", cobranca: null },
        { id: 13, pet: 3, servico: "tosa_higienica", valor: 4500, data: hojeIso(0), hora: "14:00", prof: "Rafa", dur: 60, obs: "", status: "agendado", cobranca: null },
        { id: 14, pet: 4, servico: "banho", valor: 5500, data: hojeIso(1), hora: "16:30", prof: "Bia", dur: 60, obs: "", status: "agendado", cobranca: null },
        { id: 15, pet: 5, servico: "banho", valor: 4000, data: hojeIso(2), hora: "09:00", prof: "Rafa", dur: 30, obs: "", status: "agendado", cobranca: null }
      ],
      prevendas: [],
      pedido: { itens: {}, prevendas: [] },
      vendas: [],
      avisados: [],
      tocando: ""
    };
  }

  function salvar() {
    try {
      sessionStorage.setItem(CHAVE, JSON.stringify(E));
    } catch (e) {
      /* navegador sem sessionStorage: a demo continua, só não lembra ao recarregar */
    }
  }

  function carregar() {
    try {
      var bruto = sessionStorage.getItem(CHAVE);
      var obj = bruto ? JSON.parse(bruto) : null;
      if (obj && obj.versao === 1 && Array.isArray(obj.agendamentos)) {
        return obj;
      }
    } catch (e) {
      /* estado corrompido: recomeça */
    }
    return estadoInicial();
  }

  function pet(id) {
    for (var i = 0; i < E.pets.length; i += 1) {
      if (E.pets[i].id === id) {
        return E.pets[i];
      }
    }
    return null;
  }

  function tutor(id) {
    for (var i = 0; i < E.tutores.length; i += 1) {
      if (E.tutores[i].id === id) {
        return E.tutores[i];
      }
    }
    return null;
  }

  function agendamento(id) {
    for (var i = 0; i < E.agendamentos.length; i += 1) {
      if (E.agendamentos[i].id === id) {
        return E.agendamentos[i];
      }
    }
    return null;
  }

  function prevenda(id) {
    for (var i = 0; i < E.prevendas.length; i += 1) {
      if (E.prevendas[i].id === id) {
        return E.prevendas[i];
      }
    }
    return null;
  }

  function nomeServico(cod) {
    for (var i = 0; i < SERVICOS.length; i += 1) {
      if (SERVICOS[i][0] === cod) {
        return SERVICOS[i][1];
      }
    }
    return cod;
  }

  function novoId() {
    E.proxId += 1;
    return E.proxId;
  }

  /* ------------------------------------------------------------------ navegação */
  function mostrarTela(nome) {
    ui.tela = nome;
    var paineis = document.querySelectorAll("[data-painel]");
    for (var i = 0; i < paineis.length; i += 1) {
      paineis[i].hidden = paineis[i].getAttribute("data-painel") !== nome;
    }
    var links = document.querySelectorAll("[data-tela]");
    for (var j = 0; j < links.length; j += 1) {
      links[j].classList.toggle("active", links[j].getAttribute("data-tela") === nome);
    }
    $("navbar-linha").classList.remove("show");
    $("navbar-toggler").setAttribute("aria-expanded", "false");
    if (window.history && window.history.replaceState) {
      window.history.replaceState(null, "", "#" + nome);
    }
    renderizar();
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    if (tour.ativo) {
      destacar(true);
    }
  }

  /* ------------------------------------------------------------------ agenda */
  function situacaoCobranca(ag) {
    if (!ag.cobranca) {
      return { codigo: "nao_enviado", rotulo: "" };
    }
    var pv = prevenda(ag.cobranca);
    if (pv && pv.venda) {
      return { codigo: "pago", rotulo: "Pago (Venda #" + pv.venda + ")" };
    }
    return { codigo: "no_caixa", rotulo: "No caixa, aguardando pagamento" };
  }

  function cartaoAgenda(ag) {
    var p = pet(ag.pet) || { nome: "?", tutor: 0, alergias: "" };
    var t = tutor(p.tutor) || { nome: "" };
    var cob = situacaoCobranca(ag);
    var idx = STATUS.indexOf(ag.status);
    var proximo = idx >= 0 && idx < STATUS.length - 1 ? STATUS[idx + 1] : null;
    var acoes = h("div", { class: "d-flex flex-wrap gap-1 mt-2" });
    if (proximo) {
      var bAvancar = h("button", { type: "button", class: "btn btn-sm btn-primary", "data-avancar": String(ag.id), text: ROTULO_STATUS[proximo] });
      bAvancar.addEventListener("click", function () {
        avancar(ag.id);
      });
      acoes.appendChild(bAvancar);
    }
    if (ag.status !== "cancelado" && cob.codigo === "nao_enviado") {
      var bEnviar = h("button", { type: "button", class: "btn btn-sm btn-success", "data-enviar": String(ag.id), text: "Enviar para o Caixa (PDV)" });
      bEnviar.addEventListener("click", function () {
        enviarCaixa(ag.id);
      });
      acoes.appendChild(bEnviar);
    } else if (cob.codigo === "no_caixa") {
      var bCobrar = h("button", { type: "button", class: "btn btn-sm btn-outline-success", "data-cobrar": String(ag.id), text: "Cobrar no caixa" });
      bCobrar.addEventListener("click", function () {
        adicionarPrevenda(ag.cobranca);
        mostrarTela("pdv");
      });
      acoes.appendChild(bCobrar);
    }
    if (ag.status !== "cancelado" && ag.status !== "entregue" && cob.codigo !== "pago") {
      var bCancelar = h("button", { type: "button", class: "btn btn-sm btn-outline-danger", text: "Cancelar" });
      bCancelar.addEventListener("click", function () {
        cancelar(ag.id);
      });
      acoes.appendChild(bCancelar);
    }
    return h("article", { class: "card shadow-sm mb-2 agenda-cartao agenda-status-" + ag.status, "data-agendamento": String(ag.id) }, [
      h("div", { class: "card-body p-2" }, [
        h("div", { class: "d-flex justify-content-between gap-2" }, [
          h("div", { class: "fw-semibold", text: ag.hora + " · " + p.nome }),
          h("span", { class: "badge agenda-badge-" + ag.status, text: ROTULO_STATUS[ag.status] })
        ]),
        h("div", { class: "small" }, [nomeServico(ag.servico) + " · ", h("span", { class: "text-money", text: moeda(ag.valor) }), ag.prof ? " · " + ag.prof : ""]),
        h("div", { class: "small text-muted", text: t.nome + (ag.obs ? " · " + ag.obs : "") }),
        p.alergias ? h("div", { class: "small text-danger fw-semibold", text: "Alergias/restrições: " + p.alergias }) : null,
        cob.rotulo ? h("div", { class: "small mt-1 fw-semibold " + (cob.codigo === "pago" ? "text-success" : "text-primary"), text: cob.rotulo }) : null,
        acoes
      ])
    ]);
  }

  function renderizarAgenda() {
    var alvo = $("agenda-dias");
    limpar(alvo);
    var dias = ui.visao === "semana" ? 7 : 1;
    var total = 0;
    var caixa = h("div", { class: ui.visao === "semana" ? "agenda-semana" : "" });
    for (var d = 0; d < dias; d += 1) {
      var iso = somarDias(ui.dia, d);
      var doDia = E.agendamentos.filter(function (a) {
        return a.data === iso;
      }).sort(function (a, b) {
        return a.hora < b.hora ? -1 : 1;
      });
      total += doDia.length;
      var sec = h("section", { class: "agenda-dia" + (iso === hojeIso(0) ? " agenda-dia-hoje" : ""), "aria-label": diaSemana(iso) + " " + dataBr(iso).slice(0, 5) });
      if (ui.visao === "semana") {
        sec.appendChild(h("h2", { class: "h6 agenda-dia-titulo", text: diaSemana(iso) + " " + dataBr(iso).slice(0, 5) }));
      }
      if (!doDia.length) {
        sec.appendChild(h("p", { class: "small text-muted agenda-vazio", text: ui.visao === "semana" ? "Livre" : "Nenhum atendimento neste dia." }));
      }
      for (var i = 0; i < doDia.length; i += 1) {
        sec.appendChild(cartaoAgenda(doDia[i]));
      }
      caixa.appendChild(sec);
    }
    alvo.appendChild(caixa);
    var titulo = ui.visao === "semana"
      ? "Semana de " + dataBr(ui.dia).slice(0, 5) + " a " + dataBr(somarDias(ui.dia, 6))
      : diaSemana(ui.dia) + ", " + dataBr(ui.dia);
    $("agenda-subtitulo").textContent = titulo + " · " + total + " atendimento" + (total === 1 ? "" : "s");
    $("agenda-visao-dia").className = "btn " + (ui.visao === "dia" ? "btn-primary" : "btn-outline-primary");
    $("agenda-visao-semana").className = "btn " + (ui.visao === "semana" ? "btn-primary" : "btn-outline-primary");
  }

  function preencherFormAgenda() {
    var sel = $("ag-pet");
    var atual = sel.value;
    limpar(sel);
    sel.appendChild(h("option", { value: "", text: "Escolha…" }));
    for (var i = 0; i < E.pets.length; i += 1) {
      var p = E.pets[i];
      sel.appendChild(h("option", { value: String(p.id), text: p.nome + " (" + ((tutor(p.tutor) || {}).nome || "") + ")" }));
    }
    sel.value = atual;
    mostrarAlergiaForm();
  }

  function mostrarAlergiaForm() {
    var p = pet(parseInt($("ag-pet").value, 10));
    var aviso = $("ag-alergia");
    aviso.hidden = !(p && p.alergias);
    aviso.textContent = p && p.alergias ? "Atenção, alergia: " + p.alergias : "";
  }

  function agendar(ev) {
    ev.preventDefault();
    var erro = $("ag-erro");
    erro.hidden = true;
    var petId = parseInt($("ag-pet").value, 10);
    var valor = lerValor($("ag-valor").value);
    var data = $("ag-data").value;
    var hora = $("ag-hora").value;
    var msg = "";
    if (!pet(petId)) {
      msg = "Escolha o pet.";
    } else if (valor === null) {
      msg = "Valor inválido. Use, por exemplo, 55,00.";
    } else if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || !/^\d{2}:\d{2}$/.test(hora)) {
      msg = "Confira a data e o horário.";
    }
    if (msg) {
      erro.textContent = msg;
      erro.hidden = false;
      return;
    }
    E.agendamentos.push({
      id: novoId(), pet: petId, servico: $("ag-servico").value, valor: valor, data: data, hora: hora,
      prof: $("ag-prof").value.trim().slice(0, 60), dur: parseInt($("ag-dur").value, 10) || 60,
      obs: $("ag-obs").value.trim().slice(0, 300), status: "agendado", cobranca: null
    });
    ui.dia = data;
    salvar();
    $("ag-obs").value = "";
    avisar("Agendado: " + pet(petId).nome + " às " + hora + ".");
    renderizar();
  }

  function avancar(id) {
    var ag = agendamento(id);
    var idx = ag ? STATUS.indexOf(ag.status) : -1;
    if (idx < 0 || idx >= STATUS.length - 1) {
      return;
    }
    ag.status = STATUS[idx + 1];
    if (ag.status === "entregue") {
      var p = pet(ag.pet);
      if (p) {
        p.ultimo = ag.data;
      }
      mostrarCtaPosAtendimento();
    }
    salvar();
    avisar(pet(ag.pet).nome + ": " + ROTULO_STATUS[ag.status] + ".");
    renderizar();
  }

  /* Anti-duplicidade: UMA cobrança por atendimento (referência "agendamento:<id>"), igual à trava única do ERP. */
  function enviarCaixa(id) {
    var ag = agendamento(id);
    if (!ag || ag.status === "cancelado") {
      return;
    }
    var ref = "agendamento:" + ag.id;
    for (var i = 0; i < E.prevendas.length; i += 1) {
      if (E.prevendas[i].ref === ref) {
        avisar(E.prevendas[i].venda ? "Este atendimento já foi pago. Nada foi cobrado de novo."
          : "Este atendimento já está no caixa. Não dá para cobrar duas vezes.");
        renderizar();
        return;
      }
    }
    var pv = { id: novoId(), ref: ref, ag: ag.id, descricao: nomeServico(ag.servico) + " · " + pet(ag.pet).nome, servico: ag.servico, valor: ag.valor, venda: null };
    E.prevendas.push(pv);
    ag.cobranca = pv.id;
    salvar();
    avisar("Enviado ao caixa: " + pv.descricao + " (" + moeda(pv.valor) + ").");
    renderizar();
  }

  function cancelar(id) {
    var ag = agendamento(id);
    if (!ag || situacaoCobranca(ag).codigo === "pago") {
      return;
    }
    if (ag.cobranca) {
      E.prevendas = E.prevendas.filter(function (pv) {
        return pv.id !== ag.cobranca;
      });
      E.pedido.prevendas = E.pedido.prevendas.filter(function (x) {
        return x !== ag.cobranca;
      });
      ag.cobranca = null;
    }
    ag.status = "cancelado";
    salvar();
    avisar("Atendimento cancelado. Saiu do caixa, se estava lá.");
    renderizar();
  }

  /* ------------------------------------------------------------------ tutores & pets */
  function renderizarTutores() {
    var termo = $("tutores-busca").value.trim().toLowerCase();
    var lista = $("lista-tutores");
    limpar(lista);
    var achados = 0;
    for (var i = 0; i < E.tutores.length; i += 1) {
      var t = E.tutores[i];
      var pets = E.pets.filter(function (p) {
        return p.tutor === t.id;
      });
      var texto = (t.nome + " " + t.tel + " " + pets.map(function (p) {
        return p.nome;
      }).join(" ")).toLowerCase();
      if (termo && texto.indexOf(termo) < 0) {
        continue;
      }
      achados += 1;
      var botao = h("button", { type: "button", class: "list-group-item list-group-item-action d-flex justify-content-between gap-2", "data-tutor": String(t.id) }, [
        h("span", {}, [h("strong", { text: t.nome }), h("span", { class: "small text-muted d-block", text: pets.map(function (p) {
          return p.nome + (p.alergias ? " (alergia)" : "");
        }).join(", ") })]),
        h("span", { class: "small text-muted", text: "Tel. " + t.tel })
      ]);
      botao.addEventListener("click", abrirFicha.bind(null, t.id));
      lista.appendChild(botao);
    }
    if (!achados) {
      lista.appendChild(h("li", { class: "list-group-item small text-muted", text: "Ninguém encontrado com esse nome ou telefone." }));
    }
    renderizarFicha();
  }

  function abrirFicha(id) {
    ui.tutorAberto = id;
    renderizarFicha();
    $("ficha-tutor").scrollIntoView({ block: "nearest", behavior: "instant" });
  }

  function renderizarFicha() {
    var t = tutor(ui.tutorAberto);
    $("ficha-tutor").hidden = !t;
    if (!t) {
      return;
    }
    $("ficha-titulo").textContent = t.nome + " · Tel. " + t.tel;
    var corpo = $("ficha-corpo");
    limpar(corpo);
    var pets = E.pets.filter(function (p) {
      return p.tutor === t.id;
    });
    for (var i = 0; i < pets.length; i += 1) {
      var p = pets[i];
      var bloco = h("div", { class: "border rounded p-2 mb-2" }, [
        h("div", { class: "fw-semibold", text: p.nome + " · " + p.especie + (p.porte ? " · " + p.porte : "") }),
        p.alergias ? h("div", { class: "alert alert-danger py-1 px-2 small mb-2", text: "Alergias/restrições: " + p.alergias }) : null,
        p.obs ? h("div", { class: "small text-muted", text: "Observações: " + p.obs }) : null,
        h("div", { class: "small", text: "Último banho: " + dataBr(p.ultimo) + " · costuma voltar a cada " + p.intervalo + " dias" })
      ]);
      corpo.appendChild(bloco);
    }
  }

  function agendarDaFicha() {
    var pets = E.pets.filter(function (p) {
      return p.tutor === ui.tutorAberto;
    });
    mostrarTela("agenda");
    if (pets.length) {
      $("ag-pet").value = String(pets[0].id);
      mostrarAlergiaForm();
    }
    $("ag-pet").focus();
  }

  function salvarTutor(ev) {
    ev.preventDefault();
    var erro = $("t-erro");
    var nome = $("t-nome").value.trim();
    var nomePet = $("p-nome").value.trim();
    var tel = $("t-tel").value.replace(/\D/g, "");
    if (nome.length < 2 || nomePet.length < 1) {
      erro.textContent = "Informe o nome do tutor e do pet.";
      erro.hidden = false;
      return;
    }
    erro.hidden = true;
    var t = { id: novoId(), nome: nome.slice(0, 120), tel: tel.length >= 4 ? "final " + tel.slice(-4) : "não informado" };
    E.tutores.push(t);
    E.pets.push({ id: novoId(), tutor: t.id, nome: nomePet.slice(0, 60), especie: $("p-especie").value, porte: "", alergias: $("p-alergias").value.trim().slice(0, 300), obs: "", intervalo: 21, ultimo: "" });
    salvar();
    $("form-tutor").reset();
    ui.tutorAberto = t.id;
    avisar("Tutor salvo: " + t.nome + ". O telefone aparece só pelo final.");
    renderizar();
  }

  /* ------------------------------------------------------------------ caixa (PDV) */
  function adicionarPrevenda(id) {
    var pv = prevenda(id);
    if (!pv || pv.venda) {
      avisar("Este serviço já foi pago.");
      return;
    }
    if (E.pedido.prevendas.indexOf(id) >= 0) {
      avisar("Este serviço já está no pedido.");
      return;
    }
    E.pedido.prevendas.push(id);
    salvar();
    renderizar();
  }

  function totalPedido() {
    var t = 0;
    for (var i = 0; i < E.pedido.prevendas.length; i += 1) {
      var pv = prevenda(E.pedido.prevendas[i]);
      t += pv ? pv.valor : 0;
    }
    for (var j = 0; j < ITENS.length; j += 1) {
      t += (E.pedido.itens[ITENS[j].id] || 0) * ITENS[j].preco;
    }
    return t;
  }

  function renderizarPdv() {
    var pendentes = E.prevendas.filter(function (pv) {
      return !pv.venda;
    });
    var lista = $("lista-pre-vendas");
    limpar(lista);
    if (!pendentes.length) {
      lista.appendChild(h("li", { class: "list-group-item small text-muted", text: "Nenhum serviço esperando. Na agenda, use \"Enviar para o Caixa (PDV)\"." }));
    }
    for (var i = 0; i < pendentes.length; i += 1) {
      var pv = pendentes[i];
      var noPedido = E.pedido.prevendas.indexOf(pv.id) >= 0;
      var b = h("button", { type: "button", class: "btn btn-sm " + (noPedido ? "btn-outline-secondary" : "btn-primary"), "data-prevenda": String(pv.id), text: noPedido ? "No pedido" : "Adicionar ao pedido" });
      if (noPedido) {
        b.disabled = true;
      }
      b.addEventListener("click", adicionarPrevenda.bind(null, pv.id));
      var fotoSrv = srcFoto(FOTO_SERVICO[pv.servico]);
      lista.appendChild(h("li", { class: "list-group-item d-flex flex-wrap justify-content-between align-items-center gap-2" }, [
        h("span", { class: "d-flex align-items-center gap-2" }, [
          fotoSrv ? h("img", { src: fotoSrv, alt: "", width: "40", height: "40", class: "bt-foto-servico" }) : null,
          h("span", {}, [pv.descricao + " · ", h("span", { class: "text-money fw-semibold", text: moeda(pv.valor) })])
        ]), b
      ]));
    }

    var grade = $("grade-itens");
    limpar(grade);
    for (var j = 0; j < ITENS.length; j += 1) {
      grade.appendChild(cartaoItem(ITENS[j]));
    }

    var pedido = $("lista-pedido");
    limpar(pedido);
    var vazio = true;
    for (var k = 0; k < E.pedido.prevendas.length; k += 1) {
      var p2 = prevenda(E.pedido.prevendas[k]);
      if (!p2) {
        continue;
      }
      vazio = false;
      pedido.appendChild(linhaPedido(p2.descricao, p2.valor, function (idRemover) {
        return function () {
          E.pedido.prevendas = E.pedido.prevendas.filter(function (x) {
            return x !== idRemover;
          });
          salvar();
          renderizar();
        };
      }(p2.id)));
    }
    for (var m = 0; m < ITENS.length; m += 1) {
      var qtd = E.pedido.itens[ITENS[m].id] || 0;
      if (qtd > 0) {
        vazio = false;
        pedido.appendChild(linhaPedido(qtd + " un " + ITENS[m].nome, qtd * ITENS[m].preco, ajustarItem.bind(null, ITENS[m].id, -qtd)));
      }
    }
    $("carrinho-vazio").hidden = !vazio;
    $("v-total").textContent = moeda(totalPedido());
    var hojeVendas = E.vendas.length;
    $("pdv-vendas-dia").textContent = hojeVendas ? hojeVendas + " venda" + (hojeVendas === 1 ? "" : "s") + " hoje nesta demonstração" : "";
  }

  function linhaPedido(texto, valor, remover) {
    var b = h("button", { type: "button", class: "btn btn-sm btn-outline-danger", "aria-label": "Tirar do pedido", text: "×" });
    b.addEventListener("click", remover);
    return h("li", { class: "list-group-item d-flex justify-content-between align-items-center gap-2 px-0" }, [
      h("span", { class: "item-nome small", text: texto }),
      h("span", { class: "d-flex align-items-center gap-2" }, [h("span", { class: "text-money small fw-semibold", text: moeda(valor) }), b])
    ]);
  }

  function cartaoItem(it) {
    var qtd = E.pedido.itens[it.id] || 0;
    var menos = h("button", { type: "button", class: "btn btn-outline-secondary btn-menos", "aria-label": "Diminuir", text: "−" });
    var campo = h("input", { type: "text", class: "form-control text-center pcard-qtd", "aria-label": "Quantidade de " + it.nome, readonly: "readonly" });
    campo.value = String(qtd);
    var mais = h("button", { type: "button", class: "btn btn-primary btn-mais", "aria-label": "Adicionar " + it.nome, "data-item": it.id, text: "+" });
    menos.addEventListener("click", ajustarItem.bind(null, it.id, -1));
    mais.addEventListener("click", ajustarItem.bind(null, it.id, 1));
    var foto = srcFoto(it.foto);
    return h("article", { class: "card shadow-sm pcard" + (qtd > 0 ? " no-pedido" : "") }, [
      foto ? h("div", { class: "pcard-topo" }, [h("img", { src: foto, alt: "", width: "64", height: "64", class: "pcard-foto" })]) : null,
      h("div", { class: "card-body p-2" }, [
        h("div", { class: "fw-semibold pcard-nome", text: it.nome }),
        h("div", { class: "fs-6 fw-bold text-primary text-money mt-1 pcard-preco" }, [moeda(it.preco) + " ", h("small", { class: "fw-normal text-muted", text: "/ UN" })])
      ]),
      h("div", { class: "card-footer bg-white p-2 border-top-0" }, [h("div", { class: "input-group input-group-sm" }, [menos, campo, mais])])
    ]);
  }

  function ajustarItem(id, delta) {
    var novo = Math.max(0, Math.min(99, (E.pedido.itens[id] || 0) + delta));
    if (novo) {
      E.pedido.itens[id] = novo;
    } else {
      delete E.pedido.itens[id];
    }
    salvar();
    renderizar();
  }

  function mostrarCtaPosAtendimento() {
    if (ui.ctaFechada || document.getElementById("demo-cta-pos-acao")) {
      return;
    }
    var main = document.querySelector("main");
    if (!main) {
      return;
    }
    var query = "?produto=banho_tosa";
    try {
      var bruto = window.sessionStorage.getItem("fluxo_utms_v1");
      if (bruto) {
        var utms = JSON.parse(bruto) || {};
        var chaves = ["utm_source", "utm_medium", "utm_campaign", "utm_content"];
        for (var i = 0; i < chaves.length; i += 1) {
          if (utms[chaves[i]]) {
            query += "&" + chaves[i] + "=" + encodeURIComponent(String(utms[chaves[i]]));
          }
        }
      }
    } catch (_e) {
      /* sessionStorage indisponível */
    }
    var barra = document.createElement("div");
    barra.id = "demo-cta-pos-acao";
    barra.className = "demo-cta-barra";
    barra.setAttribute("role", "region");
    barra.setAttribute("aria-label", "Próximo passo");

    var texto = document.createElement("span");
    var negrito = document.createElement("strong");
    negrito.textContent = "Pronto para usar na sua loja? ";
    texto.appendChild(negrito);
    texto.appendChild(document.createTextNode("Teste 24h grátis sem cartão no celular ou computador."));
    barra.appendChild(texto);

    var acoes = document.createElement("div");
    acoes.className = "demo-cta-acoes";

    var linkApp = document.createElement("a");
    linkApp.className = "btn btn-sm btn-success";
    linkApp.href = "../../app-banho-tosa/index.html";
    linkApp.textContent = "Abrir App Celular (24h grátis)";
    acoes.appendChild(linkApp);

    var linkAssinar = document.createElement("a");
    linkAssinar.className = "btn btn-sm btn-outline-success";
    linkAssinar.href = "../../assinar/index.html" + query;
    linkAssinar.textContent = "Assinar Banho & Tosa";
    acoes.appendChild(linkAssinar);

    var fechar = document.createElement("button");
    fechar.type = "button";
    fechar.className = "demo-cta-fechar";
    fechar.setAttribute("aria-label", "Fechar sugestão");
    fechar.textContent = "×";
    fechar.addEventListener("click", function () {
      ui.ctaFechada = true;
      if (barra.parentNode) {
        barra.parentNode.removeChild(barra);
      }
    });
    acoes.appendChild(fechar);
    barra.appendChild(acoes);

    main.insertBefore(barra, main.firstChild);
  }

  function finalizar() {
    var alerta = $("alerta-balcao");
    alerta.hidden = true;
    if (ui.finalizando) {
      return; /* duplo clique não vira duas vendas */
    }
    var total = totalPedido();
    if (total <= 0) {
      alerta.textContent = "O pedido está vazio.";
      alerta.hidden = false;
      return;
    }
    for (var i = 0; i < E.pedido.prevendas.length; i += 1) {
      var pv = prevenda(E.pedido.prevendas[i]);
      if (!pv || pv.venda) {
        alerta.textContent = "Um serviço deste pedido já foi pago. Tire-o do pedido.";
        alerta.hidden = false;
        return;
      }
    }
    ui.finalizando = true;
    var numero = E.vendas.length + 1;
    var forma = $("pdv-forma").value in FORMAS ? $("pdv-forma").value : "pix";
    for (var j = 0; j < E.pedido.prevendas.length; j += 1) {
      prevenda(E.pedido.prevendas[j]).venda = numero;
    }
    E.vendas.push({ numero: numero, total: total, forma: forma });
    E.pedido = { itens: {}, prevendas: [] };
    salvar();
    var aviso = $("aviso-venda");
    aviso.textContent = "Venda #" + numero + " concluída: " + moeda(total) + " no " + FORMAS[forma] + ".";
    aviso.hidden = false;
    mostrarCtaPosAtendimento();
    renderizar();
    ui.finalizando = false;
  }

  function atualizarBadge() {
    var n = E.prevendas.filter(function (pv) {
      return !pv.venda;
    }).length;
    var b = $("badge-caixa-pendente");
    b.textContent = String(n);
    b.hidden = n === 0;
  }

  /* ------------------------------------------------------------------ automações: lembrete de retorno */
  function temHorarioFuturo(petId) {
    var hoje = hojeIso(0);
    return E.agendamentos.some(function (a) {
      return a.pet === petId && a.data >= hoje && a.status !== "cancelado" && a.status !== "entregue";
    });
  }

  function renderizarLembretes() {
    var corpo = $("tabela-lembretes");
    limpar(corpo);
    var hoje = hojeIso(0);
    var lista = E.pets.filter(function (p) {
      return p.ultimo;
    }).map(function (p) {
      return { p: p, faltam: diasEntre(hoje, somarDias(p.ultimo, p.intervalo)) };
    }).sort(function (a, b) {
      return a.faltam - b.faltam;
    });
    for (var i = 0; i < lista.length; i += 1) {
      var p = lista[i].p;
      var faltam = lista[i].faltam;
      var situacao;
      var classe;
      if (temHorarioFuturo(p.id)) {
        situacao = "Já tem horário";
        classe = "text-bg-secondary";
      } else if (E.avisados.indexOf(p.id) >= 0) {
        situacao = "Recado preparado";
        classe = "text-bg-info";
      } else if (faltam <= 3) {
        situacao = faltam < 0 ? "Passou " + (-faltam) + " dia" + (faltam === -1 ? "" : "s") : "Na época";
        classe = "text-bg-warning";
      } else {
        situacao = "Em " + faltam + " dias";
        classe = "text-bg-light border";
      }
      var acao = null;
      if (!temHorarioFuturo(p.id) && faltam <= 3) {
        acao = h("button", { type: "button", class: "btn btn-sm btn-outline-primary", "data-lembrete": String(p.id), text: "Preparar recado" });
        acao.addEventListener("click", prepararRecado.bind(null, p.id));
      }
      corpo.appendChild(h("tr", {}, [
        h("td", { class: "fw-semibold", text: p.nome }),
        h("td", { text: (tutor(p.tutor) || {}).nome || "" }),
        h("td", { text: dataBr(p.ultimo) }),
        h("td", { text: "a cada " + p.intervalo + " dias" }),
        h("td", {}, [h("span", { class: "badge " + classe, text: situacao })]),
        h("td", {}, [acao])
      ]));
    }
  }

  function prepararRecado(petId) {
    var p = pet(petId);
    var t = tutor(p.tutor) || { nome: "" };
    if (E.avisados.indexOf(petId) < 0) {
      E.avisados.push(petId);
    }
    salvar();
    $("lembrete-mensagem").textContent = "Recado pronto para copiar: \"Oi, " + t.nome.split(" ")[0] + "! O " + p.nome +
      " já está na época do banho. Quer que eu reserve um horário esta semana?\" Você escolhe se e como mandar.";
    renderizar();
  }

  /* ------------------------------------------------------------------ rádio da loja */
  function anuncios() {
    var lista = [
      { id: "hidratacao", titulo: "Hidratação da semana", texto: "Pelo macio por mais tempo: pergunte no balcão pela hidratação da semana." },
      { id: "vacina", titulo: "Carteirinha de vacina", texto: "Lembrete: traga a carteirinha de vacina no próximo banho." }
    ];
    var hoje = hojeIso(0);
    E.agendamentos.forEach(function (a) {
      if (a.data === hoje && a.status === "pronto") {
        var p = pet(a.pet);
        lista.push({ id: "pronto-" + a.id, titulo: "Pronto para buscar: " + p.nome, texto: "O " + p.nome + " já está pronto e cheiroso, esperando no balcão." });
      }
    });
    return lista;
  }

  function renderizarRadio() {
    var ul = $("lista-anuncios");
    limpar(ul);
    var lista = anuncios();
    for (var i = 0; i < lista.length; i += 1) {
      var a = lista[i];
      var b = h("button", { type: "button", class: "btn btn-sm btn-primary", "data-anuncio": a.id, text: "Tocar agora" });
      b.addEventListener("click", function (an) {
        return function () {
          E.tocando = an.titulo;
          salvar();
          $("radio-detalhe").textContent = an.texto;
          renderizar();
          avisar("No som da loja: " + an.titulo + ".");
        };
      }(a));
      ul.appendChild(h("li", { class: "list-group-item d-flex flex-wrap justify-content-between align-items-center gap-2" }, [
        h("span", {}, [h("strong", { class: "d-block", text: a.titulo }), h("span", { class: "small text-muted", text: a.texto })]), b
      ]));
    }
    $("radio-tocando").textContent = E.tocando || "Playlist da loja";
  }

  /* ------------------------------------------------------------------ tour guiado (5 passos) */
  var CAPITULOS = ["Agenda", "Caixa", "Clientes de volta"];
  var PASSOS = [
    { cap: 0, tela: "agenda", alvo: "card-novo-agendamento", titulo: "1. Agende um banho", texto: "Escolha o pet: se ele tem alergia, o aviso aparece em vermelho na hora. O valor sugerido vem do serviço e você pode mudar." },
    { cap: 0, tela: "agenda", alvo: "agenda-dias", titulo: "2. Ande o atendimento", texto: "Cada cartão mostra o status com cor. Clique no botão azul para passar de Agendado para Em atendimento, Pronto e Entregue." },
    { cap: 1, tela: "agenda", alvo: "agenda-dias", titulo: "3. Envie ao caixa, uma vez só", texto: "\"Enviar para o Caixa (PDV)\" leva o valor da agenda ao caixa. Clicar de novo não cria outra cobrança." },
    { cap: 1, tela: "pdv", alvo: "pdv-pre-vendas", titulo: "4. Cobre no Pix ou no cartão", texto: "O serviço espera aqui. Adicione ao pedido, junte um laço ou perfume se quiser e clique em Finalizar e Receber." },
    { cap: 2, tela: "automacoes", alvo: "card-lembretes", titulo: "5. Chame o cliente de volta", texto: "O lembrete de retorno mostra quem está na época do banho, pelo costume de cada pet. O Rádio da Loja tem anúncios prontos.", final: true }
  ];

  function destacar(rolar) {
    var antigos = document.querySelectorAll(".tour-alvo");
    for (var i = 0; i < antigos.length; i += 1) {
      antigos[i].classList.remove("tour-alvo");
    }
    if (!tour.ativo) {
      return;
    }
    var alvo = $(PASSOS[tour.passo].alvo);
    if (alvo) {
      alvo.classList.add("tour-alvo");
      if (rolar) {
        alvo.scrollIntoView({ block: "start", behavior: "instant" });
      }
    }
  }

  function mostrarPasso(n) {
    tour.passo = Math.max(0, Math.min(PASSOS.length - 1, n));
    var p = PASSOS[tour.passo];
    $("tour-contador").textContent = "Passo " + (tour.passo + 1) + " de " + PASSOS.length;
    $("tour-capitulo").textContent = "Capítulo " + (p.cap + 1) + " de " + CAPITULOS.length + " · " + CAPITULOS[p.cap];
    $("tour-progresso").setAttribute("aria-valuenow", String(tour.passo + 1));
    $("tour-progresso-barra").style.width = Math.round(((tour.passo + 1) * 100) / PASSOS.length) + "%";
    $("tour-titulo").textContent = p.titulo;
    $("tour-texto").textContent = p.texto;
    $("tour-final").hidden = !p.final;
    $("tour-voltar").disabled = tour.passo === 0;
    $("tour-proximo").textContent = tour.passo === PASSOS.length - 1 ? "Concluir tour" : "Próximo";
    var pontos = document.querySelectorAll("#tour-pontos span");
    for (var i = 0; i < pontos.length; i += 1) {
      pontos[i].classList.toggle("ativo", i === tour.passo);
    }
    $("tour-balao").hidden = false;
    mostrarTela(p.tela);
  }

  function marcarTourVisto() {
    E.tourVisto = true;
    salvar();
    $("tour-convite").hidden = true;
  }

  function iniciarTour() {
    marcarTourVisto();
    tour.ativo = true;
    document.body.classList.add("tour-ativo");
    mostrarPasso(0);
    $("tour-proximo").focus();
  }

  function encerrarTour() {
    tour.ativo = false;
    destacar(false);
    document.body.classList.remove("tour-ativo");
    $("tour-balao").hidden = true;
  }

  /* ------------------------------------------------------------------ geral */
  function renderizar() {
    if (ui.tela === "agenda") {
      renderizarAgenda();
    } else if (ui.tela === "tutores") {
      renderizarTutores();
    } else if (ui.tela === "pdv") {
      renderizarPdv();
    } else if (ui.tela === "automacoes") {
      renderizarLembretes();
    } else if (ui.tela === "radio") {
      renderizarRadio();
    }
    preencherFormAgenda();
    atualizarBadge();
    if (tour.ativo) {
      destacar(false);
    }
  }

  function reiniciar() {
    try {
      sessionStorage.removeItem(CHAVE);
    } catch (e) {
      /* sem sessionStorage: só zera na memória */
    }
    E = estadoInicial();
    E.tourVisto = true;
    salvar();
    ui.dia = hojeIso(0);
    ui.visao = "dia";
    ui.tutorAberto = null;
    $("aviso-venda").hidden = true;
    $("radio-detalhe").textContent = "Música ambiente, volume baixo.";
    $("lembrete-mensagem").textContent = "Clique em \"Preparar recado\" para ver a mensagem pronta.";
    encerrarTour();
    mostrarTela("agenda");
    avisar("Demonstração reiniciada com os dados de exemplo.");
  }

  function ligar() {
    E = carregar();
    ui.dia = hojeIso(0);
    var sel = $("ag-servico");
    for (var i = 0; i < SERVICOS.length; i += 1) {
      sel.appendChild(h("option", { value: SERVICOS[i][0], text: SERVICOS[i][1] }));
    }
    sel.value = "banho";
    sel.addEventListener("change", function () {
      for (var j = 0; j < SERVICOS.length; j += 1) {
        if (SERVICOS[j][0] === sel.value) {
          $("ag-valor").value = moeda(SERVICOS[j][2]).replace("R$ ", "");
        }
      }
    });
    $("ag-data").value = ui.dia;
    $("ag-pet").addEventListener("change", mostrarAlergiaForm);
    $("form-agenda").addEventListener("submit", agendar);
    $("agenda-anterior").addEventListener("click", function () {
      ui.dia = somarDias(ui.dia, ui.visao === "semana" ? -7 : -1);
      renderizar();
    });
    $("agenda-seguinte").addEventListener("click", function () {
      ui.dia = somarDias(ui.dia, ui.visao === "semana" ? 7 : 1);
      renderizar();
    });
    $("agenda-hoje").addEventListener("click", function () {
      ui.dia = hojeIso(0);
      renderizar();
    });
    $("agenda-visao-dia").addEventListener("click", function () {
      ui.visao = "dia";
      renderizar();
    });
    $("agenda-visao-semana").addEventListener("click", function () {
      ui.visao = "semana";
      renderizar();
    });
    $("tutores-busca").addEventListener("input", renderizarTutores);
    $("ficha-agendar").addEventListener("click", agendarDaFicha);
    $("form-tutor").addEventListener("submit", salvarTutor);
    $("btn-limpar").addEventListener("click", function () {
      E.pedido = { itens: {}, prevendas: [] };
      salvar();
      renderizar();
    });
    $("btn-finalizar").addEventListener("click", finalizar);
    $("btn-reiniciar").addEventListener("click", reiniciar);
    $("navbar-toggler").addEventListener("click", function () {
      var aberta = $("navbar-linha").classList.toggle("show");
      $("navbar-toggler").setAttribute("aria-expanded", aberta ? "true" : "false");
    });
    var telas = document.querySelectorAll("[data-tela]");
    for (var k = 0; k < telas.length; k += 1) {
      telas[k].addEventListener("click", function (ev) {
        mostrarTela(ev.currentTarget.getAttribute("data-tela"));
      });
    }
    var atalhos = document.querySelectorAll("[data-ir]");
    for (var m = 0; m < atalhos.length; m += 1) {
      atalhos[m].addEventListener("click", function (ev) {
        mostrarTela(ev.currentTarget.getAttribute("data-ir"));
      });
    }
    var pontos = $("tour-pontos");
    for (var n = 0; n < PASSOS.length; n += 1) {
      pontos.appendChild(h("span", { "aria-hidden": "true" }));
    }
    $("btn-ver-tour").addEventListener("click", iniciarTour);
    $("tour-iniciar").addEventListener("click", iniciarTour);
    $("tour-pular").addEventListener("click", marcarTourVisto);
    $("tour-fechar").addEventListener("click", encerrarTour);
    $("tour-sair").addEventListener("click", function () {
      encerrarTour();
      avisar("Tour pausado. Reabra quando quiser pelo botão Tour guiado.");
    });
    $("tour-voltar").addEventListener("click", function () {
      mostrarPasso(tour.passo - 1);
    });
    $("tour-proximo").addEventListener("click", function () {
      if (tour.passo >= PASSOS.length - 1) {
        encerrarTour();
        avisar("Tour concluído. Fique à vontade para explorar.");
        return;
      }
      mostrarPasso(tour.passo + 1);
    });
    $("tour-convite").hidden = !!E.tourVisto;
    var inicial = (window.location.hash || "").replace("#", "");
    mostrarTela(document.querySelector('[data-painel="' + inicial + '"]') && /^[a-z]+$/.test(inicial) ? inicial : "agenda");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", ligar);
  } else {
    ligar();
  }
})();
