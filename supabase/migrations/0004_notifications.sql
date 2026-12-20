-- =====================================================================
-- Raven's glow: migration 0004, push notifications
-- Run once in the Supabase SQL editor.
-- =====================================================================

create extension if not exists pg_net;

-- Settings the database needs to reach the notification function.
-- Row-level security is on with no policies, so the app can never read these values.
create table if not exists public.app_config (
  key   text primary key,
  value text not null
);
alter table public.app_config enable row level security;

-- ---------------------------------------------------------------------
-- Phones registered for notifications
-- ---------------------------------------------------------------------
create table if not exists public.device_tokens (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  token      text not null unique,
  platform   text not null default 'android',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_device_tokens_user on public.device_tokens(user_id);
alter table public.device_tokens enable row level security;

drop policy if exists device_tokens_select_own on public.device_tokens;
drop policy if exists device_tokens_delete_own on public.device_tokens;
create policy device_tokens_select_own on public.device_tokens for select using (user_id = auth.uid());
create policy device_tokens_delete_own on public.device_tokens for delete using (user_id = auth.uid());

-- Registers (or moves) a phone to the signed-in account.
create or replace function public.register_device_token(p_token text, p_platform text default 'android')
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  insert into device_tokens (user_id, token, platform)
  values (auth.uid(), p_token, coalesce(p_platform, 'android'))
  on conflict (token) do update set user_id = auth.uid(), updated_at = now();
end;
$$;
revoke all on function public.register_device_token(text, text) from public;
grant execute on function public.register_device_token(text, text) to authenticated;

-- ---------------------------------------------------------------------
-- Announcements sent by the store owner to customers
-- ---------------------------------------------------------------------
create table if not exists public.broadcasts (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (char_length(title) <= 60),
  body        text not null check (char_length(body) <= 200),
  url         text not null default '/shop',
  status      text not null default 'pending',
  sent_count  int  not null default 0,
  error       text,
  created_by  uuid default auth.uid(),
  created_at  timestamptz not null default now()
);
alter table public.broadcasts enable row level security;

drop policy if exists broadcasts_admin_select on public.broadcasts;
drop policy if exists broadcasts_admin_insert on public.broadcasts;
create policy broadcasts_admin_select on public.broadcasts for select using (public.is_admin());
create policy broadcasts_admin_insert on public.broadcasts for insert with check (public.is_admin());

-- ---------------------------------------------------------------------
-- Triggers that call the notification function
-- A failure here never blocks an order or an announcement.
-- ---------------------------------------------------------------------
create or replace function public.call_push_function(p_body jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_url text;
  v_secret text;
begin
  select value into v_url    from public.app_config where key = 'push_url';
  select value into v_secret from public.app_config where key = 'push_secret';
  if v_url is null or v_secret is null then return; end if;
  perform net.http_post(
    url     := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', v_secret),
    body    := p_body
  );
exception when others then
  return;
end;
$$;
revoke all on function public.call_push_function(jsonb) from public;

create or replace function public.notify_order_event()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_old_status text;
  v_old_pay    text;
begin
  if tg_op = 'UPDATE' then
    if new.order_status = old.order_status and new.payment_status = old.payment_status then
      return new;
    end if;
    v_old_status := old.order_status::text;
    v_old_pay    := old.payment_status::text;
  end if;

  perform public.call_push_function(jsonb_build_object(
    'type', 'order_event', 'op', tg_op, 'order_id', new.id,
    'old_order_status', v_old_status, 'old_payment_status', v_old_pay
  ));
  return new;
exception when others then
  return new;
end;
$$;

drop trigger if exists trg_orders_notify on public.orders;
create trigger trg_orders_notify
  after insert or update on public.orders
  for each row execute function public.notify_order_event();

create or replace function public.notify_broadcast()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.call_push_function(jsonb_build_object('type', 'broadcast', 'broadcast_id', new.id));
  return new;
exception when others then
  return new;
end;
$$;

drop trigger if exists trg_broadcasts_notify on public.broadcasts;
create trigger trg_broadcasts_notify
  after insert on public.broadcasts
  for each row execute function public.notify_broadcast();

-- ---------------------------------------------------------------------
-- LAST STEP (run separately, after deploying the function):
-- replace the two values, then run.
--
--   insert into public.app_config (key, value) values
--     ('push_url',    'https://YOUR-PROJECT-REF.supabase.co/functions/v1/YOUR-FUNCTION-NAME'),
--     ('push_secret', 'THE-SAME-LONG-RANDOM-STRING-YOU-SAVE-AS-PUSH_WEBHOOK_SECRET')
--   on conflict (key) do update set value = excluded.value;
-- ---------------------------------------------------------------------
