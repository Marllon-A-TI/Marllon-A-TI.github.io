/* Modo offline do site do Fluxo (PWA). Guarda só arquivos estáticos do próprio site.
 * Dados vivos (dados/avaliacoes.json) nunca são guardados: sempre vêm da rede.
 * Mídia (assets/media/: manifesto, .webm/.mp4 e posters) NUNCA entra no precache nem no cache: só baixa no play (4G).
 * Estratégia: páginas e .json vêm da REDE primeiro (o cache só cobre o modo offline). CSS, JS e imagens respondem do
 * cache e se atualizam por trás (a próxima visita já usa o novo). Ficam na rede primeiro o config_site.js (instalador
 * e contato) e tudo de /app-banho-tosa/ (licença do app). A nova versão assume na hora (skipWaiting + clients.claim)
 * e apaga os caches antigos do SITE, sem tocar no cache "fluxo-bt-espelho-v1" (trava das 24h do app no celular).
 * v0.13.9: Central de Ajuda (/ajuda/) no modo offline.
 * v0.13.11: aviso do Edge ("Manter mesmo assim") na janela de download e no guia.
 * v0.13.26: comerciais oficiais com áudio (#comerciais); vídeos seguem fora do cache (só baixam no play).
 * v0.13.27: seção e arquivos dos 3 vídeos antigos mudos removidos; ficam só os 5 comerciais oficiais.
 * v0.13.28: checkout multi-lojas (1/2/3 lojas + 4+ equipe), guia Windows 10/11 64 bits com links oficiais Microsoft.
 * v0.13.32: app instalável do Banho & Tosa no celular (/app-banho-tosa/) funcionando sem internet com ponte .json.
 * v0.13.33: aba Caixa completa + atalho Caixa hoje no topo + WhatsApp opcional nos Avisos no /app-banho-tosa/.
 * v0.13.38: Onda 3 do PWA Banho & Tosa — segurança/licença em IndexedDB + relógio monotônico, zero sobreposição barra inferior, pacotes de banho, recibo WhatsApp C7, radar sumidos, meta diária e ponte .json v2.
 * v0.13.47: provas visuais reais (/por-dentro/ + lightbox "Ver na tela"); as .webp de assets/img/provas/ NÃO entram no
 *   precache (primeiro download offline enxuto): ficam no cache sob demanda (responde do cache e atualiza por trás).
 * v0.15.1: App do Parceiro (/parceiro/): só arquivos estáticos entram no cache; as chamadas /public/v1/parceiro* vão SEMPRE direto
 *   para a rede (nunca guardamos saldo, extrato ou sessão no aparelho). Rastreio ?parc= guardado só no localStorage da página.
 * v0.15.3: App do Dono v2 (/dono/: lote Multi-Lojas e Novo/Editar produto), pedido de horário do Banho & Tosa
 *   (/banho-tosa/agendar/, noindex) e /status/. As chamadas /public/v1/dono* e o /health consultado pelo /status/ vão
 *   SEMPRE direto para a rede (nunca guardamos sessão, catálogo, comandos nem o estado dos serviços no aparelho).
 *   O cache "fluxo-bt-espelho-v1" do app do Banho & Tosa segue intacto.
 * v0.15.4: Catálogo Online da loja (/loja/), Portal do Contador Parceiro (/contador/) e App do Parceiro v2 (perfis e equipe).
 *   As chamadas /public/v1/loja/* e /public/v1/contador* vão SEMPRE direto para a rede (nunca guardamos catálogo,
 *   lista de lojas autorizadas nem pacotes fiscais no aparelho); só a casca estática das duas páginas entra no cache.
 * Final-B1b: 404.html própria, demos com connect-src da api-cliente e App do Banho & Tosa na versão 0.15.4.
 * Final-B3: contraste >= 4,5:1 nas demos, no app, na loja e nos portais; títulos da Ajuda com 44px de toque.
 * Etapa 4.1: Fluxo Mercado & Mercearia (/mercado/ e /demo/mercado/).
 * Etapa 4.2: Fluxo Papelaria & Armarinho (/papelaria/ e /demo/papelaria/).
 * Etapa 3-B: /equipamentos/ v2 (18 itens x 8 vertentes, 18 SVGs locais, Kit Sugerido e Lista WhatsApp;
 *   /v1/publico/equipamentos vai direto pela rede, mantendo fallback instantâneo do JSON local).
 * Etapa 4.3: Fluxo Beleza, Barbearia & Estética (/beleza/, /demo/beleza/ e /salao/agendar/).
 * Etapa 4.4: Fluxo Açaíteria & Sorveteria (/acaiteria/ e /demo/acaiteria/).
 * Extra-4: Fluxo Camelô & Ambulante (/camelo/, /demo/camelo/ e /app-camelo/). O app abre SEMPRE do que está guardado,
 *   inteiro e da mesma versão: na rua com sinal ruim ele não pode esperar a rede. Só troca quando a VERSAO muda.
 * Extra-3: Central /ferramentas/ com 4 calculadoras gratuitas por nicho em centavos inteiros (assets/js/ferramentas.js).
 * Cliques-B: /loja/ com capa, logo, aberto/fechado, ordenação e "Sobre a loja"; agendamento do Beleza lendo os horários
 *   da nuvem; contraste nas demos. A imagem assets/img/previa-catalogo.png é só para a prévia do WhatsApp (fora do precache).
 * Etapa 5B-1: links dos 7 instaladores 0.16.0 (fim do "em preparação"), novidades da 0.16.0 em /changelog/ e /status/.
 * Dia 2 da v0.17.0: Fluxo Moda, Roupas & Calçados (/moda/ e /demo/moda/), Fluxo Material de Construção & Ferragens
 * (/construcao/ e /demo/construcao/), Fluxo Assistência Técnica & Oficina (/assistencia/ e /demo/assistencia/),
 * Fluxo Distribuidora de Bebidas & Adega (/adega/ e /demo/adega/) e Fluxo Hamburgueria & Lanchonete (/lanchonete/ e /demo/lanchonete/), com os 12 instaladores publicados.
 * Consolidação da v0.17.0: menu curto igual em todas as páginas, logo própria nas demos, prévia de link (assets/img/og/, fora do
 *   precache) e gancho dos vídeos por sistema (dados/videos_vertentes.json, sempre da rede).
 * Os 5 comerciais v3.2 do Fluxo Banho & Tosa, com legendas, só em /banho-tosa/, e 3 telas novas do salão em /por-dentro/.
 * Painel suspenso de "Sistemas" no menu, página própria do Combo Pet (/combo-pet/) e tabela das 15 ofertas (/comparar/).
 * Barra do topo larga com Equipamentos e Testar grátis, 15 páginas no mesmo padrão e conversao.js (anúncios, desligado sem IDs).
 * Endereço de página sem a barra final ("/adega") volta a abrir para quem já tem o modo offline instalado.
 * Guia /equipamentos/ v3: 50 itens x 15 lojas, ficha educativa, busca e lista de compras. Os desenhos entram no modo offline; as fotos
 *   de assets/img/equipamentos/fotos/ não (são pesadas): entram no cache quando aparecem.
 * Ao mudar qualquer arquivo, troque a VERSAO (o publicador do Hub já troca sozinho).
 */
