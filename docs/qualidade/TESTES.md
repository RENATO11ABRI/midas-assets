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
| `midas-staging`, pela internet, com as migrações 001 a 009 | v55 | 13 de 13 |
| Migração 011: aplicar, reverter e reaplicar; teste SQL dos acessos | ficheiro de `6884a37` | Estrutura igual no fim; teste SQL sem falhas |
| Migração 010: aplicar, reverter e reaplicar em PostgreSQL 17 | ficheiro de `919676c` | Estrutura igual no fim |
| `midas-staging`, pela internet, com as migrações 001 a 009 | v46 | 13 de 13 |
| Migração 010: aplicar, reverter e reaplicar em PostgreSQL 17 | ficheiro de `919676c` | Estrutura igual no fim |
| Cópia externa (`supabase/copia-externa`), base local PostgreSQL 17 | v41 | Reposta num projecto novo: 19 tabelas e 361 linhas iguais à origem |

O número de verificações da base varia entre 136 e 138: duas delas só existem quando, em duas decisões ao mesmo tempo sobre a mesma transferência, ganha a que aceita.

**Confirmadas como corrigidas:** NAV-10B, ERR-01 e OBS-01 (v41); CON-04, CON-06, CON-07, REP-01 e DES-02 (v45); REC-03, OBS-02, REV-01 (N-22), N-23, N-24, DEL-01 e DEL-02 (N-25), DOC-03 (N-26), N-28, N-29, N-31 e N-32 (v55).
A REV-01 falhava em 4 de 12 importações na v48; na v49 passaram 10 seguidas e na v55 voltou a passar.

**Migração 010 revista (um bloqueio por tabela):** 5.000 pagamentos num só envio, 10 envios de 500 com Viana a registar ao mesmo tempo, e o mesmo pagamento
enviado 30 vezes. Nenhum número repetido, nenhum buraco, e o pagamento repetido ficou uma só vez. A v55 funciona com e sem a 010.

**No `midas-staging`** a 010 e a 011 estão aplicadas desde 1 Jan 2027, 15h35, no editor do Supabase, com autorização do Director. Cada ficheiro foi conferido pelo sha256 antes de correr. Depois disso, 15 de 15 testes pela internet com a v55: a INT-05 prova os talões seguidos e a recusa do contador antigo; a INT-14 e a INT-15, novas, provam a 011 com contas verdadeiras. A função `verificar` já é a da v46.

**Sem internet**, um pagamento fica guardado sem número e recebe o da base quando a ligação volta, uma só vez (RED-01).

## Falhas em aberto

Nenhuma falha conhecida por esta frente na v55.

## Leitura por módulo

Nível 4 exige integração, persistência, funcionamento e permissões provados entre sessões. A última coluna diz o que **não** foi testado por esta frente.

| Módulo | Nível que a Frente 02 confirma | Evidência | Falta |
|---|---|---|---|
| Segurança e permissões | 4 | ENT, SEC, DIR, ACA, EST, POR, PRC | — |
| Base de dados (006–011) | 4 em réplica e no `midas-staging` | SQL, NUM, INT-05, INT-14, INT-15, NUE, VOL, DEL-03, aplicar/reverter/reaplicar | Aplicação na base oficial, com autorização; contabilista para a 010 |
| Autenticação | 4 | ENT, POR, NAV-09, NAV-10 | Registo livre ainda ligado no painel oficial |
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
| Cópias de segurança | 3 | Reposição num projecto novo; REP-01 corrigida | Cópia fora do Supabase por ligar (segredos do Director) |
| Design institucional | 3 | TEL, NOI-01 (contraste no modo noite), revisão visual de 16 ecrãs | Aprovação do Director |
