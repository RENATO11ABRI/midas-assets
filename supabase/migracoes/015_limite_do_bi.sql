-- ============================================================================
-- 015 — Limite de tentativas na confirmação do BI, no primeiro acesso do estudante (N-46)
-- ESTADO: APLICADA na base oficial a 2 Jan 2027 (015 e 016 cerca das 10h25; 017 a 019 às 10h51 e 10h52), com autorização do Director às 10h20.
-- sem ela, carregar várias vezes no botão gasta várias tentativas.
--
-- Ao 10.º BI errado a confirmação fica presa, mesmo que depois venha o BI certo. Solta-se quando a Direcção repõe a
-- senha (acção «repor» da função midas-acesso, sem alteração): a provisória nova traz outras 10 tentativas.
-- Repor senhas é só da Direcção, por decisão do Director; esta migração não muda isso.
-- Resposta quando está presa: HTTP 429, code PT429, com a mensagem a mostrar ao estudante. BI errado: false, como antes.
-- Não altera dados. Cada erro fica na auditoria. Reverter: reverter/015_reverter.sql
-- ============================================================================
begin;
alter table public.perfis add column if not exists bi_tentativas int not null default 0;

create or replace function public.portal_activar(p_bi text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_bi text; v_n int; v_dado text := upper(regexp_replace(coalesce(p_bi, ''), '[^0-9A-Za-z]', '', 'g'));
begin
  -- A linha fica presa até ao fim: pedidos ao mesmo tempo contam um a um.
  select upper(regexp_replace(coalesce(e.dados->>'bi', ''), '[^0-9A-Za-z]', '', 'g')), p.bi_tentativas into v_bi, v_n
    from public.perfis p join public.estudantes e on e.id = p.estudante_id
    where p.id = auth.uid() and p.ativo and p.perfil = 'estudante' for update of p;
  if v_bi is null then raise exception 'Sem acesso ao portal.' using errcode = '42501'; end if;
  if v_n >= 10 then
    raise exception 'O BI foi escrito errado demasiadas vezes. Leve o BI à Secretaria e peça uma senha provisória nova.' using errcode = 'PT429';
  end if;
  if v_dado = '' then return false; end if;                                    -- campo vazio não gasta tentativa
  if v_bi = '' or v_bi <> v_dado then
    update public.perfis set bi_tentativas = v_n + 1 where id = auth.uid();
    return false;
  end if;
  update public.perfis set bi_confirmado_em = now() where id = auth.uid();
  return true;
end $$;

-- Corre quando alguém escreve em trocar_senha: a Direcção a repor a senha, ou o estudante ao concluir a activação.
create or replace function public.solta_bi()
returns trigger language plpgsql set search_path = public as $$
begin new.bi_tentativas := 0; return new; end $$;
revoke all on function public.solta_bi() from public, anon, authenticated;
drop trigger if exists solta_bi on public.perfis;
create trigger solta_bi before update of trocar_senha on public.perfis for each row execute function public.solta_bi();
commit;
