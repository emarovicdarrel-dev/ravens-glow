-- =====================================================================
-- Raven's glow: migration 0006, customer inbox
-- Order updates and store announcements are saved to each customer's inbox,
-- so they are visible on every device (website, iPhone and Android app),
-- whether or not push notifications are switched on.
-- =====================================================================

create table if not exists public.inbox_messages (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  kind        text not null default 'update',
  title       text not null,
  body        text not null,
  url         text,
  is_read     boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists idx_inbox_user on public.inbox_messages(user_id, created_at desc);
alter table public.inbox_messages enable row level security;

drop policy if exists inbox_select_own on public.inbox_messages;
drop policy if exists inbox_delete_own on public.inbox_messages;
create policy inbox_select_own on public.inbox_messages for select using (user_id = auth.uid());
create policy inbox_delete_own on public.inbox_messages for delete using (user_id = auth.uid());

-- Customers can only mark their own messages as read (they cannot edit the text)
create or replace function public.mark_inbox_read(p_id uuid)
returns void language sql security definer set search_path = public as $$
  update public.inbox_messages set is_read = true where id = p_id and user_id = auth.uid();
$$;
create or replace function public.mark_all_inbox_read()
returns void language sql security definer set search_path = public as $$
  update public.inbox_messages set is_read = true where user_id = auth.uid() and not is_read;
$$;
revoke all on function public.mark_inbox_read(uuid) from public;
revoke all on function public.mark_all_inbox_read() from public;
grant execute on function public.mark_inbox_read(uuid) to authenticated;
grant execute on function public.mark_all_inbox_read() to authenticated;

-- Order updates -> the customer's inbox
create or replace function public.inbox_order_event()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  n              text := new.order_number::text;
  v_msg          text := null;
  v_status_chg   boolean := false;
  v_paid_now     boolean := false;
begin
  if tg_op = 'INSERT' then
    v_msg := 'We received your order #' || n || '. We will keep you updated as it moves.';
  else
    v_status_chg := new.order_status::text is distinct from old.order_status::text;
    v_paid_now   := new.payment_method::text = 'online'
                    and new.payment_status::text = 'paid'
                    and old.payment_status::text is distinct from 'paid';
    if v_status_chg then
      v_msg := case new.order_status::text
        when 'confirmed'        then 'Your order #' || n || ' is confirmed.'
        when 'packed'           then 'Your order #' || n || ' has been packed.'
        when 'out_for_delivery' then 'Your order #' || n || ' is out for delivery.'
        when 'delivered'        then 'Your order #' || n || ' has been delivered. Thank you!'
        when 'cancelled'        then 'Your order #' || n || ' was cancelled.'
        else null end;
    end if;
    if v_paid_now then
      if v_status_chg and new.order_status::text = 'confirmed' then
        v_msg := 'Payment received. Your order #' || n || ' is confirmed.';
      elsif v_msg is null then
        v_msg := 'Payment received for order #' || n || '. Thank you!';
      end if;
    end if;
  end if;

  if v_msg is not null then
    insert into public.inbox_messages (user_id, kind, title, body, url)
    values (new.customer_id, 'order', 'Order #' || n, v_msg, '/order/' || new.id);
  end if;
  return new;
exception when others then
  return new;   -- a problem here must never block an order
end;
$$;

drop trigger if exists trg_orders_inbox on public.orders;
create trigger trg_orders_inbox
  after insert or update on public.orders
  for each row execute function public.inbox_order_event();

-- Store announcements -> every customer's inbox
create or replace function public.inbox_broadcast()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.inbox_messages (user_id, kind, title, body, url)
  select id, 'offer', new.title, new.body, coalesce(new.url, '/shop')
    from public.profiles where role = 'customer';
  return new;
exception when others then
  return new;
end;
$$;

drop trigger if exists trg_broadcasts_inbox on public.broadcasts;
create trigger trg_broadcasts_inbox
  after insert on public.broadcasts
  for each row execute function public.inbox_broadcast();
