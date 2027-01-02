# MIDAS OS — Documento central

Ler antes de começar ou retomar qualquer trabalho. Se outro documento disser coisa diferente, vale este; corrija o outro.

| Campo | Estado |
|---|---|
| Última actualização | 2 Jan 2027, 11h00 (Luanda), pela Frente 01. **v59 publicada em `midas26.com` a 2 Jan, às 10h22, com 015 a 019 na base oficial** (v58 às 03h46; v57 a 1 Jan, 17h24; v55 às 16h39); **010 aplicada na base oficial às 16h51**, por decisão do Director às 16h48: `PUBLICACAO.md` |
| Fase oficial | **Fase 6 encerrada** a 1 Jan 2027: `FASE_6_ENCERRAMENTO.md`, ramo `fase6/v55-estavel`. Segue-se a Fase 7, validação operacional: `FASE_7.md` |
| Repositório | `RENATO11ABRI/midas-assets` |
| Ramo de integração | `claude/integracao-midas-os` (só a Frente 01 funde aqui) |
| Ramo de produção | `main`, o que está em `midas26.com`. Não se toca sem autorização do Director |
| **Versão comum de trabalho** | **integração v59** (valor de `CACHE` em `sw.js`): a v58 mais 36 correcções de `qualidade/FICHAS_V59.md`, publicada a 2 Jan, 10h22. Antes, a v58: a v57 publicada mais a N-42 a N-44, validada pela Frente 02 e publicada a 2 Jan, 03h46. Base: v55, commit `d10f15a`. Junta a migração 011. Quem não lê pagamentos já não vê dívidas erradas; as excepções respeitam o prazo; os avisos só se guardam com destinatário existente. A aptidão para a defesa deixou de pedir certificados e declaração pagos. Não muda preços nem regras de cobrança |
| Última versão validada pela Frente 02 | integração v57, código `f5f1da8`, com a 010 a 014: semana simulada 122 de 122, 0 Kz de diferença, e os restantes ensaios na réplica. Única falha em aberto: N-42, pequena |
| Base oficial | Supabase `escola-gestao`: 31 cursos, 0 estudantes, 0 pagamentos (lido a 1 Jan 2027). Tem as alterações 001 a 009 e a 011 (006 a 009 desde 1 Jan 2027, 16h18; 011 desde as 16h26) |
| Base de testes na internet | Supabase `midas-staging`, plano gratuito, só dados fictícios; 001 a 011 aplicadas. 15 de 15 testes pela internet com a v55 |
| Bases de testes locais | `supabase/staging/local/arrancar.sh` (Frente 02) e a réplica PostgreSQL + PostgREST (Frente 01) |
| Demonstração privada | `https://midas-assets-git-claude-inte-761172-renato-de-almeidas-projects.vercel.app`, sempre com a última versão do ramo. Pede a conta Vercel do Director. Com `/?demo` no fim abre a demonstração por perfis, sem senha; sem isso pede uma conta fictícia do `midas-staging` |

## Alterações à base de dados

| N.º | Ficheiro em `supabase/migracoes/` | Base oficial | `midas-staging` | Validação da Frente 02 |
|---|---|---|---|---|
| 001–004 | cópias internas, segurança P0, registos académicos, lista de turma | Aplicadas | Aplicadas | — |
| 005 | `005_contas_novas_nascem_desactivadas.sql` | Aplicada | Aplicada | — |
| 006 | `006_seguranca_perfis_financas.sql`: **a «quinta alteração» unificada**; substitui as duas versões antigas | **Aplicada a 1 Jan 2027, 16h18** | Aplicada | Validada |
| 007 | `007_fase5_operacao.sql` | Aplicada a 1 Jan 2027, 16h18 | Aplicada | Validada |
| 008 | `008_tabela_de_precos.sql` | Aplicada a 1 Jan 2027, 16h18 | Aplicada | Validada |
| 009 | `009_fecho_por_unidade.sql` | Aplicada a 1 Jan 2027, 16h18 | Aplicada | Validada |
| 010 | `010_numeracao_anual.sql`: numeração anual por documento (`NUMERACAO.md`) | Por aplicar | Aplicada | Validada (ficheiro de `919676c`) |
| 011 | `011_delegado_e_documentos.sql`: o delegado sabe quem pode assistir, sem valores; documentos, colocações, excepções e notas por unidade na Secretaria | Aplicada a 1 Jan 2027, 16h26 | Aplicada | Validada (ficheiro de `6884a37`) |

