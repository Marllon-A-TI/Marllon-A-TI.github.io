/* Pedido de horário do Banho & Tosa (/banho-tosa/agendar/) — v0.15.3.
 * O link vem do sistema da loja: ?loja=<nome>&servicos=<A,B,C>&zap=<WhatsApp da loja>.
 * Monta o texto no formato "Campo: valor" que a tela "Colar pedido recebido do WhatsApp" do sistema entende.
 * CSP estrita: nada de HTML montado por texto; tudo entra por textContent/createElement/value. Nada é guardado nem
 * enviado a servidor: o pedido só segue pelo WhatsApp (ou é copiado) quando a pessoa toca no botão.
 */
(function () {
  "use strict";

  var MAX_SERVICOS = 12;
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

  function lerParametros() {
    var params;
    try {
      params = new URLSearchParams(window.location.search);
    } catch (_e) {
      params = new URLSearchParams("");
    }
    var loja = semDoisPontos(limparTexto(params.get("loja"), 80));
    var servicos = [];
    String(params.get("servicos") || "")
      .split(",")
      .forEach(function (s) {
        var nome = limparTexto(s, 60);
        if (nome && servicos.indexOf(nome) < 0 && servicos.length < MAX_SERVICOS) {
          servicos.push(nome);
        }
      });
    var zap = soDigitos(params.get("zap") || params.get("whats") || params.get("whatsapp"));
    if (zap.length < 10 || zap.length > 13) {
      zap = "";
    }
    return { loja: loja, servicos: servicos, zap: zap };
  }

  function numeroWhatsApp(zap) {
    if (!zap) {
      return "";
    }
    return zap.length >= 12 && zap.indexOf("55") === 0 ? zap : "55" + zap;
  }

  /* SEC-27: mostra exatamente o número que o botão vai abrir (qualquer pessoa pode montar um link com outro número). */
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

  /* Texto no formato aceito pelo sistema da loja ("Campo: valor", uma informação por linha). */
  function montarPedido(dados, loja) {
    var linhas = [];
    linhas.push("*Pedido de horário" + (loja ? " para " + loja : "") + "*");
    linhas.push("Tutor: " + dados.tutor);
    linhas.push("WhatsApp: " + dados.telefone);
    linhas.push("Pet: " + dados.pet);
    linhas.push("Serviço: " + dados.servico);
    linhas.push("Data: " + dados.data);
    var horario = [dados.turno, dados.hora].filter(Boolean).join(" ");
    if (horario) {
      linhas.push("Horário: " + horario);
    }
    linhas.push("Táxi Dog: " + (dados.taxi ? "Sim" : "Não"));
    if (dados.obs) {
      linhas.push("Observação: " + dados.obs);
    }
    return linhas.join("\n");
  }

  function lerFormulario(contexto) {
    var marcados = [];
    Array.prototype.forEach.call(document.querySelectorAll("#agd-servicos-opcoes input[type=checkbox]"), function (cb) {
      if (cb.checked) {
        marcados.push(limparTexto(cb.value, 60));
      }
    });
    var livre = limparTexto($("agd-servico-livre").value, 160);
    var servico = contexto.servicos.length ? marcados.join(" + ") : livre;
    var hora = String($("agd-hora").value || "").trim();
    if (hora && !/^\d{2}:\d{2}$/.test(hora)) {
      hora = "";
    }
    return {
      tutor: limparTexto($("agd-tutor").value, 120),
      telefone: soDigitos($("agd-telefone").value),
      pet: limparTexto($("agd-pet").value, 60),
      servico: servico,
      dataIso: String($("agd-data").value || ""),
      data: dataBr($("agd-data").value),
      turno: String($("agd-turno").value || ""),
      hora: hora,
      taxi: $("agd-taxi").checked,
      obs: limparTexto($("agd-obs").value, 300),
    };
  }

  function validar(d) {
    if (!d.tutor) {
      return "Informe o seu nome.";
    }
    if (d.telefone.length < 10 || d.telefone.length > 13) {
      return "Informe o seu WhatsApp com DDD (DDD + número).";
    }
    if (!d.pet) {
      return "Informe o nome do pet.";
    }
    if (!d.servico) {
      return "Escolha ou escreva o serviço que você precisa.";
    }
    if (!d.data) {
      return "Escolha a data desejada.";
    }
    if (d.dataIso < hojeIso()) {
      return "Escolha uma data de hoje em diante.";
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

  function iniciar() {
    var ctx = lerParametros();
    var tituloLoja = $("agd-loja");
    if (ctx.loja) {
      tituloLoja.textContent = ctx.loja;
      document.title = "Pedir horário — " + ctx.loja;
    }

    var data = $("agd-data");
    data.min = hojeIso();

    if (ctx.servicos.length) {
      $("agd-servicos-lista").hidden = false;
      $("agd-servico-livre-bloco").hidden = true;
      var caixa = $("agd-servicos-opcoes");
      ctx.servicos.forEach(function (nome, i) {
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

    var temZap = !!ctx.zap;
    $("agd-enviar").hidden = !temZap;
    $("agd-nota-sem-zap").hidden = temZap;
    $("agd-destino").hidden = !temZap;
    $("agd-destino-numero").textContent = temZap ? formatarWhatsApp(numeroWhatsApp(ctx.zap)) : "";

    function preparar() {
      mostrarOk("");
      var dados = lerFormulario(ctx);
      var erro = validar(dados);
      mostrarErro(erro);
      if (erro) {
        return null;
      }
      var texto = montarPedido(dados, ctx.loja);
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
      if (!temZap) {
        copiarTexto(texto).then(function (ok) {
          mostrarOk(ok ? "Pedido copiado. Agora é só colar na conversa com a loja." : "Não foi possível copiar sozinho: selecione o texto abaixo e copie.");
        });
        return;
      }
      var url = "https://wa.me/" + numeroWhatsApp(ctx.zap) + "?text=" + encodeURIComponent(texto);
      window.open(url, "_blank", "noopener");
      mostrarOk("Abrimos o WhatsApp com o pedido pronto: é só tocar em enviar. Se não abriu, use Copiar pedido pronto e cole na conversa com a loja. A loja confirma o horário com você.");
    });

    $("agd-copiar").addEventListener("click", function () {
      var texto = preparar();
      if (!texto) {
        return;
      }
      copiarTexto(texto).then(function (ok) {
        mostrarOk(ok ? "Pedido copiado. Agora é só colar na conversa com a loja." : "Não foi possível copiar sozinho: selecione o texto abaixo e copie.");
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
