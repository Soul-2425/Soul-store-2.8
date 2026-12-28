import { NextResponse } from "next/server";
import { createAdminSupabaseClient, hasAdminServiceRole } from "@/lib/supabase/admin";
import { createOrderSchema } from "@/lib/validators/schemas";
import { enforceRateLimit, getAuthContext, getClientIp } from "@/lib/security/auth-guard";
import { encryptSensitiveText } from "@/lib/security/encryption";
import { hashCouponCode, isValidCouponFormat } from "@/lib/security/hmac";
import {
  calculateAuthoritativePrice,
  resolveExchangeRate,
  resolveUnitPriceUsd,
  type PricingGrade,
  type PricingRole,
} from "@/lib/pricing/engine";
import { dispatchNotification, notifyStaffNewOrder } from "@/lib/services/notifications";
import { executeAutoFulfillment } from "@/lib/services/fulfillment";

export async function POST(request: Request) {
  try {
    if (!hasAdminServiceRole()) {
      console.error("[orders/create] Falta SUPABASE_SERVICE_ROLE_KEY en el entorno del servidor.");
      return NextResponse.json(
        { error: "Servicio temporalmente no disponible. Intenta nuevamente en unos minutos o contacta a soporte." },
        { status: 503 }
      );
    }

    const ip = getClientIp(request);
    const allowed = await enforceRateLimit(`orders:create:${ip}`, 15, 60);
    if (!allowed) {
      return NextResponse.json(
        { error: "Demasiadas solicitudes. Intenta nuevamente en un minuto." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos de pedido inválidos", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const authCtx = await getAuthContext();
    const admin = createAdminSupabaseClient();

    // 1. Verificar nodo de catálogo activo
    const { data: node } = await admin
      .from("catalog_nodes")
      .select("*")
      .eq("id", input.catalogNodeId)
      .eq("is_active", true)
      .single();

    if (!node) {
      return NextResponse.json({ error: "Producto no encontrado o inactivo." }, { status: 404 });
    }

    // 2. Si usa Stock en Almacenamiento, verificar disponibilidad real
    if (node.uses_stock_storage) {
      const { count } = await admin
        .from("stock_items")
        .select("id", { count: "exact", head: true })
        .eq("catalog_node_id", node.id)
        .eq("status", "AVAILABLE");

      if (!count || count < 1) {
        return NextResponse.json(
          { error: "Producto temporalmente sin stock disponible en bodega digital." },
          { status: 409 }
        );
      }
    }

    // 3. Validar existencia real del comprobante en Storage y anti-duplicidad SHA-256
    if (!input.useWalletBalance) {
      if (
        !input.paymentReceiptKey ||
        input.paymentReceiptKey.startsWith("WALLET") ||
        input.paymentReceiptKey.includes("..")
      ) {
        return NextResponse.json(
          { error: "El comprobante de pago subido es obligatorio y debe ser válido." },
          { status: 400 }
        );
      }

      if (authCtx && !input.paymentReceiptKey.startsWith(`${authCtx.userId}/`)) {
        return NextResponse.json(
          { error: "Ruta de comprobante no corresponde al usuario autenticado." },
          { status: 403 }
        );
      }

      const { data: signedCheck, error: receiptErr } = await admin.storage
        .from("receipts")
        .createSignedUrl(input.paymentReceiptKey, 60);

      if (receiptErr || !signedCheck?.signedUrl) {
        return NextResponse.json(
          { error: "No se encontró el archivo de comprobante en el servidor. Súbelo nuevamente." },
          { status: 400 }
        );
      }
    }

    if (input.receiptSha256) {
      const { data: dup } = await admin
        .from("orders")
        .select("order_number")
        .eq("receipt_sha256", input.receiptSha256)
        .maybeSingle();

      if (dup) {
        return NextResponse.json(
          { error: "Este comprobante de pago ya fue utilizado en otra orden." },
          { status: 409 }
        );
      }
    }

    // 4. Resolver precio autoritativo por Rol + Grado + Tasa P2P + Cupón
    const role: PricingRole =
      authCtx?.profile.base_role === "RESELLER" ? "RESELLER" : "CUSTOMER";
    const grade: PricingGrade = (authCtx?.profile.tier_grade as PricingGrade) ?? "GRADE_4";

    const normalizedCurrency = input.currencyCode.toUpperCase();
    const [{ data: tierRules }, { data: p2pConfig }, { data: currencyRow }] = await Promise.all([
      admin
        .from("tier_price_rules")
        .select("*")
        .eq("catalog_node_id", node.id)
        .eq("target_role", role)
        .eq("target_grade", grade)
        .in("currency_code", ["USD", normalizedCurrency]),
      admin.from("p2p_price_config").select("*").eq("id", 1).single(),
      admin
        .from("currencies")
        .select("*")
        .eq("code", normalizedCurrency)
        .eq("is_active", true)
        .maybeSingle(),
    ]);

    const usdTierRule = (tierRules ?? []).find((r) => r.currency_code === "USD") ?? null;
    const localCurrencyRule =
      normalizedCurrency !== "USD" && normalizedCurrency !== "USDT"
        ? (tierRules ?? []).find((r) => r.currency_code === normalizedCurrency) ?? null
        : null;
    const localFixedRule = localCurrencyRule?.is_fixed_local ? localCurrencyRule : null;
    const localP2pUsdtRule =
      localCurrencyRule && !localCurrencyRule.is_fixed_local ? localCurrencyRule : null;

    if (!p2pConfig) {
      return NextResponse.json({ error: "Tasas P2P no configuradas." }, { status: 500 });
    }

    let validCoupon = null;
    if (input.couponCode && isValidCouponFormat(input.couponCode)) {
      const codeHash = hashCouponCode(input.couponCode);
      const { data: coupon } = await admin
        .from("coupon_codes")
        .select("*")
        .eq("code_hash", codeHash)
        .eq("is_active", true)
        .maybeSingle();

      const notExpired = !coupon?.expires_at || new Date(coupon.expires_at) > new Date();
      const hasUses = !coupon?.max_uses || coupon.current_uses < coupon.max_uses;

      if (coupon && notExpired && hasUses) {
        // Consumo atómico para evitar condición de carrera en cupones limitados
        const { data: consumed } = await admin.rpc("consume_coupon_use", {
          p_coupon_id: coupon.id,
        });
        if (consumed) {
          validCoupon = coupon;
        }
      }
    }

    const baseUsd = resolveUnitPriceUsd({
      node,
      role,
      grade,
      tierRule: localP2pUsdtRule ?? usdTierRule,
    });
    const exchangeRate = resolveExchangeRate(
      input.currencyCode,
      p2pConfig,
      currencyRow?.exchange_rate_to_usd ?? 1
    );
    const pricing = calculateAuthoritativePrice({
      baseUsd,
      currencyCode: input.currencyCode,
      exchangeRate,
      coupon: validCoupon,
      fixedLocalPrice: localFixedRule ? Number(localFixedRule.price_usd) : null,
    });

    // 5. Generar correlativo atómico Soul-000000
    const { data: orderNumber, error: seqErr } = await admin.rpc("next_order_number");
    if (seqErr || !orderNumber) {
      return NextResponse.json({ error: "No se pudo generar el número de orden." }, { status: 500 });
    }

    // 6. Si paga con billetera interna, debitar atómicamente
    let paidByWallet = false;
    if (input.useWalletBalance) {
      if (!authCtx) {
        return NextResponse.json(
          { error: "Debes iniciar sesión para pagar con billetera interna." },
          { status: 401 }
        );
      }

      const { data: debitRes } = await admin.rpc("debit_wallet_for_order", {
        p_user_id: authCtx.userId,
        p_amount_usd: pricing.finalUsd,
        p_order_number: orderNumber,
      });

      const debitRow = Array.isArray(debitRes) ? debitRes[0] : null;
      if (!debitRow?.success) {
        return NextResponse.json(
          { error: "Saldo insuficiente en billetera interna." },
          { status: 402 }
        );
      }
      paidByWallet = true;
    }

    const encryptedCreds = encryptSensitiveText(JSON.stringify(input.serviceCredentials));

    // 7. Insertar orden (service_credentials vacío en claro; solo persiste cifrado AES-256-GCM)
    const { data: order, error: insertErr } = await admin
      .from("orders")
      .insert({
        order_number: orderNumber,
        user_id: authCtx?.userId ?? null,
        status: paidByWallet ? "PROCESSING" : "NEW_ORDER",
        customer_name: input.customerName,
        customer_email: input.customerEmail,
        product_name: node.name,
        currency_code: pricing.currencyCode,
        country_code: input.countryCode.toUpperCase(),
        unit_price_usd: pricing.baseUsd,
        exchange_rate_applied: pricing.exchangeRate,
        discount_applied: pricing.discountUsd,
        price: pricing.finalLocalPrice,
        coupon_id: validCoupon?.id ?? null,
        catalog_node_id: node.id,
        payment_method: paidByWallet ? "WALLET_BALANCE" : input.paymentMethod,
        payment_reference: input.paymentReference ?? null,
        payment_receipt_key: paidByWallet ? "WALLET_INTERNAL" : input.paymentReceiptKey,
        receipt_sha256: input.receiptSha256 ?? null,
        service_credentials: {} as Record<string, never>,
        service_credentials_encrypted: encryptedCreds,
        is_auto_verified: paidByWallet,
      })
      .select("*")
      .single();

    if (insertErr || !order) {
      return NextResponse.json(
        { error: insertErr?.message ?? "No se pudo crear la orden." },
        { status: 500 }
      );
    }

    // 8. Notificación al cliente y Push a todos los Admins/Moderadores
    if (authCtx?.userId) {
      await dispatchNotification({
        recipientId: authCtx.userId,
        channel: "ORDERS",
        eventKey: paidByWallet ? "CLIENT_ORDER_PROCESSING" : "CLIENT_ORDER_NEW",
        orderNumber: order.order_number,
        variables: {
          cliente: order.customer_name,
          orden: order.order_number,
          juego: order.product_name,
          precio: `${order.price} ${order.currency_code}`,
          pais: order.country_code,
        },
      });
    }

    await notifyStaffNewOrder(order);

    // 9. Si se pagó automáticamente con billetera, intentar auto-entrega inmediata
    let fulfillment = null;
    if (paidByWallet) {
      fulfillment = await executeAutoFulfillment(order.order_number);
    }

    return NextResponse.json(
      {
        ok: true,
        orderNumber: order.order_number,
        status: fulfillment?.completed ? "COMPLETED" : order.status,
        pricing,
        fulfillment,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error interno al crear pedido." },
      { status: 500 }
    );
  }
}
