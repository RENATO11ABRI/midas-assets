# Ambientes de testes

**Local (em uso):** `local/arrancar.sh` monta os componentes reais do Supabase com as migrações 001 a 011 e dados fictícios.
Comandos e resultados: `docs/qualidade/EVIDENCIAS.md`. O resto desta página é sobre a base de testes na internet.

# `midas-staging` — base de testes na internet

Criada a 1 Jan 2027 no plano gratuito, sem custos. Projecto `mlyzxxwkmemrmpnxyxkx`, região eu-central-1, PostgreSQL 17. Só dados fictícios.

| Passo | Estado |
|---|---|
| 1. Estrutura: `schema`, `extras`, `lixo`, `crm-mensagens` e migrações 001 a 011 | Feito, do commit `66d2091`, com a `portal_dados` de `bab5dbe`. Até à 009, tabelas, colunas, funções, políticas, automatismos e permissões comparadas e iguais à base local. A 010 (`d2e9233`) e a 011 (`6884a37`) correram a 1 Jan 2027 no editor do Supabase, com o sha256 conferido |
| 2. Funções `admin-users`, `verificar`, `qr`, `lead-submit`, `midas-acesso`, `staging-contas` | Instaladas; cada uma carrega o ficheiro do repositório num commit fixo (`verificar`: `d2e9233`) |
| 3. Contas fictícias | Feito: 16 contas, 1 delas desactivada de propósito. Tabela da chave já apagada |
| 4. Endereço e chave pública em `TESTES`, no `js/config.js` | Feito na v45. Testado pela internet com a v55, a 010 e a 011: 15 de 15 |

Para repetir o passo 3: criar `public.staging_chave (chave text)` com RLS e sem acesso a `anon`/`authenticated`, pôr lá uma chave aleatória de 32 ou mais
caracteres e chamar `staging-contas` com ela. A chave serve uma vez; depois apaga-se a tabela. As senhas guardam-se fora do repositório.

Passo 4, valores (a chave é pública): `url: "https://mlyzxxwkmemrmpnxyxkx.supabase.co"`, `chave: "sb_publishable_9RbYfqZOqesUPJ5z6qxQYw_fKQ5Zb12"`.
As pré-visualizações deixam de ser demonstração e passam a pedir entrada. Os endereços oficiais continuam na base oficial.
