# Fichas das falhas da versão 59

Pedidas pela Direcção a 1 Jan 2027, 18h22. Redigidas pela Frente 01; o estado final é o que a Frente 02 confirmou até 2 Jan 2027, 10h20.
«Confirmada» quer dizer que passou na equipa de testes, no ambiente indicado. **A v59 está publicada desde 2 Jan 2027, 10h22, com 015 a 019 na base oficial.**
Limite da 018: a Direcção, num pedido directo à base com um número inventado ou marcado como importado, passa sem conferência de preço; é assim que se repõem cópias e se importa histórico.
Os testes N-48a a N-60 estão no ensaio de estabilidade da Frente 02; «c0184f5» é a versão 59 antes das correcções. «v57» é o código publicado.

## N-48

| Campo | |
|---|---|
| Gravidade | Grave |
| Responsável | Frente 01 e 03 |
| Causa | O ecrã gravava a mudança ficha a ficha e as ligações eram feitas pelo nome do curso |
| Correcção | Uma só operação na base (016); identificador permanente em cada registo (017) |
| Evidência anterior | Confirmada pela Frente 02 no código c0184f5 (N-48a a N-48f) |
| Evidência posterior | Ensaio próprio: 500 estudantes em 0,4 s; dívida 124.250.000 Kz igual antes e depois |
| Teste de regressão | N-48a a N-48f; `test/data.test.js` |
| Estado final | Corrigida na v59 e confirmada pela Frente 02 em f69d4f0, na réplica e pela internet |

## N-49

| Campo | |
|---|---|
| Gravidade | Grave |
| Responsável | Frente 01 e 03 |
| Causa | Nada verificava se o curso tinha estudantes antes de o apagar |
| Correcção | O ecrã e a base recusam; o curso passa a inactivo |
| Evidência anterior | Confirmada no c0184f5 (N-49a, N-49b) |
| Evidência posterior | Ensaio próprio: recusa, com a contagem do que depende do curso |
| Teste de regressão | N-49a, N-49b |
| Estado final | Corrigida na v59 e confirmada pela Frente 02 em f69d4f0, na réplica e pela internet |

## N-50

| Campo | |
|---|---|
| Gravidade | Grave |
| Responsável | Frente 01 e 03 |
| Causa | A lista de unidades era texto livre, sem ligação aos registos |
| Correcção | O ecrã e a base recusam; mudar o nome passa a ser uma operação única (017) |
| Evidência anterior | Confirmada no c0184f5 (N-50a, N-50b) |
| Evidência posterior | Ensaio próprio: recusa, com a contagem |
| Teste de regressão | N-50a, N-50b; `test/nomes.test.js` |
| Estado final | Corrigida na v59 e confirmada pela Frente 02 em f69d4f0, na réplica e pela internet |

## N-51

| Campo | |
|---|---|
| Gravidade | Grave |
| Responsável | Frente 01 e 03 |
| Causa | Um pagamento com data antiga abria um dia de caixa por fechar, e esse dia bloqueava a Secretaria |
| Correcção | Limite de 7 dias para a Secretaria e 366 para a Direcção; aviso à Direcção; o dia antigo não bloqueia |
| Evidência anterior | Confirmada no c0184f5 (N-51a a N-51c) |
| Evidência posterior | Ensaio próprio: recusa, e o caixa de hoje continua a trabalhar |
| Teste de regressão | N-51a a N-51c; `test/data.test.js` |
| Estado final | Corrigida na v59 e confirmada pela Frente 02 em f69d4f0, na réplica e pela internet |

## N-52

| Campo | |
|---|---|
| Gravidade | Grave |
| Responsável | Frente 01 (ecrã), 03 (base) |
| Causa | O valor do artigo era livre no acto do pagamento |
| Correcção | O ecrã recusa acima do preço oficial; em partes só depois de confirmar. A 018 faz a base recusar o que passa a tabela de Finanças, também num pedido directo |
| Evidência anterior | Confirmada no c0184f5 (N-52a a N-52c) |
| Evidência posterior | Ensaio próprio no ecrã: 20.000 Kz de inscrição recusados; 1 Kz só entra depois de confirmado como parte |
| Teste de regressão | N-52a a N-52c; `test/precos-app.test.js` |
| Estado final | Corrigida no ecrã e, com a 018, também na base: a Frente 02 passou-a na réplica e em pedidos directos pela internet; repetida na versão final da 018, 12 de 12 nos dois ambientes |

## N-53

| Campo | |
|---|---|
| Gravidade | Grave |
| Responsável | Frente 01 e 03 |
| Causa | O BI repetido só dava um aviso, e a Secretaria não vê as outras unidades |
| Correcção | Documento único na base, em todas as unidades; a recusa não diz de quem é a ficha |
| Evidência anterior | Confirmada no c0184f5 (N-53a a N-53d) |
| Evidência posterior | Ensaio próprio: segunda Secretaria recusada, 0 fichas criadas |
| Teste de regressão | N-53a a N-53d |
| Estado final | Corrigida na v59 e confirmada pela Frente 02 em f69d4f0, na réplica e pela internet |

## N-54

| Campo | |
|---|---|
| Gravidade | Média |
| Responsável | Frente 01 e 03 |
| Causa | O campo aceitava qualquer texto |
| Correcção | 9 algarismos, 2 letras e 3 algarismos; outro documento só quando declarado |
| Evidência anterior | Confirmada no c0184f5 (N-54a a N-54c) |
| Evidência posterior | Ensaio próprio: «123» recusado |
| Teste de regressão | N-54a a N-54c |
| Estado final | Corrigida na v59 e confirmada pela Frente 02 em f69d4f0, na réplica e pela internet |

## N-55

| Campo | |
|---|---|
| Gravidade | Média |
| Responsável | Frente 01 e 03 |
| Causa | A data não era verificada |
| Correcção | O ecrã e a base recusam data futura |
| Evidência anterior | Confirmada no c0184f5 (N-55a, N-55b) |
| Evidência posterior | Ensaio próprio: data de 2028 recusada |
| Teste de regressão | N-55a, N-55b |
| Estado final | Corrigida na v59 e confirmada pela Frente 02 em f69d4f0, na réplica e pela internet |

