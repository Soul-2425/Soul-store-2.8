-- ============================================================================
-- Soul store v2.8 — Migration 011: Direct Recharges for Soul Bits & Soul Coins
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.virtual_currency_recharges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.user_profiles(user_id) ON DELETE CASCADE,
  user_name TEXT NOT NULL,
  target_currency TEXT NOT NULL CHECK (target_currency IN ('soul_bits', 'soul_coins')),
  amount_usd NUMERIC(12,2) NOT NULL CHECK (amount_usd >= 0.10),
  paid_currency_code TEXT NOT NULL,
  exchange_rate_applied DOUBLE PRECISION NOT NULL DEFAULT 1,
  paid_local_amount NUMERIC(12,2) NOT NULL CHECK (paid_local_amount > 0),
  payment_method TEXT NOT NULL,
  payment_reference TEXT,
  payment_receipt_key TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  reviewed_by UUID REFERENCES public.user_profiles(user_id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_vc_recharges_status ON public.virtual_currency_recharges (status, created_at DESC);

ALTER TABLE public.virtual_currency_recharges ENABLE ROW LEVEL SECURITY;

CREATE POLICY "read_own_or_staff_vc_recharges" ON public.virtual_currency_recharges
  FOR SELECT USING (user_id = auth.uid() OR public.is_staff());

CREATE POLICY "insert_own_vc_recharges" ON public.virtual_currency_recharges
  FOR INSERT WITH CHECK (user_id = auth.uid() AND status = 'PENDING');

CREATE POLICY "admin_update_vc_recharges" ON public.virtual_currency_recharges
  FOR UPDATE USING (public.is_super_admin());

GRANT SELECT, INSERT, UPDATE ON public.virtual_currency_recharges TO authenticated;
GRANT ALL ON public.virtual_currency_recharges TO service_role;

-- RPC Atómica para aprobar y acreditar Soul Bits o Soul Coins
CREATE OR REPLACE FUNCTION public.aprobar_recarga_moneda_virtual(p_recharge_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin uuid := auth.uid();
  v_rec public.virtual_currency_recharges%ROWTYPE;
  v_res jsonb;
BEGIN
  IF NOT public.is_super_admin(v_admin) THEN
    RAISE EXCEPTION 'Solo SUPER_ADMIN puede aprobar recargas.';
  END IF;

  SELECT * INTO v_rec
  FROM public.virtual_currency_recharges
  WHERE id = p_recharge_id
  FOR UPDATE;

  IF NOT FOUND OR v_rec.status <> 'PENDING' THEN
    RAISE EXCEPTION 'La solicitud no existe o ya fue procesada.';
  END IF;

  v_res := public.admin_ajustar_moneda_virtual(
    v_rec.user_id,
    v_rec.target_currency,
    'comprado',
    v_rec.amount_usd,
    'Recarga directa aprobada (' || v_rec.payment_method || ' · ' || v_rec.paid_local_amount || ' ' || v_rec.paid_currency_code || ')'
  );

  UPDATE public.virtual_currency_recharges
  SET status = 'APPROVED', reviewed_by = v_admin
  WHERE id = p_recharge_id;

  RETURN jsonb_build_object('ok', true, 'result', v_res);
END;
$$;

GRANT EXECUTE ON FUNCTION public.aprobar_recarga_moneda_virtual(uuid) TO authenticated, service_role;

