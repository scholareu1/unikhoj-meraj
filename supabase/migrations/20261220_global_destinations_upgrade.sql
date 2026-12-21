-- ============================================================================
-- UniKhoj Non-Destructive Global Destinations & Country-Isolated Architecture
-- Safe to run multiple times on existing production Supabase databases.
-- Preserves 100% of existing Indian university rows (750+ records).
-- Canonical ISO-2 code convention: United Kingdom = 'GB' (alias 'UK' handled in app).
-- ============================================================================

-- 1. Non-destructively extend public.universities with country-isolated columns
ALTER TABLE public.universities
  ADD COLUMN IF NOT EXISTS country_code TEXT,
  ADD COLUMN IF NOT EXISTS country_name TEXT,
  ADD COLUMN IF NOT EXISTS ranking_type TEXT,
  ADD COLUMN IF NOT EXISTS ranking_value TEXT,
  ADD COLUMN IF NOT EXISTS currency TEXT,
  ADD COLUMN IF NOT EXISTS yearly_fee_min NUMERIC,
  ADD COLUMN IF NOT EXISTS yearly_fee_max NUMERIC,
  ADD COLUMN IF NOT EXISTS yearly_fee_display TEXT,
  ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'published',
  ADD COLUMN IF NOT EXISTS is_featured BOOLEAN DEFAULT false;

-- 2. Safely backfill existing Indian university rows without overwriting existing values
UPDATE public.universities
SET
  country_code = COALESCE(NULLIF(TRIM(country_code), ''), 'IN'),
  country_name = COALESCE(NULLIF(TRIM(country_name), ''), NULLIF(TRIM(country), ''), 'India'),
  ranking_type = COALESCE(NULLIF(TRIM(ranking_type), ''), 'NIRF'),
  ranking_value = COALESCE(NULLIF(TRIM(ranking_value), ''), NULLIF(TRIM(ranking::TEXT), '')),
  currency = COALESCE(NULLIF(TRIM(currency), ''), 'INR'),
  status = COALESCE(NULLIF(TRIM(status), ''), 'published'),
  is_featured = COALESCE(is_featured, false)
WHERE
  country_code IS NULL
  OR TRIM(country_code) = ''
  OR country_name IS NULL
  OR TRIM(country_name) = ''
  OR ranking_type IS NULL
  OR currency IS NULL
  OR status IS NULL
  OR is_featured IS NULL;

-- Set defaults for future inserts
ALTER TABLE public.universities
  ALTER COLUMN country_code SET DEFAULT 'IN',
  ALTER COLUMN country_name SET DEFAULT 'India',
  ALTER COLUMN ranking_type SET DEFAULT 'NIRF',
  ALTER COLUMN currency SET DEFAULT 'INR',
  ALTER COLUMN status SET DEFAULT 'published',
  ALTER COLUMN is_featured SET DEFAULT false;

-- Enforce non-null constraints cleanly after backfill
ALTER TABLE public.universities
  ALTER COLUMN country_code SET NOT NULL,
  ALTER COLUMN country_name SET NOT NULL,
  ALTER COLUMN status SET NOT NULL;

-- Ensure status enum-like check constraint (idempotent)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'universities_status_check'
      AND conrelid = 'public.universities'::regclass
  ) THEN
    ALTER TABLE public.universities
      ADD CONSTRAINT universities_status_check
      CHECK (status IN ('published', 'draft', 'archived'));
  END IF;
END $$;

-- 3. Performance indexes for country-isolated queries & public catalog filtering
CREATE INDEX IF NOT EXISTS idx_universities_country_code
  ON public.universities (country_code);

CREATE INDEX IF NOT EXISTS idx_universities_country_status
  ON public.universities (country_code, status);

CREATE INDEX IF NOT EXISTS idx_universities_country_featured
  ON public.universities (country_code, is_featured)
  WHERE status = 'published';

-- 4. Create public.countries config table (India + 16 International Study Destinations)
CREATE TABLE IF NOT EXISTS public.countries (
  code TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  full_name TEXT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  ranking_type TEXT NOT NULL DEFAULT 'QS',
  intake_text TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'coming_soon', 'hidden')),
  display_order INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed/upsert all 17 countries (India + 16 active international destinations)
