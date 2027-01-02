# Auditoria geral — matriz única das falhas

Actualizado a 1 Jan 2027 pela Frente 01. Versão testada: `integração v47`. Base: réplica isolada com as migrações 001 a 010 e dados marcados «TESTE».

- **Resolvida no ramo central** quer dizer: corrigida e com todos os testes da linha a passar nesta versão. **Nada está publicado nem aplicado na base oficial.**
- A validação independente da Frente 02 está em `TESTES.md` e `EVIDENCIAS.md`.
- Os ID das falhas (F-01 a F-38) são os números da auditoria de 1 Jan 2027. Os testes estão descritos em `VERIFICACOES_AUDITORIA.md`.

## Resumo

| Gravidade | Falhas | Resolvidas no ramo central | Por resolver |
|---|---|---|---|
| P0 — críticas | 11 | 11 | 0 |
| P1 — muito graves | 15 | 15 | 0 |
| P2 — graves | 10 | 10 | 0 |
| P3 — moderadas | 2 | 2 | 0 |
| **Total** | **38** | **38** | **0** |

As 33 correcções da auditoria foram verificadas uma a uma: são as falhas sem marca. As 5 com (+) estavam por construir e foram construídas na Fase 6.

## P0 — Críticas

| ID | Problema | Consequência | Causa identificada | Correcção | Ficheiro alterado | Teste | Resultado |
|---|---|---|---|---|---|---|---|
| F-01 | Registo de contas aberto a qualquer pessoa | Intrusão; caixa bloqueado por um desconhecido | Cada conta nova nascia activa, como Secretaria | Conta nova nasce desactivada e sem dados visíveis | migração 005; 006 | SEG-04 | Resolvida |
| F-02 | Secretaria altera o valor de um pagamento registado | Desvio de dinheiro | A política de escrita deixava actualizar qualquer campo | Um pagamento não muda: anula-se com motivo | 006 (valida_pagamento) | SEG-06 | Resolvida |
| F-03 | Secretaria confirma pagamentos em nome do Director | Anula o controlo da Direcção | A base não verificava quem confirmava | Só a Direcção confirma; a base escreve o estado inicial | 006; js/academico-data.js | SEG-08, FL-02, FL-03 | Resolvida |
| F-04 | A base aceita pagamentos negativos e fechos falsos | Contas adulteradas | Faltavam validações na base | Valor maior que zero; o fecho tem de coincidir com a soma dos pagamentos | 006; 009 | SEG-18, SEG-19 | Resolvida |
| F-05 | Sem internet, o recibo sai com número repetido | Recibo indevido e pagamento perdido | O navegador inventava o número quando a base não respondia | Sem número da base não há recibo; o pagamento entra antes de se imprimir | js/supabase-data.js | INT-01, INT-02, INT-03, INT-04, INT-05, INT-07 | Resolvida |
| F-06 | Subir a mensalidade reabre meses já pagos | Cobrança indevida e suspensão sem motivo | Os meses pagos eram contados ao preço de hoje | Cada pagamento vale pelo preço conhecido no dia em que foi feito | js/precos.js; js/cobranca.js; js/data.js; 008 | AN-10 | Resolvida |
| F-07 | A dívida do curso sai 7.500 Kz abaixo | 7.500 Kz por cobrar em cada estudante | O total do curso estava escrito à mão no catálogo | A dívida soma 17.500 + 18 × 12.500 = 242.500 Kz. O total mostrado no catálogo ainda diz 235.000 (MIDAS-FIN-002) | js/academico-data.js | FIN-01 | Resolvida |
| F-08 | O mesmo estudante tem dívidas diferentes conforme o ecrã | Não se sabe quanto cobrar | Dois cálculos de dívida em paralelo | Um só cálculo para Devedores, ficha, extracto e Situação | js/academico-data.js | FIN-12, FIN-13 | Resolvida |
| F-09 | Matrícula paga sem recibo | Dinheiro sem rasto no caixa | O valor ficava só na ficha | A matrícula paga gera sempre pagamento e recibo | js/app.js | FIN-02 | Resolvida |
| F-10 | Dados dos estudantes ficam no computador depois de sair | Exposição de dados pessoais | O navegador guardava toda a base | Com a base ligada, o navegador guarda só preferências e listas | js/data.js | PRV-01, PRV-02 | Resolvida |
| F-11 | Duas pessoas editam a mesma ficha e uma alteração perde-se | Perda de informação | Gravava-se a ficha inteira | Enviam-se só os campos alterados | js/supabase-data.js; 006 (fundir_estudante) | SIM-03 | Resolvida |

## P1 — Muito graves

