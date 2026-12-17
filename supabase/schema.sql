-- PropLink schema for Supabase (free tier). Run once in: Dashboard → SQL Editor → New query → Run.
-- Safe to re-run. All timestamps are epoch milliseconds (bigint) to match the app code.

create or replace function public.ms_now() returns bigint language sql stable as
$$ select (extract(epoch from now()) * 1000)::bigint $$;

-- ───────── admins (who may approve UPI payments) ─────────
create table if not exists public.admins (email text primary key);
alter table public.admins enable row level security;
insert into public.admins (email) values ('pranavdevlpr18@gmail.com') on conflict do nothing;

create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.admins a where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))) $$;

-- ───────── profiles (one per auth user; holds trial + subscription) ─────────
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  email text not null,
  phone text, company text, role text,
  created_at bigint not null default public.ms_now(),
  trial_ends_at bigint not null default public.ms_now() + 3 * 86400000,  -- 3-day free trial (PLAN.trialDays)
  paid_until bigint not null default 0
);
alter table public.profiles enable row level security;

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, name, phone, company, role)
  values (new.id, new.email,
          coalesce(new.raw_user_meta_data ->> 'name', ''),
          nullif(new.raw_user_meta_data ->> 'phone', ''),
          nullif(new.raw_user_meta_data ->> 'company', ''),
          nullif(new.raw_user_meta_data ->> 'role', ''))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

drop policy if exists "profiles read own or admin" on public.profiles;
create policy "profiles read own or admin" on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
-- Users may only edit these columns — never trial_ends_at / paid_until.
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (name, phone, company, role) on public.profiles to authenticated;

create or replace function public.has_active_sub() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.profiles p where p.id = auth.uid() and greatest(p.trial_ends_at, p.paid_until) > public.ms_now()) $$;

-- ───────── listings ─────────
create table if not exists public.listings (
  id text primary key default replace(gen_random_uuid()::text, '-', ''),
  slug text not null unique,
  user_id uuid not null references public.profiles(id) on delete cascade,
  category text not null,
  title text not null,
  data jsonb not null default '{}'::jsonb,
  status text not null default 'published' check (status in ('published', 'paused')),
  views integer not null default 0,
  created_at bigint not null default public.ms_now(),
  updated_at bigint not null default public.ms_now()
);
create index if not exists idx_listings_user on public.listings(user_id);
alter table public.listings enable row level security;
drop policy if exists "listings owner read" on public.listings;
create policy "listings owner read" on public.listings for select to authenticated using (user_id = auth.uid());
drop policy if exists "listings owner insert" on public.listings;
create policy "listings owner insert" on public.listings for insert to authenticated with check (user_id = auth.uid() and public.has_active_sub());
drop policy if exists "listings owner update" on public.listings;
create policy "listings owner update" on public.listings for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and public.has_active_sub());
drop policy if exists "listings owner delete" on public.listings;
create policy "listings owner delete" on public.listings for delete to authenticated using (user_id = auth.uid());
revoke all on public.listings from anon;

-- Public face of a listing: private notes stripped, owner contact + subscription flag attached.
create or replace view public.public_listings with (security_invoker = false) as
select l.id, l.slug, l.user_id, l.category, l.title,
       (l.data - 'privateNotes' - 'descriptionDraft') as data,
       l.status, l.views, l.created_at, l.updated_at,
       p.name as owner_name, p.phone as owner_phone, p.company as owner_company, p.role as owner_role,
       (greatest(p.trial_ends_at, p.paid_until) > public.ms_now()) as owner_active
from public.listings l join public.profiles p on p.id = l.user_id
where l.status = 'published';
grant select on public.public_listings to anon, authenticated;

create or replace function public.bump_views(p_slug text) returns void language sql security definer set search_path = '' as
$$ update public.listings set views = views + 1 where slug = p_slug and status = 'published' $$;
grant execute on function public.bump_views(text) to anon, authenticated;

-- ───────── media ─────────
create table if not exists public.media (
  id text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  listing_id text references public.listings(id) on delete cascade,
  kind text not null, file text not null, original_name text not null, mime text not null,
  size bigint not null, label text, sort integer not null default 0,
  created_at bigint not null default public.ms_now()
);
create index if not exists idx_media_listing on public.media(listing_id);
alter table public.media enable row level security;
drop policy if exists "media owner all" on public.media;
create policy "media owner all" on public.media for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.media from anon;

-- ───────── leads ─────────
create table if not exists public.leads (
  id text primary key default replace(gen_random_uuid()::text, '-', ''),
  listing_id text not null references public.listings(id) on delete cascade,
  name text not null, phone text not null, message text,
  created_at bigint not null default public.ms_now()
);
create index if not exists idx_leads_listing on public.leads(listing_id);
alter table public.leads enable row level security;

create or replace function public.listing_is_published(p_id text) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.listings where id = p_id and status = 'published') $$;
grant execute on function public.listing_is_published(text) to anon, authenticated;

