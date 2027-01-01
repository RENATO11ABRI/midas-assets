#!/usr/bin/env python3
"""Gera os modelos oficiais de importação em .xlsx a partir das categorias de js/importar.js.
Uso: python3 tools/gerar-modelos.py   (escreve em modelos/)"""
import json, subprocess, pathlib
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.utils import get_column_letter

raiz = pathlib.Path(__file__).resolve().parent.parent
cats = json.loads(subprocess.check_output(["node", "-e",
    "const I=require('./js/importar.js');const o={};for(const k in I.CATEGORIAS){const c=I.CATEGORIAS[k];o[k]={rotulo:c.rotulo,exemplo:c.exemplo,campos:c.campos.map(f=>({k:f.k,rot:f.rot,req:!!f.req,tipo:f.tipo||'',opcoes:f.opcoes||null}))}};console.log(JSON.stringify(o))"],
    cwd=raiz))
AZUL, VERDE = "053565", "008F00"
UNIDADES = ["Zango 2", "Viana", "Cazenga"]
FORMAS = ["Transferência", "Depósito", "TPA do Midas"]
ROT_OPC = {"aula": "Aula", "estagio": "Estágio", "presente": "Presente", "falta": "Falta", "falta justificada": "Falta justificada", "observacao": "Observação",
           "preliminar": "Preliminar", "curricular": "Curricular", "em curso": "Em curso", "concluido": "Concluído", "suspenso": "Suspenso", "ativo": "Ativo",
           "trancado": "Trancado", "desistente": "Desistente"}
