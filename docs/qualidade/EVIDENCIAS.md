# Evidências dos testes da Frente 02

Versão: **integração v41**, commit `85213ce`. Data: 1 Jan 2027, 13h50 (Luanda). Base de testes local, só com dados fictícios.
Resumo e leitura por módulo: `TESTES.md`.

## Como repetir

```
bash supabase/staging/local/arrancar.sh                     # base nova, com todas as migrações
node supabase/staging/local/testes-base.mjs                 # permissões, com uma sessão real por perfil
npm i --prefix /tmp/midas-testes playwright-core
node supabase/staging/local/testes-navegador.mjs            # percurso entre computadores e telemóvel
node supabase/staging/local/testes-erros.mjs                # erros humanos, rede, módulo, A4, preços, reconciliação
npm i --prefix /tmp/midas-testes xlsx@0.18.5
node supabase/staging/local/testes-modulos.mjs              # notas, presenças, estágios, conta, stock, indicação, importação
node supabase/staging/local/testes-numeracao-ecras.mjs       # os sete números, pelos ecrãs
node supabase/staging/local/testes-importacao-operacao.mjs   # dez categorias do Excel, professores, horários, calendário
node supabase/staging/local/testes-operacao-sessoes.mjs      # devoluções, escalas, suspensão, avisos, sessão, alertas, CRM, relatórios
node supabase/staging/local/testes-simultaneo.mjs            # duas pessoas no mesmo registo, uma sem ligação
node --test
bash supabase/staging/local/arrancar.sh limpar
```

Correr por esta ordem, numa base nova. O navegador indica-se em `CHROMIUM`, se não estiver em `/opt/pw-browsers/chromium`.

## Base de dados: permissões, simultaneidade, ficheiros, preços e fecho

| Código | Verificação | Resultado |
|---|---|---|
| ENT-01 | As 16 contas fictícias entram com a sua senha | Passa |
| ENT-02 | Senha errada é recusada | Passa |
| ENT-03 | Ninguém cria conta sozinho pela internet | Passa |
| ENT-04 estudantes | Sem sessão não se lê estudantes | Passa |
| ENT-04 pagamentos | Sem sessão não se lê pagamentos | Passa |
| ENT-04 registos | Sem sessão não se lê registos | Passa |
| ENT-04 perfis | Sem sessão não se lê perfis | Passa |
| ENT-04 fechos | Sem sessão não se lê fechos | Passa |
| ENT-04 configuracoes | Sem sessão não se lê configuracoes | Passa |
| ENT-04 auditoria | Sem sessão não se lê auditoria | Passa |
| ENT-04 impressoes | Sem sessão não se lê impressoes | Passa |
| ENT-04 transferencias | Sem sessão não se lê transferencias | Passa |
| ENT-04 resumos_semanais | Sem sessão não se lê resumos_semanais | Passa |
| ENT-05 estudantes | Conta desactivada não lê estudantes | Passa |
| ENT-05 pagamentos | Conta desactivada não lê pagamentos | Passa |
| ENT-05 registos | Conta desactivada não lê registos | Passa |
| SEC-01 | Secretaria do Zango 2 só vê estudantes do Zango 2 | Passa |
| SEC-02 | Secretaria do Zango 2 só vê pagamentos do Zango 2 | Passa |
| SEC-03 | Secretaria de Viana só vê Viana | Passa |
| SEC-04 | Secretaria inscreve na sua unidade | Passa |
| SEC-05 | Secretaria não inscreve noutra unidade | Passa |
| SEC-06 | Secretaria não puxa um estudante de outra unidade | Passa |
| SEC-07 | Secretaria regista pagamento por confirmar | Passa |
| SEC-08 | Um pagamento da Secretaria nunca nasce confirmado, mesmo que o peça | Passa |
| SEC-09 | Secretaria não confirma pagamentos | Passa |
| SEC-10 | Secretaria não altera o valor de um pagamento | Passa |
| SEC-11 | Secretaria não apaga pagamentos | Passa |
| SEC-12 | Nem o Director apaga um pagamento (anula-se) | Passa |
| SEC-13 | Secretaria não se promove a Director | Passa |
| SEC-14 | Secretaria não gere utilizadores | Passa |
| SEC-15 | Secretaria não autoriza devoluções | Passa |
| SEC-16 | Secretaria não lança despesas noutra unidade | Passa |
| DIR-01 | Director vê as três unidades | Passa |
| DIR-02 | Directora confirma o pagamento | Passa |
| DIR-03 | A Secretaria vê a confirmação noutra sessão | Passa |
| ACA-01 professor | O professor não vê pagamentos | Passa |
| ACA-01 delegado | O delegado não vê pagamentos | Passa |
| ACA-01 coordenador pedagógico | O coordenador pedagógico não vê pagamentos | Passa |
| ACA-01 coordenador de estágios | O coordenador de estágios não vê pagamentos | Passa |
| ACA-02 professor | O professor não lê fichas completas | Passa |
| ACA-03 professor | O professor recebe a lista sem telefone nem BI | Passa |
| ACA-02 delegado | O delegado não lê fichas completas | Passa |
| ACA-03 delegado | O delegado recebe a lista sem telefone nem BI | Passa |
| ACA-04 | Professor lança notas | Passa |
| ACA-05 | Professor não publica notas | Passa |
| ACA-06 | Delegado não lança notas | Passa |
| ACA-07 | Delegado marca presenças da aula | Passa |
| ACA-08 | Delegado não marca presenças do estágio | Passa |
| ACA-09 | Coordenador de estágios marca presenças do estágio | Passa |
| ACA-10 | Coordenador pedagógico cria disciplinas | Passa |
| EST-01 estudantes | O estudante não lê a tabela estudantes | Passa |
| EST-01 pagamentos | O estudante não lê a tabela pagamentos | Passa |
| EST-01 registos | O estudante não lê a tabela registos | Passa |
| EST-01 configuracoes | O estudante não lê a tabela configuracoes | Passa |
| EST-01 perfis | O estudante não lê a tabela perfis | Passa |
| EST-01 transferencias | O estudante não lê a tabela transferencias | Passa |
| EST-01 impressoes | O estudante não lê a tabela impressoes | Passa |
| EST-02 | O estudante recebe só a sua ficha | Passa |
| EST-03 | A nota por publicar não aparece no portal | Passa |
| EST-04 | A equipa não usa a função do portal | Passa |
| POR-01 | Secretaria de outra unidade não cria a entrada | Passa |
| POR-02 | Sem BI na ficha não se cria a entrada | Passa |
| POR-03 | Professor não cria entradas | Passa |
| POR-04 | Secretaria da unidade cria a entrada e recebe a senha provisória | Passa |
| POR-05 | O estudante entra com a senha provisória | Passa |
| POR-06 | Antes de activar, o portal não entrega a ficha | Passa |
| POR-07 | BI errado não activa | Passa |
| POR-08 | BI certo activa, mesmo escrito com espaços | Passa |
| POR-09 | A senha provisória deixa de servir | Passa |
| POR-10 | Com a senha nova vê a sua ficha | Passa |
| POR-11 | Não se cria uma segunda entrada | Passa |
| POR-12 | Secretaria não repõe senhas | Passa |
| POR-13 | Directora repõe a senha | Passa |
| POR-14 | Depois de reposta, a senha anterior deixa de servir | Passa |
| SIM-01 | 30 recibos pedidos ao mesmo tempo por duas unidades: nenhum número repetido | Passa |
| SIM-02 | 12 impressões ao mesmo tempo ficam numeradas de 1 a 12 | Passa |
| SIM-03 | Dois registos com o mesmo identificador: só entra um | Passa |
| IMP-01 | Outra unidade não imprime este recibo | Passa |
| IMP-02 | Professor não imprime recibos | Passa |
| IMP-03 | Ninguém escreve a contagem à mão | Passa |
| CMP-01 | Secretaria junta o comprovativo | Passa |
| CMP-02 | Outra unidade não junta comprovativos aqui | Passa |
| CMP-03 | O estudante não junta nem lê comprovativos pela base | Passa |
| CMP-04 | A Direcção abre o comprovativo | Passa |
| CMP-05 | Outra unidade não abre o comprovativo | Passa |
| CMP-06 | Não há endereço público | Passa |
| CMP-07 | Um comprovativo não se troca nem se apaga | Passa |
| CMP-08 | Ficheiros de outro tipo são recusados | Passa |
| CMP-09 | Ficheiros com mais de 5 MB são recusados | Passa |
| TRF-01 | Outra unidade não pede a transferência | Passa |
| TRF-02 | Sem motivo não se pede | Passa |
| TRF-03 | A Secretaria de origem pede | Passa |
| TRF-04 | Não se pede duas vezes | Passa |
| TRF-05 | A origem não aceita por si | Passa |
| TRF-06 | Uma terceira unidade não vê o pedido | Passa |
| TRF-07 | Duas decisões ao mesmo tempo: só vale uma | Passa |
| TRF-08 | O estudante passa para Viana e sai do Zango 2 | Passa |
| TRF-09 | Viana vê os pagamentos antigos, mas não os altera | Passa |
| RES-01 | Duas pessoas da Direcção ao mesmo tempo criam um só resumo | Passa |
| RES-02 | A Secretaria não lê o resumo | Passa |
| RES-03 | O resumo guardado não se altera | Passa |
| PRC-01 Secretaria | Secretaria não cria preços | Passa |
| PRC-01 Coordenador | Coordenador não cria preços | Passa |
| PRC-01 Professor | Professor não cria preços | Passa |
| PRC-01 Estudante | Estudante não cria preços | Passa |
| PRC-02 | Directora cria um preço por confirmar | Passa |
| PRC-03 | O estudante não vê um preço por confirmar | Passa |
| PRC-04 | Secretaria não confirma preços | Passa |
| PRC-05 | Director confirma e o nome gravado é o verdadeiro | Passa |
| PRC-06 | Um preço confirmado não muda de valor | Passa |
| PRC-07 | Um preço confirmado não se apaga | Passa |
| PRC-08 Coordenador Pedagógico | Coordenador Pedagógico não vê preços | Passa |
| PRC-08 Coordenador de Estágios | Coordenador de Estágios não vê preços | Passa |
| PRC-08 Professor | Professor não vê preços | Passa |
| PRC-08 Delegado | Delegado não vê preços | Passa |
| PRC-09 | Secretaria vê os preços | Passa |
| PRC-10 | O estudante recebe os preços do seu curso e a sua excepção | Passa |
| PRC-11 | O estudante não recebe outro curso nem a excepção de outro estudante | Passa |
| PRC-12 | O portal não mostra motivos nem nomes | Passa |
| PRC-13 | Dois preços iguais ao mesmo tempo: só entra um | Passa |
| PRC-14 | Secretaria não revoga | Passa |
| PRC-15 | Não se revoga para trás | Passa |
| PRC-16 | Directora revoga com o seu nome | Passa |
| PRC-17 | Secretaria não cria bolsas | Passa |
| PRC-18 | Directora cria e confirma uma bolsa de 50% | Passa |
| PRC-19 | Uma bolsa confirmada não se altera | Passa |
| PRC-20 | Desconto acima de 100% ou sem estudante é recusado | Passa |
| PRC-21 | Directora define o preço de um artigo geral | Passa |
| PRC-22 | O estudante vê a sua bolsa e os artigos gerais, não a bolsa de outro | Passa |
| FEC-01 | Não fecha com pagamentos por confirmar | Passa |
| FEC-02 | Fecho com 1 Kz de diferença é recusado | Passa |
| FEC-03 | A Secretaria não fecha o caixa | Passa |
| FEC-04 | Direcção fecha o Zango 2; dois fechos ao mesmo tempo: só entra um | Passa |
| FEC-05 | Zango 2 fechado não recebe mais nesse dia | Passa |
| FEC-06 | Viana continua a receber no mesmo dia | Passa |
| FEC-07 | «Todas» não fecha por cima do Zango 2 | Passa |
| FEC-08 | Viana não vê o fecho do Zango 2 | Passa |
| FEC-09 | Zango 2 vê o seu fecho | Passa |