## N-56

| Campo | |
|---|---|
| Gravidade | Média |
| Responsável | Frente 01 e 03 |
| Causa | Dois menus gravavam em tabelas diferentes |
| Correcção | Uma só fonte, as colocações; o separador do «MIDAS 2026» só lê |
| Evidência anterior | Frente 02: tabela `estagios` e registos «colocacao» separados |
| Evidência posterior | Ensaio próprio: o separador mostra as mesmas colocações e leva a Académico e Estágios |
| Teste de regressão | N-56 |
| Estado final | Corrigida na v59 e confirmada pela Frente 02 em f69d4f0, na réplica e pela internet |

## N-57

| Campo | |
|---|---|
| Gravidade | Grave |
| Responsável | Frente 01 (ecrã), 03 (base) |
| Causa | O menu antigo gravava sem avaliar os requisitos |
| Correcção | O menu antigo deixou de gravar e a base recusa linhas novas. A 018 faz a base recusar uma colocação por pagar, com mensalidade em atraso ou de estudante suspenso |
| Evidência anterior | Frente 02: colocado com «0 de 70000 Kz confirmados» |
| Evidência posterior | Ensaio próprio: o menu antigo já não coloca |
| Teste de regressão | N-57a, N-57b |
| Estado final | Corrigida no ecrã e, com a 018, também na base: a Frente 02 passou-a na réplica e em pedidos directos pela internet; repetida na versão final da 018, 12 de 12 nos dois ambientes |

## N-58

| Campo | |
|---|---|
| Gravidade | Grave |
| Responsável | Frente 01 |
| Causa | A importação antiga, nas Configurações, tinha regras próprias |
| Correcção | Retirada; fica só «Importar do Excel» |
| Evidência anterior | Frente 02: entraram «Estágio Curricular» de 1 Kz e «Artigo Inventado» de 777 Kz |
| Evidência posterior | Ensaio próprio: o separador já não existe |
| Teste de regressão | N-58 |
| Estado final | Corrigida na v59 e confirmada pela Frente 02 em f69d4f0, na réplica e pela internet |

## N-59

| Campo | |
|---|---|
| Gravidade | Média |
| Responsável | Frente 01 e 03 |
| Causa | Só se contavam 6 caracteres |
| Correcção | 8 ou mais caracteres, com letras e números, no ecrã, no portal e na função da base |
| Evidência anterior | Frente 02: aceites 123456, aaaaaaaa, 12345678 e password1 |
| Evidência posterior | `password1` cumpre a regra e continua aceite; as outras três são recusadas |
| Teste de regressão | N-59 |
| Estado final | Corrigida na v59 e confirmada pela Frente 02 em f69d4f0, na réplica e pela internet |

## N-60

| Campo | |
|---|---|
| Gravidade | Média |
| Responsável | Frente 03 |
| Causa | A base oficial nasceu de um catálogo sem estes seis tipos |
| Correcção | Acrescentados na base oficial a 1 Jan 2027, 18h21, com autorização do Director e cópia antes |
| Evidência anterior | 20 tipos de pagamento |
| Evidência posterior | 26 tipos; os 20 anteriores iguais; 0 pagamentos |
| Teste de regressão | N-60 |
| Estado final | Aplicada na base oficial; a Frente 02 confirmou os seis tipos na base de testes. Na oficial conferiu-se só por leitura |

## N-61

| Campo | |
|---|---|
| Gravidade | Grave |
| Responsável | Frente 01 |
| Causa | A leitura por páginas não tinha ordem única: linhas com a mesma hora repetiam-se ou faltavam |
| Correcção | Ordem por hora e identificador |
| Evidência anterior | Frente 02: 11.618 linhas no ecrã, só 10.676 diferentes; 172.783.046 Kz contra 171.691.548 Kz na base |
| Evidência posterior | Ensaio próprio: 10.000 pagamentos da mesma hora, 10.000 diferentes, 0 Kz de diferença |
| Teste de regressão | `testes-volume.mjs` |
| Estado final | Corrigida na v59 e confirmada pela Frente 02 em f69d4f0, na réplica com 10.000 pagamentos, e pela internet com 2.000, em 2b55654 |

## N-62

| Campo | |
|---|---|
| Gravidade | Grave |
| Responsável | Frente 01 e 03 |
| Causa | A mudança de nome gravava milhares de linhas, uma a uma, no navegador |
| Correcção | A mesma operação única da N-48 |
| Evidência anterior | Frente 02: o separador do navegador fechava com 500 estudantes e 10.000 pagamentos |
| Evidência posterior | Ensaio próprio: 0,4 s, com a janela aberta |
| Teste de regressão | `testes-volume.mjs` |
| Estado final | Corrigida na v59 e confirmada pela Frente 02 em f69d4f0, na réplica com 10.000 pagamentos, e pela internet com 2.000, em 2b55654 |

## N-63

| Campo | |
|---|---|
| Gravidade | Grave |
| Responsável | Frente 01 e 03 |
| Causa | Turmas, disciplinas e unidades estavam ligadas pelo nome: mudar o nome de uma turma ou disciplina soltava notas, presenças, provas e avisos |
| Correcção | Identificador permanente e operação única (017); uma turma com histórico não se apaga |
| Evidência anterior | Reproduzida pela Frente 02 no 82be8e7: o nome novo deixa nota, presença, prova e aviso no antigo |
| Evidência posterior | Réplica com a 017, pelo ecrã: nome novo na turma, na disciplina e na unidade; notas, presenças e provas ligadas; o pagamento guarda a unidade da época |
| Teste de regressão | `test/nomes.test.js`; `supabase/testes/017_identificadores.teste.sql` |
| Estado final | Corrigida na v59 e confirmada pela Frente 02 em f69d4f0, na réplica, com interrupções; pela internet, duas vezes |

