# Cópias de segurança

## O que existe (aplicado a 1 Jan 2027)
- Cópia interna dentro da própria base: esquema `copias` (tabelas `copias.registo` e `copias.dados`).
- Cópia n.º 1 (manual, 1 Jan 2027): 185 linhas — cursos 31, emolumentos 20, mensagens 9, configurações 1, perfis 1, contadores 2, auditoria 121.
- Teste de recuperação num esquema isolado (`copias_teste`): seis tabelas comparadas pelo conteúdo com o original — iguais.
- Cópia automática diária às 02h15 UTC (03h15 em Luanda), tarefa `copia-diaria` do pg_cron.
  A primeira execução automática ainda não foi observada. Verificar com:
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

### O que não está provado nem incluído
- Provado a 1 Jan 2027, 16h11: correu no GitHub, com PostgreSQL 17, contra a base oficial; 16 tabelas e 187 linhas repostas iguais.
- Os ficheiros enviados (comprovativos) não entram na cópia. Hoje não há nenhum; é preciso tratar disso antes de os activar.
