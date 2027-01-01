# MIDAS OS — Documento central

Ler antes de começar ou retomar qualquer trabalho. Se outro documento disser coisa diferente, vale este; corrija o outro.

| Campo | Estado |
|---|---|
| Última actualização | 1 Jan 2027, 13h15 (Luanda), pela Frente 01 |
| Fase oficial | **Fase 6 — Consolidação e sincronização integral**, em execução. Ninguém inicia a Fase 7 |
| Repositório | `RENATO11ABRI/midas-assets` |
| Ramo de integração | `claude/integracao-midas-os` (só a Frente 01 funde aqui) |
| Ramo de produção | `main`, o que está em `midas26.com`. Não se toca sem autorização do Director |
| Versão comum de trabalho | `integração v35` (valor de `CACHE` em `sw.js`): correcções da auditoria + operação (Frente 02) + tabela de preços (Frente 03) |
| Último commit validado | `8eef735` (código com as 33 correcções). A v35 está em validação: ver «Testes» |
| Base oficial | Supabase `escola-gestao`: 31 cursos, 0 estudantes, 0 pagamentos (lido a 1 Jan 2027) |
| Ambiente de testes | Local, dois: `supabase/staging/local/arrancar.sh` (componentes reais do Supabase) e a réplica PostgreSQL + PostgREST da Frente 01. `midas-staging` na nuvem ainda não existe |

## Alterações à base de dados

| N.º | Ficheiro em `supabase/migracoes/` | Base oficial | Responsável |
|---|---|---|---|
| 001–004 | cópias internas, segurança P0, registos académicos, lista de turma | Aplicadas | Frente 03 |
| 005 | `005_contas_novas_nascem_desactivadas.sql` | Aplicada | Frente 03 |
| 006 | `006_seguranca_perfis_financas.sql` — **é a «quinta alteração» unificada**; substitui as duas versões antigas | **Por aplicar** | Frente 03 |
| 007 | `007_fase5_operacao.sql` | Por aplicar | Frente 02 entregou; Frente 03 mantém |
| 008 | `008_tabela_de_precos.sql` | Por aplicar | Frente 03 |
| 009 | `009_fecho_por_unidade.sql` | Por aplicar | Frente 03 |
| 010 | `010_numeracao_anual.sql` — numeração anual por documento (`NUMERACAO.md`) | Por aplicar | Frente 03 |

Ordem: 006 → 007 → 008 → 009 → 010; reverte-se pela ordem contrária. Só se pede a autorização ao Director com reversão escrita e testada e com a validação da Frente 02.

## Decisões da Direcção

- **Preços e regras: mantêm-se os acertados a 31 Dez 2026** (confirmado pelo Director a 1 Jan 2027, 13h10). Fonte: `decisoes-estagios-portal.md`;
  tabela única: `financeiro/PRECOS_OFICIAIS.md` (Frente 03). Propostas posteriores com outros valores não têm efeito.
- Cursos sem preço acertado: «Preço por configurar». Não se cobra nem se inventa.
- Tolerância para diferenças de caixa: 0 Kz.
- Só dados fictícios nos testes. Nada de estudantes reais nem de publicação sem autorização expressa.
- Nenhum ramo se apaga. Nenhum serviço pago sem autorização.
- `midas-crm`: pausa autorizada, depois de verificadas as dependências e sem perda de dados.
- Repositório privado: autorizada a preparação; a mudança só depois de apresentada a verificação.

## Frentes e tarefas

Uma tarefa tem um só responsável. Estados: por fazer · em curso · entregue · integrada · validada.

