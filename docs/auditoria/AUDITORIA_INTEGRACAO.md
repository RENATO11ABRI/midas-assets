# Auditoria de integração do MIDAS OS (MIDAS-REL-021)

Sobre a v59 (`dc86397`), a 2 Jan 2027. Só leitura. Cada achado vem do código, com ficheiro e linha. O AUD-04, o AUD-05 e o AUD-11 foram provados numa base isolada com as migrações 001 a 019 (`ensaio-despesas.sql`). Nenhuma correcção foi feita aqui.

**Conclusão:** o percurso do dinheiro do estudante (matrícula, pagamento, confirmação, recibo, fecho, dívida, portal) está ligado e ensaiado. O que está à volta dele ainda trabalha isolado: banco, despesas, stock, indicações, certificados e captação de candidatos.

Prioridade: **P0** resolver antes do piloto · **P1** o piloto pode começar com controlo manual · **P2** Fase 8.

## 1. Achados principais

| ID | Achado | Evidência | Efeito | Prior. | Resposta |
|---|---|---|---|---|---|
| AUD-01 | Só a Direcção confirma pagamentos e fecha o caixa. Com um pagamento por confirmar não há fecho, e sem o fecho de ontem a unidade não recebe nem matricula | `academico-views.js:19`; `006:79`; `017`, `guarda_fecho`; `views.js:988`; `data.js:957` | Um dia sem ninguém da Direcção pára a unidade na manhã seguinte | P0 | Horário fixo e substituto entre os dois membros da Direcção. Delegação com limites: Fase 8 |
| AUD-02 | O fecho compara o sistema consigo próprio. Não pede o extracto do banco nem o total do TPA | `data.js:889`; `views.js:1030` | «0 Kz de diferença» não prova que o dinheiro entrou na conta | P0 | Reconciliação diária em folha, no piloto. Ecrã: Fase 8 |
| AUD-03 | O fecho só soma pagamentos. Despesas, devoluções e bónus ficam em Finanças › Caixa | `data.js:889`; `financas-app.js:55` | O total do fecho não é o dinheiro disponível | P1 | Juntar as duas folhas no fim do dia |
| AUD-04 | A Secretaria regista despesas de qualquer valor, sem aprovação, sem limite e com o comprovativo opcional. Não geram alerta | `financas-app.js:146`; `operacao.js:19`; ensaio A: 5.000.000 Kz aceites | Saída de dinheiro sem segunda pessoa | P0 | Regra no piloto: despesa só com autorização escrita da Direcção |
| AUD-05 | Despesas, indicações e movimentos de stock não se corrigem no ecrã. Na base, a Secretaria pode alterar, apagar ou acrescentar despesas da sua unidade por pedido directo, **mesmo com o dia fechado**. Ensaiado: as três operações passaram. Ficam na auditoria | `financas-app.js:234`; `006:207-211`; `009:33` só protege pagamentos; `ensaio-despesas.sql`, D a F | Um erro fica no caixa; um registo pode desaparecer sem aviso | P0 | Confirmado pela Frente 03 e corrigido em laboratório: migração 022, PR 111, 17 de 17 na réplica. Por validar pela Frente 02 e por aplicar, com ordem do Director. Com o dia aberto, a Secretaria continua a poder mudar uma despesa por pedido directo; indicações e stock estão no AUD-17 |
| AUD-06 | O TPA é aceite na informação ao estudante, mas não está nas formas de pagamento predefinidas (Transferência e Depósito) | `data.js:49`; `portal.js:236`; `demo.js:35` | Com a forma obrigatória do PR 110, um pagamento por TPA seria registado como outra coisa, se faltasse na lista | Fechado | A Frente 03 leu a base oficial a 2 Jan: já tem Transferência, Depósito e TPA do Midas. A lista predefinida só conta numa base sem configuração |
| AUD-07 | A pré-matrícula grava o telefone, o curso e o estado com nomes que o CRM não lê (`contacto`, `cursoInteresse`, «Novo») e propõe a unidade «Zango», que não existe | `lead-submit/index.ts`; `crm-views.js:493`; `data.js:1225`; `inscricao.html` | O candidato do site chega sem telefone nem curso | P0 | Já corrigido pela Frente 01, por validar e publicar |
| AUD-08 | «Desligar confirmação obrigatória» é um botão sem segunda pergunta | `academico-views.js:274` e `715` | Um toque retira o controlo principal do dinheiro | P0 | Regra: ninguém toca. Protecção: Fase 8 |
| AUD-09 | Quem recebeu escolhe-se numa lista de nomes, e não vem da conta que entrou | `views.js:237` e `823` | A responsabilidade pode ficar no nome errado. A auditoria guarda a conta certa | P1 | Lista com os nomes verdadeiros; conferir no fecho |
| AUD-10 | O uniforme ou o fascículo pago não sai do stock | Nenhuma saída de stock em `criarPagamento`; só em `financas-app.js:178` | Artigos entregues sem baixa e pagos sem entrega | P1 | Contagem semanal |
| AUD-11 | O indicado é um nome escrito à mão, sem ligação à matrícula. Pode pagar-se o bónus de 10.000 Kz sem prova e duas vezes | `financas-app.js:171` e `344`; ensaio H: o mesmo nome pago duas vezes | Perda de 10.000 Kz por engano | P1 | A Direcção confirma a matrícula antes de pagar |
| AUD-12 | O bónus sai como «Numerário do caixa» e as despesas também o aceitam, mas o Midas não recebe numerário | `financas-app.js:150` e `344` | Dinheiro em caixa que o sistema não sabe de onde veio | P1 | No piloto, só transferência |
| AUD-13 | O ecrã de Auditoria mostra 300 linhas, sem o antes e o depois, e o filtro só oferece 6 das 13 tabelas vigiadas | `supabase-data.js:1517`; `views.js:1660` | A base guarda a prova, mas a Direcção não a consulta bem | P1 | Apoio técnico lê a pedido |
| AUD-14 | Certificado, declaração e carteira são registos à mão. Acabar o curso não abre o processo | `academico-views.js:163` | Finalistas esquecidos | P2 | Fase 8 |
| AUD-15 | Não existem data de defesa, júri nem nota final. Só a lista de quem está apto, pelos pagamentos | `data.js:997` | O fim do curso fica fora do sistema | P2 | Fase 8 |
| AUD-16 | O CRM não marca o próximo contacto nem avisa dos parados | Nenhum campo desse tipo em `crm-views.js` | Candidatos perdidos por falta de seguimento | P2 | Fase 8 |
| AUD-17 | Por pedido directo, a Secretaria muda o valor de um bónus por pagar (de 10.000 para 90.000 Kz), altera e elimina movimentos de stock e regista uma saída maior do que o stock | Frente 02, na réplica, 2 Jan | Bónus errado pago; stock que não bate com o armazém | P1 | Corrigido em laboratório: migração 022, PR 111, 36 de 36 na réplica. Por validar pela Frente 02 e por aplicar, com ordem do Director. No piloto, indicações e stock ficam de fora |

