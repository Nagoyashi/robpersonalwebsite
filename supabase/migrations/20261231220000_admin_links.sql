-- Sign-in by one-time link (ADR-018), replacing GitHub OAuth.
-- A link can only be made with direct SQL access to this project, which the website itself does not have for
-- `private`: its API serves the schema `public` alone. Links and sessions are stored as hashes, so a copy of these
-- tables opens nothing.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.admin_links (hash text primary key, expires_at timestamptz not null, created_at timestamptz not null default now());
create table private.admin_sessions (hash text primary key, expires_at timestamptz not null, created_at timestamptz not null default now());
alter table private.admin_links enable row level security;
alter table private.admin_sessions enable row level security;

-- Makes a link and says it once. The part behind the # never reaches a server log.
create function private.admin_link() returns text language plpgsql set search_path = '' as $$
declare token text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  insert into private.admin_links (hash, expires_at) values (encode(sha256(convert_to(token, 'UTF8')), 'hex'), now() + interval '10 minutes');
  insert into public.audit_log (actor, action) values ('superadmin', 'auth.link');
  return 'https://www.kissrobert.com/admin/login#' || token;
end $$;
-- For emergencies: ends every session and every open link at once.
create function private.admin_lock() returns void language plpgsql set search_path = '' as $$
begin
  delete from private.admin_links where true;
  delete from private.admin_sessions where true;
  insert into public.audit_log (actor, action) values ('superadmin', 'auth.lock');
end $$;

-- Uses up a link and opens a session for a week. The website sends hashes only.
create function public.admin_enter(p_link text, p_session text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  delete from private.admin_links where expires_at < now();
  delete from private.admin_sessions where expires_at < now();
  delete from private.admin_links where hash = p_link;
  if not found then
    insert into public.audit_log (actor, action) values ('anonymous', 'auth.denied');
    return false;
  end if;
  insert into private.admin_sessions (hash, expires_at) values (p_session, now() + interval '7 days');
  insert into public.audit_log (actor, action) values ('superadmin', 'auth.signin');
  return true;
end $$;
create function public.admin_session(p_session text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.admin_sessions where hash = p_session and expires_at > now())
$$;
create function public.admin_leave(p_session text) returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from private.admin_sessions where hash = p_session;
  if found then insert into public.audit_log (actor, action) values ('superadmin', 'auth.signout'); end if;
end $$;

-- Keys for the databases of the products. A key is made here, stays encrypted in the vault, and only its hash
-- comes out, for the other side to compare. So nobody ever has to copy one.
create function private.new_service_key(p_name text) returns text language plpgsql set search_path = '' as $$
declare token text := encode(extensions.gen_random_bytes(32), 'hex'); old uuid;
begin
  select id into old from vault.secrets where name = p_name;
  if old is null then perform vault.create_secret(token, p_name); else perform vault.update_secret(old, token); end if;
  return encode(sha256(convert_to(token, 'UTF8')), 'hex');
end $$;
create function public.service_key(p_name text) returns text language sql stable security definer set search_path = '' as $$
  select decrypted_secret from vault.decrypted_secrets where name = p_name
$$;

revoke all on all tables in schema private from public, anon, authenticated;
revoke all on function private.admin_link(), private.admin_lock(), private.new_service_key(text) from public, anon, authenticated, service_role;
revoke all on function public.admin_enter(text, text), public.admin_session(text), public.admin_leave(text), public.service_key(text) from public, anon, authenticated;
grant execute on function public.admin_enter(text, text), public.admin_session(text), public.admin_leave(text), public.service_key(text) to service_role;
