# Testes da Fase 6 (Frente 02)

Versão testada: **integração v55**, código `d10f15a` (cabeça `6884a37`), com as migrações 001 a 011, em base nova. Lista completa: `EVIDENCIAS.md`.

| Conjunto | Versão | Resultado |
|---|---|---|
| Base de dados, com sessões reais de cada perfil | v55 | 138 de 138 |
| Percurso no navegador (computadores separados e telemóvel de 375 px) | v55 | 23 de 23 |
| Erros humanos, falha de internet, módulo, folha A4, preços e reconciliação | v55 | 17 de 17 |
| Notas, presenças, estágios, práticas, conta do estudante, inventário, indicação e reposição | v55 | 27 de 27 |
| Devoluções, despesas, escalas, práticas mês a mês, suspensão, documentos, avisos, fim de sessão, alertas, CRM, relatórios, modo noite e aptidão | v55 | 57 de 57 |
| Duas pessoas no mesmo registo, com perfis diferentes e uma sem ligação | v55 | 9 de 9 |
| Importação das dez categorias, professores, disciplinas, horários, calendário e painel | v55 | 21 de 21 |
| Numeração anual, pelos ecrãs, nos sete documentos | v55 | 8 de 8 |
| Numeração anual, na base; e com muitos documentos e reenvios | v46 | 20 de 20; 3 de 3 |
| Automáticos (`node --test`) | v55 | 154 de 154 |
| `midas-staging`, pela internet, com as migrações 001 a 011 | v55 | 15 de 15 |
| Migração 011: aplicar, reverter e reaplicar; teste SQL dos acessos | ficheiro de `6884a37` | Estrutura igual no fim; teste SQL sem falhas |
| Migração 010: aplicar, reverter e reaplicar em PostgreSQL 17 | ficheiro de `919676c` | Estrutura igual no fim |
| Cópia externa: primeira cópia da base oficial, e recuperação num projecto novo | programa `3dfa4b5` do `midas-copias` | 9 de 9 (COP-01 a COP-09) |

O número de verificações da base varia entre 136 e 138: duas delas só existem quando, em duas decisões ao mesmo tempo sobre a mesma transferência, ganha a que aceita.

**Confirmadas como corrigidas:** NAV-10B, ERR-01 e OBS-01 (v41); CON-04, CON-06, CON-07, REP-01 e DES-02 (v45); REC-03, OBS-02, REV-01 (N-22), N-23, N-24, DEL-01 e DEL-02 (N-25), DOC-03 (N-26), N-28, N-29, N-31 e N-32 (v55).
A REV-01 falhava em 4 de 12 importações na v48; na v49 passaram 10 seguidas e na v55 voltou a passar.

**Migração 010 revista (um bloqueio por tabela):** 5.000 pagamentos num só envio, 10 envios de 500 com Viana a registar ao mesmo tempo, e o mesmo pagamento
enviado 30 vezes. Nenhum número repetido, nenhum buraco, e o pagamento repetido ficou uma só vez. A v55 funciona com e sem a 010.

**No `midas-staging`** a 010 e a 011 estão aplicadas desde 1 Jan 2027, 15h35, no editor do Supabase, com autorização do Director. Cada ficheiro foi conferido pelo sha256 antes de correr. Depois disso, 15 de 15 testes pela internet com a v55: a INT-05 prova os talões seguidos e a recusa do contador antigo; a INT-14 e a INT-15, novas, provam a 011 com contas verdadeiras. A função `verificar` já é a da v46.

**Sem internet**, um pagamento fica guardado sem número e recebe o da base quando a ligação volta, uma só vez (RED-01).

## Falhas em aberto

Na v55, no fecho da Fase 6, nenhuma conhecida. As da Fase 7 (N-34 a N-41) estão na secção «Fase 7».

## Leitura por módulo

Nível 4 exige integração, persistência, funcionamento e permissões provados entre sessões. A última coluna diz o que **não** foi testado por esta frente.

