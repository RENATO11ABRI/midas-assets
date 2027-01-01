# Verificações da auditoria, versão a versão

Actualizado a 1 Jan 2027 pela Frente 01. Cada verificação tem um só ID; a mesma verificação em versões diferentes é **a mesma**, não se soma.

## De onde vêm os números que circularam

| Número | O que era | Relação com os outros |
|---|---|---|
| 77, 92, 94 | O mesmo conjunto automático (`node --test`), em três momentos da mesma manhã | Cada um contém o anterior. Hoje são **142**, todos a passar |
| 103, 148, 149 | A lista de verificações da auditoria, em três versões: site publicado, ramo de trabalho, versão corrigida | A mesma lista. O site não tem o Académico nem o portal, por isso tem menos |
| 38 falhas | Problemas distintos encontrados por essa lista | Uma falha pode reprovar várias verificações |
| 11 críticas | Parte das 38 | Não se somam às 38 |
| 33 correcções | As que a auditoria escreveu para 33 das 38 | Não incluíam 5 funcionalidades por construir |
| 6 pendentes | Verificações que a versão corrigida ainda reprovava: 5 funcionalidades por construir e a lentidão com 10.000 estudantes | 5 das 38 falhas, mais uma melhoria P4 |

## Conjuntos em vigor

| Conjunto | Como se corre | Resultado em `integração v47` |
|---|---|---|
| Regras de cálculo | `node --test` | 142 de 142 |
| Base de dados | `supabase/testes/*.sql`, com `psql -v ON_ERROR_STOP=1` | 006: 56 de 56; 007: 5 de 5; 008: 37 de 37; 009: 29 de 29; 010: 56 de 56 |
| Aplicar, reverter e reaplicar 006–009 | `supabase/migracoes/` e `reverter/` | A estrutura volta ao ponto de partida; as tabelas novas ficam, para não perder dados |
| Réplica com navegador | Blocos abaixo | **202 de 202** |

## Réplica com navegador

Resultado por versão. «—»: a verificação não existia ou não se aplicava. As alterações aos testes estão no fim.

