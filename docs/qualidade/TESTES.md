# Testes da Fase 6 (Frente 02)

Versão testada: **integração v47**, commit `ac59e1a`, com as migrações 006 a 010 por esta ordem. Lista completa: `EVIDENCIAS.md`.

| Conjunto | Versão | Resultado |
|---|---|---|
| Base de dados, com sessões reais de cada perfil | v47 | 138 de 138 |
| Percurso no navegador (computadores separados e telemóvel de 375 px) | v47 | 23 de 23 |
| Erros humanos, falha de internet, módulo, folha A4, preços e reconciliação | v45 | 17 de 17 |
| Notas, presenças, estágios, práticas, conta do estudante, inventário, indicação e reposição | v47 | 27 de 27 |
| Numeração anual, na base | v46 | 20 de 20 |
| Numeração anual, pelos ecrãs, nos sete documentos | v46 | 8 de 8 |
| Numeração anual, com muitos documentos e com reenvios | v46 | 3 de 3 |
| Importação das dez categorias, professores, disciplinas, horários, calendário e painel | v47 | 20 de 21 |
| Automáticos (`node --test`) | v46 | 142 de 142 |
| `midas-staging`, pela internet, com as migrações 001 a 009 | v46 | 13 de 13 |
| Migração 010: aplicar, reverter e reaplicar em PostgreSQL 17 | ficheiro de `919676c` | Estrutura igual no fim |
| Cópia externa (`supabase/copia-externa`), base local PostgreSQL 17 | v41 | Reposta num projecto novo: 19 tabelas e 361 linhas iguais à origem |

O número de verificações da base varia entre 136 e 138: duas delas só existem quando, em duas decisões ao mesmo tempo sobre a mesma transferência, ganha a que aceita.

**Confirmadas como corrigidas:** NAV-10B, ERR-01 e OBS-01 (v41); CON-04, CON-06, CON-07, REP-01 e DES-02 (v45).

**Migração 010 revista (um bloqueio por tabela):** 5.000 pagamentos num só envio, 10 envios de 500 com Viana a registar ao mesmo tempo, e o mesmo pagamento
enviado 30 vezes. Nenhum número repetido, nenhum buraco, e o pagamento repetido ficou uma só vez. A v46 funciona com e sem a 010.

**No `midas-staging`** a 010 está por aplicar: o Supabase pede uma confirmação ao Director, que expirou duas vezes. A função `verificar` já é a da v46.

**Sem internet**, um pagamento fica guardado sem número e recebe o da base quando a ligação volta, uma só vez (RED-01).

## Falhas em aberto

| ID | Falha | Gravidade | Responsável | Proposta |
|---|---|---|---|---|
| REC-03 | No painel, «Receita por mês» e «Receita por curso» somam dinheiro por confirmar. Com 119.500 Kz confirmados e 9.000 por confirmar, mostram 128.500; o «Total recebido» está certo | P1 | Frente 01 | Em `js/views.js`, linhas 48, 50 e 52, usar `confirmados` em vez de `db.pagamentos` |
| OBS-02 | Sem internet, o talão pode ser impresso com «Número por atribuir», e o aviso «Pagamento registado» aparece ao lado de «Sem resposta da base» | P3 | Frente 01 | Um só aviso, e imprimir só depois de haver número |

## Leitura por módulo

Nível 4 exige integração, persistência, funcionamento e permissões provados entre sessões. A última coluna diz o que **não** foi testado por esta frente.

| Módulo | Nível que a Frente 02 confirma | Evidência | Falta |
|---|---|---|---|
| Segurança e permissões | 4 | ENT, SEC, DIR, ACA, EST, POR, PRC | — |
| Base de dados (006–010) | 4 em réplica | SQL, NUM, NUE, VOL, aplicar/reverter/reaplicar | Aplicação na base oficial, com autorização; contabilista para a 010 |
| Autenticação | 4 | ENT, POR, NAV-09, NAV-10 | Registo livre ainda ligado no painel oficial |
| Matrículas | 4 | NAV-01, NAV-08, NAV-12, HUM-04 | — |
| Conta do estudante (oito valores) | 4 | CON-01 a 07: 242.500 Kz e 0 Kz de diferença; a mesma dívida no portal e na Secretaria | Multa nos cursos de 6 meses por decidir |
| Pagamentos, recibos, confirmação e anulação | 4 | NAV-02 a 06, HUM, RED-01, REC-01 e 02, NUE-02 a 04 | OBS-02 |
| Fecho de caixa por unidade | 4 | FEC-01 a 09, CXA-01, NAV-00, REC-01 | — |
| Tabela de preços, bolsas e descontos | 4 | PRC-01 a 22, PRE-01, PRE-02 | Cálculo das 18 mensalidades no ecrã: só nos automáticos |
| Passagem de módulo | 4 | MOD-01, MOD-02 | — |
| Transferência entre unidades | 4 | TRF, NAV-11 | — |
| Relatórios e exportação | 4 para listas e resumo semanal; 3 para o painel | NAV-13, NAV-14, REC-03 | REC-03; relatórios antigos por período |
| Portal do estudante | 4 | NAV-10, NAV-10B, NOT-03, NOT-04, CON-03, CON-04 | — |
| Professores e delegado | 4 | TUR-01, NOT-01, NOT-02, PRS-01, PRS-02 | — |
| Estágios e práticas | 3 | EST-01 a 05, PRA-01 | Práticas mês a mês |
| Assiduidade | 4 | EST-04, PRS-01, PRS-02 | — |
| Programa de indicação | 4 | IND-01, IND-02 | — |
| Inventário | 4 | INV-01 a 03 | — |
| Professores, disciplinas, horários e calendário | 4 | OPE-01 a 07, entre Direcção, Coordenador e duas Secretarias | — |
| Importação Excel | 4 | IMP-01, IMP-02, IMP-10 a 21: as dez categorias em .xlsx, com reversão | Ficheiros reais, só com autorização |
| Cópias de segurança | 3 | Reposição num projecto novo; REP-01 corrigida | Cópia fora do Supabase por ligar (segredos do Director) |
| Design institucional | 3 | TEL, e revisão visual de 16 ecrãs com o logótipo original | Aprovação do Director |