"use strict";

var VERSAO = "fluxo-site-v2026-12-28-videos1";
/* Caches que não são do modo offline do site e nunca podem ser apagados (prazo do teste grátis dos apps de celular). */
var CACHES_PRESERVADOS = ["fluxo-bt-espelho-v1", "fluxo-camelo-espelho-v1"];
var ARQUIVOS = [
  "./assets/img/marcas/acaiteria.svg",
  "./assets/img/marcas/adega.svg",
  "./assets/img/marcas/assistencia.svg",
  "./assets/img/marcas/beleza.svg",
  "./assets/img/marcas/construcao.svg",
  "./assets/img/marcas/hortifruti.svg",
  "./assets/img/marcas/lanchonete.svg",
  "./assets/img/marcas/mercado.svg",
  "./assets/img/marcas/moda.svg",
  "./assets/img/marcas/papelaria.svg",
  "./assets/img/marcas/perfumaria.svg",
  "./assets/js/conversao.js",
  "./assets/js/videos_vertente.js",
  "./acaiteria/index.html",
  "./camelo/index.html",
  "./combo-pet/index.html",
  "./comparar/index.html",
  "./construcao/index.html",
  "./assets/css/demo_construcao.css",
  "./assets/js/demo_construcao.js",
  "./demo/construcao/index.html",
  "./assets/img/construcao/cimento.svg",
  "./assets/img/construcao/eletrica.svg",
  "./assets/img/construcao/ferramenta.svg",
  "./assets/img/construcao/hidraulica.svg",
  "./assets/img/construcao/parafuso.svg",
  "./assets/img/construcao/piso.svg",
  "./assets/img/construcao/tinta.svg",
  "./assistencia/index.html",
  "./assets/css/demo_assistencia.css",
  "./assets/js/demo_assistencia.js",
  "./demo/assistencia/index.html",
  "./assets/img/assistencia/bateria.svg",
  "./assets/img/assistencia/cabo.svg",
  "./assets/img/assistencia/placa.svg",
  "./assets/img/assistencia/tela.svg",
  "./adega/index.html",
  "./assets/css/demo_adega.css",
  "./assets/js/demo_adega.js",
  "./demo/adega/index.html",
  "./assets/img/adega/garrafa.svg",
  "./assets/img/adega/lata.svg",
  "./assets/img/adega/destilado.svg",
  "./assets/img/adega/gelo.svg",
  "./assets/img/adega/combo.svg",
  "./lanchonete/index.html",
  "./assets/css/demo_lanchonete.css",
  "./assets/js/demo_lanchonete.js",
  "./demo/lanchonete/index.html",
  "./assets/img/lanchonete/lanche.svg",
  "./assets/img/lanchonete/hotdog.svg",
  "./assets/img/lanchonete/batata.svg",
  "./assets/img/lanchonete/bebida.svg",
  "./assets/img/lanchonete/sobremesa.svg",
  "./moda/index.html",
  "./ajuda/index.html",
  "./app-banho-tosa/app_bt.css",
  "./app-banho-tosa/app_bt.js",
  "./app-banho-tosa/icone-bt-192.png",
  "./app-banho-tosa/icone-bt-512.png",
  "./app-banho-tosa/icone-bt-maskable-512.png",
  "./app-banho-tosa/icone-bt.svg",
  "./app-banho-tosa/index.html",
  "./app-banho-tosa/manifest.webmanifest",
  "./app-camelo/app_camelo.css",
  "./app-camelo/app_camelo.js",
  "./app-camelo/icone-camelo-192.png",
  "./app-camelo/icone-camelo-512.png",
  "./app-camelo/icone-camelo-maskable-512.png",
  "./app-camelo/icone-camelo.svg",
  "./app-camelo/index.html",
  "./app-camelo/manifest.webmanifest",
  "./app-camelo/nucleo_camelo.js",
  "./app-camelo/telas_camelo.js",
  "./assets/css/ajuda.css",
  "./assets/css/assinar.css",
  "./assets/css/camelo.css",
  "./assets/css/completo.css",
  "./assets/css/demo.css",
  "./assets/css/demo_acaiteria.css",
  "./assets/css/demo_moda.css",
  "./assets/css/demo_beleza.css",
  "./assets/css/demo_camelo.css",
  "./assets/css/demo_hortifruti.css",
  "./assets/css/demo_mercado.css",
  "./assets/css/demo_papelaria.css",
  "./assets/css/demo_perfumaria.css",
  "./assets/css/dono.css",
  "./assets/css/editorial.css",
  "./assets/css/seo.css",
  "./assets/css/site.css",
  "./assets/img/favicon.svg",
  "./assets/img/hortifruti/abacaxi-perola.svg",
  "./assets/img/hortifruti/alface-crespa.svg",
  "./assets/img/hortifruti/alho-roxo.svg",
  "./assets/img/hortifruti/arroz-5kg.svg",
  "./assets/img/hortifruti/azeite-500ml.svg",
  "./assets/img/hortifruti/banana-prata.svg",
  "./assets/img/hortifruti/batata-inglesa.svg",
  "./assets/img/hortifruti/cebola-pera.svg",
  "./assets/img/hortifruti/cenoura.svg",
  "./assets/img/hortifruti/cheiro-verde.svg",
  "./assets/img/hortifruti/feijao-1kg.svg",
  "./assets/img/hortifruti/laranja-pera.svg",
  "./assets/img/hortifruti/limao-taiti.svg",
  "./assets/img/hortifruti/maca-gala.svg",
  "./assets/img/hortifruti/mamao-formosa.svg",
  "./assets/img/hortifruti/manga-palmer.svg",
  "./assets/img/hortifruti/melancia.svg",
  "./assets/img/hortifruti/morango.svg",
  "./assets/img/hortifruti/ovos-brancos.svg",
  "./assets/img/hortifruti/tomate-italiano.svg",
  "./assets/img/ic-acessorio.svg",
  "./assets/img/ic-brinquedo.svg",
  "./assets/img/ic-higiene.svg",
  "./assets/img/ic-petisco.svg",
  "./assets/img/ic-racao-granel.svg",
  "./assets/img/ic-racao-saco.svg",
  "./assets/img/ic-saude.svg",
  "./assets/img/icone-app-maskable.svg",
  "./assets/img/icone-app.svg",
  "./assets/img/logo-fluxo.svg",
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
  "./assets/js/ajuda.js",
  "./assets/js/assinar.js",
  "./assets/js/avaliar.js",
  "./assets/js/config_site.js",
  "./assets/js/creditos_fotos.js",
  "./assets/js/demo.js",
  "./assets/js/demo_acaiteria.js",
  "./assets/js/demo_moda.js",
  "./assets/js/demo_banho_tosa.js",
  "./assets/js/demo_hortifruti.js",
  "./assets/js/diagnostico.js",
  "./assets/js/dono.js",
  "./assets/js/editorial.js",
  "./assets/js/ferramentas.js",
  "./assets/js/fotos_produtos.js",
  "./assets/js/promocoes_estado.js",
  "./assets/js/provas_lightbox.js",
  "./assets/js/qrcode_svg.js",
  "./assets/js/site.js",
  "./assets/vendor/bootstrap/bootstrap.min.css",
  "./assets/vendor/fluxo-erp/app.css",
  "./assets/vendor/fluxo-erp/logo.svg",
  "./assinar/index.html",
  "./avaliar/index.html",
  "./baixar/index.html",
  "./banho-tosa/agendar/agendar.css",
  "./banho-tosa/agendar/agendar.js",
  "./banho-tosa/agendar/index.html",
  "./banho-tosa/index.html",
  "./beleza/index.html",
  "./changelog/index.html",
  "./contador/contador.css",
  "./contador/contador.js",
  "./contador/index.html",
  "./demo/acaiteria/index.html",
  "./demo/moda/index.html",
  "./demo/banho-tosa/index.html",
  "./demo/beleza/index.html",
  "./demo/camelo/index.html",
  "./demo/hortifruti/index.html",
  "./demo/mercado/index.html",
  "./demo/papelaria/index.html",
  "./demo/petshop/index.html",
  "./diagnostico/index.html",
  "./dono/index.html",
  "./dono/manifest.webmanifest",
  "./ferramentas/index.html",
  "./guias/controle-racao-granel/index.html",
  "./guias/gestao-banho-tosa-sem-bagunca/index.html",
  "./guias/index.html",
  "./guias/lucro-real-taxa-maquininha/index.html",
  "./guias/sistema-offline-pet-shop-nfce-rj/index.html",
  "./hortifruti/index.html",
  "./mercado/index.html",
  "./papelaria/index.html",
  "./index.html",
  "./loja/index.html",
  "./loja/loja.css",
  "./loja/loja.js",
  "./manifest.webmanifest",
  "./parceiro/icone-parceiro-maskable.svg",
  "./parceiro/icone-parceiro.svg",
  "./parceiro/index.html",
  "./parceiro/manifest.webmanifest",
  "./parceiro/parceiro.css",
  "./parceiro/parceiro.js",
  "./petshop/guia-instalacao-petshop.html",
  "./petshop/index.html",
  "./por-dentro/index.html",
  "./privacidade/index.html",
  "./promocoes/index.html",
  "./rj/cidades/angra-dos-reis/index.html",
  "./rj/cidades/barra-mansa/index.html",
  "./rj/cidades/belford-roxo/index.html",
  "./rj/cidades/cabo-frio/index.html",
  "./rj/cidades/campos-dos-goytacazes/index.html",
  "./rj/cidades/duque-de-caxias/index.html",
  "./rj/cidades/itaborai/index.html",
  "./rj/cidades/macae/index.html",
  "./rj/cidades/mage/index.html",
  "./rj/cidades/marica/index.html",
  "./rj/cidades/mesquita/index.html",
  "./rj/cidades/niteroi/index.html",
  "./rj/cidades/nova-friburgo/index.html",
  "./rj/cidades/nova-iguacu/index.html",
  "./rj/cidades/petropolis/index.html",
  "./rj/cidades/rio-de-janeiro/index.html",
  "./rj/cidades/sao-goncalo/index.html",
  "./rj/cidades/sao-joao-de-meriti/index.html",
  "./rj/cidades/teresopolis/index.html",
  "./rj/cidades/volta-redonda/index.html",
  "./rj/costa-verde/index.html",
  "./rj/index.html",
  "./rj/leste-fluminense/index.html",
  "./rj/metropolitana/index.html",
  "./rj/noroeste-fluminense/index.html",
  "./rj/norte-fluminense/index.html",
  "./rj/regiao-dos-lagos/index.html",
  "./rj/serrana/index.html",
  "./rj/sul-fluminense/index.html",
  "./salao/agendar/agendar.css",
  "./salao/agendar/agendar.js",
  "./salao/agendar/index.html",
  "./seguranca/index.html",
  "./status/index.html",
  "./status/status.css",
  "./status/status.js",
  "./assets/img/mercado/acucar-1kg.svg",
  "./assets/img/mercado/agua-500ml.svg",
  "./assets/img/mercado/arroz-5kg.svg",
  "./assets/img/mercado/biscoito-chocolate.svg",
  "./assets/img/mercado/biscoito-morango.svg",
  "./assets/img/mercado/cafe-500g.svg",
  "./assets/img/mercado/cerveja-pilsen.svg",
  "./assets/img/mercado/cerveja-puro-malte.svg",
  "./assets/img/mercado/detergente.svg",
  "./assets/img/mercado/farinha-trigo.svg",
  "./assets/img/mercado/feijao-1kg.svg",
  "./assets/img/mercado/iogurte-morango.svg",
  "./assets/img/mercado/leite-1l.svg",
  "./assets/img/mercado/macarrao-500g.svg",
  "./assets/img/mercado/molho-tomate.svg",
  "./assets/img/mercado/mussarela.svg",
  "./assets/img/mercado/oleo-900ml.svg",
  "./assets/img/mercado/pao-frances.svg",
  "./assets/img/mercado/papel-higienico.svg",
  "./assets/img/mercado/presunto.svg",
  "./assets/img/mercado/refri-cola-2l.svg",
  "./assets/img/mercado/refri-cola-lata.svg",
  "./assets/img/mercado/refri-guarana-lata.svg",
  "./assets/img/mercado/refri-laranja-lata.svg",
  "./assets/img/mercado/suco-uva.svg",
  "./assets/img/moda/bolsa.svg",
  "./assets/img/moda/calca.svg",
  "./assets/img/moda/camiseta.svg",
  "./assets/img/moda/casaco.svg",
  "./assets/img/moda/tenis.svg",
  "./assets/img/moda/vestido.svg",
  "./assets/img/papelaria/apontador.svg",
  "./assets/img/papelaria/borracha-branca.svg",
  "./assets/img/papelaria/botao-colorido.svg",
  "./assets/img/papelaria/caderno-10m.svg",
  "./assets/img/papelaria/caderno-brochura.svg",
  "./assets/img/papelaria/caneta-azul.svg",
  "./assets/img/papelaria/caneta-preta.svg",
  "./assets/img/papelaria/cola-branca.svg",
  "./assets/img/papelaria/elastico-branco.svg",
  "./assets/img/papelaria/encadernacao.svg",
  "./assets/img/papelaria/estojo-duplo.svg",
  "./assets/img/papelaria/fita-cetim.svg",
  "./assets/img/papelaria/lapis-cor-24.svg",
  "./assets/img/papelaria/lapis-grafite.svg",
  "./assets/img/papelaria/linha-costura.svg",
  "./assets/img/papelaria/marca-texto.svg",
  "./assets/img/papelaria/mochila-escolar.svg",
  "./assets/img/papelaria/pasta-elastico.svg",
  "./assets/img/papelaria/plastificacao.svg",
  "./assets/img/papelaria/regua-30cm.svg",
  "./assets/img/papelaria/renda-guipir.svg",
  "./assets/img/papelaria/sulfite-a4.svg",
  "./assets/img/papelaria/tesoura-escolar.svg",
  "./assets/img/papelaria/xerox-cor.svg",
  "./assets/img/papelaria/xerox-pb.svg",
  "./assets/img/perfumaria/base_liquida.svg",
  "./assets/img/perfumaria/batom_matte.svg",
  "./assets/img/perfumaria/body_splash.svg",
  "./assets/img/perfumaria/colonia_fresca.svg",
  "./assets/img/perfumaria/creme_maos.svg",
  "./assets/img/perfumaria/hidratante_ameixa.svg",
  "./assets/img/perfumaria/hidratante_macadamia.svg",
  "./assets/img/perfumaria/kit_autocuidado.svg",
  "./assets/img/perfumaria/kit_presente_luxo.svg",
  "./assets/img/perfumaria/mascara_capilar.svg",
  "./assets/img/perfumaria/mascara_cilios.svg",
  "./assets/img/perfumaria/oleo_capilar.svg",
  "./assets/img/perfumaria/paleta_sombras.svg",
  "./assets/img/perfumaria/perfume_amadeirado.svg",
  "./assets/img/perfumaria/perfume_floral.svg",
  "./assets/img/perfumaria/perfume_intenso.svg",
  "./assets/img/perfumaria/sacola_presente.svg",
  "./assets/img/perfumaria/vale_presente.svg",
  "./assets/js/demo_beleza.js",
  "./assets/js/demo_camelo.js",
  "./assets/js/demo_mercado.js",
  "./assets/js/demo_papelaria.js",
  "./assets/js/demo_perfumaria.js",
  "./demo/perfumaria/index.html",
  "./perfumaria/index.html",
  "./termos/index.html",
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
  "./assets/img/produtos/tapete-higienico-30un.webp",
  "./assets/css/vitrine.css",
  "./assets/js/equipamentos.js",
  "./assets/data/equipamentos_recomendados.json",
  "./comparativo/index.html",
  "./equipamentos/index.html",
  "./migrar/index.html",
  "./assets/img/equipamentos/aplicador-tag.svg",
  "./assets/img/equipamentos/bag-delivery.svg",
  "./assets/img/equipamentos/balanca-etiquetadora.svg",
  "./assets/img/equipamentos/balanca.svg",
  "./assets/img/equipamentos/bobina.svg",
  "./assets/img/equipamentos/bobina58.svg",
  "./assets/img/equipamentos/carrinho-carga.svg",
  "./assets/img/equipamentos/copo-acai.svg",
  "./assets/img/equipamentos/descartaveis.svg",
  "./assets/img/equipamentos/display-qr.svg",
  "./assets/img/equipamentos/embalagem-lanche.svg",
  "./assets/img/equipamentos/embalagem-presente.svg",
  "./assets/img/equipamentos/encadernadora.svg",
  "./assets/img/equipamentos/espirais.svg",
  "./assets/img/equipamentos/estacao-solda.svg",
  "./assets/img/equipamentos/estanho-solda.svg",
  "./assets/img/equipamentos/etiqueta-balanca.svg",
  "./assets/img/equipamentos/etiqueta-os.svg",
  "./assets/img/equipamentos/etiquetadora.svg",
  "./assets/img/equipamentos/gaveta.svg",
  "./assets/img/equipamentos/impressora-bluetooth.svg",
  "./assets/img/equipamentos/impressora-cozinha.svg",
  "./assets/img/equipamentos/impressora-etiqueta.svg",
  "./assets/img/equipamentos/impressora58.svg",
  "./assets/img/equipamentos/impressora80.svg",
  "./assets/img/equipamentos/laminas-tosa.svg",
  "./assets/img/equipamentos/leitor-mesa.svg",
  "./assets/img/equipamentos/leitor-sem-fio.svg",
  "./assets/img/equipamentos/leitor.svg",
  "./assets/img/equipamentos/manta-esd.svg",
  "./assets/img/equipamentos/maquina-tosa.svg",
  "./assets/img/equipamentos/medidor-fios.svg",
  "./assets/img/equipamentos/mini-pc.svg",
  "./assets/img/equipamentos/nobreak.svg",
  "./assets/img/equipamentos/papel-a4.svg",
  "./assets/img/equipamentos/pinos-tags.svg",
  "./assets/img/equipamentos/placa-preco.svg",
  "./assets/img/equipamentos/plastificadora.svg",
  "./assets/img/equipamentos/pochete.svg",
  "./assets/img/equipamentos/polaseal.svg",
  "./assets/img/equipamentos/power-bank.svg",
  "./assets/img/equipamentos/ring-light.svg",
  "./assets/img/equipamentos/rolos-adesiva.svg",
  "./assets/img/equipamentos/rolos-mx5500.svg",
  "./assets/img/equipamentos/saco-picotado.svg",
  "./assets/img/equipamentos/seladora.svg",
  "./assets/img/equipamentos/shampoo-pet.svg",
  "./assets/img/equipamentos/soprador.svg",
  "./assets/img/equipamentos/suporte-tablet.svg",
  "./assets/img/equipamentos/suporte.svg"
];

