"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, X } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";

export function SpecialWarningModal({
  title,
  message,
  nodeName,
}: {
  title?: string | null;
  message: string;
  nodeName: string;
}) {
  const [open, setOpen] = useState(true);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const startRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  if (!open) return null;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest("button, a, input, textarea")) return;
    startRef.current = { x: e.clientX, y: e.clientY };
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!startRef.current) return;
    const dx = e.clientX - startRef.current.x;
    const dy = e.clientY - startRef.current.y;
    setDragOffset({ x: dx, y: dy });
  };

  const handlePointerEnd = () => {
    if (!startRef.current) return;
    const distance = Math.hypot(dragOffset.x, dragOffset.y);
    startRef.current = null;
    setIsDragging(false);

    // Si desplazó en cualquier dirección más de 55px, cerrar suavemente
    if (distance >= 55) {
      setOpen(false);
      return;
    }
    setDragOffset({ x: 0, y: 0 });
  };

  const distance = Math.hypot(dragOffset.x, dragOffset.y);
  const dynamicOpacity = Math.max(0.25, 1 - distance / 220);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="special-warning-title"
      onClick={() => setOpen(false)}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        style={{
          transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0)`,
          opacity: dynamicOpacity,
          transition: isDragging ? "none" : "transform 180ms ease-out, opacity 180ms ease-out",
        }}
        className="relative w-full max-w-md touch-none select-none cursor-grab active:cursor-grabbing rounded-3xl border border-[#FFB72B]/55 bg-[#141216] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.85),0_0_40px_rgba(255,45,85,0.22)]"
      >
        {/* Indicador superior de arrastre */}
        <div
          aria-hidden="true"
          className="mx-auto mb-4 h-1 w-12 rounded-full bg-white/20"
        />

        <button
          type="button"
          aria-label="Cerrar advertencia"
          onClick={() => setOpen(false)}
          className="absolute right-4 top-4 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/5 text-[#A0A5B5] transition-[color,border-color,transform] duration-150 hover:border-[#FFB72B] hover:text-white active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFB72B]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-start gap-3.5 pr-6">
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#FFB72B]/45 bg-[#FFB72B]/15 text-[#FFD24D]">
            <AlertTriangle className="h-5 w-5" />
          </span>
          <div className="space-y-1">
            <h2
              id="special-warning-title"
              className="font-[var(--font-display)] text-xl font-bold leading-snug text-[#FFF6E5]"
            >
              {title?.trim() || `Aviso importante — ${nodeName}`}
            </h2>
          </div>
        </div>

        <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-[#D8DCE6]">
          {message}
        </p>

        <div className="mt-6 flex flex-col gap-2">
          <ActionButton
            variant="tactile"
            onClick={() => setOpen(false)}
            className="w-full py-2.5 text-sm"
          >
            Entendido
          </ActionButton>
          <p className="text-center font-mono text-[10px] text-[#8E93A4]">
            Toca fuera, pulsa X o desliza en cualquier dirección para cerrar
          </p>
        </div>
      </div>
    </div>
  );
}