## 2. Os oito pontos pedidos

**Funções isoladas.** Stock, programa de indicação, documentos e certificados, disciplinas do cadastro (a pauta não as usa), despesas em relação ao fecho, MIDAS 2026 em relação ao Académico.

**Informação escrita mais de uma vez**

| Informação | Onde se repete |
|---|---|
| Preços | Cursos; Configurações › Emolumentos; Finanças › Preços; Académico › Regras e preços |
| Professores e funcionários | Operação › Professores; Configurações › Utilizadores; Configurações › Listas; nome livre na turma e na aula prática |
| Disciplina | Cadastro, e outra vez à mão na pauta e nas provas (`academico-views.js:428`) |
| Presença | Folha do professor em papel, depois o delegado ou a Direcção. O professor não marca presenças de aula (`academico-views.js:22`) |
| Despesa e factura | Registo no sistema e factura em papel, sem ficheiro anexo |
| Unidade e dias | Texto livre no contacto do CRM e nas escalas |

**Processos que deviam ser automáticos.** Baixa de stock com a entrega; bónus criado a partir da matrícula do indicado; lembrete de mensalidade preparado em grupo; abertura do processo de finalista; passagem de módulo por turma; próximo contacto do CRM; reconciliação com o extracto do banco; cópia externa diária, que hoje só corre a pedido.

**Menus duplicados ou mal arrumados**

| Assunto | Onde aparece | Proposta para a Fase 8 |
|---|---|---|
| Pagamentos | Recibos; Pagamentos; Finanças › Pagamentos e anulações; Académico › Confirmar | Gestão Financeira |
| Turmas | Menu Turmas; Académico › Turmas | Gestão Académica |
| Estágios | MIDAS 2026; Académico (Estágios, Escalas, Presenças) | Gestão de Estágios |
| Dívida | Devedores; Académico › Situação; Operação › Listas | Uma lista, com vistas por perfil |
| Listas e relatórios | Relatórios; Operação › Listas; CSV em seis ecrãs | Relatórios e Auditoria |
| Histórico | Finanças › Acessos; Configurações › Auditoria | Relatórios e Auditoria |
| Stock e Indicações | Dentro de Finanças | Património e Stock; Comercial |
| Preços | Quatro sítios | Um só: Gestão Financeira |

**Operações que podem causar perdas.** AUD-02, 04, 05, 08, 11, 12 e 17, mais as que já estão corrigidas e por publicar: pagamento sem forma (N-86) e inscrição incompleta (N-87). Também existem botões de reposição de dados em Configurações: «Repor dados de fábrica», com ligação, só limpa este computador; «Importar backup» e «Eliminar fecho» mexem na base.

**Funções que ainda não comunicam**

| De | Para | O que falta |
|---|---|---|
| Pagamento de uniforme | Stock | Saída do artigo |
| Matrícula | Indicação | Quem indicou, com ligação à ficha |
| Situação «concluído» e dívida zero | Documentos | Abrir o processo de certificado |
| Disciplinas e horários | Pauta | Escolher em vez de escrever |
| Despesas e devoluções | Fecho | Saldo do dia |
| Banco e TPA | Pagamentos | Referência conferida |
| Hospital | Escala e colocação | Limite de vagas por hospital |

