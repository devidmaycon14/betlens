export function Card({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-xl border border-white/10 bg-slate-900/90 shadow-sm ${className}`}
    >
      {children}
    </div>
  );
}