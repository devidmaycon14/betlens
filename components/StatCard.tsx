import { Card } from '@/components/Card';

export function StatCard({
  label,
  value,
  color = 'text-white',
}: {
  label: string;
  value: string;
  color?: string;
}) {
  return (
    <Card className="p-3">
      <p className="text-[11px] font-semibold text-slate-500">{label}</p>
      <h2 className={`mt-1 text-xl font-black leading-none ${color}`}>
        {value}
      </h2>
    </Card>
  );
}