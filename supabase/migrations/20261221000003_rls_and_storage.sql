-- ============================================================================
-- Soul store v2.8 — Migration 003: Strict RLS Policies, Storage & Realtime
-- ============================================================================

-- Enable RLS on ALL tables
ALTER TABLE public.p2p_price_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.binance_pay_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verified_binance_tx ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallet_balances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.official_social_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tier_price_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.moderator_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sandbox_test_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupon_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.currencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_methods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.catalog_nodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.social_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_rate_limits ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- Lectura pública controlada (Tienda / Branding / Tasas / Catálogo / Comunidad)
-- ----------------------------------------------------------------------------
CREATE POLICY "public_read_p2p" ON public.p2p_price_config FOR SELECT USING (true);
CREATE POLICY "admin_write_p2p" ON public.p2p_price_config FOR ALL USING (public.has_moderator_permission('p2p')) WITH CHECK (public.has_moderator_permission('p2p'));

CREATE POLICY "public_read_site_settings" ON public.site_settings FOR SELECT USING (true);
CREATE POLICY "admin_write_site_settings" ON public.site_settings FOR ALL USING (public.has_moderator_permission('branding')) WITH CHECK (public.has_moderator_permission('branding'));

CREATE POLICY "public_read_official_links" ON public.official_social_links FOR SELECT USING (is_active = true OR public.has_moderator_permission('redes-oficiales'));
CREATE POLICY "admin_write_official_links" ON public.official_social_links FOR ALL USING (public.has_moderator_permission('redes-oficiales')) WITH CHECK (public.has_moderator_permission('redes-oficiales'));

CREATE POLICY "public_read_currencies" ON public.currencies FOR SELECT USING (is_active = true OR public.has_moderator_permission('monedas-pagos'));
CREATE POLICY "admin_write_currencies" ON public.currencies FOR ALL USING (public.has_moderator_permission('monedas-pagos')) WITH CHECK (public.has_moderator_permission('monedas-pagos'));

CREATE POLICY "public_read_payment_methods" ON public.payment_methods FOR SELECT USING (is_active = true OR public.has_moderator_permission('monedas-pagos'));
CREATE POLICY "admin_write_payment_methods" ON public.payment_methods FOR ALL USING (public.has_moderator_permission('monedas-pagos')) WITH CHECK (public.has_moderator_permission('monedas-pagos'));

CREATE POLICY "public_read_support_tags" ON public.support_tags FOR SELECT USING (is_active = true OR public.has_moderator_permission('soporte'));
CREATE POLICY "admin_write_support_tags" ON public.support_tags FOR ALL USING (public.has_moderator_permission('soporte')) WITH CHECK (public.has_moderator_permission('soporte'));

CREATE POLICY "public_read_catalog" ON public.catalog_nodes FOR SELECT USING (is_active = true OR public.is_staff());
CREATE POLICY "super_admin_write_catalog" ON public.catalog_nodes FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- ----------------------------------------------------------------------------
-- Exclusivo SUPER_ADMIN (Roles, Permisos, Precios por Rango, Binance Config, APIs)
-- ----------------------------------------------------------------------------
CREATE POLICY "staff_read_tier_price_rules" ON public.tier_price_rules FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "super_admin_write_tier_price_rules" ON public.tier_price_rules FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

CREATE POLICY "read_own_or_admin_mod_perms" ON public.moderator_permissions FOR SELECT USING (moderator_user_id = auth.uid() OR public.is_super_admin());
CREATE POLICY "super_admin_write_mod_perms" ON public.moderator_permissions FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

CREATE POLICY "public_read_binance_pay_public" ON public.binance_pay_config FOR SELECT USING (true);
CREATE POLICY "super_admin_write_binance_pay" ON public.binance_pay_config FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

CREATE POLICY "staff_read_verified_binance_tx" ON public.verified_binance_tx FOR SELECT USING (user_id = auth.uid() OR public.has_moderator_permission('binance-pay'));
CREATE POLICY "super_admin_manage_api_providers" ON public.api_providers FOR ALL USING (public.has_moderator_permission('apis')) WITH CHECK (public.has_moderator_permission('apis'));
CREATE POLICY "staff_manage_provider_products" ON public.provider_products FOR ALL USING (public.has_moderator_permission('apis')) WITH CHECK (public.has_moderator_permission('apis'));
CREATE POLICY "staff_manage_stock" ON public.stock_items FOR ALL USING (public.has_moderator_permission('stock')) WITH CHECK (public.has_moderator_permission('stock'));
CREATE POLICY "staff_manage_sandbox" ON public.sandbox_test_runs FOR ALL USING (public.has_moderator_permission('laboratorio')) WITH CHECK (public.has_moderator_permission('laboratorio'));
CREATE POLICY "staff_manage_coupons" ON public.coupon_codes FOR ALL USING (public.has_moderator_permission('cupones')) WITH CHECK (public.has_moderator_permission('cupones'));
CREATE POLICY "staff_manage_notif_templates" ON public.notification_templates FOR ALL USING (public.has_moderator_permission('notificaciones')) WITH CHECK (public.has_moderator_permission('notificaciones'));
CREATE POLICY "super_admin_read_audit_logs" ON public.audit_logs FOR SELECT USING (public.is_super_admin());

-- ----------------------------------------------------------------------------
-- Perfiles, Billetera, Pedidos, Notificaciones y Soporte por Usuario
-- ----------------------------------------------------------------------------
CREATE POLICY "read_own_or_staff_profile" ON public.user_profiles FOR SELECT USING (user_id = auth.uid() OR public.is_staff());
CREATE POLICY "update_own_display_name" ON public.user_profiles FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid() AND base_role = public.get_user_role(auth.uid()));
CREATE POLICY "super_admin_manage_profiles" ON public.user_profiles FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

