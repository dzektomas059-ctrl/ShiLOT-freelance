-- ============================================================
-- MiniLIT — Row Level Security (Zero Trust)
-- Защита: каждая таблица имеет RLS + строгие политики
-- Администраторы определяются по is_admin в profiles
-- ============================================================

-- enable RLS on ALL tables
alter table profiles enable row level security;
alter table jobs enable row level security;
alter table services enable row level security;
alter table applications enable row level security;
alter table orders enable row level security;
alter table chats enable row level security;
alter table messages enable row level security;
alter table reviews enable row level security;
alter table bookmarks enable row level security;
alter table notifications enable row level security;
alter table portfolio enable row level security;
alter table proposals enable row level security;
alter table complaints enable row level security;
alter table withdrawals enable row level security;
alter table tavern_projects enable row level security;
alter table tavern_proposals enable row level security;
alter table paygate_payments enable row level security;
alter table public.time_entries enable row level security;
alter table public.deposits enable row level security;
alter table public.disputes enable row level security;
alter table public.balance_logs enable row level security;

-- drop all existing policies (clean slate)
do $$ declare r record;
begin
  for r in select schemaname, tablename, policyname from pg_policies
           where schemaname in ('public','storage')
  loop
    execute format('drop policy if exists %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  end loop;
end $$;

-- ============================================================
-- ADMIN HELPER (plpgsql — предотвращает inlining, сохраняет SECURITY DEFINER)
-- ============================================================
create or replace function public.is_admin() returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  return exists (select 1 from profiles where id = auth.uid() and is_admin = true);
end;
$$;

-- ============================================================
-- PROFILES
-- ============================================================
create table if not exists profiles (
  id uuid references auth.users on delete cascade primary key,
  email text,
  name text,
  username text,
  role text check (role in ('freelancer', 'client')),
  bio text,
  avatar_url text,
  cover_url text,
  payment_details text,
  specialization text,
  rating numeric default 0,
  reviews_count int default 0,
  orders_done int default 0,
  orders_total int default 0,
  last_seen timestamptz default now(),
  balance int not null default 0,
  is_admin boolean not null default false,
  notif_prefs jsonb default '{"order":true,"proposal":true,"message":true,"review":true,"system":true}'::jsonb,
  banned boolean not null default false,
  activity_status text default 'free' check (activity_status in ('free','busy','dota')),
  connects_remaining int not null default 50,
  created_at timestamptz default now()
);

create policy "public read profiles" on profiles for select using (true);
create policy "own insert profile" on profiles for insert with check (auth.uid() = id);
-- Обычный пользователь может обновлять ТОЛЬКО свою запись.
-- Защита sensitive-полей (is_admin, banned, balance, connects_remaining) — через триггер ниже.
create policy "own update profile" on profiles for update using (auth.uid() = id)
  with check (auth.uid() = id);
-- Администратор может обновлять любую запись (без проверки sensitive-полей).
create policy "admin update profiles" on profiles
  for update using (public.is_admin()) with check (public.is_admin());
create policy "profiles: admin delete" on profiles
  for delete using (public.is_admin());

-- Триггер: запрещает не-админу менять is_admin, banned, balance, connects_remaining
create or replace function public.prevent_profile_sensitive_changes() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    if new.is_admin is distinct from old.is_admin
       or new.banned is distinct from old.banned
       or new.balance is distinct from old.balance
       or new.connects_remaining is distinct from old.connects_remaining
    then
      raise exception 'Only administrators can change is_admin, banned, balance, or connects_remaining';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_prevent_profile_sensitive_changes on profiles;
create trigger trg_prevent_profile_sensitive_changes
  before update on profiles
  for each row
  execute function public.prevent_profile_sensitive_changes();

-- ============================================================
-- JOBS
-- ============================================================
create policy "public read jobs" on jobs for select using (true);
create policy "own insert job" on jobs for insert with check (
  auth.uid() = client_id and (moderation_status is null or moderation_status = 'approved')
);
create policy "own update job" on jobs for update using (auth.uid() = client_id or public.is_admin())
  with check (
    case when public.is_admin() then true
    else (
      auth.uid() = client_id
      and (moderation_status is not distinct from (select moderation_status from jobs where id = id))
    ) end
  );
create policy "own delete job" on jobs for delete using (auth.uid() = client_id);
create policy "admin update jobs" on jobs
  for update using (public.is_admin()) with check (public.is_admin());

-- ============================================================
-- SERVICES
-- ============================================================
create policy "public read services" on services for select using (true);
create policy "own insert service" on services for insert with check (
  auth.uid() = freelancer_id and (moderation_status is null or moderation_status = 'approved')
);
create policy "own update service" on services for update using (auth.uid() = freelancer_id or public.is_admin())
  with check (
    case when public.is_admin() then true
    else (
      auth.uid() = freelancer_id
      and (moderation_status is not distinct from (select moderation_status from services where id = id))
    ) end
  );
create policy "own delete service" on services for delete using (auth.uid() = freelancer_id);
create policy "admin update services" on services
  for update using (public.is_admin()) with check (public.is_admin());

-- ============================================================
-- APPLICATIONS
-- ============================================================
create policy "own insert application" on applications for insert with check (auth.uid() = freelancer_id);
create policy "members read application" on applications for select
  using (auth.uid() = freelancer_id or auth.uid() in (select client_id from jobs where id = job_id));
create policy "client update application" on applications for update
  using (auth.uid() in (select client_id from jobs where id = job_id));
create policy "applications: delete owner" on applications for delete
  using (auth.uid() = freelancer_id or auth.uid() in (select client_id from jobs where id = job_id) or public.is_admin());

-- ============================================================
-- ORDERS
-- ============================================================
create policy "own insert order" on orders for insert with check (auth.uid() = client_id);
create policy "members read order"  on orders for select using (auth.uid() in (client_id, freelancer_id) or public.is_admin());
create policy "members update order" on orders for update using (auth.uid() in (client_id, freelancer_id) or public.is_admin());
create policy "orders: admin delete" on orders for delete using (public.is_admin());

-- ============================================================
-- CHATS
-- ============================================================
create policy "members insert chat" on chats for insert with check (auth.uid() in (client_id, freelancer_id));
create policy "members read chat"   on chats for select using (auth.uid() in (client_id, freelancer_id));
create policy "members update chat" on chats for update using (auth.uid() in (client_id, freelancer_id));
create policy "chats: admin delete" on chats for delete using (public.is_admin());

-- ============================================================
-- MESSAGES
-- ============================================================
create policy "members read messages" on messages for select
  using (auth.uid() in (select client_id from chats where id = chat_id union select freelancer_id from chats where id = chat_id));
create policy "sender insert message" on messages for insert with check (
  auth.uid() = sender_id
  and auth.uid() in (select client_id from chats where id = chat_id union select freelancer_id from chats where id = chat_id)
);
create policy "members update message status" on messages for update
  using (auth.uid() in (select client_id from chats where id = chat_id union select freelancer_id from chats where id = chat_id));
create policy "messages: delete own" on messages for delete
  using (auth.uid() = sender_id or public.is_admin());

-- ============================================================
-- REVIEWS
-- ============================================================
create policy "public read reviews" on reviews for select using (true);
create policy "own insert review" on reviews for insert with check (auth.uid() = reviewer_id);
create policy "reviews: admin update" on reviews for update using (public.is_admin()) with check (public.is_admin());
create policy "reviews: admin delete" on reviews for delete using (public.is_admin());

-- ============================================================
-- BOOKMARKS
-- ============================================================
create policy "Users can read own bookmarks" on bookmarks for select using (auth.uid() = user_id);
create policy "Users can insert own bookmarks" on bookmarks for insert with check (auth.uid() = user_id);
create policy "Users can delete own bookmarks" on bookmarks for delete using (auth.uid() = user_id);
create policy "bookmarks: admin read" on bookmarks for select using (public.is_admin());
create policy "bookmarks: admin delete" on bookmarks for delete using (public.is_admin());

-- ============================================================
-- NOTIFICATIONS
-- ============================================================
create policy "notifications: read own" on notifications for select using (auth.uid() = user_id);
create policy "notifications: update own" on notifications for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "notifications: insert service" on notifications for insert with check (auth.uid() = user_id);
create policy "notifications: admin read" on notifications for select using (public.is_admin());
create policy "notifications: admin delete" on notifications for delete using (auth.uid() = user_id or public.is_admin());

-- ============================================================
-- PORTFOLIO
-- ============================================================
create policy "public read portfolio" on portfolio for select using (true);
create policy "own insert portfolio" on portfolio for insert with check (auth.uid() = user_id);
create policy "own update portfolio" on portfolio for update using (auth.uid() = user_id);
create policy "own delete portfolio" on portfolio for delete using (auth.uid() = user_id);
create policy "portfolio: admin update" on portfolio for update using (public.is_admin()) with check (public.is_admin());
create policy "portfolio: admin delete" on portfolio for delete using (public.is_admin());

-- ============================================================
-- PROPOSALS
-- ============================================================
create policy "members read proposals" on proposals for select
  using (auth.uid() = freelancer_id or auth.uid() in (select client_id from jobs where id = task_id));
create policy "own insert proposal" on proposals for insert with check (
  auth.uid() = freelancer_id and exists (select 1 from jobs where id = task_id and status = 'open')
);
create policy "own update proposal" on proposals for update using (auth.uid() = freelancer_id);
create policy "client update proposal status" on proposals for update
  using (auth.uid() in (select client_id from jobs where id = task_id));
create policy "proposals: admin delete" on proposals for delete using (public.is_admin());

-- ============================================================
-- COMPLAINTS
-- ============================================================
create policy "complaints: insert own" on complaints for insert with check (auth.uid() = complainant_id);
create policy "complaints: read own or admin" on complaints for select using (auth.uid() = complainant_id or public.is_admin());
create policy "complaints: update admin" on complaints for update using (public.is_admin()) with check (public.is_admin());
create policy "complaints: admin delete" on complaints for delete using (public.is_admin());

-- ============================================================
-- WITHDRAWALS
-- ============================================================
create policy "withdrawals: insert own" on withdrawals for insert with check (auth.uid() = user_id);
create policy "withdrawals: read own or admin" on withdrawals for select using (auth.uid() = user_id or public.is_admin());
create policy "withdrawals: update admin" on withdrawals for update using (public.is_admin()) with check (public.is_admin());
create policy "withdrawals: admin delete" on withdrawals for delete using (public.is_admin());

-- ============================================================
-- TAVERN PROJECTS
-- ============================================================
create policy "tavern_projects: select all" on tavern_projects for select using (true);
create policy "tavern_projects: insert auth" on tavern_projects for insert with check (auth.uid() = client_id);
create policy "tavern_projects: update owner" on tavern_projects for update using (auth.uid() = client_id);
create policy "tavern_projects: delete owner" on tavern_projects for delete using (auth.uid() = client_id);
create policy "tavern_projects: admin update" on tavern_projects for update using (public.is_admin()) with check (public.is_admin());
create policy "tavern_projects: admin delete" on tavern_projects for delete using (public.is_admin());

-- ============================================================
-- TAVERN PROPOSALS
-- ============================================================
create policy "tavern_proposals: members read" on tavern_proposals for select
  using (auth.uid() = freelancer_id or auth.uid() in (select client_id from tavern_projects where id = project_id));
create policy "tavern_proposals: insert freelancer" on tavern_proposals for insert with check (
  auth.uid() = freelancer_id and exists (select 1 from tavern_projects where id = project_id and status = 'open')
);
create policy "tavern_proposals: update freelancer" on tavern_proposals for update using (auth.uid() = freelancer_id);
create policy "tavern_proposals: update client" on tavern_proposals for update
  using (auth.uid() in (select client_id from tavern_projects where id = project_id));
create policy "tavern_proposals: admin read" on tavern_proposals for select using (public.is_admin());
create policy "tavern_proposals: admin update" on tavern_proposals for update using (public.is_admin()) with check (public.is_admin());
create policy "tavern_proposals: admin delete" on tavern_proposals for delete using (public.is_admin());

-- ============================================================
-- PAYGATE PAYMENTS
-- ============================================================
create policy "paygate_payments: insert for own orders" on paygate_payments
  for insert with check (auth.uid() = user_id or auth.uid() in (select client_id from orders where id = order_id));
create policy "paygate_payments: read own" on paygate_payments
  for select using (auth.uid() = user_id or auth.uid() in (select client_id from orders where id = order_id) or auth.uid() in (select freelancer_id from orders where id = order_id) or public.is_admin());
create policy "paygate_payments: update webhook" on paygate_payments
  for update using (auth.uid() = user_id or auth.uid() in (select client_id from orders where id = order_id) or auth.uid() in (select freelancer_id from orders where id = order_id) or public.is_admin());

-- ============================================================
-- TIME ENTRIES
-- ============================================================
create policy "time_entries_participants" on public.time_entries
  for all using (user_id = auth.uid() or order_id in (select id from public.orders where client_id = auth.uid() or freelancer_id = auth.uid()));

-- ============================================================
-- STORAGE: avatars
-- ============================================================
create policy "avatars: public read" on storage.objects for select using (bucket_id = 'avatars');
create policy "avatars: auth insert own" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and auth.uid() = owner);
create policy "avatars: auth update own" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and auth.uid() = owner) with check (bucket_id = 'avatars' and auth.uid() = owner);
create policy "avatars: auth delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and auth.uid() = owner);
create policy "avatars: admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and public.is_admin());