| ID | Área | Verificação | Site publicado | Ramo antigo | Versão corrigida | integração v47 |
|---|---|---|---|---|---|---|
| AC-01 | Académico | Os 11 separadores do Académico abrem com conteúdo | — | passa | passa | passa |
| AC-02 | Académico | Criar hospital fica na base | — | passa | passa | passa |
| AC-03 | Académico | Colocar em estágio sem pagar é recusado com motivo | — | passa | passa | passa |
| AC-04 | Académico | Excepção autorizada regista nome e nota | — | passa | passa | passa |
| AC-05 | Académico | Com excepção, a colocação entra | — | passa | passa | passa |
| AC-06 | Académico | Nota 25 é recusada ou avisada | — | falha | passa | passa |
| AC-07 | Académico | Nota guardada não fica publicada sem a Direcção publicar | — | passa | passa | passa |
| AC-08 | Académico | Publicar pauta | — | passa | passa | passa |
| AC-09 | Académico | Aviso publicado | — | passa | passa | passa |
| AC-10 | Académico | Director confirma um pagamento no ecrã e fica na base com nome e hora | — | passa | passa | passa |
| AC-11 | Académico | Regras e preços gravam na base | — | passa | passa | passa |
| AC-12 | Académico | Professor vê os estudantes das turmas para lançar notas | — | falha | passa | passa |
| AC-13 | Académico | Delegado vê os estudantes das turmas para lançar presenças | — | falha | passa | passa |
| AC-14 | Estabilidade | Percurso académico sem erros técnicos | — | passa | passa | passa |
| AC-15 | Académico | Passar de módulo sem notas nem estágio | — | — | — | passa |
| AC-16 | Académico | Transferência: a origem pede, só o destino aceita, e a conta vai com o estudante | — | — | — | passa |
| AN-01 | Percurso 18 meses | Estudante novo não deve nada antes do 1.º vencimento | — | passa | passa | passa |
| AN-02 | Percurso 18 meses | 1.ª mensalidade vence a 10/Mar; no dia 10 ainda sem multa; a 11 tem multa e bloqueio | — | passa | passa | passa |
| AN-03 | Percurso 18 meses | 18 mensalidades pagas a horas: sem dívida no fim | — | passa | passa | passa |
| AN-04 | Percurso 18 meses | 3 meses pagos adiantados | — | passa | passa | passa |
| AN-05 | Percurso 18 meses | Dia 10 ao sábado: prazo passa a segunda 12/Abr | — | passa | passa | passa |
| AN-06 | Percurso 18 meses | Pagamento com atraso mantém 1 multa | — | passa | passa | passa |
| AN-07 | Percurso 18 meses | Duas metades (5.000 + 7.500) da mesma mensalidade | — | falha | passa | passa |
| AN-08 | Percurso 18 meses | Pagamento por confirmar não bloqueia nem multa | — | passa | passa | passa |
| AN-09 | Percurso 18 meses | Matrícula trancada em Maio deixa de gerar mensalidades | — | passa | passa | passa |
| AN-10 | Percurso 18 meses | Mensalidade sobe de 12.500 para 13.500 (2.º módulo): os 6 meses já pagos continuam pagos | — | falha | passa | passa |
| AN-11 | Percurso 18 meses | Estágio de Observação não pago, mas Preliminar pago: não pode ir para Observação | — | falha | passa | passa |
| AN-12 | Percurso 18 meses | Preliminar pago por inteiro (35.000): pode ser colocado | — | passa | passa | passa |
| AN-13 | Percurso 18 meses | Estágio Curricular tem o mesmo preço na tabela de pagamentos e nas regras | — | falha | passa | passa |
| AN-14 | Percurso 18 meses | Delegado com 15% de desconto (29.750) é colocado | — | passa | passa | passa |
| AN-15 | Percurso 18 meses | 3 faltas (uma justificada): suspende e cobra 750 | — | passa | passa | passa |
| AN-16 | Percurso 18 meses | Média (9+10+11)/3 e recurso | — | passa | passa | passa |
| AN-17 | Percurso 18 meses | Notas acima de 20 são recusadas pelo cálculo | — | falha | passa | passa |
| AN-18 | Percurso 18 meses | Desistente deixa de acumular mensalidades e multas | — | falha | passa | passa |
| AN-19 | Percurso 18 meses | Multa paga limpa a dívida da multa | — | passa | passa | passa |
| AN-20 | Percurso 18 meses | Um único mês de práticas pago não liberta todos os meses | — | falha | falha | passa |
| AN-21 | Percurso 18 meses | Passar de módulo pelo ecrã, gravado na base com autor e data | — | falha | falha | passa |
| BK-01 | Cópias de segurança | Cópia completa da base reposta numa base separada | passa | passa | passa | passa |
| BK-02 | Cópias de segurança | Cópia feita no botão "Exportar backup" repõe tudo | falha | falha | passa | passa |
| BK-03 | Cópias de segurança | Uma linha recusada não leva as outras e é anunciada | — | — | — | passa |
| BK-04 | Cópias de segurança | Recibos anulados voltam com a cópia | — | — | — | passa |
| BT-coord | Páginas e botões | Coordenador: 4 páginas, 28 botões e separadores | falha | falha | passa | passa |
| BT-director | Páginas e botões | Director-Geral: 17 páginas, 111 botões e separadores | falha | falha | passa | passa |
| BT-directora | Páginas e botões | Directora Administrativa: 17 páginas, 106 botões e separadores | falha | falha | passa | passa |
| BT-financeiro | Páginas e botões | Financeiro: 9 páginas, 37 botões e separadores | falha | falha | passa | passa |
| BT-sec1 | Páginas e botões | Secretaria: 14 páginas, 68 botões e separadores | falha | falha | passa | passa |
| CX-00 | Fecho de caixa | Fechar com pagamentos por confirmar | — | — | — | passa |
| CX-00b | Fecho de caixa | Confirmar 330 pagamentos chega à base | — | — | — | passa |
| CX-01 | Fecho de caixa | Dia fechado recusa novos pagamentos | passa | passa | passa | passa |
| CX-02 | Fecho de caixa | Matrícula paga depois do fecho: nada fica a meio | falha | falha | passa | passa |
| CX-03 | Fecho de caixa | Fechar o Zango 2 não fecha Viana | falha | falha | falha | passa |
| CX-04 | Fecho de caixa | Apagar um recibo de um dia já fechado | falha | falha | passa | passa |
| EST-FIN | Estabilidade | Sessão do Director sem erros técnicos | falha | falha | passa | passa |
| FIN-01 | Finanças | Dívida do curso após pagar a inscrição (18 × 12.500) | falha | falha | passa | passa |
| FIN-02 | Finanças | Matrícula com 17.500 pagos e "gerar recibo" desligado | falha | falha | passa | passa |
| FIN-03 | Erro humano | Duplo clique em "Registar pagamento" | passa | passa | passa | passa |
| FIN-04 | Finanças | Pagar a mesma mensalidade (Jan 2027) duas vezes | falha | falha | passa | passa |
| FIN-05 | Finanças | Mensalidade parcial de 5.000 (decisão: só inteira) | falha | falha | passa | passa |
| FIN-06 | Finanças | Mensalidade sem mês de referência | passa | passa | passa | passa |
| FIN-07 | Finanças | Pagamento de 9.999.999 Kz (muito acima da dívida) | falha | falha | passa | passa |
| FIN-08 | Erro humano | Pagamento de 0 Kz | passa | passa | passa | passa |
| FIN-09 | Erro humano | Pagamento com data de 2031 | falha | falha | passa | passa |
| FIN-10 | Finanças | Preços aprovados preenchidos no formulário de pagamento | falha | falha | passa | passa |
| FIN-11 | Finanças | Existe rubrica para estágio de Observação, actualização de módulo, recurso, 2.ª chamada, multa e falta | falha | falha | passa | passa |
| FIN-12 | Finanças | Extracto e Devedores mostram a mesma dívida ao mesmo estudante | falha | falha | passa | passa |
| FIN-13 | Finanças | Devedores e Situação académica dizem o mesmo valor em atraso (matrícula 1/Out, 1 mês pago) | bloqueado | falha | passa | passa |
| FIN-20 | Finanças | Conta do estudante: os oito valores fecham ao kwanza e batem com os Devedores | — | — | — | passa |
| FL-01 | Fluxo financeiro | Secretaria recebe dois pagamentos: nascem por confirmar | — | — | — | passa |
| FL-02 | Fluxo financeiro | Secretaria não tem botão de confirmar | — | — | — | passa |
| FL-03 | Fluxo financeiro | Directora confirma pelo ecrã e fica quem confirmou | — | — | — | passa |
| FL-04 | Fluxo financeiro | Anular sem motivo | — | — | — | passa |
| FL-05 | Fluxo financeiro | Secretaria anula com motivo: fica na base com valor original | — | — | — | passa |
| FL-07 | Estabilidade | Sem erros técnicos nas duas sessões | — | — | — | passa |
| FS-99 | Estabilidade | Sem erros técnicos nas quatro sessões | — | — | — | passa |
| IM-01 | Importação | 3 linhas boas e 1 má: entram 3 na base | — | — | — | passa |
| IM-02 | Importação | 3 pagamentos antigos entram na base | — | — | — | passa |
| IM-03 | Importação | Secretaria importa pagamentos | — | — | — | passa |
| IM-04 | Importação | Reverter pagamentos do lote: saem da base, com cópia na auditoria | — | — | — | passa |
| IM-05 | Importação | Cópia das linhas retiradas fica no histórico | — | — | — | passa |
| IM-06 | Importação | Reverter estudantes do lote e recarregar | — | — | — | passa |
| IM-07 | Importação | Pagamentos importados pela Direcção ficam confirmados | — | — | — | passa |
| IMP-CX | Importação Excel | O dia dos pagamentos importados fica com o caixa fechado e o total certo | — | — | — | passa |
| IMP-ERR | Importação Excel | Sem erros de página | — | — | — | passa |
| IMP-EST | Importação Excel | Estágios importados têm número, na base e no ecrã | — | — | — | passa |
| IMP-NUM | Importação Excel | Estudantes importados sem número recebem-no logo no ecrã | — | — | — | passa |
| IMP-OUTRO | Importação Excel | Outro computador vê o que foi importado | — | — | — | passa |
| IMP-REV-dividas | Importação Excel | Reverter o lote de dividas tira as linhas da base | — | — | — | passa |
| IMP-REV-estagios | Importação Excel | Reverter o lote de estagios tira as linhas da base | — | — | — | passa |
| IMP-REV-notas | Importação Excel | Reverter o lote de notas tira as linhas da base | — | — | — | passa |
| IMP-REV-pagamentos | Importação Excel | Reverter o lote de pagamentos tira as linhas da base | — | — | — | passa |
| IMP-REV-professores | Importação Excel | Reverter o lote de professores tira as linhas da base | — | — | — | passa |
| IMP-SEC | Importação Excel | A Secretaria não importa notas | — | — | — | passa |
| IMP-dividas | Importação Excel | dividas: as linhas chegam à base | — | — | — | passa |
| IMP-estagios | Importação Excel | estagios: as linhas chegam à base | — | — | — | passa |
| IMP-estudantes | Importação Excel | estudantes: as linhas chegam à base | — | — | — | passa |
| IMP-faltas | Importação Excel | faltas: as linhas chegam à base | — | — | — | passa |
| IMP-funcionarios | Importação Excel | funcionarios: as linhas chegam à base | — | — | — | passa |
| IMP-matriculas | Importação Excel | matriculas: as linhas chegam à base | — | — | — | passa |
| IMP-notas | Importação Excel | notas: as linhas chegam à base | — | — | — | passa |
| IMP-pagamentos | Importação Excel | pagamentos: as linhas chegam à base | — | — | — | passa |
| IMP-professores | Importação Excel | professores: as linhas chegam à base | — | — | — | passa |
| IMP-turmas | Importação Excel | turmas: as linhas chegam à base | — | — | — | passa |
| INT-01 | Interrupção | Pagamento feito sem internet chega à base quando a ligação volta | falha | falha | passa | passa |
| INT-02 | Interrupção | Número impresso sem internet nunca repete o de outro recibo | falha | falha | passa | passa |
| INT-03 | Interrupção | Base indisponível durante um pagamento: guarda e envia depois | falha | falha | passa | passa |
| INT-04 | Interrupção | Ligação cai e a página é actualizada a meio do pagamento | falha | falha | passa | passa |
| INT-05 | Interrupção | Internet lenta (3 s por pedido) | falha | falha | passa | passa |
| INT-06 | Interrupção | Actualizar a página a meio de uma matrícula | falha | falha | passa | passa |
| INT-07 | Interrupção | Ligação cai depois de o número sair | passa | falha | passa | passa |
| INT-08 | Interrupção | Base grava mas a resposta perde-se | passa | passa | passa | passa |
| INT-09 | Interrupção | Base lenta a arrancar (o que aconteceu hoje às 10:38) | falha | falha | passa | passa |
| OP-01 | Professores, disciplinas, horários e calendário | Professor criado no ecrã fica na base; o telefone repetido é recusado | — | — | — | passa |
| OP-02 | Professores, disciplinas, horários e calendário | O Coordenador cria a disciplina; a repetida é recusada | — | — | — | passa |
| OP-03 | Professores, disciplinas, horários e calendário | A aula fica no horário; o mesmo professor em duas turmas à mesma hora é recusado | — | — | — | passa |
| OP-04 | Professores, disciplinas, horários e calendário | A Direcção marca uma data no calendário; datas trocadas são recusadas | — | — | — | passa |
| OP-05 | Professores, disciplinas, horários e calendário | A Secretaria, noutro computador, vê o calendário e o horário e não altera o calendário | — | — | — | passa |
| OP-06 | Professores, disciplinas, horários e calendário | A base recusa à Secretaria escrever no calendário e no pessoal | — | — | — | passa |
| OP-07 | Professores, disciplinas, horários e calendário | Desactivar um professor fica na base | — | — | — | passa |
| OP-08 | Professores, disciplinas, horários e calendário | O calendário cabe no telemóvel | — | — | — | passa |
| OP-09 | Professores, disciplinas, horários e calendário | Sem erros de página | — | — | — | passa |
| PERF-100 | Desempenho | 100 estudantes e 500 pagamentos: tudo carregado, ecrãs até 3 s | — | passa | passa | passa |
| PERF-1000 | Desempenho | 1000 estudantes e 5000 pagamentos: tudo carregado, ecrãs até 3 s | — | passa | passa | passa |
| PERF-10000 | Desempenho | 10000 estudantes e 50000 pagamentos: tudo carregado, ecrãs até 3 s | — | falha | falha | passa |
| PERF-500 | Desempenho | 500 estudantes e 2500 pagamentos: tudo carregado, ecrãs até 3 s | — | passa | passa | passa |
| PERF-5000 | Desempenho | 5000 estudantes e 25000 pagamentos: tudo carregado, ecrãs até 3 s | — | falha | passa | passa |
| PF-coord | Perfis | Coordenador: menu limitado às suas funções | falha | falha | passa | passa |
| PF-director | Perfis | Director-Geral: menu limitado às suas funções | passa | passa | passa | passa |
| PF-directora | Perfis | Directora Administrativa: menu limitado às suas funções | passa | passa | passa | passa |
| PF-financeiro | Perfis | Financeiro: menu limitado às suas funções | falha | falha | passa | passa |
| PF-sec1 | Perfis | Secretaria: menu limitado às suas funções | falha | falha | passa | passa |
| POR-01 | Portal do Estudante | Entra com número e senha; no 1.º acesso confirma o BI e troca a senha | — | falha | falha | passa |
| POR-02 | Portal do Estudante | Demonstração: 3 estudantes fictícios abrem | — | passa | passa | passa |
| POR-03 | Portal do Estudante | A conta de estudante só recebe a sua ficha | — | — | — | passa |
| POR-04 | Portal do Estudante | Pagamentos mostra todos os recibos e os oito valores da conta | — | — | — | passa |
| PRV-01 | Privacidade | Depois de terminar sessão não ficam dados de estudantes no computador | falha | falha | passa | passa |
| PRV-02 | Privacidade | Portal com ?ver= não mostra dados sem sessão | — | passa | passa | passa |
| PSEC-5000 | Desempenho | 5000 estudantes e 25000 pagamentos: tudo carregado, ecrãs até 3 s | — | falha | passa | passa |
| RC-01 | Reconciliação | Base de dados: 330 pagamentos | passa | passa | passa | passa |
| RC-02 | Reconciliação | Nº de recibos e unicidade | passa | passa | passa | passa |
| RC-03 | Reconciliação | Dashboard mostra 5.800.000 | passa | passa | passa | passa |
| RC-04 | Reconciliação | Relatório pagamentos | passa | passa | passa | passa |
| RC-05 | Reconciliação | Relatório receitasMes | passa | passa | passa | passa |
| RC-06 | Reconciliação | Relatório porCurso | passa | passa | passa | passa |
| RC-07 | Reconciliação | Relatório porCategoria | passa | passa | passa | passa |
| RC-08 | Reconciliação | Relatório porFormaPagamento | passa | passa | passa | passa |
| RC-09 | Reconciliação | Relatório porFuncionario | passa | passa | passa | passa |
| RC-10 | Reconciliação | Fecho de caixa do dia | passa | passa | passa | passa |
| RC-11 | Reconciliação | Fecho: soma por forma e por emolumento bate certo | passa | passa | passa | passa |
| RC-12 | Reconciliação | Soma dos extractos dos estudantes | passa | passa | passa | passa |
| RC-13 | Reconciliação | Relatório de receitas por unidade | falha | falha | passa | passa |
| RC-14 | Reconciliação | Exportação CSV (abre no Excel), 330 linhas | passa | passa | passa | passa |
| RC-15 | Reconciliação | Conteúdo do relatório para PDF, 330 linhas | passa | passa | passa | passa |
| RC-16 | Reconciliação | Pagamentos por confirmar não entram nas receitas | falha | falha | falha | passa |
| REC-01 | Recibos | Recibo tem empresa, NIF, número, estudante, unidade, curso, valor, método e quem recebeu | passa | passa | passa | passa |
| REC-02 | Recibos | Recibo mostra hora, módulo e quem confirmou | falha | falha | passa | passa |
| REC-03 | Recibos | Pagamento por confirmar dá só talão provisório | falha | falha | passa | passa |
| REC-04 | Recibos | As duas vias cabem numa folha A4 | falha | falha | passa | passa |
| REC-05 | Recibos | Recibo anulado continua visível na numeração | falha | falha | passa | passa |
| REC-06 | Recibos | 1.000 recibos emitidos por 8 secretárias ao mesmo tempo: únicos e sem lacunas | passa | passa | passa | passa |
| REC-07 | Recibos | Lacunas na numeração identificadas e justificadas pelo sistema | passa | passa | passa | passa |
| REC-08 | Recibos | Anular exige motivo, sai dos totais e fica documentado | — | — | passa | passa |
| SEG-01 | Segurança | Visitante sem conta lê estudantes | passa | passa | passa | passa |
| SEG-02 | Segurança | Visitante sem conta lê pagamentos | passa | passa | passa | passa |
| SEG-03 | Segurança | Visitante sem conta gasta números de recibo | passa | passa | passa | passa |
| SEG-04 | Segurança | Conta criada por um desconhecido na internet | falha | falha | passa | passa |
| SEG-05 | Segurança | Conta desactivada perde o acesso na base | passa | passa | passa | passa |
| SEG-06 | Segurança | Secretaria altera o valor de um pagamento da sua unidade (12.500 → 1) | falha | falha | passa | passa |
| SEG-07 | Segurança | Secretaria apaga um pagamento | passa | passa | passa | passa |
| SEG-08 | Segurança | Secretaria confirma ela própria um pagamento, em nome do Director | falha | falha | passa | passa |
| SEG-09 | Segurança | Secretaria vê só a sua unidade | passa | passa | passa | passa |
| SEG-10 | Segurança | Coordenador não lê valores de pagamentos | passa | passa | passa | passa |
| SEG-11 | Segurança | Secretaria não lê o histórico de alterações | passa | passa | passa | passa |
| SEG-12 | Segurança | Só o Director vê o histórico (decisão da 4.ª ronda) | falha | falha | passa | passa |
| SEG-13 | Segurança | Secretaria promove-se a administradora | passa | passa | passa | passa |
| SEG-14 | Segurança | Secretaria altera configurações e NIF | passa | passa | passa | passa |
| SEG-15 | Segurança | Coordenador cria pagamento | passa | passa | passa | passa |
| SEG-16 | Segurança | Financeiro apaga estudante | passa | passa | passa | passa |
| SEG-17 | Segurança | Secretaria apaga estudante | passa | passa | passa | passa |
| SEG-18 | Segurança | Fecho falso a zero gravado directamente | falha | falha | passa | passa |
| SEG-19 | Segurança | Pagamento negativo (−50.000) gravado directamente na base | falha | falha | passa | passa |
| SEG-20 | Segurança | Histórico regista pagamentos com autor | passa | passa | passa | passa |
| SEG-21 | Segurança | Criar conta com perfil professor | passa | passa | passa | passa |
| SEG-22 | Segurança | Criar conta com perfil delegado | passa | passa | passa | passa |
| SES-01 | Sessão | Fecha sozinha ao fim de 15 min sem uso (decisão da 4.ª ronda) | falha | falha | passa | passa |
| SIM-01 | Simultaneidade | Total registado sem perdas (1.000 × 12.500) | passa | passa | passa | passa |
| SIM-02 | Simultaneidade | 200 matrículas simultâneas com números únicos | passa | passa | passa | passa |
| SIM-03 | Simultaneidade | Duas pessoas editam a mesma ficha (uma o telefone, outra a morada) | falha | falha | passa | passa |
| SIM-04 | Simultaneidade | Direcção confirma enquanto a Secretaria trabalha | — | passa | passa | passa |
| SIM-05 | Simultaneidade | Mesmo mês e mesma referência bancária registados por duas secretárias | falha | falha | passa | passa |
| TM-1366 | Dispositivos (simulados) | Portátil 1366: nada sai do ecrã | passa | passa | passa | passa |
| TM-360 | Dispositivos (simulados) | Android 360: nada sai do ecrã | passa | passa | passa | passa |
| TM-390 | Dispositivos (simulados) | iPhone 390: nada sai do ecrã | passa | passa | passa | passa |
| TM-768 | Dispositivos (simulados) | Tablet 768: nada sai do ecrã | passa | passa | passa | passa |
| UI-01 | Matrícula | Duplo clique em "Gerar matrícula" cria só 1 | passa | passa | passa | passa |
| UI-02 | Matrícula | Inscrição de 17.500 Kz fica no recibo certo | passa | passa | passa | passa |
| UI-03 | Erro humano | Telefone incompleto ("92") | falha | falha | passa | passa |
| UI-04 | Erro humano | Valor pago negativo | passa | passa | passa | passa |
| UI-05 | Erro humano | Data de nascimento em 2099 | falha | falha | passa | passa |
| UI-06 | Erro humano | Nome com 3.000 letras | falha | falha | passa | passa |
| UI-07 | Matrícula | Sem BI, unidade, nascimento e fotografia (obrigatórios por decisão) | passa | passa | passa | passa |
| UI-08 | Erro humano | Mesmo nome escrito de outra forma avisa de duplicado | passa | passa | passa | passa |
| UI-99 | Estabilidade | Sessão de Secretaria sem erros técnicos no navegador | falha | falha | passa | passa |