Ordem: 006 → 007 → 008 → 009 → 010 → 011; reverte-se pela ordem contrária. A v55 já está publicada, e a 010 entrou na base oficial às 16h51 de 1 Jan 2027; o contabilista revê depois. A 012 (auditoria) entrou às 17h02, por decisão do Director às 16h58; a mesma decisão cobre a 013 (turmas por unidade), que entrou às 17h27 com a 014 (recibo de origem no portal), autorizada às 17h17. A base oficial tem a 001 a 014. Sem a 010, a v55 não numera declarações, estágios, talões, matrículas nem fechos.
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

**Por decidir:** aplicar a 010 na janela de publicação; meses de aulas práticas por módulo; valores de Junho de 2026 ainda sem confirmação (Termo de Frequência, Mesa do Júri, Sala da Defesa, Emolumentos da Defesa, Exame Prático); 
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
| MIDAS-BD-003 | Cópia de segurança fora da base | 03 | 02 | P1 | ligada a 1 Jan 2027: 1.ª cópia às 16h11, reposta igual (16 tabelas, 187 linhas) | — |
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
| MIDAS-EST-001 | Aulas práticas controladas mês a mês | 01 | 02 | P1 | validada na v55 | meses por módulo (Director) |
| MIDAS-DES-001 | Identidade visual e logótipo em todos os ecrãs | 01 | 02 | P2 | logótipo validado; revisão ecrã a ecrã validada na v55; aspecto aprovado pelo Director a 1 Jan, 15h30 | — |
| MIDAS-IMP-001 | Importação das outras oito categorias ligada à base | 01 | 02 | P2 | validada na v47 | — |
| MIDAS-ACA-002 | Professores, disciplinas, horários e calendário ligados à base | 01 | 02 | P2 | validada na v47 | — |

Os commits `40c666b` e `62999ce` usam números próprios para FIN-002 e BD-004; valem os desta tabela.

## Progresso por módulo

Nível: 0 por desenvolver · 1 código · 2 demonstração · 3 integrado com a base de testes · 4 validado entre sessões e perfis · 5 validado para produção · 6 publicado.
O nível 4 só se atribui com a validação da Frente 02 (`qualidade/TESTES.md`, v55). Função a função: `PAINEL_POR_NIVEIS.md`. Nenhum módulo está no nível 5 ou 6.

| Módulo | Resp. | Nível | O que falta |
|---|---|---|---|
| Segurança | 03 | 4 | Publicação por autorizar |
| Base de dados (006–010) | 03 | 4; 006 a 009 na base oficial | Autorização e contabilista para a 010 e a 011 |
| Autenticação | 03 | 4 | Registo livre desligado na base oficial |
| Matrículas | 01 | 4 | Publicação por autorizar |
| Gestão financeira: pagamentos, recibos, fecho, preços | 03 | 4 | Publicação por autorizar |
| Conta do estudante e dívida | 03 e 01 | 4 | Publicação por autorizar |
| Gestão académica: módulos, transferências, notas, turmas | 01 | 4 | Publicação por autorizar |
| Professores (notas e delegado) | 01 | 4 | Aplicar a migração 011 |
| Assiduidade | 01 | 4 | — |
| Programa de indicação | 03 | 4 | — |
| Inventário | 03 | 4 | — |
| Relatórios | 01 | 4 | Publicação por autorizar |
| Portal do estudante | 01 | 4 | Publicação por autorizar |
| Estágios e práticas | 01 | 4 | Meses de práticas por módulo (Director) |
| Importação Excel | 01 | 4 | Ficheiros reais, só com autorização |
| Cópias de segurança | 03 | 4 | Observar a primeira execução automática, às 03h40; comprovativos ainda não entram |
| Design institucional | 01 | 4 | Publicação por autorizar |

