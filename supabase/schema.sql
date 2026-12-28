-- playmango 데이터베이스 설정
-- Supabase 대시보드 → SQL Editor → New query 에 이 파일 전체를 붙여넣고 Run 을 누르세요.
-- 여러 번 실행해도 안전하게 만들었어요.

-------------------------------------------------------------------------------
-- 운영자 목록
-------------------------------------------------------------------------------
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
-- 아무도 이 표를 직접 읽거나 쓰지 못해요. 운영자 확인은 아래 is_admin() 으로만 해요.

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-------------------------------------------------------------------------------
-- 리뷰: 한 사람이 장소마다 하나
-------------------------------------------------------------------------------
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  place_id text not null check (char_length(place_id) between 1 and 40),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  visit_date date not null,
  day text not null check (day in ('wd', 'we')),
  wx text not null check (wx in ('sun', 'cold', 'hot', 'rain', 'snow')),
  years smallint not null check (years between 0 and 7),
  play text not null check (play in ('good', 'ok', 'hard')),
  wait text not null check (wait in ('0', '1', '2')),
  stroller boolean not null default false,
  nursing boolean not null default false,
  body text not null default '' check (char_length(body) <= 120),
  warn text not null default '' check (char_length(warn) <= 120),
  proof_path text,
  proof_status text not null default 'none' check (proof_status in ('none', 'pending', 'ok', 'no')),
  proof_submitted_at timestamptz,
  proof_reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (place_id, user_id)
);
create index if not exists reviews_place_idx on public.reviews (place_id);
create index if not exists reviews_pending_idx on public.reviews (proof_status) where proof_status = 'pending';

alter table public.reviews enable row level security;

drop policy if exists "reviews are public" on public.reviews;
create policy "reviews are public" on public.reviews for select using (true);

drop policy if exists "write own review" on public.reviews;
create policy "write own review" on public.reviews for insert with check (user_id = auth.uid());

drop policy if exists "update own review" on public.reviews;
create policy "update own review" on public.reviews for update using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "delete own review" on public.reviews;
create policy "delete own review" on public.reviews for delete using (user_id = auth.uid());

-- 리뷰를 쓴 사람은 인증 결과를 스스로 바꿀 수 없어요.
-- 새 사진을 올리면 "확인 중"이 되고, 방문 날짜는 오늘부터 1년 전까지만 받아요.
create or replace function public.reviews_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (tg_op = 'INSERT' or new.visit_date is distinct from old.visit_date)
     and (new.visit_date > (now() at time zone 'Asia/Seoul')::date
          or new.visit_date < (now() at time zone 'Asia/Seoul')::date - 365) then
    raise exception '방문 날짜는 오늘부터 1년 전까지만 고를 수 있어요';
  end if;

  if tg_op = 'INSERT' then
    new.user_id := auth.uid();
    new.created_at := now();
    new.proof_reviewed_at := null;
    if new.proof_path is not null then
      new.proof_status := 'pending';
      new.proof_submitted_at := now();
    else
      new.proof_status := 'none';
      new.proof_submitted_at := null;
    end if;
  else
    new.user_id := old.user_id;
    new.place_id := old.place_id;
    new.created_at := old.created_at;
    if coalesce(current_setting('playmango.reviewing', true), '') <> 'on' then
      new.proof_reviewed_at := old.proof_reviewed_at;
      if new.proof_path is distinct from old.proof_path and new.proof_path is not null then
        new.proof_status := 'pending';
        new.proof_submitted_at := now();
      else
        new.proof_path := old.proof_path;
        new.proof_status := old.proof_status;
        new.proof_submitted_at := old.proof_submitted_at;
      end if;
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists reviews_guard on public.reviews;
create trigger reviews_guard before insert or update on public.reviews
for each row execute function public.reviews_guard();