## N-64

| Campo | |
|---|---|
| Gravidade | Grave |
| Responsável | Frente 01 e 03 |
| Causa | Guardar uma turma gravava a turma e depois cada ficha; a importação gravava linha a linha |
| Correcção | gravar_turma e gravar_lote (017): cada pedido entra inteiro ou não entra |
| Evidência anterior | Reproduzida pela Frente 02 no 82be8e7: 0 estudantes na turma e 14 fichas com ela |
| Evidência posterior | Importação de 1.200 estudantes e de 600 pagamentos com a resposta perdida a meio: nada em falta nem repetido, 20 dias fechados. Navegador fechado a meio: o lote aparece «Incompleto» e retira-se por inteiro. Turma com a resposta perdida: ecrã igual à base |
| Teste de regressão | `supabase/testes/017_interrupcoes.sh`; ensaio de interrupção |
| Estado final | Corrigida na v59 e confirmada pela Frente 02 em f69d4f0, na réplica, com interrupções; pela internet, duas vezes em ddc895d |

## N-65

| Campo | |
|---|---|
| Gravidade | Grave |
| Responsável | Frente 01 |
| Causa | Sem espaço no navegador, a fila do que falta enviar não se gravava e ninguém era avisado |
| Correcção | A fila continua em memória, avisa e pede para não fechar a página |
| Evidência anterior | Reproduzida pela Frente 02 no 82be8e7: energia cortada na importação de 120 estudantes deixa 11 ou 36, e o lote diz «Importado» |
| Evidência posterior | O lote só diz «Importado» no fim. Navegador sem espaço e sem rede: aviso no ecrã; gravado uma vez quando a rede volta. **Limite:** se a página for fechada à força nesse estado, o que falta enviar perde-se |
| Teste de regressão | Ensaio de interrupção |
| Estado final | Corrigida na v59 e confirmada pela Frente 02 em f69d4f0, na réplica e pela internet |

## N-66

| Campo | |
|---|---|
| Gravidade | Grave |
| Responsável | Frente 01 e 03 |
| Causa | A presença numa aula guardava o nome da turma como referência. Ao mudar o nome da turma, ou do curso nas turmas sem registo, as presenças deixavam de aparecer |
| Correcção | A presença fica ligada à turma e acompanha o nome, no ecrã e na base (017) |
| Evidência anterior | Frente 02, na v57: 0 presenças à vista depois de mudar o nome, e 2 linhas ao marcar de novo |
| Evidência posterior | 2 de 2 visíveis e ligadas |
| Teste de regressão | `test/nomes.test.js`; ensaio de duas sessões |
| Estado final | Corrigida na v59 e confirmada pela Frente 02 em f69d4f0, na réplica e pela internet |

## N-67

| Campo | |
|---|---|
| Gravidade | Grave |
| Responsável | Frente 01 |
| Causa | Duas pessoas a lançar ao mesmo tempo a mesma presença ou a mesma nota criavam duas linhas |
| Correcção | Identificador igual para a mesma linha; a segunda gravação junta-se à primeira |
| Evidência anterior | Frente 02, na v57: 2 linhas em 5 de 5 tentativas |
| Evidência posterior | 1 presença por estudante; 1 nota com as duas provas |
| Teste de regressão | Ensaio de duas sessões |
| Estado final | Corrigida na v59 e confirmada pela Frente 02 em f69d4f0, na réplica e pela internet |

## N-68

| Campo | |
|---|---|
| Gravidade | Grave |
| Responsável | Frente 01 |
| Causa | Guardar a pauta ou as presenças enviava todos os valores do ecrã, também os que ninguém tocou: repunha valores antigos por cima dos que outra pessoa acabara de gravar |
| Correcção | Só segue o que a pessoa escreveu ou marcou nesse ecrã |
| Evidência anterior | Lida no código. A Frente 02 não a conseguiu reproduzir na v57 |
| Evidência posterior | Com a pauta aberta e uma nota escrita, outra pessoa muda a 1.ª prova de 14 para 17: fica 17, e a nota escrita entra também |
| Teste de regressão | Ensaio de duas sessões |
| Estado final | Corrigida na v59 e confirmada pela Frente 02 em f69d4f0, na réplica e pela internet. Não confirmada na v57 |

## N-69

| Campo | |
|---|---|
| Gravidade | Grave |
| Responsável | Frente 01 e 03 |
| Causa | A primeira versão da operação única da turma substituía a lista inteira: quem guardasse depois tirava o estudante que outra pessoa juntara. Defeito criado nesta correcção (N-64), nunca publicado |
| Correcção | Seguem só as diferenças; quem está na turma é o que dizem as fichas; quem muda de turma sai da lista da anterior (017) |
| Evidência anterior | Réplica da Frente 01, antes da correcção: o estudante juntado e o nome novo perdiam-se. Frente 02, na v57: ao mudar de turma, o estudante ficava em duas listas |
| Evidência posterior | As duas alterações ficam |
| Teste de regressão | Ensaio de duas sessões |
| Estado final | Corrigida na v59 e confirmada pela Frente 02 em f69d4f0, na réplica e pela internet |

## N-70

| Campo | |
|---|---|
| Gravidade | Grave |
| Responsável | Frente 01 |
| Causa | A actualização automática (ao voltar à janela) desenhava de novo a página e apagava o que se estava a escrever na pauta, nas presenças e no texto da importação. A matrícula e as configurações já estavam protegidas |
| Correcção | Os dados actualizam-se, mas a página não se redesenha enquanto houver algo escrito por guardar |
| Evidência anterior | Frente 02, na v57: o texto escrito desaparece |
| Evidência posterior | Pauta, importação, matrícula e configurações: o texto fica depois de sair da janela e voltar |
| Teste de regressão | Ensaio de duas sessões e de foco da janela |
| Estado final | Corrigida na v59 e confirmada pela Frente 02 em f69d4f0, na réplica e pela internet |

