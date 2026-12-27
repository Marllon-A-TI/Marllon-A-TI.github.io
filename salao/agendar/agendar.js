/* Autoagendamento Web (/salao/agendar/) — Fluxo Beleza, Barbearia & Estética (Etapa 4.3).
 * Suporta link direto do espaço (?espaco=...&servicos=A,B&profs=P1,P2&horarios=09:00,10:00&zap=...)
 * e catálogo público da nuvem (?slug=...).
 * CSP estrita: zero HTML montado por texto; tudo via createElement/textContent/value; zero armazenamento local.
 */
(function () {
  "use strict";

  var MAX_SERVICOS = 14;
  var MAX_PROFS = 16;
  var SERVICOS_PADRAO = [
    "Corte Masculino",
    "Corte + Barba",
    "Escova & Hidratação",
    "Coloração",
    "Manicure & Pedicure",
    "Design de Sobrancelhas",
    "Extensão de Cílios",
    "Limpeza de Pele"
  ];
  var PROFS_PADRAO = ["Bruna", "Carlos", "Lia"];

  var $ = function (id) {
    return document.getElementById(id);
  };

  function limparTexto(bruto, limite) {
    var t = String(bruto === undefined || bruto === null ? "" : bruto);
    t = t.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").replace(/\s+/g, " ").trim();
    return t.slice(0, limite);
  }

  function semDoisPontos(texto) {
    return texto.replace(/:/g, " ").replace(/\s+/g, " ").trim();
  }

  function soDigitos(bruto) {
    return String(bruto || "").replace(/\D+/g, "");
  }

  function quebrarLista(bruto, maxItens, maxTam) {
    var saida = [];
    String(bruto || "")
      .split(",")
      .forEach(function (item) {
        var limpo = limparTexto(item, maxTam);
        if (limpo && saida.indexOf(limpo) < 0 && saida.length < maxItens) {
          saida.push(limpo);
        }
      });
    return saida;
  }

  function lerParametros() {
    var params;
    try {
      params = new URLSearchParams(window.location.search);
    } catch (_e) {
      params = new URLSearchParams("");
    }
    var espaco = semDoisPontos(limparTexto(params.get("espaco") || params.get("salao") || params.get("loja"), 80));
    var servicos = quebrarLista(params.get("servicos"), MAX_SERVICOS, 60);
    var profs = quebrarLista(params.get("profs") || params.get("profissionais"), MAX_PROFS, 50);
    var horarios = quebrarLista(params.get("horarios"), 16, 10).filter(function (h) {
      return /^\d{2}:\d{2}$/.test(h);
    });
    var zap = soDigitos(params.get("zap") || params.get("whats") || params.get("whatsapp"));
    if (zap.length < 10 || zap.length > 13) {
      zap = "";
    }
    var slug = String(params.get("slug") || "").trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9-]{2,47}$/.test(slug)) {
      slug = "";
    }
    return {
      espaco: espaco,
      servicos: servicos.length ? servicos : SERVICOS_PADRAO.slice(),
      profs: profs.length ? profs : PROFS_PADRAO.slice(),
      horarios: horarios,
      zap: zap,
      slug: slug
    };
  }

  function numeroWhatsApp(zap) {
    if (!zap) {
      return "";
    }
    return zap.length >= 12 && zap.indexOf("55") === 0 ? zap : "55" + zap;
  }

  function formatarWhatsApp(numero) {
    var m = /^55(\d{2})(\d{4,5})(\d{4})$/.exec(numero);
    return m ? "(" + m[1] + ") " + m[2] + "-" + m[3] : "+" + numero;
  }

  function hojeIso() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var dia = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + dia;
  }

  function dataBr(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    return m ? m[3] + "/" + m[2] + "/" + m[1] : "";
  }

  function montarPedido(dados, espaco) {
    var linhas = [];
    linhas.push("*Pedido de horário" + (espaco ? " — " + espaco : "") + "*");
    linhas.push("Cliente: " + dados.cliente);
    linhas.push("WhatsApp: " + dados.telefone);
    linhas.push("Serviço: " + dados.servico);
    linhas.push("Profissional: " + dados.profissional);
    linhas.push("Data: " + dados.data);
    if (dados.horario) {
      linhas.push("Horário: " + dados.horario);
    }
    if (dados.obs) {
      linhas.push("Observação: " + dados.obs);
    }
    return linhas.join("\n");
  }

  function popularServicos(lista) {
    var caixa = $("agd-servicos-opcoes");
    while (caixa.firstChild) {
      caixa.removeChild(caixa.firstChild);
    }
    lista.forEach(function (nome, i) {
      var rot = document.createElement("label");
      rot.className = "agd-servico-opcao";
      var cb = document.createElement("input");
      cb.type = "checkbox";
      cb.value = nome;
      cb.id = "agd-servico-" + i;
      rot.appendChild(cb);
      var txt = document.createElement("span");
      txt.textContent = nome;
      rot.appendChild(txt);
      caixa.appendChild(rot);
    });
  }

  function popularProfissionais(lista) {
    var sel = $("agd-profissional");
    while (sel.options.length > 1) {
      sel.remove(1);
    }
    lista.forEach(function (nome) {
      var opt = document.createElement("option");
      opt.value = nome;
      opt.textContent = nome;
      sel.appendChild(opt);
    });
  }

  /* A nuvem manda os horários livres por dia: {"2026-12-24": ["09:00", "10:30"]}. */
  function lerAgenda(mapa) {
    var agenda = {};
    if (!mapa || typeof mapa !== "object" || Array.isArray(mapa)) {
      return null;
    }
    Object.keys(mapa).slice(0, 31).forEach(function (dia) {
      var horas = Array.isArray(mapa[dia]) ? mapa[dia].map(function (h) {
        return limparTexto(h, 5);
      }).filter(function (h) {
        return /^([01]\d|2[0-3]):[0-5]\d$/.test(h);
      }) : [];
      if (/^\d{4}-\d{2}-\d{2}$/.test(dia) && dia >= hojeIso() && horas.length) {
        agenda[dia] = horas;
      }
    });
    return Object.keys(agenda).length ? agenda : null;
  }

  function atualizarHorariosDoDia(ctx) {
    if (!ctx.agenda) {
      return;
    }
    var horas = ctx.agenda[$("agd-data").value] || [];
    popularHorarios(horas, true);
    $("agd-horario").options[0].textContent = horas.length ? "Qualquer horário livre" : "Sem horário livre neste dia";
    $("agd-sem-horario").hidden = horas.length > 0;
  }

  function popularHorarios(lista, aceitaVazio) {
    if (!lista.length && !aceitaVazio) {
      return;
    }
    var sel = $("agd-horario");
    while (sel.options.length > 1) {
      sel.remove(1);
    }
    lista.forEach(function (h) {
      var opt = document.createElement("option");
      opt.value = h;
      opt.textContent = h;
      sel.appendChild(opt);
    });
  }

  function lerFormulario() {
    var marcados = [];
    Array.prototype.forEach.call(document.querySelectorAll("#agd-servicos-opcoes input[type=checkbox]"), function (cb) {
      if (cb.checked) {
        marcados.push(limparTexto(cb.value, 60));
      }
    });
    var livre = limparTexto($("agd-servico-livre").value, 160);
    if (livre) {
      marcados.push(livre);
    }
    return {
      cliente: limparTexto($("agd-cliente").value, 120),
      telefone: soDigitos($("agd-telefone").value),
      servico: marcados.join(" + "),
      profissional: limparTexto($("agd-profissional").value, 60) || "Sem preferência",
      dataIso: String($("agd-data").value || ""),
      data: dataBr($("agd-data").value),
      horario: limparTexto($("agd-horario").value, 10),
      obs: limparTexto($("agd-obs").value, 300)
    };
  }

  function validar(d, agenda) {
    if (!d.cliente) {
      return "Informe o seu nome.";
    }
    if (d.telefone.length < 10 || d.telefone.length > 13) {
      return "Informe o seu WhatsApp com DDD (DDD + número).";
    }
    if (!d.servico) {
      return "Marque pelo menos um serviço ou escreva o que deseja.";
    }
    if (!d.data) {
      return "Escolha a data desejada.";
    }
    if (d.dataIso < hojeIso()) {
      return "Escolha uma data de hoje em diante.";
    }
    if (agenda && !agenda[d.dataIso]) {
      return "Não há horário livre neste dia. Escolha outra data.";
    }
    return "";
  }

  function mostrarErro(msg) {
    var e = $("agd-erro");
    e.textContent = msg || "";
    e.hidden = !msg;
  }

  function mostrarOk(msg) {
    var o = $("agd-ok");
    o.textContent = msg || "";
    o.hidden = !msg;
  }

  function copiarTexto(texto) {
    var area = $("agd-previa");
    function reserva() {
      area.focus();
      area.select();
      try {
        return document.execCommand("copy");
      } catch (_e) {
        return false;
      }
    }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      return navigator.clipboard.writeText(texto).then(
        function () {
          return true;
        },
        function () {
          return reserva();
        }
      );
    }
    return Promise.resolve(reserva());
  }

  function atualizarDestino(ctx) {
    var temZap = !!ctx.zap;
    $("agd-enviar").hidden = !temZap;
    $("agd-nota-sem-zap").hidden = temZap;
    $("agd-destino").hidden = !temZap;
    $("agd-destino-numero").textContent = temZap ? formatarWhatsApp(numeroWhatsApp(ctx.zap)) : "";
  }

  /* Site publicado = sempre https. Neste próprio computador (127.0.0.1/localhost) vale http, só para teste local. */
  function origemPermitida() {
    var host = window.location.hostname;
    return window.location.protocol === "https:"
      || (window.location.protocol === "http:" && (host === "127.0.0.1" || host === "localhost"));
  }

  function carregarSlugPublico(ctx) {
    if (!ctx.slug || typeof window.fetch !== "function" || !origemPermitida()) {
      return;
    }
    var cfg = window.FLUXO_SITE_CONFIG || {};
    var base = String(cfg.urlApiCheckout || "").trim().replace(/\/+$/, "");
    if (!base) {
      return;
    }
    window.fetch(base + "/public/v1/agendar/" + encodeURIComponent(ctx.slug), {
      method: "GET",
      cache: "no-store",
      credentials: "omit"
    }).then(function (resp) {
      return resp.ok ? resp.json() : null;
    }).then(function (dados) {
      if (!dados || typeof dados !== "object") {
        return;
      }
      var nome = semDoisPontos(limparTexto(dados.nome_espaco || dados.nome_estabelecimento, 80));
      if (nome) {
        ctx.espaco = nome;
        $("agd-espaco").textContent = ctx.espaco;
        document.title = "Agendar horário — " + ctx.espaco;
      }
      if (Array.isArray(dados.servicos) && dados.servicos.length) {
        var nomesS = dados.servicos.map(function (s) {
          return limparTexto(typeof s === "string" ? s : (s && s.nome), 60);
        }).filter(Boolean).slice(0, MAX_SERVICOS);
        if (nomesS.length) {
          ctx.servicos = nomesS;
          popularServicos(ctx.servicos);
        }
      }
      if (Array.isArray(dados.profissionais) && dados.profissionais.length) {
        var nomesP = dados.profissionais.map(function (p) {
          return limparTexto(typeof p === "string" ? p : (p && p.nome), 50);
        }).filter(Boolean).slice(0, MAX_PROFS);
        if (nomesP.length) {
          ctx.profs = nomesP;
          popularProfissionais(ctx.profs);
        }
      }
      ctx.agenda = lerAgenda(dados.horarios_disponiveis);
      if (ctx.agenda) {
        if (!ctx.agenda[$("agd-data").value]) {
          $("agd-data").value = Object.keys(ctx.agenda).sort()[0];
        }
        atualizarHorariosDoDia(ctx);
      } else if (Array.isArray(dados.horarios) && dados.horarios.length) {
        var hrs = dados.horarios.map(function (h) {
          return limparTexto(h, 10);
        }).filter(function (h) {
          return /^\d{2}:\d{2}$/.test(h);
        });
        if (hrs.length) {
          ctx.horarios = hrs;
          popularHorarios(ctx.horarios);
        }
      }
      var zapApi = soDigitos(dados.whatsapp_destino || dados.whatsapp);
      if (zapApi.length >= 10 && zapApi.length <= 13) {
        ctx.zap = zapApi;
        atualizarDestino(ctx);
      }
    }).catch(function () {
      /* Sem rede ou slug offline: segue com a configuração do link */
    });
  }

  function iniciar() {
    var ctx = lerParametros();
    if (ctx.espaco) {
      $("agd-espaco").textContent = ctx.espaco;
      document.title = "Agendar horário — " + ctx.espaco;
    }
    var data = $("agd-data");
    data.min = hojeIso();
    data.value = hojeIso();

    popularServicos(ctx.servicos);
    popularProfissionais(ctx.profs);
    popularHorarios(ctx.horarios);
    atualizarDestino(ctx);
    data.addEventListener("change", function () {
      atualizarHorariosDoDia(ctx);
    });
    carregarSlugPublico(ctx);

    function preparar() {
      mostrarOk("");
      var dados = lerFormulario();
      var erro = validar(dados, ctx.agenda);
      mostrarErro(erro);
      if (erro) {
        return null;
      }
      var texto = montarPedido(dados, ctx.espaco);
      $("agd-previa").value = texto;
      $("agd-previa-bloco").hidden = false;
      return texto;
    }

    $("agd-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var texto = preparar();
      if (!texto) {
        return;
      }
      if (!ctx.zap) {
        copiarTexto(texto).then(function (ok) {
          mostrarOk(ok ? "Pedido copiado. Agora é só colar na conversa com o espaço." : "Selecione o texto abaixo e copie.");
        });
        return;
      }
      var url = "https://wa.me/" + numeroWhatsApp(ctx.zap) + "?text=" + encodeURIComponent(texto);
      window.open(url, "_blank", "noopener");
      mostrarOk("Abrimos o WhatsApp com seu pedido pronto: toque em enviar e aguarde a confirmação do espaço.");
    });

    $("agd-copiar").addEventListener("click", function () {
      var texto = preparar();
      if (!texto) {
        return;
      }
      copiarTexto(texto).then(function (ok) {
        mostrarOk(ok ? "Pedido copiado. Agora é só colar na conversa com o espaço." : "Selecione o texto abaixo e copie.");
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
