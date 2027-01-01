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

Na v55, no fecho da Fase 6, nenhuma conhecida. As da Fase 7 (N-34 a N-44) estão na secção «Fase 7».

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

Versão **v57** (`0709f08`, a publicada em `midas26.com`), 1 Jan 2027. **As datas são simuladas:** sete dias, de 19 a 25 Dez 2026 no `midas-staging`, corridos numa tarde com o relógio do navegador acertado para cada dia. Dados fictícios, um perfil por pessoa, entrada nova em cada dia. O livro de contas é do próprio teste, independente do sistema.

| Ensaio | Onde | Resultado | Diferença |
|---|---|---|---|
| Sete dias | Réplica local, base nova | 122 de 122 | 0 Kz |
| Sete dias | `midas-staging`, pela internet | 109 de 122; as 13 estão explicadas abaixo | 0 Kz |
| Conjuntos da Fase 6 | Réplica local | 138, 23, 21, 27, 17, 9 e 57, todos passam; a OBS-02 passou em corrida à parte | 0 Kz |
| Automáticos (`node --test`) | Réplica local | 157 de 157 | — |
| Importação e operação | `midas-staging` | 21 de 21 | — |
| Erros humanos e rede | `midas-staging` | 17 de 17 | 0 Kz |
| Percurso no navegador | `midas-staging` | 22 de 23; a NAV-14 conferida à parte: três semanas, um resumo em cada | — |
| Módulos | `midas-staging` | 24 de 27; CON-01, CON-02 e REP-01 conferidas à parte | 0 Kz |
| Operação entre sessões | `midas-staging` | 55 de 57; as duas são a N-44 | 0 Kz |
| Gestão de contas pelo ecrã | `midas-staging` | 7 de 7 | — |
| Bolsa e onze relatórios | `midas-staging` | 15 de 15 | 0 Kz |
| Fim de sessão; turmas por unidade | Réplica local | 7 de 7; 5 de 5 | — |
| **v58:** saída, fecho e conferência da caixa (N-42 a N-44) | `midas-staging` | 6 de 6 | 0 Kz |
| **v58:** fim de sessão; automáticos | Réplica local | 7 de 7; 157 de 157 | — |

Semana no `midas-staging`: entraram 565.500 Kz, saíram 38.000 Kz, saldo 527.500 Kz. Os 15 fechos, o ecrã do Director-Geral e o Excel dão o mesmo. 0 pagamentos perdidos, 0 números repetidos. Tempo médio: matrícula 2,5 s, pagamento 1,7 s.

Entradas fechadas por dia, em Kz:

| Dia | Zango 2 | Viana | Cazenga |
|---|---|---|---|
| 1 | 88.000 | 88.000 | 88.000 |
| 2 | 43.500 | 43.500 | 43.500 |
| 3 | 20.000 | 20.000 | 20.000 |
| 4 | 12.500 | — | — |
| 5 | 55.000 | — | — |
| 6 | — | 12.500 | — |
| 7 | 6.000 | 12.500 | 12.500 |

O dia 1 do Cazenga ficou por fechar de propósito: o sistema avisou e fechou-se no dia 2.

**As 13 que não passaram no `midas-staging`.** A mesma semana passa inteira numa base limpa; estas vêm de dados que já lá estavam:

- D1-17, D2-17, D3-14, D4-11, D5-11, D6-09 e D7-07: a conferência geral encontra um pagamento antigo sem número e uma devolução feita na v56 sem recibo de origem. A diferença é 0 Kz.
- D1-01 a D1-03: o sistema avisou de nomes parecidos com os das semanas anteriores. É o que deve fazer.
- D1-13: Viana vê os pagamentos de um estudante transferido para lá.
- D3-01: telefone do professor já usado noutra semana; recusou bem.
- D5-07: faltava uma nota de outra disciplina; lançada a nota, o estudante passou ao módulo 2.

**Ensaios acertados, sem mudar o que se exige:**

- NAV-02 escolhe «Inscrição» pelo nome, e não pela posição na lista.
- NAV-10 usa o BI do próprio ensaio. NAV-11 recarrega Viana antes de aceitar.
- NAV-14 pede um só resumo por semana, em vez de um só na base.
- REP-01 espera 70 segundos: pela internet a reposição levou 27.
- CON-01 e CON-02 falharam com três ensaios a escrever ao mesmo tempo. Comparadas depois, as 55 contas são iguais na Secretaria e na Direcção. A CON-02 apontou a devolução antiga da v56 e outra de um recibo inventado pelo ensaio, em minúsculas.
- A devolução passou a exigir o recibo de origem, e o bónus de indicação passou a 10.000 Kz.