INSERT INTO public.countries (code, slug, name, full_name, currency, ranking_type, intake_text, status, display_order)
VALUES
  ('IN', 'india', 'India', 'India', 'INR', 'NIRF', '2027-2028 Intake Open', 'active', 0),
  ('US', 'usa', 'USA', 'United States', 'USD', 'QS', 'Fall & Spring Intakes', 'active', 1),
  ('GB', 'uk', 'UK', 'United Kingdom', 'USD', 'QS', 'Sep & Jan Intakes', 'active', 2),
  ('CA', 'canada', 'Canada', 'Canada', 'USD', 'QS', 'Fall & Winter Intakes', 'active', 3),
  ('AU', 'australia', 'Australia', 'Australia', 'USD', 'QS', 'Feb & Jul Intakes', 'active', 4),
  ('DE', 'germany', 'Germany', 'Germany', 'USD', 'QS', 'Winter & Summer', 'active', 5),
  ('SG', 'singapore', 'Singapore', 'Singapore', 'USD', 'QS', 'Aug & Jan Intakes', 'active', 6),
  ('IE', 'ireland', 'Ireland', 'Ireland', 'USD', 'QS', 'Sep & Jan Intakes', 'active', 7),
  ('NZ', 'new-zealand', 'New Zealand', 'New Zealand', 'USD', 'QS', 'Feb & Jul Intakes', 'active', 8),
  ('NL', 'netherlands', 'Netherlands', 'Netherlands', 'USD', 'QS', 'Sep & Feb Intakes', 'active', 9),
  ('FR', 'france', 'France', 'France', 'USD', 'QS', 'Sep & Spring Intakes', 'active', 10),
  ('JP', 'japan', 'Japan', 'Japan', 'USD', 'QS', 'Apr & Oct Intakes', 'active', 11),
  ('KR', 'south-korea', 'South Korea', 'South Korea', 'USD', 'QS', 'Mar & Sep Intakes', 'active', 12),
  ('CN', 'china', 'China', 'China', 'USD', 'QS', 'Sep & Mar Intakes', 'active', 13),
  ('IT', 'italy', 'Italy', 'Italy', 'USD', 'QS', 'Sep & Feb Intakes', 'active', 14),
  ('FI', 'finland', 'Finland', 'Finland', 'USD', 'QS', 'Aug & Jan Intakes', 'active', 15),
  ('AE', 'uae', 'UAE', 'United Arab Emirates', 'USD', 'QS', 'Sep, Jan & May', 'active', 16)
ON CONFLICT (code) DO UPDATE SET
  slug = EXCLUDED.slug,
  name = EXCLUDED.name,
  full_name = EXCLUDED.full_name,
  currency = EXCLUDED.currency,
  ranking_type = EXCLUDED.ranking_type,
  intake_text = EXCLUDED.intake_text,
  status = EXCLUDED.status,
  display_order = EXCLUDED.display_order,
  updated_at = NOW();

-- 5. Non-destructively ensure country tracking columns exist on application tables
ALTER TABLE IF EXISTS public.online_admission_applications
  ADD COLUMN IF NOT EXISTS country_code TEXT,
  ADD COLUMN IF NOT EXISTS country_name TEXT,
  ADD COLUMN IF NOT EXISTS university_id TEXT;

ALTER TABLE IF EXISTS public.admission_inquiries
  ADD COLUMN IF NOT EXISTS country_code TEXT,
  ADD COLUMN IF NOT EXISTS country_name TEXT,
  ADD COLUMN IF NOT EXISTS university_id TEXT;

-- 6. Row Level Security (RLS) for public.universities and public.countries
ALTER TABLE public.universities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.countries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read published universities" ON public.universities;
CREATE POLICY "Public read published universities"
  ON public.universities
  FOR SELECT
  USING (status = 'published' OR public.is_admin_or_service_role());

DROP POLICY IF EXISTS "Admin full write universities" ON public.universities;
CREATE POLICY "Admin full write universities"
  ON public.universities
  FOR ALL
  USING (public.is_admin_or_service_role())
  WITH CHECK (public.is_admin_or_service_role());

DROP POLICY IF EXISTS "Public read active countries" ON public.countries;
CREATE POLICY "Public read active countries"
  ON public.countries
  FOR SELECT
  USING (status = 'active' OR public.is_admin_or_service_role());

DROP POLICY IF EXISTS "Admin full write countries" ON public.countries;
CREATE POLICY "Admin full write countries"
  ON public.countries
  FOR ALL
  USING (public.is_admin_or_service_role())
  WITH CHECK (public.is_admin_or_service_role());