| ID | Problema | Consequência | Causa identificada | Correcção | Ficheiro alterado | Teste | Resultado |
|---|---|---|---|---|---|---|---|
| F-12 | A mesma mensalidade paga-se duas vezes | Cobrança em duplicado | Sem regra de mês único | Recusa no ecrã e índice único na base | js/data.js; 006 | FIN-04, SIM-05 | Resolvida |
| F-13 | Aceita mensalidade parcial, valores absurdos e datas futuras | Contas erradas | Sem validação de valor e data | Só mensalidades inteiras, até ao que falta, e nunca com data futura | js/data.js; 006 | FIN-05, FIN-07, FIN-09, AN-07 | Resolvida |
| F-14 | Matrícula depois do fecho fica a meio | Ficha sem recibo | O fecho só era verificado depois de criar a ficha | Verifica-se primeiro; nada se grava | js/app.js | CX-02, EST-FIN | Resolvida |
| F-15 | Recibos apagam-se, mesmo de dias fechados | Fecho e base deixam de coincidir | Existia eliminação física | Só se anula, com motivo; fica na numeração | js/financas-app.js; 006 | CX-04, REC-05, FL-04, FL-05 | Resolvida |
| F-16 | Recibo definitivo antes da confirmação | Contraria a decisão do talão provisório | O documento não olhava para o estado | Talão provisório até a Direcção confirmar | js/components.js; js/financas.js | REC-03 | Resolvida |
| F-17 | Preços aprovados não estão no sistema | Valores cobrados ao lado do decidido | Catálogo incompleto | Valores de 31 Dez 2026 no sistema; lista com fonte em financeiro/PRECOS_OFICIAIS.md | js/data.js; 008 | FIN-10, FIN-11, AN-13 | Resolvida |
| F-18 | Desistente continua a acumular dívida | Dívida falsa | A cobrança não conhecia a desistência | A cobrança pára na data da desistência | js/data.js; js/academico-data.js | AN-18 | Resolvida |
| F-19 | O pagamento de um estágio serve para outro | Estágio sem pagamento | Procurava-se só a palavra «estágio» | O pagamento tem de ser do mesmo tipo de estágio | js/academico-data.js | AN-11 | Resolvida |
| F-20 | Professor e delegado sem lista de estudantes | Não conseguem trabalhar | O ecrã não usava a função da turma | Lista da turma sem telefone, BI nem valores | js/supabase-data.js | AC-12, AC-13 | Resolvida |
| F-21 (+) | Fecho de caixa por unidade não existe | Fechar uma unidade bloqueia as três | O fecho não guardava a unidade | Cada unidade fecha o seu caixa; diferença aceite: 0 Kz | 009; js/app.js; js/views.js | CX-03 | Resolvida |
| F-22 (+) | O estudante não consegue entrar no portal | Portal sem uso | Faltava a entrada real | Entrada com número e senha; no primeiro acesso confirma o BI e troca a senha | js/portal.js; 006; 007; função midas-acesso | POR-01, POR-03 | Resolvida |
| F-23 (+) | Não há ecrã para passar de módulo | Passagem feita fora do sistema | A regra existia sem ecrã | Operação → Passagem de módulo, com motivos de recusa, autor e data | js/operacao-app.js | AC-15, AN-21 | Resolvida |
| F-24 (+) | Um mês de práticas pago liberta todos | Práticas por cobrar | Bastava existir um pagamento | Cada mês com aulas gasta um mês pago | js/academico-data.js | AN-20 | Resolvida |
| F-25 | Entrada lenta com muitos estudantes | Secretaria parada à espera | A permissão era recalculada linha a linha | Permissão calculada uma vez por consulta; índice por estudante | 006; js/academico-data.js | PERF-100, PERF-500, PERF-1000, PERF-5000, PSEC-5000 | Resolvida |
| F-26 | A sessão não fecha aos 15 minutos | Computador aberto a terceiros | Sem controlo de inactividade | Sai aos 15 minutos sem uso | js/perfis.js | SES-01 | Resolvida |

## P2 — Graves

