# Fichas das falhas da versão 59

Pedidas pela Direcção a 1 Jan 2027, 18h22. Redigidas pela Frente 01; a evidência posterior é ainda da equipa que corrigiu.
**Nenhuma falha está fechada.** O estado final só passa a «fechada» quando a Frente 02 repetir o teste de regressão em sessões e perfis diferentes.
Os testes N-48a a N-60 estão no ensaio de estabilidade da Frente 02; «c0184f5» é o código da versão 58.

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
| Estado final | Corrigida na v59; falta a confirmação da Frente 02 |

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
| Estado final | Corrigida na v59; falta a confirmação da Frente 02 |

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
| Estado final | Corrigida na v59; falta a confirmação da Frente 02 |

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
| Estado final | Corrigida na v59; falta a confirmação da Frente 02 |

## N-52

| Campo | |
|---|---|
| Gravidade | Grave |
| Responsável | Frente 01 (ecrã), 03 (base) |
| Causa | O valor do artigo era livre no acto do pagamento |
| Correcção | O ecrã recusa acima do preço oficial; em partes só depois de confirmar. A base ainda não compara com a tabela: **parte aberta** |
| Evidência anterior | Confirmada no c0184f5 (N-52a a N-52c) |
| Evidência posterior | Ensaio próprio no ecrã: 20.000 Kz de inscrição recusados; 1 Kz só entra depois de confirmado como parte |
| Teste de regressão | N-52a a N-52c; `test/precos-app.test.js` |
| Estado final | Corrigida no ecrã; aberta na base |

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
| Estado final | Corrigida na v59; falta a confirmação da Frente 02 |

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
| Estado final | Corrigida na v59; falta a confirmação da Frente 02 |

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
| Estado final | Corrigida na v59; falta a confirmação da Frente 02 |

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
| Estado final | Corrigida na v59; falta a confirmação da Frente 02 |

## N-57

| Campo | |
|---|---|
| Gravidade | Grave |
| Responsável | Frente 01 (ecrã), 03 (base) |
| Causa | O menu antigo gravava sem avaliar os requisitos |
| Correcção | O menu antigo deixou de gravar e a base recusa linhas novas. A base ainda não verifica o pagamento na colocação: **parte aberta** |
| Evidência anterior | Frente 02: colocado com «0 de 70000 Kz confirmados» |
| Evidência posterior | Ensaio próprio: o menu antigo já não coloca |
| Teste de regressão | N-57a, N-57b |
| Estado final | Corrigida no ecrã; aberta na base |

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
| Estado final | Corrigida na v59; falta a confirmação da Frente 02 |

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
| Estado final | Corrigida na v59; falta a confirmação da Frente 02 |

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
| Estado final | Aplicada na base oficial; falta a confirmação da Frente 02 |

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
| Estado final | Corrigida na v59; falta a confirmação da Frente 02 |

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
| Estado final | Corrigida na v59; falta a confirmação da Frente 02 |

## N-63

| Campo | |
|---|---|
| Gravidade | Grave |
| Responsável | Frente 01 e 03 |
| Causa | Turmas, disciplinas e unidades estavam ligadas pelo nome: mudar o nome de uma turma ou disciplina soltava notas, presenças, provas e avisos |
| Correcção | Identificador permanente e operação única (017); no ecrã, recusa apagar uma turma com histórico |
| Evidência anterior | Lida no código; reprodução pedida à Frente 02 |
| Evidência posterior | Só testes automáticos, sem base: o nome muda e as notas ficam ligadas |
| Teste de regressão | `test/nomes.test.js` |
| Estado final | Em correcção: falta a 017 |

## N-64

| Campo | |
|---|---|
| Gravidade | Grave |
| Responsável | Frente 01 e 03 |
| Causa | Guardar uma turma gravava a turma e depois cada ficha; a importação gravava linha a linha |
| Correcção | gravar_turma e gravar_lote (017): cada pedido entra inteiro ou não entra |
| Evidência anterior | Lida no código; reprodução pedida à Frente 02 |
| Evidência posterior | Por ensaiar com a base |
| Teste de regressão | `test/nomes.test.js`; ensaio de interrupção |
| Estado final | Em correcção: falta a 017 |

## N-65

| Campo | |
|---|---|
| Gravidade | Grave |
| Responsável | Frente 01 |
| Causa | Sem espaço no navegador, a fila do que falta enviar não se gravava e ninguém era avisado |
| Correcção | A fila continua em memória, avisa e pede para não fechar a página |
| Evidência anterior | Lida no código |
| Evidência posterior | Por ensaiar |
| Teste de regressão | Ensaio de interrupção |
| Estado final | Corrigida no código; por ensaiar |
