/* App do Parceiro (/parceiro/) — v0.15.1
 * CSP estrita: zero inline, só textContent e createElement (nada de HTML montado com dados da API).
 * A sessão fica só na aba aberta (sessionStorage) e nenhum dado financeiro é guardado no aparelho.
 */
(function () {
  "use strict";

  var cfg = window.FLUXO_SITE_CONFIG || {};
  var CHAVE_SESSAO = "fluxo_parceiro_sessao_v1";
  var SITE = "https://erpfluxo.com.br";
  var RE_CODIGO = /^PARC-[A-Z0-9]{2,20}$/;

  var estado = { token: "", dados: null, instalar: null, ocupado: false, vindoDoPainel: false };

  var DESTINOS = [
    { rotulo: "Site principal", caminho: "/" },
    { rotulo: "Pet Shop", caminho: "/petshop/" },
    { rotulo: "Banho & Tosa", caminho: "/banho-tosa/" },
    { rotulo: "Mercado", caminho: "/mercado/" },
    { rotulo: "Papelaria", caminho: "/papelaria/" },
    { rotulo: "Beleza & Estética", caminho: "/beleza/" },
    { rotulo: "Açaíteria & Sorveteria", caminho: "/acaiteria/" },
    { rotulo: "Material de Construção & Ferragens", caminho: "/construcao/" },
    { rotulo: "Assistência Técnica & Oficina", caminho: "/assistencia/" },
    { rotulo: "Distribuidora de Bebidas & Adega", caminho: "/adega/" },
    { rotulo: "Hamburgueria & Lanchonete", caminho: "/lanchonete/" },
    { rotulo: "Moda, Roupas & Calçados", caminho: "/moda/" },
    { rotulo: "Camelô & Ambulante", caminho: "/camelo/" },
    { rotulo: "Hortifrúti", caminho: "/hortifruti/" },
    { rotulo: "Perfumaria", caminho: "/perfumaria/" },
    { rotulo: "Assinar direto", caminho: "/assinar/" }
  ];

  var STATUS_LANC = {
    em_carencia_7d: "Em carência (7 dias)",
    liberada: "Liberado para repasse",
    paga: "Pago",
    estornada: "Estornada",
    retida_inatividade_60d: "Retida (60 dias sem venda)"
  };
  var TIPO_LANC = {
    venda_unica_a: "Venda única",
    contrato_b: "Contrato à vista",
    recorrencia_c: "Mensalidade",
    bonus_12m: "Bônus do 12.º mês",
    ajuste_chargeback: "Ajuste por estorno",
    lideranca: "Liderança de equipe"
  };
  var PERFIS = {
    vendedor: "Vendedor Parceiro",
    contador: "Contador Parceiro",
    tecnico_ti: "Técnico de TI / Instalador Parceiro"
  };
  var SERVICOS_INSTALACAO = {
    instalacao_balcao: "Instalação no balcão",
    instalacao_remota: "Instalação remota",
    impressora: "Impressora e leitor",
    balanca: "Balança",
    rede_local: "Outros aparelhos da loja",
    migracao_dados: "Migração de dados",
    treinamento: "Treinamento da equipe",
    suporte_pos_instalacao: "Acompanhamento pós-instalação"
  };
  var SISTEMAS = {
    petshop: "Pet Shop",
    banho_tosa: "Banho & Tosa",
    petshop_completo: "Pet Shop + Banho & Tosa",
    mercado: "Mercado",
    papelaria: "Papelaria",
    servicos_salao: "Beleza & Estética",
    acaiteria: "Açaíteria & Sorveteria",
    construcao: "Material de Construção & Ferragens",
    assistencia: "Assistência Técnica & Oficina",
    adega: "Distribuidora de Bebidas & Adega",
    lanchonete: "Hamburgueria & Lanchonete",
    moda: "Moda, Roupas & Calçados",
    camelo: "Camelô & Ambulante",
    hortifruti: "Hortifrúti",
    perfumaria: "Perfumaria"
  };
  var CICLOS = { MENSAL: "Mensal", SEMESTRAL: "Semestral", ANUAL: "Anual" };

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

  function moeda(centavos) {
    var c = Math.round(Number(centavos || 0));
    if (!isFinite(c)) {
      c = 0;
    }
    var neg = c < 0;
    var abs = Math.abs(c);
    var reais = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    var cent = abs % 100;
    return (neg ? "-R$ " : "R$ ") + reais + "," + (cent < 10 ? "0" + cent : String(cent));
  }

  function dataBr(iso) {
    var t = Date.parse(iso || "");
    if (isNaN(t) || t <= 0) {
      return "—";
    }
    try {
      return new Date(t).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
    } catch (_e) {
      return new Date(t).toLocaleDateString("pt-BR");
    }
  }

  /* ---------------------------------------------------------------- avisos */
  function aviso(texto, tipo) {
    var caixa = $("parc-aviso");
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
    $("tela-entrar").hidden = qual !== "entrar";
    $("tela-senha").hidden = qual !== "senha";
    $("tela-painel").hidden = qual !== "painel";
  }

  /* ---------------------------------------------------------------- sessão (só nesta aba) */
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

  /* ---------------------------------------------------------------- chamadas */
  function mensagemHumana(status, corpo, padrao) {
    var codigo = corpo && corpo.erro && corpo.erro.codigo ? String(corpo.erro.codigo) : "";
    var msg = corpo && corpo.erro && corpo.erro.mensagem ? String(corpo.erro.mensagem) : "";
    if (status === 429) {
      return "Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.";
    }
    if (status === 403) {
      return "Seu acesso está pausado ou foi encerrado. Fale com a equipe do Fluxo.";
    }
    if (status === 401 && codigo === "CREDENCIAIS_INVALIDAS") {
      return "Código, e-mail ou senha não conferem. Confira e tente de novo.";
    }
    if (status === 401 && codigo === "SENHA_ATUAL_INCORRETA") {
      return "A senha atual não confere.";
    }
    if (status === 401) {
      return "Sua sessão terminou. Entre de novo.";
    }
    if (status === 400 && msg) {
      return msg;
    }
    if (status === 0) {
      return "Sem conexão. Este app precisa de internet para funcionar.";
    }
    return padrao || "Não foi possível concluir agora. Tente novamente em instantes.";
  }

  function chamar(metodo, caminho, corpo, comToken) {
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
      return r.json().catch(function () { return null; }).then(function (j) {
        return { status: r.status, ok: r.ok, corpo: j };
      });
    }).catch(function () {
      return { status: 0, ok: false, corpo: null };
    });
  }

  function ocupar(botao, ocupado, textoOcupado, textoNormal) {
    estado.ocupado = ocupado;
    if (botao) {
      botao.disabled = ocupado;
      botao.textContent = ocupado ? textoOcupado : textoNormal;
    }
  }

  /* ---------------------------------------------------------------- entrar */
  function aoEntrar(ev) {
    ev.preventDefault();
    if (estado.ocupado) {
      return;
    }
    var bruto = String($("parc-login").value || "").trim();
    var senha = String($("parc-senha").value || "");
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
    var botao = $("btn-entrar");
    ocupar(botao, true, "Entrando...", "Entrar");
    aviso("");
    chamar("POST", "/public/v1/parceiro/entrar", corpo, false).then(function (res) {
      ocupar(botao, false, "", "Entrar");
      $("parc-senha").value = "";
      if (!res.ok || !res.corpo || !res.corpo.token) {
        aviso(mensagemHumana(res.status, res.corpo, "Não foi possível entrar agora."), "erro");
        return;
      }
      guardarToken(res.corpo.token);
      if (res.corpo.precisa_trocar_senha) {
        mostrarSenha(true, senha);
        return;
      }
      carregarPainel();
    });
  }

  /* ---------------------------------------------------------------- senha */
  function mostrarSenha(obrigatoria, senhaAtual) {
    telas("senha");
    $("form-senha").reset();
    $("parc-senha-atual").value = senhaAtual || "";
    $("btn-cancelar-senha").hidden = Boolean(obrigatoria);
    $("parc-senha-sub").textContent = obrigatoria
      ? "Por segurança, crie agora a sua senha pessoal (mínimo de 10 caracteres)."
      : "Escolha uma nova senha pessoal (mínimo de 10 caracteres).";
    $("t-senha").textContent = obrigatoria ? "Definir minha senha pessoal" : "Trocar minha senha";
    aviso("");
  }

  function aoSalvarSenha(ev) {
    ev.preventDefault();
    if (estado.ocupado) {
      return;
    }
    var atual = String($("parc-senha-atual").value || "");
    var nova = String($("parc-senha-nova").value || "");
    var repetir = String($("parc-senha-repetir").value || "");
    if (nova.length < 10) {
      aviso("A nova senha precisa ter pelo menos 10 caracteres.", "erro");
      return;
    }
    if (nova !== repetir) {
      aviso("As duas senhas novas não são iguais.", "erro");
      return;
    }
    if (nova === atual) {
      aviso("A nova senha precisa ser diferente da atual.", "erro");
      return;
    }
    var botao = $("btn-salvar-senha");
    ocupar(botao, true, "Salvando...", "Salvar minha senha");
    chamar("POST", "/public/v1/parceiro/trocar-senha", { senha_atual: atual, nova_senha: nova }, true).then(function (res) {
      ocupar(botao, false, "", "Salvar minha senha");
      $("form-senha").reset();
      if (!res.ok || !res.corpo || !res.corpo.token) {
        if (res.status === 401 && res.corpo && res.corpo.erro && res.corpo.erro.codigo !== "SENHA_ATUAL_INCORRETA") {
          guardarToken("");
          telas("entrar");
        }
        aviso(mensagemHumana(res.status, res.corpo, "Não foi possível trocar a senha agora."), "erro");
        return;
      }
      guardarToken(res.corpo.token);
      aviso("Senha salva com sucesso.", "ok");
      carregarPainel(true);
    });
  }

  function aoSair() {
    var fim = function () {
      guardarToken("");
      estado.dados = null;
      limpar($("parc-links"));
      limpar($("aba-vendas"));
      limpar($("aba-repasses"));
      telas("entrar");
      aviso("Você saiu do app.", "info");
    };
    if (!estado.token) {
      fim();
      return;
    }
    chamar("POST", "/public/v1/parceiro/sair", {}, true).then(fim);
  }

  /* ---------------------------------------------------------------- painel */
  function carregarPainel(manterAviso) {
    if (!manterAviso) {
      aviso("");
    }
    chamar("GET", "/public/v1/parceiro/painel", null, true).then(function (res) {
      if (!res.ok || !res.corpo || !res.corpo.perfil) {
        if (res.status === 401 || res.status === 403) {
          guardarToken("");
          telas("entrar");
        }
        aviso(mensagemHumana(res.status, res.corpo, "Não foi possível carregar o painel agora."), "erro");
        return;
      }
      estado.dados = res.corpo;
      if (res.corpo.perfil.precisa_trocar_senha) {
        mostrarSenha(true, "");
        return;
      }
      desenharPainel(res.corpo);
      telas("painel");
    });
  }

  function copiar(texto, rotuloOk) {
    var ok = function () {
      aviso(rotuloOk || "Copiado!", "ok");
    };
    var falha = function () {
      var area = document.createElement("textarea");
      area.value = texto;
      area.className = "parc-copia-oculta";
      area.setAttribute("readonly", "readonly");
      document.body.appendChild(area);
      area.select();
      var feito = false;
      try {
        feito = document.execCommand("copy");
      } catch (_e) {
        feito = false;
      }
      document.body.removeChild(area);
      if (feito) {
        ok();
      } else {
        aviso("Não consegui copiar sozinho. Selecione o texto e copie.", "erro");
      }
    };
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(texto).then(ok, falha);
    } else {
      falha();
    }
  }

  function linkDe(codigo, caminho) {
    return SITE + caminho + "?parc=" + encodeURIComponent(codigo);
  }

  function desenharLinks(codigo) {
    var lista = $("parc-links");
    limpar(lista);
    DESTINOS.forEach(function (d) {
      var url = linkDe(codigo, d.caminho);
      var li = el("li", "parc-link-item");
      li.appendChild(el("span", "parc-link-rotulo", d.rotulo));
      li.appendChild(el("span", "parc-link-url", url));
      var acoes = el("div", "parc-link-acoes");
      var bCopiar = el("button", "parc-botao parc-botao-secundario parc-botao-pequeno", "Copiar link");
      bCopiar.type = "button";
      bCopiar.addEventListener("click", function () {
        copiar(url, "Link de " + d.rotulo + " copiado.");
      });
      var bZap = el("button", "parc-botao parc-botao-whats parc-botao-pequeno", "Enviar no WhatsApp");
      bZap.type = "button";
      bZap.addEventListener("click", function () {
        var msg = "Conheça o Fluxo, o sistema de gestão para o seu comércio. Teste grátis por 7 dias com o meu código " +
          codigo + ": " + url;
        window.open("https://wa.me/?text=" + encodeURIComponent(msg), "_blank", "noopener");
      });
      acoes.appendChild(bCopiar);
      acoes.appendChild(bZap);
      li.appendChild(acoes);
      lista.appendChild(li);
    });
  }

  function textoModelo(abordagem) {
    if (abordagem === "A") {
      return "Modelo A: você recebe 40% do valor pago na primeira mensalidade de cada cliente novo. Da segunda mensalidade em diante, o ganho daquele cliente é zero.";
    }
    return "Modelo C: você recebe uma comissão sobre cada mensalidade de cliente novo durante 12 meses — 10% no começo, 20% a partir do 10.º cliente e 30% a partir do 25.º. A faixa vale só para os clientes novos (nunca volta para os antigos). Ao completar a 12.ª mensalidade paga, você ainda ganha um bônus único de 50% de uma mensalidade.";
  }

  function desenharEscada(d) {
    var caixa = $("parc-escada");
    if (d.perfil.abordagem_mensal !== "C") {
      caixa.hidden = true;
      return;
    }
    caixa.hidden = false;
    var n = Number(d.escada.clientes_cnpj_ativos || 0);
    var faltam = Number(d.escada.faltam_para_proxima_faixa || 0);
    var pct = String(d.escada.faixa_atual_pct || "0").replace(/\.0+$/, "");
    $("parc-escada-faixa").textContent = n + (n === 1 ? " cliente ativo" : " clientes ativos") + " · próxima venda rende " + pct + "%";
    var alvo = faltam > 0 ? n + faltam : Math.max(n, 1);
    var perc = faltam > 0 ? Math.max(4, Math.min(100, Math.round((n / alvo) * 100))) : 100;
    $("parc-escada-faltam").textContent = faltam > 0
      ? "Faltam " + faltam + (faltam === 1 ? " cliente novo" : " clientes novos") + " para a próxima faixa"
      : "Você está na faixa mais alta";
    var barra = $("parc-barra-prog");
    barra.setAttribute("aria-valuenow", String(perc));
    var miolo = $("parc-barra-prog-miolo");
    miolo.className = "parc-barra-prog-miolo parc-prog-" + (Math.round(perc / 5) * 5);
  }

  function desenharAlerta(d) {
    var caixa = $("parc-alerta-inatividade");
    var p = d.perfil;
    var dias = Number(p.dias_sem_venda);
    if (p.em_alerta_inatividade_60d) {
      caixa.hidden = false;
      caixa.className = "parc-cartao parc-alerta parc-alerta-vermelho";
      caixa.textContent = "Atenção: você está há mais de 60 dias sem uma venda nova. Enquanto isso, as novas comissões ficam retidas. Uma nova venda paga normaliza tudo.";
      return;
    }
    if (p.abordagem_mensal === "C" && dias >= 45) {
      caixa.hidden = false;
      caixa.className = "parc-cartao parc-alerta parc-alerta-amarelo";
      caixa.textContent = "Já faz " + dias + " dias desde a sua última venda. Depois de 60 dias sem vender, as novas comissões ficam retidas. Que tal divulgar hoje?";
      return;
    }
    caixa.hidden = true;
  }

  function linhaVenda(v) {
    var li = el("div", "parc-linha");
    var topo = el("div", "parc-linha-topo");
    topo.appendChild(el("strong", "parc-linha-loja", v.loja_mascarada || "Cliente"));
    var valor = el("strong", "parc-linha-valor" + (Number(v.comissao_centavos) < 0 ? " parc-negativo" : ""), moeda(v.comissao_centavos));
    topo.appendChild(valor);
    li.appendChild(topo);
    var sistema = SISTEMAS[v.vertente] || "Sistema Fluxo";
    var tipo = TIPO_LANC[v.tipo_lancamento] || "";
    var ciclo = CICLOS[v.ciclo] || "";
    var det = [sistema, ciclo, tipo].filter(Boolean).join(" · ");
    li.appendChild(el("div", "parc-linha-det", det));
    var rodape = el("div", "parc-linha-rodape");
    rodape.appendChild(el("span", "", dataBr(v.data_utc)));
    var st = String(v.status || "");
    var rotuloSt = STATUS_LANC[st] || "Em análise";
    var selo = el("span", "parc-selo parc-selo-" + (STATUS_LANC[st] ? st : "outro"), rotuloSt);
    rodape.appendChild(selo);
    li.appendChild(rodape);
    if (st === "em_carencia_7d" && v.libera_em_utc) {
      li.appendChild(el("div", "parc-linha-nota", "Libera em " + dataBr(v.libera_em_utc)));
    }
    return li;
  }

  function desenharExtrato(d) {
    var vendas = $("aba-vendas");
    var repasses = $("aba-repasses");
    limpar(vendas);
    limpar(repasses);
    if (!d.vendas || !d.vendas.length) {
      vendas.appendChild(el("p", "parc-vazio", "Nenhuma venda ligada ao seu código ainda. Divulgue seus links e acompanhe aqui."));
    } else {
      d.vendas.forEach(function (v) {
        vendas.appendChild(linhaVenda(v));
      });
    }
    if (!d.repasses || !d.repasses.length) {
      repasses.appendChild(el("p", "parc-vazio", "Nenhum repasse recebido ainda."));
    } else {
      d.repasses.forEach(function (r) {
        var li = el("div", "parc-linha");
        var topo = el("div", "parc-linha-topo");
        topo.appendChild(el("strong", "parc-linha-loja", "Repasse de " + dataBr(r.data_utc)));
        topo.appendChild(el("strong", "parc-linha-valor", moeda(r.valor_centavos)));
        li.appendChild(topo);
        if (r.referencia) {
          li.appendChild(el("div", "parc-linha-det", "Comprovante: " + r.referencia));
        }
        repasses.appendChild(li);
      });
    }
  }

  function rotuloServico(slug) {
    var s = String(slug || "");
    return SERVICOS_INSTALACAO[s] || (s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, " "));
  }

  function desenharPerfil(d) {
    var p = d.perfil;
    var tipo = PERFIS[p.perfil] ? p.perfil : "vendedor";
    $("parc-perfil-selo").textContent = PERFIS[tipo];
    $("parc-contador").hidden = tipo !== "contador";
    $("parc-tecnico").hidden = tipo !== "tecnico_ti";
    if (tipo === "tecnico_ti") {
      var meta = p.metadados || {};
      $("tec-nome").textContent = p.nome || "Parceiro";
      $("tec-codigo").textContent = p.codigo || "";
      $("tec-regiao").textContent = String(meta.regiao_atuacao || "") || "Não informada";
      var servicos = Array.isArray(meta.servicos_instalacao) ? meta.servicos_instalacao : [];
      $("tec-servicos").textContent = servicos.length ? servicos.map(rotuloServico).join(", ") : "Não informados";
    }
  }

  function desenharEquipe(d) {
    var e = d.equipe;
    var caixa = $("parc-equipe");
    if (!e || typeof e !== "object") {
      caixa.hidden = true;
      return;
    }
    caixa.hidden = false;
    $("equipe-ativos").textContent = String(Math.max(0, Math.floor(Number(e.liderados_ativos) || 0)));
    $("equipe-carencia").textContent = moeda(e.lideranca_em_carencia_centavos);
    $("equipe-liberada").textContent = moeda(e.lideranca_liberada_centavos);
    $("equipe-paga").textContent = moeda(e.lideranca_paga_centavos);
  }

  function imprimirCredencial() {
    document.body.classList.add("parc-imprimindo");
    var fim = function () {
      document.body.classList.remove("parc-imprimindo");
      window.removeEventListener("afterprint", fim);
    };
    window.addEventListener("afterprint", fim);
    window.print();
  }

  function desenharPainel(d) {
    var p = d.perfil;
    $("parc-nome").textContent = p.nome || "Parceiro";
    $("parc-codigo-mini").textContent = p.codigo || "";
    $("parc-codigo-grande").textContent = p.codigo || "";
    desenharPerfil(d);
    desenharEquipe(d);
    desenharLinks(p.codigo || "");
    $("parc-modelo-texto").textContent = textoModelo(p.abordagem_mensal);
    desenharEscada(d);
    desenharAlerta(d);
    $("saldo-carencia").textContent = moeda(d.saldos.em_carencia_centavos);
    $("saldo-liberado").textContent = moeda(d.saldos.liberado_centavos);
    $("saldo-pago").textContent = moeda(d.saldos.pago_total_centavos);
    var minimo = moeda(p.saque_minimo_centavos || 5000);
    $("parc-minimo").textContent = d.saldos.atingiu_minimo
      ? "Seu saldo liberado já passa de " + minimo + ": ele entra no próximo repasse mensal."
      : "O repasse mínimo é de " + minimo + ". Abaixo disso o valor acumula sozinho para o mês seguinte.";
    desenharExtrato(d);
  }

  function aoTrocarAba(ev) {
    var botao = ev.currentTarget;
    var alvo = botao.getAttribute("data-aba");
    var abas = document.querySelectorAll(".parc-aba");
    for (var i = 0; i < abas.length; i += 1) {
      var ativa = abas[i] === botao;
      abas[i].classList.toggle("parc-aba-ativa", ativa);
      abas[i].setAttribute("aria-selected", ativa ? "true" : "false");
    }
    var paineis = document.querySelectorAll("[data-painel-aba]");
    for (var j = 0; j < paineis.length; j += 1) {
      paineis[j].hidden = paineis[j].getAttribute("data-painel-aba") !== alvo;
    }
  }

  /* ---------------------------------------------------------------- instalar no aparelho */
  function prepararInstalacao() {
    window.addEventListener("beforeinstallprompt", function (ev) {
      ev.preventDefault();
      estado.instalar = ev;
      $("parc-instalar").hidden = false;
    });
    $("btn-parc-instalar").addEventListener("click", function () {
      var ev = estado.instalar;
      if (!ev) {
        return;
      }
      ev.prompt();
      estado.instalar = null;
      $("parc-instalar").hidden = true;
    });
    window.addEventListener("appinstalled", function () {
      $("parc-instalar").hidden = true;
    });
  }

  function iniciar() {
    $("form-entrar").addEventListener("submit", aoEntrar);
    $("form-senha").addEventListener("submit", aoSalvarSenha);
    $("btn-sair").addEventListener("click", aoSair);
    $("btn-atualizar").addEventListener("click", function () {
      carregarPainel();
    });
    $("btn-trocar-senha").addEventListener("click", function () {
      mostrarSenha(false, "");
    });
    $("btn-cancelar-senha").addEventListener("click", function () {
      telas("painel");
      aviso("");
    });
    $("btn-copiar-codigo").addEventListener("click", function () {
      var cod = estado.dados && estado.dados.perfil ? estado.dados.perfil.codigo : "";
      if (cod) {
        copiar(cod, "Código " + cod + " copiado.");
      }
    });
    var abas = document.querySelectorAll(".parc-aba");
    for (var i = 0; i < abas.length; i += 1) {
      abas[i].addEventListener("click", aoTrocarAba);
    }
    $("btn-imprimir-credencial").addEventListener("click", imprimirCredencial);
    prepararInstalacao();
    var guardado = lerToken();
    if (guardado) {
      estado.token = guardado;
      carregarPainel();
    } else {
      telas("entrar");
    }
  }

  document.addEventListener("DOMContentLoaded", iniciar);
})();
