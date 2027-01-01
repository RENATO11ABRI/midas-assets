-- O que o pg_dump do esquema public não leva: automatismos do auth.users, baldes e políticas dos ficheiros.
\set QUIET on
\pset format unaligned
\pset tuples_only on
set search_path = pg_catalog;
select pg_get_triggerdef(oid) || ';' from pg_trigger where tgrelid = 'auth.users'::regclass and not tgisinternal;
select format('insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values (%L, %L, %L, %L, %L) on conflict (id) do nothing;',
  id, name, public, file_size_limit, allowed_mime_types) from storage.buckets;
select format('create policy %I on %I.%I as %s for %s to %s%s%s;', policyname, schemaname, tablename, permissive, cmd,
  (select string_agg(case when r = 'public' then r::text else quote_ident(r) end, ', ') from unnest(roles) r),
  ' using (' || qual || ')', ' with check (' || with_check || ')') from pg_policies where schemaname = 'storage';
