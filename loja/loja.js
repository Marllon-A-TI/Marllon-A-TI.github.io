/* Catálogo Online da loja (/loja/?s=<endereço>) — v0.15.4
 * CSP estrita: zero inline, só textContent e createElement (nada de HTML montado com dados da loja).
 * Dinheiro sempre em centavos inteiros (texto "12.50" vira 1250 por regra de texto, nunca por número decimal) e
 * quantidade em milésimos inteiros. O texto do pedido segue o formato lido pelo "Colar pedido do WhatsApp" do ERP.
 */
(function () {
  "use strict";

  var cfg = window.FLUXO_SITE_CONFIG || {};
  var RE_SLUG = /^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/;
  var RE_DINHEIRO = /^\d{1,7}(\.\d{1,2})?$/;
  var RE_CODIGO = /^[A-Za-z0-9._\/\-]{1,40}$/;
  var RE_ZAP = /^55\d{10,11}$/;
  var RE_IMAGEM = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/;
  var POR_PAGINA = 40;
  var QTD_MAX_MILESIMOS = 99000;

  var estado = {
    slug: "",
    loja: null,
    produtos: [],
    porCodigo: {},
    carrinho: {},
    visiveis: POR_PAGINA,
    filtrados: []
  };

  function $(id) {
    return document.getElementById(id);
  }

  function limpar(no) {
    while (no && no.firstChild) {
      no.removeChild(no.firstChild);
    }
  }

  function el(tag, classe, texto) {
    var e = document.createElement(tag);
    if (classe) {
      e.className = classe;
    }
    if (texto !== undefined && texto !== null) {
      e.textContent = String(texto);
    }
    return e;
  }

  function apiBase() {
    var base = String(cfg.urlApiCheckout || "").trim().replace(/\/+$/, "");
    try {
      var u = new URL(base);
      if (u.protocol === "https:" || u.hostname === "127.0.0.1" || u.hostname === "localhost") {
        return u.origin;
      }
    } catch (_e) {
      return "";
    }
    return "";
  }

  /* ---------------------------------------------------------------- dinheiro e quantidade (inteiros) */
  function centavosDeTexto(txt) {
    var s = String(txt === undefined || txt === null ? "" : txt).trim().replace(",", ".");
    if (!RE_DINHEIRO.test(s)) {
      return -1;
    }
    var p = s.split(".");
    var cents = (p[1] || "");
    while (cents.length < 2) {
      cents += "0";
    }
    return parseInt(p[0], 10) * 100 + parseInt(cents, 10);
  }

  function moeda(centavos) {
    var c = Math.round(Number(centavos || 0));
    if (!isFinite(c) || c < 0) {
      c = 0;
    }
    var reais = String(Math.floor(c / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    var cent = c % 100;
    return "R$ " + reais + "," + (cent < 10 ? "0" + cent : String(cent));
  }

  /* milésimos -> "2", "1,5", "0,25" (no máximo 3 casas, sem zeros sobrando) */
  function qtdTexto(milesimos) {
    var inteiro = Math.floor(milesimos / 1000);
    var resto = milesimos % 1000;
    if (resto === 0) {
      return String(inteiro);
    }
    var casas = String(resto);
    while (casas.length < 3) {
      casas = "0" + casas;
    }
    return inteiro + "," + casas.replace(/0+$/, "");
  }

  function subtotalCentavos(precoCent, milesimos) {
    return Math.floor((precoCent * milesimos + 500) / 1000);
  }

  function passoDe(produto) {
    var un = String(produto.unidade || "").toUpperCase();
    return un === "KG" || un === "L" ? 500 : 1000;
  }

  function semAcento(t) {
    return String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }

  function umaLinha(t, limite) {
    return String(t || "").replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, limite);
  }

  /* ---------------------------------------------------------------- produto -> preço */
  function precoUnitario(p) {
    if (p.sob_consulta) {
      return -1;
    }
    var promo = centavosDeTexto(p.preco_promocional);
    var normal = centavosDeTexto(p.preco_venda);
    if (promo > 0 && normal > promo) {
      return promo;
    }
    return normal > 0 ? normal : -1;
  }

  /* ---------------------------------------------------------------- carrinho (só nesta aba) */
  function chaveCarrinho() {
    return "fluxo_loja_carrinho_v1:" + estado.slug;
  }

  function guardarCarrinho() {
    try {
      window.sessionStorage.setItem(chaveCarrinho(), JSON.stringify(estado.carrinho));
    } catch (_e) {
      /* sem armazenamento: o pedido vale só enquanto a página estiver aberta */
    }
  }

  function lerCarrinho() {
    var saida = {};
    try {
      var bruto = JSON.parse(window.sessionStorage.getItem(chaveCarrinho()) || "{}");
      Object.keys(bruto || {}).forEach(function (cod) {
        var q = Number(bruto[cod]);
        var p = estado.porCodigo[cod];
        if (p && p.disponivel !== false && isFinite(q) && q > 0 && q <= QTD_MAX_MILESIMOS && Math.floor(q) === q) {
          saida[cod] = q;
        }
      });
    } catch (_e) {
      saida = {};
    }
    return saida;
  }

  function alterarQtd(codigo, delta) {
    var p = estado.porCodigo[codigo];
    if (!p) {
      return;
    }
    var atual = estado.carrinho[codigo] || 0;
    var novo = atual + delta;
    if (novo <= 0) {
      delete estado.carrinho[codigo];
    } else if (novo <= QTD_MAX_MILESIMOS) {
      estado.carrinho[codigo] = novo;
    }
    guardarCarrinho();
    desenharGrade();
    desenharPedido();
  }

  /* ---------------------------------------------------------------- vitrine */
  function mostrarEstado(texto, erro) {
    var caixa = $("lj-estado");
    caixa.hidden = !texto;
    caixa.textContent = texto || "";
    caixa.className = "lj-estado" + (erro ? " lj-estado-erro" : "");
  }

  function lerSlug() {
    var s = "";
    try {
      s = String(new URLSearchParams(window.location.search).get("s") || "");
    } catch (_e) {
      s = "";
    }
    s = s.trim().toLowerCase();
    if (!RE_SLUG.test(s) || s.indexOf("--") >= 0) {
      return "";
    }
    return s;
  }

  function carregar() {
    estado.slug = lerSlug();
    if (!estado.slug) {
      mostrarEstado("Este endereço de catálogo não está completo. Peça o link novamente para a loja.", true);
      return;
    }
    var base = apiBase();
    if (!base || typeof window.fetch !== "function") {
      mostrarEstado("Sem conexão no momento. Este catálogo precisa de internet. Tente de novo em instantes.", true);
      return;
    }
    window.fetch(base + "/public/v1/loja/" + encodeURIComponent(estado.slug), {
      method: "GET", cache: "no-store", credentials: "omit"
    }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (j) {
        return { status: r.status, ok: r.ok, corpo: j };
      });
    }).catch(function () {
      return { status: 0, ok: false, corpo: null };
    }).then(function (res) {
      if (res.status === 404) {
        mostrarEstado("Este catálogo não está no ar agora. Fale direto com a loja.", true);
        return;
      }
      if (res.status === 429) {
        mostrarEstado("Muitas visitas seguidas. Aguarde alguns minutos e tente de novo.", true);
        return;
      }
      if (!res.ok || !res.corpo || !res.corpo.loja || !Array.isArray(res.corpo.produtos)) {
        mostrarEstado(res.status === 0
          ? "Sem conexão no momento. Este catálogo precisa de internet. Tente de novo em instantes."
          : "Não foi possível abrir o catálogo agora. Tente novamente em instantes.", true);
        return;
      }
      aplicarCatalogo(res.corpo);
    });
  }

  function aplicarCatalogo(corpo) {
    estado.loja = corpo.loja;
    estado.produtos = corpo.produtos.filter(function (p) {
      return p && typeof p.codigo === "string" && RE_CODIGO.test(p.codigo) && typeof p.nome === "string";
    });
    estado.porCodigo = {};
    estado.produtos.forEach(function (p) {
      estado.porCodigo[p.codigo] = p;
    });
    estado.carrinho = lerCarrinho();

    var nome = umaLinha(estado.loja.nome_loja, 80) || "Catálogo da loja";
    $("lj-nome").textContent = nome;
    document.title = nome + " — catálogo e pedido pelo WhatsApp";
    var local = umaLinha(estado.loja.cidade_bairro, 80);
    $("lj-local").hidden = !local;
    $("lj-local").textContent = local;
    var boasVindas = umaLinha(estado.loja.mensagem_boas_vindas, 240);
    $("lj-boas-vindas").hidden = !boasVindas;
    $("lj-boas-vindas").textContent = boasVindas;

    var cats = {};
    estado.produtos.forEach(function (p) {
      var c = umaLinha(p.categoria, 60);
      if (c) {
        cats[c] = true;
      }
    });
    var sel = $("lj-categoria");
    limpar(sel);
    var todas = el("option", "", "Todas as categorias");
    todas.value = "";
    sel.appendChild(todas);
    Object.keys(cats).sort().forEach(function (c) {
      var o = el("option", "", c);
      o.value = c;
      sel.appendChild(o);
    });

    var entrega = estado.loja.entrega_disponivel === true;
    $("lj-opcao-entrega").hidden = !entrega;
    var taxa = centavosDeTexto(estado.loja.taxa_entrega_padrao);
    estado.taxaCent = entrega && taxa > 0 ? taxa : 0;
    $("lj-taxa").textContent = estado.taxaCent > 0
      ? "Taxa de entrega: " + moeda(estado.taxaCent) + " (a loja confirma no atendimento)."
      : "A loja combina o valor da entrega no atendimento.";

    if (!estado.produtos.length) {
      mostrarEstado("Esta loja ainda não colocou produtos no catálogo.", false);
      return;
    }
    mostrarEstado("");
    $("lj-vitrine").hidden = false;
    filtrar();
    desenharPedido();
  }

  function filtrar() {
    var termo = semAcento($("lj-busca").value).trim();
    var cat = $("lj-categoria").value;
    estado.filtrados = estado.produtos.filter(function (p) {
      if (cat && umaLinha(p.categoria, 60) !== cat) {
        return false;
      }
      if (!termo) {
        return true;
      }
      return semAcento(p.nome).indexOf(termo) >= 0 || semAcento(p.codigo).indexOf(termo) >= 0;
    });
    estado.visiveis = POR_PAGINA;
    desenharGrade();
  }

  function cartaoProduto(p) {
    var li = el("li", "lj-produto" + (p.disponivel === false ? " lj-produto-indisponivel" : ""));
    var foto = el("div", "lj-foto");
    if (typeof p.imagem_data_url === "string" && RE_IMAGEM.test(p.imagem_data_url)) {
      var img = document.createElement("img");
      img.src = p.imagem_data_url;
      img.alt = "";
      img.loading = "lazy";
      img.width = 96;
      img.height = 96;
      foto.appendChild(img);
    }
    li.appendChild(foto);
    var corpo = el("div", "lj-produto-corpo");
    var selo = umaLinha(p.selo, 30);
    if (selo) {
      corpo.appendChild(el("span", "lj-selo", selo));
    }
    corpo.appendChild(el("strong", "lj-produto-nome", umaLinha(p.nome, 120)));
    var curta = umaLinha(p.descricao_curta, 160);
    if (curta) {
      corpo.appendChild(el("span", "lj-produto-desc", curta));
    }
    var preco = el("div", "lj-preco");
    var unit = umaLinha(p.unidade, 6);
    var unitTxt = unit ? " / " + unit : "";
    var pu = precoUnitario(p);
    var normal = centavosDeTexto(p.preco_venda);
    if (pu < 0) {
      preco.appendChild(el("span", "lj-preco-consulta", "Sob consulta"));
    } else if (normal > pu) {
      preco.appendChild(el("span", "lj-preco-de", "De " + moeda(normal)));
      preco.appendChild(el("strong", "lj-preco-por", "Por " + moeda(pu) + unitTxt));
    } else {
      preco.appendChild(el("strong", "lj-preco-por", moeda(pu) + unitTxt));
    }
    corpo.appendChild(preco);
    li.appendChild(corpo);

    var acao = el("div", "lj-produto-acao");
    var qtd = estado.carrinho[p.codigo] || 0;
    if (p.disponivel === false) {
      acao.appendChild(el("span", "lj-esgotado", "Indisponível"));
    } else if (qtd > 0) {
      acao.appendChild(botaoQtd("−", "Diminuir " + p.nome, p.codigo, -passoDe(p)));
      acao.appendChild(el("span", "lj-qtd", qtdTexto(qtd)));
      acao.appendChild(botaoQtd("+", "Aumentar " + p.nome, p.codigo, passoDe(p)));
    } else {
      var add = el("button", "lj-botao lj-botao-primario lj-botao-pequeno", "+ Adicionar");
      add.type = "button";
      add.setAttribute("aria-label", "Adicionar " + umaLinha(p.nome, 80) + " ao pedido");
      add.addEventListener("click", function () {
        alterarQtd(p.codigo, passoDe(p));
      });
      acao.appendChild(add);
    }
    li.appendChild(acao);
    return li;
  }

  function botaoQtd(rotulo, descricao, codigo, delta) {
    var b = el("button", "lj-botao lj-botao-secundario lj-botao-qtd", rotulo);
    b.type = "button";
    b.setAttribute("aria-label", descricao);
    b.addEventListener("click", function () {
      alterarQtd(codigo, delta);
    });
    return b;
  }

  function desenharGrade() {
    var grade = $("lj-grade");
    limpar(grade);
    var total = estado.filtrados.length;
    var mostrar = estado.filtrados.slice(0, estado.visiveis);
    mostrar.forEach(function (p) {
      grade.appendChild(cartaoProduto(p));
    });
    $("lj-contagem").textContent = total
      ? "Mostrando " + mostrar.length + " de " + total + (total === 1 ? " produto" : " produtos")
      : "Nenhum produto encontrado. Tente outra palavra ou categoria.";
    $("lj-mais").hidden = total <= mostrar.length;
  }

  /* ---------------------------------------------------------------- pedido */
  function linhasDoPedido() {
    return Object.keys(estado.carrinho).map(function (cod) {
      var p = estado.porCodigo[cod];
      var q = estado.carrinho[cod];
      var pu = precoUnitario(p);
      return { produto: p, milesimos: q, precoUnit: pu, subtotal: pu >= 0 ? subtotalCentavos(pu, q) : -1 };
    });
  }

  function modoEntrega() {
    var radios = document.getElementsByName("lj-entrega");
    for (var i = 0; i < radios.length; i += 1) {
      if (radios[i].checked) {
        return radios[i].value;
      }
    }
    return "retirada";
  }

  function totais() {
    var linhas = linhasDoPedido();
    var soma = 0;
    var consulta = false;
    linhas.forEach(function (l) {
      if (l.subtotal >= 0) {
        soma += l.subtotal;
      } else {
        consulta = true;
      }
    });
    var entrega = modoEntrega() === "entrega" && estado.loja && estado.loja.entrega_disponivel === true;
    var taxa = entrega ? (estado.taxaCent || 0) : 0;
    return { linhas: linhas, subtotal: soma, taxa: taxa, total: soma + taxa, consulta: consulta, entrega: entrega };
  }

  function desenharPedido() {
    var t = totais();
    var n = t.linhas.length;
    $("lj-pedido-vazio").hidden = n > 0;
    $("lj-pedido-corpo").hidden = n === 0;
    $("lj-ir-pedido").hidden = n === 0;
    $("lj-ir-qtd").textContent = n ? "(" + n + (n === 1 ? " item" : " itens") + " · " + moeda(t.total) + ")" : "";
    var lista = $("lj-itens");
    limpar(lista);
    t.linhas.forEach(function (l) {
      var li = el("li", "lj-item");
      var nome = el("div", "lj-item-nome");
      nome.appendChild(el("strong", "", umaLinha(l.produto.nome, 120)));
      nome.appendChild(el("span", "lj-item-sub", qtdTexto(l.milesimos) + (l.produto.unidade ? " " + umaLinha(l.produto.unidade, 6) : "")));
      li.appendChild(nome);
      li.appendChild(el("span", "lj-item-valor", l.subtotal >= 0 ? moeda(l.subtotal) : "Sob consulta"));
      var rem = el("button", "lj-botao lj-botao-link", "Remover");
      rem.type = "button";
      rem.setAttribute("aria-label", "Remover " + umaLinha(l.produto.nome, 80) + " do pedido");
      rem.addEventListener("click", function () {
        alterarQtd(l.produto.codigo, -QTD_MAX_MILESIMOS);
      });
      li.appendChild(rem);
      lista.appendChild(li);
    });
    $("lj-bloco-entrega").hidden = !t.entrega;
    $("lj-linha-taxa").hidden = !(t.entrega && t.taxa > 0);
    $("lj-taxa-valor").textContent = moeda(t.taxa);
    $("lj-subtotal").textContent = moeda(t.subtotal);
    $("lj-total").textContent = moeda(t.total);
    $("lj-aviso-consulta").hidden = !t.consulta;
  }

  function erro(texto) {
    var c = $("lj-erro");
    c.hidden = !texto;
    c.textContent = texto || "";
  }

  function ok(texto) {
    var c = $("lj-ok");
    c.hidden = !texto;
    c.textContent = texto || "";
  }

  /* Texto no formato do "Colar pedido do WhatsApp" do ERP: PEDIDO FLUXO, [COD] qtd x Nome, Entrega, Endereço, Forma, Obs. */
  function montarTexto() {
    var t = totais();
    if (!t.linhas.length) {
      erro("Adicione pelo menos um produto ao pedido.");
      return "";
    }
    var endereco = "";
    if (t.entrega) {
      endereco = umaLinha($("lj-endereco").value, 160);
      var ref = umaLinha($("lj-referencia").value, 60);
      if (!endereco) {
        erro("Informe o endereço de entrega ou escolha retirada na loja.");
        return "";
      }
      if (ref) {
        endereco = (endereco + " (ref.: " + ref + ")").slice(0, 200);
      }
    }
    erro("");
    var linhas = ["PEDIDO FLUXO"];
    t.linhas.forEach(function (l) {
      var nome = umaLinha(l.produto.nome, 100);
      var fim = l.subtotal >= 0 ? " — " + moeda(l.subtotal) : "";
      linhas.push("[" + l.produto.codigo + "] " + qtdTexto(l.milesimos) + " x " + nome + fim);
    });
    linhas.push("Entrega: " + (t.entrega ? "Sim" : "Não"));
    if (t.entrega) {
      linhas.push("Endereço: " + endereco);
    }
    linhas.push("Forma: " + umaLinha($("lj-forma").value, 40));
    var obs = umaLinha($("lj-obs").value, 120);
    if (obs) {
      linhas.push("Obs: " + obs);
    }
    linhas.push("Total estimado: " + moeda(t.total) + " (a loja confirma no atendimento)");
    return linhas.join("\n");
  }

  function copiar(texto) {
    var feito = function () {
      ok("Pedido copiado. Cole na conversa com a loja.");
    };
    var alternativo = function () {
      var area = document.createElement("textarea");
      area.value = texto;
      area.className = "lj-copia-oculta";
      area.setAttribute("readonly", "readonly");
      document.body.appendChild(area);
      area.select();
      var certo = false;
      try {
        certo = document.execCommand("copy");
      } catch (_e) {
        certo = false;
      }
      document.body.removeChild(area);
      if (certo) {
        feito();
      } else {
        erro("Não consegui copiar sozinho. Use o botão do WhatsApp.");
      }
    };
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(texto).then(feito, alternativo);
    } else {
      alternativo();
    }
  }

  function aoEnviar() {
    ok("");
    var texto = montarTexto();
    if (!texto) {
      return;
    }
    var zap = String(estado.loja.whatsapp_pedidos || "");
    if (!RE_ZAP.test(zap)) {
      erro("Esta loja não informou o WhatsApp para pedidos. Use “Copiar pedido pronto”.");
      return;
    }
    window.open("https://wa.me/" + zap + "?text=" + encodeURIComponent(texto), "_blank", "noopener");
    ok("Abrimos o WhatsApp com o seu pedido. Falta só tocar em enviar.");
  }

  function aoCopiar() {
    ok("");
    var texto = montarTexto();
    if (texto) {
      copiar(texto);
    }
  }

  function aoLimpar() {
    estado.carrinho = {};
    guardarCarrinho();
    erro("");
    ok("");
    desenharGrade();
    desenharPedido();
  }

  function iniciar() {
    $("lj-busca").addEventListener("input", filtrar);
    $("lj-categoria").addEventListener("change", filtrar);
    $("lj-mais-botao").addEventListener("click", function () {
      estado.visiveis += POR_PAGINA;
      desenharGrade();
    });
    var radios = document.getElementsByName("lj-entrega");
    for (var i = 0; i < radios.length; i += 1) {
      radios[i].addEventListener("change", desenharPedido);
    }
    $("lj-enviar").addEventListener("click", aoEnviar);
    $("lj-copiar").addEventListener("click", aoCopiar);
    $("lj-limpar").addEventListener("click", aoLimpar);
    carregar();
  }

  document.addEventListener("DOMContentLoaded", iniciar);
})();
