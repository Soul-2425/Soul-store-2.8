-- ============================================================================
-- Soul store v2.8 — Migration 002: Atomic RPCs, Auth Helpers & Social Triggers
-- ============================================================================

-- 1. Auth Role Helpers (SECURITY DEFINER to avoid RLS recursion)
CREATE OR REPLACE FUNCTION public.get_user_role(p_uid uuid DEFAULT auth.uid())
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT base_role FROM public.user_profiles WHERE user_id = p_uid),
    'CUSTOMER'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin(p_uid uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_profiles
    WHERE user_id = p_uid AND base_role = 'SUPER_ADMIN'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_staff(p_uid uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_profiles
    WHERE user_id = p_uid AND base_role IN ('SUPER_ADMIN', 'MODERATOR')
  );
$$;

CREATE OR REPLACE FUNCTION public.has_moderator_permission(p_module text, p_uid uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_super_admin(p_uid)
  OR EXISTS (
    SELECT 1
    FROM public.user_profiles up
    JOIN public.moderator_permissions mp ON mp.moderator_user_id = up.user_id
    WHERE up.user_id = p_uid
      AND up.base_role = 'MODERATOR'
      AND mp.is_active = true
      AND p_module = ANY(mp.allowed_modules)
  );
$$;

-- 2. Auto-provision user_profiles & wallet_balances on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name text;
BEGIN
  v_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data->>'display_name'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''),
    split_part(COALESCE(NEW.email, 'usuario'), '@', 1)
  );

  INSERT INTO public.user_profiles (user_id, display_name, base_role, tier_grade)
  VALUES (NEW.id, v_name, 'CUSTOMER', 'GRADE_4')
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.wallet_balances (user_id, balance_usd)
  VALUES (NEW.id, 0)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 3. Generador Atómico de Correlativos Soul-000000
CREATE OR REPLACE FUNCTION public.next_order_number()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_next bigint;
BEGIN
  INSERT INTO public.order_counters (id, current_value)
  VALUES ('orders', 1)
  ON CONFLICT (id)
  DO UPDATE SET current_value = public.order_counters.current_value + 1
  RETURNING current_value INTO v_next;

  RETURN 'Soul-' || lpad(v_next::text, 6, '0');
END;
$$;

