# 05 — APIs de Terceros

> **Regla de seguridad:** Solo se documentan nombres de variables de entorno, nunca llaves reales.
> **Estado:** Proveedor **Hexz Recargas API v1** autorizado y conectado (`ENABLE_LIVE_PROVIDER_APIS=true`). **Binance Pay** permanece desactivado (`ENABLE_LIVE_BINANCE_PAY=false`) hasta autorización explícita.

| Proveedor | Propósito | Endpoints Previstos | Variables de Entorno |
| :--- | :--- | :--- | :--- |
| **Hexz Recargas API v1** | Consulta de saldo/cuenta, sincronización de catálogo, validación de ID de jugador, creación de recargas automáticas y webhooks firmados HMAC-SHA256 | `GET /health`, `GET /account`, `GET /balance`, `GET /catalog`, `POST /player/validate`, `POST /orders` (`https://hexzrecargas.com/api/v1`) | `HEXZ_API_KEY`, `HEXZ_WEBHOOK_SECRET`, `ENABLE_LIVE_PROVIDER_APIS` |
| **Binance P2P** | Consulta de tasas promedio VES y MXN (top 10 ofertas) | API pública P2P Binance | `CRON_SECRET` |
| **Binance Pay Core API** | Verificación automática de pagos USDT vía relay IP fija | `GET /sapi/v1/pay/transactions` | `BINANCE_RELAY_URL`, `BINANCE_RELAY_SECRET`, `ENABLE_LIVE_BINANCE_PAY` |
| **Otros Proveedores de Recargas** | Sincronización de catálogo y auto-fulfillment | Configurables por proveedor en `api_providers` | `MASTER_ENCRYPTION_KEY`, `ENABLE_LIVE_PROVIDER_APIS` |
