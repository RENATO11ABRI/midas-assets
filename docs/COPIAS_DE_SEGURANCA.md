# Cópias de segurança

## O que existe (aplicado a 1 Jan 2027)
- Cópia interna dentro da própria base: esquema `copias` (tabelas `copias.registo` e `copias.dados`).
- Cópia n.º 1 (manual, 1 Jan 2027): 185 linhas — cursos 31, emolumentos 20, mensagens 9, configurações 1, perfis 1, contadores 2, auditoria 121.
- Teste de recuperação num esquema isolado (`copias_teste`): seis tabelas comparadas pelo conteúdo com o original — iguais.
- Cópia automática diária às 02h15 UTC (03h15 em Luanda), tarefa `copia-diaria` do pg_cron.
  Primeira execução automática OBSERVADA a 2 Jan 2027: cópia n.º 3, tipo `diaria`, criada às 02h15m00s UTC (03h15 de Luanda),
  resultado ok, 242 linhas em 18 tabelas; o registo do pg_cron marca `succeeded`. Verificado às 02h40 UTC.
  Nota: esta evidência prova que a cópia corre sozinha; a recuperação desta cópia em concreto não foi testada.
  Para voltar a verificar:
  `select id, criada_em, tipo, ok, linhas from copias.registo order by id desc limit 5;`

## Como criar e recuperar à mão
- Criar: `select copias.criar('manual');`
- Recuperar para um esquema de teste (não toca nos dados em uso): `select copias.testar_recuperacao(<id>, '<tabela>');`

## Limite desta cópia
Está na mesma base de dados. Protege contra apagar ou estragar dados por engano; NÃO protege se o projecto
Supabase for apagado ou ficar inacessível. O plano gratuito não tem cópias do próprio Supabase.

## Cópia externa (MIDAS-BD-003): ligada a 1 Jan 2027
Ficheiros em `supabase/copia-externa/`. Regra: nunca guardar cópias num repositório público.

O que faz, todos os dias às 03h40 de Luanda:
1. Lê a base oficial, sem a alterar: tabelas, funções, permissões e contas de acesso.
2. Cifra tudo num só ficheiro (AES-256). Sem a palavra-passe, ninguém o abre.
3. Abre o ficheiro cifrado, repõe-no numa base vazia e descartável e compara com o original, tabela a tabela.
4. Só guarda a cópia se as duas forem iguais. Se não forem, a tarefa falha e o GitHub avisa o dono por correio.
5. Cada cópia fica 90 dias no repositório privado.

### Para ligar (só o Director pode)
1. Criar no GitHub um repositório **privado**, por exemplo `midas-copias`.
2. Supabase › Connect › **Session pooler**: copiar a ligação e pôr nela a palavra-passe da base. A ligação directa não serve, porque o GitHub não a alcança (IPv6).
3. No repositório privado, em Settings › Secrets and variables › Actions, criar `LIGACAO_BASE` e `PALAVRA_PASSE` (16 caracteres ou mais).
4. Guardar a `PALAVRA_PASSE` também em papel, no cofre. Se se perder, as cópias não se abrem.

A Frente 03 coloca lá os ficheiros desta pasta (`copia-diaria.yml` em `.github/workflows/`) e confirma a primeira cópia.
Nunca escrever estas duas informações numa conversa.

### Para recuperar numa emergência
1. Criar um projecto Supabase novo e vazio e descarregar a última cópia.
2. `DESTINO="<ligação do projecto novo>" PALAVRA_PASSE="..." ./repor.sh midas-AAAA-MM-DD-HHMM.tar.gpg`
   O programa recusa-se a escrever numa base que já tenha tabelas, por isso não pode estragar a oficial.
3. Publicar de novo as funções de `supabase/functions`, repor as definições de entrada, o agendamento e a cópia interna (migração 001), e mudar o endereço em `js/config.js`.

### Ensaiado numa réplica (PostgreSQL 16, dados fictícios, 1 Jan 2027)
- 18 tabelas e 7.686 linhas repostas iguais, com escritas a decorrer durante a cópia.
- Os testes SQL 006 a 009 passam na base reposta: as permissões voltam como estavam.
- Repetido com a migração 010: 19 tabelas iguais, contagem dos documentos incluída.
- São recusados: palavra-passe errada, ficheiro estragado, base que já tem tabelas, permissões a mais e contador atrasado.

### Ficheiros e configuração (MIDAS-BD-010), desde 1 Jan 2027
| O que pediu a Direcção | Onde vai | Estado hoje |
|---|---|---|
| Base de dados e contas | Cópia diária cifrada, 90 dias em Artifacts | Ligado |
| Comprovativos de pagamento | Pacotes cifrados em Releases, sem prazo | Ligado; há 0 na base oficial |
| Fotografias dos estudantes | O mesmo, qualquer que seja o balde | Preparado; a v55 ainda não guarda fotografias |
| Documentos académicos e administrativos | Os que o sistema emite (recibos, declarações, pautas) são dados e vão na cópia da base; ficheiros carregados vão nos pacotes | Preparado; a v55 não tem ecrã para carregar documentos |
| Configurações para recuperar | Dentro da cópia diária: regras de entrada, endereço do site, funções, documentos e guia. Código e histórico completos aos domingos, em Releases | Ligado |

- Cada ficheiro copia-se uma só vez. O pacote é lido de volta e comparado por SHA-256. O índice diz a que pagamento e estudante pertence cada um.
- O trabalho de cópia pede os ficheiros à função `copia-ficheiros`, que só lê e só aceita a identidade assinada pelo GitHub do repositório `midas-copias`, ramo `main`. Não há chave do Supabase guardada no GitHub.
- Se os ficheiros ou a configuração falharem, a cópia da base guarda-se na mesma e o trabalho fica vermelho, com aviso por correio ao dono.
- Recuperar: `supabase/copia-externa/RECUPERACAO.md`, passo a passo.

#### Recuperação completa em ambiente isolado
`ensaio-recuperacao.yml` levanta dois Supabase descartáveis dentro do GitHub, só com dados fictícios: um faz de sistema em uso, o outro começa vazio. Corre à mão e no dia 1 de cada mês.
1 Jan 2027, 16h42, execução 53160143450: 19 tabelas e 124 linhas iguais; 66 ficheiros iguais (40 comprovativos, 15 fotografias, 10 documentos de estudantes, 1 administrativo); os 65 de estudantes ligados ao mesmo estudante, nome e recibo; a conta fictícia entrou no sistema recuperado.

Recusas provadas: palavra-passe errada, pacote estragado, pacote em falta (a cópia seguinte refaz-se sozinha), destino que já tem ficheiros, e 13 tentativas de identidade falsa na função (sem identidade, chave pública, chave de serviço, outra assinatura, sem algoritmo, outro repositório, mesmo nome com outro número, outro ramo, repositório público, fora de prazo, outro destinatário e outras).

### Limites
- Um pacote apagado das Releases só se refaz enquanto o ficheiro existir na base oficial.
- Base e cópias estão em empresas diferentes (Supabase e GitHub), mas a conta do GitHub é uma só. Convém guardar, uma vez por mês, uma cópia num disco da Direcção.
- O plano gratuito do Supabase guarda 1 GB de ficheiros, cerca de 1.000 comprovativos de 1 MB.
- Sem a `PALAVRA_PASSE`, nenhuma cópia se abre.
