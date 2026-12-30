-- Install in the NEW Lexi project only. No public tables or direct client access.
begin;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create schema if not exists lexi_private;
revoke all on schema lexi_private from public, anon, authenticated;
-- Only a SHA-256 digest of the independent server credential is stored here.
-- An unconfigured project has no row, and rejects every request.
create table if not exists lexi_private.pages_key (
  singleton boolean primary key default true check (singleton),
  digest_hex text not null check (digest_hex ~ '^[a-f0-9]{64}$')
);
alter table lexi_private.pages_key enable row level security;
create table if not exists lexi_private.accounts (
  id uuid primary key default gen_random_uuid(),
  username text unique not null check (username ~ '^[a-z0-9_]{3,24}$'),
  display_name text not null check (char_length(display_name) between 1 and 24),
  password_hash text not null,
  progress jsonb not null,
  revision bigint not null default 0,
  goal_at text not null default '',
  book_at text not null default ''
);
create table if not exists lexi_private.sessions (
  session_hash text primary key check (length(session_hash)=64),
  owner_id uuid not null references lexi_private.accounts on delete cascade,
  expires_at timestamptz not null default now() + interval '30 days'
);
create index if not exists lexi_sessions_owner on lexi_private.sessions(owner_id);
create index if not exists lexi_sessions_expiry on lexi_private.sessions(expires_at);
create table if not exists lexi_private.receipts (
  owner_id uuid not null references lexi_private.accounts on delete cascade,
  operation_id text not null,
  primary key(owner_id, operation_id)
);
create table if not exists lexi_private.attempts (
  bucket text primary key, count integer not null, expires_at timestamptz not null
);
create index if not exists lexi_attempts_expiry on lexi_private.attempts(expires_at);
alter table lexi_private.accounts enable row level security;
alter table lexi_private.sessions enable row level security;
alter table lexi_private.receipts enable row level security;
alter table lexi_private.attempts enable row level security;
revoke all on all tables in schema lexi_private from public, anon, authenticated;
create or replace function lexi_private.allow_attempt(k text, maximum integer, seconds integer)
returns boolean language sql volatile set search_path = '' as $$
  insert into lexi_private.attempts as a values (k, 1, now()+make_interval(secs => seconds))
  on conflict(bucket) do update set count = case when a.expires_at <= now() then 1 else a.count+1 end,
    expires_at = case when a.expires_at <= now() then excluded.expires_at else a.expires_at end
  returning count <= maximum
$$;
revoke all on function lexi_private.allow_attempt(text,integer,integer) from public, anon, authenticated;

