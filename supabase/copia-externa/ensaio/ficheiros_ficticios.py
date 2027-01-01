import concurrent.futures as cf, json, os, sys, urllib.parse, urllib.request
base, k = sys.argv[1:3]
def pedir(c, b, t, x={}): urllib.request.urlopen(urllib.request.Request(base + c, data=b, method="POST", headers={"Authorization": "Bearer " + k, "apikey": k, "Content-Type": t, **x})).read()
l = [(f"comprovativos/pag_{i}/2026122010{i:04d}-abcde.{'pdf' if i % 2 else 'jpg'}", "application/pdf" if i % 2 else "image/jpeg", 3000 + i * 97) for i in range(1, 41)]
l += [(f"fotografias/est_{i}/rosto.jpg", "image/jpeg", 20000) for i in range(1, 16)]
l += [(f"documentos/est_{i}/Declaracao (1a via) {i} & anexo.pdf", "application/pdf", 9000) for i in range(1, 11)]
l += [("documentos/administrativos/acta 1.pdf", "application/pdf", 5 * 1024 * 1024)]
with cf.ThreadPoolExecutor(8) as e: list(e.map(lambda a: pedir("/storage/v1/object/" + urllib.parse.quote(a[0]), os.urandom(a[2]), a[1]), l))
for i in (1, 2, 3): pedir("/auth/v1/admin/users", json.dumps({"email": f"ensaio{i}@teste.local", "password": f"Ficticia-{i}-abc", "email_confirm": True}).encode(), "application/json")
print(f"Criados {len(l)} ficheiros fictícios e 3 contas.")
