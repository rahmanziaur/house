-- Run once in Supabase: Dashboard > SQL Editor > New query > paste > Run.
create table public.expenses (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  spent_on    date not null default current_date,
  category    text not null,
  description text not null default '',
  amount      numeric(12,2) not null constraint expenses_amount_check check (amount <> 0), -- minus = refund
  created_at  timestamptz not null default now()
);

-- The site and its key are public, so row-level security is what keeps the data private:
-- a logged-in user sees and changes only their own rows; logged-out visitors see nothing.
alter table public.expenses enable row level security;

create policy "read own"   on public.expenses for select to authenticated using (auth.uid() = user_id);
create policy "add own"    on public.expenses for insert to authenticated with check (auth.uid() = user_id);
create policy "delete own" on public.expenses for delete to authenticated using (auth.uid() = user_id);
create policy "update own" on public.expenses for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant select, insert, update, delete on public.expenses to authenticated;
grant usage on sequence public.expenses_id_seq to authenticated;
