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

Critério: passa no `midas-staging`, pela internet, com os perfis reais da função; nenhuma falha crítica ou média aberta; nenhuma decisão ou prova real em falta. **18 de 44** na v58; 17 na v57, a publicada, por causa da função 33. Eram 38 e 37 até à auditoria de estabilização de 1 Jan 2027. As 13 primeiras falhas (N-48 a N-60) tiraram 18 funções do nível 5; os ensaios de duas sessões (N-66 a N-74) tiraram mais duas, a 18 e a 19.

| N.º no painel | Função | Prova |
|---|---|---|
| 5 | Confirmação pela Direcção | D1-14, D7-04, NAV-05 |
| 6 | Talão provisório e recibo definitivo | D7-15, NAV-02 |
| 7 | Anulação com motivo | D2-11, REC-02 |
| 8 | Recusa de pagamentos repetidos | D1-06 a D1-08, HUM-05, RED-01 |
| 15 | Transferência entre unidades | D5-08, NAV-11 |
| 16 | Listas em PDF, Word e Excel, e resumo semanal | NAV-13, NAV-14 |
| 20 | Programa de indicação | D6-02, IND-01, IND-02 |
| 21 | Inventário | D6-04, D6-06, INV-01 a INV-03 |
| 24 | Devoluções e despesas | D6-01, D6-03, DSP-01 a DSP-03, DEV-01 a DEV-04 |
| 25 | Reimpressão numerada e comprovativos | D1-09, NAV-03, NAV-04 |
| 30 | Documentos e avisos | D4-06, D4-07, DOC-01 a DOC-04, AVI-01 a AVI-06 |
| 32 | Cópia interna e reposição | REP-01, na internet, 27 segundos |
| 33 | Fim de sessão aos 15 minutos e histórico de acessos | SEG-01 a SEG-07, SES-01, SES-02, SES-05, SAI-01 a SAI-04, na v58 |
| 35 | Alertas para a Direcção | ALE-01 a ALE-03, D2-01 |
| 38 | Numeração anual por documento | D1-04, D7-15, NAV-02. O Director mandou activar antes da revisão do contabilista |
| 40 | Professores e funcionários | OPE-01, IMP-18, IMP-19 |
| 42 | Calendário académico | OPE-05 a OPE-07 |
| 44 | Identidade visual com o logótipo original | Aprovada pelo Director; seis perfis no telemóvel (TEL), NOI-01 |

**Validação pendente, 20.** Voltam ao nível 5 quando a falha estiver corrigida e o ensaio repetido:

| N.º | Função | Falha | Provas a repetir |
|---|---|---|---|
| 1 | Matrículas e fichas | N-53, N-54, N-55 | D1-04, D1-05, NAV-01 |
| 2 | Estudantes: pesquisa, ficha, histórico | N-48, N-53, N-54 | NAV-06 a NAV-08, NAV-12 |
| 4 | Registo de pagamentos | N-51, N-52, N-60 | D1-06 a D1-09, D7-01 a D7-03, HUM-01 a HUM-05 |
| 9 | Fecho de caixa por unidade | N-51: uma data antiga prende a unidade | Os 15 fechos da semana, D7-13, D7-18, CXA-01 |
| 10 | Tabela de preços, bolsas e descontos | N-52 | PRE-01, PRE-02, BOL-01 a BOL-04 |
| 11 | Permissões por perfil e por unidade | N-50: a unidade sai da lista com estudantes | D3-09, D6-06, NAV-07, CTA-02, CTA-03, CTA-06 |
| 12 | Entrada da equipa e gestão de contas | N-59 | CTA-01 a CTA-07 |
| 13 | Entrada do estudante com número e senha | N-59: o portal aceita oito caracteres quaisquer | D4-02, D4-03, NAV-09, NAV-10 |
| 14 | Passagem de módulo | N-48: as disciplinas ficam com o nome antigo do curso | MOD-01, MOD-02 |
| 17 | Turmas e delegado | N-48: as turmas ficam com o nome antigo | D1-10 a D1-12, TUR-01 a TUR-05, DEL-01 a DEL-03 |
| 18 | Notas e publicação | N-67, N-70, N-71: duas linhas para a mesma nota; texto apagado ao voltar à janela | D4-01, D4-04, NOT-01 a NOT-04, N-67b, N-68, N-70a, N-71 |
| 19 | Presenças de aula | N-66, N-67, N-70, N-74: presenças repetidas ou apagadas | D3-08 a D3-10, PRS-01, PRS-02, N-66, N-67a, N-70b, N-70c |
| 22 | Conta do estudante com os oito valores | N-48: a dívida desaparece | D7-16, CON-01 a CON-07 |
| 23 | Devedores e dívida vencida | N-48: a dívida desaparece | D2-04, D2-14, D4-08, FOR-01 |
| 26 | Portal do estudante (consulta) | N-48: a conta do estudante lê o curso pelo nome | D4-05, D7-17, NAV-10B, CON-03, CON-04 |
| 27 | Estágios e escalas | N-56, N-57 | D5-01 a D5-06, EST-01 a EST-05, ESC-01 a ESC-04 |
| 29 | Suspensão automática aos dois meses | N-48: sem curso não há mensalidades nem suspensão | D2-04, SUS-01 a SUS-06 |
| 34 | Relatórios financeiros por período | N-48, N-52: os totais dependem da dívida e dos preços | Os 16 relatórios: REL (cinco nos três formatos, onze em Excel) |
| 41 | Horários | N-48: o horário liga-se à turma e ao curso pelo nome | OPE-03, OPE-04 |
| 43 | Disciplinas (cadastro próprio) | N-48: as disciplinas ficam com o nome antigo | OPE-02 |

As funções 3 (N-48, N-49), 31 e 39 (N-58), já no nível 4, também esperam pela correcção.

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

## Auditoria de estabilização (N-48 a N-60)

`testes-estabilidade.mjs`, na réplica local, com o código c0184f5 (v59 antes das correcções) e 500 estudantes fictícios num curso. Cada verificação passa quando o sistema faz o que deve. **As 13 falhas confirmam-se**: 12 por ensaio e a N-60 na tabela de emolumentos da base oficial (só leitura).

