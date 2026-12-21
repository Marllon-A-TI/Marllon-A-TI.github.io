/* Configuração do site do Fluxo. Edite SÓ estes valores antes de publicar.
 * Nenhum segredo ou token fica no código. Contato, fornecedor e instaladores são alterados SÓ aqui.
 * Campo vazio = o site mostra um aviso honesto ou esconde o botão.
 */
(function () {
  "use strict";

  window.FLUXO_SITE_CONFIG = Object.freeze({
    /* Instalador Pet Shop + Banho & Tosa (Windows 10/11 64 bits). */
    urlInstaladorPetShop: "https://github.com/Marllon-A-TI/Marllon-A-TI.github.io/releases/download/v0.15.4-release-petshop/Instalador_Fluxo_PetShop_0.15.4.exe",
    /* Uso interno do Hub (botão de Release). NUNCA aparece para o visitante do site. */
    caminhoLocalInstaladorPetShop: "entregas_instalacao\\Fluxo_PetShop\\Instalador_Fluxo_PetShop_0.15.4.exe",
    versaoInstaladorPetShop: "0.15.4",
    tamanhoInstaladorPetShop: "cerca de 86 MB",
    /* Instalador Hortifrúti & Mercearia (Windows 10/11 64 bits). */
    urlInstaladorHortifruti: "https://github.com/Marllon-A-TI/Marllon-A-TI.github.io/releases/download/v0.15.4-release-hortifruti/Instalador_Fluxo_Hortifruti_0.15.4.exe",
    caminhoLocalInstaladorHortifruti: "entregas_instalacao\\Fluxo_Hortifruti\\Instalador_Fluxo_Hortifruti_0.15.4.exe",
    versaoInstaladorHortifruti: "0.15.4",
    tamanhoInstaladorHortifruti: "cerca de 86 MB",
    /* Instalador Perfumaria & Cosméticos (Windows 10/11 64 bits — release unificada v0.15.0). */
    urlInstaladorPerfumaria: "https://github.com/Marllon-A-TI/Marllon-A-TI.github.io/releases/download/v0.15.4-release-perfumaria/Instalador_Fluxo_Perfumaria_0.15.4.exe",
    caminhoLocalInstaladorPerfumaria: "entregas_instalacao\\Fluxo_Perfumaria\\Instalador_Fluxo_Perfumaria_0.15.4.exe",
    versaoInstaladorPerfumaria: "0.15.4",
    tamanhoInstaladorPerfumaria: "cerca de 86 MB",
    /* Rota pública já existente na fluxo-api-cliente (POST /public/v1/avaliacoes, CORS travado na origem do site). */
    urlApiAvaliacoes: "https://fluxo-api-cliente-45065395815.southamerica-east1.run.app/public/v1/avaliacoes",
    /* Endereço da API pública do checkout web (Cloud Run). */
    urlApiCheckout: "https://fluxo-api-cliente-45065395815.southamerica-east1.run.app",
    /* Endpoint do Controle Remoto do Dono na fluxo-api-cliente (nunca exibir o host técnico .run.app na interface). */
    urlControleRemotoDono: "https://fluxo-api-cliente-45065395815.southamerica-east1.run.app/v1/painel/",
    /* Página /status/: serviços públicos consultados em modo somente leitura (GET /health). A API de pagamentos
     * (webhooks) entra aqui quando o endereço público dela for confirmado; cada novo endereço também precisa ser
     * liberado no connect-src de status/index.html (trava em tools/checar_site_estatico.py). */
    statusServicos: Object.freeze([
      Object.freeze({
        rotulo: "Licenças, pagamento e App do Dono",
        url: "https://fluxo-api-cliente-45065395815.southamerica-east1.run.app"
      })
    ]),
    /* WhatsApp comercial oficial da Equipe de Suporte (só números, 55 + DDD). Exibição formatada pelo site.js. */
    whatsappComercial: "5521975510910",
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
