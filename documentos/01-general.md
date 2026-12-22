# 01 — Documentación General (Soul store v2.8)

## Propósito
**Soul store v2.8** es una plataforma E-Commerce Full-Stack TypeScript de servicios digitales con checkout directo 1-a-1, comprobante obligatorio, comunidad social aislada, centro de APIs de proveedores, sistema multidivisa P2P con suiche manual (VES/MXN/USDT), verificador automático de pagos Binance Pay (OCR + HMAC-SHA256 vía relay con IP fija), branding dinámico, cupones/referidos cifrados (`soul-`), bodega de stock digital cifrada, roles/grados granulares con precios por rango, centro de notificaciones y soporte en tiempo real tipo WhatsApp, y laboratorio de pruebas interno.

## Alcance y Módulos
- **Tienda y Catálogo Jerárquico:** `/`, `/c/[slug]`, `/orden/[orderNumber]`
- **Comunidad, Notificaciones, Soporte y Billetera:** `/comunidad`, `/notificaciones`, `/soporte`, `/billetera`
- **Paneles Administrativos Aislados:** `/admin/pedidos/*`, `/admin/catalogo`, `/admin/stock`, `/admin/apis`, `/admin/monedas-pagos`, `/admin/p2p`, `/admin/binance-pay`, `/admin/branding`, `/admin/redes-oficiales`, `/admin/cupones`, `/admin/roles`, `/admin/notificaciones`, `/admin/soporte`, `/admin/laboratorio`

## Instalación y Ejecución Local
1. Copiar `.env.example` a `.env.local` y completar las variables de entorno.
2. Instalar dependencias:
   ```powershell
   npm install
   ```
3. Ejecutar en desarrollo:
   ```powershell
   npm run dev
   ```
4. Verificar compilación de producción:
   ```powershell
   npm run build
   ```