| N.º | O que aconteceu |
|---|---|
| N-48 | Com tudo ligado, os 500 estudantes mudam de nome de curso e a dívida fica igual. Com o computador desligado a meio, 450 ficam sem curso e a dívida vencida desce de 47.115.000 para 4.790.000 Kz. As turmas ficam com o nome antigo e um pagamento anulado dá erro |
| N-49 | O curso com estudantes é eliminado, no ecrã e na base |
| N-50 | A unidade com estudantes sai da lista sem aviso; a base também aceita |
| N-51 | A Secretaria grava um pagamento de 10/03/2020 e a unidade inteira fica sem poder matricular nem receber |
| N-52 | O preço do Estágio Preliminar passa de 35.000 para 1 Kz sem motivo nem data; aceita-se um pagamento de 1 Kz por esse estágio. A Secretaria não consegue mudar a tabela |
| N-53 | O mesmo BI grava-se duas vezes na mesma unidade, noutra Secretaria e em simultâneo |
| N-54 | «123» é aceite como BI, na matrícula, ao editar e na base |
| N-55 | Matrícula com a data de 05/02/2028 aceite, no ecrã e na base |
| N-56 | «MIDAS 2026» e «Académico e Estágios» registam estágios em sítios diferentes |
| N-57 | No menu antigo, coloca-se em estágio quem não pagou; a base aceita pelos dois |
| N-58 | A importação antiga gravou «Estágio Curricular» de 1 Kz e «Artigo Inventado» de 777 Kz |
| N-59 | A Direcção consegue pôr 123456, aaaaaaaa, 12345678 e password1 a um funcionário |
| N-60 | Faltam na base oficial: Estágio de Observação, Actualização de Módulo, Exame de Recurso, Segunda Chamada, Falta ao Estágio e Multa |

## Volume: 500 estudantes e 10.000 pagamentos (N-61 e N-62)

`testes-volume.mjs`, na réplica local, com o código c0184f5, antes das correcções.

- **N-61, crítica, também na v57 publicada:** com mais de 1.000 linhas numa tabela, cada computador carrega linhas repetidas e deixa outras de fora, sem aviso. Com 11.618 pagamentos na base, o ecrã da Directora tinha 11.618 linhas mas só 10.676 diferentes. O recebido aparecia com 172.783.046 Kz, contra 171.691.548 Kz na base. Causa: `fetchAll` pagina só por `criado_em`, e as linhas gravadas no mesmo lote têm a mesma hora.
- **N-62, média:** mudar o nome do curso com 10.000 pagamentos fecha o separador do navegador, porque grava um a um.

Até a N-61 estar corrigida, as 18 funções do nível 5 só valem com menos de 1.000 linhas por tabela, que foi o tamanho dos ensaios anteriores.

## v59: repetição depois das correcções (1 Jan 2027)

Código ad80cf9 e, para a N-72 e a N-73, 1db97e2, com as migrações 016 e 017. Só dados fictícios. **Nada aqui devolve funções ao nível 5**: faltam os ensaios com pagamentos pela internet e a correcção da N-74.

| Ensaio | Réplica | Internet (`midas-staging`) |
|---|---|---|
| `testes-estabilidade.mjs` | 30 de 32, duas vezes | 31 de 32, uma vez; a N-52d não conta |
| `testes-interrupcoes.mjs` | 1.ª passagem 17 de 19, 2.ª 19 de 20; as falhas eram do guião e passaram depois de corrigido | Sem pagamentos, duas vezes |
| `testes-duas-sessoes.mjs` | 14 de 14 e 15 de 15, antes da N-70c | 14 de 15 e 13 de 14 |
| `testes-volume.mjs`, 500 e 10.000 | 12 de 12, duas vezes | Por fazer |
| `testes-volume.mjs`, 30.000 pagamentos na base | 12 de 12, uma vez | Por fazer |
| `testes-volume.mjs`, 70.000 pagamentos na base | Incompleto | Por fazer |

- **47.115.000 Kz** de dívida vencida, iguais antes, depois da mudança de nome do curso e depois de cada uma de dez alterações sem efeito financeiro, estudante a estudante, com 10.000 pagamentos.
- **Abertas, limites declarados:** N-52d (a base aceita 90.000 Kz por um artigo de 35.000 Kz num pedido directo) e N-57b (a base aceita uma colocação sem pagamento, só da Direcção).
- **Internet, a repetir depois da meia-noite:** o caixa de 1 Jan do `midas-staging` já estava fechado. Por isso a N-65 não se pôde ensaiar e a N-52d parece ter passado sem ter sido posta à prova.
- **N-73, média:** um lote de turmas dizia «Revertido» com a turma ainda na base. Corrigida no 1db97e2; INT-7d passa.
- **N-74, média, aberta:** com internet lenta, as marcas de presença apagam-se quando chega a resposta sobre quem pode assistir. N-70b falhou uma vez em duas pela internet; N-70c reproduz sempre que a resposta demora 3 segundos.
- **70.000 pagamentos:** contas e relatórios sem diferença. O relatório de pagamentos demora 5,5 s, acima do limite de 5 s, e o carregamento em dois computadores 16,6 s. Cortado pelo tempo limite do ensaio: faltaram a VOL-10 e metade da VOL-11.

O «antes», no código publicado (v57) sobre a mesma base: falham N-65, N-66a, N-66c, N-66d, N-67, N-69b, N-70 e N-71. A N-68 não se reproduziu. N-66b e N-69 não têm «antes» válido, porque o guião chama funções que a v57 não tem.

## v59: repetição na versão com as correcções N-74 a N-77 (1 Jan 2027, 2b55654)

Réplica, só dados fictícios. Corrido neste commit, salvo indicação.

