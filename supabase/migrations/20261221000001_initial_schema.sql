-- ============================================================================
-- Soul store v2.8 — Migration 001: Initial Schema (Tables, Indexes & Triggers)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Helper trigger function for updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 0. Configuración Multidivisa P2P con Suiche Manual (Fila Única id = 1)
CREATE TABLE IF NOT EXISTS public.p2p_price_config (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  tasa_ves double precision NOT NULL CHECK (tasa_ves > 0),
  tasa_mxn double precision NOT NULL CHECK (tasa_mxn > 0),
  modo_automatico boolean NOT NULL DEFAULT true,
  ultima_actualizacion timestamptz NOT NULL DEFAULT now()
);

-- 0.B. Verificador Automático Binance Pay (Fila Única id = 1)
CREATE TABLE IF NOT EXISTS public.binance_pay_config (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  is_enabled boolean NOT NULL DEFAULT false,
  pay_id text NOT NULL,
  binance_email text,
  qr_image_key text,
  accepted_currency text NOT NULL DEFAULT 'USDT',
  amount_tolerance_cents double precision NOT NULL DEFAULT 0.01 CHECK (amount_tolerance_cents >= 0),
  ocr_enabled boolean NOT NULL DEFAULT true,
  api_secret_ref text,
  last_tested_at timestamptz
);

