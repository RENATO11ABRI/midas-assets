#!/usr/bin/env bash
# Junta o que é preciso para pôr o sistema de pé noutro projecto, além dos dados. Nada aqui é senha nem chave secreta.
# Uso: ./configuracao.sh <pasta>   Variáveis: CODIGO=sim guarda também todo o código e histórico (PALAVRA_PASSE, gh).
set -euo pipefail
pasta=$(mkdir -p "${1:?Indique a pasta}" && cd "$1" && pwd); aqui=$(cd "$(dirname "$0")" && pwd); tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
git clone -q --mirror "${REPO_CODIGO:-https://github.com/RENATO11ABRI/midas-assets.git}" "$tmp/codigo"
git -C "$tmp/codigo" for-each-ref --format='%(objectname) %(refname)' refs/heads refs/tags > "$pasta/versoes-do-codigo.txt"
git -C "$tmp/codigo" show main:js/config.js > "$pasta/config-do-site.js"
git -C "$tmp/codigo" archive --format=tar.gz -o "$pasta/supabase-e-documentos.tar.gz" "${RAMO_BASE:-claude/integracao-midas-os}" supabase docs
url=$(grep -oE 'https://[a-z]{20}\.supabase\.co' "$pasta/config-do-site.js" | head -1); chave=$(grep -oE 'eyJ[A-Za-z0-9_.-]+' "$pasta/config-do-site.js" | head -1)
# Regras de entrada em vigor (registo livre, formas de entrar). A chave usada é a pública do site.
curl -fsS --retry 3 -H "apikey: $chave" "$url/auth/v1/settings" | jq . > "$pasta/regras-de-entrada.json"
[ "$(jq .disable_signup "$pasta/regras-de-entrada.json")" = true ] || echo "::warning::O registo livre de contas está LIGADO na base oficial."
cp "$aqui/RECUPERACAO.md" "$pasta/"
echo "Configuração junta: $(ls "$pasta" | wc -l) ficheiros, $(wc -l < "$pasta/versoes-do-codigo.txt") ramos e marcas."

if [ "${CODIGO:-}" = sim ]; then
  n="codigo-$(date -u +%Y-%m-%d-%H%M%S).bundle.gpg"; t=${PREFIXO:-ficheiros}-codigo
  git -C "$tmp/codigo" bundle create -q "$tmp/codigo.bundle" --all
  gpg --batch --yes --quiet --pinentry-mode loopback --passphrase-fd 3 --symmetric --cipher-algo AES256 -o "$tmp/$n" "$tmp/codigo.bundle" 3<<<"${PALAVRA_PASSE:?Falta PALAVRA_PASSE}"
  gh release view "$t" >/dev/null 2>&1 || gh release create "$t" --title "$t" --notes "Código e histórico do MIDAS OS, cifrados, uma vez por semana. Não apagar." --latest=false >/dev/null
  gh release upload "$t" "$tmp/$n"; mkdir "$tmp/volta"; gh release download "$t" -p "$n" -D "$tmp/volta"
  gpg --batch --quiet --pinentry-mode loopback --passphrase-fd 3 --decrypt -o "$tmp/volta/c.bundle" "$tmp/volta/$n" 3<<<"$PALAVRA_PASSE"
  git clone -q --mirror "$tmp/volta/c.bundle" "$tmp/volta/repo"
  diff <(git -C "$tmp/codigo" for-each-ref refs/heads refs/tags) <(git -C "$tmp/volta/repo" for-each-ref refs/heads refs/tags) >/dev/null || { echo "FALHOU: o código guardado não é igual."; exit 1; }
  echo "Código guardado e conferido: $n"
  # Ficam as últimas oito semanas; cada pacote tem o histórico completo.
  gh release view "$t" --json assets --jq '.assets[].name' | sort | head -n -8 | while read -r v; do gh release delete-asset "$t" "$v" --yes; done
fi
