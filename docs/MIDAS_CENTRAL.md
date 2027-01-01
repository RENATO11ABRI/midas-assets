# MIDAS OS — Documento central

Ler antes de começar ou retomar qualquer trabalho. Se outro documento disser coisa diferente, vale este; corrija o outro.

| Campo | Estado |
|---|---|
| Última actualização | 1 Jan 2027, 14h40 (Luanda), pela Frente 01 |
| Fase oficial | **Fase 6 — Consolidação e sincronização integral**, em execução. Ninguém inicia a Fase 7 |
| Repositório | `RENATO11ABRI/midas-assets` |
| Ramo de integração | `claude/integracao-midas-os` (só a Frente 01 funde aqui) |
| Ramo de produção | `main`, o que está em `midas26.com`. Não se toca sem autorização do Director |
| **Versão comum de trabalho** | **integração v55** (valor de `CACHE` em `sw.js`), commit `d10f15a`. Junta a migração 011. Quem não lê pagamentos já não vê dívidas erradas; as excepções respeitam o prazo; os avisos só se guardam com destinatário existente. A aptidão para a defesa deixou de pedir certificados e declaração pagos. Não muda preços nem regras de cobrança |
| Última versão validada pela Frente 02 | integração v47, commit `ac59e1a`, inteira. Na v48, em curso: REC-03 e OBS-02 confirmadas como corrigidas; encontrou a REV-01, corrigida na v49 e por repetir |
| Base oficial | Supabase `escola-gestao`: 31 cursos, 0 estudantes, 0 pagamentos (lido a 1 Jan 2027). Só tem as alterações 001 a 005 |
| Base de testes na internet | Supabase `midas-staging`, plano gratuito, só dados fictícios; 001 a 009 aplicadas, 010 por aplicar. 13 de 13 testes pela internet com a v41 |
| Bases de testes locais | `supabase/staging/local/arrancar.sh` (Frente 02) e a réplica PostgreSQL + PostgREST (Frente 01) |
| Demonstração privada | `https://midas-assets-git-claude-inte-761172-renato-de-almeidas-projects.vercel.app`, sempre com a última versão do ramo. Pede a conta Vercel do Director. Com `/?demo` no fim abre a demonstração por perfis, sem senha; sem isso pede uma conta fictícia do `midas-staging` |

## Alterações à base de dados

| N.º | Ficheiro em `supabase/migracoes/` | Base oficial | `midas-staging` | Validação da Frente 02 |
|---|---|---|---|---|
| 001–004 | cópias internas, segurança P0, registos académicos, lista de turma | Aplicadas | Aplicadas | — |
| 005 | `005_contas_novas_nascem_desactivadas.sql` | Aplicada | Aplicada | — |
| 006 | `006_seguranca_perfis_financas.sql`: **a «quinta alteração» unificada**; substitui as duas versões antigas | **Por aplicar** | Aplicada | Validada |
| 007 | `007_fase5_operacao.sql` | Por aplicar | Aplicada | Validada |
| 008 | `008_tabela_de_precos.sql` | Por aplicar | Aplicada | Validada |
| 009 | `009_fecho_por_unidade.sql` | Por aplicar | Aplicada | Validada |
| 010 | `010_numeracao_anual.sql`: numeração anual por documento (`NUMERACAO.md`) | Por aplicar | Por aplicar | Validada (ficheiro de `919676c`) |
| 011 | `011_delegado_e_documentos.sql`: o delegado sabe quem pode assistir, sem valores; documentos, colocações, excepções e notas por unidade na Secretaria | Por aplicar | Por aplicar | Por validar; ensaiada em réplica pela Frente 03 (34 verificações e paridade com o ecrã em `supabase/testes/011_paridade.mjs`) |

Ordem: 006 → 007 → 008 → 009 → 010 → 011; reverte-se pela ordem contrária. A 010 só se aplica com os ecrãs da v45 ou posterior: desliga o contador antigo.
Nenhuma se aplica na base oficial sem autorização expressa do Director.

