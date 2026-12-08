/* Modo offline do site do Fluxo (PWA). Guarda só arquivos estáticos do próprio site.
 * Dados vivos (dados/avaliacoes.json) nunca são guardados: sempre vêm da rede.
 * Mídia (assets/media/: manifesto, .webm/.mp4 e posters) NUNCA entra no precache nem no cache: só baixa no play (4G).
 * v0.13.7: páginas, .js, .css e .json vêm SEMPRE da rede primeiro (o cache só cobre o modo offline). Antes, o cache
 * respondia primeiro e o visitante antigo via HTML/JS/CSS de versões passadas misturados (vídeos sumindo, rodapé
 * sem o fornecedor). A nova versão assume na hora (skipWaiting + clients.claim) e apaga os caches antigos.
 * v0.13.9: Central de Ajuda (/ajuda/) no modo offline.
 * v0.13.11: aviso do Edge ("Manter mesmo assim") na janela de download e no guia.
 * v0.13.26: comerciais oficiais com áudio (#comerciais); vídeos seguem fora do cache (só baixam no play).
 * v0.13.27: seção e arquivos dos 3 vídeos antigos mudos removidos; ficam só os 5 comerciais oficiais.
 * v0.13.28: checkout multi-lojas (1/2/3 lojas + 4+ equipe), guia Windows 10/11 64 bits com links oficiais Microsoft.
 * v0.13.32: app instalável do Banho & Tosa no celular (/app-banho-tosa/) funcionando sem internet com ponte .json.
 * v0.13.33: aba Caixa completa + atalho Caixa hoje no topo + WhatsApp opcional nos Avisos no /app-banho-tosa/.
 * Ao mudar qualquer arquivo, troque a VERSAO (o publicador do Hub já troca sozinho).
 */
"use strict";

var VERSAO = "fluxo-site-v2026-12-08-dl46918e";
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
  "./app-banho-tosa/index.html",
  "./app-banho-tosa/manifest.webmanifest",
  "./app-banho-tosa/app_bt.css",
  "./app-banho-tosa/app_bt.js",
  "./app-banho-tosa/icone-bt.svg",
  "./avaliar/index.html",
  "./privacidade/index.html",
  "./termos/index.html",
  "./ajuda/index.html",
  "./manifest.webmanifest",
  "./assets/css/site.css",
  "./assets/css/assinar.css",
  "./assets/css/demo.css",
  "./assets/css/editorial.css",
  "./assets/css/ajuda.css",
  "./assets/css/completo.css",
  "./assets/js/config_site.js",
  "./assets/js/site.js",
  "./assets/js/qrcode_svg.js",
  "./assets/js/assinar.js",
  "./assets/js/fotos_produtos.js",
  "./assets/js/creditos_fotos.js",
  "./assets/js/demo.js",
  "./assets/js/demo_banho_tosa.js",
  "./assets/js/avaliar.js",
  "./assets/js/editorial.js",
  "./assets/js/ajuda.js",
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
  "./assets/img/produtos/vermifugo-4-comprimidos.svg",
  "./assets/img/produtos/arranhador-gato.webp",
  "./assets/img/produtos/bandana-pet.webp",
  "./assets/img/produtos/bebedouro-automatico-2l.webp",
  "./assets/img/produtos/bifinho-carne-65g.webp",
  "./assets/img/produtos/bolinha-borracha.webp",
  "./assets/img/produtos/cama-pet-m.webp",
  "./assets/img/produtos/coleira-nylon-m.webp",
  "./assets/img/produtos/comedouro-inox-22cm.webp",
  "./assets/img/produtos/escova-rasqueadeira.webp",
  "./assets/img/produtos/guia-retratil-3m.webp",
  "./assets/img/produtos/laco-pelucia.webp",
  "./assets/img/produtos/mistura-passaros-granel.webp",
  "./assets/img/produtos/ossinho-no-15cm.webp",
  "./assets/img/produtos/perfume-pet-60ml.webp",
  "./assets/img/produtos/petisco-dental-bastao.webp",
  "./assets/img/produtos/racao-economica-caes-granel.webp",
  "./assets/img/produtos/racao-economica-caes-saco-25kg.webp",
  "./assets/img/produtos/racao-gatos-castrados-granel.webp",
  "./assets/img/produtos/racao-gatos-castrados-saco-10kg.webp",
  "./assets/img/produtos/racao-premium-caes-granel.webp",
  "./assets/img/produtos/racao-premium-caes-saco-15kg.webp",
  "./assets/img/produtos/racao-premium-filhotes-granel.webp",
  "./assets/img/produtos/racao-premium-filhotes-saco-15kg.webp",
  "./assets/img/produtos/sache-gato-salmao-85g.webp",
  "./assets/img/produtos/servico-banho-tosa.webp",
  "./assets/img/produtos/servico-banho.webp",
  "./assets/img/produtos/servico-hidratacao.webp",
  "./assets/img/produtos/servico-tosa-higienica.webp",
  "./assets/img/produtos/servico-tosa.webp",
  "./assets/img/produtos/shampoo-neutro-500ml.webp",
  "./assets/img/produtos/tapete-higienico-30un.webp"
];

var RE_SEMPRE_REDE = /(\.html|\.js|\.css|\.json|\.webmanifest|\/)$/i;

self.addEventListener("install", function (ev) {
  self.skipWaiting();
  ev.waitUntil(
    caches.open(VERSAO).then(function (cache) {
      return cache.addAll(ARQUIVOS);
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

function guardar(req, resp) {
  if (resp && resp.ok && resp.type === "basic") {
    var copia = resp.clone();
    caches.open(VERSAO).then(function (cache) {
      return cache.put(req, copia);
    }).catch(function () {
      /* sem espaço: segue sem cache */
    });
  }
  return resp;
}

function doCache(req) {
  return caches.match(req, { ignoreSearch: true }).then(function (guardado) {
    if (guardado) {
      return guardado;
    }
    if (req.mode === "navigate") {
      return caches.match("./index.html");
    }
    return Response.error();
  });
}

self.addEventListener("fetch", function (ev) {
  var req = ev.request;
  if (req.method !== "GET") {
    return;
  }
  var url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.indexOf("/dados/") >= 0) {
    return; /* fora do site ou dado vivo: vai direto para a rede */
  }
  if (url.pathname.indexOf("/assets/media/") >= 0 || /\.(webm|mp4)$/i.test(url.pathname)) {
    return; /* vídeo e manifesto de mídia: sempre da rede, nunca guardados no celular */
  }
  if (req.mode === "navigate" || RE_SEMPRE_REDE.test(url.pathname)) {
    /* Rede primeiro: o visitante sempre vê a versão publicada; o cache só entra sem internet. */
    ev.respondWith(
      fetch(req.mode === "navigate" ? new Request(req.url, { cache: "no-cache", credentials: "same-origin" })
        : new Request(req, { cache: "no-cache" })).then(function (resp) {
        return guardar(req, resp);
      }).catch(function () {
        return doCache(req);
      })
    );
    return;
  }
  /* Imagens e ícones: cache primeiro (não mudam de conteúdo sem mudar a VERSAO). */
  ev.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (guardado) {
      return guardado || fetch(req).then(function (resp) {
        return guardar(req, resp);
      });
    })
  );
});
