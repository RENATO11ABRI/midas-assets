#!/usr/bin/env python3
"""Cópia cifrada dos ficheiros guardados no Supabase (comprovativos e qualquer outro balde) e a sua reposição.

Cada ficheiro é copiado uma só vez, para um pacote cifrado com a data. O índice, também cifrado, diz em que pacote está
cada ficheiro, a sua impressão digital (SHA-256) e a que pagamento e estudante pertence.

  ficheiros.py copiar     ORIGEM, PALAVRA_PASSE, FICHEIROS_URL        só lê a origem; copia o que falta e confere
  ficheiros.py verificar  PALAVRA_PASSE                               abre todos os pacotes e confere cada ficheiro
  ficheiros.py repor      PALAVRA_PASSE, DESTINO, DESTINO_URL, CHAVE_SERVICO [INDICE]   para um projecto NOVO, depois do repor.sh

Os pacotes vivem nas «Releases» do repositório (DEPOSITO=github) ou numa pasta (DEPOSITO=/caminho).
Não escreve nomes de ficheiros nem dados pessoais no registo.
"""
import concurrent.futures as cf, datetime, hashlib, json, os, pathlib, subprocess, sys, tarfile, tempfile, time, urllib.error, urllib.parse, urllib.request

INDICE = "indice.json.gpg"
MAXIMO = 500 * 1024 * 1024  # por pacote

LISTA = r"""
set timezone = 'UTC'; set search_path = pg_catalog;
select json_build_object('id', o.id, 'balde', o.bucket_id, 'nome', o.name, 'bytes', (o.metadata->>'size')::bigint,
  'tipo', coalesce(o.metadata->>'mimetype', 'application/octet-stream'), 'versao', coalesce(o.metadata->>'eTag', ''),
  'pagamento', p.id, 'estudante', e.id)
from storage.objects o
left join public.pagamentos p on o.bucket_id = 'comprovativos' and p.id = split_part(o.name, '/', 1)
left join public.estudantes e on e.id = coalesce(p.dados->>'estudanteId', split_part(o.name, '/', 1))
-- A primeira pasta do caminho é o pagamento (comprovativos) ou o próprio estudante (fotografias e documentos).
where o.metadata is not null order by o.bucket_id collate "C", o.name collate "C";
"""


def falhar(t):
    print("FALHOU: " + t); sys.exit(1)


def var(n):
    return os.environ.get(n) or falhar("falta " + n)


def sha(b):
    return hashlib.sha256(b).hexdigest()


def listar(ligacao):
    amb = dict(os.environ, PGOPTIONS="-c default_transaction_read_only=on")
    r = subprocess.run(["psql", ligacao, "-XqAt", "-v", "ON_ERROR_STOP=1"], input=LISTA, capture_output=True, text=True, env=amb)
    if r.returncode: falhar("não foi possível ler a lista de ficheiros da base.")
    return [json.loads(l) for l in r.stdout.splitlines() if l]


def gpg(modo, dados):
    """Cifra ou abre em memória; a palavra-passe passa por um canal próprio e nunca por argumento."""
    r, w = os.pipe(); os.write(w, var("PALAVRA_PASSE").encode() + b"\n"); os.close(w)
    op = ["--symmetric", "--cipher-algo", "AES256"] if modo == "cifrar" else ["--decrypt"]
    try: p = subprocess.run(["gpg", "--batch", "--quiet", "--pinentry-mode", "loopback", "--passphrase-fd", str(r), *op], input=dados, capture_output=True, pass_fds=[r])
    finally: os.close(r)
    if p.returncode: falhar("ficheiro estragado ou palavra-passe errada.")
    return p.stdout


class Pasta:
    def __init__(s, d): s.d = pathlib.Path(d); s.d.mkdir(parents=True, exist_ok=True)
    def nomes(s): return {p.name for p in s.d.iterdir()}
    def ler(s, n): return (s.d / n).read_bytes()
    def guardar(s, n, b): (s.d / n).write_bytes(b)


