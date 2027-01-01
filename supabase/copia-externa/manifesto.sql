-- Impressão digital da base: linhas e conteúdo de cada tabela, mais estrutura e permissões. Não mostra dados pessoais.
\set QUIET on
\pset format unaligned
\pset tuples_only on
\pset fieldsep '|'
set timezone = 'UTC'; set datestyle = 'ISO'; set search_path = pg_catalog; set extra_float_digits = 1;
select format($$select 'tabela', %L, count(*), md5(coalesce(string_agg(t::text, E'\n' order by t::text collate "C"), '')) from %s t;$$,
  n.nspname || '.' || c.relname, c.oid::regclass)
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where c.relkind = 'r' and (n.nspname = 'public' or (n.nspname = 'auth' and c.relname in ('users', 'identities')))
order by n.nspname, c.relname \gexec
select 'sequencia', sequencename, coalesce(last_value::text, 'nova'), '' from pg_sequences where schemaname = 'public' order by sequencename collate "C";
select 'estrutura', k, count(*), md5(coalesce(string_agg(x, E'\n' order by x collate "C"), '')) from (
  select 'colunas' k, format('%s.%s %s %s %s', c.relname, a.attname, format_type(a.atttypid, a.atttypmod), a.attnotnull, pg_get_expr(d.adbin, d.adrelid)) x
    from pg_attribute a join pg_class c on c.oid = a.attrelid left join pg_attrdef d on d.adrelid = c.oid and d.adnum = a.attnum
    where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and a.attnum > 0 and not a.attisdropped
  union all select 'rls', format('%s %s %s', relname, relrowsecurity, relforcerowsecurity) from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'
  union all select 'politicas', format('%s.%s %s %s %s %s %s %s', schemaname, tablename, policyname, permissive, cmd, roles, qual, with_check) from pg_policies where schemaname in ('public', 'storage')
  union all select 'funcoes', pg_get_functiondef(oid) from pg_proc where pronamespace = 'public'::regnamespace and prokind in ('f', 'p')
  union all select 'automatismos', pg_get_triggerdef(t.oid) from pg_trigger t join pg_class c on c.oid = t.tgrelid
    where not t.tgisinternal and (c.relnamespace = 'public'::regnamespace or c.oid = 'auth.users'::regclass)
  union all select 'indices', indexdef from pg_indexes where schemaname = 'public'
  union all select 'restricoes', conrelid::regclass || ' ' || conname || ' ' || pg_get_constraintdef(oid) from pg_constraint where connamespace = 'public'::regnamespace
  union all select 'permissoes', format('%s %s %s %s', o, case when a.grantee = 0 then 'PUBLIC' else a.grantee::regrole::text end, a.privilege_type, a.is_grantable) from (
      select 'tabela ' || relname o, relowner dono, coalesce(relacl, acldefault(case relkind when 'S' then 's' else 'r' end::"char", relowner)) acl
        from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'S', 'v')
      union all select 'funcao ' || oid::regprocedure, proowner, coalesce(proacl, acldefault('f', proowner)) from pg_proc where pronamespace = 'public'::regnamespace
    ) q, aclexplode(q.acl) a where a.grantee <> q.dono
) y group by k order by k;
