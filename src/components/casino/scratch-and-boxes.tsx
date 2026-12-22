"use client";

import { useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { Box, Eraser } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { ActionButton } from "@/components/ui/action-button";
import { formatSb } from "@/lib/casino/format";
import type { Database } from "@/lib/types/database.types";

type PrizeRow = Database["public"]["Tables"]["casino_premios"]["Row"];

export function ScratchAndBoxes({
  scratchCostCents,
  boxCosts,
  onBalanceUpdate,
}: {
  scratchCostCents: number;
  boxCosts: { bronce: number; plata: number; oro: number };
  onBalanceUpdate: (sb: number, bono: number) => void;
}) {
  // Raspadito HTML5 Canvas
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [scratchResult, setScratchResult] = useState<{
    nombre: string;
    gano: boolean;
  } | null>(null);
  const [isScratching, setIsScratching] = useState(false);
  const [buyingScratch, setBuyingScratch] = useState(false);
  const [revealed, setRevealed] = useState(false);

  // Cajas Misteriosas
  const [openingBox, setOpeningBox] = useState<string | null>(null);
  const [boxResult, setBoxResult] = useState<{
    nivel: string;
    nombre: string;
    boleto?: number | null;
  } | null>(null);

  const paintFoil = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#2e2e38";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#facc15";
    ctx.font = "bold 16px monospace";
    ctx.textAlign = "center";
    ctx.fillText("RASPA AQUÍ CON TU DEDO O RATÓN", canvas.width / 2, canvas.height / 2 + 5);
  };

  useEffect(() => {
    if (scratchResult && !revealed) {
      paintFoil();
    }
  }, [scratchResult, revealed]);

  const scratchAt = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fill();
  };

  const handleBuyScratch = async () => {
    setBuyingScratch(true);
    setRevealed(false);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("jugar_raspadito");
      if (error) throw error;
      const res = data as {
        premio: PrizeRow;
        gano: boolean;
        nuevo_saldo_sb: number;
        nuevo_saldo_bono: number;
      };
      onBalanceUpdate(res.nuevo_saldo_sb, res.nuevo_saldo_bono);
      setScratchResult({ nombre: res.premio.nombre, gano: res.gano });
      toast.info("¡Tarjeta lista! Raspa para revelar tu premio.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo comprar el raspadito");
    } finally {
      setBuyingScratch(false);
    }
  };

  const revealAllScratch = () => {
    setRevealed(true);
    if (scratchResult?.gano) {
      confetti({ particleCount: 70, spread: 60, origin: { y: 0.6 } });
      toast.success(`¡Premio revelado: ${scratchResult.nombre}!`);
    }
  };

  const handleOpenBox = async (nivel: "bronce" | "plata" | "oro") => {
    setOpeningBox(nivel);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("abrir_caja_misteriosa", {
        p_nivel: nivel,
      });
      if (error) throw error;
      const res = data as {
        nivel: string;
        premio: PrizeRow;
        boleto_asignado: number | null;
        nuevo_saldo_sb: number;
        nuevo_saldo_bono: number;
      };
      onBalanceUpdate(res.nuevo_saldo_sb, res.nuevo_saldo_bono);
      setBoxResult({
        nivel: res.nivel,
        nombre: res.premio.nombre,
        boleto: res.boleto_asignado,
      });
      if (res.premio.tipo !== "nada") {
        confetti({
          particleCount: nivel === "oro" ? 120 : 60,
          spread: 75,
          origin: { y: 0.6 },
        });
      }
      toast.success(`Caja ${nivel.toUpperCase()}: ${res.premio.nombre}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo abrir la caja");
    } finally {
      setOpeningBox(null);
    }
  };

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      {/* Raspadito Digital */}
      <section className="space-y-4 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-[var(--font-display)] text-2xl font-bold">Raspadito Digital</h2>
          <span className="font-mono text-xs font-bold text-[var(--accent-yellow)]">
            {formatSb(scratchCostCents)}
          </span>
        </div>

        <div className="relative flex h-44 w-full items-center justify-center overflow-hidden border-2 border-[var(--accent-yellow)] bg-[var(--surface-base)] select-none">
          {scratchResult ? (
            <>
              <div className="px-4 text-center">
                <span className="block font-mono text-xs uppercase text-[var(--accent-pink)]">
                  {scratchResult.gano ? "¡GANASTE!" : "RESULTADO"}
                </span>
                <p className="mt-1 font-[var(--font-display)] text-2xl font-bold text-[var(--ink-primary)]">
                  {scratchResult.nombre}
                </p>
              </div>
              {!revealed && (
                <canvas
                  ref={canvasRef}
                  width={440}
                  height={176}
                  onMouseDown={(e) => {
                    setIsScratching(true);
                    scratchAt(e.clientX, e.clientY);
                  }}
                  onMouseMove={(e) => {
                    if (isScratching) scratchAt(e.clientX, e.clientY);
                  }}
                  onMouseUp={() => setIsScratching(false)}
                  onMouseLeave={() => setIsScratching(false)}
                  onTouchStart={(e) => {
                    const t = e.touches[0];
                    if (t) scratchAt(t.clientX, t.clientY);
                  }}
                  onTouchMove={(e) => {
                    const t = e.touches[0];
                    if (t) scratchAt(t.clientX, t.clientY);
                  }}
                  className="absolute inset-0 h-full w-full cursor-crosshair touch-none"
                />
              )}
            </>
          ) : (
            <p className="font-mono text-xs text-[var(--ink-muted)]">
              Compra una tarjeta para raspar y revelar tu premio.
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <ActionButton variant="tactile" disabled={buyingScratch} onClick={handleBuyScratch}>
            <Eraser className="h-4 w-4" />
            <span>
              {buyingScratch
                ? "Generando..."
                : `Comprar Tarjeta (${formatSb(scratchCostCents)})`}
            </span>
          </ActionButton>
          {scratchResult && !revealed && (
            <ActionButton variant="hairline" onClick={revealAllScratch}>
              Revelar Todo
            </ActionButton>
          )}
        </div>
      </section>

      {/* Cajas Misteriosas */}
      <section className="space-y-4 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6">
        <h2 className="font-[var(--font-display)] text-2xl font-bold">Cajas Misteriosas</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {(
            [
              {
                key: "bronce",
                title: "Caja Bronce",
                cost: boxCosts.bronce,
                border: "border-amber-700",
                variant: "hairline" as const,
              },
              {
                key: "plata",
                title: "Caja Plata",
                cost: boxCosts.plata,
                border: "border-zinc-400",
                variant: "urban" as const,
              },
              {
                key: "oro",
                title: "Caja Oro",
                cost: boxCosts.oro,
                border: "border-[var(--accent-yellow)]",
                variant: "highlight" as const,
              },
            ] as const
          ).map((box) => (
            <div
              key={box.key}
              className={`flex flex-col justify-between gap-4 border ${box.border} bg-[var(--surface-base)] p-4 text-center`}
            >
              <div className="space-y-1">
                <Box className="mx-auto h-7 w-7 text-[var(--accent-yellow)]" />
                <h3 className="font-[var(--font-display)] text-base font-bold">{box.title}</h3>
                <p className="font-mono text-xs font-bold tabular-nums text-[var(--accent-yellow)]">
                  {formatSb(box.cost)}
                </p>
              </div>
              <ActionButton
                variant={box.variant}
                className="w-full px-2 py-2 text-xs"
                disabled={openingBox !== null}
                onClick={() => handleOpenBox(box.key)}
              >
                {openingBox === box.key ? "Abriendo..." : "Abrir"}
              </ActionButton>
            </div>
          ))}
        </div>

        {boxResult && (
          <div className="border border-[var(--accent-pink)] bg-[var(--surface-base)] p-4">
            <span className="font-mono text-[11px] uppercase text-[var(--accent-pink)]">
              Premio Caja {boxResult.nivel.toUpperCase()}
            </span>
            <p className="mt-1 font-[var(--font-display)] text-xl font-bold text-[var(--ink-primary)]">
              {boxResult.nombre}
            </p>
            {boxResult.boleto && (
              <p className="font-mono text-xs text-[var(--accent-yellow)]">
                Boleto de rifa asignado: #{boxResult.boleto}
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
