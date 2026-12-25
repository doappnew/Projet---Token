alter function public.pick_questions(text, uuid, int) set search_path = public, pg_temp;
alter function public.unseen_counts(uuid) set search_path = public, pg_temp;