| ID | Problema | Consequência | Causa identificada | Correcção | Ficheiro alterado | Teste | Resultado |
|---|---|---|---|---|---|---|---|
| F-27 | «Exportar backup» não repõe tudo | Recuperação incompleta | A reposição esquecia fechos, contactos e registos | Repõe tudo, por ordem | js/supabase-data.js | BK-01, BK-02 | Resolvida |
| F-28 (+) | Sem bónus de indicação, despesas ou saldo líquido | Saldo real desconhecido | Por construir | Registo de bónus, despesas e devoluções; saldo por período e unidade | js/financas.js; js/financas-app.js | RC-16 | Resolvida |
| F-29 | Sem relatório de receitas por unidade | Direcção sem visão por unidade | Por construir | Relatório de receitas por unidade | js/views.js | RC-13 | Resolvida |
| F-30 | Aceita telefone «92», nascimento em 2099 e nome com 3.000 letras | Fichas inúteis | Formulário sem limites | Telefone de 9 algarismos, datas plausíveis, limite de texto | js/app.js | UI-03, UI-05, UI-06 | Resolvida |
| F-31 | O recibo sai em duas folhas | Papel e etiqueta sobre o título | Estilo de impressão | As duas vias numa folha | js/utils.js; js/components.js | REC-04 | Resolvida |
| F-32 | Recibo sem hora, módulo e quem confirmou | Recibo incompleto | Campos inexistentes | Campos acrescentados | js/components.js | REC-02 | Resolvida |
| F-33 | Notas acima de 20 | Notas erradas sem aviso | O valor era cortado em silêncio | Recusa com aviso | js/regras.js; js/academico-views.js | AN-17, AC-06 | Resolvida |
| F-34 | A Directora Administrativa vê o histórico | Contraria a decisão | Política larga de mais | Só o Director lê a auditoria | 006 | SEG-12 | Resolvida |
| F-35 | Todos os perfis vêem todas as páginas | Botões que a base recusa | Menu sem perfis | Menu e botões por perfil | js/perfis.js; js/views.js | PF-coord, PF-financeiro, PF-sec1, BT-coord, BT-financeiro, BT-sec1, UI-99 | Resolvida |
| F-36 | Ecrã em branco enquanto a base arranca | Parece avariado | Sem estado de espera | Mensagem «A abrir o sistema…» | js/supabase-data.js | INT-09 | Resolvida |

## P3 — Moderadas

| ID | Problema | Consequência | Causa identificada | Correcção | Ficheiro alterado | Teste | Resultado |
|---|---|---|---|---|---|---|---|
| F-37 | Actualizar a página apaga a matrícula por gravar | Trabalho repetido | Sem rascunho | Rascunho do formulário | js/app.js | INT-06 | Resolvida |
| F-38 | Erro ao mudar de página durante o fecho | Fecho não gravado, sem aviso | O ecrã antigo continuava a ser usado | Confirma-se a página antes de gravar | js/app.js | BT-director, BT-directora | Resolvida |

## Falhas novas, encontradas ao juntar o trabalho das três frentes

