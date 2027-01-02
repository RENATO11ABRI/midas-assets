# Plano do piloto numa unidade (MIDAS-REL-022)

Proposta de 2 Jan 2027, para aprovação da Direcção-Geral. **Não autoriza a entrada de estudantes reais.** O piloto só começa com ordem expressa do Director e com todas as condições da secção 2 cumpridas.

## 1. O que o piloto tem de provar

Uma unidade trabalha **10 dias úteis seguidos** no MIDAS OS:
1. sem perder informação;
2. com 0 Kz de diferença entre o sistema, os comprovativos e o extracto do banco;
3. sem o apoio técnico ter de mexer na base de dados para o dia fechar.

| Ponto | Proposta |
|---|---|
| Unidade | **Zango 2**, escolhida pelo Director a 2 Jan, 12h28. Falta verificar no local a equipa e a Internet (condição 8) |
| Duração | 3 dias de preparação, 5 dias em paralelo com o papel, 5 dias com o sistema à frente, 1 dia de avaliação |
| Âmbito | Matrícula, pagamento, confirmação, recibo, fecho, dívida, portal e turmas |
| Fora do piloto | CRM, stock, indicações, notas, estágios. Entram depois de o dinheiro bater certo |
| Estudantes | 10 no primeiro dia; 30 se correr bem; os restantes da unidade a partir do 6.º dia útil |
| Formas de pagamento | Transferência, depósito e TPA. Nenhum numerário |

## 2. Condições para começar

Basta faltar uma para não se começar.

| N.º | Condição | Quem | Estado a 2 Jan |
|---|---|---|---|
| 1 | Correcções N-86 a N-94 e pagamento integral (PR 110 e 111) validadas e publicadas | Frentes; ordem do Director | Por validar |
| 2 | Leitura só do que mudou (N-85; PR 105 e migração 020) validada e publicada | Frentes; ordem do Director | Validada só na réplica |
| 3 | Despesas protegidas em dia fechado (AUD-05; migração 022, PR 111) validada e aplicada | Frentes; ordem do Director | Corrigida em laboratório |
| 4 | Contactos e ano lectivo preenchidos na base oficial. O TPA já está nas formas de pagamento | Frente 03; ordem do Director | Por aplicar |
| 5 | Contas individuais: duas da Direcção e uma por pessoa da Secretaria. Hoje há uma só conta | Director-Geral | Por fazer |
| 6 | Guardar turma, importar e mudar um nome no site publicado, com a conta verdadeira | Direcção e Frente 01 | Por fazer |
| 7 | Cópia externa a correr sozinha três noites seguidas, ou uma pessoa nomeada para a pedir todos os dias | Frente 03; Director | O horário automático falhou |
| 8 | Ensaio no computador, telemóvel, impressora e Internet do Zango 2 | Secretaria e Frente 02 | Por fazer |
| 9 | Acesso diário ao extracto do banco e ao fecho do TPA do Zango 2 | Directora Administrativa | Aceite pelo Director a 2 Jan, 12h42. Falta experimentar o acesso antes do primeiro dia |
| 10 | Parecer do contabilista sobre a numeração dos recibos | Director | Pendente. O Director decidiu activar antes; convém tê-lo antes do primeiro recibo verdadeiro |
| 11 | Autorização dos estudantes para tratar os dados pessoais, com texto visto por um jurista | Director | Por confirmar |
| 12 | Ordem expressa para usar estudantes reais no Zango 2 | Director-Geral | Não dada |

## 3. Quem faz o quê

| Papel | Responsável | Todos os dias |
|---|---|---|
| Responsável do piloto | Directora Administrativa | Confirma pagamentos, fecha o caixa, assina a reconciliação |
| Substituto | Director-Geral | Faz o mesmo quando ela não pode. **Nunca os dois ausentes no mesmo dia** |
| Operação | Secretaria da unidade | Matricula, recebe, junta o comprovativo, entrega o talão |
| Apoio técnico | Frente 01 | Recebe incidentes, lê a auditoria, corrige em laboratório |
| Validação | Frente 02 | Repete o que falhou e compara os totais |
| Cópias e base | Frente 03 | Confere a cópia da noite antes das 08h00 |

## 4. Formação