## Percurso no navegador, com sessões separadas

| Código | Verificação | Resultado |
|---|---|---|
| NAV-00 | Dia anterior por fechar bloqueia a Secretaria; o fecho da Directora desbloqueia | Passa |
| NAV-01 | Secretaria do Zango 2 matricula um estudante pelo formulário | Passa |
| NAV-02 | Regista um pagamento e o recibo sai como talão provisório | Passa |
| NAV-03 | Junta o comprovativo no próprio recibo | Passa |
| NAV-04 | A segunda impressão sai marcada como reimpressão n.º 1 | Passa |
| NAV-05 | A Directora vê o pagamento e o comprovativo noutro computador e confirma | Passa |
| NAV-06 | Depois de recarregar, a Secretaria vê a confirmação com o nome de quem confirmou | Passa |
| NAV-07 | Viana não vê este estudante nem este pagamento | Passa |
| NAV-08 | Sair e voltar a entrar noutro navegador: os dados estão lá | Passa |
| NAV-09 | A Secretaria cria a entrada do estudante no ecrã Operação | Passa |
| NAV-10 | O estudante activa a conta no telemóvel e vê o seu pagamento | Passa |
| NAV-10B | No portal, o estudante vê a inscrição que pagou | Passa |
| NAV-11 | A Secretaria pede a transferência e Viana aceita | Passa |
| NAV-12 | Dois computadores mudam campos diferentes da mesma ficha: ficam os dois | Passa |
| NAV-13 | Listas descarregam em PDF, Word e Excel | Passa |
| NAV-14 | Resumo semanal criado uma só vez, sem ninguém o pedir | Passa |
| TEL prof-enfermagem | Todos os ecrãs de «prof-enfermagem» abrem no telemóvel, sem erro e sem passar da largura | Passa |
| TEL coord-estagios | Todos os ecrãs de «coord-estagios» abrem no telemóvel, sem erro e sem passar da largura | Passa |
| TEL delegado | Todos os ecrãs de «delegado» abrem no telemóvel, sem erro e sem passar da largura | Passa |
| TEL coord-pedagogico | Todos os ecrãs de «coord-pedagogico» abrem no telemóvel, sem erro e sem passar da largura | Passa |
| TEL sec-zango | Todos os ecrãs de «sec-zango» abrem no telemóvel, sem erro e sem passar da largura | Passa |
| TEL director | Todos os ecrãs de «director» abrem no telemóvel, sem erro e sem passar da largura | Passa |
| ERR-01 | Nenhum erro de programação em todo o percurso | Passa |

## Erros humanos, falha de rede, impressão e reconciliação

| Código | Verificação | Resultado |
|---|---|---|
| CXA-01 | Com Viana por fechar, a Secretaria do Zango 2 continua a receber | Passa |
| HUM-01 | Pagamento de 0 Kz é recusado | Passa |
| HUM-02 | Pagamento de valor negativo é recusado | Passa |
| HUM-03 | Pagamento com data futura não fica gravado | Passa |
| HUM-04 | Nome que não existe: pede a matrícula primeiro | Passa |
| HUM-05 | Duplo clique lança um só pagamento | Passa |
| RED-01 | Internet cai ao registar: avisa e não inventa recibo; ao repetir fica um só | Passa |
| RED-02 | Ficha alterada sem internet chega à base quando a ligação volta | Passa |
| TUR-01 professor | O professor vê a lista da sua turma, sem telefones nem BI | Passa |
| TUR-01 delegado | O delegado vê a lista da sua turma, sem telefones nem BI | Passa |
| MOD-01 | Passagem de módulo recusada enquanto faltam requisitos, e diz quais | Passa |
| MOD-02 | Com tudo cumprido, o estudante passa ao módulo 2 e fica gravado | Passa |
| IMP-A4 | O talão imprime numa só folha A4 | Passa |
| PRE-01 | Secretaria vê os preços e não tem botões para os mudar | Passa |
| PRE-02 | Directora define o preço base no ecrã; fica gravado e a Secretaria vê-o | Passa |
| REC-01 | Cada dia e unidade: o total do ecrã é igual à soma da base, com 0 Kz de diferença | Passa |
| REC-02 | Depois de anular um pagamento, os totais continuam iguais e o valor sai da conta | Passa |

## Notas, presenças, estágios, conta, inventário, indicação, importação e reposição (v41)

Comando: `node supabase/staging/local/testes-modulos.mjs`. Capturas dos ecrãs: `node supabase/staging/local/capturas.mjs <pasta>`.

Resultado com `bab5dbe`. Na v41 falhavam também CON-06 e CON-07.

| Código | Verificação | Resultado |
|---|---|---|
| EST-01 | A Directora cria o hospital; a Secretaria não tem esse botão | Passa |
| EST-02 | O estudante com o estágio pago é colocado pelo formulário e fica gravado | Passa |
| EST-03 | O mesmo estudante não é colocado duas vezes no mesmo estágio | Passa |
| EST-04 | O Coordenador de Estágios marca uma falta; repetir o mesmo dia corrige e não duplica | Passa |
| EST-05 | A falta no estágio entra na conta do estudante na Secretaria | Passa |
| PRA-01 | O Coordenador regista a aula prática e marca a presença | Passa |
| PRS-01 | O Delegado marca a presença na aula e a Direcção vê-a noutro computador | Passa |
| PRS-02 | O Professor e a Secretaria não têm o ecrã de marcar presenças | Passa |
| NOT-01 | Nota acima de 20 é recusada e nada fica gravado | Passa |
| NOT-02 | O Professor lança as notas, sem poder publicar | Passa |
| NOT-03 | Antes de publicada, a nota não chega ao portal do estudante | Passa |
| NOT-04 | A Directora publica a pauta e o estudante vê a nota no portal | Passa |
| CON-01 | A conta é igual na Secretaria e na Direcção, estudante a estudante | Passa |
| CON-02 | Em todas as contas a soma fecha com 0 Kz de diferença | Passa |
| CON-03 | O que o portal diz estar em dívida é igual ao vencido na Secretaria | Passa |
| CON-04 | Com uma dívida anterior, o portal e a Secretaria mostram o mesmo valor | **FALHA** |
| CON-05 | Curso de 18 meses: a base é 242.500 Kz e a conta e os Devedores dizem o mesmo | Passa |
| CON-06 | Curso curto de pagamento único por pagar: a conta e os Devedores dizem o mesmo | Passa |
| CON-07 | Curso de 6 meses com mensalidade: a conta, os Devedores e a Situação dizem o mesmo | Passa |
| INV-01 | A Secretaria cria o artigo, dá entrada de 10 e saída de 3: ficam 7, também depois de recarregar | Passa |
| INV-02 | Saída maior do que o stock é recusada | Passa |
| INV-03 | Viana não vê o artigo do Zango 2 | Passa |
| IND-01 | A Secretaria regista a indicação e não a pode pagar | Passa |
| IND-02 | A Directora paga o bónus e ele sai do caixa uma só vez, ao kwanza | Passa |
| IMP-01 | Ficheiro .xlsx: entram as linhas certas; a repetida e a errada ficam de fora com motivo | Passa |
| IMP-02 | A Direcção reverte o lote e os estudantes importados saem da base | Passa |
| REP-01 | Repor uma cópia devolve a ficha alterada e não perde o que entrou depois | **FALHA** |

## Numeração anual (migração 010, `51afa24`)

Comando, numa base nova com a 010: `node supabase/staging/local/testes-numeracao.mjs`.