-- 0.C. Registro Único Anti-Reuso de Transacciones Binance Pay
CREATE TABLE IF NOT EXISTS public.verified_binance_tx (
  id text PRIMARY KEY, -- binanceTransactionId único
  flow_type text NOT NULL CHECK (flow_type IN ('ORDER_CHECKOUT', 'WALLET_DEPOSIT')),
  order_number text,
  user_id uuid NOT NULL REFERENCES auth.users(id),
  amount_detected double precision NOT NULL CHECK (amount_detected >= 0),
  currency text NOT NULL,
  source_type text NOT NULL CHECK (source_type IN ('MANUAL_ID', 'OCR_SCREENSHOT')),
  client_ip inet,
  status text NOT NULL CHECK (status IN ('REDEEMED', 'REJECTED')),
  raw_metadata jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_verified_binance_user ON public.verified_binance_tx (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_verified_binance_order ON public.verified_binance_tx (order_number);

-- 0.D. Billetera Interna de Saldo de Usuarios
CREATE TABLE IF NOT EXISTS public.wallet_balances (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  balance_usd numeric(12,2) NOT NULL DEFAULT 0 CHECK (balance_usd >= 0),
  last_deposit_tx_id text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 0.E. Ledger Inmutable de Movimientos de Billetera
CREATE TABLE IF NOT EXISTS public.wallet_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tx_type text NOT NULL CHECK (tx_type IN ('DEPOSIT', 'ORDER_PAYMENT', 'REFUND', 'ADMIN_ADJUSTMENT', 'REFERRAL_COMMISSION')),
  amount_usd numeric(12,2) NOT NULL,
  balance_before numeric(12,2) NOT NULL,
  balance_after numeric(12,2) NOT NULL,
  reference_id text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_wallet_tx_user_created ON public.wallet_transactions (user_id, created_at DESC);

-- 1. Branding Global
CREATE TABLE IF NOT EXISTS public.site_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_name text NOT NULL,
  logo_key text,
  favicon_key text,
  hero_title text,
  hero_subtitle text,
  hero_image_key text,
  hero_button_text text,
  hero_button_link text,
  primary_button_bg text,
  primary_button_text text,
  primary_button_hover text,
  secondary_button_bg text,
  secondary_button_text text,
  page_bg_type text DEFAULT 'SOLID' CHECK (page_bg_type IN ('SOLID', 'GRADIENT', 'IMAGE')),
  page_background_color text,
  page_background_gradient text,
  page_background_image_key text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Plantillas de Notificaciones
CREATE TABLE IF NOT EXISTS public.notification_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_key text NOT NULL UNIQUE CHECK (event_key IN (
    'ADMIN_NEW_ORDER', 'CLIENT_ORDER_NEW', 'CLIENT_ORDER_PROCESSING',
    'CLIENT_ORDER_COMPLETED', 'CLIENT_ORDER_REJECTED',
    'SOCIAL_NEW_LIKE', 'SOCIAL_NEW_COMMENT'
  )),
  title text NOT NULL,
  message_template text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Bandeja de Notificaciones
CREATE TABLE IF NOT EXISTS public.notification_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  channel text NOT NULL CHECK (channel IN ('ORDERS', 'SOCIAL', 'SYSTEM')),
  event_key text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  order_number text,
  related_post_id uuid,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_notif_recipient_created ON public.notification_messages (recipient_id, created_at DESC);

-- 4. Etiquetas de Soporte
CREATE TABLE IF NOT EXISTS public.support_tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  label text NOT NULL,
  description text,
  is_auth_entry boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  sort_order int NOT NULL DEFAULT 0
);

-- 5. Tickets de Soporte
CREATE TABLE IF NOT EXISTS public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  user_name text NOT NULL,
  tag_code text NOT NULL,
  tag_label text NOT NULL,
  order_number text,
  status text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED')),
  last_message_preview text,
  unread_by_admin int NOT NULL DEFAULT 0,
  unread_by_user int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_support_tickets_user ON public.support_tickets (user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_support_tickets_status ON public.support_tickets (status, updated_at DESC);

-- 6. Mensajes de Soporte
CREATE TABLE IF NOT EXISTS public.support_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  sender_role text NOT NULL CHECK (sender_role IN ('USER', 'ADMIN', 'MODERATOR')),
  sender_name text NOT NULL,
  body text NOT NULL,
  media_key text,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_support_messages_ticket ON public.support_messages (ticket_id, created_at ASC);

-- 7. Redes Oficiales
CREATE TABLE IF NOT EXISTS public.official_social_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  url text NOT NULL,
  logo_key text NOT NULL,
  sort_order int NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true
);

-- 17. Proveedores API (creada antes de catalog_nodes por FK)
CREATE TABLE IF NOT EXISTS public.api_providers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  base_url text NOT NULL,
  api_key_secret_ref text NOT NULL,
  adapter_code text NOT NULL DEFAULT 'MOCK_SANDBOX',
  is_active boolean NOT NULL DEFAULT true,
  last_synced_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 19. Catálogo Jerárquico Polimórfico
CREATE TABLE IF NOT EXISTS public.catalog_nodes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id uuid REFERENCES public.catalog_nodes(id) ON DELETE CASCADE,
  level_type text NOT NULL CHECK (level_type IN ('CATEGORY', 'SUBCATEGORY', 'PRODUCT', 'SUBPRODUCT', 'INFO_FINAL')),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  image text,
  is_direct_to_info boolean NOT NULL DEFAULT false,
  uses_stock_storage boolean NOT NULL DEFAULT false,
  price numeric(12,4) CHECK (price IS NULL OR price >= 0),
  reseller_price numeric(12,4) CHECK (reseller_price IS NULL OR reseller_price >= 0),
  tier_prices_usd jsonb,
  required_fields jsonb DEFAULT '[]'::jsonb,
  available_regions text[] DEFAULT '{}',
  service_instructions text,
  is_auto_fulfillment boolean NOT NULL DEFAULT false,
  provider_id uuid REFERENCES public.api_providers(id) ON DELETE SET NULL,
  external_provider_sku text,
  seo_title text,
  seo_description text,
  seo_keywords text,
  og_image text,
  after_content text,
  sort_order int NOT NULL DEFAULT 0,
  is_tested_in_sandbox boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_catalog_parent_active ON public.catalog_nodes (parent_id, is_active, sort_order);

-- 8. Stock Digital
CREATE TABLE IF NOT EXISTS public.stock_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  catalog_node_id uuid NOT NULL REFERENCES public.catalog_nodes(id) ON DELETE CASCADE,
  payload_encrypted text NOT NULL,
  status text NOT NULL DEFAULT 'AVAILABLE' CHECK (status IN ('AVAILABLE', 'RESERVED', 'DELIVERED')),
  delivered_order_number text,
  delivered_at timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_stock_node_status ON public.stock_items (catalog_node_id, status);

-- 13. Cupones (creada antes de user_profiles y orders por FK)
CREATE TABLE IF NOT EXISTS public.coupon_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code_hash text NOT NULL UNIQUE,
  code_hint text,
  target_role text NOT NULL CHECK (target_role IN ('CUSTOMER', 'RESELLER')),
  target_grade text NOT NULL CHECK (target_grade IN ('GRADE_4', 'GRADE_3', 'GRADE_2', 'GRADE_1', 'SPECIAL')),
  benefit_type text NOT NULL CHECK (benefit_type IN (
    'SINGLE_USE', 'SINGLE_PURCHASE_DISCOUNT', 'MULTI_PURCHASE_DISCOUNT',
    'TIME_LIMITED', 'FIXED_PRICE_PERMANENT'
  )),
  discount_percent double precision CHECK (discount_percent IS NULL OR (discount_percent >= 0 AND discount_percent <= 100)),
  max_uses int CHECK (max_uses IS NULL OR max_uses > 0),
  current_uses int NOT NULL DEFAULT 0 CHECK (current_uses >= 0),
  expires_at timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 9. Perfil, Rol y Grados
CREATE TABLE IF NOT EXISTS public.user_profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL,
  base_role text NOT NULL DEFAULT 'CUSTOMER' CHECK (base_role IN ('SUPER_ADMIN', 'MODERATOR', 'RESELLER', 'CUSTOMER')),
  tier_grade text NOT NULL DEFAULT 'GRADE_4' CHECK (tier_grade IN ('GRADE_4', 'GRADE_3', 'GRADE_2', 'GRADE_1', 'SPECIAL')),
  linked_coupon_id uuid REFERENCES public.coupon_codes(id) ON DELETE SET NULL,
  fixed_price_enabled boolean NOT NULL DEFAULT false,
  assigned_by_admin_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 10. Precios por Rango
CREATE TABLE IF NOT EXISTS public.tier_price_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  catalog_node_id uuid NOT NULL REFERENCES public.catalog_nodes(id) ON DELETE CASCADE,
  target_role text NOT NULL CHECK (target_role IN ('CUSTOMER', 'RESELLER')),
  target_grade text NOT NULL CHECK (target_grade IN ('GRADE_4', 'GRADE_3', 'GRADE_2', 'GRADE_1', 'SPECIAL')),
  price_usd numeric(12,4) NOT NULL CHECK (price_usd >= 0),
  updated_by_admin_id uuid NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (catalog_node_id, target_role, target_grade)
);

-- 11. Permisos de Moderadores
CREATE TABLE IF NOT EXISTS public.moderator_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  moderator_user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  allowed_modules text[] NOT NULL DEFAULT '{}',
  rules_json jsonb DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  assigned_by_admin_id uuid NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 12. Sandbox / Laboratorio
CREATE TABLE IF NOT EXISTS public.sandbox_test_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  test_type text NOT NULL CHECK (test_type IN ('API_ONLY', 'PAYMENT_VERIFIER_ONLY', 'SYNC_PAYMENT_TO_API')),
  payment_verifier_code text,
  catalog_node_id uuid REFERENCES public.catalog_nodes(id) ON DELETE SET NULL,
  provider_id uuid REFERENCES public.api_providers(id) ON DELETE SET NULL,
  test_input_payload jsonb,
  step1_status text CHECK (step1_status IN ('PENDING', 'PASSED', 'FAILED')),
  step2_status text CHECK (step2_status IN ('PENDING', 'PASSED', 'FAILED', 'SKIPPED')),
  response_log jsonb,
  latency_ms int,
  overall_status text CHECK (overall_status IN ('PASSED', 'FAILED')),
  executed_by_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 14. Contador Atómico Soul-000000
CREATE TABLE IF NOT EXISTS public.order_counters (
  id text PRIMARY KEY,
  current_value bigint NOT NULL DEFAULT 0
);

-- 15. Monedas y Países
CREATE TABLE IF NOT EXISTS public.currencies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL,
  name text NOT NULL,
  symbol text NOT NULL,
  country_name text NOT NULL,
  country_code text NOT NULL,
  flag_emoji text,
  exchange_rate_to_usd double precision NOT NULL CHECK (exchange_rate_to_usd > 0),
  is_default boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  UNIQUE (code, country_code)
);

