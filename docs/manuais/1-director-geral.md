title: Manual do Director-Geral
sub: Comandar o sistema, as contas e o dinheiro
resumo: Como ver o estado do Centro em poucos minutos, criar e retirar acessos, definir preços e controlar cada kwanza que entra e sai.

# O que só o Director-Geral faz

O Director-Geral tem acesso a todos os ecrãs. Este manual trata do que é próprio do cargo. O trabalho diário da Direcção (confirmar pagamentos, fechar o caixa, estágios, pautas) está no Manual da Directora Administrativa e funciona da mesma maneira na sua conta.

| Tarefa | Director-Geral | Directora Administrativa |
| Criar contas, mudar perfis e redefinir palavras-passe da equipa | Sim | Não |
| Consultar a auditoria (quem mudou o quê) | Sim | Não |
| Eliminar um fecho de caixa guardado | Sim | Não |
| Definir preços, bolsas e descontos | Sim | Sim |
| Confirmar pagamentos e fechar o caixa | Sim | Sim |
| Autorizar devoluções e pagar bónus de indicação | Sim | Sim |
| Publicar notas e avisos | Sim | Sim |

# A sua rotina

## Todos os dias, cinco minutos

1. Abra o **Dashboard** e veja o que entrou hoje.
2. Em **Operação › Alertas**, trate primeiro do que estiver marcado como «Atenção».
3. Em **Finanças e Stock › Caixa**, confirme que a «Conferência geral» mostra 0 Kz de diferença.
4. Veja em **Académico e Estágios › Confirmar pagamentos** se ficou algum por confirmar.

## À segunda-feira

1. Abra **Operação › Resumo semanal**. O resumo da semana anterior é criado quando a Direcção entra pela primeira vez.
2. Descarregue-o em PDF, Word ou Excel.
3. Em **Finanças e Stock › Acessos**, veja quem entrou no sistema e a que horas.

## No fim do mês

1. Em **Relatórios**, tire «Receitas mensais», «Por unidade» e «Dívidas vencidas».
2. Em **Configurações › Utilizadores**, desactive as contas de quem já não trabalha no Centro.
3. Guarde uma cópia, como explica o Manual de Recuperação e Contingência.

{{_entrar}}

# O Dashboard

[dg-painel|O Dashboard da Direcção, com as três unidades somadas.]

- **Recebido hoje, no mês e no ano** só conta os pagamentos que a Direcção já confirmou.
- **Em formação, com dívida** é o número de estudantes activos com valores vencidos.
- Mais abaixo estão a receita por mês, por curso e por forma de pagamento. Com muitos cursos, os mais pequenos aparecem somados em «Outros cursos».

# Alertas

[dg-alertas|Cada alerta tem um botão «Abrir» que leva ao ecrã onde se resolve.]

O número vermelho ao lado de **Operação**, no menu, avisa que há alertas por tratar.

# Criar e gerir contas da equipa

[dg-utilizador-novo|Criar a conta de uma secretaria, com dados de exemplo.]

1. Abra **Configurações › Utilizadores**.
2. Escreva o nome da pessoa e o número de telefone, que serve de utilizador.
3. Escreva uma senha provisória, com 8 ou mais caracteres, letras e números, e escolha o **Perfil**.
4. Carregue em **Criar utilizador**.
5. Na lista, mais abaixo, escolha a **Unidade** da pessoa. A Secretaria só trabalha na unidade que aqui ficar.
6. Entregue a senha em mão.

> Dê a cada pessoa uma senha diferente e peça que a troque no primeiro dia, em **Mudar a minha senha**, no fundo do menu.

| Perfil no sistema | Para quem | O que vê |
| admin | Director-Geral | Tudo |
| directora | Directora Administrativa | Tudo, menos contas da equipa e auditoria |
| secretaria | Secretaria de cada unidade | Matrículas, pagamentos e documentos da sua unidade |
| financeiro | Responsável financeiro | Pagamentos, caixa, devedores e relatórios |
| coordenador | Coordenação Pedagógica | Turmas, disciplinas, horários, sem dinheiro |
| coordenador_estagios | Coordenação de Estágios | Estágios e presenças, sem dinheiro |
| professor | Professores | Turmas e notas, sem dinheiro |
| delegado | Delegados de turma | Presenças, sem dinheiro |

! Dê a cada pessoa o perfil mais pequeno que lhe permita trabalhar. O perfil «admin» abre tudo: reserve-o para si.

**Quando alguém sai do Centro**, carregue em **Desativar** nesse mesmo dia. Não use **Eliminar**: a conta desactivada deixa de entrar e o histórico continua ligado ao nome.

**Quando alguém esquece a senha**, carregue em **Redefinir senha**, entregue a nova em mão e peça que a pessoa a troque.

# Definir preços

[dg-precos|Os preços de cada curso. Os que faltam aparecem a vermelho.]

1. Abra **Finanças e Stock › Preços**.
2. Carregue em **Definir**, na linha do curso, ou em **Novo preço**.
3. Escolha o artigo, o valor e a data em que começa a valer. Curso, módulo, geração e unidade podem ficar vazios quando o preço é igual para todos. Na mensalidade, o curso é obrigatório.
4. Carregue em **Guardar**.

[dg-preco-novo|O preço novo só conta a partir da data que escrever em «Em vigor desde».|62]

> Use **Simular** para ver o valor que um estudante pagaria antes de anunciar um preço.

Enquanto um curso estiver com «Preço por configurar», o sistema não gera mensalidades nem aceita o seu pagamento.