| Código | Verificação | Resultado |
|---|---|---|
| NUM-01 | 60 pagamentos ao mesmo tempo em três unidades, com 15 recusados pelo meio: talões seguidos, sem repetidos nem buracos | Passa |
| NUM-02 | A Secretaria não escolhe o número: o que mandar é ignorado | Passa |
| NUM-03 | A Secretaria não confirma, por isso não obtém recibo | Passa |
| NUM-04 | Director e Directora confirmam 30 ao mesmo tempo: recibos seguidos, e cada um conserva o talão | Passa |
| NUM-05 | Dois a confirmar o mesmo pagamento: um só recibo | Passa |
| NUM-06 | Nem o Director muda um número já emitido | Passa |
| NUM-07 | Anular conserva o número, e o recibo seguinte não o reutiliza | Passa |
| NUM-08 | Talão anulado antes da confirmação nunca chega a recibo | Passa |
| NUM-09 | A reimpressão conserva o número original | Passa |
| NUM-10 | O estudante recebe número de estudante e número de matrícula, em séries diferentes | Passa |
| NUM-11 | Estudante inscrito em 2026 conserva o número original | Passa |
| NUM-12 | Um número da Secretaria não se troca depois de dado | Passa |
| NUM-13 | Fechos do Zango 2 e de Viana recebem números da mesma contagem | Passa |
| NUM-14 | Declaração e processo de estágio recebem DEC e EST; um certificado não | Passa |
| NUM-15 | Ninguém mexe na contagem pela internet; o professor e quem não entrou não emitem números | Passa |
| NUM-16 | No ano novo cada série recomeça em 000001 e a do ano anterior fica intacta | Passa |
| NUM-17 | Talão do ano anterior confirmado no ano novo: recibo do ano novo, talão inalterado | Passa |
| NUM-18 | Recibo antigo anulado ou consultado no ano novo conserva o número | Passa |
| NUM-19 | O ano é o de Luanda: 31 de Dezembro às 23h30 UTC já é ano novo | Passa |
| NUM-20 | Nenhum número repetido em toda a base | Passa |

## midas-staging, pela internet (v55, com a 010 e a 011)

Comandos no início de `supabase/staging/testes-internet.mjs`.

| Código | Verificação | Resultado |
|---|---|---|
| INT-01 | As 16 contas fictícias entram pela internet | Passa |
| INT-02 | Sem entrar e com a conta desactivada não se lê nada | Passa |
| INT-03 | Cada Secretaria inscreve na sua unidade, é recusada na outra e não vê a outra | Passa |
| INT-04 | Pagamento da Secretaria fica por confirmar; só a Direcção confirma; ninguém o apaga | Passa |
| INT-05 | 30 pagamentos ao mesmo tempo em duas unidades: talões seguidos, nenhum repetido; o contador antigo recusa | Passa |
| INT-14 | O delegado sabe quem pode assistir, sem valores nem pagamentos; a Secretaria e quem não entrou são recusados | Passa |
| INT-15 | A declaração recebe número anual; a outra unidade não a lê nem cria documentos deste estudante | Passa |
| INT-06 | A aplicação usa a base de testes e nunca a oficial | Passa |
| INT-07 | A Secretaria matricula pelo ecrã e o estudante fica gravado na internet | Passa |
| INT-08 | Regista a inscrição de 17.500 Kz e sai o talão provisório | Passa |
| INT-09 | Noutro computador a Directora confirma, e a Secretaria vê a confirmação | Passa |
| INT-10 | O estudante activa a conta no telemóvel e vê o recibo | Passa |
| INT-11 | A base do curso de 18 meses é 242.500 Kz, com 0 Kz de diferença | Passa |
| INT-12 | Coordenadores, professor e delegado entram no telemóvel e vêem só os seus ecrãs | Passa |
| INT-13 | Nenhum erro de programação no percurso | Passa |

## Numeração anual pelos ecrãs e em volume (v46, 010 revista)

Guiões: `testes-numeracao-ecras.mjs` e `testes-numeracao-volume.mjs`, em `supabase/staging/local/`.

| Código | Verificação | Resultado |
|---|---|---|
| NUE-01 | Matrícula pelo formulário: recebe o MIDAS e o MAT seguintes | Passa |
| NUE-02 | Pagamento pelo formulário: o talão mostra o TAL seguinte e ainda não há recibo | Passa |
| NUE-03 | A Directora confirma no ecrã: sai o REC seguinte e fica a referência do talão | Passa |
| NUE-04 | A Secretaria imprime duas vezes: o número não muda e a contagem não avança | Passa |
| NUE-05 | Declaração pelo formulário recebe o DEC seguinte; um certificado não gasta número | Passa |
| NUE-06 | As colocações em estágio feitas pelo formulário têm número EST, todos diferentes | Passa |
| NUE-07 | Fecho de caixa de Viana pelo ecrã recebe o CX seguinte | Passa |
| NUE-08 | Nenhum erro de programação no percurso | Passa |
| VOL-01 | 5.000 pagamentos em envios de 500, com Viana a registar 20 ao mesmo tempo: nenhum repetido, nenhum buraco | Passa |
| VOL-02 | 5.000 pagamentos num só envio: a base aguenta e numera todos | Passa |
| VOL-03 | O mesmo pagamento enviado 30 vezes ao mesmo tempo fica uma só vez e gasta um só número | Passa |

## Importação, professores, disciplinas, horários, calendário e painel (v47)

Guião: `supabase/staging/local/testes-importacao-operacao.mjs`, depois de `arrancar.sh`, `testes-base.mjs` e `testes-navegador.mjs`.

| Código | Verificação | Resultado |
|---|---|---|
| IMP-10 | Estudantes: entram com o número antigo e sem número recebem o da base, logo no ecrã | Passa |
| IMP-11 | Turmas: entra pelo ficheiro, fica certo na base, e a reversão repõe o que estava | Passa |
| IMP-12 | Pagamentos já recebidos: entra pelo ficheiro, fica certo na base, e a reversão repõe o que estava | Passa |
| IMP-13 | Dívidas anteriores: entra pelo ficheiro, fica certo na base, e a reversão repõe o que estava | Passa |
| IMP-14 | Notas: entra pelo ficheiro, fica certo na base, e a reversão repõe o que estava | Passa |
| IMP-15 | Faltas e presenças: entra pelo ficheiro, fica certo na base, e a reversão repõe o que estava | Passa |
| IMP-16 | Matrículas (actualizar): entra pelo ficheiro, fica certo na base, e a reversão repõe o que estava | Passa |
| IMP-17 | Estágios: entra pelo ficheiro, fica certo na base, e a reversão repõe o que estava | Passa |
| IMP-18 | Professores: entra pelo ficheiro, fica certo na base, e a reversão repõe o que estava | Passa |
| IMP-19 | Funcionários: entra pelo ficheiro, fica certo na base, e a reversão repõe o que estava | Passa |
| IMP-20 | A Secretaria só vê as três categorias dela | Passa |
| IMP-21 | Viana não vê o estudante importado no Zango 2; reverter o lote tira-o da base | Passa |
| OPE-01 | A Direcção regista um professor; o telefone repetido é recusado; o Coordenador Pedagógico vê-o noutro computador | Passa |
| OPE-02 | O Coordenador Pedagógico cria a disciplina com esse professor; a repetida é recusada | Passa |
| OPE-03 | A Secretaria marca a aula; sobreposição da turma e do professor são recusadas | Passa |
| OPE-04 | Viana não vê o horário do Zango 2; o Coordenador vê | Passa |
| OPE-05 | A Direcção marca uma data no calendário; fim antes do início e data repetida são recusados | Passa |
| OPE-06 | A Secretaria do Zango 2 vê a data e não a pode mudar, nem pelo ecrã nem pela base; Viana não a vê no ecrã | Passa |
| OPE-07 | Uma prova marcada em Académico aparece sozinha no calendário | Passa |
| REC-03 | Painel: os gráficos «Receita por mês» e «Receita por curso» dão o mesmo que o total recebido | **FALHA** |
| PRG-01 | Nenhum erro de programação no percurso | Passa |

Repetidos sem alteração de texto: base (v47), navegador (v47), erros (v45, com o RED-01 reescrito), módulos (v47, 27 de 27) e internet (v46, 13 de 13).

## Operação entre sessões (v55, com a 011)

