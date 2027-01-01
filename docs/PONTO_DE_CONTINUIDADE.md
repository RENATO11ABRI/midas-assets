# Ponto de continuidade

Para outra sessão retomar sem repetir trabalho nem contrariar decisões.
Actualizado: 1 Jan 2027, 12h40 (Luanda).

## Onde está cada coisa
- Repositório: `RENATO11ABRI/midas-assets`.
  - `main`: versão em uso, publicada em `renato11abri.github.io/midas-assets`.
  - `claude/integracao-midas-os`: TODO o trabalho novo (inclui `claude/estagios-portal`). Não foi fundido no `main` (decisão: tudo junto no fim).
  - `claude/loving-bohr-gV34q`: ramo antigo, ainda marcado como principal no GitHub. Tem `escola.html`.
- Base de dados: Supabase, projecto `escola-gestao` (`cfwntrkztoeiugbtcesh`), plano gratuito.
- Decisões da Direcção: `docs/decisoes-estagios-portal.md` (112 decisões + resoluções). As mais recentes prevalecem.
- Mandato de 1 Jan 2027 ("Consolidação, segurança e implementação definitiva"): define o que se pode fazer
  sem pedir autorização e o que precisa dela.
- Acompanhamento: `docs/MIDAS_MASTER_IMPLEMENTATION.md`.

## Estado exacto no momento da paragem (1 Jan 2027, 12h40)
1. Ramo de trabalho: `claude/integracao-midas-os` (= `main` + `claude/estagios-portal` + Fase 2). O `main` publicado não foi alterado.
2. Base: migrações 001–004 aplicadas. A 005 (`supabase/migracoes/005_perfis_portal_financas.sql`) NÃO está aplicada: o pedido de
   confirmação do Supabase expirou duas vezes. Aplicá-la é a primeira acção; fecha a criação livre de contas (risco 1 em `RISCOS.md`).
   Depois de aplicar: testar com contas fictícias dentro de uma operação desfeita (modelo em `VALIDACAO_PERMISSOES.md`), incluindo
   estudante (`portal_dados` só devolve a própria ficha) e coordenador de estágios.
3. Fase 2 escrita neste ramo: `js/financas.js` + `js/financas-app.js` (caixa, anulações, despesas, devoluções, indicações, stock,
   preços por curso, acessos), `js/perfis.js` (perfis, menus, 15 minutos, acessos), `js/importar.js` + `js/importar-app.js`,
   `js/demo.js`, turmas em `js/academico-views.js`, entrada real no `js/portal.js`, `css/midas-os.css` (cores MIDAS).
4. Demonstração privada: `tools/montar-demo.sh <pasta>` monta-a; está num artefacto privado "MIDAS OS — Demonstração privada".
5. Testes: `node --test` → 92 passam. Percursos no navegador testados com os guiões da sessão (13 operações, 0 erros).
6. Verificação da cópia das 03h15 agendada para 2 Jan 2027, 03h40 (Luanda).
7. Painel e riscos: `PAINEL_DE_PROGRESSO.md` e `RISCOS.md`.
8. A seguir: aplicar e validar a 005; contas de teste reais e teste de gravação na base; indicação, stock e reimpressão por testar;
   disciplinas, professores, calendário; resumo de segunda-feira; logótipo original.

## O que a plataforma não deixou fazer
- Mudar o ramo principal do repositório para `main` (definição do repositório). Faz-se à mão no GitHub.
- Ler a configuração do GitHub Pages.

## Pendentes da Direcção
- Confirmar a aplicação das migrações quando a aplicação perguntar.
- Mudar o ramo principal para `main` no GitHub.
- Ligar a protecção contra senhas comprometidas no painel do Supabase.
- Conta de administração da Dra. Gaudência.
- Destino privado e credenciais para a cópia de segurança fora da base.
- Material: Excel do Zango 2, datas de início das turmas, dados bancários, logótipo e cores, disciplinas dos
  módulos 2 e 3, meses de práticas por curso e módulo, equipa e contactos das unidades, preços dos cursos a 0,
  feriados de 2027, designação oficial das duas parcelas da inscrição (10.000 + 7.500 Kz).

## Próximos passos, por ordem
1. Aplicar e testar 001, 002 e 003.
2. Circuito financeiro: talão provisório → confirmação → recibo definitivo; anulação com motivo; devoluções;
   fecho obrigatório; inscrição em duas linhas; cobranças automáticas.
3. Ficha do estudante: módulo, geração, delegado, turma, fotografia, documentos da inscrição.
4. Entrada real do estudante (função no servidor) e contas de professor e delegado.
5. Importador de Excel com pré-visualização, duplicados e reversão.
6. Painel da Direcção, resumo semanal, listas em Word, alertas.
7. Sessão de 15 minutos; testes de regressão das correcções de Dezembro; manuais.

## Critérios para produção (nenhum cumprido)
Permissões por perfil verificadas · isolamento entre unidades · funções internas protegidas · base estruturada ·
cópias automáticas · recuperação testada · financeiro reconciliado · recibos e numeração validados · fecho de
caixa · portal operacional · contas de teste de todos os perfis · importação testada · relatórios conferidos ·
telemóvel comprovado · sem erros críticos · plano de recuperação · manual · formação · autorização final.
