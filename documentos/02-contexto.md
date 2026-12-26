# 02 — Contexto Actual y Arquitectura

## Estado Vigente (25/12/2026)
- **Fase actual:** Proveedor **Hexz Recargas API v1** integrado en `/admin/apis` con autenticación firmada HMAC-SHA256 (`HEXZ_API_KEY` en entorno servidor, `ENABLE_LIVE_PROVIDER_APIS=true`), sincronización real de catálogo, validación de ID de jugador y webhook `/api/webhooks/hexz`. **Binance Pay** sigue bloqueado (`ENABLE_LIVE_BINANCE_PAY=false`) hasta autorización explícita.
- **Paleta oficial Soul Energy & Casino Soul (`src/styles/tokens.css`):** Fondo carbón volcánico (`#0A0A0C`–`#0E0E12`) y superficies casino (`#0B0908`–`#141110`) con ambient glows `#FF2A4B`/`#E11D48` y `#FFB72B`/`#FACC15`, Rojo Soul (`#FF2D55`), Oro Alma (`#FFB72B`–`#FFD24D`), gradiente Soul Energy (`#FF2D55 → #FFA800`), glassmorphism, tarjetas redondeadas y botones/navbar cápsula `rounded-full`.
- **Base de datos en Supabase Cloud (`kyannwxshqlrvuegkejr`):** 12 migraciones aplicadas (incluyendo seed de `Hexz Recargas` en `api_providers`), RLS estricta, funciones/RPCs atómicos, 5 buckets de Storage y Realtime habilitado.
- **Frontend + Backend Next.js:** Tienda pública (`/`) con Vórtice 3D atómico y neblina descendente de entrada, **Casino Soul** (`/casino`) rediseñado con Ruleta VIP de 24 luces, tarjetas ilustradas y panel de saldo luminoso, catálogo polimórfico (`/c/[slug]`) con checkout directo 1-a-1, seguimiento Realtime (`/orden/[orderNumber]`), auth (`/login`, `/registro`), billetera (`/billetera`), comunidad (`/comunidad`), notificaciones (`/notificaciones`), soporte (`/soporte`) y paneles administrativos aislados (`/admin/*`, incluyendo `/admin/casino` y `/admin/monedas-virtuales`).

## Decisiones de Arquitectura y Restricciones
1. **Aprobación por fase:** Cada fase requiere aprobación explícita del usuario en el chat antes de pasar a la siguiente (Entorno → Backend → Frontend y conexiones → APIs externas).
2. **Bloqueo de APIs externas:** Las API keys y conexiones productivas de proveedores de recargas y verificación real de Binance Pay NO se activan hasta finalizar frontend + backend y recibir autorización explícita (`ENABLE_LIVE_PROVIDER_APIS=false`, `ENABLE_LIVE_BINANCE_PAY=false`).
3. **Estrategia de Caché (sin Redis obligatorio):** Next.js Data Cache (`revalidateTag`) para catálogo/branding/tasas, caché en memoria TTL 5–10s en el micro-relay para Binance Pay y rate-limiting ligero en PostgreSQL.
4. **Seguridad:** Secretos únicamente en variables de entorno/Vault server-side; nunca expuestos al cliente ni en documentación.
