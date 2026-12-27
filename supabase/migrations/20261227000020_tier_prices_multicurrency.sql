-- ============================================================================
-- Soul store v2.8 — Migration 020: Multi-Currency Tier Prices (USD / MXN / VES)
-- Soporta fijación manual o porcentual por moneda y opción de precio fijo local
-- (independiente de la tasa P2P, ideal para MXN o VES estables).
-- ============================================================================

ALTER TABLE public.tier_price_rules
  ADD COLUMN IF NOT EXISTS currency_code text NOT NULL DEFAULT 'USD',
  ADD COLUMN IF NOT EXISTS pricing_mode text NOT NULL DEFAULT 'MANUAL' CHECK (pricing_mode IN ('MANUAL', 'PERCENT')),
  ADD COLUMN IF NOT EXISTS percent_delta double precision,
  ADD COLUMN IF NOT EXISTS is_fixed_local boolean NOT NULL DEFAULT false;

-- Reemplazar UNIQUE (catalog_node_id, target_role, target_grade) por incluir currency_code
ALTER TABLE public.tier_price_rules
  DROP CONSTRAINT IF EXISTS tier_price_rules_catalog_node_id_target_role_target_grade_key;

ALTER TABLE public.tier_price_rules
  ADD CONSTRAINT tier_price_rules_node_role_grade_currency_key
  UNIQUE (catalog_node_id, target_role, target_grade, currency_code);

CREATE INDEX IF NOT EXISTS idx_tier_price_rules_lookup
  ON public.tier_price_rules (catalog_node_id, target_role, target_grade, currency_code);