| ID | Gravidade | Problema | Correcção | Teste | Resultado |
|---|---|---|---|---|---|
| N-01 | P1 | Ao repor uma cópia, uma linha recusada fazia perder o lote inteiro e o ecrã dizia que correra bem | Repõe por lotes e anuncia as recusas (`js/supabase-data.js`) | BK-02, BK-03 | Resolvida |
| N-02 | P1 | A base recusava repor recibos anulados | A Direcção repõe anulados completos (006, 009) | BK-04 | Resolvida |
| N-03 | P2 | O rascunho da matrícula ficava no separador depois de terminar a sessão | Apaga-se ao sair (`js/supabase-data.js`, `js/perfis.js`) | N-21, na réplica | Resolvida |
| N-04 | P2 | Faltas importadas não contavam para a suspensão do estágio | Mesmo estado em todo o sistema (`js/importar-app.js`) | N-21, na réplica | Resolvida |
| N-05 | P2 | O Financeiro tinha botões que a base recusa | Botões por perfil (`js/views.js`) | BT-financeiro | Resolvida |
| N-06 | P2 | Ler os pagamentos de um transferido calculava a permissão linha a linha | Uma vez por consulta (007) | PSEC-5000 | Resolvida |
| N-07 | P1 | No portal, o estudante não via a inscrição nem os outros pagamentos (achado pela Frente 02, NAV-10B) | Lista de recibos com data, valor e estado (`js/portal.js`, `js/portal-modelo.js`) | POR-04 | Resolvida |
| N-08 | P1 | Em 2027 os recibos e matrículas saíam com o ano 2026 (Frente 02, OBS-01) | O ano vem da data; a contagem continua (`js/data.js`) | `test/data.test.js`, REC-08 | Resolvida |
| N-09 | P1 | Quem só tinha prestações futuras aparecia como devedor e podia receber uma cobrança por WhatsApp | Dívida é só o que já venceu, em todos os ecrãs, listas e documentos | FIN-12, FIN-20 | Resolvida |
| N-10 | P2 | O Coordenador tentava gravar mensagens-modelo e a base recusava (Frente 02, ERR-01) | Só grava quem a base autoriza (`js/supabase-data.js`) | Repetido pela Frente 02 na v41 | Resolvida |
| N-11 | P3 | Os ecrãs usavam azul-escuro e turquesa em vez das cores da marca | Uma só paleta (`css/midas-os.css`) | Revisão visual de 17 ecrãs | Resolvida |
| N-12 | P1 | Relatórios e cartões de Pagamentos contavam dinheiro ainda por confirmar | Só contam valores confirmados pela Direcção | RC-16 | Resolvida |
| N-13 | P1 | Com a 010, um envio de milhares de pagamentos esgotava a memória da base | Um bloqueio por tabela em vez de um por linha (`010_numeracao_anual.sql`) | Carga de 5.000 pagamentos; 20 postos em paralelo | Resolvida |
| N-14 | P2 | Depois de uma quebra de ligação, o pagamento chegava à base mas o ecrã ficava sem o número | O ecrã vai buscar o número (`js/supabase-data.js`) | INT-07, INT-08 | Resolvida |
| N-15 | P1 | O cartão de entrada do portal não contava a dívida anterior (Frente 02, CON-04) | Usa o valor da conta (`js/portal-modelo.js`) | CON-04, repetido pela Frente 02 | Resolvida |
| N-16 | P2 | A reposição anunciava como recusados registos iguais aos da base (Frente 02, REP-01) | Não reenvia o que já lá está igual | REP-01, repetido pela Frente 02 | Resolvida |
| N-17 | P1 | Os gráficos de receita do painel somavam dinheiro por confirmar e anulado (Frente 02, REC-03) | Usam só pagamentos confirmados (`js/views.js`) | `test/turmas-dashboard.test.js`; falta repetir o teste da Frente 02 | Corrigida, por testar |
| N-18 | P1 | Em modo noite, as tabelas tinham linhas brancas com texto claro e os títulos das janelas não se liam | Cada cor sai de uma variável com valor de noite (`css/midas-os.css`) | Revisão de 17 ecrãs; teste que recusa variáveis sem definição | Corrigida, por testar |
| N-19 | P3 | Nos ficheiros exportados, contagens saíam como dinheiro («46,00») | Colunas de contagem em número inteiro (`js/exportar.js`, `js/operacao-app.js`) | `test/exportar.test.js`; 135 ficheiros comparados | Resolvida |
| N-20 | P3 | Sem resposta da base saíam dois avisos contrários, e imprimia-se o talão sem número (Frente 02, OBS-02) | Um só aviso; só se imprime com número (`js/views.js`, `js/operacao-app.js`) | Corte simulado na réplica; falta repetir o teste da Frente 02 | Resolvida; confirmada pela Frente 02 na v48 |
| N-21 | P3 | Quem escolhia o modo noite mudava o ecrã dos outros utilizadores | Preferência de cada computador (`js/app.js`) | N-21, na réplica | Resolvida |
| N-22 | P1 | Duas gravações seguidas da mesma linha podiam chegar trocadas à base, que ficava com a mais antiga; reverter uma importação de matrículas dizia «feito» sem repor módulo e estado (Frente 02, REV-01) | Cada gravação espera pela anterior da mesma linha, também na fila sem ligação (`js/supabase-data.js`); o lote guarda logo os dados anteriores e a reversão recusa se não os tiver (`js/importar-app.js`) | Respostas fora de ordem, na réplica: 5 situações falhavam na v48 e passam na v49; `test/ordem-gravacoes.test.js` | Resolvida; confirmada pela Frente 02 na v49 |
| N-23 | P1 | Dois computadores que alteravam a mesma linha (registo, candidato, emolumento, curso, estágio) ou as configurações: a última gravação apagava em silêncio a da outra pessoa; quem eliminava um registo via-o voltar | Cada gravação junta só o que mudou ao que está na base e repete se outra pessoa gravou entretanto; um registo eliminado não volta e a alteração fica nas falhas (`js/supabase-data.js`) | Na réplica, 9 situações falhavam na v49 e passam na v50; 12 gravações no mesmo instante sem perdas; `test/ordem-gravacoes.test.js` | Resolvida; confirmada pela Frente 02 na v55 |
| N-24 | P2 | A mudança de um preço ou de uma configuração só chegava aos outros computadores depois de sair e entrar; uma leitura a meio de uma gravação tirava-a do ecrã | As listas de preços, cursos, candidatos e configurações actualizam-se com as restantes; a leitura conserva o que se gravou entretanto e espera se houver um formulário aberto | SIN-3, SIN-7 e SIN-12, na réplica | Resolvida; confirmada pela Frente 02 na v55 |
| N-25 | P1 | O delegado via «Pode assistir» em quem está suspenso, e «Práticas por pagar» em quem pagou, porque não lê pagamentos (Frente 02, DEL-01 e DEL-02) | O ecrã pergunta à base só dois sim ou não por estudante; sem resposta, não deixa marcar presente (`js/academico-views.js`) | 5 verificações na réplica, com a migração 011 | Resolvida; confirmada pela Frente 02 na v55 |
| N-26 | P2 | A Secretaria de uma unidade lia pela base documentos de estudantes de outra, sem o nome (Frente 02, DOC-03) | Regra por unidade do estudante, na migração 011 | 34 verificações de acesso, em réplica (Frente 03) | Resolvida; confirmada pela Frente 02 na v55 |
| N-27 | P3 | Matrículas sem data apareciam no painel como «janeiro de 2001» | «Sem data» (`js/utils.js`) | `test/data.test.js` | Resolvida |
| N-28 | P1 | Coordenadores, professor e delegado viam «Suspenso» ou «Com dívida» em quem pagou: o perfil não lê pagamentos e o ecrã fazia a conta sem eles (a mesma causa da N-25, noutros ecrãs) | A Situação pergunta à base só se pode ou não assistir; Turmas, ficha, lista impressa e CSV deixam de mostrar contas a esses perfis (`js/academico-views.js`, `js/views.js`) | 18 verificações na réplica; 8 perfis ou ecrãs falhavam na v52 | Resolvida; confirmada pela Frente 02 na v55 |
| N-29 | P2 | A data «Válida até» de uma excepção era guardada e ignorada: vencida, continuava a libertar o estudante | Vale até ao próprio dia, no ecrã (`js/academico-data.js`) e na base (011) | `test/conta-corrente.test.js`; 1.848 comparações entre ecrã e base | Resolvida; confirmada pela Frente 02 na v55 |
| N-30 | P3 | Um número de WhatsApp incompleto abria uma conversa inválida | Com menos de 9 algarismos não há ligação (`js/utils.js`) | `test/data.test.js` | Resolvida |
| N-31 | P2 | Um aviso a uma turma, curso, unidade ou hospital mal escrito guardava-se e não chegava a ninguém; quem não tem turma na ficha não recebia os da sua | O nome tem de existir e a lista dos certos aparece (`js/academico-views.js`); o portal usa a mesma regra de turma (`js/portal-modelo.js`) | `test/portal.test.js` e portal na réplica | Resolvida; confirmada pela Frente 02 na v55 |
| N-32 | P2 | «Aptidão para Defesa» exigia o pagamento de certificados e declaração, que não têm emolumento desde 31 Dez; contava dinheiro por confirmar e anulado; um exame de recurso valia como exame prático; e ignorava o estágio registado em Académico | Critérios acertados; só conta o confirmado; lê as colocações do Académico (`js/data.js`, `js/views.js`) | `test/data.test.js` | Resolvida; confirmada pela Frente 02 na v55 |
| N-33 | P3 | Duplo clique em «Gerar matrícula» com um estudante parecido: o segundo clique caía fora do aviso e fechava-o, sem matrícula nem mensagem (achada pela Frente 02 na simulação) | Durante 0,6 segundos depois de abrir, a janela não se fecha por um clique fora (`js/components.js`, v56). Repetida na v55 e corrigida na v56; confirmada pela Frente 02 |  |  |
| N-34 | P2 | Devolver parte de um uniforme, inscrição ou outro emolumento deixava a conta do estudante sempre «a conferir» (Frente 02, simulação) | A devolução pede o recibo de origem e abate nesse emolumento; não pode passar do que resta do recibo (`js/cobranca.js`, `js/financas-app.js`). Devolver uma mensalidade, ou um recibo que junta mensalidade e emolumento, continua «a conferir», de propósito. O portal só acompanha quando `portal_dados` devolver o recibo de origem. v57; confirmada pela Frente 02 |  |  |
| N-35 | P3 | «Registar indicação» abria sem valor e aceitava qualquer bónus | Abre com 10.000 Kz e só a Direcção o muda. v57; confirmada pela Frente 02 |  |  |
| N-36 | P1 | Fechar o separador sem sair e voltar depois dos 15 minutos entrava sem senha. Está na v55 publicada | A última actividade fica guardada no navegador e é vista antes de abrir; passados 15 minutos, pede a senha (`js/perfis.js`, `js/supabase-data.js`). v57; confirmada pela Frente 02 na réplica |  |  |
| N-37 | P1 | Com dois separadores, o parado terminava a sessão do outro, que continuava a mostrar o ecrã sem gravar. Está na v55 publicada | A actividade é comum aos separadores; se a sessão terminar num, o outro volta logo à entrada. v57; confirmada pela Frente 02 na réplica |  |  |
| N-38 | P2 | A Secretaria podia editar e remover turmas de outras unidades, e perder os estudantes que não vê | Botões só nas turmas da sua unidade, e só essa unidade ao criar. Na base, a 013 recusa. v57; confirmada pela Frente 02 na réplica |  |  |
| N-39 | P2 | A importação dava como pronta uma linha de outra unidade | A linha fica recusada com o motivo (`js/importar.js`). v57; confirmada pela Frente 02 na réplica |  |  |
| N-40 | P3 | Apagar uma turma deixava as aulas soltas no horário | O aviso diz quantas aulas saem e elas são apagadas antes da turma; mudar o nome de uma turma com aulas fica impedido. v57; confirmada pela Frente 02 na réplica |  |  |
| N-41 | P3 | Observações dos manuais: senha própria sem botão, total do mês visível à Secretaria, botões de cursos sem permissão, presenças cortadas no telemóvel, campos obrigatórios sem sinal, textos | Corrigidas nos ecrãs. v57; falta a confirmação da Frente 02. A 375 px, «Justificada» pode perder a última letra com nomes compridos: acertar na versão seguinte |  |  |
| N-42 | P3 | Com um pagamento sem número, a Caixa dizia «há diferenças» com 0 Kz de diferença e sem a causa | Diz «0 Kz de diferença, com recibos por rever» e quantos pagamentos estão sem número. v58, confirmada pela Frente 02; por publicar |  |  |
| N-43 | P3 | A Directora via «Eliminar» num fecho de caixa, que só o Director-Geral pode fazer | O botão só aparece ao Director-Geral. v58, confirmada pela Frente 02; por publicar |  |  |
| N-44 | P2 | A saída do sistema não ficava no histórico de acessos | O botão «Terminar sessão» e o fim por inactividade esperam que a base receba o registo, no máximo 3 segundos (`js/perfis.js`). Provado com a base lenta e sem resposta. v58, confirmada pela Frente 02; por publicar |  |  |
| N-45 | P3 | No primeiro acesso ao portal, o botão continua activo enquanto o pedido corre: mais de dez pedidos em cerca de 15 segundos (1 Jan 2027, base oficial, ficha fictícia) | Corrigida na v59, confirmada pela Frente 02 na internet e por publicar: um pedido de cada vez; campo vazio e falta de rede têm mensagem própria |  |  |
| N-46 | P3 | A confirmação do BI no primeiro acesso não tem limite de tentativas; já exige a senha provisória | Migração 015 (10 tentativas) confirmada no midas-staging, com a mensagem no portal da v59. Aplicar só depois da v59 publicada e com autorização |  |  |
| N-47 | P3 | Em «Entrada dos estudantes», a senha provisória continuava no ecrã ao procurar outro estudante e só mostrava o número: podia ser entregue à pessoa errada | Corrigida na v59, confirmada pela Frente 02 na internet; por publicar: o cartão mostra o nome e sai ao procurar outro estudante |  |  |
| N-48 | P1 | Mudar o nome de um curso perde a ligação aos estudantes, às turmas e às dívidas: o ecrã grava ficha a ficha, a base recusa alterar os pagamentos e os registos académicos não mudam (auditoria operacional de 1 Jan 2027) | Corrigida na v59, com ensaio próprio; confirmada pela Frente 02: mudança numa só operação na base (016); os pagamentos ficam com o nome da época e as dívidas iguais |  |  |
| N-49 | P1 | Um curso com estudantes matriculados pode ser eliminado (auditoria operacional de 1 Jan 2027) | Corrigida na v59, com ensaio próprio; confirmada pela Frente 02: recusa no ecrã e na base; o curso passa a inactivo |  |  |
| N-50 | P1 | Uma unidade com estudantes pode ser retirada das listas (auditoria operacional de 1 Jan 2027) | Corrigida na v59, com ensaio próprio; confirmada pela Frente 02: recusa no ecrã e na base, com a contagem do que depende da unidade |  |  |
| N-51 | P1 | Um pagamento com data antiga deixa o caixa desse dia por fechar e bloqueia a Secretaria (auditoria operacional de 1 Jan 2027) | Corrigida na v59, com ensaio próprio; confirmada pela Frente 02: a Secretaria recua no máximo 7 dias e confirma; a Direcção é avisada; o caixa antigo não bloqueia |  |  |
| N-52 | P1 | O valor de um artigo pode ser mudado no acto do pagamento, fora da tabela oficial (auditoria operacional de 1 Jan 2027) | Corrigida na v59, com ensaio próprio; falta a confirmação da Frente 02: valor nunca acima do preço oficial; em partes só com confirmação. A 018 faz a base recusar o que passa a tabela. O pagamento entra sempre por confirmar e o ecrã de confirmação assinala o valor diferente do oficial |  |  |
| N-53 | P1 | O mesmo BI pode ser matriculado mais de uma vez, também em Secretarias diferentes: o sistema só avisa (auditoria operacional de 1 Jan 2027) | Corrigida na v59, com ensaio próprio; confirmada pela Frente 02: recusa no ecrã e na base, sem revelar de quem é a ficha da outra unidade |  |  |
| N-54 | P2 | Aceita BI com formato inválido (auditoria operacional de 1 Jan 2027) | Corrigida na v59, com ensaio próprio; confirmada pela Frente 02: 9 algarismos, 2 letras e 3 algarismos; outro documento só quando declarado |  |  |
| N-55 | P2 | Aceita matrícula com data futura (auditoria operacional de 1 Jan 2027) | Corrigida na v59, com ensaio próprio; confirmada pela Frente 02: recusa no ecrã e na base |  |  |
| N-56 | P2 | Há dois menus de estágios, com dados separados (auditoria operacional de 1 Jan 2027) | Corrigida na v59, com ensaio próprio; confirmada pela Frente 02: uma só fonte, as colocações; o separador do «MIDAS 2026» só lê |  |  |
| N-57 | P1 | No menu antigo, um estudante é colocado em estágio sem pagamento nem situação regular (auditoria operacional de 1 Jan 2027) | Corrigida na v59, com ensaio próprio; falta a confirmação da Frente 02: o menu antigo deixou de gravar e a base recusa linhas novas; a 018 faz a base conferir os requisitos, e só a Direcção coloca |  |  |
| N-58 | P1 | A importação antiga, nas Configurações, não segue as regras financeiras da nova (auditoria operacional de 1 Jan 2027) | Corrigida na v59, com ensaio próprio; confirmada pela Frente 02: retirada; fica só «Importar do Excel» |  |  |
| N-59 | P2 | Aceita palavras-passe de 6 caracteres sem outra exigência (auditoria operacional de 1 Jan 2027) | Corrigida na v59, com ensaio próprio; confirmada pela Frente 02: 8 caracteres, com letras e números, no ecrã, no portal e na função da base |  |  |
| N-60 | P2 | Faltam seis tipos de pagamento na tabela: Estágio de Observação, Actualização de módulo, Exame de recurso, Segunda chamada, Falta no estágio e Multa por atraso (auditoria operacional de 1 Jan 2027) | Aplicada na base oficial a 1 Jan 2027, 18h21, com autorização do Director; falta a confirmação da Frente 02 |  |  |
| N-61 | P1 | Com mais de 1.000 linhas numa tabela, o ecrã podia repetir umas e deixar outras de fora, sem aviso, quando muitas linhas tinham a mesma hora (importação, reposição de cópia): relatórios com totais errados. A base guardava tudo certo. Encontrada pela Frente 02 no ensaio dos 10.000 pagamentos; existe também na v57 e na v58 | Corrigida na v59: leitura por páginas com ordem única. Ensaio próprio com 10.000 pagamentos da mesma hora: 10.000 no ecrã, sem repetidos, diferença de 0 Kz; confirmada pela Frente 02 |  |  |
| N-62 | P1 | Renomear um curso com 500 estudantes e 10.000 pagamentos fechava o separador do navegador (Frente 02) | Corrigida na v59 pela mesma operação da N-48: 500 estudantes em menos de 1 segundo, dívidas iguais; confirmada pela Frente 02 |  |  |
| N-63 | P1 | Mudar o nome de uma turma ou disciplina solta notas, presenças, provas e avisos, ligados pelo nome (Frente 01, na leitura do código) | Corrigida na v59, com ensaio próprio; confirmada pela Frente 02: identificador permanente (017) |  |  |
| N-64 | P1 | Guardar uma turma e importar um ficheiro gravam linha a linha: uma interrupção deixa metade feita (Frente 01) | Corrigida na v59, com ensaio próprio; confirmada pela Frente 02: cada pedido entra inteiro ou não entra (017) |  |  |
| N-65 | P1 | Sem espaço no navegador, o que falta enviar perde-se sem aviso (Frente 01) | Corrigida na v59, com ensaio próprio; confirmada pela Frente 02. Limite: fechar a página à força sem rede nem espaço perde o que falta enviar |  |  |
| N-66 | P1 | Mudar o nome de uma turma, ou do curso nas turmas sem registo, escondia as presenças das aulas (Frente 01; existe na v57 e na v58) | Corrigida na v59, com ensaio próprio; confirmada pela Frente 02: a presença acompanha a turma |  |  |
| N-67 | P1 | Duas pessoas a lançar ao mesmo tempo a mesma presença ou nota criavam duas linhas (Frente 01; existe na v57 e na v58) | Corrigida na v59, com ensaio próprio; confirmada pela Frente 02: uma linha por estudante |  |  |
| N-68 | P1 | Guardar a pauta ou as presenças repunha valores antigos por cima dos que outra pessoa acabara de gravar (Frente 01, na leitura do código; a Frente 02 não a reproduziu na v57) | Corrigida na v59, com ensaio próprio; confirmada pela Frente 02: só segue o que se alterou no ecrã |  |  |
| N-69 | P1 | Duas pessoas na mesma turma: a segunda tirava o estudante que a primeira juntara. Nasceu na correcção da N-64, nunca publicada (Frente 01) | Corrigida na v59, com ensaio próprio; confirmada pela Frente 02: seguem só as diferenças |  |  |
| N-70 | P1 | Ao voltar à janela, a actualização automática apagava o que se escrevia na pauta, nas presenças e na importação, sem aviso (Frente 01; existe na v57 e na v58) | Corrigida na v59, com ensaio próprio; confirmada pela Frente 02: a página não se redesenha com texto por guardar |  |  |
| N-71 | P2 | Dois funcionários mudam o mesmo campo da ficha: fica o último, sem aviso (Frente 02; existe na v57 e na v58) | Corrigida na v59, com ensaio próprio; confirmada pela Frente 02: quem grava depois é avisado do valor anterior |  |  |
| N-72 | P3 | Sem espaço no navegador e sem internet, um aviso dizia que os dados estavam no servidor (Frente 02; existe na v57) | Corrigida na v59; falta a confirmação da Frente 02 |  |  |
| N-73 | P2 | Retirar um lote com uma linha em uso marcava-o «Revertido» e deixava-a sem forma de sair (Frente 02) | Corrigida na v59, com ensaio próprio; confirmada pela Frente 02 |  |  |
| N-74 | P2 | Com internet lenta, as presenças marcadas e não guardadas apagavam-se quando chegava a resposta da base (Frente 02) | Corrigida na v59, confirmada pela Frente 02 na réplica e pela internet |  |  |
| N-75 | P2 | Mudar de turma, data, separador ou menu perdia sem aviso as presenças e as notas por guardar (Frente 02) | Corrigida na v59: pergunta antes de sair; confirmada pela Frente 02 na réplica e pela internet |  |  |
| N-76 | P1 | Fechar a página antes da resposta da base perdia a gravação sem aviso: notas, presenças e fichas (Frente 02) | Corrigida na v59: a gravação fica escrita no navegador até haver resposta; confirmada pela Frente 02 na réplica |  |  |
| N-77 | P2 | Um pagamento feito sem internet e recusado depois dava um aviso sem nome nem motivo, e a Secretaria não o conseguia ver (Frente 02) | Corrigida na v59: lista «Recusas por tratar» para todos os perfis; confirmada pela Frente 02 na réplica e pela internet |  |  |
| N-78 | P2 | No Painel, «Receita por curso» mostrava só os oito maiores cursos sem o dizer, e a soma ficava abaixo do recebido (Frente 02) | Corrigida na v59: o resto soma-se em «Outros cursos», e as listas limitadas dizem quantas linhas mostram; confirmada pela Frente 02 |  |  |
| N-79 | P2 | Importar um segundo ficheiro enquanto o primeiro gravava não fazia nada nem avisava (Frente 02) | Corrigida na v59: uma importação de cada vez, com o ecrã a dizê-lo; confirmada pela Frente 02 |  |  |
| N-80 | P1 | Repor uma cópia dizia «restaurado» antes de acabar e podia ficar a meio sem aviso (Frente 02) | Corrigida na v59: andamento à vista, continua depois de interrompida e só diz que acabou quando a base confirma; confirmada pela Frente 02 |  |  |
| N-81 | P2 | No telemóvel, «Devedores» prendia com milhares de fichas (Frente 02) | Corrigida na v59: 200 linhas com a nota do que falta; totais e CSV com a lista toda; confirmada pela Frente 02 |  |  |
| N-82 | P2 | «Guardar fecho» fechava a unidade que estivesse na lista quando a base respondia, e não a pedida (Frente 02) | Corrigida na v59: vale o que estava no ecrã no clique, com os campos parados; confirmada pela Frente 02 em 44ff57a |  |  |
| N-83 | P2 | Com o relógio do computador adiantado mais de uma hora, a sessão era renovada a cada pedido até o serviço recusar, e a pessoa voltava à entrada (Frente 02) | Corrigida na v59: o fim conta-se pelo relógio local, com aviso do desvio; excesso de pedidos é para esperar; a fila repete a cada 90 segundos. Confirmada pela Frente 02 em ddc895d |  |  |
| N-84 | P3 | Devolução de um recibo importado em minúsculas mostrava «Conta a conferir» sem diferença de dinheiro (Frente 02) | Corrigida na v59: a comparação ignora maiúsculas. Confirmada pela Frente 02 em ddc895d |  |  |
| N-85 | P1 | Cada página aberta relê tudo a cada 90 segundos; com muitos dados, esgota o plano gratuito da base e pode parar todas as unidades (Frente 01 e 02) | Aberta em todas as versões. Tem de ficar resolvida antes dos estudantes reais |  |  |

## Melhoria P4

Com 10.000 estudantes, a lista Situação demora mais do que os 3 s definidos como limite (teste PERF-10000: passa). Com 5.000 cumpre.