**Efeito das 006 a 009 no site publicado** (`main`, `670fc18`), ensaiado em réplica só com o perfil da Direcção: 12 de 12 situações passam antes e 11 de 12 depois. A que muda é a eliminação de um recibo: o site antigo diz que o eliminou, mas a base recusa e o recibo volta ao reabrir. O site antigo não tem anulação; ela vem com a publicação da versão nova.

## Decisões da Direcção

- **Preços e regras: mantêm-se os acertados a 31 Dez 2026** (confirmado a 1 Jan 2027, 13h10). Fonte: `decisoes-estagios-portal.md`; tabela: `financeiro/PRECOS_OFICIAIS.md`.
- Valor base da formação: 242.500 Kz. Oito valores em separado; prestações futuras não são dívida vencida (13h21).
- Fisioterapia: 12.500 Kz por mês (13h24).
- Cursos sem preço acertado: «Preço por configurar». Não se cobra nem se inventa. Tolerância de caixa: 0 Kz.
- Numeração anual e independente por documento, com o ano de Luanda (13h33). Experimenta-se primeiro; o contabilista valida antes da produção.
- Multa de 2.000 Kz: só nos cursos de 18 meses. Nos de 6 meses, a mensalidade em atraso fica em dívida, sem multa nem bloqueio (15h00).
- Logótipo original recebido a 1 Jan 2027, 13h36. Aplica-se sem redesenhar nem mudar as cores.
- `midas-staging`: autorizado, só para testes e sem custos. `midas-crm`: nenhuma Secretaria o usa; pausado, com os dados guardados.
- Só dados fictícios nos testes. Nada de estudantes reais nem de publicação sem autorização expressa. Nenhum ramo se apaga. Nenhum serviço pago sem autorização.
- Repositório privado: autorizada a preparação; a mudança só depois de apresentada a verificação.

**Por decidir:** aplicar a 010 e a 011 na base oficial; meses de aulas práticas por módulo; valores de Junho de 2026 ainda sem confirmação (Termo de Frequência, Mesa do Júri, Sala da Defesa, Emolumentos da Defesa, Exame Prático); correcção dos 12 preços guardados na base oficial;
preços de sete cursos curtos; se a renovação anual dá novo número de matrícula.

## Frentes e tarefas

Uma tarefa tem um só responsável. Estados: por fazer · em curso · entregue · integrada · validada.

