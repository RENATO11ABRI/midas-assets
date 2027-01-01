#!/usr/bin/env bash
# Copia a base para um ficheiro cifrado e prova que a cópia se consegue repor. Só lê a base de origem.
# JUNTAR (opcional): pasta com o índice dos ficheiros e a configuração, que segue dentro da mesma cópia cifrada.
# Variáveis: ORIGEM (ligação à base), TESTE (base vazia e descartável), PALAVRA_PASSE. Uso: ./copiar.sh <pasta de saída>
set -euo pipefail
: "${ORIGEM:?Falta ORIGEM}" "${TESTE:?Falta TESTE}" "${PALAVRA_PASSE:?Falta PALAVRA_PASSE}"
[ "${#PALAVRA_PASSE}" -ge 16 ] || { echo "A palavra-passe precisa de 16 caracteres ou mais."; exit 1; }
aqui=$(cd "$(dirname "$0")" && pwd); saida=$(mkdir -p "${1:?Indique a pasta de saída}" && cd "$1" && pwd)
umask 077; tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT; mkdir "$tmp/c"
export PGOPTIONS="-c default_transaction_read_only=on"

# Uma só fotografia da base: o que for gravado durante a cópia fica para a seguinte.
coproc FOTO { psql "$ORIGEM" -XqAt -v ON_ERROR_STOP=1; }
foto_pid=$FOTO_PID
echo "begin isolation level repeatable read read only; select pg_export_snapshot();" >&"${FOTO[1]}"
read -r -t 60 foto <&"${FOTO[0]}" || { echo "Não foi possível ligar à base de origem."; exit 1; }
[[ "$foto" =~ ^[0-9A-Fa-f-]+$ ]] || { echo "Fotografia da base inválida."; exit 1; }
ler() { { echo "begin isolation level repeatable read read only; set transaction snapshot '$foto';"; cat "$aqui/$1"; } | psql "$ORIGEM" -Xq -v ON_ERROR_STOP=1; }
ler manifesto.sql > "$tmp/c/manifesto.txt"
ler extra.sql > "$tmp/c/extra.sql"
pg_dump "$ORIGEM" --snapshot="$foto" -Fc -n public --no-owner -f "$tmp/c/public.dump"
pg_dump "$ORIGEM" --snapshot="$foto" -Fc --data-only -t auth.users -t auth.identities -f "$tmp/c/contas.dump"
pg_dump "$ORIGEM" --snapshot="$foto" -Fc --schema-only --no-owner --no-acl -t auth.users -t auth.identities -f "$tmp/c/contas-estrutura.dump"
echo "\\q" >&"${FOTO[1]}"; wait "$foto_pid" || true
unset PGOPTIONS
grep -q '^tabela|public\.estudantes|' "$tmp/c/manifesto.txt" || { echo "A cópia não tem a tabela de estudantes."; exit 1; }

if [ -n "${JUNTAR:-}" ]; then mkdir "$tmp/c/juntos"; cp "$JUNTAR"/* "$tmp/c/juntos/"; fi
nome="midas-$(date -u +%Y-%m-%d-%H%M).tar.gpg"
tar -C "$tmp/c" -cf - . | gpg --batch --yes --quiet --pinentry-mode loopback --passphrase-fd 3 --symmetric --cipher-algo AES256 -o "$saida/$nome.parcial" 3<<<"$PALAVRA_PASSE"

# O ensaio parte do ficheiro cifrado, tal como numa emergência. Sem ensaio, a cópia não fica com o nome final.
psql "$TESTE" -Xq -v ON_ERROR_STOP=1 -f "$aqui/base-teste.sql"
ENSAIO=sim DESTINO="$TESTE" "$aqui/repor.sh" "$saida/$nome.parcial"
mv "$saida/$nome.parcial" "$saida/$nome"
(cd "$saida" && sha256sum "$nome" > "$nome.sha256")
echo "Cópia criada e reposta com sucesso: $nome ($(stat -c %s "$saida/$nome") bytes)"
