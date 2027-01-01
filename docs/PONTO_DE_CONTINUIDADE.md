# Ponto de continuidade

Para outra sessão retomar sem repetir trabalho nem contrariar decisões.
Actualizado: 1 Jan 2027, 13h30 (Luanda).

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

## Estado exacto no momento da paragem (1 Jan 2027, 13h30)
1. Ramo de trabalho: `claude/integracao-midas-os`. Só o ficheiro de testes mudou no `main` (dados fictícios em vez dos da candidata).
2. Base: migrações 001–004 aplicadas; a 005 NÃO (ver `REGISTO_DE_ERROS.md`, E-02). Voltar a pedir só quando o Director disser que está disponível.
3. BLOQUEIO PRINCIPAL (E-01): não há contas de teste reais. Sem elas não se faz o teste de persistência nem o teste entre unidades.
   Não criar contas por SQL directo. Via aprovada: o Director cria-as em Configurações → Utilizadores (perfil + unidade), na versão privada.
4. Versão privada ligada ao Supabase: pré-visualização do Vercel do ramo de integração, protegida por login do Vercel
   (`midas-assets-git-claude-integracao-midas-os-renato-de-almeidas-projects.vercel.app`). Cada envio para o ramo actualiza-a.
5. Guião do teste de persistência quando houver contas: criar registo fictício → ver na base → recarregar → sair → entrar → outro navegador →
   outro perfil → editar → confirmar sincronização → ver `auditoria`. Percurso: Secretaria Zango 2 inscreve e regista → Directora confirma →
   estudante vê no portal (precisa da 005) → Director vê nos indicadores. No fim apagar os dados fictícios e repor os contadores.
6. Fase 3 feita neste ramo: importador com 10 categorias, modelos .xlsx em `modelos/` (`tools/gerar-modelos.py`), unidade por conta e perfis
   novos na gestão de contas, saldo inicial de dívida, fim de sessão testado. 94 testes passam.
7. Painel: `PAINEL_POR_NIVEIS.md`. Riscos: `RISCOS.md`. Histórico: `LIMPEZA_DO_HISTORICO.md`.
8. A seguir, por ordem: contas de teste → teste de persistência e entre unidades → corrigir o que reprovar → 005 → portal real →
   reimpressão numerada, anexar comprovativos, disciplinas, resumo de segunda-feira, PDF/Word/.xlsx.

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
