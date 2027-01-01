# Cópias de segurança

## O que existe (aplicado a 1 Jan 2027)
- Cópia interna dentro da própria base: esquema `copias` (tabelas `copias.registo` e `copias.dados`).
- Cópia n.º 1 (manual, 1 Jan 2027): 185 linhas — cursos 31, emolumentos 20, mensagens 9, configurações 1, perfis 1, contadores 2, auditoria 121.
- Teste de recuperação num esquema isolado (`copias_teste`): seis tabelas comparadas pelo conteúdo com o original — iguais.
- Cópia automática diária às 02h15 UTC (03h15 em Luanda), tarefa `copia-diaria` do pg_cron.
  A primeira execução automática ainda não foi observada. Verificar com:
  `select id, criada_em, origem, ok, linhas from copias.registo order by id desc limit 5;`

## Como criar e recuperar à mão
- Criar: `select copias.criar('manual');`
- Recuperar para um esquema de teste (não toca nos dados em uso): `select copias.testar_recuperacao(<id>, '<tabela>');`

## Limite desta cópia
Está na mesma base de dados. Protege contra apagar ou estragar dados por engano; NÃO protege se o projecto
Supabase for apagado ou ficar inacessível. O plano gratuito não tem cópias do próprio Supabase.

## Cópia externa independente (preparada, por aplicar — depende da Direcção)
Regra: nunca num repositório público.
Opção recomendada, sem custos:
1. A Direcção cria um repositório PRIVADO no GitHub (ex.: `midas-copias`).
2. Guarda nele, como segredo (`Settings → Secrets`), a ligação à base de dados (Supabase → Project Settings → Database → Connection string).
3. Uma tarefa diária do GitHub nesse repositório faz `pg_dump`, cifra o ficheiro com uma palavra-passe (segundo segredo) e guarda-o como artefacto durante 90 dias.
4. Uma vez por mês descarrega-se uma cópia para o computador da Direcção e para uma pen.
5. A cópia externa só conta como validada depois de um teste de recuperação bem-sucedido.
O ficheiro da tarefa fica escrito quando existir o repositório privado; os segredos só o dono os pode criar.
