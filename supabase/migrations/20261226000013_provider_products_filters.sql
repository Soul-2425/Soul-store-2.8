-- Campos de filtrado oficial del catálogo de proveedores (Hexz Recargas: game, section, in_stock, status)
ALTER TABLE public.provider_products
  ADD COLUMN IF NOT EXISTS game_id text,
  ADD COLUMN IF NOT EXISTS game_name text,
  ADD COLUMN IF NOT EXISTS section text,
  ADD COLUMN IF NOT EXISTS in_stock boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS provider_status text NOT NULL DEFAULT 'available',
  ADD COLUMN IF NOT EXISTS list_price numeric(12,4),
  ADD COLUMN IF NOT EXISTS store_price numeric(12,4);

CREATE INDEX IF NOT EXISTS idx_provider_products_filters
  ON public.provider_products (provider_id, game_id, section, in_stock);
