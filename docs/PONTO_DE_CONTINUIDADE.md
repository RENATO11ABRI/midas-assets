# Ponto de continuidade

Para outra sessão retomar. Actualizado: 1 Jan 2027, 15h03 (Luanda), pela Frente 01. O estado completo está em `MIDAS_CENTRAL.md`.

## Por onde começar

1. Ler `MIDAS_CENTRAL.md`. Actualizar o ramo `claude/integracao-midas-os` e criar `fase6/<área>` a partir dele.
2. Correr `node --test` (150 passam na v52).
3. Base de testes local: `supabase/staging/local/arrancar.sh`. Guiões em `qualidade/EVIDENCIAS.md`.

## Onde se parou

- As correcções da auditoria, a operação, os preços, o fecho por unidade e a conta do estudante estão no ramo central.
- As alterações 006 a 009 estão testadas em réplica, com reversão. **Nenhuma está na base oficial.**
- O site publicado (`main`) não mudou.

## O que falta para fechar a Fase 6

1. Frente 02: validar na v52 a N-23, a N-24, a migração 011, os relatórios por período, o modo noite, e as doze funções que restam no nível 3 (`PAINEL_POR_NIVEIS.md`).
2. Migração 010 no `midas-staging`.
3. Cópia fora do Supabase: pronta, à espera dos dois segredos no repositório `midas-copias`.

## O que só o Director pode fazer

- Desligar «Allow new users to sign up» no painel do Supabase (`SUPABASE.md`).
- Pôr os segredos `LIGACAO_BASE` e `PALAVRA_PASSE` em `midas-copias`.
- Autorizar a aplicação das alterações 006 a 009 e a publicação.
- Mudar o ramo principal do GitHub para `main` e a visibilidade do repositório (`infraestrutura/REPOSITORIO_PRIVADO.md`).
- Entregar: Excel do Zango 2, datas de início das turmas, dados bancários, disciplinas dos módulos 2 e 3, meses de práticas, contactos das unidades, feriados de 2027.

## Armadilhas

- Cada alteração a `js/`, `css/` ou `index.html` sobe o `CACHE` em `sw.js`; senão os computadores ficam com a versão antiga.
- Os preços não se escrevem no código; a Direcção muda-os em Finanças › Preços.
- Não criar contas privilegiadas na base oficial.

## Ramo `fase6/seis-falhas` (Fase 4 da auditoria)

Seis falhas corrigidas por cima da v52, com a migração 012: 198 testes com base e 157 automáticos, sem falhas. Por juntar ao ramo de integração.
**Próxima acção:** Frente 01 junta este ramo à v55 e a Frente 02 valida. Instruções em `qualidade/FASE4_SEIS_FALHAS.md`.
