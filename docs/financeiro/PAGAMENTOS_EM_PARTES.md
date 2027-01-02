# Pagamentos em partes: regra e dados

Directiva do Director de 2 Jan 2027, 11h59. Ecrã: Frente 01. Base: Frente 03. Por publicar.

**Regra.** Um artigo com preço paga-se inteiro. Em partes, só com autorização da Direcção (`admin` ou `directora`). O Financeiro e a Secretaria não autorizam. A mensalidade continua a pagar-se só inteira. Todo o pagamento novo leva forma de pagamento. Um pagamento que completa o que falta não precisa de autorização. Histórico importado e cópias repostas pela Direcção ficam como estavam.

**Autorização prévia**, quando é a Secretaria a receber. Registo novo, `tipo: "autorizacao_parcial"`. `pode_escrever_registo` já reserva à Direcção os tipos que não nomeia.

| Campo | |
|---|---|
| `estudanteId` | Obrigatório |
| `artigo` | Como em `aa_artigo` («Inscrição», «Preliminar»…); «Multa», «Falta» ou o nome do emolumento nos outros |
| `valor` | Mínimo que a Secretaria pode receber |
| `motivo` | Obrigatório |
| `autorizadoPor`, `data` | Quem e quando |
| `ate` | Opcional, último dia em que vale |
| `activa` | `false` = retirada |

Serve para **um** pagamento não anulado.

**No pagamento.** Um artigo em partes por pagamento. O ecrã envia:

- `parcialMotivo` (5 letras ou mais), quando é a Direcção a receber;
- `autorizacaoParcialId`, quando é a Secretaria.

A migração 021 confere e escreve ela própria `parcial`: `artigo`, `motivo`, `autorizadoPor`, `autorizadoEm`, `registadoPor`, `valorRecebido`, `saldoPendente`. O que o ecrã mandar em `parcial` é ignorado. Se o pagamento for anulado, a autorização volta a servir.
