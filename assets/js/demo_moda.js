/* Demonstração interativa do Fluxo Moda, Roupas & Calçados (v0.17.0).
 * 100% no navegador (sessionStorage), zero rede, zero CDN, CSP estrita, contas em centavos inteiros.
 */
(function () {
  "use strict";

  var CHAVE = "fluxo_demo_moda_v1";
  var CHAVE_TOUR = "fluxo_demo_moda_tour_v1";
  var ICONES = "../../assets/img/moda/";

  /* pecas: [tamanho, cor, quantidade, preço próprio em centavos (opcional)] */
  var PRODUTOS = [
    { id: "vestido", nome: "Vestido Midi Floral", icone: "vestido.svg", colecao: "Verão", centavos: 15990, codigo: "TAG0001",
      pecas: [["P", "Azul", 2], ["M", "Azul", 4], ["G", "Azul", 2], ["P", "Terracota", 1], ["M", "Terracota", 2, 11990], ["G", "Terracota", 0]] },
    { id: "camiseta", nome: "Camiseta Básica Algodão", icone: "camiseta.svg", colecao: "Básicos", centavos: 4990, codigo: "TAG0002",
      pecas: [["P", "Branco", 8], ["M", "Branco", 11], ["G", "Branco", 9], ["P", "Preto", 6], ["M", "Preto", 10], ["G", "Preto", 0]] },
    { id: "calca", nome: "Calça Jeans Reta", icone: "calca.svg", colecao: "Básicos", centavos: 13990, codigo: "TAG0003",
      pecas: [["38", "Jeans escuro", 3], ["40", "Jeans escuro", 5], ["42", "Jeans escuro", 0]] },
    { id: "casaco", nome: "Casaco de Lã", icone: "casaco.svg", colecao: "Inverno", centavos: 22990, codigo: "TAG0004",
      pecas: [["M", "Cinza", 5], ["G", "Cinza", 4]] },
    { id: "tenis", nome: "Tênis Casual Branco", icone: "tenis.svg", colecao: "Calçados", centavos: 18990, codigo: "TAG0005",
      pecas: [["37", "Branco", 3], ["38", "Branco", 3], ["39", "Branco", 1]] }
  ];

  var PASSOS = [
    { tela: "malinha", titulo: "1. Monte a malinha da cliente",
      texto: "A Marina quer provar 3 peças em casa. Clique em Registrar saída: as peças saem do estoque na hora e o prazo de volta fica marcado para 2 dias." },
    { tela: "malinha", titulo: "2. Feche a malinha em 1 clique",
      texto: "Ela voltou: devolveu 1 peça e ficou com 2. Clique em Fechar: a que voltou retorna ao estoque e as 2 viram venda no caixa. A malinha não pode ser fechada duas vezes." },
    { tela: "troca", titulo: "3. Troque P por M e veja o Vale-Crédito",
      texto: "O vestido P de R$ 159,90 volta e a cliente leva o M Terracota, que está em liquidação por R$ 119,90. A diferença vira um Vale-Crédito de R$ 40,00 com código único, para usar no caixa." },
    { tela: "etiquetas", titulo: "4. Etiquetas e liquidação por coleção",
      texto: "Escolha a coleção, confira a grade de tamanho e cor e monte as etiquetas com código de barras. O custo nunca aparece na etiqueta." }
  ];

  function criar(tag, classe, texto) {
    var el = document.createElement(tag);
    if (classe) { el.className = classe; }
    if (texto !== undefined) { el.textContent = texto; }
    return el;
  }
  function $(id) { return document.getElementById(id); }
  function brl(centavos) {
    var sinal = centavos < 0 ? "-" : "";
    var n = Math.abs(centavos);
    var reais = String(Math.floor(n / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return sinal + "R$ " + reais + "," + ("0" + (n % 100)).slice(-2);
  }
  function produtoDe(id) {
    return PRODUTOS.filter(function (p) { return p.id === id; })[0];
  }
  function ref(pid, tam, cor) { return pid + "|" + tam + "|" + cor; }
  function pecaDe(chave) {
    var partes = chave.split("|");
    var p = produtoDe(partes[0]);
    var linha = p.pecas.filter(function (x) { return x[0] === partes[1] && x[1] === partes[2]; })[0];
    return { ref: chave, produto: p, tamanho: partes[1], cor: partes[2], centavos: linha[3] || p.centavos,
      nome: p.nome + " (" + partes[1] + " · " + partes[2] + ")" };
  }

  function estadoInicial() {
    var estoque = {};
    PRODUTOS.forEach(function (p) {
      p.pecas.forEach(function (x) { estoque[ref(p.id, x[0], x[1])] = x[2]; });
    });
    return {
      tela: "malinha",
      estoque: estoque,
      malinhaNova: [ref("vestido", "M", "Azul"), ref("camiseta", "P", "Preto"), ref("calca", "40", "Jeans escuro")],
      malinha: null,
      malinhasFechadas: 0,
      carrinho: [],
      valeAplicado: "",
      vendas: [{ numero: 148, cliente: "Marina Exemplo", origem: "Balcão", centavos: 15990, pago: 15990 }],
      proximaVenda: 149,
      vales: {},
      proximoVale: 1,
      trocaNova: "",
      trocaFeita: false,
      colecao: "Verão",
      tour: -1
    };
  }

  var estado = carregar();
  var relogioAviso = null;

  function carregar() {
    try {
      var salvo = JSON.parse(window.sessionStorage.getItem(CHAVE) || "null");
      if (salvo && salvo.estoque && salvo.vales) { return salvo; }
    } catch (_e) { /* começa do zero */ }
    return estadoInicial();
  }
  function salvar() {
    try { window.sessionStorage.setItem(CHAVE, JSON.stringify(estado)); } catch (_e) { /* aba sem espaço */ }
  }
  function avisar(texto) {
    var el = $("md-toast");
    el.textContent = texto;
    el.hidden = false;
    if (relogioAviso) { window.clearTimeout(relogioAviso); }
    relogioAviso = window.setTimeout(function () { el.hidden = true; }, 3600);
  }
  function somar(refs) {
    return refs.reduce(function (t, r) { return t + pecaDe(r).centavos; }, 0);
  }
  function registrarVenda(cliente, origem, centavos, pago) {
    var numero = estado.proximaVenda;
    estado.proximaVenda += 1;
    estado.vendas.unshift({ numero: numero, cliente: cliente, origem: origem, centavos: centavos, pago: pago });
    return numero;
  }

  /* ------------------------------------------------------------------ Vitrine de peças (balcão e malinha) */
  function vitrine(alvo, acao, rotuloAcao) {
    alvo.textContent = "";
    PRODUTOS.forEach(function (p) {
      var bloco = criar("div", "md-peca");
      var img = criar("img");
      img.src = ICONES + p.icone;
      img.alt = "";
      bloco.appendChild(img);
      bloco.appendChild(criar("strong", "", p.nome));
      bloco.appendChild(criar("span", "md-peca-preco md-num", brl(p.centavos)));
      var opcoes = criar("div", "md-opcoes");
      p.pecas.forEach(function (x) {
        var r = ref(p.id, x[0], x[1]);
        var b = criar("button", "md-opcao", x[0] + " " + x[1] + " · " + estado.estoque[r]);
        b.type = "button";
        b.disabled = estado.estoque[r] < 1;
        b.setAttribute("data-" + acao, r);
        b.setAttribute("aria-label", rotuloAcao + " " + pecaDe(r).nome + ", " + estado.estoque[r] + " em estoque");
        opcoes.appendChild(b);
      });
      bloco.appendChild(opcoes);
      alvo.appendChild(bloco);
    });
  }
  function linhaPeca(r, acao, indice) {
    var p = pecaDe(r);
    var li = criar("li", "md-linha");
    li.appendChild(criar("span", "", p.nome));
    li.appendChild(criar("span", "md-num", brl(p.centavos)));
    var b = criar("button", "btn btn-sm btn-outline-secondary", "Tirar");
    b.type = "button";
    b.setAttribute("data-" + acao, String(indice));
    b.setAttribute("aria-label", "Tirar " + p.nome);
    li.appendChild(b);
    return li;
  }

  /* ------------------------------------------------------------------ Malinha em Casa */
  function desenharMalinha() {
    var aberta = estado.malinha;
    $("malinha-nova").hidden = Boolean(aberta);
    $("malinha-aberta").hidden = !aberta;
    if (!aberta) {
      vitrine($("malinha-vitrine"), "malinha-por", "Pôr na malinha");
      var lista = $("malinha-lista");
      lista.textContent = "";
      estado.malinhaNova.forEach(function (r, i) { lista.appendChild(linhaPeca(r, "malinha-tirar", i)); });
      if (!estado.malinhaNova.length) { lista.appendChild(criar("li", "md-vazio", "Escolha as peças que a cliente vai levar para provar.")); }
      $("malinha-total").textContent = brl(somar(estado.malinhaNova));
      $("malinha-registrar").disabled = !estado.malinhaNova.length;
    } else {
      var corpo = $("malinha-fechar-lista");
      corpo.textContent = "";
      aberta.pecas.forEach(function (item, i) {
        var p = pecaDe(item.ref);
        var li = criar("li", "md-linha");
        var nome = criar("span", "", p.nome);
        nome.appendChild(criar("small", "md-num", brl(p.centavos)));
        li.appendChild(nome);
        [["voltou", "Voltou"], ["ficou", "Ficou"]].forEach(function (op) {
          var b = criar("button", "md-opcao", op[1]);
          b.type = "button";
          b.setAttribute("data-malinha-destino", i + ":" + op[0]);
          b.setAttribute("aria-pressed", String(item.destino === op[0]));
          li.appendChild(b);
        });
        corpo.appendChild(li);
      });
      var ficou = aberta.pecas.filter(function (x) { return x.destino === "ficou"; });
      $("malinha-resumo").textContent = (aberta.pecas.length - ficou.length) + " volta(m) para o estoque · " + ficou.length + " vira(m) venda";
      $("malinha-fechar-total").textContent = brl(somar(ficou.map(function (x) { return x.ref; })));
    }
    $("malinha-fechadas").textContent = estado.malinhasFechadas
      ? estado.malinhasFechadas + " malinha(s) já fechada(s) nesta demonstração. Uma malinha fechada não abre nem fecha de novo."
      : "Nenhuma malinha fechada ainda nesta demonstração.";
  }
  function registrarMalinha() {
    if (estado.malinha || !estado.malinhaNova.length) { return; }
    estado.malinhaNova.forEach(function (r) { estado.estoque[r] -= 1; });
    estado.malinha = {
      cliente: "Marina Exemplo",
      pecas: estado.malinhaNova.map(function (r, i) { return { ref: r, destino: i === 0 ? "voltou" : "ficou" }; })
    };
    var linhas = ["      MALINHA EM CASA (CONDICIONAL)", "Cliente: Marina Exemplo", "Devolver em: 2 dias", "--------------------------------"];
    estado.malinha.pecas.forEach(function (x) { var p = pecaDe(x.ref); linhas.push("1x " + p.nome + "\n     " + brl(p.centavos)); });
    linhas.push("--------------------------------", "Total na malinha: " + brl(somar(estado.malinhaNova)), "", "Assinatura: ______________________", "", "Não é cupom fiscal · dados de exemplo");
    estado.malinhaNova = [];
    abrirRecibo("Comprovante da malinha", linhas.join("\n"));
    avisar("Peças fora do estoque. Prazo de volta: 2 dias.");
  }
  function fecharMalinha() {
    var aberta = estado.malinha;
    if (!aberta) { avisar("Esta malinha já foi fechada."); return; }
    estado.malinha = null; /* trava: um segundo clique não acha mais nada para fechar */
    estado.malinhasFechadas += 1;
    var ficou = [];
    aberta.pecas.forEach(function (x) {
      if (x.destino === "voltou") { estado.estoque[x.ref] += 1; } else { ficou.push(x.ref); }
    });
    if (!ficou.length) { avisar("Tudo voltou para o estoque. Nenhuma venda foi feita."); return; }
    var total = somar(ficou);
    var numero = registrarVenda(aberta.cliente, "Malinha em Casa", total, total);
    avisar("Venda #" + numero + " de " + brl(total) + " registrada no caixa.");
    estado.tela = "balcao";
  }

  /* ------------------------------------------------------------------ Balcão de Vendas */
  function contaDoCarrinho() {
    var total = somar(estado.carrinho);
    var vale = estado.vales[estado.valeAplicado];
    var abate = vale ? Math.min(vale.saldo, total) : 0;
    return { total: total, abate: abate, pagar: total - abate };
  }
  function desenharBalcao() {
    vitrine($("balcao-vitrine"), "balcao-por", "Vender");
    var lista = $("balcao-lista");
    lista.textContent = "";
    estado.carrinho.forEach(function (r, i) { lista.appendChild(linhaPeca(r, "balcao-tirar", i)); });
    if (!estado.carrinho.length) { lista.appendChild(criar("li", "md-vazio", "Toque em um tamanho para vender.")); }
    var c = contaDoCarrinho();
    $("balcao-total").textContent = brl(c.pagar);
    $("balcao-abate").textContent = c.abate ? "Vale-Crédito abatido: " + brl(c.abate) : "";
    $("balcao-finalizar").disabled = !estado.carrinho.length;
    var vendas = $("balcao-vendas");
    vendas.textContent = "";
    estado.vendas.slice(0, 6).forEach(function (v) {
      var li = criar("li", "md-linha");
      var nome = criar("span", "", "#" + v.numero + " · " + v.cliente);
      nome.appendChild(criar("small", "", v.origem));
      li.appendChild(nome);
      li.appendChild(criar("strong", "md-num", brl(v.centavos)));
      vendas.appendChild(li);
    });
  }
  function mensagemVale(texto, ok) {
    var el = $("vale-mensagem");
    el.textContent = texto;
    el.className = "md-aviso mt-2 " + (ok ? "md-aviso-ok" : "md-aviso-erro");
    el.hidden = false;
  }
  function aplicarVale() {
    var codigo = $("vale-codigo").value.trim().toUpperCase();
    var vale = estado.vales[codigo];
    if (!vale) { mensagemVale("Código não encontrado. Faça uma troca para gerar um Vale-Crédito.", false); return; }
    if (vale.saldo < 1) { mensagemVale("Este Vale-Crédito já foi usado e não vale de novo.", false); return; }
    estado.valeAplicado = codigo;
    mensagemVale("Vale-Crédito " + codigo + " aplicado: saldo de " + brl(vale.saldo) + ".", true);
  }
  function finalizarVenda() {
    if (!estado.carrinho.length) { return; }
    var c = contaDoCarrinho();
    estado.carrinho.forEach(function (r) { estado.estoque[r] -= 1; });
    if (c.abate) { estado.vales[estado.valeAplicado].saldo -= c.abate; }
    var numero = registrarVenda("Cliente do balcão", c.abate ? "Balcão · Vale-Crédito " + estado.valeAplicado : "Balcão", c.total, c.pagar);
    estado.carrinho = [];
    estado.valeAplicado = "";
    $("vale-codigo").value = "";
    $("vale-mensagem").hidden = true;
    avisar("Venda #" + numero + " concluída. Pago agora: " + brl(c.pagar) + ".");
  }

  /* ------------------------------------------------------------------ Troca Fácil + Vale-Crédito */
  var DEVOLVIDA = ref("vestido", "P", "Azul");
  var OPCOES_TROCA = [ref("vestido", "M", "Azul"), ref("vestido", "M", "Terracota"), ref("casaco", "M", "Cinza")];

  function desenharTroca() {
    var alvo = $("troca-opcoes");
    alvo.textContent = "";
    OPCOES_TROCA.forEach(function (r) {
      var p = pecaDe(r);
      var b = criar("button", "md-opcao", p.nome + " · " + brl(p.centavos));
      b.type = "button";
      b.disabled = estado.trocaFeita || estado.estoque[r] < 1;
      b.setAttribute("data-troca-nova", r);
      b.setAttribute("aria-pressed", String(estado.trocaNova === r));
      alvo.appendChild(b);
    });
    var devolvido = pecaDe(DEVOLVIDA).centavos;
    var novo = estado.trocaNova ? pecaDe(estado.trocaNova).centavos : 0;
    var diferenca = novo - devolvido;
    $("troca-devolvido").textContent = brl(devolvido);
    $("troca-novo").textContent = estado.trocaNova ? brl(novo) : "—";
    $("troca-rotulo").textContent = !estado.trocaNova ? "Diferença" : diferenca > 0 ? "Cliente paga agora"
      : diferenca < 0 ? "Vale-Crédito para o cliente" : "Sem diferença";
    $("troca-final").textContent = estado.trocaNova ? brl(Math.abs(diferenca)) : "—";
    $("troca-confirmar").disabled = estado.trocaFeita || !estado.trocaNova;
    $("troca-confirmar").textContent = estado.trocaFeita ? "Compra já trocada" : "Confirmar troca";
    var vales = $("troca-vales");
    vales.textContent = "";
    Object.keys(estado.vales).forEach(function (codigo) {
      var v = estado.vales[codigo];
      var li = criar("li", "md-linha");
      var nome = criar("span", "md-codigo", codigo);
      nome.appendChild(criar("small", "", v.saldo ? "Saldo para usar no Balcão de Vendas" : "Já usado"));
      li.appendChild(nome);
      li.appendChild(criar("strong", "md-num", brl(v.saldo)));
      if (v.saldo) {
        var usar = criar("button", "btn btn-sm btn-primary", "Usar no balcão");
        usar.type = "button";
        usar.setAttribute("data-usar-vale", codigo);
        li.appendChild(usar);
      }
      vales.appendChild(li);
    });
    if (!vales.children.length) { vales.appendChild(criar("li", "md-vazio", "Os vales gerados nas trocas aparecem aqui.")); }
  }
  function confirmarTroca() {
    if (estado.trocaFeita || !estado.trocaNova) { return; }
    var novo = pecaDe(estado.trocaNova);
    var diferenca = novo.centavos - pecaDe(DEVOLVIDA).centavos;
    estado.trocaFeita = true;
    estado.estoque[DEVOLVIDA] += 1;
    estado.estoque[estado.trocaNova] -= 1;
    registrarVenda("Marina Exemplo", "Troca da venda #148", novo.centavos, Math.max(0, diferenca));
    if (diferenca < 0) {
      var codigo = "VC-DEMO-" + ("000" + estado.proximoVale).slice(-4);
      estado.proximoVale += 1;
      estado.vales[codigo] = { saldo: -diferenca };
      avisar("Troca feita. Vale-Crédito " + codigo + " de " + brl(-diferenca) + " gerado.");
    } else {
      avisar(diferenca ? "Troca feita. Diferença de " + brl(diferenca) + " recebida no caixa." : "Troca feita sem diferença de preço.");
    }
  }

  /* ------------------------------------------------------------------ Grade, coleções e etiquetas */
  function barras(codigo) {
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 120 34");
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("aria-hidden", "true");
    var x = 4;
    for (var i = 0; i < 26 && x < 116; i += 1) {
      var largura = 1 + ((codigo.charCodeAt(i % codigo.length) + i * 7) % 3);
      var r = document.createElementNS(ns, "rect");
      r.setAttribute("x", String(x));
      r.setAttribute("y", "0");
      r.setAttribute("width", String(largura));
      r.setAttribute("height", "34");
      r.setAttribute("fill", "#0f172a");
      svg.appendChild(r);
      x += largura + 1 + (i % 3);
    }
    return svg;
  }
  function desenharEtiquetas() {
    var filtros = $("etiquetas-colecoes");
    filtros.textContent = "";
    ["Verão", "Inverno", "Básicos", "Calçados"].forEach(function (c) {
      var b = criar("button", "md-opcao", c);
      b.type = "button";
      b.setAttribute("data-colecao", c);
      b.setAttribute("aria-pressed", String(estado.colecao === c));
      filtros.appendChild(b);
    });
    var grades = $("etiquetas-grade");
    var tags = $("etiquetas-tags");
    grades.textContent = "";
    tags.textContent = "";
    PRODUTOS.filter(function (p) { return p.colecao === estado.colecao; }).forEach(function (p) {
      var tamanhos = [];
      var cores = [];
      p.pecas.forEach(function (x) {
        if (tamanhos.indexOf(x[0]) < 0) { tamanhos.push(x[0]); }
        if (cores.indexOf(x[1]) < 0) { cores.push(x[1]); }
      });
      var tabela = criar("table", "table table-sm table-bordered align-middle md-matriz mb-3");
      tabela.appendChild(criar("caption", "caption-top fw-semibold text-body pt-0", p.nome));
      var topo = criar("tr");
      topo.appendChild(criar("th", "", "Cor"));
      tamanhos.forEach(function (t) { topo.appendChild(criar("th", "", t)); });
      var cabeca = criar("thead");
      cabeca.appendChild(topo);
      tabela.appendChild(cabeca);
      var corpo = criar("tbody");
      cores.forEach(function (cor) {
        var tr = criar("tr");
        tr.appendChild(criar("th", "", cor));
        tamanhos.forEach(function (t) {
          var qtd = estado.estoque[ref(p.id, t, cor)];
          tr.appendChild(criar("td", "md-num" + (qtd ? "" : " md-zerado"), qtd === undefined ? "—" : String(qtd)));
        });
        corpo.appendChild(tr);
      });
      tabela.appendChild(corpo);
      grades.appendChild(tabela);
      p.pecas.forEach(function (x) {
        var r = ref(p.id, x[0], x[1]);
        if (estado.estoque[r] < 1) { return; }
        var peca = pecaDe(r);
        var tag = criar("div", "md-tag");
        tag.appendChild(document.createTextNode(p.nome));
        tag.appendChild(criar("b", "", x[0] + " · " + x[1]));
        tag.appendChild(barras(p.codigo + x[0] + x[1]));
        tag.appendChild(criar("span", "md-codigo", p.codigo + "-" + x[0]));
        tag.appendChild(criar("b", "md-num", brl(peca.centavos)));
        tags.appendChild(tag);
      });
    });
  }

  /* ------------------------------------------------------------------ Tour, telas e eventos */
  function abrirRecibo(titulo, texto) {
    $("titulo-recibo").textContent = titulo;
    $("texto-recibo").textContent = texto;
    $("modal-recibo").hidden = false;
    $("btn-fechar-recibo").focus();
  }
  function desenharTour() {
    var visto = false;
    try { visto = window.sessionStorage.getItem(CHAVE_TOUR) === "1"; } catch (_e) { /* sem memória */ }
    var ativo = estado.tour >= 0;
    $("tour-convite").hidden = ativo || visto;
    $("tour-ativo").hidden = !ativo;
    if (!ativo) { return; }
    var passo = PASSOS[estado.tour];
    $("tour-passo").textContent = "Passo " + (estado.tour + 1) + " de " + PASSOS.length;
    $("tour-titulo").textContent = passo.titulo;
    $("tour-texto").textContent = passo.texto;
    $("tour-anterior").disabled = estado.tour === 0;
    $("tour-proximo").hidden = estado.tour === PASSOS.length - 1;
    $("tour-assinar").hidden = estado.tour !== PASSOS.length - 1;
  }
  function irParaPasso(n) {
    estado.tour = n;
    if (n >= 0) { estado.tela = PASSOS[n].tela; } else {
      try { window.sessionStorage.setItem(CHAVE_TOUR, "1"); } catch (_e) { /* sem memória */ }
    }
  }
  function desenhar() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-painel]"), function (s) {
      s.hidden = s.getAttribute("data-painel") !== estado.tela;
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-tela]"), function (b) {
      var ativa = b.getAttribute("data-tela") === estado.tela;
      b.classList.toggle("active", ativa);
      if (ativa) { b.setAttribute("aria-current", "page"); } else { b.removeAttribute("aria-current"); }
    });
    desenharMalinha();
    desenharBalcao();
    desenharTroca();
    desenharEtiquetas();
    desenharTour();
    salvar();
  }

  var ACOES = {
    "tela": function (v) { estado.tela = v; $("navbar-linha").classList.remove("show"); $("navbar-toggler").setAttribute("aria-expanded", "false"); },
    "malinha-por": function (v) {
      var naLista = estado.malinhaNova.filter(function (r) { return r === v; }).length;
      if (naLista >= estado.estoque[v]) { avisar("Não há mais desta peça no estoque."); return; }
      estado.malinhaNova.push(v);
    },
    "malinha-tirar": function (v) { estado.malinhaNova.splice(parseInt(v, 10), 1); },
    "malinha-destino": function (v) { var p = v.split(":"); estado.malinha.pecas[parseInt(p[0], 10)].destino = p[1]; },
    "balcao-por": function (v) {
      var naLista = estado.carrinho.filter(function (r) { return r === v; }).length;
      if (naLista >= estado.estoque[v]) { avisar("Não há mais desta peça no estoque."); return; }
      estado.carrinho.push(v);
    },
    "balcao-tirar": function (v) { estado.carrinho.splice(parseInt(v, 10), 1); },
    "troca-nova": function (v) { estado.trocaNova = v; },
    "usar-vale": function (v) { estado.tela = "balcao"; $("vale-codigo").value = v; aplicarVale(); },
    "colecao": function (v) { estado.colecao = v; }
  };
  var CLIQUES = {
    "malinha-registrar": registrarMalinha,
    "malinha-fechar": fecharMalinha,
    "balcao-finalizar": finalizarVenda,
    "vale-aplicar": aplicarVale,
    "troca-confirmar": confirmarTroca,
    "btn-ver-tour": function () { irParaPasso(0); },
    "tour-iniciar": function () { irParaPasso(0); },
    "tour-pular": function () { irParaPasso(-1); },
    "tour-fechar": function () { irParaPasso(-1); },
    "tour-anterior": function () { irParaPasso(Math.max(0, estado.tour - 1)); },
    "tour-proximo": function () { irParaPasso(Math.min(PASSOS.length - 1, estado.tour + 1)); },
    "btn-fechar-recibo": function () { $("modal-recibo").hidden = true; },
    "navbar-toggler": function () {
      var aberto = $("navbar-linha").classList.toggle("show");
      $("navbar-toggler").setAttribute("aria-expanded", String(aberto));
    },
    "btn-reiniciar": function () {
      try { window.sessionStorage.removeItem(CHAVE_TOUR); } catch (_e) { /* sem memória */ }
      estado = estadoInicial();
      $("vale-codigo").value = "";
      $("vale-mensagem").hidden = true;
      avisar("Demonstração reiniciada com dados de exemplo.");
    }
  };

  document.addEventListener("click", function (ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest("button") : null;
    if (!b || b.disabled) { return; }
    if (CLIQUES[b.id]) { CLIQUES[b.id](); desenhar(); return; }
    Object.keys(ACOES).some(function (nome) {
      var valor = b.getAttribute("data-" + nome);
      if (valor === null) { return false; }
      ACOES[nome](valor);
      desenhar();
      return true;
    });
  });
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape") { $("modal-recibo").hidden = true; }
  });
  document.addEventListener("DOMContentLoaded", desenhar);
})();
