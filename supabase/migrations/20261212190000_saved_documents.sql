-- Each person's library. Run once, whole, in the Supabase SQL editor, after
-- 20261212150000_red_lines.sql.
--
-- A row is written only when someone presses "Save to library". People reach this
-- table straight from the browser, so every rule that matters is here.

begin;

create table public.saved_documents (
  -- The browser picks it, so that sending a save again can't make a second copy.
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  saved_at timestamptz not null default now(),
  -- The person's answer to "Is this a freelance agreement?".
  freelance_agreement text not null,
  -- Exactly what Redline read. A quote is checked against it word for word.
  text text not null,
  -- The whole result as it was shown, with the checks and red lines that were run.
  analysis jsonb not null,
  -- How the text differs from what the person sees in their file.
  reading_notes jsonb not null default '[]',

  constraint saved_documents_name_has_words check (name ~ '[^[:space:]]' and name !~ '[[:cntrl:]]'),
  constraint saved_documents_name_length check (char_length(name) <= 200),
  constraint saved_documents_answer check (freelance_agreement in ('yes', 'no', 'not-sure')),
  constraint saved_documents_text_has_words check (text ~ '[^[:space:]]'),
  -- MAX_DOCUMENT_LENGTH in lib/analysis/types.ts. Nothing longer is ever analysed.
  constraint saved_documents_text_length check (char_length(text) <= 60000),
  constraint saved_documents_analysis check (jsonb_typeof(analysis) = 'object' and octet_length(analysis::text) <= 1000000),
  constraint saved_documents_notes check (jsonb_typeof(reading_notes) = 'array' and octet_length(reading_notes::text) <= 1000)
);

create index saved_documents_newest on public.saved_documents (user_id, saved_at desc);

alter table public.saved_documents enable row level security;

create policy "Read your own saved documents" on public.saved_documents
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Save documents as yourself" on public.saved_documents
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Delete your own saved documents" on public.saved_documents
  for delete to authenticated using ((select auth.uid()) = user_id);

-- There is no update policy and no update grant. A saved analysis is a record of
-- what was found in that text, so neither can be changed, and no row can be
-- handed to someone else. The date can't be sent either.
--
-- The owner can be sent, and the policy refuses anyone but the sender. That way a
-- save that started before another account signed in on the same browser is
-- refused, and doesn't land in the wrong person's library.
revoke all on public.saved_documents from public, anon, authenticated;
grant select, delete, insert (id, user_id, name, freelance_agreement, text, analysis, reading_notes)
  on public.saved_documents to authenticated;

-- MAX_SAVED_DOCUMENTS in lib/library.ts says the same number on screen.
create function public.limit_saved_documents()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  -- Two tabs saving at once take turns here, or both could take the last place.
  perform pg_advisory_xact_lock(hashtextextended('saved_documents ' || new.user_id, 0));
  if (select count(*) from public.saved_documents where user_id = new.user_id) >= 200 then
    raise exception 'This library already has 200 documents.' using errcode = 'SD200';
  end if;
  return new;
end
$$;

create trigger limit_saved_documents before insert on public.saved_documents
  for each row execute function public.limit_saved_documents();

-- Supabase lets everyone call a new function unless told otherwise.
revoke all on function public.limit_saved_documents() from public, anon, authenticated;

commit;