| Módulo | Nível que a Frente 02 confirma | Evidência | Falta |
|---|---|---|---|
| Segurança e permissões | 4 | ENT, SEC, DIR, ACA, EST, POR, PRC | — |
| Base de dados (006–011) | 4 em réplica e no `midas-staging` | SQL, NUM, INT-05, INT-14, INT-15, NUE, VOL, DEL-03, aplicar/reverter/reaplicar | Aplicação na base oficial, com autorização; contabilista para a 010 |
| Autenticação | 4 | ENT, POR, NAV-09, NAV-10 | Registo livre desligado na base oficial desde 1 Jan 2027 (confirmado pela Frente 03). Fim de sessão: N-36 e N-37 |
| Matrículas | 4 | NAV-01, NAV-08, NAV-12, HUM-04 | — |
| Conta do estudante (oito valores) | 4 | CON-01 a 07: 242.500 Kz e 0 Kz de diferença; a mesma dívida no portal e na Secretaria | — |
| Pagamentos, recibos, confirmação e anulação | 4 | NAV-02 a 06, HUM, RED-01, REC-01 e 02, NUE-02 a 04, OBS-02, SIM-09 | — |
| Fecho de caixa por unidade | 4 | FEC-01 a 09, CXA-01, NAV-00, REC-01 | — |
| Tabela de preços, bolsas e descontos | 4 | PRC-01 a 22, PRE-01, PRE-02 | Cálculo das 18 mensalidades no ecrã: só nos automáticos |
| Passagem de módulo | 4 | MOD-01, MOD-02 | — |
| Transferência entre unidades | 4 | TRF, NAV-11 | — |
| Relatórios e exportação | 4 | NAV-13, NAV-14, REC-03, FOR-01, REL (cinco relatórios por período em PDF, Word e Excel, com o total da base) | Os outros relatórios por período: só vistos pela Frente 01 |
| Portal do estudante | 4 | NAV-10, NAV-10B, NOT-03, NOT-04, CON-03, CON-04 | — |
| Professores e delegado | 4 | TUR-01, NOT-01, NOT-02, PRS-01, PRS-02 | — |
| Devoluções e despesas | 4 | DSP-01 a 03, DEV-01 a 04 | — |
| Suspensão e excepções | 4 | SUS-01 a 06 | — |
| Documentos e avisos | 4, com a 011 | DOC-01 a 04, AVI-01 a 06 | — |
| Fim de sessão e histórico de acessos | 4 | SES-01 a 05: aos 14 minutos continua, depois dos 15 fecha; também no portal | — |
| Alertas da Direcção | 4 | ALE-01 a 03 | Transferência por decidir e fecho em falta: só nos automáticos |
| Contactos (CRM) | 4 | CRM-01 a 05, SIM-04 | Abrir o WhatsApp verdadeiro não foi testado |
| Aptidão para a defesa | 4 | APT-01 | — |
| Estágios, escalas e práticas mês a mês | 4 | EST-01 a 05, ESC-01 a 04, PRA-01, PRM-01 a 04 | A Direcção define os meses de práticas por módulo |
| Assiduidade | 4, com a 011 | EST-04, PRS-01, PRS-02, DEL-01 a 03, SIT-01 | — |
| Programa de indicação | 4 | IND-01, IND-02 | — |
| Inventário | 4 | INV-01 a 03 | — |
| Professores, disciplinas, horários e calendário | 4 | OPE-01 a 07, entre Direcção, Coordenador e duas Secretarias | — |
| Importação Excel | 4 | IMP-01, IMP-02, IMP-10 a 21: as dez categorias em .xlsx, com reversão | Ficheiros reais, só com autorização |
| Cópias de segurança | 4 | COP-01 a COP-09; REP-01 corrigida | Ver a primeira execução automática (03h40); os ficheiros enviados não entram na cópia |
| Design institucional | 3 | TEL, NOI-01 (contraste no modo noite), revisão visual de 16 ecrãs | Aprovação do Director |

# Fase 7: sete dias de operação (MIDAS-QA-010)

Versão **v56** (`ecacc3f`), 1 Jan 2027. **As datas são simuladas:** sete dias, de 26 Dez 2026 a 1 Jan 2027, corridos num só dia com o relógio do navegador adiantado. Dados fictícios, um perfil por pessoa, entrada nova em cada dia. O livro de contas é do próprio teste, independente do sistema.

| Ambiente | Verificações | Passam | Diferença | Duplicados | Perdas |
|---|---|---|---|---|---|
| Réplica local | 122 | 119 | 0 Kz | 0 | 0 |
| `midas-staging`, pela internet | 122 | 117 | 0 Kz | 0 | 0 |

No `midas-staging`, entradas fechadas por dia (Zango 2 / Viana / Cazenga), em Kz:

| Dia | Zango 2 | Viana | Cazenga |
|---|---|---|---|
| 1 | 88.000 | 88.000 | 88.000 |
| 2 | 43.500 | 43.500 | 43.500 |
| 3 | 20.000 | 20.000 | 20.000 |
| 4 | 12.500 | — | — |
| 5 | 55.000 | — | — |
| 6 | — | 12.500 | — |
| 7 | 543.500 | 387.500 | 12.500 |

