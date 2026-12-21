-- owner, Dec 20 2026: Ideas → Approve / Reject flow. Claude's verdict from our own results shows on each idea.
alter table public.ideas add column if not exists verdict text check (verdict is null or verdict in ('make', 'skip'));
alter table public.ideas add column if not exists verdict_why text check (verdict_why is null or length(verdict_why) <= 300);
-- auto-approve is off: every waiting bank idea goes back to the Ideas inbox for the owner's call
update public.ideas set status = 'new' where status = 'approved' and source = 'claude';
