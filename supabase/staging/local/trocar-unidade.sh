#!/bin/bash
# Faz cópias dos conjuntos antigos com o Zango 2 e Viana trocados, para ensaiar pagamentos quando o caixa do Zango 2 já fechou. Uso: trocar-unidade.sh <pasta>
set -e; D=${1:?pasta}; mkdir -p "$D"; cd "$(dirname "$0")"
for n in modulos operacao-sessoes erros navegador ../testes-duas-sessoes ../testes-interrupcoes ../testes-estabilidade; do F=testes-$n.mjs; [ -f "$F" ] || F=$n.mjs; sed 's/Zango 2/@@U@@/g; s/sec-zango/@@L@@/g; s/\bViana\b/Zango 2/g; s/sec-viana/sec-zango/g; s/@@U@@/Viana/g; s/@@L@@/sec-viana/g' "$F" > "$D/$(basename "$n" | sed s/^testes-//).mjs"; done
