"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Gift, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { ActionButton } from "@/components/ui/action-button";

const COUNTRIES = [
  { code: "", label: "Seleccionar país (Opcional)" },
  { code: "VE", label: "🇻🇪 Venezuela" },
  { code: "MX", label: "🇲🇽 México" },
  { code: "CO", label: "🇨🇴 Colombia" },
  { code: "PE", label: "🇵🇪 Perú" },
  { code: "CL", label: "🇨🇱 Chile" },
  { code: "AR", label: "🇦🇷 Argentina" },
  { code: "EC", label: "🇪🇨 Ecuador" },
  { code: "US", label: "🇺🇸 Estados Unidos" },
  { code: "ES", label: "🇪🇸 España" },
  { code: "OTHER", label: "🌐 Otro" },
];

export default function RegistroPage() {
  const router = useRouter();

  // Obligatorios
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Opcionales
  const [nickname, setNickname] = useState("");
  const [countryCode, setCountryCode] = useState("");
  const [age, setAge] = useState("");
  const [referralCode, setReferralCode] = useState("");
  const [referralPreview, setReferralPreview] = useState<string | null>(null);
  const [validatingRef, setValidatingRef] = useState(false);

  const [loading, setLoading] = useState(false);

  const handleValidateReferral = async () => {
    const code = referralCode.trim();
    if (!code) {
      setReferralPreview(null);
      return;
    }
    setValidatingRef(true);
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();
      if (!res.ok || !data.valid) {
        setReferralPreview(null);
        toast.error(data.error ?? "Código de referido inválido");
        return;
      }
      const c = data.coupon;
      const summary = `Beneficio activo: ${c.targetRole} · ${c.targetGrade}${
        c.discountPercent ? ` · ${c.discountPercent}% OFF` : ""
      }`;
      setReferralPreview(summary);
      toast.success("Código de referido verificado");
    } finally {
      setValidatingRef(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();

    if (password !== confirmPassword) {
      toast.error("Las contraseñas no coinciden. Verifica ambos campos.");
      return;
    }

    const cleanWhatsapp = whatsapp.replace(/\s+/g, "").trim();
    if (!/^\+?[0-9]{8,16}$/.test(cleanWhatsapp)) {
      toast.error("Ingresa un número de WhatsApp válido (ej. +584121234567).");
      return;
    }

    if (age.trim()) {
      const numAge = Number(age);
      if (!Number.isInteger(numAge) || numAge < 13 || numAge > 120) {
        toast.error("La edad debe ser un número entre 13 y 120.");
        return;
      }
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data: signUpData, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            display_name: displayName.trim(),
            whatsapp: cleanWhatsapp,
            nickname: nickname.trim() || null,
            country_code: countryCode || null,
            age: age.trim() ? Number(age) : null,
            referral_code_submitted: referralCode.trim() || null,
          },
        },
      });
      if (error) throw error;

      if (referralCode.trim() && signUpData.user?.id) {
        await fetch("/api/auth/apply-referral", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId: signUpData.user.id,
            referralCode: referralCode.trim(),
          }),
        });
      }

      toast.success("Cuenta creada exitosamente. Revisa tu correo o inicia sesión.");
      router.push("/login");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo registrar");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-10">
      <div className="border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6 sm:p-8">
        <span className="font-mono text-xs uppercase tracking-widest text-[var(--accent-pink)]">
          Nueva Cuenta · Soul Store
        </span>
        <h1 className="mt-1 font-[var(--font-display)] text-[clamp(1.75rem,3.5vw,2.25rem)] font-bold text-[var(--ink-primary)]">
          Crear Cuenta
        </h1>

        <form onSubmit={handleRegister} className="mt-6 space-y-5">
          {/* Campos Obligatorios */}
          <div className="space-y-4">
            <p className="border-b border-[var(--border-hairline)] pb-1.5 font-mono text-[11px] uppercase tracking-wider text-[var(--accent-yellow)]">
              Datos Obligatorios
            </p>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="font-mono text-xs uppercase text-[var(--ink-muted)]">
                  Nombre *
                </span>
                <input
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Tu nombre completo"
                  className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="font-mono text-xs uppercase text-[var(--ink-muted)]">
                  Correo *
                </span>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="correo@ejemplo.com"
                  className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
                />
              </label>
            </div>

            <label className="block space-y-1.5">
              <span className="flex items-center gap-1.5 font-mono text-xs uppercase text-[var(--ink-muted)]">
                <MessageCircle className="h-3.5 w-3.5 text-[var(--accent-yellow)]" />
                <span>WhatsApp (con código de país) *</span>
              </span>
              <input
                required
                type="tel"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="+58 412 1234567"
                className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-sm text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="font-mono text-xs uppercase text-[var(--ink-muted)]">
                  Contraseña *
                </span>
                <input
                  required
                  minLength={6}
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="font-mono text-xs uppercase text-[var(--ink-muted)]">
                  Verificar Contraseña *
                </span>
                <input
                  required
                  minLength={6}
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repite tu contraseña"
                  className={`w-full rounded-[var(--radius-control)] border bg-[var(--surface-base)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:outline-none ${
                    confirmPassword && confirmPassword !== password
                      ? "border-[var(--accent-primary)]"
                      : "border-[var(--border-hairline)] focus:border-[var(--accent-yellow)]"
                  }`}
                />
              </label>
            </div>
          </div>

          {/* Campos Opcionales */}
          <div className="space-y-4 pt-2">
            <p className="border-b border-[var(--border-hairline)] pb-1.5 font-mono text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
              Datos Opcionales
            </p>

            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block space-y-1.5">
                <span className="font-mono text-xs uppercase text-[var(--ink-muted)]">
                  Nickname
                </span>
                <input
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="Ej. SoulPlayer"
                  className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent-pink)] focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="font-mono text-xs uppercase text-[var(--ink-muted)]">País</span>
                <select
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent-pink)] focus:outline-none"
                >
                  {COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code} className="bg-[#141418] text-[#fafafa]">
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="font-mono text-xs uppercase text-[var(--ink-muted)]">Edad</span>
                <input
                  type="number"
                  min={13}
                  max={120}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="Ej. 22"
                  className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 font-mono text-sm tabular-nums text-[var(--ink-primary)] focus:border-[var(--accent-pink)] focus:outline-none"
                />
              </label>
            </div>

            {/* Código de Referidos soul- */}
            <div className="space-y-2 border border-[var(--border-hairline)] bg-[var(--surface-base)] p-3.5">
              <span className="flex items-center gap-1.5 font-mono text-xs uppercase text-[var(--accent-pink)]">
                <Gift className="h-3.5 w-3.5" />
                <span>Código de Referidos (Opcional)</span>
              </span>
              <div className="flex gap-2">
                <input
                  value={referralCode}
                  onChange={(e) => {
                    setReferralCode(e.target.value);
                    if (referralPreview) setReferralPreview(null);
                  }}
                  placeholder="soul-invitacion"
                  className="flex-1 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 font-mono text-xs text-[var(--ink-primary)] focus:border-[var(--accent-pink)] focus:outline-none"
                />
                <ActionButton
                  variant="hairline"
                  className="px-3 py-2 text-xs"
                  disabled={validatingRef || !referralCode.trim()}
                  onClick={handleValidateReferral}
                >
                  {validatingRef ? "..." : "Validar"}
                </ActionButton>
              </div>
              {referralPreview && (
                <p className="flex items-center gap-1.5 font-mono text-xs text-[var(--accent-yellow)]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{referralPreview}</span>
                </p>
              )}
            </div>
          </div>

          <ActionButton type="submit" variant="highlight" disabled={loading} className="w-full py-3">
            {loading ? "Creando cuenta..." : "Registrarme en Soul Store"}
          </ActionButton>
        </form>

        <p className="mt-5 border-t border-[var(--border-hairline)] pt-4 text-xs text-[var(--ink-muted)]">
          ¿Ya tienes cuenta?{" "}
          <Link href="/login" className="text-[var(--accent-yellow)] hover:underline">
            Inicia sesión
          </Link>
        </p>
      </div>
    </main>
  );
}