| ID | Tarefa | Resp. | Valida | Prior. | Estado | Depende de |
|---|---|---|---|---|---|---|
| MIDAS-INT-001 | Juntar as 33 correcções e as entregas das frentes | 01 | 02 | P0 | validada na v41 | — |
| MIDAS-INT-002 | Documento central e documentos desactualizados | 01 | — | P0 | em dia na v45 | — |
| MIDAS-QA-001 | Matriz única das auditorias e das 38 falhas | 01 | 02 | P0 | entregue (`qualidade/AUDITORIA_GERAL.md`) | — |
| MIDAS-QA-002 | Validação independente com todos os perfis | 02 | — | P0 | concluída na v47; a repetir na v48 só o que mudou | — |
| MIDAS-REL-001 | Relatório único à Direcção-Geral | 01 | — | P0 | entregue a 1 Jan 2027 | — |
| MIDAS-BD-001 | Migração 006 única, com reversão testada | 03 | 02 | P0 | validada | autorização do Director |
| MIDAS-BD-002 | Desligar a criação livre de contas no painel do Supabase | 03 prepara | 02 | P0 | feito a 1 Jan 2027, 15h03, com autorização do Director; confirmado na base (`disable_signup: true`) | — |
| MIDAS-BD-003 | Cópia de segurança fora da base | 03 | 02 | P1 | pronta e ensaiada, por ligar | segredos do Director em `midas-copias` |
| MIDAS-BD-004 | Repor cópias sem perder recibos anulados nem avisos falsos | 03 e 01 | 02 | P1 | validada | — |
| MIDAS-BD-005 | Numeração anual por tipo de documento | 03 (base), 01 (ecrãs) | 02 | P0 | validada em réplica | contabilista antes da produção |
| MIDAS-FIN-001 | Fecho de caixa por unidade | 03 | 02 | P1 | validada | 009 |
| MIDAS-FIN-002 | Tabela de preços configurável | 03 | 02 | P1 | validada | 008 |
| MIDAS-FIN-003 | Valor base da formação e oito valores em separado | 03 e 01 | 02 | P1 | validada | — |
| MIDAS-FIN-004 | Uma só dívida vencida em todos os ecrãs; receitas só com dinheiro confirmado | 01 | 02 | P1 | validada; REC-03 confirmada na v48 | — |
| MIDAS-INF-001 | Repositório privado: dependências e reversão | 02 | 01 | P0 | verificada | decisão do Director |
| MIDAS-INF-002 | `midas-crm` pausado e `midas-staging` criado | 02 | 01 | P1 | concluída; ligação das previsões na v45 | — |
| MIDAS-POR-001 | Entrada do estudante e recibos no portal | 01 | 02 | P1 | validada na v47 | — |
| MIDAS-ACA-001 | Passagem de módulo | 01 | 02 | P1 | validada | 007 |
| MIDAS-EST-001 | Aulas práticas controladas mês a mês | 01 | 02 | P1 | integrada, por validar | meses por módulo (Director) |
| MIDAS-DES-001 | Identidade visual e logótipo em todos os ecrãs | 01 | 02 | P2 | logótipo validado; revisão ecrã a ecrã na v48, por validar | aprovação do Director |
| MIDAS-IMP-001 | Importação das outras oito categorias ligada à base | 01 | 02 | P2 | validada na v47 | — |
| MIDAS-ACA-002 | Professores, disciplinas, horários e calendário ligados à base | 01 | 02 | P2 | validada na v47 | — |

Os commits `40c666b` e `62999ce` usam números próprios para FIN-002 e BD-004; valem os desta tabela.

## Progresso por módulo

Nível: 0 por desenvolver · 1 código · 2 demonstração · 3 integrado com a base de testes · 4 validado entre sessões e perfis · 5 validado para produção · 6 publicado.
O nível 4 só se atribui com a validação da Frente 02 (`qualidade/TESTES.md`, v47). Função a função: `PAINEL_POR_NIVEIS.md`. Nenhum módulo está no nível 5 ou 6.

| Módulo | Resp. | Nível | O que falta |
|---|---|---|---|
| Segurança | 03 | 4 | Autorização para aplicar |
| Base de dados (006–010) | 03 | 4 em réplica | Autorização para aplicar; contabilista para a 010 |
| Autenticação | 03 | 4 | Registo livre desligado na base oficial |
| Matrículas | 01 | 4 | Autorização para aplicar |
| Gestão financeira: pagamentos, recibos, fecho, preços | 03 | 4 | Autorização para aplicar |
| Conta do estudante e dívida | 03 e 01 | 4 | Multa nos cursos de 6 meses por decidir |
| Gestão académica: módulos, transferências, notas, turmas | 01 | 4 | Autorização para aplicar |
| Professores (notas e delegado) | 01 | 4 (notas); 3 (presenças pelo delegado) | Migração 011 |
| Assiduidade | 01 | 4 | — |
| Programa de indicação | 03 | 4 | — |
| Inventário | 03 | 4 | — |
| Relatórios | 01 | 4 (listas e resumo); 3 (painel e relatórios por período) | Validar a v48 |
| Portal do estudante | 01 | 4 | Autorização para aplicar |
| Estágios e práticas | 01 | 3 | Práticas mês a mês |
| Importação Excel | 01 | 4 | Ficheiros reais, só com autorização |
| Cópias de segurança | 03 | 3 | Ligar a cópia externa |
| Design institucional | 01 | 3 | Validar a v48; aprovação do Director |

## Problemas críticos em aberto