-- ============================================================
-- STORAGE: covers
-- ============================================================
create policy "covers: select for all" on storage.objects for select using (bucket_id = 'covers');
create policy "covers: insert for authenticated" on storage.objects for insert with check (bucket_id = 'covers' and auth.role() = 'authenticated');
create policy "covers: update for owner" on storage.objects for update to authenticated
  using (bucket_id = 'covers' and (auth.uid() = owner or public.is_admin()));
create policy "covers: delete for owner" on storage.objects for delete to authenticated
  using (bucket_id = 'covers' and (auth.uid() = owner or public.is_admin()));

-- ============================================================
-- STORAGE: portfolio
-- ============================================================
create policy "portfolio images: select for all" on storage.objects for select using (bucket_id = 'portfolio');
create policy "portfolio images: insert for authenticated" on storage.objects for insert with check (bucket_id = 'portfolio' and auth.role() = 'authenticated');
create policy "portfolio images: update for owner" on storage.objects for update to authenticated
  using (bucket_id = 'portfolio' and (auth.uid() = owner or public.is_admin()));
create policy "portfolio images: delete for owner" on storage.objects for delete to authenticated
  using (bucket_id = 'portfolio' and (auth.uid() = owner or public.is_admin()));

-- ============================================================
-- STORAGE: portfolio_videos
-- ============================================================
create policy "portfolio_videos: public read" on storage.objects for select using (bucket_id = 'portfolio_videos');
create policy "portfolio_videos: auth upload own" on storage.objects for insert with check (bucket_id = 'portfolio_videos' and auth.role() = 'authenticated');
create policy "portfolio_videos: auth update own" on storage.objects for update to authenticated
  using (bucket_id = 'portfolio_videos' and (auth.uid() = owner or public.is_admin()));
