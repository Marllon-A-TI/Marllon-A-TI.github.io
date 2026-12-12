/* Configuração do site do Fluxo. Edite SÓ estes valores antes de publicar.
 * Nenhum segredo ou token fica no código. Contato, fornecedor e instalador são alterados SÓ aqui.
 * Campo vazio = o site mostra um aviso honesto ou esconde o botão.
 */
(function () {
  "use strict";

  window.FLUXO_SITE_CONFIG = Object.freeze({
    /* ÚNICO lugar do endereço do instalador. Aceita:
     *   - https://.../Instalador_Fluxo_PetShop_0.12.7.exe  (página de downloads publicada), ou
     *   - caminho relativo ao site terminando em .exe       (ex.: "downloads/Instalador_Fluxo_PetShop_0.12.7.exe").
     * Vazio = o botão abre uma janela explicando onde está o .exe gerado + guia + demonstração (nunca clique morto). */
    urlInstaladorPetShop: "https://github.com/Marllon-A-TI/Marllon-A-TI.github.io/releases/download/v0.13.43-release-petshop/Instalador_Fluxo_PetShop_0.13.43.exe",
    /* Uso interno do Hub (botão de Release). NUNCA aparece para o visitante do site. */
    caminhoLocalInstaladorPetShop: "entregas_instalacao\\Fluxo_PetShop\\Instalador_Fluxo_PetShop_0.13.43.exe",
    versaoInstaladorPetShop: "0.13.43",
    tamanhoInstaladorPetShop: "cerca de 18 MB",
    /* Rota pública já existente na fluxo-api-cliente (POST /public/v1/avaliacoes, CORS travado na origem do site).
     * Vazio = o formulário avisa com honestidade que o envio está desligado (nunca finge sucesso). */
    urlApiAvaliacoes: "https://fluxo-api-cliente-45065395815.southamerica-east1.run.app/public/v1/avaliacoes",
    /* Endereço da API pública do checkout web (Cloud Run). */
    urlApiCheckout: "https://fluxo-api-cliente-45065395815.southamerica-east1.run.app",
    /* WhatsApp comercial da Equipe de Suporte (OPCIONAL, nunca número pessoal): só números, com 55 + DDD
     * (12 ou 13 dígitos). Vazio = o botão de WhatsApp não aparece e o "Falar com a equipe" abre o e-mail. */
    whatsappComercial: "",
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
