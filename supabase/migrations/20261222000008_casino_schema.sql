-- ============================================================================
-- Soul store v2.8 — Migration 008: Casino Soul & Virtual Currencies Schema + RLS
-- Paridad 1:1 exacta: 1.00 SB = $1.00 USD · 0.01 SB = $0.01 USD
-- Almacenamiento interno: INTEGER en centésimas (100 = 1.00 SB, 1 = 0.01 SB)
-- ============================================================================

-- 1. Extensiones en user_profiles
ALTER TABLE public.user_profiles
  ADD COLUMN IF NOT EXISTS soul_bits INTEGER NOT NULL DEFAULT 0 CHECK (soul_bits >= 0),
  ADD COLUMN IF NOT EXISTS soul_bits_bono INTEGER NOT NULL DEFAULT 0 CHECK (soul_bits_bono >= 0),
  ADD COLUMN IF NOT EXISTS racha_dia INTEGER NOT NULL DEFAULT 0 CHECK (racha_dia >= 0),
  ADD COLUMN IF NOT EXISTS ultimo_checkin TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS racha_doble_o_nada INTEGER NOT NULL DEFAULT 0 CHECK (racha_doble_o_nada >= 0);

-- Reemplazar política de actualización propia para impedir que un usuario modifique sus SB o racha
DROP POLICY IF EXISTS "update_own_display_name" ON public.user_profiles;
CREATE POLICY "update_own_display_name" ON public.user_profiles
  FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid()
    AND base_role = public.get_user_role(auth.uid())
    AND soul_bits = (SELECT up.soul_bits FROM public.user_profiles up WHERE up.user_id = auth.uid())
    AND soul_bits_bono = (SELECT up.soul_bits_bono FROM public.user_profiles up WHERE up.user_id = auth.uid())
    AND racha_dia = (SELECT up.racha_dia FROM public.user_profiles up WHERE up.user_id = auth.uid())
    AND ultimo_checkin IS NOT DISTINCT FROM (SELECT up.ultimo_checkin FROM public.user_profiles up WHERE up.user_id = auth.uid())
  );

