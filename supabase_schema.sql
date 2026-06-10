-- =========================================================================
-- TON Clicker - Supabase Database Schema
-- Run this script in your Supabase SQL Editor to set up the database.
-- =========================================================================

-- Enable UUID extension if not enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Create Users Table
CREATE TABLE IF NOT EXISTS public.users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    telegram_id VARCHAR(255) UNIQUE NOT NULL,
    username VARCHAR(255),
    first_name VARCHAR(255),
    balance NUMERIC(20, 4) DEFAULT 0.0000 NOT NULL,
    passive_income_per_hour NUMERIC(20, 4) DEFAULT 0.0000 NOT NULL,
    click_power NUMERIC(20, 4) DEFAULT 1.0000 NOT NULL,
    last_sync_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    booster_expires_at TIMESTAMPTZ,
    upgrades JSONB DEFAULT '{}'::jsonb NOT NULL,
    flagged_as_cheater BOOLEAN DEFAULT FALSE NOT NULL,
    referred_by_id VARCHAR(255) REFERENCES public.users(telegram_id) ON DELETE SET NULL,
    clicks_count INTEGER DEFAULT 0 NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Index for leaderboard lookup (sorting by balance, ignoring cheaters)
CREATE INDEX IF NOT EXISTS idx_users_leaderboard 
ON public.users (balance DESC) 
WHERE flagged_as_cheater = FALSE;

-- Index for quick telegram ID lookups
CREATE INDEX IF NOT EXISTS idx_users_telegram_id 
ON public.users (telegram_id);


-- 2. Create Ad Views Table (To audit rewarded ad views)
CREATE TABLE IF NOT EXISTS public.ad_views (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    telegram_id VARCHAR(255) NOT NULL REFERENCES public.users(telegram_id) ON DELETE CASCADE,
    type VARCHAR(100) DEFAULT 'rewarded_booster' NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ad_views_telegram_id 
ON public.ad_views (telegram_id);


-- 3. Automatic updated_at trigger for users table
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER trigger_update_users_updated_at
BEFORE UPDATE ON public.users
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();


-- 4. Row Level Security (RLS) Configuration (Optional but recommended)
-- Since the backend reads/writes using SUPABASE_SERVICE_ROLE_KEY, it bypasses RLS policies.
-- However, we configure RLS to deny direct client-side modifications while permitting public reads if needed.
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ad_views ENABLE ROW LEVEL SECURITY;

-- Policy to allow the service role full access (default behavior)
-- You do not need to create explicit policy for service_role access as it bypasses RLS.
-- But if you plan to fetch data via Anon Key for read-only features:
-- CREATE POLICY "Allow anonymous read access to leaderboard" ON public.users
--     FOR SELECT USING (flagged_as_cheater = FALSE);

-- =========================================================================
-- Migration Script (Run this if you already have the users table created)
-- =========================================================================
-- ALTER TABLE public.users ADD COLUMN IF NOT EXISTS referred_by_id VARCHAR(255) REFERENCES public.users(telegram_id) ON DELETE SET NULL;
-- ALTER TABLE public.users ADD COLUMN IF NOT EXISTS clicks_count INTEGER DEFAULT 0 NOT NULL;
