-- Separación administrativa del catálogo en 2 secciones: MANUAL y API (ambas visibles al público)
ALTER TABLE public.catalog_nodes
  ADD COLUMN IF NOT EXISTS catalog_source text NOT NULL DEFAULT 'MANUAL'
  CHECK (catalog_source IN ('MANUAL', 'API'));

UPDATE public.catalog_nodes
SET catalog_source = 'API'
WHERE provider_id IS NOT NULL OR is_auto_fulfillment = true;

CREATE INDEX IF NOT EXISTS idx_catalog_nodes_source
  ON public.catalog_nodes (catalog_source, parent_id);
