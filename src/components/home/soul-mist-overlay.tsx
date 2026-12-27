export function SoulMistOverlay() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      {/* 1. Cortina de neblina descendente pre-difuminada (sin filter:blur de 70-115px) */}
      <div
        className="animate-mist-descend absolute -inset-x-16 -top-20 h-[66vh] will-change-transform"
        style={{
          background:
            "radial-gradient(ellipse 68% 58% at 26% 32%, rgba(255, 45, 85, 0.20) 0%, rgba(255, 45, 85, 0.06) 45%, transparent 76%), radial-gradient(ellipse 62% 54% at 75% 28%, rgba(255, 183, 43, 0.18) 0%, rgba(255, 183, 43, 0.05) 45%, transparent 76%), linear-gradient(180deg, rgba(28, 16, 20, 0.62) 0%, rgba(10, 10, 12, 0) 100%)",
        }}
      />

      {/* 2. Banco de neblina roja flotante (lado izquierdo) */}
      <div
        className="animate-mist-drift-left absolute -left-36 top-[16%] h-[560px] w-[660px] rounded-full will-change-transform"
        style={{
          background:
            "radial-gradient(circle, rgba(255, 45, 85, 0.16) 0%, rgba(160, 20, 45, 0.06) 42%, transparent 72%)",
        }}
      />

      {/* 3. Banco de neblina dorada/ámbar flotante (lado derecho) */}
      <div
        className="animate-mist-drift-right absolute -right-32 top-[8%] h-[600px] w-[700px] rounded-full will-change-transform"
        style={{
          background:
            "radial-gradient(circle, rgba(255, 183, 43, 0.16) 0%, rgba(255, 95, 50, 0.06) 42%, transparent 72%)",
        }}
      />

      {/* 4. Neblina baja cálida en el borde inferior */}
      <div
        className="absolute inset-x-0 bottom-0 h-52"
        style={{
          background:
            "linear-gradient(0deg, rgba(255, 45, 85, 0.09) 0%, rgba(255, 183, 43, 0.04) 45%, transparent 100%)",
        }}
      />
    </div>
  );
}
