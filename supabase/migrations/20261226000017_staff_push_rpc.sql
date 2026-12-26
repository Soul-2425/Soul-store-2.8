-- RPCs seguras para garantizar entrega de Notificaciones Push a Admins y Clientes
-- incluso si SUPABASE_SERVICE_ROLE_KEY no está configurada o el disparador viene de una sesión de cliente.

CREATE OR REPLACE FUNCTION public.get_staff_user_ids()
RETURNS TABLE (user_id uuid)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT up.user_id
  FROM public.user_profiles up
  WHERE up.base_role IN ('SUPER_ADMIN', 'MODERATOR');
$$;

REVOKE ALL ON FUNCTION public.get_staff_user_ids() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_staff_user_ids() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_push_subscriptions_for_target(p_user_id uuid)
RETURNS TABLE (id uuid, endpoint text, p256dh text, auth text)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT ps.id, ps.endpoint, ps.p256dh, ps.auth
  FROM public.push_subscriptions ps
  WHERE ps.user_id = p_user_id
    AND (
      auth.uid() = p_user_id
      OR public.is_staff()
      OR EXISTS (
        SELECT 1
        FROM public.user_profiles up
        WHERE up.user_id = p_user_id
          AND up.base_role IN ('SUPER_ADMIN', 'MODERATOR')
      )
    );
$$;

REVOKE ALL ON FUNCTION public.get_push_subscriptions_for_target(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_push_subscriptions_for_target(uuid) TO authenticated, service_role;
