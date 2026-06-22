-- Security: enable RLS on _prisma_migrations to prevent PostgREST exposure.
-- This table is Prisma-internal metadata and must never be accessible
-- via the Supabase REST API by anon or authenticated roles.

ALTER TABLE public._prisma_migrations ENABLE ROW LEVEL SECURITY;

-- No policies are added intentionally: deny-all is the correct behavior.
-- The service_role (used by the backend) bypasses RLS automatically.

REVOKE ALL ON TABLE public._prisma_migrations FROM anon;
REVOKE ALL ON TABLE public._prisma_migrations FROM authenticated;