Três dias, com dados fictícios, na demonstração (`/?demo`) e pelos manuais em `docs/manuais/`. Ninguém recebe conta verdadeira sem passar na prova.

| Dia | Quem | Conteúdo | Prova |
|---|---|---|---|
| 1, 3 horas | Secretaria | Entrar e sair, procurar, matricular, receber, talão, comprovativo | 5 matrículas e 5 pagamentos sem ajuda |
| 1, 1 hora | Direcção | Confirmar, anular, fechar, alertas | Confirmar os 5 e fechar o dia com 0 Kz |
| 2, 3 horas | Secretaria e Direcção | Um dia completo; erros de propósito: valor errado, pagamento repetido, estudante repetido | Resolver os três casos |
| 3, 2 horas | Todos | Falha de Internet, folha de papel, regresso ao sistema, incidentes | Registar 3 operações em papel e passá-las sem repetir |

## 5. Importação controlada de estudantes

1. Cópia externa pedida à mão e reposta igual.
2. A Secretaria preenche o modelo oficial (Importar Excel › Descarregar o modelo). Um só ficheiro por unidade.
3. Duas pessoas conferem nome, BI, telefone, curso, turma, valor já pago e dívida com o processo em papel.
4. **Lote 1: 10 estudantes.** Pré-visualizar, corrigir, importar. Conferir as 10 fichas e os totais, uma a uma.
5. **Lote 2: 20 estudantes**, só se o lote 1 tiver 0 erros. Conferir 10 ao acaso e todos os totais.
6. **Restantes**, a partir do 6.º dia útil, em lotes de 100 no máximo.
7. Em cada lote: número de fichas, soma dos pagamentos e soma das dívidas iguais ao ficheiro. Se não forem, anula-se o lote e recomeça-se.

Só entram os quatro cursos activos: Enfermagem, Farmácia, Análises Clínicas e Fisioterapia.

## 6. Um dia de trabalho

| Hora | Quem | O que faz |
|---|---|---|
| 07h45 | Frente 03 | Confere a cópia da noite e escreve «feita» ou «falhou» |
| 08h00 | Secretaria | Entra com a sua conta. Confirma «Online» e nada «por enviar» |
| 08h00 às 15h30 | Secretaria | Matrícula: ficha, documentos, inscrição de 17.500 Kz por inteiro. Pagamento: forma, referência e fotografia do comprovativo. Entrega o **talão**, que não é recibo |
| 12h00 | Directora | Primeira confirmação: compara cada pagamento com o banco ou o TPA e só depois confirma |
| 15h30 | Secretaria | Último pagamento do dia. Avisa a Direcção |
| 15h30 às 16h15 | Directora | Segunda confirmação. Fica zero por confirmar |
| 16h15 | Secretaria e Directora | Folha de reconciliação (secção 8) |
| 16h30 | Directora | **Guardar fecho.** Imprime e assina |
| 16h45 | Secretaria | Entrega os recibos definitivos. Anota incidentes. Sai em «Terminar sessão» |

**Confirmação de recibos.** Não se confirma sem ver o dinheiro no banco ou no TPA. Uma transferência que ainda não entrou fica por confirmar. Como o fecho exige zero por confirmar, a Direcção decide no próprio dia: espera, ou anula com motivo e a Secretaria volta a registar quando entrar.

**Regras de segurança enquanto durar o piloto**
- Inscrição e estágios só por inteiro. Em partes, só com autorização da Direcção.
- Nenhuma despesa é registada sem autorização escrita da Direcção, com factura.
- Nenhum bónus ou devolução é pago em numerário.
- Ninguém usa «Desligar confirmação obrigatória», «Importar backup», «Repor dados de fábrica» nem «Eliminar fecho».
- Cada pessoa usa a sua conta. Ninguém empresta a senha.

## 7. Incidentes

Um incidente escreve-se no momento, na folha da unidade, e vai no mesmo dia para o apoio técnico.

| Campo | Exemplo |
|---|---|
| Número, data e hora | P-001, 08h40 |
| Quem e com que perfil | Secretaria |
| Ecrã e acção | Recibos, registar pagamento |
| O que esperava e o que aconteceu | Fotografia do ecrã |
| Número do talão ou do estudante | TAL-2027-000012 |
| Gravidade | 1, 2 ou 3 |
| Resolução e quem confirmou | Preenche o apoio técnico |