1. As regras que protegem pagamentos (006) estão validadas, mas não na base oficial. O Director autorizou as 006 a 009 a 1 Jan 2027, 15h06, **depois de feita e reposta a primeira cópia externa**; aplica a Frente 03. Enquanto assim for, não entram dados reais.
2. Não há cópia de segurança fora do Supabase. Falta o Director pôr os dois segredos no repositório `midas-copias`.
3. O repositório é público.

## Testes

| Conjunto | Quem | Versão | Resultado |
|---|---|---|---|
| Automáticos (`node --test`) | 01 | v55 | 154 de 154 |
| Situação e Turmas vistas por cinco perfis, com a 011, na réplica | 01 | v54 | 18 de 18 (na v52, 8 falhavam) |
| Despesas, devoluções, alertas, contactos, estágios, documentos, avisos, portal e acessos, com vários perfis, na réplica | 01 | v54 | 20 de 20 |
| Presenças do delegado com a migração 011, e lista com mais de 1.000 estudantes, na réplica | 01 | v52 | 5 de 5 |
| Site publicado contra a base com 006 a 009, na réplica | 01 | `main` | 11 de 12 (ver Alterações à base de dados) |
| Gravações com respostas fora de ordem, na réplica | 01 | v50 | 6 de 6 (na v48, 5 falhavam) |
| Dois e três computadores sobre os mesmos dados, na réplica | 01 | v50 | 13 de 13 (na v49, 9 falhavam) |
| Réplica com navegador, com a 010 | 01 | v45 a v47 | 202 de 202 (`qualidade/VERIFICACOES_AUDITORIA.md`); na v48 repetidos os 10 blocos tocados, sem falhas; na v49 repetidos 6 blocos, 104 de 105: a REC-08 falha por vezes porque o guião envia os pagamentos em paralelo e procura um número fixo; a anulação ficou correcta na base; na v50 repetidos 7 blocos e os 4 percursos de ecrãs, sem falhas |
| Relatórios: 45 relatórios em PDF, Word e Excel, comparados com o ecrã e com a base | 01 | v48 | 135 ficheiros, 0 diferenças |
| SQL das migrações | 01, 02 e 03 | — | 006: 56; 007: 5; 008: 37; 009: 29; 010: 56. Todos passam |
| Base de dados com sessões reais | 02 | v47 | 138 de 138 |
| Percurso no navegador | 02 | v47 | 23 de 23 |
| Erros humanos e quebras de ligação | 02 | v45 | 17 de 17 |
| Módulos novos | 02 | v47 | 27 de 27 |
| Numeração anual: base, ecrãs e volume | 02 | v46 | 20 de 20, 8 de 8 e 3 de 3 |
| Importação, professores, disciplinas, horários, calendário e painel | 02 | v47 | 20 de 21 (REC-03) |
| `midas-staging` pela internet | 02 | v46 | 13 de 13, ainda sem a 010 |

São conjuntos diferentes, com verificações que em parte se repetem: **não se somam**.

## Próximas prioridades

1. Frente 02: validar na v55 as funções do nível 3, a N-28, a N-29, a N-31, a N-23 e a N-24 (dois computadores na mesma linha), a 011 (DEL-01, DEL-02, DOC-03), os relatórios por período, o modo noite e as práticas mês a mês; aplicar a 010 revista no `midas-staging`.
2. Frente 01: corrigir o que a validação encontrar.
3. Frente 03: aplicar as 006 a 009 na base oficial depois da primeira cópia externa; corrigir o que a validação da 011 pedir.
4. Director: segredos da cópia externa e autorização das alterações 006 a 009.

## Confirmação de alinhamento

A sincronização só está concluída com as três linhas preenchidas **pela própria frente** e com a mesma versão de referência.

