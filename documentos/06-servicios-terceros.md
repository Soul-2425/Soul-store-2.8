# 06 — Servicios de Terceros

| Servicio | Función | Variables de Entorno Relacionadas |
| :--- | :--- | :--- |
| **Supabase Cloud** (`kyannwxshqlrvuegkejr`) | PostgreSQL, RLS, Auth, Storage, Realtime y Vault | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_DB_PASSWORD`, `SUPABASE_PROJECT_REF` |
| **Vercel** | Hosting Next.js, Edge CDN y Cron Jobs | `CRON_SECRET` |
| **Micro-Relay IP Fija** (Railway / Fly.io / VPS — pendiente Fase Final) | Salida con IP estática para whitelist de Binance Pay | `BINANCE_RELAY_URL`, `BINANCE_RELAY_SECRET` |