| Código | Verificação | Resultado |
|---|---|---|
| DSP-01 | A Secretaria do Zango 2 regista uma despesa e a Directora vê-a na caixa | Passa |
| DSP-02 | A Secretaria de Viana não vê a despesa do Zango 2 | Passa |
| DSP-03 | Despesa de 0 Kz ou negativa é recusada | Passa |
| DEV-01 | A Secretaria não tem como autorizar uma devolução, nem pelo ecrã nem por pedido directo à base | Passa |
| DEV-02 | Não se devolve mais do que o confirmado: 87.501 Kz recusado, sem contar os 9.000 Kz por confirmar | Passa |
| DEV-03 | A Directora autoriza 5.000 Kz; a caixa do dia desce 5.000 Kz e a segunda devolução respeita a primeira | Passa |
| DEV-04 | A Secretaria do Zango 2 vê a devolução com quem autorizou; a de Viana não | Passa |
| ESC-01 | A Directora cria a escala com o estudante colocado e ela fica na base | Passa |
| ESC-02 | O Coordenador de Estágios vê a escala, mas não a cria nem altera | Passa |
| ESC-03 | O estudante vê no portal o hospital, o turno, a hora e o ponto de encontro | Passa |
| ESC-04 | À terceira falta o estágio fica suspenso para a Directora e no portal, e já não se marca presença | Passa |
| PRM-01 | Sem práticas pagas o estudante não está livre para a aula prática, para a Direcção e para a Secretaria | Passa |
| PRM-02 | Um mês pago e por confirmar não liberta; depois de confirmado liberta | Passa |
| PRM-03 | Duas aulas no mês passado gastam um só mês; este mês volta a pedir pagamento | Passa |
| PRM-04 | No ecrã de presenças a Directora vê «Práticas por pagar» e não marca «Presente» | Passa |
| DEL-01 | Aula: a Directora e o delegado podem marcar «Presente» a quem pagou, e não a quem está suspenso por dívida | Passa |
| DEL-02 | Aula prática: a Directora e o delegado podem marcar «Presente» a quem pagou as práticas, e não a quem não pagou | Passa |
| DEL-03 | A resposta dada ao delegado só traz dois sim/não por estudante; estudante e sem sessão não a lêem | Passa |
| SIT-01 | Situação: Coordenadores, delegado e professor vêem só «Pode» ou «Não pode assistir», igual à Direcção, sem valores nem «Suspenso» | Passa |
| SUS-01 | Uma mensalidade em atraso bloqueia as aulas, mas não suspende; duas suspendem, e todos os perfis vêem o mesmo | Passa |
| SUS-02 | O quadro da Secretaria mostra «Suspenso» e o valor vencido | Passa |
| SUS-03 | No portal o estudante suspenso vê a dívida e as notas ocultas | Passa |
| SUS-04 | Pagamento por confirmar tira a suspensão mas não a dívida (decisão de 31 Dez); confirmado pela Direcção, sai a mensalidade | Passa |
| SUS-05 | Uma excepção autorizada pela Direcção levanta o bloqueio em todas as sessões; a Secretaria não a pode criar | Passa |
| SUS-06 | Uma excepção vale até ao próprio dia «Válida até»; no dia seguinte o bloqueio volta, na Direcção e na resposta ao delegado | Passa |
| DOC-01 | A Secretaria regista uma declaração em preparação e o estudante vê-a no portal | Passa |
| DOC-02 | O certificado de quem deve não passa a «Pronto para levantar» | Passa |
| DOC-03 | A Secretaria de Viana não vê o documento do Zango 2 | Passa |
| DOC-04 | A Secretaria de Viana também não escreve documentos de um estudante do Zango 2 por pedido directo à base; a do Zango 2 escreve | Passa |
| AVI-01 | Aviso para todos chega ao portal; aviso para Viana não chega a um estudante do Zango 2 | Passa |
| AVI-02 | Aviso do hospital chega só aos colocados nesse hospital | Passa |
| AVI-03 | «Li este aviso» fica gravado e continua lido na entrada seguinte | Passa |
| AVI-04 | Aviso que promete emprego garantido é recusado; a Secretaria não tem o botão | Passa |
| AVI-05 | Aviso para uma turma que não existe é recusado e não fica gravado | Passa |
| AVI-06 | Aviso para a turma chega a quem é dela e não a quem é de outra | Passa |
| APT-01 | Aptidão para a defesa: só contam pagamentos confirmados e o estágio curricular concluído em Académico; certificado e declaração não se exigem | Passa |
| SES-01 | Aos 14 minutos a sessão continua; passados 15 fecha, pede a senha e recarregar não a reabre | Passa |
| SES-02 | Quem trabalha não é expulso: mexer na página volta a contar do zero | Passa |
| SES-03 | A entrada e o fecho por inactividade ficam no histórico, com quem, perfil e unidade | Passa |
| SES-04 | Só a Direcção lê o histórico; a Secretaria não o vê nem o altera | Passa |
| SES-05 | O portal do estudante também fecha ao fim de 15 minutos | Passa |
| ALE-01 | Os alertas da Directora batem certo com a base: por confirmar, anulado, devolução e stock baixo | Passa |
| ALE-02 | O stock reposto pela Secretaria tira o alerta da Directora | Passa |
| ALE-03 | A Secretaria não tem o separador de alertas | Passa |
| FOR-01 | Painel, lista de devedores e resumo semanal contam os mesmos estudantes em formação com atraso | Passa |
| CRM-01 | A Secretaria cola um contacto e a Directora vê-o na sua sessão | Passa |
| CRM-02 | Colar o mesmo número outra vez não cria um segundo contacto | Passa |
| CRM-03 | A mudança de estado feita pela Directora chega à Secretaria, com o histórico | Passa |
| CRM-04 | Coordenadores não lêem contactos, nem pelo ecrã nem na base | Passa |
| CRM-05 | Converter abre a matrícula com o nome e o telefone do contacto | Passa |
| OBS-02 | Sem resposta da base: um só aviso, não imprime sem número e, quando o número chega, imprime com ele | Passa |
| REL-pagamentos | Relatório «pagamentos»: PDF, Word e Excel verdadeiros com o total da base, sem os por confirmar nem os anulados | Passa |
| REL-receitasMes | Relatório «receitasMes»: PDF, Word e Excel verdadeiros com o total da base, sem os por confirmar nem os anulados | Passa |
| REL-porFormaPagamento | Relatório «porFormaPagamento»: PDF, Word e Excel verdadeiros com o total da base, sem os por confirmar nem os anulados | Passa |
| REL-receitasUnidade | Relatório «receitasUnidade»: PDF, Word e Excel verdadeiros com o total da base, sem os por confirmar nem os anulados | Passa |
| REL-porCurso | Relatório «porCurso»: PDF, Word e Excel verdadeiros com o total da base, sem os por confirmar nem os anulados | Passa |
| NOI-01 | No modo noite o texto das tabelas lê-se (contraste de 4,5 ou mais) e o modo fica só nesse computador | Passa |

A APT-01 falhou na corrida completa por erro dos dados do teste (pagamentos parciais, que a regra não aceita); corrigidos os dados, passou.

## Duas pessoas no mesmo registo (v55)

| Código | Verificação | Resultado |
|---|---|---|
| SIM-01 | Secretaria muda o horário e Coordenador o professor da mesma turma: ficam os dois | Passa |
| SIM-02 | A Secretaria sem ligação muda a turma enquanto a Directora muda outro campo: ao voltar ficam os dois | Passa |
| SIM-03 | Mudam os dois o mesmo campo, um deles sem ligação: fica um só valor, e os dois ecrãs mostram o da base | Passa |
| SIM-04 | Candidato: a Directora e a Secretaria acrescentam contactos ao mesmo tempo e nenhum se perde | Passa |
| SIM-05 | A Directora muda um preço e uma unidade nova: as duas Secretarias vêem-nos sem sair do sistema | Passa |
| SIM-06 | Director e Directora mudam definições diferentes no mesmo instante: ficam as duas | Passa |
| SIM-07 | Registo eliminado pela Directora: a alteração feita sem ligação pela Secretaria não o ressuscita e fica à vista como falha | Passa |
| SIM-08 | Dez gravações simultâneas de dois perfis na mesma turma: nenhuma se perde | Passa |
| SIM-09 | Pagamento: a Secretaria anula e a Directora confirma ao mesmo tempo; o resultado é um só e coerente | Passa |

Repetidos na v55, sem alteração de texto e sem falhas: base 138, navegador 23, erros 17, módulos 27, números pelos ecrãs 8, importação 21 (a REC-03 passa).

## Cópia externa (função 37), 1 Jan 2027

Base oficial e GitHub só por leitura; nenhuma senha vista. A recuperação fez-se numa base local com dados fictícios, com o mesmo programa (`midas-copias`, `3dfa4b5`),
a partir da réplica com as migrações 001 a 011 e para um segundo Supabase vazio, com entrada, regras e ficheiros verdadeiros.

| Código | Verificação | Resultado |
|---|---|---|
| COP-01 | A cópia oficial correu no repositório privado (execução 53156741376, 16h11) e repôs 16 tabelas e 187 linhas iguais | Passa |
| COP-02 | Contagem independente da base oficial às 16h18: 14 tabelas e 185 linhas, mais a conta e a identidade, 187 | Passa |
| COP-03 | O registo da execução não mostra a ligação nem a palavra-passe | Passa |
| COP-04 | O ficheiro está cifrado (AES-256) e não tem nomes nem contas legíveis; a soma sha256 confere | Passa |
| COP-05 | Palavra-passe errada e ficheiro estragado são recusados, sem escrever nada | Passa |
| COP-06 | Recusa repor numa base que já tem tabelas | Passa |
| COP-07 | Uma diferença no conteúdo de uma tabela faz falhar a reposição | Passa |
| COP-08 | Emergência: num projecto Supabase novo e vazio, 20 tabelas e 180 linhas iguais | Passa |
| COP-09 | Na base reposta as 16 contas entram com a senha de antes, vêem o mesmo número de linhas em seis tabelas e o mesmo portal; sem sessão não se lê nada | Passa |

COP-04 a COP-09 são da cópia fictícia: o ficheiro da base oficial não foi descarregado nem aberto.
**Por observar:** a primeira execução automática, às 03h40 de 2 Jan 2027. **Fora da cópia:** os ficheiros enviados; hoje não há nenhum na base oficial. Cada cópia dura 90 dias.

## Sete dias de operação no `midas-staging` (v56, datas simuladas, 1 Jan 2027)

