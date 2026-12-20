-- Reject an idea (owner, Dec 20 2026): Reject on the Ideas page keeps the row (status 'dropped', never deleted), hides it from every
-- list but the small "Rejected" tab (undo there), and stores an optional one-line reason. scripts/idea_bank.py refuses to add the
-- same story again, from any scripture (slug, story key or a close title/ref match).
alter table public.ideas add column if not exists reject_reason text check (reject_reason is null or length(reject_reason) <= 300);
alter table public.ideas add column if not exists rejected_at timestamptz;
