-- Automatic plan activation from bank "credited via UPI" alerts. Run once in Supabase → SQL Editor. Safe to re-run.
--
-- How it works: every UPI order gets a unique amount (₹349.01 – ₹349.99). A tiny Google Apps Script in the Gmail
-- inbox that receives your bank's credit alerts (supabase/gmail-payment-detector.gs) reads the credited amount and
-- calls bank_credit() below. The matching order's plan is activated within ~1 minute — no UTR typing.

-- Private settings (nobody can read this table through the API).
create table if not exists public.settings (key text primary key, value text not null);
alter table public.settings enable row level security;
revoke all on public.settings from anon, authenticated;
insert into public.settings (key, value) values ('bank_alert_secret', replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''))
on conflict (key) do nothing;

-- Orders may be ₹349.00 – ₹349.99 (the paise make each open order unique).
drop policy if exists "payments create own" on public.payments;
create policy "payments create own" on public.payments for insert to authenticated
  with check (user_id = auth.uid() and status = 'created' and utr is null and amount_paise between 34900 and 34999);

-- Creates a UPI order with an amount no other open order is using.
create or replace function public.create_upi_order(p_id text, p_order text) returns integer language plpgsql security definer set search_path = '' as $$
declare n integer; amt integer; t bigint := public.ms_now();
begin
  if auth.uid() is null then raise exception 'Please log in first.'; end if;
  select s into n from generate_series(1, 99) s
   where not exists (select 1 from public.payments p
                     where p.amount_paise = 34900 + s and p.status in ('created', 'pending_review') and p.created_at > t - 3 * 3600000)
   order by random() limit 1;
  if n is null then raise exception 'Many payments are in progress right now — please try again in a few minutes.'; end if;
  amt := 34900 + n;
  insert into public.payments (id, user_id, order_id, amount_paise, method, status, created_at, updated_at)
  values (p_id, auth.uid(), p_order, amt, 'upi-qr', 'created', t, t);
  return amt;
end $$;
revoke execute on function public.create_upi_order(text, text) from public, anon;
grant execute on function public.create_upi_order(text, text) to authenticated;

-- Called by the Gmail script when a bank credit alert arrives.
create or replace function public.bank_credit(p_secret text, p_amount_paise integer, p_ref text default null) returns text language plpgsql security definer set search_path = '' as $$
declare s text; p public.payments;
begin
  select value into s from public.settings where key = 'bank_alert_secret';
  if s is null or p_secret is distinct from s then raise exception 'forbidden'; end if;
  if p_ref is not null and exists (select 1 from public.payments where utr = p_ref or provider_txn = p_ref) then return 'duplicate'; end if;
  select * into p from public.payments
   where amount_paise = p_amount_paise and method = 'upi-qr' and status in ('created', 'pending_review')
     and created_at > public.ms_now() - 3 * 3600000
   order by created_at desc limit 1;
  if not found then return 'no_match'; end if;
  perform public.activate_payment(p.id, p_ref);
  return 'activated';
end $$;
grant execute on function public.bank_credit(text, integer, text) to anon, authenticated;

-- Run this line to see the secret to paste into the Gmail script:
--   select value from public.settings where key = 'bank_alert_secret';
