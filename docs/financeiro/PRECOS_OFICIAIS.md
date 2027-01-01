# Tabela oficial de preços do Centro de Formação

**Ordem do Director, 1 Jan 2027, 13:10 (Luanda):** «Mantenha os preços e informações que já tínhamos acertado ontem.» Vale o que ficou acertado a 31 Dez 2026.
Ficam sem efeito as propostas posteriores: mensalidade por módulo (12.500, 13.500 e 15.000 Kz), Preliminar a 30.000 Kz e Curricular a 60.000 Kz.
Nenhuma cobrança real está activa. A Direcção pode mudar qualquer valor no sistema, sem alterar código.

Fontes: **D** = `docs/decisoes-estagios-portal.md`; **C** = conversa «Teste e estudo do sistema», respostas do Director a 31 Dez 2026 (hora de Luanda).

## Acertado
| Artigo | Valor | Fonte |
|---|---|---|
| Mensalidade | 12.500 Kz fixos, 18 mensalidades, até ao dia 10, nos quatro cursos de 18 meses: Enfermagem, Farmácia, Análises Clínicas e Fisioterapia | D, «Dinheiro» e quinta ronda; Fisioterapia: resposta «SIM» do Director, 1 Jan 2027, 13:24 |
| **Valor base da formação** | **242.500 Kz** (17.500 + 18 × 12.500) | Directiva do Director, 1 Jan 2027, 13:21 |
| Inscrição | 17.500 Kz, em duas linhas: 10.000 de inscrição e 7.500 de cartão e t-shirt | C 14:47; D, quarta ronda |
| Multa por mês em atraso | 2.000 Kz, repete todos os meses | C 14:32 |
| Estágio de Observação | 22.000 Kz | C 14:28 |
| Estágio Preliminar | 35.000 Kz | C 14:28 (na pergunta); D, «Dinheiro» |
| Estágio Curricular | 70.000 Kz | C 14:28 (na pergunta); D, «Dinheiro» |
| Uniforme (bata ou túnica) | 20.000 Kz | C 14:28 e 14:56 |
| Aula prática | 10.000 Kz por mês de práticas | C 14:28 |
| Fascículo | 18.000 Kz, uma vez, no início do curso | C 14:44 |
| Actualização de módulo | 10.000 Kz, em todas as passagens | C 14:38 e 14:56 |
| Exame de recurso | 5.500 Kz por disciplina | C 14:56 |
| Segunda chamada | 5.500 Kz | C 15:00 |
| Segunda via do cartão | 2.500 Kz | C 15:00 |
| Falta no estágio | 250 Kz | C 14:38 |
| Bónus de indicação | 10.000 Kz | C 14:44 |
| Desconto dos delegados | 15% em uniforme, aula prática e estágios | D, segunda ronda |
| Outros descontos automáticos e por pagar adiantado | Nenhum | C 15:00 |
| Certificado, declaração e carteira profissional | Sem emolumento no sistema | C 14:47 |

## Cartão e t-shirt
Os 7.500 Kz **fazem parte** dos 17.500 Kz da inscrição. O sistema conta 17.500 Kz uma só vez; nunca soma outros 7.500.

## Não aparece ou não bate certo
| Assunto | O que se encontrou | Como fica |
|---|---|---|
| Sete cursos curtos (Flebotomia Avançado, Tratamento de Feridas, Primeiros Socorros, Urgência e Emergência, Recepcionista Hospitalar, Enfermagem do Trabalho, Logística) | Sem mensalidade. A 31 Dez ficou decidido que só os 4 cursos de 18 meses entram no sistema novo | «Preço por configurar» |
| Total do curso no catálogo | Está 235.000 Kz. Com 17.500 de inscrição e 18 × 12.500, a soma é 242.500 Kz | Corrigido no código: o ecrã soma a inscrição e as mensalidades. O valor guardado na base oficial continua 235.000 e não foi alterado |
| Técnico de Fisioterapia na base oficial | A mensalidade guardada ainda é 0 | A Direcção escreve 12.500 em Finanças › Preços, ou autoriza a correcção. Até lá o sistema não cobra |
| Meses de práticas por módulo | Ficou «eu defino por módulo e curso», sem números | Por definir |

## Base oficial: o que está guardado e o que falta corrigir
Lido na base `escola-gestao` a 1 Jan 2027. Nada foi alterado. Não há estudantes nem pagamentos.

| Registo | Guardado | Acertado |
|---|---|---|
| Total de Enfermagem, Farmácia e Análises Clínicas | 235.000 Kz | 242.500 Kz |
| Técnico de Fisioterapia: mensalidade e total | 0 e 0 | 12.500 e 242.500 Kz |
| Estágio Curricular | 60.000 Kz | 70.000 Kz |
| Certificado de Fim do Curso | 59.998 Kz, activo | Sem emolumento: 0 e inactivo |
| Certificado de Participação | 0, activo | 0 e inactivo |
| Declaração | 10.000 Kz, inactiva | 0 e inactiva |
| Inscrição, Preliminar, Túnica, Aula Prática, Fascículo, Cartão (segunda via) | 0 | 17.500, 35.000, 20.000, 10.000, 18.000 e 2.500 Kz |

Correcção pronta em `supabase/correccoes/precos_oficiais.sql`: 14 registos (12 preços, mais certificados e declaração sem emolumento), ensaiada em réplica (aplicar, repetir, reverter, valor inesperado, base com pagamentos). **Autorizada pelo Director a 1 Jan 2027, 15h21. Por aplicar: só depois da 1.ª cópia externa feita e reposta com sucesso.**

**Por confirmar pelo Director:** vêm de Junho de 2026 e não estão na tabela acertada Termo de Frequência 49.997, Mesa do Júri 19.999, Sala da Defesa 10.998, Emolumentos da Defesa 150.000 e Exame Prático 16.000. A correcção não lhes mexe.
