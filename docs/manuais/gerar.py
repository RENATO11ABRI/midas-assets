#!/usr/bin/env python3
"""Gera os oito manuais em PDF a partir dos .md desta pasta.  Uso: python3 gerar.py <pasta de destino> [n.º do manual]
Precisa do Chromium do Playwright (node) e da letra Inter. As imagens são da v57, na base de testes local, com dados fictícios."""
import base64, glob, html, os, re, subprocess, sys
AQUI = os.path.dirname(os.path.abspath(__file__)); DEST = os.path.abspath(sys.argv[1]); SO = sys.argv[2] if len(sys.argv) > 2 else ""
def b64(f): return "data:image/%s;base64,%s" % ("png" if f.endswith("png") else "jpeg", base64.b64encode(open(f, "rb").read()).decode())
LOGO = b64(os.path.join(AQUI, "imagens/logotipo.png"))
def il(t):
    t = html.escape(t, quote=False)
    t = re.sub(r"`([^`]+)`", r"<code>\1</code>", t); t = re.sub(r"\*\*([^*]+)\*\*", r"<b>\1</b>", t)
    return t
def folha():
    c = ["Hora", "Nome do estudante", "Contacto", "O que pagou e mês", "Valor (Kz)", "Forma", "Referência", "N.º do talão (depois)"]
    return '<table class="folha"><tr>' + "".join("<th>%s</th>" % x for x in c) + "</tr>" + ("<tr>" + "<td></td>" * 8 + "</tr>") * 16 + "</table><p>Assinatura: ______________________________</p>"
def corpo(s):
    s = re.sub(r"\{\{(_\w+)\}\}", lambda m: open(os.path.join(AQUI, m[1] + ".md"), encoding="utf8").read(), s)
    out, toc, n = [], [], 0; L = s.split("\n"); i = 0
    while i < len(L):
        l = L[i].rstrip()
        if not l: i += 1; continue
        if l.startswith("# "):
            n += 1; cls = ' class="nova"' if "Folha de registo" in l else ""
            out.append('<h1 id="c%d"%s><span>%d</span>%s</h1>' % (n, cls, n, il(l[2:]))); toc.append((n, l[2:])); i += 1
        elif l.startswith("## "): out.append("<h2>%s</h2>" % il(l[3:])); i += 1
        elif re.match(r"\d+\. ", l):
            ini = int(l.split(".")[0]); it = []
            while i < len(L) and re.match(r"\d+\. ", L[i]): it.append("<li>%s</li>" % il(L[i].split(". ", 1)[1])); i += 1
            out.append('<ol start="%d" style="counter-reset:p %d">%s</ol>' % (ini, ini - 1, "".join(it)))
        elif l.startswith("- "):
            it = []
            while i < len(L) and L[i].startswith("- "): it.append("<li>%s</li>" % il(L[i][2:])); i += 1
            out.append("<ul>%s</ul>" % "".join(it))
        elif l.startswith("|"):
            r = []
            while i < len(L) and L[i].startswith("|"): r.append([c.strip() for c in L[i].strip().strip("|").split("|")] if not L[i].rstrip().endswith("| |") else [c.strip() for c in L[i].strip()[1:-1].split("|")]); i += 1
            k = len(r[0]); r = [x + [""] * (k - len(x)) for x in r]
            out.append("<table%s><thead><tr>%s</tr></thead><tbody>%s</tbody></table>" % (" class='curta'" if len(r) < 20 else "", "".join("<th>%s</th>" % il(c) for c in r[0]), "".join("<tr>%s</tr>" % "".join("<td>%s</td>" % il(c) for c in x) for x in r[1:])))
        elif l.startswith("["):
            p = l.strip("[]").split("|"); w = p[2] if len(p) > 2 else "90"; fs = p[0].split(",")
            out.append('<figure style="width:%s%%"><div class="im%s">%s</div><figcaption>%s</figcaption></figure>' % (w, " tel" if fs[0].startswith("est-") or "telemovel" in fs[0] else "", "".join('<img src="%s">' % b64(os.path.join(AQUI, "imagens", f + ".jpg")) for f in fs), il(p[1]))); i += 1
        elif l[0] in "!>" and l[1] == " ": out.append('<div class="%s">%s</div>' % ("av" if l[0] == "!" else "nt", il(l[2:]))); i += 1
        elif l == "{{folha}}": out.append(folha()); i += 1
        else: out.append("<p>%s</p>" % il(l)); i += 1
    return "\n".join(out), toc
