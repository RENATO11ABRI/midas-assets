#!/usr/bin/env bash
# Repõe uma cópia numa base NOVA e compara com o original. Recusa-se a escrever numa base que já tenha tabelas.
# JUNTOS (opcional): pasta onde deixar o índice dos ficheiros e a configuração que vieram na cópia.
# Variáveis: DESTINO (ligação à base nova), PALAVRA_PASSE. Uso: ./repor.sh <ficheiro .tar.gpg>
set -euo pipefail
: "${DESTINO:?Falta DESTINO}" "${PALAVRA_PASSE:?Falta PALAVRA_PASSE}"
aqui=$(cd "$(dirname "$0")" && pwd); umask 077; tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT; mkdir "$tmp/c"
sql() { psql "$DESTINO" -Xq -v ON_ERROR_STOP=1 "$@"; }
n=$(sql -Atc "select count(*) from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'v', 'S')")
[ "$n" = 0 ] || { echo "RECUSADO: a base de destino já tem $n tabelas. Use um projecto novo e vazio."; exit 1; }
gpg --batch --quiet --pinentry-mode loopback --passphrase-fd 3 --decrypt -o "$tmp/c.tar" "${1:?Indique o ficheiro}" 3<<<"$PALAVRA_PASSE" || { echo "Ficheiro estragado ou palavra-passe errada."; exit 1; }
tar -C "$tmp/c" -xf "$tmp/c.tar"; rm "$tmp/c.tar"; cd "$tmp/c"
rep() { pg_restore -d "$DESTINO" --exit-on-error --no-owner "$@"; }

if [ "${ENSAIO:-}" = sim ]; then  # num projecto Supabase a tabela das contas já existe
  pg_restore -l contas-estrutura.dump | grep -E ' (TABLE|CONSTRAINT) ' > lista-contas
  rep -L lista-contas contas-estrutura.dump
fi
# Sem isto, as funções reservadas nasciam abertas ao público (permissões de origem do Supabase).
for p in anon authenticated service_role; do for o in tables functions sequences; do
  echo "alter default privileges in schema public revoke all on $o from $p;"; done; done | sql
pg_restore -l public.dump | grep -vE ' SCHEMA - public | COMMENT - SCHEMA public | DEFAULT ACL .* supabase_admin$' > lista
# Os automatismos só entram depois dos dados, para nada disparar durante a reposição.
rep --section=pre-data -L lista public.dump
rep contas.dump
rep --section=data -L lista public.dump
rep --section=post-data -L lista public.dump
sql -f extra.sql
psql "$DESTINO" -Xq -v ON_ERROR_STOP=1 -f "$aqui/manifesto.sql" > reposto.txt
if ! diff <(grep -v '^sequencia|' manifesto.txt) <(grep -v '^sequencia|' reposto.txt); then echo "FALHOU: a base reposta não é igual à original (diferenças acima)."; exit 1; fi
# Os contadores automáticos andam fora das transacções: na cópia podem estar adiantados, nunca atrasados.
awk -F'|' '$1 != "sequencia" { next } NR == FNR { a[$2] = $3; next } { v[$2] = $3 }
  END { for (k in a) if (!(k in v) || (a[k] != "nova" && (v[k] == "nova" || v[k] + 0 < a[k] + 0))) { print "FALHOU: contador atrasado: " k; e = 1 } exit e }' manifesto.txt reposto.txt
awk -F'|' '$1 == "tabela" { t++; l += $3 } END { printf "Reposição igual à original: %d tabelas, %d linhas.\n", t, l }' manifesto.txt
if [ -n "${JUNTOS:-}" ] && [ -d juntos ]; then mkdir -p "$JUNTOS"; cp juntos/* "$JUNTOS/"; fi