AJUDA = {"data": "Data no formato DD/MM/AAAA.", "numero": "Valor em kwanzas, sem símbolos (ex.: 12500).", "nota": "Nota de 0 a 20.", "telefone": "9 algarismos, sem espaços nem +244."}
fina = Side(style="thin", color="E2E8F0")
for k, c in cats.items():
    wb = Workbook(); ws = wb.active; ws.title = "Dados"
    n = len(c["campos"]); ult = get_column_letter(n)
    ws.merge_cells(f"A1:{ult}1"); ws["A1"] = "GRUPO MIDAS ANGOLA — MIDAS OS"
    ws["A1"].font = Font(bold=True, size=14, color="FFFFFF"); ws["A1"].fill = PatternFill("solid", fgColor=AZUL); ws["A1"].alignment = Alignment(vertical="center", indent=1); ws.row_dimensions[1].height = 28
    ws.merge_cells(f"A2:{ult}2"); ws["A2"] = "Modelo oficial de importação — " + c["rotulo"]
    ws["A2"].font = Font(bold=True, size=11, color="FFFFFF"); ws["A2"].fill = PatternFill("solid", fgColor=VERDE); ws["A2"].alignment = Alignment(indent=1)
    ws.merge_cells(f"A3:{ult}3"); ws["A3"] = "Preencha a partir da linha 7. Os campos com * são obrigatórios. Não altere nem apague a linha dos títulos (linha 5). A linha de EXEMPLO não é importada."
    ws["A3"].font = Font(italic=True, size=9, color="33415C"); ws["A3"].alignment = Alignment(wrap_text=True, vertical="top", indent=1); ws.row_dimensions[3].height = 30
    for i, f in enumerate(c["campos"], start=1):
        cel = ws.cell(row=5, column=i, value=f["rot"] + (" *" if f["req"] else ""))
        cel.font = Font(bold=True, color="FFFFFF"); cel.fill = PatternFill("solid", fgColor=AZUL if f["req"] else "5B6B84")
        cel.alignment = Alignment(wrap_text=True, vertical="center"); cel.border = Border(left=fina, right=fina)
        ex = ws.cell(row=6, column=i, value=c["exemplo"][i - 1]); ex.font = Font(italic=True, color="8A97AB"); ex.number_format = "@"
        col = get_column_letter(i); ws.column_dimensions[col].width = max(16, min(38, len(f["rot"]) + 6, ), len(str(c["exemplo"][i - 1])) + 2 if len(str(c["exemplo"][i - 1])) < 36 else 38)
        faixa = f"{col}7:{col}2000"
        for r in range(7, 60): ws.cell(row=r, column=i).number_format = "@"   # texto: o Excel não altera datas nem números de telefone
        dv = None
        if f["opcoes"]: dv = DataValidation(type="list", formula1='"' + ",".join(ROT_OPC.get(o, o) for o in f["opcoes"]) + '"', allow_blank=not f["req"])
        elif f["k"] == "unidade": dv = DataValidation(type="list", formula1='"' + ",".join(UNIDADES) + '"', allow_blank=not f["req"])
        elif f["k"] == "forma": dv = DataValidation(type="list", formula1='"' + ",".join(FORMAS) + '"', allow_blank=not f["req"])
        elif f["tipo"] == "telefone": dv = DataValidation(type="textLength", operator="equal", formula1="9", allow_blank=not f["req"])
        elif f["tipo"] == "nota": dv = DataValidation(type="decimal", operator="between", formula1="0", formula2="20", allow_blank=True)
        if dv:
            dv.showErrorMessage = True; dv.errorTitle = "Valor não aceite"; dv.error = "Veja a folha Instruções para os valores aceites neste campo."
            if f["tipo"] == "nota":
                for r in range(7, 60): ws.cell(row=r, column=i).number_format = "General"
            ws.add_data_validation(dv); dv.add(faixa)
        if f["tipo"] in AJUDA or f["opcoes"]:
            av = DataValidation(type=None) if False else None
    ws.row_dimensions[5].height = 32; ws.freeze_panes = "A7"
    wi = wb.create_sheet("Instruções")
    wi["A1"] = "Como preencher — " + c["rotulo"]; wi["A1"].font = Font(bold=True, size=13, color=AZUL)
    linhas = ["1. Preencha uma linha por registo, a partir da linha 7 da folha «Dados».", "2. Não mude os títulos da linha 5. Pode deixar em branco as colunas que não são obrigatórias.",
              "3. No sistema: Importar do Excel → escolha a categoria → escolha este ficheiro → Pré-visualizar.", "4. O sistema mostra as linhas com erro e as repetidas antes de importar. Nada entra sem a sua confirmação.",
              "5. Cada importação é um lote. Se algo estiver errado, o lote pode ser revertido.", ""]
    for i, t in enumerate(linhas, start=3): wi.cell(row=i, column=1, value=t)
    r0 = 3 + len(linhas)
    for j, h in enumerate(["Campo", "Obrigatório", "Como preencher"], start=1):
        x = wi.cell(row=r0, column=j, value=h); x.font = Font(bold=True, color="FFFFFF"); x.fill = PatternFill("solid", fgColor=AZUL)
    for i, f in enumerate(c["campos"], start=1):
        como = AJUDA.get(f["tipo"], "")
        if f["opcoes"]: como = "Escolha: " + ", ".join(ROT_OPC.get(o, o) for o in f["opcoes"]) + "."
        elif f["k"] == "unidade": como = "Nome da unidade tal como está no sistema (" + ", ".join(UNIDADES) + ")."
        elif f["k"] == "forma": como = "Uma das formas de pagamento do sistema (" + ", ".join(FORMAS) + ")."
        elif f["k"] == "curso": como = "Nome do curso tal como está no catálogo do sistema."
        elif f["k"] == "matricula": como = "Número de estudante (ex.: MIDAS-2026-000123)."
        elif f["k"] == "mesReferencia": como = "Mês a que o pagamento se refere, no formato AAAA-MM (ex.: 2026-11)."
        wi.cell(row=r0 + i, column=1, value=f["rot"]); wi.cell(row=r0 + i, column=2, value="Sim" if f["req"] else "Não"); wi.cell(row=r0 + i, column=3, value=como or "Texto livre.")
    wi.column_dimensions["A"].width = 30; wi.column_dimensions["B"].width = 13; wi.column_dimensions["C"].width = 90
    wb.save(raiz / "modelos" / f"modelo-{k}.xlsx")
print(len(cats), "modelos em", raiz / "modelos")