CSS = """@page{size:A4;margin:17mm 16mm 18mm}@page:first{margin:0}*{box-sizing:border-box}body{font:10.4pt/1.5 Inter,Arial,sans-serif;color:#172033;margin:0;-webkit-print-color-adjust:exact}
.capa{height:296mm;background:#fff;padding:26mm 20mm 20mm;display:flex;flex-direction:column;page-break-after:always;border-left:12mm solid #053565}.capa img{width:42mm}.capa .k{margin-top:52mm;color:#008F00;font-weight:700;font-size:12pt}.capa h1{all:unset;display:block;font-size:33pt;line-height:1.12;font-weight:800;color:#053565;margin:4mm 0}.capa .s{font-size:15pt;color:#053565;font-weight:500}.capa .r{margin-top:9mm;font-size:11.5pt;max-width:130mm}.capa .f{margin-top:auto;font-size:9.5pt;color:#4a5568;line-height:1.6}
.ind{page-break-after:always}.ind h2{font-size:18pt;margin-top:0}.ind a{display:flex;gap:4mm;color:#172033;text-decoration:none;padding:2.1mm 0;border-bottom:1px solid #E2E8F0}.ind a b{color:#008F00;width:8mm}
h1{font-size:17pt;line-height:1.25;color:#053565;margin:11mm 0 3.5mm;break-after:avoid;display:flex;gap:3.5mm;align-items:baseline}h1 span{color:#008F00}h1.nova{page-break-before:always}h2{font-size:12.5pt;color:#053565;margin:6.5mm 0 2mm;break-after:avoid}p{margin:0 0 3mm}
ol,ul{margin:0 0 4mm;padding:0;list-style:none}li{position:relative;padding-left:8.5mm;margin-bottom:1.7mm;break-inside:avoid}ol li{counter-increment:p}ol li:before{content:counter(p);position:absolute;left:0;top:.3mm;width:5.6mm;height:5.6mm;border-radius:50%;background:#053565;color:#fff;font-size:8.2pt;font-weight:700;text-align:center;line-height:5.6mm}ul li{padding-left:5mm}ul li:before{content:"";position:absolute;left:.6mm;top:2.2mm;width:1.7mm;height:1.7mm;background:#008F00;border-radius:50%}
table{width:100%;border-collapse:collapse;margin:1mm 0 5mm;font-size:9.5pt;line-height:1.4}th{background:#053565;color:#fff;text-align:left;font-weight:600}th,td{padding:1.9mm 2.6mm;border:1px solid #d5dde8;vertical-align:top}tr{break-inside:avoid}tbody tr:nth-child(even){background:#F5F7FA}td:empty{min-width:30mm;height:8mm}thead{display:table-header-group}
figure{margin:3mm auto 5mm;break-inside:avoid;text-align:center}figure .im{display:flex;gap:5mm;justify-content:center}figure img{width:100%;min-width:0;border:1px solid #cbd5e1;border-radius:2mm}.tel img{flex:1 1 0;width:0}figcaption{font-size:8.8pt;color:#4a5568;margin-top:1.6mm}
.av,.nt{padding:2.8mm 4mm;margin:0 0 4mm;break-inside:avoid;border-radius:1.5mm}.av{background:#fdeeee;border:1px solid #e3a3a3}.nt{background:#EAF6EA;border:1px solid #a9d6a9}.av:before{content:"Atenção. ";font-weight:700;color:#a11c1c}.nt:before{content:"Nota. ";font-weight:700;color:#00700a}code{font-family:"DejaVu Sans Mono",monospace;font-size:8.6pt;background:#F5F7FA;overflow-wrap:anywhere}
.folha{font-size:7.8pt}.folha td,.folha td:empty{height:10.2mm;min-width:0}.curta{break-inside:avoid}p:has(+table),p:has(+figure),p:has(+ol){break-after:avoid}"""
JS = """const{execSync}=require('child_process');const{chromium}=require(execSync('npm root -g').toString().trim()+'/playwright');(async()=>{const b=await chromium.launch();await Promise.all(process.argv.slice(1).map(async f=>{const p=await b.newPage();await p.goto('file://'+f);const t=await p.title();await p.pdf({path:f.replace(/html$/,'pdf'),preferCSSPageSize:true,printBackground:true,outline:true,tagged:true,displayHeaderFooter:true,headerTemplate:'<span></span>',footerTemplate:`<div style="font:7.5pt Inter,Arial;color:#4a5568;width:100%;padding:0 16mm;display:flex;justify-content:space-between"><span>MIDAS26 · GRUPO MIDAS ANGOLA · ${t}</span><span class="pageNumber"></span></div>`})}));await b.close()})()"""
os.makedirs(DEST, exist_ok=True); fs = []
for f in sorted(glob.glob(os.path.join(AQUI, "[1-8]-*.md"))):
    nome = os.path.basename(f)[:-3]
    if SO and not nome.startswith(SO): continue
    s = open(f, encoding="utf8").read(); cab, s = s.split("\n\n", 1); m = dict(x.split(": ", 1) for x in cab.split("\n"))
    c, toc = corpo(s)
    capa = '<section class="capa"><div><img src="%s"></div><div class="k">MIDAS OS · Manual %s de 8</div><h1>%s</h1><div class="s">%s</div><div class="r">%s</div><div class="f">Grupo Midas Angola · Centro de Formação<br>Versão do sistema: %s · Janeiro de 2027<br>As imagens mostram o sistema verdadeiro, com nomes e valores de exemplo. Nenhum estudante é real.</div></section>' % (LOGO, nome[0], m["title"], m["sub"], m["resumo"], m.get("versao", "v57"))
    ind = '<section class="ind"><h2>Neste manual</h2>%s</section>' % "".join('<a href="#c%d"><b>%d</b>%s</a>' % (n, n, il(t)) for n, t in toc)
    h = os.path.join(DEST, "Manual-" + nome + ".html"); open(h, "w", encoding="utf8").write('<!doctype html><html lang="pt-AO"><meta charset="utf8"><title>%s</title><style>%s</style>%s%s%s</html>' % (m["title"], CSS, capa, ind, c)); fs.append(h)
subprocess.run(["node", "-e", JS] + fs, check=True)
for h in fs: os.remove(h)
