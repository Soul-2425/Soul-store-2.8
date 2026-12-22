"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { ActionButton } from "@/components/ui/action-button";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      toast.success("Sesión iniciada");
      router.refresh();
      router.push("/");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Credenciales inválidas");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
      <div className="border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6">
        <span className="font-mono text-xs uppercase tracking-widest text-[var(--accent-yellow)]">
          Acceso Soul Store
        </span>
        <h1 className="mt-1 font-[var(--font-display)] text-3xl font-bold text-[var(--ink-primary)]">
          Iniciar Sesión
        </h1>

        <form onSubmit={handleLogin} className="mt-6 space-y-4">
          <label className="block space-y-1.5">
            <span className="font-mono text-xs uppercase text-[var(--ink-muted)]">Correo</span>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="font-mono text-xs uppercase text-[var(--ink-muted)]">Contraseña</span>
            <input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent-yellow)] focus:outline-none"
            />
          </label>

          <ActionButton type="submit" variant="tactile" disabled={loading} className="w-full">
            {loading ? "Entrando..." : "Entrar a Soul Store"}
          </ActionButton>
        </form>

        <div className="mt-5 flex flex-col gap-2 border-t border-[var(--border-hairline)] pt-4 text-xs">
          <Link
            href="/soporte?tag=CLAVE_OLVIDADA"
            className="font-semibold text-[var(--accent-pink)] hover:underline"
          >
            ¿Olvidaste tu clave? Abrir soporte directo (CLAVE_OLVIDADA)
          </Link>
          <p className="text-[var(--ink-muted)]">
            ¿No tienes cuenta?{" "}
            <Link href="/registro" className="text-[var(--accent-yellow)] hover:underline">
              Regístrate aquí
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
