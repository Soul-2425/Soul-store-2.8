import { AdminNav } from "@/components/admin/admin-nav";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto grid w-full max-w-7xl flex-1 gap-5 px-4 py-6 sm:px-6 lg:grid-cols-[240px_1fr] lg:py-8">
      <AdminNav />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