## Bolsas, descontos e isenções

[dg-bolsa|Uma bolsa vale para um estudante, com motivo e data.|62]

1. Em **Preços**, carregue em **Nova bolsa, desconto ou isenção**.
2. Escolha o estudante, o artigo e o tipo.
3. Escreva a percentagem de desconto **ou** o valor a pagar. Nunca os dois.
4. Escreva o motivo e, se a bolsa tiver fim, a data em «Até».

{{_precos}}

# Mudar nomes sem perder o histórico

[dg-unidade-nome|Mudar o nome de uma unidade passa os estudantes e as turmas de uma só vez.|62]

| O que quer mudar | Onde | O que acontece |
| Nome de um curso | **Cursos › Editar** | Os estudantes passam para o nome novo, com as mesmas dívidas |
| Nome de uma unidade | **Configurações › Listas › Mudar nome** | Estudantes, turmas e contas passam para o nome novo |
| Nome de uma disciplina | **Operação › Disciplinas › Editar** | As notas, as provas e o horário vão com ela |
| Nome de uma turma | **Académico e Estágios › Turmas › Editar** | As aulas, as notas e as presenças ficam ligadas à turma |

Os recibos e os fechos já emitidos guardam o nome que tinham na altura.

Um curso, uma unidade ou uma turma com histórico não se elimina. Ao tentar eliminar um curso com estudantes, o sistema oferece **Passar a inactivo**: deixa de aceitar matrículas e guarda tudo.

# Controlar o dinheiro

[dg-caixa|Entradas, saídas e saldo por unidade, entre duas datas à escolha.]

Em **Finanças e Stock › Caixa**, escolha as datas e a unidade. A lista de movimentos mostra de onde vem cada valor: documento, unidade, forma de pagamento e responsável. Carregue em **Exportar** para a levar consigo.

| Se vir | Significa | Faça |
| «Conferência geral: 0 Kz de diferença» | As contas batem | Nada |
| Um valor em «Por confirmar» | Há pagamentos que a Direcção ainda não viu | Confirme com o extracto do banco à frente |
| «0 Kz de diferença, com recibos por rever» | O dinheiro bate, mas há pagamentos sem número ou recibos repetidos. O ecrã diz quantos | Veja quais são e peça ao apoio técnico que os corrija |
| «Há diferenças» | Há um erro por explicar | Não feche o caixa até saber a razão |

## Autorizar uma devolução

[dg-devolucao-nova|A devolução sai do caixa na data que escrever.|62]

1. Abra **Finanças e Stock › Devoluções** e carregue em **Autorizar devolução**.
2. Escolha o estudante, o valor e a forma.
3. Escreva o número do recibo de origem, por exemplo REC-2027-000123. É obrigatório.
4. Escreva o motivo e guarde.

O sistema recusa um recibo que não seja desse estudante ou não esteja confirmado, e não deixa devolver mais do que o valor desse recibo.

# Regras de cobrança

[dg-regras|As regras que o sistema aplica sozinho a todos os estudantes.]

Em **Académico e Estágios › Regras e preços** estão a mensalidade, a multa, o número de mensalidades, as faltas que suspendem o estágio e os feriados.

! Uma mudança aqui altera as contas de todos os estudantes. Mude só depois de decidir por escrito. Registe os feriados no início de cada ano: o prazo do dia 10 depende deles.

! No ecrã **Confirmar pagamentos** existe o botão «Desligar confirmação obrigatória». Não o use. É essa confirmação que impede que um pagamento por verificar conte como dinheiro recebido.

# Relatórios

[dg-relatorios|Escolha o tipo, as datas e carregue em «Gerar relatório».]

O relatório sai em PDF, Word, Excel ou CSV. Os mais úteis para si são «Receitas / Pagamentos», «Por funcionário», «Por unidade», «Recibos anulados e números em falta» e «Dívidas vencidas».

# Quem fez o quê

[dg-auditoria|A auditoria guarda cada registo criado, mudado ou eliminado.]

**Configurações › Auditoria** mostra a data, o utilizador e a acção. Use-a quando um valor ou uma nota mudou e ninguém sabe explicar. Os pagamentos anulados não desaparecem: ficam na lista com o nome de quem anulou e o motivo.

# O que ainda espera decisão sua

- A ordem para começar a registar estudantes e pagamentos reais. **Até lá, só se trabalha com dados de exemplo.**
- O preço dos sete cursos curtos que aparecem como «Preço por configurar».
- Quantos meses de práticas tem cada módulo.
- O Termo de Frequência, a mesa do júri, a sala da defesa, o pagamento da defesa e o Exame Prático. O ecrã **MIDAS 2026 › Aptidão para Defesa** já os mostra como critérios, mas ainda não são regra oficial. Não cobre nada com base nesse ecrã.

# Botões a evitar

| Botão | Porquê |
| Configurações › Dados › **Repor dados de fábrica** | Limpa a cópia deste computador. Não resolve avarias. |
| Configurações › Dados › **Importar backup** | Mistura um ficheiro antigo com os dados actuais. Use-o só para recuperar dados, como explica o Manual de Recuperação. |
| Utilizadores › **Eliminar** | Use «Desativar». |
| Fecho de Caixa › **Eliminar** | Reabre um dia já conferido. Só você tem este botão. Use-o apenas com motivo escrito, e feche o dia outra vez logo a seguir. |
| Confirmar pagamentos › **Desligar confirmação obrigatória** | Tira o controlo sobre o dinheiro que entra. |

{{_contactos}}
