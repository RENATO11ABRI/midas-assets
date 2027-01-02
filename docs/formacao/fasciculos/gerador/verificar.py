# -*- coding: utf-8 -*-
"""Verifica os ficheiros de conteúdo dos fascículos: estrutura, dimensão, ortografia e regras de redacção."""
import json, re, sys
ORTO = r"\b(letivo|objetivo|efetivo|infeção|infeções|coletiv\w*|respetiv\w*|atividade|atividades|direção|direções|ação|ações|ato|atos|atual\w*|aspeto|aspetos|contato|contatos|correto|corretos|correta|corretas|detetar|exato|exata|exceto|projeto|projetos|seleção|seção|setor|ótimo|ótima|adotar|adota\w*|afetar|afeta\w*|receção|proteção|desinfeção|reação|reações|fração|frações|inspeção|perspetiva|úmido|úmida|característica\b(?!s)|caraterística\w*|contacto\b)"
# nota: 'contacto' e 'característica' são correctos; retirados abaixo
ORTO = ORTO.replace("|característica\\b(?!s)|caraterística\\w*|contacto\\b", "|caraterística\\w*")
ERRADOS = re.compile(ORTO, re.I)
PROIBIDO = re.compile(r"(decreto|despacho n|lei n\.?º|diploma n|inteligência artificial|modelo de linguagem|chatgpt|claude|#\w+|\bkz\b|kwanza)", re.I)
OBJ_RUIM = re.compile(r"^\s*(conhecer|saber|perceber|compreender|entender)\b", re.I)
TRAVESSAO = "—"

def palavras(s): return len(re.findall(r"\w+", s))

def verificar(caminho):
    d = json.load(open(caminho, encoding="utf-8"))
    erros, avisos = [], []
    tot = 0
    for disc in d["disciplinas"]:
        sig = disc["sigla"]
        for k in ("sigla", "nome", "docente", "carga", "apresentacao", "objectivos_gerais", "unidades", "glossario", "bibliografia"):
            if k not in disc: erros.append(f"{sig}: falta '{k}'")
        for o in disc.get("objectivos_gerais", []):
            if OBJ_RUIM.search(o): erros.append(f"{sig}: objectivo geral com verbo não observável: {o[:60]}")
        for u in disc.get("unidades", []):
            un = f"{sig} U{u.get('n')}"
            for k in ("n", "titulo", "objectivos", "conteudo", "pontos_chave", "actividades", "autoavaliacao"):
                if k not in u: erros.append(f"{un}: falta '{k}'")
            for o in u.get("objectivos", []):
                if OBJ_RUIM.search(o): erros.append(f"{un}: objectivo com verbo não observável: {o[:60]}")
            np = sum(len(s.get("p", [])) for s in u.get("conteudo", []))
            pw = sum(palavras(p) for s in u.get("conteudo", []) for p in s.get("p", []))
            tot += pw
            if np < 6: avisos.append(f"{un}: só {np} parágrafos de conteúdo")
            if pw < 380: avisos.append(f"{un}: conteúdo curto ({pw} palavras)")
            if len(u.get("autoavaliacao", [])) < 3: avisos.append(f"{un}: só {len(u.get('autoavaliacao', []))} perguntas")
            if len(u.get("actividades", [])) < 2: avisos.append(f"{un}: só {len(u.get('actividades', []))} actividades")
            for q in u.get("autoavaliacao", []):
                if not q.get("r"): erros.append(f"{un}: pergunta sem resposta")
        if len(disc.get("glossario", [])) < 8: avisos.append(f"{sig}: glossário com {len(disc.get('glossario', []))} termos")
        if len(disc.get("bibliografia", [])) < 3: avisos.append(f"{sig}: bibliografia com {len(disc.get('bibliografia', []))} referências")
    texto = json.dumps(d, ensure_ascii=False)
    for m in ERRADOS.finditer(texto):
        ctx = texto[max(0, m.start()-30):m.end()+30].replace("\n", " ")
        erros.append(f"ortografia: «{m.group(0)}» … {ctx}")
    for m in PROIBIDO.finditer(texto):
        ctx = texto[max(0, m.start()-40):m.end()+40].replace("\n", " ")
        erros.append(f"proibido: «{m.group(0)}» … {ctx}")
    if TRAVESSAO in texto:
        n = texto.count(TRAVESSAO); avisos.append(f"{n} travessões «—» (serão substituídos por vírgula/dois pontos no gerador se forem poucos)")
    print(f"== {caminho}: {len(d['disciplinas'])} disciplinas, {sum(len(x['unidades']) for x in d['disciplinas'])} unidades, ~{tot} palavras de conteúdo")
    for e in erros: print("  ERRO:", e)
    for a in avisos: print("  aviso:", a)
    return not erros

if __name__ == "__main__":
    ok = all(verificar(c) for c in sys.argv[1:])
    sys.exit(0 if ok else 1)