| Código | Verificação | Resultado |
|---|---|---|
| D1-01 | A Secretaria de Zango 2 faz 4 matrículas com 17.500 Kz de inscrição, com duplo clique em «Gerar», e fica uma ficha por pessoa | Passa |
| D1-02 | A Secretaria de Viana faz 4 matrículas com 17.500 Kz de inscrição, com duplo clique em «Gerar», e fica uma ficha por pessoa | Passa |
| D1-03 | A Secretaria de Cazenga faz 4 matrículas com 17.500 Kz de inscrição, com duplo clique em «Gerar», e fica uma ficha por pessoa | Passa |
| D1-04 | As 12 fichas têm números diferentes e seguidos, com as três unidades a matricular ao mesmo tempo | Passa |
| D1-05 | Matricular outra vez a mesma pessoa (mesmo BI e nome) avisa e não cria ficha | Passa |
| D1-06 | Zango 2: pagamento do fascículo; o ecrã propõe 18.000 Kz e o duplo clique não o lança duas vezes | Passa |
| D1-07 | Viana: pagamento do fascículo; o ecrã propõe 18.000 Kz e o duplo clique não o lança duas vezes | Passa |
| D1-08 | Cazenga: pagamento do fascículo; o ecrã propõe 18.000 Kz e o duplo clique não o lança duas vezes | Passa |
| D1-09 | A Secretaria junta o comprovativo ao pagamento | Passa |
| D1-10 | Zango 2: a Secretaria põe três estudantes na turma que já está a meio (aulas desde 5 de Outubro) | Passa |
| D1-11 | Viana: a Secretaria põe três estudantes na turma que já está a meio (aulas desde 5 de Outubro) | Passa |
| D1-12 | Cazenga: a Secretaria põe três estudantes na turma que já está a meio (aulas desde 5 de Outubro) | Passa |
| D1-13 | A Secretaria de Viana não vê estudantes nem pagamentos das outras unidades | Passa |
| D1-14 | Antes de confirmado, nada entra no caixa; a Directora confirma os 15 pagamentos um a um | Passa |
| D1-15 | Conferência: cada pagamento do livro está uma só vez na base, com o valor, a unidade e o dia certos | Passa |
| D1-16 | Conferência: o caixa do dia, por unidade, é igual ao livro de contas (0 Kz de diferença) | Passa |
| D1-17 | Conferência: reconciliação geral sem diferenças, contas dos estudantes certas, nenhum número nem ficha repetidos | **FALHA** |
| D1-18 | Conferência: nenhuma ficha nem registo dos dias anteriores se perdeu | Passa |
| D1-19 | Fecho do dia 1 em Zango 2: 88000 Kz | Passa |
| D1-20 | Fecho do dia 1 em Viana: 88000 Kz | Passa |
| D1-21 | Nenhum erro de programação em nenhum computador neste dia | Passa |
| D2-01 | Cazenga não fechou o dia 1: a Secretaria não consegue receber e o ecrã diz porquê | Passa |
| D2-02 | A Directora fecha o dia 1 de Cazenga: 88000 Kz | Passa |
| D2-03 | Depois do fecho, Cazenga volta a receber sem sair da conta | Passa |
| D2-04 | Dívida antes de pagar: 2 meses e 3 multas, 31.000 Kz, e os três estudantes de cada turma suspensos | Passa |
| D2-05 | Zango 2: paga os dois meses e as multas num só recibo (31.000 Kz) | Passa |
| D2-06 | Zango 2: outro estudante paga só um mês (12.500 Kz) | Passa |
| D2-07 | Viana: paga os dois meses e as multas num só recibo (31.000 Kz) | Passa |
| D2-08 | Viana: outro estudante paga só um mês (12.500 Kz) | Passa |
| D2-09 | Cazenga: paga os dois meses e as multas num só recibo (31.000 Kz) | Passa |
| D2-10 | Cazenga: outro estudante paga só um mês (12.500 Kz) | Passa |
| D2-11 | Viana lança um pagamento por engano e anula-o com motivo; sem motivo é recusado | Passa |
| D2-12 | A Directora confirma; os recibos recebem número e o recibo mostra o valor certo | Passa |
| D2-13 | Dívidas depois: quem pagou tudo 0 Kz; quem pagou um mês 18.500 Kz; quem não pagou 31.000 Kz e suspenso — iguais na Secretaria e na Direcção | Passa |
| D2-14 | O ecrã «Devedores» da Secretaria mostra quem deve e quanto, sem os que estão em dia | Passa |
| D2-15 | Conferência: cada pagamento do livro está uma só vez na base, com o valor, a unidade e o dia certos | Passa |
| D2-16 | Conferência: o caixa do dia, por unidade, é igual ao livro de contas (0 Kz de diferença) | Passa |
| D2-17 | Conferência: reconciliação geral sem diferenças, contas dos estudantes certas, nenhum número nem ficha repetidos | Passa |
| D2-18 | Conferência: nenhuma ficha nem registo dos dias anteriores se perdeu | Passa |
| D2-19 | Fecho do dia 2 em Zango 2: 43500 Kz | Passa |
| D2-20 | Fecho do dia 2 em Viana: 43500 Kz | Passa |
| D2-21 | Fecho do dia 2 em Cazenga: 43500 Kz | Passa |
| D2-22 | Nenhum erro de programação em nenhum computador neste dia | Passa |
| D3-01 | A Directora regista o professor, a disciplina e uma aula no horário | Passa |
| D3-02 | Zango 2: a Secretaria abre a turma nova e põe lá o estudante novo | Passa |
| D3-03 | Viana: a Secretaria abre a turma nova e põe lá o estudante novo | Passa |
| D3-04 | Cazenga: a Secretaria abre a turma nova e põe lá o estudante novo | Passa |
| D3-05 | Zango 2: o estudante novo compra o uniforme (20.000 Kz) | Passa |
| D3-06 | Viana: o estudante novo compra o uniforme (20.000 Kz) | Passa |
| D3-07 | Cazenga: o estudante novo compra o uniforme (20.000 Kz) | Passa |
| D3-08 | O delegado marca a presença de quem pode assistir; quem tem mensalidade em atraso não pode ser marcado «Presente» | Passa |
| D3-09 | O delegado não vê valores nem dívidas em nenhum ecrã seu | Passa |
| D3-10 | A Directora vê as três presenças do dia, com o nome de quem as marcou | Passa |
| D3-11 | O Coordenador Pedagógico vê as seis turmas e nenhum valor em dinheiro | Passa |
| D3-12 | Conferência: cada pagamento do livro está uma só vez na base, com o valor, a unidade e o dia certos | Passa |
| D3-13 | Conferência: o caixa do dia, por unidade, é igual ao livro de contas (0 Kz de diferença) | Passa |
| D3-14 | Conferência: reconciliação geral sem diferenças, contas dos estudantes certas, nenhum número nem ficha repetidos | Passa |
| D3-15 | Conferência: nenhuma ficha nem registo dos dias anteriores se perdeu | Passa |
| D3-16 | Fecho do dia 3 em Zango 2: 20000 Kz | Passa |
| D3-17 | Fecho do dia 3 em Viana: 20000 Kz | Passa |
| D3-18 | Fecho do dia 3 em Cazenga: 20000 Kz | Passa |
| D3-19 | Nenhum erro de programação em nenhum computador neste dia | Passa |
| D4-01 | O Professor lança as notas dos três estudantes e não tem como publicar | Passa |
| D4-02 | A Secretaria cria a entrada no portal (em dia) e o estudante entra sozinho no telemóvel: confirma o BI e escolhe a senha | Passa |
| D4-03 | A Secretaria cria a entrada no portal (com dívida) e o estudante entra sozinho no telemóvel: confirma o BI e escolhe a senha | Passa |
| D4-04 | Antes de publicada, a nota não aparece ao estudante; publicada pela Directora, aparece | Passa |
| D4-05 | O estudante com dívida vê quanto deve (31.000 Kz) e que as notas estão ocultas | Passa |
| D4-06 | A Secretaria emite uma declaração, com número, e o estudante vê-a no portal | Passa |
| D4-07 | O certificado de quem deve não fica pronto para levantar | Passa |
| D4-08 | O estudante B paga o segundo mês (12.500 Kz); ficam só as multas, 6.000 Kz | Passa |
| D4-09 | Conferência: cada pagamento do livro está uma só vez na base, com o valor, a unidade e o dia certos | Passa |
| D4-10 | Conferência: o caixa do dia, por unidade, é igual ao livro de contas (0 Kz de diferença) | Passa |
| D4-11 | Conferência: reconciliação geral sem diferenças, contas dos estudantes certas, nenhum número nem ficha repetidos | Passa |
| D4-12 | Conferência: nenhuma ficha nem registo dos dias anteriores se perdeu | Passa |
| D4-13 | Fecho do dia 4 em Zango 2: 12500 Kz | Passa |
| D4-14 | Viana e Cazenga, sem dinheiro neste dia, não ficam com nada por fechar | Passa |
| D4-15 | Nenhum erro de programação em nenhum computador neste dia | Passa |
| D5-01 | Sem o estágio pago, a Directora não consegue colocar o estudante | Passa |
| D5-02 | A Secretaria recebe o estágio preliminar, a aula prática e a actualização de módulo (55.000 Kz) | Passa |
| D5-03 | Depois de confirmado, a colocação fica feita com número de processo; quem está suspenso não é colocado | Passa |
| D5-04 | A Directora cria a escala; o Coordenador de Estágios marca a presença no hospital | Passa |
| D5-05 | O Coordenador de Estágios marca a aula prática; só quem pagou pode ser marcado «Presente» | Passa |
| D5-06 | O estudante vê no portal o hospital, o turno, a hora e o ponto de encontro | Passa |
| D5-07 | Antes de concluir o estágio, o estudante não passa de módulo; depois passa ao módulo 2, e fica registado quem passou | Passa |
| D5-08 | O Zango 2 pede a transferência do estudante D; Viana aceita; a ficha muda de unidade e o dinheiro já pago fica no Zango 2 | Passa |
| D5-09 | Conferência: cada pagamento do livro está uma só vez na base, com o valor, a unidade e o dia certos | Passa |
| D5-10 | Conferência: o caixa do dia, por unidade, é igual ao livro de contas (0 Kz de diferença) | Passa |
| D5-11 | Conferência: reconciliação geral sem diferenças, contas dos estudantes certas, nenhum número nem ficha repetidos | Passa |
| D5-12 | Conferência: nenhuma ficha nem registo dos dias anteriores se perdeu | Passa |
| D5-13 | Fecho do dia 5 em Zango 2: 55000 Kz | Passa |
| D5-14 | Nenhum erro de programação em nenhum computador neste dia | Passa |
| D6-01 | Zango 2 e Viana registam as despesas do dia (15.000 e 8.000 Kz) | Passa |
| D6-02 | A Secretaria regista uma indicação; o bónus (10.000 Kz) só sai do caixa quando a Directora o paga, uma só vez | **FALHA** |
| D6-03 | Devolução: a Directora não consegue devolver mais do que o estudante pagou; devolve 5.000 Kz com motivo | Passa |
| D6-04 | Inventário: entram 100 luvas, saem 30, e 200 são recusadas; ficam 70 | Passa |
| D6-05 | Viana recebe uma mensalidade adiantada (12.500 Kz): não fica dívida nem dinheiro por explicar | Passa |
| D6-06 | Cazenga não vê as despesas nem o inventário das outras unidades | Passa |
| D6-07 | Conferência: cada pagamento do livro está uma só vez na base, com o valor, a unidade e o dia certos | Passa |
| D6-08 | Conferência: o caixa do dia, por unidade, é igual ao livro de contas (0 Kz de diferença) | Passa |
| D6-09 | Conferência: reconciliação geral sem diferenças, contas dos estudantes certas, nenhum número nem ficha repetidos | **FALHA** |
| D6-10 | Conferência: nenhuma ficha nem registo dos dias anteriores se perdeu | Passa |
| D6-11 | Fecho do dia 6 em Viana: 12500 Kz | Passa |
| D6-12 | Nenhum erro de programação em nenhum computador neste dia | Passa |
| D7-01 | Zango 2: último dia de recebimentos | Passa |
| D7-02 | Viana: último dia de recebimentos | Passa |
| D7-03 | Cazenga: último dia de recebimentos | Passa |
| D7-04 | A Directora confirma os pagamentos do dia | Passa |
| D7-05 | Conferência: cada pagamento do livro está uma só vez na base, com o valor, a unidade e o dia certos | Passa |
| D7-06 | Conferência: o caixa do dia, por unidade, é igual ao livro de contas (0 Kz de diferença) | Passa |
| D7-07 | Conferência: reconciliação geral sem diferenças, contas dos estudantes certas, nenhum número nem ficha repetidos | **FALHA** |
| D7-08 | Conferência: nenhuma ficha nem registo dos dias anteriores se perdeu | Passa |
| D7-09 | Fecho do dia 7 em Zango 2: 543500 Kz | Passa |
| D7-10 | Fecho do dia 7 em Viana: 387500 Kz | Passa |
| D7-11 | Fecho do dia 7 em Cazenga: 12500 Kz | Passa |
| D7-12 | Semana inteira: entraram 1478000 Kz, saíram 28000 Kz e o saldo é 1450000 Kz, no ecrã do Director-Geral | **FALHA** |
| D7-13 | A soma dos fechos guardados é igual às entradas da semana | Passa |
| D7-14 | O relatório de receitas em Excel soma o mesmo, ao kwanza | Passa |
| D7-15 | Recibos da semana: numeração sem repetições nem saltos, com o anulado à vista | Passa |
| D7-16 | As doze contas batem com o livro: pago menos devolvido, e dívida esperada | Passa |
| D7-17 | O estudante vê no telemóvel o mesmo que a Secretaria: 0 Kz para quem pagou e 31.000 Kz para quem deve | Passa |
| D7-18 | Um dia já fechado não aceita pagamentos novos, nem a Secretaria o consegue reabrir | Passa |
| D7-19 | Nenhum erro de programação em nenhum computador neste dia | Passa |

