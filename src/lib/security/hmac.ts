import crypto from "node:crypto";

const COUPON_PREFIX = "soul-";

export function normalizeCouponCode(rawCode: string): string {
  return rawCode.trim().toLowerCase();
}

export function isValidCouponFormat(rawCode: string): boolean {
  const normalized = normalizeCouponCode(rawCode);
  return normalized.startsWith(COUPON_PREFIX) && /^soul-[a-z0-9_-]{3,40}$/.test(normalized);
}

export function hashCouponCode(rawCode: string): string {
  const pepper = process.env.COUPON_SECRET_PEPPER;
  if (!pepper) {
    throw new Error("COUPON_SECRET_PEPPER no está configurada en el servidor.");
  }
  const normalized = normalizeCouponCode(rawCode);
  return crypto.createHmac("sha256", pepper).update(normalized).digest("hex");
}

export function buildCouponHint(rawCode: string): string {
  const normalized = normalizeCouponCode(rawCode);
  const body = normalized.slice(COUPON_PREFIX.length);
  if (body.length <= 4) {
    return `${COUPON_PREFIX}***`;
  }
  return `${COUPON_PREFIX}${body.slice(0, 2)}***${body.slice(-2)}`;
}

export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
