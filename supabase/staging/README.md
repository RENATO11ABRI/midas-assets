# Ambientes de testes

**Local (em uso):** `local/arrancar.sh` monta os componentes reais do Supabase com as migrações 001 a 009 e dados fictícios.
Comandos e resultados: `docs/qualidade/EVIDENCIAS.md`. O resto desta página é sobre a base de testes na internet.

# `midas-staging` — como montar

Estado a 1 Jan 2027: NÃO existe. O Supabase recusou criar o projecto: a conta já tem os 2 projectos activos
que o plano gratuito permite (`escola-gestao` e `midas-crm`). Ver `docs/REGISTO_DE_ERROS.md`, E-08.

Quando houver lugar para o projecto `midas-staging`:
1. Criar o projecto (região eu-central-1).
2. Aplicar a estrutura, por esta ordem: `supabase/schema.sql`, `seguranca.sql`, `extras.sql`, `lixo.sql`, `crm-mensagens.sql`,
   depois `supabase/migracoes/001` a `009`. Comparar com a base oficial: mesma lista de tabelas, funções e políticas.
3. Instalar as funções `admin-users`, `verificar`, `qr`, `lead-submit` e `staging-contas`.
4. Definir os segredos `MIDAS_AMBIENTE=staging` e `STAGING_CHAVE=<aleatória>`; chamar `staging-contas` uma vez: cria as 16 contas
   fictícias pela API oficial de administração e devolve as senhas. Guardar as senhas fora do repositório.
5. Pôr o endereço e a chave pública da base de testes em `TESTES` no `js/config.js`. A partir daí, todas as pré-visualizações
   privadas ligam à base de testes; os endereços oficiais continuam na base oficial.
6. Correr o guião de persistência (`docs/PONTO_DE_CONTINUIDADE.md`, ponto 5) e a simulação institucional.
