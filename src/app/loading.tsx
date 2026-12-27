export default function RootLoading() {
  return (
    <main
      aria-busy="true"
      aria-label="Cargando contenido"
      className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-8 px-4 py-10 sm:px-6"
    >
      <div className="soul-panel h-48 w-full animate-pulse bg-white/[0.03]" />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <div className="soul-card h-52 animate-pulse bg-white/[0.03]" />
        <div className="soul-card h-52 animate-pulse bg-white/[0.03]" />
        <div className="soul-card h-52 animate-pulse bg-white/[0.03]" />
      </div>
    </main>
  );
}