CREATE POLICY "read_own_or_staff_wallet" ON public.wallet_balances FOR SELECT USING (user_id = auth.uid() OR public.is_staff());
CREATE POLICY "read_own_or_staff_wallet_tx" ON public.wallet_transactions FOR SELECT USING (user_id = auth.uid() OR public.is_staff());

CREATE POLICY "read_own_or_staff_orders" ON public.orders FOR SELECT USING (user_id = auth.uid() OR public.has_moderator_permission('pedidos'));
CREATE POLICY "staff_update_orders" ON public.orders FOR UPDATE USING (public.has_moderator_permission('pedidos')) WITH CHECK (public.has_moderator_permission('pedidos'));

CREATE POLICY "read_own_notifications" ON public.notification_messages FOR SELECT USING (recipient_id = auth.uid() OR public.has_moderator_permission('notificaciones'));
CREATE POLICY "mark_own_notifications_read" ON public.notification_messages FOR UPDATE USING (recipient_id = auth.uid()) WITH CHECK (recipient_id = auth.uid());

CREATE POLICY "read_own_or_staff_tickets" ON public.support_tickets FOR SELECT USING (user_id = auth.uid() OR public.has_moderator_permission('soporte'));
CREATE POLICY "create_own_tickets" ON public.support_tickets FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "update_own_or_staff_tickets" ON public.support_tickets FOR UPDATE USING (user_id = auth.uid() OR public.has_moderator_permission('soporte'));

CREATE POLICY "read_own_or_staff_support_messages" ON public.support_messages FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.support_tickets t
    WHERE t.id = ticket_id AND (t.user_id = auth.uid() OR public.has_moderator_permission('soporte'))
  )
);
CREATE POLICY "insert_own_or_staff_support_messages" ON public.support_messages FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.support_tickets t
    WHERE t.id = ticket_id AND (t.user_id = auth.uid() OR public.has_moderator_permission('soporte'))
  )
);

-- ----------------------------------------------------------------------------
-- Mini Red Social (/comunidad)
-- ----------------------------------------------------------------------------
CREATE POLICY "public_read_active_stories" ON public.admin_stories FOR SELECT USING (expires_at > now() OR public.is_staff());
CREATE POLICY "staff_manage_stories" ON public.admin_stories FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY "public_read_social_posts" ON public.social_posts FOR SELECT USING (true);
CREATE POLICY "staff_manage_social_posts" ON public.social_posts FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY "public_read_post_likes" ON public.post_likes FOR SELECT USING (true);
CREATE POLICY "auth_manage_own_likes" ON public.post_likes FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "auth_delete_own_likes" ON public.post_likes FOR DELETE USING (user_id = auth.uid());

CREATE POLICY "public_read_post_comments" ON public.post_comments FOR SELECT USING (true);
CREATE POLICY "auth_insert_own_comments" ON public.post_comments FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "auth_delete_own_or_staff_comments" ON public.post_comments FOR DELETE USING (user_id = auth.uid() OR public.is_staff());

-- ----------------------------------------------------------------------------
-- Supabase Storage Buckets & Policies
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('catalog', 'catalog', true),
  ('branding', 'branding', true),
  ('social-stories', 'social-stories', true),
  ('support-media', 'support-media', false),
  ('receipts', 'receipts', false)
ON CONFLICT (id) DO NOTHING;

-- Public read buckets
CREATE POLICY "public_read_catalog_bucket" ON storage.objects FOR SELECT USING (bucket_id IN ('catalog', 'branding', 'social-stories'));
CREATE POLICY "staff_write_public_buckets" ON storage.objects FOR ALL USING (bucket_id IN ('catalog', 'branding', 'social-stories') AND public.is_staff()) WITH CHECK (bucket_id IN ('catalog', 'branding', 'social-stories') AND public.is_staff());

-- Private receipts bucket (owner folder <user_id>/* or staff)
CREATE POLICY "auth_upload_own_receipt" ON storage.objects FOR INSERT WITH CHECK (
  bucket_id = 'receipts' AND auth.uid() IS NOT NULL AND (storage.foldername(name))[1] = auth.uid()::text
);
CREATE POLICY "owner_or_staff_read_receipt" ON storage.objects FOR SELECT USING (
  bucket_id = 'receipts' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.has_moderator_permission('pedidos'))
);

-- Private support-media bucket
CREATE POLICY "auth_upload_own_support_media" ON storage.objects FOR INSERT WITH CHECK (
  bucket_id = 'support-media' AND auth.uid() IS NOT NULL AND (storage.foldername(name))[1] = auth.uid()::text
);
CREATE POLICY "owner_or_staff_read_support_media" ON storage.objects FOR SELECT USING (
  bucket_id = 'support-media' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.has_moderator_permission('soporte'))
);

-- ----------------------------------------------------------------------------
-- Realtime Publications
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_table text;
  v_tables text[] := ARRAY[
    'orders', 'social_posts', 'post_likes', 'post_comments',
    'notification_messages', 'support_tickets', 'support_messages',
    'p2p_price_config', 'binance_pay_config', 'admin_stories'
  ];
BEGIN
  FOREACH v_table IN ARRAY v_tables LOOP
    BEGIN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_table);
    EXCEPTION WHEN duplicate_object THEN
      NULL;
    END;
  END LOOP;
END;
$$;