create policy "portfolio_videos: auth delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'portfolio_videos' and (auth.uid() = owner or public.is_admin()));

-- ============================================================
-- REAL TIME PUBLICATION
-- ============================================================
do $$
declare
  tbl text;
  tables text[] := array['notifications','complaints','withdrawals','messages','reviews','orders','chats','jobs','services','applications','profiles','proposals','bookmarks','portfolio','tavern_projects','tavern_proposals','time_entries','paygate_payments','deposits','disputes','balance_logs'];
begin
  foreach tbl in array tables
  loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table %I;', tbl);
    end if;
  end loop;
end $$;

-- ============================================================
-- DEPOSITS
-- ============================================================
create policy "deposits: read own" on public.deposits
  for select to authenticated
  using (auth.uid() = user_id or public.is_admin());
create policy "deposits: insert own" on public.deposits
  for insert to authenticated
  with check (auth.uid() = user_id);
create policy "deposits: update webhook" on public.deposits
  for update to authenticated
  using (public.is_admin());

-- ============================================================
-- DISPUTES
-- ============================================================
create policy "disputes: participants select" on public.disputes
  for select to authenticated
  using (
    exists (
      select 1 from public.orders
      where orders.id = disputes.order_id
      and (orders.client_id = auth.uid() or orders.freelancer_id = auth.uid())
    )
    or public.is_admin()
  );
create policy "disputes: participants insert" on public.disputes
  for insert to authenticated
  with check (
    exists (
      select 1 from public.orders
      where orders.id = order_id
      and (orders.client_id = auth.uid() or orders.freelancer_id = auth.uid())
    )
  );
-- ============================================================
-- BALANCE LOGS
-- ============================================================
create policy "balance_logs: admin select" on public.balance_logs
  for select to authenticated
  using (public.is_admin());
create policy "balance_logs: self select" on public.balance_logs
  for select to authenticated
  using (auth.uid() = user_id);

create policy "disputes: admin update" on public.disputes
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ============================================================
-- Reload PostgREST schema cache
-- ============================================================
notify pgrst, 'reload schema';
