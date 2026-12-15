CREATE TABLE public.staff (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.customer_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  gender TEXT CHECK (gender IN ('female', 'male', 'non_binary', 'prefer_not_to_say', 'self_described')),
  email TEXT UNIQUE NOT NULL,
  phone TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID REFERENCES public.customer_accounts(id) ON DELETE SET NULL,
  member_code TEXT UNIQUE NOT NULL,
  wallet_apple_serial TEXT UNIQUE,
  location_opt_in BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX members_account_id_unique ON public.members(account_id) WHERE account_id IS NOT NULL;

CREATE TABLE public.loyalty_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL REFERENCES public.members(id),
  staff_id UUID REFERENCES public.staff(id),
  event_type TEXT NOT NULL CHECK (event_type IN ('purchase', 'redemption', 'adjustment')),
  stamps_delta INTEGER NOT NULL CHECK (stamps_delta <> 0),
  note TEXT,
  idempotency_key TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX loyalty_events_member_created_idx ON public.loyalty_events(member_id, created_at DESC);

CREATE TABLE public.apple_wallet_devices (
  device_library_identifier TEXT NOT NULL,
  push_token TEXT NOT NULL,
  pass_serial UUID NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  pass_type_identifier TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (device_library_identifier, pass_serial)
);

CREATE TABLE public.customer_push_devices (
  member_id UUID NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  device_token TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (member_id, device_token)
);

CREATE TABLE public.promotions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES public.staff(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Only the Next.js server reads these tables, as the table owner. RLS without policies plus the
-- revoked grants keep them closed to Supabase's public API keys even if the Data API is enabled.
ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loyalty_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.apple_wallet_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_push_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promotions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
