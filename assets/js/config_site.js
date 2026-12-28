/* Configuração do site do Fluxo. Edite SÓ estes valores antes de publicar.
 * Nenhum segredo ou token fica no código. Contato, fornecedor e instaladores são alterados SÓ aqui.
 * Campo vazio = o site mostra um aviso honesto ou esconde o botão.
 */
(function () {
  "use strict";

  /* Chave única e reversível para trocar o site entre o Cloud Run atual e o domínio próprio
   * (`https://api.erpfluxo.com.br`) assim que o DNS estiver publicado no Registro.br.
   * Padrão hoje: `false` (mantém 100% da produção atual no Cloud Run sem alteração). */
  var USAR_DOMINIO_API_PROPRIO = false;
  var API_BASE_CLOUD_RUN = "https://fluxo-api-cliente-45065395815.southamerica-east1.run.app";
  var API_BASE_DOMINIO_PROPRIO = "https://api.erpfluxo.com.br";
  var apiBaseUrl = USAR_DOMINIO_API_PROPRIO ? API_BASE_DOMINIO_PROPRIO : API_BASE_CLOUD_RUN;

  window.FLUXO_SITE_CONFIG = Object.freeze({
    /* Anúncios pagos: vazio = nenhum script de fora do site. Passo a passo em TRAFEGO_PAGO_IDS.md. */
    META_PIXEL_ID: "",
    GOOGLE_ADS_ID: "",
    GOOGLE_ADS_LABEL_LEAD: "",
    /* Controle central da URL base da API pública (Cloud Run atual <-> https://api.erpfluxo.com.br). */
    usarDominioApiProprio: USAR_DOMINIO_API_PROPRIO,
    apiBaseUrl: apiBaseUrl,
    /* Instalador Pet Shop + Banho & Tosa (Windows 10/11 64 bits). */
    urlInstaladorPetShop: "https://github.com/Marllon-A-TI/Marllon-A-TI.github.io/releases/download/v0.18.0-release-petshop/Instalador_Fluxo_PetShop_0.18.0.exe",
    versaoInstaladorPetShop: "0.18.0",
    tamanhoInstaladorPetShop: "cerca de 95 MB",
    /* Instalador Hortifrúti & Mercearia (Windows 10/11 64 bits). */
    urlInstaladorHortifruti: "https://github.com/Marllon-A-TI/Marllon-A-TI.github.io/releases/download/v0.18.0-release-hortifruti/Instalador_Fluxo_Hortifruti_0.18.0.exe",
    versaoInstaladorHortifruti: "0.18.0",
    tamanhoInstaladorHortifruti: "cerca de 95 MB",
    /* Instalador Perfumaria & Cosméticos (Windows 10/11 64 bits). */
    urlInstaladorPerfumaria: "https://github.com/Marllon-A-TI/Marllon-A-TI.github.io/releases/download/v0.18.0-release-perfumaria/Instalador_Fluxo_Perfumaria_0.18.0.exe",
    versaoInstaladorPerfumaria: "0.18.0",
    tamanhoInstaladorPerfumaria: "cerca de 95 MB",
    /* Instalador Mercado & Mercearia (Windows 10/11 64 bits; primeiro instalador na 0.16.0). */
    urlInstaladorMercado: "https://github.com/Marllon-A-TI/Marllon-A-TI.github.io/releases/download/v0.18.0-release-mercado/Instalador_Fluxo_Mercado_0.18.0.exe",
    versaoInstaladorMercado: "0.18.0",
    tamanhoInstaladorMercado: "cerca de 95 MB",
    /* Instalador Papelaria & Armarinho (Windows 10/11 64 bits; primeiro instalador na 0.16.0). */
    urlInstaladorPapelaria: "https://github.com/Marllon-A-TI/Marllon-A-TI.github.io/releases/download/v0.18.0-release-papelaria/Instalador_Fluxo_Papelaria_0.18.0.exe",
    versaoInstaladorPapelaria: "0.18.0",
    tamanhoInstaladorPapelaria: "cerca de 95 MB",
    /* Instalador Beleza, Barbearia & Estética (Windows 10/11 64 bits; primeiro instalador na 0.16.0). */
    urlInstaladorBeleza: "https://github.com/Marllon-A-TI/Marllon-A-TI.github.io/releases/download/v0.18.0-release-beleza/Instalador_Fluxo_Beleza_0.18.0.exe",
    versaoInstaladorBeleza: "0.18.0",
    tamanhoInstaladorBeleza: "cerca de 95 MB",
    /* Instalador Açaíteria & Sorveteria (Windows 10/11 64 bits; primeiro instalador na 0.16.0). */
    urlInstaladorAcaiteria: "https://github.com/Marllon-A-TI/Marllon-A-TI.github.io/releases/download/v0.18.0-release-acaiteria/Instalador_Fluxo_Acaiteria_0.18.0.exe",
    versaoInstaladorAcaiteria: "0.18.0",
    tamanhoInstaladorAcaiteria: "cerca de 95 MB",
    /* Instalador Material de Construção & Ferragens (Windows 10/11 64 bits; primeiro instalador na 0.17.0). */
    urlInstaladorConstrucao: "https://github.com/Marllon-A-TI/Marllon-A-TI.github.io/releases/download/v0.18.0-release-construcao/Instalador_Fluxo_Construcao_0.18.0.exe",
    versaoInstaladorConstrucao: "0.18.0",
    tamanhoInstaladorConstrucao: "cerca de 95 MB",
    /* Instalador Assistência Técnica & Oficina (Windows 10/11 64 bits; primeiro instalador na 0.17.0). */
    urlInstaladorAssistencia: "https://github.com/Marllon-A-TI/Marllon-A-TI.github.io/releases/download/v0.18.0-release-assistencia/Instalador_Fluxo_Assistencia_0.18.0.exe",
    versaoInstaladorAssistencia: "0.18.0",
    tamanhoInstaladorAssistencia: "cerca de 95 MB",
    /* Instalador Distribuidora de Bebidas & Adega (Windows 10/11 64 bits; primeiro instalador na 0.17.0). */
    urlInstaladorAdega: "https://github.com/Marllon-A-TI/Marllon-A-TI.github.io/releases/download/v0.18.0-release-adega/Instalador_Fluxo_Adega_0.18.0.exe",
    versaoInstaladorAdega: "0.18.0",
    tamanhoInstaladorAdega: "cerca de 95 MB",
    /* Instalador Hamburgueria & Lanchonete (Windows 10/11 64 bits; primeiro instalador na 0.17.0). */
    urlInstaladorLanchonete: "https://github.com/Marllon-A-TI/Marllon-A-TI.github.io/releases/download/v0.18.0-release-lanchonete/Instalador_Fluxo_Lanchonete_0.18.0.exe",
    versaoInstaladorLanchonete: "0.18.0",
    tamanhoInstaladorLanchonete: "cerca de 95 MB",
    /* Instalador Moda, Roupas & Calçados (Windows 10/11 64 bits; primeiro instalador na 0.17.0). */
    urlInstaladorModa: "https://github.com/Marllon-A-TI/Marllon-A-TI.github.io/releases/download/v0.18.0-release-moda/Instalador_Fluxo_Moda_0.18.0.exe",
    versaoInstaladorModa: "0.18.0",
    tamanhoInstaladorModa: "cerca de 95 MB",
    /* Rota pública já existente na fluxo-api-cliente (POST /public/v1/avaliacoes, CORS travado na origem do site). */
    urlApiAvaliacoes: apiBaseUrl + "/public/v1/avaliacoes",
    /* Endereço da API pública do checkout web (Cloud Run ou api.erpfluxo.com.br via apiBaseUrl). */
    urlApiCheckout: apiBaseUrl,
    /* Endpoint do Controle Remoto do Dono na fluxo-api-cliente (nunca exibir o host técnico .run.app na interface). */
    urlControleRemotoDono: apiBaseUrl + "/v1/painel/",
    /* Página /status/: serviços públicos consultados em modo somente leitura (GET /health). A API de pagamentos
     * (webhooks) entra aqui quando o endereço público dela for confirmado; cada novo endereço também precisa ser
     * liberado no connect-src de status/index.html (trava em tools/checar_site_estatico.py). */
    statusServicos: Object.freeze([
      Object.freeze({
        rotulo: "Licenças, pagamento e App do Dono",
        url: apiBaseUrl
      })
    ]),
    /* WhatsApp comercial oficial da Equipe de Suporte (só números, 55 + DDD). Exibição formatada pelo site.js. */
    whatsappComercial: "5521974557023",
    /* Identificação do fornecedor (Decreto 7.962/2013): rodapé de TODAS as páginas.
     * Identidade SÓ institucional (marca, cidade, e-mail comercial e equipe): nenhum nome, documento, foto ou
     * e-mail pessoal no site público. `documento` fica vazio até existir CNPJ (preencher só com "CNPJ ...").
     * O e-mail precisa ser do domínio erpfluxo.com.br (trava em tools/checar_site_estatico.py). */
    fornecedor: Object.freeze({
      marca: "Fluxo",
      documento: "",
      cidade: "São Gonçalo – RJ",
      email: "contato@erpfluxo.com.br",
      atendimento: "Equipe de Suporte das 10h às 20h (horário de Brasília)"
    })
  });
})();
