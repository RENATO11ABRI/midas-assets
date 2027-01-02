# Os oito manuais do MIDAS OS (MIDAS-POR-010)

Um manual por pessoa, com os ecrãs da v57. Os manuais 1, 2, 3 e 8 seguem a v58 (linha `versao:`). Cada `.md` é a fonte; `gerar.py` faz os PDF:

    python3 gerar.py <pasta de destino>        # os oito
    python3 gerar.py <pasta de destino> 3      # só o da Secretaria

- `_entrar.md`, `_precos.md` e `_contactos.md` repetem-se em vários manuais. Mudou um preço? Muda-se só em `_precos.md`, depois de `docs/financeiro/PRECOS_OFICIAIS.md`.
- As imagens foram tiradas a 1 Jan 2027 na base de testes local (`supabase/staging/local/arrancar.sh`), com estudantes fictícios. Os recibos estão cortados acima do código QR, que não se gera sem Internet.
- Não escrever aqui palavras-passe nem nomes ou telefones reais: o repositório é público. Os contactos preenchem-se à mão, no papel.
- Por confirmar no Manual 8: a primeira cópia automática da madrugada.
