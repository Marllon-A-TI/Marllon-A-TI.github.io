/* Portal do Contador Parceiro (/contador/) — v0.15.4
 * CSP estrita: zero inline, só textContent e createElement. Usa a mesma sessão do App do Parceiro (só nesta aba).
 * O token vai sempre no cabeçalho Authorization (nunca no endereço da página); o pacote é baixado como arquivo local.
 */
(function () {
  "use strict";

  var cfg = window.FLUXO_SITE_CONFIG || {};
  var CHAVE_SESSAO = "fluxo_parceiro_sessao_v1";
  var RE_CODIGO = /^PARC-[A-Z0-9]{2,20}$/;
  var RE_COMPETENCIA = /^\d{4}-(0[1-9]|1[0-2])$/;
  var RE_LOJA_REF = /^lj_[0-9a-f]{20}$/;
  var MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro",
    "novembro", "dezembro"];

  var estado = { token: "", ocupado: false };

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

  function aviso(texto, tipo) {
    var caixa = $("ct-aviso");
    if (!texto) {
      caixa.hidden = true;
      caixa.textContent = "";
      return;
    }
    caixa.hidden = false;
    caixa.className = "parc-aviso parc-aviso-" + (tipo || "info");
    caixa.textContent = texto;
  }

  function telas(qual) {
    $("ct-entrar").hidden = qual !== "entrar";
    $("ct-restrito").hidden = qual !== "restrito";
    $("ct-senha").hidden = qual !== "senha";
    $("ct-painel").hidden = qual !== "painel";
  }

  function guardarToken(t) {
    estado.token = t || "";
    try {
      if (t) {
        window.sessionStorage.setItem(CHAVE_SESSAO, t);
      } else {
        window.sessionStorage.removeItem(CHAVE_SESSAO);
      }
    } catch (_e) {
      /* sem armazenamento: a sessão vale só enquanto a página estiver aberta */
    }
  }

  function lerToken() {
    try {
      return window.sessionStorage.getItem(CHAVE_SESSAO) || "";
    } catch (_e) {
      return "";
    }
  }

  function mensagemHumana(status, corpo, padrao) {
    var codigo = corpo && corpo.erro && corpo.erro.codigo ? String(corpo.erro.codigo) : "";
    if (status === 429) {
      return "Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.";
    }
    if (status === 403 && codigo === "PERFIL_SEM_ACESSO") {
      return "Este portal é exclusivo de contadores parceiros.";
    }
    if (status === 403 && (codigo === "ACESSO_REVOGADO" || codigo === "ACESSO_NEGADO_IDOR")) {
      return "Esta loja não autoriza mais o seu acesso. Atualize a lista.";
    }
    if (status === 403) {
      return "Seu acesso está pausado ou foi encerrado. Fale com a equipe do Fluxo.";
    }
    if (status === 404) {
      return "Ainda não há pacote deste mês para esta loja.";
    }
    if (status === 401 && codigo === "CREDENCIAIS_INVALIDAS") {
      return "Código, e-mail ou senha não conferem. Confira e tente de novo.";
    }
    if (status === 401) {
      return "Sua sessão terminou. Entre de novo.";
    }
    if (status === 0) {
      return "Sem conexão. Este portal precisa de internet para funcionar.";
    }
    return padrao || "Não foi possível concluir agora. Tente novamente em instantes.";
  }

  function chamar(metodo, caminho, corpo, comToken, binario) {
    var base = apiBase();
    if (!base || typeof window.fetch !== "function") {
      return Promise.resolve({ status: 0, ok: false, corpo: null });
    }
    var cab = { "Content-Type": "application/json" };
    if (comToken && estado.token) {
      cab.Authorization = "Bearer " + estado.token;
    }
    var opc = { method: metodo, headers: cab, cache: "no-store", credentials: "omit" };
    if (metodo !== "GET") {
      opc.body = JSON.stringify(corpo || {});
    }
    return window.fetch(base + caminho, opc).then(function (r) {
      if (binario && r.ok) {
        return r.blob().then(function (b) {
          return { status: r.status, ok: true, blob: b, corpo: null };
        });
      }
      return r.json().catch(function () { return null; }).then(function (j) {
        return { status: r.status, ok: r.ok, corpo: j };
      });
    }).catch(function () {
      return { status: 0, ok: false, corpo: null };
    });
  }

  /* ---------------------------------------------------------------- entrar / sair */
  function aoEntrar(ev) {
    ev.preventDefault();
    if (estado.ocupado) {
      return;
    }
    var bruto = String($("ct-login").value || "").trim();
    var senha = String($("ct-senha-campo").value || "");
    if (!bruto || !senha) {
      aviso("Informe o código ou e-mail e a senha.", "erro");
      return;
    }
    var corpo = { senha: senha };
    var maiusc = bruto.toUpperCase();
    if (RE_CODIGO.test(maiusc)) {
      corpo.codigo = maiusc;
    } else if (bruto.indexOf("@") > 0) {
      corpo.email = bruto.toLowerCase();
    } else {
      aviso("Digite o código no formato PARC-XXXX ou o e-mail cadastrado.", "erro");
      return;
    }
    var botao = $("ct-btn-entrar");
    estado.ocupado = true;
    botao.disabled = true;
    botao.textContent = "Entrando...";
    aviso("");
    chamar("POST", "/public/v1/parceiro/entrar", corpo, false).then(function (res) {
      estado.ocupado = false;
      botao.disabled = false;
      botao.textContent = "Entrar";
      $("ct-senha-campo").value = "";
      if (!res.ok || !res.corpo || !res.corpo.token) {
        aviso(mensagemHumana(res.status, res.corpo, "Não foi possível entrar agora."), "erro");
        return;
      }
      guardarToken(res.corpo.token);
      if (res.corpo.precisa_trocar_senha) {
        telas("senha");
        return;
      }
      carregarTudo();
    });
  }

  function aoSair() {
    var fim = function () {
      guardarToken("");
      limpar($("ct-lojas"));
      telas("entrar");
      aviso("Você saiu do portal.", "info");
    };
    if (!estado.token) {
      fim();
      return;
    }
    chamar("POST", "/public/v1/parceiro/sair", {}, true).then(fim);
  }

  /* ---------------------------------------------------------------- painel */
  function carregarTudo() {
    aviso("");
    chamar("GET", "/public/v1/parceiro/painel", null, true).then(function (res) {
      if (!res.ok || !res.corpo || !res.corpo.perfil) {
        if (res.status === 401 || res.status === 403) {
          guardarToken("");
          telas("entrar");
        }
        aviso(mensagemHumana(res.status, res.corpo, "Não foi possível carregar o portal agora."), "erro");
        return;
      }
      var p = res.corpo.perfil;
      if (p.precisa_trocar_senha) {
        telas("senha");
        return;
      }
      if (String(p.perfil || "vendedor") !== "contador") {
        telas("restrito");
        return;
      }
      $("ct-nome").textContent = p.nome || "Contador parceiro";
      $("ct-codigo").textContent = p.codigo || "";
      carregarLojas();
    });
  }

  function carregarLojas() {
    chamar("GET", "/public/v1/contador/lojas", null, true).then(function (res) {
      if (!res.ok || !res.corpo || !Array.isArray(res.corpo.lojas)) {
        if (res.status === 401) {
          guardarToken("");
          telas("entrar");
        } else if (res.status === 403 && res.corpo && res.corpo.erro && res.corpo.erro.codigo === "PERFIL_SEM_ACESSO") {
          telas("restrito");
        }
        aviso(mensagemHumana(res.status, res.corpo, "Não foi possível carregar as lojas agora."), "erro");
        return;
      }
      desenharLojas(res.corpo.lojas);
      telas("painel");
    });
  }

  function nomeMes(competencia) {
    var m = RE_COMPETENCIA.test(competencia) ? parseInt(competencia.slice(5, 7), 10) : 0;
    return m ? MESES[m - 1] + " de " + competencia.slice(0, 4) : competencia;
  }

  function tamanhoTexto(bytes) {
    var n = Math.max(0, Math.floor(Number(bytes) || 0));
    if (n < 1024) {
      return n + " bytes";
    }
    if (n < 1024 * 1024) {
      return Math.max(1, Math.round(n / 1024)) + " KB";
    }
    var dec = Math.round((n * 10) / (1024 * 1024));
    return Math.floor(dec / 10) + "," + (dec % 10) + " MB";
  }

  /* dinheiro do resumo vem como texto decimal ("1234.50"): só aceita esse formato, sem número decimal do navegador */
  function moedaDeTexto(txt) {
    var s = String(txt === undefined || txt === null ? "" : txt).trim();
    var m = /^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(s);
    if (!m) {
      return "";
    }
    var cent = (m[2] || "") + "00";
    return "R$ " + m[1].replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "," + cent.slice(0, 2);
  }

  function resumoTexto(r) {
    var partes = [];
    var n = Number(r && r.autorizadas_quantidade);
    if (isFinite(n) && n >= 0) {
      var total = moedaDeTexto(r.autorizadas_total);
      partes.push(n + (n === 1 ? " nota autorizada" : " notas autorizadas") + (total ? " · " + total : ""));
    }
    var c = Number(r && r.canceladas_quantidade);
    if (isFinite(c) && c > 0) {
      partes.push(c + (c === 1 ? " cancelada" : " canceladas"));
    }
    return partes.join(" · ");
  }

  function desenharLojas(lojas) {
    var raiz = $("ct-lojas");
    limpar(raiz);
    $("ct-vazio").hidden = lojas.length > 0;
    lojas.forEach(function (loja, i) {
      var ref = String(loja.loja_ref || "");
      if (!RE_LOJA_REF.test(ref)) {
        return;
      }
      var cartao = el("div", "ct-loja");
      var apelido = String(loja.apelido || "").replace(/\s+/g, " ").trim().slice(0, 60);
      cartao.appendChild(el("strong", "ct-loja-nome", apelido || "Loja " + (i + 1)));
      var pacotes = (Array.isArray(loja.pacotes) ? loja.pacotes : []).filter(function (p) {
        return p && RE_COMPETENCIA.test(String(p.competencia || ""));
      });
      if (!pacotes.length) {
        cartao.appendChild(el("p", "ct-sem-pacote", "Esta loja ainda não enviou nenhum pacote fiscal."));
        raiz.appendChild(cartao);
        return;
      }
      var linha = el("div", "ct-loja-linha");
      var campo = el("div", "parc-campo");
      var idSel = "ct-comp-" + i;
      var rotulo = el("label", "", "Mês de competência");
      rotulo.setAttribute("for", idSel);
      var sel = el("select", "parc-input");
      sel.id = idSel;
      pacotes.forEach(function (p) {
        var o = el("option", "", nomeMes(p.competencia) + " (" + tamanhoTexto(p.tamanho_bytes) + ")");
        o.value = p.competencia;
        sel.appendChild(o);
      });
      campo.appendChild(rotulo);
      campo.appendChild(sel);
      linha.appendChild(campo);
      var botao = el("button", "parc-botao parc-botao-primario", "Baixar Pacote Fiscal (.zip)");
      botao.type = "button";
      linha.appendChild(botao);
      cartao.appendChild(linha);
      var resumo = el("p", "ct-resumo", "");
      var mostrarResumo = function () {
        var atual = pacotes.filter(function (p) { return p.competencia === sel.value; })[0];
        resumo.textContent = atual ? resumoTexto(atual.resumo) : "";
      };
      sel.addEventListener("change", mostrarResumo);
      mostrarResumo();
      cartao.appendChild(resumo);
      botao.addEventListener("click", function () {
        baixar(ref, sel.value, botao);
      });
      raiz.appendChild(cartao);
    });
  }

  function baixar(ref, competencia, botao) {
    if (estado.ocupado || !RE_LOJA_REF.test(ref) || !RE_COMPETENCIA.test(competencia)) {
      return;
    }
    estado.ocupado = true;
    var textoNormal = botao.textContent;
    botao.disabled = true;
    botao.textContent = "Baixando...";
    aviso("");
    var caminho = "/public/v1/contador/pacote?loja=" + encodeURIComponent(ref) + "&competencia=" + encodeURIComponent(competencia);
    chamar("GET", caminho, null, true, true).then(function (res) {
      estado.ocupado = false;
      botao.disabled = false;
      botao.textContent = textoNormal;
      if (!res.ok || !res.blob) {
        if (res.status === 401) {
          guardarToken("");
          telas("entrar");
        }
        aviso(mensagemHumana(res.status, res.corpo, "Não foi possível baixar o pacote agora."), "erro");
        return;
      }
      var url = window.URL.createObjectURL(res.blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "pacote_fiscal_" + competencia + ".zip";
      a.className = "parc-copia-oculta";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(function () {
        window.URL.revokeObjectURL(url);
      }, 4000);
      aviso("Pacote de " + nomeMes(competencia) + " baixado.", "ok");
    });
  }

  function iniciar() {
    $("ct-form").addEventListener("submit", aoEntrar);
    $("ct-sair").addEventListener("click", aoSair);
    $("ct-restrito-sair").addEventListener("click", aoSair);
    $("ct-atualizar").addEventListener("click", function () {
      carregarTudo();
    });
    var guardado = lerToken();
    if (guardado) {
      estado.token = guardado;
      carregarTudo();
    } else {
      telas("entrar");
    }
  }

  document.addEventListener("DOMContentLoaded", iniciar);
})();
