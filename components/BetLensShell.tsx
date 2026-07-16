'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSelectedDate } from '@/components/useSelectedDate';

type DateOption = {
  key: string;
  label: string;
  fullDate: string;
  isToday: boolean;
};

const items = [
  { name: 'Dashboard', href: '/' },
  { name: 'Pré Live', href: '/pre-live' },
  { name: 'Lay CS', href: '/lay-cs' },
  { name: 'Match Odds', href: '/match-odds' },
  { name: 'Lay Goleada', href: '/lay-goleada' },
];

export function BetLensShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [selectedDate, setSelectedDate] = useSelectedDate();
  const [baseDates, setBaseDates] = useState<string[]>([]);

  useEffect(() => {
    setSelectedDate('today');
  }, [pathname, setSelectedDate]);

  useEffect(() => {
    let active = true;

    fetch('/api/dashboard?date=today', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then((data: { availableDates?: string[] }) => {
        if (active && Array.isArray(data.availableDates)) {
          setBaseDates(data.availableDates);
        }
      })
      .catch(() => {
        if (active) setBaseDates([]);
      });

    return () => {
      active = false;
    };
  }, []);

  const dateOptions = useMemo<DateOption[]>(() => {
    const shortFormatter = new Intl.DateTimeFormat('pt-BR', {
      weekday: 'short',
      day: '2-digit',
      timeZone: 'UTC',
    });

    const fullFormatter = new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });

    const todayKey = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
    const today = new Date(todayKey + 'T00:00:00Z');

    const fallbackDates = Array.from({ length: 16 }).map((_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() + index - 1);
      return date.toISOString().slice(0, 10);
    });

    const mergedDates = Array.from(new Set([...fallbackDates, ...baseDates]))
      .filter((dateKey) => dateKey >= fallbackDates[0])
      .sort();

    return mergedDates.map((dateKey) => {
      const date = new Date(dateKey + 'T00:00:00Z');
      const label = shortFormatter
        .format(date)
        .replace('.', '')
        .replace(/^./, (letter) => letter.toUpperCase());
      const isToday = dateKey === todayKey;

      return {
        key: isToday ? 'today' : dateKey,
        label: isToday ? `${label} Hoje` : label,
        fullDate: fullFormatter.format(date),
        isToday,
      };
    });
  }, [baseDates]);

  const selectedDateOption = dateOptions.find((item) => item.key === selectedDate) || dateOptions[1];
  const currentDate = selectedDateOption?.fullDate || '';
  const currentWeekday = selectedDateOption?.label.replace(' Hoje', '') || '';

  return (
    <main className="betlens">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">BL</div>
          <div>
            <h1 className="logo" aria-label="BetLens">
              <span className="logo-white">Bet</span><span className="logo-green">Lens</span>
            </h1>
            <p className="subtitle">Scanner Inteligente</p>
          </div>
        </div>

        <nav className="menu">
          {items.map((item) => {
            const active = pathname === item.href;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={active ? 'menu-item active' : 'menu-item'}
              >
                {item.name}
              </Link>
            );
          })}
        </nav>

        <div className="ai-box">
          <span>IA BETLENS</span>
          <h3>Leitura Premium</h3>
          <p>Análise pré-live e ao vivo baseada em odds, tempo e contexto da partida.</p>
        </div>
      </aside>

      <section className="content">
        <div className="top-accent" />

        <header className="topbar">
          <div className="top-left">
            <div>
              <span className="section-label">BetLens Intelligence</span>
              <h1>{title}</h1>
            </div>

            <div className="date">
              <strong>{currentDate}</strong>
              <span>{currentWeekday}</span>
            </div>
          </div>

          <form action="/api/auth/logout" method="post">
            <button className="logout-button" type="submit">Sair</button>
          </form>
        </header>

        <p className="page-subtitle">{subtitle}</p>

        <section className="global-date-strip" aria-label="Selecionar data">
          {dateOptions.map((day) => (
            <button
              key={day.key}
              className={selectedDate === day.key ? 'global-date active' : 'global-date'}
              onClick={() => setSelectedDate(day.key)}
              type="button"
            >
              {day.label}
            </button>
          ))}
        </section>

        {children}
      </section>

      <style jsx>{`
        .betlens {
          display: flex;
          min-height: 100vh;
          gap: 14px;
          padding: 14px;
          color: var(--bl-text);
          background:
            radial-gradient(circle at 12% 0%, rgba(25,245,141,0.14), transparent 28%),
            radial-gradient(circle at 88% 0%, rgba(241,201,107,0.13), transparent 28%),
            var(--bl-bg);
          font-size: 14px;
        }

        .sidebar {
          width: 260px;
          min-width: 260px;
          border-radius: 24px;
          border: 1px solid var(--bl-line);
          background: linear-gradient(180deg, rgba(11,31,48,0.96), rgba(3,9,16,0.98));
          padding: 22px 18px;
          display: flex;
          flex-direction: column;
          box-shadow: var(--bl-shadow);
          position: relative;
          overflow: hidden;
        }

        .sidebar::before {
          content: '';
          position: absolute;
          inset: 0 0 auto;
          height: 4px;
          background: linear-gradient(90deg, var(--bl-green), var(--bl-gold), var(--bl-cyan));
        }

        .brand {
          display: grid;
          grid-template-columns: 44px 1fr;
          align-items: center;
          gap: 12px;
        }

        .brand-mark {
          width: 44px;
          height: 44px;
          border-radius: 14px;
          background: linear-gradient(135deg, var(--bl-green), var(--bl-gold));
          color: #03100a;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 13px;
          font-weight: 950;
          box-shadow: var(--bl-glow-green), inset 0 1px 0 rgba(255,255,255,0.28);
        }

        .logo {
          margin: 0;
          display: inline-flex;
          align-items: baseline;
          white-space: nowrap;
          font-size: 35px;
          line-height: 1;
          font-weight: 950;
          letter-spacing: 0;
        }

        .logo-white,
        .logo-green {
          display: inline-block;
          font-size: 1em;
          line-height: 1;
          font-weight: 950;
        }

        .logo-green {
          color: var(--bl-green);
        }

        .subtitle {
          margin: 6px 0 0;
          color: var(--bl-muted);
          font-size: 12px;
          line-height: 1.3;
        }

        .menu {
          margin-top: 34px;
          display: flex;
          flex-direction: column;
          gap: 12px;
          width: 100%;
        }

        :global(.menu-item) {
          width: 100%;
          height: 50px;
          border-radius: 18px;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 0 18px;
          text-decoration: none;
          text-align: center;
          color: #03100a;
          font-size: 16px;
          line-height: 1;
          font-weight: 950;
          letter-spacing: 0;
          border: 1px solid rgba(25,245,141,0.58);
          background:
            linear-gradient(135deg, var(--bl-green) 0%, #45dc8e 46%, var(--bl-gold) 100%);
          box-shadow:
            0 0 0 1px rgba(25,245,141,0.16),
            0 14px 30px rgba(25,245,141,0.13),
            inset 0 1px 0 rgba(255,255,255,0.34);
          text-shadow: 0 1px 0 rgba(255,255,255,0.18);
        }

        :global(.menu-item:hover),
        :global(.menu-item.active) {
          border-color: rgba(25,245,141,0.82);
          background:
            linear-gradient(135deg, #33f69a 0%, #62e49c 42%, #f4cc72 100%);
          box-shadow:
            var(--bl-glow-green),
            0 18px 36px rgba(25,245,141,0.18),
            inset 0 1px 0 rgba(255,255,255,0.38);
          transform: translateY(-1px);
        }

        .ai-box {
          margin-top: auto;
          border-radius: 18px;
          padding: 20px;
          border: 1px solid rgba(25,245,141,0.25);
          background:
            linear-gradient(145deg, rgba(25,245,141,0.14), rgba(241,201,107,0.10)),
            rgba(255,255,255,0.025);
          box-shadow: inset 0 1px 0 rgba(255,255,255,0.06);
        }

        .ai-box span {
          color: var(--bl-gold);
          font-size: 11px;
          font-weight: 950;
        }

        .ai-box h3 {
          margin: 8px 0 0;
          color: white;
          font-size: 15px;
        }

        .ai-box p {
          margin: 10px 0 0;
          color: #d8e4ee;
          font-size: 13px;
          line-height: 1.55;
        }

        .content {
          flex: 1;
          min-width: 0;
          border-radius: 24px;
          border: 1px solid var(--bl-line);
          background: linear-gradient(180deg, rgba(9,27,43,0.96), rgba(4,11,18,0.97));
          padding: 18px;
          overflow: visible;
          box-shadow: var(--bl-shadow);
          position: relative;
        }

        .top-accent {
          position: absolute;
          inset: 0 0 auto 0;
          height: 4px;
          background: linear-gradient(90deg, var(--bl-green), var(--bl-gold), var(--bl-cyan));
        }

        .topbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
        }

        .top-left {
          display: flex;
          align-items: center;
          gap: 26px;
        }

        .section-label {
          color: var(--bl-gold);
          font-size: 11px;
          font-weight: 950;
          text-transform: uppercase;
        }

        .top-left h1 {
          margin: 4px 0 0;
          font-size: 40px;
          line-height: 1;
          font-weight: 950;
          text-transform: uppercase;
          letter-spacing: 0;
        }

        .date {
          border-left: 1px solid var(--bl-line);
          padding-left: 18px;
          display: flex;
          flex-direction: column;
        }

        .date strong {
          font-size: 13px;
        }

        .date span {
          margin-top: 4px;
          color: var(--bl-muted);
          font-size: 12px;
        }

        .logout-button {
          height: 38px;
          min-width: 74px;
          border-radius: 12px;
          border: 1px solid var(--bl-line-soft);
          background: rgba(255,255,255,0.035);
          color: #dbe7f2;
          font-size: 12px;
          font-weight: 950;
          box-shadow: inset 0 1px 0 rgba(255,255,255,0.06);
        }

        .logout-button:hover {
          border-color: rgba(25,245,141,0.42);
          color: white;
          box-shadow: var(--bl-glow-green);
        }

        .page-subtitle {
          margin: 8px 0 14px;
          color: var(--bl-muted);
          font-size: 14px;
        }

        .global-date-strip {
          margin: 0 0 16px;
          border-radius: 16px;
          border: 1px solid var(--bl-line);
          background: linear-gradient(180deg, rgba(16,34,53,0.92), rgba(7,19,31,0.96));
          padding: 10px;
          display: flex;
          gap: 8px;
          overflow-x: auto;
          scrollbar-width: thin;
        }

        .global-date {
          min-width: 150px;
          height: 40px;
          border-radius: 13px;
          border: 1px solid var(--bl-line-soft);
          background: rgba(255,255,255,0.035);
          color: #cbd5e1;
          font-size: 12px;
          font-weight: 950;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
        }

        .global-date.active {
          border-color: rgba(25,245,141,0.56);
          background: linear-gradient(135deg, var(--bl-green), var(--bl-gold));
          color: #03100a;
          box-shadow: var(--bl-glow-green), inset 0 1px 0 rgba(255,255,255,0.28);
        }

        @media (max-width: 900px) {
          .betlens {
            flex-direction: column;
          }

          .sidebar {
            width: 100%;
            min-width: 0;
          }

          .top-left {
            align-items: flex-start;
            flex-direction: column;
            gap: 10px;
          }

          .topbar {
            align-items: flex-start;
          }

          .date {
            border-left: 0;
            padding-left: 0;
          }

          .top-left h1 {
            font-size: 32px;
          }

          .global-date {
            min-width: 132px;
          }
        }
      `}</style>
    </main>
  );
}
