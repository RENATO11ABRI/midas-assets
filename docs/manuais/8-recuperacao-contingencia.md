title: Manual de Recuperação e Contingência
sub: O que fazer quando o sistema falha
resumo: Para a Direcção e as Secretarias. Como continuar a trabalhar sem sistema e como recuperar os dados numa emergência.

# Comece por aqui

| O que acontece | Página a abrir | Quem trata |
| A Internet caiu numa unidade | «Trabalhar sem sistema» | Secretaria |
| O sistema não abre em nenhuma unidade | «O sistema não abre» | Direcção |
| Alguém apagou ou estragou dados | «Dados apagados por engano» | Direcção e apoio técnico |
| A base de dados desapareceu | «Recuperação total» | Apoio técnico, com ordem do Director |
| Uma senha foi roubada ou partilhada | «Conta comprometida» | Director-Geral |

! Numa falha, a primeira regra é não carregar em botões ao acaso. **Repor dados de fábrica** e **Importar backup** não resolvem avarias e podem piorá-las.

# Trabalhar sem sistema

Vale para cortes de Internet ou de energia.

## Enquanto durar

1. Veja o canto do menu: **Online** ou **Offline**.
2. Tente a Internet do telemóvel antes de passar ao papel.
3. Sem ligação, o sistema **não emite** matrículas, talões, recibos nem fechos de caixa. Nada disso fica gravado.
4. Escreva cada operação na folha de registo que está no fim deste manual.
5. Não faça recibos à mão. Entregue ao estudante uma nota assinada que diga que o recibo sairá quando o sistema voltar.
6. Não receba dinheiro em mão. Transferência e depósito continuam a funcionar; o TPA depende da rede.

## Quando voltar

1. Espere pelo estado **Online** sem «por enviar».
2. Se a falha aconteceu a meio de um registo, procure primeiro o estudante: o pagamento pode ter ficado gravado.
3. Registe as operações da folha pela ordem em que aconteceram, com a data certa.
4. Risque cada linha da folha depois de a registar e escreva o número do talão.
5. A Direcção confirma os pagamentos e fecha o caixa do dia.
6. Arquive a folha com o fecho desse dia.

# O sistema não abre

1. Abra o **midas26.com** noutro telemóvel, com outra Internet. Se abrir, o problema é da unidade.
2. Abra um site qualquer. Se também não abrir, o problema é da Internet.
3. Se só o MIDAS não abre, espere um minuto e recarregue. A base pode demorar a responder.
4. Se continuar, a Direcção avisa as três unidades para passarem à folha de registo.
5. Chame o apoio técnico e diga a hora, a mensagem que aparece e o que estava a fazer. Uma fotografia do ecrã ajuda.

| Quem verifica | Onde | O que procura |
| Apoio técnico | Painel do Supabase, projecto oficial | Projecto em pausa ou sem resposta |
| Apoio técnico | Painel do Vercel | Falha na última publicação do site |

Se o problema começou logo depois de uma publicação nova, o apoio técnico repõe no Vercel a publicação anterior, seguindo `docs/PUBLICACAO.md`, só com ordem do Director-Geral.

# Dados apagados por engano

1. Pare. Não tente refazer tudo à mão.
2. Anote o que falta, quem estava a trabalhar e a que horas.
3. Em **Configurações › Auditoria**, o Director-Geral vê quem mudou o registo.
4. Se for um pagamento, procure-o em **Pagamentos e anulações**: pode estar anulado, não apagado.
5. Se faltarem dados, o apoio técnico recupera-os da cópia interna para uma área de teste, compara e só depois repõe.

# As cópias que existem

| Cópia | Quando | Onde fica | Para que serve |
| Interna | Todos os dias, 03h15 | Dentro da própria base | Erros e dados apagados |
| Externa, cifrada | Todos os dias, 03h40 | Repositório privado `midas-copias`, no GitHub, durante 90 dias | Perda total da base |
| Manual | Quando a Direcção quiser | Computador da Direcção | Segurança extra |

A cópia externa repõe-se sozinha numa base vazia e compara-se com a original. Se não forem iguais, a tarefa falha e o GitHub avisa por correio electrónico o dono da conta. A primeira foi feita e reposta a 1 de Janeiro de 2027, às 16h11: 16 tabelas e 187 linhas, todas iguais.

