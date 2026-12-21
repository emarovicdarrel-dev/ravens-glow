-- =====================================================================
-- Raven's glow: migration 0007, each order keeps its own delivery address
-- Requires migration 0006 (inbox) to have been run first.
-- =====================================================================

alter table public.orders add column if not exists delivery_address jsonb;

-- Existing orders: copy the address as it stands today
update public.orders o
   set delivery_address = jsonb_build_object(
         'recipient', a.recipient, 'phone', a.phone, 'street', a.street, 'city', a.city, 'state', a.state)
  from public.addresses a
 where a.id = o.address_id and o.delivery_address is null;

-- A record of address changes made by the store owner
create table if not exists public.order_events (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null references public.orders(id) on delete cascade,
  actor_id    uuid,
  kind        text not null,
  old_value   jsonb,
  new_value   jsonb,
  note        text,
  created_at  timestamptz not null default now()
);
create index if not exists idx_order_events_order on public.order_events(order_id, created_at desc);
alter table public.order_events enable row level security;
drop policy if exists order_events_admin_read on public.order_events;
create policy order_events_admin_read on public.order_events for select using (public.is_admin());

-- New orders copy the address at checkout (replaces the earlier version of this function)
create or replace function public.place_order(
  p_address_id     uuid,
  p_zone_id        uuid,
  p_payment_method payment_method,
  p_notes          text default null
)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_customer  uuid := auth.uid();
  v_order_id  uuid;
  v_fee       numeric(12,2);
  v_subtotal  numeric(12,2) := 0;
  v_count     int := 0;
  v_snapshot  jsonb;
  r           record;
begin
  if v_customer is null then
    raise exception 'Not authenticated';
  end if;

  select jsonb_build_object('recipient', a.recipient, 'phone', a.phone, 'street', a.street, 'city', a.city, 'state', a.state)
    into v_snapshot
    from addresses a
   where a.id = p_address_id and a.customer_id = v_customer;
  if v_snapshot is null then
    raise exception 'Invalid delivery address';
  end if;

  select fee into v_fee from delivery_zones where id = p_zone_id and is_active;
  if v_fee is null then
    raise exception 'Invalid delivery zone';
  end if;

  if not exists (select 1 from cart_items where customer_id = v_customer) then
    raise exception 'Cart is empty';
  end if;

  insert into orders (customer_id, address_id, delivery_zone_id, delivery_address, subtotal, delivery_fee, total, payment_method, notes)
  values (v_customer, p_address_id, p_zone_id, v_snapshot, 0, v_fee, v_fee, p_payment_method, p_notes)
  returning id into v_order_id;

  for r in
    select ci.variant_id,
           ci.quantity,
           v.stock_qty,
           v.size,
           v.colour,
           p.name as product_name,
           coalesce(v.price_override, p.sale_price, p.base_price) as unit_price
    from cart_items ci
    join product_variants v on v.id = ci.variant_id
    join products p         on p.id = v.product_id
    where ci.customer_id = v_customer
      and p.is_active
      and v.is_active
    for update of v
  loop
    if r.stock_qty < r.quantity then
      raise exception 'Insufficient stock for % (size %, colour %)', r.product_name, r.size, r.colour;
    end if;

    update product_variants set stock_qty = stock_qty - r.quantity where id = r.variant_id;

    insert into order_items (order_id, variant_id, product_name, size, colour, quantity, unit_price)
    values (v_order_id, r.variant_id, r.product_name, r.size, r.colour, r.quantity, r.unit_price);

    v_subtotal := v_subtotal + (r.unit_price * r.quantity);
    v_count := v_count + 1;
  end loop;

  if v_count = 0 then
    raise exception 'No purchasable items in cart';
  end if;

  update orders
     set subtotal = v_subtotal,
         total    = v_subtotal + v_fee
   where id = v_order_id;

  delete from cart_items where customer_id = v_customer;

  return v_order_id;
end;
$$;
revoke all on function public.place_order(uuid, uuid, payment_method, text) from public;
grant execute on function public.place_order(uuid, uuid, payment_method, text) to authenticated;

-- Store owner corrects the delivery address of ONE order.
-- It is recorded, and the customer is told in their inbox.
create or replace function public.admin_update_order_address(
  p_order_id  uuid,
  p_recipient text,
  p_phone     text,
  p_street    text,
  p_city      text,
  p_state     text,
  p_reason    text default null
)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_order record;
  v_new   jsonb;
begin
  if not public.is_admin() then
    raise exception 'Only the store owner can do this.';
  end if;

  select id, order_number, customer_id, order_status, delivery_address
    into v_order from orders where id = p_order_id for update;
  if not found then
    raise exception 'Order not found.';
  end if;
  if v_order.order_status::text in ('delivered', 'cancelled') then
    raise exception 'The address of a delivered or cancelled order cannot be changed.';
  end if;

  v_new := jsonb_build_object(
    'recipient', trim(p_recipient), 'phone', trim(p_phone),
    'street', trim(p_street), 'city', trim(p_city), 'state', trim(p_state));
  if v_new = coalesce(v_order.delivery_address, '{}'::jsonb) then
    return;
  end if;

  update orders set delivery_address = v_new where id = p_order_id;

  insert into order_events (order_id, actor_id, kind, old_value, new_value, note)
  values (p_order_id, auth.uid(), 'address_changed', v_order.delivery_address, v_new, nullif(trim(p_reason), ''));

  insert into inbox_messages (user_id, kind, title, body, url)
  values (v_order.customer_id, 'order', 'Order #' || v_order.order_number,
          'The delivery address for your order was updated to: ' || (v_new->>'street') || ', ' || (v_new->>'city') || ', ' || (v_new->>'state')
          || '. If this is not right, please contact us.',
          '/order/' || v_order.id);
end;
$$;
revoke all on function public.admin_update_order_address(uuid, text, text, text, text, text, text) from public;
grant execute on function public.admin_update_order_address(uuid, text, text, text, text, text, text) to authenticated;
