-- Three stamp cards share one member code: coffee, açaí bowls and sandwiches.
-- Each balance is the sum of that program's events, so the ledger stays the only source of truth.
CREATE TABLE public.loyalty_programs (
  id TEXT PRIMARY KEY CHECK (id ~ '^[a-z][a-z0-9_]{1,30}$'),
  name TEXT NOT NULL,
  item_name TEXT NOT NULL,
  stamps_required INTEGER NOT NULL CHECK (stamps_required BETWEEN 1 AND 50),
  reward TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.loyalty_programs (id, name, item_name, stamps_required, reward, position) VALUES
  ('coffee', 'Coffee', 'coffee', 10, '1 regular coffee, free', 1),
  ('bowl', 'Bowls', 'açaí bowl', 7, '1 small açaí, free', 2),
  ('sandwich', 'Sandwiches', 'sandwich', 6, '1 small açaí, free', 3);

-- Every stamp recorded before this migration was a coffee.
ALTER TABLE public.loyalty_events ADD COLUMN program_id TEXT REFERENCES public.loyalty_programs(id);
UPDATE public.loyalty_events SET program_id = 'coffee' WHERE program_id IS NULL;
ALTER TABLE public.loyalty_events ALTER COLUMN program_id SET NOT NULL;
CREATE INDEX loyalty_events_member_program_idx ON public.loyalty_events(member_id, program_id);
CREATE INDEX loyalty_events_created_idx ON public.loyalty_events(created_at DESC);

-- Roles are checked by every staff route, not only hidden in the screens.
-- Accounts that already exist keep full access; new ones start as baristas.
ALTER TABLE public.staff ADD COLUMN role TEXT NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'manager', 'barista'));
ALTER TABLE public.staff ALTER COLUMN role SET DEFAULT 'barista';
ALTER TABLE public.staff ADD COLUMN name TEXT;

-- News and offers is its own choice, separate from the card and off by default.
ALTER TABLE public.members ADD COLUMN marketing_opt_in BOOLEAN NOT NULL DEFAULT FALSE;

-- A deleted account leaves an anonymous, closed card: its code is replaced so the old QR and the
-- Wallet pass stop working, and the ledger rows stay only as unnamed totals.
ALTER TABLE public.members ADD COLUMN closed_at TIMESTAMPTZ;

ALTER TABLE public.loyalty_programs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.loyalty_programs FROM anon, authenticated;
