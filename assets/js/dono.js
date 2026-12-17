/* App do Dono PWA (/dono/) — v0.14.4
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
  };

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

  function obterAparelhoId() {
    try {
      var salvo = window.localStorage.getItem(STORAGE_DEV_ID) || "";
      if (/^[A-Za-z0-9_-]{8,64}$/.test(salvo)) {
        return salvo;
      }
      var novo = "dev_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
      window.localStorage.setItem(STORAGE_DEV_ID, novo);
      return novo;
    } catch (_err) {
      return "dev_web_" + Date.now().toString(36);
    }
  }

  function salvarToken(tok) {
    estado.token = tok || "";
    try {
      if (estado.token) {
        window.sessionStorage.setItem(STORAGE_TOKEN, estado.token);
      } else {
        window.sessionStorage.removeItem(STORAGE_TOKEN);
      }
    } catch (_err) {
      /* segue em memória */
    }
  }

  function lerTokenSalvo() {
    try {
      return window.sessionStorage.getItem(STORAGE_TOKEN) || "";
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
    if (dados.online) {
      selo.className = "dono-selo-loja dono-selo-loja-online";
      selo.textContent = "Loja online · atualizado agora";
      return;
    }
    selo.className = "dono-selo-loja dono-selo-loja-offline";
    var horaTxt = "";
    if (dados.atualizado_em_utc) {
      var dt = new Date(dados.atualizado_em_utc);
      if (!isNaN(dt.getTime())) {
        var hh = String(dt.getHours()).padStart(2, "0");
        var mm = String(dt.getMinutes()).padStart(2, "0");
        horaTxt = " · último envio às " + hh + ":" + mm;
      }
    }
    selo.textContent = "Loja offline" + horaTxt;
  }

  function mostrarTela(qual) {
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
    if (corpo !== undefined && corpo !== null) {
      headers["Content-Type"] = "application/json";
      opts.body = JSON.stringify(corpo);
    }
    return window.fetch(base + caminho, opts).then(function (resp) {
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

  function enviarComando(payload, msgOk) {
    var cid = "cmd_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
    var corpo = Object.assign({ comando_id: cid, loja_ref: estado.lojaRef }, payload);
    var q = estado.lojaRef ? "?loja=" + encodeURIComponent(estado.lojaRef) : "";
    definirStatus("Enviando comando seguro para a fila da loja...", "");
    return requisitar("POST", "/public/v1/dono/comandos" + q, corpo)
      .then(function () {
        definirStatus(msgOk || "Comando enviado para a fila da loja (aguardando sincronização).", "ok");
        return carregarComandos();
      })
      .catch(function (err) {
        if (err.status === 401) {
          encerrarSessaoLocal("Sessão encerrada pelo PC da loja. Faça login novamente.");
          return;
        }
        definirStatus(err.message || "Não foi possível enviar o comando.", "erro");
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
      inp.value = (Number(prod.preco_centavos || 0) / 100).toFixed(2).replace(".", ",");
      acoes.appendChild(inp);

      var btnSalvar = criarEl("button", "botao botao-primario dono-btn-sm", "Salvar preço");
      btnSalvar.type = "button";
      btnSalvar.addEventListener("click", function () {
        enviarComando(
          { tipo: "alterar_preco", codigo: prod.codigo, preco_venda: inp.value },
          "Alteração de preço de " + prod.nome + " enviada para a fila da loja."
        );
      });
      acoes.appendChild(btnSalvar);

      var proximoAtivo = prod.ativo === false;
      var btnToggle = criarEl("button", "botao botao-secundario dono-btn-sm", proximoAtivo ? "Ativar" : "Pausar");
      btnToggle.type = "button";
      btnToggle.addEventListener("click", function () {
        enviarComando(
          { tipo: "alterar_status_produto", codigo: prod.codigo, ativo: proximoAtivo },
          "Comando para " + (proximoAtivo ? "ativar" : "pausar") + " " + prod.nome + " enviado à loja."
        );
      });
      acoes.appendChild(btnToggle);
      it.appendChild(acoes);
      lista.appendChild(it);
    });
  }

  function renderizarComandos() {
    var lista = $("dono-lista-comandos");
    limparNo(lista);
    if (!estado.comandos.length) {
      lista.appendChild(criarEl("p", "dono-vazio", "Nenhum comando enviado recentemente."));
      return;
    }
    estado.comandos.slice(0, 20).forEach(function (c) {
      var it = criarEl("div", "dono-item");
      var info = criarEl("div", "dono-item-info");
      info.appendChild(criarEl("div", "dono-item-titulo", c.tipo + (c.codigo ? " · " + c.codigo : "")));
      info.appendChild(criarEl("div", "dono-item-meta", c.motivo || "Aguardando a loja sincronizar"));
      it.appendChild(info);
      var cls = c.status === "APLICADO" ? "dono-badge-ok" : (c.status === "REJEITADO" ? "dono-badge-erro" : "dono-badge-aviso");
      var rot = c.status === "APLICADO" ? "Aplicado na loja" : (c.status === "REJEITADO" ? "Rejeitado" : "Na fila");
      it.appendChild(criarEl("span", "dono-badge " + cls, rot));
      lista.appendChild(it);
    });
  }

  function renderizarAlertas(dados) {
    var r = (dados && dados.resumo) || {};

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
        info.appendChild(criarEl("div", "dono-item-meta", "Vence em " + (b.vencimento || "-") + (b.atrasado ? " (ATRASADO)" : "")));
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
        info.appendChild(criarEl("div", "dono-item-meta", "Atual: " + c.qtd + " " + (c.unidade || "") + (c.minimo ? " · Mín.: " + c.minimo : "")));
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
      lanEl.appendChild(criarEl("p", "dono-vazio", "Nenhum aparelho LAN extra conectado na loja."));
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
          enviarComando({ tipo: "desconectar_aparelho_lan", dispositivo_lan_id: d.id }, "Comando para desconectar " + d.nome + " enviado à loja.");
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
        renderizarComandos();
      })
      .catch(function () {
        /* silencioso */
      });
  }

  function carregarDadosLoja() {
    var q = estado.lojaRef ? "?loja=" + encodeURIComponent(estado.lojaRef) : "";
    return requisitar("GET", "/public/v1/dono/dados" + q)
      .then(function (dados) {
        estado.dados = dados;
        if (dados.loja_selecionada && dados.loja_selecionada.loja_ref) {
          estado.lojaRef = dados.loja_selecionada.loja_ref;
        }
        atualizarSeloLoja(dados);
        renderizarSeletorLojas(dados.lojas || [], estado.lojaRef);
        renderizarResumo(dados);
        renderizarCatalogo(($("dono-busca-produto") && $("dono-busca-produto").value) || "");
        renderizarAlertas(dados);
        renderizarSeguranca(dados);
        mostrarTela("painel");
        return carregarComandos();
      })
      .catch(function (err) {
        if (err.status === 401) {
          encerrarSessaoLocal(err.message || "Sessão encerrada. Entre novamente.");
          return;
        }
        definirStatus(err.message || "Não foi possível carregar os dados da loja.", "erro");
      });
  }

  function encerrarSessaoLocal(mensagem) {
    salvarToken("");
    estado.dados = null;
    mostrarTela("login");
    if (mensagem) {
      definirStatus(mensagem, "erro");
    }
  }

  function verificarAprovacao() {
    if (!estado.token) {
      return;
    }
    requisitar("GET", "/public/v1/dono/sessao")
      .then(function (resp) {
        if (resp.status === "APROVADO" && resp.token) {
          salvarToken(resp.token);
          definirStatus("Aparelho aprovado! Carregando dados da loja...", "ok");
          carregarDadosLoja();
          return;
        }
        if (resp.codigo_aprovacao) {
          var codEl = $("dono-codigo-aprovacao");
          if (codEl) {
            codEl.textContent = resp.codigo_aprovacao;
          }
        }
      })
      .catch(function (err) {
        if (err.status === 401) {
          encerrarSessaoLocal(err.message || "Pedido recusado ou expirado. Entre novamente.");
        }
      });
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
    estado.token = lerTokenSalvo();

    window.addEventListener("beforeinstallprompt", function (ev) {
      ev.preventDefault();
      estado.eventoInstalar = ev;
      var btnInst = $("btn-instalar-pwa");
      if (btnInst) {
        btnInst.hidden = false;
      }
    });

    var btnInst = $("btn-instalar-pwa");
    if (btnInst) {
      btnInst.addEventListener("click", function () {
        if (!estado.eventoInstalar) {
          return;
        }
        estado.eventoInstalar.prompt();
        estado.eventoInstalar = null;
        btnInst.hidden = true;
      });
    }

    var formLogin = $("form-dono-login");
    if (formLogin) {
      formLogin.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var usu = String(($("dono-usuario") && $("dono-usuario").value) || "").trim();
        var sen = String(($("dono-senha") && $("dono-senha").value) || "");
        if (!usu || sen.length < 10) {
          definirStatus("Informe seu usuário/e-mail e a senha forte (mínimo 10 caracteres).", "erro");
          return;
        }
        definirStatus("Verificando credenciais com segurança...", "");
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
            if (resp.status === "AGUARDANDO_APROVACAO") {
              var codEl = $("dono-codigo-aprovacao");
              if (codEl) {
                codEl.textContent = resp.codigo_aprovacao || "--- ---";
              }
              definirStatus("", "");
              mostrarTela("aprovacao");
              if (estado.timerAprovacao) {
                window.clearInterval(estado.timerAprovacao);
              }
              estado.timerAprovacao = window.setInterval(verificarAprovacao, 4000);
              return;
            }
            definirStatus("", "");
            carregarDadosLoja();
          })
          .catch(function (err) {
            definirStatus(err.message || "Usuário ou senha inválidos.", "erro");
          });
      });
    }

    var btnVerif = $("btn-verificar-aprovacao");
    if (btnVerif) {
      btnVerif.addEventListener("click", verificarAprovacao);
    }
    var btnCanc = $("btn-cancelar-aprovacao");
    if (btnCanc) {
      btnCanc.addEventListener("click", function () {
        encerrarSessaoLocal("");
      });
    }

    var btnAtualizar = $("btn-dono-atualizar");
    if (btnAtualizar) {
      btnAtualizar.addEventListener("click", function () {
        definirStatus("Atualizando dados da loja...", "");
        carregarDadosLoja().then(function () {
          definirStatus("Dados atualizados.", "ok");
        });
      });
    }

    var btnSair = $("btn-dono-sair");
    if (btnSair) {
      btnSair.addEventListener("click", function () {
        requisitar("POST", "/public/v1/dono/sair", {}).catch(function () {
          /* encerra local sempre */
        }).then(function () {
          encerrarSessaoLocal("Você saiu do App do Dono neste aparelho.");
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

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      definirStatus("Você está sem internet agora. O App do Dono funciona somente com internet.", "erro");
      return;
    }

    if (estado.token) {
      requisitar("GET", "/public/v1/dono/sessao")
        .then(function (resp) {
          if (resp.status === "APROVADO") {
            if (resp.token) {
              salvarToken(resp.token);
            }
            carregarDadosLoja();
          } else if (resp.status === "AGUARDANDO_APROVACAO") {
            var codEl = $("dono-codigo-aprovacao");
            if (codEl) {
              codEl.textContent = resp.codigo_aprovacao || "--- ---";
            }
            mostrarTela("aprovacao");
            estado.timerAprovacao = window.setInterval(verificarAprovacao, 4000);
          } else {
            encerrarSessaoLocal("");
          }
        })
        .catch(function () {
          encerrarSessaoLocal("");
        });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
