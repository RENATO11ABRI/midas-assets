# Ponto de continuidade

Para outra sessão retomar. Actualizado: 1 Jan 2027, 15h12 (Luanda), pela Frente 01. O estado completo está em `MIDAS_CENTRAL.md`.

## Por onde começar

1. Ler `MIDAS_CENTRAL.md`. Actualizar o ramo `claude/integracao-midas-os` e criar `fase6/<área>` a partir dele.
2. Correr `node --test` (177 passam na v59).
3. Base de testes local: `supabase/staging/local/arrancar.sh`. Guiões em `qualidade/EVIDENCIAS.md`.

## Onde se parou

- As correcções da auditoria, a operação, os preços, o fecho por unidade e a conta do estudante estão no ramo central.
- As alterações 006 a 009 e os 14 preços corrigidos estão na **base oficial** desde 1 Jan 2027, 16h18, depois da primeira cópia externa. No site publicado, eliminar um recibo deixou de funcionar. A 011 entrou às 16h26. A 010 fica para a janela de publicação.
- A v55 está publicada em `midas26.com` desde 1 Jan 2027, 16h39 (`PUBLICACAO.md`), e a 010 está na base oficial desde as 16h51. A v57, que corrige duas falhas graves de sessão (N-36 e N-37), esteve publicada desde as 17h24; a v58 desde 2 Jan 2027, 03h46; a v59 está publicada desde 2 Jan, 10h22, com 015 a 019 na base oficial. Sem estudantes nem pagamentos reais até ordem dele.

## Depois da Fase 6 (`FASE_6_ENCERRAMENTO.md`)

1. Nenhuma função no nível 3: 44 funções no nível 4 (`PAINEL_POR_NIVEIS.md`); aspecto aprovado pelo Director a 1 Jan 2027, 15h30.
2. Migração 010: no `midas-staging`; na base oficial, só na janela de publicação (`PUBLICACAO.md`).
3. Cópia fora do Supabase: ligada, diária às 03h40. Falta incluir os comprovativos.

## O que só o Director pode fazer

- Autorizar a publicação (`PUBLICACAO.md`). As alterações 006 a 009 já estão na base oficial; a 011 também. A 010 está por autorizar.
- Mudar o ramo principal do GitHub para `main` e a visibilidade do repositório (`infraestrutura/REPOSITORIO_PRIVADO.md`).
- Entregar: Excel do Zango 2, datas de início das turmas, dados bancários, disciplinas dos módulos 2 e 3, meses de práticas, contactos das unidades, feriados de 2027.

## Armadilhas

- Cada alteração a `js/`, `css/` ou `index.html` sobe o `CACHE` em `sw.js`; senão os computadores ficam com a versão antiga.
- Os preços não se escrevem no código; a Direcção muda-os em Finanças › Preços.
- Não criar contas privilegiadas na base oficial.
