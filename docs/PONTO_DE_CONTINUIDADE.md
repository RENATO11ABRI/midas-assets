# Ponto de continuidade

Para outra sessão retomar sem repetir trabalho nem contrariar decisões.
Actualizado: 1 Jan 2027, 14h00 (Luanda).

## Onde está cada coisa
- Repositório: `RENATO11ABRI/midas-assets`.
  - `main`: versão em uso. Endereço oficial: `midas26.com` (Vercel). Cópia redundante: `renato11abri.github.io/midas-assets` (GitHub Pages).
  - `claude/integracao-midas-os`: TODO o trabalho novo (inclui `claude/estagios-portal`). Não foi fundido no `main` (decisão: tudo junto no fim).
  - `claude/loving-bohr-gV34q`: ramo antigo, ainda marcado como principal no GitHub. Tem `escola.html`.
- Base de dados: Supabase, projecto `escola-gestao` (`cfwntrkztoeiugbtcesh`), plano gratuito.
- Decisões da Direcção: `docs/decisoes-estagios-portal.md` (112 decisões + resoluções). As mais recentes prevalecem.
- Mandato de 1 Jan 2027 ("Consolidação, segurança e implementação definitiva"): define o que se pode fazer
  sem pedir autorização e o que precisa dela.
- Acompanhamento: `docs/MIDAS_MASTER_IMPLEMENTATION.md`.

## Estado exacto no momento da paragem (1 Jan 2027, 14h00)
1. Ambientes (`js/config.js`, ramo `claude/integracao-midas-os`): PRODUCTION = endereços oficiais → base oficial; STAGING = outros endereços
   quando `TESTES` estiver preenchido; DEVELOPMENT = outros endereços sem base de testes → demonstração com dados fictícios.
   As pré-visualizações do Vercel deixaram de tocar na base oficial.
2. BLOQUEIO PRINCIPAL (E-08): a base de testes não existe — limite de 2 projectos gratuitos. Sem ela não há contas fictícias, teste de
   persistência nem simulação institucional. Não criar contas privilegiadas na base oficial. Passos prontos em `supabase/staging/README.md`;
   a função `supabase/functions/staging-contas` cria as 16 contas pela API oficial de administração.
3. Base oficial: migrações 001–004 aplicadas; a 005 NÃO (E-02). Pedir de novo só quando o Director disser que está disponível.
4. Guião do teste de persistência: criar registo fictício → ver na base → recarregar → sair → entrar → outro navegador → outro perfil →
   editar → confirmar sincronização → ver `auditoria`. Percurso: Secretaria Zango 2 → Directora → estudante (portal) → Director.
5. Feito até aqui neste ramo: finanças, perfis, turmas, importador (10 categorias, modelos .xlsx), demonstração, cores. 94 testes passam.
6. Por desenvolver (nenhum começado): anexar comprovativos, disciplinas, gestão de professores em ecrã, resumo de segunda-feira,
   PDF/Word/.xlsx, alertas, reimpressão numerada, transferências com histórico, cópia externa, testes de impressão.
   As "seis falhas da auditoria anterior" não estão identificadas nos documentos deste ramo: pedir a lista ao Director.
7. Painel: `PAINEL_POR_NIVEIS.md`. Erros: `REGISTO_DE_ERROS.md`. Riscos: `RISCOS.md`.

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
