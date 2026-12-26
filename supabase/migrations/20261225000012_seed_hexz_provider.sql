-- Seed idempotente del proveedor oficial Hexz Recargas API v1
INSERT INTO public.api_providers (
  name,
  base_url,
  api_key_secret_ref,
  adapter_code,
  is_active
)
SELECT
  'Hexz Recargas',
  'https://hexzrecargas.com/api/v1',
  'env:HEXZ_API_KEY',
  'HEXZ_RECARGAS',
  true
WHERE NOT EXISTS (
  SELECT 1
  FROM public.api_providers
  WHERE adapter_code = 'HEXZ_RECARGAS'
     OR lower(base_url) LIKE '%hexzrecargas.com%'
);