## N-71

| Campo | |
|---|---|
| Gravidade | Média |
| Responsável | Frente 01 |
| Causa | Dois funcionários mudam o mesmo campo da mesma ficha: ficava o último valor e ninguém era avisado |
| Correcção | Continua a ficar o último, mas quem grava depois vê durante 15 segundos o valor que a outra pessoa pusera |
| Evidência anterior | Frente 02, na v57 e no 82be8e7: fica o último valor, sem aviso |
| Evidência posterior | Ficha e registo: aviso só a quem grava depois, também quando estava sem rede; sem aviso falso à mesma pessoa |
| Teste de regressão | Ensaio de interrupções da Frente 02 |
| Estado final | Corrigida na v59 e confirmada pela Frente 02 em f69d4f0, na réplica e pela internet |

## N-72

| Campo | |
|---|---|
| Gravidade | Pequena |
| Responsável | Frente 01 |
| Causa | Sem espaço no navegador, um aviso antigo dizia «Os dados foram guardados no servidor» mesmo sem internet, e contradizia o aviso certo |
| Correcção | O aviso diz só que a cópia local falhou e manda ver se falta enviar alguma coisa |
| Evidência anterior | Ensaio de duas sessões da Frente 02; existe também na v57 |
| Evidência posterior | Texto mudado; por repetir pela Frente 02 |
| Teste de regressão | Ensaio de duas sessões da Frente 02 |
| Estado final | Corrigida na v59; confirmada pela Frente 02 na réplica, em 1db97e2 e ddc895d, e pela internet, em ddc895d |

## N-73

| Campo | |
|---|---|
| Gravidade | Média |
| Responsável | Frente 01 |
| Causa | Retirar um lote importado marcava-o «Revertido» sem esperar pela base. Se a base recusasse uma linha em uso, o botão desaparecia e a linha ficava sem forma de sair |
| Correcção | O estado só muda depois das respostas. Com linhas presas fica «Retirado em parte», diz o motivo e pode voltar a retirar-se; sem resposta da base, não muda |
| Evidência anterior | Frente 02, no ad80cf9 (INT-7d): turma na base e lote «Revertido». Não ensaiada na v57 |
| Evidência posterior | Réplica da Frente 01: turma em uso, depois livre, e rede cortada; o lote só diz «Revertido» quando nada ficou |
| Teste de regressão | INT-7d, no ensaio de interrupções da Frente 02 |
| Estado final | Corrigida na v59 e confirmada pela Frente 02 em f69d4f0, na réplica (INT-7d) |

## N-74

| Campo | |
|---|---|
| Gravidade | Média |
| Responsável | Frente 01 |
| Causa | Com internet lenta, a resposta sobre quem pode assistir chegava depois de o delegado já ter marcado presenças e redesenhava a lista, apagando as marcas |
| Correcção | As marcas voltam ao seu lugar depois de a resposta entrar; se o estudante afinal não pode assistir, a marca de presente sai com aviso |
| Evidência anterior | Frente 02, no 1db97e2 (N-70c): 2 marcas antes, 0 depois, 0 gravadas. Por ensaiar na v57 |
| Evidência posterior | Réplica da Frente 01, com 2,5 s de atraso: 2 marcas antes, 2 depois, 2 gravadas |
| Teste de regressão | N-70c, no ensaio de duas sessões da Frente 02 |
| Estado final | Corrigida na v59 e confirmada pela Frente 02: duas passagens na réplica e duas pela internet |

## N-75

| Campo | |
|---|---|
| Gravidade | Média |
| Responsável | Frente 01 |
| Causa | Mudar de turma, data, módulo, disciplina, separador ou menu redesenhava a página sem olhar para as presenças e as notas por guardar |
| Correcção | Pergunta «Há dados por guardar»: ficar, sair sem guardar ou guardar e continuar. Vale também para as regras do Académico, para as fichas abertas na própria página, para o botão de recuar e para fechar a página. Uma sessão que expira fecha na mesma, e a entrada diz o que ficou por guardar |
| Evidência anterior | Frente 02, no 554175b: marca e nota perdidas sem aviso em quatro de quatro passagens, duas na réplica e duas pela internet. Por ensaiar na v57 |
| Evidência posterior | Réplica da Frente 01: 13 de 13 verificações, com presenças, notas, menu, recuar, nota inválida e sessão expirada (97baf29). A Frente 02 encontrou aí um caminho em falta, recuar com um perfil que só tem o Académico (N-75f). Corrigido: delegado e professor, 2 de 2 |
| Teste de regressão | N-75a a N-75f, nos ensaios da Frente 02 |
| Estado final | Corrigida na v59 (929d15b) e confirmada pela Frente 02: 25 de 25 na réplica e duas passagens pela internet |

## N-76

| Campo | |
|---|---|
| Gravidade | Grave: perda silenciosa de dados |
| Responsável | Frente 01 |
| Causa | A gravação já enviada e ainda sem resposta só existia na memória da página. Se a página fechava nesse intervalo, não ficava na base nem na fila |
| Correcção | Cada gravação fica escrita no navegador antes de seguir e só sai com a resposta. A abertura seguinte recolhe o que ficou de um separador fechado e envia-o. Se a linha entretanto mudou na base, não se desfaz o que outra pessoa pôs: o nosso valor vai para revisão. Fechar a página com gravações a caminho abre o aviso do navegador, e o indicador do topo conta-as como por sincronizar |
| Evidência anterior | Frente 02, no 929d15b: nota, presença e ficha do estudante perdidas, no fecho normal e no brusco, sem aviso. Na v57 publicada perde-se só a ficha, no fecho brusco; as notas e presenças novas recuperam-se. A v59 estava pior. O ensaio dos contactos não conta: procurava um id que o sistema substitui. No 5e956a5, N-76d: anular um pagamento e fechar a página podia deixar um aviso falso de recusa, ou a anulação por enviar |
| Evidência posterior | Réplica da Frente 01: 9 de 9, duas vezes. Nota, ficha, contacto e curso com fecho brusco; resposta perdida; outra pessoa a mudar depois; duas gravações seguidas; dois separadores; fecho normal; fim de sessão. Anulação de pagamento: 6 de 6, nos dois fechos, com e sem chegada, e com outra pessoa a anular primeiro. As gravações seguidas da mesma linha recolhem-se pela ordem em que foram feitas |
| Teste de regressão | N-76 a N-76d, nos ensaios da Frente 02; test/ordem-gravacoes.test.js |
| Estado final | Corrigida na v59 (4019cf0) e confirmada pela Frente 02 na réplica, duas vezes em cada tipo de fecho. Pela internet, em 2b55654: 10 de 10 nos dois fechos, e interrupções com pagamentos 8 de 8, duas vezes |

