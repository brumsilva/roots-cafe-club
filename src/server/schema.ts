import { pool } from "@/server/db";

let schemaPromise: Promise<void> | undefined;

export function ensureSchema(): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = pool.query(`
    CREATE TABLE IF NOT EXISTS staff (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS customer_accounts (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      gender TEXT CHECK (gender IN ('female', 'male', 'non_binary', 'prefer_not_to_say', 'self_described')),
      email TEXT UNIQUE NOT NULL,
      phone TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS members (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      member_code TEXT UNIQUE NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      wallet_apple_serial TEXT UNIQUE,
      wallet_google_object_id TEXT UNIQUE,
      location_opt_in BOOLEAN NOT NULL DEFAULT FALSE,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    ALTER TABLE members ADD COLUMN IF NOT EXISTS account_id UUID REFERENCES customer_accounts(id) ON DELETE SET NULL;
    CREATE UNIQUE INDEX IF NOT EXISTS members_account_id_unique ON members(account_id) WHERE account_id IS NOT NULL;
    ALTER TABLE members ADD COLUMN IF NOT EXISTS location_opt_in BOOLEAN NOT NULL DEFAULT FALSE;
    CREATE TABLE IF NOT EXISTS loyalty_events (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      member_id UUID NOT NULL REFERENCES members(id),
      staff_id UUID REFERENCES staff(id),
      event_type TEXT NOT NULL CHECK (event_type IN ('purchase', 'redemption', 'adjustment')),
      stamps_delta INTEGER NOT NULL CHECK (stamps_delta <> 0),
      note TEXT,
      idempotency_key TEXT UNIQUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS apple_wallet_devices (
      device_library_identifier TEXT NOT NULL,
      push_token TEXT NOT NULL,
      pass_serial UUID NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      pass_type_identifier TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (device_library_identifier, pass_serial)
    );
    CREATE TABLE IF NOT EXISTS customer_push_devices (
      member_id UUID NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      device_token TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (member_id, device_token)
    );
    CREATE TABLE IF NOT EXISTS promotions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      starts_at TIMESTAMPTZ,
      ends_at TIMESTAMPTZ,
      active BOOLEAN NOT NULL DEFAULT TRUE,
      created_by UUID REFERENCES staff(id),
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS loyalty_events_member_created_idx ON loyalty_events(member_id, created_at DESC);
    ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.customer_accounts ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.loyalty_events ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.apple_wallet_devices ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.customer_push_devices ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.promotions ENABLE ROW LEVEL SECURITY;
    `).then(() => undefined).catch((error) => {
      schemaPromise = undefined;
      throw error;
    });
  }
  return schemaPromise;
}
