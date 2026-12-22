# 02 — Contexto Actual y Arquitectura

## Estado Vigente (21/12/2026)
- **Fase actual:** Fase 2 (Frontend completo y conexiones Frontend ↔ Backend) finalizada y verificada — **esperando autorización explícita del usuario en chat para la Fase Final (APIs de recargas y verificación real de Binance Pay)**.
- **Paleta oficial Soul Store (`src/styles/tokens.css`):** Fondo negro carbón (`#0f0f12` / `#18181d`), principal rojo 70% (`#e11d2e`) y amarillo 20% (`#facc15`), secundario blanco (`#fafafa`) y negro (`#09090b`), complementario rosado urbano (`#ff3b8d`).
- **Base de datos en Supabase Cloud (`kyannwxshqlrvuegkejr`):** 4 migraciones aplicadas, RLS estricta, 8 funciones/triggers atómicos, 5 buckets de Storage y Realtime habilitado.
- **Frontend + Backend Next.js:** Tienda pública (`/`), catálogo polimórfico (`/c/[slug]`) con checkout directo 1-a-1, seguimiento Realtime (`/orden/[orderNumber]`), auth (`/login`, `/registro`), billetera (`/billetera`), comunidad (`/comunidad`), notificaciones (`/notificaciones`), soporte (`/soporte`) y 15 paneles administrativos aislados (`/admin/*`).

## Decisiones de Arquitectura y Restricciones
1. **Aprobación por fase:** Cada fase requiere aprobación explícita del usuario en el chat antes de pasar a la siguiente (Entorno → Backend → Frontend y conexiones → APIs externas).
2. **Bloqueo de APIs externas:** Las API keys y conexiones productivas de proveedores de recargas y verificación real de Binance Pay NO se activan hasta finalizar frontend + backend y recibir autorización explícita (`ENABLE_LIVE_PROVIDER_APIS=false`, `ENABLE_LIVE_BINANCE_PAY=false`).
3. **Estrategia de Caché (sin Redis obligatorio):** Next.js Data Cache (`revalidateTag`) para catálogo/branding/tasas, caché en memoria TTL 5–10s en el micro-relay para Binance Pay y rate-limiting ligero en PostgreSQL.
4. **Seguridad:** Secretos únicamente en variables de entorno/Vault server-side; nunca expuestos al cliente ni en documentación.
