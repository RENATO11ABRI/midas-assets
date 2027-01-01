# Regras de cobrança da mensalidade

Decisões do Director: `docs/decisoes-estagios-portal.md`. Cálculo: `js/cobranca.js` e `js/precos.js`.

- 18 mensalidades seguidas, incluindo pausas e estágio. A primeira vence no dia 10 do mês seguinte ao início das aulas.
- Só se paga a mensalidade inteira; podem pagar-se meses adiantados, sem desconto.
- Multa a seguir ao dia 10, ou ao primeiro dia útil seguinte.

Mensalidade oficial: 12.500 Kz fixos (ordem do Director, 1 Jan 2027). As regras abaixo existem para quando a Direcção quiser mudar.

## Tabela de preços (Finanças › Preços)
- Uma regra aplica-se a um curso e, se for preciso, a um módulo, uma geração ou uma unidade. Uma excepção aplica-se a um estudante e exige motivo.
- Ganha a mais específica: excepção, módulo, geração, unidade, curso. Sem regra, vale a mensalidade base do curso.
- Uma regra nasce «Por confirmar» e só conta depois de confirmada pelo Director ou pela Directora Administrativa.
- O preço de um mês é o que está em vigor no dia em que esse mês vence.
- Um pagamento vale pelo preço conhecido no dia em que foi feito: subir o preço não reabre meses já pagos.
- Uma regra confirmada não se altera nem se apaga. Revoga-se, com motivo e de hoje em diante, e cria-se outra. É esse o histórico.
- Os preços por módulo exigem «Meses por módulo». O valor não está decidido, por isso vem vazio.
- Nas entradas até Setembro de 2026, sem geração na ficha, a geração é o ano de entrada (Midas25, Midas26). Depois disso, indica-se na turma.

## Os outros artigos: inscrição, estágios, uniforme, fascículo, aula prática, módulo e exames
- Cada artigo tem um preço base, que a Direcção muda no ecrã. Fica registado o valor antigo, o novo, quem mudou e quando.
- Aceitam as mesmas regras por curso, módulo, geração e unidade. O curso é opcional: vazio vale para todos.
- O preço da tabela ganha ao valor antigo que esteja na lista de emolumentos.
- Quem já começou a pagar a inscrição ou um estágio fica com o preço do dia em que pagou.

## Bolsas, descontos e isenções
- São sempre de um estudante e de um artigo, com tipo, motivo e datas. Dá-se uma percentagem (100 = isento) ou um valor a pagar, nunca os dois.
- Não acumulam com os 15% do delegado de turma: a condição individual substitui o desconto.
- Só contam depois de confirmados pela Direcção.

## Conta do estudante
Uma só conta, `D.contaCorrente(est)`, serve a ficha, o extracto e o portal. O cálculo está em `js/cobranca.js`.

| Valor | Campo | O que é |
|---|---|---|
| Valor base da formação | `base` | Inscrição e 18 mensalidades, antes de bolsas e descontos: 242.500 Kz |
| Emolumentos adicionais | `emolumentosAdicionais` | Estágios, uniforme, fascículo e outros já lançados |
| Valores pagos | `pagos` | Só os confirmados |
| Descontos autorizados | `descontos` | Inclui isenções e o desconto da ficha |
| Bolsas atribuídas | `bolsas` | Regras do tipo «Bolsa» |
| Dívida vencida | `vencida` | O que já se pode cobrar: meses fora do prazo, multas, faltas, inscrição e dívida anterior |
| Prestações futuras | `futuras` | Mensalidades cujo prazo ainda não passou. Não são dívida vencida |
| Saldo contratual | `saldo` | `vencida + futuras + aConfirmar` |

Mostram-se só quando não são zero: `multas`, `faltas`, `saldoAnterior`, `aConfirmar` (entregue, à espera da Direcção), `porImputar` (pago a mais), `devolucoes` e `naoGerado` (matrícula trancada).
`certo` diz se a conta fecha com diferença de 0 Kz. Se for falso, a conta tem de ser conferida: normalmente é uma devolução de um mês que ainda aparece como pago.
As faltas no estágio (250 Kz cada) passaram a contar na dívida do estudante também na secretaria; antes só apareciam no portal.

## Limites conhecidos
- Se um estudante mudar de unidade ou de geração, os meses por pagar passam ao preço novo, incluindo os vencidos. Só importa se houver preços por unidade ou geração; resolve-se com o histórico de transferências.
- A migração `008_tabela_de_precos.sql` não está aplicada. Até lá, a base ainda não impede a alteração de um preço confirmado.

## Fecho de caixa por unidade
- Cada unidade fecha o seu dia. Fechar o Zango 2 não fecha nem bloqueia Viana e Cazenga.
- «Todas as unidades» fecha o dia inteiro e não pode juntar-se a um fecho de unidade do mesmo dia.
- A base recusa o fecho com pagamentos por confirmar ou com diferença de 1 Kz que seja (`009_fecho_por_unidade.sql`, por aplicar).

## Cursos fora dos 18 meses
**Decisão da Direcção (1 Jan 2027, 15h00):** a multa de 2.000 Kz aplica-se só nos cursos de 18 meses. Nos cursos de 6 meses, a mensalidade em atraso fica em dívida, sem multa e sem bloqueio.
A conta, os Devedores e a Situação dão a mesma dívida nesses cursos:
- pagamento único sem linhas: deve-se desde a matrícula;
- com mensalidade: cada mês vence na sua data, sem multa;
- só com inscrição e sem data de vencimento: o que falta aparece em prestações futuras. O prazo está por decidir pela Direcção.
