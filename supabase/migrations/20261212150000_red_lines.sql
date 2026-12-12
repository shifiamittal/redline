-- Each person's red lines. Run once, whole, in the Supabase SQL editor.
--
-- People reach these tables straight from the browser, so every rule that
-- matters is here: whose rows they are, how they rank and how many there can be.

begin;

-- One row for each person whose list has been started. It is what stops the
-- starter red lines from being added twice, or coming back after being removed.
create table public.red_line_lists (
  user_id uuid primary key references auth.users (id) on delete cascade,
  started_at timestamptz not null default now()
);

-- Only the functions below use it, so there are no policies and no grants.
alter table public.red_line_lists enable row level security;
revoke all on public.red_line_lists from public, anon, authenticated;

create table public.red_lines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.red_line_lists (user_id) on delete cascade,
  -- Which starter red line this is. Null once it is in the person's own words.
  starter_key text,
  text text not null,
  severity text not null default 'Medium',
  created_at timestamptz not null default now(),

  constraint red_lines_text_has_words check (text ~ '[^[:space:]]' and text !~ '[[:cntrl:]]'),
  constraint red_lines_text_length check (char_length(text) <= 200),
  constraint red_lines_severity check (severity in ('High', 'Medium', 'Low')),
  constraint red_lines_own_is_medium check (starter_key is not null or severity = 'Medium'),
  constraint red_lines_starter_once unique (user_id, starter_key)
);

-- Two the same would split one risk's flags between them.
create unique index red_lines_text_once on public.red_lines (user_id, lower(text));

alter table public.red_lines enable row level security;

create policy "Read your own red lines" on public.red_lines
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Add your own red lines" on public.red_lines
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Change your own red lines" on public.red_lines
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Remove your own red lines" on public.red_lines
  for delete to authenticated using ((select auth.uid()) = user_id);

-- The words are the only thing a person can write. The owner, the severity and
-- the starter key can't be sent at all, so they can't be forged.
revoke all on public.red_lines from public, anon, authenticated;
grant select, delete, insert (text), update (text) on public.red_lines to authenticated;

-- The same list as STARTER_RED_LINES in lib/analysis/red-lines.ts. A test fails
-- if the two differ.
create function public.starter_red_lines()
returns table (place integer, starter_key text, text text, severity text)
language sql immutable set search_path = ''
as $$
  values
    (1, 'late-payment', 'Payment later than 30 days after invoice, or only once the client is paid', 'Medium'),
    (2, 'ownership-before-payment', 'Ownership passes to the client before they have paid', 'High'),
    (3, 'non-compete', 'Non-compete: limits who else the freelancer may work for', 'High'),
    (4, 'ending-without-pay', 'Client can end the job without paying for work already done', 'High'),
    (5, 'short-notice-ending', 'Client can end the job at short notice, with payment for work done', 'Low'),
    (6, 'client-changes-terms', 'Client can change the terms on their own', 'Medium'),
    (7, 'private-arbitration', 'Disputes must go to private arbitration, or no group claims', 'Low'),
    (8, 'renewal-or-exit-fee', 'Automatic renewal or a fee for leaving', 'Medium')
$$;

-- Gives the person calling it the starter red lines, the first time only. It is
-- called before a list is read, and not at sign-up, so it can't make a sign-up
-- fail. A second call made at the same moment waits for the first to finish.
-- The times are a second early, so anything the person adds comes after them.
create function public.start_red_lines()
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.red_line_lists (user_id) values (auth.uid()) on conflict do nothing;
  if found then
    insert into public.red_lines (user_id, starter_key, text, severity, created_at)
    select list.user_id, starter.starter_key, starter.text, starter.severity,
           list.started_at - interval '1 second' + starter.place * interval '1 millisecond'
    from public.red_line_lists list cross join public.starter_red_lines() starter
    where list.user_id = auth.uid();
  end if;
end
$$;

-- Puts back a starter red line the person removed, as it was and where it was.
-- Adding its words again would not: that makes a red line of their own, at Medium.
create function public.restore_starter_red_line(starter text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.red_lines (user_id, starter_key, text, severity, created_at)
  select list.user_id, s.starter_key, s.text, s.severity,
         list.started_at - interval '1 second' + s.place * interval '1 millisecond'
  from public.red_line_lists list cross join public.starter_red_lines() s
  where list.user_id = auth.uid() and s.starter_key = starter
  on conflict do nothing;
end
$$;

-- MAX_RED_LINES in lib/red-line-list.ts says the same number on screen.
create function public.limit_red_lines()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  -- Two tabs adding at once take turns here, or both could take the last place.
  perform 1 from public.red_line_lists where user_id = new.user_id for update;
  if (select count(*) from public.red_lines where user_id = new.user_id) >= 30 then
    raise exception 'This list already has 30 red lines.' using errcode = 'RL030';
  end if;
  return new;
end
$$;

create trigger limit_red_lines before insert on public.red_lines
  for each row execute function public.limit_red_lines();

-- A starter red line in new words may no longer mean what its severity was
-- chosen for, so it becomes the person's own.
create function public.own_edited_red_line()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.starter_key := null;
  new.severity := 'Medium';
  return new;
end
$$;

create trigger own_edited_red_line before update on public.red_lines
  for each row when (new.text is distinct from old.text)
  execute function public.own_edited_red_line();

-- Supabase lets everyone call a new function unless told otherwise.
revoke all on function
  public.starter_red_lines(), public.start_red_lines(), public.restore_starter_red_line(text),
  public.limit_red_lines(), public.own_edited_red_line()
  from public, anon, authenticated;
grant execute on function public.start_red_lines(), public.restore_starter_red_line(text) to authenticated;

commit;
