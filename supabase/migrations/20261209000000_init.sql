-- Live Idea Wall schema
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  text text not null check (char_length(text) between 1 and 280),
  theme text,
  author_id uuid default auth.uid(),
  created_at timestamptz not null default now()
);

create table public.votes (
  post_id uuid not null references public.posts(id) on delete cascade,
  voter_id uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (post_id, voter_id)
);

create index votes_post_id_idx on public.votes(post_id);

create view public.post_scores with (security_invoker = true) as
select p.id, p.text, p.theme, p.created_at, count(v.post_id)::int as vote_count
from public.posts p
left join public.votes v on v.post_id = p.id
group by p.id
order by vote_count desc, p.created_at asc;

alter table public.posts enable row level security;
alter table public.votes enable row level security;

-- Everyone can read
create policy "posts readable by all" on public.posts for select using (true);
create policy "votes readable by all" on public.votes for select using (true);

-- Signed-in (incl. anonymous) users insert as themselves
create policy "insert own post" on public.posts for insert to authenticated
  with check (author_id = auth.uid());
create policy "insert own vote" on public.votes for insert to authenticated
  with check (voter_id = auth.uid());

-- No update/delete policies: RLS denies them. Also drop the grants as a second lock.
revoke update, delete, truncate on public.posts from anon, authenticated;
revoke update, delete, truncate on public.votes from anon, authenticated;
grant select on public.posts, public.votes, public.post_scores to anon, authenticated;
grant insert on public.posts, public.votes to authenticated;

-- Realtime
alter publication supabase_realtime add table public.posts, public.votes;