! **Por confirmar.** Os comprovativos e as fotografias dos estudantes ainda não entram na cópia externa. Até isso ficar resolvido, guarde os comprovativos também em papel ou numa pasta da unidade.

! **Por confirmar.** As cópias automáticas da madrugada ainda não foram observadas a correr sozinhas.

## Fazer uma cópia manual

[dg-backup|Configurações › Dados (backup).]

1. Entre com a conta da Direcção e abra **Configurações › Dados (backup)**.
2. Carregue em **Exportar backup (JSON)**.
3. Guarde o ficheiro numa pen que fique no cofre.

O ficheiro tem dados pessoais. Não o envie por WhatsApp nem por correio electrónico.

# Verificação da Direcção

## Todas as semanas

1. Abra o repositório `midas-copias` no GitHub, separador **Actions**.
2. A tarefa da última madrugada deve estar a verde.
3. Se estiver a vermelho, ou se chegou um aviso por correio, chame o apoio técnico no mesmo dia.

## Todos os meses

1. Faça uma cópia manual.
2. Confirme que o envelope com a palavra-passe das cópias continua no cofre, fechado.

## De três em três meses

Peça ao apoio técnico um ensaio de recuperação numa base de teste. Uma cópia que nunca foi reposta não dá garantia.

# Recuperação total

Só com ordem escrita do Director-Geral. Os passos são para o apoio técnico.

## O que é preciso ter

| Item | Onde está |
| A última cópia externa | `midas-copias`, no GitHub |
| A palavra-passe das cópias | Papel, no cofre da Direcção |
| A conta do Supabase | Director-Geral |
| O código do sistema | Repositório `midas-assets` |

! Sem a palavra-passe das cópias, ninguém as abre. Não há forma de a recuperar.

## Passos

1. Avise as unidades para passarem à folha de registo.
2. Crie um projecto **novo e vazio** no Supabase. Não apague o antigo.
3. Descarregue a última cópia com data anterior ao problema.
4. Na pasta `supabase/copia-externa`, corra:

`DESTINO="<ligação do projecto novo>" PALAVRA_PASSE="<a do cofre>" ./repor.sh midas-AAAA-MM-DD-HHMM.tar.gpg`

5. O programa recusa uma base que já tenha tabelas. Se recusar, confirme a ligação: pode estar a apontar para a base errada.
6. Publique de novo as funções de `supabase/functions`.
7. Reponha as definições de entrada, com o registo livre **desligado**, o agendamento e a cópia interna.
8. Mude o endereço da base em `js/config.js` e publique o site, com ordem do Director-Geral.

## Antes de reabrir às unidades

| Verificar | Resultado esperado |
| Número de estudantes e de pagamentos | Igual ao da cópia |
| Total recebido no Dashboard | Igual ao último fecho guardado |
| Uma entrada com cada perfil | Cada um vê só o que lhe compete |
| Um recibo antigo | Abre com o número certo |
| O número do próximo documento | Continua a sequência, sem repetir |

Depois, cada Secretaria regista o que aconteceu entre a hora da cópia e a da falha, a partir das folhas, dos talões e do extracto do banco. No pior caso, falta um dia de trabalho.

# Conta comprometida

1. O Director-Geral abre **Configurações › Utilizadores** e carrega em **Desativar** na conta.
2. Em **Finanças e Stock › Acessos**, vê as entradas dessa conta.
3. Em **Auditoria**, vê o que foi mudado.
4. Redefine a senha, entrega-a em mão e só então volta a activar a conta.
5. Se foi a palavra-passe da base ou das cópias, chame o apoio técnico para a trocar no próprio dia.

# Quem chamar

A Direcção preenche e afixa em cada unidade. Não escreva aqui palavras-passe.

| Função | Nome | Telefone |
| Director-Geral | | |
| Directora Administrativa | | |
| Apoio técnico | | |
| Fornecedor de Internet, Zango 2 | | |
| Fornecedor de Internet, Viana | | |
| Fornecedor de Internet, Cazenga | | |

# Folha de registo sem sistema

Imprima algumas cópias e guarde-as na Secretaria.

**Unidade:** ____________________  **Data:** ____ / ____ / ______  **Responsável:** ____________________

{{folha}}