| Ensaio | Resultado | Passagens |
|---|---|---|
| `testes-base.mjs` | 138 de 138 (136 numa das bases) | 4 |
| `testes-volume.mjs`, 500 estudantes e 10.000 pagamentos | 12 de 12; 47.115.000 Kz iguais depois de dez alterações | 2 |
| `testes-duas-sessoes.mjs`, N-65 a N-71 e N-75 | 26 de 26 | 1, mais 1 no 4019cf0 |
| `testes-duas-sessoes.mjs`, N-76 a N-76e | 5 de 5 com fecho normal e 5 de 5 com fecho brusco | 1, mais 2 no 4019cf0 |
| `testes-duas-sessoes.mjs`, N-77 | passa | 2 |
| `testes-interrupcoes.mjs` | 21 de 21; a INT-3b (energia) passa, corrida à parte | 1, mais 1 no 4019cf0 |
| `testes-estabilidade.mjs` | 32 de 34; falham N-52d e N-57b, limites declarados | 1, mais 2 no 4019cf0, das quais uma com 32 provas |
| `testes-semana.mjs`, sete dias | 121 de 122, 0 Kz de diferença; a D1-05 falhou por causa do guião; acertado, o dia 1 passa 21 de 21 | 1 |
| Conjuntos antigos: módulos 27, importação 21, erros 17, operação 57, navegador 23, numeração 20, simultâneo 9, sessão 7, turmas 5 | sem falhas | 1 |
| Bolsas e relatórios 15, contas 7, saídas 6 | sem falhas | 1, mais 1 no 4019cf0 |

- **N-76, grave, corrigida:** com internet lenta, fechar a página depois de «guardadas» perdia a gravação a caminho, sem aviso. Aconteceu também sem corte simulado, na N-71 pela internet. O N-76d cobre a anulação de um pagamento; o N-76e, a mesma nota gravada duas vezes.
- **N-77, média, corrigida:** um pagamento feito sem internet e recusado depois dava um aviso sem nome, valor nem motivo, e a Secretaria não podia abrir a lista das falhas.
- **N-52e (teste obrigatório 6):** a base recusa à Secretaria um desconto na ficha, ao criar, ao alterar e por `fundir_estudante`.
- **N-56b (teste obrigatório 8):** uma colocação paga aparece igual nos dois menus, na Direcção e na coordenação, e a mudança de estado também.
- **Entrada lenta:** no `midas-staging`, com cerca de 6.000 fichas, entrar demora de 4,5 a 9 s. As fichas vêm em páginas de 1.000, uma atrás da outra: cerca de meio segundo por cada 1.000.

Falhas que eram do guião e não do sistema, para quem repetir: esperas fixas com internet lenta (N-66d, N-67, N-68a, N-71, IMP-18); leitura só das primeiras 1.000 linhas da base (REC-01, REC-02, REL); BI sem o zero à esquerda a certas horas (semana); contacto procurado por um id que o sistema substitui (N-76b); avisos novos sem resposta do guião (NOT-02, RED-01, D1-05).

## v59: repetição completa no f69d4f0 (2 Jan 2027, das 02h00 às 03h45 UTC)

Inclui as correcções N-78, N-79 e N-80. Só dados fictícios. Na internet, a base `midas-staging` tinha 8.872 estudantes. O caixa do Zango 2 já estava fechado nesse dia, por isso os ensaios com pagamentos correram em Viana (`local/trocar-unidade.sh`).

| Ensaio | Réplica | Internet |
|---|---|---|
| `testes-base.mjs` | 138 de 138 (136 em algumas bases) | não se aplica |
| `testes-volume.mjs`, 500 e 10.000 | 12 de 12; 47.115.000 Kz iguais depois de dez alterações | só no 2b55654, com 200 e 2.000: 18.865.000 Kz iguais |
| `testes-reposicao.mjs` | 7 de 7 | 13.052 linhas: 13,7 s sem diferenças e 20,7 s com 8.161 fichas a acertar |
| `testes-interrupcoes.mjs` | 22 de 22, com corte de energia | 8 de 8 (INT-1, 2, 4, 6c e 8) |
| `testes-duas-sessoes.mjs` | 36 de 36, em duas partes | 25 de 25, em duas partes; N-77 4 de 4; N-65 e N-76 6 de 6 |
| `testes-estabilidade.mjs` | 32 de 34 | 32 de 34, somando duas corridas |
| `testes-modulos.mjs` | 27 de 27 | 26 de 27; a CON-02 assinala três contas de ensaio |
| `testes-importacao-operacao.mjs` | 22 de 22 | 22 de 22; a IMP-22 foi repetida duas vezes depois de acertar o guião |
| `testes-operacao-sessoes.mjs` | 57 de 57 | 56 de 57; a DEL-01 confirmada depois no ecrã, duas vezes |
| `testes-erros.mjs` | 17 de 17 | 17 de 17 |
| `testes-navegador.mjs` | 23 de 23 | passa tudo, menos «Devedores» no telemóvel (N-81) |
| `testes-turmas.mjs`, `testes-contas.mjs`, `testes-saida.mjs` | turmas 5 de 5 | 5, 7 e 6, sem falhas |
| `testes-portal-bi.mjs` | só no 2b55654 | 13 de 13 |
| `testes-bolsas-relatorios.mjs` | 15 de 15, sobre 10.000 pagamentos | 15 de 15 |
| `testes-semana.mjs`, sete dias | 122 de 122, 0 Kz de diferença | só na v57 |

Receitas do mês, por forma de pagamento, por unidade e por curso, pela internet: o TOTAL é igual à base nos dois períodos lidos (77.776 Kz e 57.731.785 Kz).

**Falhas novas:**

| N.º | Gravidade | O quê | Estado |
|---|---|---|---|
| N-78 | Média | «Receita por curso» mostrava só os oito maiores, sem o dizer | Corrigida e confirmada |
| N-79 | Média | Um segundo ficheiro escolhido durante uma importação era ignorado sem aviso | Corrigida e confirmada |
| N-80 | Grave | Repor uma cópia dizia que tinha acabado antes de acabar; interrompida, deixava a base a meio sem aviso. Também na v57 e na v58 | Corrigida e confirmada |
| N-81 | Média | No telemóvel, «Devedores» desenha todas as linhas: 479 devedores 0,8 s, 979 3,1 s, 1.979 18,3 s, e sem resposta em 4 minutos com 8.872 fichas. O código é igual na v58 publicada. Não perde dados | Aberta no f69d4f0 |

