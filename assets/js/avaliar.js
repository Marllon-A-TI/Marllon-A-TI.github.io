/* Avaliação verificada (avaliar/index.html?t=<token>).
 * Envia exatamente o contrato de POST /public/v1/avaliacoes: token, nota, comentario, nome_exibicao, cidade.
 * O token vem do link pessoal; nenhum dado pessoal vai no endereço da página.
 */
(function () {
  "use strict";

  var LIMITE_BYTES = 4096;
  var RE_TOKEN = /^av1\.[a-z0-9][a-z0-9_-]{2,40}\.\d{1,12}\.[A-Za-z0-9_-]{16,64}\.[A-Za-z0-9_-]{20,64}$/;
  var cfg = window.FLUXO_SITE_CONFIG || {};

  function lerToken() {
    var bruto = (new URLSearchParams(window.location.search).get("t") || "").trim();
    if (!bruto) {
      return "";
    }
    return RE_TOKEN.test(bruto) ? bruto : "INVALIDO";
  }

  function bytesUtf8(texto) {
    return new TextEncoder().encode(texto).length;
  }

  document.addEventListener("DOMContentLoaded", function () {
    var form = document.getElementById("form-avaliacao");
    if (!form) {
      return;
    }
    var aviso = document.getElementById("aviso-token");
    var retorno = document.getElementById("retorno-avaliacao");
    var nota = document.getElementById("campo-nota");
    var comentario = document.getElementById("campo-comentario");
    var nome = document.getElementById("campo-nome");
    var cidade = document.getElementById("campo-cidade");
    var lgpd = document.getElementById("campo-lgpd");
    var botao = document.getElementById("botao-enviar");
    var estrelas = document.querySelectorAll("[data-estrela]");
    var token = lerToken();

    function avisar(alvo, tipo, texto) {
      alvo.hidden = false;
      alvo.className = "aviso-status aviso-" + tipo;
      alvo.textContent = texto;
    }

    if (!token) {
      avisar(aviso, "alerta", "Esta página precisa do link pessoal enviado para a sua loja. Você pode ver o formulário, mas o envio só funciona pelo link.");
    } else if (token === "INVALIDO") {
      avisar(aviso, "erro", "O link parece incompleto. Copie o endereço inteiro de novo ou peça um novo link pelo próprio sistema.");
    } else {
      avisar(aviso, "info", "Convite reconhecido. Obrigado por avaliar!");
    }

    function marcar(valor) {
      nota.value = String(valor);
      for (var i = 0; i < estrelas.length; i += 1) {
        var v = parseInt(estrelas[i].getAttribute("data-estrela"), 10);
        estrelas[i].classList.toggle("acesa", v <= valor);
        estrelas[i].setAttribute("aria-pressed", v === valor ? "true" : "false");
      }
    }

    for (var i = 0; i < estrelas.length; i += 1) {
      estrelas[i].addEventListener("click", function (ev) {
        marcar(parseInt(ev.currentTarget.getAttribute("data-estrela"), 10));
      });
    }

    function payload() {
      return {
        token: token,
        nota: parseInt(nota.value, 10) || 0,
        comentario: comentario.value.trim(),
        nome_exibicao: nome.value.trim(),
        cidade: cidade.value.trim()
      };
    }

    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var dados = payload();
      if (dados.nota < 1 || dados.nota > 5) {
        return avisar(retorno, "erro", "Escolha uma nota de 1 a 5 estrelas.");
      }
      if (dados.comentario.length < 10) {
        return avisar(retorno, "erro", "Escreva um comentário com pelo menos 10 caracteres.");
      }
      if (dados.nome_exibicao.length < 2 || dados.cidade.length < 2) {
        return avisar(retorno, "erro", "Informe como quer aparecer e a sua cidade.");
      }
      if (!lgpd.checked) {
        return avisar(retorno, "erro", "Marque a autorização para podermos publicar a avaliação.");
      }
      if (bytesUtf8(JSON.stringify(dados)) > LIMITE_BYTES) {
        return avisar(retorno, "erro", "O comentário ficou grande demais. Resuma um pouco.");
      }
      if (!token || token === "INVALIDO") {
        return avisar(retorno, "erro", "Para enviar, abra esta página pelo link pessoal recebido na sua loja.");
      }
      var url = String(cfg.urlApiAvaliacoes || "").trim();
      if (!/^https:\/\//.test(url)) {
        return avisar(retorno, "erro", "O envio de avaliações está desligado neste momento. Nada foi enviado; tente de novo mais tarde pelo mesmo link.");
      }
      botao.disabled = true;
      avisar(retorno, "info", "Enviando...");
      fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dados),
        credentials: "omit",
        referrerPolicy: "no-referrer"
      })
        .then(function (r) {
          botao.disabled = false;
          if (!r.ok) {
            throw new Error(r.status === 400 || r.status === 403 || r.status === 409 ? "recusado" : "falha");
          }
          avisar(retorno, "sucesso", "Obrigado! Sua avaliação foi recebida e aparece no site depois de conferida.");
          form.reset();
          marcar(0);
        })
        .catch(function (err) {
          botao.disabled = false;
          avisar(retorno, "erro", err && err.message === "recusado"
            ? "A avaliação não foi aceita: o link pode ter vencido ou já ter sido usado. Peça um novo link pelo próprio sistema."
            : "Não foi possível enviar agora. Nada foi registrado; confira a internet e tente de novo.");
        });
    });
  });
})();