## Fim de sessão (v56, réplica local)

| Código | Verificação | Resultado |
|---|---|---|
| SEG-01 | Página aberta e parada: aos 14 minutos continua dentro, aos 15 sai sozinha | Passa |
| SEG-02 | Fechar o separador sem sair e voltar 20 minutos depois, no mesmo computador: pede a senha | **FALHA** |
| SEG-03 | Fechar o separador e voltar 5 minutos depois: continua dentro, sem perder trabalho | Passa |
| SEG-04 | Actualizar a página depois de 20 minutos parada: pede a senha | **FALHA** |
| SEG-05 | Dois separadores: quem trabalha num não é posto fora por o outro estar parado | **FALHA** |
| SEG-06 | Depois de sair, o separador e o computador não guardam a sessão | Passa |
| SEG-07 | A conta desactivada não entra | Passa |

## Turmas por unidade pelos ecrãs, com a 013 (v56, réplica local)

| Código | Verificação | Resultado |
|---|---|---|
| TUR-01 | A Secretaria do Zango 2 cria e corrige uma turma da sua unidade | Passa |
| TUR-02 | Editar a turma de Viana: o ecrã não deixa, ou avisa com clareza, e nada muda nem fica pendente | **FALHA** |
| TUR-03 | Criar uma turma noutra unidade: o ecrã não deixa, ou avisa com clareza, e nada fica pendente | **FALHA** |
| TUR-04 | Importar turmas com o perfil de Secretaria: a da sua unidade entra; a de Viana é recusada antes de gravar | **FALHA** |
| TUR-05 | Apagar a própria turma que já tem aulas no horário: não ficam aulas soltas na base | **FALHA** |

## Sete dias de operação na v57 (datas simuladas, 1 Jan 2027)

Réplica local: 122 de 122. No `midas-staging`, de 19 a 25 Dez 2026: 109 de 122, 0 Kz de diferença; as 13 estão explicadas em `TESTES.md`.