**Limites ainda abertos:** N-52d (a base aceita 90.000 Kz por um artigo de 35.000 Kz num pedido directo) e N-57b (a base aceita uma colocação sem pagamento, só da Direcção).

**Resultados que pareciam bons ou maus e não eram:**

- Estabilidade, 1.ª corrida pela internet, 33 de 34: a N-52d «passou» porque o dia do Zango 2 estava fechado. Repetida com a unidade certa, falha, como se esperava. Na repetição, a N-56b falhou porque paga no Zango 2; na 1.ª corrida passou.
- CON-02: uma conta tem uma devolução de ensaio sem recibo de origem, feita antes de o campo ser obrigatório. Nas outras, a devolução tem origem, mas o recibo de ensaio tem letras minúsculas e a conta não o reconhecia: era uma falha pequena do sistema, a N-84. A diferença é de 0 Kz em todas. *(Corrigido a 2 de Janeiro: antes dizia que a causa era a mesma em todas.)*
- DEL-01: o guião lia o ecrã antes de a base responder. Nesse intervalo o ecrã diz que está a perguntar e não deixa marcar «Presente».
- BOL-02: o guião supunha 12.500 Kz; outro ensaio tinha mudado a mensalidade deste curso fictício para 11.111 Kz.
- Semana, 1.ª corrida: o guião gerou telefones de oito dígitos e o sistema recusou-os.

## v59: versão final, com a 018 (2 Jan 2027, das 04h00 às 09h15 UTC)

Duas versões: **44ff57a** (018 e N-82) e **ddc895d** (mais a N-83 e a N-84). Só dados fictícios. Na internet, a `midas-staging` chegou a 13.458 fichas de estudante.

| Ensaio | Réplica | Internet |
|---|---|---|
| `testes-base.mjs` | 138 de 138 (136 em algumas bases), 44ff57a e ddc895d | não se aplica |
| `testes-estabilidade.mjs` | 34 de 34, 44ff57a | 33 de 34 no 44ff57a; a N-56b paga no Zango 2, que tem o dia fechado. Em Viana, no ddc895d com a 019, a N-56b passa |
| `testes-volume.mjs`, 500 e 10.000 | 12 de 12 em 44ff57a e 12 de 12 em ddc895d; 47.115.000 Kz iguais | não repetido |
| `testes-bolsas-relatorios.mjs` | 15 de 15, 44ff57a | 15 de 15, 44ff57a |
| `testes-modulos.mjs` | 27 de 27, 44ff57a | 26 de 27, 44ff57a; a CON-02 apanhou a N-84 |
| `testes-importacao-operacao.mjs` | 22 de 22, 44ff57a | 22 de 22, 44ff57a |
| `testes-precos-base.mjs` | 12 de 12, ddc895d | 12 de 12, 44ff57a |
| `testes-operacao-sessoes.mjs` | 57 de 57, ddc895d | 57 de 57, 44ff57a |
| `testes-erros.mjs` | 17 de 17, ddc895d | 17 de 17, ddc895d |
| `testes-navegador.mjs` | 23 de 23, 44ff57a | no f69d4f0 |
| `testes-interrupcoes.mjs` | 22 de 22 em 44ff57a e em ddc895d, com corte de energia na base | INT-3a, INT-5a a INT-5d passam; INT-3c: duas passagens boas no ddc895d |
| `testes-duas-sessoes.mjs` | 36 de 36, ddc895d | ddc895d: 28 de 35 com a base lenta; repetidas as sete que falharam, passam todas |
| `testes-reposicao.mjs` | 7 de 7 em 44ff57a; 7 de 7 em ddc895d | 7 de 7, ddc895d |
| `testes-fecho.mjs` (novo, N-82) | 6 de 6 em 44ff57a e ddc895d | 6 de 6, 44ff57a; 6 de 6, ddc895d |
| `testes-relogio.mjs` (novo, N-83 e N-84) | 5 de 5, ddc895d | 5 de 5, ddc895d |
| `testes-sem-internet.mjs` (novo) | 3 de 3, ddc895d | 3 de 3 em 44ff57a e ddc895d |
| `testes-sem-espaco.mjs` (novo, N-72) | 2 de 2, ddc895d | 2 de 2, ddc895d |
| `testes-devedores.mjs` (N-81) | 18 de 18, ddc895d | 18 de 18, duas vezes, em 6a7a465 |
| `testes-semana.mjs`, sete dias | 122 de 122, 0 Kz, em 44ff57a e ddc895d | 118 de 122, ddc895d; as outras 4 somavam dinheiro de outros ensaios e foram conferidas à parte: 0 Kz |

**Falhas desta volta:**

| N.º | Gravidade | O quê | Estado |
|---|---|---|---|
| N-82 | Média | Mudar a unidade logo depois de «Guardar fecho» fechava a outra unidade | Corrigida em 44ff57a e confirmada nos dois ambientes |
| N-83 | Média | Com o relógio do computador adiantado mais de uma hora, a sessão renovava-se quase em cada pedido (134 em minuto e meio); o serviço de entrada recusava por excesso e a pessoa ficava fora. Existe também na v58 publicada, pelo código | Corrigida em caea905 e confirmada nos dois ambientes |
| N-84 | Pequena | Devolução sobre um recibo importado com letras minúsculas: a conta dizia «Conta a conferir», com 0 Kz de diferença | Corrigida em caea905 e confirmada nos dois ambientes |

**A 018 fecha a N-52d e a N-57b:** a base recusa preços acima da tabela e colocações com o estágio por pagar, também em pedidos directos. Só confere preços se a tabela de emolumentos estiver preenchida: numa base acabada de criar está vazia até a Direcção entrar a primeira vez. A oficial já tem os 26.

**Por ensaiar, e porquê:** o corte de energia no servidor da base (INT-3b) só se faz na réplica, porque a `midas-staging` não se pode desligar. Telemóvel físico. Os 10.000 pagamentos pela internet.

**Resultados que pareciam falhas do sistema e eram do guião:**