O dia 1 do Cazenga ficou por fechar de propósito: o sistema avisou e fechou-se no dia 2.

Semana: entraram 1.478.000 Kz, saíram 28.000 Kz, saldo 1.450.000 Kz. O dia 7 inclui 912.500 Kz de pagamentos fictícios de testes anteriores, com a mesma data. A soma dos fechos e o Excel dão o mesmo valor.

As cinco que não passam: D6-02 é a N-35; D6-09 e D7-07 têm a N-34; D1-17 e D7-12 vêm de um pagamento antigo de testes, sem número, que já estava na base. Por causa dele o ecrã da caixa diz «há diferenças» com 0 Kz de diferença (N-41).
Os dias 1 a 5 correram sem as migrações 012 e 013; os dias 6 e 7 com elas.
Tempo médio do sistema, pela internet: matrícula 2,3 s, pagamento 1,9 s.

## Segurança (MIDAS-SEG-010)

| Ponto | Resultado | Onde |
|---|---|---|
| Página aberta e parada sai aos 15 minutos; sair limpa a sessão; conta desactivada não entra | Passa | Local, `testes-sessao.mjs` |
| Separador fechado ou página actualizada depois de 15 minutos pede a senha | **Falha** (N-36) | Local |
| Dois separadores: quem trabalha não perde a sessão | **Falha** (N-37) | Local |
| 012: ninguém escreve, altera, apaga ou esvazia a auditoria | Passa | Local (SQL, 23 pontos); `midas-staging` com Directora e Secretaria |
| 013: a Secretaria só grava turmas e horários da sua unidade | Passa na base | Local (SQL, 21 pontos); `midas-staging` com Directora e Secretaria |
| 013 pelos ecrãs | **Falha**, 1 de 5 (N-38 a N-40) | Local, `testes-turmas.mjs` |

## Falhas abertas na v56

| N.º | Gravidade | O quê |
|---|---|---|
| N-34 | Média | Devolver parte de um emolumento que não é mensalidade deixa a conta «a conferir» |
| N-35 | Pequena | O bónus de indicação abre vazio; o oficial é 10.000 Kz |
| N-36 | Grave | Fechar o separador e voltar depois de 15 minutos entra sem senha |
| N-37 | Grave | Um separador parado termina a sessão do outro, que continua a parecer ligado e já não grava |
| N-38 | Média | A Secretaria vê «Editar» em turmas de outras unidades; diz «Guardado.» antes do erro; a turma recusada fica na lista |
| N-39 | Média | A importação diz «Lote importado.» com uma linha recusada pela base |
| N-40 | Pequena | Apagar uma turma deixa as aulas do horário soltas |
| N-41 | Pequena | «Há diferenças» na caixa sem dizer a causa, com 0 Kz de diferença |

## Nível 5

Critério: prova na simulação no `midas-staging` e nenhuma falha aberta ligada à função. **14 de 44** na v56:

| N.º no painel | Função | Prova |
|---|---|---|
| 1 | Matrículas e fichas | D1-01 a D1-05 |
| 4 | Registo de pagamentos | D1-06 a D1-09, D2, D7-01 a D7-03 |
| 5 | Confirmação pela Direcção | D1-14, D7-04 |
| 6 | Talão provisório e recibo definitivo | D1, D2, D7-15 |
| 8 | Recusa de pagamentos repetidos | D1-06 a D1-08, D1-15 |
| 9 | Fecho de caixa por unidade | Os 15 fechos, D7-13, D7-18 |
| 13 | Entrada do estudante | D4-02, D4-03 |
| 14 | Passagem de módulo | D5-07 |
| 15 | Transferência entre unidades | D5-08 |
| 18 | Notas e publicação | D4-01, D4-04 |
| 19 | Presenças de aula | D3-08 a D3-10 |
| 21 | Inventário | D6-04, D6-06 |
| 23 | Devedores e dívida vencida | D2, D4-08, D7-16 |
| 27 | Estágios e escalas | D5-01, D5-03, D5-04, D5-06 |

As outras 30 ficam no nível 4: têm falha aberta, decisão pendente ou não foram usadas nos sete dias.

**Por observar, não passado:** primeira cópia automática (2 Jan, 03h40), impressora, telemóvel físico, Safari e Edge, WhatsApp verdadeiro e entrada com uma conta verdadeira em `midas26.com`.