| Código | Verificação | Resultado |
|---|---|---|
| D1-01 | A Secretaria de Zango 2 faz 4 matrículas com 17.500 Kz de inscrição, com duplo clique em «Gerar», e fica uma ficha por pessoa | **FALHA** |
| D1-02 | A Secretaria de Viana faz 4 matrículas com 17.500 Kz de inscrição, com duplo clique em «Gerar», e fica uma ficha por pessoa | **FALHA** |
| D1-03 | A Secretaria de Cazenga faz 4 matrículas com 17.500 Kz de inscrição, com duplo clique em «Gerar», e fica uma ficha por pessoa | **FALHA** |
| D1-04 | As 12 fichas têm números diferentes e seguidos, com as três unidades a matricular ao mesmo tempo | Passa |
| D1-05 | Matricular outra vez a mesma pessoa (mesmo BI e nome) avisa e não cria ficha | Passa |
| D1-06 | Zango 2: pagamento do fascículo; o ecrã propõe 18.000 Kz e o duplo clique não o lança duas vezes | Passa |
| D1-07 | Viana: pagamento do fascículo; o ecrã propõe 18.000 Kz e o duplo clique não o lança duas vezes | Passa |
| D1-08 | Cazenga: pagamento do fascículo; o ecrã propõe 18.000 Kz e o duplo clique não o lança duas vezes | Passa |
| D1-09 | A Secretaria junta o comprovativo ao pagamento | Passa |
| D1-10 | Zango 2: a Secretaria põe três estudantes na turma que já está a meio (aulas desde 5 de Outubro) | Passa |
| D1-11 | Viana: a Secretaria põe três estudantes na turma que já está a meio (aulas desde 5 de Outubro) | Passa |
| D1-12 | Cazenga: a Secretaria põe três estudantes na turma que já está a meio (aulas desde 5 de Outubro) | Passa |
| D1-13 | A Secretaria de Viana não vê estudantes nem pagamentos das outras unidades | **FALHA** |
| D1-14 | Antes de confirmado, nada entra no caixa; a Directora confirma os 15 pagamentos um a um | Passa |
| D1-15 | Conferência: cada pagamento do livro está uma só vez na base, com o valor, a unidade e o dia certos | Passa |
| D1-16 | Conferência: o caixa do dia, por unidade, é igual ao livro de contas (0 Kz de diferença) | Passa |
| D1-17 | Conferência: reconciliação geral sem diferenças, contas dos estudantes certas, nenhum número nem ficha repetidos | **FALHA** |
| D1-18 | Conferência: nenhuma ficha nem registo dos dias anteriores se perdeu | Passa |
| D1-19 | Fecho do dia 1 em Zango 2: 88000 Kz | Passa |
| D1-20 | Fecho do dia 1 em Viana: 88000 Kz | Passa |
| D1-21 | Nenhum erro de programação em nenhum computador neste dia | Passa |
| D2-01 | Cazenga não fechou o dia 1: a Secretaria não consegue receber e o ecrã diz porquê | Passa |
| D2-02 | A Directora fecha o dia 1 de Cazenga: 88000 Kz | Passa |
| D2-03 | Depois do fecho, Cazenga volta a receber sem sair da conta | Passa |
| D2-04 | Dívida antes de pagar: 2 meses e 3 multas, 31.000 Kz, e os três estudantes de cada turma suspensos | Passa |
| D2-05 | Zango 2: paga os dois meses e as multas num só recibo (31.000 Kz) | Passa |
| D2-06 | Zango 2: outro estudante paga só um mês (12.500 Kz) | Passa |
| D2-07 | Viana: paga os dois meses e as multas num só recibo (31.000 Kz) | Passa |
| D2-08 | Viana: outro estudante paga só um mês (12.500 Kz) | Passa |
| D2-09 | Cazenga: paga os dois meses e as multas num só recibo (31.000 Kz) | Passa |
| D2-10 | Cazenga: outro estudante paga só um mês (12.500 Kz) | Passa |
| D2-11 | Viana lança um pagamento por engano e anula-o com motivo; sem motivo é recusado | Passa |
| D2-12 | A Directora confirma; os recibos recebem número e o recibo mostra o valor certo | Passa |
| D2-13 | Dívidas depois: quem pagou tudo 0 Kz; quem pagou um mês 18.500 Kz; quem não pagou 31.000 Kz e suspenso — iguais na Secretaria e na Direcção | Passa |
| D2-14 | O ecrã «Devedores» da Secretaria mostra quem deve e quanto, sem os que estão em dia | Passa |
| D2-15 | Conferência: cada pagamento do livro está uma só vez na base, com o valor, a unidade e o dia certos | Passa |
| D2-16 | Conferência: o caixa do dia, por unidade, é igual ao livro de contas (0 Kz de diferença) | Passa |
| D2-17 | Conferência: reconciliação geral sem diferenças, contas dos estudantes certas, nenhum número nem ficha repetidos | **FALHA** |
| D2-18 | Conferência: nenhuma ficha nem registo dos dias anteriores se perdeu | Passa |
| D2-19 | Fecho do dia 2 em Zango 2: 43500 Kz | Passa |
| D2-20 | Fecho do dia 2 em Viana: 43500 Kz | Passa |
| D2-21 | Fecho do dia 2 em Cazenga: 43500 Kz | Passa |
| D2-22 | Nenhum erro de programação em nenhum computador neste dia | Passa |
| D3-01 | A Directora regista o professor, a disciplina e uma aula no horário | **FALHA** |
| D3-02 | Zango 2: a Secretaria abre a turma nova e põe lá o estudante novo | Passa |
| D3-03 | Viana: a Secretaria abre a turma nova e põe lá o estudante novo | Passa |
| D3-04 | Cazenga: a Secretaria abre a turma nova e põe lá o estudante novo | Passa |
| D3-05 | Zango 2: o estudante novo compra o uniforme (20.000 Kz) | Passa |
| D3-06 | Viana: o estudante novo compra o uniforme (20.000 Kz) | Passa |
| D3-07 | Cazenga: o estudante novo compra o uniforme (20.000 Kz) | Passa |
| D3-08 | O delegado marca a presença de quem pode assistir; quem tem mensalidade em atraso não pode ser marcado «Presente» | Passa |
| D3-09 | O delegado não vê valores nem dívidas em nenhum ecrã seu | Passa |
| D3-10 | A Directora vê as três presenças do dia, com o nome de quem as marcou | Passa |
| D3-11 | O Coordenador Pedagógico vê as seis turmas e nenhum valor em dinheiro | Passa |
| D3-12 | Conferência: cada pagamento do livro está uma só vez na base, com o valor, a unidade e o dia certos | Passa |
| D3-13 | Conferência: o caixa do dia, por unidade, é igual ao livro de contas (0 Kz de diferença) | Passa |
| D3-14 | Conferência: reconciliação geral sem diferenças, contas dos estudantes certas, nenhum número nem ficha repetidos | **FALHA** |
| D3-15 | Conferência: nenhuma ficha nem registo dos dias anteriores se perdeu | Passa |
| D3-16 | Fecho do dia 3 em Zango 2: 20000 Kz | Passa |
| D3-17 | Fecho do dia 3 em Viana: 20000 Kz | Passa |
| D3-18 | Fecho do dia 3 em Cazenga: 20000 Kz | Passa |
| D3-19 | Nenhum erro de programação em nenhum computador neste dia | Passa |
| D4-01 | O Professor lança as notas dos três estudantes e não tem como publicar | Passa |
| D4-02 | A Secretaria cria a entrada no portal (em dia) e o estudante entra sozinho no telemóvel: confirma o BI e escolhe a senha | Passa |
| D4-03 | A Secretaria cria a entrada no portal (com dívida) e o estudante entra sozinho no telemóvel: confirma o BI e escolhe a senha | Passa |
| D4-04 | Antes de publicada, a nota não aparece ao estudante; publicada pela Directora, aparece | Passa |
| D4-05 | O estudante com dívida vê quanto deve (31.000 Kz) e que as notas estão ocultas | Passa |
| D4-06 | A Secretaria emite uma declaração, com número, e o estudante vê-a no portal | Passa |
| D4-07 | O certificado de quem deve não fica pronto para levantar | Passa |
| D4-08 | O estudante B paga o segundo mês (12.500 Kz); ficam só as multas, 6.000 Kz | Passa |
| D4-09 | Conferência: cada pagamento do livro está uma só vez na base, com o valor, a unidade e o dia certos | Passa |
| D4-10 | Conferência: o caixa do dia, por unidade, é igual ao livro de contas (0 Kz de diferença) | Passa |
| D4-11 | Conferência: reconciliação geral sem diferenças, contas dos estudantes certas, nenhum número nem ficha repetidos | **FALHA** |
| D4-12 | Conferência: nenhuma ficha nem registo dos dias anteriores se perdeu | Passa |
| D4-13 | Fecho do dia 4 em Zango 2: 12500 Kz | Passa |
| D4-14 | Viana e Cazenga, sem dinheiro neste dia, não ficam com nada por fechar | Passa |
| D4-15 | Nenhum erro de programação em nenhum computador neste dia | Passa |
| D5-01 | Sem o estágio pago, a Directora não consegue colocar o estudante | Passa |
| D5-02 | A Secretaria recebe o estágio preliminar, a aula prática e a actualização de módulo (55.000 Kz) | Passa |
| D5-03 | Depois de confirmado, a colocação fica feita com número de processo; quem está suspenso não é colocado | Passa |
| D5-04 | A Directora cria a escala; o Coordenador de Estágios marca a presença no hospital | Passa |
| D5-05 | O Coordenador de Estágios marca a aula prática; só quem pagou pode ser marcado «Presente» | Passa |
| D5-06 | O estudante vê no portal o hospital, o turno, a hora e o ponto de encontro | Passa |
| D5-07 | Antes de concluir o estágio, o estudante não passa de módulo; depois passa ao módulo 2, e fica registado quem passou | **FALHA** |
| D5-08 | O Zango 2 pede a transferência do estudante D; Viana aceita; a ficha muda de unidade e o dinheiro já pago fica no Zango 2 | Passa |
| D5-09 | Conferência: cada pagamento do livro está uma só vez na base, com o valor, a unidade e o dia certos | Passa |
| D5-10 | Conferência: o caixa do dia, por unidade, é igual ao livro de contas (0 Kz de diferença) | Passa |
| D5-11 | Conferência: reconciliação geral sem diferenças, contas dos estudantes certas, nenhum número nem ficha repetidos | **FALHA** |
| D5-12 | Conferência: nenhuma ficha nem registo dos dias anteriores se perdeu | Passa |
| D5-13 | Fecho do dia 5 em Zango 2: 55000 Kz | Passa |
| D5-14 | Nenhum erro de programação em nenhum computador neste dia | Passa |
| D6-01 | Zango 2 e Viana registam as despesas do dia (15.000 e 8.000 Kz) | Passa |
| D6-02 | A Secretaria regista uma indicação; o bónus (10.000 Kz) só sai do caixa quando a Directora o paga, uma só vez | Passa |
| D6-03 | Devolução: recusa mais do que o pago, mais do que o recibo, sem recibo e com o recibo de outra pessoa; devolve 5.000 Kz com motivo | Passa |
| D6-04 | Inventário: entram 100 luvas, saem 30, e 200 são recusadas; ficam 70 | Passa |
| D6-05 | Viana recebe uma mensalidade adiantada (12.500 Kz): não fica dívida nem dinheiro por explicar | Passa |
| D6-06 | Cazenga não vê as despesas nem o inventário das outras unidades | Passa |
| D6-07 | Conferência: cada pagamento do livro está uma só vez na base, com o valor, a unidade e o dia certos | Passa |
| D6-08 | Conferência: o caixa do dia, por unidade, é igual ao livro de contas (0 Kz de diferença) | Passa |
| D6-09 | Conferência: reconciliação geral sem diferenças, contas dos estudantes certas, nenhum número nem ficha repetidos | **FALHA** |
| D6-10 | Conferência: nenhuma ficha nem registo dos dias anteriores se perdeu | Passa |
| D6-11 | Fecho do dia 6 em Viana: 12500 Kz | Passa |
| D6-12 | Nenhum erro de programação em nenhum computador neste dia | Passa |
| D7-01 | Zango 2: último dia de recebimentos | Passa |
| D7-02 | Viana: último dia de recebimentos | Passa |
| D7-03 | Cazenga: último dia de recebimentos | Passa |
| D7-04 | A Directora confirma os pagamentos do dia | Passa |
| D7-05 | Conferência: cada pagamento do livro está uma só vez na base, com o valor, a unidade e o dia certos | Passa |
| D7-06 | Conferência: o caixa do dia, por unidade, é igual ao livro de contas (0 Kz de diferença) | Passa |
| D7-07 | Conferência: reconciliação geral sem diferenças, contas dos estudantes certas, nenhum número nem ficha repetidos | **FALHA** |
| D7-08 | Conferência: nenhuma ficha nem registo dos dias anteriores se perdeu | Passa |
| D7-09 | Fecho do dia 7 em Zango 2: 6000 Kz | Passa |
| D7-10 | Fecho do dia 7 em Viana: 12500 Kz | Passa |
| D7-11 | Fecho do dia 7 em Cazenga: 12500 Kz | Passa |
| D7-12 | Semana inteira: entraram 565500 Kz, saíram 38000 Kz e o saldo é 527500 Kz, no ecrã do Director-Geral | Passa |
| D7-13 | A soma dos fechos guardados é igual às entradas da semana | Passa |
| D7-14 | O relatório de receitas em Excel soma o mesmo, ao kwanza | Passa |
| D7-15 | Recibos da semana: numeração sem repetições nem saltos, com o anulado à vista | Passa |
| D7-16 | As doze contas batem com o livro: pago menos devolvido, e dívida esperada | Passa |
| D7-17 | O estudante vê no telemóvel o mesmo que a Secretaria: 0 Kz para quem pagou e 31.000 Kz para quem deve | Passa |
| D7-18 | Um dia já fechado não aceita pagamentos novos, nem a Secretaria o consegue reabrir | Passa |
| D7-19 | Nenhum erro de programação em nenhum computador neste dia | Passa |

## Fim de sessão (v57, réplica local)

| Código | Verificação | Resultado |
|---|---|---|
| SEG-01 | Página aberta e parada: aos 14 minutos continua dentro, aos 15 sai sozinha | Passa |
| SEG-02 | Fechar o separador sem sair e voltar 20 minutos depois, no mesmo computador: pede a senha | Passa |
| SEG-03 | Fechar o separador e voltar 5 minutos depois: continua dentro, sem perder trabalho | Passa |
| SEG-04 | Actualizar a página depois de 20 minutos parada: pede a senha | Passa |
| SEG-05 | Dois separadores: quem trabalha num não é posto fora por o outro estar parado | Passa |
| SEG-06 | Depois de sair, o separador e o computador não guardam a sessão | Passa |
| SEG-07 | A conta desactivada não entra | Passa |

## Turmas por unidade (v57, `midas-staging`)

| Código | Verificação | Resultado |
|---|---|---|
| TUR-01 | A Secretaria do Zango 2 cria e corrige uma turma da sua unidade | Passa |
| TUR-02 | Editar a turma de Viana: o ecrã não deixa, ou avisa com clareza, e nada muda nem fica pendente | Passa |
| TUR-03 | Criar uma turma noutra unidade: o ecrã não deixa, ou avisa com clareza, e nada fica pendente | Passa |
| TUR-04 | Importar turmas com o perfil de Secretaria: a da sua unidade entra; a de Viana é recusada antes de gravar | Passa |
| TUR-05 | Apagar a própria turma que já tem aulas no horário: não ficam aulas soltas na base | Passa |

## Gestão de contas pelo ecrã (v57, `midas-staging`)

| Código | Verificação | Resultado |
|---|---|---|
| CTA-01 | O Director-Geral cria a conta da Secretaria e dá-lhe a unidade Viana | Passa |
| CTA-02 | A conta nova entra e só vê Viana | Passa |
| CTA-03 | Mudar o perfil para Professor muda o que a conta vê | Passa |
| CTA-04 | Redefinir a senha: a antiga deixa de entrar e a nova entra | Passa |
| CTA-05 | Conta desactivada não entra; reactivada volta a entrar | Passa |
| CTA-06 | A Secretaria não chega ao ecrã de utilizadores | Passa |
| CTA-07 | A conta eliminada sai da lista e não volta a entrar | Passa |

## Bolsa e relatórios (v57, `midas-staging`)