class GitHub:
    """Uma «Release» por ano para os pacotes (limite de 1000 por release) e outra para o índice."""
    def __init__(s, prefixo): s.p = prefixo
    def gh(s, *a, ok=False):
        r = subprocess.run(["gh", *a], capture_output=True, text=True)
        if r.returncode and not ok: falhar("GitHub recusou: gh " + " ".join(a[:2]) + ": " + r.stderr.strip()[:200])
        return r
    def onde(s, n): return s.p + ("-indice" if n == INDICE else "-" + n.split("-")[1])
    def nomes(s):
        rel = json.loads(s.gh("release", "list", "--limit", "200", "--json", "tagName").stdout)
        s.tags = {r["tagName"] for r in rel if r["tagName"].startswith(s.p + "-")}
        return {a["name"] for t in s.tags for a in json.loads(s.gh("release", "view", t, "--json", "assets").stdout)["assets"]}
    def ler(s, n):
        with tempfile.TemporaryDirectory() as d:
            s.gh("release", "download", s.onde(n), "-p", n, "-D", d); return (pathlib.Path(d) / n).read_bytes()
    def guardar(s, n, b):
        t = s.onde(n)
        if t not in s.tags:
            s.gh("release", "create", t, "--title", t, "--notes", "Ficheiros cifrados da cópia de segurança. Não apagar.", "--latest=false"); s.tags.add(t)
        with tempfile.TemporaryDirectory() as d:
            f = pathlib.Path(d) / n; f.write_bytes(b)
            s.gh("release", "upload", t, str(f), *(["--clobber"] if n == INDICE else []))


def deposito():
    d = os.environ.get("DEPOSITO", "github")
    return GitHub(os.environ.get("PREFIXO", "ficheiros")) if d == "github" else Pasta(d)


class Identidade:
    """Identidade assinada pelo GitHub para esta execução. Dura minutos; renova-se a cada três."""
    def __init__(s): s.em = 0; s.t = None
    def token(s):
        if time.time() - s.em > 180:
            u = var("ACTIONS_ID_TOKEN_REQUEST_URL") + "&audience=midas-copia-ficheiros"
            q = urllib.request.Request(u, headers={"Authorization": "Bearer " + var("ACTIONS_ID_TOKEN_REQUEST_TOKEN")})
            s.t = json.load(urllib.request.urlopen(q, timeout=30))["value"]; s.em = time.time()
        return s.t


def pedir(q, tentativas=3):
    for i in range(tentativas):
        try:
            with urllib.request.urlopen(q, timeout=120) as r: return r.read()
        except urllib.error.HTTPError as e:
            if e.code < 500 or i == tentativas - 1: falhar(f"o servidor respondeu {e.code}: {e.read()[:120].decode(errors='replace')}")
        except OSError as e:
            if i == tentativas - 1: falhar("sem ligação ao servidor: " + type(e).__name__)
        time.sleep(2 ** i)


def em_paralelo(f, l):
    with cf.ThreadPoolExecutor(4) as ex: return list(ex.map(f, l))


def abrir(dep, nome):
    """Devolve {id: bytes} de um pacote."""
    import io
    with tarfile.open(fileobj=io.BytesIO(gpg("abrir", dep.ler(nome)))) as t: return {m.name: t.extractfile(m).read() for m in t if m.isfile()}


def conferir(indice, pacote, conteudo):
    for f in indice:
        if f["pacote"] == pacote and sha(conteudo.get(f["id"], b"")) != f["sha256"]: falhar(f"ficheiro {f['id']} em falta ou alterado em {pacote}.")