## N-77

| Campo | |
|---|---|
| Gravidade | Média: envolve dinheiro recebido; a base fica sempre certa |
| Responsável | Frente 01 |
| Causa | Uma gravação feita sem internet e recusada quando a ligação volta dava um aviso sem nome nem motivo, e a lista das recusas só existia em Configurações, que a Secretaria não abre. A linha recusada podia continuar nos totais do ecrã |
| Correcção | O aviso diz quem, quanto, de que dia e porquê. O indicador do menu abre «Recusas por tratar» para todos os perfis, com «Tentar de novo» e «Já tratei disto», que fica no histórico. Cada pessoa vê as suas; a Direcção vê todas as desse navegador. A linha recusada sai logo do ecrã e dos totais, também com internet |
| Evidência anterior | Frente 02, no 4019cf0: duas corridas, com o dia fechado enquanto a Secretaria estava sem internet. Por ensaiar na v57 |
| Evidência posterior | Réplica da Frente 01, num ecrã de telemóvel simulado: 7 de 7, incluindo reabrir o dia e repetir sem duplicar |
| Teste de regressão | N-77, no ensaio da Frente 02 |
| Estado final | Corrigida na v59 (2b55654) e confirmada pela Frente 02, duas vezes, na réplica e pela internet. Repetir com o dia reaberto só foi ensaiado na réplica, porque na base de testes os fechos não se eliminam |

## N-78

| Campo | |
|---|---|
| Gravidade | Média: o Painel mostrava menos dinheiro do que o recebido; a base e os relatórios estavam certos |
| Responsável | Frente 01 |
| Causa | «Receita por curso» mostrava só os oito maiores cursos e não o dizia. Os gráficos por mês paravam nos últimos 12 meses, também sem aviso |
| Correcção | O nono curso e os seguintes somam-se em «Outros cursos (n)». Por baixo dos gráficos por mês aparece o que fica antes dos 12 meses. «Recebido por unidade» deixa de ter limite. Revistas as outras listas limitadas: movimentos de caixa, pagamentos e stock em Finanças, histórico de acessos, pesquisa de matrículas e erros de importação dizem agora «A mostrar X de Y» |
| Evidência anterior | Frente 02, pela internet, em 2b55654: gráfico com 56.740.900 Kz e recebido de 57.199.400 Kz; faltavam 458.500 Kz. O mesmo código está na v57 e na v58 |
| Evidência posterior | Réplica da Frente 01: 31 cursos, 16 meses e 5.000 pagamentos; mês, curso e unidade somam os 67.500.000 Kz recebidos |
| Teste de regressão | REC-03, com nove ou mais cursos com receita; test/turmas-dashboard.test.js |
| Estado final | Corrigida na v59 e confirmada pela Frente 02 em f69d4f0, na réplica e pela internet |

## N-79

| Campo | |
|---|---|
| Gravidade | Média: o segundo ficheiro não entrava e ninguém era avisado; a base não perdia nem repetia linhas |
| Responsável | Frente 01 |
| Causa | Com uma importação ainda a gravar, o ecrã aceitava outro ficheiro e deixava confirmar, mas a confirmação não fazia nada. Ao acabar, a primeira importação limpava do ecrã o ficheiro da segunda |
| Correcção | Enquanto uma importação ou reversão decorre, o ecrã diz qual é e os botões ficam parados, mesmo saindo e voltando. Quem tentar é avisado. A confirmação importa o ficheiro que foi confirmado, e só esse sai do ecrã. Um ficheiro que ficou à espera é conferido outra vez contra o que acabou de entrar. O aviso final diz o nome do ficheiro |
| Evidência anterior | Frente 02, IMP-22, pela internet, em 2b55654: dois ficheiros seguidos com a gravação atrasada 4 segundos; só o primeiro na base, nenhum aviso. Não existe na v57 nem na v58, que importam de uma vez no navegador: nasceu na correcção da N-64 e nunca foi publicada |
| Evidência posterior | Réplica da Frente 01, num ecrã de telemóvel simulado: 12 de 12, com gravação atrasada, saída do ecrã, ficheiro que chega com a confirmação aberta, recusa da base, nova tentativa e reversão. Os 21 ensaios de importação anteriores continuam a passar |
| Teste de regressão | IMP-22, no ensaio da Frente 02 |
| Estado final | Corrigida na v59 e confirmada pela Frente 02 em f69d4f0, na réplica e pela internet |

## N-80

