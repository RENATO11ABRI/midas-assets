# Ponto de continuidade

Para outra sessão retomar sem repetir trabalho nem contrariar decisões.
Actualizado: 1 Jan 2027, 11h20 (Luanda).

## Onde está cada coisa
- Repositório: `RENATO11ABRI/midas-assets`.
  - `main`: versão em uso, publicada em `renato11abri.github.io/midas-assets`.
  - `claude/estagios-portal`: TODO o trabalho novo. Não foi fundido no `main` (decisão: tudo junto no fim).
  - `claude/loving-bohr-gV34q`: ramo antigo, ainda marcado como principal no GitHub. Tem `escola.html`.
- Base de dados: Supabase, projecto `escola-gestao` (`cfwntrkztoeiugbtcesh`), plano gratuito.
- Decisões da Direcção: `docs/decisoes-estagios-portal.md` (112 decisões + resoluções). As mais recentes prevalecem.
- Mandato de 1 Jan 2027 ("Consolidação, segurança e implementação definitiva"): define o que se pode fazer
  sem pedir autorização e o que precisa dela.
- Acompanhamento: `docs/MIDAS_MASTER_IMPLEMENTATION.md`.

## Estado exacto no momento da paragem
1. As três migrações estão escritas em `supabase/migracoes/` e NENHUMA foi aplicada. A ferramenta de
   migrações pediu confirmação ao Director e ficou sem resposta. Ordem: 001, 002, 003.
2. Depois de aplicar a 001: correr `select copias.criar('manual')`, depois `select copias.testar_recuperacao(<id>, 'cursos')`
   e comparar com `select count(*) from public.cursos`. Só então activar o agendamento (pg_cron) que está
   comentado no fim do ficheiro.
3. Depois de aplicar a 002: testar com contas de teste fictícias (Secretaria de duas unidades, professor,
   delegado, conta desactivada) que cada uma só vê o que deve, e que `proximo_contador` recusa quem não tem sessão.
   Confirmar que a tarefa "Manter a base de dados acordada" continua a receber resposta 200.
4. Dados já corrigidos na base (sem migração): unidades, formas de pagamento, horários, Declaração inactiva,
   cursos sem "Polo Sede".
5. No ramo: motor de cobrança (`js/cobranca.js`), regras (`js/regras.js`), dados (`js/academico-data.js`),
   ecrãs (`js/academico-views.js`), portal (`portal.html`, `js/portal.js`, `js/portal-modelo.js`). 77 testes.
6. Teste no navegador: copiar o site para uma pasta, esvaziar `supabaseUrl` em `js/config.js`, servir com
   `python3 -m http.server` e usar o Playwright com o Chrome instalado.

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
