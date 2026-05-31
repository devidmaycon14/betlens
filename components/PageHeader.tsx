export function PageHeader({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="mb-3 flex flex-col justify-between gap-2 lg:flex-row lg:items-center">
      <div>
        <h1 className="text-xl font-black tracking-tight text-white">
          {title}
        </h1>
        <p className="mt-0.5 text-[11px] text-slate-500">{description}</p>
      </div>

      <div className="rounded-lg border border-emerald-400/20 bg-emerald-400/10 px-3 py-1.5">
        <p className="text-[11px] font-bold text-emerald-400">
          Sistema atualizando
        </p>
      </div>
    </div>
  );
}