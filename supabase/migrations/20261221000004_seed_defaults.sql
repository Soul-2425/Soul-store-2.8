-- ============================================================================
-- Soul store v2.8 — Migration 004: Default Seed Data (Idempotent)
-- ============================================================================

-- 1. P2P Config (id = 1)
INSERT INTO public.p2p_price_config (id, tasa_ves, tasa_mxn, modo_automatico)
VALUES (1, 55.00, 20.50, true)
ON CONFLICT (id) DO NOTHING;

-- 2. Binance Pay Config (id = 1, desactivado por defecto hasta Fase Final)
INSERT INTO public.binance_pay_config (
  id, is_enabled, pay_id, binance_email, accepted_currency, amount_tolerance_cents, ocr_enabled
)
VALUES (1, false, 'PENDIENTE_CONFIGURAR', NULL, 'USDT', 0.01, true)
ON CONFLICT (id) DO NOTHING;

-- 3. Order Counter Soul-000000
INSERT INTO public.order_counters (id, current_value)
VALUES ('orders', 0)
ON CONFLICT (id) DO NOTHING;

-- 4. Branding inicial (solo si no existe)
INSERT INTO public.site_settings (
  brand_name, hero_title, hero_subtitle, hero_button_text, hero_button_link,
  primary_button_bg, primary_button_text, primary_button_hover,
  secondary_button_bg, secondary_button_text,
  page_bg_type, page_background_color
)
SELECT
  'Soul store v2.8',
  'Recargas y Servicios Digitales al Instante',
  'Checkout directo 1-a-1, tasas P2P actualizadas y entregas verificadas en tiempo real.',
  'Explorar Catálogo',
  '#catalogo',
  '#c84b28',
  '#fffdf9',
  '#151515',
  '#fffdf9',
  '#151515',
  'SOLID',
  '#f5f2eb'
WHERE NOT EXISTS (SELECT 1 FROM public.site_settings);

-- 5. Monedas iniciales (USDT, VES, MXN)
INSERT INTO public.currencies (code, name, symbol, country_name, country_code, flag_emoji, exchange_rate_to_usd, is_default, is_active)
VALUES
  ('USDT', 'Tether USD', 'USDT', 'Global', 'GL', '🌐', 1.0, true, true),
  ('VES', 'Bolívar Digital', 'Bs.', 'Venezuela', 'VE', '🇻🇪', 55.0, false, true),
  ('MXN', 'Peso Mexicano', 'MX$', 'México', 'MX', '🇲🇽', 20.5, false, true)
ON CONFLICT (code, country_code) DO NOTHING;

-- 6. Etiquetas de Soporte (incluyendo CLAVE_OLVIDADA)
INSERT INTO public.support_tags (code, label, description, is_auth_entry, is_active, sort_order)
VALUES
  ('CLAVE_OLVIDADA', '¿Olvidaste tu clave?', 'Recuperación de acceso y asistencia de inicio de sesión', true, true, 1),
  ('PROBLEMA_PEDIDO', 'Problema con mi pedido', 'Consultas sobre una orden Soul-000000', false, true, 2),
  ('VERIFICACION_PAGO', 'Verificación de pago', 'Asistencia con comprobantes o Binance Pay', false, true, 3),
  ('CUENTA_REVENDEDOR', 'Quiero ser Revendedor', 'Información sobre rangos y precios mayoristas', false, true, 4),
  ('OTRA_CONSULTA', 'Otra consulta', 'Soporte general de Soul store v2.8', false, true, 5)
ON CONFLICT (code) DO NOTHING;

-- 7. Plantillas de Notificaciones tipo WhatsApp
INSERT INTO public.notification_templates (event_key, title, message_template, is_active)
VALUES
  ('ADMIN_NEW_ORDER', 'Nuevo Pedido Recibido', 'Nuevo pedido {orden} de {cliente} por {juego} ({precio}) desde {pais}.', true),
  ('CLIENT_ORDER_NEW', 'Pedido Registrado', 'Hola {cliente}, recibimos tu orden {orden} de {juego} ({precio}). Estamos validando tu pago.', true),
  ('CLIENT_ORDER_PROCESSING', 'Pago Confirmado — Procesando', 'Tu pago para la orden {orden} ({juego}) fue verificado. Estamos preparando tu entrega.', true),
  ('CLIENT_ORDER_COMPLETED', 'Pedido Entregado', '¡Listo {cliente}! Tu orden {orden} de {juego} fue completada exitosamente.', true),
  ('CLIENT_ORDER_REJECTED', 'Pedido Rechazado', 'Hola {cliente}, tu orden {orden} fue rechazada. Revisa los detalles o escríbenos en Soporte.', true),
  ('SOCIAL_NEW_LIKE', 'Nuevo Me Gusta', '{cliente} le dio Me Gusta a tu entrega en la Comunidad.', true),
  ('SOCIAL_NEW_COMMENT', 'Nuevo Comentario', '{cliente} comentó tu entrega en la Comunidad.', true)
ON CONFLICT (event_key) DO NOTHING;
