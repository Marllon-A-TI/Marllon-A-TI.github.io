/* Fluxo Camelô & Ambulante — aplicativo de celular: guarda os dados no aparelho, cuida do teste grátis, da assinatura
 * e da cópia de segurança. As contas ficam em nucleo_camelo.js e as telas em telas_camelo.js.
 * Internet só é usada para ativar o teste, assinar e confirmar a licença; as vendas nunca saem do celular. */
(function () {
  "use strict";

  var N = window.FluxoCameloNucleo;
  var T = window.FluxoCameloTelas;
  var h = T.h;
  var APP = "camelo";
  var VERSAO_APP = "0.17.0";
  var TERMOS_VERSAO = "2026-12";
  var DB_NOME = "fluxo_camelo_db";
  var DB_STORE = "estado";
  var DB_CHAVE = "principal";
  var DB_CHAVE_ANTES = "antes_da_restauracao";
  var LS_CHAVE = "fluxo_camelo_estado_v1";
  var LS_TEMA = "fluxo_camelo_tema";
  var CACHE_ESPELHO = "fluxo-camelo-espelho-v1";
  var URL_ESPELHO = "./__espelho_teste";
  var DIA_MS = 86400000;
  var DURACAO_TESTE_MS = 3 * DIA_MS; /* o prazo real vem do servidor (7 dias com código de parceiro) */
  var DURACAO_TESTE_MAX_MS = 8 * DIA_MS;
  var RECUO_TOLERANCIA_MS = 10 * 60 * 1000;
  var LEMBRETE_COPIA_MS = 7 * DIA_MS;
  var RE_PARC = /^PARC-[A-Z0-9]{2,20}$/;
  var RE_ASAAS = /^https:\/\/(www\.|sandbox\.)?asaas\.com\//;
  var cfg = window.FLUXO_SITE_CONFIG || {};
  var API = String(cfg.urlApiCheckout || cfg.apiBaseUrl || "").replace(/\/+$/, "");
  var NAO_VAO_PARA_COPIA_SIMPLES = ["licenca", "pedido_pendente"]; /* credenciais ficam só no banco do navegador */

  var estado = null;
  var telas = null;
  var temporizador = null;
  var convite = null;
  var ativando = false;
  var avisoAtivacao = "";
  var copiaDispensada = false;
  var precoMensal = 2999;
  var restauracaoAnterior = null;

  function $(id) {
    return document.getElementById(id);
  }

  function mostrar(id, sim) {
    $(id).hidden = !sim;
  }

  function naWeb() {
    return window.location.protocol === "http:" || window.location.protocol === "https:";
  }

  /* ------------------------------------------------------------------ guardar no celular */
  function gerarDispositivo() {
    var letras = "abcdefghijklmnopqrstuvwxyz0123456789";
    var sorte = new Uint8Array(24);
    window.crypto.getRandomValues(sorte);
    return "pwa_cm_" + Array.prototype.map.call(sorte, function (n) { return letras.charAt(n % letras.length); }).join("");
  }

  function estadoNovo() {
    return Object.assign(N.dadosVazios(), {
      rev: 0, dispositivo_id: gerarDispositivo(), instalado_ms: Date.now(), ultimo_agora_ms: Date.now(),
      relogio_recuado: false, ultimo_backup_ms: 0, teste: null, licenca: null, pedido_pendente: null
    });
  }

  function comBanco(fn, falhou) {
    var pedido;
    try {
      pedido = window.indexedDB.open(DB_NOME, 1);
    } catch (_e) {
      falhou();
      return;
    }
    pedido.onupgradeneeded = function () {
      if (!pedido.result.objectStoreNames.contains(DB_STORE)) {
        pedido.result.createObjectStore(DB_STORE);
      }
    };
    pedido.onerror = falhou;
    pedido.onsuccess = function () {
      var db = pedido.result;
      try {
        fn(db);
      } catch (_e) {
        db.close();
        falhou();
      }
    };
  }

  function lerDoBanco(chave, pronto) {
    comBanco(function (db) {
      var tx = db.transaction(DB_STORE, "readonly");
      var r = tx.objectStore(DB_STORE).get(chave);
      tx.oncomplete = function () { db.close(); pronto(r.result && typeof r.result === "object" ? r.result : null); };
      tx.onerror = function () { db.close(); pronto(null); };
    }, function () { pronto(null); });
  }

  function gravarNoBanco(chave, valor, pronto) {
    comBanco(function (db) {
      var tx = db.transaction(DB_STORE, "readwrite");
      tx.objectStore(DB_STORE).put(valor, chave);
      tx.oncomplete = function () { db.close(); pronto(true); };
      tx.onerror = tx.onabort = function () { db.close(); pronto(false); };
    }, function () { pronto(false); });
  }

  function lerCopiaSimples() {
    try {
      var v = JSON.parse(window.localStorage.getItem(LS_CHAVE) || "null");
      return v && typeof v === "object" ? v : null;
    } catch (_e) {
      return null;
    }
  }

  function relogio() {
    var agora = Date.now();
    var ultimo = estado.ultimo_agora_ms || 0;
    if (ultimo > 0 && agora < ultimo - RECUO_TOLERANCIA_MS) {
      estado.relogio_recuado = true;
    } else if (!estado.relogio_recuado && agora > ultimo) {
      estado.ultimo_agora_ms = agora;
    }
  }

  function salvar() {
    relogio();
    estado.rev = (estado.rev || 0) + 1;
    var simples = {};
    var simplesOk = true;
    Object.keys(estado).forEach(function (k) {
      if (NAO_VAO_PARA_COPIA_SIMPLES.indexOf(k) < 0) {
        simples[k] = estado[k];
      }
    });
    try {
      window.localStorage.setItem(LS_CHAVE, JSON.stringify(simples));
    } catch (_e) {
      simplesOk = false; /* sem espaço: vale o banco do navegador, conferido abaixo */
    }
    gravarNoBanco(DB_CHAVE, estado, function (ok) {
      mostrar("aviso-sem-espaco", !ok && !simplesOk);
    });
    gravarEspelho();
  }

  /* Banco e cópia simples podem divergir (o navegador fechou no meio): vale o mais novo, sem perder a licença. */
  function carregar(pronto) {
    lerDoBanco(DB_CHAVE, function (banco) {
      var simples = lerCopiaSimples();
      var base = banco || simples;
      if (banco && simples && banco.dispositivo_id === simples.dispositivo_id && (simples.rev || 0) > (banco.rev || 0)) {
        base = Object.assign({}, banco, simples);
      }
      pronto(base);
    });
  }

  /* Só o bloco do teste (nunca credenciais), para o prazo não recomeçar se o banco do navegador for limpo. */
  function gravarEspelho() {
    if (!window.caches || !estado.teste) {
      return;
    }
    var corpo = JSON.stringify({ dispositivo_id: estado.dispositivo_id, teste: estado.teste, ultimo_agora_ms: estado.ultimo_agora_ms });
    window.caches.open(CACHE_ESPELHO).then(function (c) {
      return c.put(URL_ESPELHO, new window.Response(corpo, { headers: { "Content-Type": "application/json" } }));
    }).catch(function () { /* sem espelho: segue normal */ });
  }

  function lerEspelho(pronto) {
    if (!window.caches) {
      pronto(null);
      return;
    }
    window.caches.open(CACHE_ESPELHO).then(function (c) { return c.match(URL_ESPELHO); }).then(function (r) {
      return r ? r.json() : null;
    }).then(pronto, function () { pronto(null); });
  }

  function juntarEspelho(esp) {
    if (!esp || !esp.teste || !esp.teste.comprovante) {
      return;
    }
    if (!estado.teste) {
      estado.dispositivo_id = String(esp.dispositivo_id || estado.dispositivo_id);
      estado.teste = esp.teste;
    } else if (esp.teste.inicio_ms < estado.teste.inicio_ms) {
      estado.teste = esp.teste;
    }
    estado.ultimo_agora_ms = Math.max(estado.ultimo_agora_ms || 0, esp.ultimo_agora_ms || 0);
  }

  /* ------------------------------------------------------------------ nuvem (ativar, assinar, confirmar licença) */
  function pedir(metodo, caminho, corpo, cabecalhos) {
    var opcoes = { method: metodo, headers: cabecalhos || {} };
    if (corpo) {
      opcoes.headers["Content-Type"] = "application/json";
      opcoes.body = JSON.stringify(Object.assign({ app: APP, dispositivo_id: estado.dispositivo_id }, corpo));
    }
    return window.fetch(API + caminho, opcoes).then(function (r) {
      return r.json().then(function (j) { return { ok: r.ok, status: r.status, corpo: j || {} }; });
    });
  }

  function mensagemDe(res, padrao) {
    return (res.corpo.erro && res.corpo.erro.mensagem) || padrao;
  }

  function parceiro(bruto) {
    var v = String(bruto || "").replace(/\s+/g, "").toUpperCase();
    return RE_PARC.test(v) ? v : "";
  }

  function ativarTeste(whats, codigo, pronto) {
    if (ativando) {
      return;
    }
    if (!navigator.onLine || !naWeb()) {
      pronto("Sem internet. Conecte-se uma vez para ativar o teste grátis.");
      return;
    }
    ativando = true;
    var corpo = {};
    if (whats) {
      corpo.whatsapp = whats;
    }
    if (codigo) {
      corpo.codigo_parceiro = codigo;
    }
    pedir("POST", "/public/v1/pwa/teste/iniciar", corpo).then(function (res) {
      ativando = false;
      if (res.ok && guardarTeste(res.corpo)) {
        pronto("");
      } else if (res.status === 503) {
        pronto("O registro do teste está indisponível agora. Tente de novo em instantes.");
      } else {
        pronto(mensagemDe(res, "Não foi possível ativar o teste agora. Tente de novo."));
      }
    }).catch(function () {
      ativando = false;
      pronto("Sem conexão com o servidor. Conecte-se à internet para a primeira ativação.");
    });
  }

  /* Vale sempre o início mais antigo já conhecido; o prazo é contado pelo relógio do servidor. */
  function guardarTeste(d) {
    var inicioSrv = Date.parse(d.inicio_utc || "");
    var fimSrv = Date.parse(d.expira_utc || "");
    var servidor = Date.parse(d.servidor_agora_utc || "");
    if (isNaN(inicioSrv) || isNaN(servidor) || !d.comprovante) {
      return false;
    }
    var duracao = fimSrv > inicioSrv && fimSrv - inicioSrv <= DURACAO_TESTE_MAX_MS ? fimSrv - inicioSrv : DURACAO_TESTE_MS;
    var inicio = estado.teste ? Math.min(inicioSrv, estado.teste.inicio_ms) : inicioSrv;
    var agora = Date.now();
    estado.teste = {
      inicio_ms: inicio, fim_ms: agora + (inicio + duracao - servidor), expira_utc: new Date(inicio + duracao).toISOString(),
      comprovante: String(d.comprovante)
    };
    estado.ultimo_agora_ms = agora;
    estado.relogio_recuado = false;
    salvar();
    return true;
  }

  function guardarLicenca(d) {
    estado.licenca = {
      token_pwa: String(d.token_pwa), valida_ate_utc: String(d.valida_ate_utc || ""), carencia_ate_utc: String(d.carencia_ate_utc || ""),
      renovacao_pendente: d.renovacao_pendente || null, revogada: false
    };
    acertarRelogio(d.servidor_agora_utc);
    estado.pedido_pendente = null;
    salvar();
    pararConsulta();
    mostrar("pagamento", false);
    dizer("ok", "Assinatura liberada neste celular. Boas vendas!");
    atualizarLicenca();
  }

  function acertarRelogio(utc) {
    var ms = Date.parse(utc || "");
    if (!isNaN(ms)) {
      estado.ultimo_agora_ms = ms;
      estado.relogio_recuado = false;
    }
  }

  function confirmarLicenca(pedidoPelaPessoa) {
    if (!estado.licenca || !estado.licenca.token_pwa || !naWeb()) {
      return;
    }
    if (!navigator.onLine) {
      if (pedidoPelaPessoa) {
        T.avisar("Sem internet agora. Conecte-se para confirmar.");
      }
      return;
    }
    pedir("POST", "/public/v1/pwa/verificar", { token_pwa: estado.licenca.token_pwa }).then(function (res) {
      if (!res.ok || !estado.licenca) {
        return;
      }
      var d = res.corpo;
      estado.licenca.revogada = Boolean(d.revogada);
      ["token_pwa", "valida_ate_utc", "carencia_ate_utc"].forEach(function (k) {
        if (d[k]) {
          estado.licenca[k] = String(d[k]);
        }
      });
      estado.licenca.renovacao_pendente = d.renovacao_pendente || null;
      acertarRelogio(d.servidor_agora_utc);
      salvar();
      atualizarLicenca();
      if (pedidoPelaPessoa) {
        T.avisar("Licença confirmada.");
      }
    }).catch(function () { /* sem sinal: vale a validade guardada + 10 dias de carência */ });
  }

  function situacao() {
    relogio();
    var agora = Date.now();
    var lic = estado.licenca;
    if (estado.relogio_recuado) {
      return { liberado: false, modo: "relogio", texto: "O relógio do celular voltou no tempo. Acerte a hora e conecte-se à internet para confirmar." };
    }
    if (lic && lic.token_pwa) {
      if (lic.revogada) {
        return { liberado: false, modo: "vencida", texto: "Esta assinatura foi encerrada. Assine de novo para continuar." };
      }
      if (agora <= Date.parse(lic.valida_ate_utc)) {
        return { liberado: true, modo: "ativa", texto: "Assinatura ativa até " + N.formatarData(lic.valida_ate_utc) };
      }
      if (agora <= Date.parse(lic.carencia_ate_utc)) {
        return { liberado: true, modo: "carencia", texto: "Assinatura vencida: renove até " + N.formatarData(lic.carencia_ate_utc) };
      }
      return { liberado: false, modo: "vencida", texto: "Assinatura vencida. Renove para voltar a anotar as vendas." };
    }
    if (!estado.teste || !estado.teste.comprovante) {
      return { liberado: false, modo: "ativar", texto: "Teste grátis de 3 dias" };
    }
    var resta = estado.teste.fim_ms - agora;
    if (resta > 0) {
      var horas = Math.floor(resta / 3600000);
      return { liberado: true, modo: "teste", texto: "Teste grátis: " + (horas >= 48 ? Math.round(resta / DIA_MS) + " dias" : (horas >= 1 ? horas + "h" : "menos de 1h")) + " restantes" };
    }
    return { liberado: false, modo: "vencida", texto: "O teste grátis acabou. Assine para continuar." };
  }

  function podeAnotar() {
    var s = situacao();
    if (!s.liberado) {
      atualizarLicenca();
      T.avisar(s.texto);
    }
    return s.liberado;
  }

  function textoRenovacao() {
    var p = estado.licenca ? estado.licenca.renovacao_pendente : null;
    if (!p) {
      return "";
    }
    var fase = String(typeof p === "string" ? p : (p.estagio || p.fase || p.codigo || "")).toUpperCase();
    var textos = {
      "D-3": "Sua assinatura vence em 3 dias.", "D+1": "Sua assinatura venceu ontem. Você ainda tem alguns dias para renovar.",
      "D+5": "Sua assinatura venceu há 5 dias. Renove para não parar."
    };
    return (typeof p === "object" && (p.mensagem || p.texto)) || textos[fase] || "Renove sua assinatura para não parar.";
  }

  function atualizarLicenca() {
    var s = situacao();
    var ativar = s.modo === "ativar";
    var renovar = textoRenovacao();
    $("licenca-texto").textContent = s.texto;
    $("faixa-licenca").setAttribute("data-modo", s.modo);
    $("btn-assinar").textContent = s.modo === "ativa" ? "Minha assinatura" : "Assinar";
    document.body.classList.toggle("bloqueado", !s.liberado);
    mostrar("bloqueio", !s.liberado);
    mostrar("conteudo", s.liberado);
    mostrar("nav", s.liberado);
    mostrar("aviso-renovar", Boolean(renovar) && s.liberado);
    $("aviso-renovar-texto").textContent = renovar;
    $("bloqueio-titulo").textContent = ativar ? "Comece seu teste grátis de 3 dias" : (s.modo === "relogio" ? "Confira a hora do celular" : "Seu acesso está em pausa");
    $("bloqueio-texto").textContent = ativar ? "Só esta primeira vez precisa de internet. Depois, pode vender na rua sem sinal." : s.texto + " Tudo o que você anotou continua guardado neste celular.";
    mostrar("bloqueio-ativar", ativar);
    mostrar("btn-confirmar-relogio", s.modo === "relogio");
    $("bloqueio-aviso").textContent = avisoAtivacao;
    mostrar("bloqueio-aviso", Boolean(avisoAtivacao));
    $("rodape-situacao").textContent = s.texto + " · versão " + VERSAO_APP;
    lembrarCopia();
  }

  /* ------------------------------------------------------------------ assinatura */
  function dizer(tipo, texto) {
    var no = $("assinar-aviso");
    no.className = "aviso-status aviso-" + tipo;
    no.textContent = texto;
    no.hidden = false;
  }

  function abrirJanela(id) {
    var d = $(id);
    if (typeof d.showModal === "function") {
      if (!d.open) {
        d.showModal();
      }
    } else {
      d.setAttribute("open", "");
    }
  }

  function abrirAssinar() {
    telas.fecharPainel();
    abrirJanela("janela-assinar");
    if (estado.pedido_pendente) {
      mostrarPagamento();
    }
  }

  function totalDoCiclo(ciclo) {
    return ciclo === "SEMESTRAL" ? N.proporcao(precoMensal * 6, 90, 100) : (ciclo === "ANUAL" ? precoMensal * 10 : precoMensal);
  }

  function atualizarPreco() {
    var ciclo = $("chk-ciclo").value;
    $("preco-valor").textContent = N.formatarReais(totalDoCiclo(ciclo)) + (ciclo === "SEMESTRAL" ? " a cada 6 meses" : (ciclo === "ANUAL" ? " por ano" : "/mês"));
    $("preco-detalhe").textContent = ciclo === "SEMESTRAL" ? "10% de desconto sobre 6 x " + N.formatarReais(precoMensal) + "."
      : (ciclo === "ANUAL" ? "12 meses pelo preço de 10." : "Tudo incluído. Cancele quando quiser.");
  }

  /* Mesmo catálogo do /assinar/ (só no domínio oficial); sem ele vale o preço desta versão. */
  function precoAoVivo() {
    if (!/^(www\.)?erpfluxo\.com\.br$/i.test(window.location.hostname) || !navigator.onLine) {
      return;
    }
    window.fetch(API + "/public/v1/catalogo", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      var o = d && d.ofertas && d.ofertas.camelo;
      var v = o ? (o.completo || o.basico) : 0;
      if (v > 0 && Math.floor(v) === v) {
        precoMensal = v;
        atualizarPreco();
      }
    }).catch(function () { /* sem catálogo ao vivo: preço desta versão */ });
  }

  function gerarPagamento(ev) {
    ev.preventDefault();
    var nome = $("chk-nome").value.trim();
    var doc = $("chk-doc").value.replace(/\D/g, "");
    var whatsBruto = $("chk-whats").value.trim();
    var whats = N.normalizarFone(whatsBruto).slice(2);
    var cupom = $("chk-cupom").value.replace(/\s+/g, "");
    var parcBruto = $("chk-parceiro").value.replace(/\s+/g, "");
    if (/^PARC-/i.test(cupom)) {
      parcBruto = parcBruto || cupom;
      cupom = "";
    }
    var recusa = !navigator.onLine ? "Você está sem internet. Conecte-se para gerar o pagamento."
      : nome.length < 3 || (doc.length !== 11 && doc.length !== 14) ? "Preencha o nome completo e um CPF ou CNPJ."
        : whatsBruto && !whats ? "WhatsApp inválido. Use DDD + número ou deixe em branco."
          : parcBruto && !parceiro(parcBruto) ? "O código de parceiro tem o formato PARC-XXXX. Confira ou deixe em branco."
            : parcBruto && /^IND-/i.test(cupom) ? "O código de parceiro e o código IND- não podem ser usados juntos. Apague um dos dois."
              : !$("chk-termos").checked ? "Para continuar, marque que leu e aceita os Termos de Uso e a Política de Privacidade." : "";
    if (recusa) {
      dizer("erro", recusa);
      return;
    }
    var corpo = {
      vertente: APP, plano: "completo", ciclo: $("chk-ciclo").value, forma_pagamento: $("chk-forma").value, nome: nome,
      cpf_cnpj: doc, termos_aceitos_versao: TERMOS_VERSAO
    };
    if (whats) {
      corpo.whatsapp = whats;
    }
    if (parcBruto) {
      corpo.codigo_parceiro = parceiro(parcBruto);
    }
    if (cupom) {
      corpo[/^IND-/i.test(cupom) ? "codigo_indicacao" : "cupom"] = cupom.toUpperCase();
    }
    $("btn-pagar").disabled = true; /* clique duplo não gera duas cobranças */
    dizer("info", "Gerando pagamento seguro...");
    pedir("POST", "/public/v1/pwa/checkout/iniciar", corpo).then(function (res) {
      $("btn-pagar").disabled = false;
      var d = res.corpo;
      if (!res.ok) {
        dizer("erro", mensagemDe(res, "Não foi possível gerar o pagamento agora. Tente de novo."));
      } else if (d.pago && d.ativa && d.token_pwa) {
        guardarLicenca(d);
      } else {
        estado.pedido_pendente = {
          pedido_id: d.pedido_id, pedido_token: d.pedido_token, valor: d.valor_final || N.formatarReais(d.valor_final_centavos),
          pix: d.pix_copia_cola || "", link: RE_ASAAS.test(d.link_pagamento_asaas || "") ? d.link_pagamento_asaas : ""
        };
        salvar();
        dizer("info", "Pagamento pronto. Assim que você pagar, o aplicativo libera sozinho.");
        mostrarPagamento();
      }
    }).catch(function () {
      $("btn-pagar").disabled = false;
      dizer("erro", "Sem conexão com o servidor agora. Tente de novo em instantes.");
    });
  }

  function mostrarPagamento() {
    var p = estado.pedido_pendente;
    var qr = $("pagamento-qr");
    $("pagamento-valor").textContent = "Valor: " + p.valor;
    T.limpar(qr);
    if (p.pix && window.FluxoQR) {
      try {
        qr.appendChild(window.FluxoQR.criarSvg(p.pix, "QR Code Pix da assinatura"));
      } catch (_e) {
        /* sem o desenho, o copia e cola continua na tela */
      }
    }
    $("pagamento-pix").value = p.pix;
    mostrar("pagamento-pix-bloco", Boolean(p.pix));
    mostrar("pagamento-link", Boolean(p.link));
    if (p.link) {
      $("pagamento-link").setAttribute("href", p.link);
    }
    mostrar("pagamento", true);
    pararConsulta();
    temporizador = window.setInterval(consultarPagamento, 5000);
  }

  function pararConsulta() {
    window.clearInterval(temporizador);
    temporizador = null;
  }

  function consultarPagamento() {
    var p = estado.pedido_pendente;
    if (!p) {
      pararConsulta();
      return;
    }
    if (!navigator.onLine) {
      dizer("erro", "Sem internet agora. O pedido continua guardado: toque em \"Já paguei\" quando voltar o sinal.");
      return;
    }
    pedir("GET", "/public/v1/pwa/checkout/status?app=" + APP + "&pedido_id=" + encodeURIComponent(p.pedido_id), null, {
      "X-Fluxo-Pedido-Token": p.pedido_token, "X-Fluxo-Dispositivo-Id": estado.dispositivo_id
    }).then(function (res) {
      if (res.ok && res.corpo.pago && res.corpo.ativa && res.corpo.token_pwa) {
        guardarLicenca(res.corpo);
      }
    }).catch(function () { /* falha de sinal: tenta de novo na próxima volta */ });
  }

  function ativarCodigo(ev) {
    ev.preventDefault();
    var codigo = $("codigo-flx").value.trim();
    if (!codigo || !navigator.onLine) {
      dizer("erro", codigo ? "Conecte-se à internet para usar o código." : "Digite o código FLX-XXXX-XXXX-XXXX.");
      return;
    }
    dizer("info", "Conferindo o código...");
    pedir("POST", "/public/v1/pwa/ativar-codigo", { codigo: codigo }).then(function (res) {
      if (res.ok && res.corpo.token_pwa) {
        guardarLicenca(res.corpo);
      } else {
        dizer("erro", mensagemDe(res, "Código inválido ou já usado."));
      }
    }).catch(function () { dizer("erro", "Sem conexão agora. Tente de novo."); });
  }

  /* ------------------------------------------------------------------ cópia de segurança */
  function lembrarCopia() {
    var temDados = estado.vendas.length + estado.fiados.length + estado.compras.length > 0;
    var desde = estado.ultimo_backup_ms || estado.instalado_ms || Date.now();
    mostrar("aviso-copia", !copiaDispensada && temDados && Date.now() - desde >= LEMBRETE_COPIA_MS && !document.body.classList.contains("bloqueado"));
  }

  function copiaFeita() {
    estado.ultimo_backup_ms = Date.now();
    salvar();
    lembrarCopia();
    T.avisar("Cópia guardada. Ela tem nomes e telefones de clientes: deixe em lugar seguro.");
  }

  function baixar(nome, conteudo) {
    var url = window.URL.createObjectURL(new window.Blob([conteudo], { type: "application/json" }));
    var a = h("a", { href: url, download: nome });
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(function () { window.URL.revokeObjectURL(url); }, 2000);
    copiaFeita();
  }

  function guardarCopia() {
    var nome = "fluxo-camelo-" + N.dataLocal(Date.now()) + ".json";
    var conteudo = JSON.stringify(N.gerarBackup(estado, Date.now()), null, 1);
    var arquivo = null;
    try {
      arquivo = new window.File([conteudo], nome, { type: "application/json" });
    } catch (_e) {
      arquivo = null;
    }
    if (arquivo && navigator.share && navigator.canShare && navigator.canShare({ files: [arquivo] })) {
      navigator.share({ files: [arquivo], title: "Cópia do Fluxo Camelô" }).then(copiaFeita).catch(function (erro) {
        if (!erro || erro.name !== "AbortError") {
          baixar(nome, conteudo);
        }
      });
    } else {
      baixar(nome, conteudo);
    }
  }

  function trocarDados(dados, mensagem) {
    Object.keys(N.dadosVazios()).forEach(function (k) { estado[k] = dados[k]; });
    telas.limparVenda();
    salvar();
    telas.fecharPainel();
    telas.irPara("vender");
    T.avisar(mensagem);
  }

  function escolherCopia(ev) {
    var campo = ev.target;
    var arquivo = campo.files && campo.files[0];
    if (!arquivo || !podeAnotar()) {
      campo.value = "";
      return;
    }
    var leitor = new window.FileReader();
    leitor.onerror = function () { T.avisar("Não consegui ler esse arquivo."); };
    leitor.onload = function () {
      var dados;
      campo.value = "";
      try {
        dados = N.lerBackup(JSON.parse(String(leitor.result)));
      } catch (erro) {
        T.avisar(erro && erro.name === "ErroCamelo" ? erro.message : "Este arquivo não é uma cópia do Fluxo Camelô. Nada foi alterado.");
        return;
      }
      telas.confirmar("Trocar os dados deste celular?", "A cópia tem " + dados.vendas.length + " vendas, " + dados.produtos.length + " itens e " + dados.clientes.length +
        " clientes. Ela fica NO LUGAR do que está aqui agora. Se errar, dá para voltar atrás em Ajustes.", "Trocar pelos dados da cópia", function () {
        var antes = N.gerarBackup(estado, Date.now());
        gravarNoBanco(DB_CHAVE_ANTES, antes, function (ok) {
          if (!ok) {
            T.avisar("Não consegui guardar os dados atuais por segurança. Nada foi alterado.");
            return;
          }
          restauracaoAnterior = antes;
          trocarDados(dados, "Dados da cópia restaurados.");
        });
      });
    };
    leitor.readAsText(arquivo, "utf-8");
  }

  function voltarAntes() {
    telas.confirmar("Voltar aos dados de antes?", "Os dados que estavam aqui antes da última restauração voltam, e os atuais saem.", "Voltar aos dados de antes", function () {
      var dados = N.lerBackup(restauracaoAnterior);
      restauracaoAnterior = null;
      gravarNoBanco(DB_CHAVE_ANTES, null, function () { /* se falhar, a opção só aparece de novo */ });
      trocarDados(dados, "Pronto: voltou como estava antes.");
    });
  }

  function extrasAjustes() {
    var ultimo = estado.ultimo_backup_ms ? "Última cópia: " + N.formatarData(N.dataLocal(estado.ultimo_backup_ms)) + "." : "Nenhuma cópia guardada ainda.";
    var arquivo = h("input.fora-da-tela", { type: "file", id: "arquivo-copia", accept: ".json,application/json", onchange: escolherCopia });
    var tema = h("select", { id: "sel-tema", onchange: function () { usarTema(this.value, true); } },
      [["claro", "Claro"], ["neutro", "Neutro"], ["escuro", "Escuro"]].map(function (t) { return h("option", { value: t[0] }, t[1]); }));
    tema.value = document.documentElement.getAttribute("data-tema");
    return [
      h("div.campo", null, h("label", { "for": "sel-tema" }, "Cores da tela"), tema),
      h("fieldset", null, h("legend", null, "Cópia de segurança"),
        h("p.suave", null, "Seus dados ficam só neste celular. Se ele sumir ou quebrar, só a cópia traz tudo de volta. " + ultimo),
        h("div.botoes", null, h("button.btn.btn-destaque", { type: "button", id: "btn-copia", onclick: guardarCopia }, "Guardar cópia (WhatsApp ou Drive)"),
          h("label.btn.btn-claro", { "for": "arquivo-copia" }, "Restaurar uma cópia"), arquivo,
          restauracaoAnterior ? h("button.btn.btn-claro", { type: "button", id: "btn-voltar-antes", onclick: voltarAntes }, "Voltar aos dados de antes") : null)),
      h("div.botoes", null, h("button.btn.btn-claro", { type: "button", onclick: abrirAssinar }, "Minha assinatura"),
        h("button.btn.btn-claro", { type: "button", onclick: function () { telas.fecharPainel(); instalar(); } }, "Instalar no celular"))
    ];
  }

  /* ------------------------------------------------------------------ tema, instalação e partida */
  function usarTema(tema, guardar) {
    var t = tema === "neutro" || tema === "escuro" ? tema : "claro";
    document.documentElement.setAttribute("data-tema", t);
    if (guardar) {
      try {
        window.localStorage.setItem(LS_TEMA, t);
      } catch (_e) {
        /* vale só até fechar */
      }
    }
  }

  function temaGuardado() {
    try {
      return window.localStorage.getItem(LS_TEMA);
    } catch (_e) {
      return "";
    }
  }

  function instalado() {
    return Boolean((window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone);
  }

  function instalar() {
    if (convite) {
      convite.prompt();
      convite = null;
    } else {
      abrirJanela("janela-instalar");
    }
  }

  function ligar() {
    $("btn-ajustes").addEventListener("click", function () { telas.abrirAjustes(); });
    $("btn-instalar").addEventListener("click", instalar);
    $("btn-assinar").addEventListener("click", abrirAssinar);
    $("btn-bloqueio-assinar").addEventListener("click", abrirAssinar);
    $("btn-renovar").addEventListener("click", abrirAssinar);
    $("btn-bloqueio-copia").addEventListener("click", guardarCopia);
    $("btn-copia-semana").addEventListener("click", guardarCopia);
    $("btn-copia-depois").addEventListener("click", function () { copiaDispensada = true; lembrarCopia(); });
    $("btn-confirmar-relogio").addEventListener("click", function () {
      if (estado.licenca && estado.licenca.token_pwa) {
        confirmarLicenca(true);
      } else {
        ativarTeste("", "", function (erro) { T.avisar(erro || "Confirmado!"); iniciarTela(); });
      }
    });
    $("form-ativar").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var whatsBruto = $("ativar-whats").value.trim();
      var whats = N.normalizarFone(whatsBruto).slice(2);
      var parcBruto = $("ativar-parceiro").value.trim();
      avisoAtivacao = whatsBruto && !whats ? "WhatsApp inválido. Use DDD + número ou deixe em branco."
        : (parcBruto && !parceiro(parcBruto) ? "O código de parceiro tem o formato PARC-XXXX. Confira ou deixe em branco." : "");
      if (!avisoAtivacao) {
        avisoAtivacao = "Ativando...";
        ativarTeste(whats, parceiro(parcBruto), function (erro) { avisoAtivacao = erro; iniciarTela(); });
      }
      atualizarLicenca();
    });
    $("form-assinar").addEventListener("submit", gerarPagamento);
    $("form-codigo").addEventListener("submit", ativarCodigo);
    $("chk-ciclo").addEventListener("change", atualizarPreco);
    $("btn-ja-paguei").addEventListener("click", consultarPagamento);
    $("btn-copiar-pix-assinatura").addEventListener("click", function () { telas.copiar($("pagamento-pix").value, "Pix copiado. Cole no aplicativo do seu banco."); });
    Array.prototype.forEach.call(document.querySelectorAll("dialog.painel"), function (d) {
      d.addEventListener("close", function () {
        T.soltarAviso(d);
        if (d.id === "janela-assinar") {
          pararConsulta();
        }
      });
      d.querySelector("[data-fechar]").addEventListener("click", function () { d.close(); });
    });
    window.addEventListener("beforeinstallprompt", function (ev) { ev.preventDefault(); convite = ev; });
    window.addEventListener("appinstalled", function () { mostrar("btn-instalar", false); T.avisar("Aplicativo instalado na tela inicial."); });
    window.addEventListener("online", function () { confirmarLicenca(false); });
    /* Aberto em duas abas: a que ficou para trás recarrega em vez de apagar o que a outra anotou. */
    window.addEventListener("storage", function (ev) {
      if (ev.key === LS_CHAVE && ev.newValue) {
        carregar(function (base) {
          if (base && (base.rev || 0) > (estado.rev || 0)) {
            estado = Object.assign(estadoNovo(), base);
            iniciarTela();
          }
        });
      }
    });
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) {
        atualizarLicenca();
        if (telas.abaAtual() === "vender" && !document.querySelector("dialog[open]")) {
          telas.desenhar(); /* virou o dia com o aplicativo aberto */
        }
      }
    });
    var salvo = typeof window.fluxoParceiroSalvo === "function" ? parceiro(window.fluxoParceiroSalvo()) : "";
    $("ativar-parceiro").value = salvo;
    $("chk-parceiro").value = salvo;
    mostrar("btn-instalar", !instalado());
    mostrar("link-site", !instalado());
    atualizarPreco();
    precoAoVivo();
  }

  function iniciarTela() {
    atualizarLicenca();
    telas.desenhar();
  }

  document.addEventListener("DOMContentLoaded", function () {
    usarTema(temaGuardado(), false);
    if (navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().catch(function () { /* o navegador decide */ });
    }
    carregar(function (base) {
      lerEspelho(function (espelho) {
        estado = Object.assign(estadoNovo(), base || {});
        juntarEspelho(espelho);
        telas = T.criar({
          raiz: document.body, conteudo: $("conteudo"), nav: $("nav"), obter: function () { return estado; }, salvar: salvar,
          permitir: podeAnotar, compartilharCopia: guardarCopia, extrasAjustes: extrasAjustes
        });
        salvar();
        ligar();
        iniciarTela();
        confirmarLicenca(false);
        lerDoBanco(DB_CHAVE_ANTES, function (antes) { restauracaoAnterior = antes; });
        window.setInterval(atualizarLicenca, 60000);
      });
    });
  });
})();
