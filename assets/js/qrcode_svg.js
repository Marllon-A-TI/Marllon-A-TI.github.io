/* Gerador de QR Code 100% local (ISO/IEC 18004, modo byte, nivel M, versoes 1-20) em SVG via DOM.
 * Zero CDN, somente createElementNS, zero estilo inline (compativel com CSP estrita).
 */
(function () {
  "use strict";

  var ECC_POR_BLOCO_M = [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26];
  var BLOCOS_M = [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16];
  var VERSAO_MAX = 20;
  var FORMATO_NIVEL_M = 0;

  function gfMul(x, y) {
    var z = 0;
    for (var i = 7; i >= 0; i -= 1) {
      z = ((z << 1) ^ ((z >> 7) * 0x11d)) & 0xff;
      z = (z ^ (((y >> i) & 1) * x)) & 0xff;
    }
    return z;
  }

  function rsDivisor(grau) {
    var res = [];
    var i;
    for (i = 0; i < grau - 1; i += 1) {
      res.push(0);
    }
    res.push(1);
    var raiz = 1;
    for (i = 0; i < grau; i += 1) {
      for (var j = 0; j < grau; j += 1) {
        res[j] = gfMul(res[j], raiz);
        if (j + 1 < grau) {
          res[j] ^= res[j + 1];
        }
      }
      raiz = gfMul(raiz, 0x02);
    }
    return res;
  }

  function rsResto(dados, divisor) {
    var res = [];
    var i;
    for (i = 0; i < divisor.length; i += 1) {
      res.push(0);
    }
    for (var k = 0; k < dados.length; k += 1) {
      var fator = dados[k] ^ res.shift();
      res.push(0);
      for (i = 0; i < divisor.length; i += 1) {
        res[i] ^= gfMul(divisor[i], fator);
      }
    }
    return res;
  }

  function modulosBrutos(ver) {
    var res = (16 * ver + 128) * ver + 64;
    if (ver >= 2) {
      var nAlinh = Math.floor(ver / 7) + 2;
      res -= (25 * nAlinh - 10) * nAlinh - 55;
      if (ver >= 7) {
        res -= 36;
      }
    }
    return res;
  }

  function codewordsDados(ver) {
    return Math.floor(modulosBrutos(ver) / 8) - ECC_POR_BLOCO_M[ver] * BLOCOS_M[ver];
  }

  function bitsContagem(ver) {
    return ver <= 9 ? 8 : 16;
  }

  function utf8Bytes(texto) {
    if (typeof TextEncoder !== "undefined") {
      return Array.prototype.slice.call(new TextEncoder().encode(texto));
    }
    var enc = unescape(encodeURIComponent(texto));
    var out = [];
    for (var i = 0; i < enc.length; i += 1) {
      out.push(enc.charCodeAt(i) & 0xff);
    }
    return out;
  }

  function escolherVersao(nBytes) {
    for (var ver = 1; ver <= VERSAO_MAX; ver += 1) {
      if (4 + bitsContagem(ver) + 8 * nBytes <= codewordsDados(ver) * 8) {
        return ver;
      }
    }
    throw new Error("Conteudo grande demais para o QR Code local.");
  }

  function codificarDados(bytes, ver) {
    var bits = [];
    function anexar(valor, n) {
      for (var i = n - 1; i >= 0; i -= 1) {
        bits.push((valor >> i) & 1);
      }
    }
    anexar(4, 4);
    anexar(bytes.length, bitsContagem(ver));
    var i;
    for (i = 0; i < bytes.length; i += 1) {
      anexar(bytes[i], 8);
    }
    var cap = codewordsDados(ver) * 8;
    anexar(0, Math.min(4, cap - bits.length));
    anexar(0, (8 - (bits.length % 8)) % 8);
    var pad = 0xec;
    while (bits.length < cap) {
      anexar(pad, 8);
      pad ^= 0xec ^ 0x11;
    }
    var out = [];
    for (i = 0; i < bits.length; i += 8) {
      var val = 0;
      for (var b = 0; b < 8; b += 1) {
        val = (val << 1) | bits[i + b];
      }
      out.push(val);
    }
    return out;
  }

  function adicionarEccEIntercalar(dados, ver) {
    var nBlocos = BLOCOS_M[ver];
    var eccLen = ECC_POR_BLOCO_M[ver];
    var brutos = Math.floor(modulosBrutos(ver) / 8);
    var nCurtos = nBlocos - (brutos % nBlocos);
    var tamCurto = Math.floor(brutos / nBlocos);
    var divisor = rsDivisor(eccLen);
    var blocos = [];
    var k = 0;
    var i;
    for (i = 0; i < nBlocos; i += 1) {
      var n = tamCurto - eccLen + (i < nCurtos ? 0 : 1);
      var dat = dados.slice(k, k + n);
      k += n;
      var ecc = rsResto(dat, divisor);
      if (i < nCurtos) {
        dat = dat.concat([0]);
      }
      blocos.push(dat.concat(ecc));
    }
    var res = [];
    for (i = 0; i < blocos[0].length; i += 1) {
      for (var j = 0; j < blocos.length; j += 1) {
        if (i !== tamCurto - eccLen || j >= nCurtos) {
          res.push(blocos[j][i]);
        }
      }
    }
    return res;
  }

  function bitsFormato(mascara) {
    var dados = (FORMATO_NIVEL_M << 3) | mascara;
    var rem = dados;
    for (var i = 0; i < 10; i += 1) {
      rem = (rem << 1) ^ ((rem >> 9) * 0x537);
    }
    return ((dados << 10) | rem) ^ 0x5412;
  }

  function criarMatriz(ver) {
    var tam = ver * 4 + 17;
    var mod = [];
    var fun = [];
    for (var y = 0; y < tam; y += 1) {
      var lm = [];
      var lf = [];
      for (var x = 0; x < tam; x += 1) {
        lm.push(false);
        lf.push(false);
      }
      mod.push(lm);
      fun.push(lf);
    }
    function setF(x, y, escuro) {
      mod[y][x] = escuro;
      fun[y][x] = true;
    }
    function posAlinhamento() {
      if (ver === 1) {
        return [];
      }
      var n = Math.floor(ver / 7) + 2;
      var passo = Math.floor((ver * 8 + n * 3 + 5) / (n * 4 - 4)) * 2;
      var res = [6];
      var cauda = [];
      for (var i = 0; i < n - 1; i += 1) {
        cauda.unshift(tam - 7 - i * passo);
      }
      return res.concat(cauda);
    }
    function desenharFormato(mascara) {
      var bits = bitsFormato(mascara);
      function bit(i) {
        return ((bits >> i) & 1) !== 0;
      }
      var i;
      for (i = 0; i < 6; i += 1) {
        setF(8, i, bit(i));
      }
      setF(8, 7, bit(6));
      setF(8, 8, bit(7));
      setF(7, 8, bit(8));
      for (i = 9; i < 15; i += 1) {
        setF(14 - i, 8, bit(i));
      }
      for (i = 0; i < 8; i += 1) {
        setF(tam - 1 - i, 8, bit(i));
      }
      for (i = 8; i < 15; i += 1) {
        setF(8, tam - 15 + i, bit(i));
      }
      setF(8, tam - 8, true);
    }
    function desenharVersao() {
      if (ver < 7) {
        return;
      }
      var rem = ver;
      var i;
      for (i = 0; i < 12; i += 1) {
        rem = (rem << 1) ^ ((rem >> 11) * 0x1f25);
      }
      var bits = (ver << 12) | rem;
      for (i = 0; i < 18; i += 1) {
        var escuro = ((bits >> i) & 1) !== 0;
        var a = tam - 11 + (i % 3);
        var b = Math.floor(i / 3);
        setF(a, b, escuro);
        setF(b, a, escuro);
      }
    }
    function desenharFuncoes() {
      var i;
      for (i = 0; i < tam; i += 1) {
        setF(6, i, i % 2 === 0);
        setF(i, 6, i % 2 === 0);
      }
      var centros = [[3, 3], [tam - 4, 3], [3, tam - 4]];
      for (var c = 0; c < centros.length; c += 1) {
        var cx = centros[c][0];
        var cy = centros[c][1];
        for (var dy = -4; dy <= 4; dy += 1) {
          for (var dx = -4; dx <= 4; dx += 1) {
            var xx = cx + dx;
            var yy = cy + dy;
            if (xx >= 0 && xx < tam && yy >= 0 && yy < tam) {
              var dist = Math.max(Math.abs(dx), Math.abs(dy));
              setF(xx, yy, dist !== 2 && dist !== 4);
            }
          }
        }
      }
      var pos = posAlinhamento();
      var n = pos.length;
      for (i = 0; i < n; i += 1) {
        for (var j = 0; j < n; j += 1) {
          if ((i === 0 && j === 0) || (i === 0 && j === n - 1) || (i === n - 1 && j === 0)) {
            continue;
          }
          for (var ay = -2; ay <= 2; ay += 1) {
            for (var ax = -2; ax <= 2; ax += 1) {
              setF(pos[i] + ax, pos[j] + ay, Math.max(Math.abs(ax), Math.abs(ay)) !== 1);
            }
          }
        }
      }
      desenharFormato(0);
      desenharVersao();
    }
    function desenharCodewords(dados) {
      var i = 0;
      var direita = tam - 1;
      while (direita >= 1) {
        if (direita === 6) {
          direita = 5;
        }
        for (var vert = 0; vert < tam; vert += 1) {
          for (var j = 0; j < 2; j += 1) {
            var x = direita - j;
            var subindo = ((direita + 1) & 2) === 0;
            var y = subindo ? tam - 1 - vert : vert;
            if (!fun[y][x] && i < dados.length * 8) {
              mod[y][x] = ((dados[i >> 3] >> (7 - (i & 7))) & 1) !== 0;
              i += 1;
            }
          }
        }
        direita -= 2;
      }
    }
    function aplicarMascara(m) {
      for (var y = 0; y < tam; y += 1) {
        for (var x = 0; x < tam; x += 1) {
          if (fun[y][x]) {
            continue;
          }
          var inv = false;
          if (m === 0) {
            inv = (x + y) % 2 === 0;
          } else if (m === 1) {
            inv = y % 2 === 0;
          } else if (m === 2) {
            inv = x % 3 === 0;
          } else if (m === 3) {
            inv = (x + y) % 3 === 0;
          } else if (m === 4) {
            inv = (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
          } else if (m === 5) {
            inv = ((x * y) % 2) + ((x * y) % 3) === 0;
          } else if (m === 6) {
            inv = (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
          } else {
            inv = (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
          }
          if (inv) {
            mod[y][x] = !mod[y][x];
          }
        }
      }
    }
    function penalidade() {
      var pontos = 0;
      var y;
      var x;
      var corrida;
      for (y = 0; y < tam; y += 1) {
        corrida = 1;
        for (x = 1; x < tam; x += 1) {
          if (mod[y][x] === mod[y][x - 1]) {
            corrida += 1;
          } else {
            if (corrida >= 5) {
              pontos += corrida - 2;
            }
            corrida = 1;
          }
        }
        if (corrida >= 5) {
          pontos += corrida - 2;
        }
      }
      for (x = 0; x < tam; x += 1) {
        corrida = 1;
        for (y = 1; y < tam; y += 1) {
          if (mod[y][x] === mod[y - 1][x]) {
            corrida += 1;
          } else {
            if (corrida >= 5) {
              pontos += corrida - 2;
            }
            corrida = 1;
          }
        }
        if (corrida >= 5) {
          pontos += corrida - 2;
        }
      }
      for (y = 0; y < tam - 1; y += 1) {
        for (x = 0; x < tam - 1; x += 1) {
          var c = mod[y][x];
          if (c === mod[y][x + 1] && c === mod[y + 1][x] && c === mod[y + 1][x + 1]) {
            pontos += 3;
          }
        }
      }
      var escuros = 0;
      for (y = 0; y < tam; y += 1) {
        for (x = 0; x < tam; x += 1) {
          if (mod[y][x]) {
            escuros += 1;
          }
        }
      }
      var total = tam * tam;
      var k = Math.floor((Math.abs(escuros * 20 - total * 10) + total - 1) / total) - 1;
      if (k > 0) {
        pontos += k * 10;
      }
      return pontos;
    }

    return {
      tam: tam,
      mod: mod,
      desenharFuncoes: desenharFuncoes,
      desenharCodewords: desenharCodewords,
      aplicarMascara: aplicarMascara,
      desenharFormato: desenharFormato,
      penalidade: penalidade
    };
  }

  function gerarMatriz(texto) {
    var bytes = utf8Bytes(String(texto || ""));
    var ver = escolherVersao(bytes.length);
    var codewords = adicionarEccEIntercalar(codificarDados(bytes, ver), ver);
    var m = criarMatriz(ver);
    m.desenharFuncoes();
    m.desenharCodewords(codewords);
    var melhor = 0;
    var melhorPts = -1;
    for (var cand = 0; cand < 8; cand += 1) {
      m.aplicarMascara(cand);
      m.desenharFormato(cand);
      var pts = m.penalidade();
      if (melhorPts < 0 || pts < melhorPts) {
        melhor = cand;
        melhorPts = pts;
      }
      m.aplicarMascara(cand);
    }
    m.aplicarMascara(melhor);
    m.desenharFormato(melhor);
    return m.mod;
  }

  function criarSvg(texto, rotulo) {
    var ns = "http://www.w3.org/2000/svg";
    var matriz = gerarMatriz(texto);
    var borda = 4;
    var tam = matriz.length + borda * 2;
    var partes = [];
    for (var y = 0; y < matriz.length; y += 1) {
      for (var x = 0; x < matriz.length; x += 1) {
        if (matriz[y][x]) {
          partes.push("M" + (x + borda) + "," + (y + borda) + "h1v1h-1z");
        }
      }
    }
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 " + tam + " " + tam);
    svg.setAttribute("class", "qr-pix-svg");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", rotulo || "QR Code Pix");
    svg.setAttribute("shape-rendering", "crispEdges");

    var fundo = document.createElementNS(ns, "rect");
    fundo.setAttribute("width", String(tam));
    fundo.setAttribute("height", String(tam));
    fundo.setAttribute("fill", "#ffffff");
    svg.appendChild(fundo);

    var caminho = document.createElementNS(ns, "path");
    caminho.setAttribute("d", partes.join(""));
    caminho.setAttribute("fill", "#000000");
    svg.appendChild(caminho);

    return svg;
  }

  window.FluxoQR = Object.freeze({
    criarSvg: criarSvg
  });
})();