-- 운영자만 인증 결과를 정해요
create or replace function public.set_proof_status(review_id uuid, status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception '운영자만 할 수 있어요';
  end if;
  if status not in ('ok', 'no') then
    raise exception '승인(ok) 또는 반려(no)만 고를 수 있어요';
  end if;
  perform set_config('playmango.reviewing', 'on', true);
  update public.reviews
     set proof_status = status, proof_reviewed_at = now()
   where id = review_id and proof_path is not null;
end;
$$;

revoke all on function public.set_proof_status(uuid, text) from public;
grant execute on function public.set_proof_status(uuid, text) to authenticated;

-------------------------------------------------------------------------------
-- 인증 사진 보관함: 올린 사람과 운영자만 볼 수 있어요
-------------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('proofs', 'proofs', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "upload own proof" on storage.objects;
create policy "upload own proof" on storage.objects for insert to authenticated
with check (bucket_id = 'proofs' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "see own proof or admin" on storage.objects;
create policy "see own proof or admin" on storage.objects for select to authenticated
using (bucket_id = 'proofs' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

drop policy if exists "delete own proof" on storage.objects;
create policy "delete own proof" on storage.objects for delete to authenticated
using (bucket_id = 'proofs' and (storage.foldername(name))[1] = auth.uid()::text);

-------------------------------------------------------------------------------
-- 사이트(Data API)에서 표와 함수를 쓸 수 있게 허락해요.
-- 새 Supabase 프로젝트는 이 허락이 자동으로 주어지지 않을 수 있어요.
-- 누가 어떤 줄을 보고 고칠 수 있는지는 위의 RLS 규칙이 그대로 지켜요.
-------------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select on table public.reviews to anon, authenticated;
grant insert, update, delete on table public.reviews to authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-------------------------------------------------------------------------------
-- 장소: 한국관광공사 공공데이터에서 운영자가 불러와요
-- data: 검색·점수에 쓰는 값 (목록에서 한꺼번에 받아요)
-- info: 운영 시간·요금 원문 등 장소 창을 열 때만 받는 값
-------------------------------------------------------------------------------
create table if not exists public.places (
  id text primary key check (char_length(id) between 1 and 40),
  region text not null,
  data jsonb not null,
  info jsonb not null default '{}'::jsonb,
  kto_type text,
  kto_modified text,
  has_bf boolean not null default false,
  has_detail boolean not null default false,
  updated_at timestamptz not null default now()
);
create index if not exists places_region on public.places (region);
create index if not exists places_detail on public.places (has_detail) where not has_detail;
alter table public.places enable row level security;

drop policy if exists "places are public" on public.places;
create policy "places are public" on public.places for select using (true);

drop policy if exists "admins write places" on public.places;
create policy "admins write places" on public.places for all to authenticated
using (public.is_admin()) with check (public.is_admin());

grant select on table public.places to anon, authenticated;
grant insert, update, delete on table public.places to authenticated;

-------------------------------------------------------------------------------
-- 운영자 등록 (처음 한 번)
-- 1. 사이트에서 로그인을 한 번 해요.
-- 2. Supabase 대시보드 → Authentication → Users 에서 내 계정의 User UID 를 복사해요.
-- 3. 아래 줄의 맨 앞 "-- " 를 지우고 UID 를 붙여넣은 뒤, 그 줄만 선택해서 Run 해요.
-- insert into public.admins (user_id) values ('여기에-User-UID-붙여넣기');
-------------------------------------------------------------------------------

-------------------------------------------------------------------------------
-- 장소 조회수
-- 장소 창을 열면 1 올라가요. 같은 브라우저가 같은 장소를 같은 날 여러 번 열면 한 번만 세요.
-- place_view_log 는 하루 중복을 막는 용도라 이틀 지난 기록은 지워요 (누가 봤는지 남기지 않아요).
-------------------------------------------------------------------------------
create table if not exists public.place_views (
  place_id text primary key check (char_length(place_id) between 1 and 40),
  views integer not null default 0
);
create table if not exists public.place_view_log (
  place_id text not null,
  viewer text not null,
  day date not null default current_date,
  primary key (place_id, viewer, day)
);
create index if not exists place_view_log_day on public.place_view_log (day);
alter table public.place_views enable row level security;
alter table public.place_view_log enable row level security;

drop policy if exists "views are public" on public.place_views;
create policy "views are public" on public.place_views for select using (true);
grant select on table public.place_views to anon, authenticated;
revoke all on table public.place_view_log from anon, authenticated;

create or replace function public.view_place(pid text, viewer text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare n integer;
begin
  if pid is null or pid !~ '^[a-z0-9-]{1,40}$' or viewer is null or viewer !~ '^[0-9a-f-]{16,40}$' then
    return null;
  end if;
  insert into place_view_log (place_id, viewer) values (pid, viewer) on conflict do nothing;
  if found then
    insert into place_views (place_id, views) values (pid, 1)
    on conflict (place_id) do update set views = place_views.views + 1
    returning views into n;
  else
    select views into n from place_views where place_id = pid;
  end if;
  if random() < 0.02 then
    delete from place_view_log where day < current_date - 1;
  end if;
  return n;
end;
$$;
revoke all on function public.view_place(text, text) from public;
grant execute on function public.view_place(text, text) to anon, authenticated;
