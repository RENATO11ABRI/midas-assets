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

## Falhas em aberto

| ID | Falha | Gravidade | Responsável | Proposta |
|---|---|---|---|---|
| CON-06 | Curso de pagamento único por pagar (60.000 Kz no ensaio): a conta do estudante diz 60.000 Kz vencidos e a lista Devedores diz 0 Kz. O catálogo oficial tem 7 cursos deste tipo | P1 | Frentes 01 e 03 | Uma só função para a dívida vencida em todos os ecrãs; a Direcção não tem de decidir nada |
| CON-04 | Dívida anterior (saldo inicial) de 20.000 Kz: a Secretaria vê 20.250 Kz e o portal do estudante 250 Kz | P1 | Frente 03 | `portal_dados`, na 006, não envia os registos `saldo_inicial` nem `devolucao`. A 006 ainda não está na base oficial |
| CON-07 | Curso de 6 meses com mensalidade: a Situação soma multas (42.000 Kz) e a conta e os Devedores não (40.000 Kz) | P1 | Frentes 01 e 03 | A mesma função da CON-06 |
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
| Conta do estudante (oito valores) | 3 | CON-01, 02, 03 e 05: 242.500 Kz e 0 Kz de diferença nos cursos de 18 meses | CON-04, CON-06, CON-07 |
| Pagamentos, recibos, confirmação e anulação | 4 | NAV-02 a 06, HUM, RED-01, REC | Numeração anual independente por documento |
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
