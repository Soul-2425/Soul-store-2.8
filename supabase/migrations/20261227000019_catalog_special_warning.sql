-- ============================================================================
-- Soul store v2.8 — Migration 019: Special Warning Modal per Catalog Node
-- Permite activar una advertencia emergente opcional en cualquier Categoría,
-- Subcategoría, Producto, Subproducto o Información/Compra.
-- ============================================================================

ALTER TABLE public.catalog_nodes
  ADD COLUMN IF NOT EXISTS warning_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS warning_title text,
  ADD COLUMN IF NOT EXISTS warning_message text;
