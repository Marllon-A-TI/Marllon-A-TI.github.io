/* Demonstração do Fluxo Camelô & Ambulante. Usa o mesmo motor e as mesmas telas do aplicativo (/app-camelo/), com uma
 * banca fictícia guardada só nesta aba (sessionStorage). O que se digita não vai para a internet e o WhatsApp não abre. */
(function () {
  "use strict";

  var CHAVE = "fluxo_demo_camelo_v1";
  var N = window.FluxoCameloNucleo;
  var T = window.FluxoCameloTelas;
  var h = T.h;
  var demo = null; /* {dados, passo, feito, fechado} */
  var telas = null;

  var PASSOS = [
    {
      aba: "vender", titulo: "Venda em 2 toques, com troco",
      texto: "Toque em Capinha de celular e depois em Dinheiro. A venda já fica anotada: escolha a nota de R$ 50 e veja o troco.",
      feito: "Pronto! 2 toques, troco certo e 1 capinha a menos na sua mercadoria.",
      alvos: [".barra-venda [data-pagar=\"dinheiro\"]", "[data-item=\"1\"]"], evento: "recebimento-fechado"
    },
    {
      aba: "compras", titulo: "Compra no atacado",
      texto: "Você comprou 20 garrafinhas por R$ 120,00. Toque em Preencher para mim, veja o custo de cada uma e guarde a compra.",
      feito: "Cada garrafinha custou R$ 6,00. Ao vender, o aplicativo separa esse valor para você repor.",
      alvos: ["[data-form=\"compra\"] [type=\"submit\"]"], evento: "compra", ajuda: preencherCompra
    },
    {
      aba: "fiado", titulo: "Cobrar o fiado sem constrangimento",
      texto: "Dona Célia ficou devendo. Toque em Cobrar no WhatsApp para ver a mensagem que já sai pronta.",
      feito: "A mensagem sai pronta e educada. Quando ela pagar, toque em Recebi: pode ser tudo ou só uma parte.",
      alvos: ["[data-cobrar]"], evento: "cobranca"
    },
    {
      aba: "hoje", titulo: "Lucro livre de verdade",
      texto: "Aqui o dinheiro que entrou aparece separado: o que é para repor mercadoria, o que foi gasto na rua e o que sobra para casa.",
      feito: "", alvos: [".lucro-livre"], evento: ""
    }
  ];

  function $(id) {
    return document.getElementById(id);
  }

  function bancaFicticia() {
    var e = N.dadosVazios();
    var t = Date.now();
    function lote(nome, qtd, total, preco) {
      return N.registrarCompra(e, { nome: nome, qtd: qtd, total_centavos: total, preco_centavos: preco }, t).produto_id;
    }
    function venda(id, qtd, preco, forma) {
      N.registrarVenda(e, { itens: [{ produto_id: id, qtd: qtd, preco_centavos: preco }], forma: forma }, t);
    }
    var capinha = lote("Capinha de celular", 20, 12000, 1500);
    var fone = lote("Fone de ouvido", 12, 9600, 2000);
    var cabo = lote("Cabo carregador", 10, 7000, 1500);
    var pelicula = lote("Película", 30, 6000, 1000);
    lote("Meia (par)", 24, 7200, 800);
    lote("Guarda-chuva", 3, 3600, 2500);
    e.nome_banca = "Banca Modelo";
    e.meta_diaria_centavos = 20000;
    e.taxa_cartao_bp = 350;
    e.pix = { chave: "00000000-0000-0000-0000-000000000000", nome: "BANCA MODELO", cidade: "RIO DE JANEIRO" };
    venda(fone, 2, 2000, "pix");
    venda(capinha, 1, 1500, "dinheiro");
    venda(cabo, 1, 1500, "cartao");
    venda(pelicula, 3, 1000, "dinheiro");
    N.registrarFiado(e, { cliente: { nome: "Dona Célia", telefone: "" }, itens: [{ produto_id: capinha, qtd: 2, preco_centavos: 1500 }] }, t);
    N.registrarGasto(e, { categoria: "Passagem", descricao: "", valor_centavos: 1000 }, t);
    return e;
  }

  function comecar() {
    demo = { dados: bancaFicticia(), passo: 0, feito: false, fechado: false };
    /* o número do 1.º item muda conforme o cadastro: o passeio aponta para a capinha */
    PASSOS[0].alvos[1] = "[data-item=\"" + demo.dados.produtos[0].id + "\"]";
    guardar();
  }

  function guardar() {
    try {
      window.sessionStorage.setItem(CHAVE, JSON.stringify(demo));
    } catch (_e) {
      /* sem armazenamento: a demonstração vale até fechar a página */
    }
  }

  function retomar() {
    try {
      var v = JSON.parse(window.sessionStorage.getItem(CHAVE) || "null");
      if (v && v.dados && PASSOS[v.passo]) {
        v.dados = N.lerBackup(N.gerarBackup(v.dados, Date.now()));
        demo = v;
        PASSOS[0].alvos[1] = "[data-item=\"" + demo.dados.produtos[0].id + "\"]";
        return true;
      }
    } catch (_e) {
      /* dados antigos ou estragados: começa de novo */
    }
    return false;
  }

  function preencherCompra() {
    [["nome", "Garrafinha térmica"], ["qtd", "20"], ["total", "120,00"], ["preco", "15,00"]].forEach(function (c) {
      var campo = document.querySelector("[data-compra-" + c[0] + "]");
      campo.value = c[1];
      campo.dispatchEvent(new window.Event("input"));
    });
  }

  function desenharPasseio() {
    var p = PASSOS[demo.passo];
    var ultimo = demo.passo === PASSOS.length - 1;
    $("passeio").hidden = demo.fechado;
    $("btn-abrir-passeio").hidden = !demo.fechado;
    $("passeio").classList.toggle("passeio-feito", demo.feito);
    $("passeio-passo").textContent = "Passo " + (demo.passo + 1) + " de " + PASSOS.length;
    $("passeio-progresso").value = demo.passo + 1;
    $("passeio-titulo").textContent = p.titulo;
    $("passeio-texto").textContent = demo.feito ? p.feito : p.texto;
    $("btn-passo-ajuda").hidden = !p.ajuda || demo.feito;
    $("btn-passo-voltar").disabled = demo.passo === 0;
    $("btn-passo-proximo").textContent = ultimo ? "Concluir" : "Próximo";
    marcarAlvo();
  }

  function marcarAlvo() {
    Array.prototype.forEach.call(document.querySelectorAll(".demo-alvo"), function (x) { x.classList.remove("demo-alvo"); });
    if (demo.fechado || demo.feito) {
      return;
    }
    PASSOS[demo.passo].alvos.some(function (seletor) {
      var alvo = document.querySelector(seletor);
      if (alvo) {
        alvo.classList.add("demo-alvo");
      }
      return Boolean(alvo);
    });
  }

  function irParaPasso(n) {
    demo.passo = n;
    demo.feito = false;
    demo.fechado = false;
    guardar();
    telas.fecharPainel();
    telas.irPara(PASSOS[n].aba);
    desenharPasseio();
  }

  function aoEvento(nome, dados) {
    var p = PASSOS[demo.passo];
    if (!demo.fechado && !demo.feito && p.evento && nome === p.evento && (nome !== "recebimento-fechado" || dados.forma === "dinheiro")) {
      demo.feito = true;
      guardar();
      desenharPasseio();
      $("passeio").scrollIntoView({ block: "center" });
    }
  }

  function mostrarMensagem(x, mensagem) {
    telas.abrirPainel("Mensagem para " + x.cliente.nome, [
      h("p.previa-mensagem", { "data-previa-mensagem": true }, mensagem),
      h("p.suave", null, "No aplicativo de verdade, o WhatsApp abre com este texto pronto e você só toca em enviar. Nada é enviado sozinho."),
      h("button.btn.btn-primario.btn-largo", { type: "button", onclick: function () { telas.fecharPainel(); } }, "Entendi")
    ], "mensagem");
  }

  function escolherTema() {
    var atual = document.documentElement.getAttribute("data-tema");
    var campo = h("select", {
      id: "sel-tema", onchange: function () { document.documentElement.setAttribute("data-tema", this.value); }
    }, [["claro", "Claro"], ["neutro", "Neutro"], ["escuro", "Escuro"]].map(function (t) { return h("option", { value: t[0] }, t[1]); }));
    campo.value = atual;
    return h("div.campo", null, h("label", { "for": "sel-tema" }, "Cores da tela"), campo);
  }

  document.addEventListener("DOMContentLoaded", function () {
    if (!retomar()) {
      comecar();
    }
    telas = T.criar({
      raiz: document.body, conteudo: $("conteudo"), nav: $("nav"), obter: function () { return demo.dados; }, salvar: guardar,
      cobrar: mostrarMensagem, extrasAjustes: escolherTema, aoEvento: aoEvento, aoDesenhar: marcarAlvo
    });
    $("btn-ajustes").addEventListener("click", function () { telas.abrirAjustes(); });
    $("btn-reiniciar").addEventListener("click", function () {
      comecar();
      telas.limparVenda();
      irParaPasso(0);
      T.avisar("Demonstração reiniciada.");
    });
    $("btn-passo-proximo").addEventListener("click", function () {
      if (demo.passo < PASSOS.length - 1) {
        irParaPasso(demo.passo + 1);
      } else {
        fecharPasseio();
        T.avisar("Passeio concluído. Agora mexa à vontade!");
      }
    });
    $("btn-passo-voltar").addEventListener("click", function () { irParaPasso(Math.max(0, demo.passo - 1)); });
    $("btn-passo-ajuda").addEventListener("click", function () {
      if (telas.abaAtual() !== PASSOS[demo.passo].aba) {
        telas.irPara(PASSOS[demo.passo].aba);
      }
      PASSOS[demo.passo].ajuda();
    });
    $("btn-fechar-passeio").addEventListener("click", fecharPasseio);
    $("btn-abrir-passeio").addEventListener("click", function () { irParaPasso(0); });
    telas.irPara(demo.fechado ? "vender" : PASSOS[demo.passo].aba);
    desenharPasseio();
  });

  function fecharPasseio() {
    demo.fechado = true;
    guardar();
    desenharPasseio();
  }
})();
