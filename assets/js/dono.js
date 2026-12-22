/* App do Dono PWA (/dono/) — v0.15.6 (entrada simples: ?u= do QR Code, aprovação que abre sozinha, sem tela travada)
 * A senha e a chave de acesso NUNCA vão para o endereço da página; do QR Code vem só o usuário.
 * CSP estrita: zero inline, apenas textContent e createElement,
 * zero exibição de URL técnica (.run.app) na interface.
 */
(function () {
  "use strict";

  var cfg = window.FLUXO_SITE_CONFIG || {};
  var STORAGE_TOKEN = "fluxo_dono_token_v1";
  var STORAGE_DEV_ID = "fluxo_dono_dev_id_v1";
  var STORAGE_LOJA = "fluxo_dono_loja_ref_v1";

  var estado = {
    token: "",
    aparelhoId: "",
    lojaRef: "",
    lojas: [],
    dados: null,
    comandos: [],
    timerAprovacao: 0,
    eventoInstalar: null,
    destinoModo: "uma",
    destinoRefs: [],
    edicao: null,
    resolverConfirmacao: null,
    tela: "login",
    timerPainel: 0,
    aguardandoLoja: false,
  };

  var INTERVALO_APROVACAO_MS = 5000;
  var INTERVALO_PAINEL_MS = 60000;
  var INTERVALO_ENVIADOS_MS = 15000;
  var TEMPO_MAXIMO_MS = 25000;
  var RE_USUARIO = /^[a-z0-9._+-]{3,64}(@[a-z0-9.-]{2,64})?$/;
  var NOMES_COMANDO = {
    alterar_preco: "Novo preço",
    alterar_status_produto: "Ativar ou pausar produto",
    criar_produto: "Novo produto",
    editar_produto: "Produto editado",
    decidir_aprovacao_gerente: "Resposta ao gerente",
    ajustar_estoque_minimo: "Estoque mínimo",
    ajustar_desconto_maximo: "Limite de desconto",
    desconectar_aparelho_lan: "Desconectar aparelho da loja",
  };

  var UNIDADES = ["UN", "KG", "MÇ", "BD", "DZ", "CX"];
  var RE_CODIGO_BARRAS = /^[0-9]{8,14}$/;
  var RE_CODIGO_INTERNO = /^[A-Za-z0-9._-]{1,20}$/;

  function $(id) {
    return document.getElementById(id);
  }

  function apiBase() {
    var base = String(cfg.urlApiCheckout || "").trim().replace(/\/+$/, "");
    if (!base) {
      return "";
    }
    try {
      var u = new URL(base);
      if ((u.protocol === "https:" || u.hostname === "127.0.0.1" || u.hostname === "localhost") && u.hostname) {
        return u.origin;
      }
    } catch (_err) {
      return "";
    }
    return "";
  }

  function limparNo(no) {
    if (!no) {
      return;
    }
    while (no.firstChild) {
      no.removeChild(no.firstChild);
    }
  }

  function criarEl(tag, classe, texto) {
    var el = document.createElement(tag);
    if (classe) {
      el.className = classe;
    }
    if (texto !== undefined && texto !== null) {
      el.textContent = String(texto);
    }
    return el;
  }

  function moeda(centavos) {
    var c = Number(centavos || 0);
    if (!isFinite(c)) {
      c = 0;
    }
    var neg = c < 0;
    var abs = Math.abs(Math.round(c));
    var reais = Math.floor(abs / 100);
    var resto = abs % 100;
    var rStr = String(reais).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    var cStr = resto < 10 ? "0" + resto : String(resto);
    return (neg ? "-R$ " : "R$ ") + rStr + "," + cStr;
  }

  function detectarNomeAparelho() {
    var ua = String(navigator.userAgent || "");
    var nav = "Navegador";
    if (ua.indexOf("Edg/") >= 0) {
      nav = "Edge";
    } else if (ua.indexOf("Chrome/") >= 0) {
      nav = "Chrome";
    } else if (ua.indexOf("Firefox/") >= 0) {
      nav = "Firefox";
    } else if (ua.indexOf("Safari/") >= 0) {
      nav = "Safari";
    }
    var sis = "Aparelho";
    if (ua.indexOf("Android") >= 0) {
      sis = "Android";
    } else if (ua.indexOf("iPhone") >= 0 || ua.indexOf("iPad") >= 0) {
      sis = "iPhone";
    } else if (ua.indexOf("Windows") >= 0) {
      sis = "Windows";
    } else if (ua.indexOf("Mac") >= 0) {
      sis = "Mac";
    } else if (ua.indexOf("Linux") >= 0) {
      sis = "Linux";
    }
    return nav + " no " + sis;
  }

  function aleatorio(bytes) {
    var arr = new Uint8Array(bytes);
    window.crypto.getRandomValues(arr);
    return Array.prototype.map.call(arr, function (b) {
      return ("0" + b.toString(16)).slice(-2);
    }).join("");
  }

  function obterAparelhoId() {
    try {
      var salvo = window.localStorage.getItem(STORAGE_DEV_ID) || "";
      if (/^[A-Za-z0-9_-]{8,64}$/.test(salvo)) {
        return salvo;
      }
      var novo = "dev_" + aleatorio(12);
      window.localStorage.setItem(STORAGE_DEV_ID, novo);
      return novo;
    } catch (_err) {
      return "dev_web_" + Date.now().toString(36);
    }
  }

  /* "Continuar conectado" guarda a chave de acesso no aparelho; sem ele, ela some ao fechar o navegador. */
  function continuarConectado() {
    var cx = $("dono-continuar");
    return !!(cx && cx.checked);
  }

  function salvarToken(tok) {
    estado.token = tok || "";
    try {
      window.sessionStorage.removeItem(STORAGE_TOKEN);
      window.localStorage.removeItem(STORAGE_TOKEN);
      if (estado.token) {
        (continuarConectado() ? window.localStorage : window.sessionStorage).setItem(STORAGE_TOKEN, estado.token);
      }
    } catch (_err) {
      /* segue em memória */
    }
  }

  function lerTokenSalvo() {
    try {
      var fixo = window.localStorage.getItem(STORAGE_TOKEN) || "";
      var cx = $("dono-continuar");
      var daSessao = window.sessionStorage.getItem(STORAGE_TOKEN) || "";
      if (cx && (fixo || daSessao)) {
        cx.checked = !!fixo;
      }
      return fixo || daSessao;
    } catch (_err) {
      return "";
    }
  }

  function definirStatus(texto, tipo) {
    var box = $("dono-status");
    if (!box) {
      return;
    }
    if (!texto) {
      box.hidden = true;
      box.textContent = "";
      return;
    }
    box.className = "dono-status" + (tipo ? " dono-status-" + tipo : "");
    box.textContent = texto;
    box.hidden = false;
  }

  function atualizarSeloLoja(dados) {
    var selo = $("dono-selo-loja");
    if (!selo) {
      return;
    }
    if (!dados) {
      selo.hidden = true;
      return;
    }
    selo.hidden = false;
    var horaTxt = "";
    if (dados.atualizado_em_utc) {
      var dt = new Date(dados.atualizado_em_utc);
      if (!isNaN(dt.getTime())) {
        var hh = String(dt.getHours()).padStart(2, "0");
        var mm = String(dt.getMinutes()).padStart(2, "0");
        horaTxt = " · dados das " + hh + ":" + mm;
      }
    }
    selo.className = "dono-selo-loja " + (dados.online ? "dono-selo-loja-online" : "dono-selo-loja-offline");
    selo.textContent = (dados.online ? "Loja conectada" : "Computador da loja sem internet ou desligado") + horaTxt;
  }

  function mostrarTela(qual) {
    estado.tela = qual;
    var tAbrindo = $("tela-dono-abrindo");
    if (tAbrindo) {
      tAbrindo.hidden = qual !== "abrindo";
    }
    document.body.classList.toggle("dono-no-painel", qual === "painel");
    var tLogin = $("tela-dono-login");
    var tAprov = $("tela-dono-aprovacao");
    var tPainel = $("tela-dono-painel");
    if (tLogin) {
      tLogin.hidden = qual !== "login";
    }
    if (tAprov) {
      tAprov.hidden = qual !== "aprovacao";
    }
    if (tPainel) {
      tPainel.hidden = qual !== "painel";
    }
    if (qual !== "aprovacao" && estado.timerAprovacao) {
      window.clearInterval(estado.timerAprovacao);
      estado.timerAprovacao = 0;
    }
    if (qual !== "painel") {
      atualizarSeloLoja(null);
    }
  }

  function requisitar(metodo, caminho, corpo) {
    var base = apiBase();
    if (!base) {
      return Promise.reject(new Error("Serviço remoto indisponível neste ambiente."));
    }
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return Promise.reject(new Error("Sem internet no aparelho. O App do Dono funciona somente com internet."));
    }
    var headers = { "X-Fluxo-App-Dono": "1" };
    if (estado.token) {
      headers.Authorization = "Bearer " + estado.token;
    }
    var opts = { method: metodo, headers: headers, mode: "cors", cache: "no-store" };
    var limite = 0;
    if (window.AbortController) {
      var controle = new window.AbortController();
      opts.signal = controle.signal;
      limite = window.setTimeout(function () {
        controle.abort();
      }, TEMPO_MAXIMO_MS);
    }
    if (corpo !== undefined && corpo !== null) {
      headers["Content-Type"] = "application/json";
      opts.body = JSON.stringify(corpo);
    }
    return window.fetch(base + caminho, opts).then(function (resp) {
      window.clearTimeout(limite);
      return resp;
    }, function () {
      window.clearTimeout(limite);
      throw new Error("Não consegui falar com o Fluxo agora. Confira a internet do aparelho e tente de novo.");
    }).then(function (resp) {
      return resp.json().catch(function () {
        return {};
      }).then(function (json) {
        if (!resp.ok) {
          var msg = (json && json.erro && json.erro.mensagem) || "Não foi possível concluir agora.";
          var err = new Error(msg);
          err.status = resp.status;
          err.codigo = (json && json.erro && json.erro.codigo) || "";
          throw err;
        }
        return json;
      });
    });
  }

  function novoId(prefixo) {
    return prefixo + "_" + Date.now().toString(36) + "_" + aleatorio(4);
  }

  function apelidoDaLoja(ref) {
    for (var i = 0; i < estado.lojas.length; i += 1) {
      if (estado.lojas[i].loja_ref === ref) {
        return estado.lojas[i].apelido || "Loja";
      }
    }
    return "Loja";
  }

  /* Destino do envio de produto/preço: só existe escolha quando o dono tem 2 ou mais lojas aprovadas. */
  function destinoAtual() {
    if (estado.lojas.length < 2 || estado.destinoModo === "uma") {
      return { modo: "uma", refs: [estado.lojaRef] };
    }
    if (estado.destinoModo === "todas") {
      return {
        modo: "todas",
        refs: estado.lojas.map(function (lj) {
          return lj.loja_ref;
        }),
      };
    }
    return { modo: "escolher", refs: estado.destinoRefs.slice() };
  }

  function tratarErroEnvio(err) {
    if (err && err.status === 401) {
      encerrarSessaoLocal("O acesso deste aparelho foi encerrado no computador da loja. Entre de novo.");
      return false;
    }
    definirStatus((err && err.message) || "Não foi possível enviar agora. Tente de novo.", "erro");
    return false;
  }

  function confirmarEnvioMultiplo(texto, rotuloBotao) {
    var caixa = $("dono-confirma");
    if (!caixa) {
      return Promise.resolve(true);
    }
    var txt = $("dono-confirma-texto");
    var ok = $("btn-dono-confirma-ok");
    if (txt) {
      txt.textContent = texto;
    }
    if (ok) {
      ok.textContent = rotuloBotao;
    }
    caixa.hidden = false;
    caixa.scrollIntoView({ block: "center" });
    if (ok && typeof ok.focus === "function") {
      ok.focus();
    }
    return new Promise(function (resolver) {
      estado.resolverConfirmacao = resolver;
    });
  }

  function responderConfirmacao(valor) {
    var caixa = $("dono-confirma");
    if (caixa) {
      caixa.hidden = true;
    }
    var r = estado.resolverConfirmacao;
    estado.resolverConfirmacao = null;
    if (r) {
      r(valor);
    }
  }

  function mostrarResumoLote(resp) {
    var box = $("dono-resumo-lote");
    if (!box) {
      return;
    }
    limparNo(box);
    var itens = (resp && resp.enfileirados) || [];
    var total = (resp && resp.total_lojas) || itens.length;
    box.appendChild(criarEl("h4", "dono-resumo-titulo", "Enviado para " + total + (total === 1 ? " loja" : " lojas")));
    var lista = criarEl("ul", "dono-resumo-itens");
    itens.forEach(function (it) {
      var li = criarEl("li", "dono-resumo-item");
      li.appendChild(criarEl("span", "dono-resumo-loja", apelidoDaLoja(it.loja_ref)));
      li.appendChild(
        criarEl(
          "span",
          "dono-badge " + (it.idempotente ? "dono-badge-neutro" : "dono-badge-aviso"),
          it.idempotente ? "Já estava na fila" : "Na fila da loja"
        )
      );
      lista.appendChild(li);
    });
    box.appendChild(lista);
    box.appendChild(criarEl("p", "dono-nota-seguranca", "Cada loja aplica a mudança sozinha em até 3 minutos, se o computador estiver ligado e com internet."));
    box.hidden = false;
  }

  /* opcoes.produto = true: o comando vale para as lojas escolhidas no seletor de destino (envio em lote). */
  function enviarComando(payload, msgOk, opcoes) {
    var opts = opcoes || {};
    var destino = opts.produto ? destinoAtual() : { modo: "uma", refs: [estado.lojaRef] };
    if (destino.modo !== "uma") {
      if (!destino.refs.length) {
        definirStatus("Marque pelo menos uma loja da sua rede para enviar.", "erro");
        return Promise.resolve(false);
      }
      var qtd = destino.refs.length;
      var nomes = destino.refs.map(apelidoDaLoja).join(", ");
      var aviso = "Esta mudança será enviada para " + qtd + (qtd === 1 ? " loja" : " lojas") + ": " + nomes + ".";
      return confirmarEnvioMultiplo(aviso, "Enviar para " + qtd + (qtd === 1 ? " loja" : " lojas")).then(function (aceitou) {
        if (!aceitou) {
          definirStatus("Envio cancelado. Nada foi enviado.", "");
          return false;
        }
        var corpoLote = Object.assign({ lote_id: novoId("lote") }, payload);
        if (destino.modo === "todas") {
          corpoLote.todas_as_lojas = true;
        } else {
          corpoLote.instalacoes_alvo = destino.refs;
        }
        definirStatus("Enviando para as lojas…", "");
        return requisitar("POST", "/public/v1/dono/comandos/lote", corpoLote)
          .then(function (resp) {
            mostrarResumoLote(resp);
            definirStatus(msgOk || "Enviado. As lojas aplicam em até 3 minutos.", "ok");
            return carregarComandos().then(function () {
              return true;
            });
          })
          .catch(tratarErroEnvio);
      });
    }
    var corpo = Object.assign({ comando_id: novoId("cmd"), loja_ref: estado.lojaRef }, payload);
    var q = estado.lojaRef ? "?loja=" + encodeURIComponent(estado.lojaRef) : "";
    definirStatus("Enviando para a loja…", "");
    return requisitar("POST", "/public/v1/dono/comandos" + q, corpo)
      .then(function () {
        var resumo = $("dono-resumo-lote");
        if (resumo) {
          resumo.hidden = true;
        }
        definirStatus(msgOk || "Enviado. A loja aplica em até 3 minutos.", "ok");
        return carregarComandos().then(function () {
          return true;
        });
      })
      .catch(tratarErroEnvio);
  }

  /* ---- Valores em texto decimal (nunca float): "12,5" -> "12.50"; "1.234,50" -> "1234.50"; inválido -> null ---- */
  function textoParaDecimal(bruto, casas) {
    var t = String(bruto === undefined || bruto === null ? "" : bruto).replace(/R\$/gi, "").replace(/\s+/g, "");
    if (!t) {
      return "";
    }
    if (t.indexOf(",") >= 0) {
      t = t.replace(/\./g, "").replace(",", ".");
    } else if (/^\d{1,3}(\.\d{3})+$/.test(t)) {
      t = t.replace(/\./g, "");
    }
    if (!/^\d{1,6}(\.\d+)?$/.test(t)) {
      return null;
    }
    var partes = t.split(".");
    var dec = partes[1] || "";
    if (dec.length > casas) {
      return null;
    }
    while (dec.length < casas) {
      dec += "0";
    }
    return partes[0].replace(/^0+(?=\d)/, "") + "." + dec;
  }

  function decimalEhZero(txt) {
    return /^0+(\.0+)?$/.test(txt);
  }

  function centavosParaTexto(c) {
    var n = Math.max(0, Math.round(Number(c || 0)));
    var cent = n % 100;
    return String(Math.floor(n / 100)) + "," + (cent < 10 ? "0" + cent : String(cent));
  }

  function decimalParaCampo(txt, casasMin) {
    if (txt === undefined || txt === null || txt === "") {
      return "";
    }
    var s = String(txt).replace(".", ",");
    if (s.indexOf(",") >= 0) {
      s = s.replace(/0+$/, "");
      var dec = s.split(",")[1] || "";
      while (dec.length < casasMin) {
        s += "0";
        dec += "0";
      }
      if (s.charAt(s.length - 1) === ",") {
        s = s.slice(0, -1);
      }
    }
    return s;
  }

  function renderizarDestino() {
    var cartao = $("dono-destino");
    if (!cartao) {
      return;
    }
    var multi = estado.lojas.length >= 2;
    cartao.hidden = !multi;
    if (!multi) {
      estado.destinoModo = "uma";
      estado.destinoRefs = [];
      return;
    }
    var existentes = estado.lojas.map(function (lj) {
      return lj.loja_ref;
    });
    estado.destinoRefs = estado.destinoRefs.filter(function (r) {
      return existentes.indexOf(r) >= 0;
    });
    var opcoes = $("dono-destino-opcoes");
    limparNo(opcoes);
    var modos = [
      ["uma", "Apenas esta loja (" + apelidoDaLoja(estado.lojaRef) + ")"],
      ["escolher", "Escolher lojas da minha rede"],
      ["todas", "Todas as minhas lojas (" + estado.lojas.length + ")"],
    ];
    modos.forEach(function (par) {
      var rot = criarEl("label", "dono-radio-linha");
      var inp = document.createElement("input");
      inp.type = "radio";
      inp.name = "dono-destino-modo";
      inp.value = par[0];
      inp.checked = estado.destinoModo === par[0];
      inp.addEventListener("change", function () {
        estado.destinoModo = par[0];
        renderizarDestino();
      });
      rot.appendChild(inp);
      rot.appendChild(criarEl("span", "", par[1]));
      opcoes.appendChild(rot);
    });
    var lista = $("dono-destino-lojas");
    limparNo(lista);
    lista.hidden = estado.destinoModo !== "escolher";
    if (estado.destinoModo === "escolher") {
      estado.lojas.forEach(function (lj) {
        var rot = criarEl("label", "dono-radio-linha");
        var cb = document.createElement("input");
        cb.type = "checkbox";
        cb.value = lj.loja_ref;
        cb.checked = estado.destinoRefs.indexOf(lj.loja_ref) >= 0;
        cb.addEventListener("change", function () {
          var i = estado.destinoRefs.indexOf(lj.loja_ref);
          if (cb.checked && i < 0) {
            estado.destinoRefs.push(lj.loja_ref);
          } else if (!cb.checked && i >= 0) {
            estado.destinoRefs.splice(i, 1);
          }
          atualizarAvisoDestino();
        });
        rot.appendChild(cb);
        rot.appendChild(criarEl("span", "", lj.apelido || "Loja"));
        lista.appendChild(rot);
      });
    }
    atualizarAvisoDestino();
  }

  function atualizarAvisoDestino() {
    var aviso = $("dono-destino-aviso");
    if (!aviso) {
      return;
    }
    var d = destinoAtual();
    if (d.modo === "uma") {
      aviso.textContent = "Os comandos de produto e preço vão só para a loja selecionada.";
    } else if (!d.refs.length) {
      aviso.textContent = "Marque pelo menos uma loja. Antes de enviar, você confirma o destino.";
    } else {
      aviso.textContent = "Produto e preço vão para " + d.refs.length + (d.refs.length === 1 ? " loja" : " lojas") + ". O produto é localizado pelo mesmo código em cada loja e você confirma antes de enviar.";
    }
  }

  /* ---- Formulário Novo produto / Editar produto ---- */
  function campo(id) {
    return $(id);
  }

  function valorCampo(id) {
    var c = campo(id);
    return c ? String(c.value || "").trim() : "";
  }

  function definirCampo(id, valor) {
    var c = campo(id);
    if (c) {
      c.value = valor === undefined || valor === null ? "" : String(valor);
    }
  }

  function erroForm(msg) {
    var box = $("dono-prod-erro");
    if (!box) {
      return;
    }
    box.textContent = msg || "";
    box.hidden = !msg;
  }

  function fecharFormProduto() {
    var cartao = $("dono-form-produto-cartao");
    if (cartao) {
      cartao.hidden = true;
    }
    estado.edicao = null;
    erroForm("");
  }

  function abrirFormProduto(prod) {
    var cartao = $("dono-form-produto-cartao");
    if (!cartao) {
      return;
    }
    var editando = !!prod;
    estado.edicao = editando ? prod : null;
    erroForm("");
    $("dono-form-produto-titulo").textContent = editando ? "Editar produto" : "Novo produto";
    $("btn-dono-prod-salvar").textContent = editando ? "Enviar alteração" : "Enviar novo produto";
    definirCampo("dono-prod-nome", editando ? prod.nome : "");
    definirCampo("dono-prod-preco", editando ? centavosParaTexto(prod.preco_centavos) : "");
    definirCampo("dono-prod-atacado", editando && prod.preco_atacado_centavos ? centavosParaTexto(prod.preco_atacado_centavos) : "");
    definirCampo("dono-prod-qtd-atacado", editando ? decimalParaCampo(prod.qtd_atacado, 0) : "");
    definirCampo("dono-prod-categoria", editando ? prod.categoria : "");
    definirCampo("dono-prod-estoque-min", editando ? decimalParaCampo(prod.estoque_minimo, 0) : "");
    definirCampo("dono-prod-unidade", editando ? prod.unidade || "UN" : "UN");
    definirCampo("dono-prod-barras", "");
    definirCampo("dono-prod-sku", "");
    var ativo = $("dono-prod-ativo");
    if (ativo) {
      ativo.checked = editando ? prod.ativo !== false : true;
    }
    var blocoNovo = $("dono-prod-bloco-codigos");
    var blocoEdit = $("dono-prod-bloco-codigo-fixo");
    var blocoUnidade = $("dono-prod-bloco-unidade");
    if (blocoNovo) {
      blocoNovo.hidden = editando;
    }
    if (blocoEdit) {
      blocoEdit.hidden = !editando;
      $("dono-prod-codigo-fixo").textContent = editando ? "Código do produto: " + prod.codigo : "";
    }
    if (blocoUnidade) {
      blocoUnidade.hidden = editando;
    }
    var dica = $("dono-prod-dica-multi");
    if (dica) {
      dica.hidden = estado.lojas.length < 2;
    }
    cartao.hidden = false;
    var nome = $("dono-prod-nome");
    if (nome && typeof nome.focus === "function") {
      nome.focus();
    }
    if (typeof cartao.scrollIntoView === "function") {
      cartao.scrollIntoView({ block: "start" });
    }
  }

  /* Edição: só vai o que mudou (em várias lojas, nunca sobrescreve campos que o dono não tocou). */
  function montarComandoProduto() {
    var editando = !!estado.edicao;
    var nome = valorCampo("dono-prod-nome");
    var preco = textoParaDecimal(valorCampo("dono-prod-preco"), 2);
    var atacado = textoParaDecimal(valorCampo("dono-prod-atacado"), 2);
    var qtdAtacado = textoParaDecimal(valorCampo("dono-prod-qtd-atacado"), 3);
    var estoqueMin = textoParaDecimal(valorCampo("dono-prod-estoque-min"), 3);
    var categoria = valorCampo("dono-prod-categoria");
    var ativoEl = $("dono-prod-ativo");
    var ativo = ativoEl ? !!ativoEl.checked : true;

    if (preco === null || (preco !== "" && decimalEhZero(preco))) {
      return { erro: "Informe o preço de venda maior que zero (ex.: 12,50)." };
    }
    if (atacado === null || (atacado !== "" && decimalEhZero(atacado))) {
      return { erro: "Preço de atacado inválido. Use valores como 9,90 ou deixe em branco." };
    }
    if (qtdAtacado === null || (qtdAtacado !== "" && decimalEhZero(qtdAtacado))) {
      return { erro: "Quantidade de atacado inválida. Use um número maior que zero ou deixe em branco." };
    }
    if (estoqueMin === null) {
      return { erro: "Estoque mínimo inválido. Use um número como 5 ou 2,5." };
    }

    if (!editando) {
      var barras = valorCampo("dono-prod-barras");
      var sku = valorCampo("dono-prod-sku");
      var unidade = valorCampo("dono-prod-unidade") || "UN";
      if (!nome) {
        return { erro: "Informe o nome do produto." };
      }
      if (nome.length > 160) {
        return { erro: "O nome pode ter no máximo 160 caracteres." };
      }
      if (!preco) {
        return { erro: "Informe o preço de venda maior que zero (ex.: 12,50)." };
      }
      if (barras && !RE_CODIGO_BARRAS.test(barras)) {
        return { erro: "O código de barras precisa ter de 8 a 14 números." };
      }
      if (sku && !RE_CODIGO_INTERNO.test(sku)) {
        return { erro: "O código interno aceita letras, números, ponto, hífen e sublinhado (até 20 caracteres)." };
      }
      if (UNIDADES.indexOf(unidade) < 0) {
        return { erro: "Escolha uma unidade válida." };
      }
      if (destinoAtual().modo !== "uma" && !barras && !sku) {
        return { erro: "Para criar em várias lojas, informe o código de barras ou o código interno: assim o produto fica com o mesmo código em todas." };
      }
      var novo = { tipo: "criar_produto", nome: nome, preco_venda: preco, unidade: unidade, ativo: ativo };
      if (barras) {
        novo.codigo_barras = barras;
      }
      if (sku) {
        novo.sku = sku;
      }
      if (categoria) {
        novo.categoria = categoria;
      }
      if (atacado) {
        novo.preco_atacado = atacado;
      }
      if (qtdAtacado) {
        novo.quantidade_atacado = qtdAtacado;
      }
      if (estoqueMin) {
        novo.estoque_minimo = estoqueMin;
      }
      return { comando: novo, rotulo: "Novo produto " + nome };
    }

    var orig = estado.edicao;
    var cmd = { tipo: "editar_produto", sku: orig.codigo };
    var mudou = 0;
    if (nome && nome !== String(orig.nome || "")) {
      cmd.nome = nome;
      mudou += 1;
    }
    if (preco && preco !== textoParaDecimal(centavosParaTexto(orig.preco_centavos), 2)) {
      cmd.preco_venda = preco;
      mudou += 1;
    }
    if (atacado && atacado !== textoParaDecimal(centavosParaTexto(orig.preco_atacado_centavos || 0), 2)) {
      cmd.preco_atacado = atacado;
      mudou += 1;
    }
    if (qtdAtacado && qtdAtacado !== textoParaDecimal(decimalParaCampo(orig.qtd_atacado, 0), 3)) {
      cmd.quantidade_atacado = qtdAtacado;
      mudou += 1;
    }
    if (categoria && categoria !== String(orig.categoria || "")) {
      cmd.categoria = categoria;
      mudou += 1;
    }
    if (estoqueMin && estoqueMin !== textoParaDecimal(decimalParaCampo(orig.estoque_minimo, 0), 3)) {
      cmd.estoque_minimo = estoqueMin;
      mudou += 1;
    }
    if (ativo !== (orig.ativo !== false)) {
      cmd.ativo = ativo;
      mudou += 1;
    }
    if (!mudou) {
      return { erro: "Nada foi alterado. Mude pelo menos um campo para enviar." };
    }
    return { comando: cmd, rotulo: "Alteração de " + (orig.nome || orig.codigo) };
  }

  function enviarFormProduto() {
    var r = montarComandoProduto();
    if (r.erro) {
      erroForm(r.erro);
      return;
    }
    erroForm("");
    var btn = $("btn-dono-prod-salvar");
    if (btn) {
      btn.disabled = true;
    }
    enviarComando(r.comando, r.rotulo + " enviado. A loja aplica em até 3 minutos.", { produto: true }).then(function (ok) {
      if (btn) {
        btn.disabled = false;
      }
      if (ok) {
        fecharFormProduto();
      }
    });
  }

  function renderizarSeletorLojas(lojas, selecionadaRef) {
    var sel = $("dono-seletor-loja");
    var lbl = $("dono-label-loja");
    var nome = $("dono-nome-loja");
    if (!sel || !nome) {
      return;
    }
    estado.lojas = lojas || [];
    if (estado.lojas.length > 1) {
      limparNo(sel);
      estado.lojas.forEach(function (lj) {
        var opt = document.createElement("option");
        opt.value = lj.loja_ref;
        opt.textContent = lj.apelido;
        if (lj.loja_ref === selecionadaRef) {
          opt.selected = true;
        }
        sel.appendChild(opt);
      });
      sel.hidden = false;
      if (lbl) {
        lbl.hidden = false;
      }
      nome.hidden = true;
    } else {
      sel.hidden = true;
      if (lbl) {
        lbl.hidden = true;
      }
      nome.hidden = false;
      nome.textContent = (estado.lojas[0] && estado.lojas[0].apelido) || "Minha Loja";
    }
  }

  function renderizarResumo(dados) {
    var r = (dados && dados.resumo) || {};
    var kpis = $("dono-kpis");
    limparNo(kpis);
    var cartoes = [
      ["Vendas hoje", moeda(r.total_centavos || 0)],
      ["Lucro real estimado", moeda(r.lucro_estimado_centavos || 0)],
      ["Qtd. vendas", String(r.qtd_vendas || 0)],
      ["Caixas abertos", String(r.caixas_abertos || 0)],
    ];
    cartoes.forEach(function (par) {
      var c = criarEl("div", "dono-kpi");
      c.appendChild(criarEl("div", "dono-kpi-rotulo", par[0]));
      c.appendChild(criarEl("div", "dono-kpi-valor", par[1]));
      kpis.appendChild(c);
    });

    var caixasEl = $("dono-lista-caixas");
    limparNo(caixasEl);
    var caixas = r.caixas || [];
    if (!caixas.length) {
      caixasEl.appendChild(criarEl("p", "dono-vazio", "Nenhum caixa registrado hoje."));
    } else {
      caixas.forEach(function (cx) {
        var it = criarEl("div", "dono-item");
        var info = criarEl("div", "dono-item-info");
        info.appendChild(criarEl("div", "dono-item-titulo", cx.nome || "Caixa"));
        var sub = (cx.situacao === "ABERTO" ? "Aberto desde " : "Fechado · ") + (cx.abertura || "");
        if (cx.sangrias_centavos) {
          sub += " · Sangrias: " + moeda(cx.sangrias_centavos);
        }
        info.appendChild(criarEl("div", "dono-item-meta", sub));
        it.appendChild(info);
        it.appendChild(criarEl("span", "dono-badge " + (cx.situacao === "ABERTO" ? "dono-badge-ok" : "dono-badge-neutro"), cx.situacao));
        it.appendChild(criarEl("span", "dono-item-valor", moeda(cx.total_centavos || 0)));
        caixasEl.appendChild(it);
      });
    }

    var formasEl = $("dono-lista-formas");
    limparNo(formasEl);
    var fat = r.faturamento_centavos || {};
    var nomesFormas = { dinheiro: "Dinheiro", pix: "Pix", debito: "Débito", credito: "Crédito", fiado: "Fiado", outros: "Outros" };
    var temForma = false;
    Object.keys(nomesFormas).forEach(function (k) {
      if (fat[k]) {
        temForma = true;
        var it = criarEl("div", "dono-item");
        it.appendChild(criarEl("span", "dono-item-titulo", nomesFormas[k]));
        it.appendChild(criarEl("span", "dono-item-valor", moeda(fat[k])));
        formasEl.appendChild(it);
      }
    });
    if (!temForma) {
      formasEl.appendChild(criarEl("p", "dono-vazio", "Sem vendas por forma de pagamento ainda."));
    }

    var movEl = $("dono-lista-movimentos");
    limparNo(movEl);
    var movs = r.movimentos_caixa || [];
    if (!movs.length) {
      movEl.appendChild(criarEl("p", "dono-vazio", "Nenhuma sangria ou reforço registrado hoje."));
    } else {
      movs.forEach(function (mv) {
        var it = criarEl("div", "dono-item");
        var info = criarEl("div", "dono-item-info");
        info.appendChild(criarEl("div", "dono-item-titulo", (mv.tipo === "sangria" ? "Sangria" : "Reforço") + " · " + (mv.hora || "")));
        info.appendChild(criarEl("div", "dono-item-meta", (mv.motivo || "Sem motivo") + (mv.operador ? " (" + mv.operador + ")" : "")));
        it.appendChild(info);
        it.appendChild(criarEl("span", "dono-item-valor", moeda(mv.valor_centavos || 0)));
        movEl.appendChild(it);
      });
    }

    var vendasEl = $("dono-lista-vendas");
    limparNo(vendasEl);
    var vendas = r.vendas_recentes || [];
    if (!vendas.length) {
      vendasEl.appendChild(criarEl("p", "dono-vazio", "Nenhuma venda recente no último envio."));
    } else {
      vendas.forEach(function (v) {
        var it = criarEl("div", "dono-item");
        var info = criarEl("div", "dono-item-info");
        info.appendChild(criarEl("div", "dono-item-titulo", (v.hora || "") + " · " + (v.forma || "Venda")));
        info.appendChild(criarEl("div", "dono-item-meta", String(v.itens_qtd || 1) + " item(ns)"));
        it.appendChild(info);
        it.appendChild(criarEl("span", "dono-item-valor", moeda(v.total_centavos || 0)));
        vendasEl.appendChild(it);
      });
    }
  }

  function renderizarCatalogo(filtro) {
    var r = (estado.dados && estado.dados.resumo) || {};
    var cat = r.catalogo || [];
    var termo = String(filtro || "").trim().toLowerCase();
    var filtrados = termo
      ? cat.filter(function (p) {
          return (
            String(p.nome || "").toLowerCase().indexOf(termo) >= 0 ||
            String(p.codigo || "").toLowerCase().indexOf(termo) >= 0 ||
            String(p.categoria || "").toLowerCase().indexOf(termo) >= 0
          );
        })
      : cat;

    var cont = $("dono-contagem-catalogo");
    if (cont) {
      cont.textContent = filtrados.length + " de " + cat.length + " produtos (exibindo até 50 por busca)";
    }

    var lista = $("dono-lista-produtos");
    limparNo(lista);
    if (!filtrados.length) {
      lista.appendChild(criarEl("p", "dono-vazio", "Nenhum produto encontrado."));
      return;
    }

    filtrados.slice(0, 50).forEach(function (prod) {
      var it = criarEl("div", "dono-item");
      var info = criarEl("div", "dono-item-info");
      var titulo = criarEl("div", "dono-item-titulo", prod.nome + " ");
      var badge = criarEl("span", "dono-badge " + (prod.ativo === false ? "dono-badge-erro" : "dono-badge-ok"), prod.ativo === false ? "Pausado" : "Ativo");
      titulo.appendChild(badge);
      info.appendChild(titulo);
      var meta = "Cód. " + prod.codigo + " · " + (prod.unidade || "UN") + " · Varejo: " + moeda(prod.preco_centavos || 0);
      if (prod.preco_atacado_centavos) {
        meta += " · Atacado: " + moeda(prod.preco_atacado_centavos);
      }
      info.appendChild(criarEl("div", "dono-item-meta", meta));
      it.appendChild(info);

      var acoes = criarEl("div", "dono-prod-acoes");
      var inp = document.createElement("input");
      inp.type = "text";
      inp.className = "dono-input dono-input-mini";
      inp.placeholder = "Novo R$";
      inp.setAttribute("aria-label", "Novo preço para " + prod.nome);
      inp.defaultValue = centavosParaTexto(prod.preco_centavos);
      acoes.appendChild(inp);

      var btnSalvar = criarEl("button", "botao botao-primario dono-btn-sm", "Salvar preço");
      btnSalvar.type = "button";
      btnSalvar.addEventListener("click", function () {
        var preco = textoParaDecimal(inp.value, 2);
        if (preco === null || preco === "" || decimalEhZero(preco)) {
          definirStatus("Informe um preço maior que zero (ex.: 12,50).", "erro");
          return;
        }
        inp.defaultValue = inp.value; // já enviado: libera a atualização automática da tela
        var msgPreco = "Alteração de preço de " + prod.nome + " enviada. A loja aplica em até 3 minutos.";
        if (destinoAtual().modo === "uma") {
          enviarComando({ tipo: "alterar_preco", codigo: prod.codigo, preco_venda: preco }, msgPreco);
        } else {
          enviarComando({ tipo: "editar_produto", sku: prod.codigo, preco_venda: preco }, msgPreco, { produto: true });
        }
      });
      acoes.appendChild(btnSalvar);

      var proximoAtivo = prod.ativo === false;
      var btnToggle = criarEl("button", "botao botao-secundario dono-btn-sm", proximoAtivo ? "Ativar" : "Pausar");
      btnToggle.type = "button";
      btnToggle.addEventListener("click", function () {
        var msgStatus = "Pedido para " + (proximoAtivo ? "ativar" : "pausar") + " " + prod.nome + " enviado.";
        if (destinoAtual().modo === "uma") {
          enviarComando({ tipo: "alterar_status_produto", codigo: prod.codigo, ativo: proximoAtivo }, msgStatus);
        } else {
          enviarComando({ tipo: "editar_produto", sku: prod.codigo, ativo: proximoAtivo }, msgStatus, { produto: true });
        }
      });
      acoes.appendChild(btnToggle);

      var btnEditar = criarEl("button", "botao botao-secundario dono-btn-sm", "Editar");
      btnEditar.type = "button";
      btnEditar.setAttribute("aria-label", "Editar o produto " + prod.nome);
      btnEditar.addEventListener("click", function () {
        abrirFormProduto(prod);
      });
      acoes.appendChild(btnEditar);
      it.appendChild(acoes);
      lista.appendChild(it);
    });
  }

  function nomeDoProduto(codigo) {
    if (!codigo) {
      return "";
    }
    var cat = (estado.dados && estado.dados.resumo && estado.dados.resumo.catalogo) || [];
    for (var i = 0; i < cat.length; i += 1) {
      if (cat[i].codigo === codigo) {
        return " · " + cat[i].nome;
      }
    }
    return " · código " + codigo;
  }

  /* "estraga em 2 dias, 14h e 20min" | "estraga em 3h 15min" | "vencido há 2h" */
  function tempoRestante(venceIso) {
    var min = Math.round((new Date(venceIso).getTime() - Date.now()) / 60000);
    if (!isFinite(min)) {
      return "";
    }
    var abs = Math.abs(min);
    var d = Math.floor(abs / 1440);
    var h = Math.floor((abs % 1440) / 60);
    var m = abs % 60;
    var txt = d ? d + (d === 1 ? " dia" : " dias") + ", " + h + "h e " + m + "min" : (h ? h + "h" + (m ? " " + m + "min" : "") : m + "min");
    return (min < 0 ? "vencido há " : "estraga em ") + txt;
  }

  function renderizarPereciveis(lista) {
    var cartao = $("dono-cartao-pereciveis");
    var el = $("dono-lista-pereciveis");
    if (!cartao || !el) {
      return;
    }
    limparNo(el);
    cartao.hidden = !lista.length;
    var rotulos = { fresco: "Fresco", atencao: "Atenção", urgente: "Urgente", vencido: "Vencido" };
    lista.forEach(function (p) {
      var it = criarEl("div", "dono-item");
      var info = criarEl("div", "dono-item-info");
      info.appendChild(criarEl("div", "dono-item-titulo", p.produto));
      info.appendChild(criarEl("div", "dono-item-meta", String(p.qtd).replace(".", ",") + " " + (p.unidade || "") + " · " + tempoRestante(p.vence_em_utc)));
      it.appendChild(info);
      var cls = p.situacao === "fresco" ? "dono-badge-ok" : (p.situacao === "atencao" ? "dono-badge-aviso" : "dono-badge-erro");
      it.appendChild(criarEl("span", "dono-badge " + cls, rotulos[p.situacao] || ""));
      el.appendChild(it);
    });
  }

  function renderizarComandos() {
    var lista = $("dono-lista-comandos");
    limparNo(lista);
    if (!estado.comandos.length) {
      lista.appendChild(criarEl("p", "dono-vazio", "Nenhuma mudança enviada recentemente."));
      return;
    }
    estado.comandos.slice(0, 20).forEach(function (c) {
      var it = criarEl("div", "dono-item");
      var info = criarEl("div", "dono-item-info");
      info.appendChild(criarEl("div", "dono-item-titulo", (NOMES_COMANDO[c.tipo] || "Mudança") + nomeDoProduto(c.codigo)));
      info.appendChild(criarEl("div", "dono-item-meta", c.motivo || (c.status === "PENDENTE" ? "O computador da loja aplica em até 3 minutos" : "")));
      it.appendChild(info);
      var cls = c.status === "APLICADO" ? "dono-badge-ok" : (c.status === "REJEITADO" ? "dono-badge-erro" : "dono-badge-aviso");
      var rot = c.status === "APLICADO" ? "Aplicado na loja" : (c.status === "REJEITADO" ? "Não aplicado" : "Aguardando a loja");
      it.appendChild(criarEl("span", "dono-badge " + cls, rot));
      lista.appendChild(it);
    });
  }

  function renderizarAlertas(dados) {
    var r = (dados && dados.resumo) || {};

    renderizarPereciveis(r.pereciveis || []);

    var bolEl = $("dono-lista-boletos");
    limparNo(bolEl);
    var boletos = r.boletos_vencendo || [];
    if (!boletos.length) {
      bolEl.appendChild(criarEl("p", "dono-vazio", "Nenhum boleto vencendo nos próximos 7 dias."));
    } else {
      boletos.forEach(function (b) {
        var it = criarEl("div", "dono-item");
        var info = criarEl("div", "dono-item-info");
        info.appendChild(criarEl("div", "dono-item-titulo", b.fornecedor || b.titulo));
        info.appendChild(criarEl("div", "dono-item-meta", (b.atrasado ? "Atrasado desde " : "Vence em ") + String(b.vencimento || "-").split("-").reverse().join("/")));
        it.appendChild(info);
        it.appendChild(criarEl("span", "dono-item-valor", moeda(b.valor_centavos || 0)));
        bolEl.appendChild(it);
      });
    }

    var estEl = $("dono-lista-estoque");
    limparNo(estEl);
    var crit = r.estoque_critico_itens || [];
    if (!crit.length) {
      estEl.appendChild(criarEl("p", "dono-vazio", "Nenhum produto em estoque baixo."));
    } else {
      crit.forEach(function (c) {
        var it = criarEl("div", "dono-item");
        var info = criarEl("div", "dono-item-info");
        info.appendChild(criarEl("div", "dono-item-titulo", c.produto));
        info.appendChild(criarEl("div", "dono-item-meta", "Tem: " + c.qtd + " " + (c.unidade || "") + (c.minimo ? " · Mín.: " + c.minimo : "")));
        it.appendChild(info);
        estEl.appendChild(it);
      });
    }

    var perEl = $("dono-lista-perdas");
    limparNo(perEl);
    var perdas = r.perdas_quebras || {};
    var itensPerda = perdas.itens || [];
    if (!itensPerda.length) {
      perEl.appendChild(criarEl("p", "dono-vazio", "Nenhuma perda ou quebra registrada hoje."));
    } else {
      perEl.appendChild(criarEl("div", "dono-item-meta", "Total hoje: " + moeda(perdas.total_centavos || 0) + " (" + (perdas.qtd_registros || 0) + " registro(s))"));
      itensPerda.forEach(function (p) {
        var it = criarEl("div", "dono-item");
        var info = criarEl("div", "dono-item-info");
        info.appendChild(criarEl("div", "dono-item-titulo", p.produto));
        info.appendChild(criarEl("div", "dono-item-meta", p.qtd + " " + (p.unidade || "") + " · " + (p.motivo || "")));
        it.appendChild(info);
        it.appendChild(criarEl("span", "dono-item-valor", moeda(p.custo_centavos || 0)));
        perEl.appendChild(it);
      });
    }

    var entEl = $("dono-lista-entregas");
    limparNo(entEl);
    var entregas = r.entregas_pendentes || [];
    if (!entregas.length) {
      entEl.appendChild(criarEl("p", "dono-vazio", "Nenhuma entrega pendente."));
    } else {
      entregas.forEach(function (e) {
        var it = criarEl("div", "dono-item");
        var info = criarEl("div", "dono-item-info");
        info.appendChild(criarEl("div", "dono-item-titulo", "Entrega #" + e.id + (e.bairro ? " · " + e.bairro : "")));
        info.appendChild(criarEl("div", "dono-item-meta", e.status + (e.cobrar_na_entrega ? " · Cobrar na entrega" : " · Paga")));
        it.appendChild(info);
        it.appendChild(criarEl("span", "dono-item-valor", moeda(e.valor_centavos || 0)));
        entEl.appendChild(it);
      });
    }
  }

  function renderizarSeguranca(dados) {
    var r = (dados && dados.resumo) || {};
    var inpDesc = $("dono-input-desconto");
    if (inpDesc && r.desconto_maximo_pct !== undefined) {
      inpDesc.value = String(r.desconto_maximo_pct).replace(".", ",");
    }

    var apEl = $("dono-lista-aprovacoes");
    limparNo(apEl);
    var aprovs = r.aprovacoes_gerente || [];
    if (!aprovs.length) {
      apEl.appendChild(criarEl("p", "dono-vazio", "Nenhuma solicitação do gerente aguardando aprovação."));
    } else {
      aprovs.forEach(function (ap) {
        var it = criarEl("div", "dono-item");
        var info = criarEl("div", "dono-item-info");
        info.appendChild(criarEl("div", "dono-item-titulo", "#" + ap.id + " · " + ap.descricao));
        info.appendChild(criarEl("div", "dono-item-meta", (ap.solicitante || "Gerente") + (ap.criado_em ? " · " + ap.criado_em : "")));
        it.appendChild(info);
        var ac = criarEl("div", "dono-prod-acoes");
        var bOk = criarEl("button", "botao botao-primario dono-btn-sm", "Aprovar");
        bOk.type = "button";
        bOk.addEventListener("click", function () {
          enviarComando({ tipo: "decidir_aprovacao_gerente", pendencia_id: ap.id, decisao: "aprovar", motivo: "Aprovado pelo App do Dono" }, "Aprovação enviada à loja.");
        });
        var bNo = criarEl("button", "botao dono-btn-sair dono-btn-sm", "Recusar");
        bNo.type = "button";
        bNo.addEventListener("click", function () {
          enviarComando({ tipo: "decidir_aprovacao_gerente", pendencia_id: ap.id, decisao: "recusar", motivo: "Recusado pelo App do Dono" }, "Recusa enviada à loja.");
        });
        ac.appendChild(bOk);
        ac.appendChild(bNo);
        it.appendChild(ac);
        apEl.appendChild(it);
      });
    }

    var lanEl = $("dono-lista-lan");
    limparNo(lanEl);
    var lans = r.aparelhos_lan || [];
    if (!lans.length) {
      lanEl.appendChild(criarEl("p", "dono-vazio", "Nenhum aparelho extra conectado na loja."));
    } else {
      lans.forEach(function (d) {
        var it = criarEl("div", "dono-item");
        var info = criarEl("div", "dono-item-info");
        info.appendChild(criarEl("div", "dono-item-titulo", d.nome));
        info.appendChild(criarEl("div", "dono-item-meta", d.ultimo_acesso ? "Último acesso: " + d.ultimo_acesso : "Ativo na rede da loja"));
        it.appendChild(info);
        var btn = criarEl("button", "botao dono-btn-sair dono-btn-sm", "Desconectar");
        btn.type = "button";
        btn.addEventListener("click", function () {
          enviarComando({ tipo: "desconectar_aparelho_lan", dispositivo_lan_id: d.id }, "Pedido para desconectar " + d.nome + " enviado à loja.");
        });
        it.appendChild(btn);
        lanEl.appendChild(it);
      });
    }
  }

  function carregarComandos() {
    var q = estado.lojaRef ? "?loja=" + encodeURIComponent(estado.lojaRef) : "";
    return requisitar("GET", "/public/v1/dono/comandos" + q)
      .then(function (resp) {
        estado.comandos = resp.comandos || [];
        var esperando = estado.comandos.some(function (c) {
          return c.status === "PENDENTE";
        });
        var acabou = estado.aguardandoLoja && !esperando;
        estado.aguardandoLoja = esperando;
        renderizarComandos();
        agendarPainel(); // com mudança esperando, confere a cada 15 s
        if (acabou) {
          var ultimo = estado.comandos[0] || {};
          if (ultimo.status === "APLICADO") {
            definirStatus("Pronto! A loja já aplicou: " + (NOMES_COMANDO[ultimo.tipo] || "mudança") + nomeDoProduto(ultimo.codigo) + ".", "ok");
          } else {
            definirStatus("A loja não aplicou a mudança. " + (ultimo.motivo || ""), "erro");
          }
        }
        return acabou;
      })
      .catch(function () {
        return false; // a próxima conferência tenta de novo
      });
  }

  /* Devolve true só quando os dados realmente chegaram. */
  function carregarDadosLoja(silencioso) {
    var q = estado.lojaRef ? "?loja=" + encodeURIComponent(estado.lojaRef) : "";
    return requisitar("GET", "/public/v1/dono/dados" + q)
      .then(function (dados) {
        estado.dados = dados;
        if (dados.loja_selecionada && dados.loja_selecionada.loja_ref) {
          estado.lojaRef = dados.loja_selecionada.loja_ref;
        }
        renderizarSeletorLojas(dados.lojas || [], estado.lojaRef);
        renderizarDestino();
        renderizarResumo(dados);
        renderizarCatalogo(($("dono-busca-produto") && $("dono-busca-produto").value) || "");
        renderizarAlertas(dados);
        renderizarSeguranca(dados);
        mostrarTela("painel");
        atualizarSeloLoja(dados);
        agendarPainel();
        return carregarComandos().then(function () {
          return true;
        });
      })
      .catch(function (err) {
        if (err.status === 401) {
          encerrarSessaoLocal(err.message || "Seu acesso terminou. Entre de novo.");
          return false;
        }
        if (estado.tela !== "painel") {
          mostrarFalhaAoAbrir(err);
        } else if (!silencioso) {
          definirStatus(err.message || "Não foi possível carregar os dados da loja.", "erro");
        }
        return false;
      });
  }

  /* Nunca redesenha enquanto o dono digita um preço, um produto ou confirma um envio. */
  function donoEditando() {
    var ativo = document.activeElement;
    var painel = $("tela-dono-painel");
    var form = $("dono-form-produto-cartao");
    if ((form && !form.hidden) || estado.resolverConfirmacao) {
      return true;
    }
    if (ativo && painel && painel.contains(ativo) && /^(INPUT|SELECT|TEXTAREA)$/.test(ativo.tagName)) {
      return true;
    }
    return Array.prototype.some.call(document.querySelectorAll("#dono-lista-produtos .dono-input-mini"), function (inp) {
      return inp.value !== inp.defaultValue;
    });
  }

  function agendarPainel() {
    window.clearTimeout(estado.timerPainel);
    if (estado.tela !== "painel") {
      return;
    }
    estado.timerPainel = window.setTimeout(rodadaPainel, estado.aguardandoLoja ? INTERVALO_ENVIADOS_MS : INTERVALO_PAINEL_MS);
  }

  function rodadaPainel() {
    if (estado.tela !== "painel" || document.hidden) {
      agendarPainel();
      return;
    }
    if (estado.aguardandoLoja) {
      carregarComandos().then(function (acabou) {
        if (acabou && !donoEditando()) {
          carregarDadosLoja(true).then(agendarPainel);
        } else {
          agendarPainel();
        }
      });
      return;
    }
    if (donoEditando()) {
      agendarPainel();
      return;
    }
    carregarDadosLoja(true).then(agendarPainel);
  }

  function mostrarAbrindo() {
    mostrarTela("abrindo");
    $("dono-abrindo-titulo").textContent = "Abrindo seu painel…";
    $("dono-abrindo-texto").textContent = "Só um instante.";
    $("dono-abrindo-acoes").hidden = true;
  }

  function mostrarFalhaAoAbrir(err) {
    definirStatus("", "");
    mostrarTela("abrindo");
    $("dono-abrindo-titulo").textContent = "Não deu para abrir agora";
    $("dono-abrindo-texto").textContent = (err && err.message) || "Tente de novo em instantes.";
    $("dono-abrindo-acoes").hidden = false;
  }

  function encerrarSessaoLocal(mensagem) {
    salvarToken("");
    estado.dados = null;
    estado.comandos = [];
    estado.aguardandoLoja = false;
    window.clearTimeout(estado.timerPainel);
    responderConfirmacao(false);
    mostrarTela("login");
    definirStatus(mensagem || "", mensagem ? "erro" : "");
  }

  function esperarAprovacao(codigo) {
    $("dono-codigo-aprovacao").textContent = codigo || "--- ---";
    $("dono-aprovacao-situacao").textContent = "Esta tela abre sozinha assim que você aprovar.";
    definirStatus("", "");
    mostrarTela("aprovacao");
    window.clearInterval(estado.timerAprovacao);
    estado.timerAprovacao = window.setInterval(verificarAprovacao, INTERVALO_APROVACAO_MS);
  }

  function verificarAprovacao(porClique) {
    if (!estado.token || estado.tela !== "aprovacao") {
      return;
    }
    var situacao = $("dono-aprovacao-situacao");
    if (porClique === true) {
      situacao.textContent = "Conferindo…";
    }
    requisitar("GET", "/public/v1/dono/sessao")
      .then(function (resp) {
        if (estado.tela !== "aprovacao") {
          return;
        }
        if (resp.status === "APROVADO" && resp.token) {
          salvarToken(resp.token);
          mostrarAbrindo();
          carregarDadosLoja().then(function (ok) {
            if (ok) {
              definirStatus("Aparelho aprovado. Tudo pronto!", "ok");
            }
          });
          return;
        }
        if (resp.codigo_aprovacao) {
          $("dono-codigo-aprovacao").textContent = resp.codigo_aprovacao;
        }
        situacao.textContent = porClique === true
          ? "Ainda não foi aprovado no computador da loja. Esta tela abre sozinha assim que você aprovar."
          : "Esta tela abre sozinha assim que você aprovar.";
      })
      .catch(function (err) {
        if (err.status === 401) {
          encerrarSessaoLocal(err.message || "Pedido recusado ou vencido. Entre de novo.");
          return;
        }
        situacao.textContent = "Sem conexão agora. Continuo tentando sozinho.";
      });
  }

  /* Abre com a chave guardada. Falha de internet nunca desconecta: mostra o motivo e um botão para tentar de novo. */
  function abrirComSessaoSalva() {
    mostrarAbrindo();
    requisitar("GET", "/public/v1/dono/sessao")
      .then(function (resp) {
        if (resp.status === "APROVADO") {
          if (resp.token) {
            salvarToken(resp.token);
          }
          return carregarDadosLoja();
        }
        if (resp.status === "AGUARDANDO_APROVACAO") {
          esperarAprovacao(resp.codigo_aprovacao);
          return false;
        }
        encerrarSessaoLocal("");
        return false;
      })
      .catch(function (err) {
        if (err.status === 401) {
          encerrarSessaoLocal("Seu acesso terminou. Entre de novo.");
          return;
        }
        mostrarFalhaAoAbrir(err);
      });
  }

  /* O QR Code do computador traz só o usuário (?u=). Ele é preenchido e some do endereço na hora. */
  function lerUsuarioDoEndereco() {
    if (!window.URLSearchParams || !window.location.search) {
      return "";
    }
    var usu = String(new window.URLSearchParams(window.location.search).get("u") || "").trim().toLowerCase();
    if (window.history && window.history.replaceState && window.location.protocol !== "file:") {
      window.history.replaceState(null, "", window.location.pathname);
    }
    return RE_USUARIO.test(usu) ? usu : "";
  }

  function instrucaoInstalar() {
    var ua = String(navigator.userAgent || "");
    if (/iPhone|iPad|iPod/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1)) {
      return "No iPhone: toque em Compartilhar (o quadrado com a seta) e depois em \"Adicionar à Tela de Início\".";
    }
    if (/Android/.test(ua)) {
      return "No Android: toque nos três pontinhos do navegador e depois em \"Instalar app\" ou \"Adicionar à tela inicial\".";
    }
    return "No computador: clique no ícone de instalar, no fim da barra de endereço do Chrome ou do Edge.";
  }

  function jaInstalado() {
    return !!(window.navigator.standalone || (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches));
  }

  function ativarAba(nomeAba) {
    var botoes = document.querySelectorAll(".dono-aba");
    var paineis = document.querySelectorAll(".dono-painel-aba");
    botoes.forEach(function (b) {
      var ativa = b.getAttribute("data-aba") === nomeAba;
      b.className = "dono-aba" + (ativa ? " dono-aba-ativa" : "");
      b.setAttribute("aria-selected", ativa ? "true" : "false");
    });
    paineis.forEach(function (p) {
      p.hidden = p.getAttribute("data-painel-aba") !== nomeAba;
    });
  }

  function iniciar() {
    estado.aparelhoId = obterAparelhoId();
    var caixaContinuar = $("dono-continuar");
    if (caixaContinuar) {
      caixaContinuar.checked = /Android|iPhone|iPad|iPod/.test(String(navigator.userAgent || "")); // no computador, só se pedir
    }
    estado.token = lerTokenSalvo();

    var btnInst = $("btn-instalar-pwa");
    window.addEventListener("beforeinstallprompt", function (ev) {
      ev.preventDefault();
      estado.eventoInstalar = ev;
    });
    window.addEventListener("appinstalled", function () {
      if (btnInst) {
        btnInst.hidden = true;
      }
      $("dono-como-instalar").hidden = true;
    });
    if (btnInst) {
      btnInst.hidden = jaInstalado();
      btnInst.addEventListener("click", function () {
        if (estado.eventoInstalar) {
          estado.eventoInstalar.prompt();
          estado.eventoInstalar = null;
          return;
        }
        var como = $("dono-como-instalar");
        como.textContent = instrucaoInstalar();
        como.hidden = false;
      });
    }

    var campoSenha = $("dono-senha");
    var btnVer = $("btn-dono-ver-senha");
    if (btnVer && campoSenha) {
      btnVer.addEventListener("click", function () {
        var mostrar = campoSenha.type === "password";
        campoSenha.type = mostrar ? "text" : "password";
        btnVer.textContent = mostrar ? "Esconder" : "Mostrar";
        btnVer.setAttribute("aria-pressed", mostrar ? "true" : "false");
      });
    }

    var formLogin = $("form-dono-login");
    if (formLogin) {
      formLogin.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var btnEntrar = $("btn-dono-entrar");
        var usu = String(($("dono-usuario") && $("dono-usuario").value) || "").trim();
        var sen = String((campoSenha && campoSenha.value) || "");
        if (!usu) {
          definirStatus("Digite o usuário que você criou no computador da loja.", "erro");
          $("dono-usuario").focus();
          return;
        }
        if (sen.length < 10) {
          definirStatus("Digite a senha completa. Ela tem 10 letras e números ou mais.", "erro");
          campoSenha.focus();
          return;
        }
        if (btnEntrar.disabled) {
          return;
        }
        btnEntrar.disabled = true;
        btnEntrar.textContent = "Entrando…";
        definirStatus("", "");
        requisitar("POST", "/public/v1/dono/entrar", {
          usuario: usu,
          senha: sen,
          aparelho_id: estado.aparelhoId,
          aparelho_nome: detectarNomeAparelho(),
        })
          .then(function (resp) {
            if (resp.aparelho_id) {
              estado.aparelhoId = resp.aparelho_id;
            }
            salvarToken(resp.token || "");
            campoSenha.value = "";
            if (resp.status === "AGUARDANDO_APROVACAO") {
              esperarAprovacao(resp.codigo_aprovacao);
              return true;
            }
            mostrarAbrindo();
            return carregarDadosLoja();
          })
          .catch(function (err) {
            if (err.codigo === "CREDENCIAIS_INVALIDAS") {
              definirStatus("Usuário ou senha não conferem. Use os que você criou no computador da loja. Se ainda não criou, veja \"Primeiro acesso\" logo abaixo.", "erro");
              $("dono-ajuda-entrar").open = true;
              return;
            }
            definirStatus(err.message || "Não foi possível entrar agora. Tente de novo.", "erro");
          })
          .then(function () {
            btnEntrar.disabled = false;
            btnEntrar.textContent = "Entrar";
          });
      });
    }

    $("btn-verificar-aprovacao").addEventListener("click", function () {
      verificarAprovacao(true);
    });
    $("btn-cancelar-aprovacao").addEventListener("click", function () {
      encerrarSessaoLocal("");
    });
    $("btn-dono-tentar").addEventListener("click", abrirComSessaoSalva);
    $("btn-dono-outro-login").addEventListener("click", function () {
      encerrarSessaoLocal("");
    });

    /* Voltou para o app ou a internet voltou: confere na hora, sem esperar o próximo ciclo. */
    function retomar() {
      if (document.hidden) {
        return;
      }
      if (estado.tela === "aprovacao") {
        verificarAprovacao();
      } else if (estado.tela === "painel") {
        rodadaPainel();
      } else if (estado.tela === "abrindo" && !$("dono-abrindo-acoes").hidden) {
        abrirComSessaoSalva();
      }
    }
    document.addEventListener("visibilitychange", retomar);
    window.addEventListener("online", retomar);

    var btnAtualizar = $("btn-dono-atualizar");
    if (btnAtualizar) {
      btnAtualizar.addEventListener("click", function () {
        definirStatus("Atualizando…", "");
        btnAtualizar.disabled = true;
        carregarDadosLoja().then(function (ok) {
          btnAtualizar.disabled = false;
          if (ok) {
            definirStatus("Tela atualizada.", "ok");
          }
        });
      });
    }

    var btnSair = $("btn-dono-sair");
    if (btnSair) {
      btnSair.addEventListener("click", function () {
        confirmarEnvioMultiplo("Sair deste aparelho? Para entrar de novo, será preciso aprovar outra vez no computador da loja.", "Sair").then(function (aceitou) {
          if (!aceitou) {
            return;
          }
          requisitar("POST", "/public/v1/dono/sair", {}).catch(function () {
            /* encerra local sempre */
          }).then(function () {
            encerrarSessaoLocal("");
            definirStatus("Você saiu do App do Dono neste aparelho.", "ok");
          });
        });
      });
    }

    var seletor = $("dono-seletor-loja");
    if (seletor) {
      seletor.addEventListener("change", function () {
        estado.lojaRef = seletor.value;
        try {
          window.sessionStorage.setItem(STORAGE_LOJA, estado.lojaRef);
        } catch (_err) {
          /* ignore */
        }
        carregarDadosLoja();
      });
    }

    var btnNovoProduto = $("btn-dono-novo-produto");
    if (btnNovoProduto) {
      btnNovoProduto.addEventListener("click", function () {
        abrirFormProduto(null);
      });
    }
    var formProduto = $("form-dono-produto");
    if (formProduto) {
      formProduto.addEventListener("submit", function (ev) {
        ev.preventDefault();
        enviarFormProduto();
      });
    }
    var btnCancelarProduto = $("btn-dono-prod-cancelar");
    if (btnCancelarProduto) {
      btnCancelarProduto.addEventListener("click", fecharFormProduto);
    }
    var btnConfirmaOk = $("btn-dono-confirma-ok");
    if (btnConfirmaOk) {
      btnConfirmaOk.addEventListener("click", function () {
        responderConfirmacao(true);
      });
    }
    var btnConfirmaNao = $("btn-dono-confirma-cancelar");
    if (btnConfirmaNao) {
      btnConfirmaNao.addEventListener("click", function () {
        responderConfirmacao(false);
      });
    }

    var busca = $("dono-busca-produto");
    if (busca) {
      busca.addEventListener("input", function () {
        renderizarCatalogo(busca.value);
      });
    }

    var formDesc = $("form-desconto-maximo");
    if (formDesc) {
      formDesc.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var val = String(($("dono-input-desconto") && $("dono-input-desconto").value) || "").trim();
        enviarComando({ tipo: "ajustar_desconto_maximo", desconto_maximo_pct: val }, "Novo limite de desconto enviado à loja.");
      });
    }

    document.querySelectorAll(".dono-aba").forEach(function (btn) {
      btn.addEventListener("click", function () {
        ativarAba(btn.getAttribute("data-aba"));
      });
    });

    var usuarioDoQr = lerUsuarioDoEndereco();
    if (estado.token) {
      abrirComSessaoSalva();
      return;
    }
    if (usuarioDoQr) {
      $("dono-usuario").value = usuarioDoQr;
      campoSenha.focus();
    }
    if (navigator.onLine === false) {
      definirStatus("Você está sem internet agora. O App do Dono funciona somente com internet.", "erro");
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