| ID | Tarefa | Resp. | Valida | Prior. | Estado | Depende de |
|---|---|---|---|---|---|---|
| MIDAS-INT-001 | Juntar as 33 correcções e as entregas das frentes | 01 | 02 | P0 | integrada | — |
| MIDAS-INT-002 | Documento central e documentos desactualizados | 01 | — | P0 | em curso | — |
| MIDAS-QA-001 | Matriz única das auditorias e das 38 falhas | 01 | 02 | P0 | em curso | — |
| MIDAS-REL-001 | Relatório único à Direcção-Geral | 01 | — | P0 | por fazer | QA-001, QA-002 |
| MIDAS-BD-001 | Migração 006: reversão escrita e testada | 03 | 02 | P0 | entregue, integrada na v38, por validar | — |
| MIDAS-QA-002 | Permissões e persistência da v35, com todos os perfis | 02 | — | P0 | em curso | — |
| MIDAS-FIN-001 | Fecho de caixa independente por unidade | 03 | 02 | P1 | entregue, integrado na v38, por validar | migração 009 por aplicar |
| MIDAS-FIN-003 | Valor base da formação (242.500 Kz) e os oito valores em separado | 03 (cálculo), 01 (ecrãs) | 02 | P1 | cálculo entregue | — |
| MIDAS-FIN-002 | Tabela de preços configurável e lista dos preços acertados | 03 | 02 | P1 | integrada: mensalidade, artigos, bolsas, descontos, isenções e histórico | migração 008 por aplicar |
| MIDAS-BD-002 | Desligar a criação livre de contas no painel do Supabase | 03 prepara, Director executa | 02 | P0 | por fazer: verificado ligado a 1 Jan, 13h52 | Director |
| MIDAS-BD-003 | Cópia de segurança fora da base | 03 | 02 | P1 | programa no repositório privado `midas-copias`; reposição ensaiada em PostgreSQL 17; nenhuma cópia feita ainda | dois segredos, a escrever pelo Director |
| MIDAS-BD-004 | Repor cópias sem perder recibos anulados | 03 (base), 01 (ecrã) | 02 | P1 | lado da base entregue | migrações 006 e 009 por aplicar |
| MIDAS-BD-005 | Numeração anual por tipo de documento | 03 (base), 01 (ecrãs) | 02 | P0 | lado da base entregue, ensaiado em réplica | ecrãs; contabilista antes da produção |
| MIDAS-INF-001 | Repositório privado: dependências e reversão | 02 | 01 | P0 | em curso | — |
| MIDAS-INF-002 | `midas-crm`: dependências e pausa | 02 | 01 | P1 | em curso | — |
| MIDAS-POR-001 | Entrada do estudante com número e senha | 01 | 02 | P1 | entregue na v35, por testar | 006, 007 |
| MIDAS-ACA-001 | Passagem de módulo | 01 | 02 | P1 | entregue na v35, por testar | 007 |
| MIDAS-EST-001 | Aulas práticas controladas mês a mês | 01 | 02 | P1 | por fazer | — |
| MIDAS-DES-001 | Mesma identidade visual em todos os ecrãs | 01 | 02 | P2 | por fazer | logótipo do Director |

O commit `40c666b` usa «MIDAS-FIN-001» para a tabela de preços; o identificador certo é MIDAS-FIN-002.

## Progresso por módulo

Nível: 0 por desenvolver · 1 código · 2 demonstração · 3 integrado com a base de testes · 4 validado entre sessões e perfis · 5 validado para produção · 6 publicado.
O nível 4 só se atribui depois da validação independente da Frente 02. Nenhum módulo lá está.

| Módulo | Resp. | Nível do que existe | O que falta para o nível 4 |
|---|---|---|---|
| Segurança | 03 | 3 | Validação da Frente 02 |
| Base de dados | 03 | 3 | Reversão da 006; validação de 006–008 |
| Cópias de segurança | 03 | 3 (internas) | Cópia fora da base |
| Autenticação | 03 | 3 (equipa) | Entrada do estudante |
| Matrículas | 01 | 3 | Validação |
| Gestão financeira | 03 | 3 | Fecho por unidade; validação |
| Gestão académica | 01 | 3 | Passagem de módulo testada na base |
| Portal do estudante | 01 | 2 | Entrada e dados reais na base de testes |
| Professores | 01 | 2 | Ecrã e horários testados na base |
| Estágios | 01 | 3 | Práticas mês a mês |
| Assiduidade | 01 | 3 | Validação |
| Programa de indicação | 03 | 3 | Validação |
| Inventário | 03 | 2 | Movimentos testados na base |
| Importação Excel | 01 | 3 (estudantes e pagamentos) | As outras 8 categorias na base |
| Relatórios | 01 | 2 | PDF, Word e Excel com dados da base |
| Design institucional | 01 | 2 | Revisão ecrã a ecrã |
| Testes e qualidade | 02 | 3 | Matriz repetida na v35 |

## Problemas críticos em aberto

1. A criação livre de contas continua ligada no painel do Supabase. A 005 reduz o dano: a conta nasce desactivada.
2. As regras que protegem pagamentos (006) estão testadas, mas não na base oficial. Enquanto assim for, não entram dados reais.
3. Não há cópia de segurança fora do Supabase.
4. O repositório é público.

## Testes