| Campo | |
|---|---|
| Gravidade | Grave: depois de um acidente, a Direcção podia julgar que tinha recuperado tudo |
| Responsável | Frente 01 |
| Causa | «Restaurar» e «Importar backup» diziam que a cópia estava reposta assim que se confirmava, com a base ainda a receber as tabelas. Uma página fechada a meio deixava a reposição parcial, sem aviso. Uma linha recusada fazia enviar as outras 499 do lote uma a uma |
| Correcção | O sistema mostra a percentagem e só diz «Cópia reposta» quando a base confirma a última linha, com o número de gravadas, iguais e recusadas e o motivo de cada recusa. A cópia fica guardada no navegador até ao fim: se a página fechar, a entrada seguinte da Direcção, nesse computador, diz «Reposição incompleta» e deixa continuar. Sem internet, pára, diz porquê e retoma. Fechar a página pergunta primeiro. Só se envia o que difere da base, e um lote recusado divide-se ao meio. Início, fim e desistência ficam no histórico |
| Evidência anterior | Frente 02, em 2b55654, na réplica: RPC-01 e RPC-02. Página fechada a meio, ficha por repor, zero avisos. Pela internet, com 14.385 linhas, 8 minutos sem acabar. O mesmo código está na v57 e na v58 |
| Evidência posterior | Réplica da Frente 01: 18 de 18, com fecho brusco, internet a cair, paragem longa, desistência, ficheiro errado e uma recusa em 1.300 fichas (21 pedidos). Base esvaziada e reposta com 6.303 linhas: todas voltaram, recibos anulados incluídos. Por medir pela internet |
| Teste de regressão | RPC-01 e RPC-02, na Frente 02; REP-01 |
| Limite | A reposição não é uma só operação: se parar, a base fica com parte da cópia até se continuar. Quem alterar uma ficha ainda por repor perde essa alteração. Um pagamento com mais de um ano que já não esteja na base é recusado e fica na lista; para recuperar uma base perdida usa-se a cópia externa |
| Estado final | Corrigida na v59 e confirmada pela Frente 02 em f69d4f0, na réplica e pela internet; a reposição interrompida passou também pela internet em 6a7a465 |

## N-81

| Campo | |
|---|---|
| Gravidade | Média: o ecrã prende, mas não perde nem altera dados |
| Responsável | Frente 01 |
| Causa | «Devedores» desenhava uma linha por estudante, sem limite. No telemóvel, o tempo de desenho da tabela cresce com o quadrado das linhas |
| Correcção | Mostra as 200 dívidas vencidas maiores e diz «A mostrar 200 de N». Os totais, a pesquisa, o curso e o ficheiro CSV usam a lista toda |
| Evidência anterior | Frente 02, em f69d4f0, ecrã emulado de 375 px: 979 devedores 3,1 s; 1.979 devedores 18,3 s; pela internet, com 8.872 fichas, mais de 4 minutos sem responder. O código é igual na v57 e na v58, lido e não medido |
| Evidência posterior | Réplica da Frente 01, mesmo ecrã emulado: 8.528 devedores abertos em 0,7 s; 7 de 7, com pesquisa de uma ficha fora das 200 e CSV com todos. Não medido num telemóvel verdadeiro |
| Teste de regressão | `test/turmas-dashboard.test.js`; abertura dos menus no telemóvel, na Frente 02 |
| Estado final | Corrigida na v59 (6a7a465) e confirmada pela Frente 02 pela internet: 18 de 18, duas vezes, no telemóvel emulado e no computador |

## N-82

| Campo | |
|---|---|
| Gravidade | Média: fecha um caixa que ninguém pediu e deixa aberto o que se pediu; não altera pagamentos |
| Responsável | Frente 01 |
| Causa | «Guardar fecho» espera pela base e só depois lia o dia, a unidade e o funcionário no ecrã. Quem mudasse a lista durante a espera fechava a unidade errada |
| Correcção | O pedido fica com o que estava no ecrã no clique. Os campos param e o botão diz «A fechar…». Quem sai da página não perde o pedido, e um segundo fecho durante a espera é recusado com aviso. A mensagem final diz o dia e a unidade |
| Evidência anterior | Frente 02, em 6a7a465, pela internet, com 9.000 fichas: pedido o fecho da unidade A, mudada a lista 0,3 s depois, fechou a B. O mesmo código está na v57 e na v58 |
| Evidência posterior | Réplica da Frente 01, com 2,5 s de atraso por resposta: 7 de 7, com mudança de unidade e de dia, saída e regresso, segundo pedido e falta de internet |
| Teste de regressão | Ensaio do fecho na Frente 02, seis pontos |
| Estado final | Corrigida na v59 (44ff57a) e confirmada pela Frente 02: 6 de 6 na réplica e 6 de 6 pela internet |

## N-83

| Campo | |
|---|---|
| Gravidade | Média: a pessoa volta à entrada a meio do trabalho; não se viu perda de dados |
| Responsável | Frente 01 |
| Causa | O fim da sessão vinha com a hora da base e era comparado com o relógio do computador. Com o relógio mais de uma hora adiantado, a sessão parecia sempre acabada e era renovada a cada pedido, até o serviço recusar por excesso (429). Essa recusa era tratada como fim da sessão |
| Correcção | O fim da sessão conta-se pelo relógio do computador. Uma diferença de 5 minutos ou mais mostra um aviso com o desvio, na entrada e em cada renovação. Um 429 é para esperar e repetir; uma renovação recusada de vez continua a levar à entrada. Enquanto a sessão não volta, nenhum pedido segue com a chave pública: a gravação fica na fila. A fila passa a ser repetida a cada 90 segundos; antes só seguia quando a pessoa saía e voltava à janela ou a internet caía e regressava |
| Evidência anterior | Frente 02, em 44ff57a, com o relógio 3 horas adiantado: 134 renovações em 1,5 minutos pela internet e a Directora na entrada. Réplica da Frente 01: 12 renovações na entrada e 12 a cada actualização da página; com um 429, fora. O código da v57 e da v58 é igual neste ponto, lido e não medido |
| Evidência posterior | Réplica da Frente 01: 3 horas adiantado, 3 horas atrasado e certo, zero renovações a mais; 429 durante 33 segundos, a pessoa continua dentro e a alteração feita na espera chega à base sozinha; 400, volta à entrada. Frente 02, pela internet, com a entrada verdadeira: 3 horas adiantado e 3 horas atrasado |
| Teste de regressão | `test/relogio.test.js`; relógio adiantado, na Frente 02 |
| Limite | O aviso não corrige o relógio nem impede de trabalhar: a data dos registos continua a ser a do computador. Depois de actualizar a página, só volta na renovação seguinte |
| Estado final | Corrigida na v59 (caea905) e confirmada pela Frente 02 em ddc895d, na réplica e pela internet |

