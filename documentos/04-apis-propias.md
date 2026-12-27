# 04 — APIs Propias (Route Handlers & RPCs)

## Route Handlers Implementados (`src/app/api/*`)

| Método | Ruta | Auth | Propósito |
| :--- | :--- | :--- | :--- |
| `GET/POST` | `/api/cron/sync-p2p-rates` | `Bearer CRON_SECRET` | Actualiza tasas VES/MXN desde Binance P2P (top 10) si `modo_automatico = true`. |
| `GET/POST` | `/api/cron/cleanup-stories` | `Bearer CRON_SECRET` | Elimina `admin_stories` expiradas (24h) y limpia archivos en `social-stories`. |
| `POST` | `/api/orders/create` | Rate-limited / Sesión | Valida comprobante obligatorio, stock, precio autoritativo, cupón `soul-`, billetera interna y crea `Soul-000000`. |
| `GET/PATCH` | `/api/orders/[orderNumber]` | Dueño o Staff `pedidos` | Consulta detalle con Signed URL de comprobante + payload descifrado; actualiza estado, auto-entrega y notificaciones. |
| `GET/PATCH` | `/api/p2p` | Pública (GET) / Staff `p2p` (PATCH) | Consulta tasas y controla el suiche manual `modo_automatico` + tasas VES/MXN. |
| `POST` | `/api/binance-pay/verify` | Sesión + Rate-limit | Valida Transaction ID (sandbox/live bloqueado hasta autorización), ejecuta `redeem_binance_tx` y dispara entrega/billetera. |
| `POST` | `/api/binance-pay/ocr` | Sesión | Extrae Transaction ID, monto, divisa y fecha desde captura con `tesseract.js`. |
| `POST` | `/api/coupons/validate` | Rate-limited | Valida códigos `soul-` vía HMAC-SHA256 + `COUPON_SECRET_PEPPER`. |
| `POST` | `/api/auth/apply-referral` | Rate-limited | Vincula un código de referido `soul-` al registrarse (`linked_coupon_id`, rol, grado y beneficios). |
| `POST` | `/api/admin/coupons` | Staff `cupones` | Crea cupones cifrados guardando solo `code_hash` y `code_hint`. |
| `GET/POST` | `/api/admin/stock` | Staff `stock` | Consulta inventario y carga ítems cifrados con AES-256-GCM en `stock_items`. |
| `POST` | `/api/admin/providers/sync` | Staff `apis` | Sincroniza catálogo real de proveedores (`HEXZ_RECARGAS` / `MOCK_SANDBOX`) hacia `provider_products` por lotes. |
| `GET` | `/api/admin/providers/hexz/status` | Staff `apis` | Verifica conexión, cuenta, nivel y saldo USD disponible en Hexz Recargas API v1 (sin exponer `HEXZ_API_KEY`). |
| `POST` | `/api/admin/providers/hexz/validate-player` | Staff `apis` | Valida un ID de jugador contra `POST /player/validate` de Hexz Recargas. |
| `POST` | `/api/providers/hexz/validate-player` | Rate-limited (pública checkout) | Valida el ID de jugador del cliente desde el checkout directo contra Hexz (`POST /player/validate`) mostrando nickname y región sin exponer `HEXZ_API_KEY`. |
| `POST` | `/api/webhooks/hexz` | Firma `X-Hexz-Signature` (`HEXZ_WEBHOOK_SECRET`) | Recibe eventos de estado de órdenes de Hexz (`order.completed`, `order.failed`, etc.) y actualiza `orders`. |
| `POST/DELETE` | `/api/push/subscribe` | Sesión autenticada | Registra o elimina la suscripción Web Push (`push_subscriptions`) del dispositivo (teléfono/PC). |
| `POST` | `/api/push/test` | Sesión autenticada | Envía una notificación Push de prueba a la bandeja del teléfono/PC del usuario autenticado. |
| `POST` | `/api/notifications/event` | Sesión + Rate-limit + Rol (`soporte` en respuestas admin) | Dispara notificaciones en app + Web Push para eventos sociales (`SOCIAL_LIKE`, `SOCIAL_COMMENT` → admins) y mensajes de soporte validando propiedad del ticket y permisos de staff. |
| `POST` | `/api/admin/cache/revalidate` | Staff (`SUPER_ADMIN` / `MODERATOR`) | Purga instantáneamente los tags de Data Cache (`store-public`, `catalog-public`) tras cambios administrativos. |
| `GET/PATCH` | `/api/admin/users` | Exclusivo `SUPER_ADMIN` | Lista perfiles junto a su correo de `auth.users` y permite editar datos completos de cuenta (nombre, correo, WhatsApp, nickname, país, edad, rol, grado, precio fijo y cambio opcional de contraseña) con auditoría en `audit_logs`. |
| `POST` | `/api/sandbox/run` | Staff `laboratorio` | Ejecuta pruebas `API_ONLY`, `PAYMENT_VERIFIER_ONLY` y `SYNC_PAYMENT_TO_API`. |

## RPCs Atómicas en PostgreSQL
- `next_order_number()` — Correlativo atómico `Soul-000000` (exclusiva `service_role`).
- `dispatch_stock_item(uuid, text)` — Despacho concurrente con `FOR UPDATE SKIP LOCKED` (exclusiva `service_role`).
- `redeem_binance_tx(...)` — Idempotencia anti-reuso + acreditación atómica de `wallet_balances` + ledger `wallet_transactions` (exclusiva `service_role`).
- `debit_wallet_for_order(uuid, numeric, text)` — Débito atómico con ledger (exclusiva `service_role`).
- `consume_coupon_use(uuid)` — Incremento atómico de usos de cupón/referido con validación de vigencia y `max_uses` (exclusiva `service_role`).
- `check_rate_limit(text, int, int)` — Rate limiting en PostgreSQL sin Redis (exclusiva `service_role`, modo *fail-closed*).
- `girar_ruleta()`, `jugar_raspadito()`, `abrir_caja_misteriosa(text)`, `jugar_doble_o_nada(uuid, text)` — RPCs atómicas de Casino Soul con `FOR UPDATE` y validación del suiche `casino_publico`.
- `comprar_boleto_rifa(uuid, int)`, `reclamar_checkin_diario()`, `convertir_coins_a_bits(numeric)` — Rifas, racha diaria 1–7 y conversión unidireccional Soul Coins → Soul Bits (`1.00 = $1.00 USD`).
- `sortear_rifa(uuid)`, `reembolsar_rifa(uuid)`, `admin_ajustar_moneda_virtual(uuid, text, text, numeric, text)` — Operaciones administrativas auditadas.
