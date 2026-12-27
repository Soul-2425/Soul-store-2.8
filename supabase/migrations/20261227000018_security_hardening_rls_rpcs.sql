-- ============================================================================
-- Soul store v2.8 — Migration 018: Security Hardening (RPC Grants, RLS & Coupons)
-- 1. Revoca ejecución pública/cliente en RPCs internas SECURITY DEFINER
-- 2. Endurece políticas RLS en orders, notification_messages y user_profiles
-- 3. Añade RPC atómica consume_coupon_use para evitar race conditions
-- 4. Limpia credenciales en texto plano redundantes cuando ya existe cifrado
-- ============================================================================

-- 1. Defensa en profundidad en debit_user_sb_locked (prohibir costos <= 0)
CREATE OR REPLACE FUNCTION public.debit_user_sb_locked(
  p_uid uuid,
  p_cost integer,
  p_tipo text,
  p_desc text,
  p_meta jsonb DEFAULT '{}'::jsonb
)
RETURNS TABLE (new_sb integer, new_bono integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sb integer;
  v_bono integer;
  v_from_bono integer := 0;
  v_from_sb integer := 0;
  v_saldo_tipo text := 'comprado';
BEGIN
  IF p_cost IS NULL OR p_cost <= 0 THEN
    RAISE EXCEPTION 'El costo en Soul Bits debe ser mayor a cero.';
  END IF;

  SELECT soul_bits, soul_bits_bono
  INTO v_sb, v_bono
  FROM public.user_profiles
  WHERE user_id = p_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Perfil de usuario no encontrado.';
  END IF;

  IF (v_sb + v_bono) < p_cost THEN
    RAISE EXCEPTION 'Saldo insuficiente de Soul Bits.';
  END IF;

  IF v_bono >= p_cost THEN
    v_from_bono := p_cost;
    v_saldo_tipo := 'bono';
  ELSIF v_bono > 0 THEN
    v_from_bono := v_bono;
    v_from_sb := p_cost - v_bono;
    v_saldo_tipo := 'mixto';
  ELSE
    v_from_sb := p_cost;
    v_saldo_tipo := 'comprado';
  END IF;

  v_bono := v_bono - v_from_bono;
  v_sb := v_sb - v_from_sb;

  UPDATE public.user_profiles
  SET soul_bits = v_sb, soul_bits_bono = v_bono
  WHERE user_id = p_uid;

  INSERT INTO public.soul_bits_movimientos (
    user_id, tipo, saldo_tipo, monto_sb, saldo_despues, descripcion, metadata
  )
  VALUES (
    p_uid, p_tipo, v_saldo_tipo, -p_cost, (v_sb + v_bono), p_desc, p_meta
  );

  RETURN QUERY SELECT v_sb, v_bono;
END;
$$;

-- 2. Consumo atómico de cupones (evita condición de carrera en SINGLE_USE / max_uses)
CREATE OR REPLACE FUNCTION public.consume_coupon_use(p_coupon_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated uuid;
BEGIN
  UPDATE public.coupon_codes
  SET current_uses = current_uses + 1
  WHERE id = p_coupon_id
    AND is_active = true
    AND (expires_at IS NULL OR expires_at > now())
    AND (max_uses IS NULL OR current_uses < max_uses)
  RETURNING id INTO v_updated;

  RETURN v_updated IS NOT NULL;
END;
$$;

-- 3. Revocar EXECUTE en funciones internas de servidor y helpers internos del casino
REVOKE ALL ON FUNCTION public.redeem_binance_tx(text, text, text, uuid, double precision, text, text, inet, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.redeem_binance_tx(text, text, text, uuid, double precision, text, text, inet, jsonb) TO service_role;

REVOKE ALL ON FUNCTION public.dispatch_stock_item(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dispatch_stock_item(uuid, text) TO service_role;

REVOKE ALL ON FUNCTION public.debit_wallet_for_order(uuid, numeric, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.debit_wallet_for_order(uuid, numeric, text) TO service_role;

REVOKE ALL ON FUNCTION public.next_order_number() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.next_order_number() TO service_role;

REVOKE ALL ON FUNCTION public.check_rate_limit(text, int, int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_rate_limit(text, int, int) TO service_role;

REVOKE ALL ON FUNCTION public.consume_coupon_use(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_coupon_use(uuid) TO service_role;

REVOKE ALL ON FUNCTION public.debit_user_sb_locked(uuid, integer, text, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.debit_user_sb_locked(uuid, integer, text, text, jsonb) TO service_role;

REVOKE ALL ON FUNCTION public.pick_weighted_prize(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pick_weighted_prize(text) TO service_role;

REVOKE ALL ON FUNCTION public.grant_free_raffle_ticket(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.grant_free_raffle_ticket(uuid, text, text) TO service_role;

REVOKE ALL ON FUNCTION public.assert_casino_available(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.assert_casino_available(uuid) TO service_role;

REVOKE ALL ON FUNCTION public.get_staff_user_ids() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_staff_user_ids() TO service_role;

REVOKE ALL ON FUNCTION public.get_push_subscriptions_for_target(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_push_subscriptions_for_target(uuid) TO service_role;

-- Evitar que futuras funciones queden abiertas a anon por defecto
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon;

-- 4. Endurecer RLS en orders, notification_messages y user_profiles
-- Solo service_role (vía /api/orders/create) o staff pueden insertar órdenes
DROP POLICY IF EXISTS "orders_insert_own" ON public.orders;
CREATE POLICY "orders_insert_staff_only" ON public.orders
  FOR INSERT
  WITH CHECK (public.has_moderator_permission('pedidos'));

DROP POLICY IF EXISTS "orders_update_staff" ON public.orders;

-- Solo service_role o staff de notificaciones pueden insertar notification_messages
DROP POLICY IF EXISTS "notif_msg_insert_auth" ON public.notification_messages;
CREATE POLICY "notif_msg_insert_staff_only" ON public.notification_messages
  FOR INSERT
  WITH CHECK (public.has_moderator_permission('notificaciones'));

-- Impedir auto-escalada de tier_grade, fixed_price_enabled o linked_coupon_id en user_profiles
DROP POLICY IF EXISTS "update_own_display_name" ON public.user_profiles;
CREATE POLICY "update_own_display_name" ON public.user_profiles
  FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid()
    AND base_role = public.get_user_role(auth.uid())
    AND tier_grade = (SELECT up.tier_grade FROM public.user_profiles up WHERE up.user_id = auth.uid())
    AND fixed_price_enabled = (SELECT up.fixed_price_enabled FROM public.user_profiles up WHERE up.user_id = auth.uid())
    AND linked_coupon_id IS NOT DISTINCT FROM (SELECT up.linked_coupon_id FROM public.user_profiles up WHERE up.user_id = auth.uid())
    AND soul_bits = (SELECT up.soul_bits FROM public.user_profiles up WHERE up.user_id = auth.uid())
    AND soul_bits_bono = (SELECT up.soul_bits_bono FROM public.user_profiles up WHERE up.user_id = auth.uid())
    AND racha_dia = (SELECT up.racha_dia FROM public.user_profiles up WHERE up.user_id = auth.uid())
    AND ultimo_checkin IS NOT DISTINCT FROM (SELECT up.ultimo_checkin FROM public.user_profiles up WHERE up.user_id = auth.uid())
  );

-- 5. Limpiar credenciales en texto plano redundantes en órdenes existentes
UPDATE public.orders
SET service_credentials = '{}'::jsonb
WHERE service_credentials_encrypted IS NOT NULL
  AND service_credentials <> '{}'::jsonb;