-- 2. Configuración general de economía y suiche público del casino
CREATE TABLE IF NOT EXISTS public.config_economia (
  clave TEXT PRIMARY KEY,
  valor_entero INTEGER,
  valor_texto TEXT,
  categoria TEXT NOT NULL DEFAULT 'general',
  descripcion TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Premios y probabilidades ponderadas por juego (Ruleta, Raspadito, Cajas)
CREATE TABLE IF NOT EXISTS public.casino_premios (
  id SERIAL PRIMARY KEY,
  juego TEXT NOT NULL DEFAULT 'ruleta' CHECK (juego IN ('ruleta', 'raspadito', 'caja_bronce', 'caja_plata', 'caja_oro')),
  nombre TEXT NOT NULL,
  color_hex TEXT NOT NULL DEFAULT '#e11d2e',
  icono TEXT,
  tipo TEXT NOT NULL CHECK (tipo IN ('nada', 'sb', 'sb_bono', 'boleto_rifa', 'cupon', 'producto')),
  valor_sb INTEGER NOT NULL DEFAULT 0 CHECK (valor_sb >= 0), -- en centésimas (100 = 1.00 SB)
  peso INTEGER NOT NULL CHECK (peso > 0),
  rifa_tipo_ref TEXT CHECK (rifa_tipo_ref IS NULL OR rifa_tipo_ref IN ('diaria', 'semanal', 'mensual')),
  activo BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_casino_premios_juego_activo ON public.casino_premios (juego, activo, sort_order, id);

-- 4. Historial de movimientos de Soul Bits (Auditoría completa)
CREATE TABLE IF NOT EXISTS public.soul_bits_movimientos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.user_profiles(user_id) ON DELETE CASCADE,
  tipo TEXT NOT NULL, -- 'recarga', 'conversion_sc', 'ruleta_gasto', 'ruleta_premio', 'raspadito_gasto', 'raspadito_premio', 'caja_gasto', 'caja_premio', 'doble_o_nada', 'rifa_boleto', 'checkin', 'mision', 'reembolso', 'admin'
  saldo_tipo TEXT NOT NULL DEFAULT 'comprado' CHECK (saldo_tipo IN ('comprado', 'bono', 'mixto')),
  monto_sb INTEGER NOT NULL, -- en centésimas: negativo = gasto, positivo = ingreso
  saldo_despues INTEGER NOT NULL DEFAULT 0, -- saldo total (comprado + bono) en centésimas tras el movimiento
  descripcion TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_sb_mov_user_created ON public.soul_bits_movimientos (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sb_mov_tipo_created ON public.soul_bits_movimientos (tipo, created_at DESC);

-- 5. Rifas (Diaria, Semanal, Mensual)
CREATE TABLE IF NOT EXISTS public.rifas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo TEXT NOT NULL CHECK (tipo IN ('diaria', 'semanal', 'mensual')),
  titulo TEXT NOT NULL,
  premio_descripcion TEXT NOT NULL,
  costo_boleto_sb INTEGER NOT NULL CHECK (costo_boleto_sb > 0), -- en centésimas
  minimo_boletos INTEGER NOT NULL DEFAULT 1 CHECK (minimo_boletos >= 1),
  maximo_boletos INTEGER CHECK (maximo_boletos IS NULL OR maximo_boletos >= 1),
  limite_por_usuario INTEGER CHECK (limite_por_usuario IS NULL OR limite_por_usuario >= 1),
  fecha_cierre TIMESTAMPTZ NOT NULL,
  estado TEXT NOT NULL DEFAULT 'activa' CHECK (estado IN ('activa', 'sorteada', 'cancelada')),
  ganador_user_id UUID REFERENCES public.user_profiles(user_id) ON DELETE SET NULL,
  ganador_nombre_publico TEXT,
  boleto_ganador INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_rifas_estado_tipo ON public.rifas (estado, tipo, fecha_cierre ASC);

-- 6. Boletos comprados / ganados en Rifas
CREATE TABLE IF NOT EXISTS public.rifa_boletos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rifa_id UUID NOT NULL REFERENCES public.rifas(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.user_profiles(user_id) ON DELETE CASCADE,
  numero_boleto INTEGER NOT NULL CHECK (numero_boleto >= 1),
  origen TEXT NOT NULL DEFAULT 'compra' CHECK (origen IN ('compra', 'ruleta', 'checkin', 'recarga', 'admin')),
  costo_pagado_sb INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (rifa_id, numero_boleto)
);
CREATE INDEX IF NOT EXISTS idx_rifa_boletos_rifa_user ON public.rifa_boletos (rifa_id, user_id);

-- 7. Sesiones de Doble o Nada (controladas por servidor)
CREATE TABLE IF NOT EXISTS public.casino_sesiones_doble (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.user_profiles(user_id) ON DELETE CASCADE,
  monto_en_juego_sb INTEGER NOT NULL CHECK (monto_en_juego_sb > 0),
  intento_actual INTEGER NOT NULL DEFAULT 0,
  max_intentos INTEGER NOT NULL DEFAULT 3,
  estado TEXT NOT NULL DEFAULT 'abierta' CHECK (estado IN ('abierta', 'ganada', 'perdida', 'expirada')),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '5 minutes'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_doble_user_estado ON public.casino_sesiones_doble (user_id, estado);

-- 8. Misiones Rápidas (Bóveda)
CREATE TABLE IF NOT EXISTS public.casino_misiones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo TEXT NOT NULL UNIQUE,
  titulo TEXT NOT NULL,
  descripcion TEXT NOT NULL,
  recompensa_sb INTEGER NOT NULL CHECK (recompensa_sb > 0), -- en centésimas (acredita bono)
  requiere_captura BOOLEAN NOT NULL DEFAULT true,
  activa BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.casino_misiones_envios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mision_id UUID NOT NULL REFERENCES public.casino_misiones(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.user_profiles(user_id) ON DELETE CASCADE,
  evidencia_texto TEXT,
  evidencia_media_key TEXT,
  estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'aprobada', 'rechazada')),
  revisado_por UUID REFERENCES public.user_profiles(user_id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_misiones_envios_estado ON public.casino_misiones_envios (estado, created_at DESC);

-- RLS estricta en todas las tablas nuevas
ALTER TABLE public.config_economia ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.casino_premios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.soul_bits_movimientos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rifas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rifa_boletos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.casino_sesiones_doble ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.casino_misiones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.casino_misiones_envios ENABLE ROW LEVEL SECURITY;

-- Políticas de lectura y administración
CREATE POLICY "public_read_config_economia" ON public.config_economia FOR SELECT USING (true);
CREATE POLICY "admin_write_config_economia" ON public.config_economia FOR ALL USING (public.has_moderator_permission('casino')) WITH CHECK (public.has_moderator_permission('casino'));

CREATE POLICY "public_read_casino_premios" ON public.casino_premios FOR SELECT USING (activo = true OR public.has_moderator_permission('casino'));
CREATE POLICY "admin_write_casino_premios" ON public.casino_premios FOR ALL USING (public.has_moderator_permission('casino')) WITH CHECK (public.has_moderator_permission('casino'));

CREATE POLICY "read_own_or_staff_sb_movs" ON public.soul_bits_movimientos FOR SELECT USING (user_id = auth.uid() OR public.has_moderator_permission('casino') OR public.has_moderator_permission('monedas-virtuales'));

CREATE POLICY "public_read_rifas" ON public.rifas FOR SELECT USING (true);
CREATE POLICY "admin_write_rifas" ON public.rifas FOR ALL USING (public.has_moderator_permission('casino')) WITH CHECK (public.has_moderator_permission('casino'));

CREATE POLICY "public_read_rifa_boletos" ON public.rifa_boletos FOR SELECT USING (true);

CREATE POLICY "read_own_doble_sessions" ON public.casino_sesiones_doble FOR SELECT USING (user_id = auth.uid() OR public.is_staff());

CREATE POLICY "public_read_misiones" ON public.casino_misiones FOR SELECT USING (activa = true OR public.has_moderator_permission('casino'));
CREATE POLICY "admin_write_misiones" ON public.casino_misiones FOR ALL USING (public.has_moderator_permission('casino')) WITH CHECK (public.has_moderator_permission('casino'));

CREATE POLICY "read_own_or_staff_misiones_envios" ON public.casino_misiones_envios FOR SELECT USING (user_id = auth.uid() OR public.has_moderator_permission('casino'));
CREATE POLICY "insert_own_misiones_envios" ON public.casino_misiones_envios FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "admin_update_misiones_envios" ON public.casino_misiones_envios FOR UPDATE USING (public.has_moderator_permission('casino'));

-- Grants para roles PostgREST
GRANT SELECT ON public.config_economia, public.casino_premios, public.rifas, public.rifa_boletos, public.casino_misiones TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.config_economia, public.casino_premios, public.soul_bits_movimientos, public.rifas, public.rifa_boletos, public.casino_sesiones_doble, public.casino_misiones, public.casino_misiones_envios TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.casino_premios_id_seq TO authenticated, service_role;
GRANT ALL ON public.config_economia, public.casino_premios, public.soul_bits_movimientos, public.rifas, public.rifa_boletos, public.casino_sesiones_doble, public.casino_misiones, public.casino_misiones_envios TO service_role;

-- Realtime para rifas y boletos
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.rifas;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.rifa_boletos;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