| Conjunto | Versão | Resultado | Vale como |
|---|---|---|---|
| Automáticos (`node --test`) | v35 | 119 de 119 | Regras de cálculo. 77, 92 e 94 eram o mesmo conjunto em datas anteriores: não se somam |
| Permissões da 006 (`supabase/testes/006_permissoes.sql`) | 006 | 49 de 49 | Base de dados |
| Réplica com navegador (149 verificações da auditoria e novas) | `8eef735` | Falham 5: fecho por unidade, práticas mês a mês, passagem de módulo, entrada do estudante, lista Situação com 10.000 estudantes (3,7 s; limite 3 s) | Integração |
| A mesma, na v35 | v35 | Em curso | Integração |

## Próximas prioridades

1. As três frentes confirmam o alinhamento, abaixo.
2. Frente 03: reversão da 006. Frente 02: permissões e persistência da v35. Frente 01: matriz das 38 falhas.
3. Relatório único à Direcção-Geral.

## Confirmação de alinhamento

A sincronização só está concluída com as três linhas preenchidas **pela própria frente** e com a mesma versão de referência.

| Campo | Frente 01 | Frente 02 | Frente 03 |
|---|---|---|---|
| Papel | Coordenação e integração | Testes e qualidade | Base de dados e financeiro |
| Data e hora (Luanda) | 1 Jan 2027, 13h15 | 1 Jan 2027, 13h38 | 1 Jan 2027, 13h54 |
| Fase | 6 | 6 | 6 |
| Versão de referência | integração v35 | integração v41 | integração v45 |
| Último commit consultado | `1c453b8` (F02), `40c666b` (F03) | `85213ce` | `919676c` |
| Tarefas assumidas | INT-001, INT-002, QA-001, REL-001, POR-001, ACA-001, EST-001, DES-001 | QA-002, INF-001, INF-002; validar INT-001, QA-001, BD-001 a BD-004, FIN-001, FIN-002, POR-001, ACA-001, EST-001, DES-001 | BD-001 a BD-005, FIN-001 a FIN-003 |
| Tarefas concluídas | INT-001 | QA-002 na v41; INF-001 verificada; INF-002 concluída (`midas-crm` pausado); validadas BD-001, BD-003, FIN-001, FIN-002, ACA-001 e os recibos da POR-001 | BD-001, BD-004, FIN-001, FIN-002, FIN-003 (cálculo) e a base da BD-005 entregues; BD-003 com o programa no `midas-copias`, sem nenhuma cópia feita ainda |
| Dependências | Validação da Frente 02; reversão da Frente 03 | Frente 01: integrar `bab5dbe`, corrigir CON-04 e REP-01, ecrãs da numeração | Director: desligar o registo livre (ainda ligado às 13h52) e escrever os dois segredos da cópia. Frente 02: revalidar a 010 com o bloqueio por tabela |
| Próxima actividade | Matriz das 38 falhas | Repetir tudo na próxima versão comum, com a 010 e os ecrãs novos | Primeira cópia externa e confirmação do registo livre |

## Como se trabalha

Ramos temporários `fase6/<área>`, derivados da versão comum. Entrega à Frente 01 com a indicação do que foi testado. Não se reescreve o histórico.
Cada commit indica o ID da tarefa. Quem altera `js/`, `css/` ou `index.html` sobe o `CACHE` em `sw.js`.

## Onde está cada documento

| Assunto | Documento |
|---|---|
| Retomar o trabalho | `PONTO_DE_CONTINUIDADE.md` |
| Decisões | `DECISOES_112_RESPOSTAS.md` (as 112 respostas, uma a uma), `decisoes-estagios-portal.md` (por assunto) e a secção acima |
| Preços e cobrança | `financeiro/PRECOS_OFICIAIS.md`, `financeiro/REGRAS_DE_COBRANCA.md` |
| Falhas e testes | `qualidade/AUDITORIA_GERAL.md` (em preparação), `REGISTO_DE_ERROS.md`, `RISCOS.md` |
| Permissões, cópias, base | `VALIDACAO_PERMISSOES.md`, `COPIAS_DE_SEGURANCA.md`, `SUPABASE.md`, `RAMOS.md` |
| Histórico das fases 1 a 5 | `MIDAS_MASTER_IMPLEMENTATION.md`, `PAINEL_DE_PROGRESSO.md` |

Os ficheiros existentes ficam onde estão, para não partir referências. As pastas da estrutura pedida criam-se à medida que houver conteúdo próprio.