- MOD-02, APT-01, N-75f e N-76c colocavam estudantes com o estágio por pagar ou sem tipo de estágio. A 018 recusa, e bem. Os guiões passam agora pela ordem certa.
- SIT-01: a marca sorteada tinha «kz» e o teste procurava «Kz» no ecrã.
- RED-01: lia o ecrã três segundos depois de a ligação voltar. O recibo tinha chegado à base, uma só vez e com número.
- INT-5d: lia o curso e os estudantes em dois pedidos, e a gravação entrou no meio.
- INT-3c: o limite de 150 s não chega para dez entradas com 9.500 fichas (`LIMITE=600`).
- Semana pela internet, 1.ª corrida: 107 de 109; no dia 7 o guião adiantava o relógio, e foi assim que apareceu a N-83.
- Semana pela internet, 2.ª corrida: D3-10 e D7-12 a D7-14 comparavam o total de todas as unidades, e outros ensaios tinham recebido no mesmo dia. Só com as três unidades da semana: entradas 565.500 Kz (225.000, 176.500 e 164.000), saídas 38.000 Kz, saldo 527.500 Kz; fechos e Excel também 565.500 Kz. O guião conta agora só as suas unidades.
- INT-3c: lia a base 3,5 segundos depois de «Reverter», com quatro fichas ainda a sair. O lote ficou «Revertido» e a base com zero fichas. O guião espera agora pelo fim.
- N-52c, N-52e, N-53d, N-54c e N-56b, corridas em separado: o filtro `SO` deixava de fora a criação do curso dos estudantes do ensaio; a base recusa um estudante sem curso existente, e bem. O guião cria agora o curso também nesse caso.

**Capacidade da base de testes: um aviso, não uma falha de dados.** A `midas-staging` é gratuita. Com 9.500 a 13.500 estudantes e duas ou três pessoas a abrir o sistema ao mesmo tempo, houve paragens:

- Das 05h20 às 05h38, com dois conjuntos de ensaios ao mesmo tempo: 25 pedidos cancelados por demora; uma tabela de 26 linhas levou 31 segundos. Não conta como uso normal.
- Às 06h30, com um só conjunto a correr: dois pedidos cancelados, outros com 10 a 13 segundos. Uma entrada passou dos 45 segundos (N-76c). Os dados dessa situação chegaram à base.
- Às 06h41, sem outro trabalho a correr: o serviço de entrada respondeu 504 e um pedido de uma linha levou 36 segundos. Sem bloqueios nem consultas presas, 160 MB de dados e tudo em memória. Aponta para o limite da máquina gratuita, que é partilhada; a causa exacta vê-se no painel do Supabase e não foi confirmada.
- Às 07h13, depois de 25 minutos parada, respondia em 0,8 segundos. Bastou um ensaio, com cerca de 40 chamadas a `lista_turma`, para voltar a parar às 07h15: 40 segundos por pedido.
- Com a 019 aplicada (medida da Frente 03: 355 para 36 a 54 ms por página) e 40 minutos de descanso, a N-76c passou às 08h07 com a base sempre a responder. Ajudou, mas não chega: depois de três ensaios seguidos, cerca de 1.700 pedidos em 13 minutos e sem nenhum `lista_turma` nos últimos dois, a base voltou a parar às 08h18.
- O que fica a pesar é a leitura completa: cada entrada lê todas as fichas, 14 páginas com 13.498 estudantes (N-85).
- Às 09h07, com 45 minutos de descanso e um ensaio de cada vez, a N-56b e a INT-3c passaram sem paragens.
- Quando a base cancela a gravação de uma turma, o ecrã avisa («A ligação falhou a meio. A base guarda tudo ou nada…») e o formulário fica aberto. Nada se perde em silêncio (N-69, visto com um erro 500 provocado na réplica).

Antes de haver milhares de estudantes reais, esta medição tem de ser repetida. A base oficial também está no plano gratuito.

## N-85: ler só o que mudou (020 e PR 105, 2 Jan 2027, 7a318a9)

Só na réplica, fora da v59 publicada. Nada correu pela internet. Cada conjunto correu numa base nova.

| Conjunto | Com a 020 |
|---|---|
| Base de dados, com sessões reais | 136 a 138, sem falhas |
| Volume (500 estudantes, 10.000 pagamentos) | 12 de 12; 47.115.000 Kz iguais |
| Interrupções, com corte de energia na base | 22 de 22 |
| Estabilidade | 34 de 34 |
| Importação | 22 de 22 |
| Erros humanos e falhas de internet | 17 de 17 |
| Módulos | 27 de 27 |
| Duas sessões | 36 de 36 (1) |
| Reposição de cópias | 7 de 7 (1) |
| Operação | 57 de 57 |
| Operação numa base **sem** a 020 (lê tudo, como hoje) | 57 de 57 |
| Ataques à cópia local, `testes-leitura-incremental.mjs` | 19 de 20; a LI-16 falha |

(1) Na primeira volta, 31 de 36 e 6 de 7. A causa era o ensaio: escolhia o emolumento pela posição na lista, que muda em cada base nova, e esperava que faltassem linhas quando já estavam todas gravadas. Corrigido e repetido.

A operação corrida por cima dos 10.000 pagamentos do volume dá 55 de 57: o sistema recusa, como deve, novos pagamentos enquanto há um dia de caixa por fechar (os dados do volume têm dias abertos), e por isso a OBS-02 não chega ao recibo; a NOI-01 cai por arrasto, no mesmo separador. Não é falha: a operação corre-se em base nova.

**Ataques.** Cada ecrã é comparado, tabela a tabela, com uma entrada nova que lê tudo à maneira antiga: eliminar, transferir e voltar, mil fichas de uma vez, mudar a unidade ou o perfil de quem está ligado, desactivar, dois separadores, quatro cortes a meio, transacção lenta, alteração própria a caminho, trocar de pessoa no mesmo navegador, professor, delegado e coordenação, repor uma cópia. No ensaio ao acaso, 9.987 gravações, 718 leituras e 297 cortes: 36 comparações, 0 diferenças. Quem não tem perfil activo não lê nada por `mudancas_desde`, `ids_visiveis` e `tabelas_mudadas`.
Ficam fora da comparação o histórico de acessos, que cresce com cada entrada do próprio ensaio, e os modelos de mensagem locais de quem não lê essa tabela.