var RE_SEMPRE_REDE = /(\.html|\.json|\.webmanifest|\/|\/config_site\.js)$/i;

self.addEventListener("install", function (ev) {
  self.skipWaiting();
  ev.waitUntil(
    caches.open(VERSAO).then(function (cache) {
      /* confere com o servidor: a cópia do navegador pode ser da versão anterior */
      return cache.addAll(ARQUIVOS.map(function (a) { return new Request(a, { cache: "no-cache" }); }));
    })
  );
});

self.addEventListener("activate", function (ev) {
  ev.waitUntil(
    caches.keys().then(function (nomes) {
      return Promise.all(nomes.filter(function (n) {
        return n !== VERSAO && CACHES_PRESERVADOS.indexOf(n) < 0;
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

function doSite(req) {
  return caches.open(VERSAO).then(function (cache) {
    return cache.match(req, { ignoreSearch: true });
  });
}

function doCache(req) {
  return doSite(req).then(function (guardado) {
    if (guardado) {
      return guardado;
    }
    var caminho = new URL(req.url).pathname;
    if (caminho.charAt(caminho.length - 1) === "/") {
      /* endereço limpo (/petshop/) sem internet: a página guardada é o index.html da pasta */
      return doSite(new Request(new URL("index.html", req.url.split(/[?#]/)[0]).href)).then(function (pagina) {
        return pagina || caches.match("./index.html");
      });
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
  if (url.pathname.indexOf("/public/v1/parceiro") >= 0) {
    return; /* App do Parceiro: dados financeiros e sessão NUNCA passam pelo cache (rede direta) */
  }
  if (url.pathname.indexOf("/public/v1/contador") >= 0 || url.pathname.indexOf("/public/v1/loja/") >= 0) {
    return; /* Catálogo online da loja e Portal do Contador (sessão, lojas autorizadas, pacotes fiscais): só rede, nunca cache */
  }
  if (url.pathname.indexOf("/public/v1/dono") >= 0 || url.pathname === "/health" || url.pathname.indexOf("/public/v1/agendar/") >= 0 || url.pathname.indexOf("/v1/publico/equipamentos") >= 0) {
    return; /* App do Dono, autoagendamento público, equipamentos vivos e /status/: só rede, nunca cache */
  }
  if (url.origin !== self.location.origin || url.pathname.indexOf("/dados/") >= 0) {
    return; /* fora do site ou dado vivo: vai direto para a rede */
  }
  if (url.pathname.indexOf("/assets/media/") >= 0 || /\.(webm|mp4)$/i.test(url.pathname)) {
    return; /* vídeo e manifesto de mídia: sempre da rede, nunca guardados no celular */
  }
  if (url.pathname.indexOf("/app-camelo/") >= 0 || (req.mode !== "navigate" && String(req.referrer).indexOf("/app-camelo/") >= 0)) {
    /* App do Camelô (e o que ele carrega): guardado primeiro, sem esperar o sinal da rua. */
    var alvo = url.pathname.charAt(url.pathname.length - 1) === "/" ? new Request(url.origin + url.pathname + "index.html") : req;
    ev.respondWith(
      doSite(alvo).then(function (guardado) {
        return guardado || fetch(req).then(function (resp) {
          return guardar(req, resp);
        });
      })
    );
    return;
  }
  if (req.mode === "navigate" || RE_SEMPRE_REDE.test(url.pathname) || url.pathname.indexOf("/app-banho-tosa/") >= 0) {
    /* Rede primeiro: o visitante sempre vê a versão publicada; o cache só entra sem internet. */
    ev.respondWith(
      fetch(req.mode === "navigate" ? new Request(req.url, { cache: "no-cache", credentials: "same-origin" })
        : new Request(req, { cache: "no-cache" })).then(function (resp) {
        if (req.mode === "navigate" && resp.redirected) {
          return Response.redirect(resp.url, 302); /* "/adega" → "/adega/": o navegador recusa a resposta já redirecionada */
        }
        return guardar(req, resp);
      }).catch(function () {
        return doCache(req);
      })
    );
    return;
  }
  /* CSS, JS e imagens: responde na hora com o que está guardado e atualiza por trás. */
  var daRede = fetch(new Request(req, { cache: "no-cache" })).then(function (resp) {
    return guardar(req, resp);
  });
  ev.waitUntil(daRede.catch(function () {
    /* sem internet: fica a cópia guardada */
  }));
  ev.respondWith(
    doSite(req).then(function (guardado) {
      return guardado || daRede;
    })
  );
});
