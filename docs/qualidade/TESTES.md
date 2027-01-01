# Testes da Fase 6 (Frente 02)

Versão testada: **integração v38**, commit `66d2091`, com as migrações 006, 007, 008 e 009 por esta ordem. Lista completa: `EVIDENCIAS.md`.

| Conjunto | Resultado |
|---|---|
| Base de dados, com sessões reais de cada perfil | 138 de 138 |
| Percurso no navegador (computadores separados e telemóvel de 375 px) | 21 de 23 |
| Erros humanos, falha de internet, módulo, folha A4, preços e reconciliação | 17 de 17 |
| Automáticos (`node --test`) | 127 de 127 |
| Migrações: aplicar, reverter e reaplicar 006 a 009 | Passa (corrido na v37; as migrações não mudaram na v38) |

A reaplicação deixa a base igual à primeira aplicação. A reversão repõe as funções e as regras anteriores à 006; ficam, de propósito,
as tabelas e colunas novas vazias da 007, para não apagar dados.

## Falhas em aberto

| ID | Falha | Gravidade | Responsável | Proposta |
|---|---|---|---|---|
| NAV-10B | No portal, «Pagamentos» só mostra mensalidades. O estudante paga a inscrição e não a vê; o quadro «Mensalidades» aparece vazio antes da primeira | P1 | Frente 01 | Lista de todos os pagamentos com recibo, data e estado. `portal_dados` já os envia |
| ERR-01 | Ao Coordenador Pedagógico, o programa tenta gravar as mensagens-modelo e a base recusa. Não se perde nada, mas fica um erro | P2 | Frente 01 | Em `podeEscrever` (`js/supabase-data.js`), tirar `coordenador` de `leads` e `mensagens` |
| OBS-01 | Em Janeiro de 2027 os recibos e matrículas saem como `REC-2026-…` e `MIDAS-2026-…`: o ano vem de uma configuração, não da data | P1 | Frente 01; a Direcção decide se a numeração recomeça em cada ano | Confirmar o ano antes do primeiro recibo verdadeiro |

## Leitura por módulo

Nível 4 exige integração, persistência, funcionamento e permissões provados entre sessões. A última coluna diz o que **não** foi testado por esta frente.

| Módulo | Nível que a Frente 02 confirma | Evidência | Falta |
|---|---|---|---|
| Segurança e permissões | 4 | ENT, SEC, DIR, ACA, EST, POR, PRC | — |
| Base de dados (006–009) | 4 em réplica | SQL, aplicar/reverter/reaplicar | Aplicação na base oficial, com autorização |
| Autenticação | 4 | ENT, POR, NAV-09, NAV-10 | Registo livre ainda ligado no painel oficial |
| Matrículas | 4 | NAV-01, NAV-08, NAV-12, HUM-04 | — |
| Pagamentos, recibos, confirmação e anulação | 4 | NAV-02 a 06, HUM, RED-01, REC | Numeração de 2027 (OBS-01) |
| Fecho de caixa por unidade | 4 | FEC-01 a 09, CXA-01, NAV-00, REC-01 | — |
| Tabela de preços, bolsas e descontos | 4 | PRC-01 a 22, PRE-01, PRE-02 | Cálculo das 18 mensalidades no ecrã: só nos automáticos |
| Passagem de módulo | 4 | MOD-01, MOD-02 | — |
| Transferência entre unidades | 4 | TRF, NAV-11 | — |
| Relatórios e exportação | 4 para listas e resumo semanal | NAV-13, NAV-14 | Relatórios antigos |
| Portal do estudante | 3 | NAV-10 | NAV-10B |
| Professores e delegado | 3 | TUR-01, TEL | Lançar notas e presenças no ecrã, com a base |
| Estágios e práticas | 3 | TEL | Colocação e práticas mês a mês no ecrã |
| Assiduidade | 3 | — | Não testada no navegador por esta frente |
| Programa de indicação | 3 | — | Não testado por esta frente |
| Inventário | 2 | — | Não testado por esta frente |
| Importação Excel | 3 | IMP (permissões) | Ficheiros reais das dez categorias |
| Cópias de segurança | 3 | — | Reposição completa e cópia fora do Supabase |
| Design institucional | 2 | TEL (cabe no telemóvel) | Revisão visual com o logótipo original |
