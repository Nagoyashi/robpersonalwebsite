-- Passkeys for /admin (ADR-020), so the installed app opens with Face ID. A one-time link still lets the first
-- device in; whoever is in may add a passkey. Only public keys are stored here, and a copy of them opens nothing.

create table private.admin_passkeys (
  id text primary key check (char_length(id) <= 1400), public_key text not null, counter bigint not null default 0,
  -- A passkey belongs to one address and works on no other.
  rp text not null, label text not null check (char_length(label) between 1 and 40),
  created_at timestamptz not null default now(), used_at timestamptz
);
-- What a device has to sign. Each one works once and for five minutes.
create table private.admin_challenges (hash text primary key, kind text not null check (kind in ('enter', 'add')), expires_at timestamptz not null);
alter table private.admin_passkeys enable row level security;
alter table private.admin_challenges enable row level security;
-- Removing a passkey also ends the sessions it opened.
alter table private.admin_sessions add column passkey text references private.admin_passkeys (id) on delete cascade;

create function public.admin_challenge(p_hash text, p_kind text) returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from private.admin_challenges where expires_at < now();
  insert into private.admin_challenges (hash, kind, expires_at) values (p_hash, p_kind, now() + interval '5 minutes');
end $$;
create function public.admin_challenge_use(p_hash text, p_kind text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  delete from private.admin_challenges where hash = p_hash and kind = p_kind and expires_at > now();
  return found;
end $$;

create function public.admin_passkey(p_id text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('public_key', public_key, 'counter', counter, 'rp', rp) from private.admin_passkeys where id = p_id
$$;
create function public.admin_passkey_add(p_id text, p_key text, p_counter bigint, p_rp text, p_label text) returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into private.admin_passkeys (id, public_key, counter, rp, label) values (p_id, p_key, p_counter, p_rp, p_label);
  insert into public.audit_log (actor, action, target) values ('superadmin', 'auth.passkey.add', p_label);
end $$;
-- The website has checked the signature before it calls this.
create function public.admin_passkey_enter(p_id text, p_counter bigint, p_session text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  delete from private.admin_sessions where expires_at < now();
  update private.admin_passkeys set counter = p_counter, used_at = now() where id = p_id;
  if not found then return false; end if;
  insert into private.admin_sessions (hash, expires_at, passkey) values (p_session, now() + interval '7 days', p_id);
  insert into public.audit_log (actor, action, target) select 'superadmin', 'auth.passkey.signin', label from private.admin_passkeys where id = p_id;
  return true;
end $$;
create function public.admin_passkey_remove(p_id text) returns void language plpgsql security definer set search_path = '' as $$
declare gone text;
begin
  delete from private.admin_passkeys where id = p_id returning label into gone;
  if found then insert into public.audit_log (actor, action, target) values ('superadmin', 'auth.passkey.remove', gone); end if;
end $$;

-- Who can get in right now, for the page "access".
create function public.admin_access(p_session text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'others', (select count(*) from private.admin_sessions where expires_at > now() and hash <> p_session),
    'passkeys', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'rp', rp, 'label', label, 'created_at', created_at, 'used_at', used_at) order by created_at) from private.admin_passkeys), '[]'),
    'log', coalesce((select jsonb_agg(to_jsonb(l)) from (select action, target, created_at from public.audit_log where action like 'auth.%' order by created_at desc limit 12) l), '[]'))
$$;
create function public.admin_leave_others(p_session text) returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from private.admin_sessions where hash <> p_session;
  insert into public.audit_log (actor, action) values ('superadmin', 'auth.signout.others');
end $$;

-- The emergency exit now takes the passkeys along: afterwards only a fresh link opens the door.
create or replace function private.admin_lock() returns void language plpgsql set search_path = '' as $$
begin
  delete from private.admin_links where true;
  delete from private.admin_sessions where true;
  delete from private.admin_passkeys where true;
  delete from private.admin_challenges where true;
  insert into public.audit_log (actor, action) values ('superadmin', 'auth.lock');
end $$;

revoke all on private.admin_passkeys, private.admin_challenges from public, anon, authenticated;
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('admin_challenge', 'admin_challenge_use', 'admin_passkey', 'admin_passkey_add', 'admin_passkey_enter', 'admin_passkey_remove', 'admin_access', 'admin_leave_others') loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
