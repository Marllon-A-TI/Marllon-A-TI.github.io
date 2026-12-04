/* Modo offline do site do Fluxo (PWA). Guarda só arquivos estáticos do próprio site.
 * Dados vivos (dados/avaliacoes.json) nunca são guardados: sempre vêm da rede.
 * Ao mudar qualquer arquivo, troque a VERSAO para os celulares baixarem a cópia nova.
 */
"use strict";

var VERSAO = "fluxo-site-v0.12.9-onda-b-editorial";
var ARQUIVOS = [
  "./assets/vendor/bootstrap/bootstrap.min.css",
  "./assets/vendor/fluxo-erp/app.css",
  "./assets/vendor/fluxo-erp/logo.svg",
  "./index.html",
  "./assinar/index.html",
  "./petshop/index.html",
  "./petshop/guia-instalacao-petshop.html",
  "./demo/petshop/index.html",
  "./banho-tosa/index.html",
  "./demo/banho-tosa/index.html",
  "./avaliar/index.html",
  "./manifest.webmanifest",
  "./assets/css/site.css",
  "./assets/css/assinar.css",
  "./assets/css/demo.css",
  "./assets/css/editorial.css",
  "./assets/js/config_site.js",
  "./assets/js/site.js",
  "./assets/js/qrcode_svg.js",
  "./assets/js/assinar.js",
  "./assets/js/fotos_produtos.js",
  "./assets/js/demo.js",
  "./assets/js/demo_banho_tosa.js",
  "./assets/js/avaliar.js",
  "./assets/js/editorial.js",
  "./assets/img/logo-fluxo.svg",
  "./assets/img/favicon.svg",
  "./assets/img/icone-app.svg",
  "./assets/img/icone-app-maskable.svg",
  "./assets/img/ic-racao-saco.svg",
  "./assets/img/ic-racao-granel.svg",
  "./assets/img/ic-petisco.svg",
  "./assets/img/ic-higiene.svg",
  "./assets/img/ic-acessorio.svg",
  "./assets/img/ic-brinquedo.svg",
  "./assets/img/ic-saude.svg",
  "./assets/img/produtos/antipulgas-caes-10-20kg.svg",
  "./assets/img/produtos/areia-higienica-4kg.svg",
  "./assets/img/produtos/arranhador-gato.svg",
  "./assets/img/produtos/bebedouro-automatico-2l.svg",
  "./assets/img/produtos/bifinho-carne-65g.svg",
  "./assets/img/produtos/bolinha-borracha.svg",
  "./assets/img/produtos/cama-pet-m.svg",
  "./assets/img/produtos/coleira-nylon-m.svg",
  "./assets/img/produtos/comedouro-inox-22cm.svg",
  "./assets/img/produtos/guia-retratil-3m.svg",
  "./assets/img/produtos/mistura-passaros-granel.svg",
  "./assets/img/produtos/ossinho-no-15cm.svg",
  "./assets/img/produtos/petisco-dental-bastao.svg",
  "./assets/img/produtos/racao-economica-caes-granel.svg",
  "./assets/img/produtos/racao-economica-caes-saco-25kg.svg",
  "./assets/img/produtos/racao-gatos-castrados-granel.svg",
  "./assets/img/produtos/racao-gatos-castrados-saco-10kg.svg",
  "./assets/img/produtos/racao-premium-caes-granel.svg",
  "./assets/img/produtos/racao-premium-caes-saco-15kg.svg",
  "./assets/img/produtos/racao-premium-filhotes-granel.svg",
  "./assets/img/produtos/racao-premium-filhotes-saco-15kg.svg",
  "./assets/img/produtos/sache-gato-salmao-85g.svg",
  "./assets/img/produtos/shampoo-neutro-500ml.svg",
  "./assets/img/produtos/tapete-higienico-30un.svg",
  "./assets/img/produtos/vermifugo-4-comprimidos.svg"
];

self.addEventListener("install", function (ev) {
  ev.waitUntil(
    caches.open(VERSAO).then(function (cache) {
      return cache.addAll(ARQUIVOS);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (ev) {
  ev.waitUntil(
    caches.keys().then(function (nomes) {
      return Promise.all(nomes.filter(function (n) {
        return n !== VERSAO;
      }).map(function (n) {
        return caches.delete(n);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (ev) {
  var req = ev.request;
  if (req.method !== "GET") {
    return;
  }
  var url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.indexOf("/dados/") >= 0) {
    return; /* fora do site ou dado vivo: vai direto para a rede */
  }
  ev.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (guardado) {
      var daRede = fetch(req).then(function (resp) {
        if (resp && resp.ok && resp.type === "basic") {
          var copia = resp.clone();
          caches.open(VERSAO).then(function (cache) {
            cache.put(req, copia);
          });
        }
        return resp;
      }).catch(function () {
        return guardado || caches.match("./index.html");
      });
      return guardado || daRede;
    })
  );
});