## Testes que mudaram em relação à auditoria

| Teste | Mudança | Porquê |
|---|---|---|
| CX-01, CX-02, CX-04 | Os pagamentos são confirmados antes do fecho; fecha-se «Todas» | O fecho recusa pagamentos por confirmar (CX-00) |
| CX-03, POR-01, AN-21, RC-16 | Passaram a percorrer a funcionalidade real | Antes reprovavam por não existir ecrã |
| AN-10 | A mudança de preço é registada na data em que o teste a situa | O preço de um mês depende do dia em que se soube dele |
| AN-20 | Regista aulas em Março e Novembro | O controlo conta os meses com aulas |
| PF-* | O total de páginas passou de 14 para 17 | Há ecrãs novos |
| FIN-12 | Compara a dívida vencida do extracto com a dos Devedores | A dívida passou a ser só o que já venceu |
| REC-05, REC-08 | O recibo procurado é de 2027 | O ano vem da data |
| REC-06, RC-02, INT-02, INT-07, INT-08 | Contam o talão quando ainda não há recibo; aceitam que o número chegue depois | Com a 010 o recibo só nasce na confirmação e é a base que dá o número |
| BK-02 | Não conta os registos de acesso | Não se repõem: são o histórico do próprio momento |
| AC-01 | Aceita 11 ou mais separadores | Há um separador novo |

## O que não está testado

Telemóvel físico, Safari e Edge; impressora; leitura do QR; envio por WhatsApp; `midas26.com` com a versão nova; a entrada do estudante com o serviço de contas real do Supabase (na réplica, a entrada é simulada).