## N-84

| Campo | |
|---|---|
| Gravidade | Baixa: aviso «Conta a conferir» sem diferença de dinheiro |
| Responsável | Frente 01 |
| Causa | A devolução procurava o recibo de origem em maiúsculas, mas o recibo ficava com as letras com que foi importado. Os recibos feitos no sistema são todos em maiúsculas |
| Correcção | A comparação ignora maiúsculas e minúsculas dos dois lados |
| Evidência anterior | Frente 02, no midas-staging, com recibos de ensaio em minúsculas. A importação não muda as letras do número |
| Evidência posterior | `test/conta-corrente.test.js`: falha sem a correcção e passa com ela |
| Teste de regressão | `test/conta-corrente.test.js`; CON-02, na Frente 02 |
| Estado final | Corrigida na v59 (caea905) e confirmada pela Frente 02 em ddc895d, na réplica e pela internet |

## N-85

| Campo | |
|---|---|
| Gravidade | Grave com muitos dados: pode deixar todas as Secretarias sem sistema. Hoje, com zero estudantes, não tem efeito |
| Responsável | Frente 01 e 03 |
| Causa | Cada página aberta relê todos os estudantes, pagamentos e registos a cada 90 segundos e sempre que se volta à janela. O plano gratuito do Supabase dá 5 GB de saída por mês à organização inteira (base oficial e midas-staging juntas) e uma máquina partilhada. Passado o limite, o serviço pode recusar todos os pedidos (402) |
| Correcção | Fora da v59, no PR 105: o ecrã lê só o que mudou (migração 020). Pronta em laboratório, por validar pela Frente 02. Cada entrada continua a ler tudo uma vez, por isso a resistência da máquina gratuita tem de ser medida outra vez. A outra saída é um plano pago, que só a Direcção decide |
| Evidência anterior | Frente 02: a midas-staging parou duas vezes a 2 Jan, com 9.500 a 13.500 estudantes e poucas pessoas; a causa exacta não está confirmada. Conta da Frente 01: 10.000 pagamentos fazem cerca de 6 MB por leitura, 0,35 MB comprimidos no laboratório, com dados repetitivos. Um computador aberto 8 horas por dia, 22 dias, faz cerca de 7.000 leituras: pelo menos 2,5 GB por mês. Dois computadores esgotam os 5 GB. O consumo verdadeiro não foi medido; vê-se no painel do Supabase |
| Evidência posterior | Nenhuma |
| Teste de regressão | Por criar: consumo de um dia de trabalho com 500 estudantes e 10.000 pagamentos |
| Estado final | Aberta. O código é igual na v57, na v58 e na v59. Tem de ficar resolvida antes dos estudantes reais |

As fichas seguintes vêm do teste do Director à v59 publicada, a 2 Jan 2027. Existem na v59. As correcções estão na próxima versão, por publicar.

## N-86

| Campo | |
|---|---|
| Gravidade | Média: o dinheiro entrava no recibo sem dizer por onde veio, e o fecho de caixa por forma de pagamento não o atribuía |
| Responsável | Frente 01 |
| Causa | Na Nova Matrícula a forma de pagamento era facultativa e a operação de pagamento não a exigia |
| Correcção | O ecrã recusa antes de gravar a ficha; a operação de pagamento recusa em qualquer ecrã. A base ainda não o exige |
| Evidência anterior | Teste do Director à v59: 17.500 Kz sem forma, com recibo |
| Evidência posterior | Laboratório: recusa sem gravar nada; com a forma, uma ficha e um pagamento |
| Teste de regressão | `t_dir60` 86a a 86c, no laboratório da Frente 01 |
| Estado final | Corrigida em laboratório. Por validar pela Frente 02 e por publicar |

## N-87

| Campo | |
|---|---|
| Gravidade | Média: uma inscrição incompleta passava sem ninguém ser avisado |
| Responsável | Frente 01 |
| Causa | O aviso de pagamento em partes não incluía a inscrição |
| Correcção | Directiva de 2 Jan, 11h59: em partes, só com autorização da Direcção, com motivo, responsável, valor recebido e saldo. A base impõe a mesma regra (021). Ver `docs/financeiro/PAGAMENTO_INTEGRAL.md` |
| Evidência anterior | Teste do Director à v59: 1.000 e 5.000 Kz aceites sem aviso |
| Evidência posterior | Laboratório, com a 021: a Secretaria é recusada, não cria autorizações, paga com a autorização uma só vez e completa o saldo; a Direcção escreve o motivo |
| Teste de regressão | `t_dir60` 87a a 87f, `t_aut` 1 a 9, `021_pagamento_integral.teste.sql` |
| Estado final | Corrigida em laboratório. Por validar pela Frente 02 e por publicar |

## N-88

| Campo | |
|---|---|
| Gravidade | Média: o sistema dizia que tinha eliminado e não tinha. Nenhum dado se perdia |
| Responsável | Frente 01 |
| Causa | A base, sem permissão, apaga zero linhas e não dá erro; o ecrã não conferia e mostrava o botão a quem não pode |
| Correcção | Só a Direcção vê o botão. «Eliminado» só aparece depois de a base confirmar; numa recusa, a ficha volta ao ecrã |
| Evidência anterior | Teste do Director à v59, com a conta da Secretaria |
| Evidência posterior | Laboratório: pedido forçado pela Secretaria é recusado, com aviso, e a ficha volta; a Direcção elimina |
| Segunda correcção | A primeira deixava sem cópia na reciclagem uma ficha eliminada se a página fechasse a meio (Frente 02). A cópia segue agora antes do pedido de eliminar, e um perfil sem permissão nem chega a pedir |
| Teste de regressão | `t_dir60` 88a a 88c |
| Estado final | Corrigida em laboratório. Por validar pela Frente 02 e por publicar |