-- 4. Despacho Atómico de Stock Digital (FOR UPDATE SKIP LOCKED)
CREATE OR REPLACE FUNCTION public.dispatch_stock_item(
  p_catalog_node_id uuid,
  p_order_number text
)
RETURNS TABLE (
  stock_item_id uuid,
  payload_encrypted text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item public.stock_items%ROWTYPE;
BEGIN
  SELECT *
  INTO v_item
  FROM public.stock_items
  WHERE catalog_node_id = p_catalog_node_id
    AND status = 'AVAILABLE'
  ORDER BY created_at ASC
  FOR UPDATE SKIP LOCKED
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  UPDATE public.stock_items
  SET status = 'DELIVERED',
      delivered_order_number = p_order_number,
      delivered_at = now()
  WHERE id = v_item.id;

  RETURN QUERY SELECT v_item.id, v_item.payload_encrypted;
END;
$$;

-- 5. Validación Idempotente de Binance Pay + Acreditación de Billetera
CREATE OR REPLACE FUNCTION public.redeem_binance_tx(
  p_tx_id text,
  p_flow_type text,
  p_order_number text,
  p_user_id uuid,
  p_amount_detected double precision,
  p_currency text,
  p_source_type text,
  p_client_ip inet,
  p_raw_metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS TABLE (
  redeemed boolean,
  new_balance_usd numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_inserted text;
  v_before numeric(12,2);
  v_after numeric(12,2);
BEGIN
  INSERT INTO public.verified_binance_tx (
    id, flow_type, order_number, user_id, amount_detected,
    currency, source_type, client_ip, status, raw_metadata
  )
  VALUES (
    p_tx_id, p_flow_type, p_order_number, p_user_id, p_amount_detected,
    p_currency, p_source_type, p_client_ip, 'REDEEMED', p_raw_metadata
  )
  ON CONFLICT (id) DO NOTHING
  RETURNING id INTO v_inserted;

  IF v_inserted IS NULL THEN
    RETURN QUERY SELECT false, NULL::numeric;
    RETURN;
  END IF;

  IF p_flow_type = 'WALLET_DEPOSIT' THEN
    INSERT INTO public.wallet_balances (user_id, balance_usd)
    VALUES (p_user_id, 0)
    ON CONFLICT (user_id) DO NOTHING;

    SELECT balance_usd INTO v_before
    FROM public.wallet_balances
    WHERE user_id = p_user_id
    FOR UPDATE;

    v_after := ROUND((v_before + p_amount_detected)::numeric, 2);

    UPDATE public.wallet_balances
    SET balance_usd = v_after,
        last_deposit_tx_id = p_tx_id,
        updated_at = now()
    WHERE user_id = p_user_id;

    INSERT INTO public.wallet_transactions (
      user_id, tx_type, amount_usd, balance_before, balance_after, reference_id, notes
    )
    VALUES (
      p_user_id, 'DEPOSIT', ROUND(p_amount_detected::numeric, 2), v_before, v_after,
      p_tx_id, 'Depósito automático verificado vía Binance Pay'
    );

    RETURN QUERY SELECT true, v_after;
    RETURN;
  END IF;

  RETURN QUERY SELECT true, NULL::numeric;
END;
$$;

-- 6. Débito Atómico de Billetera Interna para Compra
CREATE OR REPLACE FUNCTION public.debit_wallet_for_order(
  p_user_id uuid,
  p_amount_usd numeric,
  p_order_number text
)
RETURNS TABLE (
  success boolean,
  new_balance_usd numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_before numeric(12,2);
  v_after numeric(12,2);
BEGIN
  SELECT balance_usd INTO v_before
  FROM public.wallet_balances
  WHERE user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND OR v_before < p_amount_usd THEN
    RETURN QUERY SELECT false, COALESCE(v_before, 0::numeric);
    RETURN;
  END IF;

  v_after := ROUND((v_before - p_amount_usd)::numeric, 2);

  UPDATE public.wallet_balances
  SET balance_usd = v_after,
      updated_at = now()
  WHERE user_id = p_user_id;

  INSERT INTO public.wallet_transactions (
    user_id, tx_type, amount_usd, balance_before, balance_after, reference_id, notes
  )
  VALUES (
    p_user_id, 'ORDER_PAYMENT', -ROUND(p_amount_usd::numeric, 2), v_before, v_after,
    p_order_number, 'Pago con billetera interna'
  );

  RETURN QUERY SELECT true, v_after;
END;
$$;

-- 7. Rate Limit Atómico en PostgreSQL (sin Redis requerido)
CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_key text,
  p_max_hits int,
  p_window_seconds int
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_hits int;
  v_now timestamptz := now();
BEGIN
  INSERT INTO public.api_rate_limits (key, hits, window_reset_at)
  VALUES (p_key, 1, v_now + make_interval(secs => p_window_seconds))
  ON CONFLICT (key) DO UPDATE
  SET hits = CASE
        WHEN public.api_rate_limits.window_reset_at <= v_now THEN 1
        ELSE public.api_rate_limits.hits + 1
      END,
      window_reset_at = CASE
        WHEN public.api_rate_limits.window_reset_at <= v_now
          THEN v_now + make_interval(secs => p_window_seconds)
        ELSE public.api_rate_limits.window_reset_at
      END
  RETURNING hits INTO v_hits;

  RETURN v_hits <= p_max_hits;
END;
$$;

-- 8. Contadores automáticos en social_posts (likes & comments)
CREATE OR REPLACE FUNCTION public.sync_post_likes_count()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.social_posts SET likes_count = likes_count + 1 WHERE id = NEW.post_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.social_posts SET likes_count = GREATEST(0, likes_count - 1) WHERE id = OLD.post_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_post_likes_count ON public.post_likes;
CREATE TRIGGER trg_post_likes_count
  AFTER INSERT OR DELETE ON public.post_likes
  FOR EACH ROW EXECUTE FUNCTION public.sync_post_likes_count();

CREATE OR REPLACE FUNCTION public.sync_post_comments_count()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.social_posts SET comments_count = comments_count + 1 WHERE id = NEW.post_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.social_posts SET comments_count = GREATEST(0, comments_count - 1) WHERE id = OLD.post_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_post_comments_count ON public.post_comments;
CREATE TRIGGER trg_post_comments_count
  AFTER INSERT OR DELETE ON public.post_comments
  FOR EACH ROW EXECUTE FUNCTION public.sync_post_comments_count();