## Problemas críticos em aberto

1. As regras que protegem pagamentos (006 a 009) estão na base oficial desde 1 Jan 2027, 16h18, com a autorização do Director e depois da primeira cópia externa reposta. No site publicado, eliminar um recibo deixa de funcionar. Dados reais continuam a exigir autorização.
2. Resolvido a 1 Jan 2027, 16h11: há cópia fora do Supabase, reposta igual. Os comprovativos ainda não entram nela.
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
| Base de dados com sessões reais | 02 | v55 | 138 de 138 |
| Percurso no navegador | 02 | v55 | 23 de 23 |
| Erros humanos e quebras de ligação | 02 | v55 | 17 de 17 |
| Módulos novos | 02 | v55 | 27 de 27 |
| Numeração anual: base, ecrãs e volume | 02 | v46; ecrãs na v55 | 20 de 20, 8 de 8 e 3 de 3 |
| Importação, professores, disciplinas, horários, calendário e painel | 02 | v55 | 21 de 21 |
| Operação entre sessões e duas pessoas no mesmo registo | 02 | v55 | 57 de 57 e 9 de 9 |
| `midas-staging` pela internet | 02 | v55 | 15 de 15, com a 010 e a 011 |
| Cópia externa: a oficial e a recuperação num projecto novo | 02 | `midas-copias` `3dfa4b5` | 9 de 9; função 37 no nível 4 |

São conjuntos diferentes, com verificações que em parte se repetem: **não se somam**.

## Próximas prioridades

1. Frente 02: sem pendentes. A v55 está validada e a 010 e a 011 estão no `midas-staging`, com 15 de 15 testes pela internet.
2. Frente 01: corrigir o que a validação encontrar.
3. Frente 03: acompanhar a cópia diária; feitas a 1 Jan 2027 a primeira cópia externa, as 006 a 009 e a correcção dos 14 registos de preços na base oficial.
4. Director: decisões em aberto.

## Auditoria funcional, piloto e Fase 8 (2 Jan 2027)

Pedido do Director às 12h08. Quatro etapas: **Fase 7** (prioridade absoluta), **piloto** numa unidade, **Fase 8** e **Fase 9**. As duas últimas são só planeamento: ninguém desenvolve sem autorização expressa da Direcção-Geral.

| ID | Entrega | Documento | Estado |
|---|---|---|---|
| MIDAS-REL-020 | Inventário: 17 menus, 44 submenus, 44 funções por nível | `auditoria/INVENTARIO_FUNCIONAL.md` | entregue, por rever pela Frente 01 |
| MIDAS-REL-021 | Integração: 17 achados e comparação com 11 departamentos | `auditoria/AUDITORIA_INTEGRACAO.md` | entregue, por rever |
| MIDAS-REL-022 | Plano do piloto no Zango 2 (escolha do Director, 2 Jan, 12h28): 12 condições, 10 dias úteis, 0 Kz | `PLANO_DO_PILOTO.md` | unidade escolhida; resto do plano por aprovar |
| MIDAS-REL-023 | Fase 8: nove pacotes, dependências, riscos, esforço | `FASE_8_PLANO_ESTRATEGICO.md` | por aprovar; não autoriza desenvolvimento |