| Gravidade | O que é | Resposta |
|---|---|---|
| 1 | Dinheiro errado, dados perdidos, pessoa a ver o que não deve | **Parar o sistema e passar ao papel.** Avisar já o Director |
| 2 | Uma função não faz o que deve, mas há outro caminho | Continuar. Correcção proposta em 1 dia |
| 3 | Texto, aspecto, lentidão | Lista para o fim |

Uma correcção nunca se faz directamente no site: laboratório, validação pela Frente 02 e ordem do Director.

## 8. Reconciliação financeira

Uma folha por dia, com três colunas que têm de ser iguais. **Tolerância: 0 Kz.**

| Linha | Sistema (Fecho de Caixa) | Banco ou TPA (extracto) | Comprovativos (contagem) |
|---|---|---|---|
| Transferência | | | |
| Depósito | | | |
| TPA | | | |
| **Total recebido** | | | |
| Despesas do dia | Finanças › Caixa | | |
| Devoluções e bónus | Finanças › Caixa | | |
| N.º de recibos emitidos | | | |
| N.º de anulados, com motivo | | | |

- Se houver diferença, procura-se por número de talão. Não se fecha o dia sem a explicar por escrito.
- No 5.º e no 10.º dia, a Frente 02 compara a soma dos 5 dias no sistema, na base e nas folhas.
- No 5.º e no 10.º dia, conferem-se 10 fichas ao acaso: valor pago, dívida, recibos e portal.

## 9. Avaliação pelos utilizadores

No 5.º e no 10.º dia, cada pessoa responde de 1 (mau) a 5 (bom):
1. Consigo fazer o meu trabalho sem ajuda.
2. Encontro depressa o que procuro.
3. Percebo as mensagens de erro.
4. O sistema é rápido o suficiente com um estudante à frente.
5. Confio nos valores que aparecem.
6. É melhor do que o papel.

E escreve: o que mais demorou, o que fez duas vezes, o que faltou.

Mede-se também, em cinco casos reais: minutos por matrícula, minutos por pagamento e hora a que o caixa fechou. Dez estudantes dizem se entenderam o talão e o portal.

## 10. Se falhar

| Falha | O que se faz | Limite |
|---|---|---|
| Internet da unidade | Telemóvel como ponto de acesso; senão, folha do manual 8. Não repetir o que ficou «por enviar» | 1 dia em papel sem parar o piloto |
| Site ou base sem resposta | Folha de papel. Apoio técnico avisado | 2 horas até decidir |
| Versão nova com erro | O apoio técnico repõe no Vercel a publicação anterior, com ordem do Director, depois de conferir que é compatível com a base | No próprio dia |
| Registo errado | Anular com motivo e registar de novo. Nunca apagar | No próprio dia |
| Dados perdidos | Recuperar da cópia da noite para uma base à parte, comparar e só depois repor. O que entrou depois da cópia vem das folhas e comprovativos | Perda máxima: um dia, coberta pelo papel |
| Direcção ausente | O substituto confirma e fecha pelo telemóvel | Antes das 08h00 do dia seguinte |

**Com dados reais, as migrações já não se revertem.** O regresso é ao papel e à cópia, não à versão antiga da base.

Por isso, nos primeiros cinco dias o papel é o registo que manda. Do 6.º ao 10.º dia manda o sistema, e o papel fica como prova.

## 11. Parar, continuar, alargar

**Parar já:** um incidente de gravidade 1; diferença por explicar no dia seguinte; duas noites sem cópia; aviso de limite de consumo do Supabase.

**Passa, se ao fim de 10 dias úteis:**

| Critério | Meta |
|---|---|
| Dias fechados no próprio dia | 10 de 10 |
| Diferença entre sistema, banco e comprovativos | 0 Kz |
| Registos perdidos ou repetidos | 0 |
| Incidentes de gravidade 1 | 0 |
| Intervenções directas na base | 0 |
| Cópias externas confirmadas | 10 de 10 |
| Média da avaliação | 4 ou mais |

Se falhar um critério, corrige-se e **recomeça a contagem dos 10 dias**. Se passar, as funções usadas sobem ao nível 6, com as folhas como prova, e a Direcção decide a segunda unidade. As duas unidades seguintes entram uma de cada vez.
