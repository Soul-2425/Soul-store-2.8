# 09 — Cookies y Almacenamiento Local

| Nombre / Tipo | Finalidad | Duración | Seguridad |
| :--- | :--- | :--- | :--- |
| `sb-*-auth-token` (Cookies Supabase SSR) | Mantener sesión JWT autenticada entre cliente y Server Components. | Según política de sesión / refresh token | `HttpOnly`, `SameSite=Lax`, `Secure` en HTTPS |
| `soul_currency_pref` (Cookie / LocalStorage — previsto) | Recordar país y moneda seleccionada (`VES`, `MXN`, `USDT`) en `CurrencyCountrySelector`. | 30 días | No sensible (`SameSite=Lax`) |
