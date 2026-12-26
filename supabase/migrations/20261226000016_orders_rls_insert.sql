-- Permitir INSERT de órdenes propias a usuarios autenticados y gestión completa a staff
-- (evita "new row violates row-level security policy for table orders" cuando no hay service_role)
DROP POLICY IF EXISTS "orders_insert_own" ON public.orders;
CREATE POLICY "orders_insert_own" ON public.orders
  FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    OR public.is_staff()
  );

DROP POLICY IF EXISTS "orders_update_staff" ON public.orders;
CREATE POLICY "orders_update_staff" ON public.orders
  FOR UPDATE
  USING (public.is_staff())
  WITH CHECK (public.is_staff());

-- Permitir también inserción de notificaciones desde el servidor con sesión autenticada
DROP POLICY IF EXISTS "notif_msg_insert_auth" ON public.notification_messages;
CREATE POLICY "notif_msg_insert_auth" ON public.notification_messages
  FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);
