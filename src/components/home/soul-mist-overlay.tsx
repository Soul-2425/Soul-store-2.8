export function SoulMistOverlay() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      {/* 1. Cortina de neblina que desciende suavemente al entrar a la página */}
      <div
        className="animate-mist-descend absolute -inset-x-20 -top-24 h-[62vh] blur-[70px]"
        style={{
          background:
            "radial-gradient(ellipse 65% 55% at 28% 35%, rgba(255, 45, 85, 0.26) 0%, transparent 72%), radial-gradient(ellipse 60% 50% at 74% 30%, rgba(255, 183, 43, 0.24) 0%, transparent 72%), linear-gradient(180deg, rgba(28, 16, 20, 0.72) 0%, rgba(10, 10, 12, 0) 100%)",
        }}
      />

      {/* 2. Banco de neblina roja flotante (lado izquierdo) */}
      <div
        className="animate-mist-drift-left absolute -left-32 top-[20%] h-[420px] w-[520px] rounded-full blur-[110px]"
        style={{
          background:
            "radial-gradient(circle, rgba(255, 45, 85, 0.22) 0%, rgba(160, 20, 45, 0.08) 55%, transparent 75%)",
        }}
      />

      {/* 3. Banco de neblina dorada/ámbar flotante (lado derecho, abrazando el vórtice) */}
      <div
        className="animate-mist-drift-right absolute -right-28 top-[10%] h-[480px] w-[560px] rounded-full blur-[115px]"
        style={{
          background:
            "radial-gradient(circle, rgba(255, 183, 43, 0.22) 0%, rgba(255, 95, 50, 0.09) 55%, transparent 75%)",
        }}
      />

      {/* 4. Neblina baja cálida en el borde inferior */}
      <div
        className="absolute inset-x-0 bottom-0 h-48 blur-[60px]"
        style={{
          background:
            "linear-gradient(0deg, rgba(255, 45, 85, 0.11) 0%, rgba(255, 183, 43, 0.06) 45%, transparent 100%)",
        }}
      />
    </div>
  );
}
