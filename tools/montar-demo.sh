#!/usr/bin/env bash
# Monta a demonstração privada (dados fictícios, sem ligação à base de dados).
# Uso: tools/montar-demo.sh <pasta de saída>
set -euo pipefail
OUT="${1:?indique a pasta de saída}"
SRC="$(cd "$(dirname "$0")/.." && pwd)"
rm -rf "$OUT"; mkdir -p "$OUT"
cp -r "$SRC/index.html" "$SRC/portal.html" "$SRC/css" "$SRC/js" "$SRC/assets" "$SRC/modelos" "$OUT/"
cat > "$OUT/js/config.js" <<'CFG'
/* Demonstração privada: sem ligação à base de dados, dados fictícios. */
window.MIDAS_CONFIG = { supabaseUrl: "", supabaseAnonKey: "", demo: true, escala: false };
CFG
python3 - "$OUT" <<'PY'
import re, sys, pathlib
out = pathlib.Path(sys.argv[1])
for nome in ("index.html", "portal.html"):
    p = out / nome; t = p.read_text(encoding="utf-8")
    t = re.sub(r'\s*<link rel="preconnect"[^>]*>', '', t)
    t = re.sub(r'<link rel="stylesheet" href="https://fonts\.googleapis\.com[^>]*>', '<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fontsource-variable/inter@5/index.min.css" />', t)
    t = re.sub(r'\s*<script src="https://cdn\.jsdelivr\.net/npm/@supabase/supabase-js@2"></script>', '', t)
    t = re.sub(r'\s*<link rel="manifest"[^>]*>', '', t)
    t = re.sub(r'<script>\s*if \("serviceWorker" in navigator\).*?</script>', '', t, flags=re.S)
    t = t.replace("<title>", "<title>DEMONSTRAÇÃO · ", 1)
    if "claude:search" not in t:
        t = re.sub(r"(</title>)", r'\1\n  <meta name="claude:search" content="Demonstração privada do sistema de gestão de um centro de formação, com dados fictícios. Escolhe-se um perfil (Direcção, Secretaria, coordenadores, professor, delegado, estudante) e simulam-se matrículas, pagamentos, confirmação, recibos, turmas, notas, presenças, estágios, fecho de caixa e relatórios. Painel administrativo com menu lateral azul-marinho e portal do estudante para telemóvel." />', t, count=1)
    p.write_text(t, encoding="utf-8")
PY
echo "Demonstração montada em $OUT"
