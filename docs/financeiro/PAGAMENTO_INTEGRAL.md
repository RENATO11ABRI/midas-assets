# Pagamento integral e pagamento em partes (migração 021)

Ordem da Direcção de 2 de Janeiro de 2027, 11h59, ponto 3. **Estado: ensaiada na réplica. Por aplicar no `midas-staging` e na base oficial; a oficial exige autorização expressa da Direcção.**

## O que a base passa a garantir, mesmo num pedido directo

| Regra | Como |
|---|---|
| Nenhum pagamento novo entra sem forma de pagamento | Todos os perfis, Direcção incluída. Depois de gravada, não se apaga. |
| Inscrição, estágios e outros artigos pagam-se por inteiro | Abaixo do que falta: «Faltam 7.500 Kz para pagar «Inscrição» por completo. Em partes, só com autorização da Direcção.» |
| A mensalidade só se paga por meses inteiros | Sem excepção, nem com a Direcção (decisão de 31/12/2026). Mesmas contas do ecrã: `supabase/testes/021_paridade.mjs`. |
| Só a Direcção autoriza uma parte | A Secretaria e o financeiro não criam a autorização, nem a inventam no pagamento. |
| Fica registado | `parcial`: `motivo`, `autorizadoPor`, `autorizadoEm`, `registadoPor`, `valorRecebido`, `saldoPendente`, `artigo`, `linhas`. Escrito pela base; não muda depois. |

## Contrato para os ecrãs

1. **A Direcção regista:** o pagamento leva `parcialMotivo` (5 letras ou mais), para um só artigo.
2. **Outro perfil regista:** a Direcção grava antes um registo `tipo: "autorizacao_parcial"` com `estudanteId`, `artigo`, `valor` (mínimo a receber), `motivo` e, se quiser, `ate` (`AAAA-MM-DD`). O pagamento leva `autorizacaoParcialId`.
   - `artigo` é o nome que a tabela de preços usa: «Inscrição», «Observação», «Preliminar», «Curricular», «Uniforme», «Multa», «Falta»… Um emolumento fora dessa tabela usa o seu próprio nome.
   - Serve uma vez, para um artigo. Anulado o pagamento, volta a servir. Retira-se com `revogada: true`; depois de usada não se elimina.
3. **Quem paga o que faltava** não precisa de autorização; outra parte precisa de uma nova. Nesse caso `parcial` leva `completa: true` e `saldoPendente: 0`.

## Nos ecrãs

- Nova Matrícula e Pagamentos: à Direcção aparece o campo do motivo quando o valor não chega; a Secretaria é mandada pedir autorização. Uma matrícula pode ficar gravada sem pagamento.
- Académico, Excepções, «Pagamentos em partes autorizados»: criar, ver se foi usada e retirar.
- O talão e o recibo mostram o saldo, o motivo e quem autorizou.

## Fica de fora

- **Dívida anterior** e artigos **sem preço configurado**: não há preço com que comparar. Entram como até aqui, com forma de pagamento.
- Importação de histórico e reposição de cópias, só pela Direcção: entram como estavam. Um pedido directo da Direcção marcado como `importado` passa; é o limite já declarado na 018.
- Os pagamentos que já existem não mudam.

## Ensaios

- `supabase/testes/021_pagamento_integral.teste.sql`: 68 verificações.
- `021_paridade.mjs`: 18.000 mensalidades ao acaso, mesma resposta no ecrã e na base.
- Seis envios simultâneos com a mesma autorização: entra um. Cinco partes finais simultâneas: entra uma, total 17.500 Kz.
- Reverter e voltar a aplicar: estrutura igual à de antes.
