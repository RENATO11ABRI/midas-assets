# Testes da Fase 6 (Frente 02)

Versão testada: **integração v41**, commit `85213ce`, com as migrações 006, 007, 008 e 009 por esta ordem. Lista completa: `EVIDENCIAS.md`.

| Conjunto | Resultado |
|---|---|
| Base de dados, com sessões reais de cada perfil | 138 de 138 |
| Percurso no navegador (computadores separados e telemóvel de 375 px) | 23 de 23 |
| Erros humanos, falha de internet, módulo, folha A4, preços e reconciliação | 17 de 17 |
| Notas, presenças, estágios, práticas, conta do estudante, inventário, indicação, importação e reposição | 23 de 27 |
| Automáticos (`node --test`) | 138 de 138 |
| Migrações: aplicar, reverter e reaplicar 006 a 009 | Passa (corrido na v37; os ficheiros não mudaram até à v41) |
| Cópia externa (`supabase/copia-externa`), base local PostgreSQL 17 | Copiada, cifrada, ensaiada e reposta num projecto Supabase local novo: 19 tabelas e 361 linhas iguais à origem |

Corrigidas pela Frente 01 e confirmadas na v41: **NAV-10B** (recibos no portal), **ERR-01** (coordenador) e **OBS-01** (o ano do número vem da data).

**Correcções da Frente 03 (`bab5dbe`, ainda fora da versão comum), sobre a v41:** base 138/138, navegador 23/23, erros 17/17, automáticos 139/139,
módulos 25/27. CON-06 e CON-07 corrigidas; a parte da base da CON-04 também.

**Migração 010, numeração anual (`51afa24`):** nível 4 na base de dados. Com sessões reais, 20 de 20 (NUM-01 a 20): 60 pagamentos ao mesmo tempo em
três unidades, 30 confirmações ao mesmo tempo, anulações, reimpressão e passagem de ano, sem repetidos nem buracos. O teste SQL passa 56 de 56 em
PostgreSQL 17, e aplicar, reverter e reaplicar dá a mesma estrutura. Os testes SQL das 006 a 009 continuam a passar com a 010.
**Não se aplica sem os ecrãs:** o programa actual ainda pede o número ao contador antigo, que a 010 recusa de propósito.

**`midas-staging`, pela internet:** 13 de 13 (INT-01 a 13), com a v41 e as migrações 001 a 009.

## Falhas em aberto

| ID | Falha | Gravidade | Responsável | Proposta |
|---|---|---|---|---|
| CON-04 | O cartão de entrada do portal não soma a dívida anterior nem a inscrição: mostra 250 Kz e a Secretaria 20.250 Kz. Os dados já chegam ao portal | P1 | Frente 01 | Em `js/portal-modelo.js`, `total` passa a ser `o.conta.vencida` quando há conta |
| REP-01 | Repor uma cópia devolve os dados, mas avisa sempre «Reposição incompleta»: a base recusa, e bem, regravar o histórico de acessos e os pagamentos já anulados, mesmo iguais | P2 | Frente 01 | Não reenviar registos `acesso` nem linhas iguais às que a base já tem |
| DES-02 | Em 1280 px, os botões de cada linha em Estudantes e em Situação ficam cortados à direita ou empilhados, e cada estudante ocupa meio ecrã | P3 | Frente 01 | Um só botão «Acções» por linha |

## Leitura por módulo

Nível 4 exige integração, persistência, funcionamento e permissões provados entre sessões. A última coluna diz o que **não** foi testado por esta frente.

| Módulo | Nível que a Frente 02 confirma | Evidência | Falta |
|---|---|---|---|
| Segurança e permissões | 4 | ENT, SEC, DIR, ACA, EST, POR, PRC | — |
| Base de dados (006–009) | 4 em réplica | SQL, aplicar/reverter/reaplicar | Aplicação na base oficial, com autorização |
| Autenticação | 4 | ENT, POR, NAV-09, NAV-10 | Registo livre ainda ligado no painel oficial |
| Matrículas | 4 | NAV-01, NAV-08, NAV-12, HUM-04 | — |
| Conta do estudante (oito valores) | 3 | CON-01, 02, 03 e 05: 242.500 Kz e 0 Kz de diferença nos cursos de 18 meses | CON-04; integrar `bab5dbe` |
| Pagamentos, recibos, confirmação e anulação | 4 | NAV-02 a 06, HUM, RED-01, REC | Ecrãs da numeração anual (010) |
| Fecho de caixa por unidade | 4 | FEC-01 a 09, CXA-01, NAV-00, REC-01 | — |
| Tabela de preços, bolsas e descontos | 4 | PRC-01 a 22, PRE-01, PRE-02 | Cálculo das 18 mensalidades no ecrã: só nos automáticos |
| Passagem de módulo | 4 | MOD-01, MOD-02 | — |
| Transferência entre unidades | 4 | TRF, NAV-11 | — |
| Relatórios e exportação | 4 para listas e resumo semanal | NAV-13, NAV-14 | Relatórios antigos |
| Portal do estudante | 3 | NAV-10, NAV-10B, NOT-03, NOT-04, CON-03 | CON-04 |
| Professores e delegado | 4 | TUR-01, NOT-01, NOT-02, PRS-01, PRS-02 | — |
| Estágios e práticas | 3 | EST-01 a 05, PRA-01 | Práticas mês a mês |
| Assiduidade | 4 | EST-04, PRS-01, PRS-02 | — |
| Programa de indicação | 4 | IND-01, IND-02 | — |
| Inventário | 4 | INV-01 a 03 | — |
| Importação Excel | 3 | IMP, IMP-01, IMP-02 | Só os estudantes foram testados em .xlsx; faltam nove categorias |
| Cópias de segurança | 3 | Reposição num projecto novo | REP-01; cópia fora do Supabase por ligar |
| Design institucional | 2 | TEL (cabe no telemóvel) | Revisão visual com o logótipo original |
