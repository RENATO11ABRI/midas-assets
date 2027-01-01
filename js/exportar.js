/* ==========================================================================
   exportar.js — Ficheiros verdadeiros de PDF, Word (.docx) e Excel (.xlsx),
   feitos no próprio navegador, sem internet e sem bibliotecas externas.
   Um documento = { titulo, subtitulo, org, emitido, seccoes: [
     { titulo, texto, cab: [..], linhas: [[..]], num: [índices das colunas de valores], larg: [pesos] } ] }
   Nas colunas de `num` vão números; no PDF e no Word saem formatados em kwanzas
   (ou como número simples se a secção tiver `simples: true`).
   ========================================================================== */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.MidasExportar = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  var VERDE = "008F00", AZUL = "053565";

  function utf8(s) { return new TextEncoder().encode(s); }
  // Retira os caracteres de controlo que tornam um XML inválido.
  function xml(s) {
    return String(s == null ? "" : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function kz(v) {
    var n = Number(v) || 0, p = Math.abs(n).toFixed(2).split(".");
    return (n < 0 ? "-" : "") + p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "," + p[1];
  }
  function inteiro(sec, j) { return (sec.int || []).indexOf(j) >= 0; }
  function texto(sec, j, v) {
    if (v == null) return "";
    return (sec.num || []).indexOf(j) >= 0 && typeof v === "number" ? (sec.simples || inteiro(sec, j) ? String(v) : kz(v)) : String(v);
  }

  /* ---- ZIP sem compressão (é o que .docx e .xlsx são por dentro) ---------- */
  var TAB = null;
  function crc32(b) {
    if (!TAB) { TAB = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; TAB[n] = c >>> 0; } }
    var r = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) r = TAB[(r ^ b[i]) & 255] ^ (r >>> 8);
    return (r ^ 0xFFFFFFFF) >>> 0;
  }
  function juntar(partes) {
    var t = partes.reduce(function (s, p) { return s + p.length; }, 0), o = new Uint8Array(t), i = 0;
    partes.forEach(function (p) { o.set(p, i); i += p.length; }); return o;
  }
  function zip(ficheiros) {
    var corpo = [], indice = [], pos = 0, nomes = Object.keys(ficheiros);
    function le(vals) { var o = []; vals.forEach(function (v) { for (var i = 0; i < v[1]; i++) o.push((v[0] >>> (8 * i)) & 255); }); return new Uint8Array(o); }
    nomes.forEach(function (n) {
      var d = utf8(ficheiros[n]), nb = utf8(n), c = crc32(d);
      var cab = [[20, 2], [0x0800, 2], [0, 2], [0, 2], [0x0021, 2], [c, 4], [d.length, 4], [d.length, 4], [nb.length, 2], [0, 2]];
      var l = juntar([le([[0x04034B50, 4]].concat(cab)), nb, d]);
      indice.push(juntar([le([[0x02014B50, 4], [20, 2]].concat(cab, [[0, 2], [0, 2], [0, 2], [0, 4], [pos, 4]])), nb]));
      corpo.push(l); pos += l.length;
    });
    var ix = juntar(indice);
    return juntar(corpo.concat([ix, le([[0x06054B50, 4], [0, 2], [0, 2], [nomes.length, 2], [nomes.length, 2], [ix.length, 4], [pos, 4], [0, 2]])]));
  }
  var CAB = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

  /* ---- Excel --------------------------------------------------------------- */
  function coluna(n) { var s = ""; for (n++; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; }
  function nomeFolha(s, usados) {
    var b = String(s || "Folha").replace(/[\\\/?*\[\]:]/g, " ").replace(/^'+|'+$/g, "").trim().slice(0, 28) || "Folha", n = b, i = 2;
    while (usados[n.toLowerCase()]) n = b + " " + i++;
    usados[n.toLowerCase()] = 1; return n;
  }
  function xlsx(doc) {
    var usados = {}, secs = doc.seccoes.filter(function (s) { return s.cab; });
    if (!secs.length) secs = [{ titulo: doc.titulo, cab: [doc.titulo], linhas: [] }];
    var f = {}, folhas = "", rels = "", tipos = "";
    secs.forEach(function (sec, k) {
      var linhas = [], r = 0, fund = [];
      function cel(j, v, est) {
        var ref = coluna(j) + r;
        if (typeof v === "number" && isFinite(v)) return '<c r="' + ref + '" s="' + est + '"><v>' + v + "</v></c>";
        // Texto como texto: um valor começado por "=" nunca vira fórmula.
        return '<c r="' + ref + '" s="' + est + '" t="inlineStr"><is><t xml:space="preserve">' + xml(v) + "</t></is></c>";
      }
      function topo(v, est) { r++; linhas.push('<row r="' + r + '">' + cel(0, v, est) + "</row>"); if (sec.cab.length > 1) fund.push("A" + r + ":" + coluna(sec.cab.length - 1) + r); }
      topo(doc.org || "Grupo Midas Angola", 1); topo(doc.titulo + (sec.titulo ? " — " + sec.titulo : ""), 2); topo([doc.subtitulo, doc.emitido && "Emitido: " + doc.emitido].filter(Boolean).join(" · "), 0);
      r++; var iCab = r; linhas.push('<row r="' + r + '">' + sec.cab.map(function (c, j) { return cel(j, c, 3); }).join("") + "</row>");
      (sec.linhas || []).forEach(function (l, i) {
        r++; var tot = sec.total && i === sec.linhas.length - 1;
        linhas.push('<row r="' + r + '">' + l.map(function (v, j) { var num = (sec.num || []).indexOf(j) >= 0; return cel(j, v, num ? (sec.simples || inteiro(sec, j) ? (tot ? 5 : 0) : tot ? 6 : 4) : (tot ? 5 : 0)); }).join("") + "</row>");
      });
      var cols = sec.cab.map(function (c, j) {
        var m = String(c).length; (sec.linhas || []).forEach(function (l) { m = Math.max(m, texto(sec, j, l[j]).length); });
        return '<col min="' + (j + 1) + '" max="' + (j + 1) + '" width="' + Math.min(55, m + 4) + '" customWidth="1"/>';
      }).join("");
      var ult = coluna(sec.cab.length - 1) + Math.max(iCab, r - (sec.total ? 1 : 0));
      f["xl/worksheets/sheet" + (k + 1) + ".xml"] = CAB + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"' + (k ? "" : ' tabSelected="1"') + '><pane ySplit="' + iCab + '" topLeftCell="A' + (iCab + 1) + '" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>' + cols +
        "</cols><sheetData>" + linhas.join("") + '</sheetData><autoFilter ref="A' + iCab + ":" + ult + '"/>' + (fund.length ? '<mergeCells count="' + fund.length + '">' + fund.map(function (x) { return '<mergeCell ref="' + x + '"/>'; }).join("") + "</mergeCells>" : "") +
        '<pageSetup paperSize="9" orientation="' + (sec.cab.length > 6 ? "landscape" : "portrait") + '"/></worksheet>';
      folhas += '<sheet name="' + xml(nomeFolha(sec.titulo || doc.titulo, usados)) + '" sheetId="' + (k + 1) + '" r:id="rId' + (k + 1) + '"/>';
      rels += '<Relationship Id="rId' + (k + 1) + '" Type="' + REL + '/worksheet" Target="worksheets/sheet' + (k + 1) + '.xml"/>';
      tipos += '<Override PartName="/xl/worksheets/sheet' + (k + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
    });
    f["[Content_Types].xml"] = CAB + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + tipos + "</Types>";
    f["_rels/.rels"] = CAB + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' + REL + '/officeDocument" Target="xl/workbook.xml"/></Relationships>';
    f["xl/workbook.xml"] = CAB + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="' + REL + '"><sheets>' + folhas + "</sheets></workbook>";
    f["xl/_rels/workbook.xml.rels"] = CAB + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + rels + '<Relationship Id="rId' + (secs.length + 1) + '" Type="' + REL + '/styles" Target="styles.xml"/></Relationships>';
    var fonte = function (x) { return "<font>" + x + '<name val="Calibri"/></font>'; }, xf = function (n, fo, fi) { return '<xf numFmtId="' + n + '" fontId="' + fo + '" fillId="' + fi + '" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"/>'; };
    f["xl/styles.xml"] = CAB + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00&quot; Kz&quot;"/></numFmts><fonts count="5">' +
      fonte('<sz val="11"/>') + fonte('<b/><sz val="14"/><color rgb="FF' + VERDE + '"/>') + fonte('<b/><sz val="12"/><color rgb="FF' + AZUL + '"/>') + fonte('<b/><sz val="11"/><color rgb="FFFFFFFF"/>') + fonte('<b/><sz val="11"/>') +
      '</fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF' + AZUL + '"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="7">' +
      xf(0, 0, 0) + xf(0, 1, 0) + xf(0, 2, 0) + xf(0, 3, 2) + xf(164, 0, 0) + xf(0, 4, 0) + xf(164, 4, 0) + "</cellXfs><cellStyles count=\"1\"><cellStyle name=\"Normal\" xfId=\"0\" builtinId=\"0\"/></cellStyles></styleSheet>";
    return zip(f);
  }

  /* ---- Word ------------------------------------------------------------------ */
  function docx(doc) {
    var deitado = doc.seccoes.some(function (s) { return s.cab && s.cab.length > 6; }), W = deitado ? 16838 : 11906, H = deitado ? 11906 : 16838, util = W - 1700;
    function run(t, o) { o = o || {}; return "<w:r><w:rPr>" + '<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>' + (o.b ? "<w:b/>" : "") + '<w:color w:val="' + (o.cor || "172033") + '"/><w:sz w:val="' + (o.sz || 20) + '"/></w:rPr>' + '<w:t xml:space="preserve">' + xml(t) + "</w:t></w:r>"; }
    function par(t, o) { o = o || {}; return "<w:p><w:pPr>" + (o.junto ? "<w:keepNext/>" : "") + '<w:spacing w:before="' + (o.antes || 0) + '" w:after="' + (o.depois == null ? 80 : o.depois) + '"/>' + (o.jc ? '<w:jc w:val="' + o.jc + '"/>' : "") + "</w:pPr>" + run(t, o) + "</w:p>"; }
    var c = par(doc.org || "Grupo Midas Angola", { b: 1, sz: 28, cor: VERDE, depois: 20 }) + par(doc.titulo, { b: 1, sz: 26, cor: AZUL, depois: 20 }) + par([doc.subtitulo, doc.emitido && "Emitido: " + doc.emitido].filter(Boolean).join(" · "), { sz: 18, cor: "5B6475", depois: 160 });
    doc.seccoes.forEach(function (s) {
      if (s.titulo) c += par(s.titulo, { b: 1, sz: 22, cor: AZUL, antes: 160, junto: 1 });
      if (s.texto) c += par(s.texto);
      if (!s.cab) return;
      var pesos = s.larg || s.cab.map(function () { return 1; }), t = pesos.reduce(function (a, b) { return a + b; }, 0), w = pesos.map(function (p) { return Math.floor(util * p / t); });
      var cel = function (txt, j, o) { return '<w:tc><w:tcPr><w:tcW w:w="' + w[j] + '" w:type="dxa"/>' + (o.fundo ? '<w:shd w:val="clear" w:color="auto" w:fill="' + o.fundo + '"/>' : "") + "</w:tcPr>" + par(txt, { b: o.b, cor: o.cor, sz: 18, depois: 20, antes: 20, jc: (s.num || []).indexOf(j) >= 0 ? "right" : "" }) + "</w:tc>"; };
      c += '<w:tbl><w:tblPr><w:tblW w:w="' + util + '" w:type="dxa"/><w:tblBorders>' + ["top", "left", "bottom", "right", "insideH", "insideV"].map(function (b) { return "<w:" + b + ' w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/>'; }).join("") + '</w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>' + w.map(function (x) { return '<w:gridCol w:w="' + x + '"/>'; }).join("") + "</w:tblGrid>" +
        "<w:tr><w:trPr><w:cantSplit/><w:tblHeader/></w:trPr>" + s.cab.map(function (h, j) { return cel(h, j, { b: 1, cor: "FFFFFF", fundo: AZUL }); }).join("") + "</w:tr>" +
        (s.linhas || []).map(function (l, i) { var tot = s.total && i === s.linhas.length - 1; return "<w:tr><w:trPr><w:cantSplit/></w:trPr>" + s.cab.map(function (_, j) { return cel(texto(s, j, l[j]), j, { b: tot, fundo: tot ? "F5F7FA" : "" }); }).join("") + "</w:tr>"; }).join("") + "</w:tbl>" +
        ((s.linhas || []).length ? "" : par("Sem registos.", { cor: "5B6475" })) + par("", { depois: 0 });
    });
    if (doc.assinaturas) c += par(doc.assinaturas.map(function (a) { return "______________________________  " + a; }).join("        "), { antes: 600 });
    var ns = ' xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="' + REL + '"', campo = function (n) { return '<w:fldSimple w:instr=" ' + n + ' "><w:r><w:rPr><w:sz w:val="16"/></w:rPr><w:t>1</w:t></w:r></w:fldSimple>'; };
    return zip({
      "[Content_Types].xml": CAB + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>',
      "_rels/.rels": CAB + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' + REL + '/officeDocument" Target="word/document.xml"/></Relationships>',
      "word/_rels/document.xml.rels": CAB + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' + REL + '/footer" Target="footer1.xml"/></Relationships>',
      "word/footer1.xml": CAB + "<w:ftr" + ns + '><w:p><w:pPr><w:jc w:val="center"/></w:pPr>' + run((doc.org || "Grupo Midas Angola") + " · página ", { sz: 16, cor: "5B6475" }) + campo("PAGE") + run(" de ", { sz: 16, cor: "5B6475" }) + campo("NUMPAGES") + "</w:p></w:ftr>",
      "word/document.xml": CAB + "<w:document" + ns + "><w:body>" + c + '<w:sectPr><w:footerReference w:type="default" r:id="rId1"/><w:pgSz w:w="' + W + '" w:h="' + H + '"' + (deitado ? ' w:orient="landscape"' : "") + '/><w:pgMar w:top="850" w:right="850" w:bottom="850" w:left="850" w:header="400" w:footer="400" w:gutter="0"/></w:sectPr></w:body></w:document>'
    });
  }

  /* ---- PDF (A4, letra Helvetica, que todos os leitores têm) -------------------- */
  var LARG = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
  var EXTRA = { "€": 128, "…": 133, "‘": 145, "’": 146, "“": 147, "”": 148, "•": 149, "–": 150, "—": 151, "œ": 156 };
  function largura(s, t, negrito) {
    var n = 0; for (var i = 0; i < s.length; i++) { var c = s[i].normalize ? s[i].normalize("NFD").charCodeAt(0) : s.charCodeAt(i); n += s[i] === "—" || s[i] === "…" ? 1000 : (LARG[c - 32] || 556); }
    return n * t / 1000 * (negrito ? 1.07 : 1);
  }
  function pdfTxt(s) {
    var o = ""; s = String(s).normalize("NFC");
    for (var i = 0; i < s.length; i++) { var ch = s[i], c = EXTRA[ch] || ch.charCodeAt(0); if (c > 255 || c < 32) c = c < 32 || ch === "\u2009" || ch === "\u202F" ? 32 : 63; o += c > 126 || c === 40 || c === 41 || c === 92 ? "\\" + ("00" + c.toString(8)).slice(-3) : String.fromCharCode(c); }
    return o;
  }
  function partir(s, larg, t, negrito) {
    var out = [], lin = "";
    String(s).split(/\s+/).forEach(function (p) {
      while (largura(p, t, negrito) > larg && p.length > 1) { // palavra maior do que a coluna
        var k = p.length - 1; while (k > 1 && largura(p.slice(0, k), t, negrito) > larg) k--;
        if (lin) { out.push(lin); lin = ""; } out.push(p.slice(0, k)); p = p.slice(k);
      }
      var x = lin ? lin + " " + p : p;
      if (largura(x, t, negrito) > larg && lin) { out.push(lin); lin = p; } else lin = x;
    });
    out.push(lin); return out;
  }
  function pdf(doc) {
    var deitado = doc.seccoes.some(function (s) { return s.cab && s.cab.length > 6; }), W = deitado ? 842 : 595, H = deitado ? 595 : 842, M = 40, util = W - 2 * M;
    var pags = [], p, y;
    function cor(h) { return [0, 2, 4].map(function (i) { return (parseInt(h.substr(i, 2), 16) / 255).toFixed(3); }).join(" "); }
    function escreve(x, yy, s, t, o) { o = o || {}; p.push("BT /F" + (o.b ? 2 : 1) + " " + t + " Tf " + cor(o.cor || "172033") + " rg " + x.toFixed(2) + " " + yy.toFixed(2) + " Td (" + pdfTxt(s) + ") Tj ET"); }
    function caixa(x, yy, w, h, c) { p.push(cor(c) + " rg " + [x, yy, w, h].map(function (v) { return v.toFixed(2); }).join(" ") + " re f"); }
    function nova() { p = []; pags.push(p); y = H - M; }
    function cabe(h) { if (y - h < M + 14) { nova(); return false; } return true; }
    nova(); caixa(0, H - 6, W, 6, VERDE);
    y -= 12; escreve(M, y, doc.org || "Grupo Midas Angola", 14, { b: 1, cor: VERDE }); y -= 18; escreve(M, y, doc.titulo, 13, { b: 1, cor: AZUL }); y -= 14;
    escreve(M, y, [doc.subtitulo, doc.emitido && "Emitido: " + doc.emitido].filter(Boolean).join(" · "), 8.5, { cor: "5B6475" }); y -= 14;
    doc.seccoes.forEach(function (s) {
      var T = 8, L = 10;
      if (s.titulo) { cabe(60); y -= 12; escreve(M, y, s.titulo, 10.5, { b: 1, cor: AZUL }); y -= 8; }
      if (s.texto) { partir(s.texto, util, 9).forEach(function (l) { cabe(12); y -= 11; escreve(M, y, l, 9); }); y -= 6; }
      if (!s.cab) return;
      var pesos = s.larg || s.cab.map(function () { return 1; }), t = pesos.reduce(function (a, b) { return a + b; }, 0), w = pesos.map(function (q) { return util * q / t; });
      function linha(cels, o) {
        var pt = cels.map(function (c, j) { return partir(texto(s, j, c), w[j] - 8, T, o.b); }), h = Math.max.apply(null, pt.map(function (x) { return x.length; })) * L + 5;
        if (!o.cab && !cabe(h)) linha(s.cab, { b: 1, cab: 1, cor: "FFFFFF", fundo: AZUL }); // os títulos repetem-se em cada página
        if (o.fundo) caixa(M, y - h, util, h, o.fundo);
        var x = M; pt.forEach(function (ls, j) { ls.forEach(function (l, k) { var dir = (s.num || []).indexOf(j) >= 0; escreve(dir ? x + w[j] - 4 - largura(l, T, o.b) : x + 4, y - L * (k + 1) + 1, l, T, o); }); x += w[j]; });
        y -= h; if (!o.cab) caixa(M, y, util, 0.4, "D5DCE6");
      }
      cabe(40); linha(s.cab, { b: 1, cab: 1, cor: "FFFFFF", fundo: AZUL });
      (s.linhas || []).forEach(function (l, i) { var tot = s.total && i === s.linhas.length - 1; linha(s.cab.map(function (_, j) { return l[j]; }), { b: tot, fundo: tot ? "F5F7FA" : "" }); });
      if (!(s.linhas || []).length) { y -= 12; escreve(M + 4, y, "Sem registos.", 8.5, { cor: "5B6475" }); y -= 4; }
      y -= 6;
    });
    if (doc.assinaturas) { cabe(60); y -= 45; doc.assinaturas.forEach(function (a, i) { var x = M + i * util / doc.assinaturas.length; caixa(x, y, util / doc.assinaturas.length - 30, 0.6, "172033"); escreve(x, y - 11, a, 8.5); }); }
    pags.forEach(function (q, i) { p = q; var r = (doc.org || "Grupo Midas Angola") + " · " + doc.titulo + " · página " + (i + 1) + " de " + pags.length; escreve((W - largura(r, 7.5)) / 2, 22, r, 7.5, { cor: "5B6475" }); });
    var obj = ["<< /Type /Catalog /Pages 2 0 R /Lang (pt-AO) >>", "<< /Type /Pages /Count " + pags.length + " /Kids [" + pags.map(function (_, i) { return (6 + 2 * i) + " 0 R"; }).join(" ") + "] >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>", "<< /Title (" + pdfTxt(doc.titulo) + ") /Producer (MIDAS OS) >>"];
    pags.forEach(function (q, i) { var c = q.join("\n"); obj.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + W + " " + H + "] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents " + (7 + 2 * i) + " 0 R >>", "<< /Length " + c.length + " >>\nstream\n" + c + "\nendstream"); });
    var s = "%PDF-1.4\n", pos = [];
    obj.forEach(function (o, i) { pos.push(s.length); s += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
    var x = s.length; s += "xref\n0 " + (obj.length + 1) + "\n0000000000 65535 f \n" + pos.map(function (v) { return ("0000000000" + v).slice(-10) + " 00000 n \n"; }).join("") + "trailer\n<< /Size " + (obj.length + 1) + " /Root 1 0 R /Info 5 0 R >>\nstartxref\n" + x + "\n%%EOF\n";
    return utf8(s); // só ASCII: os acentos vão em código octal
  }
  var MIME = { pdf: "application/pdf", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" };
  var FAZ = { pdf: pdf, docx: docx, xlsx: xlsx };
  return { pdf: pdf, docx: docx, xlsx: xlsx, zip: zip, kz: kz, MIME: MIME, gerar: function (tipo, doc) { return FAZ[tipo](doc); } };
});