**Dependências excessivas da Direcção.** Só ela confirma, fecha, publica notas, coloca em estágio, faz escalas, regista hospitais, marca provas, cria avisos, passa de módulo e decide transferências. A confirmação e o fecho são diários: são os que podem parar a unidade. Os restantes podem esperar um dia.

**Relatórios anteriores que não batem com o estado actual**

| Documento | O que diz | O que é |
|---|---|---|
| `MIDAS_CENTRAL.md`, tabelas | 010 por aplicar; oficial só com 001 a 009 e 011; nenhum módulo no nível 5; testes da v55 | v59 publicada; 001 a 019 na oficial; 38 funções no nível 5 |
| `MIDAS_CENTRAL.md`, problemas críticos | Comprovativos fora da cópia externa | Entram desde 1 Jan, 16h47 |
| `FASE_7.md` | v57 por validar | v59 publicada |
| `RISCOS.md` | Datado de 1 Jan, 16h40; não tem a N-85 nem o horário da cópia | Os dois riscos estão abertos |
| `PAINEL_POR_NIVEIS.md` | Função 3 à espera dos preços de sete cursos | O Director retirou esses cursos a 2 Jan, 11h43 |
| `PAINEL_POR_NIVEIS.md` | Funções 1, 2, 4, 6, 16, 20, 21, 24 e 30 no nível 5 | N-86 a N-88, N-93, AUD-05 e AUD-17: passam ao 4 (Frente 02) |
| `REGRAS_DE_COBRANCA.md` | 008 por aplicar | Aplicada a 1 Jan, 16h18 |
| `TESTES.md` | Nível 5: 18, 34 e 38, em secções diferentes | Vale a última: 38 |
| Instruções do projecto | Fase 6 e preços pendentes | Fase 7; preços oficiais desde 1 Jan |

**Regras novas que só a Direcção pode decidir:** comprovativo obrigatório nas despesas a partir de certo valor (AUD-04) (não feito) e um só bónus por pessoa indicada (AUD-11; já escrito na 022, com excepção para a Direcção, à espera da confirmação dela).

## 3. Comparação com os 11 departamentos

«Existe» traz o nível actual. Serve de comparação; não autoriza mudar os menus.

| Departamento | Existe | Falta ligar | Reorganizar | Desenvolver (nível 0) |
|---|---|---|---|---|
| 1. Painel Executivo | Painel, alertas e resumo semanal (5) | Banco, despesas e CRM num só quadro | Alertas e resumo saem de Operação | Metas por unidade, previsão de receita |
| 2. Comercial e CRM | Contactos, funil, mensagens (4); pré-matrícula por validar; indicações (5) | Site, CRM, matrícula e indicação | Indicações saem de Finanças | Próximo contacto, avisos de parados, origem e custo por campanha |
| 3. Secretaria | Matrícula, recibos, transferências, entrada do estudante (4 e 5) | Entrega de uniforme e cartão | Um balcão em vez de seis menus | Lista de tarefas do dia |
| 4. Gestão Académica | Turmas, disciplinas, horários, notas, presenças, módulos (5); práticas (4) | Disciplinas e horários com a pauta | Juntar Académico, Operação e Turmas | Presença pelo professor, passagem por turma |
| 5. Gestão de Estágios | Hospitais, colocação, escalas, presenças (5) | Vagas com colocação; presença com nota | Juntar MIDAS 2026 e Académico | Limite de vagas, avaliação pelo hospital |
| 6. Gestão Financeira | Pagamentos, fecho, preços, dívida, despesas, devoluções (4 e 5) | Despesas com fecho; banco com pagamentos | Um só sítio para preços e pagamentos | Reconciliação, aprovação e anulação de despesas, confirmação delegada |
| 7. Património e Stock | Artigos, entradas e saídas, mínimo (5) | Pagamento com entrega | Sai de Finanças | Equipamentos, contagem, transferência entre unidades |
| 8. Finalistas e Certificação | Aptidão pelos pagamentos; estado do certificado (5, como registo) | Notas, estágio, dívida e certificado | Junta MIDAS 2026 e Documentos | Defesa, júri, nota final, emissão do certificado |
| 9. Relatórios e Auditoria | 16 relatórios, 12 listas, auditoria e acessos (5) | Antes e depois de cada mudança | Junta três menus | Consulta completa da auditoria |
| 10. Administração | Instituição, listas, contas, cópias (4 e 5) | Funcionário com a sua conta | Preços saem daqui | Permissões por função, pessoal e salários (só se a Direcção quiser) |
| 11. Portal do Estudante | Sete blocos de consulta (5) | Avisos por WhatsApp | Nada urgente | Enviar comprovativo, pedir documentos |

**Leitura:** nenhum dos 11 começa do zero. O mais atrasado é Finalistas e Certificação; o que mais protege o dinheiro é Gestão Financeira.