-- 16. Métodos de Pago
CREATE TABLE IF NOT EXISTS public.payment_methods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  currency_id uuid NOT NULL REFERENCES public.currencies(id) ON DELETE CASCADE,
  name text NOT NULL,
  payment_details jsonb NOT NULL DEFAULT '{}'::jsonb,
  instructions text,
  is_auto_binance boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true
);

-- 18. Productos de Proveedores
CREATE TABLE IF NOT EXISTS public.provider_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES public.api_providers(id) ON DELETE CASCADE,
  external_product_id text NOT NULL,
  name text NOT NULL,
  provider_cost numeric(12,4) NOT NULL CHECK (provider_cost >= 0),
  required_fields jsonb NOT NULL DEFAULT '[]'::jsonb,
  available_regions text[] DEFAULT '{}',
  is_approved_to_catalog boolean NOT NULL DEFAULT false,
  linked_catalog_node_id uuid REFERENCES public.catalog_nodes(id) ON DELETE SET NULL,
  UNIQUE (provider_id, external_product_id)
);

-- 20. Pedidos
CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'NEW_ORDER' CHECK (status IN ('NEW_ORDER', 'PROCESSING', 'COMPLETED', 'REJECTED')),
  customer_name text NOT NULL,
  customer_email text NOT NULL,
  product_name text NOT NULL,
  currency_code text NOT NULL,
  country_code text NOT NULL,
  unit_price_usd numeric(12,4) NOT NULL DEFAULT 0 CHECK (unit_price_usd >= 0),
  exchange_rate_applied double precision NOT NULL DEFAULT 1 CHECK (exchange_rate_applied > 0),
  discount_applied numeric(12,4) NOT NULL DEFAULT 0 CHECK (discount_applied >= 0),
  price numeric(12,4) NOT NULL CHECK (price >= 0),
  coupon_id uuid REFERENCES public.coupon_codes(id) ON DELETE SET NULL,
  catalog_node_id uuid NOT NULL REFERENCES public.catalog_nodes(id),
  payment_method text NOT NULL,
  payment_reference text,
  payment_receipt_key text NOT NULL,
  receipt_sha256 text,
  service_credentials jsonb NOT NULL DEFAULT '{}'::jsonb,
  service_credentials_encrypted text,
  delivered_stock_item_id uuid REFERENCES public.stock_items(id) ON DELETE SET NULL,
  delivered_payload_encrypted text,
  is_auto_verified boolean NOT NULL DEFAULT false,
  is_auto_delivered boolean NOT NULL DEFAULT false,
  api_response_log text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_orders_status_created ON public.orders (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_user_created ON public.orders (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_receipt_sha256 ON public.orders (receipt_sha256) WHERE receipt_sha256 IS NOT NULL;

-- 21. Mini Red Social
CREATE TABLE IF NOT EXISTS public.admin_stories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  admin_name text NOT NULL,
  admin_avatar text,
  media_key text NOT NULL,
  media_type text NOT NULL CHECK (media_type IN ('IMAGE', 'VIDEO')),
  caption text,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_admin_stories_expires ON public.admin_stories (expires_at DESC);

CREATE TABLE IF NOT EXISTS public.social_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE,
  customer_display_name text NOT NULL,
  product_name text NOT NULL,
  product_image text,
  delivery_badge text,
  likes_count int NOT NULL DEFAULT 0 CHECK (likes_count >= 0),
  comments_count int NOT NULL DEFAULT 0 CHECK (comments_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_social_posts_created ON public.social_posts (created_at DESC);

CREATE TABLE IF NOT EXISTS public.post_likes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.social_posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  user_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (post_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.post_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.social_posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  user_name text NOT NULL,
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_post_comments_post ON public.post_comments (post_id, created_at ASC);

-- 22. Auditoría Administrativa + Rate Limit Ligero
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  module text NOT NULL,
  target_id text,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs (created_at DESC);

CREATE TABLE IF NOT EXISTS public.api_rate_limits (
  key text PRIMARY KEY,
  hits int NOT NULL DEFAULT 1,
  window_reset_at timestamptz NOT NULL
);

-- Triggers updated_at
DROP TRIGGER IF EXISTS trg_wallet_balances_updated ON public.wallet_balances;
CREATE TRIGGER trg_wallet_balances_updated BEFORE UPDATE ON public.wallet_balances FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_site_settings_updated ON public.site_settings;
CREATE TRIGGER trg_site_settings_updated BEFORE UPDATE ON public.site_settings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_support_tickets_updated ON public.support_tickets;
CREATE TRIGGER trg_support_tickets_updated BEFORE UPDATE ON public.support_tickets FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_catalog_nodes_updated ON public.catalog_nodes;
CREATE TRIGGER trg_catalog_nodes_updated BEFORE UPDATE ON public.catalog_nodes FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_stock_items_updated ON public.stock_items;
CREATE TRIGGER trg_stock_items_updated BEFORE UPDATE ON public.stock_items FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_user_profiles_updated ON public.user_profiles;
CREATE TRIGGER trg_user_profiles_updated BEFORE UPDATE ON public.user_profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_coupon_codes_updated ON public.coupon_codes;
CREATE TRIGGER trg_coupon_codes_updated BEFORE UPDATE ON public.coupon_codes FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_orders_updated ON public.orders;
CREATE TRIGGER trg_orders_updated BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