- **Níveis:** em vigor, 38 de 44 no nível 5. Pela conta da Frente 02, descem a 1, 2 e 4 (N-86 a N-88), a 6, 16 e 30 (N-93), a 20 e 21 (AUD-17) e a 24 (AUD-05) até as correcções serem publicadas: 29 no nível 5, 15 no nível 4, nenhuma no nível 6. A Frente 01 fecha o número.
- **Antes do piloto (P0):** AUD-01, 02, 04, 05, 07 e 08. O AUD-05 é novo: a Secretaria consegue, por pedido directo, mudar ou apagar despesas com o dia fechado. Confirmado pela Frente 03 e corrigido na migração 022 (PR 111), por validar e por aplicar.
- **Partes deste documento por actualizar:** a tabela das alterações à base (010 e 012 a 019), o progresso por módulo, os problemas críticos, os testes e a confirmação de alinhamento ainda descrevem a v55. Cabe à Frente 01.

## Confirmação de alinhamento

A sincronização só está concluída com as três linhas preenchidas **pela própria frente** e com a mesma versão de referência.

| Campo | Frente 01 | Frente 02 | Frente 03 |
|---|---|---|---|
| Papel | Coordenação e integração | Testes e qualidade | Base de dados e financeiro |
| Data e hora (Luanda) | 1 Jan 2027, 15h12 | 1 Jan 2027, 15h35 | 1 Jan 2027, 14h59 |
| Fase | 6 | 6 | 6 |
| Versão de referência | integração v55 | integração v55 | integração v55 |
| Último commit consultado | `d10f15a`; `70a6a7c` (F03) | `6884a37` | `9e93cc2` |
| Tarefas assumidas | INT-001, INT-002, QA-001, REL-001, FIN-004, POR-001, ACA-001, ACA-002, EST-001, DES-001, IMP-001 | QA-002, INF-001, INF-002; validar INT-001, QA-001, BD-001 a BD-004, FIN-001, FIN-002, POR-001, ACA-001, EST-001, DES-001 | BD-001 a BD-005, FIN-001 a FIN-003 |
| Tarefas concluídas | INT-001, INT-002, QA-001, ACA-001, ACA-002, IMP-001, POR-001; EST-001 validada; DES-001 aprovada pelo Director | QA-002 na v55; INF-001 verificada; INF-002 concluída; validadas BD-001, BD-003 (com a primeira cópia oficial) a BD-005, a migração 011, FIN-001 a FIN-004, POR-001, ACA-001, ACA-002, IMP-001, REL-001 e INT-001 | BD-001, BD-004, FIN-001, FIN-002, FIN-003 (cálculo) e a base da BD-005 entregues; BD-003 ligada: primeira cópia externa feita e reposta; 006 a 009 e 14 preços na base oficial |
| Dependências | Decisões do Director | Nenhuma | Director: janela de publicação, com a 010 |
| Próxima actividade | Preparar o fecho da Fase 6 | Validar a próxima versão que a Frente 01 publicar | Cópias com ficheiros e recuperação completa |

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
| Publicação: o que falta e como voltar atrás | `PUBLICACAO.md` |
| Auditoria funcional, piloto e Fase 8 | `auditoria/INVENTARIO_FUNCIONAL.md`, `auditoria/AUDITORIA_INTEGRACAO.md`, `PLANO_DO_PILOTO.md`, `FASE_8_PLANO_ESTRATEGICO.md` |
| Infra-estrutura | `infraestrutura/REPOSITORIO_PRIVADO.md`, `infraestrutura/MIDAS_CRM.md`, `supabase/staging/README.md` |
| Permissões, cópias, base | `VALIDACAO_PERMISSOES.md`, `COPIAS_DE_SEGURANCA.md`, `SUPABASE.md`, `RAMOS.md` |
| Histórico das fases 1 a 5 | `MIDAS_MASTER_IMPLEMENTATION.md`, `PAINEL_DE_PROGRESSO.md` |

Os ficheiros existentes ficam onde estão, para não partir referências. As pastas da estrutura pedida criam-se à medida que houver conteúdo próprio.
