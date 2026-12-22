import { z } from "zod";

export const createOrderSchema = z.object({
  catalogNodeId: z.string().uuid(),
  customerName: z.string().trim().min(2).max(120),
  customerEmail: z.string().trim().email(),
  currencyCode: z.string().trim().min(2).max(10),
  countryCode: z.string().trim().min(2).max(5),
  paymentMethod: z.string().trim().min(2).max(80),
  paymentReference: z.string().trim().max(120).optional(),
  paymentReceiptKey: z.string().trim().min(3, "El comprobante de pago es estrictamente obligatorio."),
  receiptSha256: z.string().trim().length(64).optional(),
  couponCode: z.string().trim().max(60).optional(),
  useWalletBalance: z.boolean().optional().default(false),
  serviceCredentials: z.record(z.string(), z.unknown()).default({}),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum(["NEW_ORDER", "PROCESSING", "COMPLETED", "REJECTED"]),
  triggerAutoFulfillment: z.boolean().optional().default(false),
});

export const updateP2PConfigSchema = z.object({
  modo_automatico: z.boolean(),
  tasa_ves: z.number().positive().optional(),
  tasa_mxn: z.number().positive().optional(),
});

export const verifyBinancePaySchema = z.object({
  transactionId: z.string().trim().min(4).max(64),
  flowType: z.enum(["ORDER_CHECKOUT", "WALLET_DEPOSIT"]),
  orderNumber: z.string().trim().optional(),
  expectedAmountUsd: z.number().positive(),
  sourceType: z.enum(["MANUAL_ID", "OCR_SCREENSHOT"]).default("MANUAL_ID"),
  sandboxMode: z.boolean().optional().default(false),
});

export const validateCouponSchema = z.object({
  code: z.string().trim().min(5).max(60),
});

export const createCouponSchema = z.object({
  code: z.string().trim().min(5).max(60),
  targetRole: z.enum(["CUSTOMER", "RESELLER"]),
  targetGrade: z.enum(["GRADE_4", "GRADE_3", "GRADE_2", "GRADE_1", "SPECIAL"]),
  benefitType: z.enum([
    "SINGLE_USE",
    "SINGLE_PURCHASE_DISCOUNT",
    "MULTI_PURCHASE_DISCOUNT",
    "TIME_LIMITED",
    "FIXED_PRICE_PERMANENT",
  ]),
  discountPercent: z.number().min(0).max(100).nullable().optional(),
  maxUses: z.number().int().positive().nullable().optional(),
  expiresAt: z.string().datetime().nullable().optional(),
});

export const addStockItemsSchema = z.object({
  catalogNodeId: z.string().uuid(),
  items: z.array(z.string().trim().min(1)).min(1).max(200),
  notes: z.string().trim().max(300).optional(),
});

export const runSandboxTestSchema = z.object({
  testType: z.enum(["API_ONLY", "PAYMENT_VERIFIER_ONLY", "SYNC_PAYMENT_TO_API"]),
  paymentVerifierCode: z.enum(["BINANCE_PAY_USDT", "VES_MANUAL", "MXN_MANUAL"]).optional(),
  catalogNodeId: z.string().uuid().optional(),
  providerId: z.string().uuid().optional(),
  testInputPayload: z.record(z.string(), z.unknown()).default({}),
});