**LI-16, por corrigir (baixa, só apresentação).** Uma ficha que sai da unidade e volta fica no fim da cópia local. Entre linhas com a mesma data, as listas aparecem por outra ordem até a pessoa voltar a entrar: painel, estudantes, pagamentos, recibos, devedores, operação, MIDAS 2026 e relatórios. Não falta nem sobra nenhuma linha. `testes-ordem.mjs` entrega as linhas ao contrário e baralhadas: a conta de cada estudante, a dívida e os 16 relatórios dão o mesmo, com os dados do volume (507 estudantes) e com os da operação por cima (545).

**Consumo de um dia de trabalho** (`testes-consumo.mjs`): 1 entrada, 320 actualizações, 40 regressos à janela e 150 gravações. Mês de 22 dias, um computador.

| | Direcção, sem a 020 | Direcção, com | Secretaria, sem | Secretaria, com |
|---|---|---|---|---|
| Entrada, comprimida | 269 KB | 384 KB | 81 KB | 120 KB |
| Entrada, sem compressão | 5,70 MB | 6,30 MB | 1,85 MB | 2,05 MB |
| Actualização sem mudanças, sem compressão | 5,70 MB | 478 bytes | 1,85 MB | 155 bytes |
| Dia, comprimido | 96,9 MB | 0,46 MB | 29,1 MB | 0,20 MB |
| Mês, comprimido | 2,13 GB | 0,010 GB | 0,64 GB | 0,004 GB |
| Mês, sem compressão | 45,3 GB | 0,14 GB | 14,7 GB | 0,05 GB |

No fim do dia, o número de estudantes e de pagamentos no ecrã era igual ao da base.

**Limites desta medida:**
- A entrada fica cerca de 45% maior, comprimida, por causa das colunas de controlo. Com a 020, é ela que pesa: cada vez que se recarrega a página gasta-se outra entrada.
- «Sem a 020» mediu-se em algumas actualizações e multiplicou-se pelo dia; «com a 020» correu o dia inteiro, acelerado.
- Os dados fictícios repetem-se muito e comprimem melhor do que os reais. O valor verdadeiro fica entre as linhas comprimida e sem compressão.
- Não conta fotografias, documentos, cabeçalhos nem as cópias externas.
- O consumo verdadeiro só se confirma no painel do Supabase, depois de publicada.

## Versão proposta depois da v59: volta completa (2 Jan 2027, cdc6241)

Pedida pela Direcção às 11h59 (pontos 2 a 5). Código do PR 110 no commit cdc6241, com as migrações 020, 021 e 022; o a7800f0, final, só muda três rodapés, e nele repetiram-se o ano e as duas sessões. **Só na réplica**, com uma base nova por conjunto. Nada foi publicado, nada entrou na base oficial e nada correu pela internet.

| Conjunto | Resultado |
|---|---|
| Base de dados, com sessões reais (em cada base nova) | 136 a 138, sem falhas |
| Volume: 500 estudantes, 10.000 pagamentos, dívida de 47.115.000 Kz | 12 de 12 |
| Semana simulada, sete dias | 122 de 122, 0 Kz de diferença |
| Operação com vários perfis | 57 de 57 |
| Duas sessões | 36 de 36 |
| Interrupções, com corte de energia na base | 22 de 22, com a INT-3c repetida (1); INT-3d, nova, passa no 57fc703 |
| Estabilidade | 34 de 34 |
| Módulos | 27 de 27 |
| Navegação por perfil | 23 de 23 |
| Importação | 22 de 22 |
| Reposição de cópias | 7 de 7 |
| Erros humanos e falhas de internet | 17 de 17 |
| Preços e colocações na base | 12 de 12 |
| Devedores, sobre o volume | 18 de 18 |
| Bolsas e relatórios, sobre o volume | 15 de 15 |
| Fecho de caixa | 5 de 5 |
| Duas pessoas na mesma linha | 9 de 9 |
| Sem internet, sem espaço, relógio errado | 3, 2 e 5, sem falhas |
| Sessão, contas, saída, turmas | 7, 7, 6 e 5, sem falhas |
| Leitura incremental (020), com a LI-16 corrigida | 20 de 20 |
| Falhas do teste da Direcção, `testes-director-v59.mjs` | 32 de 32 |
| Pré-matrícula, da página ao CRM | 10 de 10 |
| Pagamento integral (021), por pedido directo | 19 de 19 |
| Despesas com o caixa fechado, indicações e stock (022) | 13 de 13 |
| Ano dos documentos, `testes-ano.mjs` | 6 de 6, no a7800f0 |
| `npm test` | 182 de 182 |

**O que os ensaios encontraram nesta volta.** Todas as falhas abaixo foram corrigidas e repetidas.

| Onde | Falha | Estado |
|---|---|---|
| PR 110 | Fechar a página a meio de eliminar perdia a cópia da reciclagem (EL-06) | Corrigida |
| PR 110 | Forma de pagamento só com espaços era aceite (FP-04) | Corrigida |
| PR 110 | Curso inactivo só com pagamentos não aparecia no filtro (CU-04) | Corrigida |
| PR 110 | Contacto vindo da página perdia o período ao guardar (PU-04) | Corrigida |
| Pré-matrícula | O contacto chegava ao CRM sem telefone e sem curso; corpo vazio dava erro 500; sem limite de tamanho nem de repetições | Corrigida |
| 021 | Forma fora da lista, mudança de linha e número 0 aceites; «Insc.» com 5.000 Kz entrava pela Secretaria | Corrigida |
| 022 | Data «02/01/2027» entrava num dia fechado | Corrigida |
| Base, também na v59 | A Secretaria mudava o bónus de indicação por pagar; o mesmo indicado entrava duas vezes | Corrigida |
| Base, também na v59 | A Secretaria alterava e eliminava movimentos de stock; a saída podia passar do que existe | Corrigida |
| Ecrã de entrada e `verificar.html` | O rodapé dizia «© 2026» | Corrigida no a7800f0 |
| Importação, também na v59 (pelo código) | Se a base deixa de responder enquanto se retira um lote, o segundo toque em Reverter diz «Lote revertido» com linhas ainda na base (INT-3d) | Corrigida no 57fc703 |

