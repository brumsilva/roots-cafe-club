-- Counts recent attempts per hashed key (account, address or both).
CREATE TABLE public.login_attempts (
  key TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL,
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One pending wallet update per card. It is written in the same transaction as the stamps and
-- always sends the current balance, so several purchases collapse into one update.
CREATE TABLE public.wallet_sync_queue (
  member_id UUID PRIMARY KEY REFERENCES public.members(id) ON DELETE CASCADE,
  version INTEGER NOT NULL DEFAULT 1,
  attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  locked_until TIMESTAMPTZ
);

ALTER TABLE public.login_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallet_sync_queue ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.login_attempts, public.wallet_sync_queue FROM anon, authenticated;
