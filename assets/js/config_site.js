/* Configuração do site do Fluxo. Edite SÓ estes valores antes de publicar.
 * Nenhum segredo, token ou telefone fica no código. Campo vazio = o site mostra um aviso honesto.
 */
(function () {
  "use strict";

  window.FLUXO_SITE_CONFIG = Object.freeze({
    /* ÚNICO lugar do endereço do instalador. Aceita:
     *   - https://.../Instalador_Fluxo_PetShop_0.12.7.exe  (página de downloads publicada), ou
     *   - caminho relativo ao site terminando em .exe       (ex.: "downloads/Instalador_Fluxo_PetShop_0.12.7.exe").
     * Vazio = o botão abre uma janela explicando onde está o .exe gerado + guia + demonstração (nunca clique morto). */
    urlInstaladorPetShop: "https://github.com/Marllon-A-TI/Marllon-A-TI.github.io/releases/download/v0.13.27-release-petshop/Instalador_Fluxo_PetShop_0.13.27.exe",
    /* Uso interno do Hub (botão de Release). NUNCA aparece para o visitante do site. */
    caminhoLocalInstaladorPetShop: "entregas_instalacao\\Fluxo_PetShop\\Instalador_Fluxo_PetShop_0.13.27.exe",
    versaoInstaladorPetShop: "0.13.27",
    tamanhoInstaladorPetShop: "cerca de 18 MB",
    /* Rota pública já existente na fluxo-api-cliente (POST /public/v1/avaliacoes, CORS travado na origem do site).
     * Vazio = o formulário avisa com honestidade que o envio está desligado (nunca finge sucesso). */
    urlApiAvaliacoes: "https://fluxo-api-cliente-45065395815.southamerica-east1.run.app/public/v1/avaliacoes",
    /* Endereço da API pública do checkout web (Cloud Run). */
    urlApiCheckout: "https://fluxo-api-cliente-45065395815.southamerica-east1.run.app",
    /* Identificação do fornecedor (Decreto 7.962/2013), mostrada no rodapé de TODAS as páginas.
     * TROQUE AQUI quando o e-mail oficial e o CNPJ estiverem prontos (preencha `documento` com o CNPJ);
     * nenhuma outra página precisa ser editada. */
    fornecedor: Object.freeze({
      responsavel: "Marllon",
      documento: "",
      cidade: "São Gonçalo – RJ",
      email: "marllon.araujo.ti@gmail.com",
      atendimento: "Robôs 24h · atendimento humano das 10h às 20h (horário de Brasília)"
    })
  });
})();