(1) Numa das corridas, 102 das 120 linhas de um lote retirado ficaram na base. Mais 26 repetições, 18 delas com o computador muito carregado, passaram todas. Cortando de propósito a resposta da base a meio, obtém-se o mesmo resultado: 102 linhas e o lote ainda «Importado». O ecrã avisa e guarda os pedidos, e as linhas saíram sozinhas ao fim de 67 segundos. O que interrompeu a base na primeira corrida não ficou apurado. Ao procurar a causa apareceu a INT-3d.

**INT-3d, corrigida no 57fc703.** Repetidas nele a INT-3c, a INT-3d e a importação (22 de 22): o segundo toque já não diz «Revertido» enquanto houver linhas na base. Antes da correcção: o primeiro aviso está certo: «Sem resposta da base para 102 linha(s)… carregue outra vez em Reverter para confirmar.» Quem obedece antes de a fila sair recebe «Lote revertido», e o lote fica marcado assim, com 102 linhas na base. Nada se perde se o navegador continuar aberto. Causa provável: o segundo toque só olha para as linhas que ainda estão no ecrã, e não conta as que esperam na fila.

**Numeração.**

| Cenário pedido | Conjunto | Resultado |
|---|---|---|
| Matrículas, talões e recibos; mudança de ano; anulações; simultâneas | `testes-numeracao.mjs` | 23 de 23 |
| 5.000 pagamentos, com outra unidade a registar pelo meio; 30 envios do mesmo | `testes-numeracao-volume.mjs` | 3 de 3 |
| Internet a falhar antes, durante e depois do pedido | `testes-numeracao-internet.mjs` | 8 de 8 |
| Pelos ecrãs | `testes-numeracao-ecras.mjs` | 8 de 8 |

O guião que tinha falhado era o dos ecrãs. Não fechava os dias de caixa em atraso e precisava de colocações feitas antes pelo conjunto dos módulos. A falha era do guião; o sistema recusou o que devia recusar.

**Pagamento integral pelos ecrãs (PA-01 a PA-10).** A Secretaria não grava 5.000 Kz de uma inscrição de 17.500 Kz, nem ao terceiro toque, nem sem internet. Só a Direcção autoriza, com motivo. A autorização serve uma vez e para um valor mínimo. Ficam gravados o motivo, quem autorizou, quem recebeu, o valor e o saldo, e o recibo mostra-os. Uma autorização retirada com o ecrã já aberto é recusada pela base.

**Ensaios antigos acertados.** Seis guiões pagavam em partes sem autorização, sem forma, ou com «Numerário», que já não está na lista. O sistema recusou-os, como a Direcção mandou. Mudaram os valores e as formas; nenhuma verificação foi retirada nem afrouxada.

**Limites a declarar.**
- Nada desta versão correu ainda pela internet. O critério do nível 5 pede essa passagem.
- Artigo da tabela com preço 0 («Outros») entra com qualquer valor. Uma parte da inscrição pode ser registada assim; quem confirma recebe um aviso.
- A base só recusa uma forma fora da lista quando a lista está configurada. Na oficial está.
- A Direcção, por pedido directo marcado como importado, passa as regras de preço. É assim que entra o histórico.
- A pré-matrícula aceita três pedidos por telefone em 24 horas. Não há limite geral de pedidos.
- Na base oficial está instalada a versão antiga da `lead-submit` (a 7, de Junho de 2026). Com ela, a pré-matrícula grava, mas chega sem telefone e sem curso.
- O Financeiro não foi ensaiado por mim nas despesas; a bateria da Frente 03 cobre-o na base.
- Sem ensaio: telemóvel físico, conversa verdadeira no WhatsApp, ficheiros verdadeiros de estudantes.

### Níveis, função a função

Regra da Direcção de 1 de Janeiro: uma função com falha nova sai do nível 5 até ser corrigida e repetida. O nível 5 pede réplica **e** internet.

- **v59 publicada: 29 de 44 no nível 5, 15 no 4.** Descem nove: 1, 2, 4, 6, 16, 20, 21, 24 e 30.
- **Versão nova (cdc6241): 38 passam na réplica. Nenhuma se declara no nível 5** antes da passagem pela internet, porque a 020 mudou a leitura de todos os ecrãs.

