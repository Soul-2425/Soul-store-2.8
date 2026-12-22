# 05 — APIs de Terceros

> **Regla de seguridad:** Solo se documentan nombres de variables de entorno, nunca llaves reales.
> **Estado:** Todas las integraciones productivas de recargas y Binance Pay permanecen desactivadas (`ENABLE_LIVE_*=false`) hasta finalizar frontend + backend y recibir autorización explícita.

| Proveedor | Propósito | Endpoints Previstos | Variables de Entorno |
| :--- | :--- | :--- | :--- |
| **Binance P2P** | Consulta de tasas promedio VES y MXN (top 10 ofertas) | API pública P2P Binance | `CRON_SECRET` |
| **Binance Pay Core API** | Verificación automática de pagos USDT vía relay IP fija | `GET /sapi/v1/pay/transactions` | `BINANCE_RELAY_URL`, `BINANCE_RELAY_SECRET`, `ENABLE_LIVE_BINANCE_PAY` |
| **Proveedores de Recargas** | Sincronización de catálogo y auto-fulfillment | Configurables por proveedor en `api_providers` | `MASTER_ENCRYPTION_KEY`, `ENABLE_LIVE_PROVIDER_APIS` |
