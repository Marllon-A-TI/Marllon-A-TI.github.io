/* Fluxo Banho & Tosa — Aplicativo PWA (v0.13.44)
 * CSP estrita: criação segura de nós DOM via textContent/createElement, zero CDN.
 * Dinheiro estritamente em centavos inteiros. Credenciais exclusivamente em IndexedDB.
 * Ponte .json v2 estritamente aditiva (versao_formato: 1, versao_ponte: 2).
 */
(function () {
  "use strict";

  var DB_NOME = "fluxo_banho_tosa_db";
  var DB_STORE = "estado";
  var DB_CHAVE = "principal";
  var LS_CHAVE = "fluxo_bt_estado_v1";
  var DURACAO_TRIAL_MS = 3 * 24 * 60 * 60 * 1000; /* padrão: 3 dias; a duração real vem do servidor (7 dias com código de parceiro) */
  var DURACAO_TRIAL_MAX_MS = 8 * 24 * 60 * 60 * 1000;
  var RE_PARC = /^PARC-[A-Z0-9]{2,20}$/;
  var RECUO_TOLERANCIA_MS = 10 * 60 * 1000;
  var LEMBRETE_BACKUP_MS = 7 * 24 * 60 * 60 * 1000;
  var cfgSite = window.FLUXO_SITE_CONFIG || {};
  var API_BASE = String(cfgSite.urlApiCheckout || "https://fluxo-api-cliente-45065395815.southamerica-east1.run.app").replace(/\/+$/, "");

  var ROTULOS_ENTREGA = {
    balcao: "Balcão",
    buscar: "Táxi Dog (Buscar)",
    levar: "Táxi Dog (Levar)",
    buscar_e_levar: "Táxi Dog (Buscar e Levar)"
  };

  var MESES_NOMES = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
  ];

  var promptInstalacao = null;
  var timerPolling = null;
  var estado = null;
  var visaoAgenda = "dia";
  var dataAgenda = hojeIso();
  var abaAtual = "fila";
  var caixaPeriodo = "hoje";
  var caixaDataFiltro = hojeIso();
  var movConfirmandoEstornoId = null;
  var petsFiltro = "todos";
  var lembreteBackupDispensado = false;

  var VERSAO_APP = "0.13.57";
  var TERMOS_VERSAO = "2026-12";
  var CACHE_ESPELHO = "fluxo-bt-espelho-v1";
  var URL_ESPELHO = "./__espelho_teste";
  var CHAVE_TEMA = "fluxo_bt_tema";
  var ITENS_POR_PAGINA = 20;
  var limiteExtrato = ITENS_POR_PAGINA;
  var limitePets = ITENS_POR_PAGINA;
  var limiteServicos = ITENS_POR_PAGINA;
  var ancorandoTeste = false;
  var avisoAtivacao = "";
  var precosMensais = { completo: 4999 };

  /* ------------------------------------------------------------------ Utilitários puros */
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

  function limparNo(no) {
    while (no && no.firstChild) {
      no.removeChild(no.firstChild);
    }
  }

  function pad2(v) {
    return v < 10 ? "0" + v : String(v);
  }

  function hojeIso() {
    var d = new Date();
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }

  function horaAtualHHMM() {
    var d = new Date();
    return pad2(d.getHours()) + ":" + pad2(d.getMinutes());
  }

  function formatarDataBr(iso) {
    if (!iso || iso.length < 10) {
      return "";
    }
    var p = iso.slice(0, 10).split("-");
    return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : iso;
  }

  function parseCentavos(texto) {
    var limpo = String(texto || "").replace(/[^\d.,]/g, "").trim();
    if (!limpo) {
      return 0;
    }
    var normal = limpo;
    if (normal.indexOf(",") !== -1) {
      normal = normal.replace(/\./g, "").replace(",", ".");
    }
    var partes = normal.split(".");
    var reais = parseInt(partes[0] || "0", 10);
    if (isNaN(reais) || reais < 0) {
      reais = 0;
    }
    var centStr = ((partes[1] || "") + "00").slice(0, 2);
    var cents = parseInt(centStr, 10);
    if (isNaN(cents) || cents < 0) {
      cents = 0;
    }
    return reais * 100 + cents;
  }

  function formatarBRL(centavos) {
    var c = Math.max(0, parseInt(centavos || 0, 10) || 0);
    var reais = Math.floor(c / 100);
    var resto = c % 100;
    return "R$ " + reais.toLocaleString("pt-BR") + "," + pad2(resto);
  }

  function formatarBRLAssinado(centavos) {
    var c = parseInt(centavos || 0, 10) || 0;
    if (c < 0) {
      return "-" + formatarBRL(-c);
    }
    return formatarBRL(c);
  }

  function formatarInputValor(centavos) {
    var c = Math.max(0, parseInt(centavos || 0, 10) || 0);
    return Math.floor(c / 100) + "," + pad2(c % 100);
  }

  function centavosParaDecimalStr(centavos) {
    var c = Math.max(0, parseInt(centavos || 0, 10) || 0);
    return Math.floor(c / 100) + "." + pad2(c % 100);
  }

  function gerarIdDispositivo() {
    var chars = "abcdefghijklmnopqrstuvwxyz0123456789";
    var out = "pwa_bt_";
    var buf = new Uint8Array(18);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(buf);
      for (var i = 0; i < buf.length; i += 1) {
        out += chars[buf[i] % chars.length];
      }
    } else {
      for (var j = 0; j < 18; j += 1) {
        out += chars[Math.floor(Math.random() * chars.length)];
      }
    }
    return out;
  }

  function mostrarToast(msg) {
    var box = document.getElementById("toast-app");
    if (!box) {
      return;
    }
    box.textContent = msg;
    box.classList.remove("oculto");
    window.clearTimeout(box._t);
    box._t = window.setTimeout(function () {
      box.classList.add("oculto");
    }, 3200);
  }

  function estadoPadrao() {
    var agora = Date.now();
    return {
      nome_loja: "Meu Banho & Tosa",
      dispositivo_id: gerarIdDispositivo(),
      trial_inicio_ms: 0,
      instalado_ms: 0,
      teste: null,
      aviso_entendido_dia: "",
      ultimo_agora_ms: agora,
      relogio_recuado: false,
      ultimo_backup_ms: 0,
      licenca: null,
      pedido_pendente: null,
      prox_id: 1,
      servicos: [],
      tutores: [],
      pets: [],
      agendamentos: [],
      horarios_aviso: [],
      avisos_disparados: {},
      whatsapp_avisos: "",
      caixa_recebimentos: [],
      caixa_movimentos: [],
      caixa_turnos: [],
      pacotes_banho: [],
      meta_diaria_centavos: 0
    };
  }

  function novoId() {
    estado.prox_id = (parseInt(estado.prox_id, 10) || 1) + 1;
    return estado.prox_id;
  }

  /* ------------------------------------------------------------------ Persistência IndexedDB + fallback localStorage */
  function abrirIdb(cb) {
    if (!window.indexedDB) {
      cb(null);
      return;
    }
    try {
      var req = window.indexedDB.open(DB_NOME, 1);
      req.onupgradeneeded = function (ev) {
        var db = ev.target.result;
        if (!db.objectStoreNames.contains(DB_STORE)) {
          db.createObjectStore(DB_STORE);
        }
      };
      req.onsuccess = function (ev) {
        cb(ev.target.result);
      };
      req.onerror = function () {
        cb(null);
      };
    } catch (_err) {
      cb(null);
    }
  }

  function limparCredenciaisLegadasLocalStorage() {
    var chavesAntigas = ["token_pwa", "pedido_token", "fluxo_bt_token_pwa", "fluxo_bt_pedido_token"];
    for (var i = 0; i < chavesAntigas.length; i += 1) {
      try {
        window.localStorage.removeItem(chavesAntigas[i]);
      } catch (_e) {
        /* ignora */
      }
    }
  }

  function sanitizarEstadoParaLocalStorage(obj) {
    var copia = {};
    var chaves = Object.keys(obj || {});
    for (var i = 0; i < chaves.length; i += 1) {
      var k = chaves[i];
      if (k === "licenca" || k === "pedido_pendente") {
        continue;
      }
      copia[k] = obj[k];
    }
    return copia;
  }

  function carregarEstado(cb) {
    var legadoLs = lerLocalStorage();
    abrirIdb(function (db) {
      if (db) {
        try {
          var tx = db.transaction(DB_STORE, "readonly");
          var req = tx.objectStore(DB_STORE).get(DB_CHAVE);
          req.onsuccess = function () {
            var base = (req.result && typeof req.result === "object") ? req.result : null;
            if (!base && legadoLs) {
              base = legadoLs;
            } else if (base && legadoLs) {
              if ((!base.licenca || !base.licenca.token_pwa) && legadoLs.licenca && legadoLs.licenca.token_pwa) {
                base.licenca = legadoLs.licenca;
              }
              if (!base.pedido_pendente && legadoLs.pedido_pendente && legadoLs.pedido_pendente.pedido_token) {
                base.pedido_pendente = legadoLs.pedido_pendente;
              }
            }
            limparCredenciaisLegadasLocalStorage();
            cb(base || estadoPadrao());
          };
          req.onerror = function () {
            limparCredenciaisLegadasLocalStorage();
            cb(legadoLs || estadoPadrao());
          };
          return;
        } catch (_e) {
          /* segue para fallback */
        }
      }
      limparCredenciaisLegadasLocalStorage();
      cb(legadoLs || estadoPadrao());
    });
  }

  function lerLocalStorage() {
    try {
      var raw = window.localStorage.getItem(LS_CHAVE);
      return raw ? JSON.parse(raw) : null;
    } catch (_e) {
      return null;
    }
  }

  function atualizarRelogioMonotonico(agoraMs) {
    if (!estado) {
      return;
    }
    var agora = (typeof agoraMs === "number" && !isNaN(agoraMs)) ? agoraMs : Date.now();
    var ultimo = parseInt(estado.ultimo_agora_ms || 0, 10) || 0;
    if (ultimo > 0 && agora < ultimo - RECUO_TOLERANCIA_MS) {
      estado.relogio_recuado = true;
    } else if (!estado.relogio_recuado && agora > ultimo) {
      estado.ultimo_agora_ms = agora;
    }
  }

  function salvarEstado() {
    atualizarRelogioMonotonico();
    limparCredenciaisLegadasLocalStorage();
    try {
      window.localStorage.setItem(LS_CHAVE, JSON.stringify(sanitizarEstadoParaLocalStorage(estado)));
    } catch (_e) {
      /* ignora quota */
    }
    gravarEspelho();
    abrirIdb(function (db) {
      if (!db) {
        return;
      }
      try {
        var tx = db.transaction(DB_STORE, "readwrite");
        tx.objectStore(DB_STORE).put(estado, DB_CHAVE);
      } catch (_e2) {
        /* ignora erro pontual de escrita */
      }
    });
  }

  /* Espelho só do bloco do teste (nunca credenciais), caso o IndexedDB seja limpo. */
  function gravarEspelho() {
    if (!window.caches || !estado || !estado.teste) {
      return;
    }
    var corpo = JSON.stringify({
      dispositivo_id: estado.dispositivo_id,
      teste: estado.teste,
      ultimo_agora_ms: estado.ultimo_agora_ms
    });
    window.caches.open(CACHE_ESPELHO).then(function (c) {
      return c.put(URL_ESPELHO, new window.Response(corpo, { headers: { "Content-Type": "application/json" } }));
    }).catch(function () {});
  }

  function lerEspelho(cb) {
    if (!window.caches) {
      cb(null);
      return;
    }
    window.caches.open(CACHE_ESPELHO).then(function (c) {
      return c.match(URL_ESPELHO);
    }).then(function (r) {
      return r ? r.json() : null;
    }).then(cb, function () {
      cb(null);
    });
  }

  function mesclarEspelho(esp) {
    if (!esp || !esp.teste || !esp.teste.comprovante) {
      return;
    }
    if (!estado.teste) {
      estado.teste = esp.teste;
      if (!estado.pets.length && esp.dispositivo_id) {
        estado.dispositivo_id = String(esp.dispositivo_id);
      }
    } else if (esp.teste.inicio_ms < estado.teste.inicio_ms) {
      estado.teste = esp.teste;
    }
    estado.ultimo_agora_ms = Math.max(parseInt(estado.ultimo_agora_ms || 0, 10) || 0, parseInt(esp.ultimo_agora_ms || 0, 10) || 0);
  }

  /* ------------------------------------------------------------------ Âncora do teste grátis na nuvem (3 dias; 7 com código de parceiro) */
  function normalizarParceiro(bruto) {
    var v = String(bruto || "").replace(/\s+/g, "").trim().toUpperCase();
    return RE_PARC.test(v) ? v : "";
  }

  function parceiroSalvo() {
    return typeof window.fluxoParceiroSalvo === "function" ? normalizarParceiro(window.fluxoParceiroSalvo()) : "";
  }

  function ancorarTeste(whats, cb, codigoParceiro) {
    var fim = cb || function () {};
    if (ancorandoTeste) {
      return;
    }
    if (!navigator.onLine || (window.location.protocol !== "http:" && window.location.protocol !== "https:")) {
      fim("Sem internet. Conecte-se uma vez para ativar o teste grátis.");
      return;
    }
    ancorandoTeste = true;
    var corpo = { dispositivo_id: estado.dispositivo_id };
    if (whats) {
      corpo.whatsapp = whats;
    }
    var parc = codigoParceiro === undefined ? parceiroSalvo() : normalizarParceiro(codigoParceiro);
    if (parc) {
      corpo.codigo_parceiro = parc;
    }
    window.fetch(API_BASE + "/public/v1/pwa/teste/iniciar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corpo)
    }).then(function (r) {
      return r.json().then(function (j) { return { status: r.status, ok: r.ok, body: j }; });
    }).then(function (res) {
      ancorandoTeste = false;
      if (res.ok && aplicarAncora(res.body, Boolean(whats))) {
        fim("");
        return;
      }
      if (res.status === 503) {
        fim("O registro do teste está indisponível agora. A 1.ª ativação precisa de conexão com o nosso servidor — tente em instantes.");
        return;
      }
      fim((res.body && res.body.erro && res.body.erro.mensagem) || "Não foi possível ativar o teste agora. Tente novamente.");
    }).catch(function () {
      ancorandoTeste = false;
      fim("Sem conexão com o servidor. Conecte-se à internet para a 1.ª ativação.");
    });
  }

  /* Vale sempre o início mais antigo já conhecido; o prazo é contado pelo relógio do servidor. */
  function aplicarAncora(d, comWhats) {
    var inicio = Date.parse((d && d.inicio_utc) || "");
    var servidor = Date.parse((d && d.servidor_agora_utc) || "");
    if (isNaN(inicio) || isNaN(servidor) || !d.comprovante) {
      return false;
    }
    var anterior = estado.teste || {};
    if (anterior.inicio_ms > 0) {
      inicio = Math.min(inicio, anterior.inicio_ms);
    }
    if (estado.trial_inicio_ms > 0) {
      inicio = Math.min(inicio, estado.trial_inicio_ms);
    }
    var agora = Date.now();
    /* O prazo vem do servidor (3 dias; 7 com código de parceiro); sem resposta válida vale o padrão de 3 dias. */
    var duracao = DURACAO_TRIAL_MS;
    var expiraSrv = Date.parse((d && d.expira_utc) || "");
    var inicioSrv = Date.parse((d && d.inicio_utc) || "");
    if (!isNaN(expiraSrv) && !isNaN(inicioSrv) && expiraSrv > inicioSrv && (expiraSrv - inicioSrv) <= DURACAO_TRIAL_MAX_MS) {
      duracao = expiraSrv - inicioSrv;
    }
    estado.teste = {
      inicio_ms: inicio,
      inicio_utc: new Date(inicio).toISOString(),
      expira_utc: new Date(inicio + duracao).toISOString(),
      fim_ms: agora + (inicio + duracao - servidor),
      comprovante: String(d.comprovante),
      com_whatsapp: comWhats || Boolean(anterior.com_whatsapp)
    };
    estado.ultimo_agora_ms = agora;
    estado.relogio_recuado = false;
    salvarEstado();
    renderizarFaixaLicenca();
    return true;
  }

  function reancorarComWhatsapp() {
    if (!estado || estado.licenca || !estado.teste) {
      return;
    }
    var numero = normalizarFone(estado.whatsapp_avisos);
    if (numero && !estado.teste.com_whatsapp) {
      ancorarTeste(numero);
    }
  }

  /* ------------------------------------------------------------------ Licença (3 dias grátis + assinatura + carência 10d) */
  function situacaoLicenca() {
    atualizarRelogioMonotonico();
    var agora = Date.now();
    if (estado.relogio_recuado) {
      return {
        liberado: false,
        modo: "relogio_recuado",
        texto: "O relógio do celular voltou no tempo. Conecte-se à internet para validar (Exportar Backup continua liberado)."
      };
    }
    var lic = estado.licenca;
    if (lic && lic.token_pwa && !lic.revogada) {
      var valMs = Date.parse(lic.valida_ate_utc || "");
      var carMs = Date.parse(lic.carencia_ate_utc || "");
      if (!isNaN(valMs) && agora <= valMs) {
        return { liberado: true, modo: "ativa", texto: "Assinatura ativa (" + (lic.plano === "pro" ? "Pro" : "Básico") + ") até " + formatarDataBr(lic.valida_ate_utc) };
      }
      if (!isNaN(carMs) && agora <= carMs) {
        return { liberado: true, modo: "carencia", texto: "Assinatura em carência (10 dias) até " + formatarDataBr(lic.carencia_ate_utc) };
      }
      return { liberado: false, modo: "expirada", texto: "Assinatura vencida. Renove para voltar a usar o app (Exportar Backup continua liberado)." };
    }
    if (lic && lic.revogada) {
      return { liberado: false, modo: "expirada", texto: "Licença revogada. Assine novamente para continuar (Exportar Backup continua liberado)." };
    }
    var teste = estado.teste;
    if (!teste || !teste.comprovante) {
      return { liberado: false, modo: "ativacao", texto: "Teste grátis de 3 dias ainda não ativado." };
    }
    var restante = teste.fim_ms - agora;
    if (restante > 0) {
      var h = Math.floor(restante / 3600000);
      var m = Math.floor((restante % 3600000) / 60000);
      if (h >= 48) {
        return { liberado: true, modo: "trial", texto: "Teste grátis: " + Math.floor(h / 24) + " dias e " + (h % 24) + "h restantes" };
      }
      return { liberado: true, modo: "trial", texto: "Teste grátis: " + h + "h " + pad2(m) + "m restantes" };
    }
    return { liberado: false, modo: "expirada", texto: "Teste grátis encerrado. Assine para continuar (Exportar Backup continua liberado)." };
  }

  function exigirAcessoOperacional() {
    var sit = situacaoLicenca();
    if (sit.liberado) {
      return true;
    }
    renderizarFaixaLicenca();
    if (sit.modo === "relogio_recuado") {
      mostrarToast("Relógio do celular recuou. Conecte-se à internet para validar.");
      validarRelogio();
    } else if (sit.modo === "ativacao") {
      mostrarToast("Ative o teste grátis para usar o app.");
    } else {
      mostrarToast("Período encerrado. Assine para voltar a usar o app.");
    }
    return false;
  }

  function validarRelogio() {
    if (estado.licenca && estado.licenca.token_pwa) {
      verificarLicencaSilenciosa(true);
      return;
    }
    ancorarTeste(normalizarFone(estado.whatsapp_avisos), function (erro) {
      mostrarToast(erro || "Validado!");
    });
  }

  /* Tela travada já na entrada: só Assinar/Ativar código e Exportar Backup (ou ativar o teste). */
  function aplicarBloqueio(sit) {
    var painel = document.getElementById("painel-bloqueio");
    if (!painel) {
      return;
    }
    document.body.classList.toggle("bloqueado", !sit.liberado);
    painel.classList.toggle("oculto", sit.liberado);
    if (sit.liberado) {
      return;
    }
    var ativar = sit.modo === "ativacao";
    var titulo = ativar ? "Comece seu teste grátis de 3 dias" : (sit.modo === "relogio_recuado" ? "Confira o relógio do celular" : "Seu acesso está em pausa");
    var texto = ativar
      ? "Na primeira ativação é preciso internet. Depois o app funciona mesmo sem sinal."
      : sit.texto + " Seus dados continuam guardados neste celular.";
    document.getElementById("bloqueio-titulo").textContent = titulo;
    document.getElementById("bloqueio-texto").textContent = texto;
    document.getElementById("bloqueio-ativacao").classList.toggle("oculto", !ativar);
    document.getElementById("btn-bloqueio-validar").classList.toggle("oculto", sit.modo !== "relogio_recuado");
    var aviso = document.getElementById("bloqueio-aviso");
    aviso.textContent = avisoAtivacao;
    aviso.classList.toggle("oculto", !avisoAtivacao || !ativar);
    ["modal-receber", "modal-checklist", "modal-pacote", "modal-ficha"].forEach(fecharModal);
  }

  function renderizarBannerRenovacao() {
    var banner = document.getElementById("banner-renovacao");
    var txt = document.getElementById("banner-renovacao-texto");
    if (!banner || !txt) {
      return;
    }
    var pend = estado && estado.licenca ? estado.licenca.renovacao_pendente : null;
    if (!pend) {
      banner.classList.add("oculto");
      return;
    }
    var codigo = "";
    var msgCustom = "";
    if (typeof pend === "string") {
      codigo = pend.trim().toUpperCase();
    } else if (typeof pend === "object") {
      codigo = String(pend.estagio || pend.fase || pend.codigo || pend.tipo || "").trim().toUpperCase();
      msgCustom = String(pend.mensagem || pend.texto || "").trim();
    }
    var msg = msgCustom;
    if (!msg) {
      if (codigo === "D-3") {
        msg = "Sua assinatura vence em 3 dias. Renove com tranquilidade para manter tudo em dia.";
      } else if (codigo === "D+1") {
        msg = "Sua assinatura entrou no período de carência (dia 1). Renove para continuar sem interrupções.";
      } else if (codigo === "D+5") {
        msg = "Sua assinatura está no 5º dia de carência. Renove antes do fim da carência para manter o acesso.";
      } else if (codigo) {
        msg = "Renovação pendente (" + codigo + "). Renove antes do fim da carência.";
      }
    }
    if (!msg) {
      banner.classList.add("oculto");
      return;
    }
    txt.textContent = msg;
    banner.classList.remove("oculto");
  }

  function renderizarBannerBackupSemanal() {
    var banner = document.getElementById("banner-backup-semanal");
    if (!banner || !estado) {
      return;
    }
    var temDados = (Array.isArray(estado.pets) && estado.pets.length > 0) ||
      (Array.isArray(estado.caixa_movimentos) && estado.caixa_movimentos.length > 0);
    var refMs = parseInt(estado.ultimo_backup_ms || 0, 10) || parseInt(estado.instalado_ms || 0, 10) || Date.now();
    var venceu7d = (Date.now() - refMs) >= LEMBRETE_BACKUP_MS;
    if (!lembreteBackupDispensado && temDados && venceu7d) {
      banner.classList.remove("oculto");
    } else {
      banner.classList.add("oculto");
    }
  }

  function renderizarFaixaLicenca() {
    var sit = situacaoLicenca();
    var faixa = document.getElementById("faixa-licenca");
    var txt = document.getElementById("licenca-texto");
    var btn = document.getElementById("btn-assinar-agora");
    if (!faixa || !txt) {
      return;
    }
    txt.textContent = sit.texto;
    faixa.classList.remove("ativa", "expirada");
    if (sit.modo === "ativa") {
      faixa.classList.add("ativa");
      if (btn) {
        btn.textContent = "Minha Assinatura";
      }
    } else if (sit.modo === "relogio_recuado") {
      faixa.classList.add("expirada");
      if (btn) {
        btn.textContent = "Validar agora";
      }
    } else if (sit.modo === "expirada") {
      faixa.classList.add("expirada");
      if (btn) {
        btn.textContent = "Assinar agora";
      }
    } else if (btn) {
      btn.textContent = "Assinar agora";
    }
    renderizarBannerRenovacao();
    aplicarBloqueio(sit);
    renderizarRodape();
  }

  function verificarLicencaSilenciosa(forcar) {
    var temToken = Boolean(estado && estado.licenca && estado.licenca.token_pwa);
    if (!temToken) {
      return;
    }
    if (!navigator.onLine) {
      if (forcar) {
        mostrarToast("Sem internet agora. Conecte-se para validar a licença.");
      }
      return;
    }
    if (window.location.protocol !== "http:" && window.location.protocol !== "https:") {
      return;
    }
    window.fetch(API_BASE + "/public/v1/pwa/verificar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        dispositivo_id: estado.dispositivo_id,
        token_pwa: estado.licenca.token_pwa
      })
    }).then(function (r) {
      return r.ok ? r.json() : null;
    }).then(function (d) {
      if (!d || typeof d !== "object") {
        return;
      }
      if (d.servidor_agora_utc) {
        var srvMs = Date.parse(d.servidor_agora_utc);
        if (!isNaN(srvMs)) {
          estado.ultimo_agora_ms = srvMs;
          if (!d.revogada) {
            estado.relogio_recuado = false;
          }
        }
      }
      if (estado.licenca) {
        estado.licenca.revogada = Boolean(d.revogada);
        if (d.token_pwa) {
          estado.licenca.token_pwa = String(d.token_pwa);
        }
        if (d.valida_ate_utc) {
          estado.licenca.valida_ate_utc = d.valida_ate_utc;
        }
        if (d.carencia_ate_utc) {
          estado.licenca.carencia_ate_utc = d.carencia_ate_utc;
        }
        if (Object.prototype.hasOwnProperty.call(d, "renovacao_pendente")) {
          estado.licenca.renovacao_pendente = d.renovacao_pendente || null;
        }
      }
      salvarEstado();
      renderizarFaixaLicenca();
      if (forcar && !estado.relogio_recuado) {
        mostrarToast("Licença validada com sucesso!");
      }
    }).catch(function () {
      /* Sem internet: continua funcionando com a validade local + 10 dias de carência */
    });
  }

  /* ------------------------------------------------------------------ Helpers de domínio (Tutor, Pet, Serviço, Agenda) */
  function buscarPet(id) {
    for (var i = 0; i < estado.pets.length; i += 1) {
      if (estado.pets[i].id === id) {
        return estado.pets[i];
      }
    }
    return null;
  }

  function buscarTutor(id) {
    for (var i = 0; i < estado.tutores.length; i += 1) {
      if (estado.tutores[i].id === id) {
        return estado.tutores[i];
      }
    }
    return null;
  }

  function obterOuCriarTutorEPet(dados) {
    var nomePet = String(dados.pet_nome || "").trim();
    var nomeTutor = String(dados.tutor_nome || "").trim();
    var telTutor = String(dados.telefone || "").trim();
    var endTutor = String(dados.endereco || "").trim();

    var escolhido = dados.pet_id ? buscarPet(dados.pet_id) : null;
    if (escolhido && escolhido.nome.toLowerCase() === nomePet.toLowerCase()) {
      var donoEsc = buscarTutor(escolhido.tutor_id);
      if (donoEsc) {
        donoEsc.telefone = donoEsc.telefone || telTutor;
        donoEsc.endereco = donoEsc.endereco || endTutor;
        if (dados.agressivo) {
          escolhido.agressivo = true;
        }
        if (dados.tem_alergia) {
          escolhido.tem_alergia = true;
        }
        return { tutor: donoEsc, pet: escolhido };
      }
    }

    var tutor = null;
    if (nomeTutor) {
      for (var i = 0; i < estado.tutores.length; i += 1) {
        if (estado.tutores[i].nome.toLowerCase() === nomeTutor.toLowerCase()) {
          tutor = estado.tutores[i];
          break;
        }
      }
    } else if (nomePet) {
      for (var k = 0; k < estado.pets.length; k += 1) {
        if (estado.pets[k].nome.toLowerCase() === nomePet.toLowerCase()) {
          tutor = buscarTutor(estado.pets[k].tutor_id);
          break;
        }
      }
    }
    if (!tutor) {
      tutor = {
        id: novoId(),
        nome: nomeTutor || ("Tutor de " + nomePet),
        telefone: telTutor,
        consentimento_lgpd: Boolean(telTutor),
        cep: String(dados.cep || ""),
        endereco: endTutor,
        numero: "",
        bairro: "",
        referencia: "",
        prefere_taxi_dog: Boolean(dados.prefere_taxi_dog),
        observacoes: ""
      };
      estado.tutores.push(tutor);
    } else {
      if (telTutor && !tutor.telefone) {
        tutor.telefone = telTutor;
      }
      if (endTutor && !tutor.endereco) {
        tutor.endereco = endTutor;
      }
    }

    var pet = null;
    for (var j = 0; j < estado.pets.length; j += 1) {
      if (estado.pets[j].tutor_id === tutor.id && estado.pets[j].nome.toLowerCase() === nomePet.toLowerCase()) {
        pet = estado.pets[j];
        break;
      }
    }
    if (!pet) {
      pet = {
        id: novoId(),
        tutor_id: tutor.id,
        nome: nomePet,
        especie: dados.especie || "",
        raca: dados.raca || "",
        porte: dados.porte || "",
        peso_kg: "",
        agressivo: Boolean(dados.agressivo),
        temperamento: "",
        tem_alergia: Boolean(dados.tem_alergia || dados.alergias),
        alergias: dados.alergias || "",
        cuidados_especiais: "",
        comportamento: "",
        observacoes: dados.observacoes || ""
      };
      estado.pets.push(pet);
    } else {
      if (dados.agressivo) {
        pet.agressivo = true;
      }
      if (dados.tem_alergia) {
        pet.tem_alergia = true;
      }
    }
    return { tutor: tutor, pet: pet };
  }

  function textoServicosAg(ag) {
    var partes = [];
    if (Array.isArray(ag.servicos_json) && ag.servicos_json.length) {
      for (var i = 0; i < ag.servicos_json.length; i += 1) {
        var s = ag.servicos_json[i];
        var n = typeof s === "string" ? s : (s && s.nome ? s.nome : "");
        if (n) {
          partes.push(n);
        }
      }
    }
    if (ag.servico_avulso) {
      partes.push(ag.servico_avulso);
    }
    if (!partes.length && ag.servico) {
      partes.push(ag.servico);
    }
    return partes.join(" + ") || "Banho & Tosa";
  }

  function normalizarFone(telefone) {
    var dig = String(telefone || "").replace(/\D/g, "");
    if ((dig.length === 12 || dig.length === 13) && dig.indexOf("55") === 0) {
      dig = dig.slice(2);
    }
    return (dig.length === 10 || dig.length === 11) && dig.charAt(0) !== "0" ? dig : "";
  }

  function mascararFone(texto) {
    var d = String(texto || "").replace(/\D/g, "");
    if (d.length > 11 && d.indexOf("55") === 0) {
      d = d.slice(2);
    }
    d = d.slice(0, 11);
    if (d.length <= 2) {
      return d;
    }
    var resto = d.slice(2);
    var corte = d.length > 10 ? 5 : 4;
    return "(" + d.slice(0, 2) + ") " + (resto.length > corte ? resto.slice(0, corte) + "-" + resto.slice(corte) : resto);
  }

  function montarUrlWhatsapp(telefone, mensagem) {
    var dig = normalizarFone(telefone);
    return dig ? ("https://wa.me/55" + dig + "?text=" + encodeURIComponent(mensagem)) : "";
  }

  /* Sem número válido o link fica sem destino e apenas avisa (ver ouvinte de data-sem-numero). */
  function prepararLinkWhats(a, telefone, mensagem) {
    var url = montarUrlWhatsapp(telefone, mensagem);
    if (url) {
      a.href = url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.removeAttribute("data-sem-numero");
      return;
    }
    a.removeAttribute("href");
    a.setAttribute("data-sem-numero", "Cadastre o WhatsApp do tutor na aba Pets antes de enviar.");
    a.setAttribute("role", "button");
    a.setAttribute("tabindex", "0");
  }

  function enviarParaLoja(mensagem) {
    var url = montarUrlWhatsapp(estado.whatsapp_avisos, mensagem);
    if (url) {
      window.open(url, "_blank", "noopener,noreferrer");
      return;
    }
    mostrarToast("Salve primeiro o WhatsApp da loja para enviar.");
    trocarAba("avisos");
    var inp = document.getElementById("avisos-whatsapp-proprio");
    inp.scrollIntoView({ block: "center" });
    inp.focus();
  }

  function atualizarBotoesEnvio() {
    var btnDia = document.getElementById("btn-whats-lista-dia");
    if (btnDia) {
      btnDia.disabled = agendamentosAtivosPorData(hojeIso()).length === 0;
    }
    var btnCaixa = document.getElementById("btn-caixa-whats");
    if (btnCaixa) {
      btnCaixa.disabled = !movimentosDoPeriodoCaixa().some(function (m) {
        return !m.estornado && (parseInt(m.valor_centavos, 10) || 0) > 0;
      });
    }
  }

  /* ------------------------------------------------------------------ Checklist, Pacotes, Repetir Último & Recibo C7 */
  function lerChecklistForm(prefixo) {
    var nos = Boolean((document.getElementById(prefixo + "-chk-nos") || {}).checked);
    var pulgas = Boolean((document.getElementById(prefixo + "-chk-pulgas") || {}).checked);
    var ferida = Boolean((document.getElementById(prefixo + "-chk-ferida") || {}).checked);
    var pertences = Boolean((document.getElementById(prefixo + "-chk-pertences") || {}).checked);
    var obs = String((document.getElementById(prefixo + "-chk-obs") || {}).value || "").trim();
    if (!nos && !pulgas && !ferida && !pertences && !obs) {
      return null;
    }
    return { nos: nos, pulgas: pulgas, ferida: ferida, pertences: pertences, obs: obs };
  }

  function resumoChecklistTexto(chk) {
    if (!chk || typeof chk !== "object") {
      return "";
    }
    var itens = [];
    if (chk.nos) {
      itens.push("Nós / pelo embolado");
    }
    if (chk.pulgas) {
      itens.push("Pulgas / carrapatos");
    }
    if (chk.ferida) {
      itens.push("Ferida / irritação pré-existente");
    }
    if (chk.pertences) {
      itens.push("Pertences (coleira / peitoral / guia)");
    }
    var base = itens.join(", ");
    if (chk.obs) {
      base = base ? (base + " — " + chk.obs) : chk.obs;
    }
    return base;
  }

  function buscarPacoteAtivoPet(petId) {
    var lista = Array.isArray(estado.pacotes_banho) ? estado.pacotes_banho : [];
    var hoje = hojeIso();
    for (var i = 0; i < lista.length; i += 1) {
      var p = lista[i];
      if (!p || p.pet_id !== petId || !p.ativo) {
        continue;
      }
      var usados = parseInt(p.usados || 0, 10) || 0;
      var total = parseInt(p.total_banhos || 0, 10) || 0;
      if (usados >= total) {
        continue;
      }
      if (p.validade && String(p.validade).slice(0, 10) < hoje) {
        continue;
      }
      return p;
    }
    return null;
  }

  function buscarPacotePorId(pacId) {
    var lista = Array.isArray(estado.pacotes_banho) ? estado.pacotes_banho : [];
    for (var i = 0; i < lista.length; i += 1) {
      if (lista[i] && lista[i].id === pacId) {
        return lista[i];
      }
    }
    return null;
  }

  function darBaixaPacoteNoAgendamento(ag, pac) {
    if (!exigirAcessoOperacional()) {
      return;
    }
    if (!ag || !pac || !pac.ativo) {
      return;
    }
    var usados = (parseInt(pac.usados || 0, 10) || 0) + 1;
    var total = parseInt(pac.total_banhos || 1, 10) || 1;
    pac.usados = usados;
    ag.pacote_id = pac.id;
    ag.pacote_uso_num = usados;
    ag.pacote_total = total;
    ag.pago_caixa = true;
    var ultimo = usados >= total;
    if (ultimo) {
      pac.ativo = false;
    }
    salvarEstado();
    renderizarTudo();
    if (ultimo) {
      mostrarToast("Último banho do pacote — hora de oferecer a renovação!");
    } else {
      mostrarToast("Baixa no pacote registrada (" + usados + "/" + total + " usados).");
    }
  }

  function montarReciboWhatsappTexto(info) {
    var linhas = [
      (estado.nome_loja || "Meu Banho & Tosa"),
      "Data: " + formatarDataBr(info.data || hojeIso()) + (info.hora ? (" às " + info.hora) : "")
    ];
    if (info.pet_nome) {
      linhas.push("Pet: " + info.pet_nome);
    }
    if (info.tutor_nome) {
      linhas.push("Tutor: " + info.tutor_nome);
    }
    if (info.servicos) {
      linhas.push("Serviços: " + info.servicos);
    }
    if (info.pacote_texto) {
      linhas.push("Pagamento: " + info.pacote_texto);
    } else {
      linhas.push("Valor pago: " + formatarBRL(info.valor_centavos || 0));
      if (info.forma) {
        linhas.push("Forma de pagamento: " + rotuloFormaCaixa(info.forma));
      }
    }
    if (info.checklist_texto) {
      linhas.push("Checklist: " + info.checklist_texto);
    }
    linhas.push("Comprovante de atendimento (não fiscal)");
    return linhas.join("\n");
  }

  function buscarUltimoAtendimentoPetPorNome(nomePet) {
    var alvo = String(nomePet || "").trim().toLowerCase();
    if (!alvo) {
      return null;
    }
    var petAchado = null;
    for (var i = 0; i < estado.pets.length; i += 1) {
      if (String(estado.pets[i].nome || "").trim().toLowerCase() === alvo) {
        petAchado = estado.pets[i];
        break;
      }
    }
    if (!petAchado) {
      return null;
    }
    var melhor = null;
    for (var j = 0; j < estado.agendamentos.length; j += 1) {
      var ag = estado.agendamentos[j];
      if (!ag || ag.pet_id !== petAchado.id || ag.status === "cancelado") {
        continue;
      }
      if (!melhor) {
        melhor = ag;
      } else {
        var ca = String(ag.data || "") + " " + String(ag.hora || "");
        var cb = String(melhor.data || "") + " " + String(melhor.hora || "");
        if (ca > cb || (ca === cb && (ag.id || 0) > (melhor.id || 0))) {
          melhor = ag;
        }
      }
    }
    if (!melhor) {
      return null;
    }
    return {
      pet: petAchado,
      tutor: buscarTutor(petAchado.tutor_id),
      ag: melhor
    };
  }

  function atualizarChipRepetirEncaixe() {
    var wrap = document.getElementById("enc-repetir-wrap");
    var inp = document.getElementById("enc-pet");
    if (!wrap || !inp) {
      return;
    }
    limparNo(wrap);
    var achado = buscarUltimoAtendimentoPetPorNome(inp.value);
    if (!achado) {
      wrap.classList.add("oculto");
      return;
    }
    var ag = achado.ag;
    var resumo = textoServicosAg(ag) + " · " + formatarBRL(ag.valor_centavos || 0);
    var btn = el("button", "btn-chip-repetir", "Repetir último (" + resumo + ")");
    btn.type = "button";
    btn.id = "btn-enc-repetir-ultimo";
    btn.addEventListener("click", function () {
      if (achado.tutor) {
        document.getElementById("enc-tutor").value = achado.tutor.nome || "";
        document.getElementById("enc-tel").value = achado.tutor.telefone || "";
      }
      document.getElementById("enc-servico").value = textoServicosAg(ag);
      document.getElementById("enc-valor").value = formatarInputValor(ag.valor_centavos || 0);
      document.getElementById("enc-entrega").value = ag.tipo_entrega || "balcao";
      var inpProf = document.getElementById("enc-profissional");
      if (inpProf) {
        inpProf.value = ag.profissional || "";
      }
      document.getElementById("enc-agressivo").checked = Boolean(achado.pet.agressivo);
      document.getElementById("enc-alergia").checked = Boolean(achado.pet.tem_alergia || achado.pet.alergias);
      mostrarToast("Último atendimento preenchido!");
    });
    wrap.appendChild(btn);
    wrap.classList.remove("oculto");
  }

  function atualizarChipRepetirAgenda() {
    var wrap = document.getElementById("ag-repetir-wrap");
    var inp = document.getElementById("ag-pet");
    if (!wrap || !inp) {
      return;
    }
    limparNo(wrap);
    var achado = buscarUltimoAtendimentoPetPorNome(inp.value);
    if (!achado) {
      wrap.classList.add("oculto");
      return;
    }
    var ag = achado.ag;
    var resumo = textoServicosAg(ag) + " · " + formatarBRL(ag.valor_centavos || 0);
    var btn = el("button", "btn-chip-repetir", "Repetir último (" + resumo + ")");
    btn.type = "button";
    btn.id = "btn-ag-repetir-ultimo";
    btn.addEventListener("click", function () {
      if (achado.tutor) {
        document.getElementById("ag-tutor").value = achado.tutor.nome || "";
        document.getElementById("ag-tel").value = achado.tutor.telefone || "";
      }
      var nomesSrv = (Array.isArray(ag.servicos_json) ? ag.servicos_json : []).map(function (s) {
        return String(typeof s === "string" ? s : (s && s.nome ? s.nome : "")).toLowerCase();
      });
      var checks = document.querySelectorAll("#ag-servicos-check input[type='checkbox']");
      for (var i = 0; i < checks.length; i += 1) {
        checks[i].checked = nomesSrv.indexOf(String(checks[i].dataset.nome || "").toLowerCase()) !== -1;
      }
      document.getElementById("ag-avulso").value = ag.servico_avulso || "";
      document.getElementById("ag-valor").value = formatarInputValor(ag.valor_centavos || 0);
      var inpProf = document.getElementById("ag-profissional");
      if (inpProf) {
        inpProf.value = ag.profissional || "";
      }
      document.getElementById("ag-entrega").value = ag.tipo_entrega || "balcao";
      document.getElementById("ag-taxa").value = formatarInputValor(ag.taxa_entrega_centavos || 0);
      document.getElementById("ag-end").value = ag.endereco_entrega || (achado.tutor && achado.tutor.endereco) || "";
      document.getElementById("ag-obs").value = ag.observacoes || "";
      atualizarCamposAgenda();
      mostrarToast("Último atendimento preenchido!");
    });
    wrap.appendChild(btn);
    wrap.classList.remove("oculto");
  }

  function diasDesdeUltimoAtendimento(petId) {
    var maisRecente = "";
    for (var i = 0; i < estado.agendamentos.length; i += 1) {
      var a = estado.agendamentos[i];
      if (!a || a.pet_id !== petId || a.status === "cancelado") {
        continue;
      }
      if (a.status !== "entregue" && !a.pago_caixa) {
        continue;
      }
      var d = String(a.data || "").slice(0, 10);
      if (d && d > maisRecente) {
        maisRecente = d;
      }
    }
    if (!maisRecente) {
      return null;
    }
    var p1 = maisRecente.split("-");
    var p2 = hojeIso().split("-");
    if (p1.length !== 3 || p2.length !== 3) {
      return null;
    }
    var t1 = Date.UTC(parseInt(p1[0], 10), parseInt(p1[1], 10) - 1, parseInt(p1[2], 10));
    var t2 = Date.UTC(parseInt(p2[0], 10), parseInt(p2[1], 10) - 1, parseInt(p2[2], 10));
    return Math.floor((t2 - t1) / (24 * 60 * 60 * 1000));
  }

  function abrirModalChecklist(ag) {
    if (!exigirAcessoOperacional()) {
      return;
    }
    var pet = buscarPet(ag.pet_id);
    var tutor = pet ? buscarTutor(pet.tutor_id) : null;
    var chk = ag.checklist_entrada || {};
    document.getElementById("chk-modal-ag-id").value = String(ag.id);
    document.getElementById("chk-modal-resumo").textContent = ((pet && pet.nome) || ag.pet_nome || "Pet") + " — " + textoServicosAg(ag);
    document.getElementById("chk-modal-nos").checked = Boolean(chk.nos);
    document.getElementById("chk-modal-pulgas").checked = Boolean(chk.pulgas);
    document.getElementById("chk-modal-ferida").checked = Boolean(chk.ferida);
    document.getElementById("chk-modal-pertences").checked = Boolean(chk.pertences);
    document.getElementById("chk-modal-obs").value = String(chk.obs || "");
    var btnW = document.getElementById("btn-chk-whats");
    if (btnW) {
      var txt = "Olá! Checklist de entrada do(a) " + ((pet && pet.nome) || ag.pet_nome || "Pet") + " no " + (estado.nome_loja || "Banho & Tosa") + ": " + (resumoChecklistTexto(chk) || "Sem observações especiais.");
      prepararLinkWhats(btnW, tutor && tutor.telefone, txt);
    }
    abrirModal("modal-checklist");
  }

  function abrirModalPacote(petIdPre) {
    if (!exigirAcessoOperacional()) {
      return;
    }
    var sel = document.getElementById("pac-pet-id");
    if (!sel) {
      return;
    }
    limparNo(sel);
    if (!estado.pets.length) {
      mostrarToast("Cadastre pelo menos 1 pet antes de criar um pacote.");
      return;
    }
    for (var i = 0; i < estado.pets.length; i += 1) {
      var p = estado.pets[i];
      var tut = buscarTutor(p.tutor_id);
      var opt = document.createElement("option");
      opt.value = String(p.id);
      opt.textContent = p.nome + (tut && tut.nome ? (" (" + tut.nome + ")") : "");
      sel.appendChild(opt);
    }
    if (petIdPre) {
      sel.value = String(petIdPre);
    }
    document.getElementById("pac-nome").value = "Pacote 4 Banhos";
    document.getElementById("pac-qtd").value = "4";
    document.getElementById("pac-valor").value = "0,00";
    document.getElementById("pac-forma").value = "pix";
    document.getElementById("pac-validade").value = "";
    document.getElementById("pac-lancar-caixa").checked = true;
    abrirModal("modal-pacote");
  }

  function entradasHojeCentavos() {
    var hoje = hojeIso();
    var soma = 0;
    var movs = Array.isArray(estado.caixa_movimentos) ? estado.caixa_movimentos : [];
    for (var i = 0; i < movs.length; i += 1) {
      var m = movs[i];
      if (!m || m.estornado || m.tipo === "saida" || m.data !== hoje) {
        continue;
      }
      soma += parseInt(m.valor_centavos, 10) || 0;
    }
    return soma;
  }

  function renderizarMetaCaixa() {
    var inp = document.getElementById("caixa-meta-diaria");
    var wrap = document.getElementById("caixa-meta-progresso-wrap");
    var txt = document.getElementById("caixa-meta-texto");
    var barra = document.getElementById("caixa-meta-barra");
    var bloco = document.getElementById("meta-caixa-bloco");
    if (bloco) {
      bloco.classList.toggle("oculto", caixaPeriodo !== "hoje");
    }
    var metaC = parseInt(estado.meta_diaria_centavos || 0, 10) || 0;
    if (inp && document.activeElement !== inp) {
      inp.value = formatarInputValor(metaC);
    }
    if (!wrap || !txt || !barra) {
      return;
    }
    if (metaC <= 0) {
      wrap.classList.add("oculto");
      return;
    }
    var hojeC = entradasHojeCentavos();
    var pct = Math.min(100, Math.round((hojeC * 100) / metaC));
    txt.textContent = formatarBRL(hojeC) + " de " + formatarBRL(metaC) + " hoje (" + pct + "%)";
    barra.value = pct;
    wrap.classList.remove("oculto");
  }

  function migrarCaixaLegado() {
    if (!Array.isArray(estado.caixa_movimentos)) {
      estado.caixa_movimentos = [];
    }
    if (!Array.isArray(estado.caixa_turnos)) {
      estado.caixa_turnos = [];
    }
    if (!Array.isArray(estado.caixa_recebimentos)) {
      estado.caixa_recebimentos = [];
    }
    for (var i = 0; i < estado.caixa_recebimentos.length; i += 1) {
      var rec = estado.caixa_recebimentos[i];
      if (!rec) {
        continue;
      }
      var jaExiste = estado.caixa_movimentos.some(function (m) {
        return (rec.id && m.legado_rec_id === rec.id) ||
          (rec.agendamento_id && m.origem === "atendimento" && m.agendamento_id === rec.agendamento_id && m.data === rec.data);
      });
      if (!jaExiste) {
        estado.caixa_movimentos.push({
          id: novoId(),
          legado_rec_id: rec.id || 0,
          agendamento_id: rec.agendamento_id || 0,
          data: rec.data || hojeIso(),
          hora: rec.hora || "00:00",
          criado_ms: Date.now(),
          tipo: "entrada",
          origem: "atendimento",
          descricao: rec.descricao || "Atendimento Banho & Tosa",
          pet_id: rec.pet_id || 0,
          pet_nome: rec.pet_nome || "",
          tutor_nome: rec.tutor_nome || "",
          forma: rec.forma || "pix",
          valor_centavos: parseInt(rec.valor_centavos, 10) || 0,
          estornado: false,
          estornado_em: ""
        });
      }
    }
  }

  function caixaHojeCentavos() {
    var hoje = hojeIso();
    var soma = 0;
    var movs = Array.isArray(estado.caixa_movimentos) ? estado.caixa_movimentos : [];
    for (var i = 0; i < movs.length; i += 1) {
      var m = movs[i];
      if (!m || m.estornado || m.data !== hoje) {
        continue;
      }
      var v = parseInt(m.valor_centavos, 10) || 0;
      soma += (m.tipo === "saida" ? -v : v);
    }
    return soma;
  }

  function atualizarTopoCaixa() {
    var no = document.getElementById("topo-resumo-caixa");
    if (no) {
      no.textContent = "Caixa hoje: " + formatarBRLAssinado(caixaHojeCentavos());
    }
  }

  /* ------------------------------------------------------------------ Aba 1: Sala de Espera */
  function itensDaFila(statusAlvo) {
    var lista = [];
    for (var i = 0; i < estado.agendamentos.length; i += 1) {
      var ag = estado.agendamentos[i];
      if (!ag.na_sala_espera) {
        continue;
      }
      if (ag.status === statusAlvo) {
        lista.push(ag);
      }
    }
    lista.sort(function (a, b) {
      if (Boolean(b.prioridade) !== Boolean(a.prioridade)) {
        return b.prioridade ? 1 : -1;
      }
      var oa = parseInt(a.ordem_fila || 0, 10);
      var ob = parseInt(b.ordem_fila || 0, 10);
      if (oa !== ob) {
        return oa - ob;
      }
      return (a.id || 0) - (b.id || 0);
    });
    return lista;
  }

  function reordenarFila(agId, direcao) {
    if (!exigirAcessoOperacional()) {
      return;
    }
    var espera = itensDaFila("agendado");
    var idx = -1;
    for (var i = 0; i < espera.length; i += 1) {
      espera[i].ordem_fila = (i + 1) * 10;
      if (espera[i].id === agId) {
        idx = i;
      }
    }
    if (idx === -1) {
      return;
    }
    var alvo = idx + direcao;
    if (alvo < 0 || alvo >= espera.length) {
      return;
    }
    var tmp = espera[idx].ordem_fila;
    espera[idx].ordem_fila = espera[alvo].ordem_fila;
    espera[alvo].ordem_fila = tmp;
    if (direcao > 0 && espera[idx].prioridade) {
      espera[idx].prioridade = false;
    }
    salvarEstado();
    renderizarFila();
  }

  function marcarProximoFila(agId) {
    if (!exigirAcessoOperacional()) {
      return;
    }
    var espera = itensDaFila("agendado");
    var menor = 10;
    for (var i = 0; i < espera.length; i += 1) {
      if (espera[i].id === agId) {
        espera[i].prioridade = true;
        espera[i].ordem_fila = 1;
      } else {
        espera[i].prioridade = false;
        menor += 10;
        espera[i].ordem_fila = menor;
      }
    }
    salvarEstado();
    renderizarFila();
    mostrarToast("Pet definido como próximo da fila.");
  }

  function construirCardFila(ag, posIdx, totalFaixa) {
    var pet = buscarPet(ag.pet_id);
    var tutor = pet ? buscarTutor(pet.tutor_id) : null;
    var nomePet = (pet && pet.nome) || ag.pet_nome || "Pet";
    var nomeTutor = (tutor && tutor.nome) || "";
    var telTutor = (tutor && tutor.telefone) || "";

    var classeCard = "card-pet";
    if (ag.prioridade && ag.status === "agendado") {
      classeCard += " prioridade";
    } else if (ag.status === "em_atendimento") {
      classeCard += " em-atendimento";
    } else if (ag.status === "pronto") {
      classeCard += " pronto";
    }

    var card = el("article", classeCard);
    var topo = el("div", "card-pet-topo");
    topo.appendChild(el("h4", "card-pet-nome", nomePet));
    var minEsp = ag.chegou_ms ? Math.max(0, Math.floor((Date.now() - ag.chegou_ms) / 60000)) : 0;
    topo.appendChild(el("span", "contador-pill", minEsp + " min"));
    card.appendChild(topo);

    var detalhes = [];
    if (nomeTutor) {
      detalhes.push(nomeTutor);
    }
    detalhes.push(textoServicosAg(ag));
    if ((ag.valor_centavos || 0) > 0) {
      detalhes.push(formatarBRL(ag.valor_centavos));
    }
    card.appendChild(el("p", "card-pet-meta", detalhes.join(" · ")));

    var selos = el("div", "selos");
    if (ag.prioridade && ag.status === "agendado") {
      selos.appendChild(el("span", "selo selo-prioridade", "★ PRÓXIMO"));
    }
    if (pet && pet.agressivo) {
      selos.appendChild(el("span", "selo selo-agressivo", "AGRESSIVO"));
    }
    if (pet && (pet.tem_alergia || pet.alergias)) {
      selos.appendChild(el("span", "selo selo-alergia", pet.alergias ? ("ALERGIA: " + pet.alergias) : "ALERGIA"));
    }
    if (ag.tipo_entrega && ag.tipo_entrega !== "balcao") {
      selos.appendChild(el("span", "selo selo-taxi", ROTULOS_ENTREGA[ag.tipo_entrega] || "TÁXI DOG"));
    }
    if (ag.pago_caixa) {
      if (ag.pacote_id && ag.pacote_uso_num && ag.pacote_total) {
        selos.appendChild(el("span", "selo selo-pago", "BAIXA DO PACOTE " + ag.pacote_uso_num + "/" + ag.pacote_total));
      } else {
        selos.appendChild(el("span", "selo selo-pago", "RECEBIDO NO CAIXA"));
      }
    }
    var pacoteAtivo = pet ? buscarPacoteAtivoPet(pet.id) : null;
    if (pacoteAtivo) {
      selos.appendChild(el("span", "selo selo-pacote", "Pacote: " + (pacoteAtivo.usados || 0) + "/" + pacoteAtivo.total_banhos + " usados"));
    }
    var resumoChk = resumoChecklistTexto(ag.checklist_entrada);
    if (resumoChk) {
      selos.appendChild(el("span", "selo selo-checklist", "Checklist: " + resumoChk));
    }
    if (selos.childNodes.length > 0) {
      card.appendChild(selos);
    }

    var acoes = el("div", "acoes-card");

    if (ag.status === "agendado") {
      if (posIdx > 0) {
        var btnSubir = el("button", "btn btn-claro btn-peq", "↑ Subir");
        btnSubir.type = "button";
        btnSubir.addEventListener("click", function () { reordenarFila(ag.id, -1); });
        acoes.appendChild(btnSubir);
      }
      if (posIdx < totalFaixa - 1) {
        var btnDescer = el("button", "btn btn-claro btn-peq", "↓ Descer");
        btnDescer.type = "button";
        btnDescer.addEventListener("click", function () { reordenarFila(ag.id, 1); });
        acoes.appendChild(btnDescer);
      }
      var btnProx = el("button", "btn btn-destaque btn-peq", "★ Próximo");
      btnProx.type = "button";
      btnProx.addEventListener("click", function () { marcarProximoFila(ag.id); });
      acoes.appendChild(btnProx);

      var btnIniciar = el("button", "btn btn-primario btn-peq", "Iniciar");
      btnIniciar.type = "button";
      btnIniciar.addEventListener("click", function () {
        if (!exigirAcessoOperacional()) {
          return;
        }
        ag.status = "em_atendimento";
        ag.prioridade = false;
        salvarEstado();
        renderizarFila();
      });
      acoes.appendChild(btnIniciar);
    } else if (ag.status === "em_atendimento") {
      var btnPronto = el("button", "btn btn-sucesso btn-peq", "Marcar Pronto");
      btnPronto.type = "button";
      btnPronto.addEventListener("click", function () {
        if (!exigirAcessoOperacional()) {
          return;
        }
        ag.status = "pronto";
        ag.pronto_em = new Date().toISOString();
        salvarEstado();
        renderizarFila();
        mostrarToast(nomePet + " está pronto!");
      });
      acoes.appendChild(btnPronto);
    } else if (ag.status === "pronto") {
      var msgPronto = "Olá! " + nomePet + " já está pronto(a) e cheiroso(a) aqui no " + (estado.nome_loja || "Banho & Tosa") + "!";
      if (resumoChk) {
        msgPronto += "\nChecklist registrado: " + resumoChk + ".";
      }
      var btnWhats = el("a", "btn btn-whats btn-peq", "Avisar WhatsApp");
      prepararLinkWhats(btnWhats, telTutor, msgPronto);
      acoes.appendChild(btnWhats);

      if (!ag.pago_caixa) {
        if (pacoteAtivo) {
          var btnBaixaPac = el("button", "btn btn-sucesso btn-peq", "Dar baixa no pacote");
          btnBaixaPac.type = "button";
          btnBaixaPac.addEventListener("click", function () {
            darBaixaPacoteNoAgendamento(ag, pacoteAtivo);
          });
          acoes.appendChild(btnBaixaPac);
        }
        var btnRec = el("button", "btn btn-primario btn-peq", "Finalizar / Receber");
        btnRec.type = "button";
        btnRec.addEventListener("click", function () { abrirModalReceber(ag); });
        acoes.appendChild(btnRec);
      } else {
        var btnReciboW = el("a", "btn btn-whats btn-peq", "Enviar recibo no WhatsApp");
        var pacTxt = (ag.pacote_id && ag.pacote_uso_num && ag.pacote_total) ? ("Baixa do pacote " + ag.pacote_uso_num + "/" + ag.pacote_total) : "";
        prepararLinkWhats(btnReciboW, telTutor, montarReciboWhatsappTexto({
          data: ag.data || hojeIso(),
          hora: ag.hora || horaAtualHHMM(),
          pet_nome: nomePet,
          tutor_nome: nomeTutor,
          servicos: textoServicosAg(ag),
          valor_centavos: (ag.valor_centavos || 0) + (ag.taxa_entrega_centavos || 0),
          pacote_texto: pacTxt,
          checklist_texto: resumoChk
        }));
        acoes.appendChild(btnReciboW);

        var btnEnt = el("button", "btn btn-claro btn-peq", "Concluir Entrega");
        btnEnt.type = "button";
        btnEnt.addEventListener("click", function () {
          if (!exigirAcessoOperacional()) {
            return;
          }
          ag.status = "entregue";
          ag.na_sala_espera = false;
          salvarEstado();
          renderizarFila();
          mostrarToast("Atendimento concluído.");
        });
        acoes.appendChild(btnEnt);
      }
    }

    if (!ag.pago_caixa && pacoteAtivo && ag.status !== "pronto") {
      var btnBaixaRapida = el("button", "btn btn-sucesso btn-peq", "Dar baixa no pacote");
      btnBaixaRapida.type = "button";
      btnBaixaRapida.addEventListener("click", function () {
        darBaixaPacoteNoAgendamento(ag, pacoteAtivo);
      });
      acoes.appendChild(btnBaixaRapida);
    }

    var btnChk = el("button", "btn btn-claro btn-peq", "Checklist");
    btnChk.type = "button";
    btnChk.addEventListener("click", function () { abrirModalChecklist(ag); });
    acoes.appendChild(btnChk);

    var btnFicha = el("button", "btn btn-claro btn-peq", "Ficha");
    btnFicha.type = "button";
    btnFicha.addEventListener("click", function () { abrirModalFicha(ag); });
    acoes.appendChild(btnFicha);

    card.appendChild(acoes);
    return card;
  }

  function renderizarFila() {
    var faixas = [
      { status: "agendado", listaId: "lista-espera", contId: "cont-espera", vazio: "Nenhum pet aguardando na sala de espera." },
      { status: "em_atendimento", listaId: "lista-atendimento", contId: "cont-atendimento", vazio: "Nenhum pet em atendimento agora." },
      { status: "pronto", listaId: "lista-pronto", contId: "cont-pronto", vazio: "Nenhum pet pronto aguardando retirada." }
    ];
    for (var i = 0; i < faixas.length; i += 1) {
      var f = faixas[i];
      var itens = itensDaFila(f.status);
      var cont = document.getElementById(f.contId);
      var box = document.getElementById(f.listaId);
      if (cont) {
        cont.textContent = String(itens.length);
      }
      if (!box) {
        continue;
      }
      limparNo(box);
      if (!itens.length) {
        box.appendChild(el("p", "vazio-estado", f.vazio));
      } else {
        for (var j = 0; j < itens.length; j += 1) {
          box.appendChild(construirCardFila(itens[j], j, itens.length));
        }
      }
    }
    atualizarTopoCaixa();
    atualizarBotoesEnvio();
    atualizarBannerAlerta();
    atualizarAgendaAoVivo();
  }

  function abrirModalReceber(ag) {
    if (!exigirAcessoOperacional()) {
      return;
    }
    if (ag.pago_caixa) {
      mostrarToast("Este atendimento já foi recebido no caixa.");
      return;
    }
    var pet = buscarPet(ag.pet_id);
    var total = (ag.valor_centavos || 0) + (ag.taxa_entrega_centavos || 0);
    document.getElementById("rec-ag-id").value = String(ag.id);
    document.getElementById("rec-resumo").textContent = ((pet && pet.nome) || ag.pet_nome) + " — " + textoServicosAg(ag);
    document.getElementById("rec-valor").value = formatarInputValor(total);
    var formRec = document.getElementById("form-receber");
    var areaConf = document.getElementById("rec-confirmado-area");
    if (formRec) {
      formRec.classList.remove("oculto");
    }
    if (areaConf) {
      areaConf.classList.add("oculto");
    }
    abrirModal("modal-receber");
  }

  function abrirModalFicha(ag) {
    var pet = buscarPet(ag.pet_id);
    var tutor = pet ? buscarTutor(pet.tutor_id) : null;
    var linhas = [
      (estado.nome_loja || "Fluxo Banho & Tosa").toUpperCase(),
      "FICHA DE ATENDIMENTO (RECIBO NÃO FISCAL)",
      "----------------------------------------",
      "Pet: " + ((pet && pet.nome) || ag.pet_nome),
      "Data/Hora: " + formatarDataBr(ag.data) + (ag.hora ? " às " + ag.hora : ""),
      "Serviços: " + textoServicosAg(ag)
    ];
    if (tutor && tutor.nome) {
      linhas.push("Tutor: " + tutor.nome);
    }
    if (tutor && tutor.telefone) {
      linhas.push("Telefone: " + tutor.telefone);
    }
    if (pet && pet.agressivo) {
      linhas.push("ALERTA: PET AGRESSIVO");
    }
    if (pet && (pet.tem_alergia || pet.alergias)) {
      linhas.push("ALERTA: ALERGIA " + (pet.alergias || ""));
    }
    if (ag.tipo_entrega && ag.tipo_entrega !== "balcao") {
      linhas.push("Entrega: " + (ROTULOS_ENTREGA[ag.tipo_entrega] || "Táxi Dog"));
      if (ag.endereco_entrega) {
        linhas.push("Endereço: " + ag.endereco_entrega);
      }
    }
    var total = (ag.valor_centavos || 0) + (ag.taxa_entrega_centavos || 0);
    if (total > 0) {
      linhas.push("Valor total: " + formatarBRL(total));
    }
    var chkFicha = resumoChecklistTexto(ag.checklist_entrada);
    if (chkFicha) {
      linhas.push("Checklist: " + chkFicha);
    }
    if (ag.observacoes) {
      linhas.push("Obs.: " + ag.observacoes);
    }
    document.getElementById("ficha-conteudo").textContent = linhas.join("\n");
    abrirModal("modal-ficha");
  }

  /* ------------------------------------------------------------------ Aba 2: Agenda (Dia / Semana / Mês / Ano) */
  function somarDiasIso(iso, delta) {
    var p = iso.split("-");
    var d = new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10) + delta);
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }

  function somarMesesIso(iso, deltaMes) {
    var p = iso.split("-");
    var d = new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1 + deltaMes, parseInt(p[2], 10));
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }

  function navegarAgenda(passo) {
    if (visaoAgenda === "dia") {
      dataAgenda = somarDiasIso(dataAgenda, passo);
    } else if (visaoAgenda === "semana") {
      dataAgenda = somarDiasIso(dataAgenda, passo * 7);
    } else if (visaoAgenda === "mes") {
      dataAgenda = somarMesesIso(dataAgenda, passo);
    } else {
      dataAgenda = somarMesesIso(dataAgenda, passo * 12);
    }
    renderizarAgenda();
  }

  function renderizarCheckboxesServicos() {
    var box = document.getElementById("ag-servicos-check");
    if (!box) {
      return;
    }
    limparNo(box);
    if (!estado.servicos.length) {
      box.appendChild(el("span", "texto-suave", "Cadastre serviços na aba Serviços ou digite no campo avulso abaixo."));
      return;
    }
    for (var i = 0; i < estado.servicos.length; i += 1) {
      var s = estado.servicos[i];
      var lbl = el("label", "check-linha");
      var inp = document.createElement("input");
      inp.type = "checkbox";
      inp.value = String(s.id);
      inp.dataset.nome = s.nome;
      inp.dataset.centavos = String(s.valor_centavos || 0);
      inp.addEventListener("change", recalcularValorAgendamento);
      lbl.appendChild(inp);
      lbl.appendChild(document.createTextNode(s.nome + " (" + formatarBRL(s.valor_centavos) + ")"));
      box.appendChild(lbl);
    }
  }

  function recalcularValorAgendamento() {
    var checks = document.querySelectorAll("#ag-servicos-check input[type='checkbox']:checked");
    var soma = 0;
    for (var i = 0; i < checks.length; i += 1) {
      soma += parseInt(checks[i].dataset.centavos || "0", 10) || 0;
    }
    document.getElementById("ag-valor").value = formatarInputValor(soma);
  }

  function construirCardAgenda(ag) {
    var pet = buscarPet(ag.pet_id);
    var tutor = pet ? buscarTutor(pet.tutor_id) : null;
    var stCls = /^[a-z_]{3,20}$/.test(String(ag.status || "")) ? String(ag.status) : "agendado";
    var card = el("article", "card-pet card-ag-status card-ag-" + stCls);
    var topo = el("div", "card-pet-topo");
    topo.appendChild(el("h4", "card-pet-nome", (ag.hora || "Sem hora") + " — " + ((pet && pet.nome) || ag.pet_nome)));
    topo.appendChild(el("span", "contador-pill pill-ag-" + stCls, ROTULOS_STATUS_AG[stCls] || ag.status));
    card.appendChild(topo);

    var meta = [];
    if (tutor && tutor.nome) {
      meta.push(tutor.nome);
    }
    meta.push(textoServicosAg(ag));
    if ((ag.valor_centavos || 0) > 0) {
      meta.push(formatarBRL(ag.valor_centavos));
    }
    card.appendChild(el("p", "card-pet-meta", meta.join(" · ")));

    var selos = el("div", "selos");
    if (pet && pet.agressivo) {
      selos.appendChild(el("span", "selo selo-agressivo", "AGRESSIVO"));
    }
    if (pet && (pet.tem_alergia || pet.alergias)) {
      selos.appendChild(el("span", "selo selo-alergia", "ALERGIA"));
    }
    if (ag.tipo_entrega && ag.tipo_entrega !== "balcao") {
      selos.appendChild(el("span", "selo selo-taxi", ROTULOS_ENTREGA[ag.tipo_entrega] || "TÁXI DOG"));
    }
    var pacAg = pet ? buscarPacoteAtivoPet(pet.id) : null;
    if (pacAg) {
      selos.appendChild(el("span", "selo selo-pacote", "Pacote: " + (pacAg.usados || 0) + "/" + pacAg.total_banhos + " usados"));
    }
    var chkAgTxt = resumoChecklistTexto(ag.checklist_entrada);
    if (chkAgTxt) {
      selos.appendChild(el("span", "selo selo-checklist", "Checklist: " + chkAgTxt));
    }
    if (selos.childNodes.length) {
      card.appendChild(selos);
    }

    var acoes = el("div", "acoes-card");
    if (!ag.na_sala_espera && ag.status === "agendado") {
      var btnChegou = el("button", "btn btn-primario btn-peq", "Chegou → Sala de Espera");
      btnChegou.type = "button";
      btnChegou.addEventListener("click", function () {
        if (!exigirAcessoOperacional()) {
          return;
        }
        ag.na_sala_espera = true;
        ag.chegou_ms = Date.now();
        ag.chegou_em = new Date().toISOString();
        ag.ordem_fila = (itensDaFila("agendado").length + 1) * 10;
        salvarEstado();
        renderizarFila();
        renderizarAgenda();
        mostrarToast(((pet && pet.nome) || ag.pet_nome) + " entrou na Sala de Espera!");
      });
      acoes.appendChild(btnChegou);
    }
    var btnCanc = el("button", "btn btn-perigo btn-peq", "Cancelar");
    btnCanc.type = "button";
    btnCanc.addEventListener("click", function () {
      if (!exigirAcessoOperacional()) {
        return;
      }
      ag.status = "cancelado";
      ag.na_sala_espera = false;
      salvarEstado();
      renderizarAgenda();
      renderizarFila();
    });
    acoes.appendChild(btnCanc);
    card.appendChild(acoes);
    return card;
  }

  function agendamentosAtivosPorData(iso) {
    return estado.agendamentos.filter(function (a) {
      return a.data === iso && a.status !== "cancelado";
    }).sort(function (a, b) {
      return String(a.hora || "").localeCompare(String(b.hora || ""));
    });
  }

  var ROTULOS_STATUS_AG = { agendado: "Agendado", em_atendimento: "Em atendimento", pronto: "Pronto", entregue: "Entregue", cancelado: "Cancelado" };

  /* v0.13.46: Agenda Semanal em 7 colunas (Seg–Dom) com mini-anel SVG de progresso por dia. */
  var DIAS_SEMANA_SEG = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
  var SVG_NS = "http://www.w3.org/2000/svg";

  function progressoDiaAgenda(itens) {
    var total = 0;
    var feitos = 0;
    for (var i = 0; i < itens.length; i += 1) {
      if (itens[i].status === "cancelado") {
        continue;
      }
      total += 1;
      if (itens[i].status === "pronto" || itens[i].status === "entregue") {
        feitos += 1;
      }
    }
    var pct = total > 0 ? Math.min(100, Math.floor((feitos * 100) / total)) : 0;
    var nivel = total === 0 ? "vazio" : (feitos >= total ? "completo" : (feitos > 0 ? "parcial" : "zero"));
    return {
      feitos: feitos,
      total: total,
      pct: pct,
      nivel: nivel,
      texto: total === 0 ? "0/0" : (feitos + "/" + total + " · " + pct + "%")
    };
  }

  function svgEl(tag, attrs) {
    var n = document.createElementNS(SVG_NS, tag);
    for (var k in attrs) {
      if (Object.prototype.hasOwnProperty.call(attrs, k)) {
        n.setAttribute(k, String(attrs[k]));
      }
    }
    return n;
  }

  function construirMiniAnel(prog) {
    var svg = svgEl("svg", { viewBox: "0 0 40 40", width: 40, height: 40, role: "img", "class": "mini-anel mini-anel-" + prog.nivel });
    svg.setAttribute("aria-label", prog.total ? (prog.feitos + " de " + prog.total + " prontos ou entregues (" + prog.pct + "%)") : "Nenhum atendimento neste dia");
    svg.appendChild(svgEl("circle", { "class": "mini-anel-trilha", cx: 20, cy: 20, r: 15, fill: "none", pathLength: 100 }));
    if (prog.pct > 0) {
      svg.appendChild(svgEl("circle", {
        "class": "mini-anel-seg", cx: 20, cy: 20, r: 15, fill: "none", pathLength: 100,
        "stroke-dasharray": prog.pct + " " + (100 - prog.pct), transform: "rotate(-90 20 20)"
      }));
    }
    return svg;
  }

  function atualizarAgendaAoVivo() {
    if (visaoAgenda === "semana" && document.getElementById("ag-visao-conteudo")) {
      renderizarAgenda();
    }
  }

  function renderizarAgenda() {
    var btns = document.querySelectorAll(".btn-visao[data-visao]");
    for (var i = 0; i < btns.length; i += 1) {
      btns[i].classList.toggle("ativo", btns[i].dataset.visao === visaoAgenda);
    }
    var lbl = document.getElementById("ag-periodo-label");
    var cont = document.getElementById("ag-visao-conteudo");
    if (!cont) {
      return;
    }
    limparNo(cont);
    var p = dataAgenda.split("-");
    var ano = parseInt(p[0], 10);
    var mes = parseInt(p[1], 10) - 1;

    if (visaoAgenda === "dia") {
      if (lbl) {
        lbl.textContent = formatarDataBr(dataAgenda);
      }
      var doDia = agendamentosAtivosPorData(dataAgenda);
      if (!doDia.length) {
        cont.appendChild(el("p", "vazio-estado", "Nenhum agendamento para " + formatarDataBr(dataAgenda) + "."));
      } else {
        for (var j = 0; j < doDia.length; j += 1) {
          cont.appendChild(construirCardAgenda(doDia[j]));
        }
      }
      return;
    }

    if (visaoAgenda === "semana") {
      var dRef = new Date(ano, mes, parseInt(p[2], 10));
      var seg = somarDiasIso(dataAgenda, -((dRef.getDay() + 6) % 7));
      var domSem = somarDiasIso(seg, 6);
      var hojeSem = hojeIso();
      if (lbl) {
        lbl.textContent = formatarDataBr(seg) + " a " + formatarDataBr(domSem);
      }
      var gradeSem = el("div", "semana-7");
      gradeSem.setAttribute("data-semana-7", "1");
      var colHoje = null;
      for (var d = 0; d < 7; d += 1) {
        var diaIso = somarDiasIso(seg, d);
        var itens = agendamentosAtivosPorData(diaIso);
        var prog = progressoDiaAgenda(itens);
        var col = el("section", "semana-col" + (diaIso === hojeSem ? " semana-col-hoje" : ""));
        col.setAttribute("data-dia", diaIso);
        col.setAttribute("aria-label", DIAS_SEMANA_SEG[d] + " " + formatarDataBr(diaIso).slice(0, 5));
        var cab = el("header", "semana-cab");
        cab.appendChild(construirMiniAnel(prog));
        var cabTxt = el("div", "semana-cab-texto");
        var linkDia = el("button", "semana-dia-btn", DIAS_SEMANA_SEG[d] + " " + formatarDataBr(diaIso).slice(0, 5));
        linkDia.type = "button";
        (function (alvoIso) {
          linkDia.addEventListener("click", function () {
            dataAgenda = alvoIso;
            visaoAgenda = "dia";
            renderizarAgenda();
          });
        })(diaIso);
        cabTxt.appendChild(linkDia);
        var pTxt = el("span", "semana-progresso", prog.texto);
        pTxt.setAttribute("data-progresso-dia", "1");
        cabTxt.appendChild(pTxt);
        cab.appendChild(cabTxt);
        col.appendChild(cab);
        if (!itens.length) {
          col.appendChild(el("p", "texto-suave semana-livre", "Livre"));
        } else {
          for (var k = 0; k < itens.length; k += 1) {
            col.appendChild(construirCardAgenda(itens[k]));
          }
        }
        if (diaIso === hojeSem) {
          colHoje = col;
        }
        gradeSem.appendChild(col);
      }
      cont.appendChild(gradeSem);
      if (colHoje && gradeSem.scrollWidth > gradeSem.clientWidth) {
        gradeSem.scrollLeft = Math.max(0, colHoje.offsetLeft - gradeSem.offsetLeft - 8);
      }
      return;
    }

    if (visaoAgenda === "mes") {
      if (lbl) {
        lbl.textContent = MESES_NOMES[mes] + " / " + ano;
      }
      var diasNoMes = new Date(ano, mes + 1, 0).getDate();
      var primeiroDiaSem = new Date(ano, mes, 1).getDay();
      var grade = el("div", "grade-mes");
      var hoje = hojeIso();
      for (var vaz = 0; vaz < primeiroDiaSem; vaz += 1) {
        grade.appendChild(el("div", ""));
      }
      for (var dia = 1; dia <= diasNoMes; dia += 1) {
        var iso = ano + "-" + pad2(mes + 1) + "-" + pad2(dia);
        var qtd = agendamentosAtivosPorData(iso).length;
        var cls = "celula-mes" + (iso === hoje ? " hoje" : "") + (qtd > 0 ? " tem-ag" : "");
        var cel = el("button", cls);
        cel.type = "button";
        cel.appendChild(el("span", "", String(dia)));
        if (qtd > 0) {
          cel.appendChild(el("span", "contador-pill", String(qtd)));
        }
        (function (alvoIso) {
          cel.addEventListener("click", function () {
            dataAgenda = alvoIso;
            visaoAgenda = "dia";
            renderizarAgenda();
          });
        })(iso);
        grade.appendChild(cel);
      }
      cont.appendChild(grade);
      return;
    }

    if (lbl) {
      lbl.textContent = "Ano " + ano;
    }
    var gradeAno = el("div", "grade-ano");
    for (var m = 0; m < 12; m += 1) {
      var pref = ano + "-" + pad2(m + 1) + "-";
      var totalMes = estado.agendamentos.filter(function (a) {
        return a.status !== "cancelado" && String(a.data || "").indexOf(pref) === 0;
      }).length;
      var cMes = el("button", "card-mes-ano");
      cMes.type = "button";
      cMes.appendChild(el("strong", "", MESES_NOMES[m]));
      cMes.appendChild(el("div", "texto-suave", totalMes + " atendimento(s)"));
      (function (mesIdx) {
        cMes.addEventListener("click", function () {
          dataAgenda = ano + "-" + pad2(mesIdx + 1) + "-01";
          visaoAgenda = "mes";
          renderizarAgenda();
        });
      })(m);
      gradeAno.appendChild(cMes);
    }
    cont.appendChild(gradeAno);
  }

  /* ------------------------------------------------------------------ Aba 3: Tutores & Pets */
  function renderizarTutoresPets() {
    var box = document.getElementById("lista-tutores-pets");
    if (!box) {
      return;
    }
    var sumidosTotal = 0;
    for (var s = 0; s < estado.pets.length; s += 1) {
      var dSum = diasDesdeUltimoAtendimento(estado.pets[s].id);
      if (dSum !== null && dSum > 20) {
        sumidosTotal += 1;
      }
    }
    var btnTodos = document.getElementById("btn-pets-filtro-todos");
    var btnSum = document.getElementById("btn-pets-filtro-sumidos");
    if (btnTodos) {
      btnTodos.classList.toggle("ativo", petsFiltro === "todos");
    }
    if (btnSum) {
      btnSum.classList.toggle("ativo", petsFiltro === "sumidos");
      btnSum.textContent = sumidosTotal > 0 ? ("Sumidos há mais de 20 dias · " + sumidosTotal) : "Sumidos há mais de 20 dias";
    }

    var termo = String((document.getElementById("busca-tutores") || {}).value || "").trim().toLowerCase();
    limparNo(box);
    var encontrados = 0;
    for (var i = 0; i < estado.pets.length; i += 1) {
      var pet = estado.pets[i];
      var tutor = buscarTutor(pet.tutor_id);
      var diasSem = diasDesdeUltimoAtendimento(pet.id);
      if (petsFiltro === "sumidos" && (diasSem === null || diasSem <= 20)) {
        continue;
      }
      var textoBusca = (pet.nome + " " + (pet.raca || "") + " " + (tutor ? tutor.nome + " " + tutor.telefone + " " + String(tutor.telefone || "").replace(/\D/g, "") + " " + (tutor.cep || "") : "")).toLowerCase();
      if (termo && textoBusca.indexOf(termo) === -1) {
        continue;
      }
      encontrados += 1;
      if (encontrados > limitePets) {
        continue;
      }
      var card = el("article", "card-pet");
      card.appendChild(el("h4", "card-pet-nome", pet.nome + (pet.raca ? (" (" + pet.raca + ")") : "")));
      var meta = [];
      if (tutor && tutor.nome) {
        meta.push("Tutor: " + tutor.nome);
      }
      if (tutor && tutor.telefone) {
        meta.push(mascararFone(tutor.telefone) || tutor.telefone);
      }
      if (tutor && tutor.cep) {
        meta.push("CEP " + tutor.cep);
      }
      if (tutor && tutor.endereco) {
        meta.push(tutor.endereco);
      }
      var histQtd = estado.agendamentos.filter(function (a) { return a.pet_id === pet.id; }).length;
      meta.push(histQtd + " atendimento(s)");
      card.appendChild(el("p", "card-pet-meta", meta.join(" · ")));

      var selos = el("div", "selos");
      var pacAtivo = buscarPacoteAtivoPet(pet.id);
      if (pacAtivo) {
        selos.appendChild(el("span", "selo selo-pacote", pacAtivo.nome + ": " + (pacAtivo.usados || 0) + "/" + pacAtivo.total_banhos + " usados"));
      }
      if (diasSem !== null && diasSem > 20) {
        selos.appendChild(el("span", "selo selo-sumido", "Há " + diasSem + " dias sem banho"));
      }
      if (pet.agressivo) {
        selos.appendChild(el("span", "selo selo-agressivo", "AGRESSIVO"));
      }
      if (pet.tem_alergia || pet.alergias) {
        selos.appendChild(el("span", "selo selo-alergia", pet.alergias ? ("ALERGIA: " + pet.alergias) : "ALERGIA"));
      }
      if (tutor && tutor.prefere_taxi_dog) {
        selos.appendChild(el("span", "selo selo-taxi", "PREFERE TÁXI DOG"));
      }
      if (selos.childNodes.length) {
        card.appendChild(selos);
      }

      var acoes = el("div", "acoes-card");
      (function (pAlvo, tAlvo, dAlvo) {
        var btnEd = el("button", "btn btn-claro btn-peq", "Editar");
        btnEd.type = "button";
        btnEd.addEventListener("click", function () {
          if (!exigirAcessoOperacional()) {
            return;
          }
          document.getElementById("pet-edit-id").value = String(pAlvo.id);
          document.getElementById("pet-nome").value = pAlvo.nome || "";
          document.getElementById("pet-especie").value = pAlvo.especie || "";
          document.getElementById("pet-raca").value = pAlvo.raca || "";
          document.getElementById("pet-porte").value = pAlvo.porte || "";
          document.getElementById("pet-tutor-nome").value = (tAlvo && tAlvo.nome) || "";
          document.getElementById("pet-tutor-tel").value = (tAlvo && tAlvo.telefone) || "";
          document.getElementById("pet-tutor-end").value = (tAlvo && tAlvo.endereco) || "";
          document.getElementById("pet-alergias").value = pAlvo.alergias || "";
          document.getElementById("pet-agressivo").checked = Boolean(pAlvo.agressivo);
          document.getElementById("pet-tem-alergia").checked = Boolean(pAlvo.tem_alergia || pAlvo.alergias);
          document.getElementById("pet-tutor-cep").value = (tAlvo && tAlvo.cep) || "";
          atualizarCampoAlergia();
          document.getElementById("pet-pref-taxi").checked = Boolean(tAlvo && tAlvo.prefere_taxi_dog);
          document.getElementById("pet-obs").value = pAlvo.observacoes || "";
          document.getElementById("btn-pet-cancelar").classList.remove("oculto");
          abrirFormNovo("cartao-pet");
          window.scrollTo(0, 0);
        });
        acoes.appendChild(btnEd);

        var btnAg = el("button", "btn btn-primario btn-peq", "Agendar");
        btnAg.type = "button";
        btnAg.addEventListener("click", function () { agendarPet(pAlvo.id); });
        acoes.appendChild(btnAg);

        var btnFila = el("button", "btn btn-claro btn-peq", "Sala de Espera");
        btnFila.type = "button";
        btnFila.addEventListener("click", function () { colocarPetNaFila(pAlvo.id); });
        acoes.appendChild(btnFila);

        var btnExc = el("button", "btn btn-perigo btn-peq", "Excluir");
        btnExc.type = "button";
        btnExc.addEventListener("click", function () { excluirPet(pAlvo.id); });
        acoes.appendChild(btnExc);

        var btnPac = el("button", "btn btn-claro btn-peq", "Pacote");
        btnPac.type = "button";
        btnPac.addEventListener("click", function () {
          abrirModalPacote(pAlvo.id);
        });
        acoes.appendChild(btnPac);

        if (dAlvo !== null && dAlvo > 20) {
          var nomeTut = (tAlvo && tAlvo.nome) ? tAlvo.nome : "tudo bem";
          var msgSum = "Oi " + nomeTut + ", faz " + dAlvo + " dias do último banho do(a) " + pAlvo.nome + " aqui no " + (estado.nome_loja || "Banho & Tosa") + "! Quer agendar um horário?";
          var btnChamar = el("a", "btn btn-whats btn-peq", "Chamar no WhatsApp");
          prepararLinkWhats(btnChamar, tAlvo && tAlvo.telefone, msgSum);
          acoes.appendChild(btnChamar);
        }
      })(pet, tutor, diasSem);
      card.appendChild(acoes);
      box.appendChild(card);
    }
    botaoCarregarMais(box, encontrados - limitePets, function () {
      limitePets += ITENS_POR_PAGINA;
      renderizarTutoresPets();
    });
    if (!encontrados) {
      box.appendChild(el("p", "vazio-estado", petsFiltro === "sumidos" ? "Nenhum pet sumido há mais de 20 dias." : "Nenhum pet cadastrado ainda."));
    }
  }

  /* ------------------------------------------------------------------ Aba 4: Meus Serviços & Preços */
  function renderizarServicos() {
    var box = document.getElementById("lista-servicos");
    if (!box) {
      return;
    }
    limparNo(box);
    if (!estado.servicos.length) {
      box.appendChild(el("p", "vazio-estado", "Nenhum serviço cadastrado. Crie os seus acima ou toque em Carregar exemplos."));
    } else {
      for (var i = 0; i < Math.min(estado.servicos.length, limiteServicos); i += 1) {
        var s = estado.servicos[i];
        var card = el("article", "card-pet");
        var topo = el("div", "card-pet-topo");
        topo.appendChild(el("h4", "card-pet-nome", s.nome));
        topo.appendChild(el("span", "contador-pill", formatarBRL(s.valor_centavos)));
        card.appendChild(topo);
        var meta = [];
        if (s.duracao_min) {
          meta.push(s.duracao_min + " min");
        }
        if (s.observacao) {
          meta.push(s.observacao);
        }
        if (meta.length) {
          card.appendChild(el("p", "card-pet-meta", meta.join(" · ")));
        }

        var acoes = el("div", "acoes-card");
        (function (srv) {
          var btnEd = el("button", "btn btn-claro btn-peq", "Editar");
          btnEd.type = "button";
          btnEd.addEventListener("click", function () {
            if (!exigirAcessoOperacional()) {
              return;
            }
            document.getElementById("srv-edit-id").value = String(srv.id);
            document.getElementById("srv-nome").value = srv.nome;
            document.getElementById("srv-valor").value = formatarInputValor(srv.valor_centavos);
            document.getElementById("srv-duracao").value = srv.duracao_min ? String(srv.duracao_min) : "";
            document.getElementById("srv-obs").value = srv.observacao || "";
            document.getElementById("btn-srv-cancelar").classList.remove("oculto");
          });
          var btnDel = el("button", "btn btn-perigo btn-peq", "Remover");
          btnDel.type = "button";
          btnDel.addEventListener("click", function () {
            if (!exigirAcessoOperacional()) {
              return;
            }
            estado.servicos = estado.servicos.filter(function (x) { return x.id !== srv.id; });
            salvarEstado();
            renderizarServicos();
            renderizarCheckboxesServicos();
          });
          acoes.appendChild(btnEd);
          acoes.appendChild(btnDel);
        })(s);
        card.appendChild(acoes);
        box.appendChild(card);
      }
      botaoCarregarMais(box, estado.servicos.length - limiteServicos, function () {
        limiteServicos += ITENS_POR_PAGINA;
        renderizarServicos();
      });
    }
    renderizarCheckboxesServicos();
  }

  /* ------------------------------------------------------------------ Aba 5: Avisos do Dia + .ics */
  function montarResumoDiaTexto(diaIso) {
    var alvo = diaIso || hojeIso();
    var lista = agendamentosAtivosPorData(alvo);
    var cab = "Agenda Banho & Tosa — " + (estado.nome_loja || "Meu Banho & Tosa") + " (" + formatarDataBr(alvo) + ")";
    if (!lista.length) {
      return cab + "\nNenhum atendimento agendado para este dia.";
    }
    var linhas = [cab, "Total: " + lista.length + " pet(s)", ""];
    for (var i = 0; i < lista.length; i += 1) {
      var ag = lista[i];
      var pet = buscarPet(ag.pet_id);
      var tutor = pet ? buscarTutor(pet.tutor_id) : null;
      var sinais = [];
      if (pet && pet.agressivo) {
        sinais.push("AGRESSIVO");
      }
      if (pet && (pet.tem_alergia || pet.alergias)) {
        sinais.push(pet.alergias ? ("ALERGIA: " + pet.alergias) : "ALERGIA");
      }
      if (ag.tipo_entrega && ag.tipo_entrega !== "balcao") {
        var ent = ROTULOS_ENTREGA[ag.tipo_entrega] || "Táxi Dog";
        if (ag.endereco_entrega) {
          ent += " (" + ag.endereco_entrega + ")";
        }
        sinais.push(ent);
      }
      var linha = "- " + (ag.hora || "Sem hora") + " | " + ((pet && pet.nome) || ag.pet_nome);
      if (tutor && tutor.nome) {
        linha += " (" + tutor.nome + ")";
      }
      linha += " — " + textoServicosAg(ag);
      if (sinais.length) {
        linha += " | " + sinais.join(" · ");
      }
      linhas.push(linha);
    }
    return linhas.join("\n");
  }

  /* ------------------------------------------------------------------ Aba 3: Caixa */
  function rotuloFormaCaixa(forma) {
    var f = String(forma || "pix").toLowerCase();
    if (f === "dinheiro") {
      return "Dinheiro";
    }
    if (f === "debito") {
      return "Cartão de Débito";
    }
    if (f === "credito") {
      return "Cartão de Crédito";
    }
    if (f === "cartao") {
      return "Cartão";
    }
    return "Pix";
  }

  function categoriaFormaCaixa(forma) {
    var f = String(forma || "pix").toLowerCase();
    if (f === "dinheiro") {
      return "dinheiro";
    }
    if (f === "cartao" || f === "debito" || f === "credito") {
      return "cartao";
    }
    return "pix";
  }

  function movimentosDoPeriodoCaixa() {
    var hoje = hojeIso();
    var mesAtual = hoje.slice(0, 7);
    var alvoData = caixaDataFiltro || hoje;
    var movs = Array.isArray(estado.caixa_movimentos) ? estado.caixa_movimentos : [];
    return movs.filter(function (m) {
      if (!m) {
        return false;
      }
      var d = String(m.data || "");
      if (caixaPeriodo === "mes") {
        return d.slice(0, 7) === mesAtual;
      }
      if (caixaPeriodo === "data") {
        return d === alvoData;
      }
      return d === hoje;
    });
  }

  function calcularTotaisCaixa(movs) {
    var t = { entradas: 0, saidas: 0, saldo: 0, pix: 0, dinheiro: 0, cartao: 0 };
    for (var i = 0; i < movs.length; i += 1) {
      var m = movs[i];
      if (!m || m.estornado) {
        continue;
      }
      var v = parseInt(m.valor_centavos, 10) || 0;
      if (m.tipo === "saida") {
        t.saidas += v;
      } else {
        t.entradas += v;
        var cat = categoriaFormaCaixa(m.forma);
        t[cat] += v;
      }
    }
    t.saldo = t.entradas - t.saidas;
    return t;
  }

  function turnoAbertoAtual() {
    var turnos = Array.isArray(estado.caixa_turnos) ? estado.caixa_turnos : [];
    for (var i = turnos.length - 1; i >= 0; i -= 1) {
      if (turnos[i] && !turnos[i].fechado_em) {
        return turnos[i];
      }
    }
    return null;
  }

  function calcularEsperadoDinheiroTurno(turno) {
    var esperado = parseInt(turno.troco_inicial_centavos || 0, 10) || 0;
    var abertoMs = parseInt(turno.aberto_ms || 0, 10) || 0;
    var movs = Array.isArray(estado.caixa_movimentos) ? estado.caixa_movimentos : [];
    for (var i = 0; i < movs.length; i += 1) {
      var m = movs[i];
      if (!m || m.estornado || categoriaFormaCaixa(m.forma) !== "dinheiro") {
        continue;
      }
      var mMs = parseInt(m.criado_ms || 0, 10) || 0;
      if (abertoMs && mMs && mMs < abertoMs) {
        continue;
      }
      if (!mMs && String(m.data || "") < String(turno.data_abertura || "")) {
        continue;
      }
      var v = parseInt(m.valor_centavos, 10) || 0;
      esperado += (m.tipo === "saida" ? -v : v);
    }
    return esperado;
  }

  function popularSelectPetsCaixa() {
    var sel = document.getElementById("mov-pet-id");
    if (!sel) {
      return;
    }
    var valorAtual = sel.value;
    limparNo(sel);
    var opt0 = document.createElement("option");
    opt0.value = "";
    opt0.textContent = "Nenhum (venda avulsa)";
    sel.appendChild(opt0);
    for (var i = 0; i < estado.pets.length; i += 1) {
      var p = estado.pets[i];
      var tut = buscarTutor(p.tutor_id);
      var opt = document.createElement("option");
      opt.value = String(p.id);
      opt.textContent = p.nome + (tut && tut.nome ? " (" + tut.nome + ")" : "");
      sel.appendChild(opt);
    }
    sel.value = valorAtual;
  }

  function abrirFormMovCaixa(tipo) {
    if (!exigirAcessoOperacional()) {
      return;
    }
    var form = document.getElementById("form-mov-caixa");
    var inpTipo = document.getElementById("mov-tipo");
    var titulo = document.getElementById("mov-titulo");
    var inpDesc = document.getElementById("mov-desc");
    var inpForma = document.getElementById("mov-forma");
    var petWrap = document.getElementById("mov-pet-wrap");
    var inpValor = document.getElementById("mov-valor");
    if (!form || !inpTipo) {
      return;
    }
    inpTipo.value = tipo === "saida" ? "saida" : "entrada";
    if (tipo === "saida") {
      if (titulo) {
        titulo.textContent = "Nova Saída / Despesa";
      }
      if (inpDesc) {
        inpDesc.placeholder = "Ex.: Shampoo, Combustível Táxi Dog, Sangria...";
      }
      if (inpForma) {
        inpForma.value = "dinheiro";
      }
      if (petWrap) {
        petWrap.classList.add("oculto");
      }
    } else {
      if (titulo) {
        titulo.textContent = "Nova Entrada / Venda avulsa";
      }
      if (inpDesc) {
        inpDesc.placeholder = "Ex.: Banho avulso, Lacinho, Perfume...";
      }
      if (inpForma) {
        inpForma.value = "pix";
      }
      if (petWrap) {
        petWrap.classList.remove("oculto");
      }
      popularSelectPetsCaixa();
    }
    if (inpDesc) {
      inpDesc.value = "";
    }
    if (inpValor) {
      inpValor.value = "0,00";
    }
    form.classList.remove("oculto");
    if (inpValor) {
      inpValor.focus();
    }
  }

  function estornarMovimentoCaixa(movId) {
    if (!exigirAcessoOperacional()) {
      return;
    }
    var movs = Array.isArray(estado.caixa_movimentos) ? estado.caixa_movimentos : [];
    var alvo = null;
    for (var i = 0; i < movs.length; i += 1) {
      if (movs[i].id === movId) {
        alvo = movs[i];
        break;
      }
    }
    if (!alvo || alvo.estornado) {
      return;
    }
    alvo.estornado = true;
    alvo.estornado_em = new Date().toISOString();
    if (alvo.agendamento_id) {
      for (var j = 0; j < estado.agendamentos.length; j += 1) {
        if (estado.agendamentos[j].id === alvo.agendamento_id) {
          estado.agendamentos[j].pago_caixa = false;
          break;
        }
      }
    }
    movConfirmandoEstornoId = null;
    salvarEstado();
    atualizarTopoCaixa();
    renderizarCaixa();
    mostrarToast("Lançamento estornado!");
  }

  function montarResumoCaixaTexto() {
    var movs = movimentosDoPeriodoCaixa();
    var tot = calcularTotaisCaixa(movs);
    var rotuloPeriodo = "Hoje (" + formatarDataBr(hojeIso()) + ")";
    if (caixaPeriodo === "mes") {
      rotuloPeriodo = "Este mês (" + hojeIso().slice(5, 7) + "/" + hojeIso().slice(0, 4) + ")";
    } else if (caixaPeriodo === "data") {
      rotuloPeriodo = "Data " + formatarDataBr(caixaDataFiltro || hojeIso());
    }
    var linhas = [
      (estado.nome_loja || "Meu Banho & Tosa") + " — Resumo do Caixa",
      "Período: " + rotuloPeriodo,
      "Total Entradas: " + formatarBRL(tot.entradas),
      "  Pix: " + formatarBRL(tot.pix) + " | Dinheiro: " + formatarBRL(tot.dinheiro) + " | Cartão: " + formatarBRL(tot.cartao),
      "Total Saídas: " + formatarBRL(tot.saidas),
      "Saldo Líquido: " + formatarBRLAssinado(tot.saldo)
    ];
    var ativos = movs.filter(function (m) { return m && !m.estornado; });
    if (ativos.length) {
      linhas.push("");
      linhas.push("Movimentos:");
      for (var i = 0; i < ativos.length; i += 1) {
        var m = ativos[i];
        var sinal = m.tipo === "saida" ? "-" : "+";
        linhas.push("- " + (m.hora || "00:00") + " " + sinal + formatarBRL(m.valor_centavos) + " (" + rotuloFormaCaixa(m.forma) + ") " + (m.descricao || ""));
      }
    }
    return linhas.join("\n");
  }

  function renderizarBlocoTurno() {
    var badge = document.getElementById("turno-status-badge");
    var abrirBox = document.getElementById("turno-abrir-box");
    var fecharBox = document.getElementById("turno-fechar-box");
    var infoAberto = document.getElementById("turno-info-aberto");
    var ultimoBox = document.getElementById("turno-ultimo-box");
    if (!badge || !abrirBox || !fecharBox) {
      return;
    }
    var aberto = turnoAbertoAtual();
    if (aberto) {
      var esperado = calcularEsperadoDinheiroTurno(aberto);
      badge.textContent = "Turno aberto (" + aberto.hora_abertura + ")";
      abrirBox.classList.add("oculto");
      fecharBox.classList.remove("oculto");
      if (infoAberto) {
        infoAberto.textContent = "Aberto às " + aberto.hora_abertura + " · Troco inicial: " + formatarBRL(aberto.troco_inicial_centavos) + " · Esperado em dinheiro: " + formatarBRLAssinado(esperado);
      }
    } else {
      badge.textContent = "Sem turno aberto";
      abrirBox.classList.remove("oculto");
      fecharBox.classList.add("oculto");
    }
    if (ultimoBox) {
      var turnos = Array.isArray(estado.caixa_turnos) ? estado.caixa_turnos : [];
      var ultimoFechado = null;
      for (var i = turnos.length - 1; i >= 0; i -= 1) {
        if (turnos[i] && turnos[i].fechado_em) {
          ultimoFechado = turnos[i];
          break;
        }
      }
      if (ultimoFechado) {
        ultimoBox.classList.remove("oculto");
        ultimoBox.textContent = "Último turno fechado (" + formatarDataBr(ultimoFechado.data_abertura) + " " + ultimoFechado.hora_abertura + "–" + ultimoFechado.hora_fechamento + "): Esperado " + formatarBRLAssinado(ultimoFechado.esperado_centavos) + " · Contado " + formatarBRL(ultimoFechado.contado_centavos) + " · Diferença " + formatarBRLAssinado(ultimoFechado.diferenca_centavos);
      } else {
        ultimoBox.classList.add("oculto");
      }
    }
  }

  function renderizarCaixa() {
    atualizarTopoCaixa();
    var btnsPeriodo = document.querySelectorAll("[data-caixa-periodo]");
    for (var p = 0; p < btnsPeriodo.length; p += 1) {
      btnsPeriodo[p].classList.toggle("ativo", btnsPeriodo[p].getAttribute("data-caixa-periodo") === caixaPeriodo);
    }
    var dataWrap = document.getElementById("caixa-data-wrap");
    var inpData = document.getElementById("caixa-filtro-data");
    if (dataWrap) {
      dataWrap.classList.toggle("oculto", caixaPeriodo !== "data");
    }
    if (inpData && !inpData.value) {
      inpData.value = caixaDataFiltro || hojeIso();
    }

    var movs = movimentosDoPeriodoCaixa();
    var tot = calcularTotaisCaixa(movs);
    var setTxt = function (id, txt) {
      var no = document.getElementById(id);
      if (no) {
        no.textContent = txt;
      }
    };
    setTxt("caixa-total-entradas", formatarBRL(tot.entradas));
    setTxt("caixa-total-saidas", formatarBRL(tot.saidas));
    setTxt("caixa-saldo-liquido", formatarBRLAssinado(tot.saldo));
    setTxt("caixa-forma-pix", formatarBRL(tot.pix));
    setTxt("caixa-forma-dinheiro", formatarBRL(tot.dinheiro));
    setTxt("caixa-forma-cartao", formatarBRL(tot.cartao));

    renderizarMetaCaixa();
    renderizarBlocoTurno();
    popularSelectPetsCaixa();

    atualizarBotoesEnvio();
    var titExtrato = document.getElementById("caixa-extrato-titulo");
    if (titExtrato) {
      titExtrato.textContent = caixaPeriodo === "mes" ? "Lançamentos do mês (" + movs.length + ")" : "Extrato do Período";
    }
    var lista = document.getElementById("lista-caixa-extrato");
    if (!lista) {
      return;
    }
    limparNo(lista);
    if (!movs.length) {
      lista.appendChild(el("p", "vazio-estado", "Nenhum movimento registrado neste período."));
      return;
    }
    var ordenados = movs.slice().sort(function (a, b) {
      var da = String(a.data || "") + " " + String(a.hora || "");
      var db = String(b.data || "") + " " + String(b.hora || "");
      if (db !== da) {
        return db > da ? 1 : -1;
      }
      return (b.id || 0) - (a.id || 0);
    });
    for (var i = 0; i < Math.min(ordenados.length, limiteExtrato); i += 1) {
      var m = ordenados[i];
      var item = el("div", "mov-item" + (m.estornado ? " mov-estornado" : ""));
      var cab = el("div", "mov-cab");
      var esq = el("div", "");
      var desc = el("strong", "mov-desc-txt", m.descricao || (m.tipo === "saida" ? "Saída / Despesa" : "Entrada avulsa"));
      esq.appendChild(desc);
      if (m.pet_nome) {
        esq.appendChild(el("div", "mov-meta", "Pet: " + m.pet_nome + (m.tutor_nome ? " (" + m.tutor_nome + ")" : "")));
      }
      var metaParts = [
        (caixaPeriodo !== "hoje" ? formatarDataBr(m.data) + " " : "") + (m.hora || "00:00"),
        rotuloFormaCaixa(m.forma),
        m.origem === "atendimento" ? "Sala de Espera" : (m.tipo === "saida" ? "Saída" : "Avulso")
      ];
      if (m.estornado) {
        metaParts.push("Estornado");
      }
      esq.appendChild(el("div", "mov-meta", metaParts.join(" · ")));
      cab.appendChild(esq);
      var sinal = m.tipo === "saida" ? "- " : "+ ";
      var valEl = el("span", m.tipo === "saida" ? "mov-valor-saida" : "mov-valor-entrada", sinal + formatarBRL(m.valor_centavos));
      cab.appendChild(valEl);
      item.appendChild(cab);

      if (!m.estornado) {
        var acoes = el("div", "mov-acoes");
        if (m.tipo !== "saida") {
          var petMov = m.pet_id ? buscarPet(m.pet_id) : null;
          var tutMov = petMov ? buscarTutor(petMov.tutor_id) : null;
          var btnRecMov = el("a", "btn btn-whats btn-peq", "Enviar recibo no WhatsApp");
          prepararLinkWhats(btnRecMov, tutMov && tutMov.telefone, montarReciboWhatsappTexto({
            data: m.data || hojeIso(),
            hora: m.hora || "00:00",
            pet_nome: m.pet_nome || (petMov && petMov.nome) || "",
            tutor_nome: m.tutor_nome || (tutMov && tutMov.nome) || "",
            servicos: m.descricao || "Atendimento Banho & Tosa",
            valor_centavos: m.valor_centavos || 0,
            forma: m.forma || "pix"
          }));
          acoes.appendChild(btnRecMov);
        }
        if (movConfirmandoEstornoId === m.id) {
          var btnConf = el("button", "btn btn-perigo btn-peq", "Confirmar estorno");
          btnConf.type = "button";
          (function (idAlvo) {
            btnConf.addEventListener("click", function () {
              estornarMovimentoCaixa(idAlvo);
            });
          })(m.id);
          var btnManter = el("button", "btn btn-claro btn-peq", "Manter");
          btnManter.type = "button";
          btnManter.addEventListener("click", function () {
            movConfirmandoEstornoId = null;
            renderizarCaixa();
          });
          acoes.appendChild(btnConf);
          acoes.appendChild(btnManter);
        } else {
          var btnEst = el("button", "btn btn-claro btn-peq", "Estornar / Cancelar");
          btnEst.type = "button";
          (function (idAlvo) {
            btnEst.addEventListener("click", function () {
              movConfirmandoEstornoId = idAlvo;
              renderizarCaixa();
            });
          })(m.id);
          acoes.appendChild(btnEst);
        }
        item.appendChild(acoes);
      }
      lista.appendChild(item);
    }
    botaoCarregarMais(lista, ordenados.length - limiteExtrato, function () {
      limiteExtrato += ITENS_POR_PAGINA;
      renderizarCaixa();
    });
  }

  function renderizarAvisos() {
    var box = document.getElementById("lista-horarios");
    var prev = document.getElementById("resumo-dia-preview");
    if (box) {
      limparNo(box);
      if (!estado.horarios_aviso.length) {
        box.appendChild(el("span", "texto-suave", "Nenhum horário configurado (opcional)."));
      } else {
        for (var i = 0; i < estado.horarios_aviso.length; i += 1) {
          var h = estado.horarios_aviso[i];
          var chip = el("span", "chip-horario");
          chip.appendChild(el("span", "", h));
          var btnRem = el("button", "", "×");
          btnRem.type = "button";
          btnRem.setAttribute("aria-label", "Remover horário " + h);
          (function (alvoH) {
            btnRem.addEventListener("click", function () {
              if (!exigirAcessoOperacional()) {
                return;
              }
              estado.horarios_aviso = estado.horarios_aviso.filter(function (x) { return x !== alvoH; });
              salvarEstado();
              renderizarAvisos();
            });
          })(h);
          chip.appendChild(btnRem);
          box.appendChild(chip);
        }
      }
    }
    if (prev) {
      prev.textContent = montarResumoDiaTexto(hojeIso());
    }
    var perm = document.getElementById("notif-status");
    if (perm) {
      var p = "Notification" in window ? window.Notification.permission : "";
      perm.textContent = "Notificações do navegador: " + (p === "granted" ? "Ativas" : p === "denied" ? "Bloqueadas" : p ? "Não ativadas" : "Não suportadas neste navegador");
    }
    atualizarBotoesEnvio();
    var inpWhats = document.getElementById("avisos-whatsapp-proprio");
    if (inpWhats && document.activeElement !== inpWhats) {
      inpWhats.value = mascararFone(estado.whatsapp_avisos);
    }
  }

  function checarSlotsAvisos() {
    if (!estado || !estado.horarios_aviso.length) {
      return;
    }
    var hoje = hojeIso();
    var agoraHHMM = horaAtualHHMM();
    var disparou = false;
    for (var i = 0; i < estado.horarios_aviso.length; i += 1) {
      var slot = estado.horarios_aviso[i];
      var chave = hoje + "|" + slot;
      if (slot <= agoraHHMM && !estado.avisos_disparados[chave]) {
        estado.avisos_disparados[chave] = true;
        disparou = true;
      }
    }
    if (disparou) {
      salvarEstado();
      atualizarBannerAlerta();
      if (situacaoLicenca().liberado && agendamentosAtivosPorData(hoje).length && "Notification" in window && window.Notification.permission === "granted") {
        try {
          new window.Notification("Agenda Banho & Tosa", { body: montarResumoDiaTexto(hoje).slice(0, 180) });
        } catch (_e) {
          /* ignora se navegador bloquear */
        }
      }
    }
  }

  function atualizarBannerAlerta() {
    var banner = document.getElementById("banner-alerta-dia");
    if (!banner || !estado) {
      return;
    }
    var hoje = hojeIso();
    var disparado = Object.keys(estado.avisos_disparados || {}).some(function (k) { return k.indexOf(hoje + "|") === 0; });
    var mostrar = disparado && estado.aviso_entendido_dia !== hoje && abaAtual !== "avisos" && agendamentosAtivosPorData(hoje).length > 0;
    banner.classList.toggle("oculto", !mostrar);
    if (mostrar) {
      document.getElementById("banner-alerta-texto").textContent = montarResumoDiaTexto(hoje);
    }
  }

  function exportarAvisosIcs() {
    if (!estado.horarios_aviso.length) {
      mostrarToast("Adicione pelo menos 1 horário de aviso antes de exportar.");
      return;
    }
    var hoje = hojeIso().replace(/-/g, "");
    var linhas = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Fluxo Banho e Tosa//Avisos//PT-BR"
    ];
    for (var i = 0; i < estado.horarios_aviso.length; i += 1) {
      var hhmm = estado.horarios_aviso[i].replace(":", "") + "00";
      linhas.push("BEGIN:VEVENT");
      linhas.push("UID:fluxo-bt-" + i + "-" + hoje + "@erpfluxo.com.br");
      linhas.push("DTSTART:" + hoje + "T" + hhmm);
      linhas.push("RRULE:FREQ=DAILY");
      linhas.push("SUMMARY:Avisos Banho & Tosa (" + (estado.nome_loja || "Loja") + ")");
      linhas.push("DESCRIPTION:Abra o aplicativo Fluxo Banho & Tosa para conferir os pets, alertas e Táxi Dog do dia.");
      linhas.push("BEGIN:VALARM");
      linhas.push("TRIGGER:PT0M");
      linhas.push("ACTION:DISPLAY");
      linhas.push("DESCRIPTION:Conferir Agenda Banho & Tosa");
      linhas.push("END:VALARM");
      linhas.push("END:VEVENT");
    }
    linhas.push("END:VCALENDAR");
    baixarArquivo("avisos-banho-tosa.ics", linhas.join("\r\n"), "text/calendar;charset=utf-8");
    mostrarToast("Arquivo de calendário gerado. Abra-o para criar o alarme no celular.");
  }

  /* ------------------------------------------------------------------ Ponte .json 100% compatível com ERP v0.13.31 */
  function gerarPayloadExportacaoV01331() {
    var servicosOut = estado.servicos.map(function (s) {
      return {
        nome: String(s.nome || ""),
        valor_padrao: centavosParaDecimalStr(s.valor_centavos || 0),
        duracao_min: parseInt(s.duracao_min || 60, 10) || 60,
        ativo: true,
        observacao: String(s.observacao || "")
      };
    });
    var tutoresOut = estado.tutores.map(function (t) {
      return {
        id: parseInt(t.id, 10),
        nome: String(t.nome || ""),
        telefone: String(t.telefone || ""),
        consentimento_lgpd: Boolean(t.consentimento_lgpd),
        cep: String(t.cep || ""),
        endereco: String(t.endereco || ""),
        numero: String(t.numero || ""),
        bairro: String(t.bairro || ""),
        referencia: String(t.referencia || ""),
        prefere_taxi_dog: Boolean(t.prefere_taxi_dog),
        observacoes: String(t.observacoes || "")
      };
    });
    var petsOut = estado.pets.map(function (p) {
      return {
        id: parseInt(p.id, 10),
        tutor_id: parseInt(p.tutor_id, 10),
        nome: String(p.nome || ""),
        especie: String(p.especie || "cao"),
        raca: String(p.raca || ""),
        porte: String(p.porte || "medio"),
        peso_kg: String(p.peso_kg || ""),
        agressivo: Boolean(p.agressivo),
        temperamento: String(p.temperamento || ""),
        tem_alergia: Boolean(p.tem_alergia),
        alergias: String(p.alergias || ""),
        cuidados_especiais: String(p.cuidados_especiais || ""),
        comportamento: String(p.comportamento || ""),
        observacoes: String(p.observacoes || "")
      };
    });
    var agsOut = estado.agendamentos.filter(function (a) { return buscarPet(a.pet_id); }).map(function (a) {
      var pet = buscarPet(a.pet_id);
      return {
        pet_id: parseInt(a.pet_id, 10),
        pet_nome: String((pet && pet.nome) || a.pet_nome || ""),
        servico: String(a.servico || "banho").slice(0, 24),
        servicos_json: Array.isArray(a.servicos_json) ? a.servicos_json : [],
        servico_avulso: String(a.servico_avulso || ""),
        profissional: String(a.profissional || ""),
        data: String(a.data || hojeIso()).slice(0, 10),
        hora: String(a.hora || "09:00").slice(0, 5),
        duracao_min: parseInt(a.duracao_min || 60, 10) || 60,
        valor: centavosParaDecimalStr(a.valor_centavos || 0),
        tipo_entrega: String(a.tipo_entrega || "balcao"),
        taxa_entrega: centavosParaDecimalStr(a.taxa_entrega_centavos || 0),
        endereco_entrega: String(a.endereco_entrega || ""),
        status: String(a.status || "agendado"),
        observacoes: String(a.observacoes || ""),
        ordem_fila: parseInt(a.ordem_fila || 0, 10) || 0,
        prioridade: Boolean(a.prioridade),
        chegou_em: String(a.chegou_em || (a.chegou_ms ? new Date(a.chegou_ms).toISOString() : "")),
        pronto_em: String(a.pronto_em || ""),
        pago_caixa: Boolean(a.pago_caixa),
        checklist_entrada: a.checklist_entrada || null,
        pacote_id: parseInt(a.pacote_id || 0, 10) || 0
      };
    });
    return {
      versao_formato: 1,
      versao_ponte: 2,
      origem: "fluxo_banho_tosa",
      exportado_em: new Date().toISOString(),
      servicos: servicosOut,
      tutores: tutoresOut,
      pets: petsOut,
      agendamentos: agsOut,
      horarios_aviso: estado.horarios_aviso.slice(),
      whatsapp_avisos: String(estado.whatsapp_avisos || ""),
      caixa_movimentos: Array.isArray(estado.caixa_movimentos) ? estado.caixa_movimentos.slice() : [],
      caixa_turnos: Array.isArray(estado.caixa_turnos) ? estado.caixa_turnos.slice() : [],
      pacotes_banho: Array.isArray(estado.pacotes_banho) ? estado.pacotes_banho.slice() : [],
      meta_diaria_centavos: parseInt(estado.meta_diaria_centavos || 0, 10) || 0
    };
  }

  function compartilharOuBaixarBackupJson(preferirShare) {
    var payload = gerarPayloadExportacaoV01331();
    var nomeArq = "fluxo-banho-tosa-" + hojeIso() + ".json";
    var conteudo = JSON.stringify(payload, null, 2);

    if (preferirShare && typeof window.File === "function" && navigator.share && navigator.canShare) {
      try {
        var arq = new window.File([conteudo], nomeArq, { type: "application/json" });
        if (navigator.canShare({ files: [arq] })) {
          navigator.share({
            files: [arq],
            title: "Backup Fluxo Banho & Tosa",
            text: "Cópia de segurança do aplicativo Fluxo Banho & Tosa"
          }).then(registrarBackupFeito).catch(function (err) {
            if (!err || err.name !== "AbortError") {
              baixarArquivo(nomeArq, conteudo, "application/json;charset=utf-8");
              registrarBackupFeito();
            }
          });
          return payload;
        }
      } catch (_e) {
        /* fallback download */
      }
    }
    baixarArquivo(nomeArq, conteudo, "application/json;charset=utf-8");
    registrarBackupFeito();
    return payload;
  }

  function registrarBackupFeito() {
    estado.ultimo_backup_ms = Date.now();
    salvarEstado();
    renderizarBannerBackupSemanal();
    renderizarUltimoBackup();
  }

  function renderizarUltimoBackup() {
    var no = document.getElementById("backup-ultimo");
    if (!no) {
      return;
    }
    var ms = parseInt(estado.ultimo_backup_ms || 0, 10) || 0;
    var d = new Date(ms);
    no.textContent = ms
      ? "Último backup: " + pad2(d.getDate()) + "/" + pad2(d.getMonth() + 1) + "/" + d.getFullYear() + " às " + pad2(d.getHours()) + ":" + pad2(d.getMinutes())
      : "Nenhum backup salvo ainda neste celular.";
  }

  function baixarArquivo(nome, conteudo, mime) {
    var blob = new window.Blob([conteudo], { type: mime });
    var url = window.URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = nome;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(function () {
      window.URL.revokeObjectURL(url);
    }, 1000);
  }

  function importarPayloadV01331(dados) {
    if (!exigirAcessoOperacional()) {
      throw new Error("Acesso em pausa.");
    }
    if (!dados || typeof dados !== "object") {
      throw new Error("Arquivo inválido.");
    }
    var resumo = { servicos: 0, tutores: 0, pets: 0, agendamentos: 0 };
    var mapaTutores = {};
    var mapaPets = {};

    (dados.servicos || []).forEach(function (s) {
      if (!s || !s.nome) {
        return;
      }
      var existe = estado.servicos.some(function (x) { return x.nome.toLowerCase() === String(s.nome).toLowerCase(); });
      if (!existe) {
        estado.servicos.push({
          id: novoId(),
          nome: String(s.nome).trim(),
          valor_centavos: parseCentavos(String(s.valor_padrao || "0")),
          duracao_min: parseInt(s.duracao_min || 60, 10) || 60,
          observacao: String(s.observacao || "")
        });
        resumo.servicos += 1;
      }
    });

    (dados.tutores || []).forEach(function (t) {
      if (!t) {
        return;
      }
      var nome = String(t.nome || "").trim();
      var achado = null;
      if (nome) {
        for (var i = 0; i < estado.tutores.length; i += 1) {
          if (estado.tutores[i].nome.toLowerCase() === nome.toLowerCase()) {
            achado = estado.tutores[i];
            break;
          }
        }
      }
      if (!achado) {
        achado = {
          id: novoId(),
          nome: nome || "Tutor",
          telefone: String(t.telefone || ""),
          consentimento_lgpd: Boolean(t.consentimento_lgpd),
          cep: String(t.cep || ""),
          endereco: String(t.endereco || ""),
          numero: String(t.numero || ""),
          bairro: String(t.bairro || ""),
          referencia: String(t.referencia || ""),
          prefere_taxi_dog: Boolean(t.prefere_taxi_dog),
          observacoes: String(t.observacoes || "")
        };
        estado.tutores.push(achado);
        resumo.tutores += 1;
      }
      mapaTutores[t.id] = achado.id;
    });

    (dados.pets || []).forEach(function (p) {
      if (!p || !p.nome) {
        return;
      }
      var tid = mapaTutores[p.tutor_id];
      if (!tid) {
        var novoT = { id: novoId(), nome: "Tutor de " + p.nome, telefone: "", consentimento_lgpd: false, cep: "", endereco: "", numero: "", bairro: "", referencia: "", prefere_taxi_dog: false, observacoes: "" };
        estado.tutores.push(novoT);
        tid = novoT.id;
        resumo.tutores += 1;
      }
      var achadoP = null;
      for (var i = 0; i < estado.pets.length; i += 1) {
        if (estado.pets[i].tutor_id === tid && estado.pets[i].nome.toLowerCase() === String(p.nome).toLowerCase()) {
          achadoP = estado.pets[i];
          break;
        }
      }
      if (!achadoP) {
        achadoP = {
          id: novoId(),
          tutor_id: tid,
          nome: String(p.nome).trim(),
          especie: String(p.especie || "cao"),
          raca: String(p.raca || ""),
          porte: String(p.porte || "medio"),
          peso_kg: String(p.peso_kg || ""),
          agressivo: Boolean(p.agressivo),
          temperamento: String(p.temperamento || ""),
          tem_alergia: Boolean(p.tem_alergia),
          alergias: String(p.alergias || ""),
          cuidados_especiais: String(p.cuidados_especiais || ""),
          comportamento: String(p.comportamento || ""),
          observacoes: String(p.observacoes || "")
        };
        estado.pets.push(achadoP);
        resumo.pets += 1;
      }
      mapaPets[p.id] = achadoP.id;
    });

    (dados.agendamentos || []).forEach(function (a) {
      if (!a) {
        return;
      }
      var pid = mapaPets[a.pet_id];
      var pNome = String(a.pet_nome || "").trim();
      if (!pid && pNome) {
        var criado = obterOuCriarTutorEPet({ pet_nome: pNome });
        pid = criado.pet.id;
      }
      if (!pid) {
        return;
      }
      var dataA = String(a.data || hojeIso()).slice(0, 10);
      var horaA = String(a.hora || "09:00").slice(0, 5);
      var dup = estado.agendamentos.some(function (x) {
        return x.pet_id === pid && x.data === dataA && x.hora === horaA && x.status !== "cancelado";
      });
      if (!dup) {
        estado.agendamentos.push({
          id: novoId(),
          pet_id: pid,
          pet_nome: pNome,
          servico: String(a.servico || "banho"),
          servicos_json: Array.isArray(a.servicos_json) ? a.servicos_json : [],
          servico_avulso: String(a.servico_avulso || ""),
          profissional: String(a.profissional || ""),
          data: dataA,
          hora: horaA,
          duracao_min: parseInt(a.duracao_min || 60, 10) || 60,
          valor_centavos: parseCentavos(String(a.valor || "0")),
          tipo_entrega: String(a.tipo_entrega || "balcao"),
          taxa_entrega_centavos: parseCentavos(String(a.taxa_entrega || "0")),
          endereco_entrega: String(a.endereco_entrega || ""),
          status: String(a.status || "agendado"),
          observacoes: String(a.observacoes || ""),
          na_sala_espera: false,
          ordem_fila: parseInt(a.ordem_fila || 0, 10) || 0,
          prioridade: Boolean(a.prioridade),
          chegou_em: String(a.chegou_em || ""),
          pronto_em: String(a.pronto_em || ""),
          pago_caixa: Boolean(a.pago_caixa),
          checklist_entrada: (a.checklist_entrada && typeof a.checklist_entrada === "object") ? a.checklist_entrada : null,
          pacote_id: parseInt(a.pacote_id || 0, 10) || 0
        });
        resumo.agendamentos += 1;
      }
    });

    if (Array.isArray(dados.pacotes_banho)) {
      if (!Array.isArray(estado.pacotes_banho)) {
        estado.pacotes_banho = [];
      }
      dados.pacotes_banho.forEach(function (pac) {
        if (!pac || typeof pac !== "object") {
          return;
        }
        var pidPac = mapaPets[pac.pet_id] || parseInt(pac.pet_id || 0, 10) || 0;
        var dupPac = estado.pacotes_banho.some(function (x) {
          return x.pet_id === pidPac && x.nome === pac.nome && x.criado_em === pac.criado_em;
        });
        if (!dupPac && pidPac) {
          estado.pacotes_banho.push({
            id: novoId(),
            pet_id: pidPac,
            nome: String(pac.nome || "Pacote de Banhos"),
            total_banhos: parseInt(pac.total_banhos || 4, 10) || 4,
            usados: parseInt(pac.usados || 0, 10) || 0,
            valor_centavos: parseInt(pac.valor_centavos || 0, 10) || 0,
            forma_pagamento: String(pac.forma_pagamento || "pix"),
            validade: String(pac.validade || ""),
            criado_em: String(pac.criado_em || hojeIso()),
            ativo: pac.ativo !== false
          });
        }
      });
    }
    if (typeof dados.meta_diaria_centavos === "number" && dados.meta_diaria_centavos > 0) {
      estado.meta_diaria_centavos = Math.floor(dados.meta_diaria_centavos);
    }

    if (Array.isArray(dados.horarios_aviso)) {
      dados.horarios_aviso.forEach(function (h) {
        if (/^([01]\d|2[0-3]):[0-5]\d$/.test(String(h)) && estado.horarios_aviso.indexOf(h) === -1) {
          estado.horarios_aviso.push(h);
        }
      });
      estado.horarios_aviso.sort();
    }
    if (typeof dados.whatsapp_avisos === "string" && dados.whatsapp_avisos.trim()) {
      estado.whatsapp_avisos = dados.whatsapp_avisos.replace(/\D/g, "");
    }
    if (Array.isArray(dados.caixa_movimentos)) {
      if (!Array.isArray(estado.caixa_movimentos)) {
        estado.caixa_movimentos = [];
      }
      dados.caixa_movimentos.forEach(function (m) {
        if (!m || typeof m !== "object") {
          return;
        }
        var dupMov = estado.caixa_movimentos.some(function (x) {
          return x.id === m.id && x.data === m.data && x.hora === m.hora && x.valor_centavos === m.valor_centavos;
        });
        if (!dupMov) {
          estado.caixa_movimentos.push(m);
        }
      });
    }
    if (Array.isArray(dados.caixa_turnos)) {
      if (!Array.isArray(estado.caixa_turnos)) {
        estado.caixa_turnos = [];
      }
      dados.caixa_turnos.forEach(function (t) {
        if (!t || typeof t !== "object") {
          return;
        }
        var dupTurno = estado.caixa_turnos.some(function (x) {
          return x.id === t.id && x.aberto_em === t.aberto_em;
        });
        if (!dupTurno) {
          estado.caixa_turnos.push(t);
        }
      });
    }
    salvarEstado();
    renderizarTudo();
    return resumo;
  }

  /* ------------------------------------------------------------------ Auto-Checkout PWA (Pix/Cartão + Polling 5s) */
  function setStatusCheckout(tipo, texto) {
    var box = document.getElementById("checkout-status-msg");
    if (!box) {
      return;
    }
    box.className = "aviso-status " + (tipo === "ok" ? "aviso-ok" : (tipo === "erro" ? "aviso-erro" : "aviso-info"));
    box.textContent = texto;
    box.classList.remove("oculto");
  }

  function pararPollingCheckout() {
    if (timerPolling) {
      window.clearInterval(timerPolling);
      timerPolling = null;
    }
  }

  function aplicarLicencaAtivada(d) {
    estado.licenca = {
      token_pwa: String(d.token_pwa || ""),
      oferta: String(d.oferta || "banho_tosa"),
      plano: String(d.plano || "basico"),
      ciclo: String(d.ciclo || "MENSAL"),
      valida_ate_utc: String(d.valida_ate_utc || ""),
      carencia_ate_utc: String(d.carencia_ate_utc || ""),
      renovacao_pendente: d.renovacao_pendente || null,
      revogada: false
    };
    if (d.servidor_agora_utc) {
      var srvMs = Date.parse(d.servidor_agora_utc);
      if (!isNaN(srvMs)) {
        estado.ultimo_agora_ms = srvMs;
      }
    } else {
      estado.ultimo_agora_ms = Math.max(parseInt(estado.ultimo_agora_ms || 0, 10) || 0, Date.now());
    }
    estado.relogio_recuado = false;
    estado.pedido_pendente = null;
    salvarEstado();
    pararPollingCheckout();
    renderizarFaixaLicenca();
    setStatusCheckout("ok", "Pagamento confirmado! Sua licença foi liberada automaticamente.");
    document.getElementById("checkout-pix-area").classList.add("oculto");
    mostrarToast("Assinatura liberada automaticamente!");
  }

  function consultarStatusPedidoPendente() {
    var ped = estado.pedido_pendente;
    if (!ped || !ped.pedido_id || !ped.pedido_token) {
      pararPollingCheckout();
      return;
    }
    if (!navigator.onLine) {
      setStatusCheckout("erro", "Sem internet agora. Seu pedido continua salvo — toque em Verificar pagamento quando reconectar.");
      return;
    }
    var url = API_BASE + "/public/v1/pwa/checkout/status?pedido_id=" + encodeURIComponent(ped.pedido_id);
    window.fetch(url, {
      method: "GET",
      headers: {
        "X-Fluxo-Pedido-Token": ped.pedido_token,
        "X-Fluxo-Dispositivo-Id": estado.dispositivo_id
      }
    }).then(function (r) {
      return r.json().then(function (j) { return { ok: r.ok, body: j }; });
    }).then(function (res) {
      if (!res.ok) {
        return;
      }
      if (res.body && res.body.pago && res.body.ativa && res.body.token_pwa) {
        aplicarLicencaAtivada(res.body);
      }
    }).catch(function () {
      /* erro momentâneo de rede: mantém o pedido e tenta no próximo ciclo */
    });
  }

  function iniciarPollingCheckout() {
    pararPollingCheckout();
    timerPolling = window.setInterval(consultarStatusPedidoPendente, 5000);
  }

  function exibirPedidoCheckout(res) {
    var area = document.getElementById("checkout-pix-area");
    var slot = document.getElementById("checkout-qr-slot");
    var inpPix = document.getElementById("checkout-pix-texto");
    var resumo = document.getElementById("checkout-valor-resumo");
    var linkCartao = document.getElementById("link-cartao-asaas");
    resumo.textContent = "Valor: " + (res.valor_final || formatarBRL(res.valor_final_centavos));
    limparNo(slot);
    if (res.pix_copia_cola) {
      inpPix.value = res.pix_copia_cola;
      if (window.FluxoQR && typeof window.FluxoQR.criarSvg === "function") {
        try {
          slot.appendChild(window.FluxoQR.criarSvg(res.pix_copia_cola, "QR Code Pix para pagamento"));
        } catch (_e) {
          /* mostra copia e cola normalmente */
        }
      }
    } else {
      inpPix.value = "";
    }
    if (res.link_pagamento_asaas && /^https:\/\/(www\.|sandbox\.)?asaas\.com\//.test(res.link_pagamento_asaas)) {
      linkCartao.href = res.link_pagamento_asaas;
      linkCartao.classList.remove("oculto");
    } else {
      linkCartao.removeAttribute("href");
      linkCartao.classList.add("oculto");
    }
    area.classList.remove("oculto");
    iniciarPollingCheckout();
  }

  /* ------------------------------------------------------------------ Modais & Navegação */
  function abrirModal(id) {
    var m = document.getElementById(id);
    if (m) {
      m.classList.remove("oculto");
    }
  }

  function fecharModal(id) {
    var m = document.getElementById(id);
    if (m) {
      m.classList.add("oculto");
    }
    if (id === "modal-assinar") {
      pararPollingCheckout();
    }
  }

  function trocarAba(nome) {
    abaAtual = nome;
    var abas = ["fila", "agenda", "caixa", "tutores", "servicos", "avisos"];
    for (var i = 0; i < abas.length; i += 1) {
      var sec = document.getElementById("aba-" + abas[i]);
      if (sec) {
        sec.classList.toggle("oculto", abas[i] !== nome);
      }
    }
    var btns = document.querySelectorAll(".nav-aba");
    for (var j = 0; j < btns.length; j += 1) {
      btns[j].classList.toggle("ativa", btns[j].dataset.aba === nome);
    }
    if (nome === "agenda") {
      renderizarAgenda();
    } else if (nome === "caixa") {
      renderizarCaixa();
    } else if (nome === "tutores") {
      renderizarTutoresPets();
    } else if (nome === "servicos") {
      renderizarServicos();
    } else if (nome === "avisos") {
      renderizarAvisos();
    } else {
      renderizarFila();
    }
    atualizarBannerAlerta();
    window.scrollTo(0, 0);
    var conteudo = document.querySelector(".conteudo-app");
    if (conteudo) {
      conteudo.scrollTop = 0;
    }
  }

  function renderizarTudo() {
    renderizarFaixaLicenca();
    renderizarBannerBackupSemanal();
    renderizarFila();
    renderizarServicos();
    renderizarAgenda();
    renderizarCaixa();
    renderizarTutoresPets();
    renderizarAvisos();
    popularSeletores();
    atualizarBannerAlerta();
    renderizarUltimoBackup();
    var inpLoja = document.getElementById("cfg-nome-loja");
    if (inpLoja) {
      inpLoja.value = estado.nome_loja || "";
    }
  }

  function ligarSelecaoAutomaticaZero() {
    var ids = ["enc-valor", "ag-valor", "ag-taxa", "srv-valor", "rec-valor", "mov-valor", "turno-troco-inicial", "turno-contado", "caixa-meta-diaria", "pac-valor"];
    for (var i = 0; i < ids.length; i += 1) {
      var inp = document.getElementById(ids[i]);
      if (!inp) {
        continue;
      }
      inp.addEventListener("focus", function () {
        var self = this;
        if (self.value === "0,00" || self.value === "0.00" || self.value === "0") {
          self.select();
          if (typeof self.setSelectionRange === "function") {
            self.setSelectionRange(0, self.value.length);
          }
        }
      });
    }
  }

  /* ------------------------------------------------------------------ Formulários recolhidos, seletores e ações */
  function alternarFormNovo(id, abrir) {
    var cartao = document.getElementById(id);
    var btn = document.querySelector('[data-abre="' + id + '"]');
    if (!cartao || !btn) {
      return;
    }
    cartao.classList.toggle("oculto", !abrir);
    btn.textContent = abrir ? "Fechar formulário" : btn.getAttribute("data-rotulo");
    btn.setAttribute("aria-expanded", abrir ? "true" : "false");
  }

  function abrirFormNovo(id) {
    popularSeletores();
    atualizarCamposAgenda();
    alternarFormNovo(id, true);
  }

  function fecharFormNovo(id) {
    alternarFormNovo(id, false);
  }

  function preencherSelect(id, primeira, itens) {
    var sel = document.getElementById(id);
    if (!sel) {
      return;
    }
    var atual = sel.value;
    limparNo(sel);
    [["", primeira]].concat(itens).forEach(function (par) {
      var opt = el("option", "", par[1]);
      opt.value = par[0];
      sel.appendChild(opt);
    });
    sel.value = atual;
    if (sel.selectedIndex < 0) {
      sel.value = "";
    }
  }

  function popularSeletores() {
    var pets = estado.pets.map(function (p) {
      var t = buscarTutor(p.tutor_id);
      return [String(p.id), p.nome + (t && t.nome ? " (" + t.nome + ")" : "")];
    });
    preencherSelect("enc-pet-sel", "Novo pet (digitar o nome abaixo)", pets);
    preencherSelect("ag-pet-sel", "Novo pet (digitar o nome abaixo)", pets);
    preencherSelect("enc-srv-sel", "Digitar à mão", estado.servicos.map(function (s) {
      return [String(s.id), s.nome + " (" + formatarBRL(s.valor_centavos) + ")"];
    }));
  }

  function preencherComPet(prefixo, petId) {
    var pet = buscarPet(petId);
    if (!pet) {
      return;
    }
    var tutor = buscarTutor(pet.tutor_id);
    document.getElementById(prefixo + "-pet").value = pet.nome;
    document.getElementById(prefixo + "-tutor").value = (tutor && tutor.nome) || "";
    document.getElementById(prefixo + "-tel").value = (tutor && tutor.telefone) || "";
    if (prefixo === "enc") {
      document.getElementById("enc-agressivo").checked = Boolean(pet.agressivo);
      document.getElementById("enc-alergia").checked = Boolean(pet.tem_alergia || pet.alergias);
    } else {
      document.getElementById("ag-end").value = (tutor && tutor.endereco) || "";
    }
    var alerta = document.getElementById(prefixo + "-pet-alerta");
    var avisos = [];
    if (pet.agressivo) {
      avisos.push("AGRESSIVO");
    }
    if (pet.tem_alergia || pet.alergias) {
      avisos.push("ALERGIA" + (pet.alergias ? ": " + pet.alergias : ""));
    }
    alerta.textContent = avisos.join(" · ");
    alerta.classList.toggle("oculto", !avisos.length);
    if (prefixo === "enc") {
      atualizarChipRepetirEncaixe();
    } else {
      atualizarChipRepetirAgenda();
    }
  }

  function atualizarCamposAgenda() {
    var comTaxi = document.getElementById("ag-entrega").value !== "balcao";
    var repete = document.getElementById("ag-rep").value !== "nenhuma";
    document.getElementById("ag-taxa-wrap").classList.toggle("oculto", !comTaxi);
    document.getElementById("ag-end-wrap").classList.toggle("oculto", !comTaxi);
    document.getElementById("ag-rep-qtd-wrap").classList.toggle("oculto", !repete);
  }

  function atualizarCampoAlergia() {
    document.getElementById("pet-alergias-wrap").classList.toggle("oculto", !document.getElementById("pet-tem-alergia").checked);
  }

  function agendarPet(petId) {
    if (!exigirAcessoOperacional()) {
      return;
    }
    trocarAba("agenda");
    document.getElementById("ag-data").value = dataAgenda;
    abrirFormNovo("cartao-agendamento");
    document.getElementById("ag-pet-sel").value = String(petId);
    preencherComPet("ag", petId);
  }

  function colocarPetNaFila(petId) {
    if (!exigirAcessoOperacional()) {
      return;
    }
    var pet = buscarPet(petId);
    if (!pet) {
      return;
    }
    var jaNaFila = estado.agendamentos.some(function (a) {
      return a.pet_id === petId && a.na_sala_espera && a.status !== "entregue" && a.status !== "cancelado";
    });
    if (jaNaFila) {
      mostrarToast(pet.nome + " já está na Sala de Espera.");
      return;
    }
    var agora = Date.now();
    estado.agendamentos.push({
      id: novoId(), pet_id: pet.id, pet_nome: pet.nome, servico: "banho", servicos_json: [], servico_avulso: "",
      profissional: "", data: hojeIso(), hora: horaAtualHHMM(), duracao_min: 60, valor_centavos: 0,
      tipo_entrega: "balcao", taxa_entrega_centavos: 0, endereco_entrega: "", status: "agendado", observacoes: "",
      na_sala_espera: true, ordem_fila: (itensDaFila("agendado").length + 1) * 10, prioridade: false,
      chegou_ms: agora, chegou_em: new Date(agora).toISOString(), pronto_em: "", pago_caixa: false,
      checklist_entrada: null, pacote_id: 0
    });
    salvarEstado();
    renderizarTudo();
    mostrarToast(pet.nome + " entrou na Sala de Espera!");
  }

  function excluirPet(petId) {
    if (!exigirAcessoOperacional()) {
      return;
    }
    var pet = buscarPet(petId);
    if (!pet || !window.confirm("Excluir a ficha de " + pet.nome + "? Os agendamentos em aberto e pacotes desse pet são cancelados. O que já entrou no Caixa continua registrado.")) {
      return;
    }
    estado.agendamentos.forEach(function (a) {
      if (a.pet_id === petId && a.status !== "entregue") {
        a.status = "cancelado";
        a.na_sala_espera = false;
      }
    });
    (estado.pacotes_banho || []).forEach(function (p) {
      if (p.pet_id === petId) {
        p.ativo = false;
      }
    });
    estado.pets = estado.pets.filter(function (p) { return p.id !== petId; });
    if (!estado.pets.some(function (p) { return p.tutor_id === pet.tutor_id; })) {
      estado.tutores = estado.tutores.filter(function (t) { return t.id !== pet.tutor_id; });
    }
    salvarEstado();
    renderizarTudo();
    mostrarToast("Ficha excluída.");
  }

  function botaoCarregarMais(box, restantes, aoTocar) {
    if (restantes <= 0) {
      return;
    }
    var btn = el("button", "btn btn-claro btn-mais", "Carregar mais (faltam " + restantes + ")");
    btn.type = "button";
    btn.addEventListener("click", aoTocar);
    box.appendChild(btn);
  }

  /* ------------------------------------------------------------------ Preços, rodapé e tema */
  function totalCicloCentavos(mensal, ciclo) {
    if (ciclo === "SEMESTRAL") {
      return Math.floor((mensal * 6 * 90 + 50) / 100);
    }
    return ciclo === "ANUAL" ? mensal * 10 : mensal;
  }

  function atualizarPrecoAssinatura() {
    var ciclo = document.getElementById("chk-ciclo").value;
    var precoBase = precosMensais.completo || 4999;
    var total = totalCicloCentavos(precoBase, ciclo);
    var texto = formatarBRL(total) + (ciclo === "SEMESTRAL" ? " a cada 6 meses" : ciclo === "ANUAL" ? " por ano" : "/mês");
    var detalhe = "Plano Único Completo";
    if (ciclo === "SEMESTRAL") {
      detalhe += " · 10% de desconto sobre 6 × " + formatarBRL(precoBase);
    } else if (ciclo === "ANUAL") {
      detalhe += " · 2 meses grátis (10 × " + formatarBRL(precoBase) + ")";
    }
    document.getElementById("chk-preco-valor").textContent = texto;
    document.getElementById("chk-preco-detalhe").textContent = detalhe + ". Cupom, se válido, é aplicado ao gerar o pagamento.";
    var avisoPro = document.getElementById("chk-aviso-pro");
    if (avisoPro) {
      avisoPro.classList.add("oculto");
    }
    var sel = document.getElementById("chk-plano");
    if (sel && sel.options && sel.options[0]) {
      sel.options[0].textContent = "Plano Único Completo — " + formatarBRL(precoBase) + "/mês";
    }
  }

  /* Mesmo catálogo ao vivo do /assinar/ (CORS só no domínio oficial); sem ele vale a tabela acima. */
  function carregarPrecosAoVivo() {
    var host = String(window.location.hostname || "").toLowerCase();
    if (host !== "erpfluxo.com.br" && host !== "www.erpfluxo.com.br") {
      return;
    }
    window.fetch(API_BASE + "/public/v1/catalogo", { method: "GET", cache: "no-store" }).then(function (r) {
      return r.ok ? r.json() : null;
    }).then(function (d) {
      var o = d && d.ofertas && d.ofertas.banho_tosa;
      var val = o ? (o.completo || o.basico) : 0;
      if (val > 0 && Math.floor(val) === val) {
        precosMensais = { completo: val };
        atualizarPrecoAssinatura();
      }
    }).catch(function () {});
  }

  function renderizarRodape() {
    var no = document.getElementById("rodape-plano");
    if (!no || !estado) {
      return;
    }
    var lic = estado.licenca;
    var texto = "Sem assinatura";
    if (lic && lic.token_pwa) {
      texto = "Plano Único Completo · válido até " + formatarDataBr(lic.valida_ate_utc);
    } else if (estado.teste && estado.teste.expira_utc) {
      texto = "Teste grátis · até " + formatarDataBr(estado.teste.expira_utc);
    }
    no.textContent = texto + " · versão " + VERSAO_APP;
  }

  function aplicarTema(tema) {
    var t = tema === "neutro" || tema === "escuro" ? tema : "claro";
    document.documentElement.setAttribute("data-tema", t);
    var sel = document.getElementById("sel-tema");
    if (sel) {
      sel.value = t;
    }
  }

  function ligarInterface() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-abre]"), function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-abre");
        if (!document.getElementById(id).classList.contains("oculto")) {
          fecharFormNovo(id);
          return;
        }
        if (!exigirAcessoOperacional()) {
          return;
        }
        if (id === "cartao-agendamento") {
          document.getElementById("ag-data").value = dataAgenda;
        }
        abrirFormNovo(id);
      });
    });
    ["enc", "ag"].forEach(function (prefixo) {
      document.getElementById(prefixo + "-pet-sel").addEventListener("change", function () {
        if (this.value) {
          preencherComPet(prefixo, parseInt(this.value, 10));
        } else {
          document.getElementById(prefixo + "-pet-alerta").classList.add("oculto");
        }
      });
    });
    document.getElementById("enc-srv-sel").addEventListener("change", function () {
      var id = parseInt(this.value || "0", 10);
      estado.servicos.forEach(function (s) {
        if (s.id === id) {
          document.getElementById("enc-servico").value = s.nome;
          document.getElementById("enc-valor").value = formatarInputValor(s.valor_centavos);
        }
      });
    });
    document.getElementById("ag-entrega").addEventListener("change", atualizarCamposAgenda);
    document.getElementById("ag-rep").addEventListener("change", atualizarCamposAgenda);
    document.getElementById("pet-tem-alergia").addEventListener("change", atualizarCampoAlergia);
    ["enc-tel", "ag-tel", "pet-tutor-tel", "avisos-whatsapp-proprio", "chk-whats", "bloq-whats"].forEach(function (id) {
      document.getElementById(id).addEventListener("input", function () { this.value = mascararFone(this.value); });
    });
    document.getElementById("pet-tutor-cep").addEventListener("input", function () {
      var d = this.value.replace(/\D/g, "").slice(0, 8);
      this.value = d.length > 5 ? d.slice(0, 5) + "-" + d.slice(5) : d;
    });
    document.addEventListener("click", function (ev) {
      var a = ev.target && ev.target.closest ? ev.target.closest("a[data-sem-numero]") : null;
      if (a) {
        ev.preventDefault();
        mostrarToast(a.getAttribute("data-sem-numero"));
      }
    });
    var parcSalvo = parceiroSalvo();
    if (parcSalvo) {
      ["bloq-parceiro", "chk-parceiro"].forEach(function (idCampo) {
        var campoP = document.getElementById(idCampo);
        if (campoP && !campoP.value) {
          campoP.value = parcSalvo;
        }
      });
    }
    document.getElementById("btn-bloqueio-ativar").addEventListener("click", function () {
      var bruto = document.getElementById("bloq-whats").value.trim();
      var numero = normalizarFone(bruto);
      if (bruto && !numero) {
        avisoAtivacao = "WhatsApp inválido. Use DDD + número ou deixe em branco.";
        renderizarFaixaLicenca();
        return;
      }
      var campoParc = document.getElementById("bloq-parceiro");
      var brutoParc = campoParc ? campoParc.value.replace(/\s+/g, "").trim() : "";
      var parceiro = normalizarParceiro(brutoParc);
      if (brutoParc && !parceiro) {
        avisoAtivacao = "O código de parceiro tem o formato PARC-XXXX. Confira ou deixe em branco.";
        renderizarFaixaLicenca();
        return;
      }
      avisoAtivacao = "Ativando...";
      renderizarFaixaLicenca();
      ancorarTeste(numero, function (erro) {
        avisoAtivacao = erro;
        if (!erro && numero) {
          estado.whatsapp_avisos = numero;
          salvarEstado();
        }
        renderizarTudo();
      }, parceiro);
    });
    document.getElementById("btn-bloqueio-validar").addEventListener("click", validarRelogio);
    document.getElementById("btn-bloqueio-assinar").addEventListener("click", function () {
      abrirModal("modal-assinar");
      if (estado.pedido_pendente) {
        exibirPedidoCheckout(estado.pedido_pendente);
      }
    });
    document.getElementById("btn-bloqueio-exportar").addEventListener("click", function () {
      compartilharOuBaixarBackupJson(false);
      mostrarToast("Backup exportado. Guarde o arquivo fora do celular.");
    });
    document.getElementById("chk-plano").addEventListener("change", atualizarPrecoAssinatura);
    document.getElementById("chk-ciclo").addEventListener("change", atualizarPrecoAssinatura);
    document.getElementById("sel-tema").addEventListener("change", function () {
      aplicarTema(this.value);
      try {
        window.localStorage.setItem(CHAVE_TEMA, this.value);
      } catch (_e) {
        /* preferência só desta sessão */
      }
    });
    var instalado = (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || Boolean(window.navigator.standalone);
    if (instalado) {
      document.getElementById("link-voltar-site").classList.add("oculto");
    }
    window.addEventListener("online", reancorarComWhatsapp);
    atualizarPrecoAssinatura();
    carregarPrecosAoVivo();
  }

  /* ------------------------------------------------------------------ Eventos e inicialização */
  function ligarEventos() {
    var navBtns = document.querySelectorAll(".nav-aba");
    for (var i = 0; i < navBtns.length; i += 1) {
      navBtns[i].addEventListener("click", function () {
        trocarAba(this.dataset.aba);
      });
    }
    var btnTopoCaixa = document.getElementById("topo-resumo-caixa");
    if (btnTopoCaixa) {
      btnTopoCaixa.addEventListener("click", function () {
        trocarAba("caixa");
      });
    }

    var fecharBtns = document.querySelectorAll("[data-fechar-modal]");
    for (var f = 0; f < fecharBtns.length; f += 1) {
      fecharBtns[f].addEventListener("click", function () {
        fecharModal(this.getAttribute("data-fechar-modal"));
      });
    }

    /* Instalação PWA */
    var btnInstalar = document.getElementById("btn-instalar-pwa");
    var jaStandalone = window.matchMedia && window.matchMedia("(display-mode: standalone)").matches || Boolean(window.navigator.standalone);
    if (jaStandalone && btnInstalar) {
      btnInstalar.classList.add("oculto");
    }
    window.addEventListener("beforeinstallprompt", function (ev) {
      ev.preventDefault();
      promptInstalacao = ev;
      if (btnInstalar) {
        btnInstalar.classList.remove("oculto");
      }
    });
    window.addEventListener("appinstalled", function () {
      promptInstalacao = null;
      if (btnInstalar) {
        btnInstalar.classList.add("oculto");
      }
      mostrarToast("Aplicativo instalado na tela inicial!");
    });
    if (btnInstalar) {
      btnInstalar.addEventListener("click", function () {
        if (promptInstalacao) {
          promptInstalacao.prompt();
          promptInstalacao.userChoice.catch(function () {});
          promptInstalacao = null;
        } else {
          abrirModal("modal-instalar");
        }
      });
    }

    document.getElementById("btn-abrir-backup").addEventListener("click", function () { abrirModal("modal-backup"); });
    document.getElementById("btn-assinar-agora").addEventListener("click", function () {
      if (estado && estado.relogio_recuado) {
        validarRelogio();
        return;
      }
      abrirModal("modal-assinar");
      if (estado.pedido_pendente) {
        exibirPedidoCheckout(estado.pedido_pendente);
      }
    });
    var btnRenov = document.getElementById("btn-renovacao-abrir");
    if (btnRenov) {
      btnRenov.addEventListener("click", function () { abrirModal("modal-assinar"); });
    }
    var btnBkpShare = document.getElementById("btn-backup-share");
    if (btnBkpShare) {
      btnBkpShare.addEventListener("click", function () {
        compartilharOuBaixarBackupJson(true);
        mostrarToast("Cópia de segurança gerada!");
      });
    }
    var btnBkpDepois = document.getElementById("btn-backup-depois");
    if (btnBkpDepois) {
      btnBkpDepois.addEventListener("click", function () {
        lembreteBackupDispensado = true;
        renderizarBannerBackupSemanal();
      });
    }
    var btnCompJson = document.getElementById("btn-compartilhar-json");
    if (btnCompJson) {
      btnCompJson.addEventListener("click", function () {
        compartilharOuBaixarBackupJson(true);
        var msg = document.getElementById("backup-msg");
        if (msg) {
          msg.className = "aviso-status aviso-ok";
          msg.textContent = "Cópia pronta para compartilhar ou guardar fora do celular.";
          msg.classList.remove("oculto");
        }
      });
    }

    var inpEncPet = document.getElementById("enc-pet");
    if (inpEncPet) {
      inpEncPet.addEventListener("input", atualizarChipRepetirEncaixe);
      inpEncPet.addEventListener("change", atualizarChipRepetirEncaixe);
    }
    var inpAgPet = document.getElementById("ag-pet");
    if (inpAgPet) {
      inpAgPet.addEventListener("input", atualizarChipRepetirAgenda);
      inpAgPet.addEventListener("change", atualizarChipRepetirAgenda);
    }

    /* Encaixe Rápido (só nome do pet é obrigatório) */
    document.getElementById("form-encaixe").addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (!exigirAcessoOperacional()) {
        return;
      }
      var nomePet = document.getElementById("enc-pet").value.trim();
      if (!nomePet) {
        mostrarToast("Digite pelo menos o nome do pet.");
        return;
      }
      var srvTxt = document.getElementById("enc-servico").value.trim();
      var criado = obterOuCriarTutorEPet({
        pet_nome: nomePet,
        tutor_nome: document.getElementById("enc-tutor").value.trim(),
        telefone: document.getElementById("enc-tel").value.trim(),
        agressivo: document.getElementById("enc-agressivo").checked,
        tem_alergia: document.getElementById("enc-alergia").checked,
        pet_id: parseInt(document.getElementById("enc-pet-sel").value || "0", 10)
      });
      var agoraMs = Date.now();
      var ag = {
        id: novoId(),
        pet_id: criado.pet.id,
        pet_nome: criado.pet.nome,
        servico: (srvTxt || "banho").slice(0, 24),
        servicos_json: srvTxt ? [{ nome: srvTxt }] : [],
        servico_avulso: srvTxt,
        profissional: String((document.getElementById("enc-profissional") || {}).value || "").trim(),
        data: hojeIso(),
        hora: horaAtualHHMM(),
        duracao_min: 60,
        valor_centavos: parseCentavos(document.getElementById("enc-valor").value),
        tipo_entrega: document.getElementById("enc-entrega").value || "balcao",
        taxa_entrega_centavos: 0,
        endereco_entrega: "",
        status: "agendado",
        observacoes: "",
        na_sala_espera: true,
        ordem_fila: (itensDaFila("agendado").length + 1) * 10,
        prioridade: false,
        chegou_ms: agoraMs,
        chegou_em: new Date(agoraMs).toISOString(),
        pronto_em: "",
        pago_caixa: false,
        checklist_entrada: lerChecklistForm("enc"),
        pacote_id: 0
      };
      estado.agendamentos.push(ag);
      salvarEstado();
      ev.target.reset();
      document.getElementById("enc-valor").value = "0,00";
      var wrapRepEnc = document.getElementById("enc-repetir-wrap");
      if (wrapRepEnc) {
        wrapRepEnc.classList.add("oculto");
      }
      fecharFormNovo("cartao-encaixe");
      renderizarTudo();
      mostrarToast(criado.pet.nome + " entrou na Sala de Espera!");
    });

    /* Agenda */
    var visBtns = document.querySelectorAll(".btn-visao[data-visao]");
    for (var v = 0; v < visBtns.length; v += 1) {
      visBtns[v].addEventListener("click", function () {
        visaoAgenda = this.dataset.visao;
        renderizarAgenda();
      });
    }
    document.getElementById("btn-ag-ant").addEventListener("click", function () { navegarAgenda(-1); });
    document.getElementById("btn-ag-hoje").addEventListener("click", function () { dataAgenda = hojeIso(); renderizarAgenda(); });
    document.getElementById("btn-ag-prox").addEventListener("click", function () { navegarAgenda(1); });

    document.getElementById("form-agendamento").addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (!exigirAcessoOperacional()) {
        return;
      }
      var nomePet = document.getElementById("ag-pet").value.trim();
      if (!nomePet) {
        mostrarToast("Digite pelo menos o nome do pet.");
        return;
      }
      var criado = obterOuCriarTutorEPet({
        pet_nome: nomePet,
        tutor_nome: document.getElementById("ag-tutor").value.trim(),
        telefone: document.getElementById("ag-tel").value.trim(),
        endereco: document.getElementById("ag-entrega").value === "balcao" ? "" : document.getElementById("ag-end").value.trim(),
        pet_id: parseInt(document.getElementById("ag-pet-sel").value || "0", 10)
      });
      var checks = document.querySelectorAll("#ag-servicos-check input[type='checkbox']:checked");
      var srvs = [];
      for (var c = 0; c < checks.length; c += 1) {
        srvs.push({ nome: checks[c].dataset.nome, valor_centavos: parseInt(checks[c].dataset.centavos || "0", 10) || 0 });
      }
      var dataBase = document.getElementById("ag-data").value || hojeIso();
      var horaBase = document.getElementById("ag-hora").value || "";
      var rep = document.getElementById("ag-rep").value || "nenhuma";
      var qtdRep = rep === "nenhuma" ? 1 : Math.max(2, Math.min(12, parseInt(document.getElementById("ag-rep-qtd").value, 10) || 4));
      var avulso = document.getElementById("ag-avulso").value.trim();
      var valorC = parseCentavos(document.getElementById("ag-valor").value);
      var tipoEnt = document.getElementById("ag-entrega").value || "balcao";
      var taxaC = tipoEnt === "balcao" ? 0 : parseCentavos(document.getElementById("ag-taxa").value);
      var endEnt = tipoEnt === "balcao" ? "" : document.getElementById("ag-end").value.trim();
      var obs = document.getElementById("ag-obs").value.trim();
      var profAg = String((document.getElementById("ag-profissional") || {}).value || "").trim();
      var chkAg = lerChecklistForm("ag");

      for (var r = 0; r < qtdRep; r += 1) {
        var dAlvo = dataBase;
        if (r > 0) {
          dAlvo = rep === "semanal" ? somarDiasIso(dataBase, r * 7) : (rep === "quinzenal" ? somarDiasIso(dataBase, r * 14) : somarMesesIso(dataBase, r));
        }
        estado.agendamentos.push({
          id: novoId(),
          pet_id: criado.pet.id,
          pet_nome: criado.pet.nome,
          servico: (srvs[0] ? srvs[0].nome : (avulso || "banho")).slice(0, 24),
          servicos_json: srvs.slice(),
          servico_avulso: avulso,
          profissional: profAg,
          data: dAlvo,
          hora: horaBase,
          duracao_min: 60,
          valor_centavos: valorC,
          tipo_entrega: tipoEnt,
          taxa_entrega_centavos: taxaC,
          endereco_entrega: endEnt,
          status: "agendado",
          observacoes: obs,
          na_sala_espera: false,
          ordem_fila: 0,
          prioridade: false,
          chegou_em: "",
          pronto_em: "",
          pago_caixa: false,
          checklist_entrada: chkAg ? Object.assign({}, chkAg) : null,
          pacote_id: 0
        });
      }
      salvarEstado();
      ev.target.reset();
      document.getElementById("ag-data").value = dataAgenda;
      document.getElementById("ag-valor").value = "0,00";
      document.getElementById("ag-taxa").value = "0,00";
      var wrapRepAg = document.getElementById("ag-repetir-wrap");
      if (wrapRepAg) {
        wrapRepAg.classList.add("oculto");
      }
      atualizarCamposAgenda();
      fecharFormNovo("cartao-agendamento");
      renderizarTudo();
      mostrarToast(qtdRep > 1 ? (qtdRep + " agendamentos salvos!") : "Agendamento salvo!");
    });

    /* Tutores & Pets */
    document.getElementById("form-pet").addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (!exigirAcessoOperacional()) {
        return;
      }
      var nomePet = document.getElementById("pet-nome").value.trim();
      if (!nomePet) {
        mostrarToast("Digite pelo menos o nome do pet.");
        return;
      }
      var editId = parseInt(document.getElementById("pet-edit-id").value || "0", 10);
      var tNome = document.getElementById("pet-tutor-nome").value.trim();
      var tTel = document.getElementById("pet-tutor-tel").value.trim();
      var tEnd = document.getElementById("pet-tutor-end").value.trim();
      var tCep = document.getElementById("pet-tutor-cep").value.trim();
      var temAlergia = document.getElementById("pet-tem-alergia").checked;
      var alergias = temAlergia ? document.getElementById("pet-alergias").value.trim() : "";
      var prefTaxi = document.getElementById("pet-pref-taxi").checked;

      if (editId) {
        var petEd = buscarPet(editId);
        if (petEd) {
          petEd.nome = nomePet;
          petEd.especie = document.getElementById("pet-especie").value;
          petEd.raca = document.getElementById("pet-raca").value.trim();
          petEd.porte = document.getElementById("pet-porte").value;
          petEd.agressivo = document.getElementById("pet-agressivo").checked;
          petEd.tem_alergia = temAlergia;
          petEd.alergias = alergias;
          petEd.observacoes = document.getElementById("pet-obs").value.trim();
          var tEd = buscarTutor(petEd.tutor_id);
          if (tEd) {
            if (tNome) { tEd.nome = tNome; }
            tEd.telefone = tTel;
            tEd.endereco = tEnd;
            tEd.cep = tCep;
            tEd.prefere_taxi_dog = prefTaxi;
          }
        }
      } else {
        obterOuCriarTutorEPet({
          pet_nome: nomePet,
          especie: document.getElementById("pet-especie").value,
          raca: document.getElementById("pet-raca").value.trim(),
          porte: document.getElementById("pet-porte").value,
          tutor_nome: tNome,
          telefone: tTel,
          endereco: tEnd,
          prefere_taxi_dog: prefTaxi,
          agressivo: document.getElementById("pet-agressivo").checked,
          tem_alergia: temAlergia,
          alergias: alergias,
          cep: tCep,
          observacoes: document.getElementById("pet-obs").value.trim()
        });
      }
      salvarEstado();
      ev.target.reset();
      document.getElementById("pet-edit-id").value = "";
      document.getElementById("btn-pet-cancelar").classList.add("oculto");
      atualizarCampoAlergia();
      fecharFormNovo("cartao-pet");
      renderizarTudo();
      mostrarToast("Ficha do pet salva!");
    });
    document.getElementById("btn-pet-cancelar").addEventListener("click", function () {
      document.getElementById("form-pet").reset();
      document.getElementById("pet-edit-id").value = "";
      this.classList.add("oculto");
      atualizarCampoAlergia();
      fecharFormNovo("cartao-pet");
    });
    document.getElementById("busca-tutores").addEventListener("input", function () {
      limitePets = ITENS_POR_PAGINA;
      renderizarTutoresPets();
    });
    var btnsPetsFiltro = document.querySelectorAll("[data-pets-filtro]");
    for (var pf = 0; pf < btnsPetsFiltro.length; pf += 1) {
      btnsPetsFiltro[pf].addEventListener("click", function () {
        petsFiltro = this.getAttribute("data-pets-filtro") || "todos";
        limitePets = ITENS_POR_PAGINA;
        renderizarTutoresPets();
      });
    }
    var btnAbrirPacRapido = document.getElementById("btn-abrir-pacote-rapido");
    if (btnAbrirPacRapido) {
      btnAbrirPacRapido.addEventListener("click", function () {
        abrirModalPacote(0);
      });
    }
    var formPacote = document.getElementById("form-pacote");
    if (formPacote) {
      formPacote.addEventListener("submit", function (ev) {
        ev.preventDefault();
        if (!exigirAcessoOperacional()) {
          return;
        }
        var petId = parseInt(document.getElementById("pac-pet-id").value || "0", 10);
        var petObj = buscarPet(petId);
        if (!petObj) {
          mostrarToast("Escolha um pet para o pacote.");
          return;
        }
        var nomePac = document.getElementById("pac-nome").value.trim() || "Pacote de Banhos";
        var qtdPac = Math.max(2, Math.min(24, parseInt(document.getElementById("pac-qtd").value || "4", 10) || 4));
        var valPacC = parseCentavos(document.getElementById("pac-valor").value);
        var formaPac = document.getElementById("pac-forma").value || "pix";
        var valData = document.getElementById("pac-validade").value || "";
        var lancarCaixa = Boolean(document.getElementById("pac-lancar-caixa").checked);

        if (!Array.isArray(estado.pacotes_banho)) {
          estado.pacotes_banho = [];
        }
        var novoPac = {
          id: novoId(),
          pet_id: petObj.id,
          nome: nomePac,
          total_banhos: qtdPac,
          usados: 0,
          valor_centavos: valPacC,
          forma_pagamento: formaPac,
          validade: valData,
          criado_em: hojeIso(),
          ativo: true
        };
        estado.pacotes_banho.push(novoPac);
        if (lancarCaixa && valPacC > 0) {
          var tutPac = buscarTutor(petObj.tutor_id);
          estado.caixa_movimentos.push({
            id: novoId(),
            agendamento_id: 0,
            data: hojeIso(),
            hora: horaAtualHHMM(),
            criado_ms: Date.now(),
            tipo: "entrada",
            origem: "pacote",
            descricao: nomePac + " (" + petObj.nome + ")",
            pet_id: petObj.id,
            pet_nome: petObj.nome,
            tutor_nome: tutPac ? tutPac.nome : "",
            forma: formaPac,
            valor_centavos: valPacC,
            estornado: false,
            estornado_em: ""
          });
        }
        salvarEstado();
        fecharModal("modal-pacote");
        renderizarTudo();
        mostrarToast("Pacote salvo para " + petObj.nome + "!");
      });
    }
    var formChkModal = document.getElementById("form-checklist-modal");
    if (formChkModal) {
      formChkModal.addEventListener("submit", function (ev) {
        ev.preventDefault();
        if (!exigirAcessoOperacional()) {
          return;
        }
        var agId = parseInt(document.getElementById("chk-modal-ag-id").value || "0", 10);
        var ag = null;
        for (var i = 0; i < estado.agendamentos.length; i += 1) {
          if (estado.agendamentos[i].id === agId) {
            ag = estado.agendamentos[i];
            break;
          }
        }
        if (!ag) {
          fecharModal("modal-checklist");
          return;
        }
        var nos = Boolean(document.getElementById("chk-modal-nos").checked);
        var pulgas = Boolean(document.getElementById("chk-modal-pulgas").checked);
        var ferida = Boolean(document.getElementById("chk-modal-ferida").checked);
        var pertences = Boolean(document.getElementById("chk-modal-pertences").checked);
        var obs = String(document.getElementById("chk-modal-obs").value || "").trim();
        ag.checklist_entrada = (nos || pulgas || ferida || pertences || obs)
          ? { nos: nos, pulgas: pulgas, ferida: ferida, pertences: pertences, obs: obs }
          : null;
        salvarEstado();
        renderizarFila();
        renderizarAgenda();
        var pet = buscarPet(ag.pet_id);
        var tutor = pet ? buscarTutor(pet.tutor_id) : null;
        var btnW = document.getElementById("btn-chk-whats");
        if (btnW) {
          var txt = "Olá! Checklist de entrada do(a) " + ((pet && pet.nome) || ag.pet_nome || "Pet") + " no " + (estado.nome_loja || "Banho & Tosa") + ": " + (resumoChecklistTexto(ag.checklist_entrada) || "Sem observações especiais.");
          prepararLinkWhats(btnW, tutor && tutor.telefone, txt);
        }
        mostrarToast("Checklist salvo!");
      });
    }

    /* Serviços & Preços */
    document.getElementById("form-servico").addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (!exigirAcessoOperacional()) {
        return;
      }
      var nome = document.getElementById("srv-nome").value.trim();
      if (!nome) {
        mostrarToast("Digite o nome do serviço.");
        return;
      }
      var editId = parseInt(document.getElementById("srv-edit-id").value || "0", 10);
      var valorC = parseCentavos(document.getElementById("srv-valor").value);
      if (valorC <= 0) {
        mostrarToast("Informe o preço: precisa ser maior que R$ 0,00.");
        return;
      }
      var dur = parseInt(document.getElementById("srv-duracao").value, 10) || 0;
      var obs = document.getElementById("srv-obs").value.trim();
      if (editId) {
        for (var i = 0; i < estado.servicos.length; i += 1) {
          if (estado.servicos[i].id === editId) {
            estado.servicos[i].nome = nome;
            estado.servicos[i].valor_centavos = valorC;
            estado.servicos[i].duracao_min = dur;
            estado.servicos[i].observacao = obs;
          }
        }
      } else {
        estado.servicos.push({ id: novoId(), nome: nome, valor_centavos: valorC, duracao_min: dur, observacao: obs });
      }
      salvarEstado();
      ev.target.reset();
      document.getElementById("srv-edit-id").value = "";
      document.getElementById("btn-srv-cancelar").classList.add("oculto");
      renderizarServicos();
      mostrarToast("Serviço salvo!");
    });
    document.getElementById("btn-srv-cancelar").addEventListener("click", function () {
      document.getElementById("form-servico").reset();
      document.getElementById("srv-edit-id").value = "";
      this.classList.add("oculto");
    });
    document.getElementById("btn-srv-exemplos").addEventListener("click", function () {
      if (!exigirAcessoOperacional()) {
        return;
      }
      var exemplos = [
        { nome: "Banho Porte Pequeno", valor_centavos: 5500, duracao_min: 50, observacao: "Banho e secagem" },
        { nome: "Banho + Tosa Higiênica", valor_centavos: 7500, duracao_min: 70, observacao: "" },
        { nome: "Banho + Tosa Completa", valor_centavos: 9500, duracao_min: 90, observacao: "" },
        { nome: "Hidratação de Pelos", valor_centavos: 3500, duracao_min: 30, observacao: "" }
      ];
      var adicionados = 0;
      for (var i = 0; i < exemplos.length; i += 1) {
        var ex = exemplos[i];
        var ja = estado.servicos.some(function (s) { return s.nome.toLowerCase() === ex.nome.toLowerCase(); });
        if (!ja) {
          estado.servicos.push({ id: novoId(), nome: ex.nome, valor_centavos: ex.valor_centavos, duracao_min: ex.duracao_min, observacao: ex.observacao });
          adicionados += 1;
        }
      }
      salvarEstado();
      renderizarServicos();
      mostrarToast(adicionados ? (adicionados + " exemplos carregados!") : "Os exemplos já estão na sua lista.");
    });

    /* Avisos do Dia */
    document.getElementById("btn-add-horario").addEventListener("click", function () {
      if (!exigirAcessoOperacional()) {
        return;
      }
      var h = String(document.getElementById("novo-horario-aviso").value || "").trim();
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(h)) {
        mostrarToast("Escolha um horário válido (HH:MM).");
        return;
      }
      if (estado.horarios_aviso.indexOf(h) === -1) {
        estado.horarios_aviso.push(h);
        estado.horarios_aviso.sort();
        salvarEstado();
        renderizarAvisos();
        mostrarToast("Horário " + h + " adicionado!");
      }
    });
    document.getElementById("btn-pedir-notif").addEventListener("click", function () {
      if (!("Notification" in window)) {
        mostrarToast("Este navegador não suporta notificações. Use o Calendário/Alarme do celular.");
        return;
      }
      window.Notification.requestPermission().then(function (perm) {
        mostrarToast(perm === "granted" ? "Notificações ativadas!" : "Permissão não concedida. Use o Calendário/Alarme do celular.");
        renderizarAvisos();
      });
    });
    document.getElementById("btn-exportar-ics").addEventListener("click", exportarAvisosIcs);
    var salvarWhatsProprio = function (mostrarFeedback) {
      var inp = document.getElementById("avisos-whatsapp-proprio");
      if (!inp) {
        return;
      }
      if (!exigirAcessoOperacional()) {
        return;
      }
      var limpo = normalizarFone(inp.value);
      if (!limpo && String(inp.value || "").trim()) {
        mostrarToast("WhatsApp inválido. Use DDD + número.");
        return;
      }
      estado.whatsapp_avisos = limpo;
      inp.value = mascararFone(limpo);
      salvarEstado();
      reancorarComWhatsapp();
      if (mostrarFeedback) {
        mostrarToast(limpo ? "WhatsApp para avisos salvo!" : "WhatsApp removido. Salve um número para enviar.");
      }
    };
    document.getElementById("btn-salvar-whats-avisos").addEventListener("click", function () {
      salvarWhatsProprio(true);
    });
    document.getElementById("avisos-whatsapp-proprio").addEventListener("change", function () {
      salvarWhatsProprio(false);
    });
    document.getElementById("btn-whats-lista-dia").addEventListener("click", function () {
      enviarParaLoja(montarResumoDiaTexto(hojeIso()));
    });
    document.getElementById("btn-banner-whats").addEventListener("click", function () {
      enviarParaLoja(montarResumoDiaTexto(hojeIso()));
    });
    document.getElementById("btn-banner-fechar").addEventListener("click", function () {
      estado.aviso_entendido_dia = hojeIso();
      salvarEstado();
      atualizarBannerAlerta();
    });

    /* Aba Caixa */
    var btnsPeriodoCaixa = document.querySelectorAll("[data-caixa-periodo]");
    for (var pc = 0; pc < btnsPeriodoCaixa.length; pc += 1) {
      btnsPeriodoCaixa[pc].addEventListener("click", function () {
        caixaPeriodo = this.getAttribute("data-caixa-periodo") || "hoje";
        limiteExtrato = ITENS_POR_PAGINA;
        renderizarCaixa();
      });
    }
    document.getElementById("caixa-filtro-data").addEventListener("change", function () {
      caixaDataFiltro = this.value || hojeIso();
      renderizarCaixa();
    });
    document.getElementById("btn-caixa-nova-entrada").addEventListener("click", function () {
      abrirFormMovCaixa("entrada");
    });
    document.getElementById("btn-caixa-nova-saida").addEventListener("click", function () {
      abrirFormMovCaixa("saida");
    });
    document.getElementById("btn-mov-cancelar").addEventListener("click", function () {
      document.getElementById("form-mov-caixa").classList.add("oculto");
    });
    document.getElementById("form-mov-caixa").addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (!exigirAcessoOperacional()) {
        return;
      }
      var tipo = document.getElementById("mov-tipo").value === "saida" ? "saida" : "entrada";
      var valorC = parseCentavos(document.getElementById("mov-valor").value);
      if (valorC <= 0) {
        mostrarToast("Informe um valor maior que R$ 0,00.");
        return;
      }
      var desc = String(document.getElementById("mov-desc").value || "").trim();
      if (!desc) {
        desc = tipo === "saida" ? "Saída / Despesa" : "Entrada avulsa";
      }
      var forma = document.getElementById("mov-forma").value || "pix";
      var petId = tipo === "entrada" ? (parseInt(document.getElementById("mov-pet-id").value || "0", 10) || 0) : 0;
      var petObj = petId ? buscarPet(petId) : null;
      var tutObj = petObj ? buscarTutor(petObj.tutor_id) : null;
      estado.caixa_movimentos.push({
        id: novoId(),
        agendamento_id: 0,
        data: hojeIso(),
        hora: horaAtualHHMM(),
        criado_ms: Date.now(),
        tipo: tipo,
        origem: "avulso",
        descricao: desc,
        pet_id: petId,
        pet_nome: petObj ? petObj.nome : "",
        tutor_nome: tutObj ? tutObj.nome : "",
        forma: forma,
        valor_centavos: valorC,
        estornado: false,
        estornado_em: ""
      });
      salvarEstado();
      document.getElementById("form-mov-caixa").classList.add("oculto");
      renderizarCaixa();
      mostrarToast((tipo === "saida" ? "Saída " : "Entrada ") + formatarBRL(valorC) + " lançada!");
    });
    document.getElementById("btn-turno-abrir").addEventListener("click", function () {
      if (!exigirAcessoOperacional()) {
        return;
      }
      if (turnoAbertoAtual()) {
        mostrarToast("Já existe um turno aberto.");
        return;
      }
      var trocoC = parseCentavos(document.getElementById("turno-troco-inicial").value);
      estado.caixa_turnos.push({
        id: novoId(),
        data_abertura: hojeIso(),
        hora_abertura: horaAtualHHMM(),
        aberto_ms: Date.now(),
        aberto_em: new Date().toISOString(),
        troco_inicial_centavos: trocoC,
        fechado_em: "",
        hora_fechamento: "",
        esperado_centavos: 0,
        contado_centavos: 0,
        diferenca_centavos: 0
      });
      salvarEstado();
      renderizarCaixa();
      mostrarToast("Turno aberto!");
    });
    document.getElementById("btn-turno-fechar").addEventListener("click", function () {
      if (!exigirAcessoOperacional()) {
        return;
      }
      var aberto = turnoAbertoAtual();
      if (!aberto) {
        return;
      }
      var esperadoC = calcularEsperadoDinheiroTurno(aberto);
      var contadoC = parseCentavos(document.getElementById("turno-contado").value);
      aberto.fechado_em = new Date().toISOString();
      aberto.hora_fechamento = horaAtualHHMM();
      aberto.esperado_centavos = esperadoC;
      aberto.contado_centavos = contadoC;
      aberto.diferenca_centavos = contadoC - esperadoC;
      salvarEstado();
      renderizarCaixa();
      mostrarToast("Turno fechado! Diferença: " + formatarBRLAssinado(aberto.diferenca_centavos));
    });
    document.getElementById("btn-caixa-whats").addEventListener("click", function () {
      enviarParaLoja(montarResumoCaixaTexto());
    });
    var btnMetaCaixa = document.getElementById("btn-salvar-meta-caixa");
    if (btnMetaCaixa) {
      btnMetaCaixa.addEventListener("click", function () {
        if (!exigirAcessoOperacional()) {
          return;
        }
        var inpMeta = document.getElementById("caixa-meta-diaria");
        estado.meta_diaria_centavos = parseCentavos(inpMeta ? inpMeta.value : "0");
        salvarEstado();
        renderizarMetaCaixa();
        mostrarToast(estado.meta_diaria_centavos > 0 ? ("Meta do dia definida: " + formatarBRL(estado.meta_diaria_centavos)) : "Meta diária removida.");
      });
    }

    /* Caixa e Ficha */
    document.getElementById("form-receber").addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (!exigirAcessoOperacional()) {
        return;
      }
      var agId = parseInt(document.getElementById("rec-ag-id").value || "0", 10);
      var ag = null;
      for (var i = 0; i < estado.agendamentos.length; i += 1) {
        if (estado.agendamentos[i].id === agId) {
          ag = estado.agendamentos[i];
          break;
        }
      }
      if (!ag || ag.pago_caixa) {
        fecharModal("modal-receber");
        return;
      }
      var valorC = parseCentavos(document.getElementById("rec-valor").value);
      var formaRec = document.getElementById("rec-forma").value || "pix";
      var petRec = buscarPet(ag.pet_id);
      var tutRec = petRec ? buscarTutor(petRec.tutor_id) : null;
      var movId = novoId();
      var agoraIso = hojeIso();
      var agoraHora = horaAtualHHMM();
      ag.pago_caixa = true;
      ag.status = "entregue";
      ag.na_sala_espera = false;
      estado.caixa_recebimentos.push({
        id: movId,
        agendamento_id: ag.id,
        data: agoraIso,
        hora: agoraHora,
        valor_centavos: valorC,
        forma: formaRec
      });
      estado.caixa_movimentos.push({
        id: movId,
        legado_rec_id: movId,
        agendamento_id: ag.id,
        data: agoraIso,
        hora: agoraHora,
        criado_ms: Date.now(),
        tipo: "entrada",
        origem: "atendimento",
        descricao: "Atendimento: " + ((petRec && petRec.nome) || ag.pet_nome || "Pet") + " — " + textoServicosAg(ag),
        pet_id: ag.pet_id || 0,
        pet_nome: (petRec && petRec.nome) || ag.pet_nome || "",
        tutor_nome: (tutRec && tutRec.nome) || "",
        forma: formaRec,
        valor_centavos: valorC,
        estornado: false,
        estornado_em: ""
      });
      salvarEstado();
      renderizarFila();
      renderizarCaixa();
      mostrarToast("Recebido " + formatarBRL(valorC) + " no caixa!");
      var formRec = document.getElementById("form-receber");
      var areaConf = document.getElementById("rec-confirmado-area");
      var txtConf = document.getElementById("rec-confirmado-texto");
      var btnWPos = document.getElementById("btn-rec-whats-pos");
      if (formRec && areaConf && btnWPos) {
        formRec.classList.add("oculto");
        if (txtConf) {
          txtConf.textContent = "Recebido " + formatarBRL(valorC) + " (" + rotuloFormaCaixa(formaRec) + ")! Deseja enviar o recibo no WhatsApp?";
        }
        prepararLinkWhats(btnWPos, tutRec && tutRec.telefone, montarReciboWhatsappTexto({
          data: agoraIso,
          hora: agoraHora,
          pet_nome: (petRec && petRec.nome) || ag.pet_nome || "Pet",
          tutor_nome: (tutRec && tutRec.nome) || "",
          servicos: textoServicosAg(ag),
          valor_centavos: valorC,
          forma: formaRec,
          checklist_texto: resumoChecklistTexto(ag.checklist_entrada)
        }));
        areaConf.classList.remove("oculto");
      } else {
        fecharModal("modal-receber");
      }
    });
    document.getElementById("btn-ficha-imprimir").addEventListener("click", function () { window.print(); });
    document.getElementById("btn-ficha-compartilhar").addEventListener("click", function () {
      var txt = document.getElementById("ficha-conteudo").textContent || "";
      if (navigator.share) {
        navigator.share({ title: "Ficha Banho & Tosa", text: txt }).catch(function () {});
      } else {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(function () { mostrarToast("Ficha copiada. Cole na conversa que quiser."); });
        }
      }
    });

    /* Backup & Nome da Loja */
    document.getElementById("btn-salvar-nome-loja").addEventListener("click", function () {
      if (!exigirAcessoOperacional()) {
        return;
      }
      estado.nome_loja = document.getElementById("cfg-nome-loja").value.trim() || "Meu Banho & Tosa";
      salvarEstado();
      renderizarAvisos();
      mostrarToast("Nome salvo!");
    });
    document.getElementById("btn-exportar-json").addEventListener("click", function () {
      compartilharOuBaixarBackupJson(false);
      var msg = document.getElementById("backup-msg");
      msg.className = "aviso-status aviso-ok";
      msg.textContent = "Backup exportado (o Fluxo no computador consegue ler).";
      msg.classList.remove("oculto");
    });
    document.getElementById("input-importar-json").addEventListener("change", function (ev) {
      var arq = ev.target.files && ev.target.files[0];
      if (!arq) {
        return;
      }
      if (!exigirAcessoOperacional()) {
        ev.target.value = "";
        return;
      }
      var reader = new window.FileReader();
      reader.onload = function () {
        var msg = document.getElementById("backup-msg");
        try {
          var lido = JSON.parse(String(reader.result || "{}"));
          if (!window.confirm("Trazer os dados deste arquivo?\n\nEle JUNTA com o que já está neste celular: nada é apagado. Se o arquivo tiver meta do dia ou WhatsApp, eles substituem os atuais.")) {
            ev.target.value = "";
            return;
          }
          var res = importarPayloadV01331(lido);
          msg.className = "aviso-status aviso-ok";
          msg.textContent = "Importado: " + res.servicos + " serviços, " + res.tutores + " tutores, " + res.pets + " pets, " + res.agendamentos + " agendamentos.";
          msg.classList.remove("oculto");
        } catch (_e) {
          msg.className = "aviso-status aviso-erro";
          msg.textContent = "Arquivo de backup inválido ou corrompido.";
          msg.classList.remove("oculto");
        }
        ev.target.value = "";
      };
      reader.readAsText(arq, "utf-8");
    });

    /* Checkout PWA + Ativar Código */
    document.getElementById("btn-toggle-codigo").addEventListener("click", function () {
      document.getElementById("form-ativar-codigo").classList.toggle("oculto");
    });
    document.getElementById("btn-copiar-pix").addEventListener("click", function () {
      var txt = document.getElementById("checkout-pix-texto").value;
      if (txt && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function () { mostrarToast("Código Pix copiado!"); });
      }
    });
    document.getElementById("btn-verificar-agora").addEventListener("click", consultarStatusPedidoPendente);

    document.getElementById("form-checkout-pwa").addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (!navigator.onLine) {
        setStatusCheckout("erro", "Você está sem internet. Conecte-se e toque em Gerar Pagamento para continuar.");
        return;
      }
      var nome = document.getElementById("chk-nome").value.trim();
      var doc = document.getElementById("chk-doc").value.replace(/\D/g, "");
      if (nome.length < 3 || (doc.length !== 11 && doc.length !== 14)) {
        setStatusCheckout("erro", "Informe o nome completo e um CPF (11 dígitos) ou CNPJ (14 dígitos) válido.");
        return;
      }
      var whatsBruto = document.getElementById("chk-whats").value.trim();
      var whatsNum = normalizarFone(whatsBruto);
      if (whatsBruto && (!whatsNum || (whatsNum.length === 11 && whatsNum.charAt(2) !== "9"))) {
        setStatusCheckout("erro", "WhatsApp inválido. Use DDD + número ou deixe em branco.");
        return;
      }
      if (!document.getElementById("chk-termos").checked) {
        setStatusCheckout("erro", "Para continuar, marque que leu e aceita os Termos de Uso e a Política de Privacidade.");
        return;
      }
      setStatusCheckout("info", "Gerando cobrança segura...");
      var cupomBruto = document.getElementById("chk-cupom").value.trim();
      var payloadCheckout = {
        dispositivo_id: estado.dispositivo_id,
        vertente: "banho_tosa",
        plano: document.getElementById("chk-plano").value,
        ciclo: document.getElementById("chk-ciclo").value,
        forma_pagamento: document.getElementById("chk-forma").value,
        nome: nome,
        cpf_cnpj: doc,
        termos_aceitos_versao: TERMOS_VERSAO
      };
      if (whatsNum) {
        payloadCheckout.whatsapp = whatsNum;
      }
      var campoChkParc = document.getElementById("chk-parceiro");
      var parcBruto = campoChkParc ? campoChkParc.value.replace(/\s+/g, "").trim() : "";
      if (/^PARC-/i.test(cupomBruto)) {
        parcBruto = parcBruto || cupomBruto;
        cupomBruto = "";
      }
      if (parcBruto && !normalizarParceiro(parcBruto)) {
        setStatusCheckout("erro", "O código de parceiro tem o formato PARC-XXXX. Confira ou deixe em branco.");
        return;
      }
      if (parcBruto && /^IND-/i.test(cupomBruto)) {
        setStatusCheckout("erro", "O código de parceiro e o Indique um Vizinho (IND-) não podem ser usados juntos. Apague um dos dois.");
        return;
      }
      if (parcBruto) {
        payloadCheckout.codigo_parceiro = normalizarParceiro(parcBruto);
      }
      if (cupomBruto) {
        if (/^IND-/i.test(cupomBruto)) {
          payloadCheckout.codigo_indicacao = cupomBruto.toUpperCase();
        } else {
          payloadCheckout.cupom = cupomBruto;
        }
      }
      window.fetch(API_BASE + "/public/v1/pwa/checkout/iniciar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payloadCheckout)
      }).then(function (r) {
        return r.json().then(function (j) { return { ok: r.ok, body: j }; });
      }).then(function (res) {
        if (!res.ok) {
          var msg = (res.body && res.body.erro && res.body.erro.mensagem) || "Não foi possível gerar o pagamento agora. Tente novamente.";
          setStatusCheckout("erro", msg);
          return;
        }
        if (res.body.pago && res.body.ativa && res.body.token_pwa) {
          aplicarLicencaAtivada(res.body);
          return;
        }
        estado.pedido_pendente = {
          pedido_id: res.body.pedido_id,
          pedido_token: res.body.pedido_token,
          valor_final: res.body.valor_final,
          valor_final_centavos: res.body.valor_final_centavos,
          pix_copia_cola: res.body.pix_copia_cola || "",
          link_pagamento_asaas: res.body.link_pagamento_asaas || ""
        };
        salvarEstado();
        setStatusCheckout("info", "Pagamento pronto! Assim que você pagar, o aplicativo libera automaticamente.");
        exibirPedidoCheckout(estado.pedido_pendente);
      }).catch(function () {
        setStatusCheckout("erro", "Sem conexão com o servidor agora. Tente novamente em instantes.");
      });
    });

    document.getElementById("form-ativar-codigo").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var cod = document.getElementById("cod-ativacao-input").value.trim();
      if (!cod) {
        setStatusCheckout("erro", "Digite o código FLX-XXXX-XXXX-XXXX.");
        return;
      }
      if (!navigator.onLine) {
        setStatusCheckout("erro", "Conecte-se à internet para validar o código.");
        return;
      }
      setStatusCheckout("info", "Validando código...");
      window.fetch(API_BASE + "/public/v1/pwa/ativar-codigo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dispositivo_id: estado.dispositivo_id,
          codigo: cod
        })
      }).then(function (r) {
        return r.json().then(function (j) { return { ok: r.ok, body: j }; });
      }).then(function (res) {
        if (!res.ok) {
          var msg = (res.body && res.body.erro && res.body.erro.mensagem) || "Código inválido ou não aceito.";
          setStatusCheckout("erro", msg);
          return;
        }
        aplicarLicencaAtivada(res.body);
      }).catch(function () {
        setStatusCheckout("erro", "Sem conexão agora. Tente novamente.");
      });
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    if (navigator.storage && typeof navigator.storage.persist === "function") {
      navigator.storage.persist().catch(function () {});
    }
    try {
      aplicarTema(window.localStorage.getItem(CHAVE_TEMA));
    } catch (_e) {
      aplicarTema("claro");
    }
    carregarEstado(function (salvo) {
    lerEspelho(function (espelho) {
      estado = Object.assign(estadoPadrao(), salvo || {});
      if (!estado.dispositivo_id) {
        estado.dispositivo_id = gerarIdDispositivo();
      }
      mesclarEspelho(espelho);
      if (!estado.instalado_ms) {
        estado.instalado_ms = estado.trial_inicio_ms || Date.now();
      }
      if (!estado.ultimo_agora_ms) {
        estado.ultimo_agora_ms = Date.now();
      }
      if (!Array.isArray(estado.pacotes_banho)) {
        estado.pacotes_banho = [];
      }
      atualizarRelogioMonotonico();
      migrarCaixaLegado();
      salvarEstado();
      var inpAgData = document.getElementById("ag-data");
      if (inpAgData) {
        inpAgData.value = hojeIso();
      }
      ligarSelecaoAutomaticaZero();
      ligarEventos();
      ligarInterface();
      renderizarTudo();
      checarSlotsAvisos();
      verificarLicencaSilenciosa(false);
      window.setInterval(function () {
        atualizarRelogioMonotonico();
        renderizarFaixaLicenca();
        renderizarBannerBackupSemanal();
        checarSlotsAvisos();
      }, 60000);
      reancorarComWhatsapp();
    });
    });
  });
})();
