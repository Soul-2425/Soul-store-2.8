-- ============================================================================
-- Soul store v2.8 — Migration 010: Seed Default Economy Config, Prizes & Missions
-- Todos los montos en centésimas (100 = 1.00 SB = $1.00 USD, 25 = 0.25 SB)
-- ============================================================================

INSERT INTO public.config_economia (clave, valor_entero, valor_texto, categoria, descripcion)
VALUES
  ('casino_publico', 0, NULL, 'general', 'Suiche público de Casino Soul (1 = Visible al público, 0 = Oculto / Solo SUPER_ADMIN)'),
  ('costo_giro_ruleta', 25, NULL, 'ruleta', 'Costo por giro de Ruleta en centésimas (25 = 0.25 SB)'),
  ('costo_raspadito', 20, NULL, 'raspadito', 'Costo por tarjeta Raspadito en centésimas (20 = 0.20 SB)'),
  ('costo_caja_bronce', 50, NULL, 'cajas', 'Costo Caja Bronce en centésimas (50 = 0.50 SB)'),
  ('costo_caja_plata', 150, NULL, 'cajas', 'Costo Caja Plata en centésimas (150 = 1.50 SB)'),
  ('costo_caja_oro', 500, NULL, 'cajas', 'Costo Caja Oro en centésimas (500 = 5.00 SB)'),
  ('doble_o_nada_max_intentos', 3, NULL, 'doble_o_nada', 'Máximo de intentos seguidos en Doble o Nada'),
  ('doble_o_nada_prob_ganar', 48, NULL, 'doble_o_nada', 'Probabilidad % de ganar en Doble o Nada (ej. 48 = 48%)'),
  ('racha_dia_1', 2, NULL, 'racha', 'Recompensa Día 1 en centésimas (2 = 0.02 SB bono)'),
  ('racha_dia_2', 3, NULL, 'racha', 'Recompensa Día 2 en centésimas (3 = 0.03 SB bono)'),
  ('racha_dia_3', 5, NULL, 'racha', 'Recompensa Día 3 en centésimas (5 = 0.05 SB bono)'),
  ('racha_dia_4', 7, NULL, 'racha', 'Recompensa Día 4 en centésimas (7 = 0.07 SB bono)'),
  ('racha_dia_5', 10, NULL, 'racha', 'Recompensa Día 5 en centésimas (10 = 0.10 SB bono)'),
  ('racha_dia_6', 15, NULL, 'racha', 'Recompensa Día 6 en centésimas (15 = 0.15 SB bono)'),
  ('racha_dia_7', 25, NULL, 'racha', 'Recompensa Día 7 en centésimas (25 = 0.25 SB bono + boleto rifa diaria)'),
  ('recompensa_referido_sb', 50, NULL, 'misiones', 'Recompensa por referido en centésimas (50 = 0.50 SB)'),
  ('recompensa_captura_sb', 15, NULL, 'misiones', 'Recompensa por compartir captura en redes (15 = 0.15 SB)')
ON CONFLICT (clave) DO NOTHING;

-- Premios base de Ruleta (solo si no existen aún)
INSERT INTO public.casino_premios (juego, nombre, color_hex, tipo, valor_sb, peso, rifa_tipo_ref, sort_order)
SELECT * FROM (VALUES
  ('ruleta', 'Sigue intentando', '#1d1d24', 'nada', 0, 35, NULL, 1),
  ('ruleta', '0.15 SB Bono', '#2e2e38', 'sb_bono', 15, 25, NULL, 2),
  ('ruleta', '0.30 SB', '#e11d2e', 'sb', 30, 18, NULL, 3),
  ('ruleta', 'Boleto Rifa Diaria', '#ff3b8d', 'boleto_rifa', 0, 10, 'diaria', 4),
  ('ruleta', '0.50 SB', '#facc15', 'sb', 50, 8, NULL, 5),
  ('ruleta', '1.00 SB', '#b91c1c', 'sb', 100, 3, NULL, 6),
  ('ruleta', 'JACKPOT 2.50 SB', '#eab308', 'sb', 250, 1, NULL, 7)
) AS v(juego, nombre, color_hex, tipo, valor_sb, peso, rifa_tipo_ref, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.casino_premios WHERE juego = 'ruleta');

-- Premios base Raspadito
INSERT INTO public.casino_premios (juego, nombre, color_hex, tipo, valor_sb, peso, rifa_tipo_ref, sort_order)
SELECT * FROM (VALUES
  ('raspadito', 'Sin premio', '#1d1d24', 'nada', 0, 50, NULL, 1),
  ('raspadito', '0.15 SB Bono', '#2e2e38', 'sb_bono', 15, 25, NULL, 2),
  ('raspadito', '0.35 SB', '#e11d2e', 'sb', 35, 18, NULL, 3),
  ('raspadito', '1.00 SB', '#facc15', 'sb', 100, 7, NULL, 4)
) AS v(juego, nombre, color_hex, tipo, valor_sb, peso, rifa_tipo_ref, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.casino_premios WHERE juego = 'raspadito');

-- Premios base Cajas (Bronce, Plata, Oro)
INSERT INTO public.casino_premios (juego, nombre, color_hex, tipo, valor_sb, peso, rifa_tipo_ref, sort_order)
SELECT * FROM (VALUES
  ('caja_bronce', 'Reembolso 0.25 SB', '#2e2e38', 'sb_bono', 25, 45, NULL, 1),
  ('caja_bronce', '0.60 SB', '#e11d2e', 'sb', 60, 35, NULL, 2),
  ('caja_bronce', 'Boleto Rifa Diaria', '#ff3b8d', 'boleto_rifa', 0, 15, 'diaria', 3),
  ('caja_bronce', '1.50 SB', '#facc15', 'sb', 150, 5, NULL, 4),

  ('caja_plata', 'Reembolso 0.75 SB', '#2e2e38', 'sb_bono', 75, 40, NULL, 1),
  ('caja_plata', '1.80 SB', '#e11d2e', 'sb', 180, 35, NULL, 2),
  ('caja_plata', 'Boleto Rifa Semanal', '#ff3b8d', 'boleto_rifa', 0, 15, 'semanal', 3),
  ('caja_plata', '4.00 SB', '#facc15', 'sb', 400, 10, NULL, 4),

  ('caja_oro', 'Reembolso 2.50 SB', '#2e2e38', 'sb_bono', 250, 35, NULL, 1),
  ('caja_oro', '6.00 SB', '#e11d2e', 'sb', 600, 40, NULL, 2),
  ('caja_oro', 'Boleto Rifa Mensual', '#ff3b8d', 'boleto_rifa', 0, 15, 'mensual', 3),
  ('caja_oro', '12.00 SB', '#facc15', 'sb', 1200, 10, NULL, 4)
) AS v(juego, nombre, color_hex, tipo, valor_sb, peso, rifa_tipo_ref, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.casino_premios WHERE juego = 'caja_bronce');

-- Misiones rápidas iniciales
INSERT INTO public.casino_misiones (codigo, titulo, descripcion, recompensa_sb, requiere_captura, activa)
VALUES
  ('CAPTURA_REDES', 'Comparte tu premio en Estados/Redes', 'Sube una captura de tu entrega o premio mencionando a Soul Store y envía la prueba para recibir Soul Bits de bono.', 15, true, true),
  ('PRIMER_REFERIDO', 'Invita a un amigo con tu código soul-', 'Cuando tu amigo se registre con tu código y complete su primera recarga, ambos reciben Soul Bits.', 50, false, true)
ON CONFLICT (codigo) DO NOTHING;
