#!/usr/bin/env bash
# Base de testes LOCAL: os mesmos componentes do Supabase (Postgres, Auth, PostgREST, Storage e funções)
# a correr neste computador, só com dados fictícios. Não contacta a base oficial.
# Uso: supabase/staging/local/arrancar.sh [limpar]
# Depois: http://localhost:8790 serve a aplicação ligada a esta base.
set -euo pipefail
cd "$(dirname "$0")/../../.."
LOCAL=${MIDAS_TESTES_DIR:-/tmp/midas-testes}; mkdir -p "$LOCAL"; chmod 700 "$LOCAL"
PG=supabase/postgres:17.6.1.054; AUTH=supabase/gotrue:v2.184.0; REST=postgrest/postgrest:v14.1
STO=supabase/storage-api:v1.33.0
REDE=midas-testes
if [ -f "$LOCAL/gateway.pid" ]; then kill "$(cat "$LOCAL/gateway.pid")" 2>/dev/null || true; rm -f "$LOCAL/gateway.pid"; fi
docker rm -f mt-db mt-auth mt-rest mt-storage >/dev/null 2>&1 || true
[ "${1:-}" = limpar ] && { docker network rm $REDE >/dev/null 2>&1 || true; exit 0; }
docker network create $REDE >/dev/null 2>&1 || true

# Deno (funções) e biblioteca do Supabase, fora do repositório.
[ -x "$LOCAL/node_modules/.bin/deno" ] || npm i --silent --no-fund --no-audit --prefix "$LOCAL" deno@2 @supabase/supabase-js@2
echo '{"imports":{"https://esm.sh/@supabase/supabase-js@2":"npm:@supabase/supabase-js@2","jsr:@supabase/supabase-js@2":"npm:@supabase/supabase-js@2","jsr:@supabase/functions-js/edge-runtime.d.ts":"data:text/javascript,"}}' > "$LOCAL/mapa.json"

# Segredos novos a cada arranque; nunca entram no repositório.
node - "$LOCAL" <<'JS'
const c=require("crypto"),fs=require("fs"),d=process.argv[2];
const s=c.randomBytes(32).toString("hex"),b=o=>Buffer.from(JSON.stringify(o)).toString("base64url");
const t=role=>{const p=b({alg:"HS256",typ:"JWT"})+"."+b({role,iss:"supabase",iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+30*86400});return p+"."+c.createHmac("sha256",s).update(p).digest("base64url")};
fs.writeFileSync(d+"/env",`JWT=${s}\nANON=${t("anon")}\nSERVICE=${t("service_role")}\nDBPASS=${c.randomBytes(12).toString("hex")}\nCHAVE=${c.randomBytes(16).toString("hex")}\n`,{mode:0o600});
JS
. "$LOCAL/env"
docker run -d --name mt-db --network $REDE -e POSTGRES_PASSWORD="$DBPASS" -e JWT_SECRET="$JWT" $PG >/dev/null
q() { docker exec -i -e PGPASSWORD="$DBPASS" mt-db psql -v ON_ERROR_STOP=1 -qAt -U "${U:-postgres}" -h 127.0.0.1 -d postgres "$@"; }
for i in $(seq 60); do q -c 'select 1' >/dev/null 2>&1 && break; sleep 1; done; sleep 2
for i in $(seq 30); do q -c 'select 1' >/dev/null 2>&1 && break; sleep 1; done
U=supabase_admin q -c "alter role supabase_auth_admin password '$DBPASS'; alter role authenticator password '$DBPASS'; alter role supabase_storage_admin password '$DBPASS';"
docker run -d --name mt-auth --network $REDE \
  -e GOTRUE_API_HOST=0.0.0.0 -e GOTRUE_API_PORT=9999 -e API_EXTERNAL_URL=http://localhost:8790 -e GOTRUE_SITE_URL=http://localhost:8790 \
  -e GOTRUE_DB_DRIVER=postgres -e "GOTRUE_DB_DATABASE_URL=postgres://supabase_auth_admin:$DBPASS@mt-db:5432/postgres" \
  -e GOTRUE_JWT_SECRET="$JWT" -e GOTRUE_JWT_AUD=authenticated -e GOTRUE_JWT_ADMIN_ROLES=service_role -e GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated -e GOTRUE_JWT_EXP=3600 \
  -e GOTRUE_DISABLE_SIGNUP="${SIGNUP_FECHADO:-true}" -e GOTRUE_EXTERNAL_EMAIL_ENABLED=true -e GOTRUE_MAILER_AUTOCONFIRM=true -e GOTRUE_RATE_LIMIT_TOKEN_REFRESH=3000 $AUTH >/dev/null
for i in $(seq 60); do [ "$(q -c "select to_regclass('auth.identities') is not null")" = t ] && break; sleep 1; done; sleep 1

echo "A aplicar a estrutura (igual à base oficial, mais as alterações por aplicar)..."
for f in schema extras lixo crm-mensagens; do q < supabase/$f.sql >/dev/null 2>"$LOCAL/sql.err" || { echo "FALHOU $f"; cat "$LOCAL/sql.err"; exit 1; }; done
q -c "create extension if not exists pg_cron" >/dev/null 2>&1 || U=supabase_admin q -c "create extension if not exists pg_cron" >/dev/null 2>&1 || echo "(pg_cron indisponível nesta base local)"
# Na base oficial existe esta função antiga, que o schema.sql não cria.
q -c "create or replace function public.get_proximo_numero_recibo() returns text language sql as 'select null::text'; create or replace function public.set_atualizado_em() returns trigger language plpgsql as 'begin new.atualizado_em := now(); return new; end';"
docker run -d --name mt-storage --network $REDE -e ANON_KEY="$ANON" -e SERVICE_KEY="$SERVICE" -e AUTH_JWT_SECRET="$JWT" -e PGRST_JWT_SECRET="$JWT" \
  -e "DATABASE_URL=postgres://supabase_storage_admin:$DBPASS@mt-db:5432/postgres" -e FILE_SIZE_LIMIT=52428800 -e STORAGE_BACKEND=file \
  -e FILE_STORAGE_BACKEND_PATH=/var/lib/storage -e TENANT_ID=stub -e REGION=local -e GLOBAL_S3_BUCKET=stub $STO >/dev/null
for i in $(seq 60); do [ "$(q -c "select count(*) from information_schema.columns where table_schema='storage' and table_name='buckets' and column_name='file_size_limit'")" = 1 ] && break; sleep 1; done; sleep 3
for f in supabase/migracoes/*.sql; do q < "$f" >/dev/null 2>"$LOCAL/sql.err" || { echo "FALHOU $f"; cat "$LOCAL/sql.err"; exit 1; }; echo "  $f"; done
docker run -d --name mt-rest --network $REDE -e "PGRST_DB_URI=postgres://authenticator:$DBPASS@mt-db:5432/postgres" -e PGRST_DB_SCHEMAS=public \
  -e PGRST_DB_ANON_ROLE=anon -e PGRST_JWT_SECRET="$JWT" -e PGRST_DB_MAX_ROWS=1000 $REST >/dev/null
ip() { docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' "$1"; }
cat >> "$LOCAL/env" <<E
AUTH_IP=$(ip mt-auth)
REST_IP=$(ip mt-rest)
STO_IP=$(ip mt-storage)
E
set -a; . "$LOCAL/env"; set +a
nohup node supabase/staging/local/gateway.js > "$LOCAL/gateway.log" 2>&1 & echo $! > "$LOCAL/gateway.pid"
sleep 1; curl -sf http://localhost:8790/auth/v1/health >/dev/null && echo "Pronto: http://localhost:8790"