## N-89

| Campo | |
|---|---|
| Gravidade | Média: não toca em dados, mas está à vista do público e prejudica a imagem |
| Responsável | Frente 01 |
| Causa | `escola.html` foi publicada como rascunho, com espaços por preencher, cursos e horários que o Midas não tem. A pré-matrícula aceitava letras no telefone e oferecia «Noite» |
| Correcção | Retirados o texto interno, os espaços vazios, os cursos e a noite. O botão de WhatsApp só aparece quando houver número. A pré-matrícula valida o telefone e só oferece os quatro cursos. A função `lead-submit` também valida; falta instalá-la na base oficial |
| Evidência anterior | Teste do Director à v59; confirmado nas páginas servidas a 2 Jan |
| Evidência posterior | Páginas abertas a 1280 e a 390 pontos; letras no telefone recusadas |
| Teste de regressão | Por criar |
| Estado final | Corrigida em laboratório. Por validar pela Frente 02 e por publicar |

## N-90

| Campo | |
|---|---|
| Gravidade | Baixa: listas compridas com cursos que já não se vendem |
| Responsável | Frente 01 |
| Causa | Sete ecrãs e os filtros mostravam também os cursos inactivos |
| Correcção | As listas mostram os activos e os inactivos que ainda tenham estudantes ou registos |
| Evidência anterior | Leitura do código pela Frente 03, a 2 Jan |
| Evidência posterior | `node --test`: 179 passam |
| Teste de regressão | `test/precos-app.test.js` |
| Estado final | Corrigida em laboratório. Por validar pela Frente 02 e por publicar |

## N-91

| Campo | |
|---|---|
| Gravidade | Baixa: só muda a ordem das listas entre linhas com a mesma data. Contas e relatórios ficam iguais. Nunca foi publicada |
| Responsável | Frente 01 |
| Causa | Na leitura só do que mudou (PR 105), uma ficha que saía da unidade e voltava era junta no fim da lista |
| Correcção | Quando volta uma linha antiga, o ecrã pede a ordem à base e arruma a lista. Uma ficha nova não custa pedidos a mais. Muda a 020 e o js, no PR 105 |
| Evidência anterior | LI-16 da Frente 02, na réplica |
| Evidência posterior | Laboratório: 16 de 16; a ordem é igual à de quem lê tudo |
| Teste de regressão | LI-16, na Frente 02 |
| Estado final | Corrigida em laboratório. Por repetir pela Frente 02 e por publicar |

## N-92

| Campo | |
|---|---|
| Gravidade | Alta: cada candidato do site chegava à Secretaria sem telefone e sem curso. Existe no site publicado; havia 0 pré-matrículas na base oficial |
| Responsável | Frente 01 |
| Causa | A `lead-submit` gravava «contacto», «cursoInteresse» e «mensagem»; o ecrã CRM lê «telefone», «curso» e «observacoes». Cada lado passava nos seus testes, e ninguém tinha feito o caminho inteiro |
| Correcção | A função grava com os nomes do CRM. O ecrã também lê as pré-matrículas antigas. Reenviar depois de a internet falhar não cria outra |
| Evidência anterior | Formulário aberto contra o `midas-staging` a 2 Jan, 12h06: linha sem telefone nem curso no ecrã da Secretaria |
| Evidência posterior | Repetido às 12h15 com a função nova: telefone, curso e estado certos; resposta perdida e reenvio dão uma só linha |
| Teste de regressão | `test/precos-app.test.js` |
| Estado final | Corrigida. Por validar pela Frente 02 e por publicar |

## N-93

| Campo | |
|---|---|
| Gravidade | Média: um documento emitido em 2027 podia dizer 2026 |
| Responsável | Frente 01 |
| Causa | O ano dos documentos era um campo escrito à mão na configuração, e o nome do sistema trazia «2026» |
| Correcção | O ano é o da emissão de cada documento, pela hora de Luanda. Um recibo de 2026 reimpresso continua com 2026. O campo saiu da configuração |
| Evidência anterior | Configuração da base oficial lida a 2 Jan: «2026» |
| Evidência posterior | `node --test` |
| Teste de regressão | Por criar: reimpressão de um recibo de 2026 |
| Estado final | Corrigida. Por validar pela Frente 02 e por publicar |

## N-94

| Campo | |
|---|---|
| Gravidade | Alta: altera o resultado de um caixa já fechado. Só por pedido directo à base; no ecrã não há botão. Existe na v59 publicada |
| Responsável | Frente 03 |
| Causa | A base guardava os pagamentos de um dia fechado, mas não as despesas (AUD-05 da auditoria funcional) |
| Correcção | Migração 022: com o caixa fechado, só a Direcção mexe nas despesas desse dia e dessa unidade |
| Evidência anterior | Auditoria funcional e réplica, a 2 Jan |
| Evidência posterior | Réplica: 17 de 17. Ecrã: a recusa é dita e a despesa não fica na lista |
| Teste de regressão | `022_despesas_caixa_fechado.teste.sql`, `t_desp` |
| Estado final | Corrigida. Por validar pela Frente 02, por aplicar e por publicar |

## N-95

| Campo | |
|---|---|
| Gravidade | Média: um lote dado como retirado ainda tinha 102 de 120 linhas na base, durante cerca de um minuto. Existe na v59, pelo código |
| Responsável | Frente 01 |
| Causa | O segundo toque em Reverter só olhava para as linhas do ecrã, e não para os pedidos ainda na fila |
| Correcção | Antes de marcar «Revertido», o ecrã pergunta à base quantas linhas do lote ainda lá estão. Sem resposta, di-lo e não marca |
| Evidência anterior | INT-3d da Frente 02 |
| Evidência posterior | Laboratório: 3 de 3, com a resposta cortada a meio |
| Teste de regressão | INT-3d, `t_rev` |
| Estado final | Corrigida. Por repetir pela Frente 02 e por publicar |
