CREATE TABLE public.kdg_login_attempts (
  key text PRIMARY KEY,
  fails integer NOT NULL DEFAULT 0,
  window_start timestamptz NOT NULL DEFAULT now(),
  blocked_until timestamptz
);
GRANT ALL ON public.kdg_login_attempts TO service_role;
ALTER TABLE public.kdg_login_attempts ENABLE ROW LEVEL SECURITY;