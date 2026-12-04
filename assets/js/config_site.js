/* Configuração do site do Fluxo. Edite SÓ estes valores antes de publicar.
 * Nenhum segredo, token ou telefone fica no código. Campo vazio = o site mostra um aviso honesto.
 */
(function () {
  "use strict";

  window.FLUXO_SITE_CONFIG = Object.freeze({
    /* ÚNICO lugar do endereço do instalador. Aceita:
     *   - https://.../Instalador_Fluxo_PetShop_0.1.0.exe  (página de downloads publicada), ou
     *   - caminho relativo ao site terminando em .exe       (ex.: "downloads/Instalador_Fluxo_PetShop_0.1.0.exe").
     * Vazio = o botão abre uma janela explicando onde está o .exe gerado + guia + demonstração (nunca clique morto). */
    urlInstaladorPetShop: "https://github.com/Marllon-A-TI/Marllon-A-TI.github.io/releases/download/v0.12.7-release-petshop/Instalador_Fluxo_PetShop_0.1.0.exe",
    /* Onde o gerador local deixa o .exe (mostrado só enquanto não há endereço público). */
    caminhoLocalInstaladorPetShop: "entregas_instalacao\\Fluxo_PetShop\\Instalador_Fluxo_PetShop_0.1.0.exe",
    versaoInstaladorPetShop: "0.1.0",
    tamanhoInstaladorPetShop: "cerca de 60 MB",
    /* Endereço da nuvem que recebe avaliações verificadas. Vazio = formulário em modo prévia. */
    urlApiAvaliacoes: "",
    /* Endereço da API pública do checkout web (Cloud Run). */
    urlApiCheckout: "https://fluxo-api-cliente-45065395815.southamerica-east1.run.app",
    /* E-mail de contato opcional (nunca obrigatório para comprar ou instalar). */
    emailContato: "",
    /* Vídeos reais (MP4). Coloque o arquivo em assets/videos/ e escreva o caminho relativo aqui. */
    videos: Object.freeze({
      vendaRapida: "",
      granelUmClique: "",
      instalacao: ""
    })
  });
})();
