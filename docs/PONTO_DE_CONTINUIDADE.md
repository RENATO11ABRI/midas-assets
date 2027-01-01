# Ponto de continuidade

Para outra sessão retomar. Actualizado: 1 Jan 2027, 13h45 (Luanda), pela Frente 01. O estado completo está em `MIDAS_CENTRAL.md`.

## Por onde começar

1. Ler `MIDAS_CENTRAL.md`. Actualizar o ramo `claude/integracao-midas-os` e criar `fase6/<área>` a partir dele.
2. Correr `node --test` (138 passam na v41).
3. Base de testes local: `supabase/staging/local/arrancar.sh`. Guiões em `qualidade/EVIDENCIAS.md`.

## Onde se parou

- As correcções da auditoria, a operação, os preços, o fecho por unidade e a conta do estudante estão no ramo central.
- As alterações 006 a 009 estão testadas em réplica, com reversão. **Nenhuma está na base oficial.**
- O site publicado (`main`) não mudou.

## O que falta para fechar a Fase 6

1. Frente 02: repetir a validação na v41 e testar no navegador notas, presenças, estágios, inventário, indicação e importação.
2. Importação: as categorias além de estudantes e pagamentos, com ficheiros verdadeiros, na base de testes.
3. Cópia fora do Supabase: pronta em `supabase/copia-externa/`, por ligar.
4. Logótipo original.
5. Lista Situação com 10.000 estudantes: acima do limite de 3 s.

## O que só o Director pode fazer

- Desligar «Allow new users to sign up» no painel do Supabase (`SUPABASE.md`).
- Autorizar a aplicação das alterações 006 a 009 e a publicação.
- Mudar o ramo principal do GitHub para `main` e a visibilidade do repositório (`infraestrutura/REPOSITORIO_PRIVADO.md`).
- Entregar: logótipo, Excel do Zango 2, datas de início das turmas, dados bancários, disciplinas dos módulos 2 e 3, meses de práticas, contactos das unidades, feriados de 2027.

## Armadilhas

- Cada alteração a `js/`, `css/` ou `index.html` sobe o `CACHE` em `sw.js`; senão os computadores ficam com a versão antiga.
- Os preços não se escrevem no código; a Direcção muda-os em Finanças › Preços.
- Não criar contas privilegiadas na base oficial.
