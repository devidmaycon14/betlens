import { Sidebar } from '@/components/Sidebar';

export function AppShell({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen bg-[#050914] text-white">
      <div className="flex min-h-screen gap-4 p-4">
        <Sidebar />

        <section className="flex-1 overflow-hidden rounded-[24px] border border-white/10 bg-[#080d18]">
          {children}
        </section>
      </div>
    </main>
  );
}