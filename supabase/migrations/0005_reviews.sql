-- =====================================================================
-- Raven's glow: migration 0005, ratings and reviews
-- Run this in the Supabase SQL editor BEFORE publishing the matching app update.
-- =====================================================================

-- Rating summary stored on each product (fast to show on product cards)
alter table public.products add column if not exists rating_avg   numeric(3,2) not null default 0;
alter table public.products add column if not exists rating_count int           not null default 0;

create table if not exists public.reviews (
  id             uuid primary key default gen_random_uuid(),
  product_id     uuid not null references public.products(id) on delete cascade,
  customer_id    uuid not null references public.profiles(id) on delete cascade,
  rating         int  not null check (rating between 1 and 5),
  comment        text check (comment is null or char_length(comment) <= 1000),
  reviewer_name  text not null,
  is_hidden      boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (product_id, customer_id)
);
create index if not exists idx_reviews_product on public.reviews(product_id, created_at desc);
alter table public.reviews enable row level security;

drop policy if exists reviews_read        on public.reviews;
drop policy if exists reviews_delete_own  on public.reviews;
drop policy if exists reviews_admin_all   on public.reviews;
create policy reviews_read       on public.reviews for select
  using (not is_hidden or customer_id = auth.uid() or public.is_admin());
create policy reviews_delete_own on public.reviews for delete
  using (customer_id = auth.uid());
create policy reviews_admin_all  on public.reviews for all
  using (public.is_admin()) with check (public.is_admin());

-- Keeps each product's average and count up to date (hidden reviews are not counted)
create or replace function public.refresh_product_rating(p_id uuid)
returns void language sql security definer set search_path = public as $$
  update public.products p
     set rating_count = r.c, rating_avg = r.a
    from (select count(*)::int as c,
                 coalesce(round(avg(rating)::numeric, 2), 0) as a
            from public.reviews
           where product_id = p_id and not is_hidden) r
   where p.id = p_id;
$$;
revoke all on function public.refresh_product_rating(uuid) from public;

create or replace function public.reviews_after_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    perform public.refresh_product_rating(old.product_id);
    return old;
  end if;
  perform public.refresh_product_rating(new.product_id);
  return new;
end;
$$;
drop trigger if exists trg_reviews_rating on public.reviews;
create trigger trg_reviews_rating
  after insert or update or delete on public.reviews
  for each row execute function public.reviews_after_change();

-- Has this customer received this product? (delivered orders only)
create or replace function public.can_review(p_product_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists (
    select 1
      from public.order_items oi
      join public.orders o           on o.id = oi.order_id
      join public.product_variants v on v.id = oi.variant_id
     where o.customer_id = auth.uid()
       and o.order_status = 'delivered'
       and v.product_id = p_product_id
  );
$$;
revoke all on function public.can_review(uuid) from public;
grant execute on function public.can_review(uuid) to authenticated;

-- Adds or updates the signed-in customer's review (verified buyers only)
create or replace function public.submit_review(p_product_id uuid, p_rating int, p_comment text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid  uuid := auth.uid();
  v_full text;
  v_name text;
  v_id   uuid;
begin
  if v_uid is null then raise exception 'Please sign in to leave a review.'; end if;
  if p_rating is null or p_rating < 1 or p_rating > 5 then raise exception 'Please choose a rating from 1 to 5.'; end if;
  if not public.can_review(p_product_id) then
    raise exception 'Only customers who have received this product can review it.';
  end if;

  select trim(full_name) into v_full from public.profiles where id = v_uid;
  v_name := coalesce(nullif(split_part(v_full, ' ', 1), ''), 'Customer');
  if coalesce(split_part(v_full, ' ', 2), '') <> '' then
    v_name := v_name || ' ' || upper(left(split_part(v_full, ' ', 2), 1)) || '.';
  end if;

  insert into public.reviews (product_id, customer_id, rating, comment, reviewer_name)
  values (p_product_id, v_uid, p_rating, nullif(trim(p_comment), ''), v_name)
  on conflict (product_id, customer_id)
  do update set rating = excluded.rating, comment = excluded.comment,
                reviewer_name = excluded.reviewer_name, updated_at = now()
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.submit_review(uuid, int, text) from public;
grant execute on function public.submit_review(uuid, int, text) to authenticated;
