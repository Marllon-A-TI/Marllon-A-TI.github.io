/* Fluxo Camelô & Ambulante — contas e regras (sem tela, sem rede).
 * Dinheiro SEMPRE em centavos inteiros: nenhum valor passa por número quebrado. O aplicativo (/app-camelo/) e a
 * demonstração (/demo/camelo/) usam este mesmo arquivo.
 *
 * Como o lucro do dia é contado (dinheiro que ENTROU, não o que foi prometido):
 *   entrou  = vendas recebidas na hora + fiado recebido no dia
 *   entrou  = repor mercadoria + taxa da maquininha + gastos da rua + lucro livre
 * Fiado só vira lucro quando o cliente paga; cada recebimento leva a sua parte do custo da mercadoria.
 */
(function () {
  "use strict";

  var MAX_CENTAVOS = 1000000000; /* R$ 10 milhões: teto que mantém toda multiplicação exata */
  var MAX_QTD = 100000;
  var MAX_TAXA_BP = 3000; /* 30,00% */
  var VERSAO_FORMATO = 1;
  var TIPO_BACKUP = "fluxo_camelo";
  var FORMAS = { dinheiro: "Dinheiro", pix: "Pix", cartao: "Cartão" };
  var CATEGORIAS_GASTO = ["Passagem", "Almoço", "Embalagem", "Ponto / taxa", "Outro"];

  function ErroCamelo(mensagem) {
    this.name = "ErroCamelo";
    this.message = mensagem;
  }
  ErroCamelo.prototype = Object.create(Error.prototype);
  ErroCamelo.prototype.constructor = ErroCamelo;

  function falhar(mensagem) {
    throw new ErroCamelo(mensagem);
  }

  /* ------------------------------------------------------------------ números, dinheiro e datas */
  function ehInteiro(v) {
    return typeof v === "number" && isFinite(v) && Math.floor(v) === v;
  }

  function exigirCentavos(v, rotulo, minimo) {
    if (!ehInteiro(v) || v < (minimo || 0) || v > MAX_CENTAVOS) {
      falhar("Confira o valor: " + rotulo + ".");
    }
    return v;
  }

  function exigirQtd(v, rotulo) {
    if (!ehInteiro(v) || v < 1 || v > MAX_QTD) {
      falhar("Confira a quantidade" + (rotulo ? " de " + rotulo : "") + ".");
    }
    return v;
  }

  /* "35" = R$ 35,00 · "35,5" = R$ 35,50 · "1.234,56" · "1.234" = mil duzentos e trinta e quatro. Inválido = null. */
  function lerCentavos(texto) {
    var t = String(texto === undefined || texto === null ? "" : texto).replace(/R\$/i, "").replace(/\s+/g, "");
    var m;
    if (/^\d{1,3}(\.\d{3})+(,\d{0,2})?$/.test(t)) {
      t = t.replace(/\./g, "");
    }
    m = /^(\d{1,8})(?:[.,](\d{0,2}))?$/.exec(t);
    if (!m) {
      return null;
    }
    var total = parseInt(m[1], 10) * 100 + parseInt(((m[2] || "") + "00").slice(0, 2), 10);
    return total > MAX_CENTAVOS ? null : total;
  }

  function lerQtd(texto) {
    var t = String(texto === undefined || texto === null ? "" : texto).trim();
    var n = /^\d{1,6}$/.test(t) ? parseInt(t, 10) : 0;
    return n >= 1 && n <= MAX_QTD ? n : null;
  }

  /* "3,5" (%) -> 350 centésimos de ponto. Vazio = 0; inválido = null. */
  function lerTaxa(texto) {
    var t = String(texto || "").replace(/[%\s]/g, "");
    if (!t) {
      return 0;
    }
    var bp = lerCentavos(t);
    return bp === null || bp > MAX_TAXA_BP ? null : bp;
  }

  function dois(n) {
    return (n < 10 ? "0" : "") + n;
  }

  function formatarNumero(centavos) {
    var c = ehInteiro(centavos) ? centavos : 0;
    var sinal = c < 0 ? "-" : "";
    c = Math.abs(c);
    var reais = String(Math.floor(c / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return sinal + reais + "," + dois(c % 100);
  }

  function formatarReais(centavos) {
    var t = formatarNumero(centavos);
    return t.charAt(0) === "-" ? "-R$ " + t.slice(1) : "R$ " + t;
  }

  function formatarTaxa(bp) {
    return formatarNumero(bp || 0) + "%";
  }

  /* total × parte ÷ inteiro, arredondado para o centavo mais perto (meio para cima), só com inteiros. */
  function proporcao(total, parte, inteiro) {
    if (!inteiro) {
      return 0;
    }
    return Math.floor((2 * total * parte + inteiro) / (2 * inteiro));
  }

  function taxaDaMaquininha(valor, bp) {
    return proporcao(valor, bp || 0, 10000);
  }

  function dataLocal(ms) {
    var d = new Date(ms);
    return d.getFullYear() + "-" + dois(d.getMonth() + 1) + "-" + dois(d.getDate());
  }

  function horaLocal(ms) {
    var d = new Date(ms);
    return dois(d.getHours()) + ":" + dois(d.getMinutes());
  }

  function somarDias(iso, delta) {
    var p = String(iso).split("-");
    var d = new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10) + delta, 12, 0, 0);
    return dataLocal(d.getTime());
  }

  function formatarData(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
    return m ? m[3] + "/" + m[2] + "/" + m[1] : "";
  }

  function texto(v, limite) {
    return String(v === undefined || v === null ? "" : v).replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, limite);
  }

  /* ------------------------------------------------------------------ estado */
  function dadosVazios() {
    return {
      nome_banca: "",
      meta_diaria_centavos: 0,
      taxa_cartao_bp: 0,
      pix: { chave: "", nome: "", cidade: "" },
      prox_id: 1,
      produtos: [],
      compras: [],
      vendas: [],
      clientes: [],
      fiados: [],
      gastos: [],
      perdas: []
    };
  }

  function novoId(e) {
    e.prox_id = (ehInteiro(e.prox_id) && e.prox_id > 0 ? e.prox_id : 1) + 1;
    return e.prox_id;
  }

  function achar(lista, id) {
    for (var i = 0; i < lista.length; i += 1) {
      if (lista[i].id === id) {
        return lista[i];
      }
    }
    return null;
  }

  function chaveNome(nome) {
    var t = texto(nome, 60).toLowerCase();
    return typeof t.normalize === "function" ? t.normalize("NFD").replace(/[\u0300-\u036f]/g, "") : t;
  }

  function acharProdutoPorNome(e, nome) {
    var chave = chaveNome(nome);
    for (var i = 0; i < e.produtos.length; i += 1) {
      if (e.produtos[i].ativo && chaveNome(e.produtos[i].nome) === chave) {
        return e.produtos[i];
      }
    }
    return null;
  }

  /* ------------------------------------------------------------------ itens e compras no atacado */
  function cadastrarProduto(e, d) {
    var nome = texto(d.nome, 60);
    if (nome.length < 2) {
      falhar("Escreva o nome do item.");
    }
    if (acharProdutoPorNome(e, nome)) {
      falhar("Você já tem um item com esse nome.");
    }
    exigirCentavos(d.preco_centavos, "preço de venda", 1);
    var custo = d.custo_unit_centavos === undefined || d.custo_unit_centavos === null ? null
      : exigirCentavos(d.custo_unit_centavos, "custo", 0);
    var p = {
      id: novoId(e), nome: nome, preco_centavos: d.preco_centavos, qtd: 0, custo_estoque_centavos: 0,
      custo_ref_centavos: custo, minimo: ehInteiro(d.minimo) && d.minimo >= 0 ? Math.min(d.minimo, MAX_QTD) : 3,
      favorito: d.favorito !== false, comprado: false, ativo: true
    };
    e.produtos.push(p);
    return p;
  }

  function editarProduto(e, id, d) {
    var p = achar(e.produtos, id) || falhar("Item não encontrado.");
    var nome = texto(d.nome, 60);
    if (nome.length < 2) {
      falhar("Escreva o nome do item.");
    }
    var outro = acharProdutoPorNome(e, nome);
    if (outro && outro.id !== id) {
      falhar("Você já tem outro item com esse nome.");
    }
    exigirCentavos(d.preco_centavos, "preço de venda", 1);
    if (!ehInteiro(d.minimo) || d.minimo < 0 || d.minimo > MAX_QTD) {
      falhar("Confira a quantidade do aviso.");
    }
    p.nome = nome;
    p.preco_centavos = d.preco_centavos;
    p.minimo = d.minimo;
    p.favorito = Boolean(d.favorito);
    return p;
  }

  function tirarProduto(e, id) {
    var p = achar(e.produtos, id) || falhar("Item não encontrado.");
    p.ativo = false;
    return p;
  }

  /* Compra de um lote: o valor pago entra inteiro no estoque; o custo de cada unidade é a média do que está na sacola. */
  function registrarCompra(e, d, ms) {
    var qtd = exigirQtd(d.qtd, "unidades compradas");
    var total = exigirCentavos(d.total_centavos, "total pago na compra", 1);
    var p = d.produto_id ? achar(e.produtos, d.produto_id) : acharProdutoPorNome(e, d.nome);
    if (d.produto_id && !p) {
      falhar("Item não encontrado.");
    }
    if (p && (p.qtd + qtd > MAX_QTD || p.custo_estoque_centavos + total > MAX_CENTAVOS)) {
      falhar("Quantidade ou valor grande demais para este item.");
    }
    if (p && ehInteiro(d.preco_centavos) && d.preco_centavos > 0) {
      p.preco_centavos = exigirCentavos(d.preco_centavos, "preço de venda", 1);
    }
    if (!p) {
      p = cadastrarProduto(e, { nome: d.nome, preco_centavos: d.preco_centavos, minimo: d.minimo, favorito: true });
    }
    var antesRef = p.custo_ref_centavos;
    var antesComprado = p.comprado;
    p.qtd += qtd;
    p.custo_estoque_centavos += total;
    p.custo_ref_centavos = proporcao(p.custo_estoque_centavos, 1, p.qtd);
    p.comprado = true;
    var c = {
      id: novoId(e), produto_id: p.id, produto_nome: p.nome, data: dataLocal(ms), hora: horaLocal(ms), qtd: qtd,
      total_centavos: total, desfeita: false, apos_qtd: p.qtd, apos_custo_centavos: p.custo_estoque_centavos,
      antes_ref_centavos: antesRef, antes_comprado: antesComprado
    };
    e.compras.push(c);
    return c;
  }

  /* Só dá para desfazer enquanto o item está do jeito que a compra deixou (nada vendido nem comprado depois). */
  function compraPodeDesfazer(e, c) {
    var p = achar(e.produtos, c.produto_id);
    return Boolean(p && !c.desfeita && p.qtd === c.apos_qtd && p.custo_estoque_centavos === c.apos_custo_centavos);
  }

  function desfazerCompra(e, id) {
    var c = achar(e.compras, id) || falhar("Compra não encontrada.");
    if (!compraPodeDesfazer(e, c)) {
      falhar("Este item já teve venda ou outra compra depois. Use \"Contar de novo\" no item para corrigir.");
    }
    var p = achar(e.produtos, c.produto_id);
    p.qtd -= c.qtd;
    p.custo_estoque_centavos -= c.total_centavos;
    p.custo_ref_centavos = c.antes_ref_centavos;
    p.comprado = c.antes_comprado;
    c.desfeita = true;
    return c;
  }

  /* Tira unidades da sacola levando a parte exata do custo. Vendeu mais do que tinha: usa o último custo conhecido. */
  function baixarEstoque(p, qtd) {
    var tirar = Math.min(p.qtd, qtd);
    var custoTirado = tirar === p.qtd ? p.custo_estoque_centavos : proporcao(p.custo_estoque_centavos, tirar, p.qtd);
    var falta = qtd - tirar;
    var conhecido = p.custo_ref_centavos !== null; /* item só contado, nunca comprado: o custo é desconhecido, não zero */
    p.qtd -= tirar;
    p.custo_estoque_centavos -= custoTirado;
    return {
      baixa_qtd: tirar,
      baixa_custo_centavos: custoTirado,
      custo_centavos: custoTirado + (falta && conhecido ? falta * p.custo_ref_centavos : 0),
      custo_conhecido: conhecido
    };
  }

  function devolverEstoque(e, itens) {
    itens.forEach(function (i) {
      var p = i.produto_id ? achar(e.produtos, i.produto_id) : null;
      if (p) {
        p.qtd += i.baixa_qtd;
        p.custo_estoque_centavos += i.baixa_custo_centavos;
      }
    });
  }

  /* "Contar de novo": a diferença para menos é mercadoria perdida (entra na reposição do dia). */
  function contarDeNovo(e, id, novaQtd, ms) {
    var p = achar(e.produtos, id) || falhar("Item não encontrado.");
    if (!ehInteiro(novaQtd) || novaQtd < 0 || novaQtd > MAX_QTD) {
      falhar("Confira a quantidade contada.");
    }
    if (novaQtd < p.qtd) {
      var baixa = baixarEstoque(p, p.qtd - novaQtd);
      e.perdas.push({
        id: novoId(e), data: dataLocal(ms), hora: horaLocal(ms), produto_id: p.id, produto_nome: p.nome,
        qtd: baixa.baixa_qtd, custo_centavos: baixa.baixa_custo_centavos
      });
    } else if (novaQtd > p.qtd) {
      var custoNovo = p.custo_estoque_centavos + (novaQtd - p.qtd) * (p.custo_ref_centavos || 0);
      if (custoNovo > MAX_CENTAVOS) {
        falhar("Quantidade ou valor grande demais para este item.");
      }
      p.custo_estoque_centavos = custoNovo;
      p.qtd = novaQtd;
      p.comprado = true;
    }
    return p;
  }

  function itensAcabando(e) {
    return e.produtos.filter(function (p) {
      return p.ativo && p.comprado && p.qtd <= p.minimo;
    }).sort(function (a, b) {
      return a.qtd - b.qtd;
    });
  }

  /* ------------------------------------------------------------------ vendas */
  /* itens: [{produto_id, qtd, preco_centavos}] ou avulso {nome, qtd, preco_centavos, custo_unit_centavos|null} */
  function conferirItens(e, itens) {
    if (!Array.isArray(itens) || !itens.length || itens.length > 100) {
      falhar("Escolha um item ou digite um valor.");
    }
    var soma = 0;
    itens.forEach(function (i) {
      exigirQtd(i.qtd, i.nome || "");
      exigirCentavos(i.preco_centavos, "preço", 0);
      if (i.produto_id && !achar(e.produtos, i.produto_id)) {
        falhar("Item não encontrado.");
      }
      if (!i.produto_id && i.custo_unit_centavos !== null && i.custo_unit_centavos !== undefined) {
        exigirCentavos(i.custo_unit_centavos, "custo", 0);
      }
      soma += i.qtd * i.preco_centavos;
    });
    return exigirCentavos(soma, "total", 0);
  }

  function baixarItens(e, itens) {
    return itens.map(function (i) {
      var p = i.produto_id ? achar(e.produtos, i.produto_id) : null;
      var b;
      if (p) {
        b = baixarEstoque(p, i.qtd);
      } else {
        var sabe = ehInteiro(i.custo_unit_centavos);
        b = { baixa_qtd: 0, baixa_custo_centavos: 0, custo_centavos: sabe ? i.custo_unit_centavos * i.qtd : 0, custo_conhecido: sabe };
      }
      return {
        produto_id: p ? p.id : 0, nome: p ? p.nome : (texto(i.nome, 60) || "Valor livre"), qtd: i.qtd,
        preco_centavos: i.preco_centavos, custo_centavos: b.custo_centavos, custo_conhecido: b.custo_conhecido,
        baixa_qtd: b.baixa_qtd, baixa_custo_centavos: b.baixa_custo_centavos
      };
    });
  }

  function somar(lista, campo) {
    return lista.reduce(function (s, i) { return s + i[campo]; }, 0);
  }

  function valorSemCusto(itens, soma, total) {
    var sem = itens.reduce(function (s, i) { return s + (i.custo_conhecido ? 0 : i.qtd * i.preco_centavos); }, 0);
    return soma === total ? sem : proporcao(total, sem, soma);
  }

  function registrarVenda(e, d, ms) {
    if (!Object.prototype.hasOwnProperty.call(FORMAS, d.forma)) {
      falhar("Escolha Dinheiro, Pix ou Cartão.");
    }
    var soma = conferirItens(e, d.itens);
    var total = ehInteiro(d.total_centavos) ? d.total_centavos : soma;
    exigirCentavos(total, "total da venda", 1);
    var itens = baixarItens(e, d.itens);
    var v = {
      id: novoId(e), data: dataLocal(ms), hora: horaLocal(ms), itens: itens, total_centavos: total,
      custo_centavos: somar(itens, "custo_centavos"), sem_custo_centavos: valorSemCusto(itens, soma, total),
      taxa_centavos: d.forma === "cartao" ? taxaDaMaquininha(total, e.taxa_cartao_bp) : 0, forma: d.forma, cancelada: false
    };
    e.vendas.push(v);
    return v;
  }

  function cancelarVenda(e, id) {
    var v = achar(e.vendas, id) || falhar("Venda não encontrada.");
    if (v.cancelada) {
      falhar("Esta venda já foi desfeita.");
    }
    devolverEstoque(e, v.itens);
    v.cancelada = true;
    return v;
  }

  function descreverItens(itens) {
    return itens.map(function (i) { return (i.qtd > 1 ? i.qtd + "x " : "") + i.nome; }).join(", ").slice(0, 160);
  }

  /* Notas que o cliente costuma dar para este total (sempre maiores ou iguais ao valor). */
  function notasSugeridas(total) {
    var notas = [500, 1000, 2000, 5000, 10000, 20000];
    var saida = notas.filter(function (n) { return n > total; }).slice(0, 4);
    [1000, 5000, 10000].forEach(function (n) {
      var proxima = Math.ceil(total / n) * n;
      if (proxima > total && saida.indexOf(proxima) < 0) {
        saida.push(proxima);
      }
    });
    return saida.sort(function (a, b) { return a - b; }).slice(0, 5);
  }

  /* ------------------------------------------------------------------ caderninho do fiado */
  function normalizarFone(bruto) {
    var d = String(bruto || "").replace(/\D/g, "").replace(/^0+/, "");
    if ((d.length === 12 || d.length === 13) && d.indexOf("55") === 0) {
      d = d.slice(2);
    }
    return /^[1-9][1-9]\d{8,9}$/.test(d) ? "55" + d : "";
  }

  function formatarFone(bruto) {
    var d = normalizarFone(bruto).slice(2);
    return d ? "(" + d.slice(0, 2) + ") " + d.slice(2, d.length - 4) + "-" + d.slice(-4) : "";
  }

  function obterCliente(e, d) {
    if (d.cliente_id) {
      return achar(e.clientes, d.cliente_id) || falhar("Cliente não encontrado.");
    }
    var nome = texto(d.nome, 60);
    if (nome.length < 2) {
      falhar("Escreva o nome do cliente.");
    }
    var fone = normalizarFone(d.telefone);
    if (texto(d.telefone, 30) && !fone) {
      falhar("WhatsApp inválido. Use DDD + número ou deixe em branco.");
    }
    var chave = chaveNome(nome);
    for (var i = 0; i < e.clientes.length; i += 1) {
      var c = e.clientes[i];
      if (chaveNome(c.nome) === chave && (!fone || !c.telefone || c.telefone === fone)) {
        c.telefone = c.telefone || fone;
        return c;
      }
    }
    var novo = { id: novoId(e), nome: nome, telefone: fone };
    e.clientes.push(novo);
    return novo;
  }

  /* d: {cliente:{...}, itens?, total_centavos?, descricao?}. Sem itens = só o valor (dívida antiga do caderno). */
  function registrarFiado(e, d, ms) {
    var temItens = Array.isArray(d.itens) && d.itens.length > 0;
    var soma = temItens ? conferirItens(e, d.itens) : 0;
    var total = ehInteiro(d.total_centavos) ? d.total_centavos : soma;
    exigirCentavos(total, "valor do fiado", 1);
    var cliente = obterCliente(e, d.cliente || {});
    var itens = temItens ? baixarItens(e, d.itens) : [];
    var f = {
      id: novoId(e), cliente_id: cliente.id, data: dataLocal(ms), hora: horaLocal(ms),
      descricao: texto(d.descricao, 160) || (temItens ? descreverItens(itens) : "Valor anotado"),
      itens: itens, valor_centavos: total, custo_centavos: somar(itens, "custo_centavos"),
      sem_custo_centavos: temItens ? valorSemCusto(itens, soma, total) : total, recebimentos: [], cancelado: false
    };
    e.fiados.push(f);
    return f;
  }

  function pagoDoFiado(f) {
    return somar(f.recebimentos, "valor_centavos");
  }

  function restaDoFiado(f) {
    return f.cancelado ? 0 : f.valor_centavos - pagoDoFiado(f);
  }

  function saldoDoCliente(e, clienteId) {
    return e.fiados.reduce(function (s, f) { return s + (f.cliente_id === clienteId ? restaDoFiado(f) : 0); }, 0);
  }

  function clientesDevendo(e) {
    return e.clientes.map(function (c) {
      var abertos = e.fiados.filter(function (f) { return f.cliente_id === c.id && restaDoFiado(f) > 0; });
      return { cliente: c, abertos: abertos, saldo_centavos: saldoDoCliente(e, c.id) };
    }).filter(function (x) {
      return x.saldo_centavos > 0;
    }).sort(function (a, b) {
      return b.saldo_centavos - a.saldo_centavos;
    });
  }

  /* Recebe parte ou tudo: paga primeiro a dívida mais antiga. O centavo do custo nunca se perde nem se repete. */
  function receberFiado(e, clienteId, valor, forma, ms) {
    var saldo = saldoDoCliente(e, clienteId);
    exigirCentavos(valor, "valor recebido", 1);
    if (!Object.prototype.hasOwnProperty.call(FORMAS, forma)) {
      falhar("Escolha Dinheiro, Pix ou Cartão.");
    }
    if (valor > saldo) {
      falhar("O cliente deve " + formatarReais(saldo) + ". Digite até esse valor.");
    }
    var recebimentoId = novoId(e);
    var taxaTotal = forma === "cartao" ? taxaDaMaquininha(valor, e.taxa_cartao_bp) : 0;
    var falta = valor;
    var taxaUsada = 0;
    e.fiados.forEach(function (f) {
      var resta = f.cliente_id === clienteId ? restaDoFiado(f) : 0;
      if (falta <= 0 || resta <= 0) {
        return;
      }
      var parte = Math.min(falta, resta);
      var pagoAntes = pagoDoFiado(f);
      falta -= parte;
      var taxa = falta === 0 ? taxaTotal - taxaUsada : proporcao(taxaTotal, parte, valor);
      taxaUsada += taxa;
      f.recebimentos.push({
        id: recebimentoId, data: dataLocal(ms), hora: horaLocal(ms), forma: forma, valor_centavos: parte,
        custo_centavos: proporcao(f.custo_centavos, pagoAntes + parte, f.valor_centavos) - somar(f.recebimentos, "custo_centavos"),
        sem_custo_centavos: proporcao(f.sem_custo_centavos, pagoAntes + parte, f.valor_centavos) - somar(f.recebimentos, "sem_custo_centavos"),
        taxa_centavos: taxa
      });
    });
    return recebimentoId;
  }

  /* Só o último recebimento do cliente pode ser desfeito (mantém a conta do custo exata). */
  function ultimoRecebimento(e, clienteId) {
    var maior = 0;
    e.fiados.forEach(function (f) {
      if (f.cliente_id === clienteId) {
        f.recebimentos.forEach(function (r) { maior = Math.max(maior, r.id); });
      }
    });
    return maior;
  }

  function desfazerRecebimento(e, clienteId) {
    var id = ultimoRecebimento(e, clienteId) || falhar("Não há recebimento para desfazer.");
    e.fiados.forEach(function (f) {
      f.recebimentos = f.recebimentos.filter(function (r) { return r.id !== id; });
    });
    return id;
  }

  function cancelarFiado(e, id) {
    var f = achar(e.fiados, id) || falhar("Fiado não encontrado.");
    if (f.cancelado) {
      falhar("Este fiado já foi apagado.");
    }
    if (f.recebimentos.length) {
      falhar("Este fiado já tem valor recebido. Desfaça o recebimento antes.");
    }
    devolverEstoque(e, f.itens);
    f.cancelado = true;
    return f;
  }

  function mensagemCobranca(e, clienteId) {
    var c = achar(e.clientes, clienteId) || falhar("Cliente não encontrado.");
    var linhas = ["Oi, " + c.nome.split(" ")[0] + "! Tudo bem?",
      "Passando para lembrar do valor de " + formatarReais(saldoDoCliente(e, clienteId)) + " que ficou anotado comigo" +
        (e.nome_banca ? " (" + e.nome_banca + ")" : "") + "."];
    if (e.pix.chave) {
      linhas.push("Se preferir, pode mandar pelo Pix: " + e.pix.chave + (e.pix.nome ? " (" + e.pix.nome + ")" : ""));
    }
    linhas.push("Obrigado!");
    return linhas.join("\n");
  }

  /* Sem número cadastrado o WhatsApp abre para a pessoa escolher a conversa. */
  function linkWhatsapp(telefone, mensagem) {
    return "https://wa.me/" + normalizarFone(telefone) + "?text=" + encodeURIComponent(mensagem);
  }

  /* ------------------------------------------------------------------ gastos da rua */
  function registrarGasto(e, d, ms) {
    exigirCentavos(d.valor_centavos, "valor do gasto", 1);
    var categoria = CATEGORIAS_GASTO.indexOf(d.categoria) >= 0 ? d.categoria : "Outro";
    var g = {
      id: novoId(e), data: dataLocal(ms), hora: horaLocal(ms), categoria: categoria,
      descricao: texto(d.descricao, 80), valor_centavos: d.valor_centavos
    };
    e.gastos.push(g);
    return g;
  }

  function apagarGasto(e, id) {
    var g = achar(e.gastos, id) || falhar("Gasto não encontrado.");
    e.gastos.splice(e.gastos.indexOf(g), 1);
    return g;
  }

  /* ------------------------------------------------------------------ resultado do dia */
  function resumoDoDia(e, data) {
    var r = {
      data: data, qtd_vendas: 0, vendido_centavos: 0, fiado_novo_centavos: 0, recebido_fiado_centavos: 0,
      entrou_centavos: 0, por_forma: { dinheiro: 0, pix: 0, cartao: 0 }, reposicao_centavos: 0, perdas_centavos: 0,
      taxa_centavos: 0, gastos_centavos: 0, compras_centavos: 0, sem_custo_centavos: 0, lucro_centavos: 0,
      meta_centavos: e.meta_diaria_centavos, meta_pct: 0
    };
    e.vendas.forEach(function (v) {
      if (v.data === data && !v.cancelada) {
        r.qtd_vendas += 1;
        r.vendido_centavos += v.total_centavos;
        r.entrou_centavos += v.total_centavos;
        r.por_forma[v.forma] += v.total_centavos;
        r.reposicao_centavos += v.custo_centavos;
        r.taxa_centavos += v.taxa_centavos;
        r.sem_custo_centavos += v.sem_custo_centavos;
      }
    });
    e.fiados.forEach(function (f) {
      if (f.cancelado) {
        return;
      }
      if (f.data === data) {
        r.qtd_vendas += 1;
        r.vendido_centavos += f.valor_centavos;
        r.fiado_novo_centavos += f.valor_centavos;
      }
      f.recebimentos.forEach(function (b) {
        if (b.data === data) {
          r.recebido_fiado_centavos += b.valor_centavos;
          r.entrou_centavos += b.valor_centavos;
          r.por_forma[b.forma] += b.valor_centavos;
          r.reposicao_centavos += b.custo_centavos;
          r.taxa_centavos += b.taxa_centavos;
          r.sem_custo_centavos += b.sem_custo_centavos;
        }
      });
    });
    e.perdas.forEach(function (p) {
      if (p.data === data) {
        r.perdas_centavos += p.custo_centavos;
        r.reposicao_centavos += p.custo_centavos;
      }
    });
    e.gastos.forEach(function (g) { r.gastos_centavos += g.data === data ? g.valor_centavos : 0; });
    e.compras.forEach(function (c) { r.compras_centavos += c.data === data && !c.desfeita ? c.total_centavos : 0; });
    r.lucro_centavos = r.entrou_centavos - r.reposicao_centavos - r.taxa_centavos - r.gastos_centavos;
    r.meta_pct = r.meta_centavos > 0 ? Math.floor(r.vendido_centavos * 100 / r.meta_centavos) : 0;
    return r;
  }

  function textoFechamento(e, data) {
    var r = resumoDoDia(e, data);
    var l = ["*Fechamento do dia" + (e.nome_banca ? " - " + e.nome_banca : "") + "*", formatarData(data), "",
      "Vendido: " + formatarReais(r.vendido_centavos) + " (" + r.qtd_vendas + (r.qtd_vendas === 1 ? " venda)" : " vendas)")];
    if (r.meta_centavos > 0) {
      l.push("Meta: " + formatarReais(r.meta_centavos) + " (" + r.meta_pct + "%)");
    }
    if (r.fiado_novo_centavos) {
      l.push("Ficou no fiado: " + formatarReais(r.fiado_novo_centavos));
    }
    if (r.recebido_fiado_centavos) {
      l.push("Recebido de fiado: " + formatarReais(r.recebido_fiado_centavos));
    }
    l.push("", "*Entrou: " + formatarReais(r.entrou_centavos) + "*");
    Object.keys(FORMAS).forEach(function (f) {
      if (r.por_forma[f]) {
        l.push("- " + FORMAS[f] + ": " + formatarReais(r.por_forma[f]));
      }
    });
    l.push("", "Separar para repor mercadoria: " + formatarReais(r.reposicao_centavos));
    if (r.taxa_centavos) {
      l.push("Taxa da maquininha: " + formatarReais(r.taxa_centavos));
    }
    l.push("Gastos da rua: " + formatarReais(r.gastos_centavos), "*Lucro livre: " + formatarReais(r.lucro_centavos) + "*");
    if (r.sem_custo_centavos) {
      l.push("(" + formatarReais(r.sem_custo_centavos) + " sem custo informado: o lucro real pode ser menor)");
    }
    l.push("", "Resumo para o meu controle, sem valor fiscal.");
    return l.join("\n");
  }

  /* ------------------------------------------------------------------ Pix copia e cola (padrão do Banco Central) */
  function cpfOuCnpjValido(d) {
    if (/^(\d)\1+$/.test(d)) {
      return false;
    }
    function digito(base, pesos) {
      var s = 0;
      for (var i = 0; i < pesos.length; i += 1) {
        s += parseInt(base.charAt(i), 10) * pesos[i];
      }
      s %= 11;
      return s < 2 ? 0 : 11 - s;
    }
    var p1 = d.length === 11 ? [10, 9, 8, 7, 6, 5, 4, 3, 2] : [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    var p2 = d.length === 11 ? [11].concat(p1) : [6].concat(p1);
    return digito(d, p1) === parseInt(d.charAt(p1.length), 10) && digito(d, p2) === parseInt(d.charAt(p2.length), 10);
  }

  /* Devolve a chave no formato do banco ou "" quando não parece uma chave Pix. */
  function normalizarChavePix(bruta) {
    var t = String(bruta || "").trim();
    var baixo = t.toLowerCase();
    var d = t.replace(/\D/g, "");
    if (!t || t.length > 77) {
      return "";
    }
    if (baixo.indexOf("@") >= 0) {
      return /^[a-z0-9._%+-]{1,64}@[a-z0-9.-]{1,180}\.[a-z]{2,24}$/.test(baixo) ? baixo : "";
    }
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(baixo)) {
      return baixo;
    }
    if (t.charAt(0) === "+") {
      return /^55\d{10,11}$/.test(d) ? "+" + d : "";
    }
    if ((d.length === 11 || d.length === 14) && cpfOuCnpjValido(d)) {
      return d;
    }
    if (/^\d{3}\.\d{3}\.\d{3}-\d{2}$/.test(t) || /^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/.test(t)) {
      return "";
    }
    if (d.length === 10 || d.length === 11) {
      return "+55" + d;
    }
    return /^55\d{10,11}$/.test(d) ? "+" + d : "";
  }

  function textoSimples(v, limite) {
    var t = String(v || "");
    t = typeof t.normalize === "function" ? t.normalize("NFKD") : t;
    return t.replace(/[\u0300-\u036f]/g, "").replace(/[^\x00-\x7f]/g, "").replace(/[^A-Za-z0-9 ]/g, " ").replace(/\s+/g, " ").trim().slice(0, limite).trim();
  }

  function crc16(t) {
    var crc = 0xffff;
    for (var i = 0; i < t.length; i += 1) {
      crc ^= t.charCodeAt(i) << 8;
      for (var b = 0; b < 8; b += 1) {
        crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
      }
    }
    return ("000" + crc.toString(16).toUpperCase()).slice(-4);
  }

  function tlv(id, valor) {
    return id + dois(valor.length) + valor;
  }

  function pixCopiaECola(pix, centavos) {
    var chave = normalizarChavePix(pix.chave);
    var nome = textoSimples(pix.nome, 25);
    var cidade = textoSimples(pix.cidade, 15);
    if (!chave || !nome || !cidade) {
      return "";
    }
    exigirCentavos(centavos, "valor do Pix", 1);
    var corpo = tlv("00", "01") + tlv("26", tlv("00", "br.gov.bcb.pix") + tlv("01", chave)) + tlv("52", "0000") +
      tlv("53", "986") + tlv("54", Math.floor(centavos / 100) + "." + dois(centavos % 100)) + tlv("58", "BR") +
      tlv("59", nome) + tlv("60", cidade) + tlv("62", tlv("05", "***")) + "6304";
    return corpo + crc16(corpo);
  }

  /* ------------------------------------------------------------------ cópia de segurança (arquivo .json) */
  function gerarBackup(e, ms) {
    var dados = {};
    Object.keys(dadosVazios()).forEach(function (k) { dados[k] = e[k]; });
    return {
      app: TIPO_BACKUP, versao_formato: VERSAO_FORMATO, exportado_em: new Date(ms).toISOString(),
      dados: JSON.parse(JSON.stringify(dados))
    };
  }

  /* Confere TUDO antes de aceitar: um arquivo estranho ou mexido é recusado inteiro e nada muda no celular. */
  function lerBackup(obj) {
    var RUIM = "Este arquivo não é uma cópia do Fluxo Camelô ou está danificado. Nada foi alterado.";
    var ids = {};
    var maiorId = 1;
    function ruim() {
      falhar(RUIM);
    }
    if (!obj || typeof obj !== "object" || obj.app !== TIPO_BACKUP || !obj.dados || typeof obj.dados !== "object") {
      ruim();
    }
    if (obj.versao_formato !== VERSAO_FORMATO) {
      falhar("Esta cópia foi feita por uma versão mais nova do aplicativo. Atualize o aplicativo e tente de novo.");
    }
    function num(v, max, min) {
      return ehInteiro(v) && v >= (min || 0) && v <= (max || MAX_CENTAVOS) ? v : ruim();
    }
    function logico(v) {
      return typeof v === "boolean" ? v : ruim();
    }
    function txt(v, limite) {
      return typeof v === "string" ? texto(v, limite) : ruim();
    }
    function dataOk(v) {
      return typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v) ? v : ruim();
    }
    function horaOk(v) {
      return typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : ruim();
    }
    function formaOk(v) {
      return typeof v === "string" && Object.prototype.hasOwnProperty.call(FORMAS, v) ? v : ruim();
    }
    function idDe(tipo, v) {
      num(v, 1e12, 1);
      ids[tipo] = ids[tipo] || {};
      if (ids[tipo][v]) {
        ruim();
      }
      ids[tipo][v] = true;
      maiorId = Math.max(maiorId, v);
      return v;
    }
    function existe(tipo, v) {
      return ids[tipo] && ids[tipo][v] ? v : ruim();
    }
    function lista(v, fn) {
      if (!Array.isArray(v) || v.length > 200000) {
        ruim();
      }
      return v.map(function (x) {
        return x && typeof x === "object" ? fn(x) : ruim();
      });
    }
    function itemDe(i) {
      return {
        produto_id: i.produto_id === 0 ? 0 : existe("produto", i.produto_id), nome: txt(i.nome, 60), qtd: num(i.qtd, MAX_QTD, 1),
        preco_centavos: num(i.preco_centavos), custo_centavos: num(i.custo_centavos), custo_conhecido: logico(i.custo_conhecido),
        baixa_qtd: num(i.baixa_qtd, MAX_QTD), baixa_custo_centavos: num(i.baixa_custo_centavos)
      };
    }
    var b = obj.dados;
    var s = dadosVazios();
    s.nome_banca = txt(b.nome_banca, 60);
    s.meta_diaria_centavos = num(b.meta_diaria_centavos);
    s.taxa_cartao_bp = num(b.taxa_cartao_bp, MAX_TAXA_BP);
    if (!b.pix || typeof b.pix !== "object") {
      ruim();
    }
    s.pix = { chave: txt(b.pix.chave, 77), nome: txt(b.pix.nome, 60), cidade: txt(b.pix.cidade, 40) };
    if (s.pix.chave && !normalizarChavePix(s.pix.chave)) {
      ruim();
    }
    s.produtos = lista(b.produtos, function (p) {
      return {
        id: idDe("produto", p.id), nome: txt(p.nome, 60), preco_centavos: num(p.preco_centavos), qtd: num(p.qtd, MAX_QTD),
        custo_estoque_centavos: num(p.custo_estoque_centavos),
        custo_ref_centavos: p.custo_ref_centavos === null ? null : num(p.custo_ref_centavos),
        minimo: num(p.minimo, MAX_QTD), favorito: logico(p.favorito), comprado: logico(p.comprado), ativo: logico(p.ativo)
      };
    });
    s.clientes = lista(b.clientes, function (c) {
      return { id: idDe("cliente", c.id), nome: txt(c.nome, 60), telefone: normalizarFone(txt(c.telefone, 30)) };
    });
    s.compras = lista(b.compras, function (c) {
      return {
        id: idDe("compra", c.id), produto_id: existe("produto", c.produto_id), produto_nome: txt(c.produto_nome, 60),
        data: dataOk(c.data), hora: horaOk(c.hora), qtd: num(c.qtd, MAX_QTD, 1), total_centavos: num(c.total_centavos),
        desfeita: logico(c.desfeita), apos_qtd: num(c.apos_qtd, MAX_QTD), apos_custo_centavos: num(c.apos_custo_centavos),
        antes_ref_centavos: c.antes_ref_centavos === null ? null : num(c.antes_ref_centavos), antes_comprado: logico(c.antes_comprado)
      };
    });
    s.vendas = lista(b.vendas, function (v) {
      return {
        id: idDe("venda", v.id), data: dataOk(v.data), hora: horaOk(v.hora), itens: lista(v.itens, itemDe),
        total_centavos: num(v.total_centavos), custo_centavos: num(v.custo_centavos), sem_custo_centavos: num(v.sem_custo_centavos),
        taxa_centavos: num(v.taxa_centavos), forma: formaOk(v.forma), cancelada: logico(v.cancelada)
      };
    });
    s.fiados = lista(b.fiados, function (f) {
      var novo = {
        id: idDe("fiado", f.id), cliente_id: existe("cliente", f.cliente_id), data: dataOk(f.data), hora: horaOk(f.hora),
        descricao: txt(f.descricao, 160), itens: lista(f.itens, itemDe), valor_centavos: num(f.valor_centavos, 0, 1),
        custo_centavos: num(f.custo_centavos), sem_custo_centavos: num(f.sem_custo_centavos),
        recebimentos: lista(f.recebimentos, function (r) {
          maiorId = Math.max(maiorId, num(r.id, 1e12, 1));
          return {
            id: r.id, data: dataOk(r.data), hora: horaOk(r.hora), forma: formaOk(r.forma), valor_centavos: num(r.valor_centavos, 0, 1),
            custo_centavos: num(r.custo_centavos), sem_custo_centavos: num(r.sem_custo_centavos), taxa_centavos: num(r.taxa_centavos)
          };
        }),
        cancelado: logico(f.cancelado)
      };
      if (pagoDoFiado(novo) > novo.valor_centavos) {
        ruim();
      }
      return novo;
    });
    s.gastos = lista(b.gastos, function (g) {
      return {
        id: idDe("gasto", g.id), data: dataOk(g.data), hora: horaOk(g.hora), categoria: txt(g.categoria, 30),
        descricao: txt(g.descricao, 80), valor_centavos: num(g.valor_centavos)
      };
    });
    s.perdas = lista(b.perdas, function (p) {
      return {
        id: idDe("perda", p.id), data: dataOk(p.data), hora: horaOk(p.hora), produto_id: existe("produto", p.produto_id),
        produto_nome: txt(p.produto_nome, 60), qtd: num(p.qtd, MAX_QTD), custo_centavos: num(p.custo_centavos)
      };
    });
    s.prox_id = Math.max(maiorId, ehInteiro(b.prox_id) && b.prox_id > 0 && b.prox_id < 1e12 ? b.prox_id : 1);
    return s;
  }

  window.FluxoCameloNucleo = Object.freeze({
    FORMAS: Object.freeze(FORMAS),
    CATEGORIAS_GASTO: Object.freeze(CATEGORIAS_GASTO),
    ErroCamelo: ErroCamelo,
    lerCentavos: lerCentavos,
    lerQtd: lerQtd,
    lerTaxa: lerTaxa,
    formatarNumero: formatarNumero,
    formatarReais: formatarReais,
    formatarTaxa: formatarTaxa,
    formatarData: formatarData,
    formatarFone: formatarFone,
    proporcao: proporcao,
    dataLocal: dataLocal,
    somarDias: somarDias,
    texto: texto,
    dadosVazios: dadosVazios,
    achar: achar,
    acharProdutoPorNome: acharProdutoPorNome,
    cadastrarProduto: cadastrarProduto,
    editarProduto: editarProduto,
    tirarProduto: tirarProduto,
    registrarCompra: registrarCompra,
    compraPodeDesfazer: compraPodeDesfazer,
    desfazerCompra: desfazerCompra,
    contarDeNovo: contarDeNovo,
    itensAcabando: itensAcabando,
    registrarVenda: registrarVenda,
    cancelarVenda: cancelarVenda,
    descreverItens: descreverItens,
    notasSugeridas: notasSugeridas,
    normalizarFone: normalizarFone,
    registrarFiado: registrarFiado,
    restaDoFiado: restaDoFiado,
    saldoDoCliente: saldoDoCliente,
    clientesDevendo: clientesDevendo,
    receberFiado: receberFiado,
    ultimoRecebimento: ultimoRecebimento,
    desfazerRecebimento: desfazerRecebimento,
    cancelarFiado: cancelarFiado,
    mensagemCobranca: mensagemCobranca,
    linkWhatsapp: linkWhatsapp,
    registrarGasto: registrarGasto,
    apagarGasto: apagarGasto,
    resumoDoDia: resumoDoDia,
    textoFechamento: textoFechamento,
    normalizarChavePix: normalizarChavePix,
    pixCopiaECola: pixCopiaECola,
    gerarBackup: gerarBackup,
    lerBackup: lerBackup
  });
})();