| Código | Verificação | Resultado |
|---|---|---|
| BOL-01 | A Directora cria uma bolsa de 50% na mensalidade; por confirmar, não muda a conta | Passa |
| BOL-02 | Confirmada, baixa a dívida futura 6.250 Kz por mês, com 0 Kz de diferença | Passa |
| BOL-03 | A Secretaria vê a mesma conta e não tem botão para criar bolsas | Passa |
| BOL-04 | Revogada com motivo, a conta volta ao valor de antes | Passa |
| REL-porCategoria | Relatório «porCategoria» abre e descarrega em Excel, com o total da base | Passa |
| REL-porFuncionario | Relatório «porFuncionario» abre e descarrega em Excel, com o total da base | Passa |
| REL-numeracao | Relatório «numeracao» abre e descarrega em Excel | Passa |
| REL-dividas | Relatório «dividas» abre e descarrega em Excel | Passa |
| REL-matriculas | Relatório «matriculas» abre e descarrega em Excel | Passa |
| REL-estudantes | Relatório «estudantes» abre e descarrega em Excel | Passa |
| REL-porPeriodo | Relatório «porPeriodo» abre e descarrega em Excel | Passa |
| REL-porUnidade | Relatório «porUnidade» abre e descarrega em Excel | Passa |
| REL-estagios | Relatório «estagios» abre e descarrega em Excel | Passa |
| REL-certificados | Relatório «certificados» abre e descarrega em Excel | Passa |
| REL-defesa | Relatório «defesa» abre e descarrega em Excel | Passa |

## Operação entre sessões (v57, `midas-staging`)

| Código | Verificação | Resultado |
|---|---|---|
| DSP-01 | A Secretaria do Zango 2 regista uma despesa e a Directora vê-a na caixa | Passa |
| DSP-02 | A Secretaria de Viana não vê a despesa do Zango 2 | Passa |
| DSP-03 | Despesa de 0 Kz ou negativa é recusada | Passa |
| DEV-01 | A Secretaria não tem como autorizar uma devolução, nem pelo ecrã nem por pedido directo à base | Passa |
| DEV-02 | Não se devolve mais do que o confirmado: 87.501 Kz recusado, sem contar os 9.000 Kz por confirmar | Passa |
| DEV-03 | A Directora autoriza 5.000 Kz; a caixa do dia desce 5.000 Kz e a segunda devolução respeita a primeira | Passa |
| DEV-04 | A Secretaria do Zango 2 vê a devolução com quem autorizou; a de Viana não | Passa |
| ESC-01 | A Directora cria a escala com o estudante colocado e ela fica na base | Passa |
| ESC-02 | O Coordenador de Estágios vê a escala, mas não a cria nem altera | Passa |
| ESC-03 | O estudante vê no portal o hospital, o turno, a hora e o ponto de encontro | Passa |
| ESC-04 | À terceira falta o estágio fica suspenso para a Directora e no portal, e já não se marca presença | Passa |
| PRM-01 | Sem práticas pagas o estudante não está livre para a aula prática, para a Direcção e para a Secretaria | Passa |
| PRM-02 | Um mês pago e por confirmar não liberta; depois de confirmado liberta | Passa |
| PRM-03 | Duas aulas no mês passado gastam um só mês; este mês volta a pedir pagamento | Passa |
| PRM-04 | No ecrã de presenças a Directora vê «Práticas por pagar» e não marca «Presente» | Passa |
| DEL-01 | Aula: a Directora e o delegado podem marcar «Presente» a quem pagou, e não a quem está suspenso por dívida | Passa |
| DEL-02 | Aula prática: a Directora e o delegado podem marcar «Presente» a quem pagou as práticas, e não a quem não pagou | Passa |
| DEL-03 | A resposta dada ao delegado só traz dois sim/não por estudante; estudante e sem sessão não a lêem | Passa |
| SIT-01 | Situação: Coordenadores, delegado e professor vêem só «Pode» ou «Não pode assistir», igual à Direcção, sem valores nem «Suspenso» | Passa |
| SUS-01 | Uma mensalidade em atraso bloqueia as aulas, mas não suspende; duas suspendem, e todos os perfis vêem o mesmo | Passa |
| SUS-02 | O quadro da Secretaria mostra «Suspenso» e o valor vencido | Passa |
| SUS-03 | No portal o estudante suspenso vê a dívida e as notas ocultas | Passa |
| SUS-04 | Pagamento por confirmar tira a suspensão mas não a dívida (decisão de 31 Dez); confirmado pela Direcção, sai a mensalidade | Passa |
| SUS-05 | Uma excepção autorizada pela Direcção levanta o bloqueio em todas as sessões; a Secretaria não a pode criar | Passa |
| SUS-06 | Uma excepção vale até ao próprio dia «Válida até»; no dia seguinte o bloqueio volta, na Direcção e na resposta ao delegado | Passa |
| DOC-01 | A Secretaria regista uma declaração em preparação e o estudante vê-a no portal | Passa |
| DOC-02 | O certificado de quem deve não passa a «Pronto para levantar» | Passa |
| DOC-03 | A Secretaria de Viana não vê o documento do Zango 2 | Passa |
| DOC-04 | A Secretaria de Viana também não escreve documentos de um estudante do Zango 2 por pedido directo à base; a do Zango 2 escreve | Passa |
| AVI-01 | Aviso para todos chega ao portal; aviso para Viana não chega a um estudante do Zango 2 | Passa |
| AVI-02 | Aviso do hospital chega só aos colocados nesse hospital | Passa |
| AVI-03 | «Li este aviso» fica gravado e continua lido na entrada seguinte | Passa |
| AVI-04 | Aviso que promete emprego garantido é recusado; a Secretaria não tem o botão | Passa |
| AVI-05 | Aviso para uma turma que não existe é recusado e não fica gravado | Passa |
| AVI-06 | Aviso para a turma chega a quem é dela e não a quem é de outra | Passa |
| APT-01 | Aptidão para a defesa: só contam pagamentos confirmados e o estágio curricular concluído em Académico; certificado e declaração não se exigem | Passa |
| SES-01 | Aos 14 minutos a sessão continua; passados 15 fecha, pede a senha e recarregar não a reabre | Passa |
| SES-02 | Quem trabalha não é expulso: mexer na página volta a contar do zero | Passa |
| SES-03 | A entrada e o fecho por inactividade ficam no histórico, com quem, perfil e unidade | **FALHA** |
| SES-04 | Só a Direcção lê o histórico; a Secretaria não o vê nem o altera | **FALHA** |
| SES-05 | O portal do estudante também fecha ao fim de 15 minutos | Passa |
| ALE-01 | Os alertas da Directora batem certo com a base: por confirmar, anulado, devolução e stock baixo | Passa |
| ALE-02 | O stock reposto pela Secretaria tira o alerta da Directora | Passa |
| ALE-03 | A Secretaria não tem o separador de alertas | Passa |
| FOR-01 | Painel, lista de devedores e resumo semanal contam os mesmos estudantes em formação com atraso | Passa |
| CRM-01 | A Secretaria cola um contacto e a Directora vê-o na sua sessão | Passa |
| CRM-02 | Colar o mesmo número outra vez não cria um segundo contacto | Passa |
| CRM-03 | A mudança de estado feita pela Directora chega à Secretaria, com o histórico | Passa |
| CRM-04 | Coordenadores não lêem contactos, nem pelo ecrã nem na base | Passa |
| CRM-05 | Converter abre a matrícula com o nome e o telefone do contacto | Passa |
| OBS-02 | Sem resposta da base: um só aviso, não imprime sem número e, quando o número chega, imprime com ele | Passa |
| REL-pagamentos | Relatório «pagamentos»: PDF, Word e Excel verdadeiros com o total da base, sem os por confirmar nem os anulados | Passa |
| REL-receitasMes | Relatório «receitasMes»: PDF, Word e Excel verdadeiros com o total da base, sem os por confirmar nem os anulados | Passa |
| REL-porFormaPagamento | Relatório «porFormaPagamento»: PDF, Word e Excel verdadeiros com o total da base, sem os por confirmar nem os anulados | Passa |
| REL-receitasUnidade | Relatório «receitasUnidade»: PDF, Word e Excel verdadeiros com o total da base, sem os por confirmar nem os anulados | Passa |
| REL-porCurso | Relatório «porCurso»: PDF, Word e Excel verdadeiros com o total da base, sem os por confirmar nem os anulados | Passa |
| NOI-01 | No modo noite o texto das tabelas lê-se (contraste de 4,5 ou mais) e o modo fica só nesse computador | Passa |

## Saída, fecho e conferência da caixa (v58, `midas-staging`)

| Código | Verificação | Resultado |
|---|---|---|
| SAI-01 | «Terminar sessão» sai e pede a senha; recarregar não reabre | Passa |
| SAI-03 | Com a base sem responder, sai na mesma em menos de 6 segundos | Passa |
| SAI-02 | Por inactividade, sai sozinho ao fim de 15 minutos | Passa |
| SAI-04 | As duas saídas ficam no histórico da Direcção, com quem, perfil, unidade e motivo | Passa |
| SAI-05 | No fecho de caixa, só o Director-Geral vê «Eliminar» | Passa |
| SAI-06 | A conferência da caixa diz a causa quando a diferença é de 0 Kz | Passa |

## Primeiro acesso ao portal (v59 e migração 015, `midas-staging`)

| Código | Verificação | Resultado |
|---|---|---|
| PBI-11 | O cartão da senha mostra o nome do estudante e sai do ecrã ao procurar outro | Passa |
| PBI-01 | Campo do BI vazio: diz para o escrever e não faz nenhum pedido | Passa |
| PBI-02 | 15 toques seguidos com o BI errado fazem um só pedido | Passa |
| PBI-03 | Sem internet, a mensagem fala da ligação e não do BI; depois pode tentar de novo | Passa |
| PBI-04 | Com o BI certo entra e vê a sua ficha | Passa |
| FEC-directora | Fechar outra vez um dia já fechado: aviso certo para «directora» | Passa |
| FEC-director | Fechar outra vez um dia já fechado: aviso certo para «director» | Passa |
| PBI-05 | Dez BI errados são recusados um a um, e vazio não conta | Passa |
| PBI-06 | Ao 11.º a conta está presa e o ecrã diz para ir à Secretaria, mesmo com o BI certo | Passa |
| PBI-07 | O estudante não se solta sozinho: nem na tabela, nem a dar a senha por trocada, nem a entrar de novo | Passa |
| PBI-10 | Depois de nove erros, o BI certo à décima ainda entra | Passa |
| PBI-08 | 20 pedidos errados ao mesmo tempo: 10 recusados e 10 já presos | Passa |
| PBI-09 | A Secretaria não repõe senhas; a Direcção repõe e o estudante entra com o BI certo | Passa |