| Campo | Frente 01 | Frente 02 | Frente 03 |
|---|---|---|---|
| Papel | Coordenação e integração | Testes e qualidade | Base de dados e financeiro |
| Data e hora (Luanda) | 1 Jan 2027, 15h12 | 1 Jan 2027, 14h20 | 1 Jan 2027, 14h59 |
| Fase | 6 | 6 | 6 |
| Versão de referência | integração v55 | integração v49, em curso | integração v51 |
| Último commit consultado | `d10f15a`; `70a6a7c` (F03) | `ac59e1a` | `9e93cc2` |
| Tarefas assumidas | INT-001, INT-002, QA-001, REL-001, FIN-004, POR-001, ACA-001, ACA-002, EST-001, DES-001, IMP-001 | QA-002, INF-001, INF-002; validar INT-001, QA-001, BD-001 a BD-004, FIN-001, FIN-002, POR-001, ACA-001, EST-001, DES-001 | BD-001 a BD-005, FIN-001 a FIN-003 |
| Tarefas concluídas | INT-001, INT-002, QA-001, ACA-001, ACA-002, IMP-001, POR-001; entregues por validar: o fim da FIN-004, EST-001 e DES-001 | QA-002 na v47, com REC-03 em aberto; INF-001 verificada; INF-002 concluída; validadas BD-001, BD-003 a BD-005, FIN-001 a FIN-003, POR-001, ACA-001, ACA-002, IMP-001 e DES-001; FIN-004 menos a REC-03 | BD-001, BD-004, FIN-001, FIN-002, FIN-003 (cálculo) e a base da BD-005 entregues; BD-003 com o programa no `midas-copias`, sem nenhuma cópia feita ainda |
| Dependências | Validação da Frente 02 na v48; decisões do Director | Frente 01: corrigir a REC-03. Director: aceitar no Supabase a aplicação da 010 no `midas-staging` | Director: escrever os dois segredos da cópia e decidir as 006 a 009. Frente 02: revalidar a 010 com o bloqueio por tabela |
| Próxima actividade | Corrigir o que a Frente 02 encontrar na v48 | Repetir a REC-03 depois de corrigida; 010 no `midas-staging` e testes pela internet; práticas mês a mês | Primeira cópia externa e correcções que a validação da 011 pedir |

## Como se trabalha

Ramos temporários `fase6/<área>`, derivados da versão comum. Entrega à Frente 01 com a indicação do que foi testado. Não se reescreve o histórico.
Cada commit indica o ID da tarefa. Quem altera `js/`, `css/` ou `index.html` sobe o `CACHE` em `sw.js`.

## Onde está cada documento

| Assunto | Documento |
|---|---|
| Retomar o trabalho | `PONTO_DE_CONTINUIDADE.md` |
| Decisões | `DECISOES_112_RESPOSTAS.md` (as 112 respostas, uma a uma), `decisoes-estagios-portal.md` (por assunto), `DECISOES_DA_DIRECCAO.md` (índice) e a secção acima |
| Preços e cobrança | `financeiro/PRECOS_OFICIAIS.md`, `financeiro/REGRAS_DE_COBRANCA.md` |
| Progresso, função a função | `PAINEL_POR_NIVEIS.md` |
| Numeração dos documentos | `NUMERACAO.md` |
| Falhas e testes | `qualidade/AUDITORIA_GERAL.md`, `qualidade/VERIFICACOES_AUDITORIA.md`, `qualidade/TESTES.md`, `qualidade/EVIDENCIAS.md`, `REGISTO_DE_ERROS.md`, `RISCOS.md` |
| Identidade visual | `design/DESIGN_SYSTEM.md` |
| Infra-estrutura | `infraestrutura/REPOSITORIO_PRIVADO.md`, `infraestrutura/MIDAS_CRM.md`, `supabase/staging/README.md` |
| Permissões, cópias, base | `VALIDACAO_PERMISSOES.md`, `COPIAS_DE_SEGURANCA.md`, `SUPABASE.md`, `RAMOS.md` |
| Histórico das fases 1 a 5 | `MIDAS_MASTER_IMPLEMENTATION.md`, `PAINEL_DE_PROGRESSO.md` |

Os ficheiros existentes ficam onde estão, para não partir referências. As pastas da estrutura pedida criam-se à medida que houver conteúdo próprio.