## Segurança (MIDAS-SEG-010)

| Ponto | Resultado | Onde |
|---|---|---|
| Página parada sai aos 15 minutos; separador fechado ou actualizado depois disso pede a senha | Passa | Local, `testes-sessao.mjs`; SES-01, SES-02 e SES-05 no `midas-staging` |
| Dois separadores: quem trabalha não perde a sessão | Passa | Local |
| Conta desactivada ou eliminada não entra; a senha antiga deixa de servir | Passa | `midas-staging`, `testes-contas.mjs` |
| 012: ninguém escreve, altera, apaga ou esvazia a auditoria | Passa | Local (SQL, 23 pontos); `midas-staging` com Directora e Secretaria |
| 013: a Secretaria só grava turmas e horários da sua unidade | Passa | Local (SQL, 24 pontos); ecrãs 5 de 5 no `midas-staging` |
| 014: o portal desconta a devolução no recibo certo | Passa | Local (SQL, 5 pontos); `midas-staging`, 212.500 Kz iguais à Secretaria |
| O histórico regista a saída | Falha na v57 (N-44); passa na v58 | `midas-staging`, `testes-saida.mjs` |

## Falhas da Fase 7

N-34 a N-40 corrigidas e confirmadas na v57. A N-41 é dos manuais e está com a Frente 01. As três seguintes estão abertas na v57, a publicada, e corrigidas e confirmadas na v58, por publicar. Nenhuma é crítica nem mexe em dinheiro:

| N.º | Gravidade | O quê |
|---|---|---|
| N-42 | Pequena | «Há diferenças» na caixa sem dizer a causa, com 0 Kz de diferença |
| N-43 | Pequena | A Directora vê «Eliminar» num fecho, mas só o Director-Geral o pode fazer |
| N-44 | Média | A saída não fica no histórico de acessos. Por inactividade, a sessão termina antes de a gravação chegar à base: 414 entradas e 0 saídas no `midas-staging`. O botão «Terminar sessão» não regista nada, em nenhum ambiente |

## Nível 5

Critério: passa no `midas-staging`, pela internet, com os perfis reais da função; nenhuma falha crítica ou média aberta; nenhuma decisão ou prova real em falta. **38 de 44** na v58; 37 na v57, a publicada, por causa da função 33.

