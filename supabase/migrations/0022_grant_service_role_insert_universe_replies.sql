-- The reply API writes through the server-only service role.
-- RLS is bypassed by service_role, but it still needs an explicit table grant.
-- Keep owner reads/deletes controlled by the existing authenticated policies.
GRANT INSERT ON TABLE public.universe_replies TO service_role;