def copiar():
    import io
    dep = deposito(); nomes = dep.nomes()
    antes = json.loads(gpg("abrir", dep.ler(INDICE))) if INDICE in nomes else []
    lista = listar(var("ORIGEM"))
    # Um pacote que desapareceu do depósito obriga a copiar de novo os ficheiros que ele tinha.
    tem = {(f["id"], f["versao"]): f for f in antes if f["pacote"] in nomes}
    perdidos = len({f["pacote"] for f in antes} - nomes)
    if perdidos: print(f"::warning::Faltam {perdidos} pacotes no depósito; os ficheiros que ainda existem na base são copiados de novo.")
    novos = [f for f in lista if (f["id"], f["versao"]) not in tem]
    ident = Identidade()
    def endereco(balde, nome): return urllib.request.Request(var("FICHEIROS_URL") + "?" + urllib.parse.urlencode({"balde": balde, "nome": nome}), headers={"Authorization": "Bearer " + ident.token()})
    # Prova de acesso diária, mesmo sem ficheiros novos: identidade aceite e ficheiro inexistente dá 404.
    try: urllib.request.urlopen(endereco("comprovativos", "prova-de-acesso/nao-existe"), timeout=60); falhar("a prova de acesso devolveu um ficheiro que não devia existir.")
    except urllib.error.HTTPError as e:
        # Sem a função instalada também vem 404, mas com outra resposta.
        if e.code != 404 or "Ficheiro indispon" not in e.read(300).decode(errors="replace"): falhar(f"a função copia-ficheiros não está instalada, está em baixo ou recusou a identidade ({e.code}).")
    except OSError as e: falhar("sem ligação à função copia-ficheiros: " + type(e).__name__)
    def buscar(f):
        b = pedir(endereco(f["balde"], f["nome"]))
        if len(b) != f["bytes"]: falhar(f"ficheiro {f['id']} veio com {len(b)} bytes em vez de {f['bytes']}.")
        return b
    marca = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d-%H%M%S"); n = 0
    while novos:
        lote, soma = [], 0
        while novos and (not lote or soma + novos[0]["bytes"] <= MAXIMO): soma += novos[0]["bytes"]; lote.append(novos.pop(0))
        n += 1; pacote = f"ficheiros-{marca}-{n}.tar.gpg"; buf = io.BytesIO(); conteudo = em_paralelo(buscar, lote)
        for f, b in zip(lote, conteudo): f.update(sha256=sha(b), pacote=pacote)
        # O pacote leva a sua própria lista: mesmo sem o índice, sabe-se de quem é cada ficheiro.
        with tarfile.open(fileobj=buf, mode="w") as t:
            for nome, b in [("lista.json", json.dumps(lote, ensure_ascii=False).encode()), *((f["id"], b) for f, b in zip(lote, conteudo))]:
                i = tarfile.TarInfo(nome); i.size = len(b); t.addfile(i, io.BytesIO(b))
        dep.guardar(pacote, gpg("cifrar", buf.getvalue()))
        conferir(lote, pacote, abrir(dep, pacote))  # volta a ler do depósito, como numa emergência
        tem.update({(f["id"], f["versao"]): f for f in lote})
    # A ligação ao estudante é sempre a de hoje; a impressão digital e o pacote são os da cópia.
    indice = [dict(f, sha256=tem[(f["id"], f["versao"])]["sha256"], pacote=tem[(f["id"], f["versao"])]["pacote"]) for f in lista]
    b = json.dumps(indice, ensure_ascii=False).encode()
    dep.guardar(INDICE, gpg("cifrar", b))
    if json.loads(gpg("abrir", dep.ler(INDICE))) != indice: falhar("o índice guardado não é igual.")
    if len(sys.argv) > 2: pathlib.Path(sys.argv[2]).write_bytes(b)
    soltos = sum(1 for f in indice if not f["estudante"])
    print(f"Ficheiros copiados e conferidos: {len(indice)} na base, {sum(f['bytes'] for f in indice)} bytes, {n} pacotes novos, {soltos} sem estudante.")


def verificar(indice=None, fazer=lambda f, b: None):
    dep = deposito(); nomes = dep.nomes()
    if indice is None: indice = json.loads(gpg("abrir", dep.ler(INDICE))) if INDICE in nomes else falhar("não há índice no depósito.")
    pacotes = sorted({f["pacote"] for f in indice})
    for p in pacotes:
        if p not in nomes: falhar("falta o pacote " + p)
        c = abrir(dep, p); conferir(indice, p, c)
        em_paralelo(lambda f: fazer(f, c[f["id"]]), [f for f in indice if f["pacote"] == p])
    print(f"Depósito conferido: {len(indice)} ficheiros em {len(pacotes)} pacotes, todos iguais ao original.")
    return indice


def repor():
    base, url, chave = var("DESTINO"), var("DESTINO_URL").rstrip("/"), var("CHAVE_SERVICO")
    ja = len(listar(base))
    if ja: falhar(f"o destino já tem {ja} ficheiros. Use um projecto novo.")
    cab = {"Authorization": "Bearer " + chave, "apikey": chave}
    def endereco(f): return url + "/storage/v1/object/" + urllib.parse.quote(f["balde"] + "/" + f["nome"])
    def enviar(f, b):
        pedir(urllib.request.Request(endereco(f), data=b, method="POST", headers=dict(cab, **{"Content-Type": f["tipo"], "x-upsert": "false"})))
        if sha(pedir(urllib.request.Request(endereco(f), headers=cab))) != f["sha256"]: falhar(f"ficheiro {f['id']} ficou diferente.")
    dado = os.environ.get("INDICE")
    indice = verificar(json.loads(pathlib.Path(dado).read_bytes()) if dado else None, enviar)
    ligar = lambda l: {(f["balde"], f["nome"]): (f["pagamento"], f["estudante"]) for f in l}
    a, b = ligar(indice), ligar(listar(base))
    if a != b: falhar(f"{sum(1 for k in a.keys() | b.keys() if a.get(k) != b.get(k))} ficheiros não ficaram ligados ao mesmo pagamento e estudante.")
    print(f"Ficheiros repostos: {len(a)}, todos iguais e ligados ao mesmo pagamento; {sum(1 for v in a.values() if v[1])} ligados ao mesmo estudante.")


if __name__ == "__main__":
    acoes = {"copiar": copiar, "verificar": verificar, "repor": repor}
    acoes.get(sys.argv[1] if len(sys.argv) > 1 else "", lambda: falhar("indique copiar, verificar ou repor."))()