| N.º no painel | Função | Prova |
|---|---|---|
| 1 | Matrículas e fichas | D1-04, D1-05, NAV-01 |
| 2 | Estudantes: pesquisa, ficha, histórico | NAV-06 a NAV-08, NAV-12 |
| 4 | Registo de pagamentos | D1-06 a D1-09, D7-01 a D7-03, HUM-01 a HUM-05 |
| 5 | Confirmação pela Direcção | D1-14, D7-04, NAV-05 |
| 6 | Talão provisório e recibo definitivo | D7-15, NAV-02 |
| 7 | Anulação com motivo | D2-11, REC-02 |
| 8 | Recusa de pagamentos repetidos | D1-06 a D1-08, HUM-05, RED-01 |
| 9 | Fecho de caixa por unidade | Os 15 fechos da semana, D7-13, D7-18, CXA-01 |
| 10 | Tabela de preços, bolsas e descontos | PRE-01, PRE-02, BOL-01 a BOL-04 |
| 11 | Permissões por perfil e por unidade | D3-09, D6-06, NAV-07, CTA-02, CTA-03, CTA-06 |
| 12 | Entrada da equipa e gestão de contas | CTA-01 a CTA-07 |
| 13 | Entrada do estudante com número e senha | D4-02, D4-03, NAV-09, NAV-10 |
| 14 | Passagem de módulo | MOD-01, MOD-02 |
| 15 | Transferência entre unidades | D5-08, NAV-11 |
| 16 | Listas em PDF, Word e Excel, e resumo semanal | NAV-13, NAV-14 |
| 17 | Turmas e delegado | D1-10 a D1-12, TUR-01 a TUR-05, DEL-01 a DEL-03 |
| 18 | Notas e publicação | D4-01, D4-04, NOT-01 a NOT-04 |
| 19 | Presenças de aula | D3-08 a D3-10, PRS-01, PRS-02 |
| 20 | Programa de indicação | D6-02, IND-01, IND-02 |
| 21 | Inventário | D6-04, D6-06, INV-01 a INV-03 |
| 22 | Conta do estudante com os oito valores | D7-16, CON-01 a CON-07 |
| 23 | Devedores e dívida vencida | D2-04, D2-14, D4-08, FOR-01 |
| 24 | Devoluções e despesas | D6-01, D6-03, DSP-01 a DSP-03, DEV-01 a DEV-04 |
| 25 | Reimpressão numerada e comprovativos | D1-09, NAV-03, NAV-04 |
| 26 | Portal do estudante (consulta) | D4-05, D7-17, NAV-10B, CON-03, CON-04 |
| 27 | Estágios e escalas | D5-01 a D5-06, EST-01 a EST-05, ESC-01 a ESC-04 |
| 29 | Suspensão automática aos dois meses | D2-04, SUS-01 a SUS-06 |
| 30 | Documentos e avisos | D4-06, D4-07, DOC-01 a DOC-04, AVI-01 a AVI-06 |
| 32 | Cópia interna e reposição | REP-01, na internet, 27 segundos |
| 33 | Fim de sessão aos 15 minutos e histórico de acessos | SEG-01 a SEG-07, SES-01, SES-02, SES-05, SAI-01 a SAI-04, na v58 |
| 34 | Relatórios financeiros por período | Os 16 relatórios: REL (cinco nos três formatos, onze em Excel) |
| 35 | Alertas para a Direcção | ALE-01 a ALE-03, D2-01 |
| 38 | Numeração anual por documento | D1-04, D7-15, NAV-02. O Director mandou activar antes da revisão do contabilista |
| 40 | Professores e funcionários | OPE-01, IMP-18, IMP-19 |
| 41 | Horários | OPE-03, OPE-04 |
| 42 | Calendário académico | OPE-05 a OPE-07 |
| 43 | Disciplinas (cadastro próprio) | OPE-02 |
| 44 | Identidade visual com o logótipo original | Aprovada pelo Director; seis perfis no telemóvel (TEL), NOI-01 |

**Ficam no nível 4, 6:**

| N.º | Função | Motivo |
|---|---|---|
| 3 | Cursos | Sete cursos curtos sem preço oficial. Depende do Director |
| 28 | Aulas práticas mês a mês | O Director ainda não definiu quantos meses de práticas tem cada módulo |
| 31 | Importação de estudantes e pagamentos | Passa com ficheiros fictícios (IMP-10, IMP-12, IMP-13). Nunca leu um ficheiro verdadeiro da escola, que só entra com autorização |
| 36 | Contactos e mensagens WhatsApp | CRM-01 a CRM-05 passam. Falta abrir uma conversa no WhatsApp verdadeiro |
| 37 | Cópia externa cifrada | Falta ver a primeira cópia automática, a 2 Jan, 03h40 |
| 39 | Importação das outras oito categorias | Passa com ficheiros fictícios (IMP-11, IMP-14 a IMP-19). Nunca leu ficheiros verdadeiros |

Limites: o alerta «transferência por decidir» só tem teste automático.

**Por observar, não passado:** primeira cópia automática (2 Jan, 03h40), impressora, telemóvel físico, Safari e Edge e WhatsApp verdadeiro. A entrada com a conta verdadeira da Direcção ficou confirmada a 1 Jan 2027, às 17h36, no histórico de acessos da base oficial.

## v59: primeiro acesso ao portal (N-45 e N-46)

Ramo `fase6/portal-v59` (PR 95), no `midas-staging`, pela internet, com a migração 015. **13 de 13** (`testes-portal-bi.mjs`).

- N-45: 15 toques fazem um só pedido; campo vazio e falta de internet têm mensagem própria.
- N-46: ao 10.º BI errado a conta fica presa, também com 20 pedidos ao mesmo tempo. A resposta chega como 429 / PT429 e o ecrã manda ir à Secretaria. O estudante não se consegue soltar; a Direcção repõe a senha e ele entra.
- Aviso de dia já fechado: certo para a Directora e para o Director-Geral.

**N-47 (pequena, aberta na v57 e na v58, corrigida na v59):** os dados de entrada do estudante anterior ficavam no ecrã ao procurar outro, sem o nome. Na v59 o cartão mostra o nome e sai ao procurar outro. Confirmado pela internet, com a função verdadeira (PBI-11).
