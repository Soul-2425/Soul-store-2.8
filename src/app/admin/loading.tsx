export default function AdminLoading() {
  return (
    <div className="space-y-4 py-2">
      <div className="h-9 w-56 animate-pulse rounded-xl bg-white/10" />
      <div className="h-32 w-full animate-pulse rounded-2xl bg-white/5" />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="h-24 animate-pulse rounded-2xl bg-white/5" />
        <div className="h-24 animate-pulse rounded-2xl bg-white/5" />
      </div>
    </div>
  );
}