| N.º | Função | v59 publicada | Motivo na v59 | Versão nova, na réplica |
|---|---|---|---|---|
| 1 | Matrículas e fichas | 4 | N-86, N-87 | FP, PA, NAV, semana |
| 2 | Estudantes: pesquisa, ficha, histórico | 4 | N-88 | EL-01 a EL-09, estabilidade |
| 3 | Cursos | 4 | Preços dos cursos curtos; deixou de contar a 2 Jan, 11h43 | CU-01 a CU-04; sobe se passar pela internet |
| 4 | Registo de pagamentos | 4 | N-86, N-87 | FP, PA, INT, preços |
| 5 | Confirmação pela Direcção | 5 |  | operação, semana, interrupções |
| 6 | Talão provisório e recibo definitivo | 4 | N-93: dizia o ano anterior | ANO-01, ANO-02, numeração, PA-08 |
| 7 | Anulação com motivo | 5 |  | operação, PB-08, INT-16, SIM-09 |
| 8 | Recusa de pagamentos repetidos | 5 |  | PB-03, INT-15, interrupções |
| 9 | Fecho de caixa por unidade | 5 |  | fecho, semana, DF-08 |
| 10 | Tabela de preços, bolsas e descontos | 5 |  | preços, bolsas |
| 11 | Permissões por perfil e por unidade | 5 |  | base, navegação, contas |
| 12 | Entrada da equipa e gestão de contas | 5 |  | contas, sessão, relógio |
| 13 | Entrada do estudante com número e senha | 5 |  | base, navegação |
| 14 | Passagem de módulo | 5 |  | módulos, estabilidade |
| 15 | Transferência entre unidades | 5 |  | operação, leitura incremental |
| 16 | Listas em PDF, Word e Excel, e resumo semanal | 4 | N-93: diziam o ano anterior | ANO-04, relatórios, operação |
| 17 | Turmas e delegado | 5 |  | turmas, duas sessões |
| 18 | Notas e publicação | 5 |  | duas sessões, módulos |
| 19 | Presenças de aula | 5 |  | duas sessões, módulos |
| 20 | Programa de indicação | 4 | Bónus alterável; indicado repetido | IN-01 a IN-03 |
| 21 | Inventário | 4 | Movimentos apagáveis; saída acima do stock | ST-01, ST-02, semana |
| 22 | Conta do estudante com os oito valores | 5 |  | operação, relógio, volume |
| 23 | Devedores e dívida vencida | 5 |  | devedores, volume |
| 24 | Devoluções e despesas | 4 | N-94 | DF-01 a DF-08, semana |
| 25 | Reimpressão numerada e comprovativos | 5 |  | operação, numeração pelos ecrãs |
| 26 | Portal do estudante (consulta) | 5 |  | navegação, operação |
| 27 | Estágios e escalas | 5 |  | PB-09 a PB-12, módulos |
| 28 | Aulas práticas mês a mês | 4 | Meses de práticas por decidir | módulos; fica no 4 |
| 29 | Suspensão automática aos dois meses | 5 |  | operação, semana |
| 30 | Documentos e avisos | 4 | N-93: diziam o ano anterior | ANO-03, ANO-04, operação |
| 31 | Importação de estudantes e pagamentos | 4 | Ficheiro verdadeiro por ler | importação; fica no 4 |
| 32 | Cópia interna e reposição | 5 |  | reposição |
| 33 | Fim de sessão aos 15 minutos e histórico de acessos | 5 |  | sessão, saída |
| 34 | Relatórios financeiros por período | 5 |  | relatórios, volume |
| 35 | Alertas para a Direcção | 5 |  | operação |
| 36 | Contactos e mensagens WhatsApp (CRM) | 4 | N-92 e WhatsApp verdadeiro | PRE-01 a PRE-10, PU-04; fica no 4 |
| 37 | Cópia externa cifrada | 4 | O horário automático não correu | não repetida; fica no 4 |
| 38 | Numeração anual por documento | 5 |  | numeração, os quatro conjuntos |
| 39 | Importação das outras oito categorias | 4 | Ficheiros verdadeiros por ler | importação; fica no 4 |
| 40 | Professores e funcionários | 5 |  | operação |
| 41 | Horários | 5 |  | turmas, operação |
| 42 | Calendário académico | 5 |  | operação |
| 43 | Disciplinas (cadastro próprio) | 5 |  | operação, estabilidade |
| 44 | Identidade visual com o logótipo original | 5 |  | PU-01, navegação |

## Nível 5: proposta para a v59 (ddc895d)

Mesmo critério: passou pela internet com os perfis reais e também na réplica. **38 de 44**, se a Frente 01 aceitar. Substitui a proposta do f69d4f0, abaixo. Na v58 publicada continuam 17.

| N.º | Estava de fora por | Prova na réplica e pela internet |
|---|---|---|
| 4 | N-52d | `testes-precos-base.mjs`, 12 de 12 |
| 10 | N-52d | `testes-precos-base.mjs`, 12 de 12 |
| 12 | N-83 | `testes-relogio.mjs`, REL-01 a REL-04 |
| 22 | N-84 | `testes-relogio.mjs`, REL-05 |
| 23 | N-81 | `testes-devedores.mjs`, 18 de 18 |
| 27 | N-57b | `testes-precos-base.mjs` e operação, 57 de 57 |

A 9 (fecho) tem agora a semana completa pela internet e `testes-fecho.mjs`. Continuam no nível 4, pelos motivos já escritos: 3, 28, 31, 36, 37 e 39.

## Nível 5: proposta para a v59 (f69d4f0)

O critério é o mesmo. Só conta o que passou pela internet com os perfis reais e também na réplica. **34 de 44**, se a Frente 01 aceitar. Na v58, a publicada, continuam **17 de 44**, porque as correcções só existem na v59.

- **Mantêm-se, 17:** 5, 6, 7, 8, 15, 16, 20, 21, 24, 25, 30, 33, 35, 38, 40, 42 e 44.
- **Ficam de fora, 4:** a 23 (N-81), a 4 e a 10 (N-52d) e a 27 (N-57b).
- **Nível 4, 6:** 3, 28, 31, 36, 37 e 39, pelos motivos já escritos acima.
- **Voltam, 17:**

| N.º | Função | Provas que passaram pela internet no f69d4f0 | Por ensaiar |
|---|---|---|---|
| 1 | Matrículas e fichas | NAV-01, N-53, N-54, N-55 | |
| 2 | Estudantes: pesquisa, ficha, histórico | N-48, NAV-06 a NAV-08, NAV-12 | |
| 9 | Fecho de caixa por unidade | N-51, NAV-00 | Semana completa pela internet |
| 11 | Permissões por perfil e por unidade | N-50, NAV-07, CTA-02, CTA-03, CTA-06 | |
| 12 | Entrada da equipa e gestão de contas | N-59, CTA-01 a CTA-07 | |
| 13 | Entrada do estudante com número e senha | NAV-09, NAV-10, portal 13 de 13 | Telemóvel físico |
| 14 | Passagem de módulo | N-48, MOD-01, MOD-02 | |
| 17 | Turmas e delegado | N-48, TUR-01 a TUR-05, DEL-01 a DEL-03 | |
| 18 | Notas e publicação | NOT-01 a NOT-04, N-67, N-68, N-70a, N-71, N-76 | |
| 19 | Presenças de aula | PRS-01, PRS-02, N-66, N-67a, N-70b a N-70d, N-75 | |
| 22 | Conta do estudante com os oito valores | N-48, CON-01 a CON-07 | |
| 26 | Portal do estudante (consulta) | NAV-10B, CON-03, CON-04 | Telemóvel físico |
| 29 | Suspensão automática aos dois meses | SUS-01 a SUS-06 | |
| 32 | Cópia interna e reposição | REP-01 e a reposição de 13.052 linhas | Interrupção a meio só na réplica |
| 34 | Relatórios financeiros por período | REL, N-78, totais iguais à base | 10.000 pagamentos só na réplica |
| 41 | Horários | N-48, OPE-03, OPE-04 | |
| 43 | Disciplinas | N-48, OPE-02 | |