drop policy if exists "leads anyone can submit" on public.leads;
create policy "leads anyone can submit" on public.leads for insert to anon, authenticated with check (public.listing_is_published(listing_id));
drop policy if exists "leads owner read" on public.leads;
create policy "leads owner read" on public.leads for select to authenticated
  using (exists (select 1 from public.listings l where l.id = listing_id and l.user_id = auth.uid()));
revoke update, delete on public.leads from anon, authenticated;
revoke select on public.leads from anon;

-- ───────── payments / subscription ─────────
create table if not exists public.payments (
  id text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  order_id text not null unique,
  amount_paise integer not null,
  method text not null,
  utr text,
  status text not null check (status in ('created', 'pending_review', 'success', 'rejected', 'failed')),
  provider_txn text,
  created_at bigint not null,
  updated_at bigint not null
);
create unique index if not exists idx_payments_utr on public.payments(utr) where utr is not null;
alter table public.payments enable row level security;
drop policy if exists "payments read own or admin" on public.payments;
create policy "payments read own or admin" on public.payments for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "payments create own" on public.payments;
create policy "payments create own" on public.payments for insert to authenticated
  with check (user_id = auth.uid() and status = 'created' and utr is null and amount_paise = 34900);
revoke update, delete on public.payments from anon, authenticated;
revoke all on public.payments from anon;

-- Customer submits the UTR from their UPI app.
create or replace function public.submit_utr(p_order text, p_utr text) returns void language plpgsql security definer set search_path = '' as $$
declare r public.payments;
begin
  if auth.uid() is null then raise exception 'Please log in first.'; end if;
  if p_utr !~ '^\d{12}$' then raise exception 'The UTR / reference number is the 12-digit number shown in your UPI app after paying.'; end if;
  select * into r from public.payments where order_id = p_order and user_id = auth.uid();
  if not found then raise exception 'Order not found. Please refresh and try again.'; end if;
  if r.status <> 'created' then raise exception 'This payment was already submitted.'; end if;
  begin
    update public.payments set utr = p_utr, status = 'pending_review', updated_at = public.ms_now() where id = r.id;
  exception when unique_violation then
    raise exception 'This UTR has already been used.';
  end;
end $$;
grant execute on function public.submit_utr(text, text) to authenticated;

-- Marks a payment successful and extends the plan by 30 days. Idempotent. Not callable by browsers.
create or replace function public.activate_payment(p_id text, p_txn text default null) returns boolean language plpgsql security definer set search_path = '' as $$
declare p public.payments; u public.profiles; base bigint;
begin
  select * into p from public.payments where id = p_id for update;
  if not found or p.status = 'success' then return false; end if;
  select * into u from public.profiles where id = p.user_id;
  base := greatest(public.ms_now(), u.paid_until, u.trial_ends_at);
  update public.profiles set paid_until = base + 30 * 86400000 where id = p.user_id;
  update public.payments set status = 'success', provider_txn = coalesce(p_txn, provider_txn), updated_at = public.ms_now() where id = p.id;
  return true;
end $$;
revoke execute on function public.activate_payment(text, text) from public, anon, authenticated;

-- Admin approves / rejects a UPI payment.
create or replace function public.admin_review_payment(p_id text, p_action text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  if p_action = 'approve' then perform public.activate_payment(p_id);
  elsif p_action = 'reject' then
    update public.payments set status = 'rejected', updated_at = public.ms_now() where id = p_id and status = 'pending_review';
  else raise exception 'Unknown action'; end if;
end $$;
revoke execute on function public.admin_review_payment(text, text) from public, anon;
grant execute on function public.admin_review_payment(text, text) to authenticated;

create or replace function public.admin_stats() returns json language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  return json_build_object(
    'users', (select count(*) from public.profiles),
    'listings', (select count(*) from public.listings),
    'paying', (select count(*) from public.profiles where paid_until > public.ms_now()),
    'revenue', (select coalesce(sum(amount_paise), 0) from public.payments where status = 'success'));
end $$;
revoke execute on function public.admin_stats() from public, anon;
grant execute on function public.admin_stats() to authenticated;

-- ───────── file storage (free tier: 1 GB total, 50 MB per file) ─────────
insert into storage.buckets (id, name, public, file_size_limit)
values ('media', 'media', true, 52428800) on conflict (id) do update set public = true, file_size_limit = 52428800;
drop policy if exists "media upload own folder" on storage.objects;
create policy "media upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "media read own folder" on storage.objects;
create policy "media read own folder" on storage.objects for select to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "media delete own folder" on storage.objects;
create policy "media delete own folder" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);

-- ───────── backfill: profiles for anyone who signed up before this schema was applied ─────────
insert into public.profiles (id, email, name, phone, company, role)
select u.id, u.email, coalesce(u.raw_user_meta_data ->> 'name', ''), nullif(u.raw_user_meta_data ->> 'phone', ''),
       nullif(u.raw_user_meta_data ->> 'company', ''), nullif(u.raw_user_meta_data ->> 'role', '')
from auth.users u on conflict (id) do nothing;
