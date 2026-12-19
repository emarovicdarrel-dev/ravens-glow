-- =====================================================================
-- Blackraven Store: migration 0002
-- Releases stock held by abandoned online orders.
-- Run once in the Supabase SQL editor.
-- =====================================================================

create or replace function public.cancel_stale_unpaid_orders(p_minutes int default 45)
returns int
language plpgsql security definer set search_path = public as $$
declare
  n int;
begin
  with cancelled as (
    update orders
       set order_status = 'cancelled'
     where payment_method = 'online'
       and payment_status = 'unpaid'
       and order_status   = 'pending'
       and created_at < now() - make_interval(mins => p_minutes)
    returning 1
  )
  select count(*) into n from cancelled;
  return n;   -- the existing trigger returns the reserved stock automatically
end;
$$;

revoke all on function public.cancel_stale_unpaid_orders(int) from public;

-- OPTIONAL: run it automatically every 15 minutes.
-- First enable the "pg_cron" extension in Database > Extensions, then run:
--
--   select cron.schedule(
--     'cancel-stale-orders', '*/15 * * * *',
--     $$ select public.cancel_stale_unpaid_orders(45) $$
--   );
