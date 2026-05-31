'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const items = [
  {
    name: 'Dashboard',
    href: '/',
    icon: '◫',
  },
  {
    name: 'Pré Live',
    href: '/pre-live',
    icon: '◎',
  },
  {
    name: 'Lay CS',
    href: '/lay-cs',
    icon: '◇',
  },
  {
    name: 'Match Odds',
    href: '/match-odds',
    icon: '△',
  },
  {
    name: 'Lay Goleada',
    href: '/lay-goleada',
    icon: '↗',
  },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden w-[240px] shrink-0 overflow-hidden rounded-[24px] border border-white/10 bg-[linear-gradient(180deg,#09101d,#050914)] lg:flex lg:flex-col">

      <div className="px-6 pt-7">
        <h1 className="text-[34px] font-black tracking-tight text-white">
          Bet<span className="text-emerald-400">Lens</span>
        </h1>

        <p className="mt-2 text-sm text-slate-400">
          Scanner Inteligente
        </p>
      </div>

      <nav className="mt-8 flex flex-col gap-3 px-3">

        {items.map((item) => {
          const active = pathname === item.href;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-4 rounded-2xl px-5 py-4 text-sm font-bold transition-all duration-300 ${
                active
                  ? 'bg-gradient-to-r from-violet-600 to-violet-900 text-white shadow-[0_0_30px_rgba(124,58,237,0.35)]'
                  : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
              }`}
            >
              <span className="text-lg">
                {item.icon}
              </span>

              {item.name}
            </Link>
          );
        })}

      </nav>

      <div className="mx-4 mt-auto rounded-2xl border border-emerald-400/10 bg-[radial-gradient(circle_at_bottom_right,rgba(16,185,129,0.18),transparent_45%),rgba(8,18,30,0.95)] p-5">

        <p className="text-sm font-black uppercase tracking-wide text-emerald-400">
          IA BetLens
        </p>

        <p className="mt-3 text-sm leading-6 text-slate-300">
          Sistema inteligente para leitura pré-live e ao vivo baseada em odds e contexto da partida.
        </p>

      </div>

      <div className="mx-4 mb-5 mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">

        <p className="text-sm text-slate-400">
          Sistema
        </p>

        <div className="mt-3 flex items-center gap-2">
          <div className="h-2.5 w-2.5 rounded-full bg-lime-400 shadow-[0_0_12px_rgba(132,204,22,0.9)]" />

          <p className="text-sm font-bold text-lime-400">
            Online
          </p>
        </div>

      </div>

    </aside>
  );
}