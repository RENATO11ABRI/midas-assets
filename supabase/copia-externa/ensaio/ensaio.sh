#!/usr/bin/env bash
# Chamado por ensaio-recuperacao.yml. Dados fictícios; senha e ficheiros inventados a cada execução.
set -euo pipefail
raiz=$(cd "$(dirname "$0")/.." && pwd); codigo=${CODIGO_DIR:-$raiz/codigo}; t=$(mktemp -d); export PALAVRA_PASSE=$(openssl rand -hex 16)
A=postgresql://postgres:postgres@127.0.0.1:54322/postgres; B=postgresql://postgres:postgres@127.0.0.1:55322/postgres
versao=supabase@3.8.0; menos=studio,mailpit,imgproxy,logflare,vector,realtime,postgres-meta,supavisor
limpar() { for p in a b; do (cd "$t/$p" 2>/dev/null && npx -y $versao stop --no-backup >/dev/null 2>&1) || true; done
  if [ "${DEPOSITO:-github}" = github ]; then for r in $(gh release list --json tagName --jq '.[].tagName' | grep '^ensaio-' || true); do gh release delete "$r" --yes --cleanup-tag; done; fi; }
trap limpar EXIT
for p in a b; do mkdir -p "$t/$p"; (cd "$t/$p"; npx -y $versao init --force >/dev/null 2>&1); done
sed -i 's/"project_id": "b"/"project_id": "midasb"/; s/: 543\([0-9][0-9]\)/: 553\1/; s/"inspector_port": 8083/"inspector_port": 8093/' "$t/b/supabase/config.jsonc"
python3 -I - "$t/a/supabase/config.jsonc" <<'P'
import sys; p = sys.argv[1]; s = open(p).read(); i = s.rindex("}")
open(p, "w").write(s[:i].rstrip().rstrip(",") + ',\n  "functions": {"copia-ficheiros": {"verify_jwt": false}}\n}\n')
P
mkdir -p "$t/a/supabase/functions"; cp -r "$codigo/supabase/functions/copia-ficheiros" "$t/a/supabase/functions/"
(cd "$t/a"; npx -y $versao start -x $menos >"$t/a.log" 2>&1) & pa=$!
(cd "$t/b"; npx -y $versao start -x $menos,edge-runtime >"$t/b.log" 2>&1) & pb=$!
wait $pa || { tail -20 "$t/a.log"; exit 1; }; wait $pb || { tail -20 "$t/b.log"; exit 1; }
chave() { (cd "$t/$1"; npx -y $versao status -o env 2>/dev/null) | sed -n 's/^SERVICE_ROLE_KEY="\(.*\)"/\1/p'; }
KA=$(chave a); KB=$(chave b)
q() { psql "$A" -Xq -v ON_ERROR_STOP=1 "$@" 2>&1 | grep -E 'ERROR' && exit 1 || true; }
for f in schema extras lixo crm-mensagens; do q -f "$codigo/supabase/$f.sql"; done
q -c "create extension if not exists pg_cron"
q -c "create or replace function public.get_proximo_numero_recibo() returns text language sql as 'select null::text'; create or replace function public.set_atualizado_em() returns trigger language plpgsql as 'begin new.atualizado_em := now(); return new; end';"
# A 010 fica de fora enquanto não estiver na base oficial.
for f in "$codigo"/supabase/migracoes/0*.sql; do case $f in */010_*) ;; *) q -f "$f";; esac; done
q -f "$raiz/ensaio/dados.sql"
python3 -I "$raiz/ensaio/ficheiros_ficticios.py" http://127.0.0.1:54321 "$KA"
export FICHEIROS_URL=http://127.0.0.1:54321/functions/v1/copia-ficheiros
cd "$raiz"; mkdir "$t/juntar"
echo "== Cópia dos ficheiros"; ORIGEM=$A python3 ficheiros.py copiar "$t/juntar/ficheiros.json"
echo "== Segunda cópia, sem novidades"; ORIGEM=$A python3 ficheiros.py copiar "$t/juntar/ficheiros.json"
echo "== Cópia da base e das contas"; ORIGEM=$A TESTE=postgresql://postgres:ensaio@127.0.0.1:5599/postgres JUNTAR="$t/juntar" ./copiar.sh "$t/saida"
echo "== Recuperação num Supabase vazio"; DESTINO=$B JUNTOS="$t/juntos" ./repor.sh "$t"/saida/midas-*.tar.gpg
DESTINO=$B DESTINO_URL=http://127.0.0.1:55321 CHAVE_SERVICO=$KB INDICE="$t/juntos/ficheiros.json" python3 ficheiros.py repor
echo "== A conta fictícia entra no sistema recuperado"
curl -fsS -X POST -H "apikey: $KB" -H 'content-type: application/json' -d '{"email":"ensaio1@teste.local","password":"Ficticia-1-abc"}' "http://127.0.0.1:55321/auth/v1/token?grant_type=password" | jq -e '.access_token | length > 100' >/dev/null && echo "Entrou."
lig() { psql "$1" -XAtc "select o.bucket_id, md5(string_agg(o.name || '>' || e.id || '>' || (e.dados->>'nome') || '>' || coalesce(p.dados->>'recibo', ''), ',' order by o.name collate \"C\")), count(*) from storage.objects o left join pagamentos p on p.id = split_part(o.name, '/', 1) join estudantes e on e.id = coalesce(p.dados->>'estudanteId', split_part(o.name, '/', 1)) group by 1 order by 1"; }
diff <(lig "$A") <(lig "$B") && { echo "== Ficheiros por estudante, iguais nos dois:"; lig "$B" | awk -F'|' '{print "  " $1 ": " $3}'; }
echo "RECUPERAÇÃO COMPLETA: APROVADA"
