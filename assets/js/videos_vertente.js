/* Vídeos de cada sistema (dados/videos_vertentes.json). O bloco só aparece na página do próprio sistema e só quando o
   manifesto tem vídeo real dele: sem vídeo, nada muda na página. Capa .webp local e preload="none": o vídeo só baixa
   quando a pessoa aperta o play. Com 1, 3 ou 5 vídeos, o primeiro vira o destaque largo e os outros ficam em pares, como na Home. */
(function () {
  "use strict";

  var RE_VIDEO = /^(https:\/\/media\.erpfluxo\.com\.br\/|assets\/media\/)[a-z0-9][a-z0-9_-]*(\/[a-z0-9][a-z0-9_-]*)*\.(webm|mp4)$/;
  var RE_CAPA = /^assets\/(img\/videos|media)\/[a-z0-9][a-z0-9_-]*\.webp$/;
  var RE_LEGENDAS = /^assets\/media\/[a-z0-9][a-z0-9_-]*\.vtt$/;
  var MAX_VIDEOS = 6;

  function criarCartao(item, raiz, grande, aoFalhar) {
    var cartao = document.createElement("article");
    cartao.className = grande ? "cm-cartao cm-destaque" : "cm-cartao";
    var moldura = document.createElement("div");
    moldura.className = "cm-moldura";
    var video = document.createElement("video");
    video.controls = true;
    video.preload = "none";
    video.playsInline = true;
    video.setAttribute("playsinline", "");
    video.poster = raiz + item.capa;
    video.src = /^https:/.test(item.video) ? item.video : raiz + item.video;
    video.setAttribute("aria-label", String(item.titulo).slice(0, 80) + (item.audio === true ? " (vídeo com áudio)" : ""));
    if (typeof item.legendas === "string" && RE_LEGENDAS.test(item.legendas)) {
      var legenda = document.createElement("track");
      legenda.kind = "captions";
      legenda.srclang = "pt-BR";
      legenda.label = "Português";
      legenda.src = raiz + item.legendas;
      video.appendChild(legenda);
    }
    /* Tocar um vídeo pausa os outros da página. */
    video.addEventListener("play", function () {
      document.querySelectorAll("video").forEach(function (outro) {
        if (outro !== video && !outro.paused) {
          outro.pause();
        }
      });
    });
    video.addEventListener("error", function () {
      cartao.remove();
      aoFalhar();
    });
    moldura.appendChild(video);
    if (item.audio === true) {
      var selo = document.createElement("span");
      selo.className = "cm-selo-audio";
      selo.textContent = "Com áudio";
      moldura.appendChild(selo);
    }
    var corpo = document.createElement("div");
    corpo.className = "cm-corpo";
    var titulo = document.createElement("h3");
    titulo.textContent = String(item.titulo).slice(0, 80);
    corpo.appendChild(titulo);
    if (item.descricao) {
      var texto = document.createElement("p");
      texto.textContent = String(item.descricao).slice(0, 200);
      corpo.appendChild(texto);
    }
    var duracao = Math.floor(Number(item.duracao));
    if (duracao > 0 && duracao < 600) {
      var tempo = document.createElement("span");
      tempo.className = "cm-duracao";
      tempo.textContent = Math.floor(duracao / 60) + ":" + String(duracao % 60).padStart(2, "0");
      corpo.appendChild(tempo);
    }
    cartao.appendChild(moldura);
    cartao.appendChild(corpo);
    return cartao;
  }

  function montar(bloco, dados, raiz) {
    var vertente = bloco.getAttribute("data-videos-vertente");
    var grade = bloco.querySelector("[data-videos-grade]");
    var lista = (dados && Array.isArray(dados.videos) ? dados.videos : []).filter(function (v) {
      return v && v.vertente === vertente && v.titulo && RE_VIDEO.test(v.video) && RE_CAPA.test(v.capa);
    }).slice(0, MAX_VIDEOS);
    function atualizar() {
      bloco.hidden = !bloco.querySelector("video");
    }
    if (lista.length % 2 === 1) {
      var destaque = document.createElement("div");
      destaque.className = "cm-destaque-area";
      destaque.appendChild(criarCartao(lista.shift(), raiz, true, atualizar));
      grade.parentNode.insertBefore(destaque, grade);
      grade.classList.add("cm-grade-pares");
      grade.hidden = lista.length === 0;
    }
    lista.forEach(function (v) {
      grade.appendChild(criarCartao(v, raiz, false, atualizar));
    });
    atualizar();
  }

  function iniciar() {
    var bloco = document.querySelector("[data-videos-vertente]");
    /* Aberto do disco (file:///) o navegador bloqueia fetch: o bloco continua escondido, sem erro. */
    if (!bloco || !window.fetch || window.location.protocol === "file:") {
      return;
    }
    var raiz = document.documentElement.getAttribute("data-raiz") || "../";
    window.fetch(raiz + "dados/videos_vertentes.json", { cache: "no-cache", credentials: "same-origin" })
      .then(function (r) {
        return r.ok ? r.json() : null;
      })
      .then(function (dados) {
        montar(bloco, dados, raiz);
      })
      .catch(function () {
        /* sem manifesto: o bloco continua escondido */
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
