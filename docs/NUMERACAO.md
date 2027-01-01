# Numeração dos documentos

Ordem da Direcção de 1 Jan 2027. Migração `010_numeracao_anual.sql` (MIDAS-BD-005). **Por aplicar na base oficial**: só na janela de publicação da v55, porque o site publicado ainda usa `proximo_contador`.

| Documento | Modelo | Campo | Quando recebe o número |
|---|---|---|---|
| Estudante | MIDAS-2027-000001 | `estudantes.matricula` | Uma vez, ao criar a ficha. Nunca muda |
| Matrícula | MAT-2027-000001 | `estudantes.numMatricula` | Ao criar a ficha |
| Talão provisório | TAL-2027-000001 | `pagamentos.talao` | Ao registar um pagamento por confirmar |
| Recibo | REC-2027-000001 | `pagamentos.recibo` | Quando a Direcção confirma o pagamento |
| Declaração | DEC-2027-000001 | `registos.numero` | Ao registar a declaração |
| Fecho de caixa | CX-2027-000001 | `fechos.numero` | Ao fechar o dia de uma unidade |
| Processo de estágio | EST-2027-000001 | `registos.numero`, `estagios.numero` | Ao colocar o estudante |

## Regras que a base garante
- Uma contagem por documento e por ano, comum a todas as unidades. Recomeça em 000001 no primeiro documento do ano.
- O ano é o da emissão, na hora de Luanda. Um talão de Dezembro confirmado em Janeiro dá um recibo do ano novo.
- O número é dado na mesma operação que grava o documento. Se a gravação falha, o número não se gasta.
- Um número emitido não muda, nem pela Direcção. O de um documento anulado ou apagado não volta a sair.
- Um talão anulado antes da confirmação nunca chega a recibo.
- A reimpressão usa o número guardado e é contada à parte (migração 007).
- Documentos antigos ficam como estão. A contagem começa acima do maior número já existente em cada ano.
- Só a Direcção repõe documentos com número próprio (importação e cópias). A Secretaria importa estudantes com o número de anos anteriores.

## Para quem escreve ecrãs
Grave o documento sem número e leia a linha de volta (`.select("dados").single()`). Sem resposta da base não há número.
A contagem lê-se em `numeracao` (`serie`, `ano`, `valor`). `proximo_contador` passa a recusar, para que uma página antiga não emita números da contagem velha.

## Por decidir
- **Responsável contabilístico**, antes da produção: modelo e série dos recibos, tratamento dos anulados, e se é exigido programa de facturação certificado. Não está verificado que estes recibos servem como documento fiscal.
- **Direcção**: se a renovação anual da matrícula recebe um MAT novo. Hoje cada estudante tem um só.

## Ensaiado (réplica PostgreSQL 16, dados fictícios, 1 Jan 2027)
- 56 verificações em `supabase/testes/010_numeracao_anual.teste.sql`, incluindo a passagem de 2026 para 2027. As das 006 a 009 continuam a passar com a 010.
- 20 postos ao mesmo tempo: 1.000 registos, cerca de um quinto cancelado a meio, 805 talões seguidos de 1 a 805; 600 confirmações, 600 recibos seguidos. Nenhum repetido, nenhum buraco.
- Aplicar, reverter e voltar a aplicar. A reversão recusa enquanto houver talões por confirmar.
- Numa base com 800 estudantes e 3.000 pagamentos, a aplicação não mudou nenhum documento.
- A cópia externa inclui a contagem e repõe-na igual.
- Validado pela Frente 02 com sessões reais em PostgreSQL 17: 20 de 20 (`supabase/staging/local/testes-numeracao.mjs`). Faltam os ecrãs (Frente 01).
