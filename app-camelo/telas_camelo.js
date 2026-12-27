/* Fluxo Camelô & Ambulante — telas do aplicativo (DOM seguro: só createElement/textContent, zero estilo inline).
 * Quem chama entrega o estado, como salvar e se pode gravar. O aplicativo (/app-camelo/) liga a licença e a cópia de
 * segurança; a demonstração (/demo/camelo/) liga dados fictícios e o passeio guiado. */
(function () {
  "use strict";

  var N = window.FluxoCameloNucleo;
  var ABAS = [["vender", "Vender"], ["hoje", "Hoje"], ["compras", "Compras"], ["fiado", "Fiado"], ["gastos", "Gastos"]];
  var ITENS_POR_LISTA = 30;
  var SVG = "http://www.w3.org/2000/svg";
  var ICONES = {
    vender: ["M4 7h16l-1.5 11h-13z", "M8 7a4 4 0 0 1 8 0"],
    hoje: ["M4 20V10", "M10 20V4", "M16 20v-7", "M21 20H3"],
    compras: ["M3 8l9-5 9 5v8l-9 5-9-5z", "M3 8l9 5 9-5", "M12 13v8"],
    fiado: ["M6 3h12v18H6z", "M9 8h6", "M9 12h6", "M9 16h3"],
    gastos: ["M3 7h18v11H3z", "M3 11h18", "M7 15h3"]
  };

  /* h("button.btn", {type: "button", onclick: fn}, "texto", outroNo) */
  function h(alvo, atributos) {
    var partes = alvo.split(".");
    var no = document.createElement(partes[0]);
    if (partes.length > 1) {
      no.className = partes.slice(1).join(" ");
    }
    Object.keys(atributos || {}).forEach(function (k) {
      var v = atributos[k];
      if (v === null || v === undefined || v === false) {
        return;
      }
      if (typeof v === "function") {
        no.addEventListener(k.slice(2), v);
      } else if (k === "value" || k === "checked" || k === "max") {
        no[k] = v;
      } else {
        no.setAttribute(k, v === true ? "" : String(v));
      }
    });
    for (var i = 2; i < arguments.length; i += 1) {
      juntar(no, arguments[i]);
    }
    return no;
  }

  function juntar(no, filho) {
    if (Array.isArray(filho)) {
      filho.forEach(function (f) { juntar(no, f); });
    } else if (filho !== null && filho !== undefined && filho !== false) {
      no.appendChild(typeof filho === "object" ? filho : document.createTextNode(String(filho)));
    }
  }

  function limpar(no) {
    while (no.firstChild) {
      no.removeChild(no.firstChild);
    }
  }

  function icone(nome) {
    var s = document.createElementNS(SVG, "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    s.setAttribute("class", "icone");
    s.setAttribute("aria-hidden", "true");
    ICONES[nome].forEach(function (d) {
      var p = document.createElementNS(SVG, "path");
      p.setAttribute("d", d);
      s.appendChild(p);
    });
    return s;
  }

  function reais(c) {
    return N.formatarReais(c);
  }

  /* Aviso curto. Dentro de uma janela aberta ele vai junto (senão ficaria escondido atrás dela). */
  var aviso = null;
  var avisoTempo = 0;

  function avisar(mensagem) {
    if (!aviso) {
      aviso = h("div.aviso-curto", { role: "status", "aria-live": "polite" });
    }
    (document.querySelector("dialog[open]") || document.body).appendChild(aviso);
    aviso.textContent = mensagem;
    aviso.hidden = false;
    window.clearTimeout(avisoTempo);
    avisoTempo = window.setTimeout(function () { aviso.hidden = true; }, 4200);
  }

  function soltarAviso(janela) {
    if (aviso && janela.contains(aviso)) {
      document.body.appendChild(aviso);
    }
  }

  function criar(op) {
    var aba = "vender";
    var carrinho = []; /* [{chave, produto_id, nome, qtd, preco_centavos, custo_unit_centavos}] */
    var totalCombinado = null;
    var verTodos = false;
    var dia = N.dataLocal(Date.now());
    var limites = {};
    var painel = null;
    var aoFechar = null;
    var contador = 0;

    /* ---------------------------------------------------------------- apoio */
    function est() {
      return op.obter();
    }

    /* Roda uma regra do núcleo, salva e redesenha. Erro de digitação vira aviso; nada fica gravado pela metade. */
    function gravar(fn, mensagem) {
      if (op.permitir && !op.permitir()) {
        return null;
      }
      var saida;
      try {
        saida = fn(est(), Date.now());
      } catch (erro) {
        if (erro && erro.name === "ErroCamelo") {
          avisar(erro.message);
          return null;
        }
        throw erro;
      }
      op.salvar();
      if (mensagem) {
        avisar(mensagem);
      }
      desenhar();
      return saida;
    }

    function evento(nome, dados) {
      if (op.aoEvento) {
        op.aoEvento(nome, dados || {});
      }
    }

    function campo(rotulo, entrada, ajuda) {
      contador += 1;
      var id = entrada.id || "cm-campo-" + contador;
      entrada.id = id;
      return h("div.campo", null, h("label", { "for": id }, rotulo), entrada, ajuda ? h("small.suave", null, ajuda) : null);
    }

    function dinheiro(atributos) {
      return h("input", Object.assign({ type: "text", inputmode: "decimal", autocomplete: "off", placeholder: "0,00", maxlength: "14" }, atributos || {}));
    }

    function numero(atributos) {
      return h("input", Object.assign({ type: "text", inputmode: "numeric", autocomplete: "off", maxlength: "6" }, atributos || {}));
    }

    /* Campo opcional: vazio = null; preenchido errado = avisa e devolve undefined. */
    function lerOpcional(entrada, rotulo) {
      if (!entrada.value.trim()) {
        return null;
      }
      return lerObrigatorio(entrada, rotulo);
    }

    function lerObrigatorio(entrada, rotulo) {
      var v = N.lerCentavos(entrada.value);
      if (v === null) {
        avisar("Confira o valor: " + rotulo + ".");
        entrada.focus();
        return undefined;
      }
      return v;
    }

    function escolha(nome, opcoes, atual, aoMudar) {
      return h("div.escolha", { role: "group", "aria-label": nome }, opcoes.map(function (o) {
        return h("button.escolha-btn", {
          type: "button", "data-valor": o[0], "aria-pressed": o[0] === atual ? "true" : "false",
          onclick: function () {
            Array.prototype.forEach.call(this.parentNode.children, function (b) {
              b.setAttribute("aria-pressed", b === this ? "true" : "false");
            }, this);
            aoMudar(o[0]);
          }
        }, o[1]);
      }));
    }

    function fecharPainel() {
      if (painel) {
        var fim = aoFechar;
        var p = painel;
        painel = null;
        aoFechar = null;
        soltarAviso(p);
        if (p.open) {
          p.close();
        }
        p.remove();
        if (fim) {
          fim();
        }
      }
    }

    function abrirPainel(titulo, conteudo, nome, fim) {
      fecharPainel();
      var id = "cm-painel-titulo";
      painel = h("dialog.painel", { "aria-labelledby": id, "data-painel": nome },
        h("div.painel-cab", null, h("h2", { id: id }, titulo),
          h("button.btn.btn-claro.btn-peq", { type: "button", "data-fechar": true, onclick: fecharPainel }, "Fechar")),
        conteudo);
      aoFechar = fim || null;
      var este = painel;
      este.addEventListener("close", function () {
        if (painel === este) {
          fecharPainel(); /* tecla Esc ou gesto de voltar */
        }
      });
      op.raiz.appendChild(painel);
      if (typeof painel.showModal === "function") {
        painel.showModal();
      } else {
        painel.setAttribute("open", "");
      }
      return painel;
    }

    function confirmar(titulo, texto, rotulo, aoConfirmar) {
      abrirPainel(titulo, [h("p", null, texto), h("div.botoes", null,
        h("button.btn.btn-perigo", { type: "button", "data-confirmar": true, onclick: function () { fecharPainel(); aoConfirmar(); } }, rotulo),
        h("button.btn.btn-claro", { type: "button", onclick: fecharPainel }, "Voltar"))], "confirmar");
    }

    function lista(nome, itens, desenharItem, vazio) {
      if (!itens.length) {
        return h("p.vazio", null, vazio);
      }
      var limite = limites[nome] || ITENS_POR_LISTA;
      return [h("ul.lista", { "data-lista": nome }, itens.slice(0, limite).map(desenharItem)),
        itens.length > limite ? h("button.btn.btn-claro.btn-largo", {
          type: "button", onclick: function () { limites[nome] = limite + ITENS_POR_LISTA; desenhar(); }
        }, "Ver mais (" + (itens.length - limite) + ")") : null];
    }

    function linha(rotulo, valor, classe, marca) {
      return h("div.linha" + (classe ? "." + classe : ""), null, h("span", null, rotulo), h("strong", { "data-valor-de": marca }, valor));
    }

    /* ---------------------------------------------------------------- aba Vender */
    function somaCarrinho() {
      return carrinho.reduce(function (s, i) { return s + i.qtd * i.preco_centavos; }, 0);
    }

    function totalCarrinho() {
      return totalCombinado === null ? somaCarrinho() : totalCombinado;
    }

    function limparCarrinho() {
      carrinho = [];
      totalCombinado = null;
    }

    function por(item) {
      var ja = carrinho.filter(function (i) { return i.chave === item.chave; })[0];
      totalCombinado = null;
      if (ja) {
        ja.qtd += 1;
      } else {
        carrinho.push(Object.assign({ qtd: 1 }, item));
      }
      desenhar();
      evento("item", { nome: item.nome });
    }

    function porProduto(p) {
      por({ chave: "p" + p.id, produto_id: p.id, nome: p.nome, preco_centavos: p.preco_centavos });
    }

    function mudarQtd(item, delta) {
      item.qtd += delta;
      totalCombinado = null;
      if (item.qtd < 1) {
        carrinho.splice(carrinho.indexOf(item), 1);
      }
      desenhar();
    }

    function dadosVenda() {
      return {
        itens: carrinho.map(function (i) {
          return { produto_id: i.produto_id || 0, nome: i.nome, qtd: i.qtd, preco_centavos: i.preco_centavos, custo_unit_centavos: i.custo_unit_centavos };
        }),
        total_centavos: totalCarrinho()
      };
    }

    function vender(forma) {
      var dados = dadosVenda();
      dados.forma = forma;
      var venda = gravar(function (e, ms) {
        var v = N.registrarVenda(e, dados, ms);
        limparCarrinho();
        return v;
      });
      if (!venda) {
        return;
      }
      evento("venda", { forma: forma, total_centavos: venda.total_centavos });
      abrirRecebimento(venda);
    }

    function desfazerVenda(venda) {
      fecharPainel();
      gravar(function (e) { return N.cancelarVenda(e, venda.id); }, "Venda desfeita. O item voltou para a sua mercadoria.");
    }

    function abrirRecebimento(v) {
      var corpo = [h("p.valor-gigante", { "data-total-venda": v.total_centavos }, reais(v.total_centavos))];
      if (v.forma === "dinheiro") {
        corpo.push(calculadoraTroco(v.total_centavos));
      } else if (v.forma === "pix") {
        corpo.push(blocoPix(v.total_centavos));
      } else {
        corpo.push(h("p", null, "Passe " + reais(v.total_centavos) + " na sua maquininha."),
          v.taxa_centavos ? h("p.suave", null, "Taxa descontada do seu lucro: " + reais(v.taxa_centavos) + ".") : null);
      }
      corpo.push(h("div.botoes", null,
        h("button.btn.btn-primario.btn-largo", { type: "button", "data-pronto": true, onclick: fecharPainel }, "Pronto, próxima venda"),
        h("button.btn.btn-claro.btn-largo", { type: "button", "data-desfazer": true, onclick: function () { desfazerVenda(v); } },
          v.forma === "pix" ? "O Pix não caiu: desfazer venda" : "Desfazer venda")));
      abrirPainel("Venda anotada", corpo, "recebimento", function () { evento("recebimento-fechado", { forma: v.forma }); });
    }

    function calculadoraTroco(total) {
      var saida = h("p.troco", { "aria-live": "polite", "data-troco": "" }, "Toque na nota que o cliente deu.");
      var outro = dinheiro({ "aria-label": "Outro valor recebido", placeholder: "Outro valor" });
      function mostrar(recebido) {
        var troco = recebido - total;
        saida.className = "troco " + (troco < 0 ? "troco-falta" : "troco-ok");
        saida.setAttribute("data-troco", String(troco));
        saida.textContent = troco < 0 ? "Faltam " + reais(-troco) : (troco === 0 ? "Sem troco" : "Troco: " + reais(troco));
        evento("troco", { troco_centavos: troco });
      }
      outro.addEventListener("input", function () {
        var v = N.lerCentavos(outro.value);
        if (v !== null) {
          mostrar(v);
        }
      });
      return h("div.troco-bloco", null, h("div.notas", null,
        h("button.btn.btn-nota", { type: "button", "data-nota": total, onclick: function () { mostrar(total); } }, "Certinho"),
        N.notasSugeridas(total).map(function (n) {
          return h("button.btn.btn-nota", { type: "button", "data-nota": n, onclick: function () { mostrar(n); } }, reais(n).replace(",00", ""));
        })), outro, saida);
    }

    function blocoPix(total) {
      var pix = est().pix;
      var codigo = N.pixCopiaECola(pix, total);
      if (!pix.chave) {
        return h("div", null, h("p", null, "Cadastre a sua chave uma vez e o QR Code com o valor aparece aqui."),
          h("button.btn.btn-destaque.btn-largo", { type: "button", onclick: function () { fecharPainel(); abrirAjustes("pix"); } }, "Cadastrar minha chave Pix"));
      }
      var qr = h("div.qr");
      if (codigo && window.FluxoQR) {
        try {
          qr.appendChild(window.FluxoQR.criarSvg(codigo, "QR Code Pix de " + reais(total)));
        } catch (_e) {
          qr = null; /* sem o desenho, a chave e o copia e cola continuam na tela */
        }
      } else {
        qr = null;
      }
      return h("div.pix-bloco", null, qr, h("p.chave-pix", { "data-chave-pix": true }, "Chave: " + pix.chave),
        h("div.botoes", null,
          codigo ? h("button.btn.btn-claro", { type: "button", "data-copiar-pix": codigo, onclick: function () { copiar(codigo, "Pix copia e cola copiado com o valor certo."); } }, "Copiar Pix copia e cola") : null,
          h("button.btn.btn-claro", { type: "button", onclick: function () { copiar(pix.chave, "Chave Pix copiada."); } }, "Copiar só a chave")),
        h("p.suave", null, "Confira no aplicativo do seu banco se o dinheiro caiu antes de entregar."));
    }

    function abrirValorLivre() {
      var nome = h("input", { type: "text", maxlength: "60", autocomplete: "off", placeholder: "Ex.: capinha, meia, brinquedo", "data-livre-nome": true });
      var valor = dinheiro({ "data-livre-valor": true });
      var custo = dinheiro({ "data-livre-custo": true });
      abrirPainel("Valor livre", h("form", {
        "data-form": "livre", onsubmit: function (ev) {
          ev.preventDefault();
          var v = lerObrigatorio(valor, "quanto você vendeu");
          if (v === undefined) {
            return;
          }
          if (v < 1) {
            avisar("Digite quanto você vendeu.");
            return;
          }
          var c = lerOpcional(custo, "quanto custou para você");
          if (c === undefined) {
            return;
          }
          fecharPainel();
          contador += 1;
          por({ chave: "livre" + contador, produto_id: 0, nome: N.texto(nome.value, 60) || "Valor livre", preco_centavos: v, custo_unit_centavos: c });
        }
      }, campo("Quanto você vendeu? (R$)", valor), campo("O que era? (opcional)", nome),
      campo("Quanto custou para você? (opcional)", custo, "Com o custo, o seu lucro do dia sai certo."),
      h("button.btn.btn-primario.btn-largo", { type: "submit" }, "Colocar na venda")), "livre");
      valor.focus();
    }

    function abrirMudarTotal() {
      var valor = dinheiro({ value: N.formatarNumero(totalCarrinho()), "data-total-combinado": true });
      abrirPainel("Combinou outro valor?", h("form", {
        "data-form": "total", onsubmit: function (ev) {
          ev.preventDefault();
          var v = lerObrigatorio(valor, "total combinado");
          if (v === undefined) {
            return;
          }
          if (v < 1) {
            avisar("Digite o total combinado.");
            return;
          }
          totalCombinado = v;
          fecharPainel();
          desenhar();
        }
      }, campo("Total combinado (R$)", valor), h("button.btn.btn-primario.btn-largo", { type: "submit" }, "Usar este total")), "total");
      valor.select();
    }

    function telaVender() {
      var e = est();
      var ativos = e.produtos.filter(function (p) { return p.ativo; });
      var favoritos = ativos.filter(function (p) { return p.favorito; });
      var mostrar = verTodos || !favoritos.length ? ativos : favoritos;
      var acabando = N.itensAcabando(e);
      var r = N.resumoDoDia(e, N.dataLocal(Date.now()));
      return [
        h("button.faixa-dia", { type: "button", "data-ir": "hoje", onclick: function () { irPara("hoje"); } },
          h("span", null, "Vendido hoje"), h("strong", { "data-vendido-hoje": r.vendido_centavos }, reais(r.vendido_centavos)),
          r.meta_centavos ? h("span", null, "Meta " + reais(r.meta_centavos) + " · " + r.meta_pct + "%") : h("span", null, "Ver lucro do dia")),
        acabando.length ? h("button.alerta", { type: "button", "data-acabando": acabando.length, onclick: function () { irPara("compras"); } },
          "Acabando: " + acabando.slice(0, 3).map(function (p) { return p.nome + " (" + p.qtd + ")"; }).join(", ") + (acabando.length > 3 ? " e mais " + (acabando.length - 3) : "")) : null,
        carrinho.length ? null : h("p.dica", null, "1. Toque no item. 2. Toque em como recebeu. Pronto!"),
        h("div.teclas", null,
          mostrar.map(function (p) {
            return h("button.tecla", { type: "button", "data-item": p.id, onclick: function () { porProduto(p); } },
              h("span.tecla-nome", null, p.nome), h("strong", null, reais(p.preco_centavos)),
              p.comprado ? h("span.tecla-qtd" + (p.qtd <= p.minimo ? ".tecla-baixa" : ""), null, p.qtd > 0 ? "Tem " + p.qtd : "Acabou") : null);
          }),
          h("button.tecla.tecla-livre", { type: "button", "data-valor-livre": true, onclick: abrirValorLivre }, h("span.tecla-nome", null, "Valor livre"), h("strong", null, "R$ ?")),
          h("button.tecla.tecla-nova", { type: "button", "data-novo-item": true, onclick: function () { abrirItem(null); } }, h("span.tecla-nome", null, "+ Novo item"))),
        ativos.length > favoritos.length && favoritos.length ? h("button.btn.btn-claro.btn-largo", {
          type: "button", "data-ver-todos": true, onclick: function () { verTodos = !verTodos; desenhar(); }
        }, verTodos ? "Ver só os favoritos" : "Ver todos os itens (" + ativos.length + ")") : null,
        carrinho.length ? barraVenda() : null
      ];
    }

    function barraVenda() {
      return h("section.barra-venda", { "aria-label": "Venda atual" },
        h("ul.venda-itens", null, carrinho.map(function (i) {
          return h("li", null, h("span.venda-nome", null, i.nome),
            h("span.passos", null,
              h("button.passo", { type: "button", "aria-label": "Tirar 1 " + i.nome, onclick: function () { mudarQtd(i, -1); } }, "−"),
              h("strong", null, i.qtd),
              h("button.passo", { type: "button", "aria-label": "Mais 1 " + i.nome, onclick: function () { mudarQtd(i, 1); } }, "+")),
            h("span.venda-valor", null, reais(i.qtd * i.preco_centavos)));
        })),
        h("div.venda-total", null,
          h("span", null, "Total"), h("strong", { "data-total": totalCarrinho(), "aria-live": "polite" }, reais(totalCarrinho())),
          h("button.btn.btn-claro.btn-peq", { type: "button", "data-mudar-total": true, onclick: abrirMudarTotal }, "Mudar valor")),
        h("div.pagar", null,
          h("button.pagar-btn.pagar-dinheiro", { type: "button", "data-pagar": "dinheiro", onclick: function () { vender("dinheiro"); } }, "Dinheiro"),
          h("button.pagar-btn.pagar-pix", { type: "button", "data-pagar": "pix", onclick: function () { vender("pix"); } }, "Pix"),
          h("button.pagar-btn.pagar-cartao", { type: "button", "data-pagar": "cartao", onclick: function () { vender("cartao"); } }, "Cartão")),
        h("div.venda-extra", null,
          h("button.btn.btn-claro.btn-peq", { type: "button", "data-pagar": "fiado", onclick: function () { abrirNovoFiado(true); } }, "Deixar no fiado"),
          h("button.btn.btn-claro.btn-peq", { type: "button", "data-limpar-venda": true, onclick: function () { limparCarrinho(); desenhar(); } }, "Limpar")));
    }

    /* ---------------------------------------------------------------- itens */
    function abrirItem(p) {
      var nome = h("input", { type: "text", maxlength: "60", autocomplete: "off", value: p ? p.nome : "", "data-item-nome": true });
      var preco = dinheiro({ value: p ? N.formatarNumero(p.preco_centavos) : "", "data-item-preco": true });
      var custo = dinheiro({ "data-item-custo": true });
      var minimo = numero({ value: p ? p.minimo : 3 });
      var favorito = h("input", { type: "checkbox", checked: p ? p.favorito : true });
      abrirPainel(p ? "Editar item" : "Novo item", [h("form", {
        "data-form": "item", onsubmit: function (ev) {
          ev.preventDefault();
          var v = lerObrigatorio(preco, "preço de venda");
          var c = p ? null : lerOpcional(custo, "quanto custou para você");
          var m = /^\d{1,6}$/.test(minimo.value.trim()) ? parseInt(minimo.value, 10) : -1;
          if (v === undefined || c === undefined) {
            return;
          }
          var ok = gravar(function (e) {
            var dados = { nome: nome.value, preco_centavos: v, custo_unit_centavos: c, minimo: m, favorito: favorito.checked };
            return p ? N.editarProduto(e, p.id, dados) : N.cadastrarProduto(e, dados);
          }, "Item salvo.");
          if (ok) {
            fecharPainel();
          }
        }
      }, campo("Nome do item", nome), campo("Por quanto você vende? (R$)", preco),
      p ? null : campo("Quanto custa cada um para você? (opcional)", custo, "Se comprou um lote, use a aba Compras: a conta sai sozinha."),
      campo("Avisar quando restar", minimo),
      h("label.marcar", null, favorito, h("span", null, "Mostrar na tela de venda")),
      h("button.btn.btn-primario.btn-largo", { type: "submit" }, "Salvar item")),
      p ? h("div.botoes", null,
        h("button.btn.btn-claro", { type: "button", "data-contar": p.id, onclick: function () { abrirContagem(p); } }, "Contar de novo"),
        h("button.btn.btn-claro", {
          type: "button", onclick: function () {
            confirmar("Tirar " + p.nome + "?", "O item sai da tela. As vendas antigas continuam guardadas.", "Tirar item", function () {
              carrinho = carrinho.filter(function (i) { return i.produto_id !== p.id; });
              gravar(function (e) { return N.tirarProduto(e, p.id); }, "Item tirado.");
            });
          }
        }, "Tirar item")) : null], "item");
    }

    function abrirContagem(p) {
      var qtd = numero({ value: p.qtd, "data-contagem": true });
      abrirPainel("Contar de novo: " + p.nome, h("form", {
        "data-form": "contagem", onsubmit: function (ev) {
          ev.preventDefault();
          var v = /^\d{1,6}$/.test(qtd.value.trim()) ? parseInt(qtd.value, 10) : -1;
          if (gravar(function (e, ms) { return N.contarDeNovo(e, p.id, v, ms); }, "Quantidade corrigida.")) {
            fecharPainel();
          }
        }
      }, campo("Quantos você tem agora?", qtd, "Se faltar mercadoria, o custo do que sumiu entra no resultado de hoje."),
      h("button.btn.btn-primario.btn-largo", { type: "submit" }, "Corrigir")), "contagem");
      qtd.select();
    }

    /* ---------------------------------------------------------------- aba Hoje */
    function telaHoje() {
      var e = est();
      var hoje = N.dataLocal(Date.now());
      var r = N.resumoDoDia(e, dia);
      var vendas = e.vendas.filter(function (v) { return v.data === dia; }).slice().reverse();
      return [
        h("div.dia-nav", null,
          h("button.btn.btn-claro.btn-peq", { type: "button", "aria-label": "Dia anterior", onclick: function () { dia = N.somarDias(dia, -1); desenhar(); } }, "◀"),
          h("strong", null, dia === hoje ? "Hoje, " + N.formatarData(dia) : N.formatarData(dia)),
          h("button.btn.btn-claro.btn-peq", { type: "button", "aria-label": "Próximo dia", disabled: dia >= hoje, onclick: function () { dia = N.somarDias(dia, 1); desenhar(); } }, "▶")),
        h("section.cartao", null, h("div.cab", null, h("h2", null, "Vendido x meta"),
          h("button.btn.btn-claro.btn-peq", { type: "button", "data-mudar-meta": true, onclick: function () { abrirAjustes("meta"); } }, r.meta_centavos ? "Mudar meta" : "Definir meta")),
          h("p.valor-gigante", { "data-vendido": r.vendido_centavos }, reais(r.vendido_centavos)),
          r.meta_centavos ? [h("progress.meta", { max: 100, value: Math.min(100, r.meta_pct), "aria-label": "Meta do dia" }),
            h("p", null, r.meta_pct >= 100 ? "Meta batida! " + r.meta_pct + "% de " + reais(r.meta_centavos) + "."
              : r.meta_pct + "% da meta. Faltam " + reais(r.meta_centavos - r.vendido_centavos) + ".")]
            : h("p.suave", null, "Defina quanto quer vender por dia e acompanhe aqui.")),
        h("section.cartao.lucro", null, h("h2", null, "Para onde vai o dinheiro que entrou"),
          linha("Entrou no dia", reais(r.entrou_centavos), "linha-forte", "entrou"),
          linha("Separar para repor mercadoria", reais(r.reposicao_centavos), "cor-repor", "reposicao"),
          r.taxa_centavos ? linha("Taxa da maquininha", reais(r.taxa_centavos), "cor-gasto", "taxa") : null,
          linha("Gastos da rua", reais(r.gastos_centavos), "cor-gasto", "gastos"),
          h("div.lucro-livre" + (r.lucro_centavos < 0 ? ".lucro-negativo" : ""), null, h("span", null, "Meu lucro livre para casa"),
            h("strong", { "data-lucro": r.lucro_centavos }, reais(r.lucro_centavos))),
          r.lucro_centavos < 0 ? h("p", null, "Ainda não cobriu a mercadoria e os gastos do dia.") : null,
          r.sem_custo_centavos ? h("p.alerta-texto", { "data-sem-custo": r.sem_custo_centavos }, reais(r.sem_custo_centavos) + " foram recebidos sem custo informado. O lucro real pode ser menor.") : null,
          r.fiado_novo_centavos ? h("p.suave", null, reais(r.fiado_novo_centavos) + " ficaram no fiado: só entram no lucro quando o cliente pagar.") : null,
          h("details", null, h("summary", null, "Ver os detalhes"),
            Object.keys(N.FORMAS).map(function (f) { return linha("Recebido em " + N.FORMAS[f], reais(r.por_forma[f]), "", f); }),
            linha("Recebido de fiado antigo ou de hoje", reais(r.recebido_fiado_centavos)),
            linha("Mercadoria perdida (já na reposição)", reais(r.perdas_centavos)),
            linha("Compras feitas neste dia", reais(r.compras_centavos)),
            h("p.suave", null, "A compra do lote não sai do lucro de uma vez: o custo de cada item é separado quando você vende."))),
        h("section.cartao", null, h("h2", null, "Fechamento do dia"),
          h("div.botoes", null,
            h("button.btn.btn-primario.btn-largo", { type: "button", "data-copiar-fechamento": true, onclick: function () { copiar(N.textoFechamento(est(), dia), "Fechamento copiado. Cole na conversa que quiser."); evento("fechamento"); } }, "Copiar fechamento para o WhatsApp"),
            op.compartilharCopia ? h("button.btn.btn-claro.btn-largo", { type: "button", "data-guardar-copia": true, onclick: op.compartilharCopia }, "Guardar cópia de segurança") : null)),
        h("section.cartao", null, h("h2", null, "Vendas do dia"),
          lista("vendas", vendas, function (v) {
            return h("li" + (v.cancelada ? ".desfeito" : ""), null,
              h("div", null, h("strong", null, reais(v.total_centavos)), h("span.suave", null, v.hora + " · " + N.FORMAS[v.forma] + " · " + N.descreverItens(v.itens))),
              v.cancelada ? h("span.selo", null, "Desfeita") : h("button.btn.btn-claro.btn-peq", {
                type: "button", "data-desfazer-venda": v.id, onclick: function () {
                  confirmar("Desfazer esta venda?", reais(v.total_centavos) + " às " + v.hora + ". O item volta para a sua mercadoria.", "Desfazer venda", function () { desfazerVenda(v); });
                }
              }, "Desfazer"));
          }, "Nenhuma venda recebida neste dia."))
      ];
    }

    /* ---------------------------------------------------------------- aba Compras */
    function telaCompras() {
      var e = est();
      var ativos = e.produtos.filter(function (p) { return p.ativo; }).slice().sort(function (a, b) { return a.nome.localeCompare(b.nome, "pt-BR"); });
      var acabando = N.itensAcabando(e);
      var nome = h("input", { type: "text", maxlength: "60", autocomplete: "off", list: "cm-itens", placeholder: "Ex.: capinha de celular", "data-compra-nome": true });
      var qtd = numero({ placeholder: "Ex.: 20", "data-compra-qtd": true });
      var total = dinheiro({ placeholder: "Ex.: 120,00", "data-compra-total": true });
      var preco = dinheiro({ placeholder: "Ex.: 15,00", "data-compra-preco": true });
      var conta = h("p.conta", { "aria-live": "polite", "data-compra-conta": true }, "Digite a quantidade e o total: o custo de cada um aparece aqui.");
      function calcular() {
        var q = N.lerQtd(qtd.value);
        var t = N.lerCentavos(total.value);
        var v = N.lerCentavos(preco.value);
        if (!q || !t) {
          return;
        }
        var cada = N.proporcao(t, 1, q);
        conta.textContent = "Cada um sai por " + (cada * q === t ? "" : "cerca de ") + reais(cada) +
          (v ? (v > cada ? ". Vendendo a " + reais(v) + ", sobram " + reais(v - cada) + " por unidade." : ". Cuidado: por " + reais(v) + " você não tem lucro.") : ".");
      }
      nome.addEventListener("change", function () {
        var p = N.acharProdutoPorNome(est(), nome.value);
        if (p && !preco.value) {
          preco.value = N.formatarNumero(p.preco_centavos);
          calcular();
        }
      });
      [qtd, total, preco].forEach(function (c) { c.addEventListener("input", calcular); });
      return [
        acabando.length ? h("section.cartao.cartao-alerta", null, h("h2", null, "Hora de repor"), h("ul.lista", null, acabando.map(function (p) {
          return h("li", null, h("div", null, h("strong", null, p.nome), h("span.suave", null, p.qtd ? "Restam " + p.qtd : "Acabou")),
            h("button.btn.btn-claro.btn-peq", { type: "button", "data-repor": p.id, onclick: function () { nome.value = p.nome; preco.value = N.formatarNumero(p.preco_centavos); qtd.focus(); } }, "Repor"));
        }))) : null,
        h("section.cartao", null, h("h2", null, "Comprei mercadoria"), h("form", {
          "data-form": "compra", onsubmit: function (ev) {
            ev.preventDefault();
            var q = N.lerQtd(qtd.value);
            if (!q) {
              avisar("Digite quantas unidades vieram no lote.");
              qtd.focus();
              return;
            }
            var t = lerObrigatorio(total, "total pago na compra");
            var v = t === undefined ? undefined : lerOpcional(preco, "preço de venda");
            if (t === undefined || v === undefined) {
              return;
            }
            if (v === null && !N.acharProdutoPorNome(est(), nome.value)) {
              avisar("Digite por quanto você vai vender este item.");
              preco.focus();
              return;
            }
            var c = gravar(function (e2, ms) {
              return N.registrarCompra(e2, { nome: nome.value, qtd: q, total_centavos: t, preco_centavos: v === null ? undefined : v }, ms);
            });
            if (c) {
              avisar(q + " x " + c.produto_nome + " na sua mercadoria. Custo de cada: " + reais(N.proporcao(t, 1, q)) + ".");
              evento("compra", { qtd: q, total_centavos: t });
            }
          }
        }, h("datalist", { id: "cm-itens" }, ativos.map(function (p) { return h("option", { value: p.nome }); })),
        campo("O que você comprou?", nome), h("div.dupla", null, campo("Quantas unidades?", qtd), campo("Pagou quanto no total? (R$)", total)),
        campo("Vai vender cada um por (R$)", preco), conta,
        h("button.btn.btn-primario.btn-largo", { type: "submit" }, "Guardar compra"))),
        h("section.cartao", null, h("div.cab", null, h("h2", null, "Minha mercadoria"),
          h("button.btn.btn-claro.btn-peq", { type: "button", onclick: function () { abrirItem(null); } }, "+ Novo item")),
          linha("Dinheiro parado em mercadoria", reais(ativos.reduce(function (s, p) { return s + p.custo_estoque_centavos; }, 0)), "linha-forte", "estoque"),
          lista("itens", ativos, function (p) {
            return h("li", null, h("div", null, h("strong", null, p.nome),
              h("span.suave", null, (p.comprado ? "Tem " + p.qtd : "Sem compra anotada") + " · vende a " + reais(p.preco_centavos) + (p.custo_ref_centavos === null ? "" : " · custa " + reais(p.custo_ref_centavos)))),
              h("button.btn.btn-claro.btn-peq", { type: "button", "data-editar-item": p.id, onclick: function () { abrirItem(p); } }, "Editar"));
          }, "Nenhum item ainda. Anote a primeira compra acima.")),
        h("section.cartao", null, h("h2", null, "Últimas compras"), lista("compras", e.compras.slice().reverse(), function (c) {
          return h("li" + (c.desfeita ? ".desfeito" : ""), null, h("div", null, h("strong", null, c.qtd + " x " + c.produto_nome), h("span.suave", null, N.formatarData(c.data) + " · " + reais(c.total_centavos))),
            c.desfeita ? h("span.selo", null, "Desfeita") : (N.compraPodeDesfazer(e, c) ? h("button.btn.btn-claro.btn-peq", {
              type: "button", "data-desfazer-compra": c.id, onclick: function () {
                confirmar("Desfazer esta compra?", c.qtd + " x " + c.produto_nome + " por " + reais(c.total_centavos) + ".", "Desfazer compra", function () {
                  gravar(function (e2) { return N.desfazerCompra(e2, c.id); }, "Compra desfeita.");
                });
              }
            }, "Desfazer") : null));
        }, "Nenhuma compra anotada."))
      ];
    }

    /* ---------------------------------------------------------------- aba Fiado */
    function abrirNovoFiado(daVenda) {
      var e = est();
      var nome = h("input", { type: "text", maxlength: "60", autocomplete: "off", list: "cm-clientes", "data-fiado-nome": true });
      var fone = h("input", { type: "tel", maxlength: "20", autocomplete: "off", placeholder: "DDD + número", "data-fiado-fone": true });
      var valor = dinheiro({ "data-fiado-valor": true });
      var desc = h("input", { type: "text", maxlength: "160", autocomplete: "off", placeholder: "Ex.: 2 capinhas" });
      abrirPainel(daVenda ? "Deixar no fiado" : "Anotar fiado", h("form", {
        "data-form": "fiado", onsubmit: function (ev) {
          ev.preventDefault();
          var dados = daVenda ? dadosVenda() : { descricao: desc.value };
          if (!daVenda) {
            dados.total_centavos = lerObrigatorio(valor, "valor do fiado");
            if (dados.total_centavos === undefined) {
              return;
            }
          }
          dados.cliente = { nome: nome.value, telefone: fone.value };
          var f = gravar(function (e2, ms) {
            var novo = N.registrarFiado(e2, dados, ms);
            if (daVenda) {
              limparCarrinho();
            }
            return novo;
          }, "Anotado no caderninho.");
          if (f) {
            fecharPainel();
            evento("fiado", { valor_centavos: f.valor_centavos });
          }
        }
      }, h("datalist", { id: "cm-clientes" }, e.clientes.map(function (c) { return h("option", { value: c.nome }); })),
      daVenda ? h("p.valor-gigante", null, reais(totalCarrinho())) : null,
      campo("Nome do cliente", nome), campo("WhatsApp (opcional)", fone),
      daVenda ? null : [campo("Quanto ficou devendo? (R$)", valor), campo("O que levou? (opcional)", desc)],
      h("button.btn.btn-primario.btn-largo", { type: "submit" }, "Anotar no caderninho")), "fiado");
      nome.focus();
    }

    function abrirReceber(x) {
      var forma = "dinheiro";
      var valor = dinheiro({ value: N.formatarNumero(x.saldo_centavos), "data-receber-valor": true });
      abrirPainel("Receber de " + x.cliente.nome, h("form", {
        "data-form": "receber", onsubmit: function (ev) {
          ev.preventDefault();
          var v = lerObrigatorio(valor, "valor recebido");
          if (v === undefined) {
            return;
          }
          var ok = gravar(function (e, ms) { return N.receberFiado(e, x.cliente.id, v, forma, ms); },
            v >= x.saldo_centavos ? "Tudo pago!" : "Recebido. Ainda faltam " + reais(x.saldo_centavos - v) + ".");
          if (ok) {
            fecharPainel();
            evento("recebeu-fiado", { valor_centavos: v });
          }
        }
      }, h("p", null, "Está devendo " + reais(x.saldo_centavos) + ". Pode receber tudo ou só uma parte."),
      campo("Quanto recebeu agora? (R$)", valor),
      escolha("Como recebeu", [["dinheiro", "Dinheiro"], ["pix", "Pix"], ["cartao", "Cartão"]], forma, function (f) { forma = f; }),
      h("button.btn.btn-primario.btn-largo", { type: "submit" }, "Confirmar recebimento")), "receber");
      valor.select();
    }

    function botaoCobrar(x) {
      var mensagem = N.mensagemCobranca(est(), x.cliente.id);
      if (op.cobrar) {
        return h("button.btn.btn-whats", { type: "button", "data-cobrar": x.cliente.id, onclick: function () { op.cobrar(x, mensagem); evento("cobranca"); } }, "Cobrar no WhatsApp");
      }
      return h("a.btn.btn-whats", { href: N.linkWhatsapp(x.cliente.telefone, mensagem), target: "_blank", rel: "noopener noreferrer", "data-cobrar": x.cliente.id }, "Cobrar no WhatsApp");
    }

    function telaFiado() {
      var e = est();
      var devendo = N.clientesDevendo(e);
      var total = devendo.reduce(function (s, x) { return s + x.saldo_centavos; }, 0);
      var pagos = e.clientes.filter(function (c) { return N.saldoDoCliente(e, c.id) === 0 && N.ultimoRecebimento(e, c.id) > 0; });
      function desfazer(c) {
        confirmar("Desfazer o último recebimento?", "O último valor recebido de " + c.nome + " volta para o caderninho.", "Desfazer", function () {
          gravar(function (e2) { return N.desfazerRecebimento(e2, c.id); }, "Recebimento desfeito.");
        });
      }
      return [
        h("section.cartao", null, h("h2", null, "Na rua para receber"), h("p.valor-gigante", { "data-total-fiado": total }, reais(total)),
          h("button.btn.btn-primario.btn-largo", { type: "button", "data-novo-fiado": true, onclick: function () { abrirNovoFiado(false); } }, "+ Anotar fiado")),
        devendo.length ? devendo.map(function (x) {
          return h("section.cartao", { "data-cliente": x.cliente.id }, h("div.cab", null, h("h3", null, x.cliente.nome), h("strong.deve", null, reais(x.saldo_centavos))),
            h("p.suave", null, x.cliente.telefone ? N.formatarFone(x.cliente.telefone) : "Sem WhatsApp: você escolhe a conversa na hora."),
            h("div.botoes", null, botaoCobrar(x), h("button.btn.btn-destaque", { type: "button", "data-receber": x.cliente.id, onclick: function () { abrirReceber(x); } }, "Recebi")),
            h("details", null, h("summary", null, "Ver o que levou"), h("ul.lista", null, x.abertos.map(function (f) {
              var resta = N.restaDoFiado(f);
              return h("li", null, h("div", null, h("strong", null, reais(resta) + (resta < f.valor_centavos ? " de " + reais(f.valor_centavos) : "")), h("span.suave", null, N.formatarData(f.data) + " · " + f.descricao)),
                f.recebimentos.length ? null : h("button.btn.btn-claro.btn-peq", {
                  type: "button", "data-apagar-fiado": f.id, onclick: function () {
                    confirmar("Apagar este fiado?", reais(f.valor_centavos) + " de " + x.cliente.nome + ". A mercadoria volta para você.", "Apagar fiado", function () {
                      gravar(function (e2) { return N.cancelarFiado(e2, f.id); }, "Fiado apagado.");
                    });
                  }
                }, "Apagar"));
            })), N.ultimoRecebimento(e, x.cliente.id) ? h("button.btn.btn-claro.btn-peq", { type: "button", onclick: function () { desfazer(x.cliente); } }, "Desfazer último recebimento") : null));
        }) : h("p.vazio", null, "Ninguém devendo. Quando deixar fiado, anote aqui para não esquecer."),
        pagos.length ? h("section.cartao", null, h("h2", null, "Já pagaram tudo"), lista("pagos", pagos, function (c) {
          return h("li", null, h("div", null, h("strong", null, c.nome)), h("button.btn.btn-claro.btn-peq", { type: "button", onclick: function () { desfazer(c); } }, "Desfazer recebimento"));
        }, "")) : null
      ];
    }

    /* ---------------------------------------------------------------- aba Gastos */
    function telaGastos() {
      var e = est();
      var hoje = N.dataLocal(Date.now());
      var doDia = e.gastos.filter(function (g) { return g.data === hoje; }).slice().reverse();
      var categoria = N.CATEGORIAS_GASTO[0];
      var valor = dinheiro({ "data-gasto-valor": true });
      var desc = h("input", { type: "text", maxlength: "80", autocomplete: "off", placeholder: "Ex.: ônibus ida e volta" });
      return [
        h("section.cartao", null, h("h2", null, "Gastei na rua"), h("form", {
          "data-form": "gasto", onsubmit: function (ev) {
            ev.preventDefault();
            var v = lerObrigatorio(valor, "valor do gasto");
            if (v !== undefined && gravar(function (e2, ms) { return N.registrarGasto(e2, { categoria: categoria, descricao: desc.value, valor_centavos: v }, ms); }, "Gasto anotado.")) {
              evento("gasto", { valor_centavos: v });
            }
          }
        }, escolha("Tipo de gasto", N.CATEGORIAS_GASTO.map(function (c) { return [c, c]; }), categoria, function (c) { categoria = c; }),
        campo("Quanto gastou? (R$)", valor), campo("Observação (opcional)", desc),
        h("p.suave", null, "Não anote aqui a compra de mercadoria: ela vai na aba Compras."),
        h("button.btn.btn-primario.btn-largo", { type: "submit" }, "Anotar gasto"))),
        h("section.cartao", null, h("div.cab", null, h("h2", null, "Gastos de hoje"),
          h("strong", { "data-gastos-hoje": true }, reais(doDia.reduce(function (s, g) { return s + g.valor_centavos; }, 0)))),
        lista("gastos", doDia, function (g) {
          return h("li", null, h("div", null, h("strong", null, reais(g.valor_centavos)), h("span.suave", null, g.categoria + (g.descricao ? " · " + g.descricao : "") + " · " + g.hora)),
            h("button.btn.btn-claro.btn-peq", { type: "button", "data-apagar-gasto": g.id, onclick: function () { gravar(function (e2) { return N.apagarGasto(e2, g.id); }, "Gasto apagado."); } }, "Apagar"));
        }, "Nenhum gasto anotado hoje."))
      ];
    }

    /* ---------------------------------------------------------------- ajustes */
    function abrirAjustes(foco) {
      var e = est();
      var nome = h("input", { type: "text", maxlength: "60", autocomplete: "off", value: e.nome_banca, placeholder: "Ex.: Barraca da Praça", "data-cfg": "nome" });
      var meta = dinheiro({ value: e.meta_diaria_centavos ? N.formatarNumero(e.meta_diaria_centavos) : "", "data-cfg": "meta" });
      var taxa = h("input", { type: "text", inputmode: "decimal", maxlength: "6", autocomplete: "off", placeholder: "Ex.: 3,50", value: e.taxa_cartao_bp ? N.formatarNumero(e.taxa_cartao_bp) : "", "data-cfg": "taxa" });
      var chave = h("input", { type: "text", maxlength: "77", autocomplete: "off", autocapitalize: "none", spellcheck: "false", value: e.pix.chave, "data-cfg": "pix" });
      var pixNome = h("input", { type: "text", maxlength: "25", autocomplete: "off", value: e.pix.nome, "data-cfg": "pix-nome" });
      var cidade = h("input", { type: "text", maxlength: "15", autocomplete: "off", value: e.pix.cidade, "data-cfg": "pix-cidade" });
      abrirPainel("Ajustes", [h("form", {
        "data-form": "ajustes", onsubmit: function (ev) {
          ev.preventDefault();
          var m = lerOpcional(meta, "meta do dia");
          var t = N.lerTaxa(taxa.value);
          var c = N.normalizarChavePix(chave.value);
          if (m === undefined) {
            return;
          }
          if (t === null) {
            avisar("Confira a taxa da maquininha (de 0 a 30%).");
            return;
          }
          if (chave.value.trim() && !c) {
            avisar("Essa chave Pix não parece certa. Confira o CPF, CNPJ, e-mail, telefone ou chave aleatória.");
            return;
          }
          if (c && (!N.texto(pixNome.value, 25) || !N.texto(cidade.value, 15))) {
            avisar("Para o QR Code funcionar, preencha também o nome e a cidade de quem recebe.");
            return;
          }
          if (gravar(function (e2) {
            e2.nome_banca = N.texto(nome.value, 60);
            e2.meta_diaria_centavos = m || 0;
            e2.taxa_cartao_bp = t;
            e2.pix = { chave: c, nome: N.texto(pixNome.value, 25), cidade: N.texto(cidade.value, 15) };
            return true;
          }, "Ajustes salvos.")) {
            fecharPainel();
          }
        }
      }, campo("Nome da sua banca (opcional)", nome), campo("Meta de venda por dia (R$)", meta),
      campo("Taxa da maquininha no cartão (%)", taxa, "Deixe em branco se não usa cartão."),
      h("fieldset", null, h("legend", null, "Meu Pix"), campo("Chave Pix", chave), h("div.dupla", null, campo("Nome de quem recebe", pixNome), campo("Cidade", cidade)),
        h("p.suave", null, "A chave fica só neste celular. O pagamento vai direto para o seu banco, sem passar pelo Fluxo.")),
      h("button.btn.btn-primario.btn-largo", { type: "submit" }, "Salvar ajustes")),
      op.extrasAjustes ? op.extrasAjustes(h) : null,
      h("p.aviso-c7", null, "Este aplicativo é para o seu controle. Os registros, mensagens e resumos não têm valor fiscal.")], "ajustes");
      var alvo = foco === "pix" ? chave : (foco === "meta" ? meta : null);
      if (alvo) {
        alvo.focus();
      }
    }

    /* ---------------------------------------------------------------- copiar, navegação e desenho */
    function copiar(texto, mensagem) {
      function plano() {
        var area = h("textarea.fora-da-tela", { readonly: true, "aria-hidden": "true" });
        var ok = false;
        area.value = texto;
        (painel || document.body).appendChild(area);
        area.select();
        try {
          ok = document.execCommand("copy");
        } catch (_e) {
          ok = false;
        }
        area.remove();
        avisar(ok ? mensagem : "Este navegador não deixou copiar. Tente de novo.");
      }
      evento("copiou", { texto: texto });
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(texto).then(function () { avisar(mensagem); }, plano);
      } else {
        plano();
      }
    }

    var TELAS = { vender: telaVender, hoje: telaHoje, compras: telaCompras, fiado: telaFiado, gastos: telaGastos };

    /* Redesenhar não pode tirar o foco de quem usa teclado ou leitor de tela. */
    function marcaDoFoco() {
      var a = document.activeElement;
      if (!a || !op.conteudo.contains(a)) {
        return "";
      }
      for (var i = 0; i < a.attributes.length; i += 1) {
        if (a.attributes[i].name.indexOf("data-") === 0) {
          return "[" + a.attributes[i].name + "=\"" + a.attributes[i].value.replace(/["\\]/g, "\\$&") + "\"]";
        }
      }
      return a.getAttribute("aria-label") ? "[aria-label=\"" + a.getAttribute("aria-label").replace(/["\\]/g, "\\$&") + "\"]" : "";
    }

    function desenhar() {
      var marca = marcaDoFoco();
      limpar(op.conteudo);
      op.conteudo.setAttribute("data-aba", aba);
      juntar(op.conteudo, TELAS[aba]());
      document.body.classList.toggle("com-venda", aba === "vender" && carrinho.length > 0);
      var focar = marca ? op.conteudo.querySelector(marca) : null;
      if (focar) {
        focar.focus({ preventScroll: true });
      }
      Array.prototype.forEach.call(op.nav.children, function (b) {
        if (b.getAttribute("data-aba") === aba) {
          b.setAttribute("aria-current", "page");
        } else {
          b.removeAttribute("aria-current");
        }
      });
      if (op.aoDesenhar) {
        op.aoDesenhar(aba);
      }
    }

    function irPara(nome) {
      if (!TELAS[nome]) {
        return;
      }
      aba = nome;
      limites = {};
      if (nome === "hoje") {
        dia = N.dataLocal(Date.now());
      }
      desenhar();
      window.scrollTo(0, 0);
      evento("aba", { nome: nome });
    }

    limpar(op.nav);
    ABAS.forEach(function (a) {
      op.nav.appendChild(h("button.nav-btn", { type: "button", "data-aba": a[0], onclick: function () { irPara(a[0]); } }, icone(a[0]), h("span", null, a[1])));
    });

    return {
      desenhar: desenhar,
      irPara: irPara,
      abrirAjustes: abrirAjustes,
      abrirPainel: abrirPainel,
      fecharPainel: fecharPainel,
      confirmar: confirmar,
      copiar: copiar,
      limparVenda: limparCarrinho,
      abaAtual: function () { return aba; }
    };
  }

  window.FluxoCameloTelas = Object.freeze({ criar: criar, h: h, limpar: limpar, avisar: avisar, soltarAviso: soltarAviso });
})();
