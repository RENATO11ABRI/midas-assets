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

## Repetição dos testes a 2 de Janeiro de 2027 e o guião que falhava

Pedido da Direcção das 11h59, ponto 4. Base de testes local, com 001 a 019 e a 021. Nenhum documento oficial foi emitido.

**O guião que falha em vários passos é, com toda a probabilidade, o `testes-numeracao-ecras.mjs`:** reproduziu 5 falhas em 8 passos na v59. O relatório do teste do Director não diz o nome do ficheiro. As causas estavam nos guiões, não na numeração:

| Guião | Falhava | Causa | Correcção |
|---|---|---|---|
| `testes-numeracao-ecras.mjs` | NUE-01 a NUE-05 | Viana tinha dias anteriores por fechar, deixados por outro guião, e o ecrã recusa registos nesse caso (regra do caixa). Os passos seguintes dependem do primeiro. | Fecha esses dias antes de começar. |
| | NUE-02 a NUE-04, depois disso | Pagava 17.500 Kz no segundo artigo da lista, qualquer que fosse. Desde a 018, a base recusa um valor diferente do preço. | Escolhe a Inscrição. |
| `testes-numeracao.mjs` | NUM-16 e NUM-17, só à segunda vez na mesma base | Contava que o ano seguinte ainda não tivesse documentos. | Usa o primeiro ano sem documentos. |
| `testes-numeracao-volume.mjs` | VOL-01 e VOL-02 | 5.000 pagamentos do mesmo estudante, em dez envios ao mesmo tempo, passam os 8 segundos da base desde a 018. | 500 estudantes e envios seguidos de 500, como faz a importação. |

**Resultado depois das correcções: 34 verificações, 0 falhas** (23 + 8 + 3). O `testes-numeracao.mjs` passou também à segunda vez.

- **Simultâneas:** 60 pagamentos e 40 matrículas em três unidades, 30 confirmações por duas pessoas: números seguidos, sem repetidos.
- **Mudança de ano:** cada série recomeça em 000001; um talão antigo confirmado no ano novo recebe recibo do ano novo e conserva o talão.
- **Anulações:** o número anulado fica no documento e não volta a ser usado.
- **Internet cortada (NUM-22 e NUM-23):** 20 pagamentos e 20 matrículas cortados a meio e reenviados ficam uma só vez, sem números saltados; o mesmo na confirmação e na anulação.
- **Volume:** 5.000 pagamentos seguidos; o envio de 500 mais demorado levou 1,6 s. Um só pedido com 5.000 passa o limite de tempo: a base desfaz tudo e não gasta números.

## Pré-matrícula do princípio ao fim

`supabase/staging/local/testes-pre-matricula.mjs`, na base local. Com a página e a função do PR 110: 8 de 8. Com as da v59 publicada, a pré-matrícula grava e aparece à equipa, mas a função aceita telefones com letras ou com 7 algarismos e nomes sem limite. Por ensaiar: a função que está na base oficial, porque isso gravaria um candidato fictício.

Limites lidos no código, não ensaiados: a função não limita o número de pedidos por pessoa, nem o tamanho de WhatsApp, curso, período e unidade; se a internet cair depois de o pedido chegar e o candidato repetir, ficam dois registos.