-- The backend uses its own HttpOnly sessions, never a Supabase Auth user.
-- Authorize the Worker before any operation, including health checks.
create or replace function lexi_private.lexi_api(action text, arg jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  worker_key text := nullif(current_setting('request.headers',true),'')::jsonb->>'x-lexi-key';
  u lexi_private.accounts%rowtype;
  owner uuid;
  seen jsonb := '[]';
  n integer;
  identity_json jsonb;
begin
  if auth.uid() is not null or worker_key is null or worker_key !~ '^[a-f0-9]{64}$'
     or not exists (select 1 from lexi_private.pages_key
                    where digest_hex = encode(extensions.digest(worker_key,'sha256'),'hex')) then
    raise insufficient_privilege using message = 'Worker authorization required';
  end if;
  if action='health' then
    perform 1 from lexi_private.accounts limit 1;
    return '{"status":"ok","database":"ok"}';
  end if;
  if action='logout' then
    delete from lexi_private.sessions where session_hash=arg->>'session';
    return '{"ok":true}';
  end if;
  if action in ('login','signup') then
    delete from lexi_private.attempts where expires_at<=now();
    if not lexi_private.allow_attempt(action||':ip:'||(arg->>'ip'),case when action='signup' then 20 else 40 end,900)
       or not lexi_private.allow_attempt('name:'||(arg->>'username'),10,900) then
      return '{"status":429}';
    end if;
    if action='signup' then
      if (arg->>'invited') is distinct from 'true' then return '{"status":403}'; end if;
      insert into lexi_private.accounts (username,display_name,password_hash,progress)
        values (arg->>'username', arg->>'displayName',
          extensions.crypt(arg->>'password',extensions.gen_salt('bf',11)),arg->'progress')
        on conflict(username) do nothing returning * into u;
      if not found then return '{"status":409}'; end if;
    else
      select * into u from lexi_private.accounts where username=arg->>'username' for update;
      if extensions.crypt(arg->>'password',coalesce(u.password_hash,extensions.gen_salt('bf',11))) is distinct from u.password_hash or u.id is null then
        return '{"status":401}';
      end if;
    end if;
    delete from lexi_private.attempts where bucket='name:'||u.username;
  else
    select owner_id into owner from lexi_private.sessions where session_hash=arg->>'session' and expires_at>now();
    if owner is null then return '{"status":401}'; end if;
    if action in ('commit','change-password') then
      select * into u from lexi_private.accounts where id=owner for update;
      if not exists(select 1 from lexi_private.sessions where session_hash=arg->>'session' and owner_id=owner and expires_at>now()) then
        return '{"status":401}';
      end if;
    elsif action='prepare' then
      select * into u from lexi_private.accounts where id=owner for share;
    else
      select * into u from lexi_private.accounts where id=owner;
    end if;
    if action='change-password' then
      if not lexi_private.allow_attempt('pw:ip:'||(arg->>'ip'),20,900)
         or not lexi_private.allow_attempt('pw:'||owner::text,10,900) then return '{"status":429}'; end if;
      if extensions.crypt(arg->>'password',u.password_hash) is distinct from u.password_hash then return '{"status":401}'; end if;
      update lexi_private.accounts set password_hash=extensions.crypt(arg->>'nextPassword',extensions.gen_salt('bf',11)) where id=owner;
      delete from lexi_private.sessions where owner_id=owner;
      delete from lexi_private.attempts where bucket in ('pw:'||owner::text,'name:'||u.username);
    elsif action='prepare' then
      if not lexi_private.allow_attempt('sync:ip:'||(arg->>'ip'),120,60)
         or not lexi_private.allow_attempt('sync:'||owner::text,120,60) then return '{"status":429}'; end if;
      select coalesce(jsonb_agg(operation_id),'[]') into seen from lexi_private.receipts
        where owner_id=owner and operation_id in (select jsonb_array_elements_text(arg->'ids'));
    elsif action='commit' then
      if u.revision is distinct from (arg->>'revision')::bigint then return '{"conflict":true}'; end if;
      insert into lexi_private.receipts(owner_id,operation_id)
        select owner, jsonb_array_elements_text(arg->'ids');
      get diagnostics n = row_count;
      update lexi_private.accounts set progress=arg->'progress', revision=revision+n,
        goal_at=arg->>'goalAt',book_at=arg->>'bookAt' where id=owner;
      return jsonb_build_object('revision',u.revision+n);
    elsif action<>'read' then return '{"status":400}';
    end if;
  end if;
  if action in ('signup','login','change-password') then
    delete from lexi_private.sessions where expires_at<=now() or session_hash=arg->>'session';
    insert into lexi_private.sessions(session_hash,owner_id) values(arg->>'newSession',u.id);
  end if;
  identity_json := jsonb_build_object('id',u.id,'username',u.username,'displayName',u.display_name);
  return jsonb_build_object('account',identity_json,'progress',u.progress,'revision',u.revision,
    'goalAt',u.goal_at,'bookAt',u.book_at,'seen',seen);
end $$;
revoke all on function lexi_private.lexi_api(text,jsonb) from public, anon, authenticated, service_role;
-- SQL-standard RETURN resolves the private name at definition time. The API role
-- has no USAGE on lexi_private and no table privileges. Its only entry point
-- requires the additional Worker key and resolves owners from session hashes.
create or replace function public.lexi_pages(action text, arg jsonb) returns jsonb
language sql security invoker set search_path = ''
return lexi_private.lexi_api(action,arg);
revoke all on function public.lexi_pages(text,jsonb) from public, anon, authenticated, service_role;
grant execute on function lexi_private.lexi_api(text,jsonb), public.lexi_pages(text,jsonb) to anon;
commit;
