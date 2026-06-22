-- Security: enable RLS (deny-all) on all business tables.
--
-- Architecture: NestJS uses service_role/postgres → bypasses RLS automatically.
-- The Angular frontend calls NestJS REST API, never PostgREST directly.
-- Therefore no policies are needed: deny-all is the correct posture.
--
-- CRITICAL: public.users contains passwordHash — exposing it via PostgREST
-- is a high-severity vulnerability. This migration closes all 14 open issues.

-- ─── users (HIGH SEVERITY — contains passwordHash) ───────────────────────────
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.users FROM anon;
REVOKE ALL ON TABLE public.users FROM authenticated;

-- ─── profiles ─────────────────────────────────────────────────────────────────
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.profiles FROM anon;
REVOKE ALL ON TABLE public.profiles FROM authenticated;

-- ─── areas ────────────────────────────────────────────────────────────────────
ALTER TABLE public.areas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.areas FROM anon;
REVOKE ALL ON TABLE public.areas FROM authenticated;

-- ─── tags ─────────────────────────────────────────────────────────────────────
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.tags FROM anon;
REVOKE ALL ON TABLE public.tags FROM authenticated;

-- ─── tasks ────────────────────────────────────────────────────────────────────
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.tasks FROM anon;
REVOKE ALL ON TABLE public.tasks FROM authenticated;

-- ─── task_tags ────────────────────────────────────────────────────────────────
ALTER TABLE public.task_tags ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.task_tags FROM anon;
REVOKE ALL ON TABLE public.task_tags FROM authenticated;

-- ─── inbox_items ──────────────────────────────────────────────────────────────
ALTER TABLE public.inbox_items ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.inbox_items FROM anon;
REVOKE ALL ON TABLE public.inbox_items FROM authenticated;

-- ─── goals ────────────────────────────────────────────────────────────────────
ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.goals FROM anon;
REVOKE ALL ON TABLE public.goals FROM authenticated;

-- ─── goal_milestones ──────────────────────────────────────────────────────────
ALTER TABLE public.goal_milestones ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.goal_milestones FROM anon;
REVOKE ALL ON TABLE public.goal_milestones FROM authenticated;

-- ─── habits ───────────────────────────────────────────────────────────────────
ALTER TABLE public.habits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.habits FROM anon;
REVOKE ALL ON TABLE public.habits FROM authenticated;

-- ─── habit_logs ───────────────────────────────────────────────────────────────
ALTER TABLE public.habit_logs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.habit_logs FROM anon;
REVOKE ALL ON TABLE public.habit_logs FROM authenticated;

-- ─── finance_accounts (HIGH — financial data) ─────────────────────────────────
ALTER TABLE public.finance_accounts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.finance_accounts FROM anon;
REVOKE ALL ON TABLE public.finance_accounts FROM authenticated;

-- ─── finance_categories ───────────────────────────────────────────────────────
ALTER TABLE public.finance_categories ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.finance_categories FROM anon;
REVOKE ALL ON TABLE public.finance_categories FROM authenticated;

-- ─── transactions (HIGH — financial data) ────────────────────────────────────
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.transactions FROM anon;
REVOKE ALL ON TABLE public.transactions FROM authenticated;
