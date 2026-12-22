-- ============================================================================
-- Soul store v2.8 — Migration 005: Extended Registration Fields in user_profiles
-- ============================================================================

ALTER TABLE public.user_profiles
  ADD COLUMN IF NOT EXISTS whatsapp text,
  ADD COLUMN IF NOT EXISTS nickname text,
  ADD COLUMN IF NOT EXISTS country_code text,
  ADD COLUMN IF NOT EXISTS age int CHECK (age IS NULL OR (age >= 13 AND age <= 120));

-- Update signup trigger to persist whatsapp, nickname, country_code, age
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name text;
  v_whatsapp text;
  v_nickname text;
  v_country text;
  v_age int;
BEGIN
  v_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data->>'display_name'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''),
    split_part(COALESCE(NEW.email, 'usuario'), '@', 1)
  );
  v_whatsapp := NULLIF(TRIM(NEW.raw_user_meta_data->>'whatsapp'), '');
  v_nickname := NULLIF(TRIM(NEW.raw_user_meta_data->>'nickname'), '');
  v_country := NULLIF(UPPER(TRIM(NEW.raw_user_meta_data->>'country_code')), '');

  BEGIN
    v_age := NULLIF(TRIM(NEW.raw_user_meta_data->>'age'), '')::int;
    IF v_age IS NOT NULL AND (v_age < 13 OR v_age > 120) THEN
      v_age := NULL;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    v_age := NULL;
  END;

  INSERT INTO public.user_profiles (
    user_id, display_name, whatsapp, nickname, country_code, age, base_role, tier_grade
  )
  VALUES (
    NEW.id, v_name, v_whatsapp, v_nickname, v_country, v_age, 'CUSTOMER', 'GRADE_4'
  )
  ON CONFLICT (user_id) DO UPDATE SET
    display_name = EXCLUDED.display_name,
    whatsapp = COALESCE(EXCLUDED.whatsapp, public.user_profiles.whatsapp),
    nickname = COALESCE(EXCLUDED.nickname, public.user_profiles.nickname),
    country_code = COALESCE(EXCLUDED.country_code, public.user_profiles.country_code),
    age = COALESCE(EXCLUDED.age, public.user_profiles.age);

  INSERT INTO public.wallet_balances (user_id, balance_usd)
  VALUES (NEW.id, 0)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;
