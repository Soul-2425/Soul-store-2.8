-- ============================================================================
-- Soul store v2.8 — Migration 009: Atomic Casino & Virtual Currencies RPCs
-- Cero lógica de azar o saldo en el frontend — todo con FOR UPDATE en servidor
-- ============================================================================

-- Helper: Verificar si Casino Soul está público (o si el usuario es SUPER_ADMIN)
CREATE OR REPLACE FUNCTION public.assert_casino_available(p_uid uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_publico integer;
BEGIN
  IF p_uid IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión para participar en Casino Soul.';
  END IF;

  SELECT COALESCE(valor_entero, 0) INTO v_publico
  FROM public.config_economia
  WHERE clave = 'casino_publico';

  IF COALESCE(v_publico, 0) <> 1 AND NOT public.is_super_admin(p_uid) THEN
    RAISE EXCEPTION 'Casino Soul no está disponible al público en este momento.';
  END IF;
END;
$$;

-- Helper: Enmascarar nombre público (ej. Carlos -> Car***os)
CREATE OR REPLACE FUNCTION public.mask_public_name(p_name text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_clean text := TRIM(COALESCE(p_name, 'Usuario'));
  v_len int := length(v_clean);
BEGIN
  IF v_len <= 3 THEN
    RETURN left(v_clean, 1) || '***';
  ELSIF v_len <= 6 THEN
    RETURN left(v_clean, 2) || '***' || right(v_clean, 1);
  ELSE
    RETURN left(v_clean, 3) || '***' || right(v_clean, 2);
  END IF;
END;
$$;

-- Helper interno: Descontar SB (usa primero bono, luego comprado) con fila ya bloqueada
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

-- Helper interno: Seleccionar premio ponderado por juego (devuelve escalares)
CREATE OR REPLACE FUNCTION public.pick_weighted_prize(p_juego text)
RETURNS TABLE (prize_index integer, prize_id integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total_weight integer;
  v_roll numeric;
  v_acc integer := 0;
  v_idx integer := 0;
  v_rec public.casino_premios%ROWTYPE;
BEGIN
  SELECT SUM(peso) INTO v_total_weight
  FROM public.casino_premios
  WHERE juego = p_juego AND activo = true;

  IF v_total_weight IS NULL OR v_total_weight <= 0 THEN
    RAISE EXCEPTION 'No hay premios activos configurados para %.', p_juego;
  END IF;

  v_roll := random() * v_total_weight;

  FOR v_rec IN
    SELECT * FROM public.casino_premios
    WHERE juego = p_juego AND activo = true
    ORDER BY sort_order ASC, id ASC
  LOOP
    v_acc := v_acc + v_rec.peso;
    IF v_roll < v_acc THEN
      RETURN QUERY SELECT v_idx, v_rec.id;
      RETURN;
    END IF;
    v_idx := v_idx + 1;
  END LOOP;

  SELECT * INTO v_rec
  FROM public.casino_premios
  WHERE juego = p_juego AND activo = true
  ORDER BY sort_order DESC, id DESC
  LIMIT 1;

  RETURN QUERY SELECT GREATEST(0, v_idx - 1), v_rec.id;
END;
$$;

-- Helper interno: Asignar un boleto gratis de rifa activa (si existe)
CREATE OR REPLACE FUNCTION public.grant_free_raffle_ticket(
  p_uid uuid,
  p_rifa_tipo text,
  p_origen text
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rifa_id uuid;
  v_next_num integer;
BEGIN
  SELECT id INTO v_rifa_id
  FROM public.rifas
  WHERE tipo = COALESCE(p_rifa_tipo, 'diaria')
    AND estado = 'activa'
    AND fecha_cierre > now()
  ORDER BY fecha_cierre ASC
  LIMIT 1;

  IF v_rifa_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(MAX(numero_boleto), 0) + 1 INTO v_next_num
  FROM public.rifa_boletos
  WHERE rifa_id = v_rifa_id;

  INSERT INTO public.rifa_boletos (rifa_id, user_id, numero_boleto, origen, costo_pagado_sb)
  VALUES (v_rifa_id, p_uid, v_next_num, p_origen, 0)
  ON CONFLICT (rifa_id, numero_boleto) DO NOTHING;

  RETURN v_next_num;
END;
$$;

-- 1. RPC: Girar Ruleta Soul Store
CREATE OR REPLACE FUNCTION public.girar_ruleta()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_cost integer;
  v_sb integer;
  v_bono integer;
  v_idx integer;
  v_prize_id integer;
  v_prize public.casino_premios%ROWTYPE;
  v_ticket_num integer := NULL;
  v_doble_id uuid := NULL;
  v_max_doble integer := 3;
BEGIN
  PERFORM public.assert_casino_available(v_uid);

  SELECT COALESCE(valor_entero, 25) INTO v_cost
  FROM public.config_economia WHERE clave = 'costo_giro_ruleta';

  SELECT COALESCE(valor_entero, 3) INTO v_max_doble
  FROM public.config_economia WHERE clave = 'doble_o_nada_max_intentos';

  SELECT new_sb, new_bono INTO v_sb, v_bono
  FROM public.debit_user_sb_locked(v_uid, v_cost, 'ruleta_gasto', 'Giro en Ruleta Soul Store');

  SELECT prize_index, prize_id INTO v_idx, v_prize_id
  FROM public.pick_weighted_prize('ruleta');
  SELECT * INTO v_prize FROM public.casino_premios WHERE id = v_prize_id;

  IF v_prize.tipo = 'sb' AND v_prize.valor_sb > 0 THEN
    v_sb := v_sb + v_prize.valor_sb;
    UPDATE public.user_profiles SET soul_bits = v_sb WHERE user_id = v_uid;
    INSERT INTO public.soul_bits_movimientos (user_id, tipo, saldo_tipo, monto_sb, saldo_despues, descripcion, metadata)
    VALUES (v_uid, 'ruleta_premio', 'comprado', v_prize.valor_sb, (v_sb + v_bono), 'Premio Ruleta: ' || v_prize.nombre, jsonb_build_object('premio_id', v_prize.id));

    INSERT INTO public.casino_sesiones_doble (user_id, monto_en_juego_sb, max_intentos)
    VALUES (v_uid, v_prize.valor_sb, v_max_doble)
    RETURNING id INTO v_doble_id;

  ELSIF v_prize.tipo = 'sb_bono' AND v_prize.valor_sb > 0 THEN
    v_bono := v_bono + v_prize.valor_sb;
    UPDATE public.user_profiles SET soul_bits_bono = v_bono WHERE user_id = v_uid;
    INSERT INTO public.soul_bits_movimientos (user_id, tipo, saldo_tipo, monto_sb, saldo_despues, descripcion, metadata)
    VALUES (v_uid, 'ruleta_premio', 'bono', v_prize.valor_sb, (v_sb + v_bono), 'Premio Bono Ruleta: ' || v_prize.nombre, jsonb_build_object('premio_id', v_prize.id));

  ELSIF v_prize.tipo = 'boleto_rifa' THEN
    v_ticket_num := public.grant_free_raffle_ticket(v_uid, v_prize.rifa_tipo_ref, 'ruleta');
  END IF;

  RETURN jsonb_build_object(
    'premio_index', v_idx,
    'premio', to_jsonb(v_prize),
    'boleto_asignado', v_ticket_num,
    'nuevo_saldo_sb', v_sb,
    'nuevo_saldo_bono', v_bono,
    'nuevo_saldo_total', (v_sb + v_bono),
    'sesion_doble_id', v_doble_id
  );
END;
$$;

-- 2. RPC: Raspadito Digital
CREATE OR REPLACE FUNCTION public.jugar_raspadito()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_cost integer;
  v_sb integer;
  v_bono integer;
  v_idx integer;
  v_prize_id integer;
  v_prize public.casino_premios%ROWTYPE;
BEGIN
  PERFORM public.assert_casino_available(v_uid);

  SELECT COALESCE(valor_entero, 20) INTO v_cost
  FROM public.config_economia WHERE clave = 'costo_raspadito';

  SELECT new_sb, new_bono INTO v_sb, v_bono
  FROM public.debit_user_sb_locked(v_uid, v_cost, 'raspadito_gasto', 'Tarjeta Raspadito Digital');

  SELECT prize_index, prize_id INTO v_idx, v_prize_id
  FROM public.pick_weighted_prize('raspadito');
  SELECT * INTO v_prize FROM public.casino_premios WHERE id = v_prize_id;

  IF v_prize.tipo = 'sb' AND v_prize.valor_sb > 0 THEN
    v_sb := v_sb + v_prize.valor_sb;
    UPDATE public.user_profiles SET soul_bits = v_sb WHERE user_id = v_uid;
    INSERT INTO public.soul_bits_movimientos (user_id, tipo, saldo_tipo, monto_sb, saldo_despues, descripcion, metadata)
    VALUES (v_uid, 'raspadito_premio', 'comprado', v_prize.valor_sb, (v_sb + v_bono), 'Premio Raspadito: ' || v_prize.nombre, jsonb_build_object('premio_id', v_prize.id));
  ELSIF v_prize.tipo = 'sb_bono' AND v_prize.valor_sb > 0 THEN
    v_bono := v_bono + v_prize.valor_sb;
    UPDATE public.user_profiles SET soul_bits_bono = v_bono WHERE user_id = v_uid;
    INSERT INTO public.soul_bits_movimientos (user_id, tipo, saldo_tipo, monto_sb, saldo_despues, descripcion, metadata)
    VALUES (v_uid, 'raspadito_premio', 'bono', v_prize.valor_sb, (v_sb + v_bono), 'Premio Bono Raspadito: ' || v_prize.nombre, jsonb_build_object('premio_id', v_prize.id));
  END IF;

  RETURN jsonb_build_object(
    'premio', to_jsonb(v_prize),
    'gano', (v_prize.tipo <> 'nada'),
    'nuevo_saldo_sb', v_sb,
    'nuevo_saldo_bono', v_bono,
    'nuevo_saldo_total', (v_sb + v_bono)
  );
END;
$$;

-- 3. RPC: Cajas Misteriosas (bronce, plata, oro)
CREATE OR REPLACE FUNCTION public.abrir_caja_misteriosa(p_nivel text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_juego text := 'caja_' || lower(p_nivel);
  v_clave text := 'costo_caja_' || lower(p_nivel);
  v_cost integer;
  v_sb integer;
  v_bono integer;
  v_idx integer;
  v_prize_id integer;
  v_prize public.casino_premios%ROWTYPE;
  v_ticket_num integer := NULL;
BEGIN
  PERFORM public.assert_casino_available(v_uid);

  IF v_juego NOT IN ('caja_bronce', 'caja_plata', 'caja_oro') THEN
    RAISE EXCEPTION 'Nivel de caja inválido.';
  END IF;

  SELECT COALESCE(valor_entero, 50) INTO v_cost
  FROM public.config_economia WHERE clave = v_clave;

  SELECT new_sb, new_bono INTO v_sb, v_bono
  FROM public.debit_user_sb_locked(v_uid, v_cost, 'caja_gasto', 'Apertura ' || v_juego);

  SELECT prize_index, prize_id INTO v_idx, v_prize_id
  FROM public.pick_weighted_prize(v_juego);
  SELECT * INTO v_prize FROM public.casino_premios WHERE id = v_prize_id;

  IF v_prize.tipo = 'sb' AND v_prize.valor_sb > 0 THEN
    v_sb := v_sb + v_prize.valor_sb;
    UPDATE public.user_profiles SET soul_bits = v_sb WHERE user_id = v_uid;
    INSERT INTO public.soul_bits_movimientos (user_id, tipo, saldo_tipo, monto_sb, saldo_despues, descripcion, metadata)
    VALUES (v_uid, 'caja_premio', 'comprado', v_prize.valor_sb, (v_sb + v_bono), 'Premio ' || v_juego || ': ' || v_prize.nombre, jsonb_build_object('premio_id', v_prize.id));
  ELSIF v_prize.tipo = 'sb_bono' AND v_prize.valor_sb > 0 THEN
    v_bono := v_bono + v_prize.valor_sb;
    UPDATE public.user_profiles SET soul_bits_bono = v_bono WHERE user_id = v_uid;
    INSERT INTO public.soul_bits_movimientos (user_id, tipo, saldo_tipo, monto_sb, saldo_despues, descripcion, metadata)
    VALUES (v_uid, 'caja_premio', 'bono', v_prize.valor_sb, (v_sb + v_bono), 'Premio Bono ' || v_juego || ': ' || v_prize.nombre, jsonb_build_object('premio_id', v_prize.id));
  ELSIF v_prize.tipo = 'boleto_rifa' THEN
    v_ticket_num := public.grant_free_raffle_ticket(v_uid, v_prize.rifa_tipo_ref, 'ruleta');
  END IF;

  RETURN jsonb_build_object(
    'nivel', lower(p_nivel),
    'premio', to_jsonb(v_prize),
    'boleto_asignado', v_ticket_num,
    'nuevo_saldo_sb', v_sb,
    'nuevo_saldo_bono', v_bono,
    'nuevo_saldo_total', (v_sb + v_bono)
  );
END;
$$;

-- 4. RPC: Cara o Cruz / Doble o Nada
CREATE OR REPLACE FUNCTION public.jugar_doble_o_nada(p_sesion_id uuid, p_eleccion text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_ses public.casino_sesiones_doble%ROWTYPE;
  v_prob integer := 48; -- % de probabilidad de ganar (configurable en config_economia)
  v_gano boolean;
  v_lado text;
  v_sb integer;
  v_bono integer;
BEGIN
  PERFORM public.assert_casino_available(v_uid);

  SELECT * INTO v_ses
  FROM public.casino_sesiones_doble
  WHERE id = p_sesion_id AND user_id = v_uid
  FOR UPDATE;

  IF NOT FOUND OR v_ses.estado <> 'abierta' OR v_ses.expires_at < now() THEN
    RAISE EXCEPTION 'La sesión de Doble o Nada expiró o ya fue usada.';
  END IF;

  IF v_ses.intento_actual >= v_ses.max_intentos THEN
    RAISE EXCEPTION 'Alcanzaste el límite de intentos seguidos.';
  END IF;

  SELECT COALESCE(valor_entero, 48) INTO v_prob
  FROM public.config_economia WHERE clave = 'doble_o_nada_prob_ganar';

  SELECT soul_bits, soul_bits_bono INTO v_sb, v_bono
  FROM public.user_profiles WHERE user_id = v_uid FOR UPDATE;

  IF v_sb < v_ses.monto_en_juego_sb THEN
    RAISE EXCEPTION 'No tienes saldo suficiente para arriesgar ese monto.';
  END IF;

  v_gano := (random() * 100) < v_prob;
  v_lado := CASE
    WHEN v_gano THEN lower(p_eleccion)
    WHEN lower(p_eleccion) = 'cara' THEN 'cruz'
    ELSE 'cara'
  END;

  IF v_gano THEN
    v_sb := v_sb + v_ses.monto_en_juego_sb;
    UPDATE public.user_profiles SET soul_bits = v_sb WHERE user_id = v_uid;
    UPDATE public.casino_sesiones_doble
    SET monto_en_juego_sb = monto_en_juego_sb * 2,
        intento_actual = intento_actual + 1,
        estado = CASE WHEN intento_actual + 1 >= max_intentos THEN 'ganada' ELSE 'abierta' END
    WHERE id = v_ses.id;

    INSERT INTO public.soul_bits_movimientos (user_id, tipo, saldo_tipo, monto_sb, saldo_despues, descripcion)
    VALUES (v_uid, 'doble_o_nada', 'comprado', v_ses.monto_en_juego_sb, (v_sb + v_bono), 'Ganó Doble o Nada (' || v_lado || ')');
  ELSE
    v_sb := v_sb - v_ses.monto_en_juego_sb;
    UPDATE public.user_profiles SET soul_bits = v_sb WHERE user_id = v_uid;
    UPDATE public.casino_sesiones_doble
    SET intento_actual = intento_actual + 1, estado = 'perdida'
    WHERE id = v_ses.id;

    INSERT INTO public.soul_bits_movimientos (user_id, tipo, saldo_tipo, monto_sb, saldo_despues, descripcion)
    VALUES (v_uid, 'doble_o_nada', 'comprado', -v_ses.monto_en_juego_sb, (v_sb + v_bono), 'Perdió Doble o Nada (' || v_lado || ')');
  END IF;

  RETURN jsonb_build_object(
    'gano', v_gano,
    'resultado_moneda', v_lado,
    'nuevo_monto_en_juego', CASE WHEN v_gano THEN v_ses.monto_en_juego_sb * 2 ELSE 0 END,
    'puede_seguir', (v_gano AND (v_ses.intento_actual + 1) < v_ses.max_intentos),
    'nuevo_saldo_sb', v_sb,
    'nuevo_saldo_bono', v_bono,
    'nuevo_saldo_total', (v_sb + v_bono)
  );
END;
$$;

-- 5. RPC: Comprar Boleto de Rifa
CREATE OR REPLACE FUNCTION public.comprar_boleto_rifa(p_rifa_id uuid, p_numero_boleto integer)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_rifa public.rifas%ROWTYPE;
  v_user_count integer;
  v_total_count integer;
  v_sb integer;
  v_bono integer;
BEGIN
  PERFORM public.assert_casino_available(v_uid);

  SELECT * INTO v_rifa
  FROM public.rifas
  WHERE id = p_rifa_id
  FOR UPDATE;

  IF NOT FOUND OR v_rifa.estado <> 'activa' OR v_rifa.fecha_cierre <= now() THEN
    RAISE EXCEPTION 'Esta rifa ya no está activa o cerró.';
  END IF;

  IF v_rifa.maximo_boletos IS NOT NULL AND (p_numero_boleto < 1 OR p_numero_boleto > v_rifa.maximo_boletos) THEN
    RAISE EXCEPTION 'El número de boleto debe estar entre 1 y %.', v_rifa.maximo_boletos;
  END IF;

  SELECT COUNT(*) INTO v_total_count FROM public.rifa_boletos WHERE rifa_id = p_rifa_id;
  IF v_rifa.maximo_boletos IS NOT NULL AND v_total_count >= v_rifa.maximo_boletos THEN
    RAISE EXCEPTION 'Boletos agotados para esta rifa.';
  END IF;

  IF v_rifa.limite_por_usuario IS NOT NULL THEN
    SELECT COUNT(*) INTO v_user_count
    FROM public.rifa_boletos
    WHERE rifa_id = p_rifa_id AND user_id = v_uid;

    IF v_user_count >= v_rifa.limite_por_usuario THEN
      RAISE EXCEPTION 'Alcanzaste el límite de % boletos por usuario.', v_rifa.limite_por_usuario;
    END IF;
  END IF;

  IF EXISTS (SELECT 1 FROM public.rifa_boletos WHERE rifa_id = p_rifa_id AND numero_boleto = p_numero_boleto) THEN
    RAISE EXCEPTION 'El boleto #% ya fue tomado por otro jugador.', p_numero_boleto;
  END IF;

  SELECT new_sb, new_bono INTO v_sb, v_bono
  FROM public.debit_user_sb_locked(
    v_uid,
    v_rifa.costo_boleto_sb,
    'rifa_boleto',
    'Boleto #' || p_numero_boleto || ' — ' || v_rifa.titulo,
    jsonb_build_object('rifa_id', p_rifa_id, 'numero_boleto', p_numero_boleto)
  );

  INSERT INTO public.rifa_boletos (rifa_id, user_id, numero_boleto, origen, costo_pagado_sb)
  VALUES (p_rifa_id, v_uid, p_numero_boleto, 'compra', v_rifa.costo_boleto_sb);

  RETURN jsonb_build_object(
    'ok', true,
    'numero_boleto', p_numero_boleto,
    'nuevo_saldo_sb', v_sb,
    'nuevo_saldo_bono', v_bono,
    'nuevo_saldo_total', (v_sb + v_bono)
  );
END;
$$;

-- 6. RPC: Racha Diaria (Daily Check-in cada 24h)
CREATE OR REPLACE FUNCTION public.reclamar_checkin_diario()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_profile public.user_profiles%ROWTYPE;
  v_next_day integer;
  v_reward integer;
  v_ticket_num integer := NULL;
BEGIN
  PERFORM public.assert_casino_available(v_uid);

  SELECT * INTO v_profile
  FROM public.user_profiles
  WHERE user_id = v_uid
  FOR UPDATE;

  IF v_profile.ultimo_checkin IS NOT NULL AND v_profile.ultimo_checkin > (now() - interval '24 hours') THEN
    RAISE EXCEPTION 'Ya reclamaste tu racha diaria. Vuelve en unas horas.';
  END IF;

  IF v_profile.ultimo_checkin IS NULL OR v_profile.ultimo_checkin < (now() - interval '48 hours') THEN
    v_next_day := 1;
  ELSE
    v_next_day := CASE WHEN v_profile.racha_dia >= 7 THEN 1 ELSE v_profile.racha_dia + 1 END;
  END IF;

  SELECT COALESCE(valor_entero, v_next_day * 5) INTO v_reward
  FROM public.config_economia
  WHERE clave = 'racha_dia_' || v_next_day;

  UPDATE public.user_profiles
  SET racha_dia = v_next_day,
      ultimo_checkin = now(),
      soul_bits_bono = soul_bits_bono + v_reward
  WHERE user_id = v_uid
  RETURNING * INTO v_profile;

  INSERT INTO public.soul_bits_movimientos (user_id, tipo, saldo_tipo, monto_sb, saldo_despues, descripcion)
  VALUES (v_uid, 'checkin', 'bono', v_reward, (v_profile.soul_bits + v_profile.soul_bits_bono), 'Racha Diaria — Día ' || v_next_day);

  IF v_next_day = 7 THEN
    v_ticket_num := public.grant_free_raffle_ticket(v_uid, 'diaria', 'checkin');
  END IF;

  RETURN jsonb_build_object(
    'dia', v_next_day,
    'recompensa_sb', v_reward,
    'boleto_regalo', v_ticket_num,
    'nuevo_saldo_sb', v_profile.soul_bits,
    'nuevo_saldo_bono', v_profile.soul_bits_bono,
    'nuevo_saldo_total', (v_profile.soul_bits + v_profile.soul_bits_bono)
  );
END;
$$;

-- 7. RPC: Convertir Soul Coins -> Soul Bits (1.00 SC = 1.00 SB, unidireccional)
CREATE OR REPLACE FUNCTION public.convertir_coins_a_bits(p_amount_usd numeric)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_cents integer := ROUND(p_amount_usd * 100)::integer;
  v_before numeric(12,2);
  v_after numeric(12,2);
  v_sb integer;
  v_bono integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión.';
  END IF;

  IF p_amount_usd IS NULL OR p_amount_usd < 0.01 THEN
    RAISE EXCEPTION 'El monto mínimo a convertir es 0.01 SC.';
  END IF;

  SELECT balance_usd INTO v_before
  FROM public.wallet_balances
  WHERE user_id = v_uid
  FOR UPDATE;

  IF NOT FOUND OR v_before < p_amount_usd THEN
    RAISE EXCEPTION 'Saldo insuficiente de Soul Coins.';
  END IF;

  v_after := ROUND((v_before - p_amount_usd)::numeric, 2);

  UPDATE public.wallet_balances
  SET balance_usd = v_after, updated_at = now()
  WHERE user_id = v_uid;

  INSERT INTO public.wallet_transactions (user_id, tx_type, amount_usd, balance_before, balance_after, notes)
  VALUES (v_uid, 'ORDER_PAYMENT', -ROUND(p_amount_usd::numeric, 2), v_before, v_after, 'Conversión a Soul Bits (Casino Soul)');

  UPDATE public.user_profiles
  SET soul_bits = soul_bits + v_cents
  WHERE user_id = v_uid
  RETURNING soul_bits, soul_bits_bono INTO v_sb, v_bono;

  INSERT INTO public.soul_bits_movimientos (user_id, tipo, saldo_tipo, monto_sb, saldo_despues, descripcion)
  VALUES (v_uid, 'conversion_sc', 'comprado', v_cents, (v_sb + v_bono), 'Conversión desde Soul Coins');

  RETURN jsonb_build_object(
    'ok', true,
    'nuevo_soul_coins', v_after,
    'nuevo_saldo_sb', v_sb,
    'nuevo_saldo_bono', v_bono
  );
END;
$$;

-- 8. RPC Admin: Sortear Rifa
CREATE OR REPLACE FUNCTION public.sortear_rifa(p_rifa_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_rifa public.rifas%ROWTYPE;
  v_total integer;
  v_winner public.rifa_boletos%ROWTYPE;
  v_winner_name text;
BEGIN
  IF NOT public.has_moderator_permission('casino', v_uid) THEN
    RAISE EXCEPTION 'No autorizado para sortear rifas.';
  END IF;

  SELECT * INTO v_rifa FROM public.rifas WHERE id = p_rifa_id FOR UPDATE;
  IF NOT FOUND OR v_rifa.estado <> 'activa' THEN
    RAISE EXCEPTION 'Rifa no encontrada o ya finalizada.';
  END IF;

  SELECT COUNT(*) INTO v_total FROM public.rifa_boletos WHERE rifa_id = p_rifa_id;
  IF v_total < v_rifa.minimo_boletos THEN
    RAISE EXCEPTION 'No se alcanzó el mínimo de % boletos (actual: %). Puedes extender la fecha o reembolsar.', v_rifa.minimo_boletos, v_total;
  END IF;

  SELECT * INTO v_winner
  FROM public.rifa_boletos
  WHERE rifa_id = p_rifa_id
  ORDER BY random()
  LIMIT 1;

  SELECT display_name INTO v_winner_name
  FROM public.user_profiles WHERE user_id = v_winner.user_id;

  UPDATE public.rifas
  SET estado = 'sorteada',
      ganador_user_id = v_winner.user_id,
      ganador_nombre_publico = public.mask_public_name(v_winner_name),
      boleto_ganador = v_winner.numero_boleto
  WHERE id = p_rifa_id;

  RETURN jsonb_build_object(
    'ok', true,
    'ganador_user_id', v_winner.user_id,
    'ganador_publico', public.mask_public_name(v_winner_name),
    'boleto_ganador', v_winner.numero_boleto
  );
END;
$$;

-- 9. RPC Admin: Cancelar y Reembolsar Rifa
CREATE OR REPLACE FUNCTION public.reembolsar_rifa(p_rifa_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_rifa public.rifas%ROWTYPE;
  v_rec RECORD;
  v_refunded_users integer := 0;
  v_sb integer;
  v_bono integer;
BEGIN
  IF NOT public.has_moderator_permission('casino', v_uid) THEN
    RAISE EXCEPTION 'No autorizado.';
  END IF;

  SELECT * INTO v_rifa FROM public.rifas WHERE id = p_rifa_id FOR UPDATE;
  IF NOT FOUND OR v_rifa.estado <> 'activa' THEN
    RAISE EXCEPTION 'Rifa no encontrada o ya cerrada.';
  END IF;

  FOR v_rec IN
    SELECT user_id, SUM(costo_pagado_sb)::integer AS total_pagado
    FROM public.rifa_boletos
    WHERE rifa_id = p_rifa_id AND costo_pagado_sb > 0
    GROUP BY user_id
  LOOP
    UPDATE public.user_profiles
    SET soul_bits = soul_bits + v_rec.total_pagado
    WHERE user_id = v_rec.user_id
    RETURNING soul_bits, soul_bits_bono INTO v_sb, v_bono;

    INSERT INTO public.soul_bits_movimientos (user_id, tipo, saldo_tipo, monto_sb, saldo_despues, descripcion, metadata)
    VALUES (v_rec.user_id, 'reembolso', 'comprado', v_rec.total_pagado, (v_sb + v_bono), 'Reembolso rifa cancelada: ' || v_rifa.titulo, jsonb_build_object('rifa_id', p_rifa_id));

    v_refunded_users := v_refunded_users + 1;
  END LOOP;

  UPDATE public.rifas SET estado = 'cancelada' WHERE id = p_rifa_id;

  RETURN jsonb_build_object('ok', true, 'usuarios_reembolsados', v_refunded_users);
END;
$$;

-- 10. RPC Admin: Ajustar Soul Coins o Soul Bits con auditoría completa
CREATE OR REPLACE FUNCTION public.admin_ajustar_moneda_virtual(
  p_target_user_id uuid,
  p_moneda text, -- 'soul_coins' | 'soul_bits'
  p_subtipo text, -- 'comprado' | 'bono' (solo para soul_bits)
  p_monto_decimal numeric, -- positivo = acreditar, negativo = debitar (1.00 = $1.00)
  p_motivo text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin uuid := auth.uid();
  v_before numeric(12,2);
  v_after numeric(12,2);
  v_cents integer;
  v_sb integer;
  v_bono integer;
BEGIN
  IF NOT public.is_super_admin(v_admin) THEN
    RAISE EXCEPTION 'Solo SUPER_ADMIN puede ajustar monedas virtuales.';
  END IF;

  IF p_monto_decimal IS NULL OR p_monto_decimal = 0 THEN
    RAISE EXCEPTION 'El monto debe ser diferente de cero.';
  END IF;

  IF lower(p_moneda) = 'soul_coins' THEN
    INSERT INTO public.wallet_balances (user_id, balance_usd)
    VALUES (p_target_user_id, 0)
    ON CONFLICT (user_id) DO NOTHING;

    SELECT balance_usd INTO v_before
    FROM public.wallet_balances WHERE user_id = p_target_user_id FOR UPDATE;

    v_after := ROUND((v_before + p_monto_decimal)::numeric, 2);
    IF v_after < 0 THEN
      RAISE EXCEPTION 'El ajuste dejaría el saldo de Soul Coins negativo.';
    END IF;

    UPDATE public.wallet_balances
    SET balance_usd = v_after, updated_at = now()
    WHERE user_id = p_target_user_id;

    INSERT INTO public.wallet_transactions (user_id, tx_type, amount_usd, balance_before, balance_after, notes)
    VALUES (p_target_user_id, 'ADMIN_ADJUSTMENT', ROUND(p_monto_decimal::numeric, 2), v_before, v_after, COALESCE(NULLIF(TRIM(p_motivo), ''), 'Ajuste manual admin'));

    INSERT INTO public.audit_logs (actor_user_id, action, module, target_id, metadata)
    VALUES (v_admin, 'ADJUST_SOUL_COINS', 'monedas-virtuales', p_target_user_id::text, jsonb_build_object('amount', p_monto_decimal, 'motivo', p_motivo));

    RETURN jsonb_build_object('ok', true, 'moneda', 'soul_coins', 'nuevo_saldo', v_after);

  ELSIF lower(p_moneda) = 'soul_bits' THEN
    v_cents := ROUND(p_monto_decimal * 100)::integer;
    SELECT soul_bits, soul_bits_bono INTO v_sb, v_bono
    FROM public.user_profiles WHERE user_id = p_target_user_id FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Usuario no encontrado.';
    END IF;

    IF lower(COALESCE(p_subtipo, 'comprado')) = 'bono' THEN
      v_bono := v_bono + v_cents;
      IF v_bono < 0 THEN
        RAISE EXCEPTION 'El ajuste dejaría soul_bits_bono negativo.';
      END IF;
    ELSE
      v_sb := v_sb + v_cents;
      IF v_sb < 0 THEN
        RAISE EXCEPTION 'El ajuste dejaría soul_bits negativo.';
      END IF;
    END IF;

    UPDATE public.user_profiles
    SET soul_bits = v_sb, soul_bits_bono = v_bono
    WHERE user_id = p_target_user_id;

    INSERT INTO public.soul_bits_movimientos (user_id, tipo, saldo_tipo, monto_sb, saldo_despues, descripcion, metadata)
    VALUES (
      p_target_user_id,
      'admin',
      CASE WHEN lower(COALESCE(p_subtipo, 'comprado')) = 'bono' THEN 'bono' ELSE 'comprado' END,
      v_cents,
      (v_sb + v_bono),
      COALESCE(NULLIF(TRIM(p_motivo), ''), 'Ajuste manual admin'),
      jsonb_build_object('admin_id', v_admin)
    );

    INSERT INTO public.audit_logs (actor_user_id, action, module, target_id, metadata)
    VALUES (v_admin, 'ADJUST_SOUL_BITS', 'monedas-virtuales', p_target_user_id::text, jsonb_build_object('cents', v_cents, 'subtipo', p_subtipo, 'motivo', p_motivo));

    RETURN jsonb_build_object('ok', true, 'moneda', 'soul_bits', 'nuevo_sb', v_sb, 'nuevo_bono', v_bono);
  ELSE
    RAISE EXCEPTION 'Moneda no soportada.';
  END IF;
END;
$$;

GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated, service_role;
